// Tests of what is saved in localStorage and of the limits, through the real
// page (tests/page_driver.js). Each limit is tested right at the edge and one
// step beyond it: the 12 characters of a number field, the 50 KB of a saved
// list, the 50 lines of the history and the 300 characters of one line.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const STORAGE_KEY = "random_generator_last";
const MAX_SAVED_LIST_BYTES = 50 * 1024;
const MAX_HISTORY = 50;
const MAX_HISTORY_TEXT = 300;

const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY));
const saved = (changes) => ({ [STORAGE_KEY]: JSON.stringify(changes) });

function entry(index, changes = {}) {
  return { time: "09:05", label: "Moneda", text: `Cara ${index}`, ...changes };
}

// What the page shows when nothing valid was saved.
function assert_initial_values(page) {
  assert_equal(page.value("numbers_minimum"), "1");
  assert_equal(page.value("numbers_maximum"), "100");
  assert_equal(page.value("numbers_count"), "1");
  assert_equal(page.is_checked("numbers_unique"), true);
  assert_equal(page.is_checked("numbers_sorted"), false);
  assert_equal(page.value("list_input"), "");
  assert_equal(page.value("list_pick_count"), "1");
  assert_equal(page.value("list_teams"), "2");
  assert_equal(page.is_checked("list_remove_picked"), false);
  assert_equal(page.value("dice_count"), "1");
  assert_equal(page.value("dice_faces"), "6");
  assert_equal(page.value("coin_count"), "1");
  assert_equal(page.attribute("tab_numbers", "aria-selected"), "true");
  assert_equal(page.text("history_summary"), "Historial (0)");
}

const FULL_STATE = {
  tab: "dice",
  numbers: {
    minimum: "-5",
    maximum: "50",
    count: "7",
    unique: false,
    sorted: true,
  },
  list: {
    text: "Ana\nLuis",
    pick_count: "2",
    teams: "3",
    remove_picked: true,
  },
  dice: { count: "4", faces: "20", coins: "6" },
  history: [entry(1), entry(2, { label: "Dados", text: "3 + 4 = 7" })],
};

// ---------------------------------------------------------------------------
// Opening the page with what was saved
// ---------------------------------------------------------------------------

test("sin nada guardado abre con los valores de siempre", () =>
  with_page((page) => {
    assert_initial_values(page);
    assert_equal(page.text("draw_numbers_label"), "Sacar número");
    assert_equal(page.text("list_count"), "0 elementos");
  }));

test("abre con lo que se recordó: pestaña, campos, casillas, lista e historial", () =>
  with_page((page) => {
    assert_equal(page.attribute("tab_dice", "aria-selected"), "true");
    assert_true(!page.is_hidden("panel_dice"), "the dice panel is shown");
    assert_equal(page.value("numbers_minimum"), "-5");
    assert_equal(page.value("numbers_maximum"), "50");
    assert_equal(page.value("numbers_count"), "7");
    assert_equal(page.is_checked("numbers_unique"), false);
    assert_equal(page.is_checked("numbers_sorted"), true);
    assert_equal(page.value("list_input"), "Ana\nLuis");
    assert_equal(page.value("list_pick_count"), "2");
    assert_equal(page.value("list_teams"), "3");
    assert_equal(page.is_checked("list_remove_picked"), true);
    assert_equal(page.value("dice_count"), "4");
    assert_equal(page.value("dice_faces"), "20");
    assert_equal(page.value("coin_count"), "6");
    assert_equal(page.text("draw_numbers_label"), "Sacar números");
    assert_equal(page.text("list_count"), "2 elementos");
    assert_equal(page.text("history_summary"), "Historial (2)");
    assert_deep_equal(page.texts("#history_list li"), [
      "09:05 · Moneda · Cara 1",
      "09:05 · Dados · 3 + 4 = 7",
    ]);
  }, saved(FULL_STATE)));

const DAMAGED = [
  ["texto que no es JSON", "{not json"],
  ["null", "null"],
  ["un número", "5"],
  ["una lista", "[1, 2]"],
  ["un objeto vacío", "{}"],
  ["un texto vacío", ""],
];

for (const [name, text] of DAMAGED) {
  test(`datos dañados (${name}): abre con los valores de siempre`, () =>
    with_page(
      (page) => assert_initial_values(page),
      { [STORAGE_KEY]: text },
    ));
}

test("una clave con otro nombre no se lee", () =>
  with_page((page) => assert_initial_values(page), {
    random_generator: JSON.stringify(FULL_STATE),
    random_generator_history: JSON.stringify(FULL_STATE),
    generator_last: JSON.stringify(FULL_STATE),
  }));

test("cada campo dañado se descarta y el resto se conserva", () =>
  with_page(
    (page) => {
      // The tab, the fields of numbers, the list text and the faces are bad;
      // the rest is good and is kept.
      assert_equal(page.attribute("tab_numbers", "aria-selected"), "true");
      assert_equal(page.value("numbers_minimum"), "1");
      assert_equal(page.value("numbers_maximum"), "100");
      assert_equal(page.value("numbers_count"), "9");
      assert_equal(page.is_checked("numbers_unique"), true);
      assert_equal(page.is_checked("numbers_sorted"), true);
      assert_equal(page.value("list_input"), "");
      assert_equal(page.value("list_pick_count"), "3");
      assert_equal(page.value("list_teams"), "2");
      assert_equal(page.is_checked("list_remove_picked"), true);
      assert_equal(page.value("dice_count"), "1");
      assert_equal(page.value("dice_faces"), "6");
      assert_equal(page.value("coin_count"), "8");
    },
    saved({
      tab: "otra",
      numbers: {
        minimum: "abc",
        maximum: 100,
        count: "9",
        unique: "sí",
        sorted: true,
      },
      list: {
        text: 42,
        pick_count: "3",
        teams: "1.5",
        remove_picked: true,
      },
      dice: { count: ["1"], faces: "7", coins: "8" },
    }),
  ));

test("cada pestaña guardada se abre", async () => {
  for (const tab of ["numbers", "list", "dice"]) {
    await with_page((page) => {
      assert_equal(page.attribute(`tab_${tab}`, "aria-selected"), "true");
      assert_true(!page.is_hidden(`panel_${tab}`), `${tab} panel is shown`);
    }, saved({ tab }));
  }
});

// ---------------------------------------------------------------------------
// Number fields: up to 12 characters, digits and an optional minus
// ---------------------------------------------------------------------------

test("un campo numérico guardado de 12 caracteres se recuerda y uno de 13 no", () =>
  with_page(
    (page) => {
      assert_equal(page.value("numbers_minimum"), "-12345678901");
      assert_equal(page.value("numbers_maximum"), "100");
      assert_equal(page.value("numbers_count"), "123456789012");
      assert_equal(page.value("list_pick_count"), "1");
    },
    saved({
      numbers: {
        minimum: "-12345678901",
        maximum: "1234567890123",
        count: "123456789012",
      },
      list: { pick_count: "-123456789012" },
    }),
  ));

const NUMBER_FIELD_CASES = [
  ["un campo vacío", "", ""],
  ["un número negativo", "-7", "-7"],
  ["solo el menos", "-", ""],
  ["un decimal", "1.5", "1"],
  ["una letra", "1a", "1"],
  ["un exponente", "1e3", "1"],
  ["un espacio", " 5", "1"],
  ["dos menos", "--5", "1"],
  ["un más", "+5", "1"],
];

for (const [name, text, expected] of NUMBER_FIELD_CASES) {
  test(`campo numérico guardado: ${name}`, () =>
    with_page((page) => {
      // A number input drops what it cannot show; the page only has to keep
      // the values that pass its check.
      assert_equal(page.value("list_pick_count"), expected);
    }, saved({ list: { pick_count: text } })));
}

// ---------------------------------------------------------------------------
// The saved list: up to 50 KB
// ---------------------------------------------------------------------------

test("una lista de 50 KB se recuerda y una de 50 KB más un byte no", async () => {
  await with_page((page) => {
    assert_equal(page.value("list_input").length, MAX_SAVED_LIST_BYTES);
  }, saved({ list: { text: "a".repeat(MAX_SAVED_LIST_BYTES) } }));
  await with_page((page) => {
    assert_equal(page.value("list_input"), "");
  }, saved({ list: { text: "a".repeat(MAX_SAVED_LIST_BYTES + 1) } }));
});

test("el tope de la lista cuenta bytes, no caracteres", async () => {
  // "ñ" takes two bytes: 25.600 of them are exactly 50 KB.
  await with_page((page) => {
    assert_equal(page.value("list_input").length, MAX_SAVED_LIST_BYTES / 2);
  }, saved({ list: { text: "ñ".repeat(MAX_SAVED_LIST_BYTES / 2) } }));
  await with_page((page) => {
    assert_equal(page.value("list_input"), "");
  }, saved({ list: { text: "ñ".repeat(MAX_SAVED_LIST_BYTES / 2 + 1) } }));
});

test("al guardar, una lista de 50 KB se guarda y una más grande se guarda vacía, sin perderla en pantalla", () =>
  with_page(async (page) => {
    await page.click("tab_list");
    page.type("list_input", "a".repeat(MAX_SAVED_LIST_BYTES));
    assert_equal(stored().list.text.length, MAX_SAVED_LIST_BYTES);
    page.type("list_input", "a".repeat(MAX_SAVED_LIST_BYTES + 1));
    assert_equal(stored().list.text, "");
    assert_equal(page.value("list_input").length, MAX_SAVED_LIST_BYTES + 1);
    page.type("list_input", "ñ".repeat(MAX_SAVED_LIST_BYTES / 2 + 1));
    assert_equal(stored().list.text, "");
  }));

// ---------------------------------------------------------------------------
// The saved history: up to 50 lines of up to 300 characters
// ---------------------------------------------------------------------------

test("del historial guardado se conservan las 50 más recientes", () =>
  with_page(
    (page) => {
      assert_equal(page.text("history_summary"), `Historial (${MAX_HISTORY})`);
      const lines = page.texts("#history_list li");
      assert_equal(lines[0], "09:05 · Moneda · Cara 0");
      assert_equal(lines.at(-1), `09:05 · Moneda · Cara ${MAX_HISTORY - 1}`);
    },
    saved({
      history: Array.from(
        { length: MAX_HISTORY + 10 },
        (_, index) => entry(index),
      ),
    }),
  ));

test("del historial guardado solo se dibujan las líneas válidas", () =>
  with_page(
    (page) => {
      assert_deep_equal(page.texts("#history_list li"), [
        "09:05 · Moneda · Cara 1",
        "12:34 · Lista · " + "x".repeat(MAX_HISTORY_TEXT + 1),
        `09:05 · ${"L".repeat(20)} · de borde`,
      ]);
      assert_equal(page.text("history_summary"), "Historial (3)");
    },
    saved({
      history: [
        entry(1),
        "texto suelto",
        null,
        { time: "09:05", label: "Moneda" },
        { time: "09:05", label: "Moneda", text: 5 },
        entry(2, { time: "123456" }),
        entry(3, { label: "x".repeat(21) }),
        entry(4, { text: "x".repeat(MAX_HISTORY_TEXT + 2) }),
        entry(5, {
          time: "12:34",
          label: "Lista",
          text: "x".repeat(MAX_HISTORY_TEXT + 1),
        }),
        entry(6, { time: "09:05", label: "L".repeat(20), text: "de borde" }),
      ],
    }),
  ));

test("el historial guardado que no es una lista se ignora", () =>
  with_page((page) => {
    assert_equal(page.text("history_summary"), "Historial (0)");
    assert_equal(page.value("numbers_count"), "4");
  }, saved({ history: { 0: entry(1) }, numbers: { count: "4" } })));

// ---------------------------------------------------------------------------
// What is saved
// ---------------------------------------------------------------------------

test("los campos, las casillas, la pestaña y el historial se guardan bajo random_generator_last", () =>
  with_page(async (page) => {
    page.type("numbers_minimum", "-5");
    await page.toggle("numbers_unique");
    await page.toggle("numbers_sorted");
    await page.click("tab_list");
    page.type("list_input", "Ana\nLuis");
    page.type("list_pick_count", "2");
    page.type("list_teams", "2");
    await page.toggle("list_remove_picked");
    await page.click("tab_dice");
    page.type("dice_count", "3");
    page.choose("dice_faces", "12");
    page.type("coin_count", "4");
    page.set_now(2026, 10, 14, 9, 5);
    await page.click("flip_coin_button");

    const state = stored();
    assert_equal(state.tab, "dice");
    assert_deep_equal(state.numbers, {
      minimum: "-5",
      maximum: "100",
      count: "1",
      unique: false,
      sorted: true,
    });
    assert_deep_equal(state.list, {
      text: "Ana\nLuis",
      pick_count: "2",
      teams: "2",
      remove_picked: true,
    });
    assert_deep_equal(state.dice, { count: "3", faces: "12", coins: "4" });
    assert_equal(state.history.length, 1);
    assert_equal(state.history[0].time, "09:05");
    assert_equal(state.history[0].label, "Moneda");
    assert_true(
      /^(Cara|Sello)(, (Cara|Sello)){3}$/.test(state.history[0].text),
      state.history[0].text,
    );
  }));

test("lo que se guarda se vuelve a abrir igual", async () => {
  let written;
  await with_page(async (page) => {
    page.type("numbers_maximum", "20");
    await page.click("tab_list");
    page.type("list_input", "uno\ndos\ntres");
    await page.click("shuffle_list");
    written = localStorage.getItem(STORAGE_KEY);
  });
  await with_page((page) => {
    assert_equal(page.value("numbers_maximum"), "20");
    assert_equal(page.value("list_input"), "uno\ndos\ntres");
    assert_equal(page.attribute("tab_list", "aria-selected"), "true");
    assert_equal(page.text("history_summary"), "Historial (1)");
  }, { [STORAGE_KEY]: written });
});

test("el resultado de la última tirada no se guarda, solo el historial", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    await page.click("flip_coin_button");
    assert_true(
      !Object.keys(stored()).includes("result"),
      "no result is saved",
    );
    assert_deep_equal(Object.keys(stored()).sort(), [
      "dice",
      "history",
      "list",
      "numbers",
      "tab",
    ]);
  }));

test("un aviso no escribe nada nuevo en el historial guardado", () =>
  with_page(async (page) => {
    page.type("numbers_count", "0");
    await page.click("draw_numbers");
    assert_deep_equal(stored().history, []);
  }));

test("si el almacenamiento falla, el sorteo funciona igual", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    const before = localStorage.getItem(STORAGE_KEY);
    page.block_storage();
    page.type("coin_count", "3");
    await page.click("flip_coin_button");
    assert_equal(page.texts("#result_content .chip").length, 3);
    assert_equal(page.text("history_summary"), "Historial (1)");
    // Nothing new could be written: what was there is what stays.
    assert_equal(localStorage.getItem(STORAGE_KEY), before);
  }));

// ---------------------------------------------------------------------------
// Limits of the options
// ---------------------------------------------------------------------------

test("1.000 números y ±1.000.000.000 sirven; un paso más allá, no", () =>
  with_page(async (page) => {
    const attempts = [
      ["-1000000000", "1000000000", "1000", true],
      ["-1000000001", "1000000000", "1", false],
      ["-1000000000", "1000000001", "1", false],
      ["1", "1000", "1000", true],
      ["1", "100000", "1001", false],
      ["1", "100000", "1000", true],
    ];
    for (const [minimum, maximum, count, should_work] of attempts) {
      page.type("numbers_minimum", minimum);
      page.type("numbers_maximum", maximum);
      page.type("numbers_count", count);
      await page.click("draw_numbers");
      assert_equal(
        page.is_hidden("form_warning"),
        should_work,
        `${minimum} to ${maximum}, ${count}`,
      );
    }
  }));

test("mil números sin repetir sirven en rangos de 2.000 y de 2.001", () =>
  with_page(async (page) => {
    for (const maximum of ["2000", "2001"]) {
      page.type("numbers_minimum", "1");
      page.type("numbers_maximum", maximum);
      page.type("numbers_count", "1000");
      await page.click("draw_numbers");
      const numbers = page.texts("#result_content .chip");
      assert_equal(numbers.length, 1000, `range of ${maximum}`);
      assert_equal(new Set(numbers).size, 1000, `range of ${maximum}`);
    }
  }));
