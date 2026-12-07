// Helper for the page tests: it opens the real page (../index.html) in an
// iframe and drives it by its ids, the way a person does (docs/03-arquitectura.md,
// 30.5, 30.6 and 30.8).
//
// It reads ../index.html and, only in memory, adds to it: a <base>, so the ./
// paths keep pointing at the project folder; a network wall (a content security
// policy that only lets the local server through) with a log of what was
// blocked, of the errors and of the console warnings; and the substitutions of
// 30.8, installed by a script placed first in the head so they are in place
// before the page starts. Nothing in index.html, js/ or css/ changes.
//
// The test moves the frames by hand: the page asks for a frame with
// requestAnimationFrame and the helper decides when it comes and what time the
// page sees. So the simulated time moves only as much as a test says and does
// not depend on the machine.
//
// Every iframe is new, so nothing passes from one test to the next. All the
// data a test uses is invented.

const PAGE_URL = new URL("../index.html", import.meta.url).href;
const PROJECT_BASE_URL = new URL("../", import.meta.url).href;
const PROJECT_ORIGIN = new URL(PROJECT_BASE_URL).origin;
const STORAGE_PREFIX = "warehouse_dashboard_";

export const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;

const FRAME_SIZE = { width: 1000, height: 800 };
// The local server sometimes refuses one of the 45 files of the page when many
// connections open at once (the page then does not start), so a start gets
// more tries, with a short wait between them.
const STARTUP_TIMEOUT_MILLISECONDS = 8000;
const FETCH_ATTEMPTS = 5;
const FETCH_RETRY_MILLISECONDS = 200;
const STARTUP_ATTEMPTS = 3;
const STARTUP_RETRY_MILLISECONDS = 300;
const WAIT_TIMEOUT_MILLISECONDS = 5000;
const POLL_MILLISECONDS = 10;
// How much time one frame lasts for the page. 50 ms at 100x makes 80 steps,
// which is the most the page runs in a frame.
export const FRAME_MILLISECONDS = 50;

// The seed the page takes from the browser, and "today" for the page (built
// from local parts, so it is the same day in every time zone).
export const PAGE_SEED = 20261007;
export const PAGE_TODAY_MS = new Date(2026, 9, 14, 10, 0, 0).getTime();

export const sleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

// Once one open fails, the rest fail at once instead of waiting for their own
// timeout.
let startup_failure = "";

// ---------------------------------------------------------------------------
// Substitutions (30.8). This function is written as a text into the head of
// the page, so it runs inside the iframe, before the page. It must not use
// anything of this file.
// ---------------------------------------------------------------------------
function install_substitutions(options) {
  const probe = {
    blocked: [],
    errors: [],
    script_failures: [],
    console_calls: [],
    math_random_calls: 0,
    frames: new Map(),
    next_frame_id: 1,
    now: 0,
    blobs: new Map(),
    downloads: [],
    reduced_motion: options.reduced_motion,
  };
  globalThis.test_probe = probe;

  document.addEventListener(
    "securitypolicyviolation",
    (event) => probe.blocked.push(event.blockedURI),
  );
  addEventListener(
    "error",
    (event) => probe.errors.push(String(event.message)),
  );
  // A script of the page that did not load (the page would not start).
  addEventListener("error", (event) => {
    if (event.target && event.target.tagName === "SCRIPT") {
      probe.script_failures.push(event.target.src);
    }
  }, true);
  addEventListener(
    "unhandledrejection",
    (event) =>
      probe.errors.push(
        String((event.reason && event.reason.message) || event.reason),
      ),
  );
  for (const level of ["error", "warn"]) {
    const original = console[level].bind(console);
    console[level] = (...parts) => {
      probe.console_calls.push(`${level}: ${parts.map(String).join(" ")}`);
      original(...parts);
    };
  }

  // Frames and time: the test decides when a frame comes.
  globalThis.requestAnimationFrame = (callback) => {
    const id = probe.next_frame_id;
    probe.next_frame_id += 1;
    probe.frames.set(id, callback);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    probe.frames.delete(id);
  };
  Object.defineProperty(performance, "now", {
    configurable: true,
    value: () => probe.now,
  });

  // The seed of the run, as the browser would give it.
  Object.defineProperty(crypto, "getRandomValues", {
    configurable: true,
    value: (array) => {
      array[0] = options.seed;
      return array;
    },
  });

  // Today.
  const RealDate = Date;
  globalThis.Date = class FixedDate extends RealDate {
    constructor(...parts) {
      super(...(parts.length === 0 ? [options.today_ms] : parts));
    }

    static now() {
      return options.today_ms;
    }
  };

  // "Reduce motion": by default the page is told the person asked for less
  // motion. Read on every use, so a test can change it.
  const real_match_media = globalThis.matchMedia.bind(globalThis);
  globalThis.matchMedia = (query) => {
    const list = real_match_media(query);
    if (!String(query).includes("prefers-reduced-motion")) return list;
    return new Proxy(list, {
      get(target, name) {
        if (name === "matches") return probe.reduced_motion;
        const value = target[name];
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };

  // Math.random is counted: the page must never use it. It still answers, so
  // that a call is a finding and not a crash.
  const real_random = Math.random;
  Math.random = () => {
    probe.math_random_calls += 1;
    return real_random();
  };

  // Downloads: the file the page builds is kept and the click is cancelled.
  const create_object_url = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (object) => {
    const url = create_object_url(object);
    probe.blobs.set(url, object);
    return url;
  };
  HTMLAnchorElement.prototype.click = function () {
    probe.downloads.push({
      file_name: this.download,
      blob: probe.blobs.get(this.href),
    });
  };

  // A browser that refuses to read or to write what the page remembers.
  if (options.storage_fails === "read" || options.storage_fails === "both") {
    Storage.prototype.getItem = () => {
      throw new DOMException("the storage is blocked", "SecurityError");
    };
  }
  if (options.storage_fails === "write" || options.storage_fails === "both") {
    Storage.prototype.setItem = () => {
      throw new DOMException("the storage is full", "QuotaExceededError");
    };
  }

  // A browser without WebGL.
  if (options.no_webgl) {
    const real_get_context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (
        type === "webgl" || type === "webgl2" || type === "experimental-webgl"
      ) return null;
      return real_get_context.call(this, type, ...rest);
    };
  }
}

// ---------------------------------------------------------------------------
// The storage the page shares with the tests
// ---------------------------------------------------------------------------

// The iframe shares localStorage with the test page, and that is also the
// storage of the real simulator when the project is open on the same address.
// The keys of the project are set aside before a test and put back after it.
function project_keys() {
  const keys = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key.startsWith(STORAGE_PREFIX)) keys.push(key);
  }
  return keys;
}

function set_aside_project_storage() {
  const kept = project_keys().map((key) => [key, localStorage.getItem(key)]);
  for (const [key] of kept) localStorage.removeItem(key);
  return kept;
}

function put_back_project_storage(kept) {
  for (const key of project_keys()) localStorage.removeItem(key);
  for (const [key, value] of kept) localStorage.setItem(key, value);
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

// The page does not change during a run, so it is fetched once. The local
// server sometimes drops a connection when many requests arrive together: the
// fetch is tried again a few times before giving up.
let fetched_page_html = null;

async function fetch_page_html() {
  if (fetched_page_html !== null) return fetched_page_html;
  let last_error = null;
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(PAGE_URL, { cache: "no-store" });
      fetched_page_html = await response.text();
      return fetched_page_html;
    } catch (error) {
      last_error = error;
      await sleep(FETCH_RETRY_MILLISECONDS * attempt);
    }
  }
  throw last_error;
}

async function build_page_document(options) {
  let html = await fetch_page_html();
  const original_html = html;

  // Only the local server is allowed. Everything else is blocked before the
  // browser asks for it, and each block is logged.
  const policy = `default-src ${PROJECT_ORIGIN} blob: data:; ` +
    `script-src ${PROJECT_ORIGIN} 'unsafe-inline'; ` +
    `style-src ${PROJECT_ORIGIN} 'unsafe-inline'`;
  const head = `<base href="${PROJECT_BASE_URL}">` +
    `<meta http-equiv="Content-Security-Policy" content="${policy}">` +
    `<script>(${install_substitutions.toString()})(${
      JSON.stringify(options)
    })</` + "script>";
  html = html.replace(/<head>/i, (tag) => tag + head);
  return { html, original_html };
}

// The addresses that index.html loads from the Internet: the libraries. The
// network wall must block these and nothing else.
export function library_addresses(original_html) {
  return [...original_html.matchAll(/https:\/\/[^"'\s<>]+/g)].map((found) =>
    found[0]
  );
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

// Opens the page. Options:
//  - seed: the seed of the run, as the browser would give it.
//  - reduced_motion: what the page is told about "reduce motion".
//  - no_webgl: the browser has no WebGL.
//  - storage: what the page finds saved when it starts, by key.
//  - storage_fails: "read", "write" or "both".
export async function open_page(options = {}) {
  if (startup_failure) throw new Error(startup_failure);
  const settings = {
    seed: PAGE_SEED,
    today_ms: PAGE_TODAY_MS,
    reduced_motion: true,
    no_webgl: false,
    storage: {},
    storage_fails: null,
    ...options,
  };
  const kept_storage = set_aside_project_storage();
  for (const [key, value] of Object.entries(settings.storage)) {
    localStorage.setItem(key, value);
  }

  let closed = false;
  let frame = null;
  const close = () => {
    if (closed) return;
    closed = true;
    if (frame) frame.remove();
    put_back_project_storage(kept_storage);
  };

  let original_html = "";
  let started = false;
  let last_error = "";
  for (let attempt = 1; attempt <= STARTUP_ATTEMPTS && !started; attempt += 1) {
    if (frame) frame.remove();
    frame = document.createElement("iframe");
    frame.title = "página bajo prueba";
    frame.style.width = `${FRAME_SIZE.width}px`;
    frame.style.height = `${FRAME_SIZE.height}px`;
    frame.style.border = "0";
    try {
      const built = await build_page_document({
        seed: settings.seed,
        today_ms: settings.today_ms,
        reduced_motion: settings.reduced_motion,
        no_webgl: settings.no_webgl,
        storage_fails: settings.storage_fails,
      });
      original_html = built.original_html;
      const loaded = new Promise((resolve) =>
        frame.addEventListener("load", resolve, { once: true })
      );
      frame.srcdoc = built.html;
      document.body.append(frame);
      await loaded;
      // The loop starts as soon as the scripts of the page ran: it asks for
      // its first frame. If a script did not load, there is no point in waiting.
      const probe_now = frame.contentWindow.test_probe;
      await wait_until(
        () => probe_now.frames.size > 0 || probe_now.script_failures.length > 0,
        "the page to ask for its first frame (did its scripts load?)",
        STARTUP_TIMEOUT_MILLISECONDS,
      );
      if (probe_now.frames.size === 0) {
        throw new Error(
          `a script of the page did not load: ${
            probe_now.script_failures.join(", ")
          }`,
        );
      }
      started = true;
    } catch (error) {
      last_error = error.message;
      await sleep(STARTUP_RETRY_MILLISECONDS * attempt);
    }
  }
  if (!started) {
    startup_failure =
      `the page did not start after ${STARTUP_ATTEMPTS} tries: ${last_error}`;
    close();
    throw new Error(startup_failure);
  }

  const win = frame.contentWindow;
  const doc = frame.contentDocument;
  const probe = win.test_probe;

  const element = (id) => {
    const found = doc.getElementById(id);
    if (!found) throw new Error(`the page has no element with id "${id}"`);
    return found;
  };
  const wait_for = (condition, what) =>
    wait_until(condition, what, WAIT_TIMEOUT_MILLISECONDS);

  const page = {
    frame,
    win,
    doc,
    probe,
    element,
    wait_for,
    close,
    original_html,
    query: (selector) => doc.querySelector(selector),
    query_all: (selector) => [...doc.querySelectorAll(selector)],
    text: (id) => element(id).textContent.trim(),
    is_hidden: (id) => element(id).hidden,
    page_errors: () => [...probe.errors],
    console_calls: () => [...probe.console_calls],
    blocked_addresses: () => [...probe.blocked],
    math_random_calls: () => probe.math_random_calls,
    downloads: () => probe.downloads,

    // The page reloads itself when the person applies a new catalog. This
    // waits for the new page, which has its own document and its own probe.
    async next_load() {
      await new Promise((resolve) =>
        frame.addEventListener("load", resolve, { once: true })
      );
      await wait_until(
        () =>
          frame.contentWindow.test_probe &&
          frame.contentWindow.test_probe.frames.size > 0,
        "the reloaded page to ask for its first frame",
        STARTUP_TIMEOUT_MILLISECONDS,
      );
      return {
        doc: frame.contentDocument,
        probe: frame.contentWindow.test_probe,
      };
    },

    // Lets pending work of the page finish (the loading of Three.js fails in a
    // later turn of the event loop).
    async settle() {
      await sleep(60);
    },

    // The page gets `count` frames, `milliseconds` apart.
    advance_frames(count, milliseconds = FRAME_MILLISECONDS) {
      for (let index = 0; index < count; index += 1) {
        probe.now += milliseconds;
        const callbacks = [...probe.frames.values()];
        probe.frames.clear();
        callbacks.forEach((callback) => callback(probe.now));
      }
    },

    // The page runs `seconds` of its own time (real seconds for it, which at
    // 1x are four simulated ones).
    advance_seconds(seconds) {
      this.advance_frames(Math.round((seconds * 1000) / FRAME_MILLISECONDS));
    },

    // The sections below the warehouse only refresh while they are on screen,
    // so a test that reads them scrolls down first, as a person does.
    show_sections() {
      win.scrollTo(0, win.innerHeight * 2);
      win.dispatchEvent(new win.Event("scroll"));
    },

    // The text of an indicator of the "Indicadores" section, by its label.
    kpi(label) {
      const term = [...doc.querySelectorAll("#kpis_body dt")].find((
        candidate,
      ) => candidate.textContent.trim() === label);
      if (!term) throw new Error(`the page has no indicator "${label}"`);
      return term.nextElementSibling.textContent.trim();
    },

    click(target) {
      (typeof target === "string" ? element(target) : target).click();
    },

    // Moves a slider or writes in a field, the way a person does.
    // `target` is an id or the element itself.
    type(target, value, event_name = "input") {
      const field = typeof target === "string" ? element(target) : target;
      field.value = String(value);
      field.dispatchEvent(new win.Event(event_name, { bubbles: true }));
    },

    press(key, options_of_key = {}) {
      doc.body.dispatchEvent(
        new win.KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
          ...options_of_key,
        }),
      );
    },

    // The file the page made in its download number `index`: its name, its text
    // and whether it starts with the mark that makes Excel read the accents.
    async read_download(index) {
      await wait_for(
        () => probe.downloads.length > index,
        `download number ${index + 1}`,
      );
      const { file_name, blob } = probe.downloads[index];
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const has_bom = bytes[0] === 0xef && bytes[1] === 0xbb &&
        bytes[2] === 0xbf;
      const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
      return {
        file_name,
        text: has_bom ? text.slice(1) : text,
        has_bom,
        type: blob.type,
      };
    },

    // What the page saved in the browser, parsed, or null.
    saved_settings() {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw === null ? null : JSON.parse(raw);
    },
  };
  return page;
}

// Opens the page, runs the test body and always closes the page and puts the
// storage back. A page that logged an error fails the test.
export async function with_page(options, body) {
  const page = await open_page(options);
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
