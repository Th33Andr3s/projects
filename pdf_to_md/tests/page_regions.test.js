// Tests of tables, images and figures (RF-13, RF-14): pages written by hand
// with boxes and text, no PDF involved.

import {
  extractTables,
  findRepeatedImages,
  planPageRegions,
  tableToMarkdown,
} from "../js/page_regions.js";
import { plainStyles } from "../js/inline_text.js";
import { assertDeepEqual, assertEqual, test } from "./test_runner.js";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const BODY_SIZE = 12;
const LEADING = 14.4;
const RULE_THICKNESS = 0.5;
const LEFT = 72;
const MARKS = {
  image: (caption) => `[Imagen: ${caption}]`,
  imageWithoutCaption: "[Imagen]",
  tableNotRebuilt: "[Tabla: no se pudo reconstruir]",
};

function makePage(options = {}) {
  return {
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    items: options.items ?? [],
    shapes: options.shapes ?? [],
    images: options.images ?? [],
  };
}

function textItem(text, x, y, size = 10) {
  return { text, x, y, width: text.length * size * 0.5, fontSize: size };
}

function horizontalRule(x1, x2, y) {
  return { x: x1, y, width: x2 - x1, height: RULE_THICKNESS };
}

function verticalRule(x, y1, y2) {
  return { x, y: y1, width: RULE_THICKNESS, height: y2 - y1 };
}

function makeLine(text, y, size = 10) {
  return {
    text,
    styles: plainStyles(text.length),
    calls: [],
    x: LEFT,
    xEnd: LEFT + text.length * size * 0.5,
    y,
    size,
    fontId: "body_font",
    fontShare: 1,
    startsWithEmptyItem: false,
  };
}

function plan(page, lines, tables = [], repeatedImages = new Set()) {
  return planPageRegions({
    page,
    lines,
    tables,
    bodySize: BODY_SIZE,
    leading: LEADING,
    repeatedImages,
    marks: MARKS,
  });
}

// ---------------------------------------------------------------------------
// Tables (RF-14)
// ---------------------------------------------------------------------------

function gridPage(cells) {
  // A grid of three columns' edges at 72, 222 and 372, rows at 600, 580, 560.
  const shapes = [
    horizontalRule(72, 372, 600),
    horizontalRule(72, 372, 580),
    horizontalRule(72, 372, 560),
    verticalRule(72, 560, 600),
    verticalRule(222, 560, 600),
    verticalRule(372, 560, 600),
  ];
  const items = [
    textItem(cells[0][0], 80, 585),
    textItem(cells[0][1], 230, 585),
    textItem(cells[1][0], 80, 565),
    textItem(cells[1][1], 230, 565),
  ];
  return makePage({ items, shapes });
}

test("a grid of lines is a Markdown table with its first row as header", () => {
  const page = gridPage([["Name", "Age"], ["Ann", "30"]]);
  const { tables, items } = extractTables(page);
  assertEqual(tables.length, 1);
  assertEqual(
    tables[0].markdown,
    "| Name | Age |\n| --- | --- |\n| Ann | 30 |",
  );
  assertEqual(items.length, 0);
});

test("a pipe inside a cell is escaped", () => {
  const { tables } = extractTables(gridPage([["a|b", "x"], ["y", "z"]]));
  assertEqual(tables[0].markdown.split("\n")[0], "| a\\|b | x |");
});

test("rules with no vertical lines make a table split where the segments meet", () => {
  const shapes = [
    horizontalRule(72, 222, 600),
    horizontalRule(222, 372, 600),
    horizontalRule(72, 222, 580),
    horizontalRule(222, 372, 580),
    horizontalRule(72, 222, 560),
    horizontalRule(222, 372, 560),
  ];
  const items = [
    textItem("Item", 80, 585),
    textItem("Price", 230, 585),
    textItem("Pen", 80, 565),
    textItem("2", 230, 565),
  ];
  const { tables } = extractTables(makePage({ items, shapes }));
  assertEqual(tables.length, 1);
  assertEqual(
    tables[0].markdown,
    "| Item | Price |\n| --- | --- |\n| Pen | 2 |",
  );
});

test("a single rule is not a table and its text stays in the page", () => {
  const page = makePage({
    items: [textItem("Under a rule", 80, 585)],
    shapes: [horizontalRule(72, 372, 600)],
  });
  const { tables, items } = extractTables(page);
  assertEqual(tables.length, 0);
  assertEqual(items.length, 1);
});

test("a page with no shapes has no tables", () => {
  const { tables, items } = extractTables(
    makePage({ items: [textItem("text", 80, 585)] }),
  );
  assertEqual(tables.length, 0);
  assertEqual(items.length, 1);
});

test("a grid with one column only is not a table", () => {
  const page = makePage({
    items: [textItem("one", 80, 585), textItem("two", 80, 565)],
    shapes: [
      horizontalRule(72, 222, 600),
      horizontalRule(72, 222, 580),
      horizontalRule(72, 222, 560),
      verticalRule(72, 560, 600),
      verticalRule(222, 560, 600),
    ],
  });
  assertEqual(extractTables(page).tables.length, 0);
});

test("a table with no header row leaves the header empty", () => {
  assertEqual(
    tableToMarkdown([["a", "b"], ["c", "d"]], false),
    "|  |  |\n| --- | --- |\n| a | b |\n| c | d |",
  );
});

// ---------------------------------------------------------------------------
// Images (RF-13)
// ---------------------------------------------------------------------------

const PICTURE = { x: LEFT, y: 400, width: 200, height: 150 };

test("an image with its caption below becomes one mark with the caption", () => {
  const lines = [
    makeLine("Text before.", 700),
    makeLine("Figura 1. Mapa de la ciudad", 380),
    makeLine("Text after.", 340),
  ];
  const result = plan(makePage({ images: [PICTURE] }), lines);
  assertDeepEqual(result.map((line) => line.text), [
    "Text before.",
    "[Imagen: Figura 1. Mapa de la ciudad]",
    "Text after.",
  ]);
});

test("a closing bracket inside a caption is escaped in the mark (O-5)", () => {
  const lines = [makeLine("Figura 3. Rango [1, 5] medido", 380)];
  const result = plan(makePage({ images: [PICTURE] }), lines);
  assertDeepEqual(result.map((line) => line.text), [
    "[Imagen: Figura 3. Rango [1, 5\\] medido]",
  ]);
});

test("an image with its caption above is found too", () => {
  const lines = [makeLine("Figura 2. Vista aérea", 570)];
  const result = plan(makePage({ images: [PICTURE] }), lines);
  assertDeepEqual(result.map((line) => line.text), [
    "[Imagen: Figura 2. Vista aérea]",
  ]);
});

test("an image with no caption is the mark without a caption", () => {
  const result = plan(makePage({ images: [PICTURE] }), [
    makeLine("Some text.", 700),
  ]);
  assertDeepEqual(result.map((line) => line.text), [
    "Some text.",
    "[Imagen]",
  ]);
});

test("a caption far from the image is not its caption", () => {
  const lines = [makeLine("Figura 3. Lejos", 100)];
  const result = plan(makePage({ images: [PICTURE] }), lines);
  assertDeepEqual(result.map((line) => line.text), [
    "[Imagen]",
    "Figura 3. Lejos",
  ]);
});

test("layers of one image count as a single image", () => {
  const layers = [PICTURE, { ...PICTURE, x: PICTURE.x + 1 }];
  const result = plan(makePage({ images: layers }), []);
  assertEqual(result.length, 1);
});

test("a tiny image is ignored", () => {
  const result = plan(
    makePage({ images: [{ x: 100, y: 400, width: 5, height: 5 }] }),
    [makeLine("Text.", 700)],
  );
  assertDeepEqual(result.map((line) => line.text), ["Text."]);
});

test("a full-page image under text is a scan and is ignored", () => {
  const scan = { x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT };
  const withText = plan(makePage({ images: [scan] }), [makeLine("Text.", 700)]);
  assertDeepEqual(withText.map((line) => line.text), ["Text."]);
  const withoutText = plan(makePage({ images: [scan] }), []);
  assertDeepEqual(withoutText.map((line) => line.text), ["[Imagen]"]);
});

test("an image that repeats in the header of many pages is a logo", () => {
  const logo = { x: 50, y: 740, width: 60, height: 30 };
  const pages = Array.from(
    { length: 6 },
    () => makePage({ images: [logo] }),
  );
  const repeated = findRepeatedImages(pages);
  assertEqual(repeated.size, 1);
  const result = plan(pages[0], [], [], repeated);
  assertEqual(result.length, 0);
});

test("an image that shows up in one page only is not a logo", () => {
  const logo = { x: 50, y: 740, width: 60, height: 30 };
  const pages = [
    makePage({ images: [logo] }),
    makePage(),
    makePage(),
    makePage(),
  ];
  assertEqual(findRepeatedImages(pages).size, 0);
});

test("a drawn diagram with a caption is one mark", () => {
  const boxes = [
    { x: 100, y: 500, width: 80, height: 40 },
    { x: 220, y: 500, width: 80, height: 40 },
    { x: 340, y: 500, width: 80, height: 40 },
  ];
  const lines = [makeLine("Figura 4. Proceso en tres pasos", 470)];
  const result = plan(makePage({ shapes: boxes }), lines);
  assertDeepEqual(result.map((line) => line.text), [
    "[Imagen: Figura 4. Proceso en tres pasos]",
  ]);
});

test("a drawn box without a figure caption is not an image", () => {
  const result = plan(
    makePage({ shapes: [{ x: 100, y: 500, width: 80, height: 40 }] }),
    [makeLine("Text.", 700)],
  );
  assertDeepEqual(result.map((line) => line.text), ["Text."]);
});

test("a figure label with the title on the next line is joined", () => {
  const lines = [
    makeLine("Figura 5", 380),
    makeLine("Ventas por año", 366),
  ];
  const result = plan(makePage({ images: [PICTURE] }), lines);
  assertDeepEqual(result.map((line) => line.text), [
    "[Imagen: Figura 5. Ventas por año]",
  ]);
});

// ---------------------------------------------------------------------------
// Table captions
// ---------------------------------------------------------------------------

test("a table caption with no table nearby leaves the not-rebuilt mark", () => {
  const result = plan(makePage(), [makeLine("Tabla 1. Ventas", 600)]);
  assertDeepEqual(result.map((line) => line.text), [
    "Tabla 1. Ventas",
    "[Tabla: no se pudo reconstruir]",
  ]);
});

test("a table caption with its table below leaves no mark", () => {
  const page = gridPage([["Name", "Age"], ["Ann", "30"]]);
  const { tables } = extractTables(page);
  const result = plan(page, [makeLine("Tabla 1. Personas", 620)], tables);
  assertDeepEqual(result.map((line) => line.kind ?? "text"), [
    "caption",
    "table",
  ]);
  assertEqual(result[0].text, "Tabla 1. Personas");
});
