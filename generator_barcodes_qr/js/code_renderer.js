// Drawing of the codes: from a QR matrix or a barcode model to a neutral
// "drawing" (rectangles and texts in modules) and from there to SVG (to see and
// download) or to PNG (with a <canvas>).
//
// Everything is measured in modules, the smallest unit of the code, and the SVG
// uses those same measures as its `viewBox`: this way the code looks sharp at
// any size. The codes always come out black on white, which is what any reader
// reads at first try.
//
// A drawing is { kind, width, height, rects: [{ x, y, width, height }], texts:
// [{ x, y, text, size }] }.

const QR_QUIET_ZONE = 4;
// Height of the bars in modules according to the chosen option
const BARCODE_HEIGHTS = { short: 30, normal: 50, tall: 80 };
const DEFAULT_BARCODE_HEIGHT = BARCODE_HEIGHTS.normal;
// Air above and below the bars (the side is set by the quiet zone of the code)
const VERTICAL_PADDING = 4;
const TEXT_SIZE = 10;
// In EAN and UPC the guards go down to the text, and the digits go in that
// strip
const GUARD_EXTENSION = 9;
const EAN_TEXT_BASELINE = 8.5;
// In the other types the text goes below the bars, with a gap
const LINE_TEXT_BASELINE = 12;
const LINE_TEXT_ZONE = 14;
const SVG_FONT_FAMILY = "ui-monospace,Consolas,'Courier New',monospace";
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

// ---------------------------------------------------------------------------
// From matrix or bars to drawing
// ---------------------------------------------------------------------------

// QR: one rectangle for each run of dark modules in a row, with 4 modules of
// quiet zone
export function build_qr_drawing(matrix) {
  const size = matrix.length;
  const rects = [];
  matrix.forEach((row, y) => {
    let start = -1;
    for (let x = 0; x <= size; x++) {
      const is_dark = x < size && row[x];
      if (is_dark && start < 0) start = x;
      if (!is_dark && start >= 0) {
        rects.push({
          x: start + QR_QUIET_ZONE,
          y: y + QR_QUIET_ZONE,
          width: x - start,
          height: 1,
        });
        start = -1;
      }
    }
  });
  const total = size + QR_QUIET_ZONE * 2;
  return { kind: "qr", width: total, height: total, rects, texts: [] };
}

// Barcode: `height` is "short", "normal" or "tall"; `show_text` puts the
// readable text below
export function build_barcode_drawing(
  model,
  { height = "normal", show_text = true } = {},
) {
  const bar_height = BARCODE_HEIGHTS[height] ?? DEFAULT_BARCODE_HEIGHT;
  // Only EAN and UPC have bars that go down to the text, and their text goes
  // digit by digit
  const is_digit_layout = model.bars.some((bar) => bar.extended);
  const frame = model.frame || 0;
  const text_zone = !show_text
    ? 0
    : is_digit_layout
    ? GUARD_EXTENSION
    : LINE_TEXT_ZONE;

  const origin_x = frame + model.quiet_left;
  const origin_y = frame + VERTICAL_PADDING;
  const width = origin_x + model.width + model.quiet_right + frame;
  const height_total = origin_y + bar_height + text_zone + VERTICAL_PADDING +
    frame;

  const rects = model.bars.map((bar) => ({
    x: origin_x + bar.x,
    y: origin_y,
    width: bar.width,
    height: bar_height + (bar.extended && show_text ? GUARD_EXTENSION : 0),
  }));

  // ITF-14 carrier frame: four bars around everything
  if (frame) {
    rects.push(
      { x: 0, y: 0, width, height: frame },
      { x: 0, y: height_total - frame, width, height: frame },
      { x: 0, y: frame, width: frame, height: height_total - frame * 2 },
      {
        x: width - frame,
        y: frame,
        width: frame,
        height: height_total - frame * 2,
      },
    );
  }

  const texts = [];
  if (show_text) {
    const baseline = origin_y + bar_height +
      (is_digit_layout ? EAN_TEXT_BASELINE : LINE_TEXT_BASELINE);
    model.labels.forEach((label) =>
      texts.push({
        x: origin_x + label.center,
        y: baseline,
        text: label.text,
        size: TEXT_SIZE,
      })
    );
  }
  return { kind: "barcode", width, height: height_total, rects, texts };
}

// ---------------------------------------------------------------------------
// SVG
// ---------------------------------------------------------------------------

function escape_xml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// SVG text of the drawing. `label` is the description for screen readers (it
// must not repeat a key); `scale` sets the size in pixels per module (for the
// downloaded file); without it, the SVG adapts to the container.
export function drawing_to_svg(drawing, { label = "", scale = 0 } = {}) {
  const path = drawing.rects.map((rect) =>
    `M${rect.x} ${rect.y}h${rect.width}v${rect.height}h${-rect.width}z`
  ).join("");
  const size_attributes = scale
    ? ` width="${drawing.width * scale}" height="${drawing.height * scale}"`
    : "";
  const accessibility = label
    ? ` role="img" aria-label="${escape_xml(label)}"`
    : "";
  const texts = drawing.texts
    .map((item) =>
      `<text x="${item.x}" y="${item.y}" font-size="${item.size}" text-anchor="middle">${
        escape_xml(item.text)
      }</text>`
    )
    .join("");
  return (
    `<svg xmlns="${SVG_NAMESPACE}" viewBox="0 0 ${drawing.width} ${drawing.height}"${size_attributes}${accessibility} shape-rendering="crispEdges">` +
    `<rect width="${drawing.width}" height="${drawing.height}" fill="#fff"/>` +
    `<path d="${path}" fill="#000"/>` +
    (texts
      ? `<g fill="#000" font-family="${SVG_FONT_FAMILY}" shape-rendering="auto">${texts}</g>`
      : "") +
    "</svg>"
  );
}

// Turns the SVG text into an element ready to insert in the page, without using
// innerHTML
export function svg_to_element(svg_text) {
  const parsed = new DOMParser().parseFromString(svg_text, "image/svg+xml");
  if (parsed.querySelector("parsererror")) {
    throw new Error("No se pudo construir el dibujo.");
  }
  return document.importNode(parsed.documentElement, true);
}

// Pixels per module so the drawing fits in the requested width, always a whole
// number and at least 1
export function pixels_per_module(drawing, target_pixels) {
  return Math.max(1, Math.floor(target_pixels / drawing.width));
}

// ---------------------------------------------------------------------------
// PNG
// ---------------------------------------------------------------------------

// Draws the code on a canvas of the requested width. The module is always a
// whole number of pixels, so there are no gray edges that confuse the reader;
// what is left over is spread as white margin around.
export function draw_on_canvas(drawing, canvas, target_pixels) {
  const module_pixels = pixels_per_module(drawing, target_pixels);
  const drawn_width = module_pixels * drawing.width;
  const drawn_height = module_pixels * drawing.height;
  canvas.width = Math.max(target_pixels, drawn_width);
  // The QR is square and stays centered; the barcode is only as tall as needed
  canvas.height = drawing.kind === "qr" ? canvas.width : drawn_height;
  const offset_x = Math.floor((canvas.width - drawn_width) / 2);
  const offset_y = Math.floor((canvas.height - drawn_height) / 2);

  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  drawing.rects.forEach((rect) => {
    context.fillRect(
      offset_x + rect.x * module_pixels,
      offset_y + rect.y * module_pixels,
      rect.width * module_pixels,
      rect.height * module_pixels,
    );
  });
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  drawing.texts.forEach((item) => {
    context.font = `${item.size * module_pixels}px ${SVG_FONT_FAMILY}`;
    context.fillText(
      item.text,
      offset_x + item.x * module_pixels,
      offset_y + item.y * module_pixels,
    );
  });
}

// PNG as a Blob. It returns a promise: the clipboard of Safari requires
// receiving the promise and not the Blob already made.
export function drawing_to_png_blob(drawing, target_pixels) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    draw_on_canvas(drawing, canvas, target_pixels);
    canvas.toBlob(
      (
        blob,
      ) => (blob
        ? resolve(blob)
        : reject(new Error("No se pudo crear la imagen."))),
      "image/png",
    );
  });
}
