// Tests of js/code_renderer.js: the drawing of a QR matrix or of a barcode
// model, the SVG text, and the PNG drawn on a canvas, module by module
// (docs/03-arquitectura.md, 4.5 and 9.4).
//
// The expected sizes are worked out by hand from the rules of 4.5: a QR has 4
// modules of quiet zone on each side; a barcode has the quiet zone of its
// standard, 4 modules of air above and below, and the text under the bars.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { matrix_from_svg, rects_from_svg } from "./qr_reader.js";
import { encode_qr } from "../js/qr_encoder.js";
import { encode_barcode } from "../js/barcode_encoder.js";
import {
  build_barcode_drawing,
  build_qr_drawing,
  draw_on_canvas,
  drawing_to_png_blob,
  drawing_to_svg,
  pixels_per_module,
  svg_to_element,
} from "../js/code_renderer.js";

const QUIET_ZONE = 4;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

function modules_of_matrix(matrix) {
  return matrix.map((row) => row.map((dark) => (dark ? "1" : "0")).join(""));
}

// The matrix of a drawing: a module is dark if a rectangle covers it.
function covered(drawing) {
  const grid = Array.from(
    { length: drawing.height },
    () => new Array(drawing.width).fill(false),
  );
  for (const rect of drawing.rects) {
    for (let y = rect.y; y < rect.y + rect.height; y += 1) {
      for (let x = rect.x; x < rect.x + rect.width; x += 1) grid[y][x] = true;
    }
  }
  return grid;
}

// ---------------------------------------------------------------------------
// From a matrix or from bars to a drawing
// ---------------------------------------------------------------------------

test("dibujo de un QR: una matriz de 3x3 a mano, con 4 módulos de zona de silencio", () => {
  // Row 0: modules 0 and 1 dark. Row 1: modules 1 and 2 dark. Row 2: none.
  const matrix = [
    [true, true, false],
    [false, true, true],
    [false, false, false],
  ];
  assert_deep_equal(build_qr_drawing(matrix), {
    kind: "qr",
    width: 11,
    height: 11,
    rects: [
      { x: 4, y: 4, width: 2, height: 1 },
      { x: 5, y: 5, width: 2, height: 1 },
    ],
    texts: [],
  });
});

test("dibujo de un QR: un rectángulo por tramo seguido de cada fila, sin tramos pegados", () => {
  const matrix = [
    [true, false, true, true, false, true],
    [true, true, true, true, true, true],
    [false, false, false, false, false, false],
    [false, true, false, false, true, false],
    [true, false, false, false, false, true],
    [false, false, true, false, false, false],
  ];
  const drawing = build_qr_drawing(matrix);
  assert_deep_equal(
    drawing.rects.filter((rect) => rect.y === QUIET_ZONE),
    [
      { x: 4, y: 4, width: 1, height: 1 },
      { x: 6, y: 4, width: 2, height: 1 },
      { x: 9, y: 4, width: 1, height: 1 },
    ],
  );
  assert_deep_equal(
    drawing.rects.filter((rect) => rect.y === QUIET_ZONE + 1),
    [{ x: 4, y: 5, width: 6, height: 1 }],
  );
  assert_equal(
    drawing.rects.filter((rect) => rect.y === QUIET_ZONE + 2).length,
    0,
  );
  assert_equal(drawing.rects.length, 3 + 1 + 0 + 2 + 2 + 1);
});

test("dibujo de un QR real: cubre exactamente los módulos de la matriz y deja blanca la zona de silencio", () => {
  const { matrix, size } = encode_qr("HELLO WORLD", "M");
  const drawing = build_qr_drawing(matrix);
  assert_equal(drawing.width, size + 2 * QUIET_ZONE);
  assert_equal(drawing.height, size + 2 * QUIET_ZONE);
  const grid = covered(drawing);
  for (let y = 0; y < drawing.height; y += 1) {
    for (let x = 0; x < drawing.width; x += 1) {
      const inside = x >= QUIET_ZONE && x < size + QUIET_ZONE &&
        y >= QUIET_ZONE && y < size + QUIET_ZONE;
      const expected = inside ? matrix[y - QUIET_ZONE][x - QUIET_ZONE] : false;
      assert_equal(grid[y][x], expected, `módulo ${x},${y}`);
    }
  }
});

test("dibujo de barras: EAN-13 con texto mide 113 x 67 módulos y sus barras de guarda llegan al texto", () => {
  // Width: 11 of quiet zone + 95 + 7. Height: 4 + 50 + 9 + 4.
  const model = encode_barcode("ean13", "7702004003508");
  const drawing = build_barcode_drawing(model);
  assert_equal(drawing.kind, "barcode");
  assert_equal(drawing.width, 113);
  assert_equal(drawing.height, 67);
  assert_equal(drawing.rects.length, model.bars.length);
  model.bars.forEach((bar, index) => {
    assert_deep_equal(drawing.rects[index], {
      x: 11 + bar.x,
      y: 4,
      width: bar.width,
      height: bar.extended ? 59 : 50,
    });
  });
  // One text per digit, on the line of the guards: 4 + 50 + 8.5.
  assert_equal(drawing.texts.length, 13);
  model.labels.forEach((label, index) => {
    assert_deep_equal(drawing.texts[index], {
      x: 11 + label.center,
      y: 62.5,
      text: label.text,
      size: 10,
    });
  });
});

test("dibujo de barras: sin texto el alto baja a 58 y las guardas miden como las demás barras", () => {
  const model = encode_barcode("ean13", "7702004003508");
  const drawing = build_barcode_drawing(model, { show_text: false });
  assert_equal(drawing.height, 4 + 50 + 4);
  assert_equal(drawing.texts.length, 0);
  assert_true(drawing.rects.every((rect) => rect.height === 50));
});

test("dibujo de barras: Code 128 'A' mide 66 x 72 y lleva su texto debajo, centrado", () => {
  // Width: 10 + 46 + 10. Height: 4 + 50 + 14 + 4. Text line: 4 + 50 + 12.
  const drawing = build_barcode_drawing(encode_barcode("code128", "A"));
  assert_equal(drawing.width, 66);
  assert_equal(drawing.height, 72);
  assert_deep_equal(drawing.texts, [{ x: 33, y: 66, text: "A", size: 10 }]);
  assert_true(
    drawing.rects.every((rect) => rect.height === 50 && rect.y === 4),
  );
});

test("dibujo de barras: las tres alturas y una que no existe usa la normal", () => {
  const model = encode_barcode("ean13", "7702004003508");
  assert_equal(
    build_barcode_drawing(model, { height: "short" }).height,
    4 + 30 + 9 + 4,
  );
  assert_equal(
    build_barcode_drawing(model, { height: "normal" }).height,
    4 + 50 + 9 + 4,
  );
  assert_equal(
    build_barcode_drawing(model, { height: "tall" }).height,
    4 + 80 + 9 + 4,
  );
  assert_equal(
    build_barcode_drawing(model, { height: "otra" }).height,
    4 + 50 + 9 + 4,
  );
  // The bars take the height of the option.
  const tall = build_barcode_drawing(model, { height: "tall" });
  // The guard bars of an EAN go down to the text (80 + 9); the others do not.
  assert_equal(tall.rects[0].height, 89);
  assert_equal(Math.min(...tall.rects.map((rect) => rect.height)), 80);
  assert_equal(Math.max(...tall.rects.map((rect) => rect.height)), 89);
});

test("dibujo de barras: ITF-14 lleva su marco portador de 5 módulos alrededor de todo", () => {
  // Width: 5 + 10 + 135 + 10 + 5 = 165. Height: 5 + 4 + 50 + 14 + 4 + 5 = 82.
  const model = encode_barcode("itf14", "17702004003505");
  const drawing = build_barcode_drawing(model);
  assert_equal(drawing.width, 165);
  assert_equal(drawing.height, 82);
  const bars = drawing.rects.slice(0, model.bars.length);
  bars.forEach((rect, index) => {
    assert_deep_equal(rect, {
      x: 15 + model.bars[index].x,
      y: 9,
      width: model.bars[index].width,
      height: 50,
    });
  });
  assert_deep_equal(drawing.rects.slice(model.bars.length), [
    { x: 0, y: 0, width: 165, height: 5 },
    { x: 0, y: 77, width: 165, height: 5 },
    { x: 0, y: 5, width: 5, height: 72 },
    { x: 160, y: 5, width: 5, height: 72 },
  ]);
  assert_deep_equal(drawing.texts, [
    { x: 82.5, y: 71, text: "17702004003505", size: 10 },
  ]);
});

// ---------------------------------------------------------------------------
// SVG
// ---------------------------------------------------------------------------

test("SVG de un dibujo pequeño, carácter por carácter", () => {
  const drawing = {
    kind: "qr",
    width: 2,
    height: 2,
    rects: [{ x: 1, y: 0, width: 1, height: 2 }],
    texts: [],
  };
  assert_equal(
    drawing_to_svg(drawing),
    `<svg xmlns="${SVG_NAMESPACE}" viewBox="0 0 2 2" shape-rendering="crispEdges">` +
      '<rect width="2" height="2" fill="#fff"/>' +
      '<path d="M1 0h1v2h-1z" fill="#000"/>' +
      "</svg>",
  );
});

test("SVG: la descripción para lectores de pantalla se escapa, y el tamaño en píxeles solo si se pide", () => {
  const drawing = {
    kind: "qr",
    width: 29,
    height: 29,
    rects: [],
    texts: [],
  };
  const labelled = drawing_to_svg(drawing, {
    label: 'A & B <c> "d"',
    scale: 17,
  });
  assert_true(
    labelled.includes(
      ' width="493" height="493" role="img" aria-label="A &amp; B &lt;c&gt; &quot;d&quot;"',
    ),
    labelled,
  );
  const plain = drawing_to_svg(drawing);
  assert_true(!plain.includes('width="493"'));
  assert_true(!plain.includes("role="));
  assert_true(!plain.includes("<text"));
});

test("SVG: el texto legible va en <text> con la fuente monoespaciada y se escapa", () => {
  const drawing = {
    kind: "barcode",
    width: 20,
    height: 20,
    rects: [{ x: 2, y: 2, width: 1, height: 10 }],
    texts: [{ x: 10, y: 18.5, text: "A&B<", size: 10 }],
  };
  assert_equal(
    drawing_to_svg(drawing),
    `<svg xmlns="${SVG_NAMESPACE}" viewBox="0 0 20 20" shape-rendering="crispEdges">` +
      '<rect width="20" height="20" fill="#fff"/>' +
      '<path d="M2 2h1v10h-1z" fill="#000"/>' +
      `<g fill="#000" font-family="ui-monospace,Consolas,'Courier New',monospace" shape-rendering="auto">` +
      '<text x="10" y="18.5" font-size="10" text-anchor="middle">A&amp;B&lt;</text>' +
      "</g></svg>",
  );
});

test("SVG de un QR de versión 1: viewBox 0 0 29 29 y, leído de vuelta, es la misma matriz (4.6)", () => {
  const { matrix } = encode_qr("HELLO WORLD", "M");
  const svg = drawing_to_svg(build_qr_drawing(matrix), { label: "x" });
  assert_true(svg.includes('viewBox="0 0 29 29"'), svg.slice(0, 120));
  assert_deep_equal(
    modules_of_matrix(matrix_from_svg(svg)),
    modules_of_matrix(matrix),
  );
  // One rectangle per run of dark modules, all in rows of height 1.
  assert_true(rects_from_svg(svg).every(([, , , height]) => height === 1));
});

test("SVG de QR de otras versiones: el viewBox es la matriz más 4 módulos a cada lado y se lee igual", () => {
  for (
    const [text, level, view_box] of [
      // 100 bytes in M need the version 6: 41 modules and 8 of quiet zone.
      ["a".repeat(100), "M", 41 + 8],
      // 80 digits in L need the version 3: 29 modules and 8 of quiet zone.
      ["0123456789".repeat(8), "L", 29 + 8],
    ]
  ) {
    const { matrix } = encode_qr(text, level);
    const svg = drawing_to_svg(build_qr_drawing(matrix));
    assert_true(
      svg.includes(`viewBox="0 0 ${view_box} ${view_box}"`),
      svg.slice(0, 120),
    );
    assert_deep_equal(
      modules_of_matrix(matrix_from_svg(svg)),
      modules_of_matrix(matrix),
    );
  }
});

test("SVG de barras: las barras son las del modelo y el SVG se lee con su propio patrón", () => {
  const model = encode_barcode("code39", "ABC-123");
  const drawing = build_barcode_drawing(model);
  const svg = drawing_to_svg(drawing);
  assert_deep_equal(
    rects_from_svg(svg),
    drawing.rects.map((rect) => [rect.x, rect.y, rect.width, rect.height]),
  );
  assert_true(svg.includes(`viewBox="0 0 ${drawing.width} ${drawing.height}"`));
  assert_true(svg.includes(">ABC-123</text>"));
});

test("svg_to_element arma el elemento sin innerHTML, y un SVG roto da un error con su aviso", () => {
  const { matrix } = encode_qr("HELLO WORLD", "M");
  const element = svg_to_element(
    drawing_to_svg(build_qr_drawing(matrix), { label: "Mi código" }),
  );
  assert_equal(element.namespaceURI, SVG_NAMESPACE);
  assert_equal(element.tagName, "svg");
  assert_equal(element.getAttribute("viewBox"), "0 0 29 29");
  assert_equal(element.getAttribute("aria-label"), "Mi código");
  assert_equal(element.querySelectorAll("path").length, 1);
  // It belongs to the document of the page: it can be inserted as it is.
  assert_equal(element.ownerDocument, document);
  let message = "no error";
  try {
    svg_to_element("<svg><rect></svg>");
  } catch (error) {
    message = error.message;
  }
  assert_equal(message, "No se pudo construir el dibujo.");
});

// ---------------------------------------------------------------------------
// PNG
// ---------------------------------------------------------------------------

test("píxeles por módulo: el entero de dividir, y nunca menos de 1", () => {
  const drawing = { width: 29 };
  assert_equal(pixels_per_module(drawing, 512), 17);
  assert_equal(pixels_per_module(drawing, 256), 8);
  assert_equal(pixels_per_module(drawing, 1024), 35);
  assert_equal(pixels_per_module(drawing, 2048), 70);
  assert_equal(pixels_per_module(drawing, 58), 2);
  assert_equal(pixels_per_module(drawing, 57), 1);
  assert_equal(pixels_per_module(drawing, 29), 1);
  assert_equal(pixels_per_module(drawing, 28), 1);
  assert_equal(pixels_per_module(drawing, 1), 1);
});

function paint(drawing, target) {
  const canvas = document.createElement("canvas");
  draw_on_canvas(drawing, canvas, target);
  const context = canvas.getContext("2d");
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  return { canvas, image };
}

function pixel(image, x, y) {
  const at = (y * image.width + x) * 4;
  return [
    image.data[at],
    image.data[at + 1],
    image.data[at + 2],
    image.data[at + 3],
  ];
}

test("PNG de un QR de 512 px: módulo de 17 px, 9 px de margen, y cada píxel es negro o blanco como manda la matriz", () => {
  // 512 / 29 = 17 whole pixels per module; 29 x 17 = 493 drawn, and the 19
  // left over are split: 9 on the left and top, 10 on the right and bottom.
  const { matrix, size } = encode_qr("HELLO WORLD", "M");
  const drawing = build_qr_drawing(matrix);
  const { canvas, image } = paint(drawing, 512);
  assert_equal(canvas.width, 512);
  assert_equal(canvas.height, 512);
  const module_pixels = 17;
  const offset = 9;
  let gray = 0;
  let mismatches = 0;
  for (let y = 0; y < 512; y += 1) {
    for (let x = 0; x < 512; x += 1) {
      const column = Math.floor((x - offset) / module_pixels) - QUIET_ZONE;
      const row = Math.floor((y - offset) / module_pixels) - QUIET_ZONE;
      const inside = x >= offset && y >= offset && column >= 0 && row >= 0 &&
        column < size && row < size;
      const expected = inside && matrix[row][column] ? 0 : 255;
      const [red, green, blue, alpha] = pixel(image, x, y);
      if (red !== green || green !== blue || (red !== 0 && red !== 255)) {
        gray += 1;
      }
      if (red !== expected || alpha !== 255) mismatches += 1;
    }
  }
  assert_equal(gray, 0, "píxeles grises");
  assert_equal(mismatches, 0, "píxeles que no son los de la matriz");
});

test("PNG de un QR: el módulo es de píxeles enteros para cualquier tamaño pedido y el lienzo nunca es menor que el dibujo", () => {
  const { matrix } = encode_qr("HELLO WORLD", "M");
  const drawing = build_qr_drawing(matrix);
  for (
    const [target, module_pixels, canvas_size] of [
      [256, 8, 256],
      [1024, 35, 1024],
      [100, 3, 100],
      [29, 1, 29],
      [20, 1, 29],
    ]
  ) {
    const { canvas, image } = paint(drawing, target);
    assert_equal(canvas.width, canvas_size, `ancho para ${target}`);
    assert_equal(canvas.height, canvas_size, `alto para ${target}`);
    const drawn = module_pixels * drawing.width;
    const offset = Math.floor((canvas_size - drawn) / 2);
    // The first dark module of the matrix is the top left corner of the
    // finder pattern: its first pixel is black and the one before it white.
    const first = offset + QUIET_ZONE * module_pixels;
    assert_deep_equal(
      pixel(image, first, first).slice(0, 3),
      [0, 0, 0],
      `negro en ${target}`,
    );
    assert_deep_equal(pixel(image, first - 1, first).slice(0, 3), [
      255,
      255,
      255,
    ], `blanco antes en ${target}`);
    assert_deep_equal(
      pixel(image, first + module_pixels * 7 - 1, first).slice(0, 3),
      [0, 0, 0],
      `borde del patrón en ${target}`,
    );
    assert_deep_equal(
      pixel(image, first + module_pixels * 7, first).slice(0, 3),
      [255, 255, 255],
      `separador en ${target}`,
    );
  }
});

test("PNG de barras: el lienzo mide el ancho pedido y lo justo de alto, y cada columna de barra es negra o blanca como el modelo", () => {
  // The EAN-13 drawing is 113 x 67 modules: 512 / 113 = 4 pixels per module,
  // 452 drawn, 30 of margin on each side, and 268 of height.
  const model = encode_barcode("ean13", "7702004003508");
  const drawing = build_barcode_drawing(model);
  const { canvas, image } = paint(drawing, 512);
  assert_equal(canvas.width, 512);
  assert_equal(canvas.height, 4 * 67);
  const module_pixels = 4;
  const offset_x = 30;
  const covered_modules = new Set();
  for (const bar of model.bars) {
    for (let x = bar.x; x < bar.x + bar.width; x += 1) covered_modules.add(x);
  }
  // A row in the middle of the bars, above the text and the guards.
  const y = (4 + 20) * module_pixels;
  for (let x = 0; x < 512; x += 1) {
    const module_index = Math.floor((x - offset_x) / module_pixels) - 11;
    const inside = x >= offset_x && module_index >= 0 &&
      module_index < model.width;
    const expected = inside && covered_modules.has(module_index) ? 0 : 255;
    assert_deep_equal(
      pixel(image, x, y).slice(0, 3),
      [expected, expected, expected],
      `columna ${x}`,
    );
  }
  // The quiet zone above the bars is white.
  for (let x = 0; x < 512; x += 1) {
    assert_equal(
      pixel(image, x, 2 * module_pixels)[0],
      255,
      `arriba, columna ${x}`,
    );
  }
  // The text under the bars was drawn: some pixel of that band is not white.
  let text_pixels = 0;
  for (
    let row = (4 + 50 + 9) * module_pixels - 8 * module_pixels;
    row < canvas.height;
    row += 1
  ) {
    for (
      let x = offset_x + 11 * module_pixels;
      x < 512 - 7 * module_pixels;
      x += 1
    ) {
      if (
        pixel(image, x, row)[0] < 128 &&
        !covered_modules.has(Math.floor((x - offset_x) / module_pixels) - 11)
      ) text_pixels += 1;
    }
  }
  assert_true(text_pixels > 0, "no se dibujó el texto");
});

test("PNG de barras sin texto: no hay nada dibujado debajo de las barras", () => {
  const model = encode_barcode("code128", "A");
  const drawing = build_barcode_drawing(model, { show_text: false });
  const { canvas, image } = paint(drawing, 512);
  // 66 modules wide: 7 pixels per module. The height is (4 + 50 + 4) x 7.
  assert_equal(canvas.height, 7 * 58);
  for (let y = (4 + 50) * 7; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      assert_equal(pixel(image, x, y)[0], 255, `${x},${y}`);
    }
  }
});

test("drawing_to_png_blob da un PNG de verdad, del tamaño pedido", async () => {
  const { matrix } = encode_qr("HELLO WORLD", "M");
  const blob = await drawing_to_png_blob(build_qr_drawing(matrix), 512);
  assert_equal(blob.type, "image/png");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert_deep_equal([...bytes.slice(0, 8)], PNG_SIGNATURE);
  const bitmap = await createImageBitmap(blob);
  assert_equal(bitmap.width, 512);
  assert_equal(bitmap.height, 512);
  bitmap.close();
});

test("el PNG que se guarda, leído de vuelta, es el mismo QR módulo por módulo", async () => {
  const { matrix, size } = encode_qr("https://ejemplo.com/mesa-1", "Q");
  const blob = await drawing_to_png_blob(build_qr_drawing(matrix), 1024);
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const total = size + 2 * QUIET_ZONE;
  const module_pixels = Math.floor(1024 / total);
  const offset = Math.floor((1024 - module_pixels * total) / 2);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const x = offset + (column + QUIET_ZONE) * module_pixels +
        Math.floor(module_pixels / 2);
      const y = offset + (row + QUIET_ZONE) * module_pixels +
        Math.floor(module_pixels / 2);
      assert_equal(
        pixel(image, x, y)[0],
        matrix[row][column] ? 0 : 255,
        `${column},${row}`,
      );
    }
  }
});
