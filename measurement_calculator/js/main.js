// Measurement calculator: magnitude tabs, instant conversion, number format,
// copying, and the memory of the last conversion. The units and the conversion
// live in units.js.
import { flash_scene, start_scene } from "./animations.js";
import {
  convert_value,
  get_unit_label,
  get_unit_list,
  get_unit_text,
  get_unit_word,
  INGREDIENT_DENSITIES,
  MAGNITUDES,
  TEMPERATURE_FORMULAS,
} from "./units.js";

const STORAGE_KEY = "measurement_calculator_last";
const DEFAULT_MAGNITUDE = "length";
const DEFAULT_VALUE = "1";
const MAX_VALUE_LENGTH = 30;
const COPIED_MILLISECONDS = 2000;

const NUMBER_LOCALE = "es";
const RESULT_SIGNIFICANT_DIGITS = 6;
// When repeating what the person typed, more digits are kept, so their number
// is not altered
const ECHO_SIGNIFICANT_DIGITS = 15;
// Outside this range numbers are shown with an exponent so they do not get cut
// off
const EXPONENT_ABOVE = 1e15;
const EXPONENT_BELOW = 1e-6;
// Tolerance when comparing with absolute zero, because of the residues of
// decimal arithmetic
const ABSOLUTE_ZERO_TOLERANCE = 1e-9;
const NUMBER_PATTERN = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i;

const dom = {
  tabs: [...document.querySelectorAll(".tab")],
  tab_list: document.querySelector(".tabs"),
  panel: document.getElementById("converter_panel"),
  ingredient_field: document.getElementById("ingredient_field"),
  ingredient_select: document.getElementById("ingredient_select"),
  value_input: document.getElementById("value_input"),
  value_hint: document.getElementById("value_hint"),
  from_select: document.getElementById("from_select"),
  to_select: document.getElementById("to_select"),
  swap_button: document.getElementById("swap_button"),
  result_number: document.getElementById("result_number"),
  result_symbol: document.getElementById("result_symbol"),
  result_sentence: document.getElementById("result_sentence"),
  result_formula: document.getElementById("result_formula"),
  copy_button: document.getElementById("copy_button"),
  copy_label: document.getElementById("copy_label"),
  copy_status: document.getElementById("copy_status"),
};
dom.copy_icon = dom.copy_button.querySelector("i");

// magnitude: the active magnitude. pairs: the last pair of units used in each
// magnitude.
let state = {
  magnitude: DEFAULT_MAGNITUDE,
  value: DEFAULT_VALUE,
  ingredient: "",
  pairs: {},
};
let copied_timer = 0;
// Last result shown: the background only flashes when the result really changes
let last_result_text = "";

// ---------------------------------------------------------------------------
// Numbers: reading what is typed and showing the result
// ---------------------------------------------------------------------------

// Reads the typed value. The comma and the dot both count as decimal; if both
// appear, the last one is the decimal and the other separates thousands
// ("1.234,5" and "1,234.5" are the same); if the same sign is repeated, it
// separates thousands. Returns { is_empty }, { error } or { value }.
function parse_number(text) {
  let cleaned = text.replace(/[\s  ]/g, "");
  // A lone sign or dot is a number half typed: it is not an error yet
  if (/^[+-]?[.,]?$/.test(cleaned)) return { is_empty: true };

  const commas = (cleaned.match(/,/g) || []).length;
  const dots = (cleaned.match(/\./g) || []).length;
  if (commas && dots) {
    const decimal = cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")
      ? ","
      : ".";
    const thousands = decimal === "," ? "." : ",";
    cleaned = cleaned.split(thousands).join("").replace(decimal, ".");
  } else if (commas > 1) {
    cleaned = cleaned.split(",").join("");
  } else if (commas === 1) {
    cleaned = cleaned.replace(",", ".");
  } else if (dots > 1) {
    cleaned = cleaned.split(".").join("");
  }

  if (!NUMBER_PATTERN.test(cleaned)) return { error: "Escribe un número." };
  const value = Number(cleaned);
  if (!Number.isFinite(value)) {
    return { error: "Ese número es demasiado grande." };
  }
  return { value };
}

// Up to N significant digits, with no extra zeros, with separators and a
// decimal comma in Spanish. Very large or very small numbers carry an exponent
// ("1,23457e+21").
function format_number(value, significant_digits = RESULT_SIGNIFICANT_DIGITS) {
  if (value === 0) return "0";
  const absolute = Math.abs(value);
  if (absolute >= EXPONENT_ABOVE || absolute < EXPONENT_BELOW) {
    const [mantissa, exponent] = value.toExponential(significant_digits - 1)
      .split("e");
    const trimmed = mantissa.includes(".")
      ? mantissa.replace(/0+$/, "").replace(/\.$/, "")
      : mantissa;
    return `${trimmed.replace(".", ",")}e${exponent}`;
  }
  return Number(value.toPrecision(significant_digits)).toLocaleString(
    NUMBER_LOCALE,
    { maximumFractionDigits: 20 },
  );
}

// ---------------------------------------------------------------------------
// Memory of the last conversion
// ---------------------------------------------------------------------------

function is_valid_pair(magnitude_key, ingredient_key, pair) {
  const keys = get_unit_list(magnitude_key, ingredient_key).map((unit_item) =>
    unit_item.key
  );
  return typeof pair?.from === "string" && typeof pair?.to === "string" &&
    keys.includes(pair.from) && keys.includes(pair.to);
}

// Accepts only valid values from what was saved: if someone edited it by hand,
// the initial ones are used.
function sanitize_state(stored) {
  const ingredient = typeof stored?.ingredient === "string" &&
      stored.ingredient in INGREDIENT_DENSITIES
    ? stored.ingredient
    : "";
  const pairs = {};
  Object.keys(MAGNITUDES).forEach((magnitude_key) => {
    const pair = stored?.pairs?.[magnitude_key];
    if (is_valid_pair(magnitude_key, ingredient, pair)) {
      pairs[magnitude_key] = { from: pair.from, to: pair.to };
    }
  });
  return {
    magnitude:
      typeof stored?.magnitude === "string" && stored.magnitude in MAGNITUDES
        ? stored.magnitude
        : DEFAULT_MAGNITUDE,
    value: typeof stored?.value === "string" &&
        stored.value.length <= MAX_VALUE_LENGTH
      ? stored.value
      : DEFAULT_VALUE,
    ingredient,
    pairs,
  };
}

// Storage can fail (private mode, blocked): the page works the same with the
// initial values.
function load_state() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? sanitize_state(JSON.parse(stored)) : sanitize_state(null);
  } catch {
    return sanitize_state(null);
  }
}

function save_state() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Without storage the last conversion only lasts while the page is open.
  }
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

function fill_select(select, units, selected_key) {
  const options = units.map((unit_item) => {
    const option = document.createElement("option");
    option.value = unit_item.key;
    option.textContent = get_unit_label(unit_item);
    return option;
  });
  select.replaceChildren(...options);
  select.value = selected_key;
}

// Fills the two lists with the units of the active magnitude. If the remembered
// pair no longer works (for example, it was the gram and the ingredient was
// removed), it goes back to the most common pair.
function render_units() {
  const magnitude = MAGNITUDES[state.magnitude];
  const units = get_unit_list(state.magnitude, state.ingredient);
  const stored_pair = state.pairs[state.magnitude];
  const pair = is_valid_pair(state.magnitude, state.ingredient, stored_pair)
    ? stored_pair
    : { from: magnitude.default_from, to: magnitude.default_to };
  fill_select(dom.from_select, units, pair.from);
  fill_select(dom.to_select, units, pair.to);
}

function render_tabs() {
  dom.tabs.forEach((tab) => {
    const is_active = tab.dataset.magnitude === state.magnitude;
    tab.setAttribute("aria-selected", String(is_active));
    // Only the active tab is in the Tab order; the arrow keys move to the
    // others.
    tab.tabIndex = is_active ? 0 : -1;
    if (is_active) dom.panel.setAttribute("aria-labelledby", tab.id);
  });
  dom.ingredient_field.hidden = state.magnitude !== "cooking";
}

function reset_copy_state() {
  clearTimeout(copied_timer);
  dom.copy_label.textContent = "Copiar resultado";
  dom.copy_icon.className = "fa-regular fa-copy";
  dom.copy_status.textContent = "";
}

// Leaves the result empty. If there is a message, it shows it below the value
// field.
function clear_result(message = "") {
  last_result_text = "";
  dom.result_number.textContent = "—";
  dom.result_symbol.textContent = "";
  dom.result_sentence.textContent = "";
  dom.result_formula.textContent = "";
  dom.value_hint.textContent = message;
  dom.value_hint.hidden = !message;
  dom.copy_button.disabled = true;
  reset_copy_state();
}

// Warns if the value makes no sense in the magnitude: negative where it does
// not fit, or below absolute zero.
function get_range_error(magnitude, from_unit, value) {
  if (!magnitude.allows_negative && value < 0) {
    return "En esta magnitud el valor no puede ser negativo.";
  }
  if (
    magnitude.allows_negative &&
    from_unit.to_base(value) < -ABSOLUTE_ZERO_TOLERANCE
  ) return "Eso es menos que el cero absoluto.";
  return "";
}

function get_formula(from_unit, to_unit) {
  if (from_unit.key === to_unit.key) return "Es la misma unidad.";
  const temperature_formula =
    TEMPERATURE_FORMULAS[`${from_unit.key}>${to_unit.key}`];
  if (temperature_formula) return temperature_formula;
  const one_converted = convert_value(from_unit, to_unit, 1);
  return `1 ${get_unit_text(from_unit, 1)} = ${format_number(one_converted)} ${
    get_unit_text(to_unit, one_converted)
  }`;
}

// Recalculates the result with what is on screen and remembers the conversion.
function update() {
  const magnitude = MAGNITUDES[state.magnitude];
  const units = get_unit_list(state.magnitude, state.ingredient);
  const from_unit = units.find((unit_item) =>
    unit_item.key === dom.from_select.value
  );
  const to_unit = units.find((unit_item) =>
    unit_item.key === dom.to_select.value
  );
  state.value = dom.value_input.value.slice(0, MAX_VALUE_LENGTH);
  state.pairs[state.magnitude] = { from: from_unit.key, to: to_unit.key };
  save_state();

  const parsed = parse_number(dom.value_input.value);
  if (parsed.is_empty) {
    clear_result();
    return;
  }
  if (parsed.error) {
    clear_result(parsed.error);
    return;
  }
  const range_error = get_range_error(magnitude, from_unit, parsed.value);
  if (range_error) {
    clear_result(range_error);
    return;
  }

  const result = convert_value(from_unit, to_unit, parsed.value);
  // The result is rounded first, and with that number it is decided whether it
  // goes in singular or plural
  const rounded = Number(result.toPrecision(RESULT_SIGNIFICANT_DIGITS));
  const result_text = format_number(result);
  const verb = Math.abs(parsed.value) === 1 ? "equivale a" : "equivalen a";

  dom.value_hint.textContent = "";
  dom.value_hint.hidden = true;
  dom.result_number.textContent = result_text;
  dom.result_symbol.textContent = get_unit_text(to_unit, rounded);
  dom.result_sentence.textContent = `${
    format_number(parsed.value, ECHO_SIGNIFICANT_DIGITS)
  } ${get_unit_word(from_unit, parsed.value)} ${verb} ${result_text} ${
    get_unit_word(to_unit, rounded)
  }`;
  dom.result_formula.textContent = get_formula(from_unit, to_unit);
  dom.copy_button.disabled = false;
  reset_copy_state();
  if (result_text !== last_result_text) flash_scene();
  last_result_text = result_text;
}

// ---------------------------------------------------------------------------
// Copying
// ---------------------------------------------------------------------------

function select_result_text() {
  const range = document.createRange();
  range.selectNodeContents(dom.result_number);
  const selection = globalThis.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function show_copy_result(label, icon_class, status) {
  dom.copy_label.textContent = label;
  dom.copy_icon.className = icon_class;
  dom.copy_status.textContent = status;
  clearTimeout(copied_timer);
  copied_timer = setTimeout(reset_copy_state, COPIED_MILLISECONDS);
}

// Only the number is copied, as it looks, without the unit.
async function copy_result() {
  try {
    await navigator.clipboard.writeText(dom.result_number.textContent);
    show_copy_result(
      "Copiado",
      "fa-solid fa-check",
      "Resultado copiado al portapapeles.",
    );
  } catch {
    // The browser does not allow copying (for example, a page without https):
    // the number is left selected to copy it by hand.
    select_result_text();
    show_copy_result(
      "Copia a mano",
      "fa-regular fa-copy",
      "No se pudo copiar solo. El número quedó seleccionado: cópialo con Ctrl y C, o mantén pulsado sobre él.",
    );
  }
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

// Changes magnitude: the pair that was being used is saved and the last pair
// used in the new one is opened.
function select_magnitude(magnitude_key) {
  if (magnitude_key === state.magnitude) return;
  state.pairs[state.magnitude] = {
    from: dom.from_select.value,
    to: dom.to_select.value,
  };
  state.magnitude = magnitude_key;
  render_tabs();
  render_units();
  update();
  // The active tab always stays in view, even if the row is scrolled
  const active_tab = dom.tabs.find((tab) =>
    tab.dataset.magnitude === magnitude_key
  );
  active_tab.scrollIntoView({ inline: "center", block: "nearest" });
}

function handle_tab_keydown(event) {
  const current_index = dom.tabs.findIndex((tab) =>
    tab.dataset.magnitude === state.magnitude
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
  select_magnitude(dom.tabs[next_index].dataset.magnitude);
  dom.tabs[next_index].focus();
}

function handle_ingredient_change() {
  state.ingredient = dom.ingredient_select.value;
  // If the ingredient is removed, the gram disappears from the lists and, if it
  // was chosen, it goes back to the common pair
  const stored_pair = { from: dom.from_select.value, to: dom.to_select.value };
  state.pairs[state.magnitude] = stored_pair;
  render_units();
  update();
}

function handle_swap() {
  const from_key = dom.from_select.value;
  dom.from_select.value = dom.to_select.value;
  dom.to_select.value = from_key;
  update();
}

function setup_events() {
  dom.tabs.forEach((tab) =>
    tab.addEventListener("click", () => select_magnitude(tab.dataset.magnitude))
  );
  dom.tab_list.addEventListener("keydown", handle_tab_keydown);
  dom.ingredient_select.addEventListener("change", handle_ingredient_change);
  dom.value_input.addEventListener("input", update);
  dom.from_select.addEventListener("change", update);
  dom.to_select.addEventListener("change", update);
  dom.swap_button.addEventListener("click", handle_swap);
  dom.copy_button.addEventListener("click", copy_result);
}

state = load_state();
dom.value_input.value = state.value;
dom.ingredient_select.value = state.ingredient;
render_tabs();
render_units();
setup_events();
update();
// The background is decorative: it is prepared without waiting and the
// calculator already works while it loads.
start_scene(document.getElementById("scene_canvas"));
