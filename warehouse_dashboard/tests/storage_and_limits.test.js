// Tests of what the page remembers on the computer (localStorage) and of the
// limits of its values.
//
// Where the expected values come from:
//  - The limits of every slider and the step: written by hand from the table
//    of parameters of the design. A value is rounded to the nearest step from
//    the minimum and kept between the minimum and the maximum: for example, the
//    orders per minute go from 0.1 to 20 in steps of 0.1, so 0.84 is 0.8, 0.86
//    is 0.9, 25 is 20 and 0 is 0.1; the slots per wall go from 4 to 20 in steps
//    of 2, so 5 is 6 (half rounds up) and 3 is 4.
//  - The page saves 0.8 s of its own time after the last change (not at every
//    key), under the key "warehouse_dashboard_settings" (CLAUDE.md 2.9), and
//    every read and write goes inside try/catch: if the browser refuses, the
//    page works the same, only it does not remember.
//  - Hostile data: what the page finds saved is never trusted. A value that is
//    not valid is replaced by the factory one, or by the nearest limit.

import { Config, PARAMETERS } from "../js/config.js";
import { SETTINGS_KEY, with_page } from "./page_driver.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

const KEY_PREFIX = "warehouse_dashboard_";
const SAVE_DELAY_FRAMES = 16;

// ---------------------------------------------------------------------------
// The limits of the sliders
// ---------------------------------------------------------------------------

function parameter(key) {
  return PARAMETERS.find((candidate) => candidate.key === key);
}

test("cada valor se redondea al paso más cercano desde el mínimo y se queda entre el mínimo y el máximo", () => {
  const config = new Config();
  const cases = [
    // [key, value given, value kept]
    ["orders_per_minute", 25, 20],
    ["orders_per_minute", 0, 0.1],
    ["orders_per_minute", 0.84, 0.8],
    ["orders_per_minute", 0.86, 0.9],
    ["boxes_per_truck", 10, 20],
    ["boxes_per_truck", 301, 300],
    ["boxes_per_truck", 122, 120],
    ["boxes_per_truck", 123, 125],
    ["wall_count", 7, 6],
    ["wall_count", 0, 1],
    ["slots_per_wall", 5, 6],
    ["slots_per_wall", 3, 4],
    ["slots_per_wall", 21, 20],
    ["belt_speed", 1.6, 1.5],
    ["belt_speed", 0.24, 0.2],
    ["belt_speed", 0.26, 0.3],
    ["pack_seconds", 4, 5],
    ["pack_seconds", 91, 90],
    ["coordinator_max_trucks", 0, 0],
    ["coordinator_max_trucks", -1, 0],
    ["coordinator_max_trucks", 21, 20],
    // A field without a top: the number of pickers.
    ["pickers_per_floor", 1000000, 1000000],
    ["pickers_per_floor", 0, 1],
    ["pickers_per_floor", 2.4, 2],
    ["pickers_per_floor", 2.6, 3],
  ];
  for (const [key, given, kept] of cases) {
    assert_equal(config.set(key, given), kept, `${key} con ${given}`);
    assert_equal(config.get(key), kept, `${key} guardado con ${given}`);
  }
});

test("lo que no es un número vuelve al valor de fábrica, sin romper nada", () => {
  const config = new Config();
  config.set("boxes_per_truck", 200);
  for (const bad of ["abc", NaN, Infinity, undefined, {}]) {
    config.set("boxes_per_truck", 200);
    assert_equal(config.set("boxes_per_truck", bad), 120, `con ${String(bad)}`);
  }
  // A text that is a number is read as the number.
  assert_equal(config.set("boxes_per_truck", "150"), 150);
  // A key that does not exist changes nothing and warns of nothing.
  const heard = [];
  config.subscribe((key) => heard.push(key));
  assert_equal(config.set("no_existe", 5), undefined);
  assert_deep_equal(heard, []);
});

test("cada parámetro de fábrica está dentro de sus propios límites y sobre su paso", () => {
  const config = new Config();
  for (const item of PARAMETERS) {
    const value = config.get(item.key);
    assert_equal(value, item.default, item.key);
    assert_equal(
      value >= item.min && value <= item.max,
      true,
      `${item.key} dentro de límites`,
    );
    assert_equal(
      config.set(item.key, item.default),
      item.default,
      `${item.key} se queda donde está`,
    );
  }
  assert_equal(PARAMETERS.length >= 25, true);
});

test("cargar lo guardado ignora lo desconocido y ajusta lo que se sale", () => {
  const config = new Config();
  config.load({
    orders_per_minute: "7",
    wall_count: 99,
    desconocido: 1,
    boxes_per_truck: "abc",
  });
  assert_equal(config.get("orders_per_minute"), 7);
  assert_equal(config.get("wall_count"), 6);
  assert_equal(config.get("boxes_per_truck"), 120);
  assert_equal(config.get("desconocido"), undefined);
  // Nonsense changes nothing.
  config.load(null);
  config.load("texto");
  config.load(42);
  assert_equal(config.get("orders_per_minute"), 7);
});

test("restaurar deja todo en fábrica y avisa cada cambio", () => {
  const config = new Config();
  config.set("orders_per_minute", 5);
  config.set("wall_count", 1);
  const heard = [];
  config.subscribe((key, value) => heard.push([key, value]));
  config.reset();
  assert_deep_equal(heard, [["orders_per_minute", 0.8], ["wall_count", 3]]);
  assert_equal(
    config.get("orders_per_minute"),
    parameter("orders_per_minute").default,
  );
});

// ---------------------------------------------------------------------------
// What the page saves
// ---------------------------------------------------------------------------

test("no guarda nada mientras no cambie algo, y guarda 0,8 s después del último cambio, una sola vez", async () => {
  await with_page({}, (page) => {
    page.advance_seconds(5);
    assert_equal(page.saved_settings(), null);

    page.type("param_boxes_per_truck", 150);
    page.advance_frames(SAVE_DELAY_FRAMES - 4);
    assert_equal(page.saved_settings(), null, "todavía no pasaron 0,8 s");
    // A second change restarts the wait: 0.5 s after the first one and only
    // 0.5 s after the last one, nothing is saved yet.
    page.type("param_boxes_per_truck", 160);
    page.advance_frames(10);
    assert_equal(
      page.saved_settings(),
      null,
      "el segundo cambio reinició la espera",
    );
    page.advance_frames(10);
    assert_equal(page.saved_settings().params.boxes_per_truck, 160);
  });
});

test("guarda los valores, la velocidad, el silencio, el patio y el catálogo, con el prefijo del proyecto", async () => {
  await with_page({}, (page) => {
    page.type("param_orders_per_minute", 3.5);
    page.click("speed_25");
    page.click("mute_button");
    page.type(
      page.query('#yard_body input[data-slot="morning"]'),
      12,
      "change",
    );
    page.advance_seconds(1.5);
    const saved = page.saved_settings();
    assert_equal(saved.params.orders_per_minute, 3.5);
    assert_equal(saved.speed, 25);
    assert_equal(saved.muted, true);
    assert_equal(saved.yard.counts.morning, 12);
    assert_equal(saved.catalog.products.length, 20);
    assert_equal(saved.allocation.length, 8);
    // The only key the page uses is its own, with the project prefix.
    const keys = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      keys.push(localStorage.key(index));
    }
    assert_deep_equal(keys.filter((key) => key.startsWith(KEY_PREFIX)), [
      SETTINGS_KEY,
    ]);
    assert_equal(SETTINGS_KEY, "warehouse_dashboard_settings");
  });
});

test("al abrir de nuevo, la página recupera lo guardado", async () => {
  let raw = "";
  await with_page({}, (page) => {
    page.type("param_orders_per_minute", 3.5);
    page.type("param_wall_count", 5);
    page.click("speed_25");
    page.click("mute_button");
    page.type(page.query('#yard_body input[data-slot="night"]'), 0, "change");
    page.click(page.query_all("#yard_body .dock_toggle")[3]);
    page.advance_seconds(1.5);
    raw = localStorage.getItem(SETTINGS_KEY);
  });
  assert_equal(typeof raw, "string");
  await with_page({ storage: { [SETTINGS_KEY]: raw } }, (page) => {
    page.show_sections();
    page.advance_seconds(1);
    assert_equal(page.element("param_orders_per_minute").value, "3.5");
    assert_equal(page.element("param_wall_count").value, "5");
    assert_equal(page.element("speed_25").checked, true);
    assert_equal(
      page.element("mute_button").getAttribute("aria-pressed"),
      "true",
    );
    assert_equal(page.query('#yard_body input[data-slot="night"]').value, "0");
    assert_equal(
      page.query_all("#yard_body .dock_toggle")[3].getAttribute("aria-checked"),
      "false",
    );
    assert_equal(
      page.query_all("#yard_body .dock_toggle")[2].getAttribute("aria-checked"),
      "true",
    );
    // A saved speed also makes the clock run at that speed: the 10 s of the
    // page since it opened are 1,000 simulated seconds at 25x.
    page.advance_seconds(9);
    assert_equal(page.text("clock_display"), "06:16 · Día 1");
  });
});

test("«Valores de fábrica» borra lo guardado y deja todo como al empezar", async () => {
  await with_page({}, (page) => {
    page.type("param_orders_per_minute", 3.5);
    page.click("speed_10");
    page.type(
      page.query('#yard_body input[data-slot="morning"]'),
      12,
      "change",
    );
    page.advance_seconds(1.5);
    assert_equal(page.saved_settings() !== null, true);

    page.click("factory_reset_button");
    assert_equal(page.saved_settings(), null);
    assert_equal(page.element("param_orders_per_minute").value, "0.8");
    assert_equal(page.element("speed_1").checked, true);
    assert_equal(
      page.query('#yard_body input[data-slot="morning"]').value,
      "8",
    );
    assert_equal(page.text("live_status"), "Valores de fábrica restaurados.");
    // Nothing is saved again by itself.
    page.advance_seconds(3);
    assert_equal(page.saved_settings(), null);
  });
});

// ---------------------------------------------------------------------------
// Hostile data and a browser that refuses
// ---------------------------------------------------------------------------

test("lo guardado que no sirve se ignora: la página abre con los valores de fábrica", async () => {
  const nonsense = [
    "esto no es json",
    "null",
    "[1,2,3]",
    JSON.stringify({
      params: "x",
      yard: 5,
      catalog: "y",
      allocation: {},
      speed: "rapido",
      muted: "si",
    }),
    JSON.stringify({ speed: 3, muted: 1 }),
  ];
  for (const raw of nonsense) {
    await with_page({ storage: { [SETTINGS_KEY]: raw } }, (page) => {
      page.advance_seconds(2);
      assert_equal(page.element("param_boxes_per_truck").value, "120", raw);
      assert_equal(page.element("speed_1").checked, true, raw);
      assert_equal(
        page.element("mute_button").getAttribute("aria-pressed"),
        "false",
        raw,
      );
      assert_equal(
        page.query('#yard_body input[data-slot="morning"]').value,
        "8",
        raw,
      );
      assert_deep_equal(page.console_calls(), [], raw);
    });
  }
});

test("lo guardado con valores fuera de rango se ajusta al límite más cercano", async () => {
  const hostile = {
    params: {
      boxes_per_truck: "abc",
      orders_per_minute: 9999,
      wall_count: -3,
      slots_per_wall: 5,
      desconocido: 1,
    },
    yard: {
      counts: { morning: 500, afternoon: "x", night: -2 },
      blocked_docks: [true, "si"],
      rules: { 5: { dock: 99 } },
    },
    speed: 100,
    muted: true,
  };
  await with_page(
    { storage: { [SETTINGS_KEY]: JSON.stringify(hostile) } },
    (page) => {
      page.advance_seconds(1);
      assert_equal(page.element("param_boxes_per_truck").value, "120");
      assert_equal(page.element("param_orders_per_minute").value, "20");
      assert_equal(page.element("param_wall_count").value, "1");
      assert_equal(page.element("param_slots_per_wall").value, "6");
      assert_equal(
        page.query('#yard_body input[data-slot="morning"]').value,
        "60",
      );
      assert_equal(
        page.query('#yard_body input[data-slot="afternoon"]').value,
        "10",
      );
      assert_equal(
        page.query('#yard_body input[data-slot="night"]').value,
        "0",
      );
      assert_equal(page.element("speed_100").checked, true);
      assert_equal(
        page.element("mute_button").getAttribute("aria-pressed"),
        "true",
      );
    },
  );
});

test("si el navegador no deja leer lo guardado, la página abre igual y funciona", async () => {
  const stored = JSON.stringify({
    params: { boxes_per_truck: 200 },
    speed: 25,
  });
  await with_page({
    storage_fails: "read",
    storage: { [SETTINGS_KEY]: stored },
  }, (page) => {
    page.advance_seconds(100);
    // It did not read what was saved: factory values.
    assert_equal(page.element("param_boxes_per_truck").value, "120");
    assert_equal(page.element("speed_1").checked, true);
    assert_equal(page.text("clock_display"), "06:06 · Día 1");
    assert_deep_equal(page.page_errors(), []);
    assert_deep_equal(page.console_calls(), []);
  });
});

test("si el navegador no deja guardar, la página sigue igual, solo que no recuerda", async () => {
  await with_page({ storage_fails: "write" }, (page) => {
    page.type("param_boxes_per_truck", 150);
    page.click("speed_25");
    page.advance_seconds(5);
    assert_equal(page.element("param_boxes_per_truck").value, "150");
    assert_equal(page.saved_settings(), null);
    // The clock goes on at the new speed: 5 s of the page at 25x are 500 s.
    assert_equal(page.text("clock_display"), "06:08 · Día 1");
    page.click("factory_reset_button");
    assert_equal(page.element("param_boxes_per_truck").value, "120");
    assert_deep_equal(page.page_errors(), []);
    assert_deep_equal(page.console_calls(), []);
  });
});

test("si el navegador no deja ni leer ni guardar, también funciona", async () => {
  await with_page({ storage_fails: "both" }, (page) => {
    page.type("param_orders_per_minute", 2);
    page.click("mute_button");
    page.advance_seconds(3);
    assert_equal(page.element("param_orders_per_minute").value, "2");
    assert_equal(
      page.element("mute_button").getAttribute("aria-pressed"),
      "true",
    );
    assert_deep_equal(page.page_errors(), []);
    assert_deep_equal(page.console_calls(), []);
  });
});

// ---------------------------------------------------------------------------
// The limits, typed by the person
// ---------------------------------------------------------------------------

test("los camiones por franja se quedan entre 0 y 60, y el total del día es la suma", async () => {
  await with_page({}, (page) => {
    page.show_sections();
    const morning = page.query('#yard_body input[data-slot="morning"]');
    page.type(morning, 61, "change");
    assert_equal(morning.value, "60");
    page.type(morning, -5, "change");
    assert_equal(morning.value, "0");
    page.type(morning, 7.6, "change");
    assert_equal(morning.value, "8");
    page.advance_seconds(1);
    // 8 + 10 + 6
    assert_equal(page.query("#yard_body .yard_total_value").textContent, "24");
    page.type(page.query('#yard_body input[data-slot="night"]'), 60, "change");
    page.advance_seconds(1);
    assert_equal(page.query("#yard_body .yard_total_value").textContent, "78");
  });
});

test("los operarios de picking aceptan cualquier cantidad sin tope, desde 1", async () => {
  await with_page({}, (page) => {
    const field = page.element("param_pickers_per_floor");
    assert_equal(field.type, "number");
    page.type(field, 250, "change");
    assert_equal(field.value, "250");
    page.type(field, 0, "change");
    assert_equal(field.value, "1");
    // Empty: the field goes back to what it had.
    page.type(field, 7, "change");
    page.type(field, "", "change");
    assert_equal(field.value, "7");
  });
});
