// Helper for the page tests: it opens the real page (../index.html) in an
// iframe and handles it the way a person does. It clicks and types by element
// id, fires the same events and reads what is on screen. This is how
// js/main.js is tested without exporting or moving anything from it
// (docs/03-arquitectura.md, 9.5).
//
// After the page has loaded, the helper replaces a few browser pieces inside
// the iframe (listed in docs/03-arquitectura.md, 9.6): the date, the timers,
// the download link, the file field and the storage. The page looks each of
// them up by name when it uses it, so nothing in js/ has to change.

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
  const timers = [];
  const downloads = [];

  // The real setTimeout still runs; every request is also written down, so a
  // test can see which delay the page asked for and run it by hand.
  const real_set_timeout = win.setTimeout.bind(win);
  win.setTimeout = (callback, milliseconds, ...rest) => {
    timers.push({ milliseconds, run: () => callback(...rest) });
    return real_set_timeout(callback, milliseconds, ...rest);
  };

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

  function day_button(iso) {
    const found = doc.querySelector(`.day_button[data-date="${iso}"]`);
    if (!found) throw new Error(`the grid has no day ${iso}`);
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
    timers,
    downloads,
    sleep,
    wait_for,
    text: (id) => element(id).textContent,
    value: (id) => element(id).value,
    is_checked: (id) => element(id).checked,
    is_hidden: (id) => element(id).hidden,
    is_disabled: (id) => element(id).disabled,
    is_open: (id) => element(id).open,
    has_class: (id, class_name) => element(id).classList.contains(class_name),
    attribute: (id, name) => element(id).getAttribute(name),
    focused_id: () => doc.activeElement?.id ?? "",
    // The date of the grid day that has the focus, or "" if none has it.
    focused_day: () => doc.activeElement?.dataset?.date ?? "",
    // The text of every element that matches a selector, in page order.
    texts: (selector) =>
      [...doc.querySelectorAll(selector)].map((item) => item.textContent),
    count: (selector) => doc.querySelectorAll(selector).length,
    // One attribute of every element that matches a selector, in page order.
    attributes: (selector, name) =>
      [...doc.querySelectorAll(selector)].map((item) =>
        item.getAttribute(name)
      ),
    // The day of the grid that is reachable with Tab (the selected one).
    selected_day: () =>
      doc.querySelector('.day_button[tabindex="0"]')?.dataset.date ?? "",
    // Every day button of the grid, in order.
    grid_days: () =>
      [...doc.querySelectorAll(".day_button")].map((item) => item.dataset.date),
    day_label: (iso) => day_button(iso).getAttribute("aria-label"),
    day_has_class: (iso, class_name) =>
      day_button(iso).classList.contains(class_name),
    // The marks of a day: the class of each one, in order.
    day_marks: (iso) =>
      [...day_button(iso).querySelectorAll(".day_marks > *")].map((item) =>
        item.className
      ),
    day_marks_text: (iso) =>
      day_button(iso).querySelector(".day_marks")
        .textContent,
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
    // Fills a field that has no "change" handler (a date or a time).
    set_value(id, value) {
      element(id).value = value;
    },
    async click(id) {
      element(id).click();
      await settle();
    },
    async click_day(iso) {
      day_button(iso).click();
      await settle();
    },
    // Picks a color of the event dialog by its value.
    async pick_color(value) {
      doc.querySelector(`input[name="event_color"][value="${value}"]`).click();
      await settle();
    },
    color_checked: () =>
      doc.querySelector('input[name="event_color"]:checked')?.value ?? "",
    // The pencil of an event of the day detail, or the event of Upcoming.
    async click_event(title) {
      const selector = ".icon_button[data-event-id], .upcoming_event";
      // Only the buttons of the panel that is shown count, as for a person.
      const found = [...doc.querySelectorAll(selector)].find((button) =>
        button.getAttribute("aria-label") === `Editar evento: ${title}` &&
        !button.closest("[hidden]")
      );
      if (!found) throw new Error(`no event named "${title}" on the screen`);
      found.click();
      await settle();
    },
    // Presses a key on an element; the event goes up to the page's listeners.
    async press_key(id, key) {
      element(id).dispatchEvent(
        new win.KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
        }),
      );
      await settle();
    },
    // The same on a day of the grid. Returns whether the page took the key
    // (called preventDefault), which is how a browser would not scroll.
    async press_on_day(iso, key) {
      const press = new win.KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
      });
      day_button(iso).dispatchEvent(press);
      await settle();
      return press.defaultPrevented;
    },
    // Closes the event dialog as Escape does, without going through a button.
    async close_dialog_like_escape() {
      element("event_dialog").close();
      await settle();
    },
    // Replaces what happens when an element is clicked from code, so a test
    // can see that the page asked for it (a file picker would block the run).
    stub_click(id, handler) {
      element(id).click = handler;
    },
    // The id of the event whose button has the focus, or "".
    focused_event_id: () => doc.activeElement?.dataset?.eventId ?? "",
    // Makes the page think a new day has come: it replaces Date and fires the
    // visibilitychange the page listens to. The date is built from local
    // numbers (month 1 to 12), so it is the same in any time zone.
    pass_to(year, month, day, hour = 10, minute = 30) {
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
    },
    // Fixes "today" inside the page. The first drawing already happened with
    // the real day, so after passing to the fixed day the helper presses
    // "Hoy" so the selected day is today.
    async set_today(year, month, day, hour = 10, minute = 30) {
      this.pass_to(year, month, day, hour, minute);
      element("month_today").click();
      await settle();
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
