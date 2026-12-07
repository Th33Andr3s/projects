// Tests of the whole flow of the simulation: the path of every box through its
// states, the conservation of boxes, the exact repetition of a run with the
// same seed, the absence of `Math.random`, and that the flow never stops for
// good (docs/03-arquitectura.md, 30.4 and 30.7).
//
// Where the expected values come from: the conservation and the order of the
// states are properties that must hold at every step, whatever the numbers;
// they do not depend on a value worked out by hand. The seeds are fixed, so
// every run is the same one each time.

import { SIM_STEP_SECONDS } from "../js/config.js";
import {
  check_invariants,
  make_sim,
  run_seconds,
  run_until,
  start_trail,
  step_once,
  stock_up,
  summarize,
} from "./sim_harness.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

const HOUR = 3600;

// The states of a box, in the order of its journey. A box only goes forward,
// except that a cancelled order sends its boxes back to the active.
const BOX_JOURNEY = [
  "IN_TRUCK",
  "ON_RAIL",
  "ON_DOCK_PALLET",
  "IN_STAGING",
  "ON_PALLET",
  "IN_RESERVE",
  "IN_TOTE",
  "IN_ACTIVE",
  "PICKED",
  "ON_FLOOR_BELT",
  "ON_MAIN_BELT",
  "IN_WALL_SLOT",
  "IN_ORDER_TOTE",
  "PACKING",
  "PACKED",
  "ON_DISPATCH_BELT",
  "IN_DISPATCH_BIN",
  "LOADED",
  "SHIPPED",
];

// A cancellable order with a box already picked up and on its way.
function in_transit_order(sim) {
  return sim.orders.orders.find(
    (order) =>
      order.is_cancellable &&
      order.lines.some((line) =>
        line.box &&
        ["PICKED", "ON_FLOOR_BELT", "ON_MAIN_BELT", "IN_WALL_SLOT"].includes(
          line.box.machine.state,
        )
      ),
  );
}

function run_full_flow(seed, hours, hooks, stock_hours = 2) {
  const { sim } = make_sim({ seed });
  stock_up(sim, 6, stock_hours * HOUR, hooks);
  sim.set_ecommerce(true);
  run_seconds(sim, hours * HOUR, hooks);
  return sim;
}

test("toda caja recorre sus estados en orden, y las del pedido cancelado vuelven al activo", () => {
  const trail = start_trail();
  try {
    const { sim } = make_sim({ seed: 3 });
    const hooks = { on_minute: check_invariants };
    stock_up(sim, 6, HOUR, hooks);
    sim.set_ecommerce(true);
    // One order is cancelled while its boxes travel, so the way back is seen.
    const in_transit = (current) => in_transit_order(current) !== undefined;
    assert_equal(
      run_until(sim, in_transit, 3 * HOUR, hooks),
      true,
      "hubo un pedido en camino",
    );
    const cancelled = sim.cancel_order(in_transit_order(sim).id, false);
    assert_equal(cancelled.ok, true);
    // Orders made from 07:00 on take the 09:00 cut-off, which sends boxes out.
    run_seconds(sim, 2 * HOUR, hooks);

    let judged = 0;
    let went_back = 0;
    for (const box of sim.boxes) {
      const states = trail.states_of(box.machine);
      assert_equal(
        states[0],
        "IN_TRUCK",
        `caja ${box.id}: empieza en el camión`,
      );
      for (let index = 1; index < states.length; index += 1) {
        const from = BOX_JOURNEY.indexOf(states[index - 1]);
        const to = BOX_JOURNEY.indexOf(states[index]);
        assert_equal(
          from >= 0 && to >= 0,
          true,
          `caja ${box.id}: estado conocido`,
        );
        if (to <= from) {
          // The only way back is to the active, after a cancellation.
          assert_equal(
            states[index],
            "IN_ACTIVE",
            `caja ${box.id}: vuelta ${states.join(">")}`,
          );
          went_back += 1;
        }
      }
      judged += 1;
    }
    assert_equal(judged > 500, true, "se juzgaron muchas cajas");
    assert_equal(went_back > 0, true, "se vio la vuelta al activo");
    assert_equal(sim.counters.boxes_shipped > 0, true, "salieron cajas");
  } finally {
    trail.stop();
  }
});

test("la misma semilla repite la corrida campo por campo, y otra semilla la cambia", () => {
  const first = summarize(run_full_flow(11, 0.5, {}, 0.5));
  const again = summarize(run_full_flow(11, 0.5, {}, 0.5));
  const other = summarize(run_full_flow(12, 0.5, {}, 0.5));
  assert_deep_equal(again, first);
  assert_equal(first.counters.orders_created > 0, true);
  assert_equal(JSON.stringify(other) !== JSON.stringify(first), true);
});

// ---------------------------------------------------------------------------
// No Math.random
// ---------------------------------------------------------------------------

// Every file of js/, not only the ones the simulation imports: the plan says
// that nothing in js/ uses `Math.random`, and the page (audio, camera, scene)
// is as much a part of that as the simulation. The files come from the folder
// listing of the local server, and the imports (static and `import()`) are
// followed as well, so a file that the listing missed is still read.
const JS_FOLDER_URL = new URL("../js/", import.meta.url);
const READ_BATCH_SIZE = 8;
// A file name of js/: lowercase letters, digits and underscores (E-006: the
// digit was left out, so a file such as `zz2_file.js` was never read).
const JS_FILE_NAME = "[a-z0-9_]+\\.js";
const LISTED_FILE_PATTERN = new RegExp(`href="(${JS_FILE_NAME})"`, "g");
const IMPORTED_FILE_PATTERN = new RegExp(
  `(?:from|import\\()\\s*"\\./(${JS_FILE_NAME})"`,
  "g",
);

async function read_js(name) {
  const response = await fetch(new URL(name, JS_FOLDER_URL));
  return response.text();
}

async function all_js_sources() {
  const listing = await (await fetch(JS_FOLDER_URL)).text();
  const listed = [...listing.matchAll(LISTED_FILE_PATTERN)].map((match) =>
    match[1]
  );
  // The listed files are read a few at a time (the local server drops
  // connections when too many open at once); the imports are then followed
  // for any file the listing did not show.
  const found = new Map();
  for (let start = 0; start < listed.length; start += READ_BATCH_SIZE) {
    const batch = listed.slice(start, start + READ_BATCH_SIZE);
    const texts = await Promise.all(batch.map(read_js));
    batch.forEach((name, index) => found.set(name, texts[index]));
  }
  const pending = ["main.js", "simulation.js"];
  while (pending.length > 0) {
    const name = pending.pop();
    if (!found.has(name)) found.set(name, await read_js(name));
    for (const match of found.get(name).matchAll(IMPORTED_FILE_PATTERN)) {
      if (!found.has(match[1])) pending.push(match[1]);
    }
  }
  return { found, listed };
}

// The `(?<!:)` keeps the `//` of an address inside a string from being taken
// for the start of a comment.
function without_comments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(?<!:)\/\/.*$/gm, "");
}

// The three ways of reaching it: `Math.random`, `Math["random"]` and taking
// `random` out of `Math`.
const MATH_RANDOM_FORMS = [
  /\bMath\s*\.\s*random\b/,
  /\bMath\s*\[\s*["'`]random["'`]\s*\]/,
  /\{[^}]*\brandom\b[^}]*\}\s*=\s*(?:globalThis\.)?Math\b/,
];

function uses_math_random(code) {
  return MATH_RANDOM_FORMS.some((form) => form.test(code));
}

test("la búsqueda de Math.random reconoce cada forma de escribirlo, y no se confunde con comentarios", () => {
  assert_equal(uses_math_random(without_comments("x = Math.random();")), true);
  assert_equal(uses_math_random(without_comments("x = Math . random;")), true);
  assert_equal(
    uses_math_random(without_comments('x = Math["random"]();')),
    true,
  );
  assert_equal(
    uses_math_random(without_comments("const { random } = Math;")),
    true,
  );
  assert_equal(
    uses_math_random(without_comments("x = globalThis.Math.random();")),
    true,
  );
  // Comments and a different method are not a use.
  assert_equal(
    uses_math_random(without_comments("// no Math.random here\nx = 1;")),
    false,
  );
  assert_equal(
    uses_math_random(without_comments("/* Math.random */ x = Math.floor(2);")),
    false,
  );
  // The `//` of an address is not a comment: what follows it is still code.
  assert_equal(
    uses_math_random(
      without_comments('u = "https://a.b"; x = Math.random();'),
    ),
    true,
  );
});

test("la lista de archivos de js/ y los imports reconocen un nombre con dígito (E-006)", () => {
  const listing = '<a href="zz2_file.js">zz2_file.js</a><a href="a_b.js">';
  assert_deep_equal(
    [...listing.matchAll(LISTED_FILE_PATTERN)].map((match) => match[1]),
    ["zz2_file.js", "a_b.js"],
  );
  const code = 'import { a } from "./zz2_file.js"; import("./x9.js");';
  assert_deep_equal(
    [...code.matchAll(IMPORTED_FILE_PATTERN)].map((match) => match[1]),
    ["zz2_file.js", "x9.js"],
  );
});

test("ningún archivo de js/ usa Math.random", async () => {
  const { found, listed } = await all_js_sources();
  assert_equal(listed.length > 10, true, "se leyó la lista de archivos de js/");
  for (const name of ["main.js", "audio.js", "rng.js", "simulation.js"]) {
    assert_equal(found.has(name), true, `se leyó ${name}`);
  }
  // Every file that was followed by an import is also in the listing.
  assert_deep_equal([...found.keys()].sort(), [...listed].sort());
  for (const [name, text] of found) {
    assert_equal(uses_math_random(without_comments(text)), false, name);
  }
});

test("una hora de corrida no llama a Math.random ni una vez", () => {
  const original = Math.random;
  let calls = 0;
  Math.random = () => {
    calls += 1;
    return original();
  };
  try {
    run_full_flow(5, 0.5, {}, 1);
  } finally {
    Math.random = original;
  }
  assert_equal(calls, 0);
});

// ---------------------------------------------------------------------------
// The flow never stops for good
// ---------------------------------------------------------------------------

const LONGEST_STILL_SECONDS = 600;
const WARM_UP_SECONDS = HOUR;
// Four hours: the warm-up plus three hours to watch (decision 6a). The other
// long scenarios were shortened to keep the whole suite within the 30 s of
// docs/03-arquitectura.md, 30.9.
const LONG_RUN_HOURS = 4;

// What moves when the flow moves: boxes in, orders packed and sent, trucks.
function progress_of(sim) {
  const { counters } = sim;
  return (
    counters.boxes_received +
    counters.orders_packed +
    counters.orders_dispatched +
    counters.orders_delivered +
    counters.trucks_dispatched +
    counters.trucks_received
  );
}

test("las cajas se conservan cada minuto y el flujo no se detiene del todo, en 4 horas con 3 semillas", () => {
  const steps_per_minute = 60 / SIM_STEP_SECONDS;
  for (const seed of [1, 2, 3]) {
    let checks = 0;
    const { sim } = make_sim({ seed });
    sim.receiving.schedule.add_manual(6, sim.now);
    sim.set_ecommerce(true);
    let last_progress = progress_of(sim);
    let still_since = sim.now;
    let longest = 0;
    const steps = Math.round((LONG_RUN_HOURS * HOUR) / SIM_STEP_SECONDS);
    for (let count = 0; count < steps; count += 1) {
      step_once(sim);
      if (sim.steps % steps_per_minute === 0) {
        check_invariants(sim);
        checks += 1;
      }
      const now_progress = progress_of(sim);
      if (now_progress !== last_progress) {
        last_progress = now_progress;
        still_since = sim.now;
      }
      // The first trucks need time to arrive and dock, so the count starts
      // after the first hour.
      if (sim.now >= WARM_UP_SECONDS) {
        longest = Math.max(longest, sim.now - still_since);
      }
    }
    assert_equal(
      longest < LONGEST_STILL_SECONDS,
      true,
      `semilla ${seed}: la ventana quieta más larga fue de ${longest} s`,
    );
    assert_equal(progress_of(sim) > 100, true, `semilla ${seed}: avanzó`);
    assert_equal(
      checks,
      LONG_RUN_HOURS * 60,
      `semilla ${seed}: se revisó cada minuto`,
    );
    assert_equal(sim.counters.boxes_created > 0, true);
    assert_equal(sim.counters.orders_created > 0, true);
  }
});

// The names of the random streams are part of the design: changing one changes
// every run. The expected seeds come from an independent xmur3 implementation
// (Python) over the text "<seed>:<name>".
// deno-fmt-ignore
const STREAM_SEEDS = {
  7: {
    rng_trucks: 1113009468,
    rng_agenda: 3957858598,
    rng_destinations: 319413308,
    rng_order_destinations: 1046410863,
    rng_routes: 4154967523,
    rng_coordinator: 2492772015,
    rng_orders: 1296353926,
    rng_pack: 1456248419,
  },
  20261007: {
    rng_trucks: 3587201731,
    rng_agenda: 769726392,
    rng_destinations: 3937133109,
    rng_order_destinations: 100028080,
    rng_routes: 3153344725,
    rng_coordinator: 795854294,
    rng_orders: 46418943,
    rng_pack: 2983386692,
  },
};

test("la simulación saca cada flujo de azar de su nombre y de la semilla", () => {
  for (const [seed, expected] of Object.entries(STREAM_SEEDS)) {
    const { sim } = make_sim({ seed: Number(seed) });
    for (const [stream, stream_seed] of Object.entries(expected)) {
      assert_equal(sim[stream].seed, stream_seed, `${stream}, semilla ${seed}`);
    }
  }
});

test("una cubeta de subida lleva hasta 10 cajas, y llega a llevar 10", () => {
  const { sim } = make_sim({ seed: 2 });
  let most_boxes = 0;
  stock_up(sim, 6, HOUR, {
    on_step: (current) => {
      for (const tote of current.totes) {
        if (tote.variant === "in") {
          most_boxes = Math.max(most_boxes, tote.boxes.length);
        }
      }
    },
  });
  assert_equal(most_boxes, 10);
});
