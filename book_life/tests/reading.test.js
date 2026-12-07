// Tests of the reading screen, through the real page (js/book.js) against the
// fake Supabase client.
//
// Where the expected values come from, written by hand from section 5.2 of
// docs/03-arquitectura.md and the plan:
// - The reading order is the date of the page, then the moment it was saved,
//   then order_index. The seeded pages have ties at each level and the expected
//   order is written out in the test.
// - "Entrada N de M": M is the number of seeded pages.
// - The book is asked for in chunks of 20 pages, and the next chunk is asked for
//   when the reader is 5 pages from the edge (offset 15 of 0 to 19, so offset 14
//   asks for nothing and offset 15 does).
// - A swipe turns the page from 48 pixels, and only if it is more horizontal
//   than vertical by a ratio of 1.5.
// - "hoja k de n" is not a number worked out by hand, because n depends on how
//   much text fits on the screen. The tests check properties: n is 2 or more for
//   a long text, k goes from 1 to n, no numbered word is lost or repeated, and
//   the next entry follows.
// - Chapter sheets: three chapters, the middle one without pages, are numbered
//   "Capítulo 1" and "Capítulo 2".
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  data_calls,
  DOUBLE_PAGE_SIZE,
  make_chapter,
  make_entry,
  make_signed_in_state,
  with_page,
} from "./page_driver.js";

const LOAD_ERROR =
  "No se pudo cargar esa parte del libro. Revisa tu internet e inténtalo de nuevo.";
const OFFLINE_FAILURE =
  "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";

function make_state_with_entries(count) {
  const state = make_signed_in_state();
  state.tables.book_entries = Array.from(
    { length: count },
    (_, index) => make_entry(index + 1),
  );
  return state;
}

const book_selects = (state, from_index) =>
  data_calls(state, from_index).filter((item) =>
    item.table === "book_entries" && item.operation === "select" &&
    !item.is_head
  );

const indicator = (page) => page.text("page_indicator");

async function wait_for_indicator(page, expected) {
  await page.wait_for(
    () =>
      indicator(page) === expected &&
      page.element("book").getAttribute("aria-busy") !== "true",
    `the indicator "${expected}" (now "${indicator(page)}")`,
  );
}

async function wait_for_book(page) {
  await page.wait_for(
    () =>
      !page.element("read_screen").hidden &&
      !page.element("book_viewport").hidden && indicator(page) !== "",
    "the open book",
  );
}

async function open_reading(state, body, options) {
  await with_page(state, async (page) => {
    page.click("open_reading_button");
    await wait_for_book(page);
    await body(page);
  }, options);
}

// The page in single mode, or both pages in double mode.
const page_texts = (page, selector) =>
  page.query_all(`#spread ${selector}`).map((item) => item.textContent);

async function jump_to(page, slot, expected) {
  page.type("page_slider", String(slot));
  await wait_for_indicator(page, expected);
}

async function next_page(page, expected) {
  page.click("page_next");
  await wait_for_indicator(page, expected);
}

async function previous_page(page, expected) {
  page.click("page_prev");
  await wait_for_indicator(page, expected);
}

// A turn that was refused leaves the page busy for no time at all.
async function assert_no_turn(page, expected_indicator) {
  await page.settle();
  assert_equal(page.element("book").getAttribute("aria-busy"), "false");
  assert_equal(indicator(page), expected_indicator);
}

// ---------------------------------------------------------------------------
// Cover, end and order
// ---------------------------------------------------------------------------

test("lectura: abre en la portada con el título y los nombres de las cuentas, y pide solo lo mínimo", async () => {
  const state = make_state_with_entries(3);
  await with_page(state, async (page) => {
    const mark = state.notes.length;
    page.click("open_reading_button");
    await wait_for_book(page);
    assert_equal(indicator(page), "Portada");
    assert_deep_equal(page_texts(page, ".cover_title"), ["Libro de vida"]);
    assert_deep_equal(page_texts(page, ".cover_names"), ["Ana y Beto"]);
    assert_equal(page.query_all("#spread .cover_emblem").length, 1);
    assert_equal(page.element("book").dataset.mode, "single");
    assert_equal(page.element("page_prev").disabled, true);
    assert_equal(page.element("page_next").disabled, false);
    assert_equal(page.element("page_slider").max, "4");
    assert_equal(page.element("page_slider").value, "0");

    // Only a count (no rows) and the first chunk of 20.
    const requests = data_calls(state, mark).filter((item) =>
      item.table === "book_entries"
    );
    assert_deep_equal(
      requests.map((item) => [item.is_head, item.range]),
      [[true, null], [false, [0, 19]]],
    );
  });
});

test("lectura: la portada muestra la foto y los nombres guardados", async () => {
  const state = make_state_with_entries(1);
  state.tables.book_settings = [{
    id: 1,
    cover_names: "Para siempre",
    cover_photo_path: "cover/c.jpg",
  }];
  state.files.set("cover/c.jpg", new Blob(["foto"]));
  await open_reading(state, async (page) => {
    assert_deep_equal(page_texts(page, ".cover_names"), ["Para siempre"]);
    assert_equal(page.query_all("#spread .cover_emblem").length, 0);
    const image = page.query("#spread .page_photo img");
    await page.wait_for(
      () => image.src.endsWith("#cover%2Fc.jpg") && !image.hidden,
      "the cover photo",
    );
  });
});

test("lectura: sin páginas lo dice y no muestra el libro", async () => {
  await with_page(make_state_with_entries(0), async (page) => {
    page.click("open_reading_button");
    await page.wait_for(
      () =>
        page.text("reader_status") !== "Abriendo el libro..." &&
        page.text("reader_status") !== "",
      "the notice",
    );
    assert_equal(
      page.text("reader_status"),
      "El libro aún no tiene páginas. Escribe la primera desde “Escribir en el libro”.",
    );
    assert_equal(page.element("book_viewport").hidden, true);
  });
});

test("lectura: lee en orden de fecha, luego de momento de guardado y luego de order_index", async () => {
  const state = make_signed_in_state();
  // Seeded out of reading order on purpose. The expected order is: Primera,
  // Segunda, Tercera (same day; the first was saved earlier, the other two at
  // the same moment and the lower order_index goes first), Cuarta (a later day)
  // and Quinta (no date: it goes by the day it was saved, in 2026).
  state.tables.book_entries = [
    make_entry(1, {
      title: "Cuarta",
      entry_date: "2025-03-02",
      created_at: "2026-01-01T10:00:00.000Z",
      order_index: 1,
      sort_date: "2025-03-02",
    }),
    make_entry(2, {
      title: "Segunda",
      entry_date: "2025-03-01",
      created_at: "2026-01-02T10:00:00.000Z",
      order_index: 2,
      sort_date: "2025-03-01",
    }),
    make_entry(3, {
      title: "Primera",
      entry_date: "2025-03-01",
      created_at: "2026-01-01T09:00:00.000Z",
      order_index: 3,
      sort_date: "2025-03-01",
    }),
    make_entry(4, {
      title: "Tercera",
      entry_date: "2025-03-01",
      created_at: "2026-01-02T10:00:00.000Z",
      order_index: 5,
      sort_date: "2025-03-01",
    }),
    make_entry(5, {
      title: "Quinta",
      entry_date: null,
      created_at: "2026-01-05T15:00:00.000Z",
      order_index: 1,
      sort_date: "2026-01-05",
    }),
  ];
  await open_reading(state, async (page) => {
    const read = [];
    for (let slot = 1; slot <= 5; slot += 1) {
      await jump_to(page, slot, `Entrada ${slot} de 5`);
      read.push(page_texts(page, ".page_heading")[0]);
    }
    assert_deep_equal(read, [
      "Primera",
      "Segunda",
      "Tercera",
      "Cuarta",
      "Quinta",
    ]);
    // The one without a date shows no date line.
    assert_equal(page.query_all("#spread .page_date").length, 0);
  });
});

test("lectura: cada entrada muestra su fecha, su título y su texto", async () => {
  const state = make_state_with_entries(3);
  state.tables.book_entries[1].entry_date_end = "2025-01-05";
  await open_reading(state, async (page) => {
    await jump_to(page, 1, "Entrada 1 de 3");
    assert_deep_equal(page_texts(page, ".page_date"), ["1 de enero de 2025"]);
    assert_deep_equal(page_texts(page, ".page_heading"), ["Título 1"]);
    assert_deep_equal(page_texts(page, ".page_paragraph"), [
      "Texto inventado 1.",
    ]);
    assert_equal(page.text("page_indicator"), "Entrada 1 de 3");
    await jump_to(page, 2, "Entrada 2 de 3");
    assert_deep_equal(page_texts(page, ".page_date"), [
      "2 al 5 de enero de 2025",
    ]);
  });
});

test("lectura: un texto con líneas en blanco son párrafos y solo el primero lleva letra capital", async () => {
  const state = make_state_with_entries(1);
  state.tables.book_entries[0].content = "Uno.\n\n\n\nDos.\n\nTres.";
  await open_reading(state, async (page) => {
    await jump_to(page, 1, "Entrada 1 de 1");
    assert_deep_equal(page_texts(page, ".page_paragraph"), [
      "Uno.",
      "Dos.",
      "Tres.",
    ]);
    assert_deep_equal(
      page.query_all("#spread .page_paragraph").map((item) =>
        item.classList.contains("has_drop_cap")
      ),
      [true, false, false],
    );
  });
});

test("lectura: una entrada con foto deja su marco, y la foto aparece cuando llega el enlace", async () => {
  const state = make_state_with_entries(1);
  state.tables.book_entries[0].image_path = "pages/f.jpg";
  state.files.set("pages/f.jpg", new Blob(["foto"]));
  await open_reading(state, async (page) => {
    await jump_to(page, 1, "Entrada 1 de 1");
    const image = page.query("#spread .page_photo img");
    await page.wait_for(
      () => image.src.endsWith("#pages%2Ff.jpg") && !image.hidden,
      "the photo",
    );
  });
});

test("lectura: si el archivo de la foto no existe queda el marco con su icono, sin errores", async () => {
  const state = make_state_with_entries(1);
  state.tables.book_entries[0].image_path = "pages/falta.jpg";
  await open_reading(state, async (page) => {
    await jump_to(page, 1, "Entrada 1 de 1");
    await page.wait_for(
      () => state.notes.some((item) => item.path === "pages/falta.jpg"),
      "the link request",
    );
    await page.settle();
    assert_equal(page.query("#spread .page_photo img").hidden, true);
    assert_equal(page.query_all("#spread .page_photo_icon").length, 1);
  });
});

// ---------------------------------------------------------------------------
// Turning pages, slider, keys and swipes
// ---------------------------------------------------------------------------

test("lectura: siguiente y anterior recorren portada, entradas y página final, y se bloquean en los extremos", async () => {
  const state = make_state_with_entries(2);
  await open_reading(state, async (page) => {
    await next_page(page, "Entrada 1 de 2");
    assert_equal(page.element("page_prev").disabled, false);
    await next_page(page, "Entrada 2 de 2");
    await next_page(page, "Final");
    assert_equal(page.element("page_next").disabled, true);
    assert_deep_equal(page_texts(page, ".cover_title"), ["Continuará…"]);
    await previous_page(page, "Entrada 2 de 2");
    await previous_page(page, "Entrada 1 de 2");
    await previous_page(page, "Portada");
    assert_equal(page.element("page_prev").disabled, true);
  });
});

test("lectura: la barra muestra el texto al arrastrar sin pedir datos, y salta al soltar", async () => {
  const state = make_state_with_entries(25);
  await open_reading(state, async (page) => {
    const mark = state.notes.length;
    const slider = page.element("page_slider");
    slider.value = "22";
    slider.dispatchEvent(new page.win.Event("input", { bubbles: true }));
    assert_equal(indicator(page), "Entrada 22 de 25");
    await page.settle();
    assert_deep_equal(book_selects(state, mark).map((item) => item.range), []);
    assert_equal(page.text("page_indicator"), "Entrada 22 de 25");

    slider.dispatchEvent(new page.win.Event("change", { bubbles: true }));
    await page.wait_for(
      () =>
        page.query_all("#spread .page_heading").length === 1 &&
        page.query("#spread .page_heading").textContent === "Título 22",
      "the jump",
    );
    assert_deep_equal(
      book_selects(state, mark).map((item) => item.range),
      [[20, 39]],
    );
  });
});

test("lectura: la barra muestra Portada en el principio y Final en el otro extremo", async () => {
  const state = make_state_with_entries(3);
  await open_reading(state, async (page) => {
    page.type("page_slider", "4");
    await wait_for_indicator(page, "Final");
    assert_equal(page.element("page_next").disabled, true);
    page.type("page_slider", "0");
    await wait_for_indicator(page, "Portada");
    assert_equal(page.element("page_prev").disabled, true);
  });
});

test("lectura: las teclas Home, End y las flechas mueven el libro, y con Ctrl no hacen nada", async () => {
  const state = make_state_with_entries(3);
  await open_reading(state, async (page) => {
    page.press("End");
    await wait_for_indicator(page, "Final");
    page.press("Home");
    await wait_for_indicator(page, "Portada");

    page.press("ArrowRight", { ctrlKey: true });
    await assert_no_turn(page, "Portada");
    page.press("PageDown", { altKey: true });
    await assert_no_turn(page, "Portada");
    page.press("ArrowLeft");
    await assert_no_turn(page, "Portada");

    page.press("ArrowRight");
    await wait_for_indicator(page, "Entrada 1 de 3");
    page.press("PageUp");
    await wait_for_indicator(page, "Portada");
  });
});

test("lectura: una tecla escrita en un campo no pasa la hoja", async () => {
  await open_reading(make_state_with_entries(2), async (page) => {
    // The slider handles its own arrows, so the page must not turn as well.
    page.press("ArrowRight", { target_id: "page_slider" });
    await assert_no_turn(page, "Portada");
  });
});

test("lectura: deslizar 47 píxeles no pasa la hoja, 48 sí", async () => {
  await open_reading(make_state_with_entries(2), async (page) => {
    page.swipe(-47, 0);
    await assert_no_turn(page, "Portada");
    page.swipe(-48, 0);
    await wait_for_indicator(page, "Entrada 1 de 2");
    page.swipe(47, 0);
    await assert_no_turn(page, "Entrada 1 de 2");
    page.swipe(48, 0);
    await wait_for_indicator(page, "Portada");
  });
});

test("lectura: deslizar solo cuenta si es más horizontal que vertical por 1,5, y el mouse no desliza", async () => {
  await open_reading(make_state_with_entries(2), async (page) => {
    // 60 across and 40 down is exactly 1.5 times: not enough.
    page.swipe(-60, 40);
    await assert_no_turn(page, "Portada");
    page.swipe(-60, -40);
    await assert_no_turn(page, "Portada");
    page.swipe(-100, 0, "mouse");
    await assert_no_turn(page, "Portada");
    page.swipe(0, -300);
    await assert_no_turn(page, "Portada");
    // 60 across and 39 down is more than 1.5 times.
    page.swipe(-60, 39);
    await wait_for_indicator(page, "Entrada 1 de 2");
  });
});

// ---------------------------------------------------------------------------
// Chunks of 20
// ---------------------------------------------------------------------------

test("lectura: el trozo siguiente se pide al llegar a 5 del borde, no antes (offset 14 no, offset 15 sí)", async () => {
  const state = make_state_with_entries(45);
  await open_reading(state, async (page) => {
    const mark = state.notes.length;
    await jump_to(page, 15, "Entrada 15 de 45");
    await page.settle();
    assert_deep_equal(book_selects(state, mark).map((item) => item.range), []);
    await jump_to(page, 16, "Entrada 16 de 45");
    await page.wait_for(
      () => book_selects(state, mark).length === 1,
      "the next chunk",
    );
    assert_deep_equal(
      book_selects(state, mark).map((item) => item.range),
      [[20, 39]],
    );
  });
});

test("lectura: los trozos lejanos se sueltan y se vuelven a pedir al regresar", async () => {
  const state = make_state_with_entries(45);
  await open_reading(state, async (page) => {
    const mark = state.notes.length;
    await jump_to(page, 16, "Entrada 16 de 45");
    await page.wait_for(
      () => book_selects(state, mark).length === 1,
      "chunk 1",
    );
    await jump_to(page, 45, "Entrada 45 de 45");
    await page.wait_for(
      () => book_selects(state, mark).length === 2,
      "chunk 2",
    );
    await jump_to(page, 1, "Entrada 1 de 45");
    await page.wait_for(
      () => book_selects(state, mark).length === 3,
      "chunk 0 again",
    );
    assert_deep_equal(
      book_selects(state, mark).map((item) => item.range),
      [[20, 39], [40, 59], [0, 19]],
    );
  });
});

test("lectura: la entrada 20 está en el primer trozo y la 21 en el segundo", async () => {
  const state = make_state_with_entries(25);
  await open_reading(state, async (page) => {
    await jump_to(page, 20, "Entrada 20 de 25");
    assert_deep_equal(page_texts(page, ".page_heading"), ["Título 20"]);
    await jump_to(page, 21, "Entrada 21 de 25");
    assert_deep_equal(page_texts(page, ".page_heading"), ["Título 21"]);
    assert_deep_equal(
      book_selects(state, 0).map((item) => item.range).slice(0, 2),
      [[0, 19], [20, 39]],
    );
  });
});

// ---------------------------------------------------------------------------
// Failures
// ---------------------------------------------------------------------------

test("lectura: si el resumen falla avisa con Reintentar, y reintentar abre el libro", async () => {
  const state = make_state_with_entries(2);
  state.failures.push({
    table: "book_entries",
    operation: "select",
    when: (query) => query.options.head,
    error: { message: "Failed to fetch" },
    once: true,
  });
  await with_page(state, async (page) => {
    page.click("open_reading_button");
    await page.wait_for(
      () => page.text("reader_status") === OFFLINE_FAILURE,
      "the failure notice",
    );
    assert_equal(page.element("reader_retry").hidden, false);
    assert_equal(page.element("book_viewport").hidden, true);
    page.click("reader_retry");
    await wait_for_book(page);
    assert_equal(indicator(page), "Portada");
    assert_equal(page.text("reader_status"), "");
  });
});

test("lectura: si el primer trozo falla avisa con Reintentar, y reintentar abre el libro", async () => {
  const state = make_state_with_entries(2);
  state.failures.push({
    table: "book_entries",
    operation: "select",
    when: (query) => query.window !== null,
    error: { message: "boom" },
    once: true,
  });
  await with_page(state, async (page) => {
    page.click("open_reading_button");
    await page.wait_for(
      () => page.text("reader_status") === LOAD_ERROR,
      "the failure notice",
    );
    assert_equal(page.element("reader_retry").hidden, false);
    page.click("reader_retry");
    await wait_for_book(page);
    assert_equal(indicator(page), "Portada");
  });
});

test("lectura: si un trozo falla al pasar de hoja, no cambia nada, avisa y se puede volver a intentar", async () => {
  const state = make_state_with_entries(45);
  await open_reading(state, async (page) => {
    // The second chunk is wanted twice (a quiet request ahead of time and the
    // turn itself), so both fail; the third try works.
    for (let count = 0; count < 2; count += 1) {
      state.failures.push({
        table: "book_entries",
        operation: "select",
        when: (query) => query.window?.first === 20,
        error: { message: "boom" },
        once: true,
      });
    }
    await jump_to(page, 20, "Entrada 20 de 45");
    await page.wait_for(
      () => state.failures.length === 1,
      "the quiet request to fail",
    );
    await page.settle();
    page.click("page_next");
    await page.wait_for(
      () => page.text("reader_status") === LOAD_ERROR,
      "the failure notice",
    );
    assert_equal(indicator(page), "Entrada 20 de 45");
    assert_equal(page.element("page_next").disabled, false);
    assert_equal(page.element("page_prev").disabled, false);
    await next_page(page, "Entrada 21 de 45");
    assert_equal(page.text("reader_status"), "");
  });
});

// ---------------------------------------------------------------------------
// Sheets of a long entry
// ---------------------------------------------------------------------------

test("lectura: un texto largo se reparte en hojas sin perder ni repetir palabras, y después viene la entrada siguiente", async () => {
  const words = Array.from(
    { length: 350 },
    (_, index) => `palabra${String(index + 1).padStart(3, "0")}`,
  );
  const state = make_state_with_entries(2);
  state.tables.book_entries[0].content = words.join(" ");
  await open_reading(state, async (page) => {
    page.click("page_next");
    await page.wait_for(
      () => /^Entrada 1 de 2 · hoja 1 de \d+$/.test(indicator(page)),
      "the first sheet",
    );
    const sheets = Number(/hoja 1 de (\d+)/.exec(indicator(page))[1]);
    assert_true(sheets >= 2, `a long text gives ${sheets} sheets`);

    const read = [];
    for (let sheet = 1; sheet <= sheets; sheet += 1) {
      if (sheet > 1) {
        await next_page(page, `Entrada 1 de 2 · hoja ${sheet} de ${sheets}`);
      }
      read.push(...page_texts(page, ".page_paragraph").join(" ").split(/\s+/));
      assert_equal(
        page.query("#spread .page_number").textContent,
        `1 · ${sheet}/${sheets}`,
      );
      assert_equal(
        page.query("#spread .page").getAttribute("aria-label"),
        `Entrada 1, hoja ${sheet}`,
      );
      assert_equal(
        page.query_all("#spread .page_heading").length,
        sheet === 1 ? 1 : 0,
      );
    }
    assert_deep_equal(read, words);

    await next_page(page, "Entrada 2 de 2");
    assert_deep_equal(page_texts(page, ".page_heading"), ["Título 2"]);
  });
});

// ---------------------------------------------------------------------------
// Chapter sheets
// ---------------------------------------------------------------------------

// Five pages: 1, 2 and 3 January, then 10 and 11 January. Three chapters; the
// one that starts on 5 January has no pages.
function make_state_with_chapters() {
  const state = make_signed_in_state();
  const days = [
    "2025-01-01",
    "2025-01-02",
    "2025-01-03",
    "2025-01-10",
    "2025-01-11",
  ];
  state.tables.book_entries = days.map((day, index) =>
    make_entry(index + 1, { entry_date: day, sort_date: day })
  );
  state.tables.book_chapters = [
    make_chapter(1, "Primera etapa", "2025-01-01"),
    make_chapter(2, "Etapa vacía", "2025-01-05"),
    make_chapter(3, "Tercera etapa", "2025-01-10"),
  ];
  return state;
}

test("lectura: cada capítulo con páginas abre con su hoja, y el vacío no aparece ni gasta número", async () => {
  await open_reading(make_state_with_chapters(), async (page) => {
    await jump_to(page, 1, "Capítulo 1: Primera etapa");
    assert_deep_equal(page_texts(page, ".chapter_number"), ["Capítulo 1"]);
    assert_deep_equal(page_texts(page, ".cover_title"), ["Primera etapa"]);
    assert_equal(page.query_all("#spread .page_heading").length, 0);

    await jump_to(page, 2, "Entrada 2 de 5");
    await jump_to(page, 4, "Capítulo 2: Tercera etapa");
    assert_deep_equal(page_texts(page, ".chapter_number"), ["Capítulo 2"]);
    assert_deep_equal(page_texts(page, ".cover_title"), ["Tercera etapa"]);

    await jump_to(page, 5, "Entrada 5 de 5");
  });
});

test("lectura: la hoja del capítulo va justo antes de su primera entrada, tanto al avanzar como al retroceder", async () => {
  await open_reading(make_state_with_chapters(), async (page) => {
    await jump_to(page, 1, "Capítulo 1: Primera etapa");
    await next_page(page, "Entrada 1 de 5");
    await previous_page(page, "Capítulo 1: Primera etapa");
    await previous_page(page, "Portada");
  });
});

test("lectura: si los capítulos fallan, el libro se lee igual, sin hojas de capítulo", async () => {
  const state = make_state_with_chapters();
  state.failures.push({
    rpc: "book_chapter_list",
    error: { message: "boom" },
    once: true,
  });
  await open_reading(state, async (page) => {
    await jump_to(page, 1, "Entrada 1 de 5");
    assert_equal(page.query_all("#spread .chapter_number").length, 0);
    await jump_to(page, 4, "Entrada 4 de 5");
  });
});

// ---------------------------------------------------------------------------
// Two pages at once
// ---------------------------------------------------------------------------

test("doble página: portada, parejas de entradas y página final, con su texto de indicador", async () => {
  await open_reading(make_state_with_entries(4), async (page) => {
    assert_equal(page.element("book").dataset.mode, "double");
    assert_equal(page.query_all("#spread .page_left").length, 1);
    assert_equal(page.query_all("#spread .page_right").length, 1);
    assert_equal(page.query_all("#spread .spine").length, 1);
    // The left page of the cover view is the blank inside of the cover.
    assert_equal(
      page.query("#spread .page_left").classList.contains("is_blank"),
      true,
    );
    assert_equal(indicator(page), "Portada");

    await next_page(page, "Entradas 1 y 2 de 4");
    assert_deep_equal(page_texts(page, ".page_heading"), [
      "Título 1",
      "Título 2",
    ]);
    await next_page(page, "Entradas 3 y 4 de 4");
    assert_deep_equal(page_texts(page, ".page_heading"), [
      "Título 3",
      "Título 4",
    ]);
    await next_page(page, "Final");
    assert_equal(page.element("page_next").disabled, true);
    await previous_page(page, "Entradas 3 y 4 de 4");
  }, DOUBLE_PAGE_SIZE);
});

test("doble página: con un número impar de entradas la última queda frente a la página final", async () => {
  await open_reading(make_state_with_entries(3), async (page) => {
    await next_page(page, "Entradas 1 y 2 de 3");
    await next_page(page, "Entrada 3 de 3");
    assert_deep_equal(page_texts(page, ".page_heading"), ["Título 3"]);
    assert_deep_equal(page_texts(page, ".cover_title"), ["Continuará…"]);
    assert_equal(page.element("page_next").disabled, true);
  }, DOUBLE_PAGE_SIZE);
});

test("doble página: Home lleva a la portada con la tapa en blanco y End a la página final", async () => {
  await open_reading(make_state_with_entries(4), async (page) => {
    page.press("End");
    await wait_for_indicator(page, "Final");
    page.press("Home");
    await wait_for_indicator(page, "Portada");
    assert_equal(
      page.query("#spread .page_left").classList.contains("is_blank"),
      true,
    );
  }, DOUBLE_PAGE_SIZE);
});

// ---------------------------------------------------------------------------
// With motion (the page is told the person did not ask for less motion)
// ---------------------------------------------------------------------------

test("con movimiento: la hoja gira mientras se pasa y no queda ninguna al terminar", async () => {
  const state = make_state_with_entries(2);
  state.reduced_motion = false;
  await open_reading(state, async (page) => {
    page.click("page_next");
    await page.wait_for(
      () => page.query("#leaf_layer .leaf_single_forward") !== null,
      "the turning leaf",
    );
    assert_equal(page.element("book").getAttribute("aria-busy"), "true");
    assert_equal(page.element("page_next").disabled, true);
    await wait_for_indicator(page, "Entrada 1 de 2");
    assert_equal(page.query_all("#leaf_layer .leaf").length, 0);

    page.click("page_prev");
    await page.wait_for(
      () => page.query("#leaf_layer .leaf_single_backward") !== null,
      "the leaf going back",
    );
    await wait_for_indicator(page, "Portada");
  });
});

test("con movimiento: en doble página la hoja tiene frente y reverso", async () => {
  const state = make_state_with_entries(4);
  state.reduced_motion = false;
  await open_reading(state, async (page) => {
    page.click("page_next");
    await page.wait_for(
      () => page.query("#leaf_layer .leaf_forward") !== null,
      "the turning leaf",
    );
    assert_equal(page.query_all("#leaf_layer .leaf_face").length, 2);
    await wait_for_indicator(page, "Entradas 1 y 2 de 4");
    assert_equal(page.query_all("#leaf_layer .leaf").length, 0);
  }, DOUBLE_PAGE_SIZE);
});

test("con movimiento: al llegar a la página final cae la celebración, y se quita al salir; con menos movimiento no sale", async () => {
  const animated = make_state_with_entries(2);
  animated.reduced_motion = false;
  await open_reading(animated, async (page) => {
    assert_equal(page.element("end_celebration").hidden, true);
    page.press("End");
    await wait_for_indicator(page, "Final");
    assert_equal(page.element("end_celebration").hidden, false);
    page.press("Home");
    await wait_for_indicator(page, "Portada");
    assert_equal(page.element("end_celebration").hidden, true);
  });

  await open_reading(make_state_with_entries(2), async (page) => {
    page.press("End");
    await wait_for_indicator(page, "Final");
    assert_equal(page.element("end_celebration").hidden, true);
  });
});
