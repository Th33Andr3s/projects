// Password generator: options, secure generation, strength and copy to the
// clipboard. The only thing saved on the device is the chosen options; no
// password is saved.

import { flash_scene, start_scene } from "./animations.js";
import { TEXTS } from "./texts.js";

const STORAGE_KEY = "password_generator_options";
const MIN_LENGTH = 8;
const MAX_LENGTH = 64;
const COPIED_MILLISECONDS = 2000;
// #copy_status is always in the page for screen readers. It is only seen when
// the copy failed, with the same look as the notice of the options.
const COPY_STATUS_HIDDEN_CLASS = "visually_hidden";
const COPY_STATUS_VISIBLE_CLASS = "notice";
// Characters that get mixed up when read or dictated
const CONFUSING_CHARACTERS = "0Oo1lI|";

const CHARACTER_SETS = {
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.<>?",
};
const TYPE_NAMES = Object.keys(CHARACTER_SETS);

const DEFAULT_OPTIONS = {
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  avoid_confusing: true,
};

// Levels by bits of entropy. They are checked from highest to lowest and the
// first one reached wins.
const STRENGTH_LEVELS = [
  { min_bits: 90, level: 4, label: TEXTS.strength_very_strong },
  { min_bits: 60, level: 3, label: TEXTS.strength_strong },
  { min_bits: 40, level: 2, label: TEXTS.strength_fair },
  { min_bits: 0, level: 1, label: TEXTS.strength_weak },
];

const dom = {
  output: document.getElementById("password_output"),
  copy_button: document.getElementById("copy_button"),
  copy_label: document.getElementById("copy_label"),
  copy_status: document.getElementById("copy_status"),
  regenerate_button: document.getElementById("regenerate_button"),
  strength: document.getElementById("strength"),
  strength_label: document.getElementById("strength_label"),
  strength_bits: document.getElementById("strength_bits"),
  form: document.getElementById("options_form"),
  length_slider: document.getElementById("length_slider"),
  length_input: document.getElementById("length_input"),
  avoid_confusing: document.getElementById("avoid_confusing"),
  notice: document.getElementById("options_notice"),
};
dom.copy_icon = dom.copy_button.querySelector("i");
dom.type_checkboxes = Object.fromEntries(
  TYPE_NAMES.map((type) => [type, document.getElementById(`use_${type}`)]),
);

let current_password = "";
let copied_timer = 0;

// ---------------------------------------------------------------------------
// Secure generation
// ---------------------------------------------------------------------------

// Random integer from 0 to limit - 1, without bias. The browser generator
// (crypto) is used and the values that fall in the remainder of the division
// are discarded: this way every character has exactly the same probability.
// Math.random is not suitable for passwords because it is predictable.
function random_index(limit) {
  const buffer = new Uint32Array(1);
  const max_valid = Math.floor(0x100000000 / limit) * limit;
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0] >= max_valid);
  return buffer[0] % limit;
}

function pick_character(characters) {
  return characters[random_index(characters.length)];
}

// One alphabet for each active type, without the confusing characters if the
// person asked for that.
function get_active_alphabets(options) {
  return TYPE_NAMES.filter((type) => options[type]).map((type) =>
    options.avoid_confusing
      ? [...CHARACTER_SETS[type]].filter((character) =>
        !CONFUSING_CHARACTERS.includes(character)
      ).join("")
      : CHARACTER_SETS[type]
  );
}

// Guarantees at least one character of each active type, fills up with the
// whole alphabet and shuffles everything (Fisher-Yates with the same secure
// generator) so the mandatory ones do not always end up at the start.
function generate_password(options) {
  const alphabets = get_active_alphabets(options);
  const all_characters = alphabets.join("");
  const characters = alphabets.map(pick_character);
  while (characters.length < options.length) {
    characters.push(pick_character(all_characters));
  }

  for (let index = characters.length - 1; index > 0; index -= 1) {
    const other = random_index(index + 1);
    [characters[index], characters[other]] = [
      characters[other],
      characters[index],
    ];
  }
  return characters.join("");
}

function calculate_entropy_bits(options) {
  const alphabet_size = get_active_alphabets(options).join("").length;
  return Math.round(options.length * Math.log2(alphabet_size));
}

function get_strength(bits) {
  return STRENGTH_LEVELS.find((strength) => bits >= strength.min_bits);
}

// ---------------------------------------------------------------------------
// Remembered options
// ---------------------------------------------------------------------------

// Accepts only valid values from what was saved: if someone edited it by hand,
// the initial options are used.
function sanitize_options(stored) {
  // A text or a list has its own "length": only a plain object can hold options.
  if (stored === null || typeof stored !== "object" || Array.isArray(stored)) {
    return { ...DEFAULT_OPTIONS };
  }
  const is_valid_length = Number.isInteger(stored.length) &&
    stored.length >= MIN_LENGTH && stored.length <= MAX_LENGTH;
  const options = {
    length: is_valid_length ? stored.length : DEFAULT_OPTIONS.length,
  };
  [...TYPE_NAMES, "avoid_confusing"].forEach((name) => {
    options[name] = typeof stored[name] === "boolean"
      ? stored[name]
      : DEFAULT_OPTIONS[name];
  });
  if (!TYPE_NAMES.some((type) => options[type])) {
    TYPE_NAMES.forEach((type) => (options[type] = true));
  }
  return options;
}

// Storage can fail (private mode, blocked): the page works the same with the
// initial options.
function load_options() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored
      ? sanitize_options(JSON.parse(stored))
      : { ...DEFAULT_OPTIONS };
  } catch {
    return { ...DEFAULT_OPTIONS };
  }
}

function save_options(options) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  } catch {
    // Without storage the options only last while the page is open.
  }
}

function read_options() {
  const options = {
    length: Number(dom.length_slider.value),
    avoid_confusing: dom.avoid_confusing.checked,
  };
  TYPE_NAMES.forEach((
    type,
  ) => (options[type] = dom.type_checkboxes[type].checked));
  return options;
}

function apply_options_to_form(options) {
  dom.length_slider.value = String(options.length);
  dom.length_input.value = String(options.length);
  dom.avoid_confusing.checked = options.avoid_confusing;
  TYPE_NAMES.forEach((
    type,
  ) => (dom.type_checkboxes[type].checked = options[type]));
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

// Numbers and symbols get another color to tell similar characters apart.
// Everything goes inside a single element: the box uses flex, and without it
// every colored character would be a separate block and, when copying by hand,
// line breaks would sneak into the password.
function render_password(password) {
  const nodes = [...password].map((character) => {
    if (/[A-Za-z]/.test(character)) return document.createTextNode(character);
    const span = document.createElement("span");
    span.className = /[0-9]/.test(character) ? "char_digit" : "char_symbol";
    span.textContent = character;
    return span;
  });
  const text = document.createElement("span");
  text.append(...nodes);
  dom.output.replaceChildren(text);
}

function render_strength(options) {
  const bits = calculate_entropy_bits(options);
  const strength = get_strength(bits);
  dom.strength.dataset.level = String(strength.level);
  dom.strength_label.textContent = strength.label;
  dom.strength_bits.textContent = TEXTS.strength_bits(bits);
}

function reset_copy_state() {
  clearTimeout(copied_timer);
  dom.copy_label.textContent = TEXTS.copy_idle_label;
  dom.copy_icon.className = "fa-regular fa-copy";
  dom.copy_status.textContent = "";
  dom.copy_status.className = COPY_STATUS_HIDDEN_CLASS;
}

function show_notice(message) {
  dom.notice.textContent = message;
  dom.notice.hidden = false;
}

function hide_notice() {
  dom.notice.textContent = "";
  dom.notice.hidden = true;
}

// Generates a new password with the options on the screen and remembers those
// options.
function refresh() {
  const options = read_options();
  save_options(options);
  current_password = generate_password(options);
  render_password(current_password);
  render_strength(options);
  reset_copy_state();
  flash_scene();
}

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

function select_password_text() {
  const range = document.createRange();
  range.selectNodeContents(dom.output);
  const selection = globalThis.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function show_copy_result(label, icon_class, status, is_failure) {
  dom.copy_label.textContent = label;
  dom.copy_icon.className = icon_class;
  dom.copy_status.textContent = status;
  dom.copy_status.className = is_failure
    ? COPY_STATUS_VISIBLE_CLASS
    : COPY_STATUS_HIDDEN_CLASS;
  clearTimeout(copied_timer);
  // A failure stays until an action clears it: generating, changing an option
  // or a copy that succeeds. Another failed copy leaves it in place. Two
  // seconds are not enough to read what to do and then do it.
  if (!is_failure) {
    copied_timer = setTimeout(reset_copy_state, COPIED_MILLISECONDS);
  }
}

async function copy_password() {
  try {
    await navigator.clipboard.writeText(current_password);
    show_copy_result(
      TEXTS.copy_done_label,
      "fa-solid fa-check",
      TEXTS.copy_done_status,
      false,
    );
  } catch {
    // The browser does not allow copying (for example, a page without https):
    // the password is left selected so it can be copied by hand.
    select_password_text();
    show_copy_result(
      TEXTS.copy_failed_label,
      "fa-regular fa-copy",
      TEXTS.copy_failed_status,
      true,
    );
  }
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

function handle_slider_input() {
  dom.length_input.value = dom.length_slider.value;
  refresh();
}

// While typing in the field, only what is already valid is applied: a
// half-typed "5" must not change anything.
function handle_length_input() {
  const length = Number(dom.length_input.value);
  if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
    return;
  }
  dom.length_slider.value = String(length);
  refresh();
}

// When typing ends, an empty or out-of-range value is corrected to the nearest
// one. It is read with Number, as while typing: parseInt stops at the "e" of
// "2e1" and would see 2.
function handle_length_change() {
  const raw_value = dom.length_input.value.trim();
  const typed = raw_value === "" ? Number.NaN : Math.trunc(Number(raw_value));
  const length = Number.isNaN(typed)
    ? Number(dom.length_slider.value)
    : Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, typed));
  dom.length_input.value = String(length);
  dom.length_slider.value = String(length);
  refresh();
}

// The last active type checkbox cannot be switched off: with no types there
// would be nothing to build the password from.
function handle_type_change(event) {
  if (!TYPE_NAMES.some((type) => dom.type_checkboxes[type].checked)) {
    event.target.checked = true;
    show_notice(TEXTS.last_type_notice);
    return;
  }
  hide_notice();
  refresh();
}

function setup_events() {
  dom.length_slider.addEventListener("input", handle_slider_input);
  dom.length_input.addEventListener("input", handle_length_input);
  dom.length_input.addEventListener("change", handle_length_change);
  TYPE_NAMES.forEach((type) =>
    dom.type_checkboxes[type].addEventListener("change", handle_type_change)
  );
  dom.avoid_confusing.addEventListener("change", refresh);
  dom.regenerate_button.addEventListener("click", refresh);
  dom.copy_button.addEventListener("click", copy_password);
  // Enter inside the length field must not submit the form or reload the page.
  dom.form.addEventListener("submit", (event) => event.preventDefault());
}

apply_options_to_form(load_options());
setup_events();
refresh();
// The background is decorative: it is set up without waiting and the page
// already works while it loads.
start_scene(document.getElementById("scene_canvas"));
