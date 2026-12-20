// Tests written by Violeta when testing phase 5 (SRI, D-14, 2026-12-19). They
// add what sri.test.js leaves unwatched, still without network:
//
// - No external resource of index.html is left outside the two that carry a
//   hash (plus the unused three/addons/ entry that the plan leaves out). A third
//   CDN resource added later would load without any hash and nothing else would
//   notice.
// - The page imports Three.js by its bare name and no JavaScript file writes a
//   CDN URL: the import map is the only place that names the URL, so the
//   integrity key of the import map is the one that applies.
// - sri.test.js is registered in the runner list; a test file that is not in
//   the list is never run (lessons, 2026-12-04).
//
// The expected URLs are written here and not imported from sri.test.js or from
// the page (lessons, 2026-12-07).
import { assert_equal, assert_true, test } from "./test_runner.js";

const FONT_AWESOME_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css";
const THREE_URL =
  "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
// Declared in the import map and used by nobody; the plan leaves it without a
// hash ("Queda fuera" of phase 5).
const THREE_ADDONS_URL =
  "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/";
const JAVASCRIPT_FILES = [
  "../js/main.js",
  "../js/animations.js",
  "../js/texts.js",
];

async function read_text(path) {
  const response = await fetch(path, { cache: "no-store" });
  assert_true(response.ok, `${path} answered ${response.status}`);
  return response.text();
}

async function load_page() {
  return new DOMParser().parseFromString(
    await read_text("../index.html"),
    "text/html",
  );
}

function is_external(url) {
  return /^(https?:)?\/\//i.test(url);
}

test("index.html no carga ningún recurso externo fuera de los tres esperados", async () => {
  const page = await load_page();
  const found = new Set();
  // Every element that can fetch something: stylesheets, scripts, images,
  // frames, media, fonts preloaded and the like. Anchors are navigation, not a
  // resource, so they are not counted.
  for (
    const element of page.querySelectorAll(
      "[href]:not(a), [src], [srcset], [data], [poster]",
    )
  ) {
    for (const attribute of ["href", "src", "data", "poster"]) {
      const value = element.getAttribute(attribute);
      if (value && is_external(value)) found.add(value);
    }
    for (const candidate of (element.getAttribute("srcset") ?? "").split(",")) {
      const value = candidate.trim().split(/\s+/)[0];
      if (value && is_external(value)) found.add(value);
    }
  }
  // The import map is JSON inside a script, so the selector above cannot see it.
  const map = JSON.parse(
    page.querySelector('script[type="importmap"]').textContent,
  );
  for (const section of [map.imports, map.scopes, map.integrity]) {
    for (const [key, value] of Object.entries(section ?? {})) {
      if (is_external(key)) found.add(key);
      if (typeof value === "string" && is_external(value)) found.add(value);
    }
  }
  assert_equal(
    [...found].sort().join("\n"),
    [FONT_AWESOME_URL, THREE_ADDONS_URL, THREE_URL].sort().join("\n"),
    "external URLs written in index.html:",
  );
});

test("el JavaScript importa three por su nombre y no escribe ninguna URL de CDN", async () => {
  for (const path of JAVASCRIPT_FILES) {
    const text = await read_text(path);
    assert_true(
      !/https?:\/\/|\/\/cdn/i.test(text),
      `${path} writes a network URL; the import map must be the only place`,
    );
  }
  const animations = await read_text("../js/animations.js");
  assert_true(
    /import\(\s*["']three["']\s*\)/.test(animations),
    'animations.js no longer loads Three.js with import("three")',
  );
});

test("la prueba permanente sri.test.js está en la lista del ejecutor", async () => {
  const runner_page = await read_text("./index.html");
  const listed = runner_page.match(/"\.\/[a-z_]+\.test\.js"/g) ?? [];
  assert_true(
    listed.includes('"./sri.test.js"'),
    "sri.test.js is not in TEST_FILES of tests/index.html: it would never run",
  );
  assert_true(
    listed.includes('"./violeta_sri.test.js"'),
    "violeta_sri.test.js is not in TEST_FILES of tests/index.html",
  );
});
