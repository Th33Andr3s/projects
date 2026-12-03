// Builds small PDF files in memory for the reader tests, so the tests do not
// depend on binary files and the content of every document is readable here.
// Text is set in the standard Helvetica fonts and limited to Latin-1 plus the
// few symbols of WinAnsi listed below.

const FONT_OBJECT_NUMBERS = { regular: 3, bold: 4, italic: 5 };
const FONT_NAMES = {
  regular: "Helvetica",
  bold: "Helvetica-Bold",
  italic: "Helvetica-Oblique",
};
const IMAGE_OBJECT_NUMBER = 6;
const FIRST_PAGE_OBJECT_NUMBER = 7;
const OBJECTS_PER_PAGE = 2;
const MAX_LATIN_1_CODE = 255;

// Characters outside Latin-1 that WinAnsi encodes in the 0x80 to 0x9F range.
const WIN_ANSI_CODES = new Map([
  ["\u{2022}", 0x95],
  ["\u{2013}", 0x96],
  ["\u{2014}", 0x97],
]);

function encodeText(text) {
  let encoded = "";
  for (const character of text) {
    const code = WIN_ANSI_CODES.get(character) ?? character.charCodeAt(0);
    if (code > MAX_LATIN_1_CODE) {
      throw new Error(`pdf_builder cannot encode ${JSON.stringify(character)}`);
    }
    encoded += String.fromCharCode(code);
  }
  return encoded.replace(/[\\()]/g, "\\$&");
}

function buildContent(page) {
  const texts = page.texts ?? [];
  const drawings = [
    ...(page.rectangles ?? []).map((box) =>
      `${box.x} ${box.y} ${box.width} ${box.height} re f`
    ),
    ...(page.lines ?? []).map((line) =>
      `${line.thickness ?? 1} w ${line.x1} ${line.y1} m ` +
      `${line.x2} ${line.y2} l S`
    ),
    ...(page.images ?? []).map((box) =>
      `q ${box.width} 0 0 ${box.height} ${box.x} ${box.y} cm /Im1 Do Q`
    ),
  ];
  if (texts.length === 0 && drawings.length === 0) {
    // A drawn rectangle and no text: what a scanned page looks like to a reader.
    return "0.5 g 50 50 200 100 re f";
  }
  const textOperations = texts.map((item) => {
    const font = FONT_OBJECT_NUMBERS[item.font ?? "regular"];
    return `BT /F${font} ${item.size ?? 12} Tf ${item.x} ${item.y} Td ` +
      `(${encodeText(item.text)}) Tj ET`;
  });
  return [...textOperations, ...drawings].join("\n");
}

/**
 * @param {Array<{width?: number, height?: number, texts?: Array<{text: string,
 *   x: number, y: number, size?: number, font?: "regular"|"bold"|"italic"}>,
 *   rectangles?: Array<{x: number, y: number, width: number, height: number}>,
 *   lines?: Array<{x1: number, y1: number, x2: number, y2: number,
 *   thickness?: number}>, images?: Array<{x: number, y: number, width: number,
 *   height: number}>}>} pages Filled rectangles, stroked lines and images (a
 *   1 by 1 image stretched to the box). A page with nothing draws a shape and
 *   carries no text.
 * @returns {Uint8Array} The bytes of a valid PDF.
 */
export function buildPdf(pages) {
  const pageObjectNumbers = pages.map((_, index) =>
    FIRST_PAGE_OBJECT_NUMBER + index * OBJECTS_PER_PAGE
  );
  const fontResources = Object.values(FONT_OBJECT_NUMBERS)
    .map((number) => `/F${number} ${number} 0 R`)
    .join(" ");

  const objects = new Map();
  objects.set(1, "<< /Type /Catalog /Pages 2 0 R >>");
  objects.set(
    2,
    `<< /Type /Pages /Kids [${
      pageObjectNumbers.map((number) => `${number} 0 R`).join(" ")
    }] /Count ${pages.length} >>`,
  );
  objects.set(
    IMAGE_OBJECT_NUMBER,
    "<< /Type /XObject /Subtype /Image /Width 1 /Height 1 " +
      "/ColorSpace /DeviceGray /BitsPerComponent 8 /Length 1 >>\n" +
      "stream\nA\nendstream",
  );
  for (const kind of Object.keys(FONT_OBJECT_NUMBERS)) {
    objects.set(
      FONT_OBJECT_NUMBERS[kind],
      `<< /Type /Font /Subtype /Type1 /BaseFont /${FONT_NAMES[kind]} ` +
        "/Encoding /WinAnsiEncoding >>",
    );
  }
  pages.forEach((page, index) => {
    const pageNumber = pageObjectNumbers[index];
    const content = buildContent(page);
    objects.set(
      pageNumber,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width ?? 612} ${
        page.height ?? 792
      }] /Contents ${pageNumber + 1} 0 R ` +
        `/Resources << /Font << ${fontResources} >> ` +
        `/XObject << /Im1 ${IMAGE_OBJECT_NUMBER} 0 R >> >> >>`,
    );
    objects.set(
      pageNumber + 1,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    );
  });

  let output = "%PDF-1.4\n";
  const offsets = new Map();
  for (const [number, body] of objects) {
    offsets.set(number, output.length);
    output += `${number} 0 obj\n${body}\nendobj\n`;
  }
  const xrefOffset = output.length;
  const lastNumber = Math.max(...objects.keys());
  output += `xref\n0 ${lastNumber + 1}\n0000000000 65535 f \n`;
  for (let number = 1; number <= lastNumber; number++) {
    output += `${String(offsets.get(number)).padStart(10, "0")} 00000 n \n`;
  }
  output += `trailer\n<< /Size ${lastNumber + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;

  return Uint8Array.from(output, (character) => character.charCodeAt(0));
}
