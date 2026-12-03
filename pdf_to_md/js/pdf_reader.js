// The only module that knows pdf.js (architecture, section 2). It reads a PDF
// page by page and returns pages in the format of markdown_converter.js.
// pdf.js errors never leave this module: they are translated to the codes of
// READER_ERROR.
//
// The version of pdf.js is written only in the import map of the page; every
// other address is built from it.
//
// Phase 2 (D-24) reads, besides the text, the list of drawing operations of
// each page: the real names of the fonts (bold and italic), where the images
// are and which lines and boxes are drawn.

import { MAX_SHAPES_PER_PAGE } from "./conversion_settings.js";

export const READER_ERROR = Object.freeze({
  LIBRARY_UNAVAILABLE: "library_unavailable",
  BROWSER_UNSUPPORTED: "browser_unsupported",
  INVALID_PDF: "invalid_pdf",
  PASSWORD_PROTECTED: "password_protected",
  OUT_OF_MEMORY: "out_of_memory",
  CANCELLED: "cancelled",
});

// pdf.js verbosity level that only reports errors, so its own warnings do
// not reach the browser console.
const PDFJS_VERBOSITY_ERRORS_ONLY = 0;

// Text turned more than this (as a share of its own width) is not horizontal
// on the page, for example a watermark on the margin, and is left out.
const MAX_SLOPE_RATIO = 0.1;

// Codes of the path data inside a `constructPath` operation of pdf.js 6.5.438
// (read on real PDFs: 0, 1 and 4 for rectangles; 2 and 3 for curves). Each code
// is followed by this many numbers. An unknown code stops the reading of that
// path, which then counts as a single box.
const PATH_MOVE_TO = 0;
const PATH_LINE_TO = 1;
const PATH_CURVE_TO = 2;
const PATH_QUAD_TO = 3;
const PATH_CLOSE = 4;
const PATH_CODE_LENGTHS = new Map([
  [PATH_MOVE_TO, 2],
  [PATH_LINE_TO, 2],
  [PATH_CURVE_TO, 6],
  [PATH_QUAD_TO, 4],
  [PATH_CLOSE, 0],
]);
// A path with at most this many points whose corners sit on two x values and
// two y values is one rectangle (four corners, plus the one that closes it).
const RECTANGLE_MAX_POINTS = 5;
const RECTANGLE_MAX_DISTINCT_VALUES = 2;
// Two coordinates closer than this (in path units) are the same value.
const COORDINATE_TOLERANCE = 1e-6;

const IDENTITY_MATRIX = [1, 0, 0, 1, 0, 0];
const WORKER_PATH = "legacy/build/pdf.worker.min.mjs";
const INVALID_PDF_NAMES = new Set([
  "InvalidPDFException",
  "MissingPDFException",
  "FormatError",
]);
const OUT_OF_MEMORY_PATTERN = /memory|allocat/i;

export class PdfReaderError extends Error {
  constructor(code, cause) {
    super(code, { cause });
    this.name = "PdfReaderError";
    this.code = code;
  }
}

let libraryPromise = null;

function toLibraryError(error) {
  // A browser too old for the library fails to parse it; a network failure is
  // a TypeError from the module loader.
  return new PdfReaderError(
    error instanceof SyntaxError
      ? READER_ERROR.BROWSER_UNSUPPORTED
      : READER_ERROR.LIBRARY_UNAVAILABLE,
    error,
  );
}

function loadLibrary() {
  if (!libraryPromise) {
    libraryPromise = import("pdfjs")
      .then((library) => {
        library.GlobalWorkerOptions.workerSrc = new URL(
          WORKER_PATH,
          import.meta.resolve("pdfjs/"),
        ).href;
        return library;
      })
      .catch((error) => {
        libraryPromise = null;
        throw toLibraryError(error);
      });
  }
  return libraryPromise;
}

function toReaderError(error, signal) {
  if (error instanceof PdfReaderError) return error;
  if (signal?.aborted) return new PdfReaderError(READER_ERROR.CANCELLED, error);
  if (error?.name === "PasswordException") {
    return new PdfReaderError(READER_ERROR.PASSWORD_PROTECTED, error);
  }
  if (INVALID_PDF_NAMES.has(error?.name)) {
    return new PdfReaderError(READER_ERROR.INVALID_PDF, error);
  }
  if (
    error instanceof RangeError || OUT_OF_MEMORY_PATTERN.test(error?.message)
  ) {
    return new PdfReaderError(READER_ERROR.OUT_OF_MEMORY, error);
  }
  // Anything else means pdf.js could not make sense of the file.
  return new PdfReaderError(READER_ERROR.INVALID_PDF, error);
}

function throwIfCancelled(signal) {
  if (signal?.aborted) throw new PdfReaderError(READER_ERROR.CANCELLED);
}

// Same product of two 2D transformation matrices that pdf.js uses.
function multiplyMatrices(first, second) {
  return [
    first[0] * second[0] + first[2] * second[1],
    first[1] * second[0] + first[3] * second[1],
    first[0] * second[2] + first[2] * second[3],
    first[1] * second[2] + first[3] * second[3],
    first[0] * second[4] + first[2] * second[5] + first[4],
    first[1] * second[4] + first[3] * second[5] + first[5],
  ];
}

/**
 * Turns the text items of pdf.js into the text items of the converter: x and y
 * in points on the page as it is shown, y growing upwards.
 *
 * @param {Array} rawItems Items from `page.getTextContent()`.
 * @param {number[]} viewportTransform `viewport.transform` of the page at scale 1.
 * @param {number} pageHeight Height of the page as it is shown.
 * @param {Map<string, {bold: boolean, italic: boolean}>} fontStyles Style of
 *   each font id, from the real font names (see `fontNameToStyle`).
 */
export function toTextItems(
  rawItems,
  viewportTransform,
  pageHeight,
  fontStyles = new Map(),
) {
  const items = [];
  for (const raw of rawItems) {
    // Marked-content entries have no text or position.
    if (typeof raw.str !== "string" || !Array.isArray(raw.transform)) continue;

    const matrix = multiplyMatrices(viewportTransform, raw.transform);
    const fontSize = Math.hypot(matrix[2], matrix[3]);
    const isHorizontal =
      Math.abs(matrix[1]) <= MAX_SLOPE_RATIO * Math.abs(matrix[0]);
    if (fontSize <= 0 || !isHorizontal) continue;

    items.push({
      text: raw.str,
      x: matrix[4],
      y: pageHeight - matrix[5],
      width: raw.width,
      fontSize,
      fontId: raw.fontName,
      endsLine: raw.hasEOL === true,
      bold: fontStyles.get(raw.fontName)?.bold === true,
      italic: fontStyles.get(raw.fontName)?.italic === true,
    });
  }
  return items;
}

const BOLD_FONT_PATTERN = /bold|black|heavy|demi/i;
const ITALIC_FONT_PATTERN = /italic|oblique/i;

/**
 * Deduces bold and italic from the real name of a font, for example
 * `AAAAAA+TimesNewRomanPS-BoldItalicMT`. pdf.js gives that name only when the
 * document is opened with `fontExtraProperties`.
 */
export function fontNameToStyle(name) {
  const fontName = typeof name === "string" ? name : "";
  return {
    bold: BOLD_FONT_PATTERN.test(fontName),
    italic: ITALIC_FONT_PATTERN.test(fontName),
  };
}

function boxFromPoints(points) {
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

function countDistinct(values) {
  const distinct = [];
  for (const value of values) {
    if (
      !distinct.some((other) => Math.abs(other - value) <= COORDINATE_TOLERANCE)
    ) {
      distinct.push(value);
    }
  }
  return distinct.length;
}

// A subpath that is a rectangle gives one box; any other gives one box per
// straight segment (a drawn line is a segment) or one box for a curve.
function subpathToPointGroups(points, hasCurve) {
  if (hasCurve) return [points];
  const isRectangle = points.length >= 3 &&
    points.length <= RECTANGLE_MAX_POINTS &&
    countDistinct(points.map((point) => point[0])) <=
      RECTANGLE_MAX_DISTINCT_VALUES &&
    countDistinct(points.map((point) => point[1])) <=
      RECTANGLE_MAX_DISTINCT_VALUES;
  if (isRectangle) return [points];
  const groups = [];
  for (let index = 1; index < points.length; index++) {
    groups.push([points[index - 1], points[index]]);
  }
  return groups.length > 0 ? groups : [points];
}

/**
 * Splits the encoded data of a path into groups of points, in path units: one
 * group for each rectangle, straight segment or curve.
 */
export function pathToPointGroups(data) {
  const groups = [];
  let points = [];
  let hasCurve = false;
  const flush = () => {
    if (points.length > 0) {
      groups.push(...subpathToPointGroups(points, hasCurve));
    }
    points = [];
    hasCurve = false;
  };

  let index = 0;
  while (index < data.length) {
    const code = data[index];
    const length = PATH_CODE_LENGTHS.get(code);
    if (length === undefined) {
      // Unknown code: the rest of the data cannot be read, so what is left is
      // taken as one shape.
      const rest = data.slice(index + 1);
      for (let at = 0; at + 1 < rest.length; at += 2) {
        points.push([rest[at], rest[at + 1]]);
      }
      hasCurve = true;
      break;
    }
    const numbers = data.slice(index + 1, index + 1 + length);
    if (code === PATH_MOVE_TO) {
      flush();
      points.push([numbers[0], numbers[1]]);
    } else if (code === PATH_LINE_TO) {
      points.push([numbers[0], numbers[1]]);
    } else if (code === PATH_CURVE_TO || code === PATH_QUAD_TO) {
      hasCurve = true;
      for (let at = 0; at + 1 < numbers.length; at += 2) {
        points.push([numbers[at], numbers[at + 1]]);
      }
    }
    index += 1 + length;
  }
  flush();
  return groups;
}

// Corners of a rectangle of the page as it is shown, with y growing upwards.
function toPageBox(points, matrix, pageHeight) {
  return boxFromPoints(points.map(([x, y]) => [
    matrix[0] * x + matrix[2] * y + matrix[4],
    pageHeight - (matrix[1] * x + matrix[3] * y + matrix[5]),
  ]));
}

const UNIT_SQUARE = [[0, 0], [1, 0], [0, 1], [1, 1]];

/**
 * Reads where the images are and which lines and boxes are drawn, from the
 * list of operations of a page. Only the places are kept: the content of an
 * image is never read (RNF-01, RNF-02).
 *
 * @param {{fnArray: number[], argsArray: Array}} operatorList From `page.getOperatorList()`.
 * @param {object} ops The `OPS` table of pdf.js.
 * @param {number[]} viewportTransform `viewport.transform` of the page at scale 1.
 * @param {number} pageHeight Height of the page as it is shown.
 * @returns {{images: Array, shapes: Array, tooManyShapes: boolean}} Boxes as
 *   `{x, y, width, height}` with y of the bottom edge, growing upwards.
 */
export function extractGraphics(
  operatorList,
  ops,
  viewportTransform,
  pageHeight,
) {
  const imageOps = new Set([
    ops.paintImageXObject,
    ops.paintInlineImageXObject,
    ops.paintImageMaskXObject,
  ]);
  const paintOps = new Set([
    ops.stroke,
    ops.closeStroke,
    ops.fill,
    ops.eoFill,
    ops.fillStroke,
    ops.eoFillStroke,
    ops.closeFillStroke,
    ops.closeEOFillStroke,
  ]);

  const images = [];
  const shapes = [];
  let tooManyShapes = false;
  const stack = [];
  let matrix = IDENTITY_MATRIX;
  const toPage = (points) =>
    toPageBox(
      points,
      multiplyMatrices(viewportTransform, matrix),
      pageHeight,
    );

  const { fnArray, argsArray } = operatorList;
  for (let index = 0; index < fnArray.length; index++) {
    const operation = fnArray[index];
    const args = argsArray[index];
    if (operation === ops.save) {
      stack.push(matrix);
    } else if (operation === ops.restore) {
      matrix = stack.pop() ?? matrix;
    } else if (operation === ops.transform) {
      matrix = multiplyMatrices(matrix, args);
    } else if (operation === ops.paintFormXObjectBegin) {
      stack.push(matrix);
      if (Array.isArray(args?.[0])) matrix = multiplyMatrices(matrix, args[0]);
    } else if (operation === ops.paintFormXObjectEnd) {
      matrix = stack.pop() ?? matrix;
    } else if (imageOps.has(operation)) {
      images.push(toPage(UNIT_SQUARE));
    } else if (operation === ops.constructPath && paintOps.has(args?.[0])) {
      for (const points of pathToPointGroups(args[1]?.[0] ?? [])) {
        if (shapes.length >= MAX_SHAPES_PER_PAGE) {
          tooManyShapes = true;
          break;
        }
        shapes.push(toPage(points));
      }
    }
  }
  return { images, shapes, tooManyShapes };
}

// When the task is destroyed to cancel, pdf.js can leave the request for the
// operations of a page unanswered, so the wait is cut by the signal itself.
function rejectWhenAborted(promise, signal) {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new PdfReaderError(READER_ERROR.CANCELLED));
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() =>
      signal.removeEventListener("abort", onAbort)
    );
  });
}

/**
 * Reads the graphics and the font styles of a page. A failure that is about
 * the page (not about memory or about cancelling) is a soft one: it returns
 * null and the page is converted with its text only (D-29).
 */
export async function readPageGraphics(
  page,
  library,
  viewport,
  fontIds,
  signal,
) {
  try {
    const operatorList = await rejectWhenAborted(
      page.getOperatorList(),
      signal,
    );
    const graphics = extractGraphics(
      operatorList,
      library.OPS,
      viewport.transform,
      viewport.height,
    );
    const fontStyles = new Map();
    for (const fontId of fontIds) {
      fontStyles.set(
        fontId,
        fontNameToStyle(page.commonObjs.get(fontId)?.name),
      );
    }
    return { ...graphics, fontStyles };
  } catch (error) {
    const readerError = toReaderError(error, signal);
    if (readerError.code === READER_ERROR.INVALID_PDF) return null;
    throw readerError;
  }
}

/**
 * Reads every page of a PDF.
 *
 * @param {ArrayBuffer} buffer The file. pdf.js takes ownership of it.
 * @param {{onProgress?: function(number, number): void, signal?: AbortSignal}} options
 *   `onProgress(pagesRead, totalPages)` is called once after opening the
 *   document and once after each page. Aborting the signal cancels the read.
 * @returns {Promise<Array>} Pages in the format of markdown_converter.js.
 * @throws {PdfReaderError} With one of the codes of READER_ERROR.
 */
export async function readPdf(buffer, { onProgress, signal } = {}) {
  throwIfCancelled(signal);
  const library = await loadLibrary();
  throwIfCancelled(signal);

  const base = import.meta.resolve("pdfjs/");
  const task = library.getDocument({
    data: new Uint8Array(buffer),
    cMapUrl: new URL("cmaps/", base).href,
    cMapPacked: true,
    standardFontDataUrl: new URL("standard_fonts/", base).href,
    wasmUrl: new URL("wasm/", base).href,
    verbosity: PDFJS_VERBOSITY_ERRORS_ONLY,
    // The real names of the fonts tell bold and italic (RF-10).
    fontExtraProperties: true,
    // Stops pdf.js from loading a font from the CDN, which the content security
    // policy would block with an error in the console (RNF-09).
    disableFontFace: true,
  });

  // The destroy promise is not awaited here: a failure while tearing down a
  // task that is already being abandoned has nothing useful to report.
  const destroyTask = () => task.destroy().catch(() => {});
  const cancel = () => void destroyTask();
  signal?.addEventListener("abort", cancel, { once: true });

  try {
    const document = await task.promise;
    const totalPages = document.numPages;
    onProgress?.(0, totalPages);

    const pages = [];
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
      throwIfCancelled(signal);
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const fontIds = new Set(
        content.items.map((raw) => raw.fontName).filter(Boolean),
      );
      const graphics = await readPageGraphics(
        page,
        library,
        viewport,
        fontIds,
        signal,
      );
      pages.push({
        pageNumber,
        width: viewport.width,
        height: viewport.height,
        items: toTextItems(
          content.items,
          viewport.transform,
          viewport.height,
          graphics?.fontStyles,
        ),
        images: graphics?.images ?? [],
        // A page with too many strokes (a map, for example) is not read for
        // tables: its shapes are left out.
        shapes: graphics && !graphics.tooManyShapes ? graphics.shapes : [],
        graphicsFailed: graphics === null,
      });
      // Frees what pdf.js keeps for the page, so a long book does not pile up.
      page.cleanup();
      onProgress?.(pageNumber, totalPages);
    }
    return pages;
  } catch (error) {
    throw toReaderError(error, signal);
  } finally {
    signal?.removeEventListener("abort", cancel);
    await destroyTask();
  }
}
