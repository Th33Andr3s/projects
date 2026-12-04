// Screen pieces shared by all the views: creating elements, announcements to
// screen readers, confirmations, file downloads and identifiers. Nothing here
// knows about quotes.

const ANNOUNCE_DELAY_MILLISECONDS = 50;
// It waits a moment before releasing the temporary file, so the browser has
// time to download it
const REVOKE_URL_DELAY_MILLISECONDS = 1000;

export function make_element(tag, class_name, text) {
  const element = document.createElement(tag);
  if (class_name) element.className = class_name;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function by_id(id) {
  return document.getElementById(id);
}

// What is announced to screen readers, with a short pause so it is read again
// even if the text is the same as the previous one
export function announce(message) {
  const live_status = by_id("live_status");
  live_status.textContent = "";
  setTimeout(
    () => (live_status.textContent = message),
    ANNOUNCE_DELAY_MILLISECONDS,
  );
}

// A unique text for each client, product or document. It is not a secret: it
// only has to not repeat.
export function make_id() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(12);
  try {
    globalThis.crypto.getRandomValues(bytes);
  } catch {
    bytes.forEach((
      _,
      index,
    ) => (bytes[index] = Math.floor(Math.random() * 256)));
  }
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function now_iso() {
  return new Date().toISOString();
}

// Dots for the thousands, as in Colombia: 1250 → "1.250"
function format_count(count) {
  return String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function count_text(count, singular, plural) {
  return `${format_count(count)} ${count === 1 ? singular : plural}`;
}

// Asks before an action that cannot be undone. Returns a promise that says
// whether it was accepted. The buttons decide on their own; Escape, which
// closes the dialog without going through them, counts as cancel. The focus
// starts on Cancel: accepting by accident with Enter is what is not wanted.
export function ask_confirmation(message, ok_label) {
  const dialog = by_id("confirm_dialog");
  const ok_button = by_id("confirm_ok_button");
  const cancel_button = by_id("confirm_cancel_button");
  return new Promise((resolve) => {
    const listeners = new AbortController();
    const settle = (accepted) => {
      listeners.abort();
      if (dialog.open) dialog.close();
      resolve(accepted);
    };
    by_id("confirm_text").textContent = message;
    ok_button.textContent = ok_label;
    ok_button.addEventListener("click", () => settle(true), {
      signal: listeners.signal,
    });
    cancel_button.addEventListener("click", () => settle(false), {
      signal: listeners.signal,
    });
    dialog.addEventListener("close", () => settle(false), {
      signal: listeners.signal,
    });
    dialog.showModal();
    cancel_button.focus();
  });
}

// Downloads a text as a file
export function download_file(file_name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file_name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_DELAY_MILLISECONDS);
}

// Moves the focus to a control and leaves it in view
export function focus_field(id) {
  const field = by_id(id);
  if (!field) return;
  field.focus();
  field.scrollIntoView({ block: "center" });
}

// Closes the open three-dot menus other than the given one
export function close_menus(except = null) {
  document.querySelectorAll("details.row_menu[open]").forEach((menu) => {
    if (menu !== except) menu.open = false;
  });
}
