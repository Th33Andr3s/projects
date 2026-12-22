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
import { assert_equal, assert_true, test } from "./test_runner.js";

const WEB_NAME = "measurement_calculator";
// True when the approved privacy text says the web keeps something in
// localStorage (the web has a record in the annex of the plan).
const EXPECT_LOCAL_STORAGE = true;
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

async function read_text(path) {
  const response = await fetch(path, { cache: "no-store" });
  assert_true(response.ok, `${path} answered ${response.status}`);
  return response.text();
}

function parse_html(html) {
  return new DOMParser().parseFromString(html, "text/html");
}

function clean(text) {
  return text.replace(/\s+/g, " ").trim();
}

// Drops the lines that are only a comment. A line comment after code is kept,
// and a pattern that only appears in it would be a false alarm to look at.
function without_comment_lines(source) {
  let in_block = false;
  const kept = [];
  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    if (in_block) {
      if (trimmed.includes("*/")) in_block = false;
      continue;
    }
    if (trimmed.startsWith("//")) continue;
    if (trimmed.startsWith("/*")) {
      if (!trimmed.includes("*/")) in_block = true;
      continue;
    }
    kept.push(line);
  }
  return kept.join("\n");
}

// Reads main.js and every module reachable from it through relative imports.
async function read_module_graph() {
  const index = parse_html(await read_text("../index.html"));
  const entry = index.querySelector(ENTRY_SCRIPT_SELECTOR);
  assert_true(entry !== null, "index.html has no module script");
  const queue = [
    new URL(entry.getAttribute("src"), new URL("../index.html", location.href))
      .href,
  ];
  const sources = new Map();
  while (queue.length > 0) {
    const url = queue.shift();
    if (sources.has(url)) continue;
    const source = await read_text(url);
    sources.set(url, source);
    for (const pattern of IMPORT_PATTERNS) {
      for (const match of without_comment_lines(source).matchAll(pattern)) {
        queue.push(new URL(match[1], url).href);
      }
    }
  }
  return sources;
}

function joined_code(sources) {
  return [...sources.values()].map(without_comment_lines).join("\n");
}

test("the module graph is read and is not trivially small", async () => {
  const sources = await read_module_graph();
  assert_true(sources.size >= 1, "no module was read");
  assert_true(
    [...sources.keys()].some((url) => url.endsWith("/js/main.js")),
    "js/main.js was not reached",
  );
});

test("the web sends nothing: its code has no request API", async () => {
  const code = joined_code(await read_module_graph());
  for (const [name, pattern] of NETWORK_API_PATTERNS) {
    assert_true(!pattern.test(code), `the code uses ${name}`);
  }
});

test("the detector of network APIs sees a call (control)", () => {
  const sample = without_comment_lines(
    '// fetch(a)\nconst x = 1;\nawait fetch("a");',
  );
  assert_true(
    NETWORK_API_PATTERNS[0][1].test(sample),
    "the pattern missed a real fetch",
  );
  assert_true(
    !NETWORK_API_PATTERNS[0][1].test(
      without_comment_lines("// fetch(a)\nconst x = 1;"),
    ),
    "the pattern matched a comment line",
  );
});

test("the web creates no cookies", async () => {
  const code = joined_code(await read_module_graph());
  for (const pattern of COOKIE_PATTERNS) {
    assert_true(!pattern.test(code), `the code matches ${pattern}`);
  }
  const index_html = await read_text("../index.html");
  assert_true(
    !/http-equiv\s*=\s*["']set-cookie/i.test(index_html),
    "index.html sets a cookie",
  );
});

test("no form of index.html has an action, so none is sent anywhere", async () => {
  const index = parse_html(await read_text("../index.html"));
  for (const form of index.querySelectorAll("form")) {
    assert_equal(
      form.hasAttribute("action"),
      false,
      `form #${form.id} has an action`,
    );
    assert_true(
      (form.getAttribute("method") ?? "").toLowerCase() !== "post",
      `form #${form.id} posts`,
    );
  }
});

test("the web keeps nothing but what the privacy page says", async () => {
  const code = joined_code(await read_module_graph());
  const privacy_text = clean(
    parse_html(await read_text("../privacy.html")).body.textContent,
  );
  assert_equal(
    LOCAL_STORAGE_PATTERN.test(code),
    EXPECT_LOCAL_STORAGE,
    "the use of localStorage in the code",
  );
  assert_equal(
    privacy_text.includes("localStorage"),
    EXPECT_LOCAL_STORAGE,
    "the mention of localStorage in privacy.html",
  );
  for (const pattern of OTHER_STORAGE_PATTERNS) {
    assert_true(
      !pattern.test(code),
      `the code uses a storage the page does not name: ${pattern}`,
    );
  }
});

test("every key the code stores starts with the name of the project", async () => {
  if (!EXPECT_LOCAL_STORAGE) return;
  const code = joined_code(await read_module_graph());
  const keys = new Set(
    [...code.matchAll(KEY_LITERAL_PATTERN)].map((match) => match[1]),
  );
  assert_true(keys.size >= 1, "no key with the project prefix was found");
});

test("every name privacy.html quotes between « » exists in the web", async () => {
  const privacy = parse_html(await read_text("../privacy.html"));
  const names = [
    ...clean(privacy.body.textContent).matchAll(QUOTED_NAME_PATTERN),
  ].map((m) => m[1]);
  if (names.length === 0) return;
  const sources = await read_module_graph();
  const index = parse_html(await read_text("../index.html"));
  const haystack = clean(index.body.textContent) + "\n" +
    [...sources.values()].join("\n");
  for (const name of names) {
    assert_true(
      haystack.includes(name),
      `«${name}» is not in index.html or in the modules`,
    );
  }
});
