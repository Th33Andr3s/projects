// Tests of phase 8 (H-1, H-2 and H-5). They read index.html and the
// JavaScript files as text, without network:
//
// - No visible text is left inside js/main.js: every text the person sees comes
//   from js/texts.js (CLAUDE.md 2.5, GUIA_PROYECTOS.md C.3).
// - The initial text of the copy button in index.html is the one the
//   JavaScript puts back.
// - The privacy note says exactly the approved text, and the copy notice is in
//   its place.
//
// The expected values are written here and not imported from the code under
// test (lessons, 2026-12-07).
import { assert_equal, assert_true, test } from "./test_runner.js";

// Approved by the titular on 2026-12-20 (phase 8, option C).
const PRIVACY_NOTE_TEXT =
  "Ninguna contraseña se guarda ni sale de este dispositivo. Aquí solo se recuerdan las opciones que elegiste.";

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

// Quotes inside comments would confuse the literal search, so comments go first.
// The rule does not look inside regular expression literals: they carry no
// quotes in js/main.js.
function strip_comments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

function find_literals(source) {
  return strip_comments(source).match(
    /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g,
  ) ?? [];
}

// A literal that reads like text for a person: it has accents, ñ, Spanish
// signs or spaces, or it starts with a capital letter followed by a lowercase
// one. Icon classes ("fa-solid fa-check") have spaces and are the only
// exception.
function looks_like_visible_text(literal) {
  const content = literal.slice(1, -1);
  if (content.startsWith("fa-")) return false;
  return /[áéíóúüñÁÉÍÓÚÜÑ¿¡]/.test(content) || /\s/.test(content) ||
    /^[A-Z][a-z]/.test(content);
}

test("la regla de textos distingue un texto visible de un identificador", () => {
  // Negative control of the rule itself: one text of each form, and the
  // literals that must stay allowed.
  const must_flag = [
    '"Debe quedar al menos un tipo"',
    '"Copiar"',
    "`${bits} bits`",
    '"Débil"',
    "'¿Seguro?'",
  ];
  for (const literal of must_flag) {
    assert_true(looks_like_visible_text(literal), `${literal} was not flagged`);
  }
  const must_allow = [
    '"fa-solid fa-check"',
    '"password_generator_options"',
    '"visually_hidden"',
    "`use_${type}`",
    '"0Oo1lI|"',
    '"ABCDEFGHIJKLMNOPQRSTUVWXYZ"',
    '"!@#$%^&*()-_=+[]{};:,.<>?"',
  ];
  for (const literal of must_allow) {
    assert_true(!looks_like_visible_text(literal), `${literal} was flagged`);
  }
  // Comments are not literals.
  assert_equal(find_literals('// "Hola mundo"\nconst a = "b_c";').length, 1);
});

test("js/main.js no escribe ningún texto visible: salen de js/texts.js", async () => {
  const source = await read_text("../js/main.js");
  const found = find_literals(source);
  assert_true(found.length > 0, "no literals found: the rule reads nothing");
  const visible = found.filter(looks_like_visible_text);
  assert_equal(visible.join(" | "), "", "visible texts inside js/main.js:");
});

test("«Copiar» está en index.html como texto inicial del botón", async () => {
  const page = await load_page();
  assert_equal(
    page.getElementById("copy_label").textContent.trim(),
    "Copiar",
  );
});

test("el aviso de copia va entre los botones y la barra de fortaleza, como status", async () => {
  const page = await load_page();
  const status = page.getElementById("copy_status");
  assert_true(status !== null, "index.html has no #copy_status");
  assert_equal(status.getAttribute("role"), "status");
  assert_true(
    status.previousElementSibling?.classList.contains("result_actions"),
    "#copy_status does not follow .result_actions",
  );
  assert_equal(status.nextElementSibling?.id, "strength");
  // Hidden until a copy fails: main.js swaps this class.
  assert_true(
    status.classList.contains("visually_hidden"),
    "#copy_status does not start hidden",
  );
});

test("la nota de privacidad dice exactamente el texto aprobado", async () => {
  const page = await load_page();
  const note = page.querySelector(".privacy_note");
  assert_true(note !== null, "index.html has no .privacy_note");
  assert_equal(
    note.textContent.replace(/\s+/g, " ").trim(),
    PRIVACY_NOTE_TEXT,
  );
});
