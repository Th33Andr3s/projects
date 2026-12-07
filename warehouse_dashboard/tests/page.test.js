// Tests of the real page (index.html with js/main.js), opened in an iframe and
// driven by its ids (docs/03-arquitectura.md, 30.5 to 30.8).
//
// Where the expected values come from:
//  - The texts of the screen are written by hand from what the person reads:
//    the clock "06:00 · Día 1" at the start, "E-commerce apagado", the
//    messages of the live region.
//  - The clock: at 1x the page gives 4 simulated seconds per second of its own
//    time, so 100 s of the page are 400 s simulated = 6 min 40 s after 06:00,
//    which reads "06:06". The order spike lasts 120 simulated seconds = 30 s of
//    the page at 1x.
//  - The connection of the page with the simulation: with the same seed, the
//    page shows what a simulation built apart gives (from tests/sim_harness.js)
//    for the same simulated time.
//  - The network wall: what is blocked must be an address that index.html
//    itself loads from the Internet (30.6).
//
// Every test opens the page again, so none depends on another. The page gets
// its frames from the test (30.8): nothing here waits for real time.

import { library_addresses, PAGE_SEED, with_page } from "./page_driver.js";
import { make_sim, run_seconds } from "./sim_harness.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

// Reads a number written the Colombian way ("1.234" is 1234).
function read_count(text) {
  return Number(text.replace(/\./g, ""));
}

function stylesheet_addresses(original_html) {
  return [
    ...original_html.matchAll(
      /<link rel="stylesheet" href="(https:\/\/[^"]+)"/g,
    ),
  ].map((found) => found[1]);
}

function import_map_addresses(original_html) {
  const found = original_html.match(
    /<script type="importmap">([\s\S]*?)<\/script>/,
  );
  return Object.values(JSON.parse(found[1]).imports);
}

// ---------------------------------------------------------------------------
// Loading, the network wall and the 3D scene
// ---------------------------------------------------------------------------

test("la página carga sin errores ni avisos de consola, y sin llamar a Math.random", async () => {
  await with_page({}, async (page) => {
    await page.settle();
    page.show_sections();
    page.advance_seconds(5);
    assert_deep_equal(page.page_errors(), []);
    assert_deep_equal(page.console_calls(), []);
    assert_equal(page.math_random_calls(), 0);
    assert_equal(page.doc.title, "Simulador de centro de distribución");
  });
});

test("el muro de red está puesto: solo se bloquean las librerías de index.html, y todas las hojas de estilo", async () => {
  await with_page({}, async (page) => {
    await page.settle();
    const allowed = library_addresses(page.original_html);
    const blocked = page.blocked_addresses();
    assert_equal(blocked.length > 0, true, "el muro bloqueó algo");
    for (const address of blocked) {
      assert_equal(
        allowed.includes(address),
        true,
        `bloqueado fuera de las librerías: ${address}`,
      );
    }
    // Font Awesome and the Inter font are style sheets: the wall must have
    // stopped both.
    const sheets = stylesheet_addresses(page.original_html);
    assert_equal(sheets.length, 2);
    for (const sheet of sheets) {
      assert_equal(blocked.includes(sheet), true, `no se bloqueó ${sheet}`);
    }
  });
});

test("sin la escena 3D (el muro no deja bajar Three.js) se avisa y los controles siguen", async () => {
  await with_page({}, async (page) => {
    await page.settle();
    const message = page.element("scene_message");
    assert_equal(message.hidden, false);
    assert_equal(
      message.textContent.includes("No se pudo cargar la escena 3D."),
      true,
    );
    // With WebGL, the page tried Three.js and the wall stopped it.
    const three = import_map_addresses(page.original_html).find((address) =>
      address.includes("three.module.js")
    );
    assert_equal(page.blocked_addresses().includes(three), true);
    // The page works anyway.
    assert_equal(
      page.element("play_button").getAttribute("aria-label"),
      "Pausar",
    );
    page.click("play_button");
    assert_equal(
      page.element("play_button").getAttribute("aria-label"),
      "Reproducir",
    );
  });
});

test("sin WebGL ni siquiera se pide Three.js, y se da el mismo aviso", async () => {
  await with_page({ no_webgl: true }, async (page) => {
    await page.settle();
    const three = import_map_addresses(page.original_html).find((address) =>
      address.includes("three.module.js")
    );
    assert_equal(page.blocked_addresses().includes(three), false);
    assert_equal(page.element("scene_message").hidden, false);
    page.advance_seconds(2);
    assert_deep_equal(page.page_errors(), []);
    assert_deep_equal(page.console_calls(), []);
  });
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

test("arranca con el e-commerce apagado, el reloj en las 06:00 del día 1 y el inventario en cero", async () => {
  await with_page({}, (page) => {
    page.show_sections();
    assert_equal(page.text("clock_display"), "06:00 · Día 1");
    assert_equal(page.text("nav_clock"), "06:00 · Día 1");
    assert_equal(page.text("ecommerce_button"), "E-commerce apagado");
    assert_equal(
      page.element("ecommerce_button").getAttribute("aria-pressed"),
      "false",
    );
    assert_equal(
      page.element("play_button").getAttribute("aria-label"),
      "Pausar",
    );
    assert_equal(page.element("speed_1").checked, true);
    assert_equal(page.kpi("Cajas recibidas"), "0");
    assert_equal(page.kpi("Camiones recibidos"), "0");
    assert_equal(page.kpi("Creados"), "0");
    assert_equal(page.kpi("Despachados"), "0");
    const total_card = page.query(".inventory_card_main");
    assert_equal(
      total_card.textContent.includes("Mercancía total en el CD"),
      true,
    );
    assert_equal(
      total_card.querySelector(".inventory_card_value").textContent.trim()
        .startsWith("0"),
      true,
    );
  });
});

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

test("a 1x el reloj da 4 s simulados por segundo de la página, y la pausa lo detiene", async () => {
  await with_page({}, (page) => {
    page.advance_seconds(100);
    assert_equal(page.text("clock_display"), "06:06 · Día 1");
    assert_equal(page.text("nav_clock"), "06:06 · Día 1");

    page.click("play_button");
    assert_equal(page.text("live_status"), "Simulación en pausa.");
    page.advance_seconds(100);
    assert_equal(page.text("clock_display"), "06:06 · Día 1");

    page.click("play_button");
    assert_equal(page.text("live_status"), "Simulación en marcha.");
    page.advance_seconds(100);
    assert_equal(page.text("clock_display"), "06:13 · Día 1");
  });
});

test("la barra espaciadora pausa y reanuda, las teclas del 1 al 7 eligen la velocidad y ? muestra los atajos", async () => {
  await with_page({}, (page) => {
    page.press(" ");
    assert_equal(
      page.element("play_button").getAttribute("aria-label"),
      "Reproducir",
    );
    page.press(" ");
    assert_equal(
      page.element("play_button").getAttribute("aria-label"),
      "Pausar",
    );
    const speeds = [1, 2, 5, 10, 25, 50, 100];
    speeds.forEach((speed, index) => {
      page.press(String(index + 1));
      assert_equal(
        page.element(`speed_${speed}`).checked,
        true,
        `tecla ${index + 1}`,
      );
      assert_equal(page.text("live_status"), `Velocidad ${speed}×.`);
    });
    page.press("?");
    assert_equal(page.element("shortcuts_dialog").open, true);
  });
});

test("con la misma semilla la página muestra lo que da la simulación armada aparte", async () => {
  await with_page({ seed: PAGE_SEED }, (page) => {
    page.show_sections();
    page.click("speed_100");
    // The page runs to the 06:30 mark and stops there, so what it shows is
    // what the simulation has at 1,800 s.
    for (
      let frames = 0;
      frames < 400 && page.text("clock_display") !== "06:30 · Día 1";
      frames += 1
    ) {
      page.advance_frames(1);
    }
    page.click("play_button");
    page.advance_frames(10);
    assert_equal(page.text("clock_display"), "06:30 · Día 1");

    const { sim } = make_sim({ seed: PAGE_SEED });
    run_seconds(sim, 1800);
    const kpis = sim.get_kpis();
    assert_equal(
      kpis.trucks_received > 0,
      true,
      "la simulación de comparación recibió camiones",
    );
    assert_equal(kpis.boxes_received > 0, true, "y cajas");
    assert_equal(
      read_count(page.kpi("Camiones recibidos")),
      kpis.trucks_received,
    );
    assert_equal(read_count(page.kpi("Cajas recibidas")), kpis.boxes_received);
    assert_equal(
      read_count(page.kpi("Camiones en el parqueadero")),
      kpis.trucks_parked,
    );
    assert_equal(read_count(page.kpi("Muelles ocupados")), kpis.docks_busy);
    assert_equal(page.math_random_calls(), 0);
  });
});

test("con otra semilla la programación de camiones cambia, y con la misma se repite", async () => {
  // The schedule of the trucks (arrival, origin and load of each one) is drawn
  // from the seed, and the table shows it from the first moment.
  async function schedule_of(seed) {
    let rows = "";
    await with_page({ seed }, (page) => {
      page.advance_frames(10);
      page.show_sections();
      page.advance_frames(10);
      rows = page.query_all("#yard_body tbody tr").slice(0, 8).map((row) =>
        row.textContent
      ).join("\n");
    });
    return rows;
  }
  const first = await schedule_of(PAGE_SEED);
  const repeated = await schedule_of(PAGE_SEED);
  const other = await schedule_of(PAGE_SEED + 1);
  assert_equal(first.split("\n").length, 8);
  assert_equal(repeated, first);
  assert_equal(other !== first, true);
});

// ---------------------------------------------------------------------------
// Switches and dialogs
// ---------------------------------------------------------------------------

test("el e-commerce se enciende y se apaga, y la página lo anuncia", async () => {
  await with_page({}, (page) => {
    page.click("ecommerce_button");
    assert_equal(page.text("ecommerce_button"), "E-commerce encendido");
    assert_equal(
      page.element("ecommerce_button").getAttribute("aria-pressed"),
      "true",
    );
    assert_equal(
      page.text("live_status"),
      "E-commerce encendido: llegan pedidos de clientes.",
    );
    page.click("ecommerce_button");
    assert_equal(page.text("ecommerce_button"), "E-commerce apagado");
    assert_equal(
      page.text("live_status"),
      "E-commerce apagado: no entran pedidos nuevos; los que están en proceso terminan.",
    );
  });
});

test("con el e-commerce apagado no nace ningún pedido, por mucho tiempo que pase", async () => {
  await with_page({}, (page) => {
    page.show_sections();
    page.click("speed_100");
    page.advance_seconds(5);
    assert_equal(page.kpi("Creados"), "0");
    assert_equal(page.kpi("Rechazados por cola llena"), "0");
  });
});

test("reiniciar (con el botón o con la tecla R) pide confirmación, vuelve el reloj a las 06:00 y apaga el e-commerce", async () => {
  await with_page({}, (page) => {
    page.click("ecommerce_button");
    page.advance_seconds(100);
    assert_equal(page.text("clock_display"), "06:06 · Día 1");

    page.click("reset_button");
    assert_equal(page.element("reset_dialog").open, true);
    // Saying no changes nothing.
    page.click("reset_cancel_button");
    assert_equal(page.element("reset_dialog").open, false);
    assert_equal(page.text("clock_display"), "06:06 · Día 1");

    // The R key asks for the same confirmation.
    page.press("r");
    assert_equal(page.element("reset_dialog").open, true);
    page.click("reset_confirm_button");
    assert_equal(page.element("reset_dialog").open, false);
    // The clock shows the new time on the next frame.
    page.advance_frames(1);
    assert_equal(page.text("clock_display"), "06:00 · Día 1");
    assert_equal(page.text("ecommerce_button"), "E-commerce apagado");
    assert_equal(
      page.text("live_status"),
      "Simulación reiniciada. Inventario en cero y e-commerce apagado.",
    );
  });
});

// ---------------------------------------------------------------------------
// Disruptions, as the person uses them
// ---------------------------------------------------------------------------

test("las cuatro disrupciones empiezan apagadas; el pico de pedidos se enciende con su botón y se apaga solo a los 120 s simulados", async () => {
  await with_page({}, (page) => {
    page.show_sections();
    // The four disruptions have their button and start off.
    const kinds = page.query_all("[data-disruption]").map((candidate) =>
      candidate.dataset.disruption
    );
    assert_deep_equal(kinds, [
      "belt_down",
      "forklift_maintenance",
      "order_spike",
      "delayed_truck",
    ]);
    for (const candidate of page.query_all("[data-disruption]")) {
      assert_equal(candidate.getAttribute("aria-pressed"), "false");
    }
    const button = page.query('[data-disruption="order_spike"]');
    assert_equal(button.getAttribute("aria-pressed"), "false");
    page.click(button);
    assert_equal(button.getAttribute("aria-pressed"), "true");
    // 120 simulated seconds are 30 s of the page at 1x.
    page.advance_seconds(29);
    assert_equal(button.getAttribute("aria-pressed"), "true");
    page.advance_seconds(2);
    assert_equal(button.getAttribute("aria-pressed"), "false");
  });
});

// ---------------------------------------------------------------------------
// The yard, as the person uses it
// ---------------------------------------------------------------------------

function yard_button(page, text) {
  const button = page.query_all("#yard_body .dock_actions button").find((
    candidate,
  ) => candidate.textContent.trim() === text);
  if (!button) throw new Error(`the yard has no button "${text}"`);
  return button;
}

// The "Llegar ahora" button of the yard section (the one in the top bar has no
// switch for the stopped arrivals).
function send_now_button(page) {
  return page.query("#yard_body .send_now_form button");
}

function dock_texts(page) {
  return page.query_all("#yard_body .dock_toggle:not(.gate_toggle)").map((
    button,
  ) => button.textContent.trim());
}

function parked_text(page) {
  return page.query("#yard_body").textContent.match(
    /Plazas ocupadas: \d+ de \d+/,
  )[0];
}

test("con todos los muelles cerrados ningún camión acopla: esperan parqueados; al abrir, descargan", async () => {
  await with_page({}, (page) => {
    page.show_sections();
    page.click("speed_100");
    page.click(yard_button(page, "Cerrar todos los muelles"));
    assert_equal(
      yard_button(page, "Abrir todos los muelles").getAttribute("aria-pressed"),
      "true",
    );
    page.advance_seconds(1);
    assert_equal(
      page.query(".dock_status").textContent,
      "Todos los muelles están cerrados: los camiones esperan parqueados.",
    );

    page.type("send_trucks_input", 3);
    page.click("send_trucks_button");
    assert_equal(
      page.text("live_status").startsWith("Llegan 3 camiones ahora"),
      true,
    );
    page.advance_seconds(3);
    // The three trucks and the first scheduled one are parked; no dock works.
    assert_equal(
      read_count(page.kpi("Camiones recibidos")) >= 4,
      true,
      `recibidos: ${page.kpi("Camiones recibidos")}`,
    );
    assert_equal(
      read_count(page.kpi("Camiones en el parqueadero")),
      read_count(page.kpi("Camiones recibidos")),
    );
    assert_equal(page.kpi("Cajas recibidas"), "0");
    assert_equal(page.kpi("Muelles ocupados"), "0");
    for (const text of dock_texts(page)) {
      assert_equal(text.endsWith("Bloqueado"), true, text);
    }

    page.click(yard_button(page, "Abrir todos los muelles"));
    // The first truck takes a dock within a few frames of the page.
    let working = false;
    for (let frames = 0; frames < 100 && !working; frames += 1) {
      page.advance_frames(1);
      working = dock_texts(page).some((text) => /Camión \d+$/.test(text));
    }
    assert_equal(working, true, dock_texts(page).join(" / "));
    page.advance_seconds(3);
    assert_equal(
      read_count(page.kpi("Cajas recibidas")) > 0,
      true,
      `cajas: ${page.kpi("Cajas recibidas")}`,
    );
  });
});

test("con las llegadas detenidas ningún camión llega, el botón Llegar ahora se apaga, y al reanudar vuelven", async () => {
  await with_page({}, (page) => {
    page.show_sections();
    page.click("speed_100");
    page.click(yard_button(page, "Detener llegada de camiones"));
    page.advance_seconds(1);
    assert_equal(
      page.query(".dock_status").textContent,
      "Llegadas detenidas: no llega ningún camión hasta que las reanudes.",
    );
    assert_equal(send_now_button(page).disabled, true);
    // More than an hour passes, with trucks scheduled in it: none arrives.
    page.advance_seconds(10);
    assert_equal(page.kpi("Camiones recibidos"), "0");
    assert_equal(page.kpi("Cajas recibidas"), "0");
    assert_equal(
      parked_text(page).startsWith("Plazas ocupadas: 0 de"),
      true,
      parked_text(page),
    );

    page.click(yard_button(page, "Reanudar llegada de camiones"));
    page.advance_seconds(1);
    assert_equal(send_now_button(page).disabled, false);
    page.type("send_trucks_input", 2);
    page.click("send_trucks_button");
    page.advance_seconds(3);
    assert_equal(
      read_count(page.kpi("Camiones recibidos")) >= 2,
      true,
      `recibidos: ${page.kpi("Camiones recibidos")}`,
    );
  });
});

test("los camiones ya salen de a uno: pedir 41 no hace nada y pedir 40 sí", async () => {
  await with_page({}, (page) => {
    page.show_sections();
    page.type("send_trucks_input", 41);
    page.click("send_trucks_button");
    assert_equal(page.text("live_status"), "");
    page.type("send_trucks_input", 40);
    page.click("send_trucks_button");
    assert_equal(
      page.text("live_status").startsWith("Llegan 40 camiones ahora"),
      true,
    );
  });
});
