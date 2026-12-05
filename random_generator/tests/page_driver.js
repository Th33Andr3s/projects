// Helper for the page tests: it opens the real page (../index.html) in an
// iframe and handles it the way a person does. It clicks and types by element
// id, fires the same events and reads what is on screen. This is how
// js/main.js is tested without exporting or moving anything from it
// (docs/03-arquitectura.md, "Pruebas por la página real").
//
// After the page has loaded, the helper replaces a few browser pieces inside
// the iframe (listed in docs/03-arquitectura.md, 3.6): the clipboard, the
// date, the reduced-motion preference, the timers and the storage. The page
// looks each of them up by name when it uses it, so nothing in js/ has to
// change.

const PAGE_URL = "../index.html";
const LOAD_TIMEOUT_MS = 15000;
const WAIT_TIMEOUT_MS = 5000;
const POLL_MS = 10;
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

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

// One macrotask is enough for the click handlers that await the (stubbed)
// clipboard: their continuation is a microtask.
function settle() {
  return sleep(0);
}

function make_page(frame) {
  const win = frame.contentWindow;
  const doc = frame.contentDocument;
  const copied = [];
  const timers = [];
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

  // The real setTimeout still runs; every request is also written down, so a
  // test can see which delay the page asked for.
  const real_set_timeout = win.setTimeout.bind(win);
  win.setTimeout = (callback, milliseconds, ...rest) => {
    timers.push({ milliseconds, run: () => callback(...rest) });
    return real_set_timeout(callback, milliseconds, ...rest);
  };

  // Reduced motion is always fixed: headless Chrome inherits it from Windows.
  // With it the result shows at once; without it the page waits for the roll.
  let reduced_motion = true;
  win.matchMedia = (query) => ({
    matches: reduced_motion && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  });

  function element(id) {
    const found = doc.getElementById(id);
    if (!found) throw new Error(`the page has no element with id "${id}"`);
    return found;
  }

  function fire(target, event_name) {
    target.dispatchEvent(new win.Event(event_name, { bubbles: true }));
  }

  // Polls until `condition` is true.
  async function wait_for(condition, what) {
    const deadline = Date.now() + WAIT_TIMEOUT_MS;
    while (!condition()) {
      if (Date.now() > deadline) {
        throw new Error(`timed out waiting for ${what}`);
      }
      await sleep(POLL_MS);
    }
  }

  return {
    copied,
    timers,
    sleep,
    wait_for,
    block_clipboard() {
      clipboard_blocked = true;
    },
    text: (id) => element(id).textContent,
    value: (id) => element(id).value,
    is_checked: (id) => element(id).checked,
    is_hidden: (id) => element(id).hidden,
    is_disabled: (id) => element(id).disabled,
    is_open: (id) => element(id).open,
    has_class: (id, class_name) => element(id).classList.contains(class_name),
    attribute: (id, name) => element(id).getAttribute(name),
    focused_id: () => doc.activeElement?.id ?? "",
    // The text of every element that matches a selector, in page order.
    texts: (selector) =>
      [...doc.querySelectorAll(selector)].map((item) => item.textContent),
    count: (selector) => doc.querySelectorAll(selector).length,
    // Writes in a field as a person typing would.
    type(id, text) {
      element(id).value = text;
      fire(element(id), "input");
    },
    // Picks an option of a list; the page listens to "change".
    choose(id, value) {
      element(id).value = value;
      fire(element(id), "change");
    },
    // Clicks a checkbox: it toggles and fires "change", like a person.
    async toggle(id) {
      element(id).click();
      await settle();
    },
    async click(id) {
      element(id).click();
      await settle();
    },
    // Presses a key on an element; the event goes up to the page's listeners.
    async press_key(id, key) {
      element(id).dispatchEvent(
        new win.KeyboardEvent("keydown", { key, bubbles: true }),
      );
      await settle();
    },
    // Fixes the time inside the page (the history writes it). The date is
    // built from local numbers (month 1 to 12), so it is the same in any time
    // zone.
    set_now(year, month, day, hour, minute) {
      const RealDate = win.Date;
      const fixed = new RealDate(year, month - 1, day, hour, minute).getTime();
      win.Date = class extends RealDate {
        constructor(...args) {
          super(...(args.length === 0 ? [fixed] : args));
        }
        static now() {
          return fixed;
        }
      };
    },
    // true: the result shows at once; false: the page waits for the roll.
    set_reduced_motion(value) {
      reduced_motion = value;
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
export async function with_page(body, stored = {}) {
  const saved_storage = save_storage();
  localStorage.clear();
  for (const [key, value] of Object.entries(stored)) {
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
