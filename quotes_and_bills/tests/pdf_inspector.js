// Helpers to look inside the PDF files that js/pdf_writer.js generates.
//
// There are two independent ways to read them (architecture, section 10.4):
//
// 1. The bytes, with the functions of the first part of this file: the header,
//    the xref table, every /Length, the JPEG bytes and the text strings.
// 2. A real PDF reader, pdf.js, in the second part. It repairs a damaged xref
//    table, so it cannot watch the structure; but it shows that another program
//    opens the file and finds the same texts, pages and images.

const XREF_ENTRY_LENGTH = 20;
const STREAM_START = "\nstream\n";
const STREAM_END = "\nendstream\nendobj\n";
const FONT_NAMES = { F1: "regular", F2: "bold" };

// ---------------------------------------------------------------------------
// Bytes
// ---------------------------------------------------------------------------

// A string where every character is one byte (0 to 255), so that offsets in
// the text are offsets in the file.
export function to_latin1(bytes) {
  let text = "";
  const chunk_size = 8192;
  for (let start = 0; start < bytes.length; start += chunk_size) {
    text += String.fromCharCode(...bytes.subarray(start, start + chunk_size));
  }
  return text;
}

// Reads the xref table the way a reader does: `startxref` says where it is,
// and every entry has exactly 20 bytes. Throws if the file does not follow the
// format.
export function parse_xref(bytes) {
  const text = to_latin1(bytes);
  const start_index = text.lastIndexOf("startxref\n");
  if (start_index < 0) throw new Error("there is no startxref");
  const xref_offset = Number.parseInt(
    text.slice(start_index + "startxref\n".length),
    10,
  );
  if (!text.startsWith("xref\n", xref_offset)) {
    throw new Error(
      `startxref ${xref_offset} does not point to the xref table`,
    );
  }
  const size_line_end = text.indexOf("\n", xref_offset + "xref\n".length);
  const size_line = text.slice(xref_offset + "xref\n".length, size_line_end);
  const size_match = /^0 (\d+)$/.exec(size_line);
  if (!size_match) throw new Error(`the xref header is "${size_line}"`);
  const size = Number(size_match[1]);

  const entries = [];
  for (let id = 0; id < size; id += 1) {
    const start = size_line_end + 1 + id * XREF_ENTRY_LENGTH;
    const entry_text = text.slice(start, start + XREF_ENTRY_LENGTH);
    const match = /^(\d{10}) (\d{5}) ([nf]) \n$/.exec(entry_text);
    if (!match) {
      throw new Error(
        `xref entry ${id} is not 20 bytes in format: "${entry_text}"`,
      );
    }
    entries.push({
      id,
      offset: Number(match[1]),
      generation: Number(match[2]),
      in_use: match[3] === "n",
    });
  }
  const trailer_start = size_line_end + 1 + size * XREF_ENTRY_LENGTH;
  return {
    xref_offset,
    size,
    entries,
    trailer: text.slice(trailer_start, start_index),
  };
}

// The objects of the file, found through the xref table. Each one:
// { id, offset, starts_correctly, dictionary, is_stream, declared_length,
//   actual_length, data }. `declared_length` is the /Length of the dictionary
// and `actual_length` is what is really between "stream" and "endstream".
export function read_objects(bytes) {
  const text = to_latin1(bytes);
  const { entries } = parse_xref(bytes);
  return entries.filter((entry) => entry.in_use).map((entry) => {
    const header = `${entry.id} 0 obj\n`;
    const starts_correctly = text.startsWith(header, entry.offset);
    const body_start = entry.offset + header.length;
    const stream_start = text.indexOf(STREAM_START, body_start);
    const object_end = text.indexOf("endobj\n", body_start);
    const is_stream = stream_start >= 0 && stream_start < object_end;
    if (!is_stream) {
      return {
        id: entry.id,
        offset: entry.offset,
        starts_correctly,
        dictionary: text.slice(body_start, object_end).trim(),
        is_stream: false,
      };
    }
    const dictionary = text.slice(body_start, stream_start);
    const data_start = stream_start + STREAM_START.length;
    const data_end = text.indexOf(STREAM_END, data_start);
    const length_match = /\/Length (\d+)/.exec(dictionary);
    return {
      id: entry.id,
      offset: entry.offset,
      starts_correctly,
      dictionary,
      is_stream: true,
      declared_length: length_match ? Number(length_match[1]) : null,
      actual_length: data_end - data_start,
      data: bytes.slice(data_start, data_end),
    };
  });
}

// The content stream of every page, as latin1 text, in page order.
export function page_contents(bytes) {
  return read_objects(bytes)
    .filter((object) =>
      object.is_stream && !object.dictionary.includes("/Image")
    )
    .map((object) => to_latin1(object.data));
}

// The JPEG images of the file: [{ id, dictionary, data }].
export function read_images(bytes) {
  return read_objects(bytes).filter((object) =>
    object.is_stream && object.dictionary.includes("/Subtype /Image")
  );
}

// Undoes the escapes pdf_writer.js writes inside a PDF string: \( \) and \\.
export function unescape_pdf_string(raw) {
  const result = [];
  for (let index = 0; index < raw.length; index += 1) {
    if (raw[index] !== "\\") {
      result.push(raw.charCodeAt(index));
      continue;
    }
    index += 1;
    if (!"()\\".includes(raw[index])) {
      throw new Error(`unexpected escape \\${raw[index]} in a PDF string`);
    }
    result.push(raw.charCodeAt(index));
  }
  return Uint8Array.from(result);
}

// Every text the content stream draws: { font, size, x, y, raw, bytes }. `raw`
// is the string as written in the file (with its escapes), `bytes` the WinAnsi
// bytes it stands for. x and y are PDF coordinates (the origin is the lower
// left corner).
export function text_operations(content) {
  const pattern =
    /BT [^\n]*? \/(F\d) ([\d.]+) Tf 1 0 0 1 (-?[\d.]+) (-?[\d.]+) Tm \((.*)\) Tj ET/g;
  return [...content.matchAll(pattern)].map((match) => ({
    font: FONT_NAMES[match[1]],
    size: Number(match[2]),
    x: Number(match[3]),
    y: Number(match[4]),
    raw: match[5],
    bytes: unescape_pdf_string(match[5]),
  }));
}

// Every image the content stream draws: { image_id, x, y, width, height }.
export function image_placements(content) {
  const pattern =
    /q ([\d.]+) 0 0 ([\d.]+) (-?[\d.]+) (-?[\d.]+) cm \/Im(\d+) Do Q/g;
  return [...content.matchAll(pattern)].map((match) => ({
    width: Number(match[1]),
    height: Number(match[2]),
    x: Number(match[3]),
    y: Number(match[4]),
    image_id: Number(match[5]),
  }));
}

// ---------------------------------------------------------------------------
// pdf.js
// ---------------------------------------------------------------------------

export const PDFJS_OFFLINE_WARNING =
  "SIN CONEXION: las pruebas de lectura de PDF descargan pdf.js de " +
  "cdn.jsdelivr.net y necesitan internet. Revisa tu conexion.";

const PDFJS_VERBOSITY_ERRORS_ONLY = 0;
const WORKER_PATH = "legacy/build/pdf.worker.min.mjs";
let pdfjs_promise = null;

// Loads pdf.js once. Without internet the import fails and the error says so.
export function load_pdfjs() {
  if (!pdfjs_promise) {
    pdfjs_promise = import("pdfjs")
      .then((library) => {
        library.GlobalWorkerOptions.workerSrc = new URL(
          WORKER_PATH,
          import.meta.resolve("pdfjs/"),
        ).href;
        return library;
      })
      .catch(() => {
        pdfjs_promise = null;
        throw new Error(PDFJS_OFFLINE_WARNING);
      });
  }
  return pdfjs_promise;
}

// Opens a PDF with pdf.js and returns what a reader sees:
// { page_count, pages: [{ items, images }] }. Each text item is
// { text, x, y, width } in PDF points, with the origin in the lower left
// corner; each image is { width, height } in pixels.
export async function read_with_pdfjs(bytes) {
  const library = await load_pdfjs();
  const base = import.meta.resolve("pdfjs/");
  const task = library.getDocument({
    // pdf.js takes ownership of the buffer it receives, so it gets a copy.
    data: bytes.slice(),
    cMapUrl: new URL("cmaps/", base).href,
    cMapPacked: true,
    standardFontDataUrl: new URL("standard_fonts/", base).href,
    wasmUrl: new URL("wasm/", base).href,
    verbosity: PDFJS_VERBOSITY_ERRORS_ONLY,
    disableFontFace: true,
  });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const items = content.items
        // pdf.js adds items made only of spaces between two texts that sit on
        // the same line; the file does not have them.
        .filter((item) =>
          typeof item.str === "string" && item.str.trim() !== ""
        )
        .map((item) => ({
          text: item.str,
          x: item.transform[4],
          y: item.transform[5],
          width: item.width,
        }));
      const operators = await page.getOperatorList();
      const image_ops = new Set([
        library.OPS.paintImageXObject,
        library.OPS.paintInlineImageXObject,
        library.OPS.paintImageMaskXObject,
      ]);
      const images = operators.fnArray
        .map((operation, index) =>
          image_ops.has(operation)
            ? {
              width: operators.argsArray[index][1],
              height: operators.argsArray[index][2],
            }
            : null
        )
        .filter(Boolean);
      pages.push({ items, images });
    }
    return { page_count: pdf.numPages, pages };
  } finally {
    await task.destroy();
  }
}
