// Tests of js/document_model.js: money, totals, numbering, statuses,
// validation, dates, data cleaning and the backup. The expected values come
// from section 4.6 of the architecture and were worked out by hand, never by
// running the code under test.
import {
  blank_line,
  calculate_totals,
  clean_tax_id,
  convert_quote_to_bill,
  create_document,
  document_total,
  duplicate_document,
  effective_status,
  empty_data,
  export_backup,
  filter_documents,
  format_date_long,
  format_date_short,
  format_money,
  format_month,
  format_percent,
  format_quantity,
  is_valid_key,
  min_counter,
  monthly_series,
  monthly_summary,
  needs_backup_reminder,
  normalize_text,
  parse_backup,
  parse_decimal,
  parse_money,
  pending_bills,
  sanitize_data,
  shift_month,
  sort_documents,
  today_key,
  validate_document,
  whatsapp_phone,
} from "../js/document_model.js";
import {
  assert_close,
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  create_random,
  logo_data_url,
  make_document,
  make_line,
  NOW,
  reference_document,
  sample_business,
  sample_client,
  TODAY,
} from "./fixtures.js";

const MONTHS_SHORT = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];
const MONTHS_LONG = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const RANDOM_LINES = 5000;
const RANDOM_DOCUMENTS = 2000;
const RANDOM_JUNK_DATA = 1500;
// Half a peso plus a margin for the floating point error of the comparison.
const HALF_PESO_MARGIN = 0.5 + 1e-6;

function totals_of(lines, overrides = {}) {
  return calculate_totals(make_document({ lines, ...overrides }));
}

// The money of one line, with nothing around it.
function line_value(quantity, unit_price, discount_percent = 0) {
  return totals_of([make_line("x", quantity, unit_price, discount_percent)])
    .line_totals[0];
}

function creation_context(counters, overrides = {}) {
  return {
    business: sample_business(),
    counters,
    today: TODAY,
    id: "new_id",
    now: NOW,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Lines, discounts, VAT and withholding (architecture, sections 4.1 and 4.6)
// ---------------------------------------------------------------------------

test("renglón 3 × 12.345 con 10 % de descuento: 33.331,5 sube a 33.332", () => {
  assert_equal(line_value(3, 12345, 10), 33332);
});

test("referencia: IVA 19 % da 6.333, retención 4 % da 1.333 y el total es 38.332", () => {
  const totals = calculate_totals(reference_document());
  assert_equal(totals.subtotal, 33332);
  assert_equal(totals.base, 33332);
  assert_deep_equal(totals.vat, [{ rate: 19, base: 33332, amount: 6333 }]);
  assert_equal(totals.vat_total, 6333);
  assert_equal(totals.withholding, 1333);
  assert_equal(totals.total, 38332);
  assert_equal(document_total(reference_document()), 38332);
});

test("cantidad 2,5 × 80.000 es 200.000", () => {
  assert_equal(line_value(2.5, 80000), 200000);
});

test("cantidad 0,33 × 10.000 es 3.300", () => {
  assert_equal(line_value(0.33, 10000), 3300);
});

test("1 × 999 con 100 % de descuento es 0", () => {
  assert_equal(line_value(1, 999, 100), 0);
});

test("el redondeo es mitad hacia arriba, no hacia abajo ni al par", () => {
  assert_equal(line_value(1, 5, 50), 3); // 2,5
  assert_equal(line_value(1, 3, 50), 2); // 1,5
  assert_equal(line_value(0.5, 1), 1); // 0,5
  assert_equal(line_value(1, 1, 49), 1); // 0,51
  assert_equal(line_value(1, 1, 51), 0); // 0,49
});

test("los valores grandes salen exactos: 100.000 × $ 9.999.999.999", () => {
  assert_equal(line_value(100000, 9999999999), 999999999900000);
});

test("descuento general 10 % sobre 100.000 (IVA 19) y 50.000 (IVA 5)", () => {
  const totals = totals_of(
    [
      make_line("A", 1, 100000, 0, 19),
      make_line("B", 1, 50000, 0, 5),
    ],
    { discount_percent: 10 },
  );
  assert_equal(totals.subtotal, 150000);
  assert_equal(totals.general_discount, 15000);
  assert_equal(totals.base, 135000);
  assert_deep_equal(totals.vat, [
    { rate: 5, base: 45000, amount: 2250 },
    { rate: 19, base: 90000, amount: 17100 },
  ]);
  assert_equal(totals.vat_total, 19350);
  assert_equal(totals.total, 154350);
});

test("descuento general sobre tres renglones de 33.333: las bases suman exactamente 89.999", () => {
  const totals = totals_of(
    [
      make_line("A", 1, 33333, 0, 19),
      make_line("B", 1, 33333, 0, 19),
      make_line("C", 1, 33333, 0, 19),
    ],
    { discount_percent: 10 },
  );
  assert_equal(totals.subtotal, 99999);
  assert_equal(totals.general_discount, 10000);
  assert_equal(totals.base, 89999);
  assert_equal(totals.vat.length, 1);
  assert_equal(totals.vat[0].base, 89999);
});

test("el descuento general se reparte por mayor resto con tarifas distintas", () => {
  // 10.000 is split among three equal lines: 3.333 each, and the leftover
  // peso goes to the first one (a tie in remainders: the lowest position wins).
  const totals = totals_of(
    [
      make_line("A", 1, 33333, 0, 19),
      make_line("B", 1, 33333, 0, 5),
      make_line("C", 1, 33333, 0, 0),
    ],
    { discount_percent: 10 },
  );
  assert_deep_equal(totals.vat, [
    { rate: 5, base: 30000, amount: 1500 },
    { rate: 19, base: 29999, amount: 5700 },
  ]);
});

test("sin ser responsable de IVA todos los IVA son 0 y no hay líneas de IVA", () => {
  const totals = totals_of(
    [make_line("A", 1, 100000, 0, 19), make_line("B", 2, 50000, 0, 5)],
    { charges_vat: false },
  );
  assert_deep_equal(totals.vat, []);
  assert_equal(totals.vat_total, 0);
  assert_equal(totals.total, 200000);
});

test("la retención se calcula sobre la base (con descuento y sin IVA), no sobre el subtotal", () => {
  const totals = totals_of([make_line("A", 1, 100000, 0, 19)], {
    discount_percent: 10,
    withholding_percent: 10,
  });
  assert_equal(totals.base, 90000);
  assert_equal(totals.withholding, 9000);
  assert_equal(totals.vat_total, 17100);
  assert_equal(totals.total, 90000 + 17100 - 9000);
});

test("un documento sin renglones suma cero", () => {
  const totals = totals_of([]);
  assert_equal(totals.total, 0);
  assert_deep_equal(totals.vat, []);
});

test(`${RANDOM_LINES} renglones al azar quedan a menos de medio peso de la cuenta exacta`, () => {
  const random = create_random();
  for (let index = 0; index < RANDOM_LINES; index += 1) {
    const quantity_hundredths = random.int(1, 1000000);
    const unit_price = random.int(0, 5000000);
    const discount_hundredths = random.int(0, 10000);
    const result = line_value(
      quantity_hundredths / 100,
      unit_price,
      discount_hundredths / 100,
    );
    // result × 1.000.000 must be within half a peso (500.000) of the exact
    // product, which is worked out with BigInt.
    const exact = BigInt(quantity_hundredths) * BigInt(unit_price) *
      BigInt(10000 - discount_hundredths);
    const gap = BigInt(result) * 1000000n - exact;
    const message = `seed ${random.seed}, line ${index}`;
    assert_true((gap < 0n ? -gap : gap) <= 500000n, message);
  }
});

test(`${RANDOM_DOCUMENTS} documentos al azar: los totales siempre cuadran`, () => {
  const random = create_random();
  for (let index = 0; index < RANDOM_DOCUMENTS; index += 1) {
    const line_count = random.int(1, 6);
    const lines = Array.from(
      { length: line_count },
      (_, line_index) =>
        make_line(
          `L${line_index}`,
          random.int(1, 10000) / 100,
          random.int(0, 3000000),
          random.int(0, 100),
          random.pick([5, 19]),
        ),
    );
    const charges_vat = random.next() < 0.7;
    const document = make_document({
      lines,
      charges_vat,
      discount_percent: random.int(0, 100),
      withholding_percent: random.int(0, 100),
    });
    const totals = calculate_totals(document);
    const message = `seed ${random.seed}, document ${index}`;
    const sum = (values) => values.reduce((total, value) => total + value, 0);
    assert_equal(sum(totals.line_totals), totals.subtotal, message);
    assert_equal(
      totals.subtotal - totals.general_discount,
      totals.base,
      message,
    );
    assert_true(
      totals.general_discount >= 0 &&
        totals.general_discount <= totals.subtotal,
      message,
    );
    if (charges_vat) {
      // Every line pays VAT, so the bases of the rates add up to the base.
      assert_equal(
        sum(totals.vat.map((entry) => entry.base)),
        totals.base,
        message,
      );
    } else {
      assert_deep_equal(totals.vat, [], message);
    }
    for (const entry of totals.vat) {
      assert_close(
        entry.amount,
        (entry.base * entry.rate) / 100,
        HALF_PESO_MARGIN,
        message,
      );
    }
    assert_equal(
      totals.total,
      totals.base + totals.vat_total - totals.withholding,
      message,
    );
    assert_true(Number.isInteger(totals.total), message);
  }
});

// ---------------------------------------------------------------------------
// Formats
// ---------------------------------------------------------------------------

test("format_money: $ 1.250.000, $ 0 y puntos de miles en todos los tamaños", () => {
  assert_equal(format_money(1250000), "$ 1.250.000");
  assert_equal(format_money(0), "$ 0");
  assert_equal(format_money(999), "$ 999");
  assert_equal(format_money(1000), "$ 1.000");
  assert_equal(format_money(100000), "$ 100.000");
  assert_equal(format_money(1234567890), "$ 1.234.567.890");
});

test("format_money: un valor negativo lleva el signo menos delante del $", () => {
  assert_equal(format_money(-5000), "-$ 5.000");
});

test("format_date_long y format_date_short escriben el mes en español", () => {
  assert_equal(format_date_long("2026-10-12"), "12 de octubre de 2026");
  assert_equal(format_date_short("2026-10-12"), "12 oct 2026");
  MONTHS_LONG.forEach((month, index) => {
    const key = `2026-${String(index + 1).padStart(2, "0")}-05`;
    assert_equal(format_date_long(key), `5 de ${month} de 2026`);
    assert_equal(format_date_short(key), `5 ${MONTHS_SHORT[index]} 2026`);
  });
});

test("format_month escribe «octubre de 2026»", () => {
  assert_equal(format_month("2026-10"), "octubre de 2026");
});

test("cantidades y porcentajes llevan coma decimal", () => {
  assert_equal(format_quantity(2.5), "2,5");
  assert_equal(format_quantity(3), "3");
  assert_equal(format_quantity(0.33), "0,33");
  assert_equal(format_percent(19), "19 %");
  assert_equal(format_percent(2.5), "2,5 %");
});

test("parse_money acepta puntos de miles y el signo de pesos, y descarta decimales", () => {
  assert_equal(parse_money("1250000"), 1250000);
  assert_equal(parse_money("1.250.000"), 1250000);
  assert_equal(parse_money("$ 1.250.000"), 1250000);
  assert_equal(parse_money("1.250.000,50"), 1250000);
  assert_true(Number.isNaN(parse_money("")));
  assert_true(Number.isNaN(parse_money("abc")));
});

test("parse_decimal acepta coma o punto y redondea a dos decimales", () => {
  assert_equal(parse_decimal("2,5"), 2.5);
  assert_equal(parse_decimal("2.5"), 2.5);
  assert_equal(parse_decimal("0,333"), 0.33);
  assert_true(Number.isNaN(parse_decimal("abc")));
  assert_true(Number.isNaN(parse_decimal("")));
});

test("las fechas son claves AAAA-MM-DD que existen en el calendario", () => {
  assert_equal(today_key(new Date(2026, 9, 12, 23, 59)), "2026-10-12");
  assert_equal(today_key(new Date(2026, 0, 1, 0, 0)), "2026-01-01");
  assert_true(is_valid_key("2028-02-29"));
  assert_true(!is_valid_key("2026-02-29"));
  assert_true(!is_valid_key("2026-13-01"));
  assert_true(!is_valid_key("12/10/2026"));
  assert_true(!is_valid_key(20261012));
  assert_true(!is_valid_key(null));
});

test("shift_month cruza el cambio de año en las dos direcciones", () => {
  assert_equal(shift_month("2026-10", -1), "2026-09");
  assert_equal(shift_month("2026-01", -1), "2025-12");
  assert_equal(shift_month("2026-12", 1), "2027-01");
  assert_equal(shift_month("2026-10", -12), "2025-10");
});

test("normalize_text quita tildes, mayúsculas y espacios de sobra", () => {
  assert_equal(normalize_text("  ÁLVARO   Gómez Peña "), "alvaro gomez pena");
  assert_equal(normalize_text(null), "");
});

// ---------------------------------------------------------------------------
// Numbering
// ---------------------------------------------------------------------------

test("la numeración empieza en COT-0001 y sigue con COT-0002", () => {
  const first = create_document(
    "quote",
    creation_context({ quote: 1, bill: 1 }),
  );
  assert_equal(first.document.number, "COT-0001");
  assert_deep_equal(first.counters, { quote: 2, bill: 1 });
  const second = create_document("quote", creation_context(first.counters));
  assert_equal(second.document.number, "COT-0002");
});

test("cada tipo lleva su propio contador y su propio prefijo", () => {
  const bill = create_document("bill", creation_context({ quote: 7, bill: 3 }));
  assert_equal(bill.document.number, "CC-0003");
  assert_deep_equal(bill.counters, { quote: 7, bill: 4 });
  const custom = create_document(
    "quote",
    creation_context({ quote: 1, bill: 1 }, {
      business: sample_business({ quote_prefix: "PRES" }),
    }),
  );
  assert_equal(custom.document.number, "PRES-0001");
});

test("con contador inicial 150 el primer número es COT-0150", () => {
  const created = create_document(
    "quote",
    creation_context({ quote: 150, bill: 1 }),
  );
  assert_equal(created.document.number, "COT-0150");
  assert_equal(created.counters.quote, 151);
});

test("con 9999 sale COT-9999 y luego COT-10000", () => {
  const last_four_digits = create_document(
    "quote",
    creation_context({ quote: 9999, bill: 1 }),
  );
  assert_equal(last_four_digits.document.number, "COT-9999");
  const five_digits = create_document(
    "quote",
    creation_context(last_four_digits.counters),
  );
  assert_equal(five_digits.document.number, "COT-10000");
});

test("borrar un borrador no devuelve el número: el contador vive aparte de la lista", () => {
  const first = create_document(
    "quote",
    creation_context({ quote: 1, bill: 1 }),
  );
  let documents = [first.document];
  documents = documents.filter((document) => document.id !== first.document.id);
  assert_equal(documents.length, 0);
  const second = create_document("quote", creation_context(first.counters));
  assert_equal(second.document.number, "COT-0002");
});

test("min_counter nunca baja de lo ya usado con ese prefijo", () => {
  const documents = [
    make_document({ number: "COT-0007" }),
    make_document({ id: "b", number: "COT-0003" }),
    make_document({ id: "c", kind: "bill", number: "CC-0042" }),
    make_document({ id: "d", number: "XYZ-0099" }),
  ];
  assert_equal(min_counter(documents, "quote", "COT"), 8);
  assert_equal(min_counter(documents, "bill", "CC"), 43);
  assert_equal(min_counter([], "quote", "COT"), 1);
  assert_equal(min_counter(documents, "quote", "A.B"), 1);
});

test("un documento nuevo trae su fecha, su vigencia y los valores del negocio", () => {
  const quote = create_document(
    "quote",
    creation_context({ quote: 1, bill: 1 }, {
      business: sample_business({ default_withholding: 4 }),
    }),
  ).document;
  assert_equal(quote.status, "draft");
  assert_equal(quote.date, TODAY);
  assert_equal(quote.due_date, "2026-10-27");
  assert_equal(quote.withholding_percent, 4);
  assert_equal(quote.charges_vat, true);
  assert_equal(quote.lines.length, 1);
  assert_equal(quote.lines[0].tax_rate, 19);
  assert_equal(quote.created_at, NOW);
  assert_equal(quote.id, "new_id");
  const bill = create_document("bill", creation_context({ quote: 1, bill: 1 }))
    .document;
  assert_equal(bill.due_date, "2026-11-11");
});

test("la vigencia cruza fin de mes y fin de año", () => {
  const month_end = create_document(
    "quote",
    creation_context({ quote: 1, bill: 1 }, { today: "2026-01-31" }),
  ).document;
  assert_equal(month_end.due_date, "2026-02-15");
  const year_end = create_document(
    "bill",
    creation_context({ quote: 1, bill: 1 }, { today: "2026-12-20" }),
  ).document;
  assert_equal(year_end.due_date, "2027-01-19");
});

test("sin ser responsable de IVA el renglón nuevo no lleva tarifa", () => {
  assert_equal(blank_line(false).tax_rate, 0);
  assert_equal(blank_line(true).tax_rate, 19);
});

// ---------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------

test("una cotización Enviada con vigencia 2026-10-01 es Vencida el 2026-10-02", () => {
  const quote = make_document({ status: "sent", due_date: "2026-10-01" });
  assert_equal(effective_status(quote, "2026-10-02"), "expired");
});

test("la misma cotización Aceptada sigue Aceptada", () => {
  const quote = make_document({ status: "accepted", due_date: "2026-10-01" });
  assert_equal(effective_status(quote, "2026-10-02"), "accepted");
});

test("una cuenta de cobro Pagada nunca vence", () => {
  const bill = make_document({
    kind: "bill",
    status: "paid",
    due_date: "2020-01-01",
  });
  assert_equal(effective_status(bill, "2026-10-02"), "paid");
});

test("el día del vencimiento todavía no está vencida; el siguiente sí", () => {
  const quote = make_document({ status: "sent", due_date: "2026-10-02" });
  assert_equal(effective_status(quote, "2026-10-02"), "sent");
  assert_equal(effective_status(quote, "2026-10-03"), "expired");
});

test("Borrador vence, Rechazada no, y sin fecha límite nada vence", () => {
  const draft = make_document({ status: "draft", due_date: "2026-10-01" });
  assert_equal(effective_status(draft, "2026-10-02"), "expired");
  const rejected = make_document({
    status: "rejected",
    due_date: "2026-10-01",
  });
  assert_equal(effective_status(rejected, "2026-10-02"), "rejected");
  const open = make_document({ status: "sent", due_date: "" });
  assert_equal(effective_status(open, "2030-01-01"), "sent");
});

// ---------------------------------------------------------------------------
// Converting and duplicating
// ---------------------------------------------------------------------------

function quote_with_three_lines() {
  return make_document({
    id: "quote_1",
    status: "accepted",
    lines: [
      make_line("Instalación", 3, 12345, 10, 19),
      make_line("Material", 2.5, 80000, 0, 5),
      make_line("Transporte", 1, 15000, 0, 0),
    ],
    discount_percent: 5,
    withholding_percent: 4,
    notes: "Entrega en la obra",
  });
}

test("convertir una cotización de 3 renglones da la cuenta de cobro CC-0001", () => {
  const quote = quote_with_three_lines();
  const converted = convert_quote_to_bill(
    quote,
    creation_context({ quote: 151, bill: 1 }, { id: "bill_1" }),
  );
  assert_equal(converted.bill.number, "CC-0001");
  assert_equal(converted.bill.kind, "bill");
  assert_equal(converted.bill.status, "draft");
  assert_equal(converted.bill.date, TODAY);
  assert_equal(converted.bill.due_date, "2026-11-11");
  assert_equal(converted.bill.lines.length, 3);
  assert_deep_equal(converted.bill.lines, quote.lines);
  assert_deep_equal(converted.bill.client, quote.client);
  assert_equal(document_total(converted.bill), document_total(quote));
  assert_equal(converted.bill.converted_from, "quote_1");
  assert_equal(converted.quote.converted_to, "bill_1");
  assert_deep_equal(converted.counters, { quote: 151, bill: 2 });
});

test("convertir no toca la cotización original ni comparte sus renglones", () => {
  const quote = quote_with_three_lines();
  const converted = convert_quote_to_bill(
    quote,
    creation_context({ quote: 151, bill: 1 }, { id: "bill_1" }),
  );
  assert_equal(quote.converted_to, null);
  assert_true(converted.bill.lines[0] !== quote.lines[0]);
  converted.bill.lines[0].quantity = 99;
  converted.bill.client.name = "Otro";
  assert_equal(quote.lines[0].quantity, 3);
  assert_equal(quote.client.name, "Álvaro Gómez Peña");
});

test("duplicar da un borrador con número nuevo, la fecha de hoy y los mismos renglones", () => {
  const source = quote_with_three_lines();
  const duplicated = duplicate_document(
    source,
    creation_context({ quote: 151, bill: 1 }, { id: "copy_1" }),
  );
  assert_equal(duplicated.document.number, "COT-0151");
  assert_equal(duplicated.document.status, "draft");
  assert_equal(duplicated.document.date, TODAY);
  assert_deep_equal(duplicated.document.lines, source.lines);
  assert_equal(duplicated.document.notes, "Entrega en la obra");
  assert_equal(duplicated.document.converted_to, null);
  assert_true(duplicated.document.lines[0] !== source.lines[0]);
  assert_equal(duplicated.counters.quote, 152);
});

// ---------------------------------------------------------------------------
// Validation (the field is checked, never the wording of the message)
// ---------------------------------------------------------------------------

function fields_of(document, business = sample_business()) {
  return validate_document(document, business).map((problem) => problem.field);
}

test("un documento completo no tiene problemas", () => {
  const document = make_document({ lines: [make_line("Servicio", 1, 1000)] });
  assert_deep_equal(fields_of(document), []);
});

test("un precio de 0 es válido", () => {
  const document = make_document({ lines: [make_line("Obsequio", 1, 0)] });
  assert_deep_equal(fields_of(document), []);
});

test("falta el nombre del negocio, el del cliente y los renglones", () => {
  const document = make_document({
    client: sample_client({ name: "  " }),
    lines: [],
  });
  assert_deep_equal(fields_of(document, sample_business({ name: " " })), [
    "business_name",
    "client_name",
    "add_line_button",
  ]);
});

test("cada renglón malo señala su propio campo", () => {
  const document = make_document({
    lines: [
      make_line("", 1, 1000),
      make_line("Sin cantidad", 0, 1000),
      make_line("Precio negativo", 1, -5),
      make_line("Demasiado grande", 100000, 9999999999),
      make_line("Bien", 1, 1000),
    ],
  });
  assert_deep_equal(fields_of(document), [
    "line_description_0",
    "line_quantity_1",
    "line_price_2",
    "line_price_3",
  ]);
});

// ---------------------------------------------------------------------------
// Phone and tax id
// ---------------------------------------------------------------------------

test("el teléfono para WhatsApp lleva el 57 si no trae indicativo", () => {
  assert_equal(whatsapp_phone("300 123 4567"), "573001234567");
  assert_equal(whatsapp_phone("573001234567"), "573001234567");
  assert_equal(whatsapp_phone("+1 305 555 0100"), "13055550100");
  assert_equal(whatsapp_phone(""), "");
  assert_equal(whatsapp_phone(null), "");
});

test("el NIT solo deja dígitos y guion", () => {
  assert_equal(clean_tax_id("900.123.456-7"), "900123456-7");
  assert_equal(clean_tax_id("NIT 900123456 - 7"), "900123456-7");
  assert_equal(clean_tax_id("1".repeat(30)).length, 20);
  assert_equal(clean_tax_id(undefined), "");
});

// ---------------------------------------------------------------------------
// Cleaning of stored data
// ---------------------------------------------------------------------------

function complete_data() {
  return {
    version: 1,
    business: sample_business({
      logo: logo_data_url(),
      default_withholding: 4,
    }),
    clients: [{ id: "client_1", ...sample_client() }],
    products: [
      {
        id: "product_1",
        name: "Instalación",
        description: "Por hora",
        price: 12345,
        tax_rate: 19,
      },
    ],
    documents: [
      quote_with_three_lines(),
      make_document({
        id: "bill_1",
        kind: "bill",
        number: "CC-0001",
        status: "sent",
        lines: [make_line("Servicio", 1, 50000, 0, 19)],
        converted_from: "quote_1",
      }),
    ],
    counters: { quote: 151, bill: 2 },
    last_export: "",
  };
}

test("limpiar datos buenos no cambia nada", () => {
  const data = complete_data();
  const result = sanitize_data(data, NOW);
  assert_deep_equal(result.data, data);
  assert_deep_equal(result.discarded, {
    clients: 0,
    products: 0,
    documents: 0,
  });
});

test("limpiar descarta lo dañado y dice cuántos elementos descartó", () => {
  const data = complete_data();
  data.clients.push({ id: "client_2", name: "" }, null, "texto");
  data.products.push({ name: "Sin id", price: 5 });
  data.documents.push(
    make_document({ id: "no_lines", number: "COT-0900", lines: [] }),
    make_document({ id: "bad_lines", number: "COT-0901", lines: [null, {}] }),
    make_document({ id: "quote_1", number: "COT-0902" }),
  );
  const result = sanitize_data(data, NOW);
  assert_equal(result.data.clients.length, 1);
  assert_equal(result.data.products.length, 1);
  assert_equal(result.data.documents.length, 2);
  assert_deep_equal(result.discarded, {
    clients: 3,
    products: 1,
    documents: 3,
  });
});

test("un contador nunca queda por debajo del mayor número ya usado", () => {
  const data = complete_data();
  data.counters = { quote: 1, bill: 1 };
  const result = sanitize_data(data, NOW);
  assert_deep_equal(result.data.counters, { quote: 151, bill: 2 });
});

test("un logo que no es un JPEG en base64 se descarta", () => {
  const data = complete_data();
  data.business.logo = "data:image/png;base64,AAAA";
  assert_equal(sanitize_data(data, NOW).data.business.logo, "");
  data.business.logo = "data:image/jpeg;base64,<script>";
  assert_equal(sanitize_data(data, NOW).data.business.logo, "");
  data.business.logo = logo_data_url();
  assert_equal(sanitize_data(data, NOW).data.business.logo, logo_data_url());
});

test("lo guardado desde la pantalla conserva los renglones a medio escribir", () => {
  const data = complete_data();
  data.documents = [
    make_document({ lines: [make_line("", 0, 0), make_line("Bien", 1, 5)] }),
    make_document({ id: "empty", number: "COT-0152", lines: [] }),
  ];
  const kept = sanitize_data(data, NOW, true).data.documents;
  assert_equal(kept.length, 2);
  assert_equal(kept[0].lines.length, 2);
  const strict = sanitize_data(data, NOW, false).data.documents;
  assert_equal(strict.length, 1);
  assert_equal(strict[0].lines.length, 1);
});

test("los valores fuera de rango se corrigen en lugar de pasar", () => {
  const data = complete_data();
  data.documents[0].lines[0].quantity = 1e9;
  data.documents[0].lines[1].unit_price = -5;
  data.documents[0].discount_percent = 150;
  data.documents[0].withholding_percent = Number.NaN;
  const document = sanitize_data(data, NOW).data.documents[0];
  assert_equal(document.lines.length, 2);
  assert_equal(document.lines[0].unit_price, 0);
  assert_equal(document.discount_percent, 0);
  assert_equal(document.withholding_percent, 0);
});

function junk_value(random, depth) {
  const scalars = [
    null,
    undefined,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    -1,
    0,
    1,
    2.5,
    1e308,
    "",
    "texto",
    "2026-10-12",
    true,
    false,
  ];
  if (depth <= 0 || random.next() < 0.45) return random.pick(scalars);
  if (random.next() < 0.5) {
    return Array.from(
      { length: random.int(0, 3) },
      () => junk_value(random, depth - 1),
    );
  }
  const keys = [
    "id",
    "name",
    "kind",
    "number",
    "status",
    "date",
    "due_date",
    "client",
    "lines",
    "quantity",
    "unit_price",
    "discount_percent",
    "tax_rate",
    "description",
    "price",
    "counters",
    "quote",
    "bill",
    "logo",
  ];
  return Object.fromEntries(
    Array.from(
      { length: random.int(0, 6) },
      () => [random.pick(keys), junk_value(random, depth - 1)],
    ),
  );
}

test(`${RANDOM_JUNK_DATA} datos guardados con basura: nada lanza y limpiar dos veces da lo mismo`, () => {
  const random = create_random();
  for (let index = 0; index < RANDOM_JUNK_DATA; index += 1) {
    const message = `seed ${random.seed}, case ${index}`;
    const junk = {
      business: junk_value(random, 2),
      clients: [junk_value(random, 3), junk_value(random, 3)],
      products: [junk_value(random, 3)],
      documents: [junk_value(random, 4), junk_value(random, 4), {
        id: `doc_${index}`,
        kind: random.pick(["quote", "bill", "other"]),
        number: `COT-${random.int(1, 99999)}`,
        lines: [junk_value(random, 2), {
          description: "Servicio",
          quantity: 2,
          unit_price: 1000,
        }],
      }],
      counters: junk_value(random, 2),
    };
    const once = sanitize_data(junk, NOW);
    const twice = sanitize_data(once.data, NOW);
    assert_deep_equal(twice.data, once.data, message);
    for (const document of once.data.documents) {
      const total = document_total(document);
      assert_true(
        Number.isFinite(total) && total >= -1e15 && total <= 1e15,
        message,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

test("exportar e importar devuelve exactamente los mismos datos", () => {
  const data = complete_data();
  const text = export_backup(data, "2026-10-12");
  const result = parse_backup(text, NOW);
  assert_true(!result.error, result.error);
  assert_deep_equal(result.data, { ...data, last_export: "" });
  assert_deep_equal(result.discarded, {
    clients: 0,
    products: 0,
    documents: 0,
  });
});

test("al importar no se trae la fecha de la última exportación de otro equipo", () => {
  const parsed = JSON.parse(export_backup(complete_data(), "2026-10-12"));
  parsed.last_export = "2026-10-01";
  const result = parse_backup(JSON.stringify(parsed), NOW);
  assert_equal(result.data.last_export, "");
});

test("el respaldo dice de qué aplicación y versión es, y cuándo se exportó", () => {
  const parsed = JSON.parse(export_backup(complete_data(), "2026-10-12"));
  assert_equal(parsed.app, "quotes_and_bills");
  assert_equal(parsed.version, 1);
  assert_equal(parsed.exported_at, "2026-10-12");
  assert_true(!("last_export" in parsed));
});

test("un archivo con app distinta se rechaza", () => {
  const parsed = JSON.parse(export_backup(complete_data(), "2026-10-12"));
  parsed.app = "to_do_list";
  assert_true(Boolean(parse_backup(JSON.stringify(parsed), NOW).error));
  assert_true(Boolean(parse_backup("null", NOW).error));
  assert_true(Boolean(parse_backup("[]", NOW).error));
});

test("un archivo de otra versión, sin las listas o que no es JSON se rechaza", () => {
  const parsed = JSON.parse(export_backup(complete_data(), "2026-10-12"));
  assert_true(
    Boolean(parse_backup(JSON.stringify({ ...parsed, version: 2 }), NOW).error),
  );
  const without_lists = { ...parsed, clients: undefined };
  assert_true(Boolean(parse_backup(JSON.stringify(without_lists), NOW).error));
  assert_true(Boolean(parse_backup("{ esto no es json", NOW).error));
});

test("un documento sin renglones válidos dentro del archivo se descarta y se avisa", () => {
  const parsed = JSON.parse(export_backup(complete_data(), "2026-10-12"));
  parsed.documents.push(
    make_document({
      id: "broken",
      number: "COT-0900",
      lines: [{ quantity: 1 }],
    }),
  );
  const result = parse_backup(JSON.stringify(parsed), NOW);
  assert_true(!result.error, result.error);
  assert_equal(result.data.documents.length, 2);
  assert_equal(result.discarded.documents, 1);
});

// ---------------------------------------------------------------------------
// List, search and summary
// ---------------------------------------------------------------------------

function document_in(date, overrides) {
  return make_document({
    date,
    lines: [make_line("Servicio", 1, 100000)],
    charges_vat: false,
    ...overrides,
  });
}

test("el resumen del mes cuenta cotizaciones y cuentas de cobro sin los borradores", () => {
  const documents = [
    document_in("2026-10-03", { id: "q1", status: "sent" }),
    document_in("2026-10-04", { id: "q2", status: "accepted" }),
    document_in("2026-10-05", { id: "q3", status: "draft" }),
    document_in("2026-10-06", { id: "b1", kind: "bill", status: "sent" }),
    document_in("2026-10-07", { id: "b2", kind: "bill", status: "paid" }),
    document_in("2026-10-08", { id: "b3", kind: "bill", status: "draft" }),
    document_in("2026-09-30", { id: "q4", status: "accepted" }),
  ];
  const october = monthly_summary(documents, "2026-10");
  assert_deep_equal(october.quoted, { count: 2, value: 200000 });
  assert_deep_equal(october.accepted, { count: 1, value: 100000 });
  assert_deep_equal(october.billed, { count: 2, value: 200000 });
  assert_deep_equal(october.paid, { count: 1, value: 100000 });
  assert_deep_equal(monthly_summary(documents, "2026-09").accepted, {
    count: 1,
    value: 100000,
  });
});

test("la serie de seis meses termina en el mes pedido y suma lo cotizado y lo cobrado", () => {
  const documents = [
    document_in("2026-10-04", { id: "q1", status: "sent" }),
    document_in("2026-07-07", { id: "b1", kind: "bill", status: "paid" }),
  ];
  const series = monthly_series(documents, "2026-10", 6);
  assert_deep_equal(
    series.map((entry) => entry.month),
    ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"],
  );
  assert_equal(series[5].quoted, 100000);
  assert_equal(series[2].collected, 100000);
  assert_equal(series[0].quoted, 0);
});

test("las cuentas pendientes ponen primero las vencidas y luego por vencimiento", () => {
  const documents = [
    document_in("2026-10-01", {
      id: "later",
      kind: "bill",
      status: "sent",
      due_date: "2026-11-30",
    }),
    document_in("2026-09-01", {
      id: "expired_b",
      kind: "bill",
      status: "sent",
      due_date: "2026-10-05",
    }),
    document_in("2026-09-01", {
      id: "expired_a",
      kind: "bill",
      status: "sent",
      due_date: "2026-10-01",
    }),
    document_in("2026-09-01", { id: "paid", kind: "bill", status: "paid" }),
    document_in("2026-09-01", { id: "quote", status: "sent" }),
  ];
  const pending = pending_bills(documents, TODAY);
  assert_deep_equal(
    pending.map((entry) => entry.document.id),
    ["expired_a", "expired_b", "later"],
  );
  assert_deep_equal(
    pending.map((entry) => entry.expired),
    [true, true, false],
  );
});

test("la lista va del más nuevo al más viejo", () => {
  const sorted = sort_documents([
    make_document({ id: "old", date: "2026-09-01" }),
    make_document({
      id: "new",
      date: "2026-10-01",
      created_at: "2026-10-01T09:00:00.000Z",
    }),
    make_document({
      id: "same_day_later",
      date: "2026-10-01",
      created_at: "2026-10-01T18:00:00.000Z",
    }),
  ]);
  assert_deep_equal(
    sorted.map((document) => document.id),
    ["same_day_later", "new", "old"],
  );
});

test("filtrar por tipo, estado (incluida Vencida) y búsqueda sin tildes ni mayúsculas", () => {
  const documents = [
    make_document({ id: "a", status: "sent", due_date: "2026-10-01" }),
    make_document({
      id: "b",
      kind: "bill",
      number: "CC-0001",
      status: "paid",
      client: sample_client({ name: "María Pérez" }),
    }),
  ];
  const all = { kind: "all", status: "all", query: "" };
  const ids = (filter) =>
    filter_documents(documents, { ...all, ...filter }, TODAY).map((d) => d.id);
  assert_deep_equal(ids({}), ["a", "b"]);
  assert_deep_equal(ids({ kind: "bill" }), ["b"]);
  assert_deep_equal(ids({ status: "expired" }), ["a"]);
  assert_deep_equal(ids({ status: "sent" }), []);
  assert_deep_equal(ids({ query: "ALVARO" }), ["a"]);
  assert_deep_equal(ids({ query: "maria perez" }), ["b"]);
  assert_deep_equal(ids({ query: "cc-0001" }), ["b"]);
});

test("el recordatorio de respaldo sale con más de 20 documentos y sin exportar en 30 días", () => {
  const data_with = (count, last_export) => ({
    documents: Array.from(
      { length: count },
      (_, index) => ({ id: `d${index}` }),
    ),
    last_export,
  });
  assert_equal(needs_backup_reminder(data_with(20, ""), TODAY), false);
  assert_equal(needs_backup_reminder(data_with(21, ""), TODAY), true);
  assert_equal(
    needs_backup_reminder(data_with(21, "2026-09-12"), TODAY),
    false,
  );
  assert_equal(needs_backup_reminder(data_with(21, "2026-09-11"), TODAY), true);
});

test("los datos vacíos arrancan con los contadores en 1", () => {
  const data = empty_data();
  assert_deep_equal(data.counters, { quote: 1, bill: 1 });
  assert_deep_equal(data.documents, []);
});
