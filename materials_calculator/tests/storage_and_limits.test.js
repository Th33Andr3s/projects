// Violeta's tests of what the page remembers between visits (localStorage) and of
// two limits, through the real page. Phase 3 of order 2 did not cover these: a
// mutation that renames the storage key survived the official run.
//
// The page is opened with a seeded storage, the way a previous visit would
// have left it, so no test depends on the order of the others.
import { assert_equal, assert_true, test } from "./test_runner.js";

const STORAGE_KEY = "materials_calculator_last";
const PAGE_URL = "../index.html";
const MAX_FIELD_LENGTH = 12;

function snapshot_storage() {
  const entries = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    entries.push([key, localStorage.getItem(key)]);
  }
  return entries;
}

function wait_for_load(frame) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("the page did not load")),
      15000,
    );
    frame.addEventListener("load", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function with_seeded_page(seed, body) {
  const before = snapshot_storage();
  localStorage.clear();
  for (const [key, value] of Object.entries(seed)) {
    localStorage.setItem(key, value);
  }
  const frame = document.createElement("iframe");
  frame.title = "page under test";
  frame.width = "900";
  frame.height = "700";
  frame.style.position = "absolute";
  frame.style.left = "-10000px";
  try {
    const loaded = wait_for_load(frame);
    frame.src = PAGE_URL;
    document.body.append(frame);
    await loaded;
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    await body({
      value: (id) => doc.getElementById(id).value,
      checked: (id) => doc.getElementById(id).checked,
      text: (id) => doc.getElementById(id).textContent,
      selected: (id) => doc.getElementById(id).getAttribute("aria-selected"),
      hidden: (id) => doc.getElementById(id).hidden,
      type(id, text) {
        const element = doc.getElementById(id);
        element.value = text;
        element.dispatchEvent(new win.Event("input", { bubbles: true }));
      },
      async click(id) {
        doc.getElementById(id).click();
        await settle();
      },
      stored: () => JSON.parse(win.localStorage.getItem(STORAGE_KEY)),
      keys: () => Object.keys(win.localStorage),
    });
  } finally {
    frame.remove();
    localStorage.clear();
    for (const [key, value] of before) localStorage.setItem(key, value);
  }
}

test("memoria: lo que se escribe y la pestaña se guardan bajo la clave del proyecto", () =>
  with_seeded_page({}, async (page) => {
    page.type("wall_length", "7");
    page.type("wall_waste", "8");
    await page.click("tab_floor");
    const state = page.stored();
    assert_equal(state.job, "floor");
    assert_equal(state.fields.wall_length, "7");
    assert_equal(state.fields.wall_waste, "8");
    const keys = page.keys();
    assert_true(keys.length > 0, "the page saved nothing");
    for (const key of keys) {
      assert_true(
        key.startsWith("materials_calculator_"),
        `the key "${key}" has no project prefix`,
      );
    }
  }));

test("memoria: se restauran la pestaña, los campos, las listas y las casillas guardados", () =>
  with_seeded_page(
    {
      [STORAGE_KEY]: JSON.stringify({
        job: "finish",
        fields: {
          finish_area: "55",
          finish_coats: "3",
          finish_include_paint: "false",
          concrete_mix: "mix_1_3_5",
        },
      }),
    },
    (page) => {
      assert_equal(page.selected("tab_finish"), "true");
      assert_equal(page.selected("tab_wall"), "false");
      assert_equal(page.hidden("panel_finish"), false);
      assert_equal(page.hidden("panel_wall"), true);
      assert_equal(page.value("finish_area"), "55");
      assert_equal(page.value("finish_coats"), "3");
      assert_equal(page.checked("finish_include_paint"), false);
      assert_equal(page.checked("finish_include_plaster"), true, "no guardada");
      assert_equal(page.value("concrete_mix"), "mix_1_3_5");
      // A field that was not saved keeps its initial value.
      assert_equal(page.value("finish_thickness"), "1,5");
    },
  ));

test("memoria: un texto guardado que no es JSON se ignora y salen los valores iniciales", () =>
  with_seeded_page({ [STORAGE_KEY]: "{esto no es json" }, (page) => {
    assert_equal(page.selected("tab_wall"), "true");
    assert_equal(page.value("wall_length"), "5");
    assert_equal(page.value("wall_height"), "2,4");
  }));

test("memoria: lo guardado a mano que no sirve se descarta campo por campo", () =>
  with_seeded_page(
    {
      [STORAGE_KEY]: JSON.stringify({
        job: "no_existe",
        fields: {
          wall_length: 12345,
          wall_height: "x".repeat(MAX_FIELD_LENGTH + 1),
          wall_openings: "1",
          wall_piece: "no_existe",
          concrete_mix: "mix_1_2_4",
          finish_include_paint: "quizas",
        },
      }),
    },
    (page) => {
      assert_equal(page.selected("tab_wall"), "true");
      assert_equal(page.value("wall_length"), "5", "no es texto");
      assert_equal(page.value("wall_height"), "2,4", "demasiado largo");
      assert_equal(page.value("wall_openings"), "1", "este sí sirve");
      assert_equal(
        page.value("wall_piece"),
        "common_brick",
        "opción inexistente",
      );
      assert_equal(page.value("concrete_mix"), "mix_1_2_4", "opción válida");
      assert_equal(
        page.checked("finish_include_paint"),
        true,
        "casilla inválida",
      );
    },
  ));

test("memoria: el tope de 12 caracteres por campo es exacto", () =>
  with_seeded_page(
    {
      [STORAGE_KEY]: JSON.stringify({
        job: "wall",
        fields: {
          wall_length: "7".repeat(MAX_FIELD_LENGTH),
          wall_height: "8".repeat(MAX_FIELD_LENGTH + 1),
        },
      }),
    },
    (page) => {
      assert_equal(page.value("wall_length"), "7".repeat(MAX_FIELD_LENGTH));
      assert_equal(page.value("wall_height"), "2,4");
    },
  ));

test("manos de pintura: 10 es el máximo y 11 avisa", () =>
  with_seeded_page({}, (page) => {
    page.type("finish_coats", "10");
    assert_equal(page.text("finish_error"), "", "10 manos");
    page.type("finish_coats", "11");
    assert_equal(
      page.text("finish_error"),
      "El máximo es 10 manos.",
      "11 manos",
    );
  }));
