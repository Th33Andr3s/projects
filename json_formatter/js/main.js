// JSON formatter: input, options, live result, status (valid, or the error with
// its line and column), statistics, copy, download and the memory of the last
// values. The parsing, the writing and the statistics live in json_tools.js.
import { flash_scene, start_scene } from "./animations.js";
import {
  byte_length,
  compute_stats,
  format_count,
  format_size,
  parse_json,
  write_json,
} from "./json_tools.js";

const STORAGE_KEY = "json_formatter_last";
const DEFAULT_MODE = "format";
const DEFAULT_INDENT = "2";
const DEBOUNCE_MILLISECONDS = 150;
const MAX_INPUT_BYTES = 2 * 1024 * 1024;
// The input text is remembered only if it is short: big data has no reason to
// stay saved on the device
const MAX_SAVED_TEXT_BYTES = 200 * 1024;
// A text box with hundreds of thousands of lines takes several seconds to draw
// (about 3 seconds with 130,000 lines), so a result longer than this is not
// shown, only a notice is
const MAX_DISPLAYED_LINES = 20000;
const COPIED_MILLISECONDS = 2000;
const ANNOUNCE_DELAY_MILLISECONDS = 50;
const DOWNLOAD_FILE_NAME = "resultado.json";
// The temporary file is released after a moment, so the browser has time to
// download it
const REVOKE_URL_DELAY_MILLISECONDS = 1000;
const INDENTS = { 2: "  ", 4: "    ", tab: "\t" };

const dom = {
  input: document.getElementById("json_input"),
  output: document.getElementById("json_output"),
  tabs: [...document.querySelectorAll(".tab")],
  tab_list: document.querySelector(".tabs"),
  output_panel: document.getElementById("output_panel"),
  indent_select: document.getElementById("indent_select"),
  sort_keys: document.getElementById("sort_keys"),
  status_valid: document.getElementById("status_valid"),
  status_valid_text: document.getElementById("status_valid_text"),
  status_error: document.getElementById("status_error"),
  status_error_text: document.getElementById("status_error_text"),
  go_to_error_button: document.getElementById("go_to_error_button"),
  clear_button: document.getElementById("clear_button"),
  stats: document.getElementById("json_stats"),
  copy_button: document.getElementById("copy_button"),
  copy_label: document.getElementById("copy_label"),
  download_button: document.getElementById("download_button"),
  live_status: document.getElementById("live_status"),
};

// Where the error that is shown is, so "Ir al error" puts the cursor there
// (null if there is none or it cannot be reached)
let error_location = null;
let debounce_timer = 0;
// The complete result, which is what is copied and downloaded. The box can show
// a notice in its place if it is huge.
let result_text = "";
// Whether the last thing seen was a valid JSON or one with an error (null while
// none has been seen): the background flashes when it goes from one to the
// other
let last_validity = null;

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

// Puts the cursor (with the error character selected) at a position of the
// input text and brings it into view
function go_to_offset(offset) {
  const text = dom.input.value;
  dom.input.focus();
  dom.input.setSelectionRange(offset, Math.min(offset + 1, text.length));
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

function get_mode() {
  const active_tab = dom.tabs.find((tab) =>
    tab.getAttribute("aria-selected") === "true"
  );
  return active_tab ? active_tab.dataset.mode : DEFAULT_MODE;
}

// Accepts only valid values from what was saved: if someone edited it by hand,
// the initial ones are used field by field.
function load_state() {
  const state = {
    mode: DEFAULT_MODE,
    indent: DEFAULT_INDENT,
    sort_keys: false,
    text: "",
  };
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (dom.tabs.some((tab) => tab.dataset.mode === stored?.mode)) {
      state.mode = stored.mode;
    }
    if (
      typeof stored?.indent === "string" &&
      Object.keys(INDENTS).includes(stored.indent)
    ) state.indent = stored.indent;
    if (stored?.sort_keys === true) state.sort_keys = true;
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
    mode: get_mode(),
    indent: dom.indent_select.value,
    sort_keys: dom.sort_keys.checked,
    text: is_short ? text : "",
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Without storage the values last only while the page is open.
  }
}

// ---------------------------------------------------------------------------
// Notices for screen readers and copy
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

// Connects the copy button. get_text returns what is copied; if the browser
// does not allow copying, select_fallback leaves the result selected so it can
// be copied by hand. It returns the function that puts the button back in its
// normal state, to call it when the result changes.
function setup_copy({ button, label, idle_label, get_text, select_fallback }) {
  const icon = button.querySelector("i");
  let timer = 0;

  function reset() {
    clearTimeout(timer);
    label.textContent = idle_label;
    icon.className = "fa-regular fa-copy";
  }

  function show(label_text, icon_class, status) {
    label.textContent = label_text;
    icon.className = icon_class;
    announce(status);
    clearTimeout(timer);
    timer = setTimeout(reset, COPIED_MILLISECONDS);
  }

  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(get_text());
      show(
        "Copiado",
        "fa-solid fa-check",
        "Resultado copiado al portapapeles.",
      );
      flash_scene();
    } catch {
      // The browser does not allow copying (for example, a page without https):
      // it is left selected so it can be copied by hand.
      select_fallback();
      show(
        "Copia a mano",
        "fa-regular fa-copy",
        "No se pudo copiar solo. Quedó seleccionado: cópialo con Ctrl y C, o mantén pulsado sobre él.",
      );
    }
  });
  return reset;
}

const reset_copy = setup_copy({
  button: dom.copy_button,
  label: dom.copy_label,
  idle_label: "Copiar",
  get_text: () => result_text,
  select_fallback: () => {
    // If the box was showing a notice instead of a huge result, it now shows
    // the complete one so it can be selected
    if (dom.output.value !== result_text) {
      dom.output.value = result_text;
      fit_height(dom.output);
    }
    dom.output.focus();
    dom.output.select();
  },
});

function handle_download() {
  const file = new Blob([result_text], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = DOWNLOAD_FILE_NAME;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_DELAY_MILLISECONDS);
  announce(`Descargado como ${DOWNLOAD_FILE_NAME}.`);
}

// ---------------------------------------------------------------------------
// Status and result
// ---------------------------------------------------------------------------

function lower_first(text) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

// "3 claves" / "1 clave"
function count_text(count, singular, plural) {
  return `${format_count(count)} ${count === 1 ? singular : plural}`;
}

function hide_status() {
  dom.status_valid.hidden = true;
  dom.status_error.hidden = true;
  dom.input.setAttribute("aria-invalid", "false");
  error_location = null;
}

// offset is the point of the input text where the error is, or null if there is
// no point to go to (for example, if the text is too big)
function show_error(message, offset) {
  hide_status();
  dom.status_error_text.textContent = message;
  dom.go_to_error_button.hidden = offset === null;
  dom.status_error.hidden = false;
  dom.input.setAttribute("aria-invalid", "true");
  error_location = offset;
}

// "JSON válido · 2 claves · 27 B": how many keys (or, if there are no objects,
// how many elements) and how much it weighs
function show_valid(stats, bytes) {
  hide_status();
  const parts = ["JSON válido"];
  if (stats.keys > 0) parts.push(count_text(stats.keys, "clave", "claves"));
  else if (stats.items > 0) {
    parts.push(count_text(stats.items, "elemento", "elementos"));
  }
  parts.push(format_size(bytes));
  dom.status_valid_text.textContent = parts.join(" · ");
  dom.status_valid.hidden = false;
}

function count_lines(text) {
  let lines = 1;
  for (
    let index = text.indexOf("\n");
    index !== -1;
    index = text.indexOf("\n", index + 1)
  ) lines += 1;
  return lines;
}

// No result (empty input or with an error): the box, the statistics and the
// buttons are left empty or disabled
function clear_result() {
  result_text = "";
  dom.output.value = "";
  fit_height(dom.output);
  dom.stats.hidden = true;
  dom.copy_button.disabled = true;
  dom.download_button.disabled = true;
  reset_copy();
}

function show_result(result, stats, input_bytes) {
  result_text = result;
  const lines = count_lines(result);
  dom.output.value = lines > MAX_DISPLAYED_LINES
    ? `Este resultado tiene ${
      format_count(lines)
    } líneas, demasiadas para mostrarlas aquí sin frenar la página. Cópialo o descárgalo completo, o prueba el modo Minificado.`
    : result;
  fit_height(dom.output);
  dom.stats.textContent = [
    `Entrada ${format_size(input_bytes)}`,
    `Salida ${format_size(byte_length(result))}`,
    count_text(lines, "línea", "líneas"),
    count_text(stats.keys, "clave", "claves"),
    count_text(stats.items, "elemento", "elementos"),
    `profundidad ${format_count(stats.depth)}`,
  ].join(" · ");
  dom.stats.hidden = false;
  dom.copy_button.disabled = false;
  dom.download_button.disabled = false;
  reset_copy();
}

// The background flashes when the text goes from valid JSON to one with an
// error, or the other way round
function note_validity(validity) {
  if (last_validity !== null && last_validity !== validity) flash_scene();
  last_validity = validity;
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
    note_validity("invalid");
    show_error(
      `La entrada pesa más de ${
        format_size(MAX_INPUT_BYTES)
      }, que es lo máximo que se procesa. Prueba con una parte.`,
      null,
    );
    return;
  }

  const parsed = parse_json(text);
  if (parsed.empty) {
    clear_result();
    hide_status();
    return;
  }
  if (parsed.error) {
    clear_result();
    note_validity("invalid");
    const { line, column, message, offset } = parsed.error;
    show_error(
      `Línea ${format_count(line)}, columna ${format_count(column)}: ${
        lower_first(message)
      }`,
      offset,
    );
    return;
  }

  note_validity("valid");
  const stats = compute_stats(parsed.tree);
  show_result(
    write_json(parsed.tree, {
      mode: get_mode(),
      indent: INDENTS[dom.indent_select.value],
      sort_keys: dom.sort_keys.checked,
    }),
    stats,
    bytes,
  );
  show_valid(stats, bytes);
}

// While typing, there is a short wait before recalculating, so it does not work
// on every key
function schedule_update() {
  fit_height(dom.input);
  dom.clear_button.disabled = dom.input.value === "";
  clearTimeout(debounce_timer);
  debounce_timer = setTimeout(update, DEBOUNCE_MILLISECONDS);
}

// Empties the input and everything that depends on it, also what is remembered,
// and leaves the cursor ready to paste something else
function handle_clear() {
  dom.input.value = "";
  fit_height(dom.input);
  update();
  dom.input.focus();
  announce("Entrada vaciada.");
}

// ---------------------------------------------------------------------------
// Mode
// ---------------------------------------------------------------------------

function select_mode(mode_key) {
  dom.tabs.forEach((tab) => {
    const is_active = tab.dataset.mode === mode_key;
    tab.setAttribute("aria-selected", String(is_active));
    // Only the active tab is in the Tab order; the arrow keys move to the other
    // one.
    tab.tabIndex = is_active ? 0 : -1;
    if (is_active) dom.output_panel.setAttribute("aria-labelledby", tab.id);
  });
  // The indentation only counts in the formatted mode
  dom.indent_select.disabled = mode_key === "minify";
  update();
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
  select_mode(dom.tabs[next_index].dataset.mode);
  dom.tabs[next_index].focus();
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

function setup_events() {
  dom.input.addEventListener("input", schedule_update);
  dom.indent_select.addEventListener("change", update);
  dom.sort_keys.addEventListener("change", update);
  dom.tabs.forEach((tab) =>
    tab.addEventListener("click", () => select_mode(tab.dataset.mode))
  );
  dom.tab_list.addEventListener("keydown", handle_tab_keydown);
  dom.go_to_error_button.addEventListener("click", () => {
    if (error_location !== null) go_to_offset(error_location);
  });
  dom.clear_button.addEventListener("click", handle_clear);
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
dom.indent_select.value = saved_state.indent;
dom.sort_keys.checked = saved_state.sort_keys;
setup_events();
select_mode(saved_state.mode);
fit_height(dom.input);
// The background is decorative: it is prepared without waiting and the
// formatter already works while it loads.
start_scene(document.getElementById("scene_canvas"));
