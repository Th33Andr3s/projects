// Tests of the "Páginas y respaldo" screen, through the real page
// (js/pages.js, js/cover.js and js/images.js) against the fake Supabase client.
//
// Where the expected values come from: the rules of docs/03-arquitectura.md
// (section 5.1, formats; section 10, tests), written by hand and not read back
// from the code: 10 pages per sheet of the list, newest first; a text of more
// than 300 characters is clamped; the download goes in chunks of 200 pages,
// oldest first, in the version 3 format; the corrections file is checked whole
// (all or nothing) and a copy of the pages that will change is downloaded before
// anything is written; a photo goes up before the cover is saved and the old one
// goes away only after. The texts are the ones the person reads.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  data_calls,
  hold_requests,
  labels,
  make_chapter,
  make_entry,
  make_image_file,
  make_signed_in_state,
  make_uuid,
  sleep,
  with_page,
} from "./page_driver.js";

const GENERIC_FAILURE = "Algo salió mal. Inténtalo de nuevo en un momento.";
const OFFLINE_FAILURE =
  "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";
const MISSING_SETUP =
  "Falta crear la portada en Supabase. Ejecuta el SQL de la tabla book_settings, en docs/03-arquitectura.md, y vuelve a intentar.";
const BACKUP_NOTE =
  "Antes de aplicar se descargará una copia de seguridad de las páginas que cambiarán.";

function make_state_with_entries(count, overrides = {}) {
  const state = make_signed_in_state(overrides);
  state.tables.book_entries = Array.from(
    { length: count },
    (_, index) => make_entry(index + 1),
  );
  return state;
}

// Opens the screen and waits until the list and the cover panel have loaded, so
// the notes a test reads start from a quiet page.
async function open_pages_screen(state, body, options) {
  await with_page(state, async (page) => {
    await page.go_to("pages_screen");
    await page.wait_for(
      () => page.text("pages_summary").startsWith("Páginas del libro ("),
      "the list",
    );
    await page.wait_for(
      () => page.element("cover_names").value !== "",
      "the cover panel",
    );
    await body(page);
  }, options);
}

const titles = (page) =>
  page.query_all("#pages_list .list_item_title").map((item) =>
    item.textContent
  );

const item_button = (page, action, number) =>
  page.query(
    `#pages_list [data-action="${action}"][data-item_id="${
      make_uuid(number)
    }"]`,
  );

const pager_button = (page, which, direction) =>
  page.query_all("#pages_screen .pager")[which].querySelector(
    `[data-pager="${direction}"]`,
  );

const book_selects = (state, from_index) =>
  data_calls(state, from_index).filter((item) =>
    item.table === "book_entries" && item.operation === "select"
  );

// ---------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------

test("lista: con 10 páginas no hay paginación y sale solo una petición de 10", async () => {
  const state = make_state_with_entries(10);
  await open_pages_screen(state, (page) => {
    assert_equal(page.text("pages_summary"), "Páginas del libro (10)");
    assert_equal(page.query_all("#pages_list .list_item").length, 10);
    for (const pager of page.query_all("#pages_screen .pager")) {
      assert_equal(pager.hidden, true);
    }
    const selects = book_selects(state, 0);
    assert_deep_equal(selects.map((item) => item.range), [[0, 9]]);
  });
});

test("lista: con 11 páginas aparece la paginación, con 10 y 1 páginas por hoja", async () => {
  await open_pages_screen(make_state_with_entries(11), async (page) => {
    assert_equal(page.text("pages_summary"), "Páginas del libro (11)");
    assert_equal(page.query_all("#pages_list .list_item").length, 10);
    for (const pager of page.query_all("#pages_screen .pager")) {
      assert_equal(pager.hidden, false);
      assert_equal(
        pager.querySelector(".pager_text").textContent,
        "Página 1 de 2 · 1 a 10 de 11",
      );
      assert_equal(pager.querySelector('[data-pager="prev"]').disabled, true);
      assert_equal(pager.querySelector('[data-pager="next"]').disabled, false);
    }
    page.click(pager_button(page, 1, "next"));
    await page.wait_for(
      () => page.query_all("#pages_list .list_item").length === 1,
      "the second sheet",
    );
    for (const pager of page.query_all("#pages_screen .pager")) {
      assert_equal(
        pager.querySelector(".pager_text").textContent,
        "Página 2 de 2 · 11 a 11 de 11",
      );
      assert_equal(pager.querySelector('[data-pager="prev"]').disabled, false);
      assert_equal(pager.querySelector('[data-pager="next"]').disabled, true);
    }
    assert_equal(page.doc.activeElement.id, "pages_summary");
  });
});

test("lista: pide cada hoja por su rango y vuelve atrás con Anterior", async () => {
  const state = make_state_with_entries(21);
  await open_pages_screen(state, async (page) => {
    const mark = state.notes.length;
    page.click(pager_button(page, 0, "next"));
    await page.wait_for(
      () => page.text("pages_status") === "" && titles(page)[0] === "Título 11",
      "sheet 2",
    );
    page.click(pager_button(page, 0, "next"));
    await page.wait_for(
      () => titles(page)[0] === "Título 1",
      "sheet 3",
    );
    page.click(pager_button(page, 0, "prev"));
    await page.wait_for(() => titles(page)[0] === "Título 11", "sheet 2 again");
    assert_deep_equal(
      book_selects(state, mark).map((item) => item.range),
      [[10, 19], [20, 29], [10, 19]],
    );
  });
});

test("lista: dos clics seguidos en Siguiente suman dos hojas", async () => {
  await open_pages_screen(make_state_with_entries(21), async (page) => {
    const next = pager_button(page, 0, "next");
    page.click(next);
    page.click(next);
    await page.wait_for(
      () =>
        page.query(".pager_text").textContent ===
          "Página 3 de 3 · 21 a 21 de 21",
      "the third sheet",
    );
    assert_deep_equal(titles(page), ["Título 1"]);
  });
});

test("lista: las más nuevas primero, y una sin fecha se ordena por el día en que se guardó", async () => {
  const state = make_state_with_entries(3);
  state.tables.book_entries.push(
    make_entry(4, {
      entry_date: null,
      created_at: "2026-10-14T03:00:00.000Z",
      sort_date: "2026-10-13",
    }),
  );
  await open_pages_screen(state, (page) => {
    assert_deep_equal(titles(page), [
      "Título 4",
      "Título 3",
      "Título 2",
      "Título 1",
    ]);
    assert_equal(page.query(".list_item_date").textContent, "Sin fecha");
  });
});

test("lista: un libro vacío lo dice y no muestra paginación", async () => {
  await open_pages_screen(make_state_with_entries(0), (page) => {
    assert_equal(page.text("pages_summary"), "Páginas del libro (0)");
    assert_equal(
      page.text("pages_status"),
      "El libro aún no tiene páginas. Escribe la primera desde “Escribir en el libro”.",
    );
    assert_equal(page.query_all("#pages_list .list_item").length, 0);
  });
});

test("lista: cada página muestra su autor por el nombre, y sin nombres sigue funcionando", async () => {
  const state = make_state_with_entries(2);
  state.tables.book_entries[1].author_id = "user-beto";
  await open_pages_screen(state, (page) => {
    assert_deep_equal(
      page.query_all(".list_item_author").map((item) => item.textContent),
      ["Beto", "Ana"],
    );
  });

  const failing = make_state_with_entries(2);
  failing.failures.push({
    table: "profiles",
    operation: "select",
    error: { message: "boom" },
  });
  await with_page(failing, async (page) => {
    await page.go_to("pages_screen");
    await page.wait_for(
      () => page.text("pages_summary") === "Páginas del libro (2)",
      "the list without names",
    );
    assert_equal(page.query_all(".list_item_author").length, 0);
    assert_equal(page.query_all("#pages_list .list_item").length, 2);
  });
});

test("lista: un texto de 300 caracteres se ve completo y uno de 301 se recorta con su botón", async () => {
  const state = make_state_with_entries(0);
  state.tables.book_entries = [
    make_entry(1, { content: "a".repeat(300) }),
    make_entry(2, { content: "b".repeat(301) }),
  ];
  await open_pages_screen(state, (page) => {
    const [long_item, short_item] = page.query_all("#pages_list .list_item");
    assert_equal(
      short_item.querySelector('[data-action="toggle"]'),
      null,
    );
    assert_equal(
      short_item.querySelector(".list_item_content").classList.contains(
        "is_clamped",
      ),
      false,
    );
    const toggle = long_item.querySelector('[data-action="toggle"]');
    assert_equal(
      long_item.querySelector(".list_item_content").classList.contains(
        "is_clamped",
      ),
      true,
    );
    assert_equal(toggle.getAttribute("aria-expanded"), "false");
    assert_equal(toggle.textContent.trim(), "Leer completo");

    page.click(toggle);
    assert_equal(
      long_item.querySelector(".list_item_content").classList.contains(
        "is_clamped",
      ),
      false,
    );
    assert_equal(toggle.getAttribute("aria-expanded"), "true");
    assert_equal(toggle.textContent.trim(), "Mostrar menos");
    page.click(toggle);
    assert_equal(toggle.getAttribute("aria-expanded"), "false");
    assert_equal(toggle.textContent.trim(), "Leer completo");
  });
});

test("lista: la miniatura sale con la foto, y se oculta si el archivo no existe", async () => {
  const state = make_state_with_entries(0);
  state.tables.book_entries = [
    make_entry(1, { image_path: "pages/falta.jpg" }),
    make_entry(2, { image_path: "pages/existe.jpg" }),
  ];
  state.files.set("pages/existe.jpg", new Blob(["foto"]));
  await open_pages_screen(state, async (page) => {
    const [with_file, without_file] = page.query_all(".list_item_photo");
    await page.wait_for(
      () => with_file.src.endsWith("#pages%2Fexiste.jpg"),
      "the thumbnail",
    );
    await page.wait_for(() => without_file.hidden, "the hidden thumbnail");
    assert_equal(with_file.hidden, false);
  });
});

test("lista: si la carga falla muestra el aviso y Reintentar la recupera", async () => {
  const state = make_state_with_entries(3);
  state.failures.push({
    table: "book_entries",
    operation: "select",
    error: { message: "Failed to fetch" },
    once: true,
  });
  await with_page(state, async (page) => {
    await page.go_to("pages_screen");
    await page.wait_for(
      () => page.text("pages_status") === OFFLINE_FAILURE,
      "the failure notice",
    );
    assert_equal(page.element("pages_retry").hidden, false);
    assert_equal(page.query_all("#pages_list .list_item").length, 0);

    page.click("pages_retry");
    await page.wait_for(
      () => page.query_all("#pages_list .list_item").length === 3,
      "the list after retrying",
    );
    assert_equal(page.element("pages_retry").hidden, true);
    assert_equal(page.text("pages_status"), "");
  });
});

test("lista: un fallo en una hoja no pierde la cuenta de la hoja que se ve", async () => {
  const state = make_state_with_entries(21);
  await open_pages_screen(state, async (page) => {
    state.failures.push({
      table: "book_entries",
      operation: "select",
      error: { message: GENERIC_FAILURE },
      once: true,
    });
    page.click(pager_button(page, 0, "next"));
    await page.wait_for(
      () => !page.element("pages_retry").hidden,
      "the retry button",
    );
    // The sheet still on screen is the first one: the next click asks for 2.
    const mark = state.notes.length;
    page.click(pager_button(page, 0, "next"));
    await page.wait_for(() => titles(page)[0] === "Título 11", "sheet 2");
    assert_deep_equal(
      book_selects(state, mark).map((item) => item.range),
      [[10, 19]],
    );
  });
});

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------

test("borrar: pide confirmar con el texto de la página y no toca nada si se cancela", async () => {
  const state = make_state_with_entries(3);
  await open_pages_screen(state, async (page) => {
    const mark = state.notes.length;
    page.click(item_button(page, "delete", 2));
    await page.answer_confirmation(false);
    await page.settle();
    assert_equal(page.text("confirm_title"), "¿Borrar esta página?");
    assert_equal(
      page.text("confirm_text"),
      "“Título 2” saldrá del libro para siempre.",
    );
    assert_equal(page.text("confirm_dialog").includes("Sí, borrar"), true);
    assert_deep_equal(labels(state, mark), []);
    assert_equal(page.query_all("#pages_list .list_item").length, 3);
    assert_equal(page.doc.activeElement, item_button(page, "delete", 2));
  });
});

test("borrar: sin título muestra el texto, completo hasta 90 caracteres y con ... desde 91", async () => {
  const state = make_state_with_entries(0);
  state.tables.book_entries = [
    make_entry(1, { title: null, content: "c".repeat(90) }),
    make_entry(2, { title: null, content: "d".repeat(91) }),
  ];
  await open_pages_screen(state, async (page) => {
    page.click(item_button(page, "delete", 1));
    await page.answer_confirmation(false);
    assert_equal(
      page.text("confirm_text"),
      `“${"c".repeat(90)}” saldrá del libro para siempre.`,
    );
    await page.settle();
    page.click(item_button(page, "delete", 2));
    await page.answer_confirmation(false);
    assert_equal(
      page.text("confirm_text"),
      `“${"d".repeat(90)}...” saldrá del libro para siempre.`,
    );
  });
});

test("borrar: confirmado, primero borra la página, después la foto, y recarga la lista", async () => {
  const state = make_state_with_entries(3);
  state.tables.book_entries[1].image_path = "pages/dos.jpg";
  state.files.set("pages/dos.jpg", new Blob(["foto"]));
  await open_pages_screen(state, async (page) => {
    // The thumbnail request of the page that has a photo goes first.
    await page.wait_for(
      () => labels(state, 0).includes("storage:createSignedUrl"),
      "the thumbnail request",
    );
    const mark = state.notes.length;
    page.click(item_button(page, "delete", 2));
    await page.answer_confirmation(true);
    assert_equal(
      page.text("confirm_text"),
      "“Título 2” saldrá del libro para siempre, junto con su foto.",
    );
    await page.wait_for(
      () => page.text("pages_status") === "Página eliminada.",
      "the notice",
    );
    assert_deep_equal(labels(state, mark), [
      "book_entries:delete",
      "storage:remove",
      "book_entries:select",
    ]);
    const [delete_note, remove_note] = data_calls(state, mark);
    assert_deep_equal(delete_note.eq_filters, [
      { column: "id", value: make_uuid(2) },
    ]);
    assert_equal(remove_note.path, "pages/dos.jpg");
    assert_equal(state.files.has("pages/dos.jpg"), false);
    assert_equal(page.text("pages_summary"), "Páginas del libro (2)");
    assert_deep_equal(titles(page), ["Título 3", "Título 1"]);
    assert_equal(page.doc.activeElement.id, "pages_summary");
  });
});

test("borrar: si la base falla, la página sigue, la foto no se toca y se avisa", async () => {
  const state = make_state_with_entries(2);
  state.tables.book_entries[0].image_path = "pages/uno.jpg";
  state.files.set("pages/uno.jpg", new Blob(["foto"]));
  await open_pages_screen(state, async (page) => {
    await page.wait_for(
      () => labels(state, 0).includes("storage:createSignedUrl"),
      "the thumbnail request",
    );
    state.failures.push({
      table: "book_entries",
      operation: "delete",
      error: { message: "boom" },
      once: true,
    });
    const mark = state.notes.length;
    page.click(item_button(page, "delete", 1));
    await page.answer_confirmation(true);
    await page.wait_for(
      () => page.text("pages_status") === GENERIC_FAILURE,
      "the failure notice",
    );
    assert_deep_equal(labels(state, mark), ["book_entries:delete"]);
    assert_equal(state.files.has("pages/uno.jpg"), true);
    assert_equal(state.tables.book_entries.length, 2);
    assert_equal(page.query_all("#pages_list .list_item").length, 2);
  });
});

test("borrar: una página que ya no existe lo dice y no borra la foto", async () => {
  const state = make_state_with_entries(2);
  state.tables.book_entries[0].image_path = "pages/uno.jpg";
  state.files.set("pages/uno.jpg", new Blob(["foto"]));
  await open_pages_screen(state, async (page) => {
    await page.wait_for(
      () => labels(state, 0).includes("storage:createSignedUrl"),
      "the thumbnail request",
    );
    // Someone else deleted it after the list was drawn.
    state.tables.book_entries = state.tables.book_entries.slice(1);
    const mark = state.notes.length;
    page.click(item_button(page, "delete", 1));
    await page.answer_confirmation(true);
    await page.wait_for(
      () => page.text("pages_status") === "Esa página ya no existe.",
      "the notice",
    );
    assert_deep_equal(labels(state, mark), ["book_entries:delete"]);
    assert_equal(state.files.has("pages/uno.jpg"), true);
  });
});

test("borrar: la única página de la última hoja vuelve a la hoja anterior, sin paginación", async () => {
  const state = make_state_with_entries(11);
  await open_pages_screen(state, async (page) => {
    page.click(pager_button(page, 1, "next"));
    await page.wait_for(
      () => titles(page).length === 1 && titles(page)[0] === "Título 1",
      "the second sheet",
    );
    const mark = state.notes.length;
    page.click(item_button(page, "delete", 1));
    await page.answer_confirmation(true);
    await page.wait_for(
      () => page.text("pages_status") === "Página eliminada.",
      "the notice",
    );
    assert_deep_equal(
      book_selects(state, mark).map((item) => item.range),
      [[10, 19], [0, 9]],
    );
    assert_equal(page.text("pages_summary"), "Páginas del libro (10)");
    assert_equal(page.query_all("#pages_list .list_item").length, 10);
    assert_equal(titles(page)[0], "Título 11");
    for (const pager of page.query_all("#pages_screen .pager")) {
      assert_equal(pager.hidden, true);
    }
  });
});

// ---------------------------------------------------------------------------
// Download the book (format version 3)
// ---------------------------------------------------------------------------

test("descargar: el archivo trae formato, versión 3, perfiles, capítulos, portada y las páginas de la más vieja a la más nueva", async () => {
  const state = make_state_with_entries(3);
  state.tables.book_entries[1].image_path = "pages/dos.jpg";
  state.tables.book_entries[2].author_id = "user-beto";
  state.tables.book_chapters = [
    make_chapter(1, "Primer capítulo", "2025-01-02"),
  ];
  state.tables.book_settings = [{
    id: 1,
    cover_names: "Nosotros",
    cover_photo_path: "cover/c.jpg",
  }];
  await open_pages_screen(state, async (page) => {
    page.click("export_book");
    const file = await page.read_download(0);
    assert_equal(
      page.downloads[0].file_name,
      "libro_de_vida_2026-10-14.json",
    );
    assert_equal(typeof file.exported_at, "string");
    assert_true(!Number.isNaN(Date.parse(file.exported_at)), "exported_at");
    assert_deep_equal({ ...file, exported_at: "x" }, {
      format: "book_life_export",
      version: 3,
      scope: "all",
      exported_at: "x",
      profiles: [
        { id: "user-ana", display_name: "Ana" },
        { id: "user-beto", display_name: "Beto" },
      ],
      cover: { names: "Nosotros", photo_path: "cover/c.jpg" },
      chapters: [{
        id: make_chapter(1, "", "").id,
        title: "Primer capítulo",
        start_date: "2025-01-02",
      }],
      entries: [1, 2, 3].map((number) => {
        const row = state.tables.book_entries[number - 1];
        return {
          id: make_uuid(number),
          entry_date: row.entry_date,
          entry_date_end: null,
          title: `Título ${number}`,
          content: `Texto inventado ${number}.`,
          author_name: number === 3 ? "Beto" : "Ana",
          image_path: number === 2 ? "pages/dos.jpg" : null,
          order_index: number,
          created_at: row.created_at,
        };
      }),
    });
    await page.wait_for(
      () => page.text("pages_status") === "Libro descargado: 3 páginas.",
      "the notice",
    );
  });
});

test("descargar: sin portada guardada ni capítulos, la portada sale con valores vacíos", async () => {
  const state = make_state_with_entries(1);
  await open_pages_screen(state, async (page) => {
    page.click("export_book");
    const file = await page.read_download(0);
    assert_deep_equal(file.cover, { names: null, photo_path: null });
    assert_deep_equal(file.chapters, []);
    await page.wait_for(
      () => page.text("pages_status") === "Libro descargado: 1 página.",
      "the singular notice",
    );
  });
});

test("descargar: si los capítulos no se pueden leer, la descarga sale igual con la lista vacía", async () => {
  const state = make_state_with_entries(2);
  state.tables.book_chapters = [make_chapter(1, "Uno", "2025-01-01")];
  state.failures.push({
    table: "book_chapters",
    operation: "select",
    error: { message: "boom" },
    once: true,
  });
  await open_pages_screen(state, async (page) => {
    page.click("export_book");
    const file = await page.read_download(0);
    assert_deep_equal(file.chapters, []);
    assert_equal(file.entries.length, 2);
  });
});

test("descargar: con 200 páginas hace una sola petición de 200", async () => {
  const state = make_state_with_entries(200);
  await open_pages_screen(state, async (page) => {
    const mark = state.notes.length;
    page.click("export_book");
    const file = await page.read_download(0);
    assert_equal(file.entries.length, 200);
    assert_deep_equal(
      book_selects(state, mark).map((item) => item.range),
      [[0, 199]],
    );
  });
});

test("descargar: con 201 páginas hace dos peticiones, la segunda desde la 200", async () => {
  const state = make_state_with_entries(201);
  await open_pages_screen(state, async (page) => {
    const mark = state.notes.length;
    page.click("export_book");
    const file = await page.read_download(0);
    assert_equal(file.entries.length, 201);
    assert_equal(file.entries[0].id, make_uuid(1));
    assert_equal(file.entries[200].id, make_uuid(201));
    assert_deep_equal(
      book_selects(state, mark).map((item) => item.range),
      [[0, 199], [200, 399]],
    );
    await page.wait_for(
      () => page.text("pages_status") === "Libro descargado: 201 páginas.",
      "the notice",
    );
  });
});

test("descargar: sin páginas baja un archivo con la lista vacía", async () => {
  const state = make_state_with_entries(0);
  await open_pages_screen(state, async (page) => {
    page.click("export_book");
    const file = await page.read_download(0);
    assert_deep_equal(file.entries, []);
    await page.wait_for(
      () => page.text("pages_status") === "Libro descargado: 0 páginas.",
      "the notice",
    );
  });
});

test("descargar: mientras prepara, el botón queda bloqueado y avisa; si un trozo falla no baja nada", async () => {
  const state = make_state_with_entries(201);
  await open_pages_screen(state, async (page) => {
    const gate = hold_requests(state, {
      table: "book_entries",
      operation: "select",
      when: (query) => query.window?.last === 199,
    });
    page.click("export_book");
    await page.wait_for(
      () => page.element("export_book").disabled,
      "the disabled button",
    );
    assert_equal(page.text("pages_status"), "Preparando la descarga...");
    state.failures.push({
      table: "book_entries",
      operation: "select",
      when: (query) => query.window?.first === 200,
      error: { message: "boom" },
      once: true,
    });
    gate.release();
    await page.wait_for(
      () => page.text("pages_status") === GENERIC_FAILURE,
      "the failure notice",
    );
    assert_equal(page.element("export_book").disabled, false);
    await page.settle();
    assert_equal(page.downloads.length, 0);
  });
});

// ---------------------------------------------------------------------------
// Apply corrections: validation (the whole file or nothing)
// ---------------------------------------------------------------------------

const corrections = (entries, overrides = {}) => ({
  format: "book_life_corrections",
  version: 1,
  entries,
  ...overrides,
});

const VALIDATION_CASES = [
  {
    name: "un texto que no es JSON",
    payload: "{esto no es json",
    errors: [
      "El texto no es un JSON válido. Revisa que esté completo y sin partes cortadas.",
    ],
  },
  {
    name: "un JSON sin el formato",
    payload: [],
    errors: [
      'Falta "format": "book_life_corrections". Este archivo no parece ser de correcciones.',
    ],
  },
  {
    name: "el formato de la descarga en lugar del de correcciones",
    payload: corrections([], { format: "book_life_export" }),
    errors: [
      'Falta "format": "book_life_corrections". Este archivo no parece ser de correcciones.',
    ],
  },
  {
    name: "una versión que no es la 1",
    payload: corrections([{ id: make_uuid(1), content: "x" }], { version: 2 }),
    errors: ["La versión del formato debe ser 1."],
  },
  {
    name: "una lista de páginas vacía",
    payload: corrections([]),
    errors: ['Falta la lista "entries" o está vacía.'],
  },
  {
    name: "una lista de páginas que no es una lista",
    payload: corrections("x"),
    errors: ['Falta la lista "entries" o está vacía.'],
  },
  {
    name: "un renglón que no es un objeto",
    payload: corrections([5]),
    errors: ["Corrección 1: no es un objeto válido."],
  },
  {
    name: "un renglón sin id",
    payload: corrections([{ content: "x" }]),
    errors: ['Corrección 1: falta "id" o no es válido.'],
  },
  {
    name: "un id que no tiene forma de UUID",
    payload: corrections([{ id: "123", content: "x" }]),
    errors: ['Corrección 1: falta "id" o no es válido.'],
  },
  {
    name: "un id que no existe en el libro",
    payload: corrections([{ id: make_uuid(99), content: "x" }]),
    errors: ["Corrección 1: esa página no existe en el libro."],
  },
  {
    name: "la misma página dos veces",
    payload: corrections([
      { id: make_uuid(1), content: "uno" },
      { id: make_uuid(1), content: "dos" },
    ]),
    errors: ["Corrección 2: la página aparece repetida en el archivo."],
  },
  {
    name: "un texto vacío",
    payload: corrections([{ id: make_uuid(1), content: "   " }]),
    errors: ['Corrección 1: "content" no puede estar vacío.'],
  },
  {
    name: "un texto que no es texto",
    payload: corrections([{ id: make_uuid(1), content: 5 }]),
    errors: ['Corrección 1: "content" no puede estar vacío.'],
  },
  {
    name: "un título que no es texto",
    payload: corrections([{ id: make_uuid(1), title: 5 }]),
    errors: ['Corrección 1: "title" debe ser texto.'],
  },
  {
    name: "una fecha que no existe (31 de febrero)",
    payload: corrections([{ id: make_uuid(1), entry_date: "2025-02-31" }]),
    errors: [
      'Corrección 1: "entry_date" debe ser una fecha real AAAA-MM-DD, o null.',
    ],
  },
  {
    name: "el 29 de febrero de un año que no es bisiesto",
    payload: corrections([{ id: make_uuid(1), entry_date: "2025-02-29" }]),
    errors: [
      'Corrección 1: "entry_date" debe ser una fecha real AAAA-MM-DD, o null.',
    ],
  },
  {
    name: "una fecha con otro formato",
    payload: corrections([{ id: make_uuid(1), entry_date: "2025-2-1" }]),
    errors: [
      'Corrección 1: "entry_date" debe ser una fecha real AAAA-MM-DD, o null.',
    ],
  },
  {
    name: "una fecha que es un número",
    payload: corrections([{ id: make_uuid(1), entry_date: 20250101 }]),
    errors: [
      'Corrección 1: "entry_date" debe ser una fecha real AAAA-MM-DD, o null.',
    ],
  },
  {
    name: "una fecha final con formato malo",
    payload: corrections([{ id: make_uuid(1), entry_date_end: "mañana" }]),
    errors: [
      'Corrección 1: "entry_date_end" debe ser una fecha real AAAA-MM-DD, o null.',
    ],
  },
  {
    name: "una fecha final anterior a la inicial",
    payload: corrections([{ id: make_uuid(1), entry_date_end: "2024-12-31" }]),
    errors: [
      'Corrección 1: "entry_date_end" no puede ser anterior a "entry_date".',
    ],
  },
  {
    name: "una fecha final sin fecha inicial",
    payload: corrections([{
      id: make_uuid(2),
      entry_date: null,
      entry_date_end: "2025-03-01",
    }]),
    errors: [
      'Corrección 1: una página con "entry_date_end" necesita también "entry_date".',
    ],
  },
  {
    name: "varios problemas en la misma corrección",
    payload: corrections([{ id: make_uuid(99), content: "", title: 5 }]),
    errors: [
      'Corrección 1: esa página no existe en el libro; "content" no puede estar vacío; "title" debe ser texto.',
    ],
  },
  {
    name: "una corrección buena y otra mala: no se aplica ninguna",
    payload: corrections([
      { id: make_uuid(1), content: "bien" },
      { id: make_uuid(2), content: "" },
    ]),
    errors: ['Corrección 2: "content" no puede estar vacío.'],
  },
];

for (const { name, payload, errors } of VALIDATION_CASES) {
  test(`correcciones: rechaza ${name}`, async () => {
    const state = make_state_with_entries(3);
    await open_pages_screen(state, async (page) => {
      const mark = state.notes.length;
      await page.review_corrections(payload);
      assert_deep_equal(page.correction_errors(), errors);
      assert_equal(page.element("import_preview").hidden, true);
      assert_equal(
        labels(state, mark).some((label) => label.endsWith(":update")),
        false,
      );
      assert_equal(page.downloads.length, 0);
    });
  });
}

test("correcciones: sin archivo ni texto pide uno y no llama a la base", async () => {
  const state = make_state_with_entries(1);
  await open_pages_screen(state, (page) => {
    const mark = state.notes.length;
    page.click("import_review");
    assert_deep_equal(page.correction_errors(), [
      "Elige un archivo o pega el JSON antes de revisar.",
    ]);
    assert_deep_equal(labels(state, mark), []);
  });
});

test("correcciones: un texto que no es JSON no pide páginas a la base", async () => {
  const state = make_state_with_entries(1);
  await open_pages_screen(state, async (page) => {
    const mark = state.notes.length;
    await page.review_corrections("no es json");
    assert_deep_equal(labels(state, mark), ["profiles:select"]);
  });
});

test("correcciones: solo pide las páginas que el archivo menciona", async () => {
  const state = make_state_with_entries(5);
  await open_pages_screen(state, async (page) => {
    const mark = state.notes.length;
    await page.review_corrections(corrections([
      { id: make_uuid(2), content: "nuevo" },
      { id: make_uuid(4), content: "nuevo" },
    ]));
    const lookups = data_calls(state, mark).filter((item) =>
      item.table === "book_entries"
    );
    assert_equal(lookups.length, 1);
    assert_deep_equal(lookups[0].in_counts, [2]);
    assert_deep_equal(lookups[0].range, null);
  });
});

test("correcciones: si la base falla al revisar, lo avisa y no muestra resumen", async () => {
  const state = make_state_with_entries(2);
  await open_pages_screen(state, async (page) => {
    state.failures.push({
      table: "book_entries",
      operation: "select",
      error: { message: "boom" },
      once: true,
    });
    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "x" }]),
    );
    assert_deep_equal(page.correction_errors(), [GENERIC_FAILURE]);
    assert_equal(page.element("import_review").disabled, false);
  });
});

test("correcciones: muestra hasta 8 problemas, y con 9 agrega cuántos más hay", async () => {
  const state = make_state_with_entries(1);
  const missing = (count) =>
    corrections(
      Array.from({ length: count }, (_, index) => ({
        id: make_uuid(100 + index),
        content: "x",
      })),
    );
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(missing(8));
    assert_equal(page.correction_errors().length, 8);
    assert_equal(
      page.correction_errors().some((text) => text.startsWith("Y ")),
      false,
    );
    await page.review_corrections(missing(9));
    const shown = page.correction_errors();
    assert_equal(shown.length, 9);
    assert_equal(shown[7], "Corrección 8: esa página no existe en el libro.");
    assert_true(shown[8].startsWith("Y 1 "), `the last line is ${shown[8]}`);
  });
});

test("correcciones: un archivo elegido se usa en lugar del texto pegado", async () => {
  const state = make_state_with_entries(2);
  await open_pages_screen(state, async (page) => {
    page.type("import_text", "esto sería un error");
    const file = new File(
      [JSON.stringify(corrections([{ id: make_uuid(1), content: "nuevo" }]))],
      "correcciones.json",
      { type: "application/json" },
    );
    page.choose_file("import_file", file);
    page.click("import_review");
    await page.wait_for(
      () => !page.element("import_preview").hidden,
      "the preview",
    );
    assert_deep_equal(page.correction_errors(), []);
  });
});

test("correcciones: cambiar el texto borra el aviso y el resumen anteriores, y Descartar limpia todo", async () => {
  const state = make_state_with_entries(2);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "nuevo" }]),
    );
    assert_equal(page.element("import_preview").hidden, false);
    page.type("import_text", "otra cosa");
    assert_equal(page.element("import_preview").hidden, true);

    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "nuevo" }]),
    );
    page.click("import_cancel");
    assert_equal(page.element("import_preview").hidden, true);
    assert_equal(page.element("import_text").value, "");
    assert_equal(page.query_all("#import_list li").length, 0);
  });
});

// ---------------------------------------------------------------------------
// Apply corrections: preview, backup, writing and failures
// ---------------------------------------------------------------------------

test("correcciones: el resumen cuenta lo que cambia y lo que ya estaba igual, y marca cada renglón", async () => {
  const state = make_state_with_entries(3);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(corrections([
      { id: make_uuid(1), content: "Texto corregido uno." },
      { id: make_uuid(2), content: "Texto inventado 2." },
      { id: make_uuid(3), title: null },
    ]));
    assert_equal(
      page.text("import_summary"),
      `2 páginas cambiarán · 1 ya estaban igual y se omiten. ${BACKUP_NOTE}`,
    );
    assert_deep_equal(
      page.query_all("#import_list .import_item_flag").map((item) =>
        item.textContent
      ),
      [" (cambia: texto)", " (sin cambios)", " (cambia: título)"],
    );
    assert_equal(
      page.query_all("#import_list li")[1].classList.contains("is_duplicate"),
      true,
    );
    assert_equal(page.element("import_confirm").disabled, false);
  });
});

test("correcciones: si nada cambia, el botón de aplicar queda bloqueado", async () => {
  const state = make_state_with_entries(2);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "Texto inventado 1." }]),
    );
    assert_equal(
      page.text("import_summary"),
      `0 páginas cambiarán · 1 ya estaban igual y se omiten. ${BACKUP_NOTE}`,
    );
    assert_equal(page.element("import_confirm").disabled, true);
  });
});

test("correcciones: una sola página que cambia usa el singular", async () => {
  const state = make_state_with_entries(2);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "nuevo" }]),
    );
    assert_equal(
      page.text("import_summary"),
      `1 página cambiará. ${BACKUP_NOTE}`,
    );
  });
});

test("correcciones: del texto nuevo se ven 140 caracteres, y con 141 se corta con ...", async () => {
  const state = make_state_with_entries(2);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(corrections([
      { id: make_uuid(1), content: "e".repeat(140) },
      { id: make_uuid(2), content: "f".repeat(141) },
    ]));
    assert_deep_equal(
      page.query_all("#import_list .import_item_text").map((item) =>
        item.textContent
      ),
      ["e".repeat(140), `${"f".repeat(140)}...`],
    );
  });
});

test("correcciones: una fecha de un año bisiesto vale, y un periodo de un solo día queda como una fecha", async () => {
  const state = make_state_with_entries(3);
  state.tables.book_entries[2].entry_date_end = "2025-01-05";
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(corrections([
      { id: make_uuid(1), entry_date: "2024-02-29" },
      { id: make_uuid(3), entry_date_end: "2025-01-03" },
    ]));
    assert_deep_equal(page.correction_errors(), []);
    page.click("import_confirm");
    await page.wait_for(
      () => page.text("pages_status").startsWith("Listo:"),
      "the result",
    );
    assert_equal(state.tables.book_entries[0].entry_date, "2024-02-29");
    assert_equal(state.tables.book_entries[0].sort_date, "2024-02-29");
    assert_equal(state.tables.book_entries[2].entry_date_end, null);
  });
});

test("correcciones: antes de escribir baja la copia de las páginas que cambian, y luego aplica solo los campos que cambian", async () => {
  const state = make_state_with_entries(3);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(corrections([
      { id: make_uuid(1), content: "  Texto nuevo.  ", title: " Nuevo " },
      { id: make_uuid(2), content: "Texto inventado 2." },
      { id: make_uuid(3), title: "" },
    ]));
    const mark = state.notes.length;
    page.click("import_confirm");
    await page.wait_for(
      () => page.text("pages_status") === "Listo: 2 páginas corregidas.",
      "the result",
    );

    // The copy is made before the first write, and holds the old values.
    assert_equal(page.downloads.length, 1);
    assert_equal(
      page.downloads[0].file_name,
      "libro_de_vida_antes_de_correcciones_2026-10-14.json",
    );
    assert_equal(page.downloads[0].notes_before, mark);
    const backup = JSON.parse(await page.downloads[0].blob.text());
    assert_equal(backup.format, "book_life_export");
    assert_equal(backup.version, 3);
    assert_equal(backup.scope, "pages_before_corrections");
    assert_deep_equal(backup.chapters, []);
    assert_deep_equal(
      backup.entries.map((entry) => [entry.id, entry.title, entry.content]),
      [
        [make_uuid(1), "Título 1", "Texto inventado 1."],
        [make_uuid(3), "Título 3", "Texto inventado 3."],
      ],
    );

    // Only the changing pages are written, in file order, with only the
    // fields that change.
    assert_deep_equal(labels(state, mark), [
      "book_entries:update",
      "book_entries:update",
      "book_entries:select",
    ]);
    const [first, second] = data_calls(state, mark);
    assert_deep_equal(first.fields, ["content", "title"]);
    assert_deep_equal(first.eq_filters, [{
      column: "id",
      value: make_uuid(1),
    }]);
    assert_deep_equal(second.fields, ["title"]);
    assert_equal(state.tables.book_entries[0].content, "Texto nuevo.");
    assert_equal(state.tables.book_entries[0].title, "Nuevo");
    assert_equal(state.tables.book_entries[1].content, "Texto inventado 2.");
    assert_equal(state.tables.book_entries[2].title, null);
    assert_equal(page.element("import_text").value, "");
    assert_equal(page.element("import_preview").hidden, true);
  });
});

test("correcciones: mientras aplica, el botón dice Aplicando... y un segundo clic no repite la escritura", async () => {
  const state = make_state_with_entries(2);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "nuevo" }]),
    );
    const gate = hold_requests(state, {
      table: "book_entries",
      operation: "update",
    });
    const mark = state.notes.length;
    page.click("import_confirm");
    page.click("import_confirm");
    await page.wait_for(
      () => page.text("import_confirm") === "Aplicando...",
      "the working label",
    );
    assert_equal(page.element("import_confirm").disabled, true);
    gate.release();
    await page.wait_for(
      () => page.text("pages_status") === "Listo: 1 página corregida.",
      "the result",
    );
    assert_equal(
      labels(state, mark).filter((label) => label === "book_entries:update")
        .length,
      1,
    );
    assert_equal(page.downloads.length, 1);
    assert_equal(page.text("import_confirm"), "Aplicar correcciones");
  });
});

test("correcciones: si una falla, avisa cuál, aplica las demás y reintentar omite lo ya aplicado", async () => {
  const state = make_state_with_entries(3);
  const file = corrections([
    { id: make_uuid(1), content: "uno nuevo" },
    { id: make_uuid(2), content: "dos nuevo" },
  ]);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(file);
    state.failures.push({
      table: "book_entries",
      operation: "update",
      error: { message: "boom" },
      once: true,
    });
    page.click("import_confirm");
    await page.wait_for(
      () => !page.element("import_error").hidden,
      "the failure notice",
    );
    const shown = page.correction_errors();
    assert_equal(shown.length, 2);
    assert_equal(
      shown[0],
      "No se pudieron aplicar 1 corrección. Puedes volver a intentarlo con el mismo archivo: lo ya aplicado se omite.",
    );
    assert_true(
      shown[1].endsWith(`: ${GENERIC_FAILURE}`),
      `the failed page line is ${shown[1]}`,
    );
    assert_equal(page.element("import_preview").hidden, true);
    assert_equal(state.tables.book_entries[0].content, "Texto inventado 1.");
    assert_equal(state.tables.book_entries[1].content, "dos nuevo");

    // The same file again: only the page that failed is still pending.
    await page.review_corrections(file);
    assert_equal(
      page.text("import_summary"),
      `1 página cambiará · 1 ya estaban igual y se omiten. ${BACKUP_NOTE}`,
    );
  });
});

test("correcciones: una página borrada entre la revisión y la aplicación se avisa", async () => {
  const state = make_state_with_entries(2);
  await open_pages_screen(state, async (page) => {
    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "nuevo" }]),
    );
    state.tables.book_entries = state.tables.book_entries.slice(1);
    page.click("import_confirm");
    await page.wait_for(
      () => !page.element("import_error").hidden,
      "the failure notice",
    );
    assert_true(
      page.correction_errors()[1].endsWith(": Esa página ya no existe."),
      `the line is ${page.correction_errors()[1]}`,
    );
  });
});

// ---------------------------------------------------------------------------
// Cover panel
// ---------------------------------------------------------------------------

test("portada: sin nada guardado propone los nombres de las dos cuentas y sin foto", async () => {
  await open_pages_screen(make_state_with_entries(0), (page) => {
    assert_equal(page.element("cover_names").value, "Ana y Beto");
    assert_equal(page.element("cover_photo_placeholder").hidden, false);
    assert_equal(page.element("cover_photo_preview").hidden, true);
    assert_equal(page.element("cover_photo_remove").hidden, true);
    assert_equal(
      page.element("cover_photo_choose").lastChild.textContent,
      " Elegir foto",
    );
    assert_equal(page.element("cover_error").hidden, true);
  });
});

test("portada: con nombres y foto guardados los muestra y ofrece cambiar o quitar la foto", async () => {
  const state = make_state_with_entries(0);
  state.tables.book_settings = [{
    id: 1,
    cover_names: "Solo nosotros",
    cover_photo_path: "cover/c.jpg",
  }];
  state.files.set("cover/c.jpg", new Blob(["foto"]));
  await open_pages_screen(state, async (page) => {
    assert_equal(page.element("cover_names").value, "Solo nosotros");
    await page.wait_for(
      () => !page.element("cover_photo_preview").hidden,
      "the cover photo",
    );
    assert_true(
      page.element("cover_photo_preview").src.endsWith("#cover%2Fc.jpg"),
      "the preview shows the saved photo",
    );
    assert_equal(page.element("cover_photo_remove").hidden, false);
    assert_equal(
      page.element("cover_photo_choose").lastChild.textContent,
      " Cambiar foto",
    );
  });
});

test("portada: guardar solo los nombres los limpia, los sube con la forma del upsert y avisa", async () => {
  const state = make_state_with_entries(0);
  await open_pages_screen(state, async (page) => {
    const mark = state.notes.length;
    page.type("cover_names", "  Dos   amores  ");
    page.submit("cover_form");
    await page.wait_for(
      () => !page.element("cover_success").hidden,
      "the success notice",
    );
    assert_equal(page.text("cover_success"), "Portada guardada.");
    const [upsert] = data_calls(state, mark);
    assert_equal(upsert.table, "book_settings");
    assert_equal(upsert.operation, "upsert");
    assert_deep_equal(upsert.fields, [
      "id",
      "cover_names",
      "cover_photo_path",
      "updated_at",
    ]);
    assert_equal(state.tables.book_settings.length, 1);
    assert_deep_equal(
      {
        id: state.tables.book_settings[0].id,
        cover_names: state.tables.book_settings[0].cover_names,
        cover_photo_path: state.tables.book_settings[0].cover_photo_path,
      },
      { id: 1, cover_names: "Dos amores", cover_photo_path: null },
    );
    assert_equal(page.element("cover_submit").disabled, false);
  });
});

test("portada: sin nombres se guarda null", async () => {
  const state = make_state_with_entries(0);
  await open_pages_screen(state, async (page) => {
    page.type("cover_names", "   ");
    page.submit("cover_form");
    await page.wait_for(
      () => !page.element("cover_success").hidden,
      "the success notice",
    );
    assert_equal(state.tables.book_settings[0].cover_names, null);
  });
});

async function open_cover_with_old_photo(state, body) {
  state.tables.book_settings = [{
    id: 1,
    cover_names: "Nosotros",
    cover_photo_path: "cover/vieja.jpg",
  }];
  state.files.set("cover/vieja.jpg", new Blob(["foto vieja"]));
  await open_pages_screen(state, async (page) => {
    await page.wait_for(
      () => !page.element("cover_photo_preview").hidden,
      "the old cover photo",
    );
    await body(page);
  });
}

async function choose_cover_photo(page) {
  page.choose_file("cover_photo_input", await make_image_file(800, 600));
  await page.wait_for(
    () => page.element("cover_photo_preview").src.startsWith("blob:"),
    "the new photo preview",
  );
}

test("portada: una foto nueva sube primero, luego se guarda la portada y al final se borra la vieja", async () => {
  const state = make_state_with_entries(0);
  await open_cover_with_old_photo(state, async (page) => {
    await choose_cover_photo(page);
    const mark = state.notes.length;
    page.submit("cover_form");
    await page.wait_for(
      () => !page.element("cover_success").hidden,
      "the success notice",
    );
    assert_deep_equal(labels(state, mark).slice(0, 3), [
      "storage:upload",
      "book_settings:upsert",
      "storage:remove",
    ]);
    const [upload, , remove] = data_calls(state, mark);
    assert_true(
      /^cover\/cover-\d+\.jpg$/.test(upload.path),
      `the upload path is ${upload.path}`,
    );
    assert_equal(upload.upsert, false);
    assert_equal(remove.path, "cover/vieja.jpg");
    assert_equal(state.tables.book_settings[0].cover_photo_path, upload.path);
    assert_equal(state.files.has(upload.path), true);
    assert_equal(state.files.has("cover/vieja.jpg"), false);
  });
});

test("portada: si guardar la portada falla, se borra la foto recién subida y la vieja se queda", async () => {
  const state = make_state_with_entries(0);
  await open_cover_with_old_photo(state, async (page) => {
    await choose_cover_photo(page);
    state.failures.push({
      table: "book_settings",
      operation: "upsert",
      error: { message: "boom" },
      once: true,
    });
    const mark = state.notes.length;
    page.submit("cover_form");
    await page.wait_for(
      () => !page.element("cover_error").hidden,
      "the failure notice",
    );
    assert_equal(page.text("cover_error"), GENERIC_FAILURE);
    assert_deep_equal(labels(state, mark), [
      "storage:upload",
      "book_settings:upsert",
      "storage:remove",
    ]);
    const [upload, , remove] = data_calls(state, mark);
    assert_equal(remove.path, upload.path);
    assert_equal(state.files.has(upload.path), false);
    assert_equal(state.files.has("cover/vieja.jpg"), true);
    assert_equal(
      state.tables.book_settings[0].cover_photo_path,
      "cover/vieja.jpg",
    );
    assert_equal(page.element("cover_submit").disabled, false);
  });
});

test("portada: si la subida falla, no se guarda nada y se avisa", async () => {
  const state = make_state_with_entries(0);
  await open_cover_with_old_photo(state, async (page) => {
    await choose_cover_photo(page);
    state.failures.push({
      storage: "upload",
      error: { message: "boom" },
      once: true,
    });
    const mark = state.notes.length;
    page.submit("cover_form");
    await page.wait_for(
      () => !page.element("cover_error").hidden,
      "the failure notice",
    );
    assert_deep_equal(labels(state, mark), ["storage:upload"]);
    assert_equal(
      state.tables.book_settings[0].cover_photo_path,
      "cover/vieja.jpg",
    );
    assert_equal(page.element("cover_submit").disabled, false);
  });
});

test("portada: quitar la foto guarda null y borra el archivo después", async () => {
  const state = make_state_with_entries(0);
  await open_cover_with_old_photo(state, async (page) => {
    page.click("cover_photo_remove");
    await page.wait_for(
      () => page.element("cover_photo_remove").hidden,
      "the removed photo",
    );
    assert_equal(page.element("cover_photo_placeholder").hidden, false);
    const mark = state.notes.length;
    page.submit("cover_form");
    await page.wait_for(
      () => !page.element("cover_success").hidden,
      "the success notice",
    );
    assert_deep_equal(labels(state, mark).slice(0, 2), [
      "book_settings:upsert",
      "storage:remove",
    ]);
    assert_equal(state.tables.book_settings[0].cover_photo_path, null);
    assert_equal(state.files.has("cover/vieja.jpg"), false);
  });
});

test("portada: si falta la tabla book_settings lo explica al entrar y al guardar", async () => {
  const state = make_state_with_entries(0);
  delete state.tables.book_settings;
  await open_pages_screen(state, async (page) => {
    assert_equal(page.text("cover_error"), MISSING_SETUP);
    page.submit("cover_form");
    await page.wait_for(
      () => labels(state, 0).includes("book_settings:upsert"),
      "the save attempt",
    );
    await page.wait_for(
      () => !page.element("cover_submit").disabled,
      "the end of the save",
    );
    assert_equal(page.text("cover_error"), MISSING_SETUP);
  });
});

test("portada: dos envíos seguidos hacen una sola escritura y el botón queda bloqueado mientras tanto", async () => {
  const state = make_state_with_entries(0);
  await open_pages_screen(state, async (page) => {
    const gate = hold_requests(state, {
      table: "book_settings",
      operation: "upsert",
    });
    const mark = state.notes.length;
    page.submit("cover_form");
    page.submit("cover_form");
    await page.wait_for(
      () => page.element("cover_submit").disabled,
      "the disabled button",
    );
    await sleep(30);
    gate.release();
    await page.wait_for(
      () => !page.element("cover_success").hidden,
      "the success notice",
    );
    assert_equal(
      labels(state, mark).filter((label) => label === "book_settings:upsert")
        .length,
      1,
    );
  });
});
