// Tests of the page (js/main.js) through the real page, in an iframe
// (tests/page_driver.js). They use the real random source of the system, so
// they check rules that hold for any draw (inside the range, no repeats, the
// same items in and out) and never one exact random value. The exact values
// are tested in random_tools.test.js with sources written there.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const MINUS = "\u{2212}";
const ROLL_MILLISECONDS = 600;
const COPIED_MILLISECONDS = 2000;
const MAX_HISTORY = 50;
const MAX_HISTORY_TEXT = 300;
const MANY_RESULTS = 12;
const DRAWS_PER_RULE = 100;

const chips = (page) => page.texts("#result_content .chip");
const chip_numbers = (page) => chips(page).map(Number);
const warning = (page) => page.text("form_warning_text");

async function draw_numbers(page, minimum, maximum, count, options = {}) {
  await page.click("tab_numbers");
  page.type("numbers_minimum", String(minimum));
  page.type("numbers_maximum", String(maximum));
  page.type("numbers_count", String(count));
  const { unique = true, sorted = false } = options;
  if (page.is_checked("numbers_unique") !== unique) {
    await page.toggle("numbers_unique");
  }
  if (page.is_checked("numbers_sorted") !== sorted) {
    await page.toggle("numbers_sorted");
  }
  await page.click("draw_numbers");
}

async function open_list(page, text) {
  await page.click("tab_list");
  page.type("list_input", text);
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

test("abre en la pestaña Números, con el resultado vacío y los botones de copiar apagados", () =>
  with_page((page) => {
    assert_equal(page.attribute("tab_numbers", "aria-selected"), "true");
    assert_equal(page.attribute("tab_list", "aria-selected"), "false");
    assert_true(!page.is_hidden("panel_numbers"), "numbers panel is shown");
    assert_true(page.is_hidden("panel_list"), "list panel is hidden");
    assert_true(page.is_hidden("panel_dice"), "dice panel is hidden");
    assert_true(!page.is_hidden("result_placeholder"), "placeholder is shown");
    assert_true(page.is_hidden("result_content"), "no result yet");
    assert_true(page.is_disabled("copy_button"), "copy is off");
    assert_true(page.is_disabled("copy_history_button"), "copy history is off");
    assert_true(page.is_disabled("clear_history_button"), "clear is off");
    assert_equal(page.text("history_summary"), "Historial (0)");
  }));

test("cada pestaña muestra su panel, lo marca y solo la activa entra en el orden de Tab", () =>
  with_page(async (page) => {
    const panels = {
      tab_numbers: "panel_numbers",
      tab_list: "panel_list",
      tab_dice: "panel_dice",
    };
    for (const [tab, panel] of Object.entries(panels)) {
      await page.click(tab);
      for (const [other_tab, other_panel] of Object.entries(panels)) {
        const is_active = other_tab === tab;
        assert_equal(
          page.attribute(other_tab, "aria-selected"),
          String(is_active),
        );
        assert_equal(
          page.attribute(other_tab, "tabindex"),
          is_active ? "0" : "-1",
        );
        assert_equal(page.is_hidden(other_panel), !is_active);
      }
      assert_true(!page.is_hidden(panel), `${panel} is shown`);
    }
  }));

test("las flechas, Inicio y Fin cambian de pestaña y mueven el foco", () =>
  with_page(async (page) => {
    const steps = [
      ["tab_numbers", "ArrowRight", "tab_list"],
      ["tab_list", "ArrowRight", "tab_dice"],
      ["tab_dice", "ArrowRight", "tab_numbers"],
      ["tab_numbers", "ArrowLeft", "tab_dice"],
      ["tab_dice", "ArrowLeft", "tab_list"],
      ["tab_list", "Home", "tab_numbers"],
      ["tab_numbers", "End", "tab_dice"],
    ];
    for (const [from, key, to] of steps) {
      await page.press_key(from, key);
      assert_equal(
        page.attribute(to, "aria-selected"),
        "true",
        `${key} from ${from}`,
      );
      assert_equal(page.focused_id(), to, `${key} from ${from}`);
    }
    // Any other key does nothing.
    await page.press_key("tab_dice", "a");
    assert_equal(page.attribute("tab_dice", "aria-selected"), "true");
  }));

test("cambiar de pestaña quita el aviso, pero deja el resultado", () =>
  with_page(async (page) => {
    await page.click("tab_list");
    await page.click("pick_from_list");
    assert_true(!page.is_hidden("form_warning"), "the warning is shown");
    await page.click("tab_dice");
    assert_true(page.is_hidden("form_warning"), "the warning is gone");

    await page.click("flip_coin_button");
    const result = chips(page);
    await page.click("tab_numbers");
    assert_deep_equal(chips(page), result);
  }));

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

test("un número entre 1 y 100: siempre dentro del rango, con su detalle", () =>
  with_page(async (page) => {
    for (let draw = 0; draw < DRAWS_PER_RULE; draw += 1) {
      await page.click("draw_numbers");
      const numbers = chip_numbers(page);
      assert_equal(numbers.length, 1);
      assert_true(
        Number.isInteger(numbers[0]) && numbers[0] >= 1 && numbers[0] <= 100,
        `${numbers[0]} is inside 1 to 100`,
      );
    }
    assert_equal(
      page.text("result_detail"),
      "Un número entre 1 y 100, sin repetir",
    );
    assert_true(page.is_hidden("result_placeholder"), "placeholder is gone");
    assert_true(!page.is_disabled("copy_button"), "copy is on");
  }));

test("sin repetir: los números son distintos, y con rango y cantidad iguales salen todos", () =>
  with_page(async (page) => {
    for (let draw = 0; draw < DRAWS_PER_RULE; draw += 1) {
      await draw_numbers(page, 1, 10, 10);
      assert_deep_equal(
        chip_numbers(page).sort((first, second) => first - second),
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      );
    }
  }));

test("sin repetir en un rango grande: los números son distintos y están dentro", () =>
  with_page(async (page) => {
    await draw_numbers(page, 1, 1000000000, 1000);
    const numbers = chip_numbers(page);
    assert_equal(numbers.length, 1000);
    assert_equal(new Set(numbers).size, 1000);
    assert_true(
      numbers.every((value) => value >= 1 && value <= 1000000000),
      "all inside the range",
    );
  }));

test("con repetir, salen los que se piden y se pueden repetir", () =>
  with_page(async (page) => {
    // 30 draws of 1 or 2: a repeat is certain in any of them, because there
    // are only two values for 30 places.
    await draw_numbers(page, 1, 2, 30, { unique: false });
    const numbers = chip_numbers(page);
    assert_equal(numbers.length, 30);
    assert_true(numbers.every((value) => value === 1 || value === 2), "1 or 2");
    assert_equal(
      page.text("result_detail"),
      "30 números entre 1 y 2",
    );
  }));

test("de menor a mayor: el resultado sale ordenado", () =>
  with_page(async (page) => {
    for (let draw = 0; draw < 30; draw += 1) {
      await draw_numbers(page, -50, 50, 15, { sorted: true });
      const numbers = chip_numbers(page);
      assert_deep_equal(
        numbers,
        [...numbers].sort((first, second) => first - second),
      );
    }
    assert_equal(
      page.text("result_detail"),
      "15 números entre -50 y 50, sin repetir, de menor a mayor",
    );
  }));

test("si el mínimo es mayor que el máximo, los campos se intercambian y se sortea entre ellos", () =>
  with_page(async (page) => {
    await draw_numbers(page, 20, 10, 5);
    assert_equal(page.value("numbers_minimum"), "10");
    assert_equal(page.value("numbers_maximum"), "20");
    assert_true(
      chip_numbers(page).every((value) => value >= 10 && value <= 20),
      "inside 10 to 20",
    );
    assert_equal(
      page.text("result_detail"),
      "5 números entre 10 y 20, sin repetir",
    );
  }));

test("los extremos del rango (mínimo igual al máximo) dan ese número", () =>
  with_page(async (page) => {
    await draw_numbers(page, 7, 7, 1);
    assert_deep_equal(chips(page), ["7"]);
  }));

test("el botón dice Sacar número con uno y Sacar números con más", () =>
  with_page((page) => {
    assert_equal(page.text("draw_numbers_label"), "Sacar número");
    page.type("numbers_count", "2");
    assert_equal(page.text("draw_numbers_label"), "Sacar números");
    page.type("numbers_count", "1");
    assert_equal(page.text("draw_numbers_label"), "Sacar número");
    page.type("numbers_count", "");
    assert_equal(page.text("draw_numbers_label"), "Sacar número");
  }));

test("Enter en un campo sortea", () =>
  with_page(async (page) => {
    for (
      const [tab, field, check] of [
        ["tab_numbers", "numbers_count", () => chips(page).length === 1],
        [
          "tab_dice",
          "dice_count",
          () => page.text("result_detail").includes("dado"),
        ],
        [
          "tab_dice",
          "coin_count",
          () => page.text("result_detail").includes("moneda"),
        ],
      ]
    ) {
      await page.click(tab);
      await page.press_key(field, "Enter");
      assert_true(check(), `Enter in ${field} draws`);
    }
    await page.click("tab_list");
    page.type("list_input", "a\nb\nc");
    await page.press_key("list_pick_count", "Enter");
    assert_equal(page.text("result_detail"), "Elegir 1 de 3 elementos");
    await page.press_key("list_teams", "Enter");
    assert_equal(
      page.text("result_detail"),
      "3 elementos repartidos en 2 equipos",
    );
    // Other keys do not draw.
    const before = page.text("result_detail");
    page.type("list_pick_count", "2");
    await page.press_key("list_pick_count", "a");
    assert_equal(page.text("result_detail"), before);
  }));

test("más de 12 resultados se dibujan en fichas pequeñas y 12 o menos, en grandes", () =>
  with_page(async (page) => {
    await draw_numbers(page, 1, 100, MANY_RESULTS);
    assert_equal(page.count("#result_content .chips.is_many"), 0);
    await draw_numbers(page, 1, 100, MANY_RESULTS + 1);
    assert_equal(page.count("#result_content .chips.is_many"), 1);
  }));

test("los avisos de Números dicen qué corregir y no se sortea", () =>
  with_page(async (page) => {
    const cases = [
      [
        { minimum: "", maximum: "10", count: "1" },
        "El mínimo y el máximo deben ser números enteros.",
      ],
      [
        { minimum: "1.5", maximum: "10", count: "1" },
        "El mínimo y el máximo deben ser números enteros.",
      ],
      [
        { minimum: "1", maximum: "1000000001", count: "1" },
        `Los números deben estar entre ${MINUS}1.000.000.000 y 1.000.000.000.`,
      ],
      [
        { minimum: "-1000000001", maximum: "5", count: "1" },
        `Los números deben estar entre ${MINUS}1.000.000.000 y 1.000.000.000.`,
      ],
      [
        { minimum: "1", maximum: "10", count: "0" },
        "La cantidad debe estar entre 1 y 1.000.",
      ],
      [
        { minimum: "1", maximum: "10", count: "1001" },
        "La cantidad debe estar entre 1 y 1.000.",
      ],
      [
        { minimum: "1", maximum: "10", count: "" },
        "La cantidad debe estar entre 1 y 1.000.",
      ],
      [
        { minimum: "1", maximum: "5", count: "6" },
        "Sin repetir, en ese rango solo hay 5 números: pide 5 o menos, o desmarca «Sin repetir».",
      ],
      [
        { minimum: "4", maximum: "4", count: "2" },
        "Sin repetir, en ese rango solo hay 1 número: pide 1 o menos, o desmarca «Sin repetir».",
      ],
    ];
    for (const [fields, message] of cases) {
      page.type("numbers_minimum", fields.minimum);
      page.type("numbers_maximum", fields.maximum);
      page.type("numbers_count", fields.count);
      await page.click("draw_numbers");
      assert_equal(warning(page), message, JSON.stringify(fields));
      assert_true(!page.is_hidden("form_warning"), "the warning is shown");
      assert_true(page.is_hidden("result_content"), "nothing was drawn");
      assert_equal(page.text("history_summary"), "Historial (0)");
    }
  }));

test("los extremos de los límites sí se sortean: ±1.000.000.000 y mil números", () =>
  with_page(async (page) => {
    await draw_numbers(page, -1000000000, 1000000000, 1);
    assert_true(page.is_hidden("form_warning"), "no warning at the edge");
    await draw_numbers(page, 1, 1000, 1000);
    assert_true(page.is_hidden("form_warning"), "1.000 numbers are fine");
    assert_equal(chips(page).length, 1000);
    await draw_numbers(page, 1, 5, 5);
    assert_true(page.is_hidden("form_warning"), "all of the range is fine");
  }));

test("un aviso no borra el último resultado, y un sorteo bueno quita el aviso", () =>
  with_page(async (page) => {
    await draw_numbers(page, 7, 7, 1);
    page.type("numbers_count", "0");
    await page.click("draw_numbers");
    assert_true(!page.is_hidden("form_warning"), "the warning is shown");
    assert_deep_equal(chips(page), ["7"]);
    assert_equal(page.text("history_summary"), "Historial (1)");
    page.type("numbers_count", "1");
    await page.click("draw_numbers");
    assert_true(page.is_hidden("form_warning"), "the warning is gone");
  }));

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

test("el contador de la lista cuenta los elementos, con el singular y el plural", () =>
  with_page(async (page) => {
    await page.click("tab_list");
    assert_equal(page.text("list_count"), "0 elementos");
    page.type("list_input", "Ana");
    assert_equal(page.text("list_count"), "1 elemento");
    page.type("list_input", "Ana\n\n  Luis  \nMaría");
    assert_equal(page.text("list_count"), "3 elementos");
    page.type("list_input", "Ana, Luis; María");
    assert_equal(page.text("list_count"), "3 elementos");
  }));

test("elegir de la lista: salen elementos distintos de la lista, sin cambiarla", () =>
  with_page(async (page) => {
    const items = ["Ana", "Luis", "María", "Pedro", "Sofía"];
    await open_list(page, items.join("\n"));
    page.type("list_pick_count", "3");
    for (let draw = 0; draw < DRAWS_PER_RULE; draw += 1) {
      await page.click("pick_from_list");
      const picked = chips(page);
      assert_equal(picked.length, 3);
      assert_equal(new Set(picked).size, 3);
      assert_true(
        picked.every((name) => items.includes(name)),
        "from the list",
      );
    }
    assert_equal(page.text("result_detail"), "Elegir 3 de 5 elementos");
    assert_equal(page.value("list_input"), items.join("\n"));
  }));

test("elegir quitando a quien sale: la lista queda sin los elegidos y el contador se actualiza", () =>
  with_page(async (page) => {
    const items = ["Ana", "Luis", "María", "Pedro"];
    await open_list(page, items.join("\n"));
    page.type("list_pick_count", "2");
    await page.toggle("list_remove_picked");
    await page.click("pick_from_list");
    const picked = chips(page);
    const remaining = page.value("list_input").split("\n");
    assert_equal(remaining.length, 2);
    assert_deep_equal(
      [...picked, ...remaining].sort(),
      [...items].sort(),
    );
    assert_equal(page.text("list_count"), "2 elementos");
    assert_equal(
      page.text("result_detail"),
      "Elegir 2 de 4 elementos, quitando a quien sale",
    );
  }));

test("quitando a quien sale, un nombre repetido pierde una sola aparición por elegido", () =>
  with_page(async (page) => {
    await open_list(page, "a\na\nb");
    await page.toggle("list_remove_picked");
    page.type("list_pick_count", "2");
    await page.click("pick_from_list");
    assert_equal(page.value("list_input").split("\n").length, 1);
    page.type("list_pick_count", "1");
    await page.click("pick_from_list");
    assert_equal(page.value("list_input"), "");
    assert_equal(page.text("list_count"), "0 elementos");
  }));

test("mezclar: salen los mismos elementos numerados, uno por línea", () =>
  with_page(async (page) => {
    const items = ["uno", "dos", "tres", "cuatro"];
    await open_list(page, items.join("\n"));
    for (let draw = 0; draw < DRAWS_PER_RULE; draw += 1) {
      await page.click("shuffle_list");
      const shown = page.texts("#result_content .shuffle_list li");
      assert_deep_equal([...shown].sort(), [...items].sort());
    }
    assert_equal(page.text("result_detail"), "Mezcla de 4 elementos");
    assert_equal(page.value("list_input"), items.join("\n"));
  }));

test("equipos: todos los elementos reparten con tamaños que difieren en uno como máximo", () =>
  with_page(async (page) => {
    const items = ["a", "b", "c", "d", "e"];
    await open_list(page, items.join("\n"));
    for (let draw = 0; draw < DRAWS_PER_RULE; draw += 1) {
      await page.click("split_list");
      assert_deep_equal(page.texts(".team_title"), [
        "Equipo 1 (3)",
        "Equipo 2 (2)",
      ]);
      const members = page.texts("#result_content .team li");
      assert_deep_equal([...members].sort(), [...items]);
    }
    assert_equal(
      page.text("result_detail"),
      "5 elementos repartidos en 2 equipos",
    );
    page.type("list_teams", "5");
    await page.click("split_list");
    assert_equal(page.count(".team"), 5);
    assert_true(
      page.texts(".team_title").every((title) => title.endsWith("(1)")),
      "one per team",
    );
  }));

test("una lista separada por comas o puntos y coma también funciona", () =>
  with_page(async (page) => {
    await open_list(page, "rojo, verde; azul");
    page.type("list_pick_count", "3");
    await page.click("pick_from_list");
    assert_deep_equal(chips(page).sort(), ["azul", "rojo", "verde"]);
  }));

test("los avisos de Lista dicen qué corregir y no sortean", () =>
  with_page(async (page) => {
    const empty = "Escribe al menos un elemento en la lista, uno por línea.";
    await page.click("tab_list");
    for (const button of ["pick_from_list", "shuffle_list", "split_list"]) {
      await page.click(button);
      assert_equal(warning(page), empty, button);
    }
    page.type("list_input", " \n \n");
    await page.click("shuffle_list");
    assert_equal(warning(page), empty);

    page.type("list_input", "a\nb");
    const cases = [
      [
        "pick_from_list",
        "list_pick_count",
        "0",
        "«Cuántos elegir» debe ser un número entero de 1 en adelante.",
      ],
      [
        "pick_from_list",
        "list_pick_count",
        "1.5",
        "«Cuántos elegir» debe ser un número entero de 1 en adelante.",
      ],
      [
        "pick_from_list",
        "list_pick_count",
        "",
        "«Cuántos elegir» debe ser un número entero de 1 en adelante.",
      ],
      [
        "pick_from_list",
        "list_pick_count",
        "3",
        "Pides elegir 3, pero la lista tiene 2 elementos.",
      ],
      [
        "split_list",
        "list_teams",
        "1",
        "Los equipos deben ser un número entero entre 2 y 20.",
      ],
      [
        "split_list",
        "list_teams",
        "21",
        "Los equipos deben ser un número entero entre 2 y 20.",
      ],
      [
        "split_list",
        "list_teams",
        "",
        "Los equipos deben ser un número entero entre 2 y 20.",
      ],
      [
        "split_list",
        "list_teams",
        "3",
        "Hay 2 elementos y 3 equipos: no alcanza para uno por equipo.",
      ],
    ];
    for (const [button, field, value, message] of cases) {
      page.type(field, value);
      await page.click(button);
      assert_equal(warning(page), message, `${field} = "${value}"`);
    }
    assert_equal(page.text("history_summary"), "Historial (0)");
    assert_true(page.is_hidden("result_content"), "nothing was drawn");
  }));

test("equipos: 20 equipos es el máximo que se sortea", () =>
  with_page(async (page) => {
    const items = Array.from({ length: 20 }, (_, index) => `n${index}`);
    await open_list(page, items.join("\n"));
    page.type("list_teams", "20");
    await page.click("split_list");
    assert_equal(page.count(".team"), 20);
    page.type("list_teams", "2");
    await page.click("split_list");
    assert_equal(page.count(".team"), 2);
  }));

// ---------------------------------------------------------------------------
// Dice and coins
// ---------------------------------------------------------------------------

test("dados: cada cara entre 1 y las caras del dado, con la suma cuando son varios", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    const faces = [4, 6, 8, 10, 12, 20, 100];
    for (const face_count of faces) {
      page.choose("dice_faces", String(face_count));
      page.type("dice_count", "10");
      for (let draw = 0; draw < 20; draw += 1) {
        await page.click("roll_dice_button");
        const values = chip_numbers(page);
        assert_equal(values.length, 10);
        assert_true(
          values.every((value) => value >= 1 && value <= face_count),
          `every die is inside 1 to ${face_count}`,
        );
        const sum = values.reduce((total, value) => total + value, 0);
        assert_deep_equal(page.texts(".result_sum"), [`Suma: ${sum}`]);
      }
    }
  }));

test("un dado no muestra la suma y varios dados sí", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    await page.click("roll_dice_button");
    assert_equal(page.count(".result_sum"), 0);
    assert_equal(page.text("result_detail"), "1 dado de 6 caras");
    page.type("dice_count", "3");
    await page.click("roll_dice_button");
    const values = chip_numbers(page);
    const sum = values.reduce((total, value) => total + value, 0);
    assert_deep_equal(page.texts(".result_sum"), [`Suma: ${sum}`]);
    assert_equal(page.text("result_detail"), "3 dados de 6 caras");
  }));

test("moneda: solo Cara o Sello, tantas como se piden", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    page.type("coin_count", "10");
    for (let draw = 0; draw < DRAWS_PER_RULE; draw += 1) {
      await page.click("flip_coin_button");
      const sides = chips(page);
      assert_equal(sides.length, 10);
      assert_true(
        sides.every((side) => side === "Cara" || side === "Sello"),
        "each is Cara or Sello",
      );
    }
    assert_equal(page.text("result_detail"), "10 monedas");
    page.type("coin_count", "1");
    await page.click("flip_coin_button");
    assert_equal(page.text("result_detail"), "1 moneda");
  }));

test("los avisos de Dados y Moneda dicen qué corregir", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    for (const value of ["0", "11", "", "2.5"]) {
      page.type("dice_count", value);
      await page.click("roll_dice_button");
      assert_equal(
        warning(page),
        "Los dados deben ser un número entero entre 1 y 10.",
        `dice = "${value}"`,
      );
      page.type("coin_count", value);
      await page.click("flip_coin_button");
      assert_equal(
        warning(page),
        "Las monedas deben ser un número entero entre 1 y 10.",
        `coins = "${value}"`,
      );
    }
    page.type("dice_count", "10");
    await page.click("roll_dice_button");
    assert_true(page.is_hidden("form_warning"), "10 dice are fine");
    page.type("coin_count", "10");
    await page.click("flip_coin_button");
    assert_true(page.is_hidden("form_warning"), "10 coins are fine");
    page.type("dice_count", "1");
    await page.click("roll_dice_button");
    assert_true(page.is_hidden("form_warning"), "1 die is fine");
  }));

// ---------------------------------------------------------------------------
// The roll
// ---------------------------------------------------------------------------

test("con movimiento reducido el resultado sale al instante, sin esperar la tirada", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    await page.click("flip_coin_button");
    assert_true(!page.is_hidden("result_content"), "the result is shown");
    assert_equal(page.text("history_summary"), "Historial (1)");
    assert_true(!page.is_disabled("flip_coin_button"), "buttons are on");
    assert_true(
      !page.timers.some((timer) => timer.milliseconds === ROLL_MILLISECONDS),
      "no roll timer was asked for",
    );
  }));

test("sin movimiento reducido la tirada dura 600 ms: los botones se apagan y el resultado sale al final", () =>
  with_page(async (page) => {
    page.set_reduced_motion(false);
    await page.click("tab_dice");
    const started = Date.now();
    await page.click("flip_coin_button");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === ROLL_MILLISECONDS),
      "the roll timer is 600 ms",
    );
    for (
      const button of [
        "draw_numbers",
        "pick_from_list",
        "shuffle_list",
        "split_list",
        "roll_dice_button",
        "flip_coin_button",
      ]
    ) {
      assert_true(page.is_disabled(button), `${button} is off while rolling`);
    }
    assert_equal(page.text("history_summary"), "Historial (0)");
    assert_true(page.is_hidden("result_detail"), "no detail yet");
    assert_true(page.is_disabled("copy_button"), "nothing to copy yet");

    await page.wait_for(
      () => !page.is_disabled("flip_coin_button"),
      "the roll to finish",
    );
    assert_true(
      Date.now() - started >= ROLL_MILLISECONDS - 100,
      "it did not finish early",
    );
    assert_equal(page.text("history_summary"), "Historial (1)");
    assert_equal(page.text("result_detail"), "1 moneda");
    assert_true(!page.is_disabled("copy_button"), "copy is on");
    assert_equal(page.count("#result_content .result_fake"), 0);
    assert_equal(chips(page).length, 1);
  }));

test("mientras dura la tirada, otro clic no la repite", () =>
  with_page(async (page) => {
    page.set_reduced_motion(false);
    await page.click("tab_dice");
    await page.click("flip_coin_button");
    await page.click("flip_coin_button");
    await page.press_key("coin_count", "Enter");
    await page.wait_for(
      () => !page.is_disabled("flip_coin_button"),
      "the roll to finish",
    );
    assert_equal(page.text("history_summary"), "Historial (1)");
  }));

test("lo que se anuncia a los lectores de pantalla es el resultado", () =>
  with_page(async (page) => {
    await draw_numbers(page, 7, 7, 1);
    await page.wait_for(
      () => page.text("live_status") !== "",
      "the announcement",
    );
    assert_equal(page.text("live_status"), "Resultado: 7.");
  }));

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

test("el historial guarda hora, tipo y resultado, con la más reciente primero", () =>
  with_page(async (page) => {
    page.set_now(2026, 10, 14, 9, 5);
    await draw_numbers(page, 7, 7, 1);
    page.set_now(2026, 10, 14, 23, 59);
    await page.click("tab_list");
    page.type("list_input", "solo");
    await page.click("shuffle_list");
    page.set_now(2026, 10, 15, 0, 7);
    await page.click("tab_dice");
    page.type("dice_count", "1");
    page.choose("dice_faces", "4");
    await page.click("roll_dice_button");

    assert_equal(page.text("history_summary"), "Historial (3)");
    const lines = page.texts("#history_list li");
    assert_equal(lines.length, 3);
    assert_true(/^00:07 · Dados · [1-4]$/.test(lines[0]), lines[0]);
    assert_equal(lines[1], "23:59 · Lista · 1. solo");
    assert_equal(lines[2], "09:05 · Números · 7");
    assert_true(!page.is_hidden("history_list"), "the list is shown");
    assert_true(page.is_hidden("history_empty"), "the empty note is gone");
    assert_true(!page.is_disabled("copy_history_button"), "copy is on");
    assert_true(!page.is_disabled("clear_history_button"), "clear is on");
  }));

test("en el historial los saltos de línea del resultado van como ' / '", () =>
  with_page(async (page) => {
    page.set_now(2026, 10, 14, 9, 5);
    await open_list(page, "a\nb\nc\nd");
    page.type("list_teams", "2");
    await page.click("split_list");
    const line = page.texts("#history_list li")[0];
    assert_true(
      /^09:05 · Equipos · Equipo 1: [a-d], [a-d] \/ Equipo 2: [a-d], [a-d]$/
        .test(line),
      line,
    );
  }));

test("el historial guarda las últimas 50 tiradas", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    for (let draw = 0; draw < MAX_HISTORY + 1; draw += 1) {
      await page.click("flip_coin_button");
    }
    assert_equal(page.text("history_summary"), `Historial (${MAX_HISTORY})`);
    assert_equal(page.count("#history_list li"), MAX_HISTORY);
    const stored = JSON.parse(localStorage.getItem("random_generator_last"));
    assert_equal(stored.history.length, MAX_HISTORY);
  }));

test("un resultado muy largo se acorta a 300 caracteres y termina en puntos suspensivos", () =>
  with_page(async (page) => {
    await draw_numbers(page, 1, 1000000000, 1000, { unique: false });
    const line = page.texts("#history_list li")[0];
    const text = line.replace(/^\d\d:\d\d · Números · /, "");
    assert_equal(text.length, MAX_HISTORY_TEXT + 1);
    assert_true(text.endsWith("…"), "ends with an ellipsis");
    // The copy of the result is not shortened.
    await page.click("copy_button");
    assert_equal(page.copied[0].split(", ").length, 1000);
  }));

test("un resultado de 300 caracteres no se acorta y uno de 301 sí", () =>
  with_page(async (page) => {
    // A list of one item: the text of the history is "1. " plus the item, so
    // an item of 297 characters gives exactly 300.
    const strip = (line) => line.replace(/^\d\d:\d\d · Lista · /, "");
    await open_list(page, "x".repeat(MAX_HISTORY_TEXT - 3));
    await page.click("shuffle_list");
    const edge_text = strip(page.texts("#history_list li")[0]);
    assert_equal(edge_text.length, MAX_HISTORY_TEXT);
    assert_true(!edge_text.endsWith("…"), "not shortened");

    page.type("list_input", "x".repeat(MAX_HISTORY_TEXT - 2));
    await page.click("shuffle_list");
    const text = strip(page.texts("#history_list li")[0]);
    assert_equal(text.length, MAX_HISTORY_TEXT + 1);
    assert_true(text.endsWith("…"), "shortened");
  }));

test("Borrar historial lo deja vacío y apaga los botones", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    await page.click("flip_coin_button");
    await page.click("flip_coin_button");
    await page.click("clear_history_button");
    assert_equal(page.text("history_summary"), "Historial (0)");
    assert_equal(page.count("#history_list li"), 0);
    assert_true(page.is_hidden("history_list"), "the list is hidden");
    assert_true(!page.is_hidden("history_empty"), "the empty note is shown");
    assert_true(page.is_disabled("copy_history_button"), "copy is off");
    assert_true(page.is_disabled("clear_history_button"), "clear is off");
    assert_deep_equal(
      JSON.parse(localStorage.getItem("random_generator_last")).history,
      [],
    );
    // The last result stays on the screen.
    assert_equal(chips(page).length, 1);
  }));

test("Copiar historial copia una línea por tirada y avisa", () =>
  with_page(async (page) => {
    page.set_now(2026, 10, 14, 9, 5);
    await draw_numbers(page, 7, 7, 1);
    page.set_now(2026, 10, 14, 9, 6);
    await page.click("tab_dice");
    await page.click("flip_coin_button");
    await page.click("copy_history_button");
    assert_equal(page.copied.length, 1);
    const lines = page.copied[0].split("\n");
    assert_equal(lines.length, 2);
    assert_true(/^09:06 · Moneda · (Cara|Sello)$/.test(lines[0]), lines[0]);
    assert_equal(lines[1], "09:05 · Números · 7");
    assert_equal(page.text("copy_history_label"), "Copiado");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === COPIED_MILLISECONDS),
      "the label goes back after 2 s",
    );
    page.timers.filter((timer) => timer.milliseconds === COPIED_MILLISECONDS)
      .at(-1).run();
    assert_equal(page.text("copy_history_label"), "Copiar historial");
  }));

test("si no se puede copiar el historial, el botón lo dice", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await page.click("tab_dice");
    await page.click("flip_coin_button");
    await page.click("copy_history_button");
    assert_equal(page.text("copy_history_label"), "No se pudo copiar");
    assert_equal(page.copied.length, 0);
  }));

// ---------------------------------------------------------------------------
// Copy the result
// ---------------------------------------------------------------------------

test("Copiar pone en el portapapeles el resultado tal como se ve", () =>
  with_page(async (page) => {
    await page.click("tab_dice");
    page.type("dice_count", "3");
    await page.click("roll_dice_button");
    const values = chip_numbers(page);
    const sum = values.reduce((total, value) => total + value, 0);
    await page.click("copy_button");
    assert_deep_equal(page.copied, [`${values.join(" + ")} = ${sum}`]);
    assert_equal(page.text("copy_label"), "Copiado");
    assert_true(page.is_hidden("copy_fallback"), "no fallback");
    page.timers.filter((timer) => timer.milliseconds === COPIED_MILLISECONDS)
      .at(-1).run();
    assert_equal(page.text("copy_label"), "Copiar");
  }));

test("Copiar con una lista mezclada o con equipos copia el texto numerado", () =>
  with_page(async (page) => {
    await open_list(page, "a\nb");
    await page.click("shuffle_list");
    await page.click("copy_button");
    assert_true(/^1\. [ab]\n2\. [ab]$/.test(page.copied[0]), page.copied[0]);
    await page.click("split_list");
    await page.click("copy_button");
    assert_true(
      /^Equipo 1: [ab]\nEquipo 2: [ab]$/.test(page.copied[1]),
      page.copied[1],
    );
  }));

test("si el navegador no deja copiar, el texto queda seleccionado en un cuadro", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await draw_numbers(page, 7, 7, 1);
    await page.click("copy_button");
    assert_true(!page.is_hidden("copy_fallback"), "the fallback is shown");
    assert_equal(page.value("copy_fallback_text"), "7");
    assert_equal(page.focused_id(), "copy_fallback_text");
    assert_equal(page.text("copy_label"), "Copia a mano");
    assert_equal(page.copied.length, 0);
    // A new result hides the fallback again.
    await page.click("draw_numbers");
    assert_true(page.is_hidden("copy_fallback"), "the fallback is gone");
  }));
