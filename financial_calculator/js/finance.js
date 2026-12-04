// Financial formulas: rates, the payment of a loan with its amortization table,
// simple and compound interest, and savings with monthly contributions. They
// are pure functions: they receive numbers and return numbers, without touching
// the screen. This way they can be tested with known values (see
// docs/03-arquitectura.md, section 3.5).
//
// Rates are handled as a fraction: 18 % is 0,18. The formulas are explained in
// docs/03-arquitectura.md, section 3.

const MONTHS_PER_YEAR = 12;

// ---------------------------------------------------------------------------
// Rates
// ---------------------------------------------------------------------------

// Effective rate of one period from the effective annual rate. With 12 periods
// per year it is the monthly rate: i = (1 + EA)^(1/m) - 1
export function effective_annual_to_period_rate(
  effective_annual,
  periods_per_year = MONTHS_PER_YEAR,
) {
  return (1 + effective_annual) ** (1 / periods_per_year) - 1;
}

// Effective annual from the rate of one period: EA = (1 + i)^m - 1
function period_rate_to_effective_annual(
  period_rate,
  periods_per_year = MONTHS_PER_YEAR,
) {
  return (1 + period_rate) ** periods_per_year - 1;
}

// Given a rate of any of the three types, returns all three. type is
// "effective_annual", "nominal_annual" (compounded periods_per_year times a
// year) or "effective_period".
export function convert_rates(value, type, periods_per_year = MONTHS_PER_YEAR) {
  let period;
  if (type === "effective_annual") {
    period = effective_annual_to_period_rate(value, periods_per_year);
  } else if (type === "nominal_annual") period = value / periods_per_year;
  else period = value;
  return {
    effective_annual: period_rate_to_effective_annual(period, periods_per_year),
    nominal_annual: period * periods_per_year,
    period,
  };
}

// ---------------------------------------------------------------------------
// Loan with a fixed payment (French system)
// ---------------------------------------------------------------------------

// Fixed payment: A = P × i / (1 - (1 + i)^-n). With no interest, the amount is
// split into equal parts.
function calculate_payment(principal, monthly_rate, months) {
  if (monthly_rate === 0) return principal / months;
  return (principal * monthly_rate) / (1 - (1 + monthly_rate) ** -months);
}

// Month-by-month amortization table. Each month the interest is balance × i and
// the rest of the payment goes to principal. The last payment is adjusted so
// the final balance is exactly zero, with no residue from decimal arithmetic.
export function build_amortization(principal, monthly_rate, months) {
  const payment = calculate_payment(principal, monthly_rate, months);
  const rows = [];
  let balance = principal;
  let total_paid = 0;
  for (let month = 1; month <= months; month += 1) {
    const interest = balance * monthly_rate;
    const is_last = month === months;
    const capital_payment = is_last ? balance : payment - interest;
    balance = is_last ? 0 : balance - capital_payment;
    const month_payment = capital_payment + interest;
    total_paid += month_payment;
    rows.push({
      month,
      payment: month_payment,
      interest,
      principal: capital_payment,
      balance,
    });
  }
  return { payment, rows, total_paid, total_interest: total_paid - principal };
}

// ---------------------------------------------------------------------------
// Simple and compound interest
// ---------------------------------------------------------------------------

// Simple: I = P × r × t. Compound: M = P × (1 + r)^t. With r the effective
// annual rate and t in years.
export function calculate_simple_interest(capital, effective_annual, years) {
  const interest = capital * effective_annual * years;
  return { interest, final_amount: capital + interest };
}

export function calculate_compound_interest(capital, effective_annual, years) {
  const final_amount = capital * (1 + effective_annual) ** years;
  return { interest: final_amount - capital, final_amount };
}

// ---------------------------------------------------------------------------
// Savings with a monthly contribution
// ---------------------------------------------------------------------------

// Accumulated value after n months with an initial contribution and
// contributions at the end of each month: FV = P0 × (1 + i)^n + C × ((1 + i)^n
// - 1) / i. With no interest, it is the sum of what was contributed.
function accumulated_value(initial, monthly, monthly_rate, months) {
  if (monthly_rate === 0) return initial + monthly * months;
  const growth = (1 + monthly_rate) ** months;
  return initial * growth + (monthly * (growth - 1)) / monthly_rate;
}

// Returns the final accumulated amount, the amount contributed, the interest
// and, for the chart, the contributed and accumulated amount of each year from
// 0 to the last.
export function calculate_saving(initial, monthly, effective_annual, years) {
  const monthly_rate = effective_annual_to_period_rate(effective_annual);
  const yearly = [];
  for (let year = 0; year <= years; year += 1) {
    const months = year * MONTHS_PER_YEAR;
    yearly.push({
      year,
      contributed: initial + monthly * months,
      total: accumulated_value(initial, monthly, monthly_rate, months),
    });
  }
  const last = yearly[yearly.length - 1];
  return {
    final_amount: last.total,
    contributed: last.contributed,
    interest: last.total - last.contributed,
    yearly,
  };
}
