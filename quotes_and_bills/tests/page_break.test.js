// Extra tests written by QA (Violeta) for the phase 2 check of the project:
// they pin things the first tests left loose. They are not listed in
// tests/index.html yet (TEST_FILES), so `python tests/run_tests.py` does not
// run them until Damian adds "./page_break.test.js" there.
//
// 1. Where the PDF breaks the page. The architecture (section 10.5) lists
//    "move BOTTOM_LIMIT" as a mutation the tests must catch, but a shift of
//    16 points went unnoticed: with identical one-line rows the page holds the
//    same number of rows. Rows of different heights make the count sensitive.
// 2. Rounding at exactly half a peso for VAT and withholding (the line test
//    already covers lines).
import { build_document_pdf } from "../js/document_layout.js";
import { calculate_totals } from "../js/document_model.js";
import { page_contents } from "./pdf_inspector.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";
import {
  logo_data_url,
  make_document,
  make_line,
  numbered_lines,
  sample_business,
} from "./fixtures.js";

// Rows with a one-line, a three-line and a six-line description, in rotation.
const EXTRA_PHRASES_IN_ROTATION = [0, 2, 5];
const PHRASE = " detalle del servicio prestado";

function mixed_height_document(line_count) {
  const lines = numbered_lines(line_count).map((line, index) => ({
    ...line,
    description: `Producto ${index + 1}` +
      PHRASE.repeat(EXTRA_PHRASES_IN_ROTATION[index % 3]),
  }));
  return make_document({ lines, withholding_percent: 4 });
}

// How many table rows each page holds, read from the content streams.
function rows_per_page(line_count) {
  const bytes = build_document_pdf(
    mixed_height_document(line_count),
    sample_business({ logo: logo_data_url() }),
  );
  return page_contents(bytes).map((content) =>
    (content.match(/\(Producto \d+/g) ?? []).length
  );
}

test("el salto de hoja con renglones de distinta altura cae siempre en el mismo renglón", () => {
  assert_deep_equal(rows_per_page(30), [16, 14]);
  assert_deep_equal(rows_per_page(45), [16, 20, 9]);
  assert_deep_equal(rows_per_page(60), [16, 20, 21, 3]);
  assert_deep_equal(rows_per_page(75), [16, 20, 21, 18, 0]);
  assert_deep_equal(rows_per_page(90), [16, 20, 21, 20, 13]);
});

test("ningún renglón se pierde al pasar de hoja: suman los que se pusieron", () => {
  for (const count of [1, 16, 17, 36, 37, 90]) {
    const total = rows_per_page(count).reduce((sum, rows) => sum + rows, 0);
    assert_equal(total, count, `${count} renglones:`);
  }
});

function totals_of_base(base, overrides) {
  return calculate_totals(
    make_document({
      lines: [make_line("Servicio", 1, base, 0, overrides.tax_rate ?? 0)],
      withholding_percent: overrides.withholding_percent ?? 0,
    }),
  );
}

test("el IVA que da justo medio peso sube al peso siguiente", () => {
  assert_equal(totals_of_base(10, { tax_rate: 5 }).vat_total, 1); // 0,5
  assert_equal(totals_of_base(30, { tax_rate: 5 }).vat_total, 2); // 1,5
  assert_equal(totals_of_base(2, { tax_rate: 19 }).vat_total, 0); // 0,38
  assert_equal(totals_of_base(3, { tax_rate: 19 }).vat_total, 1); // 0,57
});

test("la retención que da justo medio peso sube al peso siguiente", () => {
  assert_equal(
    totals_of_base(100, { withholding_percent: 0.5 }).withholding,
    1,
  ); // 0,5
  assert_equal(
    totals_of_base(300, { withholding_percent: 0.5 }).withholding,
    2,
  ); // 1,5
  assert_equal(
    totals_of_base(99, { withholding_percent: 0.5 }).withholding,
    0,
  ); // 0,495
});

test("un descuento general de 100 % deja todo en cero, también el IVA y el total", () => {
  const totals = calculate_totals(
    make_document({
      lines: [make_line("Servicio", 2, 50000, 0, 19)],
      discount_percent: 100,
      withholding_percent: 4,
    }),
  );
  assert_equal(totals.subtotal, 100000);
  assert_equal(totals.general_discount, 100000);
  assert_equal(totals.base, 0);
  assert_equal(totals.vat_total, 0);
  assert_equal(totals.withholding, 0);
  assert_equal(totals.total, 0);
});
