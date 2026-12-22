// Tests of the legal pages (terms.html and privacy.html) and of the legal links
// in the footer of index.html (CLAUDE.md 2.18, GUIA_PROYECTOS.md F.7). They read
// the pages as files and open them in an iframe at the width of a phone. No
// network is needed.
//
// What they check: the shape of both pages, the footer links in index.html and
// in the two pages, that the pages ask for nothing outside the site, that the
// privacy page names every server index.html talks to, and, at 320 and 360 px,
// that no line of text leaves its card (html and body of this web set
// `overflow-x: clip`, so `scrollWidth` never shows an overflow and the lines
// are measured one by one), that every link is at least 44 x 44 px and that the
// text has contrast AA against its real background.
//
// What they do not check: that the text says what the web does (a separate
// program compares it with the approved annex of the plan), the printing of the
// pages, a screen reader or the keyboard order.
//
// The expected texts are written here and not imported from the code under
// test (lessons, 2026-12-07).
import { assert_equal, assert_true, test } from "./test_runner.js";

const COPYRIGHT_TEXT = "© 2026 Andres Felipe Olaya - Dev Layer";
const LEGAL_LINKS_TEXT = "Términos · Privacidad";
const BACK_LINK_PREFIX = "Volver a ";
const TITLE_SEPARATOR = " — ";
const PAGES = [
  {
    file: "terms.html",
    heading: "Condiciones del servicio",
    own_link: "./terms.html",
  },
  {
    file: "privacy.html",
    heading: "Política de privacidad",
    own_link: "./privacy.html",
  },
];
const NARROW_WIDTHS_PX = [320, 360];
const TEXT_ZOOM_PERCENT = 200;
const FRAME_HEIGHT_PX = 800;
const MIN_TARGET_PX = 44;
const MIN_CONTRAST = 4.5;
const LOAD_TIMEOUT_MS = 15000;
const TEXT_SELECTOR = "h1, h2, p, li, a, code, time";
const LINK_SELECTOR = "a";
const WHITE_CONTRAST = 21;
const TOLERANCE = 1e-9;
// The development server (dev_server.py) adds a small script to every HTML page
// it serves, to reload open tabs. It is not part of the page.
const DEV_SERVER_SCRIPT_MARK = "/__dev_status";
const CARD_SELECTOR = "article";
// A paragraph: its size follows the root with a delay in this web, so the
// zoom is awaited on a descendant and not only on the root.
const SIZE_PROBE_SELECTOR = "article p";
const SETTLE_TIMEOUT_MS = 3000;
// Sub-pixel rounding of the layout; a real leak is several pixels.
const LEAK_TOLERANCE_PX = 0.5;

async function read_text(path) {
  const response = await fetch(path, { cache: "no-store" });
  assert_true(response.ok, `${path} answered ${response.status}`);
  return response.text();
}

function parse_html(html) {
  return new DOMParser().parseFromString(html, "text/html");
}

async function read_page(file) {
  return parse_html(await read_text(`../${file}`));
}

function clean(text) {
  return text.replace(/\s+/g, " ").trim();
}

async function read_index_title() {
  return clean((await read_page("index.html")).title);
}

// Every server the page names in a link, a script, its import map or its
// content security policy.
function external_hosts(doc) {
  const sources = [];
  for (const link of doc.querySelectorAll("link[href]")) {
    sources.push(link.getAttribute("href"));
  }
  for (const script of doc.querySelectorAll("script[src]")) {
    sources.push(script.getAttribute("src"));
  }
  for (const script of doc.querySelectorAll('script[type="importmap"]')) {
    sources.push(script.textContent);
  }
  for (
    const meta of doc.querySelectorAll(
      'meta[http-equiv="Content-Security-Policy"]',
    )
  ) {
    sources.push(meta.getAttribute("content"));
  }
  const hosts = new Set();
  for (const source of sources) {
    for (const match of source.matchAll(/https?:\/\/([^/\s"';]+)/g)) {
      hosts.add(match[1]);
    }
  }
  return [...hosts];
}

// "rgb(1, 2, 3)", "rgba(1, 2, 3, 0.5)" or "color(srgb 0.1 0.2 0.3)" to
// [red, green, blue, alpha], with the channels from 0 to 255.
function parse_color(text) {
  const numbers = text.match(/[\d.]+/g).map(Number);
  const scale = text.startsWith("color(") ? 255 : 1;
  const alpha = numbers.length > 3 ? numbers[3] : 1;
  return [
    numbers[0] * scale,
    numbers[1] * scale,
    numbers[2] * scale,
    alpha,
  ];
}

function channel_luminance(value) {
  const unit = value / 255;
  return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

function relative_luminance(color) {
  return 0.2126 * channel_luminance(color[0]) +
    0.7152 * channel_luminance(color[1]) +
    0.0722 * channel_luminance(color[2]);
}

function contrast_ratio(first, second) {
  const lights = [relative_luminance(first), relative_luminance(second)];
  return (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05);
}

// The first opaque background going up from the element: the one the text is
// really drawn on.
function effective_background(element) {
  for (let node = element; node; node = node.parentElement) {
    const color = parse_color(
      node.ownerDocument.defaultView.getComputedStyle(node).backgroundColor,
    );
    if (color[3] === 1) return color;
    assert_true(color[3] === 0, `${node.tagName} has a translucent background`);
  }
  throw new Error("no opaque background found");
}

// Opens a page of the project in an iframe of the given width, runs the body
// with its window and document, and always removes the iframe.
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

function check_footer(doc, where) {
  const footers = doc.querySelectorAll("footer.copyright");
  assert_equal(footers.length, 1, `${where}: one footer.copyright`);
  const paragraphs = footers[0].querySelectorAll("p");
  assert_equal(paragraphs.length, 2, `${where}: two paragraphs in the footer`);
  assert_equal(
    clean(paragraphs[0].textContent),
    COPYRIGHT_TEXT,
    `${where}: copyright line`,
  );
  assert_true(
    paragraphs[1].classList.contains("legal_links"),
    `${where}: the second paragraph is .legal_links`,
  );
  assert_equal(
    clean(paragraphs[1].textContent),
    LEGAL_LINKS_TEXT,
    `${where}: legal links text`,
  );
  const links = [...paragraphs[1].querySelectorAll("a")];
  assert_equal(
    links.map((link) => link.getAttribute("href")).join(" "),
    "./terms.html ./privacy.html",
    `${where}: legal links hrefs`,
  );
  return links;
}

function next_frame(win) {
  return new Promise((resolve) => win.requestAnimationFrame(() => resolve()));
}

// Lines of text whose right edge is beyond the content box of the card or the
// window. `scrollWidth` cannot see them because the page clips the sideways
// overflow of html and body.
function leaked_lines(win, doc) {
  const card = doc.querySelector(CARD_SELECTOR);
  const style = win.getComputedStyle(card);
  const content_right = card.getBoundingClientRect().right -
    parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth);
  const limit = Math.min(content_right, doc.documentElement.clientWidth) +
    LEAK_TOLERANCE_PX;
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
            clean(node.textContent).slice(0, 30)
          }" reaches ${rect.right.toFixed(1)} px, limit ${limit.toFixed(1)} px`,
        );
        break;
      }
    }
  }
  return leaked;
}

// Sets the letter size of the root and waits until a paragraph of the page has
// the new size, because the text follows the root with a delay here.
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
      0.01 && Date.now() < deadline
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

test("leaked_lines: sees a line of text placed outside the card", async () => {
  await with_frame(PAGES[0].file, NARROW_WIDTHS_PX[0], (win, doc) => {
    assert_equal(leaked_lines(win, doc).length, 0, "the page leaks by itself");
    const probe = doc.createElement("span");
    probe.textContent = "probe";
    probe.style.display = "inline-block";
    probe.style.marginLeft = "900px";
    doc.querySelector(SIZE_PROBE_SELECTOR).append(probe);
    assert_true(
      leaked_lines(win, doc).some((line) => line.includes("probe")),
      "the detector did not see the probe",
    );
  });
});

test("contrast_ratio: black on white is 21 and a color on itself is 1", () => {
  const black = [0, 0, 0, 1];
  const white = [255, 255, 255, 1];
  assert_true(
    Math.abs(contrast_ratio(black, white) - WHITE_CONTRAST) < TOLERANCE,
    "black on white must be 21",
  );
  assert_equal(contrast_ratio(white, white), 1);
  assert_equal(parse_color("rgb(15, 23, 32)").join(" "), "15 23 32 1");
  assert_equal(parse_color("rgba(15, 23, 32, 0.5)").join(" "), "15 23 32 0.5");
});

test("legal pages: both exist, in Spanish, with one h1 equal to the title", async () => {
  const index_title = await read_index_title();
  for (const page of PAGES) {
    const doc = await read_page(page.file);
    assert_equal(doc.documentElement.lang, "es", `${page.file}: lang`);
    const headings = doc.querySelectorAll("h1");
    assert_equal(headings.length, 1, `${page.file}: one h1`);
    const heading = clean(headings[0].textContent);
    assert_equal(clean(doc.title), heading, `${page.file}: title is the h1`);
    assert_equal(
      heading,
      `${page.heading}${TITLE_SEPARATOR}${index_title}`,
      `${page.file}: the h1 ends with the title of index.html`,
    );
  }
});

test("legal pages: one link back to the web, with href ./", async () => {
  const index_title = await read_index_title();
  for (const page of PAGES) {
    const doc = await read_page(page.file);
    const links = doc.querySelectorAll("a.legal_back");
    assert_equal(links.length, 1, `${page.file}: one back link`);
    assert_equal(links[0].getAttribute("href"), "./", `${page.file}: href`);
    assert_equal(
      clean(links[0].textContent),
      `${BACK_LINK_PREFIX}${index_title}`,
      `${page.file}: text of the back link`,
    );
  }
});

test("footer: copyright and legal links in index.html and in both pages", async () => {
  const index_links = check_footer(await read_page("index.html"), "index.html");
  for (const link of index_links) {
    assert_true(
      !link.hasAttribute("aria-current"),
      "index.html: no aria-current on the legal links",
    );
  }
  for (const page of PAGES) {
    const links = check_footer(await read_page(page.file), page.file);
    for (const link of links) {
      const is_own = link.getAttribute("href") === page.own_link;
      assert_equal(
        link.getAttribute("aria-current"),
        is_own ? "page" : null,
        `${page.file}: aria-current on ${link.getAttribute("href")}`,
      );
    }
  }
});

test("terms: section 3 links to ./privacy.html", async () => {
  const doc = await read_page("terms.html");
  const heading = [...doc.querySelectorAll("h2")].find((item) =>
    item.textContent.trim().startsWith("3.")
  );
  assert_true(heading, "terms.html has a section 3");
  const link = heading.nextElementSibling.querySelector("a");
  assert_true(link, "section 3 has a link");
  assert_equal(link.getAttribute("href"), "./privacy.html");
  assert_equal(clean(link.textContent), "Política de privacidad");
});

test("legal pages: no script, no style and nothing from outside the site", async () => {
  for (const page of PAGES) {
    const html = await read_text(`../${page.file}`);
    const doc = parse_html(html);
    const scripts = [...doc.querySelectorAll("script")].filter((script) =>
      !script.textContent.includes(DEV_SERVER_SCRIPT_MARK)
    );
    assert_equal(scripts.length, 0, `${page.file}: script`);
    assert_equal(
      doc.querySelectorAll("style, [style]").length,
      0,
      `${page.file}: style`,
    );
    for (const element of doc.querySelectorAll("[href], [src]")) {
      const value = element.getAttribute("href") ?? element.getAttribute("src");
      assert_true(
        value.startsWith("./") || value.startsWith("mailto:"),
        `${page.file}: ${value} is neither a local route with ./ nor a mailto`,
      );
    }
    // A page may repeat the content security policy of index.html; that is the
    // only place where an address with a scheme may appear.
    const without_policy = html.replace(
      /<meta[^>]*Content-Security-Policy[^>]*>/gi,
      "",
    );
    assert_true(
      !/https?:\/\//i.test(without_policy),
      `${page.file}: an address with a scheme is written in the page`,
    );
  }
});

test("privacy: every server index.html talks to is named in privacy.html", async () => {
  const hosts = external_hosts(await read_page("index.html"));
  assert_true(
    hosts.includes("cdnjs.cloudflare.com"),
    `the servers of index.html were not read: ${hosts.join(", ")}`,
  );
  const privacy = (await read_page("privacy.html")).body.textContent;
  for (const host of hosts) {
    assert_true(privacy.includes(host), `privacy.html does not name ${host}`);
  }
});

for (const width of NARROW_WIDTHS_PX) {
  test(`legal pages at ${width} px: no horizontal overflow`, async () => {
    for (const page of PAGES) {
      await with_frame(page.file, width, (win, doc) => {
        const root = doc.documentElement;
        assert_true(
          root.scrollWidth <= root.clientWidth,
          `${page.file}: scrollWidth ${root.scrollWidth} > clientWidth ${root.clientWidth}`,
        );
        const leaked = leaked_lines(win, doc);
        assert_equal(leaked.length, 0, `${page.file}: ${leaked.join("; ")}`);
      });
    }
  });

  test(`legal pages at ${width} px: every link is at least 44 x 44 px`, async () => {
    for (const page of PAGES) {
      await with_frame(page.file, width, (_win, doc) => {
        const links = [...doc.querySelectorAll(LINK_SELECTOR)];
        assert_true(links.length >= 4, `${page.file}: links were not found`);
        for (const link of links) {
          const box = link.getBoundingClientRect();
          assert_true(
            box.width >= MIN_TARGET_PX && box.height >= MIN_TARGET_PX,
            `${page.file}: "${
              clean(link.textContent)
            }" is ${box.width} x ${box.height} px`,
          );
        }
      });
    }
  });

  test(`legal pages at ${width} px: text contrast is AA against its real background`, async () => {
    for (const page of PAGES) {
      await with_frame(page.file, width, (win, doc) => {
        const elements = [...doc.querySelectorAll(TEXT_SELECTOR)];
        assert_true(elements.length > 10, `${page.file}: text was not found`);
        for (const element of elements) {
          const text = parse_color(win.getComputedStyle(element).color);
          const ratio = contrast_ratio(text, effective_background(element));
          assert_true(
            ratio >= MIN_CONTRAST,
            `${page.file}: <${element.tagName.toLowerCase()}> "${
              clean(element.textContent).slice(0, 30)
            }" has contrast ${ratio.toFixed(2)}`,
          );
        }
      });
    }
  });
}

// D.3 of the guide: the text scales to 200 % without breaking the page. The
// zoom is set through the style object of the root, because a strict content
// policy ignores an injected <style>.
test("legal pages at 320 px with the text at 200 %: no horizontal overflow", async () => {
  for (const page of PAGES) {
    await with_frame(
      page.file,
      Math.min(...NARROW_WIDTHS_PX),
      async (win, doc) => {
        const root = doc.documentElement;
        await set_text_zoom(win, doc, TEXT_ZOOM_PERCENT);
        assert_true(
          root.scrollWidth <= root.clientWidth,
          `${page.file}: scrollWidth ${root.scrollWidth} > clientWidth ${root.clientWidth}`,
        );
        const leaked = leaked_lines(win, doc);
        assert_equal(leaked.length, 0, `${page.file}: ${leaked.join("; ")}`);
      },
    );
  }
});
