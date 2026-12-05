// Helper for the page tests: it opens the real page (../index.html) in an
// iframe and handles it the way a person does. It clicks and types by element
// id, fires the same events and reads what is on screen. This is how
// js/main.js is tested without exporting or moving anything from it
// (docs/03-arquitectura.md, "Pruebas por la página real").
//
// After the page has loaded, the helper replaces a few browser pieces inside
// the iframe (listed in docs/03-arquitectura.md, 3.6): the date, the
// reduced-motion preference, the timers, the download link, the file field and
// the storage. The page looks each of them up by name when it
// uses it, so nothing in js/ has to change.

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

// One macrotask is enough for the handlers whose continuation is a microtask.
function settle() {
  return sleep(0);
}

function make_page(frame) {
  const win = frame.contentWindow;
  const doc = frame.contentDocument;
  const timers = [];
  const downloads = [];

  // The real setTimeout still runs; every request is also written down, so a
  // test can see which delay the page asked for and run it by hand.
  const real_set_timeout = win.setTimeout.bind(win);
  win.setTimeout = (callback, milliseconds, ...rest) => {
    timers.push({ milliseconds, run: () => callback(...rest) });
    return real_set_timeout(callback, milliseconds, ...rest);
  };

  // Reduced motion is always fixed: headless Chrome inherits it from Windows.
  let reduced_motion = true;
  win.matchMedia = (query) => ({
    matches: reduced_motion && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  });

  // The download link: the file the page creates is kept and the click is
  // cancelled, so the JSON can be read without downloading anything.
  let last_blob = null;
  win.URL.createObjectURL = (blob) => {
    last_blob = blob;
    return "blob:test";
  };
  win.URL.revokeObjectURL = () => {};
  win.HTMLAnchorElement.prototype.click = function () {
    downloads.push({ name: this.download, blob: last_blob });
  };

  function element(id) {
    const found = doc.getElementById(id);
    if (!found) throw new Error(`the page has no element with id "${id}"`);
    return found;
  }

  function fire(target, event_name) {
    target.dispatchEvent(new win.Event(event_name, { bubbles: true }));
  }

  // Polls until `condition` is true; used where the page works with promises
  // that take more than one turn (reading a file, the confirmation dialog).
  async function wait_for(condition, what) {
    const deadline = Date.now() + WAIT_TIMEOUT_MS;
    while (!condition()) {
      if (Date.now() > deadline) {
        throw new Error(`timed out waiting for ${what}`);
      }
      await sleep(POLL_MS);
    }
  }

  // The list item of a task, found by its title.
  function task_item(title) {
    const found = [...doc.querySelectorAll(".task")].find(
      (item) => item.querySelector(".task_title").textContent === title,
    );
    if (!found) throw new Error(`the page has no task titled "${title}"`);
    return found;
  }

  return {
    timers,
    downloads,
    sleep,
    wait_for,
    text: (id) => element(id).textContent,
    value: (id) => element(id).value,
    is_hidden: (id) => element(id).hidden,
    is_disabled: (id) => element(id).disabled,
    is_open: (id) => element(id).open,
    // Opens or folds a <details>. A button inside a folded one cannot take the
    // focus, so a test that looks at the focus opens it first, as a person must.
    set_open(id, value) {
      element(id).open = value;
    },
    has_class: (id, class_name) => element(id).classList.contains(class_name),
    attribute: (id, name) => element(id).getAttribute(name),
    // The id of the element that has the focus.
    focused_id: () => doc.activeElement?.id ?? "",
    // The text of every element that matches a selector, in page order.
    texts: (selector) =>
      [...doc.querySelectorAll(selector)].map((item) => item.textContent),
    count: (selector) => doc.querySelectorAll(selector).length,
    // The "meta" line of a task (date, priority, note).
    meta_of: (title) =>
      [...task_item(title).querySelectorAll(".task_meta span")].map(
        (item) => item.textContent,
      ),
    has_task: (title) =>
      [...doc.querySelectorAll(".task_title")].some(
        (item) => item.textContent === title,
      ),
    is_task_done: (title) => task_item(title).classList.contains("is_done"),
    is_task_fading: (title) => task_item(title).classList.contains("is_fading"),
    is_checkbox_disabled: (title) =>
      task_item(title).querySelector("input").disabled,
    focused_task_title: () => {
      const active = doc.activeElement;
      return active?.classList.contains("task_title") ? active.textContent : "";
    },
    // Writes in a field as a person typing would.
    type(id, text) {
      element(id).value = text;
      fire(element(id), "input");
    },
    // Picks an option of a list.
    choose(id, value) {
      element(id).value = value;
      fire(element(id), "change");
    },
    set_radio(name, value) {
      const radio = doc.querySelector(
        `input[name="${name}"][value="${value}"]`,
      );
      radio.checked = true;
      fire(radio, "change");
    },
    checked_radio: (name) =>
      doc.querySelector(`input[name="${name}"]:checked`).value,
    async click(id) {
      element(id).click();
      await settle();
    },
    // Buttons and checkboxes of a task, found by the title of the task.
    async click_title(title) {
      task_item(title).querySelector(".task_title").click();
      await settle();
    },
    async click_check(title) {
      task_item(title).querySelector("input").click();
      await settle();
    },
    async click_edit(title) {
      task_item(title).querySelectorAll(".icon_button")[0].click();
      await settle();
    },
    async click_delete(title) {
      const buttons = task_item(title).querySelectorAll(".icon_button");
      buttons[buttons.length - 1].click();
      await settle();
    },
    // Sends a form as the Enter key or the submit button would.
    async submit(id) {
      element(id).requestSubmit();
      await settle();
    },
    // Closes a dialog the way the Escape key does: with no button involved.
    async close_dialog(id) {
      // The "close" event arrives in a later task; wait for it, and then for
      // the page to react to it.
      const closed = new Promise((resolve) =>
        element(id).addEventListener("close", resolve, { once: true })
      );
      element(id).close();
      await closed;
      await settle();
    },
    // Fixes "today" inside the page. The page reads the day again when the tab
    // comes back, so the helper fires that notice. The date is built from
    // local numbers (month 1 to 12), so it is the same in any time zone.
    async set_today(year, month, day, hour = 10, minute = 30) {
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
      fire(doc, "visibilitychange");
      await settle();
    },
    // true: the page skips its transitions; false: it waits for them.
    set_reduced_motion(value) {
      reduced_motion = value;
    },
    // Puts a file in a file field and fires the "change" a person's choice
    // would. `content` is a text or a typed array.
    async choose_file(id, content, name = "backup.json") {
      const transfer = new win.DataTransfer();
      transfer.items.add(
        new win.File([content], name, { type: "application/json" }),
      );
      element(id).files = transfer.files;
      fire(element(id), "change");
      await settle();
    },
    // Reads the text of a file the page offered for download.
    read_download: (index) => downloads[index].blob.text(),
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
