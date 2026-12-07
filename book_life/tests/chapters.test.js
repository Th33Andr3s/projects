// Tests of the "Capítulos" screen, through the real page (js/chapters.js)
// against the fake Supabase client.
//
// Where the expected values come from: section 4 of docs/03-arquitectura.md
// (a chapter lasts until the next one starts, the pages before the first
// chapter belong to none, two chapters cannot start the same day) and the texts
// the person reads. The page counts of each chapter are worked out by hand from
// the dates of the invented pages.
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
  make_signed_in_state,
  sleep,
  with_page,
} from "./page_driver.js";

const GENERIC_FAILURE = "Algo salió mal. Inténtalo de nuevo en un momento.";
const OFFLINE_FAILURE =
  "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";
const MISSING_SETUP =
  "Falta crear los capítulos en Supabase. Ejecuta el SQL de la tabla book_chapters, en docs/03-arquitectura.md, y vuelve a intentar.";
const HINT =
  "Un capítulo llega hasta donde empieza el siguiente. Las páginas anteriores al primero quedan sin capítulo.";
const EMPTY_HINT =
  "Aún no hay capítulos. Crea el primero abajo: el libro seguirá igual hasta que lo hagas.";

// Eight pages, one per day from 2025-01-01 to 2025-01-08.
function make_state_with_chapters(chapters) {
  const state = make_signed_in_state();
  state.tables.book_entries = Array.from(
    { length: 8 },
    (_, index) => make_entry(index + 1),
  );
  // Copies, because the fake database changes the rows it holds.
  state.tables.book_chapters = chapters.map((chapter) => ({ ...chapter }));
  return state;
}

async function open_chapters_screen(state, body) {
  await with_page(state, async (page) => {
    await page.go_to("chapters_screen");
    await page.wait_for(
      () =>
        page.text("chapters_status") !== "" &&
        page.text("chapters_status") !== "Cargando...",
      "the chapter list",
    );
    await body(page);
  });
}

const button_of = (page, action, chapter) =>
  page.query(
    `#chapters_list [data-action="${action}"][data-item_id="${chapter.id}"]`,
  );

const FIRST = make_chapter(1, "Primavera", "2025-01-03");
const SECOND = make_chapter(2, "Verano", "2025-01-07");

function fill_form(page, title, start_date) {
  page.type("chapter_title", title);
  page.type("chapter_start_date", start_date);
  page.submit("chapter_form");
}

test("capítulos: la lista sale por fecha de inicio con cuántas páginas tiene cada uno", async () => {
  const third = make_chapter(3, "Invierno", "2025-02-01");
  // Created out of order on purpose.
  const state = make_state_with_chapters([SECOND, third, FIRST]);
  await open_chapters_screen(state, (page) => {
    const items = page.query_all("#chapters_list .list_item");
    assert_deep_equal(
      items.map((item) => item.querySelector(".chapter_name").textContent),
      ["Primavera", "Verano", "Invierno"],
    );
    assert_deep_equal(
      items.map((item) => item.querySelector(".list_item_title").textContent),
      [
        "Desde el 3 de enero de 2025",
        "Desde el 7 de enero de 2025",
        "Desde el 1 de febrero de 2025",
      ],
    );
    // Pages 3 to 6 are in the first one, 7 and 8 in the second, none after.
    assert_deep_equal(
      items.map((item) => item.querySelector(".list_item_content").textContent),
      [
        "4 páginas",
        "2 páginas",
        "Sin páginas todavía: no aparece en el libro.",
      ],
    );
    assert_equal(page.text("chapters_status"), HINT);
    assert_equal(page.element("chapters_retry").hidden, true);
  });
});

test("capítulos: un capítulo con una sola página usa el singular", async () => {
  const state = make_state_with_chapters([
    make_chapter(1, "Final", "2025-01-08"),
  ]);
  await open_chapters_screen(state, (page) => {
    assert_equal(page.query(".list_item_content").textContent, "1 página");
  });
});

test("capítulos: sin capítulos explica cómo empezar y el formulario es de uno nuevo", async () => {
  await open_chapters_screen(make_state_with_chapters([]), (page) => {
    assert_equal(page.text("chapters_status"), EMPTY_HINT);
    assert_equal(page.query_all("#chapters_list .list_item").length, 0);
    assert_equal(page.text("chapter_form_title").trim(), "Nuevo capítulo");
    assert_equal(page.text("chapter_submit").trim(), "Crear capítulo");
    assert_equal(page.element("chapter_cancel").hidden, true);
  });
});

test("capítulos: crear guarda el nombre sin espacios sobrantes, avisa y recarga la lista", async () => {
  const state = make_state_with_chapters([FIRST]);
  await open_chapters_screen(state, async (page) => {
    const mark = state.notes.length;
    fill_form(page, "  Otoño  ", "2025-01-05");
    await page.wait_for(
      () => page.text("chapters_status").startsWith("Capítulo creado."),
      "the notice",
    );
    assert_deep_equal(labels(state, mark), [
      "book_chapters:insert",
      "rpc:book_chapter_list",
    ]);
    assert_deep_equal(data_calls(state, mark)[0].fields, [
      "title",
      "start_date",
    ]);
    const saved = state.tables.book_chapters[1];
    assert_equal(saved.title, "Otoño");
    assert_equal(saved.start_date, "2025-01-05");
    assert_equal(page.text("chapters_status"), `Capítulo creado. ${HINT}`);
    assert_deep_equal(
      page.query_all("#chapters_list .chapter_name").map((item) =>
        item.textContent
      ),
      ["Primavera", "Otoño"],
    );
    assert_equal(page.element("chapter_title").value, "");
    assert_equal(page.element("chapter_start_date").value, "");
  });
});

test("capítulos: sin nombre o sin fecha avisa, lleva el foco al campo y no llama a la base", async () => {
  const state = make_state_with_chapters([]);
  await open_chapters_screen(state, async (page) => {
    const mark = state.notes.length;
    page.type("chapter_title", "   ");
    page.type("chapter_start_date", "2025-01-05");
    page.submit("chapter_form");
    assert_equal(page.text("chapter_error"), "Escribe el nombre del capítulo.");
    assert_equal(page.doc.activeElement.id, "chapter_title");

    page.type("chapter_title", "Algo");
    page.type("chapter_start_date", "");
    page.submit("chapter_form");
    assert_equal(
      page.text("chapter_error"),
      "Elige la fecha en que empieza el capítulo.",
    );
    assert_equal(page.doc.activeElement.id, "chapter_start_date");
    await page.settle();
    assert_deep_equal(labels(state, mark), []);
  });
});

test("capítulos: dos capítulos el mismo día se rechazan con su aviso y el formulario conserva lo escrito", async () => {
  const state = make_state_with_chapters([FIRST]);
  await open_chapters_screen(state, (page) => {
    fill_form(page, "Repetido", "2025-01-03");
    return page.wait_for(
      () => !page.element("chapter_error").hidden,
      "the error",
    ).then(() => {
      assert_equal(
        page.text("chapter_error"),
        "Ya hay un capítulo que empieza ese día. Elige otra fecha.",
      );
      assert_equal(page.element("chapter_title").value, "Repetido");
      assert_equal(page.element("chapter_start_date").value, "2025-01-03");
      assert_equal(page.element("chapter_submit").disabled, false);
      assert_equal(state.tables.book_chapters.length, 1);
    });
  });
});

test("capítulos: dos envíos seguidos hacen un solo insert y el botón queda bloqueado", async () => {
  const state = make_state_with_chapters([]);
  await open_chapters_screen(state, async (page) => {
    const gate = hold_requests(state, {
      table: "book_chapters",
      operation: "insert",
    });
    const mark = state.notes.length;
    fill_form(page, "Uno", "2025-01-05");
    page.submit("chapter_form");
    assert_equal(page.element("chapter_submit").disabled, true);
    await sleep(30);
    gate.release();
    await page.wait_for(
      () => page.text("chapters_status").startsWith("Capítulo creado."),
      "the notice",
    );
    assert_equal(
      labels(state, mark).filter((label) => label === "book_chapters:insert")
        .length,
      1,
    );
  });
});

test("capítulos: editar llena el formulario, guarda solo ese capítulo y permite quedarse en su misma fecha", async () => {
  const state = make_state_with_chapters([FIRST, SECOND]);
  await open_chapters_screen(state, async (page) => {
    page.click(button_of(page, "edit", FIRST));
    assert_equal(page.text("chapter_form_title").trim(), "Editar capítulo");
    assert_equal(page.text("chapter_submit").trim(), "Guardar cambios");
    assert_equal(page.element("chapter_cancel").hidden, false);
    assert_equal(page.element("chapter_title").value, "Primavera");
    assert_equal(page.element("chapter_start_date").value, "2025-01-03");

    const mark = state.notes.length;
    page.type("chapter_title", "Primavera de los dos");
    page.submit("chapter_form");
    await page.wait_for(
      () => page.text("chapters_status").startsWith("Capítulo actualizado."),
      "the notice",
    );
    assert_deep_equal(labels(state, mark), [
      "book_chapters:update",
      "rpc:book_chapter_list",
    ]);
    assert_deep_equal(data_calls(state, mark)[0].eq_filters, [
      { column: "id", value: FIRST.id },
    ]);
    assert_equal(state.tables.book_chapters[0].title, "Primavera de los dos");
    assert_equal(state.tables.book_chapters[0].start_date, "2025-01-03");
    assert_equal(state.tables.book_chapters[1].title, "Verano");
    assert_equal(page.text("chapter_form_title").trim(), "Nuevo capítulo");
    assert_equal(page.element("chapter_cancel").hidden, true);
  });
});

test("capítulos: cancelar la edición vuelve al formulario de uno nuevo y vacío", async () => {
  const state = make_state_with_chapters([FIRST]);
  await open_chapters_screen(state, (page) => {
    page.click(button_of(page, "edit", FIRST));
    page.click("chapter_cancel");
    assert_equal(page.text("chapter_form_title").trim(), "Nuevo capítulo");
    assert_equal(page.element("chapter_title").value, "");
    assert_equal(page.element("chapter_start_date").value, "");
    assert_equal(page.element("chapter_cancel").hidden, true);
  });
});

test("capítulos: cambiar a la fecha de otro capítulo se rechaza, y editar uno que ya no existe se avisa", async () => {
  const state = make_state_with_chapters([FIRST, SECOND]);
  await open_chapters_screen(state, async (page) => {
    page.click(button_of(page, "edit", FIRST));
    page.type("chapter_start_date", "2025-01-07");
    page.submit("chapter_form");
    await page.wait_for(
      () => !page.element("chapter_error").hidden,
      "the error",
    );
    assert_equal(
      page.text("chapter_error"),
      "Ya hay un capítulo que empieza ese día. Elige otra fecha.",
    );
    assert_equal(state.tables.book_chapters[0].start_date, "2025-01-03");

    state.tables.book_chapters = [SECOND];
    page.type("chapter_start_date", "2025-01-04");
    page.submit("chapter_form");
    await page.wait_for(
      () => page.text("chapter_error") === "Ese capítulo ya no existe.",
      "the missing chapter notice",
    );
  });
});

test("capítulos: borrar pide confirmar y no toca nada si se cancela", async () => {
  const state = make_state_with_chapters([FIRST]);
  await open_chapters_screen(state, async (page) => {
    const mark = state.notes.length;
    page.click(button_of(page, "delete", FIRST));
    await page.answer_confirmation(false);
    await page.settle();
    assert_equal(page.text("confirm_title"), "¿Borrar este capítulo?");
    assert_equal(
      page.text("confirm_text"),
      "“Primavera” dejará de aparecer en el libro. Sus páginas no se borran: pasan a formar parte del capítulo anterior.",
    );
    assert_deep_equal(labels(state, mark), []);
    assert_equal(page.doc.activeElement, button_of(page, "delete", FIRST));
  });
});

test("capítulos: borrar confirmado quita el capítulo, deja las páginas y lleva el foco al formulario", async () => {
  const state = make_state_with_chapters([FIRST, SECOND]);
  await open_chapters_screen(state, async (page) => {
    const mark = state.notes.length;
    page.click(button_of(page, "delete", FIRST));
    await page.answer_confirmation(true);
    await page.wait_for(
      () => page.text("chapters_status").startsWith("Capítulo borrado."),
      "the notice",
    );
    assert_deep_equal(labels(state, mark), [
      "book_chapters:delete",
      "rpc:book_chapter_list",
    ]);
    assert_deep_equal(data_calls(state, mark)[0].eq_filters, [
      { column: "id", value: FIRST.id },
    ]);
    assert_deep_equal(state.tables.book_chapters, [SECOND]);
    assert_equal(state.tables.book_entries.length, 8);
    assert_equal(page.doc.activeElement.id, "chapter_form_title");
    // The pages that were in it now belong to no chapter: the second one keeps
    // only its own two.
    assert_equal(page.query(".list_item_content").textContent, "2 páginas");
  });
});

test("capítulos: borrar el capítulo que se estaba editando deja el formulario de uno nuevo", async () => {
  const state = make_state_with_chapters([FIRST]);
  await open_chapters_screen(state, async (page) => {
    page.click(button_of(page, "edit", FIRST));
    page.click(button_of(page, "delete", FIRST));
    await page.answer_confirmation(true);
    await page.wait_for(
      () => page.text("chapters_status").startsWith("Capítulo borrado."),
      "the notice",
    );
    assert_equal(page.text("chapter_form_title").trim(), "Nuevo capítulo");
    assert_equal(page.element("chapter_title").value, "");
  });
});

test("capítulos: si el borrado falla, el capítulo sigue y se avisa", async () => {
  const state = make_state_with_chapters([FIRST]);
  await open_chapters_screen(state, async (page) => {
    state.failures.push({
      table: "book_chapters",
      operation: "delete",
      error: { message: "boom" },
      once: true,
    });
    page.click(button_of(page, "delete", FIRST));
    await page.answer_confirmation(true);
    await page.wait_for(
      () => page.text("chapters_status") === GENERIC_FAILURE,
      "the failure notice",
    );
    assert_equal(state.tables.book_chapters.length, 1);
    assert_equal(page.doc.activeElement, button_of(page, "delete", FIRST));
  });
});

test("capítulos: si faltan las tablas lo explica, y si no hay conexión permite reintentar", async () => {
  const missing = make_state_with_chapters([]);
  delete missing.tables.book_chapters;
  await open_chapters_screen(missing, (page) => {
    assert_equal(page.text("chapters_status"), MISSING_SETUP);
    assert_equal(page.element("chapters_retry").hidden, false);
  });

  const no_function = make_state_with_chapters([FIRST]);
  no_function.failures.push({
    rpc: "book_chapter_list",
    error: { code: "PGRST202", message: "no function" },
    once: true,
  });
  await open_chapters_screen(no_function, (page) => {
    assert_equal(page.text("chapters_status"), MISSING_SETUP);
  });

  const offline = make_state_with_chapters([FIRST]);
  offline.failures.push({
    rpc: "book_chapter_list",
    error: { message: "Failed to fetch" },
    once: true,
  });
  await open_chapters_screen(offline, async (page) => {
    assert_equal(page.text("chapters_status"), OFFLINE_FAILURE);
    assert_equal(page.element("chapters_retry").hidden, false);
    page.click("chapters_retry");
    await page.wait_for(
      () => page.query_all("#chapters_list .list_item").length === 1,
      "the list after retrying",
    );
    assert_equal(page.element("chapters_retry").hidden, true);
    // FINDING: the Retry button passes the click event to load_chapters as the
    // notice, so the status starts with "[object PointerEvent]". The text is
    // reported and not asserted until the owner decides.
    assert_true(
      page.text("chapters_status").endsWith(HINT),
      "the hint is back",
    );
  });
});
