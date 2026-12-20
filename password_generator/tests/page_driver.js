// Helper for the page tests: it opens the real page (../index.html) in an
// iframe and handles it the way a person does. It clicks and types by element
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
    allow_clipboard() {
      clipboard_blocked = false;
    },
    text: (id) => element(id).textContent,
    value: (id) => element(id).value,
    is_checked: (id) => element(id).checked,
    is_hidden: (id) => element(id).hidden,
    data: (id, name) => element(id).dataset[name],
    attribute: (id, name) => element(id).getAttribute(name),
    // What the person would have selected (the page selects the password when
    // it cannot copy it).
    selection: () => win.getSelection().toString(),
    // Writes in a field as a person typing would.
    type(id, text) {
      element(id).value = text;
      fire(id, "input");
    },
    // Leaving a field fires "change".
    leave(id) {
      fire(id, "change");
    },
    // Moves the slider; it listens to "input".
    slide(id, value) {
      element(id).value = value;
      fire(id, "input");
    },
    // A click without waiting, for loops that generate many passwords.
    press(id) {
      element(id).click();
    },
    async click(id) {
      element(id).click();
      await settle();
    },
    // Makes crypto.getRandomValues hand out the given numbers, in order, and
    // returns how many are left. It throws when the page asks for more than
    // were given, so a changed algorithm cannot pass by luck.
    feed_random_values(values) {
      let next = 0;
      Object.defineProperty(win.crypto, "getRandomValues", {
        configurable: true,
        value: (buffer) => {
          if (next >= values.length) {
            throw new Error("the page asked for more random numbers");
          }
          buffer[0] = values[next];
          next += 1;
          return buffer;
        },
      });
      return () => values.length - next;
    },
    // The size in pixels an element takes on screen.
    box: (id) => {
      const rect = element(id).getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    },
    // Scales the text like the browser's text size setting does.
    set_text_scale(percent) {
      doc.documentElement.style.fontSize = `${percent}%`;
    },
    // After this, localStorage.setItem throws inside the page.
    block_storage() {
      win.Storage.prototype.setItem = () => {
        throw new Error("the storage is blocked");
      };
    },
  };
}

// Opens the page, gives it to `body` and always closes it afterwards, so a
// failing test leaves nothing behind. `stored` is what localStorage holds
// before the page loads: an object of key -> text.
export async function with_page(
  body,
  stored = {},
  frame_width = FRAME_WIDTH_PX,
) {
  const saved_storage = save_storage();
  localStorage.clear();
  for (const [key, value] of Object.entries(stored)) {
    localStorage.setItem(key, value);
  }
  const frame = document.createElement("iframe");
  frame.title = "page under test";
  frame.width = String(frame_width);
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
