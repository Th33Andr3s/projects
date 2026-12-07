// In-memory stand-in for the Supabase client, with no network code at all
// (docs/03-arquitectura.md, section 10.4). A test page import map redirects the
// exact CDN address of the library to this file, so no test can reach the real
// project.
//
// It only implements what the code under test uses, and it imitates by hand
// the parts of the database described in section 4 of the architecture: the
// order date, the query order, the unique start date of chapters and
// book_chapter_list(). Whatever the real database does differently is not
// covered by any test (section 10.14).
//
// The state lives in `globalThis.fake_supabase_state` (see make_state in
// page_driver.js). It is read on every call, never captured, so a test can swap
// it.

const BUCKET_FILE_MESSAGE = "Object not found";
// A one pixel GIF. The path is kept in the fragment so a test can tell which
// photo an image shows.
const PIXEL_IMAGE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
// The database stores dates in the Bogota time zone, five hours behind UTC.
const BOGOTA_OFFSET_MILLISECONDS = -5 * 60 * 60 * 1000;
const CHAPTER_TITLE_MAX_LENGTH = 100;
const PERMISSION_DENIED_CODE = "42501";
const UNIQUE_VIOLATION_CODE = "23505";
const CHECK_VIOLATION_CODE = "23514";
const MISSING_TABLE_CODE = "42P01";
const MULTIPLE_ROWS_CODE = "PGRST116";

function get_state() {
  return globalThis.fake_supabase_state;
}

// Every call leaves a note, so a test can read what was asked and in which
// order, and whether there was a session.
function note(kind, detail) {
  const state = get_state();
  state.notes.push({ kind, ...detail, signed_in: Boolean(state.session) });
}

function permission_denied(what) {
  return {
    code: PERMISSION_DENIED_CODE,
    message: `permission denied for ${what}`,
  };
}

// Takes the first failure the test asked for that matches. A failure with
// `once` is used up when it is taken.
function take_failure(state, matches) {
  const index = state.failures.findIndex(matches);
  if (index === -1) return null;
  const failure = state.failures[index];
  if (failure.once) state.failures.splice(index, 1);
  return failure;
}

// Waits for a request a test is holding back (see hold_requests). A gate is
// used up when it is taken.
async function wait_for_gate(state, matches) {
  const index = state.gates.findIndex(matches);
  if (index === -1) return;
  const [gate] = state.gates.splice(index, 1);
  await gate.promise;
}

// PostgreSQL puts null after every value when ascending, so it goes first when
// descending. Dates are ISO text, which compares in the right order.
function compare_values(first, second) {
  const left = first ?? null;
  const right = second ?? null;
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return left < right ? -1 : 1;
}

// The day a timestamp falls on in Bogota.
function bogota_date(iso_timestamp) {
  const shifted = Date.parse(iso_timestamp) + BOGOTA_OFFSET_MILLISECONDS;
  return new Date(shifted).toISOString().slice(0, 10);
}

// The trigger of book_entries: the order date is the page date or, without
// one, the day it was saved.
function compute_sort_date(row) {
  if (row.entry_date) return row.entry_date;
  return row.created_at ? bogota_date(row.created_at) : null;
}

function pick_columns(row, columns) {
  if (!columns || columns === "*") return { ...row };
  const picked = {};
  for (const name of columns.split(",").map((part) => part.trim())) {
    picked[name] = row[name] ?? null;
  }
  return picked;
}

function abort_error() {
  return {
    name: "AbortError",
    message: "AbortError: The user aborted a request.",
  };
}

// Checks of the tables that the code under test can trip over.
function check_row(state, table, row, own_id) {
  if (table !== "book_chapters") return null;
  const title = String(row.title ?? "").trim();
  if (title.length < 1 || title.length > CHAPTER_TITLE_MAX_LENGTH) {
    return {
      code: CHECK_VIOLATION_CODE,
      message: 'new row violates check constraint "book_chapters_title_check"',
    };
  }
  const repeated = state.tables.book_chapters.some((other) =>
    other.id !== own_id && other.start_date === row.start_date
  );
  if (repeated) {
    return {
      code: UNIQUE_VIOLATION_CODE,
      message:
        'duplicate key value violates unique constraint "book_chapters_start_date_key"',
    };
  }
  return null;
}

class Query {
  constructor(table) {
    this.table = table;
    this.operation = "select";
    this.columns = "*";
    this.options = {};
    this.returning = null;
    this.payload = null;
    this.eq_filters = [];
    this.in_filters = [];
    this.orders = [];
    this.window = null;
    this.is_single = false;
    this.signal = null;
  }

  select(columns = "*", options = {}) {
    if (this.operation === "select") {
      this.columns = columns;
      this.options = options;
    } else {
      this.returning = columns;
    }
    return this;
  }

  insert(payload) {
    this.operation = "insert";
    this.payload = payload;
    return this;
  }

  update(payload) {
    this.operation = "update";
    this.payload = payload;
    return this;
  }

  upsert(payload) {
    this.operation = "upsert";
    this.payload = payload;
    return this;
  }

  delete() {
    this.operation = "delete";
    return this;
  }

  eq(column, value) {
    this.eq_filters.push({ column, value });
    return this;
  }

  in(column, values) {
    this.in_filters.push({ column, values });
    return this;
  }

  order(column, { ascending = true } = {}) {
    this.orders.push({ column, ascending });
    return this;
  }

  range(first, last) {
    this.window = { first, last };
    return this;
  }

  limit(count) {
    this.window = { first: 0, last: count - 1 };
    return this;
  }

  abortSignal(signal) {
    this.signal = signal;
    return this;
  }

  maybeSingle() {
    this.is_single = true;
    return this;
  }

  // A query is awaited like a promise, as in the real library.
  then(resolve, reject) {
    return this.run().then(resolve, reject);
  }

  matches_filters(row) {
    return this.eq_filters.every((filter) =>
      row[filter.column] === filter.value
    ) &&
      this.in_filters.every((filter) =>
        filter.values.includes(row[filter.column])
      );
  }

  async run() {
    const state = get_state();
    note("table", {
      table: this.table,
      operation: this.operation,
      range: this.window ? [this.window.first, this.window.last] : null,
      is_head: Boolean(this.options.head),
      fields: this.payload && !Array.isArray(this.payload)
        ? Object.keys(this.payload)
        : null,
      in_counts: this.in_filters.map((filter) => filter.values.length),
      eq_filters: this.eq_filters.map((filter) => ({ ...filter })),
    });

    await wait_for_gate(
      state,
      (gate) =>
        gate.table === this.table && gate.operation === this.operation &&
        (!gate.when || gate.when(this)),
    );
    const failure = take_failure(
      state,
      (item) =>
        item.table === this.table && item.operation === this.operation &&
        (!item.when || item.when(this)),
    );
    if (failure?.throws) throw failure.throws;
    if (failure) return { data: null, error: failure.error, count: null };

    if (this.signal?.aborted) {
      return { data: null, error: abort_error(), count: null };
    }
    if (!state.session) {
      return {
        data: null,
        error: permission_denied(`table ${this.table}`),
        count: null,
      };
    }
    if (!state.tables[this.table]) {
      return {
        data: null,
        error: {
          code: MISSING_TABLE_CODE,
          message: `relation "public.${this.table}" does not exist`,
        },
        count: null,
      };
    }

    if (this.operation === "insert") return this.run_insert(state);
    if (this.operation === "upsert") return this.run_upsert(state);
    if (this.operation === "update") return this.run_update(state);
    if (this.operation === "delete") return this.run_delete(state);
    return this.run_select(state);
  }

  complete_new_row(state, payload) {
    const row = { ...payload };
    row.id ??= crypto.randomUUID();
    if (this.table === "book_chapters") row.created_at = state.now_iso;
    if (this.table === "book_entries") {
      row.created_at = state.now_iso;
      row.author_id = state.session.user.id;
      row.sort_date = compute_sort_date(row);
    }
    return row;
  }

  run_insert(state) {
    const row = this.complete_new_row(state, this.payload);
    const violation = check_row(state, this.table, row, row.id);
    if (violation) return { data: null, error: violation };
    state.tables[this.table].push(row);
    return { data: null, error: null };
  }

  run_upsert(state) {
    const rows = state.tables[this.table];
    const existing = rows.find((row) => row.id === this.payload.id);
    if (existing) Object.assign(existing, this.payload);
    else rows.push(this.complete_new_row(state, this.payload));
    return { data: null, error: null };
  }

  run_update(state) {
    const matched = state.tables[this.table].filter((row) =>
      this.matches_filters(row)
    );
    for (const row of matched) {
      const changed = { ...row, ...this.payload };
      const violation = check_row(state, this.table, changed, row.id);
      if (violation) return { data: null, error: violation };
    }
    for (const row of matched) {
      Object.assign(row, this.payload);
      if (this.table === "book_entries") row.sort_date = compute_sort_date(row);
    }
    return { data: this.returned_rows(matched), error: null };
  }

  run_delete(state) {
    const rows = state.tables[this.table];
    const matched = rows.filter((row) => this.matches_filters(row));
    state.tables[this.table] = rows.filter((row) => !matched.includes(row));
    return { data: this.returned_rows(matched), error: null };
  }

  returned_rows(rows) {
    if (this.returning === null) return null;
    return rows.map((row) => pick_columns(row, this.returning));
  }

  run_select(state) {
    const matched = state.tables[this.table].filter((row) =>
      this.matches_filters(row)
    );
    const sorted = [...matched].sort((first, second) => {
      for (const { column, ascending } of this.orders) {
        const result = compare_values(first[column], second[column]);
        if (result !== 0) return ascending ? result : -result;
      }
      return 0;
    });
    const count = this.options.count ? sorted.length : null;
    if (this.options.head) return { data: null, error: null, count };

    const windowed = this.window
      ? sorted.slice(this.window.first, this.window.last + 1)
      : sorted;
    const data = windowed.map((row) => pick_columns(row, this.columns));
    if (!this.is_single) return { data, error: null, count };
    if (data.length > 1) {
      return {
        data: null,
        error: {
          code: MULTIPLE_ROWS_CODE,
          message: "JSON object requested, multiple (or no) rows returned",
        },
        count: null,
      };
    }
    return { data: data[0] ?? null, error: null, count: null };
  }
}

// What the SQL function book_chapter_list() returns (section 4).
function list_chapters(state) {
  const chapters = [...state.tables.book_chapters].sort((first, second) =>
    compare_values(first.start_date, second.start_date)
  );
  return chapters.map((chapter, index) => {
    const next_start = chapters[index + 1]?.start_date ?? null;
    const first_offset = state.tables.book_entries.filter((entry) =>
      entry.sort_date < chapter.start_date
    ).length;
    const entry_count = state.tables.book_entries.filter((entry) =>
      entry.sort_date >= chapter.start_date &&
      (next_start === null || entry.sort_date < next_start)
    ).length;
    return {
      id: chapter.id,
      title: chapter.title,
      start_date: chapter.start_date,
      first_offset,
      entry_count,
    };
  });
}

function run_rpc(name) {
  const state = get_state();
  note("rpc", { name });
  const failure = take_failure(state, (item) => item.rpc === name);
  if (failure?.throws) return Promise.reject(failure.throws);
  if (failure) {
    return Promise.resolve({ data: null, error: failure.error });
  }
  if (!state.session) {
    return Promise.resolve({
      data: null,
      error: permission_denied(`function ${name}`),
    });
  }
  if (name !== "book_chapter_list" || !state.tables.book_chapters) {
    return Promise.resolve({
      data: null,
      error: {
        code: MISSING_TABLE_CODE,
        message: `function public.${name}() does not exist`,
      },
    });
  }
  return Promise.resolve({ data: list_chapters(state), error: null });
}

function create_auth() {
  const listeners = new Set();
  const notify = (event) => {
    for (const listener of [...listeners]) {
      listener(event, get_state().session);
    }
  };
  // A test uses this to imitate the session changing in another tab. The
  // client of the test page itself is created before any test sets a state.
  const state_at_creation = get_state();
  if (state_at_creation) state_at_creation.notify_auth = notify;

  const failure_for = (operation) =>
    take_failure(get_state(), (item) => item.auth === operation);

  return {
    getSession() {
      note("auth", { operation: "getSession" });
      const failure = failure_for("getSession");
      if (failure?.throws) return Promise.reject(failure.throws);
      if (failure) return Promise.resolve({ data: null, error: failure.error });
      return Promise.resolve({
        data: { session: get_state().session },
        error: null,
      });
    },
    signInWithPassword({ email, password }) {
      note("auth", { operation: "signInWithPassword" });
      const failure = failure_for("signInWithPassword");
      if (failure?.throws) return Promise.reject(failure.throws);
      if (failure) return Promise.resolve({ error: failure.error });
      const account = get_state().accounts.find((candidate) =>
        candidate.email === email && candidate.password === password
      );
      if (!account) {
        return Promise.resolve({
          error: {
            code: "invalid_credentials",
            message: "Invalid login credentials",
          },
        });
      }
      get_state().session = { user: { id: account.id } };
      notify("SIGNED_IN");
      return Promise.resolve({ error: null });
    },
    signOut(options) {
      note("auth", {
        operation: "signOut",
        scope: options?.scope ?? "global",
      });
      const failure = failure_for("signOut");
      if (failure?.throws) return Promise.reject(failure.throws);
      get_state().session = null;
      notify("SIGNED_OUT");
      return Promise.resolve({ error: null });
    },
    onAuthStateChange(listener) {
      listeners.add(listener);
      // The real library reports the session it already has right away.
      setTimeout(() => listener("INITIAL_SESSION", get_state().session), 0);
      return {
        data: {
          subscription: { unsubscribe: () => listeners.delete(listener) },
        },
      };
    },
  };
}

function create_storage() {
  const failure_for = (operation) =>
    take_failure(get_state(), (item) => item.storage === operation);

  return {
    from(bucket) {
      return {
        upload(path, blob, options) {
          note("storage", {
            operation: "upload",
            bucket,
            path,
            upsert: options?.upsert,
            content_type: options?.contentType,
          });
          const state = get_state();
          const failure = failure_for("upload");
          if (failure?.throws) return Promise.reject(failure.throws);
          if (failure) {
            return Promise.resolve({ data: null, error: failure.error });
          }
          if (!state.session) {
            return Promise.resolve({
              data: null,
              error: permission_denied("storage"),
            });
          }
          if (options?.upsert === false && state.files.has(path)) {
            return Promise.resolve({
              data: null,
              error: { message: "The resource already exists" },
            });
          }
          state.files.set(path, blob);
          return Promise.resolve({ data: { path }, error: null });
        },
        remove(paths) {
          note("storage", { operation: "remove", bucket, path: paths[0] });
          const state = get_state();
          const failure = failure_for("remove");
          if (failure?.throws) return Promise.reject(failure.throws);
          if (failure) {
            return Promise.resolve({ data: null, error: failure.error });
          }
          if (!state.session) {
            return Promise.resolve({
              data: null,
              error: permission_denied("storage"),
            });
          }
          for (const path of paths) state.files.delete(path);
          return Promise.resolve({ data: [], error: null });
        },
        createSignedUrl(path, seconds) {
          note("storage", {
            operation: "createSignedUrl",
            bucket,
            path,
            seconds,
          });
          const state = get_state();
          const failure = failure_for("createSignedUrl");
          if (failure?.throws) return Promise.reject(failure.throws);
          if (failure) {
            return Promise.resolve({ data: null, error: failure.error });
          }
          if (!state.session) {
            return Promise.resolve({
              data: null,
              error: permission_denied("storage"),
            });
          }
          if (!state.files.has(path)) {
            return Promise.resolve({
              data: null,
              error: { message: BUCKET_FILE_MESSAGE },
            });
          }
          return Promise.resolve({
            data: { signedUrl: `${PIXEL_IMAGE}#${encodeURIComponent(path)}` },
            error: null,
          });
        },
      };
    },
  };
}

// The URL and the key arrive here and are dropped: they are not kept, shown or
// sent anywhere.
export function createClient(_url, _key, _options) {
  const state = get_state();
  if (state) state.clients_created += 1;
  return {
    auth: create_auth(),
    from(table) {
      return new Query(table);
    },
    rpc: run_rpc,
    storage: create_storage(),
  };
}
