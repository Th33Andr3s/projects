// Tests of the legal pages (terms.html and privacy.html) and of the legal links
// in the footer of index.html (CLAUDE.md 2.18, GUIA_PROYECTOS.md F.7). They read
// the pages as files and open them in an iframe at the width of a phone. No
// network is needed.
//
// What they check: the shape of both pages, the footer links in index.html and
// in the two pages, that the pages ask for nothing outside the site, that the
// privacy page names every server index.html talks to, and, at 320 and 360 px,
// that nothing overflows sideways, that every link is at least 44 x 44 px and
// that the text has contrast AA against its real background.
//
// What they do not check: that the text says what the web does (a separate
// program compares it with the approved annex of the plan), the printing of the
// pages, a screen reader or the keyboard order.
//
// The expected texts are written here and not imported from the code under
// test (lessons, 2026-12-07).
import { assertEqual, assertTrue, test } from "./test_runner.js";

const COPYRIGHT_TEXT = "© 2026 Andres Felipe Olaya - Dev Layer";
const LEGAL_LINKS_TEXT = "Términos · Privacidad";
const BACK_LINK_PREFIX = "Volver a ";
const TITLE_SEPARATOR = " — ";
const PAGES = [
  {
    file: "terms.html",
    heading: "Condiciones del servicio",
    ownLink: "./terms.html",
  },
  {
    file: "privacy.html",
    heading: "Política de privacidad",
    ownLink: "./privacy.html",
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

async function readText(path) {
  const response = await fetch(path, { cache: "no-store" });
  assertTrue(response.ok, `${path} answered ${response.status}`);
  return response.text();
}

function parseHtml(html) {
  return new DOMParser().parseFromString(html, "text/html");
}

async function readPage(file) {
  return parseHtml(await readText(`../${file}`));
}

function clean(text) {
  return text.replace(/\s+/g, " ").trim();
}

async function readIndexTitle() {
  return clean((await readPage("index.html")).title);
}

// Every server the page names in a link, a script, its import map or its
// content security policy.
function externalHosts(doc) {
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
function parseColor(text) {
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

function channelLuminance(value) {
  const unit = value / 255;
  return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color) {
  return 0.2126 * channelLuminance(color[0]) +
    0.7152 * channelLuminance(color[1]) +
    0.0722 * channelLuminance(color[2]);
}

function contrastRatio(first, second) {
  const lights = [relativeLuminance(first), relativeLuminance(second)];
  return (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05);
}

// The first opaque background going up from the element: the one the text is
// really drawn on.
function effectiveBackground(element) {
  for (let node = element; node; node = node.parentElement) {
    const color = parseColor(
      node.ownerDocument.defaultView.getComputedStyle(node).backgroundColor,
    );
    if (color[3] === 1) return color;
    assertTrue(color[3] === 0, `${node.tagName} has a translucent background`);
  }
  throw new Error("no opaque background found");
}

// Opens a page of the project in an iframe of the given width, runs the body
// with its window and document, and always removes the iframe.
async function withFrame(file, width, body) {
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

function checkFooter(doc, where) {
  const footers = doc.querySelectorAll("footer.copyright");
  assertEqual(footers.length, 1, `${where}: one footer.copyright`);
  const paragraphs = footers[0].querySelectorAll("p");
  assertEqual(paragraphs.length, 2, `${where}: two paragraphs in the footer`);
  assertEqual(
    clean(paragraphs[0].textContent),
    COPYRIGHT_TEXT,
    `${where}: copyright line`,
  );
  assertTrue(
    paragraphs[1].classList.contains("legal_links"),
    `${where}: the second paragraph is .legal_links`,
  );
  assertEqual(
    clean(paragraphs[1].textContent),
    LEGAL_LINKS_TEXT,
    `${where}: legal links text`,
  );
  const links = [...paragraphs[1].querySelectorAll("a")];
  assertEqual(
    links.map((link) => link.getAttribute("href")).join(" "),
    "./terms.html ./privacy.html",
    `${where}: legal links hrefs`,
  );
  return links;
}

test("contrastRatio: black on white is 21 and a color on itself is 1", () => {
  const black = [0, 0, 0, 1];
  const white = [255, 255, 255, 1];
  assertTrue(
    Math.abs(contrastRatio(black, white) - WHITE_CONTRAST) < TOLERANCE,
    "black on white must be 21",
  );
  assertEqual(contrastRatio(white, white), 1);
  assertEqual(parseColor("rgb(15, 23, 32)").join(" "), "15 23 32 1");
  assertEqual(parseColor("rgba(15, 23, 32, 0.5)").join(" "), "15 23 32 0.5");
});

test("legal pages: both exist, in Spanish, with one h1 equal to the title", async () => {
  const indexTitle = await readIndexTitle();
  for (const page of PAGES) {
    const doc = await readPage(page.file);
    assertEqual(doc.documentElement.lang, "es", `${page.file}: lang`);
    const headings = doc.querySelectorAll("h1");
    assertEqual(headings.length, 1, `${page.file}: one h1`);
    const heading = clean(headings[0].textContent);
    assertEqual(clean(doc.title), heading, `${page.file}: title is the h1`);
    assertEqual(
      heading,
      `${page.heading}${TITLE_SEPARATOR}${indexTitle}`,
      `${page.file}: the h1 ends with the title of index.html`,
    );
  }
});

test("legal pages: one link back to the web, with href ./", async () => {
  const indexTitle = await readIndexTitle();
  for (const page of PAGES) {
    const doc = await readPage(page.file);
    const links = doc.querySelectorAll("a.legal_back");
    assertEqual(links.length, 1, `${page.file}: one back link`);
    assertEqual(links[0].getAttribute("href"), "./", `${page.file}: href`);
    assertEqual(
      clean(links[0].textContent),
      `${BACK_LINK_PREFIX}${indexTitle}`,
      `${page.file}: text of the back link`,
    );
  }
});

test("footer: copyright and legal links in index.html and in both pages", async () => {
  const indexLinks = checkFooter(await readPage("index.html"), "index.html");
  for (const link of indexLinks) {
    assertTrue(
      !link.hasAttribute("aria-current"),
      "index.html: no aria-current on the legal links",
    );
  }
  for (const page of PAGES) {
    const links = checkFooter(await readPage(page.file), page.file);
    for (const link of links) {
      const isOwn = link.getAttribute("href") === page.ownLink;
      assertEqual(
        link.getAttribute("aria-current"),
        isOwn ? "page" : null,
        `${page.file}: aria-current on ${link.getAttribute("href")}`,
      );
    }
  }
});

test("terms: section 3 links to ./privacy.html", async () => {
  const doc = await readPage("terms.html");
  const heading = [...doc.querySelectorAll("h2")].find((item) =>
    item.textContent.trim().startsWith("3.")
  );
  assertTrue(heading, "terms.html has a section 3");
  const link = heading.nextElementSibling.querySelector("a");
  assertTrue(link, "section 3 has a link");
  assertEqual(link.getAttribute("href"), "./privacy.html");
  assertEqual(clean(link.textContent), "Política de privacidad");
});

test("legal pages: no script, no style and nothing from outside the site", async () => {
  for (const page of PAGES) {
    const html = await readText(`../${page.file}`);
    const doc = parseHtml(html);
    const scripts = [...doc.querySelectorAll("script")].filter((script) =>
      !script.textContent.includes(DEV_SERVER_SCRIPT_MARK)
    );
    assertEqual(scripts.length, 0, `${page.file}: script`);
    assertEqual(
      doc.querySelectorAll("style, [style]").length,
      0,
      `${page.file}: style`,
    );
    for (const element of doc.querySelectorAll("[href], [src]")) {
      const value = element.getAttribute("href") ?? element.getAttribute("src");
      assertTrue(
        value.startsWith("./") || value.startsWith("mailto:"),
        `${page.file}: ${value} is neither a local route with ./ nor a mailto`,
      );
    }
    // A page may repeat the content security policy of index.html; that is the
    // only place where an address with a scheme may appear.
    const withoutPolicy = html.replace(
      /<meta[^>]*Content-Security-Policy[^>]*>/gi,
      "",
    );
    assertTrue(
      !/https?:\/\//i.test(withoutPolicy),
      `${page.file}: an address with a scheme is written in the page`,
    );
  }
});

test("privacy: every server index.html talks to is named in privacy.html", async () => {
  const hosts = externalHosts(await readPage("index.html"));
  assertTrue(
    hosts.includes("cdnjs.cloudflare.com"),
    `the servers of index.html were not read: ${hosts.join(", ")}`,
  );
  const privacy = (await readPage("privacy.html")).body.textContent;
  for (const host of hosts) {
    assertTrue(privacy.includes(host), `privacy.html does not name ${host}`);
  }
});

for (const width of NARROW_WIDTHS_PX) {
  test(`legal pages at ${width} px: no horizontal overflow`, async () => {
    for (const page of PAGES) {
      await withFrame(page.file, width, (_win, doc) => {
        const root = doc.documentElement;
        assertTrue(
          root.scrollWidth <= root.clientWidth,
          `${page.file}: scrollWidth ${root.scrollWidth} > clientWidth ${root.clientWidth}`,
        );
      });
    }
  });

  test(`legal pages at ${width} px: every link is at least 44 x 44 px`, async () => {
    for (const page of PAGES) {
      await withFrame(page.file, width, (_win, doc) => {
        const links = [...doc.querySelectorAll(LINK_SELECTOR)];
        assertTrue(links.length >= 4, `${page.file}: links were not found`);
        for (const link of links) {
          const box = link.getBoundingClientRect();
          assertTrue(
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
      await withFrame(page.file, width, (win, doc) => {
        const elements = [...doc.querySelectorAll(TEXT_SELECTOR)];
        assertTrue(elements.length > 10, `${page.file}: text was not found`);
        for (const element of elements) {
          const text = parseColor(win.getComputedStyle(element).color);
          const ratio = contrastRatio(text, effectiveBackground(element));
          assertTrue(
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
    await withFrame(
      page.file,
      Math.min(...NARROW_WIDTHS_PX),
      async (win, doc) => {
        const root = doc.documentElement;
        const normalSize = parseFloat(win.getComputedStyle(root).fontSize);
        root.style.setProperty(
          "font-size",
          `${TEXT_ZOOM_PERCENT}%`,
          "important",
        );
        // A page may animate the change of size; it is measured once it settles.
        await Promise.all(
          doc.getAnimations().filter((animation) =>
            animation instanceof win.CSSTransition
          ).map((animation) => animation.finished),
        );
        const zoomedSize = parseFloat(win.getComputedStyle(root).fontSize);
        assertEqual(
          zoomedSize,
          normalSize * (TEXT_ZOOM_PERCENT / 100),
          `${page.file}: the text was not doubled`,
        );
        assertTrue(
          root.scrollWidth <= root.clientWidth,
          `${page.file}: scrollWidth ${root.scrollWidth} > clientWidth ${root.clientWidth}`,
        );
      },
    );
  }
});
