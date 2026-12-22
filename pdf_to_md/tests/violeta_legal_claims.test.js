// Extra tests written by Violeta (independent testing, phase 2 of the legal
// texts order). The suite of legal_pages.test.js checks the shape of the pages
// and that the privacy page names every server index.html talks to. These
// tests check the claims of privacy.html against the code of the web, which no
// other test vigilates: that the web sends nothing, creates no cookies and
// stores only what the page says, and that every button the privacy page
// quotes exists.
//
// They read index.html and the modules that main.js imports as text. They do
// not run the web and they need no network.
//
// What they do not check: that the whole text says what the web does (a
// separate program compares it with the approved annex of the plan), what the
// libraries loaded from a CDN do on their own, or a network trace of the
// published site.
//
// The expected values are written here and not imported from the code under
// test (lessons, 2026-12-07).
import { assertEqual, assertTrue, test } from "./test_runner.js";

const WEB_NAME = "pdf_to_md";
// True when the approved privacy text says the web keeps something in
// localStorage (the web has a record in the annex of the plan).
const EXPECT_LOCAL_STORAGE = false;
const ENTRY_SCRIPT_SELECTOR = 'script[type="module"][src]';
const IMPORT_PATTERNS = [
  /(?:import|export)\s[^"';]*?from\s*["'](\.[^"']+)["']/g,
  /import\s*["'](\.[^"']+)["']/g,
  /import\(\s*["'](\.[^"']+)["']\s*\)/g,
];
const NETWORK_API_PATTERNS = [
  ["fetch(", /\bfetch\s*\(/],
  ["XMLHttpRequest", /\bXMLHttpRequest\b/],
  ["sendBeacon", /\bsendBeacon\b/],
  ["WebSocket", /\bWebSocket\b/],
  ["EventSource", /\bEventSource\b/],
];
const COOKIE_PATTERNS = [/\bdocument\.cookie\b/, /\bcookieStore\b/];
const OTHER_STORAGE_PATTERNS = [
  /\bsessionStorage\b/,
  /\bindexedDB\b/,
  /\bcaches\.open\b/,
  /\bopenDatabase\b/,
];
const LOCAL_STORAGE_PATTERN = /\blocalStorage\b/;
const KEY_LITERAL_PATTERN = new RegExp(
  `["'\`](${WEB_NAME}_[a-z_]+)["'\`]`,
  "g",
);
const QUOTED_NAME_PATTERN = /«([^»]+)»/g;

async function readText(path) {
  const response = await fetch(path, { cache: "no-store" });
  assertTrue(response.ok, `${path} answered ${response.status}`);
  return response.text();
}

function parseHtml(html) {
  return new DOMParser().parseFromString(html, "text/html");
}

function clean(text) {
  return text.replace(/\s+/g, " ").trim();
}

// Drops the lines that are only a comment. A line comment after code is kept,
// and a pattern that only appears in it would be a false alarm to look at.
function withoutCommentLines(source) {
  let inBlock = false;
  const kept = [];
  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    if (inBlock) {
      if (trimmed.includes("*/")) inBlock = false;
      continue;
    }
    if (trimmed.startsWith("//")) continue;
    if (trimmed.startsWith("/*")) {
      if (!trimmed.includes("*/")) inBlock = true;
      continue;
    }
    kept.push(line);
  }
  return kept.join("\n");
}

// Reads main.js and every module reachable from it through relative imports.
async function readModuleGraph() {
  const index = parseHtml(await readText("../index.html"));
  const entry = index.querySelector(ENTRY_SCRIPT_SELECTOR);
  assertTrue(entry !== null, "index.html has no module script");
  const queue = [
    new URL(entry.getAttribute("src"), new URL("../index.html", location.href))
      .href,
  ];
  const sources = new Map();
  while (queue.length > 0) {
    const url = queue.shift();
    if (sources.has(url)) continue;
    const source = await readText(url);
    sources.set(url, source);
    for (const pattern of IMPORT_PATTERNS) {
      for (const match of withoutCommentLines(source).matchAll(pattern)) {
        queue.push(new URL(match[1], url).href);
      }
    }
  }
  return sources;
}

function joinedCode(sources) {
  return [...sources.values()].map(withoutCommentLines).join("\n");
}

test("the module graph is read and is not trivially small", async () => {
  const sources = await readModuleGraph();
  assertTrue(sources.size >= 1, "no module was read");
  assertTrue(
    [...sources.keys()].some((url) => url.endsWith("/js/main.js")),
    "js/main.js was not reached",
  );
});

test("the web sends nothing: its code has no request API", async () => {
  const code = joinedCode(await readModuleGraph());
  for (const [name, pattern] of NETWORK_API_PATTERNS) {
    assertTrue(!pattern.test(code), `the code uses ${name}`);
  }
});

test("the detector of network APIs sees a call (control)", () => {
  const sample = withoutCommentLines(
    '// fetch(a)\nconst x = 1;\nawait fetch("a");',
  );
  assertTrue(
    NETWORK_API_PATTERNS[0][1].test(sample),
    "the pattern missed a real fetch",
  );
  assertTrue(
    !NETWORK_API_PATTERNS[0][1].test(
      withoutCommentLines("// fetch(a)\nconst x = 1;"),
    ),
    "the pattern matched a comment line",
  );
});

test("the web creates no cookies", async () => {
  const code = joinedCode(await readModuleGraph());
  for (const pattern of COOKIE_PATTERNS) {
    assertTrue(!pattern.test(code), `the code matches ${pattern}`);
  }
  const indexHtml = await readText("../index.html");
  assertTrue(
    !/http-equiv\s*=\s*["']set-cookie/i.test(indexHtml),
    "index.html sets a cookie",
  );
});

test("no form of index.html has an action, so none is sent anywhere", async () => {
  const index = parseHtml(await readText("../index.html"));
  for (const form of index.querySelectorAll("form")) {
    assertEqual(
      form.hasAttribute("action"),
      false,
      `form #${form.id} has an action`,
    );
    assertTrue(
      (form.getAttribute("method") ?? "").toLowerCase() !== "post",
      `form #${form.id} posts`,
    );
  }
});

test("the web keeps nothing but what the privacy page says", async () => {
  const code = joinedCode(await readModuleGraph());
  const privacyText = clean(
    parseHtml(await readText("../privacy.html")).body.textContent,
  );
  assertEqual(
    LOCAL_STORAGE_PATTERN.test(code),
    EXPECT_LOCAL_STORAGE,
    "the use of localStorage in the code",
  );
  assertEqual(
    privacyText.includes("localStorage"),
    EXPECT_LOCAL_STORAGE,
    "the mention of localStorage in privacy.html",
  );
  for (const pattern of OTHER_STORAGE_PATTERNS) {
    assertTrue(
      !pattern.test(code),
      `the code uses a storage the page does not name: ${pattern}`,
    );
  }
});

test("every key the code stores starts with the name of the project", async () => {
  if (!EXPECT_LOCAL_STORAGE) return;
  const code = joinedCode(await readModuleGraph());
  const keys = new Set(
    [...code.matchAll(KEY_LITERAL_PATTERN)].map((match) => match[1]),
  );
  assertTrue(keys.size >= 1, "no key with the project prefix was found");
});

test("every name privacy.html quotes between « » exists in the web", async () => {
  const privacy = parseHtml(await readText("../privacy.html"));
  const names = [
    ...clean(privacy.body.textContent).matchAll(QUOTED_NAME_PATTERN),
  ].map((m) => m[1]);
  if (names.length === 0) return;
  const sources = await readModuleGraph();
  const index = parseHtml(await readText("../index.html"));
  const haystack = clean(index.body.textContent) + "\n" +
    [...sources.values()].join("\n");
  for (const name of names) {
    assertTrue(
      haystack.includes(name),
      `«${name}» is not in index.html or in the modules`,
    );
  }
});

// The support files that pdf.js asks the CDN for while it reads a PDF: the
// option of getDocument and the folder of the library it points to. The
// privacy page says the browser asks for them (C-7 of the corrections).
const PDFJS_SUPPORT_FILES = [
  ["cMapUrl", "cmaps/"],
  ["standardFontDataUrl", "standard_fonts/"],
  ["wasmUrl", "wasm/"],
];
const SUPPORT_FILE_PHRASES = [
  "archivos de apoyo",
  "tablas de caracteres, fuentes o decodificadores",
  "nunca se envía tu PDF",
];

function supportFilePattern(option, folder) {
  return new RegExp(`${option}:\\s*new URL\\("${folder}",\\s*base\\)`);
}

test("the support files pdf_reader.js asks pdf.js for come from the library, as privacy.html says", async () => {
  const sources = await readModuleGraph();
  const readerUrl = [...sources.keys()].find((url) =>
    url.endsWith("/js/pdf_reader.js")
  );
  assertTrue(readerUrl !== undefined, "js/pdf_reader.js was not reached");
  const code = withoutCommentLines(sources.get(readerUrl));
  assertTrue(
    code.includes('const base = import.meta.resolve("pdfjs/");'),
    "the base of the support files is not the pdfjs/ import",
  );
  for (const [option, folder] of PDFJS_SUPPORT_FILES) {
    assertTrue(
      supportFilePattern(option, folder).test(code),
      `${option} no longer points to ${folder} of the library`,
    );
  }
  const index = await readText("../index.html");
  assertTrue(
    index.includes('"pdfjs/": "https://cdn.jsdelivr.net/'),
    "the pdfjs/ import no longer points to jsDelivr",
  );
  const privacyText = clean(
    parseHtml(await readText("../privacy.html")).body.textContent,
  );
  for (const phrase of SUPPORT_FILE_PHRASES) {
    assertTrue(privacyText.includes(phrase), `privacy.html lacks: ${phrase}`);
  }
});

test("the detector of support files sees an option and misses a changed one (control)", () => {
  const sample = 'cMapUrl: new URL("cmaps/", base).href,';
  assertTrue(supportFilePattern("cMapUrl", "cmaps/").test(sample), "missed");
  assertTrue(
    !supportFilePattern("cMapUrl", "cmaps/").test(
      'cMapUrl: new URL("cmaps/", other).href,',
    ),
    "matched a changed base",
  );
  assertTrue(
    !supportFilePattern("wasmUrl", "wasm/").test(sample),
    "matched another option",
  );
});
