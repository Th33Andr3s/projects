// Extra tests written by Violeta (independent testing, phase 2 of the legal
// texts order, round 1: E-001 follow-up).
//
// Why they exist: in warehouse_dashboard two things hide a text that does not
// fit. The page sets `overflow-x: clip` on html and body, so `scrollWidth`
// never exceeds `clientWidth` there, and the size of the text takes a moment to
// follow the size of the root, so a measure taken right after the change sees
// the old size. The overflow tests of legal_pages.test.js therefore cannot fail
// in this web. These tests wait until the text really has its new size and then
// look at where the text is: the right edge of every line must stay inside the
// content box of the legal card (and so inside the window), at 320 and 360 px,
// with the letter at 100 % and at 200 %.
//
// What they do not check: other widths, the dark scheme (the layout is the same
// in both), or text that is not inside the legal card.
//
// The expected values are written here and not imported from the code under
// test (lessons, 2026-12-07).
import { assert_equal, assert_true, test } from "./test_runner.js";

const PAGE_FILES = ["terms.html", "privacy.html"];
const WIDTHS_PX = [320, 360];
const TEXT_ZOOMS_PERCENT = [100, 200];
const FRAME_HEIGHT_PX = 800;
const LOAD_TIMEOUT_MS = 15000;
const SETTLE_TIMEOUT_MS = 3000;
// Sub-pixel rounding of the layout; a real leak is several pixels.
const TOLERANCE_PX = 0.5;
const CONTROL_MARGIN_PX = 900;
// A paragraph of the page: its size follows the root, and it is a descendant,
// not the root itself.
const SIZE_PROBE_SELECTOR = "article p";

async function with_frame(file, width, body) {
  const frame = document.createElement("iframe");
  frame.width = String(width);
  frame.height = String(FRAME_HEIGHT_PX);
  frame.style.border = "0";
  const loaded = new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${file} did not load in ${LOAD_TIMEOUT_MS} ms`)),
      LOAD_TIMEOUT_MS,
    );
    frame.addEventListener("load", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
  frame.src = `../${file}`;
  document.body.append(frame);
  try {
    await loaded;
    await body(frame.contentWindow, frame.contentDocument);
  } finally {
    frame.remove();
  }
}

function next_frame(win) {
  return new Promise((resolve) => win.requestAnimationFrame(() => resolve()));
}

// The letter size is set through the style object of the root (a strict content
// policy ignores an injected <style>). The text of the page follows the root
// with a delay in this web, so the size of a paragraph is awaited, not only the
// one of the root.
async function set_text_zoom(win, doc, percent) {
  const probe = doc.querySelector(SIZE_PROBE_SELECTOR);
  const normal_size = parseFloat(win.getComputedStyle(probe).fontSize);
  doc.documentElement.style.setProperty(
    "font-size",
    `${percent}%`,
    "important",
  );
  const wanted = normal_size * (percent / 100);
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  while (
    Math.abs(parseFloat(win.getComputedStyle(probe).fontSize) - wanted) >
      0.01 &&
    Date.now() < deadline
  ) {
    await next_frame(win);
  }
  assert_equal(
    parseFloat(win.getComputedStyle(probe).fontSize),
    wanted,
    `the text did not reach ${percent} % in ${SETTLE_TIMEOUT_MS} ms`,
  );
  // One more frame, so the layout that follows the new size is settled.
  await next_frame(win);
}

// Lines of text whose right edge is beyond the content box of the card.
function leaked_lines(win, doc) {
  const card = doc.querySelector("article");
  const style = win.getComputedStyle(card);
  const content_right = card.getBoundingClientRect().right -
    parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth);
  const limit = Math.min(content_right, doc.documentElement.clientWidth) +
    TOLERANCE_PX;
  const leaked = [];
  const walker = doc.createTreeWalker(card, win.NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent.trim() === "") continue;
    const range = doc.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.right > limit) {
        leaked.push(
          `<${node.parentElement.tagName.toLowerCase()}> "${
            node.textContent.trim().slice(0, 30)
          }" reaches ${rect.right.toFixed(1)} px, limit ${limit.toFixed(1)} px`,
        );
        break;
      }
    }
  }
  return leaked;
}

for (const zoom of TEXT_ZOOMS_PERCENT) {
  for (const width of WIDTHS_PX) {
    test(`legal pages at ${width} px with the text at ${zoom} %: no line of text leaves its card`, async () => {
      for (const file of PAGE_FILES) {
        await with_frame(file, width, async (win, doc) => {
          if (zoom !== 100) await set_text_zoom(win, doc, zoom);
          const leaked = leaked_lines(win, doc);
          assert_equal(leaked.length, 0, `${file}: ${leaked.join("; ")}`);
        });
      }
    });
  }
}

// Control: the detector must see a line of text that does leave the card, or
// the tests above could pass without measuring anything.
test("the leak detector sees a line of text placed outside the card", async () => {
  await with_frame(PAGE_FILES[0], WIDTHS_PX[0], (win, doc) => {
    assert_equal(leaked_lines(win, doc).length, 0, "the page leaks by itself");
    const probe = doc.createElement("span");
    probe.textContent = "probe";
    probe.style.display = "inline-block";
    probe.style.marginLeft = `${CONTROL_MARGIN_PX}px`;
    doc.querySelector("article p").append(probe);
    assert_true(
      leaked_lines(win, doc).some((line) => line.includes("probe")),
      "the detector did not see the probe",
    );
  });
});
