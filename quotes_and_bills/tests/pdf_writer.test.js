// Tests of js/pdf_writer.js. The functions that measure and encode text are
// internal, so they are tested through the public interface: wrap_text,
// create_pdf, add_jpeg and the bytes of the file (architecture, section 10.4).
//
// The file is checked in two independent ways: its bytes, with
// pdf_inspector.js, and its reading by pdf.js, which needs internet.
import { create_pdf, PAGE_WIDTH, wrap_text } from "../js/pdf_writer.js";
import {
  image_placements,
  load_pdfjs,
  page_contents,
  parse_xref,
  read_images,
  read_objects,
  read_with_pdfjs,
  text_operations,
  to_latin1,
} from "./pdf_inspector.js";
import {
  assert_close,
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  gray_logo_bytes,
  rgb_logo_bytes,
  RGB_LOGO_HEIGHT,
  RGB_LOGO_WIDTH,
} from "./fixtures.js";

const PAGE_HEIGHT = 792;
const WIDTH_TOLERANCE = 0.01;
// The tables count in thousandths of the font size. At size 100 a wrong entry
// that is off by one unit is off by 0.1 point, ten times the tolerance, so it
// cannot hide (at size 10 it would be exactly the tolerance).
const WIDTH_PROBE_SIZE = 100;
const FIRST_PRINTABLE_CODE = 0x20;
const LAST_PRINTABLE_CODE = 0xff;
// The five codes of Windows-1252 that no character uses, plus DEL.
const UNUSED_CODES = new Set([0x7f, 0x81, 0x8d, 0x8f, 0x90, 0x9d]);
const MEASURE_ITERATIONS = 60;
const MEASURE_LIMIT = 4000;

function build(callback, options) {
  const pdf = create_pdf(options);
  callback(pdf);
  return pdf.build();
}

function build_with_text(text, text_options = {}, x = 50, y = 100) {
  return build((pdf) => pdf.add_page().text(x, y, text, text_options));
}

// The text operations of the first page.
function first_page_texts(bytes) {
  return text_operations(page_contents(bytes)[0]);
}

// The WinAnsi bytes that a text becomes inside the file.
function encoded(text) {
  return [...first_page_texts(build_with_text(text))[0].bytes];
}

// How wide a text is, in points, found only through the public interface: the
// narrowest width at which wrap_text still leaves it on one line.
function measured_width(text, font, size) {
  let narrow = 0;
  let wide = MEASURE_LIMIT;
  for (let step = 0; step < MEASURE_ITERATIONS; step += 1) {
    const middle = (narrow + wide) / 2;
    const lines = wrap_text(text, font, size, middle);
    if (lines.length === 1 && lines[0] === text) wide = middle;
    else narrow = middle;
  }
  return wide;
}

// ---------------------------------------------------------------------------
// The bytes of the file
// ---------------------------------------------------------------------------

function document_with_everything() {
  return build((pdf) => {
    const rgb = pdf.add_jpeg(rgb_logo_bytes());
    const gray = pdf.add_jpeg(gray_logo_bytes());
    const first = pdf.add_page();
    first.text(50, 60, "Primera hoja", { font: "bold", size: 14 });
    first.image(rgb.id, 50, 80, 60, 30);
    first.image(gray.id, 150, 80, 40, 40);
    first.line(50, 200, 500, 200);
    first.rect(50, 220, 100, 20, { fill: [0.9] });
    pdf.add_page().text(50, 60, "Segunda hoja");
    pdf.add_page().text(50, 60, "Tercera hoja");
  }, { title: "Cotización COT-0150" });
}

test("el archivo empieza por %PDF-1.4 con su línea de bytes altos y termina en %%EOF", () => {
  const bytes = document_with_everything();
  assert_equal(to_latin1(bytes.subarray(0, 9)), "%PDF-1.4\n");
  // Second line: a comment with bytes above 127, so that tools treat the file
  // as binary.
  assert_deep_equal([...bytes.subarray(9, 15)], [
    0x25,
    0xe2,
    0xe3,
    0xcf,
    0xd3,
    0x0a,
  ]);
  assert_equal(to_latin1(bytes.subarray(bytes.length - 6)), "%%EOF\n");
});

test("la tabla xref apunta al byte exacto de cada objeto", () => {
  const bytes = document_with_everything();
  const xref = parse_xref(bytes);
  // 5 fixed objects, 2 images and 3 pages with 2 objects each.
  assert_equal(xref.size, 1 + 5 + 2 + 6);
  assert_deep_equal(xref.entries[0], {
    id: 0,
    offset: 0,
    generation: 65535,
    in_use: false,
  });
  const objects = read_objects(bytes);
  assert_equal(objects.length, xref.size - 1);
  for (const object of objects) {
    assert_true(
      object.starts_correctly,
      `object ${object.id} is not at its offset`,
    );
  }
  const offsets = xref.entries.slice(1).map((entry) => entry.offset);
  assert_deep_equal(
    offsets,
    [...offsets].sort((first, second) => first - second),
  );
  assert_true(xref.trailer.includes(`/Size ${xref.size}`), xref.trailer);
  assert_true(xref.trailer.includes("/Root 1 0 R"), xref.trailer);
  assert_true(xref.trailer.includes("/Info 5 0 R"), xref.trailer);
});

test("startxref apunta al byte donde empieza la palabra xref", () => {
  const bytes = document_with_everything();
  const { xref_offset } = parse_xref(bytes);
  assert_equal(
    to_latin1(bytes.subarray(xref_offset, xref_offset + 5)),
    "xref\n",
  );
});

test("cada /Length es exacto, también el de las imágenes", () => {
  const bytes = document_with_everything();
  const streams = read_objects(bytes).filter((object) => object.is_stream);
  assert_equal(streams.length, 2 + 3);
  for (const stream of streams) {
    assert_equal(
      stream.declared_length,
      stream.actual_length,
      `object ${stream.id}:`,
    );
  }
});

test("los bytes de cada JPEG van idénticos a los originales", () => {
  const images = read_images(document_with_everything());
  assert_equal(images.length, 2);
  assert_deep_equal(images[0].data, rgb_logo_bytes());
  assert_deep_equal(images[1].data, gray_logo_bytes());
});

test("la imagen declara su tamaño, su espacio de color y el filtro DCT", () => {
  const [rgb, gray] = read_images(document_with_everything());
  assert_true(
    rgb.dictionary.includes(
      `/Width ${RGB_LOGO_WIDTH} /Height ${RGB_LOGO_HEIGHT}`,
    ),
  );
  assert_true(rgb.dictionary.includes("/ColorSpace /DeviceRGB"));
  assert_true(rgb.dictionary.includes("/Filter /DCTDecode"));
  assert_true(gray.dictionary.includes("/Width 40 /Height 40"));
  assert_true(gray.dictionary.includes("/ColorSpace /DeviceGray"));
});

test("el catálogo dice cuántas páginas hay, su tamaño carta y las dos fuentes", () => {
  const bytes = document_with_everything();
  const text = to_latin1(bytes);
  assert_true(
    text.includes("/Type /Pages /Kids [8 0 R 10 0 R 12 0 R] /Count 3"),
  );
  assert_equal(text.split("/MediaBox [0 0 612 792]").length - 1, 3);
  assert_true(text.includes("/BaseFont /Helvetica /Encoding /WinAnsiEncoding"));
  assert_true(
    text.includes("/BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding"),
  );
  assert_equal(PAGE_WIDTH, 612);
});

test("el título del documento queda en el diccionario de información con sus bytes WinAnsi", () => {
  const text = to_latin1(document_with_everything());
  assert_true(text.includes("/Title (Cotización COT-0150)"));
});

test("un PDF sin ninguna página sigue siendo coherente", () => {
  const bytes = build(() => {});
  const xref = parse_xref(bytes);
  assert_equal(xref.size, 1 + 5);
  assert_true(to_latin1(bytes).includes("/Kids [] /Count 0"));
});

// ---------------------------------------------------------------------------
// Text: encoding and escapes
// ---------------------------------------------------------------------------

test("«Año» sale como los bytes 41 F1 6F", () => {
  assert_deep_equal(encoded("Año"), [0x41, 0xf1, 0x6f]);
});

test("«$ 1.250.000» sale tal cual", () => {
  assert_deep_equal(encoded("$ 1.250.000"), [
    ...new TextEncoder().encode("$ 1.250.000"),
  ]);
});

test("«→» y los emojis salen como un solo «?»", () => {
  assert_deep_equal(encoded("→"), [0x3f]);
  assert_deep_equal(encoded("😀"), [0x3f]);
  assert_deep_equal(encoded("a→b"), [0x61, 0x3f, 0x62]);
});

test("el paréntesis, el cierre y la barra salen escapados", () => {
  const [operation] = first_page_texts(build_with_text("(a) \\"));
  assert_equal(operation.raw, "\\(a\\) \\\\");
  assert_deep_equal([...operation.bytes], [0x28, 0x61, 0x29, 0x20, 0x5c]);
  assert_equal(first_page_texts(build_with_text("("))[0].raw, "\\(");
});

test("el euro, la raya larga y las vocales con tilde tienen su código WinAnsi", () => {
  assert_deep_equal(encoded("€"), [0x80]);
  assert_deep_equal(encoded("—"), [0x97]);
  assert_deep_equal(encoded("áéíóúÁÉÍÓÚñÑüÜ"), [
    0xe1,
    0xe9,
    0xed,
    0xf3,
    0xfa,
    0xc1,
    0xc9,
    0xcd,
    0xd3,
    0xda,
    0xf1,
    0xd1,
    0xfc,
    0xdc,
  ]);
  assert_deep_equal(encoded("¿Qué?¡"), [0xbf, 0x51, 0x75, 0xe9, 0x3f, 0xa1]);
});

test("los saltos de línea y las tabulaciones pasan a espacio", () => {
  assert_deep_equal(encoded("a\nb\tc\rd"), [
    0x61,
    0x20,
    0x62,
    0x20,
    0x63,
    0x20,
    0x64,
  ]);
});

test("cada carácter de Windows-1252 se codifica en su propio código", () => {
  for (
    let code = FIRST_PRINTABLE_CODE;
    code <= LAST_PRINTABLE_CODE;
    code += 1
  ) {
    if (UNUSED_CODES.has(code)) continue;
    const character = new TextDecoder("windows-1252").decode(
      Uint8Array.of(code),
    );
    assert_deep_equal(
      encoded(`|${character}|`),
      [0x7c, code, 0x7c],
      `code ${code}:`,
    );
  }
});

// ---------------------------------------------------------------------------
// Coordinates, colors and shapes
// ---------------------------------------------------------------------------

test("las y de la hoja crecen hacia abajo: el PDF las convierte", () => {
  const [operation] = first_page_texts(build_with_text("Hola", {}, 50, 100));
  assert_equal(operation.x, 50);
  assert_equal(operation.y, PAGE_HEIGHT - 100);
});

test("el texto a la derecha y centrado se desplaza por su ancho medido", () => {
  const text = "Total $ 38.332";
  const width = measured_width(text, "bold", 12);
  const right = first_page_texts(
    build_with_text(text, { font: "bold", size: 12, align: "right" }, 500, 100),
  );
  const centered = first_page_texts(
    build_with_text(
      text,
      { font: "bold", size: 12, align: "center" },
      500,
      100,
    ),
  );
  const left = first_page_texts(
    build_with_text(text, { font: "bold", size: 12 }, 500, 100),
  );
  // The file keeps two decimals, so a hundredth of a point of difference.
  assert_close(right[0].x, 500 - width, 0.006);
  assert_close(centered[0].x, 500 - width / 2, 0.006);
  assert_equal(left[0].x, 500);
});

test("la fuente y el tamaño del texto salen en su operador", () => {
  const bold =
    first_page_texts(build_with_text("A", { font: "bold", size: 9.5 }))[0];
  assert_equal(bold.font, "bold");
  assert_equal(bold.size, 9.5);
  const regular = first_page_texts(build_with_text("A"))[0];
  assert_equal(regular.font, "regular");
  assert_equal(regular.size, 10);
});

test("la imagen se coloca con su esquina superior izquierda en (x, y)", () => {
  const bytes = build((pdf) => {
    const image = pdf.add_jpeg(rgb_logo_bytes());
    pdf.add_page().image(image.id, 50, 50, 60, 30);
  });
  assert_deep_equal(image_placements(page_contents(bytes)[0]), [
    { width: 60, height: 30, x: 50, y: PAGE_HEIGHT - 50 - 30, image_id: 0 },
  ]);
});

test("la línea y el rectángulo usan las y convertidas y sus colores", () => {
  const bytes = build((pdf) => {
    const page = pdf.add_page();
    page.line(50, 100, 150, 100, { width: 1, color: [0.8] });
    page.rect(50, 100, 200, 20, { fill: [0.93] });
    page.rect(50, 100, 200, 20, { stroke: [1, 0, 0], line_width: 2 });
  });
  const content = page_contents(bytes)[0];
  assert_true(content.includes("0.8 G 1 w 50 692 m 150 692 l S"), content);
  assert_true(content.includes("0.93 g 50 672 200 20 re f"), content);
  assert_true(content.includes("1 0 0 RG 2 w 50 672 200 20 re S"), content);
});

// ---------------------------------------------------------------------------
// JPEG
// ---------------------------------------------------------------------------

test("add_jpeg lee las medidas de un JPEG en color y de uno en grises", () => {
  const pdf = create_pdf();
  assert_deep_equal(pdf.add_jpeg(rgb_logo_bytes()), {
    id: 0,
    width: RGB_LOGO_WIDTH,
    height: RGB_LOGO_HEIGHT,
  });
  assert_deep_equal(pdf.add_jpeg(gray_logo_bytes()), {
    id: 1,
    width: 40,
    height: 40,
  });
});

test("add_jpeg rechaza lo que no es un JPEG que el PDF pueda usar", () => {
  const pdf = create_pdf();
  const png_header = Uint8Array.of(
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
  );
  assert_equal(pdf.add_jpeg(null), null);
  assert_equal(pdf.add_jpeg(undefined), null);
  assert_equal(pdf.add_jpeg(new Uint8Array(0)), null);
  assert_equal(pdf.add_jpeg(png_header), null);
  assert_equal(pdf.add_jpeg(rgb_logo_bytes().slice(0, 30)), null);
  assert_equal(pdf.add_jpeg(Uint8Array.of(0xff, 0xd8, 0xff, 0xd9)), null);

  // The same image, but with the frame header changed.
  const frame_start = rgb_logo_bytes().findIndex(
    (byte, index, bytes) => byte === 0xff && bytes[index + 1] === 0xc0,
  );
  assert_true(frame_start > 0, "the test image has a baseline frame header");
  const four_components = rgb_logo_bytes();
  four_components[frame_start + 9] = 4;
  assert_equal(pdf.add_jpeg(four_components), null);
  const no_width = rgb_logo_bytes();
  no_width[frame_start + 7] = 0;
  no_width[frame_start + 8] = 0;
  assert_equal(pdf.add_jpeg(no_width), null);
});

test("una imagen rechazada no deja nada en el archivo", () => {
  const bytes = build((pdf) => {
    assert_equal(pdf.add_jpeg(Uint8Array.of(1, 2, 3, 4, 5)), null);
    pdf.add_page().text(50, 50, "Sin imagen");
  });
  assert_equal(read_images(bytes).length, 0);
  assert_equal(parse_xref(bytes).size, 1 + 5 + 2);
});

// ---------------------------------------------------------------------------
// wrap_text
// ---------------------------------------------------------------------------

test("wrap_text deja en una línea lo que cabe", () => {
  assert_deep_equal(wrap_text("Hola mundo", "regular", 10, 200), [
    "Hola mundo",
  ]);
  assert_deep_equal(wrap_text("", "regular", 10, 200), [""]);
});

test("wrap_text corta por palabras al ancho de la columna", () => {
  const text = "uno dos tres cuatro cinco seis siete ocho nueve diez";
  const max_width = 80;
  const lines = wrap_text(text, "regular", 10, max_width);
  assert_true(lines.length > 1);
  assert_equal(lines.join(" "), text);
  for (const line of lines) {
    assert_true(measured_width(line, "regular", 10) <= max_width + 1e-6, line);
  }
});

test("wrap_text respeta los saltos de línea del texto", () => {
  assert_deep_equal(wrap_text("a\nb\r\nc", "regular", 10, 200), [
    "a",
    "b",
    "c",
  ]);
});

test("wrap_text parte por letras una palabra más larga que el ancho, sin perder ninguna", () => {
  const word = "x".repeat(500);
  const lines = wrap_text(word, "regular", 9, 100);
  assert_true(lines.length > 1);
  assert_equal(lines.join(""), word);
  for (const line of lines) {
    assert_true(measured_width(line, "regular", 9) <= 100 + 1e-6);
  }
});

test("wrap_text mide la negrita más ancha que la letra normal", () => {
  const text = "Descripción del servicio";
  assert_true(
    measured_width(text, "bold", 10) > measured_width(text, "regular", 10),
  );
});

// ---------------------------------------------------------------------------
// Reading with pdf.js (needs internet)
// ---------------------------------------------------------------------------

test("pdf.js se carga desde el CDN (necesita internet)", async () => {
  const library = await load_pdfjs();
  assert_true(typeof library.getDocument === "function");
});

test("pdf.js abre el archivo y cuenta sus tres páginas", async () => {
  const result = await read_with_pdfjs(document_with_everything());
  assert_equal(result.page_count, 3);
  assert_equal(result.pages[0].items[0].text, "Primera hoja");
  assert_equal(result.pages[1].items[0].text, "Segunda hoja");
  assert_equal(result.pages[2].items[0].text, "Tercera hoja");
});

test("pdf.js lee el texto en su posición, con las y del PDF", async () => {
  const bytes = build_with_text("Hola mundo", { size: 12 }, 72, 100);
  const [item] = (await read_with_pdfjs(bytes)).pages[0].items;
  assert_equal(item.text, "Hola mundo");
  assert_close(item.x, 72, 0.01);
  assert_close(item.y, PAGE_HEIGHT - 100, 0.01);
  assert_close(
    item.width,
    measured_width("Hola mundo", "regular", 12),
    WIDTH_TOLERANCE,
  );
});

test("pdf.js lee tildes, eñes, el euro y los escapes tal como se escribieron", async () => {
  const text = "Año ñandú € (paréntesis) \\ barra — «raya»";
  const [item] = (await read_with_pdfjs(build_with_text(text))).pages[0].items;
  assert_equal(item.text, text);
});

test("pdf.js encuentra la imagen del logo, con sus medidas", async () => {
  const result = await read_with_pdfjs(document_with_everything());
  assert_deep_equal(result.pages[0].images, [
    { width: RGB_LOGO_WIDTH, height: RGB_LOGO_HEIGHT },
    { width: 40, height: 40 },
  ]);
  assert_equal(result.pages[1].images.length, 0);
});

test("pdf.js no encuentra imágenes en un archivo sin logo", async () => {
  const result = await read_with_pdfjs(build_with_text("Solo texto"));
  assert_equal(result.pages[0].images.length, 0);
});

// The width tables are checked against the metrics of pdf.js, which come from
// its own copy of the standard font data and not from the Adobe files that
// pdf_writer.js uses. Every character that WinAnsi can produce is measured in
// the two fonts.
function every_character() {
  const characters = [];
  for (
    let code = FIRST_PRINTABLE_CODE;
    code <= LAST_PRINTABLE_CODE;
    code += 1
  ) {
    if (UNUSED_CODES.has(code)) continue;
    characters.push(
      new TextDecoder("windows-1252").decode(Uint8Array.of(code)),
    );
  }
  return characters;
}

for (const font of ["regular", "bold"]) {
  test(`los anchos de ${font} de cada carácter coinciden con los de pdf.js (menos de 0,01 puntos)`, async () => {
    const strings = every_character().map((character) => `|${character}|`);
    const line_spacing = 3;
    const bytes = build((pdf) => {
      const page = pdf.add_page();
      strings.forEach((text, index) => {
        page.text(20, 20 + index * line_spacing, text, {
          font,
          size: WIDTH_PROBE_SIZE,
        });
      });
    });
    const { items } = (await read_with_pdfjs(bytes)).pages[0];
    assert_equal(items.length, strings.length, "pdf.js items:");
    strings.forEach((text, index) => {
      assert_close(
        measured_width(text, font, WIDTH_PROBE_SIZE),
        items[index].width,
        WIDTH_TOLERANCE,
        `${font} ${JSON.stringify(text)}:`,
      );
    });
  });

  test(`los anchos de ${font} de textos con tildes y varios tamaños coinciden con pdf.js`, async () => {
    const samples = [
      "Hola",
      "Cotización COT-0150",
      "Álvaro Gómez Peña — Ñandú",
      "$ 1.250.000",
      "WWW MMM iii lll",
      "Retención en la fuente (4 %)",
    ];
    const sizes = [8, 9.5, 12, 17];
    const cases = samples.flatMap((text) =>
      sizes.map((size) => ({ text, size }))
    );
    const bytes = build((pdf) => {
      const page = pdf.add_page();
      cases.forEach(({ text, size }, index) => {
        page.text(20, 20 + index * 12, text, { font, size });
      });
    });
    const { items } = (await read_with_pdfjs(bytes)).pages[0];
    assert_equal(items.length, cases.length, "pdf.js items:");
    cases.forEach(({ text, size }, index) => {
      assert_close(
        measured_width(text, font, size),
        items[index].width,
        WIDTH_TOLERANCE,
        `${font} ${size} ${JSON.stringify(text)}:`,
      );
    });
  });
}
