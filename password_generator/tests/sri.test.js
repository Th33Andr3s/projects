// Phase 5 (D-14): the two CDN resources of index.html carry their integrity
// hash. This reads ../index.html and parses it, without network, so it checks
// what is written in the page and not whether the browser blocks a tampered
// file; that needs the network and is checked apart (docs/03-arquitectura.md,
// 2.3).
//
// The expected URLs and hashes are written here, not imported from any other
// file, so changing the page cannot change the test with it (lessons,
// 2026-12-07). When a library version changes, index.html, this file and
// CREDITS.md change in the same step (docs/03-arquitectura.md, 2.4).
//
// Source of the hashes: computed on 2026-12-19 over the file of each URL and
// equal to the ones the CDNs publish:
//   Font Awesome: https://api.cdnjs.com/libraries/font-awesome/6.7.2?fields=sri
//   Three.js: https://data.jsdelivr.com/v1/packages/npm/three@0.170.0?structure=flat
// (the second publishes the bare base64, the SHA-256 prefix is added here).
import { assert_equal, assert_true, test } from "./test_runner.js";

const FONT_AWESOME_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css";
const FONT_AWESOME_INTEGRITY =
  "sha512-Evv84Mr4kqVGRNSgIGL/F/aIDqQb7xQ2vcrdIwxfjThSH8CSR7PBEakCr51Ck+w+/U6swU2Im1vVX0SVk9ABhg==";
const THREE_URL =
  "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
const THREE_INTEGRITY = "sha256-zh+kGN4WoZSVqfcklVgOMBXXdFwpbTzgSFiX+QLd7fs=";

// The page is read as text and parsed, never executed or compared whole:
// dev_server.py adds its own reload notice to the HTML it serves.
async function load_page() {
  const response = await fetch("../index.html", { cache: "no-store" });
  assert_true(response.ok, `index.html answered ${response.status}`);
  return new DOMParser().parseFromString(await response.text(), "text/html");
}

function font_awesome_link(page) {
  const links = [...page.querySelectorAll('link[rel="stylesheet"]')].filter(
    (link) => link.getAttribute("href") === FONT_AWESOME_URL,
  );
  assert_equal(
    links.length,
    1,
    "stylesheet links with the Font Awesome URL of CLAUDE.md 2.3:",
  );
  return links[0];
}

// The import map is JSON inside its own script element; its integrity key goes
// there and not in an attribute of the script (MDN, script type importmap).
function import_map(page) {
  const scripts = page.querySelectorAll('script[type="importmap"]');
  assert_equal(scripts.length, 1, "import maps in the page:");
  return JSON.parse(scripts[0].textContent);
}

test("el enlace de Font Awesome lleva la huella esperada", async () => {
  const link = font_awesome_link(await load_page());
  assert_equal(
    link.getAttribute("integrity"),
    FONT_AWESOME_INTEGRITY,
    "integrity of the Font Awesome link:",
  );
});

test("el enlace de Font Awesome lleva crossorigin anonymous", async () => {
  const link = font_awesome_link(await load_page());
  assert_equal(
    link.getAttribute("crossorigin"),
    "anonymous",
    "crossorigin of the Font Awesome link:",
  );
});

test("el importmap tiene una sola clave de integrity, igual a la URL de three", async () => {
  const map = import_map(await load_page());
  assert_equal(map.imports?.three, THREE_URL, 'imports["three"]:');
  assert_true(
    map.integrity !== null && typeof map.integrity === "object",
    "the import map has no integrity object",
  );
  const keys = Object.keys(map.integrity);
  assert_equal(keys.length, 1, "keys of the integrity object:");
  // Identical character by character to the import URL; one different
  // character is no error, the module just loads unchecked.
  assert_equal(keys[0], map.imports.three, "integrity key against imports:");
  assert_equal(keys[0], THREE_URL, "integrity key:");
});

test("el valor de integrity de three es la huella esperada", async () => {
  const map = import_map(await load_page());
  assert_equal(
    map.integrity?.[THREE_URL],
    THREE_INTEGRITY,
    "integrity of three.module.js:",
  );
});
