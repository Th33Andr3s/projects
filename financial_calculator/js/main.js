// Financial calculator: tabs, reading what is typed, formatting in pesos, the
// four calculations (loan with its table, simple and compound interest, savings
// with its chart, and rate conversion), copying, and the memory of the last
// values. The formulas live in finance.js.
import { flash_scene, start_scene } from "./animations.js";
import {
  build_amortization,
  calculate_compound_interest,
  calculate_saving,
  calculate_simple_interest,
  convert_rates,
  effective_annual_to_period_rate,
} from "./finance.js";

const STORAGE_KEY = "financial_calculator_last";
const DEFAULT_CALCULATION = "loan";
const MAX_FIELD_LENGTH = 30;
const NBSP = " ";
const MAX_MONEY = 999_999_999_999;
const MAX_RATE_PERCENT = 500;
const MIN_MONTHS = 1;
const MAX_MONTHS = 480;
const MIN_YEARS = 1;
const MAX_YEARS = 60;
const MONTHS_PER_YEAR = 12;
const COPIED_MILLISECONDS = 2000;
const EMPTY_VALUE = "—";

// What each compounding is called, and its "vencida" (paid in arrears) form, in
// Colombian banking jargon (N.A.M.V., N.A.T.V., etc.)
const COMPOUNDINGS = {
  12: { period_adjective: "mensual", matured: "mes vencido" },
  6: { period_adjective: "bimestral", matured: "bimestre vencido" },
  4: { period_adjective: "trimestral", matured: "trimestre vencido" },
  2: { period_adjective: "semestral", matured: "semestre vencido" },
};

// Dimensions of the savings chart (the SVG is drawn in a 320 by 170 space and
// scaled to the screen)
const CHART = {
  width: 320,
  height: 170,
  left: 12,
  right: 12,
  top: 12,
  bottom: 30,
};
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const MAX_CHART_LABELS = 10;
// Minimum gap between two axis labels, in chart units, so they do not overlap
const MIN_LABEL_GAP = 22;
// A point very high up would open its balloon outside the chart: in that case
// the balloon goes below the point
const TOOLTIP_BELOW_UNDER_Y = 70;

const dom = {
  tabs: [...document.querySelectorAll(".tab")],
  tab_list: document.querySelector(".tabs"),
  copy_status: document.getElementById("copy_status"),
  // Loan
  loan_amount: document.getElementById("loan_amount"),
  loan_rate: document.getElementById("loan_rate"),
  loan_months: document.getElementById("loan_months"),
  loan_hint: document.getElementById("loan_hint"),
  loan_error: document.getElementById("loan_error"),
  loan_payment: document.getElementById("loan_payment"),
  loan_total: document.getElementById("loan_total"),
  loan_interest: document.getElementById("loan_interest"),
  loan_share: document.getElementById("loan_share"),
  copy_loan_button: document.getElementById("copy_loan_button"),
  copy_loan_label: document.getElementById("copy_loan_label"),
  table_panel: document.querySelector(".table_panel"),
  table_body: document.querySelector("#amortization_table tbody"),
  table: document.getElementById("amortization_table"),
  copy_table_button: document.getElementById("copy_table_button"),
  copy_table_label: document.getElementById("copy_table_label"),
  // Interest
  interest_capital: document.getElementById("interest_capital"),
  interest_rate: document.getElementById("interest_rate"),
  interest_months: document.getElementById("interest_months"),
  interest_hint: document.getElementById("interest_hint"),
  interest_error: document.getElementById("interest_error"),
  simple_final: document.getElementById("simple_final"),
  simple_interest: document.getElementById("simple_interest"),
  compound_final: document.getElementById("compound_final"),
  compound_interest: document.getElementById("compound_interest"),
  interest_sentence: document.getElementById("interest_sentence"),
  copy_simple_button: document.getElementById("copy_simple_button"),
  copy_simple_label: document.getElementById("copy_simple_label"),
  copy_compound_button: document.getElementById("copy_compound_button"),
  copy_compound_label: document.getElementById("copy_compound_label"),
  // Savings
  saving_initial: document.getElementById("saving_initial"),
  saving_monthly: document.getElementById("saving_monthly"),
  saving_rate: document.getElementById("saving_rate"),
  saving_years: document.getElementById("saving_years"),
  saving_error: document.getElementById("saving_error"),
  saving_total: document.getElementById("saving_total"),
  saving_contributed: document.getElementById("saving_contributed"),
  saving_interest: document.getElementById("saving_interest"),
  copy_saving_button: document.getElementById("copy_saving_button"),
  copy_saving_label: document.getElementById("copy_saving_label"),
  saving_chart: document.getElementById("saving_chart"),
  chart_tooltip: document.getElementById("chart_tooltip"),
  // Rates
  rates_value: document.getElementById("rates_value"),
  rates_type: document.getElementById("rates_type"),
  rates_compounding: document.getElementById("rates_compounding"),
  rates_error: document.getElementById("rates_error"),
};

// The three equivalent rates of the Tasas tab, with their elements
const RATE_KINDS = ["effective_annual", "nominal_annual", "effective_period"];
const rate_dom = Object.fromEntries(
  RATE_KINDS.map((kind) => [
    kind,
    {
      item: document.getElementById(`rate_item_${kind}`),
      name: document.getElementById(`rate_name_${kind}`),
      value: document.getElementById(`rate_${kind}`),
      formula: document.getElementById(`rate_formula_${kind}`),
      badge: document.querySelector(`#rate_item_${kind} .rate_badge`),
      copy_button: document.getElementById(`copy_rate_${kind}`),
    },
  ]),
);

// The last thing calculated in each tab. The loan table is only drawn when it
// is opened, because with 480 months it would weigh on a phone.
let loan_result = null;
let is_table_stale = true;
let interest_result = null;
let saving_result = null;
// Last result shown in each tab: the background only flashes when the result
// really changes
const last_results = {};

// ---------------------------------------------------------------------------
// Reading what is typed. Each function returns { is_empty }, { error } or {
// value }.
// ---------------------------------------------------------------------------

// Money. Accepts "1250000", "1.250.000" and "1,250,000". A single dot or comma
// followed by exactly three digits is a thousands separator ("1.250"); followed
// by any other count it is the decimal ("1250,5"). If both signs appear, the
// last one is the decimal. name is what the field is called in the messages
// ("monto", "capital"...).
function parse_money(text, name = "monto", allow_zero = false) {
  const cleaned = text.replace(/[\s$]/g, "");
  if (cleaned === "") return { is_empty: true };
  if (cleaned.startsWith("-")) {
    return { error: `El ${name} no puede ser negativo.` };
  }
  if (!/^[\d.,]+$/.test(cleaned)) return { error: "Escribe un número." };

  const commas = (cleaned.match(/,/g) || []).length;
  const dots = (cleaned.match(/\./g) || []).length;
  let integer_text = cleaned;
  let decimal_text = "";
  if (commas && dots) {
    const decimal_index = Math.max(
      cleaned.lastIndexOf(","),
      cleaned.lastIndexOf("."),
    );
    integer_text = cleaned.slice(0, decimal_index).replace(/[.,]/g, "");
    decimal_text = cleaned.slice(decimal_index + 1);
  } else if (commas + dots > 1) {
    integer_text = cleaned.replace(/[.,]/g, "");
  } else if (commas + dots === 1) {
    const [whole, fraction] = cleaned.split(/[.,]/);
    if (fraction.length === 3) integer_text = whole + fraction;
    else {
      integer_text = whole;
      decimal_text = fraction;
    }
  }
  if (!/^\d*$/.test(decimal_text)) return { error: "Escribe un número." };

  const value = Number(`${integer_text || "0"}.${decimal_text || "0"}`);
  if (!Number.isFinite(value)) return { error: "Escribe un número." };
  if (value === 0 && !allow_zero) {
    return { error: `El ${name} debe ser mayor que 0.` };
  }
  if (value > MAX_MONEY) {
    return { error: `El ${name} máximo es ${format_money(MAX_MONEY)}.` };
  }
  return { value };
}

// Percentage, with a decimal comma or dot. Returns the percentage as it was
// typed (18 for 18 %).
function parse_percent(text) {
  const cleaned = text.replace(/[\s%]/g, "").replace(",", ".");
  if (cleaned === "") return { is_empty: true };
  if (cleaned.startsWith("-")) {
    return { error: "La tasa no puede ser negativa." };
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    return { error: "Escribe un número." };
  }
  const value = Number(cleaned);
  if (value > MAX_RATE_PERCENT) {
    return { error: `La tasa máxima es ${MAX_RATE_PERCENT} %.` };
  }
  return { value };
}

function parse_whole_number(
  text,
  minimum,
  maximum,
  too_small_message,
  too_large_message,
) {
  const cleaned = text.replace(/\s/g, "");
  if (cleaned === "") return { is_empty: true };
  if (cleaned.startsWith("-")) return { error: "No puede ser negativo." };
  if (!/^\d+$/.test(cleaned)) return { error: "Escribe un número entero." };
  const value = Number(cleaned);
  if (value < minimum) return { error: too_small_message };
  if (value > maximum) return { error: too_large_message };
  return { value };
}

function parse_months(text, name = "plazo") {
  return parse_whole_number(
    text,
    MIN_MONTHS,
    MAX_MONTHS,
    `El ${name} mínimo es ${MIN_MONTHS} mes.`,
    `El ${name} máximo es ${MAX_MONTHS} meses (${
      MAX_MONTHS / MONTHS_PER_YEAR
    } años).`,
  );
}

function parse_years(text) {
  return parse_whole_number(
    text,
    MIN_YEARS,
    MAX_YEARS,
    `El tiempo mínimo es ${MIN_YEARS} año.`,
    `El tiempo máximo es ${MAX_YEARS} años.`,
  );
}

// Reads a set of fields, marks the ones with a value that does not work and
// shows the first message below them. Returns the values in the same order and
// whether everything is ready to calculate (nothing empty or with an error).
function read_fields(specs, error_element) {
  const fields = specs.map(({ input, parse }) => ({
    input,
    parsed: parse(input.value),
  }));
  const first_error = fields.find(({ parsed }) => parsed.error);
  fields.forEach(({ input, parsed }) =>
    mark_invalid(input, Boolean(parsed.error))
  );
  show_error(error_element, first_error ? first_error.parsed.error : "");
  return {
    values: fields.map(({ parsed }) => parsed.value),
    is_ready: !first_error && fields.every(({ parsed }) => !parsed.is_empty),
  };
}

function mark_invalid(input, is_invalid) {
  const group = input.closest(".input_group");
  if (group) group.classList.toggle("is_invalid", is_invalid);
  input.setAttribute("aria-invalid", String(is_invalid));
}

function show_error(error_element, message) {
  error_element.textContent = message;
  error_element.hidden = !message;
}

// ---------------------------------------------------------------------------
// Showing numbers
// ---------------------------------------------------------------------------

// Dots for the thousands, as in Colombia: 1250000 → "1.250.000". It is built by
// hand so it does not depend on the language or the browser version.
function group_thousands(whole_number) {
  return String(Math.round(whole_number)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function format_money(value) {
  return `$${NBSP}${group_thousands(value)}`;
}

// 16,67 % (with a dot for the thousands if needed: 6.402,14 %)
function format_percent(value, decimals) {
  const [whole, fraction] = value.toFixed(decimals).split(".");
  const grouped = group_thousands(Number(whole));
  return `${fraction ? `${grouped},${fraction}` : grouped}${NBSP}%`;
}

// "36 meses = 3 años", "18 meses = 1 año y 6 meses"
function describe_months(months) {
  if (months < MONTHS_PER_YEAR) return "Menos de un año";
  const years = Math.floor(months / MONTHS_PER_YEAR);
  const remaining_months = months % MONTHS_PER_YEAR;
  const years_text = `${years} ${years === 1 ? "año" : "años"}`;
  const months_text = remaining_months
    ? ` y ${remaining_months} ${remaining_months === 1 ? "mes" : "meses"}`
    : "";
  return `${months} meses = ${years_text}${months_text}`;
}

// On leaving a money field it is tidied with dots and any cents that were typed
// are dropped.
function format_money_field(input, name, allow_zero) {
  const parsed = parse_money(input.value, name, allow_zero);
  if (parsed.value !== undefined) input.value = group_thousands(parsed.value);
}

// ---------------------------------------------------------------------------
// Copying
// ---------------------------------------------------------------------------

function select_node_text(node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = globalThis.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

// Connects a copy button. get_text returns what is copied; if the browser does
// not allow copying, get_fallback_node returns the element that is left
// selected so it can be copied by hand. Buttons with only an icon have no
// label. Returns the function that puts the button back in its normal state, to
// be called when the result changes.
function setup_copy(
  { button, label, idle_label, get_text, get_fallback_node },
) {
  const icon = button.querySelector("i");
  let timer = 0;

  function reset() {
    clearTimeout(timer);
    if (label) label.textContent = idle_label;
    icon.className = "fa-regular fa-copy";
    dom.copy_status.textContent = "";
  }

  function show(label_text, icon_class, status) {
    if (label) label.textContent = label_text;
    icon.className = icon_class;
    dom.copy_status.textContent = status;
    clearTimeout(timer);
    timer = setTimeout(reset, COPIED_MILLISECONDS);
  }

  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(get_text());
      show("Copiado", "fa-solid fa-check", "Copiado al portapapeles.");
    } catch {
      // The browser does not allow copying (for example, a page without https):
      // the text is left selected to copy it by hand.
      select_node_text(get_fallback_node());
      show(
        "Copia a mano",
        "fa-regular fa-copy",
        "No se pudo copiar solo. Quedó seleccionado: cópialo con Ctrl y C, o mantén pulsado sobre él.",
      );
    }
  });
  return reset;
}

// What is copied from a money result: the number alone, with no symbol or dots,
// to paste anywhere
function money_text(value) {
  return String(Math.round(value));
}

// What is copied from a rate: the number as it looks, without the percent
// symbol
function rate_text(element) {
  return element.textContent.replace(`${NBSP}%`, "");
}

// The background flashes when the result of a tab changes (not when the same
// thing is typed again).
function announce_result(calculation, result_text) {
  if (last_results[calculation] !== result_text) flash_scene();
  last_results[calculation] = result_text;
}

// ---------------------------------------------------------------------------
// Loan
// ---------------------------------------------------------------------------

function render_table() {
  const fragment = document.createDocumentFragment();
  loan_result.rows.forEach((row) => {
    const tr = document.createElement("tr");
    [
      row.month,
      ...[row.payment, row.interest, row.principal, row.balance].map(
        format_money,
      ),
    ].forEach((cell_text) => {
      const td = document.createElement("td");
      td.textContent = String(cell_text);
      tr.append(td);
    });
    fragment.append(tr);
  });
  dom.table_body.replaceChildren(fragment);
  is_table_stale = false;
}

// Draws the table only if it is open. If it is folded, it empties it and leaves
// it pending for when it is opened.
function refresh_table() {
  if (loan_result && dom.table_panel.open) {
    render_table();
    return;
  }
  dom.table_body.replaceChildren();
  is_table_stale = true;
}

// Table text to paste in a spreadsheet: columns separated by tabs, figures
// without a symbol.
function get_table_text() {
  const header = ["Mes", "Cuota", "Interés", "Abono a capital", "Saldo"].join(
    "\t",
  );
  const lines = loan_result.rows.map((row) =>
    [row.month, row.payment, row.interest, row.principal, row.balance].map((
      value,
      index,
    ) => (index === 0 ? value : Math.round(value))).join("\t")
  );
  return [header, ...lines].join("\n");
}

function clear_loan_result() {
  last_results.loan = "";
  loan_result = null;
  [dom.loan_payment, dom.loan_total, dom.loan_interest, dom.loan_share].forEach(
    (element) => (element.textContent = EMPTY_VALUE),
  );
  dom.copy_loan_button.disabled = true;
  dom.copy_table_button.disabled = true;
  refresh_table();
}

// Recalculates the loan with what is on screen.
function update_loan() {
  save_state();
  const { values, is_ready } = read_fields(
    [
      { input: dom.loan_amount, parse: (text) => parse_money(text, "monto") },
      { input: dom.loan_rate, parse: parse_percent },
      { input: dom.loan_months, parse: parse_months },
    ],
    dom.loan_error,
  );
  const [amount, rate, months] = values;
  dom.loan_hint.textContent = months ? describe_months(months) : "";
  reset_copy_loan();
  reset_copy_table();

  if (!is_ready) {
    clear_loan_result();
    return;
  }

  const monthly_rate = effective_annual_to_period_rate(rate / 100);
  loan_result = build_amortization(amount, monthly_rate, months);
  dom.loan_payment.textContent = format_money(loan_result.payment);
  dom.loan_total.textContent = format_money(loan_result.total_paid);
  dom.loan_interest.textContent = format_money(loan_result.total_interest);
  dom.loan_share.textContent = format_percent(
    (loan_result.total_interest / loan_result.total_paid) * 100,
    1,
  );
  dom.copy_loan_button.disabled = false;
  dom.copy_table_button.disabled = false;
  refresh_table();
  announce_result("loan", dom.loan_payment.textContent);
}

const reset_copy_loan = setup_copy({
  button: dom.copy_loan_button,
  label: dom.copy_loan_label,
  idle_label: "Copiar cuota",
  get_text: () => money_text(loan_result.payment),
  get_fallback_node: () => dom.loan_payment,
});

const reset_copy_table = setup_copy({
  button: dom.copy_table_button,
  label: dom.copy_table_label,
  idle_label: "Copiar tabla",
  get_text: get_table_text,
  // If it could not be copied, the table is shown and left selected
  get_fallback_node: () => {
    dom.table_panel.open = true;
    if (is_table_stale) render_table();
    return dom.table;
  },
});

// ---------------------------------------------------------------------------
// Simple and compound interest
// ---------------------------------------------------------------------------

// The sentence that explains the difference. With less than a year compound
// earns less than simple, and at exactly one year they are the same, so
// "compound earns more" is not always true.
function describe_interest_difference(rate, months, difference) {
  if (rate === 0) return "Con tasa 0 no se generan intereses.";
  if (months === MONTHS_PER_YEAR) {
    return "A un año exacto el simple y el compuesto dan lo mismo: todavía no hay intereses sobre intereses.";
  }
  const pesos = Math.round(Math.abs(difference));
  if (pesos === 0) return "La diferencia entre los dos es de menos de un peso.";
  if (difference > 0) {
    return `El compuesto gana ${
      format_money(pesos)
    } más porque los intereses también generan intereses.`;
  }
  return `Con menos de un año el simple gana ${
    format_money(pesos)
  } más: el compuesto solo supera al simple a partir del primer año.`;
}

function clear_interest_result() {
  last_results.interest = "";
  interest_result = null;
  [
    dom.simple_final,
    dom.compound_final,
    dom.simple_interest,
    dom.compound_interest,
  ].forEach((element) => (element.textContent = EMPTY_VALUE));
  dom.interest_sentence.textContent = "";
  dom.copy_simple_button.disabled = true;
  dom.copy_compound_button.disabled = true;
}

function update_interest() {
  save_state();
  const { values, is_ready } = read_fields(
    [
      {
        input: dom.interest_capital,
        parse: (text) => parse_money(text, "capital"),
      },
      { input: dom.interest_rate, parse: parse_percent },
      {
        input: dom.interest_months,
        parse: (text) => parse_months(text, "tiempo"),
      },
    ],
    dom.interest_error,
  );
  const [capital, rate, months] = values;
  dom.interest_hint.textContent = months ? describe_months(months) : "";
  reset_copy_simple();
  reset_copy_compound();

  if (!is_ready) {
    clear_interest_result();
    return;
  }

  const years = months / MONTHS_PER_YEAR;
  const simple = calculate_simple_interest(capital, rate / 100, years);
  const compound = calculate_compound_interest(capital, rate / 100, years);
  interest_result = { simple, compound };
  dom.simple_final.textContent = format_money(simple.final_amount);
  dom.simple_interest.textContent = format_money(simple.interest);
  dom.compound_final.textContent = format_money(compound.final_amount);
  dom.compound_interest.textContent = format_money(compound.interest);
  dom.interest_sentence.textContent = describe_interest_difference(
    rate,
    months,
    compound.interest - simple.interest,
  );
  dom.copy_simple_button.disabled = false;
  dom.copy_compound_button.disabled = false;
  announce_result(
    "interest",
    dom.simple_final.textContent + dom.compound_final.textContent,
  );
}

const reset_copy_simple = setup_copy({
  button: dom.copy_simple_button,
  label: dom.copy_simple_label,
  idle_label: "Copiar",
  get_text: () => money_text(interest_result.simple.final_amount),
  get_fallback_node: () => dom.simple_final,
});

const reset_copy_compound = setup_copy({
  button: dom.copy_compound_button,
  label: dom.copy_compound_label,
  idle_label: "Copiar",
  get_text: () => money_text(interest_result.compound.final_amount),
  get_fallback_node: () => dom.compound_final,
});

// ---------------------------------------------------------------------------
// Savings and its chart
// ---------------------------------------------------------------------------

function svg_element(name, attributes = {}) {
  const element = document.createElementNS(SVG_NAMESPACE, name);
  Object.entries(attributes).forEach(([attribute, value]) =>
    element.setAttribute(attribute, String(value))
  );
  return element;
}

function hide_tooltip() {
  dom.chart_tooltip.hidden = true;
}

// Shows the balloon with the data of a year, above its point (or below, if the
// point is very high up).
function show_tooltip(year_data, x, y) {
  const title = document.createElement("strong");
  title.textContent = `Año ${year_data.year}`;
  const contributed_line = document.createElement("span");
  contributed_line.textContent = `Aportado: ${
    format_money(year_data.contributed)
  }`;
  const total_line = document.createElement("span");
  total_line.textContent = `Acumulado: ${format_money(year_data.total)}`;
  dom.chart_tooltip.replaceChildren(
    title,
    contributed_line,
    document.createElement("br"),
    total_line,
  );

  const horizontal_share = x / CHART.width;
  // Near the edges the balloon shifts so it does not leave the chart
  const horizontal_shift = horizontal_share < 0.2
    ? "-10%"
    : horizontal_share > 0.8
    ? "-90%"
    : "-50%";
  const vertical_offset = y < TOOLTIP_BELOW_UNDER_Y
    ? "14px"
    : "calc(-100% - 14px)";
  dom.chart_tooltip.style.left = `${horizontal_share * 100}%`;
  dom.chart_tooltip.style.top = `${(y / CHART.height) * 100}%`;
  dom.chart_tooltip.style.transform =
    `translate(${horizontal_shift}, ${vertical_offset})`;
  dom.chart_tooltip.hidden = false;
}

// Draws the savings chart: one curve for what was contributed and another for
// what has accumulated. The points of some years (at most about ten, so the
// labels do not pile up) can be focused and show their data.
function render_chart(saving) {
  const { width, height, left, right, top, bottom } = CHART;
  const years = saving.yearly.length - 1;
  const x_at = (year) => left + ((width - left - right) * year) / years;
  const y_at = (value) =>
    top + (height - top - bottom) * (1 - value / saving.final_amount);
  const step = Math.max(1, Math.ceil(years / MAX_CHART_LABELS));
  const marked_years = saving.yearly.filter((year_data) =>
    year_data.year % step === 0
  );
  // The last year is always marked, because it is the figure in the summary. If
  // it ends up next to the previous one, the previous one is removed.
  if (marked_years[marked_years.length - 1].year !== years) {
    if (
      x_at(years) - x_at(marked_years[marked_years.length - 1].year) <
        MIN_LABEL_GAP
    ) marked_years.pop();
    marked_years.push(saving.yearly[years]);
  }
  const line_points = (key) =>
    saving.yearly.map((year_data) =>
      `${x_at(year_data.year).toFixed(1)},${y_at(year_data[key]).toFixed(1)}`
    ).join(" ");

  const elements = [
    svg_element("line", {
      class: "chart_axis",
      x1: left,
      y1: y_at(0),
      x2: width - right,
      y2: y_at(0),
    }),
    svg_element("polyline", {
      class: "chart_line chart_line_contributed",
      points: line_points("contributed"),
    }),
    svg_element("polyline", {
      class: "chart_line chart_line_total",
      points: line_points("total"),
    }),
  ];
  marked_years.forEach((year_data) => {
    const x = x_at(year_data.year);
    const y = y_at(year_data.total);
    const point = svg_element("g", {
      class: "chart_point",
      tabindex: 0,
      role: "img",
      "aria-label": `Año ${year_data.year}: aportado ${
        format_money(year_data.contributed)
      }, acumulado ${format_money(year_data.total)}`,
    });
    point.append(
      svg_element("circle", { class: "chart_dot", cx: x, cy: y, r: 4 }),
      svg_element("circle", { class: "chart_hit", cx: x, cy: y, r: 14 }),
    );
    // With a mouse the balloon follows the pointer; with a finger or the
    // keyboard it appears when the point is focused
    point.addEventListener(
      "pointerenter",
      (event) => event.pointerType === "mouse" && show_tooltip(year_data, x, y),
    );
    point.addEventListener(
      "pointerleave",
      (event) => event.pointerType === "mouse" && hide_tooltip(),
    );
    point.addEventListener("focus", () => show_tooltip(year_data, x, y));
    point.addEventListener("blur", hide_tooltip);
    point.addEventListener(
      "keydown",
      (event) => event.key === "Escape" && hide_tooltip(),
    );
    elements.push(point);
  });
  marked_years.forEach((year_data) => {
    const label = svg_element("text", {
      class: "chart_label",
      x: x_at(year_data.year),
      y: height - 10,
      "text-anchor": "middle",
    });
    label.textContent = String(year_data.year);
    elements.push(label);
  });
  hide_tooltip();
  dom.saving_chart.replaceChildren(...elements);
}

function clear_saving_result() {
  last_results.saving = "";
  saving_result = null;
  [dom.saving_total, dom.saving_contributed, dom.saving_interest].forEach((
    element,
  ) => (element.textContent = EMPTY_VALUE));
  dom.copy_saving_button.disabled = true;
  hide_tooltip();
  dom.saving_chart.replaceChildren();
}

function update_saving() {
  save_state();
  const { values, is_ready } = read_fields(
    [
      {
        input: dom.saving_initial,
        parse: (text) => parse_money(text, "aporte inicial", true),
      },
      {
        input: dom.saving_monthly,
        parse: (text) => parse_money(text, "aporte mensual", true),
      },
      { input: dom.saving_rate, parse: parse_percent },
      { input: dom.saving_years, parse: parse_years },
    ],
    dom.saving_error,
  );
  const [initial, monthly, rate, years] = values;
  reset_copy_saving();

  if (!is_ready) {
    clear_saving_result();
    return;
  }
  // With no contribution there is nothing to accumulate
  if (initial === 0 && monthly === 0) {
    [dom.saving_initial, dom.saving_monthly].forEach((input) =>
      mark_invalid(input, true)
    );
    show_error(dom.saving_error, "Escribe al menos un aporte.");
    clear_saving_result();
    return;
  }

  saving_result = calculate_saving(initial, monthly, rate / 100, years);
  dom.saving_total.textContent = format_money(saving_result.final_amount);
  dom.saving_contributed.textContent = format_money(saving_result.contributed);
  dom.saving_interest.textContent = format_money(saving_result.interest);
  dom.copy_saving_button.disabled = false;
  render_chart(saving_result);
  announce_result("saving", dom.saving_total.textContent);
}

const reset_copy_saving = setup_copy({
  button: dom.copy_saving_button,
  label: dom.copy_saving_label,
  idle_label: "Copiar acumulado",
  get_text: () => money_text(saving_result.final_amount),
  get_fallback_node: () => dom.saving_total,
});

// ---------------------------------------------------------------------------
// Rates
// ---------------------------------------------------------------------------

// Writes a formula; a part can be a text or an exponent ({ sup: "12" }).
function set_formula(element, parts) {
  const nodes = parts.map((part) => {
    if (typeof part === "string") return document.createTextNode(part);
    const sup = document.createElement("sup");
    sup.textContent = part.sup;
    return sup;
  });
  element.replaceChildren(...nodes);
}

// Names, formulas and the mark of "the one you typed". They depend on the type
// of rate and the compounding, not on the value.
function render_rate_labels(type, periods) {
  const { period_adjective, matured } = COMPOUNDINGS[periods];
  rate_dom.effective_annual.name.textContent = "Efectiva anual";
  rate_dom.nominal_annual.name.textContent = `Nominal anual (${matured})`;
  rate_dom.effective_period.name.textContent = `Efectiva ${period_adjective}`;

  set_formula(rate_dom.effective_annual.formula, ["E.A. = (1 + i)", {
    sup: String(periods),
  }, " − 1"]);
  set_formula(rate_dom.nominal_annual.formula, [`N.A. = i × ${periods}`]);
  set_formula(
    rate_dom.effective_period.formula,
    type === "nominal_annual"
      ? [`i = N.A. ÷ ${periods}`]
      : ["i = (1 + E.A.)", { sup: `1/${periods}` }, " − 1"],
  );

  RATE_KINDS.forEach((kind) => {
    const is_given = kind === type;
    rate_dom[kind].item.classList.toggle("rate_item_given", is_given);
    rate_dom[kind].badge.hidden = !is_given;
  });
}

function clear_rates_result() {
  last_results.rates = "";
  RATE_KINDS.forEach((kind) => {
    rate_dom[kind].value.textContent = EMPTY_VALUE;
    rate_dom[kind].copy_button.disabled = true;
  });
}

function update_rates() {
  save_state();
  const { values, is_ready } = read_fields([{
    input: dom.rates_value,
    parse: parse_percent,
  }], dom.rates_error);
  const type = dom.rates_type.value;
  const periods = Number(dom.rates_compounding.value);
  render_rate_labels(type, periods);
  reset_copy_rates.forEach((reset) => reset());

  if (!is_ready) {
    clear_rates_result();
    return;
  }

  const rates = convert_rates(values[0] / 100, type, periods);
  rate_dom.effective_annual.value.textContent = format_percent(
    rates.effective_annual * 100,
    2,
  );
  rate_dom.nominal_annual.value.textContent = format_percent(
    rates.nominal_annual * 100,
    2,
  );
  rate_dom.effective_period.value.textContent = format_percent(
    rates.period * 100,
    4,
  );
  RATE_KINDS.forEach((kind) => (rate_dom[kind].copy_button.disabled = false));
  announce_result(
    "rates",
    RATE_KINDS.map((kind) => rate_dom[kind].value.textContent).join(),
  );
}

const reset_copy_rates = RATE_KINDS.map((kind) =>
  setup_copy({
    button: rate_dom[kind].copy_button,
    label: null,
    idle_label: "",
    get_text: () => rate_text(rate_dom[kind].value),
    get_fallback_node: () => rate_dom[kind].value,
  })
);

// ---------------------------------------------------------------------------
// Memory of the last values
// ---------------------------------------------------------------------------

// All the fields that are remembered, by their id
const FIELD_IDS = [
  "loan_amount",
  "loan_rate",
  "loan_months",
  "interest_capital",
  "interest_rate",
  "interest_months",
  "saving_initial",
  "saving_monthly",
  "saving_rate",
  "saving_years",
  "rates_value",
  "rates_type",
  "rates_compounding",
];

function get_current_calculation() {
  const active_tab = dom.tabs.find((tab) =>
    tab.getAttribute("aria-selected") === "true"
  );
  return active_tab ? active_tab.dataset.calculation : DEFAULT_CALCULATION;
}

// Accepts only valid values from what was saved: if someone edited it by hand,
// the initial ones are used.
function sanitize_state(stored) {
  const calculations = dom.tabs.map((tab) => tab.dataset.calculation);
  const fields = {};
  FIELD_IDS.forEach((id) => {
    const value = stored?.fields?.[id];
    if (typeof value !== "string" || value.length > MAX_FIELD_LENGTH) return;
    const input = dom[id];
    // In dropdown lists only an option that exists is valid
    if (
      input.tagName === "SELECT" &&
      ![...input.options].some((option) => option.value === value)
    ) return;
    fields[id] = value;
  });
  return {
    calculation: calculations.includes(stored?.calculation)
      ? stored.calculation
      : DEFAULT_CALCULATION,
    fields,
  };
}

// Storage can fail (private mode, blocked): the page works the same with the
// initial values.
function load_state() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return sanitize_state(stored ? JSON.parse(stored) : null);
  } catch {
    return sanitize_state(null);
  }
}

function save_state() {
  const state = {
    calculation: get_current_calculation(),
    fields: Object.fromEntries(
      FIELD_IDS.map((id) => [id, dom[id].value.slice(0, MAX_FIELD_LENGTH)]),
    ),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Without storage the values only last while the page is open.
  }
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

function select_calculation(calculation_key) {
  dom.tabs.forEach((tab) => {
    const is_active = tab.dataset.calculation === calculation_key;
    tab.setAttribute("aria-selected", String(is_active));
    // Only the active tab is in the Tab order; the arrow keys move to the
    // others.
    tab.tabIndex = is_active ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden =
      !is_active;
  });
  hide_tooltip();
  save_state();
}

function handle_tab_keydown(event) {
  const current_index = dom.tabs.findIndex((tab) =>
    tab.getAttribute("aria-selected") === "true"
  );
  const last_index = dom.tabs.length - 1;
  const next_index = {
    ArrowRight: current_index === last_index ? 0 : current_index + 1,
    ArrowLeft: current_index === 0 ? last_index : current_index - 1,
    Home: 0,
    End: last_index,
  }[event.key];
  if (next_index === undefined) return;
  event.preventDefault();
  select_calculation(dom.tabs[next_index].dataset.calculation);
  dom.tabs[next_index].focus();
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

function setup_events() {
  dom.tabs.forEach((tab) =>
    tab.addEventListener(
      "click",
      () => select_calculation(tab.dataset.calculation),
    )
  );
  dom.tab_list.addEventListener("keydown", handle_tab_keydown);

  [dom.loan_amount, dom.loan_rate, dom.loan_months].forEach((input) =>
    input.addEventListener("input", update_loan)
  );
  [dom.interest_capital, dom.interest_rate, dom.interest_months].forEach((
    input,
  ) => input.addEventListener("input", update_interest));
  [dom.saving_initial, dom.saving_monthly, dom.saving_rate, dom.saving_years]
    .forEach((input) => input.addEventListener("input", update_saving));
  [dom.rates_value, dom.rates_type, dom.rates_compounding].forEach((input) =>
    input.addEventListener("input", update_rates)
  );

  dom.loan_amount.addEventListener(
    "change",
    () => format_money_field(dom.loan_amount, "monto", false),
  );
  dom.interest_capital.addEventListener(
    "change",
    () => format_money_field(dom.interest_capital, "capital", false),
  );
  dom.saving_initial.addEventListener(
    "change",
    () => format_money_field(dom.saving_initial, "aporte inicial", true),
  );
  dom.saving_monthly.addEventListener(
    "change",
    () => format_money_field(dom.saving_monthly, "aporte mensual", true),
  );

  dom.table_panel.addEventListener("toggle", () => {
    if (dom.table_panel.open && loan_result && is_table_stale) render_table();
  });
}

const saved_state = load_state();
Object.entries(saved_state.fields).forEach((
  [id, value],
) => (dom[id].value = value));
setup_events();
update_loan();
update_interest();
update_saving();
update_rates();
select_calculation(saved_state.calculation);
// The background is decorative: it is prepared without waiting and the
// calculator already works while it loads.
start_scene(document.getElementById("scene_canvas"));
