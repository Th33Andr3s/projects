// Helper for the simulation tests: it builds a simulation with a fixed seed,
// the factory catalog and a fixed start date, advances it step by step, and
// checks its invariants while it runs (docs/03-arquitectura.md, 30.4 and 30.7).
//
// The simulation does not use the page or Three.js (D-09), so the modules are
// imported as they are. Nothing in js/ is changed or moved to make that
// possible.

import { Config, SIM_STEP_SECONDS } from "../js/config.js";
import { YardConfig } from "../js/yard_config.js";
import { build_layout } from "../js/layout.js";
import { Simulation } from "../js/simulation.js";
import { apply_catalog, default_catalog } from "../js/catalog.js";
import { StateMachine } from "../js/state_machines.js";
import { assert_equal } from "./test_runner.js";

// 06:00 of 2026-10-14 in the clock of the simulation (it is only used to write
// dates, so it does not depend on the time zone of the machine).
export const FIXED_START_MS = Date.UTC(2026, 9, 14, 6, 0, 0);

const SECONDS_PER_MINUTE = 60;
const EPSILON = 1e-9;
const BELT_GAP_METERS = 0.12;

// The catalog is shared by the whole page, so every simulation starts from the
// factory one.
export function use_factory_catalog() {
  apply_catalog(default_catalog());
}

// A simulation with its own configuration and yard. `params` sets slider
// values; `setup` runs on the yard before the simulation is built.
export function make_sim({ seed = 1, params = {}, setup = null } = {}) {
  use_factory_catalog();
  const config = new Config();
  for (const [key, value] of Object.entries(params)) config.set(key, value);
  const yard = new YardConfig();
  if (setup) setup(yard);
  const sim = new Simulation(
    config,
    yard,
    build_layout(),
    seed,
    FIXED_START_MS,
  );
  return { sim, config, yard };
}

export function step_once(sim) {
  sim.step((sim.steps + 1) * SIM_STEP_SECONDS);
}

// Advances `seconds` of simulated time (a multiple of the step). `on_step`, if
// given, runs after every step; `on_minute`, after every simulated minute.
export function run_seconds(
  sim,
  seconds,
  { on_step = null, on_minute = null } = {},
) {
  const steps = Math.round(seconds / SIM_STEP_SECONDS);
  const steps_per_minute = SECONDS_PER_MINUTE / SIM_STEP_SECONDS;
  for (let count = 0; count < steps; count += 1) {
    step_once(sim);
    if (on_step) on_step(sim);
    if (on_minute && sim.steps % steps_per_minute === 0) on_minute(sim);
  }
}

// Advances until `condition(sim)` is true, up to `limit_seconds`. Returns
// whether it happened.
export function run_until(sim, condition, limit_seconds, hooks = {}) {
  const steps = Math.round(limit_seconds / SIM_STEP_SECONDS);
  const steps_per_minute = SECONDS_PER_MINUTE / SIM_STEP_SECONDS;
  for (let count = 0; count < steps; count += 1) {
    if (condition(sim)) return true;
    step_once(sim);
    if (hooks.on_step) hooks.on_step(sim);
    if (hooks.on_minute && sim.steps % steps_per_minute === 0) {
      hooks.on_minute(sim);
    }
  }
  return condition(sim);
}

// Brings stock to the active multilevel: trucks sent right away, then time for
// them to unload and for the boxes to travel stock -> reserve -> active.
export function stock_up(sim, trucks = 6, seconds = 7200, hooks = {}) {
  sim.receiving.schedule.add_manual(trucks, sim.now);
  run_seconds(sim, seconds, hooks);
}

// What a person can see of a run, as plain data: two runs with the same seed
// and the same actions must give the same one, field by field.
export function summarize(sim) {
  return {
    now: sim.now,
    steps: sim.steps,
    counters: { ...sim.counters },
    kpis: sim.get_kpis(),
    boxes_by_state: sim.box_counts_by_state(),
    inventory: sim.inventory.summary(),
    economy: sim.inventory.economy(),
    alerts: sim.alerts.map((alert) => alert.key),
    otd_totals: { ...sim.outbound.otd_totals },
  };
}

// ---------------------------------------------------------------------------
// Invariants
// ---------------------------------------------------------------------------

// Fails with a message that says what broke and when. Used every simulated
// minute of the long scenarios.
export function check_invariants(sim) {
  const when = `en t=${sim.now} s (semilla ${sim.seed})`;
  const { counters } = sim;

  // Conservation of boxes: every box ever created is alive or was shipped.
  assert_equal(
    counters.boxes_created,
    sim.boxes.length + counters.boxes_shipped,
    `cajas creadas = vivas + enviadas ${when}:`,
  );
  sim.boxes.forEach((box, index) => {
    if (box.list_index !== index) {
      throw new Error(
        `la caja ${box.id} no está en su lugar de la lista ${when}`,
      );
    }
  });
  assert_equal(
    counters.boxes_received,
    sim.inventory.received_boxes.reduce((sum, value) => sum + value, 0),
    `cajas recibidas del contador y del inventario ${when}:`,
  );

  // Orders never run ahead of each other.
  const ordered = [
    [
      "despachados <= creados",
      counters.orders_dispatched,
      counters.orders_created,
    ],
    [
      "entregados <= despachados",
      counters.orders_delivered,
      counters.orders_dispatched,
    ],
    [
      "a tiempo <= entregados",
      counters.orders_on_time,
      counters.orders_delivered,
    ],
    [
      "cancelados <= creados",
      counters.orders_cancelled,
      counters.orders_created,
    ],
  ];
  for (const [what, smaller, larger] of ordered) {
    if (smaller > larger) {
      throw new Error(`${what}: ${smaller} > ${larger} ${when}`);
    }
  }

  // Belts: two neighbours never get closer than the spacing rule.
  for (const belt of sim.belts) {
    for (let index = 1; index < belt.items.length; index += 1) {
      const front = belt.items[index - 1];
      const back = belt.items[index];
      const minimum = (front.belt_length + back.belt_length) / 2 +
        BELT_GAP_METERS;
      if (front.s - back.s < minimum - EPSILON) {
        throw new Error(`banda ${belt.id}: dos elementos se pisan ${when}`);
      }
    }
  }
}

// Wall slots and outbound totes: an order's tote is made only when all its
// boxes are in its wall slot, and it carries all of them.
export function check_complete_orders_only(sim) {
  const when = `en t=${sim.now} s`;
  for (const wall of sim.orders.walls) {
    for (const slot of wall.slots) {
      const state = slot.machine.state;
      if ((state === "COMPLETE" || state === "EMPTYING") && slot.order) {
        if (slot.boxes.length !== slot.order.lines.length) {
          throw new Error(
            `la casilla de ${slot.order.id} está ${state} con ${slot.boxes.length} de ${slot.order.lines.length} cajas ${when}`,
          );
        }
      }
    }
  }
  for (const tote of sim.totes) {
    if (tote.variant !== "out") continue;
    if (tote.boxes.length !== tote.order.lines.length) {
      throw new Error(
        `la cubeta del pedido ${tote.order.id} salió con ${tote.boxes.length} de ${tote.order.lines.length} cajas ${when}`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// The path of every box through its states
// ---------------------------------------------------------------------------

// Records the states each state machine goes through, by wrapping `go_to`
// while a scenario runs. `stop()` puts the original back, and must be called
// in a `finally`.
export function start_trail() {
  const original = StateMachine.prototype.go_to;
  const trail = new Map();
  StateMachine.prototype.go_to = function (next_state, now) {
    let states = trail.get(this);
    if (!states) {
      states = [this.state];
      trail.set(this, states);
    }
    states.push(next_state);
    return original.call(this, next_state, now);
  };
  return {
    // The states a machine has been through, starting with its first one.
    states_of(machine) {
      return trail.get(machine) ?? [machine.state];
    },
    stop() {
      StateMachine.prototype.go_to = original;
    },
  };
}
