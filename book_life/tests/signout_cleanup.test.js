// Tests of what stays in the page after signing out, through the real page
// (js/main.js and the screens it resets) against the fake Supabase client.
//
// Written by the tester. The rule they protect (plan of phase 6 and CLAUDE.md
// 2.9): without a session the page shows no data of the book. The test of the
// developer reads `document.body.innerText`, which leaves out whatever is
// hidden, so a screen that keeps its text in the page after signing out would
// pass it. These read `textContent` of the whole document and the value of
// every field.
//
// Where the expected values come from: the marker "ZQX" is written by hand in
// every text that the test seeds or types (titles, contents, chapter name, cover
// names, a half-written page). After signing out, the marker must be nowhere in
// the page: not in a visible element, not in a hidden one and not in a field.
import { assert_equal, test } from "./test_runner.js";
import {
  make_chapter,
  make_entry,
  make_signed_in_state,
  with_page,
} from "./page_driver.js";

const MARKER = "ZQX";

// Describes every place of the page that still holds the marker.
function leftovers(page) {
  const found = [];
  const holders = [...page.doc.body.querySelectorAll("*")].filter((element) =>
    [...element.childNodes].some((node) =>
      node.nodeType === 3 && node.textContent.includes(MARKER)
    )
  );
  found.push(
    ...holders.map((element) => `text in #${element.id} .${element.className}`),
  );
  for (const element of page.query_all("*")) {
    for (const attribute of element.attributes) {
      if (attribute.value.includes(MARKER)) {
        found.push(`attribute ${attribute.name} of #${element.id}`);
      }
    }
  }
  for (const field of page.query_all("input, textarea")) {
    if (String(field.value).includes(MARKER)) {
      found.push(`value of #${field.id}`);
    }
  }
  return found;
}

function make_secret_state() {
  const state = make_signed_in_state();
  state.tables.book_entries = [
    make_entry(1, {
      title: `${MARKER} título 1`,
      content: `${MARKER} texto 1`,
    }),
    make_entry(2, {
      title: `${MARKER} título 2`,
      content: `${MARKER} texto 2`,
    }),
  ];
  state.tables.book_chapters = [
    make_chapter(1, `${MARKER} capítulo`, "2025-01-01"),
  ];
  state.tables.book_settings = [{
    id: 1,
    cover_names: `${MARKER} nombres`,
    cover_photo_path: null,
  }];
  return state;
}

// Visits every screen that holds data, ends the reading on the sheet that the
// slot names, goes home and signs out. Returns what is left in the page.
async function leftovers_after_signing_out(final_slot, final_indicator_start) {
  let result = null;
  await with_page(make_secret_state(), async (page) => {
    await page.wait_for(
      () => page.text("home_greeting") === "Hola, Ana.",
      "the greeting",
    );

    await page.go_to("pages_screen");
    await page.wait_for(
      () =>
        page.query_all("#pages_list .list_item").length === 2 &&
        page.element("cover_names").value !== "",
      "the list and the cover panel",
    );
    await page.go_to("home_screen");

    await page.go_to("chapters_screen");
    await page.wait_for(
      () => page.query_all("#chapters_list .list_item").length === 1,
      "the chapter list",
    );
    await page.go_to("home_screen");

    await page.go_to("write_screen");
    page.type("entry_title", `${MARKER} título a medias`);
    page.type("entry_content", `${MARKER} texto a medias`);
    await page.go_to("home_screen");

    page.click("open_reading_button");
    await page.wait_for(
      () =>
        !page.element("book_viewport").hidden &&
        page.text("page_indicator") !== "",
      "the open book",
    );
    page.type("page_slider", final_slot);
    await page.wait_for(
      () =>
        page.text("page_indicator").startsWith(final_indicator_start) &&
        page.element("book").getAttribute("aria-busy") !== "true",
      `the sheet of slot ${final_slot} (now "${page.text("page_indicator")}")`,
    );
    assert_equal(
      page.text("spread").includes(MARKER),
      true,
      "the book showed the marker before signing out",
    );
    await page.go_to("home_screen");
    assert_equal(
      leftovers(page).length > 0,
      true,
      "the marker is in the page before signing out",
    );

    page.click("logout_button");
    await page.wait_for(
      () => !page.element("login_screen").hidden,
      "the access screen",
    );
    await page.settle();
    result = leftovers(page);
  });
  return result;
}

test("cerrar sesión: tras recorrer lista, capítulos, portada, escritura y una entrada abierta, no queda ningún dato del libro en la página, ni oculto", async () => {
  const left = await leftovers_after_signing_out("2", "Entrada");
  assert_equal(left.join(" | "), "");
});

test("cerrar sesión desde una hoja de capítulo: el indicador de página no conserva el nombre del capítulo", async () => {
  const left = await leftovers_after_signing_out("1", "Capítulo");
  assert_equal(left.join(" | "), "");
});
