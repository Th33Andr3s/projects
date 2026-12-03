// Tests of the reader with real PDFs made for this project. They download
// pdf.js from the CDN, so they need internet (D-10): without it they fail with
// a clear warning.

import { convertPagesToMarkdown } from "../js/markdown_converter.js";
import {
  PdfReaderError,
  READER_ERROR,
  readPageGraphics,
  readPdf,
  toTextItems,
} from "../js/pdf_reader.js";
import { buildPdf } from "./pdf_builder.js";
import {
  assertDeepEqual,
  assertEqual,
  assertFailsWithCode,
  assertTrue,
  test,
} from "./test_runner.js";

const OFFLINE_WARNING =
  "SIN CONEXION: las pruebas de lectura de PDF descargan pdf.js de " +
  "cdn.jsdelivr.net y necesitan internet. Revisa tu conexion.";
const POSITION_TOLERANCE = 0.5;
const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const BODY_SIZE = 12;
const TITLE_SIZE = 24;
const HEADER_FOOTER_SIZE = 10;
const MANY_PAGES = 30;

// The reader takes ownership of the buffer it receives, so each read gets a copy.
async function readBytes(bytes, options) {
  try {
    return await readPdf(bytes.slice().buffer, options);
  } catch (error) {
    if (error?.code === READER_ERROR.LIBRARY_UNAVAILABLE) {
      throw new Error(OFFLINE_WARNING);
    }
    throw error;
  }
}

function text(content, y, options = {}) {
  return { text: content, x: 72, y, ...options };
}

function frame(pageNumber, texts) {
  return {
    texts: [
      text("Annual report", 770, { size: HEADER_FOOTER_SIZE }),
      ...texts,
      text(`Page ${pageNumber} of 3`, 40, { size: HEADER_FOOTER_SIZE }),
    ],
  };
}

// A three-page document: a title, a paragraph, two lists, a paragraph that
// continues on the next page, and a header and a footer on every page.
function buildSampleDocument() {
  return buildPdf([
    frame(1, [
      text("Project plan", 700, { size: TITLE_SIZE, font: "bold" }),
      text("This paragraph opens the document and is long enough", 660),
      text("to be the body text of the page.", 645.6),
      text("\u{2022} first bullet", 610),
      text("\u{2022} second bullet", 595.6),
      text("1. first step", 560),
      text("2. second step", 545.6),
      text("A paragraph that is cut at the end of the", 500),
    ]),
    frame(2, [
      text("next page and it ends here.", 700),
      text("Second paragraph of page two.", 660),
    ]),
    frame(3, [text("Final page text.", 700)]),
  ]);
}

const SAMPLE_MARKDOWN = "# Project plan\n\n" +
  "This paragraph opens the document and is long enough " +
  "to be the body text of the page.\n\n" +
  "- first bullet\n- second bullet\n\n" +
  "1. first step\n2. second step\n\n" +
  "A paragraph that is cut at the end of the next page and it ends here.\n\n" +
  "Second paragraph of page two.\n\n" +
  "Final page text.\n";

test("pdf.js loads from the CDN and reads a page (needs internet)", async () => {
  const pdf = buildPdf([{ texts: [text("Hello world", 700)] }]);
  const pages = await readBytes(pdf);
  assertEqual(pages.length, 1);
  assertTrue(pages[0].items.some((item) => item.text.includes("Hello world")));
});

test("the reader returns size, position and font of each text", async () => {
  const pdf = buildPdf([{
    texts: [
      text("Big title", 720, { size: TITLE_SIZE, font: "bold" }),
      text("Body line", 680),
    ],
  }]);
  const [page] = await readBytes(pdf);
  assertEqual(page.pageNumber, 1);
  assertEqual(page.width, PAGE_WIDTH);
  assertEqual(page.height, PAGE_HEIGHT);

  const title = page.items.find((item) => item.text.includes("Big title"));
  const body = page.items.find((item) => item.text.includes("Body line"));
  assertTrue(Math.abs(title.fontSize - TITLE_SIZE) < POSITION_TOLERANCE);
  assertTrue(Math.abs(body.fontSize - BODY_SIZE) < POSITION_TOLERANCE);
  assertTrue(Math.abs(body.x - 72) < POSITION_TOLERANCE, "x of the body text");
  assertTrue(Math.abs(body.y - 680) < POSITION_TOLERANCE, "y of the body text");
  assertTrue(title.y > body.y, "y grows upwards");
  assertTrue(title.fontId !== body.fontId, "bold and regular fonts differ");
  assertTrue(body.width > 0, "text has a width");
});

test("progress goes from 0 to the total, one call per page", async () => {
  const pdf = buildPdf([1, 2, 3].map((n) => ({
    texts: [text(`Page ${n}`, 700)],
  })));
  const calls = [];
  await readBytes(pdf, {
    onProgress: (pagesRead, totalPages) => calls.push([pagesRead, totalPages]),
  });
  assertDeepEqual(calls, [[0, 3], [1, 3], [2, 3], [3, 3]]);
});

test("a page without text comes back with no items", async () => {
  const pdf = buildPdf([
    { texts: [text("Has text", 700)] },
    { texts: [] },
  ]);
  const pages = await readBytes(pdf);
  assertEqual(pages.length, 2);
  assertTrue(pages[0].items.length > 0);
  assertEqual(pages[1].items.length, 0);
  assertEqual(convertPagesToMarkdown(pages).pagesWithoutText, 1);
});

test("a PDF with only drawings has no text on any page", async () => {
  const pages = await readBytes(buildPdf([{ texts: [] }, { texts: [] }]));
  const result = convertPagesToMarkdown(pages);
  assertEqual(result.markdown, "");
  assertEqual(result.pagesWithoutText, 2);
});

test("a sample document goes from PDF to Markdown", async () => {
  const pages = await readBytes(buildSampleDocument());
  assertEqual(convertPagesToMarkdown(pages).markdown, SAMPLE_MARKDOWN);
});

test("a file that is not a PDF fails with invalid_pdf", async () => {
  const garbage = Uint8Array.from(
    "%PDF-1.4\nthis is not a pdf",
    (c) => c.charCodeAt(0),
  );
  await assertFailsWithCode(() => readBytes(garbage), READER_ERROR.INVALID_PDF);
  await assertFailsWithCode(
    () => readBytes(new Uint8Array([1, 2, 3])),
    READER_ERROR.INVALID_PDF,
  );
});

test("a PDF protected with a password fails with password_protected", async () => {
  // tests/password_protected.pdf: one page, RC4 40-bit encryption, user
  // password "secret". Made with a throwaway script; its content is invented.
  const response = await fetch("./password_protected.pdf");
  assertTrue(response.ok, "the password fixture can be fetched");
  const bytes = new Uint8Array(await response.arrayBuffer());
  await assertFailsWithCode(
    () => readBytes(bytes),
    READER_ERROR.PASSWORD_PROTECTED,
  );
});

test("a signal aborted before reading fails with cancelled", async () => {
  const controller = new AbortController();
  controller.abort();
  await assertFailsWithCode(
    () => readBytes(buildSampleDocument(), { signal: controller.signal }),
    READER_ERROR.CANCELLED,
  );
});

test("cancelling in the middle stops the reading", async () => {
  const pdf = buildPdf(
    Array.from({ length: MANY_PAGES }, (_, index) => ({
      texts: [text(`Page ${index + 1}`, 700)],
    })),
  );
  const controller = new AbortController();
  const pagesReported = [];
  await assertFailsWithCode(
    () =>
      readBytes(pdf, {
        signal: controller.signal,
        onProgress: (pagesRead) => {
          pagesReported.push(pagesRead);
          if (pagesRead === 2) controller.abort();
        },
      }),
    READER_ERROR.CANCELLED,
  );
  assertEqual(Math.max(...pagesReported), 2, "no page after the cancel");
});

test("reader errors are PdfReaderError with a code", async () => {
  try {
    await readBytes(new Uint8Array([1, 2, 3]));
  } catch (error) {
    assertTrue(error instanceof PdfReaderError);
    assertEqual(error.code, READER_ERROR.INVALID_PDF);
    return;
  }
  throw new Error("expected an error");
});

// The next tests need no PDF and no internet.

const FLIP_VERTICAL = [1, 0, 0, -1, 0, PAGE_HEIGHT];

test("text positions are converted to a y axis that grows upwards", () => {
  const items = toTextItems(
    [{
      str: "Hi",
      transform: [12, 0, 0, 12, 72, 700],
      width: 14,
      fontName: "g_d0_f1",
      hasEOL: true,
    }],
    FLIP_VERTICAL,
    PAGE_HEIGHT,
  );
  assertDeepEqual(items, [{
    text: "Hi",
    x: 72,
    y: 700,
    width: 14,
    fontSize: 12,
    fontId: "g_d0_f1",
    endsLine: true,
    bold: false,
    italic: false,
  }]);
});

test("marked-content entries, zero-size text and slanted text are skipped", () => {
  const items = toTextItems(
    [
      { type: "beginMarkedContent", id: "p1" },
      { str: "zero", transform: [0, 0, 0, 0, 10, 10], width: 0 },
      { str: "slanted", transform: [0, 12, -12, 0, 10, 10], width: 40 },
      { str: "kept", transform: [12, 0, 0, 12, 10, 10], width: 24 },
    ],
    FLIP_VERTICAL,
    PAGE_HEIGHT,
  );
  assertDeepEqual(items.map((item) => item.text), ["kept"]);
});

test("a page shown rotated by 90 degrees keeps its horizontal text", () => {
  // Viewport transform of a page turned 90 degrees, and text that runs up the
  // page in its own coordinates, so it reads horizontally once rotated.
  const rotatedViewport = [0, 1, 1, 0, 0, 0];
  const rotatedHeight = PAGE_WIDTH;
  const items = toTextItems(
    [
      { str: "turned", transform: [0, 12, -12, 0, 100, 50], width: 36 },
      { str: "upright", transform: [12, 0, 0, 12, 10, 20], width: 40 },
    ],
    rotatedViewport,
    rotatedHeight,
  );
  assertEqual(items.length, 1);
  assertEqual(items[0].text, "turned");
  assertEqual(items[0].x, 50);
  assertEqual(items[0].y, rotatedHeight - 100);
  assertEqual(items[0].fontSize, 12);
});

// ---------------------------------------------------------------------------
// Phase 2: font styles, images and drawn shapes
// ---------------------------------------------------------------------------

const BOX_TOLERANCE = 1;

function assertBoxNear(actual, expected, message = "") {
  for (const key of ["x", "y", "width", "height"]) {
    assertTrue(
      Math.abs(actual[key] - expected[key]) <= BOX_TOLERANCE,
      `${message} ${key}: expected ${expected[key]} but got ${actual[key]}`,
    );
  }
}

test("bold and italic text carry their style, regular text does not", async () => {
  const bytes = buildPdf([{
    texts: [
      text("plain words", 700),
      text("bold words", 680, { font: "bold" }),
      text("italic words", 660, { font: "italic" }),
    ],
  }]);
  const [page] = await readBytes(bytes);
  const byText = (content) => page.items.find((item) => item.text === content);
  assertEqual(byText("plain words").bold, false);
  assertEqual(byText("plain words").italic, false);
  assertEqual(byText("bold words").bold, true);
  assertEqual(byText("bold words").italic, false);
  assertEqual(byText("italic words").bold, false);
  assertEqual(byText("italic words").italic, true);
});

test("an image is read as a box in page coordinates", async () => {
  const bytes = buildPdf([{
    texts: [text("caption", 300)],
    images: [{ x: 100, y: 400, width: 200, height: 150 }],
  }]);
  const [page] = await readBytes(bytes);
  assertEqual(page.images.length, 1);
  assertBoxNear(page.images[0], { x: 100, y: 400, width: 200, height: 150 });
  assertEqual(page.graphicsFailed, false);
});

test("rectangles and lines are read as shapes, not as images", async () => {
  const bytes = buildPdf([{
    texts: [text("table", 700)],
    rectangles: [{ x: 50, y: 100, width: 40, height: 20 }],
    lines: [{ x1: 60, y1: 500, x2: 260, y2: 500, thickness: 1 }],
  }]);
  const [page] = await readBytes(bytes);
  assertEqual(page.images.length, 0);
  assertEqual(page.shapes.length, 2);
  assertBoxNear(page.shapes[0], { x: 50, y: 100, width: 40, height: 20 });
  const line = page.shapes[1];
  assertTrue(Math.abs(line.width - 200) <= BOX_TOLERANCE, "line width");
  assertTrue(
    Math.abs(line.y + line.height / 2 - 500) <= BOX_TOLERANCE,
    "line y",
  );
});

test("a page with text only has no images and no shapes", async () => {
  const [page] = await readBytes(
    buildPdf([{ texts: [text("only text", 700)] }]),
  );
  assertDeepEqual(page.images, []);
  assertDeepEqual(page.shapes, []);
  assertEqual(page.graphicsFailed, false);
});

test("a page whose graphics cannot be read is a soft failure", async () => {
  const brokenPage = {
    getOperatorList: () => {
      const error = new Error("broken page");
      error.name = "InvalidPDFException";
      return Promise.reject(error);
    },
  };
  const result = await readPageGraphics(brokenPage, { OPS: {} }, {}, new Set());
  assertEqual(result, null);
});

test("running out of memory while reading graphics is not hidden", async () => {
  const hungryPage = {
    getOperatorList: () => Promise.reject(new RangeError("too big")),
  };
  await assertFailsWithCode(
    () => readPageGraphics(hungryPage, { OPS: {} }, {}, new Set()),
    READER_ERROR.OUT_OF_MEMORY,
  );
});

test("cancelling while reading graphics is not hidden", async () => {
  const controller = new AbortController();
  controller.abort();
  const page = {
    getOperatorList: () => Promise.reject(new Error("aborted")),
  };
  await assertFailsWithCode(
    () => readPageGraphics(page, { OPS: {} }, {}, new Set(), controller.signal),
    READER_ERROR.CANCELLED,
  );
});

test("cancelling does not wait for a page whose operations never arrive", async () => {
  const controller = new AbortController();
  const stuckPage = { getOperatorList: () => new Promise(() => {}) };
  const reading = readPageGraphics(
    stuckPage,
    { OPS: {} },
    {},
    new Set(),
    controller.signal,
  );
  controller.abort();
  await assertFailsWithCode(() => reading, READER_ERROR.CANCELLED);
});
