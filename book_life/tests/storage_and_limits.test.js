// Tests of what the page keeps in the browser and of the limits it enforces,
// through the real page against the fake Supabase client.
//
// Where the expected values come from: the limits are the ones of section 5.1
// of docs/03-arquitectura.md and of the fields of section 4, written here as
// numbers and tried on both sides of the border (the limit itself must work and
// one more must be refused). The storage rules are the ones of CLAUDE.md 2.9:
// every key carries the project prefix, and a blocked or full storage must not
// break the page.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  data_calls,
  labels,
  make_chapter,
  make_entry,
  make_signed_in_state,
  make_uuid,
  with_page,
} from "./page_driver.js";

const MEGABYTE = 1024 * 1024;
const PREFIX = "book_life_";
const UNSENT_KEY = "book_life_unsent_page";

function make_state_with_entries(count) {
  const state = make_signed_in_state();
  state.tables.book_entries = Array.from(
    { length: count },
    (_, index) => make_entry(index + 1),
  );
  return state;
}

async function open_pages_screen(state, body) {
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
  });
}

const corrections = (entries) => ({
  format: "book_life_corrections",
  version: 1,
  entries,
});

const stored_keys = () =>
  Array.from(
    { length: localStorage.length },
    (_, index) => localStorage.key(index),
  );

// ---------------------------------------------------------------------------
// Browser storage
// ---------------------------------------------------------------------------

test("almacenamiento: al arrancar borra la sesión vieja y el borrador viejo, y no toca claves de otros proyectos", async () => {
  localStorage.setItem("otro_proyecto_clave", "no tocar");
  try {
    await with_page(make_signed_in_state(), (page) => {
      assert_equal(localStorage.getItem("book_life_auth"), null);
      assert_equal(localStorage.getItem("book_life_unsent_draft"), null);
      assert_equal(localStorage.getItem("otro_proyecto_clave"), "no tocar");
      assert_deep_equal(page.page_errors(), []);
    }, {
      seed_storage: {
        book_life_auth: "sesión vieja",
        book_life_unsent_draft: "borrador viejo",
      },
    });
  } finally {
    localStorage.removeItem("otro_proyecto_clave");
  }
});

test("almacenamiento: todo lo que la página guarda lleva el prefijo del proyecto", async () => {
  await with_page(make_signed_in_state(), async (page) => {
    const before = new Set(stored_keys());
    await page.go_to("write_screen");
    page.type("entry_content", "Un texto sin enviar.");
    page.type("entry_title", "Un título");
    await page.wait_for(
      () => localStorage.getItem(UNSENT_KEY) !== null,
      "the unsent copy",
    );
    const added = stored_keys().filter((key) => !before.has(key));
    assert_deep_equal(added, [UNSENT_KEY]);
    assert_true(added.every((key) => key.startsWith(PREFIX)), "the prefix");
  });
});

test("almacenamiento: si no se puede escribir en el navegador, el texto sigue en pantalla y guardar funciona", async () => {
  const state = make_signed_in_state();
  await with_page(state, async (page) => {
    await page.go_to("write_screen");
    page.fail_local_storage_writes();
    page.type("entry_content", "Texto que no se puede copiar.");
    await page.settle();
    // Past the wait of the copy: nothing happened and nothing broke.
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert_equal(localStorage.getItem(UNSENT_KEY), null);
    assert_equal(
      page.element("entry_content").value,
      "Texto que no se puede copiar.",
    );
    page.submit("write_form");
    await page.wait_for(
      () => state.tables.book_entries.length === 1,
      "the saved page",
    );
    assert_equal(
      state.tables.book_entries[0].content,
      "Texto que no se puede copiar.",
    );
  });
});

// ---------------------------------------------------------------------------
// Limits of the form fields
// ---------------------------------------------------------------------------

test("topes: los campos de texto llevan su maxlength", async () => {
  await with_page(make_signed_in_state(), (page) => {
    assert_equal(page.element("entry_content").maxLength, 50000);
    assert_equal(page.element("entry_title").maxLength, 200);
    assert_equal(page.element("chapter_title").maxLength, 100);
    assert_equal(page.element("cover_names").maxLength, 120);
  });
});

test("topes: el nombre de un capítulo de 100 letras se guarda y el de 101 se rechaza", async () => {
  const state = make_signed_in_state();
  state.tables.book_chapters = [make_chapter(1, "Otro", "2025-01-01")];
  await with_page(state, async (page) => {
    await page.go_to("chapters_screen");
    await page.wait_for(
      () => page.query_all("#chapters_list .list_item").length === 1,
      "the chapter list",
    );
    const mark = state.notes.length;
    page.type("chapter_title", "n".repeat(101));
    page.type("chapter_start_date", "2025-02-01");
    page.submit("chapter_form");
    assert_equal(
      page.text("chapter_error"),
      "El nombre puede tener hasta 100 letras.",
    );
    await page.settle();
    assert_deep_equal(labels(state, mark), []);

    page.type("chapter_title", "n".repeat(100));
    page.submit("chapter_form");
    await page.wait_for(
      () => state.tables.book_chapters.length === 2,
      "the saved chapter",
    );
    assert_equal(state.tables.book_chapters[1].title, "n".repeat(100));
  });
});

test("topes: los nombres de la portada de 120 letras se guardan y los de 121 se rechazan", async () => {
  const state = make_signed_in_state();
  await open_pages_screen(state, async (page) => {
    const mark = state.notes.length;
    page.type("cover_names", "n".repeat(121));
    page.submit("cover_form");
    assert_equal(
      page.text("cover_error"),
      "Los nombres pueden tener hasta 120 letras.",
    );
    assert_equal(page.element("cover_error").hidden, false);
    await page.settle();
    assert_deep_equal(labels(state, mark), []);
    assert_equal(page.element("cover_submit").disabled, false);

    page.type("cover_names", "n".repeat(120));
    page.submit("cover_form");
    await page.wait_for(
      () => !page.element("cover_success").hidden,
      "the success notice",
    );
    assert_equal(state.tables.book_settings[0].cover_names, "n".repeat(120));
  });
});

// ---------------------------------------------------------------------------
// Limits of the corrections file
// ---------------------------------------------------------------------------

test("topes: 500 correcciones se aceptan y 501 se rechazan", async () => {
  const make_file = (count) =>
    corrections(
      Array.from({ length: count }, (_, index) => ({
        id: make_uuid(index + 1),
        content: `Corregido ${index + 1}.`,
      })),
    );

  await open_pages_screen(make_state_with_entries(500), async (page) => {
    await page.review_corrections(make_file(500));
    assert_deep_equal(page.correction_errors(), []);
    assert_true(
      page.text("import_summary").startsWith("500 páginas cambiarán."),
      page.text("import_summary"),
    );
  });

  await open_pages_screen(make_state_with_entries(501), async (page) => {
    await page.review_corrections(make_file(501));
    assert_deep_equal(page.correction_errors(), [
      "Son demasiadas páginas de una vez. El máximo es 500.",
    ]);
    assert_equal(page.element("import_preview").hidden, true);
  });
});

test("topes: un título de 200 letras se acepta y uno de 201 se rechaza", async () => {
  await open_pages_screen(make_state_with_entries(1), async (page) => {
    await page.review_corrections(
      corrections([{ id: make_uuid(1), title: "t".repeat(200) }]),
    );
    assert_deep_equal(page.correction_errors(), []);
    assert_equal(page.element("import_preview").hidden, false);

    await page.review_corrections(
      corrections([{ id: make_uuid(1), title: "t".repeat(201) }]),
    );
    assert_deep_equal(page.correction_errors(), [
      'Corrección 1: "title" supera 200 caracteres.',
    ]);
  });
});

test("topes: un texto de 50 000 letras se acepta y uno de 50 001 se rechaza", async () => {
  await open_pages_screen(make_state_with_entries(1), async (page) => {
    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "x".repeat(50000) }]),
    );
    assert_deep_equal(page.correction_errors(), []);

    await page.review_corrections(
      corrections([{ id: make_uuid(1), content: "x".repeat(50001) }]),
    );
    assert_deep_equal(page.correction_errors(), [
      'Corrección 1: "content" supera 50000 caracteres.',
    ]);
  });
});

test("topes: un archivo de 2 MB se lee y uno de un byte más se rechaza sin llamar a la base", async () => {
  const state = make_state_with_entries(1);
  const json = JSON.stringify(
    corrections([{ id: make_uuid(1), content: "Corregido." }]),
  );
  const file_of_size = (bytes) =>
    new File([json + " ".repeat(bytes - json.length)], "correcciones.json", {
      type: "application/json",
    });

  await open_pages_screen(state, async (page) => {
    page.choose_file("import_file", file_of_size(2 * MEGABYTE));
    page.click("import_review");
    await page.wait_for(
      () => !page.element("import_preview").hidden,
      "the preview",
    );
    assert_deep_equal(page.correction_errors(), []);

    const mark = state.notes.length;
    page.choose_file("import_file", file_of_size(2 * MEGABYTE + 1));
    page.click("import_review");
    await page.wait_for(
      () => !page.element("import_error").hidden,
      "the error",
    );
    assert_deep_equal(page.correction_errors(), [
      "El archivo es demasiado grande. El máximo es 2 MB.",
    ]);
    assert_deep_equal(labels(state, mark), []);
  });
});

test("topes: las páginas del archivo se buscan de 100 en 100", async () => {
  const lookups = (state, mark) =>
    data_calls(state, mark).filter((item) => item.table === "book_entries")
      .map((item) => item.in_counts);
  const file_of = (count) =>
    corrections(
      Array.from({ length: count }, (_, index) => ({
        id: make_uuid(index + 1),
        content: `Corregido ${index + 1}.`,
      })),
    );

  const exact = make_state_with_entries(100);
  await open_pages_screen(exact, async (page) => {
    const mark = exact.notes.length;
    await page.review_corrections(file_of(100));
    assert_deep_equal(lookups(exact, mark), [[100]]);
  });

  const over = make_state_with_entries(101);
  await open_pages_screen(over, async (page) => {
    const mark = over.notes.length;
    await page.review_corrections(file_of(101));
    assert_deep_equal(lookups(over, mark), [[100], [1]]);
    assert_deep_equal(page.correction_errors(), []);
  });
});
