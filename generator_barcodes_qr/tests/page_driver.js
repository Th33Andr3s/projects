// Helper for the page tests: it opens the real page (../index.html) in an
// iframe and handles it the way a person does. It clicks and types by element
// id, fires the same events and reads what is on screen. This is how
// js/main.js is tested without exporting or moving anything from it
// (docs/03-arquitectura.md, 9.5).
//
// After the page has loaded, the helper replaces a few browser pieces inside
// the iframe (docs/03-arquitectura.md, 9.6): the clipboard, the download link,
// print and the storage. The page looks each of them up by name when it uses
// it, so nothing in js/ has to change.

const PAGE_URL = "../index.html";
const LOAD_TIMEOUT_MS = 15000;
const WAIT_TIMEOUT_MS = 8000;
const POLL_MS = 10;
const FRAME_WIDTH_PX = 900;
const FRAME_HEIGHT_PX = 700;
// The page waits this long after the last key before it works out the result,
// and this long before it announces something to a screen reader.
const SHORT_TIMER_LIMIT_MS = 150;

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
  const copied_images = [];
  const downloads = [];
  const prints = [];
  const timers = [];
  let clipboard_blocked = false;
  // True only while a click is being dispatched: a write to the clipboard made
  // then was asked for inside the person's touch (Safari requires that).
  let inside_click = false;
  const writes_inside_click = [];
  // Short timers (typing delay, screen reader announcement) that have been
  // requested and have not run yet.
  const pending_short_timers = new Set();

  // element.click() is not a person's gesture, so the real clipboard would
  // refuse it. The page gets a clipboard that records the image it is asked to
  // copy: the type and the bytes of the PNG.
  Object.defineProperty(win.navigator, "clipboard", {
    configurable: true,
    value: {
      write: async (items) => {
        writes_inside_click.push(inside_click);
        if (clipboard_blocked) throw new Error("the clipboard is blocked");
        for (const item of items) {
          for (const type of item.types) {
            const blob = await item.getType(type);
            copied_images.push({
              type,
              blob,
              bytes: new Uint8Array(await blob.arrayBuffer()),
            });
          }
        }
      },
    },
  });

  // print() would open the dialog of the browser. The call is written down
  // with the print mode the page had set when it called.
  win.print = () => {
    prints.push(win.document.body.dataset.print ?? "");
  };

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
    const entry = { name: link.download, text: "", type: "", bytes: null };
    entry.ready = win.fetch(link.href)
      .then(async (response) => {
        entry.type = response.headers.get("content-type") ?? "";
        entry.bytes = new Uint8Array(await response.arrayBuffer());
        entry.text = new TextDecoder().decode(entry.bytes);
      });
    downloads.push(entry);
  }

  function element(id) {
    const found = doc.getElementById(id);
    if (!found) throw new Error(`the page has no element with id "${id}"`);
    return found;
  }

  function fire(target, event_name) {
    target.dispatchEvent(new win.Event(event_name, { bubbles: true }));
  }

  // Polls until `condition` is true. A slow page (the 200 labels of "Varios a
  // la vez") can ask for a longer wait.
  async function wait_for(condition, what, timeout_ms = WAIT_TIMEOUT_MS) {
    const deadline = Date.now() + timeout_ms;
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
    copied_images,
    writes_inside_click,
    downloads,
    prints,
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
    // The element itself, for what the helpers below do not read.
    element,
    // How many elements match a selector, and the text of each.
    count: (selector) => doc.querySelectorAll(selector).length,
    texts: (selector) =>
      [...doc.querySelectorAll(selector)].map((item) => item.textContent),
    focused_id: () => doc.activeElement?.id ?? "",
    // What the browser does when the printing ends.
    after_print() {
      win.dispatchEvent(new win.Event("afterprint"));
    },
    selection: (id) => [element(id).selectionStart, element(id).selectionEnd],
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
    // Picks an option of a list; the page listens to "change".
    async choose(id, value) {
      element(id).value = value;
      fire(element(id), "change");
      await settle();
    },
    // Clicks a checkbox: it toggles and fires "change", like a person.
    async toggle(id) {
      element(id).click();
      await settle();
    },
    async click(id) {
      inside_click = true;
      element(id).click();
      inside_click = false;
      await settle();
    },
    // Presses a key on an element; the event goes up to the page's listeners.
    async press_key(id, key) {
      element(id).dispatchEvent(
        new win.KeyboardEvent("keydown", { key, bubbles: true }),
      );
      await settle();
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
