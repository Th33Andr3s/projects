// Tests of hostile text (security, guide I.4 and W-44), through the real page
// (js/main.js, js/pages.js, js/book.js, js/chapters.js) against the fake
// Supabase client.
//
// Written by the tester, apart from the tests of the developer. The rule they
// protect: what a person types is data. It is shown exactly as typed, as text,
// and it never becomes an element, an attribute or a script of the page.
//
// Where the expected values come from: the hostile strings below are written by
// hand. The expectation is the same in every test: the text node holds the
// string character by character, and the page has no element that the string
// could have created (img, script, b, a, iframe, svg) and no `on...` attribute.
// `globalThis.hostile_ran` is set by the strings if a script or an `onerror`
// handler ever runs inside the page under test.
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";
import {
  BETO,
  make_chapter,
  make_entry,
  make_signed_in_state,
  make_state,
  make_uuid,
  with_page,
} from "./page_driver.js";

const HOSTILE_TITLE =
  '<img src="x" onerror="globalThis.hostile_ran=true">Título <b>fuerte</b>';
const HOSTILE_CONTENT =
  '<script>globalThis.hostile_ran=true</script><a href="javascript:globalThis.hostile_ran=true">enlace</a> &amp; fin';
const HOSTILE_NAME = '<svg onload="globalThis.hostile_ran=true"></svg>Beto';

// Elements that a hostile string could create. The tests seed no photos, so the
// parts of the screen they check hold none of these.
const FORBIDDEN_ELEMENTS = "img, script, b, a, iframe, svg, object, embed";

// Fails if the part of the page under `root_selector` holds an element that
// came from the person's text, or if anything ran.
function assert_inert(page, root_selector, message) {
  const root = page.query(root_selector);
  if (!root) throw new Error(`${message}: no element ${root_selector}`);
  const created = [...root.querySelectorAll(FORBIDDEN_ELEMENTS)];
  assert_deep_equal(
    created.map((element) => element.outerHTML),
    [],
    `${message}: elements created from text`,
  );
  const with_handlers = [root, ...root.querySelectorAll("*")].filter(
    (element) =>
      [...element.attributes].some((attribute) =>
        attribute.name.startsWith("on")
      ),
  );
  assert_deep_equal(
    with_handlers.map((element) => element.outerHTML),
    [],
    `${message}: event handler attributes`,
  );
  assert_equal(page.win.hostile_ran, undefined, `${message}: code ran`);
  assert_deep_equal(page.page_errors(), [], `${message}: page errors`);
}

function make_hostile_state() {
  const state = make_signed_in_state();
  state.tables.profiles = state.tables.profiles.map((profile) =>
    profile.id === BETO.id
      ? { ...profile, display_name: HOSTILE_NAME }
      : profile
  );
  state.tables.book_entries = [
    make_entry(1, {
      title: HOSTILE_TITLE,
      content: HOSTILE_CONTENT,
      author_id: BETO.id,
    }),
  ];
  return state;
}

test("texto hostil: la lista de páginas lo muestra como texto, sin crear elementos", async () => {
  await with_page(make_hostile_state(), async (page) => {
    await page.go_to("pages_screen");
    await page.wait_for(
      () => page.text("pages_summary").startsWith("Páginas del libro ("),
      "the list",
    );
    assert_equal(
      page.query("#pages_list .list_item_title").textContent,
      HOSTILE_TITLE,
    );
    assert_equal(
      page.query("#pages_list .list_item_content").textContent,
      HOSTILE_CONTENT,
    );
    assert_inert(page, "#pages_list", "list");
  });
});

test("texto hostil: la lectura de una entrada lo muestra como texto", async () => {
  await with_page(make_hostile_state(), async (page) => {
    page.click("open_reading_button");
    await page.wait_for(
      () =>
        !page.element("book_viewport").hidden &&
        page.text("page_indicator") !== "",
      "the open book",
    );
    page.type("page_slider", "1");
    await page.wait_for(
      () =>
        page.text("page_indicator") === "Entrada 1 de 1" &&
        page.element("book").getAttribute("aria-busy") !== "true",
      "the first entry",
    );
    const shown = page.text("spread");
    assert_equal(
      shown.includes(HOSTILE_TITLE),
      true,
      "the title appears as typed",
    );
    assert_equal(
      shown.includes(HOSTILE_CONTENT),
      true,
      "the content appears as typed",
    );
    assert_inert(page, "#spread", "reading");
  });
});

test("texto hostil: el nombre de un capítulo, en la lista y en su hoja del libro, es solo texto", async () => {
  const state = make_hostile_state();
  state.tables.book_chapters = [make_chapter(1, HOSTILE_TITLE, "2025-01-01")];
  await with_page(state, async (page) => {
    await page.go_to("chapters_screen");
    await page.wait_for(
      () =>
        page.text("chapters_status") !== "" &&
        page.text("chapters_status") !== "Cargando...",
      "the chapter list",
    );
    assert_equal(
      page.query("#chapters_list .chapter_name").textContent,
      HOSTILE_TITLE,
    );
    assert_inert(page, "#chapters_list", "chapter list");

    await page.go_to("home_screen");
    page.click("open_reading_button");
    await page.wait_for(
      () =>
        !page.element("book_viewport").hidden &&
        page.text("page_indicator") !== "",
      "the open book",
    );
    page.type("page_slider", "1");
    await page.wait_for(
      () =>
        page.text("page_indicator") === `Capítulo 1: ${HOSTILE_TITLE}` &&
        page.element("book").getAttribute("aria-busy") !== "true",
      "the chapter sheet",
    );
    assert_equal(
      page.query("#spread .cover_title").textContent,
      HOSTILE_TITLE,
    );
    assert_inert(page, "#spread", "chapter sheet");
  });
});

test("texto hostil: el nombre del perfil en el saludo es solo texto", async () => {
  const state = make_state();
  state.tables.profiles = state.tables.profiles.map((profile) =>
    profile.id === BETO.id
      ? { ...profile, display_name: HOSTILE_NAME }
      : profile
  );
  await with_page(state, async (page) => {
    page.type("login_email", BETO.email);
    page.type("login_password", BETO.password);
    page.submit("login_form");
    await page.wait_for(
      () => page.visible_screens().includes("home_screen"),
      "the home screen",
    );
    assert_equal(page.text("home_greeting"), `Hola, ${HOSTILE_NAME}.`);
    assert_inert(page, "#home_screen", "greeting");
  });
});

test("texto hostil: el resumen de las correcciones lo muestra como texto", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [make_entry(1)];
  await with_page(state, async (page) => {
    await page.go_to("pages_screen");
    await page.wait_for(
      () => page.text("pages_summary").startsWith("Páginas del libro ("),
      "the list",
    );
    await page.review_corrections({
      format: "book_life_corrections",
      version: 1,
      entries: [{
        id: make_uuid(1),
        title: HOSTILE_TITLE,
        content: HOSTILE_CONTENT,
      }],
    });
    assert_equal(
      page.query_all("#import_list li").length > 0,
      true,
      "the summary lists the page",
    );
    assert_inert(page, "#import_preview", "corrections summary");
  });
});

test("texto hostil: la descarga del libro guarda el texto tal cual, sin escapar ni cambiar", async () => {
  await with_page(make_hostile_state(), async (page) => {
    await page.go_to("pages_screen");
    await page.wait_for(
      () => page.text("pages_summary").startsWith("Páginas del libro ("),
      "the list",
    );
    page.click("export_book");
    const file = await page.read_download(0);
    assert_equal(file.entries[0].title, HOSTILE_TITLE);
    assert_equal(file.entries[0].content, HOSTILE_CONTENT);
    assert_equal(file.entries[0].author_name, HOSTILE_NAME);
  });
});
