// Tests of the text inside a line and between lines: joining with hyphens and
// URLs (RF-11), index entries (RF-12) and bold and italic (RF-10). Pure logic,
// no PDF involved.

import {
  collapseWhitespace,
  collectWords,
  getTextStyle,
  joinTexts,
  markIndexLines,
  parseLeaderLine,
  plainStyles,
  renderStyled,
} from "../js/inline_text.js";
import { assertDeepEqual, assertEqual, test } from "./test_runner.js";

function piece(text, styles = plainStyles(text.length)) {
  return { text, styles };
}

function join(first, second, documentText = "") {
  return joinTexts(piece(first), piece(second), collectWords([documentText]))
    .text;
}

const BOLD = getTextStyle({ fontId: "bold_font", bold: true, italic: false });
const ITALIC = getTextStyle({
  fontId: "italic_font",
  bold: false,
  italic: true,
});
const BOLD_ITALIC = getTextStyle({
  fontId: "both_font",
  bold: true,
  italic: true,
});

function styled(text, style) {
  return new Array(text.length).fill(style);
}

// ---------------------------------------------------------------------------
// Hyphens (rule C) and URLs
// ---------------------------------------------------------------------------

test("a hyphen is removed when the joined word is in the document", () => {
  assertEqual(
    join("la inteligen-", "cia colectiva", "inteligencia"),
    "la inteligencia colectiva",
  );
});

test("a hyphen stays, with no space, when the joined word is not in the document", () => {
  assertEqual(
    join("el espacio-", "tiempo es", "otra cosa"),
    "el espacio-tiempo es",
  );
});

test("a hyphen before a one-letter fragment is a dash and keeps its space", () => {
  assertEqual(join("casa-", "y otra"), "casa- y otra");
});

test("a soft hyphen at the end of a line is always removed", () => {
  assertEqual(join("inteli\u{AD}", "gencia"), "inteligencia");
});

test("a hyphen between two numbers joins them without a space", () => {
  assertEqual(join("de 1950-", "1960"), "de 1950-1960");
});

test("two ordinary lines are joined with a space", () => {
  assertEqual(join("first line", "second line"), "first line second line");
});

test("a URL cut after a slash is joined without a space", () => {
  assertEqual(
    join("ver https://example.org/a/", "documento.pdf"),
    "ver https://example.org/a/documento.pdf",
  );
});

test("a URL cut after a dot is joined only if a lowercase letter follows", () => {
  assertEqual(
    join("ver https://example.org.", "es/pagina"),
    "ver https://example.org.es/pagina",
  );
  assertEqual(
    join("ver https://example.org.", "Luego sigue"),
    "ver https://example.org. Luego sigue",
  );
});

test("a URL ending in a slash does not take an uppercase line that is not a URL piece (E-009)", () => {
  assertEqual(
    join(
      "ver https://example.org/a/",
      "Otra referencia que empieza en mayuscula.",
    ),
    "ver https://example.org/a/ Otra referencia que empieza en mayuscula.",
  );
  assertEqual(
    join("ver https://example.org/a/", "Garcia-Perez, A. (2020). Titulo."),
    "ver https://example.org/a/ Garcia-Perez, A. (2020). Titulo.",
  );
});

test("a URL ending in a slash takes an uppercase piece that looks like a URL (E-009)", () => {
  assertEqual(
    join("ver https://example.org/", "Articulo/Final.html"),
    "ver https://example.org/Articulo/Final.html",
  );
  assertEqual(
    join("ver https://example.org/", "Final.html y mas texto"),
    "ver https://example.org/Final.html y mas texto",
  );
  assertEqual(
    join("ver https://example.org/", "Page?id=5"),
    "ver https://example.org/Page?id=5",
  );
});

test("a URL ending in a slash or a query sign takes a single uppercase word or code (E-010)", () => {
  assertEqual(
    join("ver https://example.org/wiki/", "Japon"),
    "ver https://example.org/wiki/Japon",
  );
  assertEqual(
    join("ver https://example.org/watch?v=", "Xy3QaB9"),
    "ver https://example.org/watch?v=Xy3QaB9",
  );
});

test("a URL ending in a slash does not take an entry whose first word has a slash or a dot (E-011)", () => {
  assertEqual(
    join("ver https://example.org/a/", "I/O Systems Inc. (2019). Titulo."),
    "ver https://example.org/a/ I/O Systems Inc. (2019). Titulo.",
  );
  assertEqual(
    join("ver https://example.org/a/", "McDonald.com Inc. (2019). Titulo."),
    "ver https://example.org/a/ McDonald.com Inc. (2019). Titulo.",
  );
  assertEqual(
    join("ver https://example.org/a/", "AT&T Corp. (2019). Titulo."),
    "ver https://example.org/a/ AT&T Corp. (2019). Titulo.",
  );
});

test("a URL ending in a slash does not take an entry whose second word is not uppercase (E-012)", () => {
  assertEqual(
    join("ver https://example.org/a/", "I/O de sistemas (2019). Titulo."),
    "ver https://example.org/a/ I/O de sistemas (2019). Titulo.",
  );
  assertEqual(
    join("ver https://example.org/a/", "McDonald.com y Asociados (2019a)."),
    "ver https://example.org/a/ McDonald.com y Asociados (2019a).",
  );
  // The reported case.
  assertEqual(
    join("ver https://example.org/a/", "AT&T. (2019). Un titulo largo."),
    "ver https://example.org/a/ AT&T. (2019). Un titulo largo.",
  );
});

test("a URL ending in a slash still takes a URL piece followed by plain words (E-012)", () => {
  assertEqual(
    join("ver https://example.org/", "Final.html (consultado el 3 de mayo)"),
    "ver https://example.org/Final.html (consultado el 3 de mayo)",
  );
  assertEqual(
    join("ver https://example.org/", "Page?id=5 y mas texto"),
    "ver https://example.org/Page?id=5 y mas texto",
  );
});

test("a line that is not a URL and ends in a slash keeps its space", () => {
  assertEqual(join("si/", "no"), "si/ no");
});

test("joining keeps one style per character", () => {
  const joined = joinTexts(
    piece("inteligen-", styled("inteligen-", BOLD)),
    piece("cia", styled("cia", ITALIC)),
    collectWords(["inteligencia"]),
  );
  assertEqual(joined.text, "inteligencia");
  assertEqual(joined.styles.length, joined.text.length);
  assertEqual(joined.styles[0], BOLD);
  assertEqual(joined.styles.at(-1), ITALIC);
});

// ---------------------------------------------------------------------------
// Spaces
// ---------------------------------------------------------------------------

test("collapsing spaces keeps one style per character", () => {
  const collapsed = collapseWhitespace("  a   b ", [
    null,
    null,
    BOLD,
    null,
    null,
    null,
    ITALIC,
    null,
  ]);
  assertEqual(collapsed.text, "a b");
  assertEqual(collapsed.styles.length, 3);
  assertEqual(collapsed.styles[0], BOLD);
  assertEqual(collapsed.styles[2], ITALIC);
});

// ---------------------------------------------------------------------------
// Index (RF-12)
// ---------------------------------------------------------------------------

function makeLine(text, y, options = {}) {
  return {
    text,
    styles: plainStyles(text.length),
    calls: [],
    x: options.x ?? 72,
    y,
    size: options.size ?? 12,
  };
}

test("an index line loses its dots and keeps the page number", () => {
  assertDeepEqual(parseLeaderLine("PRESENTACIÓN ......... 7"), {
    title: "PRESENTACIÓN",
    pageLabel: "7",
  });
  assertDeepEqual(parseLeaderLine("Capítulo uno.........12"), {
    title: "Capítulo uno",
    pageLabel: "12",
  });
});

test("a sentence with an ellipsis or a few dots is not an index line", () => {
  assertEqual(parseLeaderLine("Y así sucesivamente..."), null);
  assertEqual(parseLeaderLine("Fin de la frase. Otra frase."), null);
  assertEqual(parseLeaderLine("Cinco puntos ..... no bastan 7"), null);
});

test("index entries are marked and an entry on two lines is joined", () => {
  const lines = markIndexLines([
    makeLine("Introducción ........ 3", 700),
    makeLine("Qué es la inteligencia", 686),
    makeLine("colectiva ........ 12", 672),
    makeLine("Texto normal del libro.", 640),
  ]);
  assertDeepEqual(lines.map((line) => line.text), [
    "Introducción 3",
    "Qué es la inteligencia colectiva 12",
    "Texto normal del libro.",
  ]);
  assertDeepEqual(lines.map((line) => Boolean(line.index)), [
    true,
    true,
    false,
  ]);
  assertEqual(lines[0].styles.length, lines[0].text.length);
});

test("a title that ends in a colon goes on with a lowercase line", () => {
  const lines = markIndexLines([
    makeLine("El objeto del espacio, más allá de las ciencias:", 700),
    makeLine("significación y libertad ........ 120", 686),
  ]);
  assertDeepEqual(lines.map((line) => line.text), [
    "El objeto del espacio, más allá de las ciencias: significación y libertad 120",
  ]);
});

test("a line that ends in a colon is not joined to an entry that starts in uppercase", () => {
  const lines = markIndexLines([
    makeLine("Contenido:", 700),
    makeLine("Introducción ........ 3", 686),
  ]);
  assertDeepEqual(lines.map((line) => line.text), [
    "Contenido:",
    "Introducción 3",
  ]);
});

test("a line with only dots and a number is not an entry of its own", () => {
  const lines = markIndexLines([
    makeLine("Título muy largo de una entrada", 700),
    makeLine("........ 45", 686),
  ]);
  assertDeepEqual(lines.map((line) => line.text), [
    "Título muy largo de una entrada 45",
  ]);
});

// ---------------------------------------------------------------------------
// Bold, italic and calls (RF-10)
// ---------------------------------------------------------------------------

test("bold and italic text is written with asterisks", () => {
  const text = "a bold and italic and both";
  const styles = plainStyles(text.length);
  styles.fill(BOLD, 2, 6);
  styles.fill(ITALIC, 11, 17);
  styles.fill(BOLD_ITALIC, 22, 26);
  assertEqual(
    renderStyled(text, styles),
    "a **bold** and *italic* and ***both***",
  );
});

test("a bold phrase is not closed and opened again at every space", () => {
  const text = "one two three";
  assertEqual(
    renderStyled(text, styled(text, BOLD)),
    "**one two three**",
  );
});

test("text in the body font is never marked", () => {
  const body = getTextStyle({ fontId: "body_font", bold: true, italic: false });
  assertEqual(
    renderStyled("body", styled("body", body), { bodyFontId: "body_font" }),
    "body",
  );
  assertEqual(renderStyled("body", styled("body", body)), "**body**");
});

test("a heading leaves bold and italic out", () => {
  assertEqual(
    renderStyled("Title", styled("Title", BOLD), { formats: false }),
    "Title",
  );
});

test("the marks do not take the spaces around the text", () => {
  const text = " bold ";
  assertEqual(renderStyled(text, styled(text, BOLD)), " **bold** ");
});

test("text that would turn into Markdown gets a backslash at the start", () => {
  assertEqual(
    renderStyled("# not a heading", [], { escapeStart: true }),
    "\\# not a heading",
  );
  assertEqual(renderStyled("# not a heading", []), "# not a heading");
});

test("a call is written as a footnote reference once it has a number", () => {
  const call = { digits: "3", number: null, note: null };
  const styles = plainStyles(5);
  styles[4] = { call };
  assertEqual(renderStyled("word3", styles), "word3");
  call.number = 1;
  assertEqual(renderStyled("word3", styles), "word[^1]");
});
