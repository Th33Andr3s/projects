// Tests of the formulas in js/finance.js.
//
// Every expected value was calculated apart from the code under test, on
// 2026-12-04, with 40-digit decimal arithmetic (Python, outside the
// repository), from the formulas of docs/03-arquitectura.md section 3. Decimals
// are compared with a relative tolerance, never exactly.
import {
  assert_close,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  build_amortization,
  calculate_compound_interest,
  calculate_saving,
  calculate_simple_interest,
  convert_rates,
  effective_annual_to_period_rate,
} from "../js/finance.js";

// Far below the smallest difference a wrong formula would make.
const RELATIVE_TOLERANCE = 1e-12;

function assert_relative(
  actual,
  expected,
  message = "",
  relative = RELATIVE_TOLERANCE,
) {
  assert_close(actual, expected, Math.abs(expected) * relative, message);
}

// ---------------------------------------------------------------------------
// Rates
// ---------------------------------------------------------------------------

test("tasa mensual de 18 % E.A.", () => {
  assert_relative(
    effective_annual_to_period_rate(0.18),
    0.013888430348410033,
  );
});

test("tasa bimestral de 21 % E.A.", () => {
  assert_relative(
    effective_annual_to_period_rate(0.21, 6),
    0.032280115456367159,
  );
});

test("18 % E.A. con capitalización mensual: nominal y mensual", () => {
  const rates = convert_rates(0.18, "effective_annual");
  assert_relative(rates.effective_annual, 0.18);
  assert_relative(rates.nominal_annual, 0.1666611641809204);
  assert_relative(rates.period, 0.013888430348410033);
});

test("una nominal de 18 % mes vencido son 19,5618 % E.A.", () => {
  const rates = convert_rates(0.18, "nominal_annual");
  assert_relative(rates.effective_annual, 0.19561817146153525);
  assert_relative(rates.period, 0.015);
  assert_relative(rates.nominal_annual, 0.18);
});

test("ida y vuelta de los tres tipos de tasa con las cuatro capitalizaciones", () => {
  const types = ["effective_annual", "nominal_annual", "effective_period"];
  let checked = 0;
  for (const periods of [12, 6, 4, 2]) {
    for (const value of [0.01, 0.075, 0.18, 0.5, 5]) {
      for (const type of types) {
        const rates = convert_rates(value, type, periods);
        // The rate that was typed comes back unchanged.
        const key = type === "effective_period" ? "period" : type;
        assert_relative(rates[key], value, `${type} ${value} x${periods}`);
        // Converting back from each of the other two gives the same three.
        for (const other of types) {
          const other_key = other === "effective_period" ? "period" : other;
          const back = convert_rates(rates[other_key], other, periods);
          for (const name of ["effective_annual", "nominal_annual", "period"]) {
            assert_relative(
              back[name],
              rates[name],
              `${type} ${value} x${periods} via ${other}: ${name}`,
            );
          }
          checked += 1;
        }
      }
    }
  }
  assert_equal(checked, 4 * 5 * 3 * 3, "number of round trips");
});

// ---------------------------------------------------------------------------
// Loan
// ---------------------------------------------------------------------------

const LOAN_MONTHLY_RATE = 0.013888430348410033;

test("préstamo de $ 10.000.000 al 18 % E.A. a 12 meses", () => {
  const loan = build_amortization(10_000_000, LOAN_MONTHLY_RATE, 12);
  assert_relative(loan.payment, 910463.7672846577);
  assert_relative(loan.total_paid, 10925565.207415893);
  assert_relative(loan.total_interest, 925565.207415893);
  assert_relative(loan.total_interest / loan.total_paid, 0.08471554467384914);
  assert_equal(loan.rows.length, 12);
});

test("préstamo: filas del primer mes y del último", () => {
  const { rows } = build_amortization(10_000_000, LOAN_MONTHLY_RATE, 12);
  assert_equal(rows[0].month, 1);
  assert_relative(rows[0].interest, 138884.30348410033);
  assert_relative(rows[0].principal, 771579.4638005574);
  assert_relative(rows[0].balance, 9228420.536199443);
  assert_equal(rows[11].month, 12);
  assert_relative(rows[11].interest, 12471.700276073478);
  assert_relative(rows[11].principal, 897992.0670085843);
  assert_equal(rows[11].balance, 0, "the table closes at exactly 0");
});

test("préstamo al 0 %: $ 1.200.000 a 12 meses dan cuota de $ 100.000 exactos", () => {
  const loan = build_amortization(1_200_000, 0, 12);
  assert_equal(loan.payment, 100_000);
  assert_equal(loan.total_paid, 1_200_000);
  assert_equal(loan.total_interest, 0);
  for (const row of loan.rows) {
    assert_equal(row.payment, 100_000, `month ${row.month}`);
    assert_equal(row.interest, 0, `month ${row.month}`);
  }
});

test("préstamo a un solo mes: un abono que paga todo", () => {
  const loan = build_amortization(1_000_000, 0.02, 1);
  assert_equal(loan.rows.length, 1);
  assert_relative(loan.payment, 1_020_000);
  assert_relative(loan.total_interest, 20_000);
  assert_equal(loan.rows[0].balance, 0);
});

// A fixed grid of amounts, annual rates and terms, written here so a failure
// can always be repeated: no randomness is used. The rates stop at 50 % E.A.:
// the month-by-month balance amplifies rounding by (1 + monthly rate)^months,
// so with rates above about 100 % E.A. and terms of 30 years or more the last
// row drifts (reported to the owner in the phase 3 report, not fixed here).
const LOAN_AMOUNTS = [1_000, 250_000, 10_000_000, 999_999_999_999];
const LOAN_ANNUAL_RATES = [0, 0.0001, 0.05, 0.18, 0.5];
const LOAN_TERMS = [1, 2, 12, 36, 120, 480];
// Relative to the amount: the long terms accumulate a little rounding.
const LOAN_ROUNDING_TOLERANCE = 1e-8;

test("préstamo: invariantes sobre una rejilla de montos, tasas y plazos", () => {
  let cases = 0;
  for (const amount of LOAN_AMOUNTS) {
    for (const annual of LOAN_ANNUAL_RATES) {
      for (const months of LOAN_TERMS) {
        const label = `amount ${amount}, rate ${annual}, ${months} months`;
        const monthly = effective_annual_to_period_rate(annual);
        const loan = build_amortization(amount, monthly, months);
        assert_equal(loan.rows.length, months, label);

        // The capital payments add up to the amount borrowed.
        let capital_total = 0;
        let previous_balance = amount;
        for (const row of loan.rows) {
          capital_total += row.principal;
          assert_true(
            row.balance <= previous_balance,
            `${label}: the balance rose at month ${row.month}`,
          );
          assert_relative(
            row.payment,
            row.interest + row.principal,
            `${label}: month ${row.month}`,
            1e-9,
          );
          previous_balance = row.balance;
        }
        assert_close(
          capital_total,
          amount,
          amount * LOAN_ROUNDING_TOLERANCE,
          `${label}: capital`,
        );
        assert_equal(loan.rows[months - 1].balance, 0, `${label}: last row`);
        // The interest is what the fixed payments add beyond the amount; the
        // last payment only differs by the rounding it absorbs.
        assert_close(
          loan.total_interest,
          loan.payment * months - amount,
          amount * LOAN_ROUNDING_TOLERANCE,
          `${label}: interest`,
        );
        cases += 1;
      }
    }
  }
  assert_equal(cases, 4 * 5 * 6, "number of cases");
});

// ---------------------------------------------------------------------------
// Simple and compound interest
// ---------------------------------------------------------------------------

test("$ 1.000.000 al 10 % E.A. durante 24 meses: simple 200.000, compuesto 210.000", () => {
  const simple = calculate_simple_interest(1_000_000, 0.1, 2);
  assert_relative(simple.interest, 200_000);
  assert_relative(simple.final_amount, 1_200_000);
  const compound = calculate_compound_interest(1_000_000, 0.1, 2);
  assert_relative(compound.interest, 210_000);
  assert_relative(compound.final_amount, 1_210_000);
});

test("interés a 18 meses: el tiempo que no es un año entero entra en la cuenta", () => {
  // 1.5 years: simple 1.000.000 x 0,10 x 1,5; compound 1.000.000 x 1,1^1,5.
  const simple = calculate_simple_interest(1_000_000, 0.1, 1.5);
  assert_relative(simple.interest, 150_000);
  assert_relative(simple.final_amount, 1_150_000);
  const compound = calculate_compound_interest(1_000_000, 0.1, 1.5);
  assert_relative(compound.final_amount, 1153689.7329871667);
  assert_relative(compound.interest, 153689.73298716668);
});

test("interés con tasa 0: no se genera nada", () => {
  for (const years of [0.5, 1, 7]) {
    assert_equal(calculate_simple_interest(500_000, 0, years).interest, 0);
    assert_equal(calculate_compound_interest(500_000, 0, years).interest, 0);
  }
});

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

test("ahorro: $ 1.000.000 inicial y $ 200.000 al mes, 12 % E.A., 5 años", () => {
  const saving = calculate_saving(1_000_000, 200_000, 0.12, 5);
  assert_relative(saving.final_amount, 17830595.853265402);
  assert_equal(saving.contributed, 13_000_000);
  assert_relative(saving.interest, 4830595.853265402);
});

test("ahorro: el aportado y el acumulado de cada año", () => {
  const { yearly } = calculate_saving(1_000_000, 200_000, 0.12, 5);
  const expected_totals = [
    1_000_000,
    3649299.5816706357,
    6616515.113141748,
    9939796.508389393,
    13661871.671066756,
    17830595.853265402,
  ];
  assert_equal(yearly.length, 6);
  yearly.forEach((entry, year) => {
    assert_equal(entry.year, year);
    assert_equal(entry.contributed, 1_000_000 + 200_000 * 12 * year);
    assert_relative(entry.total, expected_totals[year], `year ${year}`);
  });
});

test("ahorro contra una simulación mes a mes", () => {
  // Written apart from the formula: each month the balance earns the monthly
  // rate and then the contribution is added at the end of the month.
  for (
    const [initial, monthly, annual, years] of [
      [0, 100_000, 0.08, 10],
      [5_000_000, 0, 0.12, 7],
      [250_000, 75_000, 0.045, 30],
      [1_000_000, 200_000, 0.12, 60],
    ]
  ) {
    const month_rate = (1 + annual) ** (1 / 12) - 1;
    let balance = initial;
    const balance_at_year_end = [initial];
    for (let month = 1; month <= years * 12; month += 1) {
      balance = balance * (1 + month_rate) + monthly;
      if (month % 12 === 0) balance_at_year_end.push(balance);
    }
    const saving = calculate_saving(initial, monthly, annual, years);
    const label = `${initial} + ${monthly}/month, ${annual}, ${years} years`;
    assert_relative(saving.final_amount, balance, label, 1e-9);
    saving.yearly.forEach((entry, year) => {
      assert_relative(
        entry.total,
        balance_at_year_end[year],
        `${label}: year ${year}`,
        1e-9,
      );
    });
  }
});

test("ahorro al 0 %: $ 100.000 al mes durante 1 año son $ 1.200.000 exactos", () => {
  const saving = calculate_saving(0, 100_000, 0, 1);
  assert_equal(saving.final_amount, 1_200_000);
  assert_equal(saving.contributed, 1_200_000);
  assert_equal(saving.interest, 0);
});
