// Tests of js/document_layout.js: the PDF of a quote or a bill, the file name
// and the texts to send by WhatsApp and email. The PDF is checked by its bytes
// and read back with pdf.js, which needs internet (architecture, section 10.4).
import {
  build_document_pdf,
  disclaimer_text,
  mailto_url,
  pdf_file_name,
  whatsapp_url,
} from "../js/document_layout.js";
import { document_total, format_money } from "../js/document_model.js";
import {
  image_placements,
  page_contents,
  parse_xref,
  read_images,
  read_objects,
  read_with_pdfjs,
  to_latin1,
} from "./pdf_inspector.js";
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  create_random,
  document_with_lines,
  logo_data_url,
  make_document,
  make_line,
  reference_document,
  rgb_logo_bytes,
  sample_business,
  sample_client,
  tall_logo_data_url,
  TALL_LOGO_HEIGHT,
  TALL_LOGO_WIDTH,
} from "./fixtures.js";

const PAGE_HEIGHT = 792;
const MARGIN = 50;
const RIGHT_EDGE = 562;
const LOGO_BOX = 80;
const POSITION_TOLERANCE = 0.01;
// Heights in PDF coordinates (the origin is the lower left corner). The footer
// of every page lives below FOOTER_BAND_TOP; the body must stay above
// BODY_BOTTOM, and the last row of a full page must come close to it.
const FOOTER_BAND_TOP = 55;
const BODY_BOTTOM = 76;
const LAST_ROW_CEILING = 110;
const WORDS_IN_LONG_DESCRIPTION = 900;
const RANDOM_DOCUMENTS = 8;

// Every PDF is built and read once, however many tests look at it.
const read_cache = new Map();
function read_once(key, make_bytes) {
  if (!read_cache.has(key)) {
    read_cache.set(key, read_with_pdfjs(make_bytes()));
  }
  return read_cache.get(key);
}

function business_with_logo() {
  return sample_business({ logo: logo_data_url() });
}

function reference_bytes() {
  return build_document_pdf(reference_document(), business_with_logo());
}

function five_lines_document() {
  return document_with_lines(5, { withholding_percent: 4 });
}

function forty_lines_document() {
  return document_with_lines(40, { withholding_percent: 4 });
}

const read_reference = () => read_once("reference", reference_bytes);
const read_five_lines = () =>
  read_once(
    "five",
    () => build_document_pdf(five_lines_document(), business_with_logo()),
  );
const read_forty_lines = () =>
  read_once(
    "forty",
    () => build_document_pdf(forty_lines_document(), business_with_logo()),
  );

function texts_of(page) {
  return page.items.map((item) => item.text);
}

function all_texts(result) {
  return result.pages.flatMap(texts_of);
}

// The value written on the same row as a label: the item to the right of it
// with the same baseline.
function value_beside(page, label) {
  const label_item = page.items.find((item) => item.text === label);
  assert_true(Boolean(label_item), `there is no "${label}"`);
  const same_row = page.items.filter((item) =>
    Math.abs(item.y - label_item.y) < POSITION_TOLERANCE &&
    item.x > label_item.x
  );
  assert_true(same_row.length > 0, `nothing beside "${label}"`);
  return same_row.map((item) => item.text);
}

function assert_valid_structure(bytes, message) {
  assert_equal(to_latin1(bytes.subarray(0, 8)), "%PDF-1.4", message);
  assert_equal(to_latin1(bytes.subarray(bytes.length - 6)), "%%EOF\n", message);
  parse_xref(bytes);
  for (const object of read_objects(bytes)) {
    assert_true(object.starts_correctly, `${message} object ${object.id}`);
    if (object.is_stream) {
      assert_equal(
        object.declared_length,
        object.actual_length,
        `${message} /Length of object ${object.id}:`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// The bytes of the file
// ---------------------------------------------------------------------------

test("el PDF de un documento tiene estructura válida: xref exacta y /Length exactos", () => {
  assert_valid_structure(reference_bytes(), "reference:");
  assert_valid_structure(
    build_document_pdf(forty_lines_document(), business_with_logo()),
    "forty lines:",
  );
  assert_valid_structure(
    build_document_pdf(
      make_document({ lines: [make_line("Servicio", 1, 1000)], notes: "Nota" }),
      sample_business(),
    ),
    "without logo:",
  );
});

test("el mismo documento da siempre los mismos bytes", () => {
  assert_deep_equal(reference_bytes(), reference_bytes());
});

test("el logo va en el PDF con los mismos bytes del JPEG original", () => {
  const images = read_images(reference_bytes());
  assert_equal(images.length, 1);
  assert_deep_equal(images[0].data, rgb_logo_bytes());
});

test("el logo se dibuja dentro de 80 × 80 puntos, en la esquina superior izquierda y sin deformarse", () => {
  const [placement] = image_placements(page_contents(reference_bytes())[0]);
  // 60 x 30 pixels scaled to fit the box: 80 x 40 points.
  assert_equal(placement.width, LOGO_BOX);
  assert_equal(placement.height, 40);
  assert_equal(placement.x, MARGIN);
  assert_equal(placement.y, PAGE_HEIGHT - MARGIN - placement.height);
});

test("un logo más alto que ancho se escala por su altura y cabe en 80 × 80 puntos", () => {
  const bytes = build_document_pdf(
    reference_document(),
    sample_business({ logo: tall_logo_data_url() }),
  );
  const [placement] = image_placements(page_contents(bytes)[0]);
  // 30 x 60 pixels scaled to fit the box: 40 x 80 points.
  assert_equal(placement.height, LOGO_BOX);
  assert_equal(
    placement.width,
    (TALL_LOGO_WIDTH * LOGO_BOX) / TALL_LOGO_HEIGHT,
  );
  assert_equal(placement.x, MARGIN);
  assert_equal(placement.y, PAGE_HEIGHT - MARGIN - LOGO_BOX);
});

test("sin logo, o con un logo que no es un JPEG, el PDF no lleva imagen y se arma igual", () => {
  const document = reference_document();
  const without = build_document_pdf(document, sample_business());
  assert_equal(read_images(without).length, 0);
  for (
    const logo of [
      "data:image/png;base64,AAAA",
      "data:image/jpeg;base64,@@@",
      "x",
    ]
  ) {
    const bytes = build_document_pdf(document, sample_business({ logo }));
    assert_equal(read_images(bytes).length, 0, logo);
    assert_valid_structure(bytes, logo);
  }
});

// ---------------------------------------------------------------------------
// What a PDF reader sees
// ---------------------------------------------------------------------------

test("pdf.js lee el documento de referencia: número, cliente, fechas y renglón", async () => {
  const result = await read_reference();
  const texts = all_texts(result);
  assert_equal(result.page_count, 1);
  assert_true(texts.includes("N.º COT-0150"), "document number");
  assert_true(texts.includes("COTIZACIÓN"), "kind");
  assert_true(texts.includes("Álvaro Gómez Peña"), "client");
  assert_true(texts.includes("Taller Ejemplo S.A.S."), "business");
  assert_true(texts.includes("Fecha: 12 de octubre de 2026"), "date");
  assert_true(
    texts.includes("Válida hasta: 27 de octubre de 2026"),
    "due date",
  );
  assert_true(texts.includes("Servicio de instalación"), "line description");
});

test("pdf.js lee el total del documento de referencia: «TOTAL» con $ 38.332 en la misma línea", async () => {
  const [page] = (await read_reference()).pages;
  assert_deep_equal(value_beside(page, "TOTAL"), ["$ 38.332"]);
});

test("pdf.js lee las líneas de totales del documento de referencia", async () => {
  const [page] = (await read_reference()).pages;
  assert_deep_equal(value_beside(page, "Subtotal"), ["$ 33.332"]);
  assert_deep_equal(value_beside(page, "IVA 19 %"), ["$ 6.333"]);
  assert_deep_equal(value_beside(page, "Retención en la fuente (4 %)"), [
    "-$ 1.333",
  ]);
});

test("pdf.js lee el renglón con su cantidad, valor, descuento, IVA y total", async () => {
  const [page] = (await read_reference()).pages;
  const row = value_beside(page, "Servicio de instalación");
  assert_deep_equal(row, ["3", "$ 12.345", "10 %", "19 %", "$ 33.332"]);
});

test("el PDF lleva la leyenda «no es una factura electrónica» en cada hoja", async () => {
  const legend = "Este documento no es una factura electrónica.";
  for (const result of [await read_reference(), await read_forty_lines()]) {
    for (const page of result.pages) {
      assert_true(texts_of(page).includes(legend), "legend");
    }
  }
});

test("pdf.js encuentra una imagen cuando hay logo y ninguna cuando no hay", async () => {
  const [page] = (await read_reference()).pages;
  assert_deep_equal(page.images, [{ width: 60, height: 30 }]);
  const without = await read_once(
    "no_logo",
    () => build_document_pdf(reference_document(), sample_business()),
  );
  assert_equal(without.pages[0].images.length, 0);
});

test("5 renglones caben en 1 página y 40 renglones ocupan 2", async () => {
  assert_equal((await read_five_lines()).page_count, 1);
  assert_equal((await read_forty_lines()).page_count, 2);
});

test("el pie dice «Página 1 de 2» y «Página 2 de 2» en cada hoja", async () => {
  const result = await read_forty_lines();
  assert_true(texts_of(result.pages[0]).includes("Página 1 de 2"));
  assert_true(texts_of(result.pages[1]).includes("Página 2 de 2"));
  const single = await read_five_lines();
  assert_true(texts_of(single.pages[0]).includes("Página 1 de 1"));
});

test("la segunda hoja repite la cabecera de la tabla y dice de qué documento es", async () => {
  const [first, second] = (await read_forty_lines()).pages;
  assert_equal(
    texts_of(first).filter((text) => text === "Descripción").length,
    1,
  );
  assert_equal(
    texts_of(second).filter((text) => text === "Descripción").length,
    1,
  );
  assert_true(texts_of(second).includes("Cotización COT-0150 (continuación)"));
  assert_true(!texts_of(first).some((text) => text.includes("(continuación)")));
});

test("los totales van solo en la última hoja, debajo del último renglón", async () => {
  const [first, second] = (await read_forty_lines()).pages;
  for (const label of ["Subtotal", "TOTAL"]) {
    assert_true(!texts_of(first).includes(label), `${label} on page 1`);
    assert_true(texts_of(second).includes(label), `${label} on page 2`);
  }
  const last_row = second.items.find((item) => item.text === "Producto 40");
  const total = second.items.find((item) => item.text === "TOTAL");
  assert_true(total.y < last_row.y, "TOTAL is below the last row");
});

test("los 40 renglones salen todos, en orden, con el total que calcula el modelo", async () => {
  const result = await read_forty_lines();
  const texts = all_texts(result);
  const products = texts.filter((text) => /^Producto \d+$/.test(text));
  assert_deep_equal(
    products,
    Array.from({ length: 40 }, (_, index) => `Producto ${index + 1}`),
  );
  const last_page = result.pages.at(-1);
  assert_deep_equal(
    value_beside(last_page, "TOTAL"),
    [format_money(document_total(forty_lines_document()))],
  );
});

test("ningún texto invade el pie: el cuerpo termina arriba y la hoja llena llega cerca del límite", async () => {
  const [first, second] = (await read_forty_lines()).pages;
  for (const page of [first, second]) {
    for (const item of page.items) {
      assert_true(
        item.y <= FOOTER_BAND_TOP || item.y >= BODY_BOTTOM,
        `"${item.text}" at ${item.y} is inside the footer band`,
      );
    }
  }
  const body = first.items.filter((item) => item.y >= BODY_BOTTOM);
  const lowest = Math.min(...body.map((item) => item.y));
  assert_true(lowest < LAST_ROW_CEILING, `the first page ends at ${lowest}`);
});

test("ningún texto pasa de los márgenes", async () => {
  const wide_document = make_document({
    lines: [
      make_line("P".repeat(500), 1, 5000, 0, 19),
      make_line("Palabra corta y luego ".repeat(40), 2, 7500, 5, 5),
    ],
    notes: "N".repeat(400),
    client: sample_client({ name: "C".repeat(60), address: "A".repeat(300) }),
  });
  const result = await read_once("wide", () =>
    build_document_pdf(
      wide_document,
      sample_business({ name: "B".repeat(150), footer_text: "F".repeat(600) }),
    ));
  for (const page of [...result.pages, ...(await read_forty_lines()).pages]) {
    for (const item of page.items) {
      assert_true(
        item.x >= MARGIN - POSITION_TOLERANCE &&
          item.x + item.width <= RIGHT_EDGE + POSITION_TOLERANCE,
        `"${item.text.slice(0, 30)}" goes from ${item.x} to ${
          item.x + item.width
        }`,
      );
    }
  }
});

test("una descripción de 900 palabras se reparte entre hojas sin perder ninguna", async () => {
  const words = Array.from(
    { length: WORDS_IN_LONG_DESCRIPTION },
    (_, index) => `p${String(index + 1).padStart(3, "0")}`,
  );
  const document = make_document({
    lines: [
      make_line(words.join(" "), 1, 1000, 0, 19),
      make_line("Segundo renglón", 1, 2000, 0, 19),
    ],
  });
  const result = await read_once(
    "long_description",
    () => build_document_pdf(document, sample_business()),
  );
  assert_true(result.page_count >= 3, `${result.page_count} pages`);
  const found = all_texts(result).join(" ").match(/p\d{3}/g);
  assert_deep_equal(found, words);
  const last_page = result.pages.at(-1);
  assert_true(texts_of(last_page).includes("Segundo renglón"));
  assert_true(texts_of(last_page).includes("TOTAL"));
});

test("el pie del negocio llega a 3 líneas como máximo y termina en «…» si es más largo", async () => {
  const long_footer = "Texto del pie de página de este negocio. ".repeat(30);
  const result = await read_once(
    "long_footer",
    () =>
      build_document_pdf(
        reference_document(),
        sample_business({ footer_text: long_footer }),
      ),
  );
  const footer_lines = result.pages[0].items
    .filter((item) => item.y <= FOOTER_BAND_TOP && item.x < 100)
    .sort((first, second) => second.y - first.y)
    .map((item) => item.text);
  // Three lines of the business footer and one of the legend.
  assert_equal(footer_lines.length, 4);
  assert_true(footer_lines[2].endsWith("…"), footer_lines[2]);
  assert_equal(footer_lines[3], disclaimer_text(reference_document()));
});

test("sin ser responsable de IVA el PDF no lleva columna ni líneas de IVA y lo dice en el pie", async () => {
  const document = reference_document({ charges_vat: false });
  const result = await read_once(
    "no_vat",
    () => build_document_pdf(document, sample_business({ charges_vat: false })),
  );
  const texts = all_texts(result);
  assert_true(
    !texts.some((text) => text === "IVA" || text.startsWith("IVA ")),
    "IVA text",
  );
  assert_true(
    texts.includes(
      "Este documento no es una factura electrónica. No responsable de IVA.",
    ),
  );
  assert_deep_equal(value_beside(result.pages[0], "TOTAL"), ["$ 31.999"]);
});

test("el PDF muestra el descuento general y solo las líneas que no son cero", async () => {
  const document = make_document({
    lines: [make_line("Servicio", 1, 100000, 0, 19)],
    discount_percent: 10,
  });
  const result = await read_once(
    "general_discount",
    () => build_document_pdf(document, sample_business()),
  );
  const [page] = result.pages;
  assert_deep_equal(value_beside(page, "Descuento (10 %)"), ["-$ 10.000"]);
  assert_deep_equal(value_beside(page, "IVA 19 %"), ["$ 17.100"]);
  assert_deep_equal(value_beside(page, "TOTAL"), ["$ 107.100"]);
  assert_true(!texts_of(page).some((text) => text.startsWith("Retención")));
});

test("las notas y los datos para el pago aparecen solo si existen", async () => {
  const document = make_document({
    lines: [make_line("Servicio", 1, 1000)],
    notes: "Entrega en 5 días",
  });
  const result = await read_once(
    "notes",
    () => build_document_pdf(document, sample_business()),
  );
  const texts = all_texts(result);
  assert_true(texts.includes("Notas") && texts.includes("Entrega en 5 días"));
  assert_true(texts.includes("Datos para el pago"));
  const bare = await read_once(
    "bare",
    () =>
      build_document_pdf(
        make_document({ lines: [make_line("Servicio", 1, 1000)] }),
        sample_business({ payment_info: "" }),
      ),
  );
  assert_true(!all_texts(bare).includes("Notas"));
  assert_true(!all_texts(bare).includes("Datos para el pago"));
});

test("una cuenta de cobro lleva su título y su vencimiento", async () => {
  const bill = make_document({
    kind: "bill",
    number: "CC-0003",
    due_date: "2026-11-11",
    lines: [make_line("Servicio", 1, 1000)],
  });
  const result = await read_once(
    "bill",
    () => build_document_pdf(bill, sample_business()),
  );
  const texts = all_texts(result);
  assert_true(texts.includes("CUENTA DE COBRO"));
  assert_true(texts.includes("N.º CC-0003"));
  assert_true(texts.includes("Vence: 11 de noviembre de 2026"));
});

test(`${RANDOM_DOCUMENTS} documentos al azar: el total del PDF es el del modelo`, async () => {
  const random = create_random();
  for (let index = 0; index < RANDOM_DOCUMENTS; index += 1) {
    const lines = Array.from(
      { length: random.int(1, 12) },
      (_, line_index) =>
        make_line(
          `Renglón ${line_index + 1}`,
          random.int(1, 1000) / 100,
          random.int(0, 900000),
          random.int(0, 30),
          random.pick([0, 5, 19]),
        ),
    );
    const document = make_document({
      lines,
      discount_percent: random.int(0, 20),
      withholding_percent: random.pick([0, 2, 4, 11]),
    });
    const result = await read_with_pdfjs(
      build_document_pdf(document, sample_business()),
    );
    const message = `seed ${random.seed}, document ${index}:`;
    assert_deep_equal(
      value_beside(result.pages.at(-1), "TOTAL"),
      [format_money(document_total(document))],
      message,
    );
  }
});

// ---------------------------------------------------------------------------
// File name and texts to send
// ---------------------------------------------------------------------------

test("el nombre del archivo lleva tipo, número y cliente sin tildes ni espacios", () => {
  assert_equal(
    pdf_file_name(reference_document()),
    "cotizacion_COT-0150_alvaro_gomez_pena.pdf",
  );
  const bill = make_document({
    kind: "bill",
    number: "CC-0003",
    client: sample_client({ name: "Ñandú & Hijos Ltda." }),
  });
  assert_equal(
    pdf_file_name(bill),
    "cuenta_de_cobro_CC-0003_nandu_hijos_ltda.pdf",
  );
});

test("el nombre del archivo se corta a 40 letras del cliente y limpia el número", () => {
  const long_name = make_document({
    client: sample_client({ name: "abc ".repeat(30) }),
  });
  const name = pdf_file_name(long_name);
  assert_equal(
    name,
    "cotizacion_COT-0150_abc_abc_abc_abc_abc_abc_abc_abc_abc_abc.pdf",
  );
  const odd_number = make_document({
    number: "COT-0150/../x",
    client: sample_client({ name: "" }),
  });
  assert_equal(pdf_file_name(odd_number), "cotizacion_COT-0150x.pdf");
});

test("la leyenda cambia si el negocio no es responsable de IVA", () => {
  assert_equal(
    disclaimer_text(make_document({ charges_vat: true })),
    "Este documento no es una factura electrónica.",
  );
  assert_equal(
    disclaimer_text(make_document({ charges_vat: false })),
    "Este documento no es una factura electrónica. No responsable de IVA.",
  );
});

function message_lines(url_text) {
  const url = new URL(url_text);
  return url.searchParams.get("text").split("\n");
}

test("el enlace de WhatsApp lleva el teléfono con el 57 y el resumen codificado", () => {
  const url = whatsapp_url(reference_document(), sample_business());
  assert_true(url.startsWith("https://wa.me/573109876543?text="), url);
  assert_deep_equal(message_lines(url), [
    "Hola Álvaro Gómez Peña, te comparto la cotización COT-0150 de Taller Ejemplo S.A.S..",
    "Total: $ 38.332",
    "Válida hasta: 27 de octubre de 2026",
    "Te envío el PDF adjunto.",
  ]);
});

test("sin teléfono del cliente el enlace de WhatsApp abre WhatsApp para elegir el chat", () => {
  const document = reference_document({ client: sample_client({ phone: "" }) });
  assert_true(
    whatsapp_url(document, sample_business()).startsWith(
      "https://wa.me/?text=",
    ),
  );
});

test("una cuenta de cobro sin nombre de negocio ni fecha límite se resume sin esos datos", () => {
  const bill = make_document({
    kind: "bill",
    number: "CC-0003",
    due_date: "",
    lines: [make_line("Servicio", 1, 1000)],
  });
  assert_deep_equal(
    message_lines(whatsapp_url(bill, sample_business({ name: "" }))),
    [
      "Hola Álvaro Gómez Peña, te comparto la cuenta de cobro CC-0003.",
      "Total: $ 1.000",
      "Te envío el PDF adjunto.",
    ],
  );
  const due = make_document({ ...bill, due_date: "2026-11-11" });
  assert_true(
    message_lines(whatsapp_url(due, sample_business())).includes(
      "Vence: 11 de noviembre de 2026",
    ),
  );
});

test("el enlace de correo lleva el correo del cliente, el asunto y el cuerpo codificados", () => {
  const url_text = mailto_url(reference_document(), sample_business());
  assert_true(
    url_text.startsWith("mailto:alvaro@ejemplo.test?subject="),
    url_text,
  );
  const url = new URL(url_text);
  assert_equal(
    url.searchParams.get("subject"),
    "Cotización COT-0150 - Taller Ejemplo S.A.S.",
  );
  assert_equal(
    url.searchParams.get("body").split("\n").at(1),
    "Total: $ 38.332",
  );
  const without_email = mailto_url(
    reference_document({ client: sample_client({ email: "  " }) }),
    sample_business(),
  );
  assert_true(without_email.startsWith("mailto:?subject="), without_email);
});

test("lo que escribe la persona no rompe el enlace: caracteres especiales se codifican", () => {
  const document = reference_document({
    client: sample_client({
      name: "Ana & Co #1 100% ?=",
      email: "ana@ejemplo.test",
    }),
  });
  const lines = message_lines(whatsapp_url(document, sample_business()));
  assert_equal(
    lines[0],
    "Hola Ana & Co #1 100% ?=, te comparto la cotización COT-0150 de Taller Ejemplo S.A.S..",
  );
  const url = new URL(mailto_url(document, sample_business()));
  assert_equal(url.searchParams.get("body").split("\n")[0], lines[0]);
});
