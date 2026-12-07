// Helper that opens the real page in an iframe and drives it by its ids
// (docs/03-arquitectura.md, sections 10.5, 10.6 and 10.8).
//
// It reads ../index.html and, only in memory, adds to it: the import map line
// that sends the Supabase library to tests/fake_supabase.js, a <base> so the
// ./ paths keep pointing at the project folder, and a network wall (a content
// security policy that only lets the local server through) plus a log of what
// was blocked and of the errors the page raised. Nothing in index.html, js/ or
// css/ changes.
//
// It also makes the pieces that depend on the day, the file system or the
// browser storage deterministic inside the iframe (section 10.8). Every iframe
// is new, so nothing passes from one test to the next.
//
// All the data a test uses is invented.

const PAGE_URL = new URL("../index.html", import.meta.url).href;
const PROJECT_BASE_URL = new URL("../", import.meta.url).href;
const FAKE_CLIENT_URL = new URL("./fake_supabase.js", import.meta.url).href;
const PROJECT_ORIGIN = new URL(PROJECT_BASE_URL).origin;
const SUPABASE_LIBRARY_MARK = "@supabase/supabase-js";
const STORAGE_PREFIX = "book_life_";

export const SINGLE_PAGE_SIZE = { width: 500, height: 800 };
export const DOUBLE_PAGE_SIZE = { width: 1000, height: 800 };

const STARTUP_TIMEOUT_MILLISECONDS = 4000;
const WAIT_TIMEOUT_MILLISECONDS = 5000;
const POLL_MILLISECONDS = 10;

export const ANA = {
  id: "user-ana",
  email: "ana@example.test",
  password: "clave-inventada-1",
  display_name: "Ana",
};
export const BETO = {
  id: "user-beto",
  email: "beto@example.test",
  password: "clave-inventada-2",
  display_name: "Beto",
};

// The page is opened with the same pieces every time, so once one open fails
// (for example because the import map no longer matches) the rest fail at once
// instead of waiting for their own timeout.
let startup_failure = "";

const sleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export { sleep };

// The address of the Supabase library is written once, in the import map of
// tests/index.html, and read from there.
function read_supabase_library_url() {
  const map_script = document.querySelector('script[type="importmap"]');
  const imports = JSON.parse(map_script.textContent).imports;
  const keys = Object.keys(imports).filter((key) =>
    key.includes(SUPABASE_LIBRARY_MARK)
  );
  if (keys.length !== 1) {
    throw new Error("tests/index.html must map the Supabase library once");
  }
  return keys[0];
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

// The state the fake Supabase client reads. Two clocks, on purpose: the
// database one (`now_iso`, fixed in UTC) and the one of the page (`clock_ms`,
// built from local parts so the local date is the same in every time zone).
export function make_state(overrides = {}) {
  return {
    notes: [],
    failures: [],
    gates: [],
    files: new Map(),
    clients_created: 0,
    session: null,
    notify_auth: null,
    accounts: [ANA, BETO].map(({ id, email, password }) => ({
      id,
      email,
      password,
    })),
    reduced_motion: true,
    now_iso: "2026-10-14T15:00:00Z",
    clock_ms: new Date(2026, 9, 14, 10, 0, 0).getTime(),
    tables: {
      profiles: [ANA, BETO].map(({ id, display_name }) => ({
        id,
        display_name,
      })),
      book_entries: [],
      book_chapters: [],
      book_settings: [],
    },
    ...overrides,
  };
}

// The state of someone who is already signed in as Ana.
export function make_signed_in_state(overrides = {}) {
  return make_state({ session: { user: { id: ANA.id } }, ...overrides });
}

// The notes of the fake client that are not about the session: what was asked
// of the tables, the functions and the storage.
export function data_calls(state, from_index = 0) {
  return state.notes.slice(from_index).filter((item) => item.kind !== "auth");
}

// The notes as short texts, in order: "book_entries:insert", "storage:upload",
// "rpc:book_chapter_list" or "auth:signOut".
export function labels(state, from_index = 0) {
  return state.notes.slice(from_index).map((item) => {
    if (item.kind === "table") return `${item.table}:${item.operation}`;
    if (item.kind === "rpc") return `rpc:${item.name}`;
    return `${item.kind}:${item.operation}`;
  });
}

// Holds back the requests that match until `release()` is called.
export function hold_requests(state, { table, operation, when }) {
  let release = () => {};
  const promise = new Promise((resolve) => {
    release = resolve;
  });
  state.gates.push({ table, operation, when, promise });
  return { release };
}

export function make_uuid(number) {
  return `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
}

// A page of the book. By default it is dated one day per number from 2025-01-01
// and saved one second apart, so the order is by number.
export function make_entry(number, overrides = {}) {
  const day = new Date(Date.UTC(2025, 0, number)).toISOString().slice(0, 10);
  const created_at = new Date(Date.UTC(2026, 0, 1) + number * 1000)
    .toISOString();
  const row = {
    id: make_uuid(number),
    entry_date: day,
    entry_date_end: null,
    title: `Título ${number}`,
    content: `Texto inventado ${number}.`,
    order_index: number,
    image_path: null,
    author_id: ANA.id,
    created_at,
    ...overrides,
  };
  if (overrides.sort_date === undefined) {
    row.sort_date = row.entry_date ?? row.created_at.slice(0, 10);
  }
  return row;
}

export function make_chapter(number, title, start_date) {
  return {
    id: `c0000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
    title,
    start_date,
    created_at: "2026-01-01T00:00:00.000Z",
  };
}

// An image file drawn in the test. Without `paint` it is a flat blue.
export async function make_image_file(width, height, paint, name = "foto.png") {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (paint) {
    paint(context, width, height);
  } else {
    context.fillStyle = "#336699";
    context.fillRect(0, 0, width, height);
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve));
  return new File([blob], name, { type: "image/png" });
}

export async function read_image_size(blob) {
  const bitmap = await createImageBitmap(blob);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}

// The color of one pixel of an image, as [red, green, blue].
export async function read_pixel(blob, x, y) {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
}

// ---------------------------------------------------------------------------
// What the page shares with the tests: the browser storage
// ---------------------------------------------------------------------------

// The iframe shares localStorage with the test page, and that is also the
// storage of the real book when the project is open on the same address. The
// keys of the project are set aside before a test and put back after it.
function set_aside_project_storage() {
  const kept = [];
  const keys = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    keys.push(localStorage.key(index));
  }
  for (const key of keys) {
    if (!key.startsWith(STORAGE_PREFIX)) continue;
    kept.push([key, localStorage.getItem(key)]);
    localStorage.removeItem(key);
  }
  return kept;
}

function put_back_project_storage(kept) {
  const keys = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    keys.push(localStorage.key(index));
  }
  for (const key of keys) {
    if (key.startsWith(STORAGE_PREFIX)) localStorage.removeItem(key);
  }
  for (const [key, value] of kept) localStorage.setItem(key, value);
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

async function build_page_document(state) {
  const response = await fetch(PAGE_URL, { cache: "no-store" });
  let html = await response.text();

  const map_pattern = /(<script type="importmap">)([\s\S]*?)(<\/script>)/;
  const found = html.match(map_pattern);
  if (!found) throw new Error("the page has no import map");
  const map = JSON.parse(found[2]);
  map.imports[read_supabase_library_url()] = FAKE_CLIENT_URL;
  html = html.replace(
    map_pattern,
    (_all, open, _body, close) => `${open}${JSON.stringify(map)}${close}`,
  );

  // Only the local server is allowed. Everything else is blocked before the
  // browser asks for it, and each block is logged.
  const policy = `default-src ${PROJECT_ORIGIN} blob: data:; ` +
    `script-src ${PROJECT_ORIGIN} 'unsafe-inline'; ` +
    `style-src ${PROJECT_ORIGIN} 'unsafe-inline'`;
  const recorder = "globalThis.fake_supabase_state=" +
    "parent.fake_supabase_next_state;" +
    "globalThis.test_blocked=[];globalThis.test_errors=[];" +
    'document.addEventListener("securitypolicyviolation",' +
    "(event)=>test_blocked.push(event.blockedURI));" +
    'addEventListener("error",(event)=>test_errors.push(String(event.message)));' +
    'addEventListener("unhandledrejection",(event)=>test_errors.push(' +
    "String((event.reason&&event.reason.message)||event.reason)));" +
    // The "reduce motion" setting is the machine's, so by default the page is
    // told the person asked for less motion (state.reduced_motion). A test of
    // the animated path sets it to false. Read on every use, never captured.
    "{const real=globalThis.matchMedia.bind(globalThis);" +
    "globalThis.matchMedia=(query)=>{const list=real(query);" +
    "if(!String(query).includes('prefers-reduced-motion'))return list;" +
    "return new Proxy(list,{get(target,name){" +
    "if(name==='matches')return fake_supabase_state.reduced_motion;" +
    "const value=target[name];" +
    "return typeof value==='function'?value.bind(target):value;}});};}";
  const head = `<base href="${PROJECT_BASE_URL}">` +
    `<meta http-equiv="Content-Security-Policy" content="${policy}">` +
    `<script>${recorder}</` + "script>";
  html = html.replace(/<head>/i, (tag) => tag + head);

  globalThis.fake_supabase_next_state = state;
  return html;
}

// Replaces, inside the iframe, the pieces of the browser that a test needs to
// control (section 10.8).
function install_substitutions(win, state) {
  // Today: the page asks for the date with `new Date()`. Built from local
  // parts, so it is the same day in every time zone.
  const RealDate = win.Date;
  let ticks = 0;
  win.Date = class FixedDate extends RealDate {
    constructor(...parts) {
      super(...(parts.length === 0 ? [state.clock_ms] : parts));
    }

    // Every call gives a different number, so two photos saved in the same
    // test never share a name.
    static now() {
      ticks += 1;
      return state.clock_ms + ticks;
    }
  };

  // Downloads: the file the page builds is kept and the click is cancelled.
  const downloads = [];
  const blobs = new Map();
  const create_object_url = win.URL.createObjectURL.bind(win.URL);
  win.URL.createObjectURL = (object) => {
    const url = create_object_url(object);
    blobs.set(url, object);
    return url;
  };
  win.HTMLAnchorElement.prototype.click = function () {
    downloads.push({
      file_name: this.download,
      blob: blobs.get(this.href),
      notes_before: state.notes.length,
    });
  };
  return downloads;
}

async function wait_until(condition, what, timeout) {
  const deadline = performance.now() + timeout;
  while (!condition()) {
    if (performance.now() > deadline) {
      throw new Error(`timed out waiting for ${what}`);
    }
    await sleep(POLL_MILLISECONDS);
  }
}

export async function open_page(state, options = {}) {
  if (startup_failure) throw new Error(startup_failure);
  const { width, height, seed_storage = {} } = {
    ...SINGLE_PAGE_SIZE,
    ...options,
  };
  const kept_storage = set_aside_project_storage();
  // Values the page finds in the browser storage when it starts, for the tests
  // of what it cleans up. Keys with the project prefix are put away again when
  // the page closes.
  for (const [key, value] of Object.entries(seed_storage)) {
    localStorage.setItem(key, value);
  }

  const frame = document.createElement("iframe");
  frame.title = "página bajo prueba";
  frame.style.width = `${width}px`;
  frame.style.height = `${height}px`;
  frame.style.border = "0";
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    frame.remove();
    put_back_project_storage(kept_storage);
  };

  try {
    const html = await build_page_document(state);
    const loaded = new Promise((resolve) =>
      frame.addEventListener("load", resolve, { once: true })
    );
    frame.srcdoc = html;
    document.body.append(frame);
    await loaded;
  } catch (error) {
    close();
    throw error;
  }

  const win = frame.contentWindow;
  const doc = frame.contentDocument;
  const downloads = install_substitutions(win, state);

  try {
    // The loading screen goes away once the page has checked the session.
    await wait_until(
      () => doc.getElementById("loading_screen")?.hidden === true,
      "the page to start (is the import map redirecting the Supabase library?)",
      STARTUP_TIMEOUT_MILLISECONDS,
    );
  } catch (error) {
    startup_failure = `the page did not start: ${error.message}`;
    close();
    throw new Error(startup_failure);
  }

  const element = (id) => {
    const found = doc.getElementById(id);
    if (!found) throw new Error(`no element with id "${id}"`);
    return found;
  };
  const wait_for = (condition, what) =>
    wait_until(condition, what, WAIT_TIMEOUT_MILLISECONDS);

  return {
    win,
    doc,
    state,
    downloads,
    element,
    wait_for,
    close,
    query: (selector) => doc.querySelector(selector),
    query_all: (selector) => [...doc.querySelectorAll(selector)],
    text: (id) => element(id).textContent,
    visible_screens: () =>
      [...doc.querySelectorAll(".screen:not([hidden])")].map((screen) =>
        screen.id
      ),
    page_errors: () => [...win.test_errors],
    blocked_addresses: () => [...win.test_blocked],

    // Lets pending work of the page finish, for the tests that check that
    // something did NOT happen.
    async settle() {
      await sleep(60);
    },

    type(id, value) {
      const field = element(id);
      field.value = value;
      field.dispatchEvent(new win.Event("input", { bubbles: true }));
      field.dispatchEvent(new win.Event("change", { bubbles: true }));
    },

    submit(form_id) {
      element(form_id).requestSubmit();
    },

    click(target) {
      (typeof target === "string" ? element(target) : target).click();
    },

    // A key pressed on the page, or on a field if its id is given.
    press(key, { target_id = null, ...modifiers } = {}) {
      const target = target_id ? element(target_id) : doc.body;
      target.dispatchEvent(
        new win.KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
          ...modifiers,
        }),
      );
    },

    // A finger (or the mouse) dragged over the open book.
    swipe(distance_x, distance_y = 0, pointer_type = "touch") {
      const book = element("book");
      const make = (type, x, y) =>
        new win.PointerEvent(type, {
          pointerType: pointer_type,
          clientX: x,
          clientY: y,
          bubbles: true,
        });
      book.dispatchEvent(make("pointerdown", 300, 300));
      book.dispatchEvent(
        make("pointerup", 300 + distance_x, 300 + distance_y),
      );
    },

    // Puts a file in a file field and fires `change`, as the picker would.
    choose_file(input_id, file) {
      const input = element(input_id);
      const transfer = new win.DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new win.Event("change", { bubbles: true }));
    },

    async sign_in(account = ANA) {
      this.type("login_email", account.email);
      this.type("login_password", account.password);
      this.submit("login_form");
      await wait_for(
        () => !element("home_screen").hidden,
        "the home screen after signing in",
      );
    },

    // Opens a screen with the button of the screen that is showing.
    async go_to(screen_id) {
      const button = doc.querySelector(
        `.screen:not([hidden]) [data-go_to="${screen_id}"]`,
      );
      if (!button) throw new Error(`no button leads to ${screen_id}`);
      button.click();
      await wait_for(() => !element(screen_id).hidden, screen_id);
    },

    // The confirmation dialog: answers it as a person would.
    async answer_confirmation(confirmed) {
      await wait_for(() => element("confirm_dialog").open, "the dialog");
      const value = confirmed ? "confirm" : "cancel";
      element("confirm_dialog").querySelector(`[value="${value}"]`).click();
    },

    // The session ends in another tab.
    sign_out_elsewhere() {
      state.session = null;
      state.notify_auth("SIGNED_OUT");
    },

    // The browser refuses to write to localStorage (private mode, full).
    fail_local_storage_writes() {
      win.Storage.prototype.setItem = () => {
        throw new win.DOMException("storage is full", "QuotaExceededError");
      };
    },

    // Pastes a corrections file (an object or a text) and presses "Revisar".
    // Waits for the page to show either the problems or the preview.
    async review_corrections(payload) {
      this.type(
        "import_text",
        typeof payload === "string" ? payload : JSON.stringify(payload),
      );
      this.click("import_review");
      await wait_for(
        () =>
          !element("import_error").hidden || !element("import_preview").hidden,
        "the result of the review",
      );
    },

    // The problems the review listed, one text each.
    correction_errors() {
      if (element("import_error").hidden) return [];
      return [...doc.querySelectorAll("#import_error_list li")].map((item) =>
        item.textContent
      );
    },

    async read_download(index) {
      await wait_for(
        () => downloads.length > index,
        `download number ${index + 1}`,
      );
      return JSON.parse(await downloads[index].blob.text());
    },
  };
}

// Opens the page, runs the test body and always closes the page and puts the
// storage back. A page that logged an error fails the test.
export async function with_page(state, body, options = {}) {
  const page = await open_page(state, options);
  try {
    await body(page);
    const errors = page.page_errors();
    if (errors.length > 0) {
      throw new Error(`the page logged errors: ${errors.join(" | ")}`);
    }
  } finally {
    page.close();
  }
}
