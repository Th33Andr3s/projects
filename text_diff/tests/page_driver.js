// Helper for the page tests: it opens the real page (../index.html) in an
// iframe and handles it the way a person does. It clicks and types by element
// id, fires the same events and reads what is on screen. This is how
// js/main.js is tested without exporting or moving anything from it
// (docs/03-arquitectura.md, 9.5).
//
// After the page has loaded, the helper replaces a few browser pieces inside
// the iframe (docs/03-arquitectura.md, 9.6): the clipboard, the download link,
// the file field and the storage. The page looks each of them up by name when
// it uses it, so nothing in js/ has to change.

const PAGE_URL = "../index.html";
const LOAD_TIMEOUT_MS = 15000;
const WAIT_TIMEOUT_MS = 10000;
const POLL_MS = 10;
const DEFAULT_FRAME_WIDTH_PX = 900;
const FRAME_HEIGHT_PX = 700;
// The page waits this long after the last key before it compares, and a
// shorter time before it announces something to a screen reader.
const SHORT_TIMER_LIMIT_MS = 200;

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
  const downloads = [];
  const file_picker_clicks = [];
  const timers = [];
  let clipboard_blocked = false;
  // Short timers (typing delay, screen reader announcement) that have been
  // requested and have not run yet.
  const pending_short_timers = new Set();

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
  // test can see which delay the page asked for and run a long one at once.
  const real_set_timeout = win.setTimeout.bind(win);
  const real_clear_timeout = win.clearTimeout.bind(win);
  win.setTimeout = (callback, milliseconds, ...rest) => {
    timers.push({ milliseconds, run: () => callback(...rest) });
    const id = real_set_timeout(() => {
      pending_short_timers.delete(id);
      callback(...rest);
    }, milliseconds);
    if (milliseconds <= SHORT_TIMER_LIMIT_MS) pending_short_timers.add(id);
    return id;
  };
  // A timer the page cancels (the typing pause, when the next key arrives)
  // will never run, so it must not be waited for.
  win.clearTimeout = (id) => {
    pending_short_timers.delete(id);
    real_clear_timeout(id);
  };

  // The page makes a temporary link with a "download" name and clicks it. The
  // click is cancelled and the file it would save is read instead.
  win.HTMLAnchorElement.prototype.click = function () {
    capture_download(this);
  };
  function capture_download(link) {
    if (!link.download) return;
    const entry = { name: link.download, text: "", type: "" };
    entry.ready = win.fetch(link.href)
      .then((response) => {
        entry.type = response.headers.get("content-type") ?? "";
        return response.text();
      })
      .then((text) => {
        entry.text = text;
      });
    downloads.push(entry);
  }

  // A click on a file field would open the system's file picker, which a test
  // cannot use. The click is written down and cancelled.
  const real_input_click = win.HTMLInputElement.prototype.click;
  win.HTMLInputElement.prototype.click = function () {
    if (this.type === "file") {
      file_picker_clicks.push(this.id);
      return;
    }
    real_input_click.call(this);
  };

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
    win,
    doc,
    copied,
    downloads,
    file_picker_clicks,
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
    attribute: (id, name) => element(id).getAttribute(name),
    has_class: (id, class_name) => element(id).classList.contains(class_name),
    focused_id: () => doc.activeElement?.id ?? "",
    selection: (id) => [element(id).selectionStart, element(id).selectionEnd],
    // The text of every element that matches a selector, in page order.
    texts: (selector) =>
      [...doc.querySelectorAll(selector)].map((item) => item.textContent),
    count: (selector) => doc.querySelectorAll(selector).length,
    // The text of the cells of every table row that matches a selector.
    cells: (selector) =>
      [...doc.querySelectorAll(selector)].map((row) =>
        [...row.children].map((cell) => cell.textContent)
      ),
    // The element that has the focus, or null.
    active_element: () => doc.activeElement,
    // Writes in a field as a person typing would. The page answers after a
    // short pause, so this waits until that pause (and any other short timer)
    // has run.
    async type(id, text) {
      element(id).value = text;
      fire(element(id), "input");
      await wait_for(() => pending_short_timers.size === 0, "the typing pause");
    },
    // Writes in a field and returns at once, without waiting for the page.
    type_without_waiting(id, text) {
      element(id).value = text;
      fire(element(id), "input");
    },
    // Waits for every short timer the page asked for.
    async idle() {
      await wait_for(() => pending_short_timers.size === 0, "the short timers");
    },
    // Clicks a checkbox or a button: it toggles and fires "change", like a
    // person.
    async click(id) {
      element(id).click();
      await settle();
    },
    // Clicks an element that has no id (a button made by the page).
    async click_selector(selector) {
      const found = doc.querySelector(selector);
      if (!found) {
        throw new Error(`the page has nothing that matches ${selector}`);
      }
      found.click();
      await settle();
    },
    // Presses a key on an element; the event goes up to the page's listeners.
    async press_key(id, key) {
      element(id).dispatchEvent(
        new win.KeyboardEvent("keydown", { key, bubbles: true }),
      );
      await settle();
    },
    // Gives a file field a file, as the picker would, and fires "change".
    // `content` is a string, or a number of bytes for a file of that size.
    choose_file(id, name, content) {
      const data = typeof content === "number"
        ? new Uint8Array(content).fill(97)
        : content;
      const transfer = new win.DataTransfer();
      transfer.items.add(new win.File([data], name));
      element(id).files = transfer.files;
      fire(element(id), "change");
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
// before the page loads: an object of key -> text. `width` is the width of
// the page in pixels (below 700 the page starts in the unified view).
export async function with_page(
  body,
  stored = {},
  width = DEFAULT_FRAME_WIDTH_PX,
) {
  const saved_storage = save_storage();
  localStorage.clear();
  for (const [key, value] of Object.entries(stored)) {
    localStorage.setItem(key, value);
  }
  const frame = document.createElement("iframe");
  frame.title = "page under test";
  frame.width = String(width);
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
