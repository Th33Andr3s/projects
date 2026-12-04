// Helper for the page tests: it opens the real page (../index.html) in an
// iframe and handles it the way a person does. It types in the fields by their
// id, fires the same events and reads what is on screen. This is how
// js/main.js is tested without exporting or moving anything from it
// (docs/03-arquitectura.md, "Pruebas por la página real").

const PAGE_URL = "../index.html";
const LOAD_TIMEOUT_MS = 15000;
const FRAME_WIDTH_PX = 900;
const FRAME_HEIGHT_PX = 700;

// A person's page and the test page share one origin, so they share
// localStorage. What was there before is kept and put back at the end.
function save_storage() {
  const entries = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    entries.push([key, localStorage.getItem(key)]);
  }
  return entries;
}

function restore_storage(entries) {
  localStorage.clear();
  for (const [key, value] of entries) localStorage.setItem(key, value);
}

function wait_for_load(frame) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`the page did not load in ${LOAD_TIMEOUT_MS} ms`)),
      LOAD_TIMEOUT_MS,
    );
    frame.addEventListener("load", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

// One macrotask is enough for the click handlers that await the (stubbed)
// clipboard: their continuation is a microtask.
function settle() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function make_page(frame) {
  const win = frame.contentWindow;
  const doc = frame.contentDocument;
  const copied = [];
  let clipboard_blocked = false;

  // element.click() is not a person's gesture, so the real clipboard would
  // refuse it. The page gets a clipboard that records what it is asked to copy.
  Object.defineProperty(win.navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text) => {
        if (clipboard_blocked) {
          return Promise.reject(new Error("the clipboard is blocked"));
        }
        copied.push(text);
        return Promise.resolve();
      },
    },
  });

  function element(id) {
    const found = doc.getElementById(id);
    if (!found) throw new Error(`the page has no element with id "${id}"`);
    return found;
  }

  function fire(id, event_name) {
    element(id).dispatchEvent(new win.Event(event_name, { bubbles: true }));
  }

  return {
    // What the page sent to the clipboard, in order.
    copied,
    block_clipboard() {
      clipboard_blocked = true;
    },
    text: (id) => element(id).textContent,
    value: (id) => element(id).value,
    attribute: (id, name) => element(id).getAttribute(name),
    has_option: (id, value) =>
      [...element(id).options].some((option) => option.value === value),
    // What the page saved in localStorage under a key.
    stored: (key) => win.localStorage.getItem(key),
    is_hidden: (id) => element(id).hidden,
    is_disabled: (id) => element(id).disabled,
    has_class: (id, class_name) => element(id).classList.contains(class_name),
    // Number of body rows of a table, and the text of one of its cells.
    rows: (table_id) => element(table_id).tBodies[0].rows.length,
    cell: (table_id, row, column) =>
      element(table_id).tBodies[0].rows[row].cells[column].textContent,
    // What the person would have selected (the page selects a number when it
    // cannot copy it).
    selection: () => win.getSelection().toString(),
    // Writes in a field as a person typing would.
    type(id, text) {
      element(id).value = text;
      fire(id, "input");
    },
    // Picks an option of a list. Pages listen to "input" or to "change".
    choose(id, value, event_name = "input") {
      element(id).value = value;
      fire(id, event_name);
    },
    // Presses a key on an element (the tab list listens to "keydown").
    press(id, key) {
      element(id).dispatchEvent(
        new win.KeyboardEvent("keydown", { key, bubbles: true }),
      );
    },
    // Leaving a field fires "change".
    leave(id) {
      fire(id, "change");
    },
    // Opens a <details> found with a CSS selector; its "toggle" event is
    // asynchronous, so the page gets a turn to react.
    async open_details(selector) {
      const details = doc.querySelector(selector);
      if (!details) throw new Error(`the page has nothing for "${selector}"`);
      details.open = true;
      await settle();
    },
    async click(id) {
      element(id).click();
      await settle();
    },
  };
}

// Opens the page, gives it to `body` and always closes it afterwards, so a
// failing test leaves nothing behind.
export async function with_page(body, seed = {}) {
  const saved_storage = save_storage();
  localStorage.clear();
  // What a previous visit left behind, written before the page loads.
  for (const [key, value] of Object.entries(seed)) {
    localStorage.setItem(key, value);
  }
  const frame = document.createElement("iframe");
  frame.title = "page under test";
  frame.width = String(FRAME_WIDTH_PX);
  frame.height = String(FRAME_HEIGHT_PX);
  frame.style.position = "absolute";
  frame.style.left = "-10000px";
  try {
    const loaded = wait_for_load(frame);
    frame.src = PAGE_URL;
    document.body.append(frame);
    await loaded;
    await body(make_page(frame));
  } finally {
    frame.remove();
    restore_storage(saved_storage);
  }
}
