// Tests of the fake Supabase client itself: every other test trusts it, so it
// must order, filter, cut into pieces and fail the way section 4 of the
// architecture says the database does.
//
// Where the expected values come from: all of them are written by hand from
// that section (the order of the three keys, the PostgreSQL rule that null
// sorts last, the trigger that fills `sort_date`, the unique start date of a
// chapter and the SQL of book_chapter_list). The dates and counts of the
// chapter table were counted by hand on the seven pages listed there.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { createClient } from "./fake_supabase.js";
import {
  hold_requests,
  make_chapter,
  make_entry,
  make_signed_in_state,
  make_state,
} from "./page_driver.js";

function use_state(state) {
  globalThis.fake_supabase_state = state;
  return createClient("https://example.test", "clave-falsa", {});
}

function ids_of(rows) {
  return rows.map((row) => row.id);
}

test("falso: sin sesión responde permiso denegado en tablas, función y almacenamiento", async () => {
  const state = make_state();
  const client = use_state(state);
  const table_result = await client.from("book_entries").select("id");
  assert_equal(table_result.error.code, "42501");
  assert_equal(table_result.data, null);
  const rpc_result = await client.rpc("book_chapter_list");
  assert_equal(rpc_result.error.code, "42501");
  const url_result = await client.storage.from("book_images")
    .createSignedUrl("pages/a.jpg", 3600);
  assert_equal(url_result.error.code, "42501");
  const upload_result = await client.storage.from("book_images")
    .upload("pages/a.jpg", new Blob(["x"]), { upsert: false });
  assert_equal(upload_result.error.code, "42501");
  assert_equal(state.files.size, 0);
  assert_true(state.notes.every((item) => item.signed_in === false));
});

test("falso: ordena por varias claves y pone el nulo al final al subir y al principio al bajar", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [
    { id: "b", title: "m", n: 1 },
    { id: "c", title: null, n: 2 },
    { id: "a", title: "m", n: 0 },
    { id: "d", title: "z", n: 5 },
  ];
  const client = use_state(state);
  const ascending = await client.from("book_entries").select("id")
    .order("title", { ascending: true }).order("n", { ascending: true });
  assert_deep_equal(ids_of(ascending.data), ["a", "b", "d", "c"]);
  const descending = await client.from("book_entries").select("id")
    .order("title", { ascending: false }).order("n", { ascending: false });
  assert_deep_equal(ids_of(descending.data), ["c", "d", "b", "a"]);
});

test("falso: el orden del libro es fecha, momento de guardado y order_index", async () => {
  const state = make_signed_in_state();
  // Hand-written order: the 28th first; on the 1st, the one saved at 09:00
  // goes before the two saved at 10:00, and those two go by order_index.
  state.tables.book_entries = [
    make_entry(1, {
      id: "b",
      sort_date: "2025-03-01",
      created_at: "2026-01-01T10:00:00.000Z",
      order_index: 2,
    }),
    make_entry(2, {
      id: "a",
      sort_date: "2025-03-01",
      created_at: "2026-01-01T10:00:00.000Z",
      order_index: 1,
    }),
    make_entry(3, {
      id: "c",
      sort_date: "2025-03-01",
      created_at: "2026-01-01T09:00:00.000Z",
      order_index: 9,
    }),
    make_entry(4, { id: "d", sort_date: "2025-02-28" }),
  ];
  const client = use_state(state);
  const result = await client.from("book_entries").select("id")
    .order("sort_date", { ascending: true })
    .order("created_at", { ascending: true })
    .order("order_index", { ascending: true });
  assert_deep_equal(ids_of(result.data), ["d", "c", "a", "b"]);
});

test("falso: filtra con eq e in, y las dos condiciones a la vez", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [
    { id: "a", author_id: "x" },
    { id: "b", author_id: "y" },
    { id: "c", author_id: "x" },
    { id: "d", author_id: "x" },
  ];
  const client = use_state(state);
  const by_author = await client.from("book_entries").select("id")
    .eq("author_id", "x");
  assert_deep_equal(ids_of(by_author.data), ["a", "c", "d"]);
  const by_ids = await client.from("book_entries").select("id")
    .in("id", ["b", "c", "zzz"]);
  assert_deep_equal(ids_of(by_ids.data), ["b", "c"]);
  const both = await client.from("book_entries").select("id")
    .eq("author_id", "x").in("id", ["b", "c"]);
  assert_deep_equal(ids_of(both.data), ["c"]);
});

test("falso: trocea con range y limit, y cuenta el total aparte", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = Array.from(
    { length: 25 },
    (_, index) => ({ id: `r${String(index + 1).padStart(2, "0")}` }),
  );
  const client = use_state(state);
  const piece = await client.from("book_entries")
    .select("id", { count: "exact" }).order("id").range(10, 14);
  assert_deep_equal(ids_of(piece.data), ["r11", "r12", "r13", "r14", "r15"]);
  assert_equal(piece.count, 25);
  const last_piece = await client.from("book_entries").select("id")
    .order("id").range(20, 29);
  assert_deep_equal(ids_of(last_piece.data), [
    "r21",
    "r22",
    "r23",
    "r24",
    "r25",
  ]);
  const head = await client.from("book_entries")
    .select("id", { count: "exact", head: true });
  assert_equal(head.data, null);
  assert_equal(head.count, 25);
  const limited = await client.from("book_entries").select("id")
    .order("id").limit(3);
  assert_deep_equal(ids_of(limited.data), ["r01", "r02", "r03"]);
  const no_count = await client.from("book_entries").select("id").limit(1);
  assert_equal(no_count.count, null);
});

test("falso: maybeSingle da la fila, nulo si no hay, y error si hay dos", async () => {
  const state = make_signed_in_state();
  state.tables.book_settings = [{ id: 1, cover_names: "Ana y Beto" }];
  state.tables.book_entries = [{ id: "a" }, { id: "b" }];
  const client = use_state(state);
  const one = await client.from("book_settings").select("cover_names")
    .eq("id", 1).maybeSingle();
  assert_deep_equal(one.data, { cover_names: "Ana y Beto" });
  const none = await client.from("book_settings").select("cover_names")
    .eq("id", 2).maybeSingle();
  assert_equal(none.data, null);
  assert_equal(none.error, null);
  const two = await client.from("book_entries").select("id").maybeSingle();
  assert_equal(two.error.code, "PGRST116");
});

test("falso: al insertar una página pone autor, momento y la fecha de orden", async () => {
  const state = make_signed_in_state();
  const client = use_state(state);
  await client.from("book_entries").insert({
    id: "con-fecha",
    entry_date: "2025-01-05",
    content: "x",
    order_index: 1,
  });
  await client.from("book_entries").insert({
    id: "sin-fecha",
    entry_date: null,
    content: "y",
    order_index: 2,
  });
  const [dated, undated] = state.tables.book_entries;
  assert_equal(dated.author_id, "user-ana");
  assert_equal(dated.created_at, "2026-10-14T15:00:00Z");
  assert_equal(dated.sort_date, "2025-01-05");
  // 15:00 UTC is 10:00 in Bogota, the same day.
  assert_equal(undated.sort_date, "2026-10-14");
});

test("falso: el día de guardado se cuenta en hora de Bogotá, cinco horas antes de UTC", async () => {
  // 02:00 UTC is 21:00 of the day before in Bogota; 05:00 UTC is exactly
  // midnight of the same day; 04:59 UTC is still the day before.
  const cases = [
    ["2026-10-14T02:00:00Z", "2026-10-13"],
    ["2026-10-14T04:59:59Z", "2026-10-13"],
    ["2026-10-14T05:00:00Z", "2026-10-14"],
    ["2026-10-14T23:30:00Z", "2026-10-14"],
  ];
  for (const [saved_at, expected] of cases) {
    const state = make_signed_in_state({ now_iso: saved_at });
    const client = use_state(state);
    await client.from("book_entries").insert({ id: "x", content: "x" });
    assert_equal(state.tables.book_entries[0].sort_date, expected, saved_at);
  }
});

test("falso: al cambiar la fecha de una página se recalcula la fecha de orden", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [make_entry(1, { id: "p", entry_date: null })];
  state.tables.book_entries[0].created_at = "2026-10-14T15:00:00Z";
  state.tables.book_entries[0].sort_date = "2026-10-14";
  const client = use_state(state);
  await client.from("book_entries").update({ entry_date: "2024-02-29" })
    .eq("id", "p");
  assert_equal(state.tables.book_entries[0].sort_date, "2024-02-29");
  await client.from("book_entries").update({ entry_date: null })
    .eq("id", "p");
  assert_equal(state.tables.book_entries[0].sort_date, "2026-10-14");
});

test("falso: actualizar y borrar devuelven las filas tocadas, y ninguna si no hay", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [
    { id: "a", title: "uno", content: "x" },
    { id: "b", title: "dos", content: "y" },
  ];
  const client = use_state(state);
  const updated = await client.from("book_entries").update({ title: "UNO" })
    .eq("id", "a").select("id");
  assert_deep_equal(updated.data, [{ id: "a" }]);
  assert_equal(state.tables.book_entries[0].title, "UNO");
  const missing = await client.from("book_entries").update({ title: "x" })
    .eq("id", "zzz").select("id");
  assert_deep_equal(missing.data, []);
  const deleted = await client.from("book_entries").delete().eq("id", "b")
    .select("id");
  assert_deep_equal(deleted.data, [{ id: "b" }]);
  assert_deep_equal(ids_of(state.tables.book_entries), ["a"]);
  const nothing = await client.from("book_entries").delete().eq("id", "b")
    .select("id");
  assert_deep_equal(nothing.data, []);
});

test("falso: upsert crea la fila y después la cambia sin duplicarla", async () => {
  const state = make_signed_in_state();
  const client = use_state(state);
  await client.from("book_settings").upsert({ id: 1, cover_names: "Uno" });
  await client.from("book_settings").upsert({ id: 1, cover_names: "Dos" });
  assert_equal(state.tables.book_settings.length, 1);
  assert_equal(state.tables.book_settings[0].cover_names, "Dos");
});

test("falso: dos capítulos no pueden empezar el mismo día, ni al crear ni al editar", async () => {
  const state = make_signed_in_state();
  const client = use_state(state);
  const first = await client.from("book_chapters")
    .insert({ title: "Uno", start_date: "2025-03-01" });
  assert_equal(first.error, null);
  const repeated = await client.from("book_chapters")
    .insert({ title: "Dos", start_date: "2025-03-01" });
  assert_equal(repeated.error.code, "23505");
  assert_equal(state.tables.book_chapters.length, 1);

  await client.from("book_chapters")
    .insert({ title: "Tres", start_date: "2025-04-01" });
  const [chapter_one, chapter_three] = state.tables.book_chapters;
  const clash = await client.from("book_chapters")
    .update({ start_date: "2025-03-01" }).eq("id", chapter_three.id)
    .select("id");
  assert_equal(clash.error.code, "23505");
  assert_equal(chapter_three.start_date, "2025-04-01");
  const same_date = await client.from("book_chapters")
    .update({ title: "Uno otra vez", start_date: "2025-03-01" })
    .eq("id", chapter_one.id).select("id");
  assert_equal(same_date.error, null);
});

test("falso: el nombre de un capítulo tiene de 1 a 100 letras", async () => {
  const state = make_signed_in_state();
  const client = use_state(state);
  const cases = [
    ["", "23514"],
    ["   ", "23514"],
    ["a", null],
    ["b".repeat(100), null],
    ["c".repeat(101), "23514"],
  ];
  for (const [title, expected_code] of cases) {
    const result = await client.from("book_chapters")
      .insert({
        title,
        start_date: `2025-0${state.tables.book_chapters.length + 1}-01`,
      });
    assert_equal(result.error?.code ?? null, expected_code, `"${title}"`);
  }
  assert_equal(state.tables.book_chapters.length, 2);
});

test("falso: book_chapter_list cuenta a mano dónde empieza cada capítulo y cuántas páginas tiene", async () => {
  const state = make_signed_in_state();
  // Seven pages, counted by hand against the SQL of section 4. One page falls
  // exactly on the start of chapter A and one on the start of chapter C.
  const dates = [
    "2025-02-10",
    "2025-03-01",
    "2025-03-02",
    "2025-03-20",
    "2025-06-01",
    "2025-06-15",
    "2025-08-01",
  ];
  state.tables.book_entries = dates.map((date, index) =>
    make_entry(index + 1, { entry_date: date })
  );
  state.tables.book_chapters = [
    make_chapter(3, "Verano", "2025-06-01"),
    make_chapter(1, "Primavera", "2025-03-01"),
    make_chapter(2, "Sin páginas", "2025-05-01"),
  ];
  const client = use_state(state);
  const result = await client.rpc("book_chapter_list");
  assert_deep_equal(
    result.data.map((chapter) => [
      chapter.title,
      chapter.first_offset,
      chapter.entry_count,
    ]),
    [["Primavera", 1, 3], ["Sin páginas", 4, 0], ["Verano", 4, 3]],
  );
});

test("falso: la tabla de capítulos que falta da el error de tabla inexistente", async () => {
  const state = make_signed_in_state();
  delete state.tables.book_chapters;
  const client = use_state(state);
  const table_result = await client.from("book_chapters").select("id");
  assert_equal(table_result.error.code, "42P01");
  const rpc_result = await client.rpc("book_chapter_list");
  assert_equal(rpc_result.error.code, "42P01");
});

test("falso: las fotos solo tienen enlace si el archivo existe, y no se sube dos veces el mismo", async () => {
  const state = make_signed_in_state();
  const client = use_state(state);
  const bucket = client.storage.from("book_images");
  const before = await bucket.createSignedUrl("pages/a.jpg", 3600);
  assert_equal(before.error.message, "Object not found");
  const first = await bucket.upload("pages/a.jpg", new Blob(["1"]), {
    upsert: false,
  });
  assert_equal(first.error, null);
  const again = await bucket.upload("pages/a.jpg", new Blob(["2"]), {
    upsert: false,
  });
  assert_true(Boolean(again.error), "a second upload must fail");
  const link = await bucket.createSignedUrl("pages/a.jpg", 3600);
  assert_true(link.data.signedUrl.startsWith("data:image/gif;base64,"));
  assert_true(link.data.signedUrl.endsWith("#pages%2Fa.jpg"));
  await bucket.remove(["pages/a.jpg"]);
  assert_equal(state.files.size, 0);
  const note = state.notes.find((item) => item.operation === "upload");
  assert_equal(note.bucket, "book_images");
  assert_equal(note.upsert, false);
});

test("falso: un fallo pedido se usa una vez si es «once», y solo donde corresponde", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [{ id: "a" }];
  state.failures.push({
    table: "book_entries",
    operation: "select",
    error: { code: "XX000", message: "boom" },
    once: true,
  });
  state.failures.push({
    table: "profiles",
    operation: "insert",
    error: { code: "XX001", message: "other" },
  });
  const client = use_state(state);
  const first = await client.from("book_entries").select("id");
  assert_equal(first.error.code, "XX000");
  const second = await client.from("book_entries").select("id");
  assert_equal(second.error, null);
  const profiles = await client.from("profiles").select("id");
  assert_equal(profiles.error, null);
  assert_equal(state.failures.length, 1);
});

test("falso: un pedido retenido espera, y uno cancelado mientras espera termina como cancelado", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [{ id: "a" }];
  const hold = hold_requests(state, {
    table: "book_entries",
    operation: "select",
  });
  const client = use_state(state);
  const controller = new AbortController();
  let finished = false;
  const request = client.from("book_entries").select("id")
    .abortSignal(controller.signal).then((result) => {
      finished = true;
      return result;
    });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert_equal(finished, false);
  controller.abort();
  hold.release();
  const result = await request;
  assert_equal(result.error.name, "AbortError");
  assert_equal(result.data, null);
});

test("falso: anota cada llamada con la tabla, la operación y si había sesión", async () => {
  const state = make_signed_in_state();
  const client = use_state(state);
  await client.from("book_entries").select("id").range(0, 9);
  await client.from("book_entries").update({ title: "x" }).eq("id", "q");
  await client.rpc("book_chapter_list");
  const notes = state.notes.map((item) => [item.kind, item.table ?? item.name]);
  assert_deep_equal(notes, [
    ["table", "book_entries"],
    ["table", "book_entries"],
    ["rpc", "book_chapter_list"],
  ]);
  assert_deep_equal(state.notes[0].range, [0, 9]);
  assert_deep_equal(state.notes[1].fields, ["title"]);
  assert_deep_equal(state.notes[1].eq_filters, [{ column: "id", value: "q" }]);
});

test("falso: entrar y salir cambian la sesión y avisan a quien escucha", async () => {
  const state = make_state();
  const client = use_state(state);
  const events = [];
  client.auth.onAuthStateChange((event) => events.push(event));
  const wrong = await client.auth.signInWithPassword({
    email: "ana@example.test",
    password: "otra",
  });
  assert_equal(wrong.error.code, "invalid_credentials");
  assert_equal(state.session, null);
  const right = await client.auth.signInWithPassword({
    email: "ana@example.test",
    password: "clave-inventada-1",
  });
  assert_equal(right.error, null);
  assert_equal(state.session.user.id, "user-ana");
  await client.auth.signOut();
  assert_equal(state.session, null);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert_deep_equal(events, ["SIGNED_IN", "SIGNED_OUT", "INITIAL_SESSION"]);
});

test("falso: la dirección y la clave que recibe se descartan: no quedan en las notas ni en el cliente", async () => {
  const state = make_signed_in_state();
  globalThis.fake_supabase_state = state;
  const client = createClient(
    "https://proyecto-inventado.example.test",
    "clave-inventada-xyz",
    { auth: { storageKey: "x" } },
  );
  await client.from("book_entries").select("id");
  await client.auth.getSession();
  const everything = JSON.stringify([state.notes, Object.keys(client)]);
  assert_true(!everything.includes("proyecto-inventado"));
  assert_true(!everything.includes("clave-inventada-xyz"));
  assert_equal(state.clients_created, 1);
});
