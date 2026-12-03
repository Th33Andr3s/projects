// The only module that knows pdf.js (architecture, section 2). It reads a PDF
// page by page and returns pages in the format of markdown_converter.js.
// pdf.js errors never leave this module: they are translated to the codes of
// READER_ERROR.
//
// The version of pdf.js is written only in the import map of the page; every
// other address is built from it.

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
 */
export function toTextItems(rawItems, viewportTransform, pageHeight) {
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
    });
  }
  return items;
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
      pages.push({
        pageNumber,
        width: viewport.width,
        height: viewport.height,
        items: toTextItems(content.items, viewport.transform, viewport.height),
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
