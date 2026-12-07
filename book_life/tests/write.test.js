// Tests of writing and editing a page, through the real page (js/write.js,
// js/images.js and js/pages.js) against the fake Supabase client.
//
// Where the expected values come from: the rules of docs/03-arquitectura.md
// and of the plan, written by hand: the saved row (order_index is the highest
// one plus one, the author is the session, the order date is the page date),
// the order of the calls when a photo is involved (the photo goes up first;
// if the page then fails the photo is deleted; when editing, the old photo is
// deleted only after the change is saved), and the texts of the notices, which
// are the ones in js/write.js. The unsent-text copy is read from localStorage
// with the key `book_life_unsent_page`.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  ANA,
  BETO,
  hold_requests,
  labels,
  make_entry,
  make_image_file,
  make_signed_in_state,
  read_image_size,
  sleep,
  with_page,
} from "./page_driver.js";

const UNSENT_KEY = "book_life_unsent_page";
const DEBOUNCE_WAIT_MILLISECONDS = 700;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const GENERIC_FAILURE = "Algo salió mal. Inténtalo de nuevo en un momento.";
const OFFLINE_FAILURE =
  "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";

async function open_write_screen(state, body) {
  await with_page(state, async (page) => {
    await page.go_to("write_screen");
    await body(page);
  });
}

// Fills the form and presses save.
function write_page(page, { content, title, start, end }) {
  if (content !== undefined) page.type("entry_content", content);
  if (title !== undefined) page.type("entry_title", title);
  if (start !== undefined) page.type("write_date", start);
  if (end !== undefined) page.type("write_date_end", end);
  page.submit("write_form");
}

async function wait_for_saved_count(page, count) {
  await page.wait_for(
    () => page.state.tables.book_entries.length === count,
    `${count} saved pages`,
  );
  await page.wait_for(
    () => !page.element("write_success").hidden,
    "the success notice",
  );
}

async function wait_for_error(page, expected) {
  await page.wait_for(
    () => !page.element("write_error").hidden,
    "the error notice",
  );
  assert_equal(page.text("write_error"), expected);
}

function stored_unsent() {
  return JSON.parse(localStorage.getItem(UNSENT_KEY));
}

// A page with a photo, ready to be edited. The photo file exists.
function state_with_photo_page() {
  const state = make_signed_in_state();
  state.tables.book_entries = [
    make_entry(1, { image_path: "pages/viejo-1.jpg" }),
  ];
  state.files.set("pages/viejo-1.jpg", new Blob(["foto vieja"]));
  return state;
}

// Opens the edit form of the first page of the list.
async function start_editing(page) {
  await page.go_to("pages_screen");
  await page.wait_for(
    () => page.query('#pages_list [data-action="edit"]') !== null,
    "the edit button",
  );
  page.click(page.query('#pages_list [data-action="edit"]'));
  await page.wait_for(
    () => !page.element("write_screen").hidden,
    "the write screen",
  );
}

test("escribir: abre con la fecha de hoy, el botón de guardar y sin cancelar", async () => {
  await open_write_screen(make_signed_in_state(), (page) => {
    assert_equal(page.text("write_title"), "Escribir en el libro");
    assert_equal(page.element("write_date").value, "2026-10-14");
    assert_equal(page.element("write_date_end").value, "");
    assert_equal(page.element("write_date_end").disabled, false);
    assert_equal(page.text("write_submit"), "Guardar en el libro");
    assert_equal(page.element("write_cancel").hidden, true);
    assert_equal(page.element("photo_preview").hidden, true);
    assert_equal(page.element("photo_remove").hidden, true);
    assert_equal(
      page.element("photo_choose").lastChild.textContent,
      " Elegir foto",
    );
  });
});

test("escribir: sin texto, o solo con espacios, avisa y no toca la base", async () => {
  const state = make_signed_in_state();
  await open_write_screen(state, async (page) => {
    const mark = state.notes.length;
    page.submit("write_form");
    assert_equal(page.text("write_error"), "Escribe algo antes de guardar.");
    assert_equal(page.doc.activeElement.id, "entry_content");
    page.type("entry_content", "   \n  ");
    page.submit("write_form");
    assert_equal(page.text("write_error"), "Escribe algo antes de guardar.");
    await page.settle();
    assert_deep_equal(labels(state, mark), []);
  });
});

test("escribir: guarda la página con sus campos, el siguiente order_index y el autor", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [
    make_entry(1, { order_index: 5 }),
    make_entry(2, { order_index: 9 }),
  ];
  await open_write_screen(state, async (page) => {
    const mark = state.notes.length;
    write_page(page, {
      content: "  Hoy fuimos al parque.  ",
      title: " Un paseo ",
      start: "2026-10-10",
    });
    await wait_for_saved_count(page, 3);
    const saved = state.tables.book_entries[2];
    assert_true(
      UUID_PATTERN.test(saved.id),
      `the id is not a UUID: ${saved.id}`,
    );
    assert_deep_equal({ ...saved, id: "x" }, {
      id: "x",
      entry_date: "2026-10-10",
      entry_date_end: null,
      title: "Un paseo",
      content: "Hoy fuimos al parque.",
      order_index: 10,
      image_path: null,
      author_id: ANA.id,
      created_at: "2026-10-14T15:00:00Z",
      sort_date: "2026-10-10",
    });
    assert_deep_equal(labels(state, mark), [
      "book_entries:select",
      "book_entries:insert",
    ]);
    assert_equal(page.text("write_success"), "Guardada. Ya está en el libro.");
  });
});

test("escribir: el primer texto del libro lleva order_index 1, y el título vacío se guarda como nulo", async () => {
  const state = make_signed_in_state();
  await open_write_screen(state, async (page) => {
    write_page(page, { content: "Primera página", title: "   " });
    await wait_for_saved_count(page, 1);
    assert_equal(state.tables.book_entries[0].order_index, 1);
    assert_equal(state.tables.book_entries[0].title, null);
  });
});

test("escribir: tras guardar, el formulario queda vacío, con la fecha de hoy y listo para otra página", async () => {
  await open_write_screen(make_signed_in_state(), async (page) => {
    write_page(page, {
      content: "Texto",
      title: "Título",
      start: "2026-09-01",
      end: "2026-09-03",
    });
    await wait_for_saved_count(page, 1);
    assert_equal(page.element("entry_content").value, "");
    assert_equal(page.element("entry_title").value, "");
    assert_equal(page.element("write_date").value, "2026-10-14");
    assert_equal(page.element("write_date_end").value, "");
    assert_equal(page.element("write_submit").disabled, false);
    assert_equal(page.text("write_submit"), "Guardar en el libro");
    assert_equal(page.doc.activeElement.id, "entry_content");
  });
});

test("escribir: sin fecha, un día, un periodo, y fin igual al inicio se guarda como un día", async () => {
  const state = make_signed_in_state();
  await open_write_screen(state, async (page) => {
    // Without dates: the button that clears both.
    page.click("clear_dates");
    assert_equal(page.element("write_date").value, "");
    assert_equal(page.element("write_date_end").disabled, true);
    write_page(page, { content: "Sin fecha" });
    await wait_for_saved_count(page, 1);

    write_page(page, {
      content: "Un periodo",
      start: "2026-10-01",
      end: "2026-10-03",
    });
    await page.wait_for(
      () => state.tables.book_entries.length === 2,
      "the second page",
    );
    write_page(page, {
      content: "Fin igual",
      start: "2026-10-05",
      end: "2026-10-05",
    });
    await page.wait_for(
      () => state.tables.book_entries.length === 3,
      "the third page",
    );
    const dates = state.tables.book_entries.map((row) => [
      row.entry_date,
      row.entry_date_end,
    ]);
    assert_deep_equal(dates, [
      [null, null],
      ["2026-10-01", "2026-10-03"],
      ["2026-10-05", null],
    ]);
    // A page without a date is placed on the day it was saved.
    assert_equal(state.tables.book_entries[0].sort_date, "2026-10-14");
  });
});

test("escribir: un fin anterior al inicio, o un fin sin inicio, se rechazan con su aviso y su foco", async () => {
  const state = make_signed_in_state();
  await open_write_screen(state, async (page) => {
    const mark = state.notes.length;
    write_page(page, {
      content: "Texto",
      start: "2026-10-14",
      end: "2026-10-13",
    });
    assert_equal(
      page.text("write_error"),
      "La fecha final no puede ser anterior a la inicial.",
    );
    assert_equal(page.doc.activeElement.id, "write_date_end");

    page.click("clear_dates");
    page.type("write_date_end", "2026-10-14");
    page.submit("write_form");
    assert_equal(
      page.text("write_error"),
      "Para un periodo, pon también la fecha de inicio.",
    );
    assert_equal(page.doc.activeElement.id, "write_date");
    await page.settle();
    assert_deep_equal(labels(state, mark), []);
    assert_equal(page.element("entry_content").value, "Texto");
  });
});

test("escribir: mientras responde el servidor el botón está bloqueado y dice «Guardando...»", async () => {
  const state = make_signed_in_state();
  const hold = hold_requests(state, {
    table: "book_entries",
    operation: "insert",
  });
  await open_write_screen(state, async (page) => {
    write_page(page, { content: "Texto" });
    await page.wait_for(
      () => page.element("write_submit").disabled,
      "disabled",
    );
    assert_equal(page.text("write_submit"), "Guardando...");
    hold.release();
    await wait_for_saved_count(page, 1);
    assert_equal(page.element("write_submit").disabled, false);
  });
});

test("foto: se elige, se recorta y se sube primero; después se guarda la página; no se borra nada", async () => {
  const state = make_signed_in_state();
  await open_write_screen(state, async (page) => {
    const mark = state.notes.length;
    page.choose_file("photo_input", await make_image_file(1600, 1200));
    await page.wait_for(
      () => !page.element("photo_preview").hidden,
      "the preview",
    );
    assert_true(page.element("photo_preview").src.startsWith("blob:"));
    assert_equal(
      page.element("photo_choose").lastChild.textContent,
      " Cambiar foto",
    );
    assert_equal(page.element("photo_remove").hidden, false);
    assert_equal(page.element("photo_placeholder").hidden, true);

    write_page(page, { content: "Con foto" });
    await wait_for_saved_count(page, 1);
    assert_deep_equal(labels(state, mark), [
      "storage:upload",
      "book_entries:select",
      "book_entries:insert",
    ]);
    const saved = state.tables.book_entries[0];
    assert_true(
      new RegExp(`^pages/${saved.id}-\\d+\\.jpg$`).test(saved.image_path),
      saved.image_path,
    );
    assert_deep_equal([...state.files.keys()], [saved.image_path]);
    const file = state.files.get(saved.image_path);
    assert_equal(file.type, "image/jpeg");
    assert_deep_equal(await read_image_size(file), {
      width: 1200,
      height: 900,
    });
    // The form is empty again, photo included.
    assert_equal(page.element("photo_preview").hidden, true);
    assert_equal(
      page.element("photo_choose").lastChild.textContent,
      " Elegir foto",
    );
  });
});

test("foto: un archivo que no es imagen avisa junto a la foto y no la cambia", async () => {
  await open_write_screen(make_signed_in_state(), async (page) => {
    page.choose_file(
      "photo_input",
      new File(["texto"], "nota.txt", { type: "text/plain" }),
    );
    await page.wait_for(
      () => !page.element("photo_error").hidden,
      "the photo notice",
    );
    assert_equal(page.text("photo_error"), "Ese archivo no es una imagen.");
    assert_equal(page.element("photo_preview").hidden, true);
    assert_equal(page.element("photo_choose").disabled, false);
    assert_equal(
      page.element("photo_choose").lastChild.textContent,
      " Elegir foto",
    );
  });
});

test("foto: quitarla antes de guardar deja la página sin foto y no sube nada", async () => {
  const state = make_signed_in_state();
  await open_write_screen(state, async (page) => {
    page.choose_file("photo_input", await make_image_file(800, 600));
    await page.wait_for(
      () => !page.element("photo_preview").hidden,
      "the preview",
    );
    page.click("photo_remove");
    assert_equal(page.element("photo_preview").hidden, true);
    assert_equal(page.element("photo_remove").hidden, true);
    assert_equal(
      page.element("photo_choose").lastChild.textContent,
      " Elegir foto",
    );
    write_page(page, { content: "Sin foto al final" });
    await wait_for_saved_count(page, 1);
    assert_equal(state.tables.book_entries[0].image_path, null);
    assert_equal(state.files.size, 0);
    assert_equal(
      state.notes.filter((item) => item.kind === "storage").length,
      0,
    );
  });
});

test("foto: si falla la subida, no se guarda la página y el texto y la foto se quedan", async () => {
  const state = make_signed_in_state();
  state.failures.push({
    storage: "upload",
    error: { message: "boom" },
    once: true,
  });
  await open_write_screen(state, async (page) => {
    const mark = state.notes.length;
    page.choose_file("photo_input", await make_image_file(800, 600));
    await page.wait_for(
      () => !page.element("photo_preview").hidden,
      "the preview",
    );
    write_page(page, { content: "Mi texto", title: "Mi título" });
    await wait_for_error(
      page,
      `No se pudo subir la foto. ${GENERIC_FAILURE} Tu texto sigue aquí.`,
    );
    assert_deep_equal(labels(state, mark), ["storage:upload"]);
    assert_equal(page.element("entry_content").value, "Mi texto");
    assert_equal(page.element("entry_title").value, "Mi título");
    assert_equal(page.element("photo_preview").hidden, false);
    assert_equal(page.element("write_submit").disabled, false);
    assert_equal(page.text("write_submit"), "Guardar en el libro");
    assert_equal(state.tables.book_entries.length, 0);
    assert_equal(state.files.size, 0);

    // Trying again with the same text and photo works.
    page.submit("write_form");
    await wait_for_saved_count(page, 1);
    assert_equal(state.files.size, 1);
  });
});

test("foto: si falla guardar la página, la foto recién subida se borra y todo se queda en pantalla", async () => {
  const state = make_signed_in_state();
  state.failures.push({
    table: "book_entries",
    operation: "insert",
    error: { message: "Failed to fetch" },
    once: true,
  });
  await open_write_screen(state, async (page) => {
    const mark = state.notes.length;
    page.choose_file("photo_input", await make_image_file(800, 600));
    await page.wait_for(
      () => !page.element("photo_preview").hidden,
      "the preview",
    );
    write_page(page, { content: "Mi texto" });
    await wait_for_error(page, `${OFFLINE_FAILURE} Tu texto sigue aquí.`);
    assert_deep_equal(labels(state, mark), [
      "storage:upload",
      "book_entries:select",
      "book_entries:insert",
      "storage:remove",
    ]);
    const uploaded = state.notes.find((item) => item.operation === "upload");
    const removed = state.notes.find((item) => item.operation === "remove");
    assert_equal(removed.path, uploaded.path);
    assert_equal(state.files.size, 0);
    assert_equal(state.tables.book_entries.length, 0);
    assert_equal(page.element("entry_content").value, "Mi texto");
    assert_equal(page.element("photo_preview").hidden, false);

    page.submit("write_form");
    await wait_for_saved_count(page, 1);
    assert_equal(state.files.size, 1);
  });
});

test("foto: si falla pedir el siguiente número de página, la foto subida también se borra", async () => {
  const state = make_signed_in_state();
  state.failures.push({
    table: "book_entries",
    operation: "select",
    error: { message: "boom" },
    once: true,
  });
  await open_write_screen(state, async (page) => {
    page.choose_file("photo_input", await make_image_file(800, 600));
    await page.wait_for(
      () => !page.element("photo_preview").hidden,
      "the preview",
    );
    write_page(page, { content: "Mi texto" });
    await wait_for_error(page, `${GENERIC_FAILURE} Tu texto sigue aquí.`);
    assert_equal(state.files.size, 0);
    assert_equal(state.tables.book_entries.length, 0);
  });
});

test("sin foto: si falla guardar, el texto se queda y no se borra nada", async () => {
  const state = make_signed_in_state();
  state.failures.push({
    table: "book_entries",
    operation: "insert",
    error: { code: "42501", message: "permission denied" },
    once: true,
  });
  await open_write_screen(state, async (page) => {
    const mark = state.notes.length;
    write_page(page, { content: "Mi texto" });
    await wait_for_error(
      page,
      "No tienes permiso para hacer esto. Tu texto sigue aquí.",
    );
    assert_equal(page.element("entry_content").value, "Mi texto");
    assert_equal(
      labels(state, mark).includes("storage:remove"),
      false,
    );
  });
});

test("editar: abre la página con sus datos, «Guardar cambios» y «Cancelar edición»", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [
    make_entry(1, {
      entry_date: "2026-09-01",
      entry_date_end: "2026-09-03",
      title: "Viaje",
      content: "Texto del viaje",
    }),
  ];
  await with_page(state, async (page) => {
    await start_editing(page);
    assert_equal(page.text("write_title"), "Editar página");
    assert_equal(page.text("write_submit"), "Guardar cambios");
    assert_equal(page.element("write_cancel").hidden, false);
    assert_equal(page.element("entry_content").value, "Texto del viaje");
    assert_equal(page.element("entry_title").value, "Viaje");
    assert_equal(page.element("write_date").value, "2026-09-01");
    assert_equal(page.element("write_date_end").value, "2026-09-03");
  });
});

test("editar: guardar cambia solo esa página, vuelve a la lista con el aviso, y no toca la foto", async () => {
  const state = state_with_photo_page();
  await with_page(state, async (page) => {
    await start_editing(page);
    // The saved photo is shown in the form through a signed link.
    await page.wait_for(
      () =>
        !page.element("photo_preview").hidden &&
        page.element("photo_preview").src.startsWith("data:"),
      "the saved photo",
    );
    const mark = state.notes.length;
    page.type("entry_content", "Texto corregido");
    page.submit("write_form");
    await page.wait_for(
      () => !page.element("pages_screen").hidden,
      "the list",
    );
    const row = state.tables.book_entries[0];
    assert_equal(row.content, "Texto corregido");
    assert_equal(row.image_path, "pages/viejo-1.jpg");
    assert_equal(state.tables.book_entries.length, 1);
    const writes = labels(state, mark).filter((label) =>
      label === "book_entries:update" || label === "book_entries:insert" ||
      label.startsWith("storage:") && label !== "storage:createSignedUrl"
    );
    assert_deep_equal(writes, ["book_entries:update"]);
    const update = state.notes.find((item) => item.operation === "update");
    assert_deep_equal(update.fields, [
      "entry_date",
      "entry_date_end",
      "title",
      "content",
      "image_path",
    ]);
    await page.wait_for(
      () => page.text("pages_status").includes("Cambios guardados."),
      "the notice",
    );
  });
});

test("editar: cambiar la foto sube la nueva, guarda, y solo entonces borra la vieja", async () => {
  const state = state_with_photo_page();
  await with_page(state, async (page) => {
    await start_editing(page);
    const mark = state.notes.length;
    page.choose_file("photo_input", await make_image_file(800, 600));
    await page.wait_for(
      () => page.element("photo_preview").src.startsWith("blob:"),
      "the new preview",
    );
    page.submit("write_form");
    await page.wait_for(
      () => !page.element("pages_screen").hidden,
      "the list",
    );
    const writes = labels(state, mark).filter((label) =>
      label !== "storage:createSignedUrl" && label !== "profiles:select" &&
      label !== "book_settings:select" && label !== "book_entries:select"
    );
    assert_deep_equal(writes.slice(0, 3), [
      "storage:upload",
      "book_entries:update",
      "storage:remove",
    ]);
    const row = state.tables.book_entries[0];
    assert_true(row.image_path.startsWith(`pages/${row.id}-`));
    assert_deep_equal([...state.files.keys()], [row.image_path]);
    const removed = state.notes.find((item) => item.operation === "remove");
    assert_equal(removed.path, "pages/viejo-1.jpg");
  });
});

test("editar: quitar la foto guarda la página sin foto y borra la vieja después", async () => {
  const state = state_with_photo_page();
  await with_page(state, async (page) => {
    await start_editing(page);
    await page.wait_for(
      () => !page.element("photo_preview").hidden,
      "the saved photo",
    );
    const mark = state.notes.length;
    page.click("photo_remove");
    page.submit("write_form");
    await page.wait_for(
      () => !page.element("pages_screen").hidden,
      "the list",
    );
    const writes = labels(state, mark).filter((label) =>
      label === "book_entries:update" || label === "storage:remove" ||
      label === "storage:upload"
    );
    assert_deep_equal(writes, ["book_entries:update", "storage:remove"]);
    assert_equal(state.tables.book_entries[0].image_path, null);
    assert_equal(state.files.size, 0);
  });
});

test("editar: si falla guardar con una foto nueva, se borra la nueva y se conserva la vieja", async () => {
  const state = state_with_photo_page();
  state.failures.push({
    table: "book_entries",
    operation: "update",
    error: { message: "boom" },
    once: true,
  });
  await with_page(state, async (page) => {
    await start_editing(page);
    page.choose_file("photo_input", await make_image_file(800, 600));
    await page.wait_for(
      () => page.element("photo_preview").src.startsWith("blob:"),
      "the new preview",
    );
    page.type("entry_content", "Cambio que falla");
    page.submit("write_form");
    await wait_for_error(page, `${GENERIC_FAILURE} Tu texto sigue aquí.`);
    assert_deep_equal([...state.files.keys()], ["pages/viejo-1.jpg"]);
    assert_equal(state.tables.book_entries[0].image_path, "pages/viejo-1.jpg");
    assert_equal(state.tables.book_entries[0].content, "Texto inventado 1.");
    assert_deep_equal(page.visible_screens(), ["write_screen"]);
    assert_equal(page.element("entry_content").value, "Cambio que falla");
  });
});

test("editar: si la página ya no existe, lo dice y conserva el texto", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [make_entry(1)];
  await with_page(state, async (page) => {
    await start_editing(page);
    state.tables.book_entries = [];
    page.type("entry_content", "Texto nuevo");
    page.submit("write_form");
    await wait_for_error(page, "Esa página ya no existe. Tu texto sigue aquí.");
    assert_equal(page.element("entry_content").value, "Texto nuevo");
  });
});

test("editar: cancelar vuelve a la lista sin guardar, y la pantalla de escribir queda en modo nuevo", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [make_entry(1)];
  await with_page(state, async (page) => {
    await start_editing(page);
    page.type("entry_content", "No lo guardes");
    const mark = state.notes.length;
    page.click("write_cancel");
    await page.wait_for(
      () => !page.element("pages_screen").hidden,
      "the list",
    );
    assert_equal(state.tables.book_entries[0].content, "Texto inventado 1.");
    assert_equal(
      labels(state, mark).includes("book_entries:update"),
      false,
    );
    await page.go_to("home_screen");
    await page.go_to("write_screen");
    assert_equal(page.text("write_title"), "Escribir en el libro");
    assert_equal(page.element("entry_content").value, "");
    assert_equal(page.element("write_cancel").hidden, true);
  });
});

test("texto sin enviar: se guarda una copia en el equipo con los campos y de quién es", async () => {
  await open_write_screen(make_signed_in_state(), async (page) => {
    page.type("entry_content", "Mi texto a medias");
    page.type("entry_title", "Un título");
    page.type("write_date", "2026-10-09");
    await page.wait_for(
      () =>
        localStorage.getItem(UNSENT_KEY) !== null &&
        stored_unsent().title === "Un título" &&
        stored_unsent().entry_date === "2026-10-09",
      "the unsent copy",
    );
    assert_deep_equal(stored_unsent(), {
      user_id: ANA.id,
      entry_date: "2026-10-09",
      entry_date_end: "",
      title: "Un título",
      content: "Mi texto a medias",
    });
  });
});

test("texto sin enviar: si se borra todo el texto, la copia también se borra", async () => {
  await open_write_screen(make_signed_in_state(), async (page) => {
    page.type("entry_content", "Algo");
    await page.wait_for(
      () => localStorage.getItem(UNSENT_KEY) !== null,
      "the copy",
    );
    page.type("entry_content", "   ");
    await page.wait_for(
      () => localStorage.getItem(UNSENT_KEY) === null,
      "the copy to go",
    );
  });
});

test("texto sin enviar: se recupera para la misma cuenta, tal cual, y avisa", async () => {
  const state = make_signed_in_state();
  await with_page(state, async (page) => {
    localStorage.setItem(
      UNSENT_KEY,
      JSON.stringify({
        user_id: ANA.id,
        entry_date: "",
        entry_date_end: "",
        title: "Recuerdo",
        content: "Texto recuperado",
      }),
    );
    await page.go_to("write_screen");
    assert_equal(page.element("entry_content").value, "Texto recuperado");
    assert_equal(page.element("entry_title").value, "Recuerdo");
    // The person had removed the dates: they stay removed.
    assert_equal(page.element("write_date").value, "");
    assert_equal(
      page.text("write_success"),
      "Recuperamos lo que estabas escribiendo.",
    );
  });
});

test("texto sin enviar: la copia de otra cuenta, o dañada, o sin texto, no se recupera", async () => {
  const state = make_signed_in_state();
  const copies = [
    JSON.stringify({ user_id: BETO.id, content: "Texto de Beto" }),
    "esto no es json {",
    JSON.stringify({ user_id: ANA.id, content: "" }),
  ];
  await with_page(state, async (page) => {
    for (const copy of copies) {
      localStorage.setItem(UNSENT_KEY, copy);
      await page.go_to("write_screen");
      assert_equal(page.element("entry_content").value, "", copy);
      assert_equal(page.element("write_date").value, "2026-10-14", copy);
      assert_equal(page.element("write_success").hidden, true, copy);
      await page.go_to("home_screen");
    }
  });
});

test("texto sin enviar: guardar la página borra la copia", async () => {
  await open_write_screen(make_signed_in_state(), async (page) => {
    page.type("entry_content", "Para guardar");
    await page.wait_for(
      () => localStorage.getItem(UNSENT_KEY) !== null,
      "the copy",
    );
    page.submit("write_form");
    await wait_for_saved_count(page, 1);
    assert_equal(localStorage.getItem(UNSENT_KEY), null);
  });
});

test("texto sin enviar: si falla guardar, la copia sigue en el equipo; cerrar sesión a propósito la borra", async () => {
  const state = make_signed_in_state();
  state.failures.push({
    table: "book_entries",
    operation: "insert",
    error: { message: "boom" },
    once: true,
  });
  await open_write_screen(state, async (page) => {
    page.type("entry_content", "No se pudo guardar");
    await page.wait_for(
      () => localStorage.getItem(UNSENT_KEY) !== null,
      "the copy",
    );
    page.submit("write_form");
    await wait_for_error(page, `${GENERIC_FAILURE} Tu texto sigue aquí.`);
    assert_equal(stored_unsent().content, "No se pudo guardar");

    await page.go_to("home_screen");
    page.click("logout_button");
    await page.wait_for(
      () => !page.element("login_screen").hidden,
      "the access screen",
    );
    assert_equal(localStorage.getItem(UNSENT_KEY), null);
  });
});

test("texto sin enviar: al editar una página no se guarda copia", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [make_entry(1)];
  await with_page(state, async (page) => {
    await start_editing(page);
    page.type("entry_content", "Editando");
    page.type("entry_title", "Otro título");
    // The copy is saved 400 ms after the last key; wait longer than that.
    await sleep(DEBOUNCE_WAIT_MILLISECONDS);
    assert_equal(localStorage.getItem(UNSENT_KEY), null);
  });
});
