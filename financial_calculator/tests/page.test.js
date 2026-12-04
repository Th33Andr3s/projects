// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// reading what is typed, number format, warnings and copy.
//
// The expected texts were calculated apart from the code under test (Python,
// 40-digit decimal arithmetic, 2026-12-04) and are compared exactly, as a
// person sees them on screen. The page writes a non-breaking space between a
// symbol and its number, so the tests do too.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const NBSP = "\u{a0}";
const EM_DASH = "\u{2014}";

const money = (digits) => `$${NBSP}${digits}`;
const percent = (digits) => `${digits}${NBSP}%`;

// ---------------------------------------------------------------------------
// Loan
// ---------------------------------------------------------------------------

test("préstamo con los valores iniciales", () =>
  with_page((page) => {
    assert_equal(page.text("loan_payment"), money("910.464"));
    assert_equal(page.text("loan_total"), money("10.925.565"));
    assert_equal(page.text("loan_interest"), money("925.565"));
    assert_equal(page.text("loan_share"), percent("8,5"));
    assert_equal(page.text("loan_hint"), "12 meses = 1 año");
  }));

test("el monto se lee con puntos, con comas y con el símbolo", () =>
  with_page((page) => {
    for (
      const typed of ["10.000.000", "10000000", "10,000,000", "$ 10.000.000"]
    ) {
      page.type("loan_amount", typed);
      assert_equal(page.text("loan_payment"), money("910.464"), typed);
    }
    for (const typed of ["1.250.000", "1250000", "1,250,000"]) {
      page.type("loan_amount", typed);
      assert_equal(page.text("loan_payment"), money("113.808"), typed);
    }
  }));

test("un punto con tres cifras son miles y con otra cantidad es decimal", () =>
  with_page((page) => {
    // "1.250" is one thousand two hundred fifty: the payment is $ 114. Read as
    // 1,25 it would be $ 0.
    page.type("loan_amount", "1.250");
    assert_equal(page.text("loan_payment"), money("114"));
    page.leave("loan_amount");
    assert_equal(page.value("loan_amount"), "1.250");

    // "1250,5" is a decimal: it is 1250,5 and not 12505.
    page.type("loan_amount", "1250,5");
    assert_equal(page.text("loan_payment"), money("114"));
    page.leave("loan_amount");
    assert_equal(page.value("loan_amount"), "1.251");
  }));

test("al salir del campo el monto se ordena con puntos y sin centavos", () =>
  with_page((page) => {
    page.type("loan_amount", "1250000");
    page.leave("loan_amount");
    assert_equal(page.value("loan_amount"), "1.250.000");

    // With both signs the last one is the decimal.
    page.type("loan_amount", "1.250.000,4");
    page.leave("loan_amount");
    assert_equal(page.value("loan_amount"), "1.250.000");

    page.type("loan_amount", "1,250,000.4");
    page.leave("loan_amount");
    assert_equal(page.value("loan_amount"), "1.250.000");
  }));

test("la tasa acepta coma o punto decimal", () =>
  with_page((page) => {
    for (const typed of ["18,5", "18.5", "18,5 %"]) {
      page.type("loan_rate", typed);
      assert_equal(page.text("loan_payment"), money("912.498"), typed);
      assert_equal(page.text("loan_total"), money("10.949.975"), typed);
    }
  }));

test("el plazo se explica en años y meses", () =>
  with_page((page) => {
    const cases = [
      ["24", "24 meses = 2 años"],
      ["18", "18 meses = 1 año y 6 meses"],
      ["12", "12 meses = 1 año"],
      ["6", "Menos de un año"],
    ];
    for (const [typed, hint] of cases) {
      page.type("loan_months", typed);
      assert_equal(page.text("loan_hint"), hint, typed);
    }
    page.type("loan_months", "24");
    assert_equal(page.text("loan_payment"), money("492.820"));
  }));

test("préstamo: avisos por valores que no sirven", () =>
  with_page((page) => {
    const cases = [
      ["loan_amount", "-5", "El monto no puede ser negativo."],
      ["loan_amount", "abc", "Escribe un número."],
      ["loan_amount", "0", "El monto debe ser mayor que 0."],
      [
        "loan_amount",
        "1.000.000.000.000",
        `El monto máximo es ${money("999.999.999.999")}.`,
      ],
      ["loan_rate", "-1", "La tasa no puede ser negativa."],
      ["loan_rate", "abc", "Escribe un número."],
      ["loan_rate", "501", "La tasa máxima es 500 %."],
      ["loan_months", "0", "El plazo mínimo es 1 mes."],
      ["loan_months", "481", "El plazo máximo es 480 meses (40 años)."],
      ["loan_months", "1.5", "Escribe un número entero."],
      ["loan_months", "-3", "No puede ser negativo."],
    ];
    for (const [id, typed, message] of cases) {
      const original = page.value(id);
      page.type(id, typed);
      assert_equal(page.is_hidden("loan_error"), false, `${id} ${typed}`);
      assert_equal(page.text("loan_error"), message, `${id} ${typed}`);
      assert_equal(page.text("loan_payment"), EM_DASH, `${id} ${typed}`);
      assert_true(page.is_disabled("copy_loan_button"), `${id} ${typed}`);
      assert_equal(
        page.value(id),
        typed,
        "the warning must not rewrite what is typed",
      );
      // Back to a valid value: the warning goes away and the result returns.
      page.type(id, original);
      assert_equal(page.is_hidden("loan_error"), true, `${id} fixed`);
      assert_equal(page.text("loan_payment"), money("910.464"), `${id} fixed`);
    }
  }));

test("un campo vacío deja el resultado vacío y sin aviso", () =>
  with_page((page) => {
    for (const id of ["loan_amount", "loan_rate", "loan_months"]) {
      const original = page.value(id);
      page.type(id, "");
      assert_equal(page.text("loan_payment"), EM_DASH, id);
      assert_equal(page.text("loan_total"), EM_DASH, id);
      assert_equal(page.is_hidden("loan_error"), true, id);
      assert_true(page.is_disabled("copy_loan_button"), id);
      assert_true(page.is_disabled("copy_table_button"), id);
      page.type(id, original);
    }
  }));

// ---------------------------------------------------------------------------
// Simple and compound interest
// ---------------------------------------------------------------------------

test("interés con los valores iniciales", () =>
  with_page((page) => {
    assert_equal(page.text("simple_final"), money("1.200.000"));
    assert_equal(page.text("simple_interest"), money("200.000"));
    assert_equal(page.text("compound_final"), money("1.210.000"));
    assert_equal(page.text("compound_interest"), money("210.000"));
    assert_equal(
      page.text("interest_sentence"),
      `El compuesto gana ${
        money("10.000")
      } más porque los intereses también generan intereses.`,
    );
  }));

test("interés: la frase cambia según el tiempo y la tasa", () =>
  with_page((page) => {
    page.type("interest_months", "12");
    assert_equal(
      page.text("interest_sentence"),
      "A un año exacto el simple y el compuesto dan lo mismo: todavía no hay intereses sobre intereses.",
    );
    page.type("interest_months", "6");
    assert_equal(page.text("simple_interest"), money("50.000"));
    assert_equal(page.text("compound_interest"), money("48.809"));
    assert_equal(
      page.text("interest_sentence"),
      `Con menos de un año el simple gana ${
        money("1.191")
      } más: el compuesto solo supera al simple a partir del primer año.`,
    );
    page.type("interest_months", "24");
    page.type("interest_rate", "0");
    assert_equal(
      page.text("interest_sentence"),
      "Con tasa 0 no se generan intereses.",
    );
    assert_equal(page.text("simple_final"), money("1.000.000"));
  }));

test("interés: avisos y campo vacío", () =>
  with_page((page) => {
    page.type("interest_capital", "-1");
    assert_equal(
      page.text("interest_error"),
      "El capital no puede ser negativo.",
    );
    assert_equal(page.text("simple_final"), EM_DASH);
    page.type("interest_capital", "1.000.000");
    page.type("interest_months", "481");
    assert_equal(
      page.text("interest_error"),
      "El tiempo máximo es 480 meses (40 años).",
    );
    page.type("interest_months", "");
    assert_equal(page.is_hidden("interest_error"), true);
    assert_equal(page.text("compound_final"), EM_DASH);
    assert_true(page.is_disabled("copy_simple_button"));
    assert_true(page.is_disabled("copy_compound_button"));
  }));

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

test("ahorro con los valores iniciales", () =>
  with_page((page) => {
    assert_equal(page.text("saving_total"), money("17.830.596"));
    assert_equal(page.text("saving_contributed"), money("13.000.000"));
    assert_equal(page.text("saving_interest"), money("4.830.596"));
  }));

test("ahorro: avisos y sin ningún aporte", () =>
  with_page((page) => {
    page.type("saving_years", "61");
    assert_equal(page.text("saving_error"), "El tiempo máximo es 60 años.");
    assert_equal(page.text("saving_total"), EM_DASH);
    page.type("saving_years", "0");
    assert_equal(page.text("saving_error"), "El tiempo mínimo es 1 año.");
    page.type("saving_years", "5");
    page.type("saving_initial", "0");
    page.type("saving_monthly", "0");
    assert_equal(page.text("saving_error"), "Escribe al menos un aporte.");
    assert_equal(page.text("saving_total"), EM_DASH);
    assert_true(page.is_disabled("copy_saving_button"));
    // Only one of the two contributions is needed.
    page.type("saving_monthly", "100000");
    assert_equal(page.is_hidden("saving_error"), true);
    assert_equal(page.text("saving_total"), money("8.034.127"));
  }));

// ---------------------------------------------------------------------------
// Rates
// ---------------------------------------------------------------------------

test("tasas con los valores iniciales", () =>
  with_page((page) => {
    assert_equal(page.text("rate_effective_annual"), percent("18,00"));
    assert_equal(page.text("rate_nominal_annual"), percent("16,67"));
    assert_equal(page.text("rate_effective_period"), percent("1,3888"));
    assert_equal(
      page.text("rate_name_nominal_annual"),
      "Nominal anual (mes vencido)",
    );
    assert_equal(page.text("rate_name_effective_period"), "Efectiva mensual");
  }));

test("tasas: una nominal de 18 % mes vencido y bimestre vencido", () =>
  with_page((page) => {
    page.choose("rates_type", "nominal_annual");
    assert_equal(page.text("rate_effective_annual"), percent("19,56"));
    assert_equal(page.text("rate_nominal_annual"), percent("18,00"));
    assert_equal(page.text("rate_effective_period"), percent("1,5000"));

    page.choose("rates_compounding", "6");
    assert_equal(page.text("rate_effective_annual"), percent("19,41"));
    assert_equal(page.text("rate_effective_period"), percent("3,0000"));
    assert_equal(
      page.text("rate_name_nominal_annual"),
      "Nominal anual (bimestre vencido)",
    );
    assert_equal(page.text("rate_name_effective_period"), "Efectiva bimestral");
  }));

test("tasas: una efectiva anual de 18 % con capitalización bimestral", () =>
  with_page((page) => {
    page.choose("rates_compounding", "6");
    assert_equal(page.text("rate_effective_annual"), percent("18,00"));
    assert_equal(page.text("rate_nominal_annual"), percent("16,78"));
    assert_equal(page.text("rate_effective_period"), percent("2,7970"));
  }));

test("tasas: la tasa escrita queda marcada", () =>
  with_page((page) => {
    const kinds = ["effective_annual", "nominal_annual", "effective_period"];
    for (const typed_kind of kinds) {
      page.choose("rates_type", typed_kind);
      for (const kind of kinds) {
        assert_equal(
          page.has_class(`rate_item_${kind}`, "rate_item_given"),
          kind === typed_kind,
          `typed ${typed_kind}, item ${kind}`,
        );
      }
    }
    page.choose("rates_type", "effective_period");
    assert_equal(page.text("rate_effective_period"), percent("18,0000"));
  }));

test("tasas: avisos y campo vacío", () =>
  with_page((page) => {
    page.type("rates_value", "501");
    assert_equal(page.text("rates_error"), "La tasa máxima es 500 %.");
    assert_equal(page.text("rate_effective_annual"), EM_DASH);
    assert_true(page.is_disabled("copy_rate_effective_annual"));
    page.type("rates_value", "-2");
    assert_equal(page.text("rates_error"), "La tasa no puede ser negativa.");
    page.type("rates_value", "");
    assert_equal(page.is_hidden("rates_error"), true);
    assert_equal(page.text("rate_nominal_annual"), EM_DASH);
  }));

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

test("copiar la cuota copia solo el número", () =>
  with_page(async (page) => {
    await page.click("copy_loan_button");
    assert_equal(page.copied.length, 1);
    assert_equal(page.copied[0], "910464");
    assert_equal(page.text("copy_loan_label"), "Copiado");
    assert_equal(page.text("copy_status"), "Copiado al portapapeles.");
  }));

test("copiar la tabla copia columnas separadas por tabulaciones", () =>
  with_page(async (page) => {
    await page.click("copy_table_button");
    // Worked out apart from the code: the 12 rows of the amortization.
    const expected = [
      "Mes\tCuota\tInterés\tAbono a capital\tSaldo",
      "1\t910464\t138884\t771579\t9228421",
      "2\t910464\t128168\t782295\t8446125",
      "3\t910464\t117303\t793160\t7652965",
      "4\t910464\t106288\t804176\t6848789",
      "5\t910464\t95119\t815345\t6033444",
      "6\t910464\t83795\t826669\t5206775",
      "7\t910464\t72314\t838150\t4368625",
      "8\t910464\t60673\t849790\t3518835",
      "9\t910464\t48871\t861593\t2657242",
      "10\t910464\t36905\t873559\t1783683",
      "11\t910464\t24773\t885691\t897992",
      "12\t910464\t12472\t897992\t0",
    ].join("\n");
    assert_equal(page.copied.length, 1);
    assert_equal(page.copied[0], expected);
  }));

test("la tabla se dibuja al abrirla, con una fila por mes", () =>
  with_page(async (page) => {
    assert_equal(page.rows("amortization_table"), 0, "folded: not drawn");
    await page.open_details(".table_panel");
    assert_equal(page.rows("amortization_table"), 12);
    assert_equal(page.cell("amortization_table", 0, 1), money("910.464"));
    assert_equal(page.cell("amortization_table", 11, 4), money("0"));
  }));

test("copiar en interés, ahorro y tasas", () =>
  with_page(async (page) => {
    await page.click("copy_simple_button");
    await page.click("copy_compound_button");
    await page.click("copy_saving_button");
    await page.click("copy_rate_effective_annual");
    await page.click("copy_rate_nominal_annual");
    await page.click("copy_rate_effective_period");
    assert_deep_equal(page.copied, [
      "1200000",
      "1210000",
      "17830596",
      "18,00",
      "16,67",
      "1,3888",
    ]);
  }));

test("si el navegador no deja copiar, avisa y deja el número seleccionado", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await page.click("copy_loan_button");
    assert_equal(page.copied.length, 0);
    assert_equal(page.text("copy_loan_label"), "Copia a mano");
    assert_true(page.text("copy_status").startsWith("No se pudo copiar solo."));
    assert_equal(page.selection(), money("910.464"));
  }));

test("lo copiado sigue al resultado actual", () =>
  with_page(async (page) => {
    page.type("loan_amount", "1.250.000");
    await page.click("copy_loan_button");
    assert_equal(page.copied[0], "113808");
  }));
