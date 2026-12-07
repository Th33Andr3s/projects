// Tests of the four disruptions the person can turn on and off: main belt
// down, forklift in maintenance, spike of orders and delayed truck.
//
// Where the expected values come from:
//  - Order spike: the rate is multiplied by 5 and it ends by itself 120 s
//    after it starts (ORDER_SPIKE_SECONDS); with 0.8 orders per minute the
//    rate is 0.8 / 60 per second, and during the spike 4 / 60.
//  - Delayed truck: the first truck of the first day arrives at 40 s and
//    comes out to the road 30 s before. Delaying it at 0.25 s (after the first
//    step, when the schedule exists) makes the arrival 0.25 + (40 - 0.25) * 3
//    = 119.5 s and the exit to the road 89.5 s. Turning it off puts it back to
//    40 s and 10 s.
//  - The rest are properties: a stopped belt does not move its boxes, a
//    forklift in maintenance does no work and comes back when it is turned off.

import { ORDER_SPIKE_FACTOR, ORDER_SPIKE_SECONDS } from "../js/config.js";
import { DISRUPTION_KINDS } from "../js/disruptions.js";
import {
  check_invariants,
  make_sim,
  run_seconds,
  run_until,
  step_once,
  stock_up,
} from "./sim_harness.js";
import {
  assert_close,
  assert_deep_equal,
  assert_equal,
  test,
} from "./test_runner.js";

const BASE_RATE_PER_SECOND = 0.8 / 60;
const FIRST_TRUCK_ARRIVAL = 40;
const SPAWN_LEAD_SECONDS = 30;
const DELAY_FACTOR = 3;
const STEP_SECONDS = 0.25;

test("son cuatro, y ninguna está activa al empezar", () => {
  const { sim } = make_sim({ seed: 1 });
  assert_deep_equal(DISRUPTION_KINDS, [
    "belt_down",
    "forklift_maintenance",
    "order_spike",
    "delayed_truck",
  ]);
  for (const kind of DISRUPTION_KINDS) {
    assert_equal(sim.disruptions.is_active(kind), false, kind);
  }
  assert_equal(sim.disruptions.spike_remaining(0), 0);
});

// ---------------------------------------------------------------------------
// Main belt down
// ---------------------------------------------------------------------------

test("con la banda principal caída sus cajas no se mueven, y al volver siguen", () => {
  const { sim } = make_sim({
    seed: 4,
    params: { orders_per_minute: 6, pickers_per_floor: 3 },
  });
  const hooks = { on_minute: check_invariants };
  stock_up(sim, 6, 2 * 3600, hooks);
  sim.set_ecommerce(true);
  const main = sim.orders.main;
  assert_equal(run_until(sim, () => main.items.length >= 2, 3600, hooks), true);
  assert_equal(main.is_running, true);

  sim.disruptions.set("belt_down", true, sim.now);
  assert_equal(main.is_running, false);
  const positions = main.items.map((item) => item.s);
  run_seconds(sim, 20, hooks);
  // The boxes that were on the belt are where they were; nothing moved.
  assert_deep_equal(
    main.items.slice(0, positions.length).map((item) => item.s),
    positions,
  );
  assert_equal(sim.disruptions.is_active("belt_down"), true);

  sim.disruptions.set("belt_down", false, sim.now);
  assert_equal(main.is_running, true);
  run_seconds(sim, 20, hooks);
  const moved = main.items.some((item, index) =>
    index < positions.length && item.s !== positions[index]
  );
  assert_equal(
    moved || main.items.length !== positions.length,
    true,
    "la banda volvió a andar",
  );
});

// ---------------------------------------------------------------------------
// Forklift in maintenance
// ---------------------------------------------------------------------------

test("un montacarga va a mantenimiento, no trabaja mientras está allí y vuelve al apagarla", () => {
  const { sim } = make_sim({ seed: 1 });
  const hooks = { on_minute: check_invariants };
  stock_up(sim, 6, 3600, hooks);
  const in_maintenance = () =>
    sim.forklifts.filter((forklift) =>
      forklift.machine.state === "MAINTENANCE"
    );
  assert_equal(in_maintenance().length, 0);

  sim.disruptions.set("forklift_maintenance", true, sim.now);
  const chosen = sim.disruptions.maintenance_forklift;
  assert_equal(chosen !== null, true);
  // It is idle, so it goes right away, on the next step.
  step_once(sim);
  assert_deep_equal(in_maintenance(), [chosen]);

  // Work arrives: the other forklifts work, this one does not.
  const busy_before = chosen.busy_seconds;
  const others_before = sim.forklifts.filter((forklift) => forklift !== chosen)
    .reduce((sum, forklift) => sum + forklift.busy_seconds, 0);
  sim.receiving.schedule.add_manual(4, sim.now);
  run_seconds(sim, 15 * 60, hooks);
  const others_after = sim.forklifts.filter((forklift) => forklift !== chosen)
    .reduce((sum, forklift) => sum + forklift.busy_seconds, 0);
  assert_deep_equal(in_maintenance(), [chosen]);
  assert_equal(chosen.busy_seconds, busy_before);
  assert_equal(others_after > others_before, true, "los demás sí trabajaron");

  sim.disruptions.set("forklift_maintenance", false, sim.now);
  assert_equal(chosen.machine.state, "IDLE");
  assert_equal(chosen.wants_maintenance, false);
  assert_equal(sim.disruptions.maintenance_forklift, null);
  assert_equal(in_maintenance().length, 0);
  assert_equal(sim.disruptions.is_active("forklift_maintenance"), false);
});

// ---------------------------------------------------------------------------
// Spike of orders
// ---------------------------------------------------------------------------

test("el pico de pedidos multiplica la tasa por 5 y termina solo a los 120 s", () => {
  const { sim } = make_sim({ seed: 1 });
  sim.set_ecommerce(true);
  assert_close(sim.orders.order_rate_per_second(), BASE_RATE_PER_SECOND, 1e-12);
  assert_equal(ORDER_SPIKE_FACTOR, 5);
  assert_equal(ORDER_SPIKE_SECONDS, 120);

  sim.disruptions.set("order_spike", true, sim.now);
  const started_at = sim.now;
  assert_close(
    sim.orders.order_rate_per_second(),
    BASE_RATE_PER_SECOND * 5,
    1e-12,
  );
  assert_equal(sim.disruptions.spike_ends_at, started_at + 120);
  assert_equal(sim.disruptions.spike_remaining(started_at), 120);

  // One step before the end it is still on; at the end it is off.
  run_seconds(sim, 120 - STEP_SECONDS, {});
  assert_equal(sim.disruptions.is_active("order_spike"), true);
  assert_close(
    sim.orders.order_rate_per_second(),
    BASE_RATE_PER_SECOND * 5,
    1e-12,
  );
  assert_equal(sim.disruptions.spike_remaining(sim.now), STEP_SECONDS);
  run_seconds(sim, STEP_SECONDS, {});
  assert_equal(sim.now, started_at + 120);
  assert_equal(sim.disruptions.is_active("order_spike"), false);
  assert_close(sim.orders.order_rate_per_second(), BASE_RATE_PER_SECOND, 1e-12);
  assert_equal(sim.disruptions.spike_ends_at, null);
  assert_equal(sim.disruptions.spike_remaining(sim.now), 0);
});

test("apagar el pico a mano cancela su fin programado", () => {
  const { sim } = make_sim({ seed: 1 });
  sim.set_ecommerce(true);
  sim.disruptions.set("order_spike", true, sim.now);
  assert_equal(sim.disruptions.spike_event_id !== null, true);
  run_seconds(sim, 30, {});
  const events_before_off = sim.events.size;
  sim.disruptions.set("order_spike", false, sim.now);
  // Its scheduled end was taken out of the queue.
  assert_equal(sim.events.size, events_before_off - 1);
  assert_equal(sim.disruptions.spike_event_id, null);
  assert_equal(sim.disruptions.spike_ends_at, null);
  assert_close(sim.orders.order_rate_per_second(), BASE_RATE_PER_SECOND, 1e-12);
  // Turned on again, it lasts 120 s from this moment, not from the first time.
  const second_start = sim.now;
  sim.disruptions.set("order_spike", true, sim.now);
  assert_equal(second_start, 30);
  assert_equal(sim.disruptions.spike_ends_at, 150);
  // The first end (at 120 s) was cancelled: it does not switch the second
  // spike off. Only its own end, at 150 s, does.
  run_seconds(sim, 120 - sim.now, {});
  assert_equal(sim.now, 120);
  assert_equal(sim.disruptions.is_active("order_spike"), true);
  run_seconds(sim, 30 - STEP_SECONDS, {});
  assert_equal(sim.disruptions.is_active("order_spike"), true);
  run_seconds(sim, STEP_SECONDS, {});
  assert_equal(sim.now, second_start + 120);
  assert_equal(sim.disruptions.is_active("order_spike"), false);
});

// ---------------------------------------------------------------------------
// Delayed truck
// ---------------------------------------------------------------------------

test("el camión retrasado llega a las 0:01:59,5 en vez de a las 0:00:40, y sale a la carretera 30 s antes", () => {
  const { sim } = make_sim({ seed: 1 });
  step_once(sim);
  const first = sim.receiving.schedule.entries[0];
  assert_equal(first.arrival_time, FIRST_TRUCK_ARRIVAL);
  assert_equal(first.spawn_time, FIRST_TRUCK_ARRIVAL - SPAWN_LEAD_SECONDS);

  sim.disruptions.set("delayed_truck", true, sim.now);
  const expected_arrival = STEP_SECONDS +
    (FIRST_TRUCK_ARRIVAL - STEP_SECONDS) * DELAY_FACTOR;
  assert_equal(expected_arrival, 119.5);
  assert_equal(sim.disruptions.is_active("delayed_truck"), true);
  assert_equal(first.arrival_time, expected_arrival);
  assert_equal(first.spawn_time, expected_arrival - SPAWN_LEAD_SECONDS);
  assert_equal(first.original_arrival_time, FIRST_TRUCK_ARRIVAL);

  // It has not come out to the road one step before, and has at its time.
  run_seconds(sim, first.spawn_time - STEP_SECONDS - sim.now, {});
  assert_equal(first.spawned, false);
  assert_equal(sim.disruptions.is_active("delayed_truck"), true);
  run_seconds(sim, STEP_SECONDS, {});
  assert_equal(first.spawned, true);
  // The disruption ends when the truck comes out.
  assert_equal(sim.disruptions.is_active("delayed_truck"), false);
});

test("apagar el retraso devuelve el camión a su hora", () => {
  const { sim } = make_sim({ seed: 1 });
  step_once(sim);
  const first = sim.receiving.schedule.entries[0];
  sim.disruptions.set("delayed_truck", true, sim.now);
  sim.disruptions.set("delayed_truck", false, sim.now);
  assert_equal(first.arrival_time, FIRST_TRUCK_ARRIVAL);
  assert_equal(first.spawn_time, FIRST_TRUCK_ARRIVAL - SPAWN_LEAD_SECONDS);
  assert_equal(first.original_arrival_time, undefined);
  assert_equal(sim.disruptions.is_active("delayed_truck"), false);
  // And it comes out at its original time.
  run_seconds(sim, first.spawn_time - STEP_SECONDS - sim.now, {});
  assert_equal(first.spawned, false);
  run_seconds(sim, STEP_SECONDS, {});
  assert_equal(first.spawned, true);
});

test("sin ningún camión por llegar no hay nada que retrasar, y la disrupción no queda encendida", () => {
  const { sim } = make_sim({ seed: 1 });
  // Before the first step the schedule is empty.
  assert_equal(sim.receiving.schedule.entries.length, 0);
  sim.disruptions.set("delayed_truck", true, sim.now);
  assert_equal(sim.disruptions.is_active("delayed_truck"), false);
});

test("encender una disrupción que ya está encendida no hace nada", () => {
  const { sim } = make_sim({ seed: 1 });
  sim.disruptions.set("order_spike", true, sim.now);
  const ends_at = sim.disruptions.spike_ends_at;
  run_seconds(sim, 10, {});
  sim.disruptions.set("order_spike", true, sim.now);
  assert_equal(sim.disruptions.spike_ends_at, ends_at);
  sim.disruptions.toggle("order_spike", sim.now);
  assert_equal(sim.disruptions.is_active("order_spike"), false);
});
