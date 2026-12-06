// Code formatter: input, language, options, live result, status (ready, or a
// warning with its line), statistics, copy, download and the memory of the last
// values. The language detection and the formatters live in formatters.js.
import { flash_scene, start_scene } from "./animations.js";
import { detect_language, format_code } from "./formatters.js";

const STORAGE_KEY = "code_formatter_last";
const DEFAULT_LANGUAGE = "auto";
const DEFAULT_MODE = "format";
const DEFAULT_INDENT = "2";
const DEBOUNCE_MILLISECONDS = 150;
const MAX_INPUT_BYTES = 2 * 1024 * 1024;
// The input text is remembered only if it is short: big code has no reason to
// stay saved on the device
const MAX_SAVED_TEXT_BYTES = 200 * 1024;
const COPIED_MILLISECONDS = 2000;
const ANNOUNCE_DELAY_MILLISECONDS = 50;
// The temporary file is released after a moment, so the browser has time to
// download it
const REVOKE_URL_DELAY_MILLISECONDS = 1000;
// A text box with hundreds of thousands of lines takes several seconds to draw
// (about 3 seconds with 130,000 lines), so a result longer than this is not
// shown, only a notice is
const MAX_DISPLAYED_LINES = 20000;
const BYTES_PER_KILOBYTE = 1024;
const INDENTS = { 2: "  ", 4: "    ", tab: "\t" };
const LANGUAGE_NAMES = { css: "CSS", html: "HTML", sql: "SQL", text: "Texto" };
// The downloaded file carries the extension of the language
const DOWNLOAD_FILES = {
  css: { name: "resultado.css", type: "text/css" },
  html: { name: "resultado.html", type: "text/html" },
  sql: { name: "resultado.sql", type: "application/sql" },
  text: { name: "resultado.txt", type: "text/plain" },
};

const dom = {
  input: document.getElementById("code_input"),
  output: document.getElementById("code_output"),
  tabs: [...document.querySelectorAll(".tab")],
  tab_list: document.querySelector(".tabs"),
  output_panel: document.getElementById("output_panel"),
  language_select: document.getElementById("language_select"),
  indent_select: document.getElementById("indent_select"),
  uppercase_option: document.getElementById("uppercase_option"),
  uppercase_keywords: document.getElementById("uppercase_keywords"),
  status_ready: document.getElementById("status_ready"),
  status_ready_text: document.getElementById("status_ready_text"),
  status_warning: document.getElementById("status_warning"),
  status_warning_text: document.getElementById("status_warning_text"),
  go_to_line_button: document.getElementById("go_to_line_button"),
  clear_button: document.getElementById("clear_button"),
  stats: document.getElementById("code_stats"),
  copy_button: document.getElementById("copy_button"),
  copy_label: document.getElementById("copy_label"),
  download_button: document.getElementById("download_button"),
  live_status: document.getElementById("live_status"),
};

// Which mode the person chose (the one shown can be another: with Text only
// Formatted exists)
let chosen_mode = DEFAULT_MODE;
// The line of the input the shown warning leads to (null if there is no warning
// or no line to go to)
let warning_line = null;
let debounce_timer = 0;
// The complete result and its language, which is what is copied and downloaded.
// The box can show a notice in its place if it is huge.
let result_text = "";
let result_language = "text";
// The last language used to format (null while there has been none): the
// background flashes when it changes
let last_language = null;

// ---------------------------------------------------------------------------
// Numbers and sizes
// ---------------------------------------------------------------------------

// Dots for the thousands, as in Colombia: 1250 → "1.250". It is built by hand
// so it does not depend on the language of the browser.
function format_count(count) {
  return String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// "850 B", "1,2 KB", "3,4 MB"
function format_size(bytes) {
  if (bytes < BYTES_PER_KILOBYTE) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / BYTES_PER_KILOBYTE;
  let unit_index = 0;
  while (value >= BYTES_PER_KILOBYTE && unit_index < units.length - 1) {
    value /= BYTES_PER_KILOBYTE;
    unit_index += 1;
  }
  return `${value.toFixed(1).replace(".", ",")} ${units[unit_index]}`;
}

function byte_length(text) {
  return new TextEncoder().encode(text).length;
}

// ---------------------------------------------------------------------------
// Text boxes
// ---------------------------------------------------------------------------

// The box grows with its content; the maximum is set by the CSS and, past that
// height, the content scrolls inside.
function fit_height(textarea) {
  textarea.style.height = "auto";
  const borders = textarea.offsetHeight - textarea.clientHeight;
  textarea.style.height = `${textarea.scrollHeight + borders}px`;
}

// Height, in pixels from the top edge of the content, at which a position of
// the text ends up. It is measured by drawing the same text, with the same font
// and the same width, in an off-screen block, because long lines wrap and so
// counting lines is not enough.
function measure_offset_top(textarea, offset) {
  const style = getComputedStyle(textarea);
  const mirror = document.createElement("div");
  [
    "fontFamily",
    "fontSize",
    "lineHeight",
    "letterSpacing",
    "tabSize",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "borderTopWidth",
    "borderRightWidth",
    "borderBottomWidth",
    "borderLeftWidth",
    "boxSizing",
  ].forEach((property) => {
    mirror.style[property] = style[property];
  });
  mirror.style.width = `${
    textarea.clientWidth + parseFloat(style.borderLeftWidth) +
    parseFloat(style.borderRightWidth)
  }px`;
  mirror.style.position = "absolute";
  mirror.style.visibility = "hidden";
  mirror.style.whiteSpace = "pre-wrap";
  mirror.style.overflowWrap = "break-word";
  mirror.textContent = textarea.value.slice(0, offset);
  const marker = document.createElement("span");
  marker.textContent = "​";
  mirror.append(marker);
  document.body.append(mirror);
  const top = marker.offsetTop;
  mirror.remove();
  return top;
}

// Position of the text where a line starts (counted from 1)
function line_start_offset(text, line) {
  let offset = 0;
  for (let current = 1; current < line; current += 1) {
    const next = text.indexOf("\n", offset);
    if (next === -1) break;
    offset = next + 1;
  }
  return offset;
}

// Puts the cursor at the start of a line of the input text and brings it into
// view
function go_to_line(line) {
  const offset = line_start_offset(dom.input.value, line);
  dom.input.focus();
  dom.input.setSelectionRange(offset, offset);
  const top = measure_offset_top(dom.input, offset);
  dom.input.scrollTop = Math.max(0, top - dom.input.clientHeight / 2);
  // If the box is taller than what is seen of the page, the page is also
  // scrolled to the cursor
  const line_height = parseFloat(getComputedStyle(dom.input).lineHeight);
  const box = dom.input.getBoundingClientRect();
  const caret_y = box.top + top - dom.input.scrollTop;
  if (caret_y < 0 || caret_y + line_height > globalThis.innerHeight) {
    globalThis.scrollBy({ top: caret_y - globalThis.innerHeight / 2 });
  }
}

// ---------------------------------------------------------------------------
// Memory of the last values
// ---------------------------------------------------------------------------

// Accepts only valid values from what was saved: if someone edited it by hand,
// the initial ones are used field by field.
function load_state() {
  const state = {
    language: DEFAULT_LANGUAGE,
    mode: DEFAULT_MODE,
    indent: DEFAULT_INDENT,
    uppercase_keywords: true,
    text: "",
  };
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (
      [...dom.language_select.options].some((option) =>
        option.value === stored?.language
      )
    ) state.language = stored.language;
    if (dom.tabs.some((tab) => tab.dataset.mode === stored?.mode)) {
      state.mode = stored.mode;
    }
    if (
      typeof stored?.indent === "string" &&
      Object.keys(INDENTS).includes(stored.indent)
    ) state.indent = stored.indent;
    if (stored?.uppercase_keywords === false) state.uppercase_keywords = false;
    if (
      typeof stored?.text === "string" &&
      stored.text.length <= MAX_SAVED_TEXT_BYTES &&
      byte_length(stored.text) <= MAX_SAVED_TEXT_BYTES
    ) state.text = stored.text;
  } catch {
    // Without storage, or with damaged data, the initial values are used.
  }
  return state;
}

// The storage can fail (private mode, blocked): the page works the same, only
// without remembering anything.
function save_state() {
  const text = dom.input.value;
  const is_short = text.length <= MAX_SAVED_TEXT_BYTES &&
    byte_length(text) <= MAX_SAVED_TEXT_BYTES;
  const state = {
    language: dom.language_select.value,
    mode: chosen_mode,
    indent: dom.indent_select.value,
    uppercase_keywords: dom.uppercase_keywords.checked,
    text: is_short ? text : "",
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Without storage the values last only while the page is open.
  }
}

// ---------------------------------------------------------------------------
// Notices for screen readers, copy and download
// ---------------------------------------------------------------------------

// What is announced to screen readers, with a short pause so it is read again
// even if the text is the same as the previous one
function announce(message) {
  dom.live_status.textContent = "";
  setTimeout(
    () => (dom.live_status.textContent = message),
    ANNOUNCE_DELAY_MILLISECONDS,
  );
}

const copy_icon = dom.copy_button.querySelector("i");
let copy_timer = 0;

// Puts the copy button back in its normal state; it is called when the result
// changes
function reset_copy() {
  clearTimeout(copy_timer);
  dom.copy_label.textContent = "Copiar";
  copy_icon.className = "fa-regular fa-copy";
}

function show_copy_state(label_text, icon_class, status) {
  dom.copy_label.textContent = label_text;
  copy_icon.className = icon_class;
  announce(status);
  clearTimeout(copy_timer);
  copy_timer = setTimeout(reset_copy, COPIED_MILLISECONDS);
}

async function handle_copy() {
  try {
    await navigator.clipboard.writeText(result_text);
    show_copy_state(
      "Copiado",
      "fa-solid fa-check",
      "Resultado copiado al portapapeles.",
    );
    flash_scene();
  } catch {
    // The browser does not allow copying (for example, a page without https):
    // it is left selected so it can be copied by hand. If the box was showing a
    // notice instead of a huge result, it now shows the complete one so it can
    // be selected.
    if (dom.output.value !== result_text) {
      dom.output.value = result_text;
      fit_height(dom.output);
    }
    dom.output.focus();
    dom.output.select();
    show_copy_state(
      "Copia a mano",
      "fa-regular fa-copy",
      "No se pudo copiar solo. Quedó seleccionado: cópialo con Ctrl y C, o mantén pulsado sobre él.",
    );
  }
}

function handle_download() {
  const { name, type } = DOWNLOAD_FILES[result_language];
  const url = URL.createObjectURL(
    new Blob([result_text], { type: `${type};charset=utf-8` }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_DELAY_MILLISECONDS);
  announce(`Descargado como ${name}.`);
}

// ---------------------------------------------------------------------------
// Status and result
// ---------------------------------------------------------------------------

function count_lines(text) {
  let lines = 1;
  for (
    let index = text.indexOf("\n");
    index !== -1;
    index = text.indexOf("\n", index + 1)
  ) lines += 1;
  return lines;
}

function hide_status() {
  dom.status_ready.hidden = true;
  dom.status_warning.hidden = true;
  warning_line = null;
}

// line is the line of the input the button leads to, or null if the warning has
// no line to go to
function show_warning(message, line) {
  hide_status();
  dom.status_warning_text.textContent = `Aviso: ${message}`;
  dom.go_to_line_button.hidden = line === null;
  dom.status_warning.hidden = false;
  warning_line = line;
}

function show_ready(language) {
  hide_status();
  dom.status_ready_text.textContent = `Listo · ${LANGUAGE_NAMES[language]}`;
  dom.status_ready.hidden = false;
}

// No result (empty or too big input): the box, the statistics and the buttons
// are left empty or disabled
function clear_result() {
  result_text = "";
  dom.output.value = "";
  fit_height(dom.output);
  dom.stats.hidden = true;
  dom.copy_button.disabled = true;
  dom.download_button.disabled = true;
  reset_copy();
}

// "CSS · Entrada 1,2 KB · Salida 1,6 KB · 48 líneas"
function show_result(result, language, input_bytes) {
  result_text = result;
  result_language = language;
  const lines = count_lines(result);
  dom.output.value = lines > MAX_DISPLAYED_LINES
    ? `Este resultado tiene ${
      format_count(lines)
    } líneas, demasiadas para mostrarlas aquí sin frenar la página. Cópialo o descárgalo completo, o prueba el modo Minificado.`
    : result;
  fit_height(dom.output);
  dom.stats.textContent = [
    LANGUAGE_NAMES[language],
    `Entrada ${format_size(input_bytes)}`,
    `Salida ${format_size(byte_length(result))}`,
    `${format_count(lines)} ${lines === 1 ? "línea" : "líneas"}`,
  ].join(" · ");
  dom.stats.hidden = false;
  dom.copy_button.disabled = false;
  dom.download_button.disabled = false;
  reset_copy();
}

// The background flashes when the language used to format changes
function note_language(language) {
  if (last_language !== null && last_language !== language) flash_scene();
  last_language = language;
}

// The language used to format. With an empty input and "Detectar" there is no
// language yet (null).
function resolve_language(text) {
  const chosen = dom.language_select.value;
  if (chosen === "auto" && text.trim() === "") return null;
  return chosen === "auto" ? detect_language(text) : chosen;
}

// Which tab looks active and what is disabled: with Text there is no Minified,
// and in Minified there is no indentation. The uppercase checkbox only exists
// with SQL.
function render_options(language) {
  const mode = language === "text" ? DEFAULT_MODE : chosen_mode;
  dom.tabs.forEach((tab) => {
    const is_active = tab.dataset.mode === mode;
    tab.setAttribute("aria-selected", String(is_active));
    // Only the active tab is in the Tab order; the arrow keys move to the other
    // one.
    tab.tabIndex = is_active ? 0 : -1;
    if (is_active) dom.output_panel.setAttribute("aria-labelledby", tab.id);
    if (tab.dataset.mode === "minify") tab.disabled = language === "text";
  });
  dom.indent_select.disabled = mode === "minify";
  dom.uppercase_option.hidden = language !== "sql";
  return mode;
}

// "Detectar (CSS)": the list says what was detected, even if another language
// was chosen by hand
function render_detected_label(text) {
  const option = dom.language_select.querySelector('option[value="auto"]');
  option.textContent = text.trim() === ""
    ? "Detectar"
    : `Detectar (${LANGUAGE_NAMES[detect_language(text)]})`;
}

// Recalculates the result and the status with what is on the screen
function update() {
  clearTimeout(debounce_timer);
  const text = dom.input.value;
  dom.clear_button.disabled = text === "";
  save_state();

  // A text of more than 2 MB is not processed, so the phone does not freeze.
  // The number of characters is compared first, which is cheap and never goes
  // over the bytes, and the bytes are really counted only if it fits.
  const bytes = text.length > MAX_INPUT_BYTES ? Infinity : byte_length(text);
  if (bytes > MAX_INPUT_BYTES) {
    clear_result();
    render_options(null);
    show_warning(
      `la entrada pesa más de ${
        format_size(MAX_INPUT_BYTES)
      }, que es lo máximo que se procesa. Prueba con una parte.`,
      null,
    );
    return;
  }

  const language = resolve_language(text);
  const mode = render_options(language);
  render_detected_label(text);
  if (text.trim() === "") {
    clear_result();
    hide_status();
    return;
  }

  note_language(language);
  const options = {
    mode,
    indent: INDENTS[dom.indent_select.value],
    uppercase_keywords: dom.uppercase_keywords.checked,
  };
  const { text: result, warning } = format_code(text, language, options);
  show_result(result, language, bytes);
  if (warning) show_warning(warning.message, warning.line);
  else show_ready(language);
}

// While typing, there is a short wait before recalculating, so it does not work
// on every key
function schedule_update() {
  fit_height(dom.input);
  dom.clear_button.disabled = dom.input.value === "";
  // The language chosen by hand is remembered while the input is not emptied;
  // when it is emptied, it goes back to Detectar
  if (dom.input.value === "") dom.language_select.value = DEFAULT_LANGUAGE;
  clearTimeout(debounce_timer);
  debounce_timer = setTimeout(update, DEBOUNCE_MILLISECONDS);
}

// Empties the input and everything that depends on it, also what is remembered,
// and leaves the cursor ready to paste something else
function handle_clear() {
  dom.input.value = "";
  dom.language_select.value = DEFAULT_LANGUAGE;
  fit_height(dom.input);
  update();
  dom.input.focus();
  announce("Entrada vaciada.");
}

// ---------------------------------------------------------------------------
// Mode
// ---------------------------------------------------------------------------

function select_mode(mode_key) {
  chosen_mode = mode_key;
  update();
}

function handle_tab_keydown(event) {
  const enabled_tabs = dom.tabs.filter((tab) => !tab.disabled);
  const current_index = enabled_tabs.findIndex((tab) =>
    tab.getAttribute("aria-selected") === "true"
  );
  const last_index = enabled_tabs.length - 1;
  const next_index = {
    ArrowRight: current_index === last_index ? 0 : current_index + 1,
    ArrowLeft: current_index === 0 ? last_index : current_index - 1,
    Home: 0,
    End: last_index,
  }[event.key];
  if (next_index === undefined) return;
  event.preventDefault();
  select_mode(enabled_tabs[next_index].dataset.mode);
  enabled_tabs[next_index].focus();
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

function setup_events() {
  dom.input.addEventListener("input", schedule_update);
  dom.language_select.addEventListener("change", update);
  dom.indent_select.addEventListener("change", update);
  dom.uppercase_keywords.addEventListener("change", update);
  dom.tabs.forEach((tab) =>
    tab.addEventListener("click", () => select_mode(tab.dataset.mode))
  );
  dom.tab_list.addEventListener("keydown", handle_tab_keydown);
  dom.go_to_line_button.addEventListener("click", () => {
    if (warning_line !== null) go_to_line(warning_line);
  });
  dom.clear_button.addEventListener("click", handle_clear);
  dom.copy_button.addEventListener("click", handle_copy);
  dom.download_button.addEventListener("click", handle_download);
  // When the width of the screen changes the lines wrap differently, so the
  // height is adjusted again
  globalThis.addEventListener("resize", () => {
    fit_height(dom.input);
    fit_height(dom.output);
  });
}

const saved_state = load_state();
dom.input.value = saved_state.text;
dom.language_select.value = saved_state.language;
dom.indent_select.value = saved_state.indent;
dom.uppercase_keywords.checked = saved_state.uppercase_keywords;
chosen_mode = saved_state.mode;
setup_events();
update();
fit_height(dom.input);
// The background is decorative: it is prepared without waiting and the
// formatter already works while it loads.
start_scene(document.getElementById("scene_canvas"));
