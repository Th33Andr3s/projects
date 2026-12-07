// Test of the limit of the queue of orders waiting: with 5,000 waiting, new
// customer orders are not taken (they are counted as rejected) and a warning
// is shown, so that days of simulation do not make the page slow.
//
// Where the expected values come from: the limit of the plan (5,000 orders).
// The queue is filled with placeholders, not with real orders, so the test does
// not need hours of simulated time. The placeholders are never stepped: only
// the creation of an order and the warning are looked at.

import { check_invariants, make_sim, stock_up } from "./sim_harness.js";
import { assert_equal, test } from "./test_runner.js";

const LIMIT = 5000;
// Enough time for the first boxes to reach the active, so that an order made
// without chosen products finds something to take.
const STOCK_SECONDS = 1200;

function sim_with_queue(length) {
  const { sim } = make_sim({ seed: 3 });
  stock_up(sim, 6, STOCK_SECONDS, { on_minute: check_invariants });
  for (let index = 0; index < length; index += 1) {
    sim.orders.pending.push({ placeholder: index });
  }
  return sim;
}

function backlog_alert(sim) {
  return sim.compute_alerts(sim.now).find((alert) =>
    alert.key === "orders_backlog"
  );
}

test("con 4.999 pedidos esperando todavía entra uno, y con 5.000 ya no", () => {
  const sim = sim_with_queue(LIMIT - 1);
  assert_equal(sim.orders.backlog_full(), false);
  assert_equal(backlog_alert(sim), undefined);
  const created_before = sim.counters.orders_created;

  const order = sim.orders.create_order(sim.now, null);
  assert_equal(order !== null, true);
  assert_equal(sim.counters.orders_created, created_before + 1);
  assert_equal(sim.counters.orders_rejected, 0);
  assert_equal(sim.orders.pending.length, LIMIT);

  // The queue is at the limit: the next one is rejected.
  assert_equal(sim.orders.backlog_full(), true);
  assert_equal(sim.orders.create_order(sim.now, null), null);
  assert_equal(sim.counters.orders_created, created_before + 1);
  assert_equal(sim.counters.orders_rejected, 1);
  assert_equal(sim.orders.pending.length, LIMIT);
  assert_equal(sim.orders.create_order(sim.now, null), null);
  assert_equal(sim.counters.orders_rejected, 2);
});

test("al llegar al tope sale el aviso, es de advertencia, y se va al bajar de 5.000", () => {
  const sim = sim_with_queue(LIMIT);
  const alert = backlog_alert(sim);
  assert_equal(alert !== undefined, true);
  assert_equal(alert.severity, "warn");
  assert_equal(alert.text.includes("Demasiados pedidos esperando"), true);
  sim.orders.pending.pop();
  assert_equal(sim.orders.backlog_full(), false);
  assert_equal(backlog_alert(sim), undefined);
});

test("los pedidos rechazados no se cuentan como creados ni dejan rastro", () => {
  const sim = sim_with_queue(LIMIT);
  const orders_before = sim.orders.orders.length;
  const demand_before = JSON.stringify(sim.coordinator.demand ?? null);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    sim.orders.create_order(sim.now, null);
  }
  assert_equal(sim.counters.orders_rejected, 10);
  assert_equal(sim.orders.orders.length, orders_before);
  assert_equal(JSON.stringify(sim.coordinator.demand ?? null), demand_before);
});
