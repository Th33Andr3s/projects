// The data of the page and how it is saved in the browser. Everything lives
// under a single localStorage key, `quotes_and_bills_data`, and is saved 300 ms
// after the last change. If the browser does not allow saving (blocked or full
// storage), a strip warns the person and offers «Exportar»: nothing is lost
// silently.
import { empty_data, sanitize_data } from "./document_model.js";

const STORAGE_KEY = "quotes_and_bills_data";
const SAVE_DELAY_MILLISECONDS = 300;

export const state = { data: empty_data() };

let save_timer = 0;
let save_failure_listener = () => {};

// Who is told when saving is not possible (the screen shows the warning strip)
export function on_save_failure(listener) {
  save_failure_listener = listener;
}

// Reads what is stored. Returns true if it is the first time (nothing was
// stored). Damaged data is cleaned field by field.
export function load_data() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Without storage it starts with empty data; the warning strip appears on
    // the first attempt to save.
  }
  let parsed = null;
  try {
    parsed = raw === null ? null : JSON.parse(raw);
  } catch {
    parsed = null;
  }
  state.data = sanitize_data(parsed, new Date().toISOString(), true).data;
  return raw === null;
}

export function save_now() {
  clearTimeout(save_timer);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    return true;
  } catch {
    save_failure_listener();
    return false;
  }
}

// Saves after a delay: this way, while typing, it does not save on every key
export function save_soon() {
  clearTimeout(save_timer);
  save_timer = setTimeout(save_now, SAVE_DELAY_MILLISECONDS);
}

export function replace_data(data) {
  state.data = data;
  save_now();
}
