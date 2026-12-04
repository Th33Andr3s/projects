// Violeta's tests of what the page remembers between visits (localStorage),
// through the real page. Phase 3 of order 2 did not cover this: a mutation that
// renames the storage key survived the official run.
//
// The page is opened with a seeded storage, the way a previous visit would
// have left it, so no test depends on the order of the others.
import { assert_equal, assert_true, test } from "./test_runner.js";

const STORAGE_KEY = "financial_calculator_last";
const PAGE_URL = "../index.html";
const MAX_FIELD_LENGTH = 30;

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
    page.type("loan_amount", "5.000.000");
    page.type("loan_months", "24");
    await page.click("tab_saving");
    const state = page.stored();
    assert_equal(state.calculation, "saving");
    assert_equal(state.fields.loan_amount, "5.000.000");
    assert_equal(state.fields.loan_months, "24");
    assert_deep_keys(page.keys());
  }));

function assert_deep_keys(keys) {
  assert_true(keys.length > 0, "the page saved nothing");
  for (const key of keys) {
    assert_true(
      key.startsWith("financial_calculator_"),
      `the key "${key}" has no project prefix`,
    );
  }
}

test("memoria: se restauran la pestaña y los campos guardados", () =>
  with_seeded_page(
    {
      [STORAGE_KEY]: JSON.stringify({
        calculation: "saving",
        fields: { saving_monthly: "350.000", saving_years: "7" },
      }),
    },
    (page) => {
      assert_equal(page.selected("tab_saving"), "true");
      assert_equal(page.selected("tab_loan"), "false");
      assert_equal(page.hidden("panel_saving"), false);
      assert_equal(page.hidden("panel_loan"), true);
      assert_equal(page.value("saving_monthly"), "350.000");
      assert_equal(page.value("saving_years"), "7");
      // A field that was not saved keeps its initial value.
      assert_equal(page.value("saving_initial"), "1.000.000");
    },
  ));

test("memoria: un texto guardado que no es JSON se ignora y salen los valores iniciales", () =>
  with_seeded_page({ [STORAGE_KEY]: "{esto no es json" }, (page) => {
    assert_equal(page.selected("tab_loan"), "true");
    assert_equal(page.value("loan_amount"), "10.000.000");
    assert_equal(page.value("loan_months"), "12");
  }));

test("memoria: lo guardado a mano que no sirve se descarta campo por campo", () =>
  with_seeded_page(
    {
      [STORAGE_KEY]: JSON.stringify({
        calculation: "no_existe",
        fields: {
          loan_amount: 12345,
          loan_rate: "x".repeat(MAX_FIELD_LENGTH + 1),
          loan_months: "24",
          rates_type: "no_existe",
          rates_compounding: "6",
        },
      }),
    },
    (page) => {
      assert_equal(page.selected("tab_loan"), "true");
      assert_equal(page.value("loan_amount"), "10.000.000", "no es texto");
      assert_equal(page.value("loan_rate"), "18", "demasiado largo");
      assert_equal(page.value("loan_months"), "24", "este sí sirve");
      assert_equal(
        page.value("rates_type"),
        "effective_annual",
        "opción inexistente",
      );
      assert_equal(page.value("rates_compounding"), "6", "opción válida");
    },
  ));

test("memoria: el tope de 30 caracteres por campo es exacto", () =>
  with_seeded_page(
    {
      [STORAGE_KEY]: JSON.stringify({
        calculation: "loan",
        fields: {
          loan_rate: "7".repeat(MAX_FIELD_LENGTH),
          loan_months: "8".repeat(MAX_FIELD_LENGTH + 1),
        },
      }),
    },
    (page) => {
      assert_equal(page.value("loan_rate"), "7".repeat(MAX_FIELD_LENGTH));
      assert_equal(page.value("loan_months"), "12");
    },
  ));
