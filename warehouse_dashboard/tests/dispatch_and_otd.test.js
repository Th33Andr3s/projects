// Tests of the dispatch by cut-off time and of the OTD (on-time delivery),
// which measures only deliveries: orders that already reached the customer,
// on time against delivered.
//
// Where the expected values come from:
//  - The cut-offs of the scenario are 08:30 and 09:30, which are 9,000 s and
//    12,600 s after 06:00. An order made at 3,600 s (07:00) is more than 60
//    minutes before 08:30 (5,400 s), so it takes that cut-off.
//  - The promised arrival is the promised cut-off plus the trip at the normal
//    speed of 55 km/h plus one hour of tolerance. To Villavicencio (90 km)
//    that is 9,000 + 90 / 55 * 3,600 + 3,600 = 18,490.909... s.
//  - The truck speed is between 45 and 65 km/h, so the trip of 90 km lasts
//    between 4,984.6 s and 7,200 s.
//  - The OTD edge cases are worked out by hand (see the last tests).
//
// A real delivery takes hours of simulated time to arrive. The first test
// follows two real orders; the last ones enter through `record_delivery` and
// `settle_arrivals`, with orders and trucks made by hand, to hit the edges.

import { DESTINATIONS } from "../js/catalog.js";
import { day_index } from "../js/cutoffs.js";
import {
  check_invariants,
  make_sim,
  run_seconds,
  run_until,
  stock_up,
} from "./sim_harness.js";
import {
  assert_close,
  assert_deep_equal,
  assert_equal,
  test,
} from "./test_runner.js";

const CUTOFF_FIRST = 9000;
const CUTOFF_SECOND = 12600;
// Time for the first boxes to reach the active before the orders are made.
const STOCK_SECONDS = 3600;
const NEAR_CITY = DESTINATIONS.find((destination) =>
  destination.city === "Villavicencio"
);

// Two orders to a near city. The first one is ready before the 08:30 cut-off;
// the main belt is stopped before the second one is made, so it cannot be
// ready and loses its cut-off.
function two_orders_scenario() {
  const { sim, yard } = make_sim({
    seed: 5,
    setup: (made_yard) => made_yard.set_cutoffs([510, 570]),
  });
  const hooks = { on_minute: check_invariants };
  stock_up(sim, 6, STOCK_SECONDS, hooks);
  // The orders are made with chosen products, and their destination is set to
  // the near city so the trip fits in the run.
  const on_time = sim.orders.create_order(sim.now, [1, 2]);
  on_time.destination = NEAR_CITY;
  run_seconds(sim, 1200, hooks);
  sim.disruptions.set("belt_down", true, sim.now);
  const late = sim.orders.create_order(sim.now, [6, 7]);
  late.destination = NEAR_CITY;
  return { sim, yard, on_time, late, hooks };
}

test("la hora de corte que toma un pedido es la de la regla de los 60 minutos", () => {
  const { sim, on_time, late } = two_orders_scenario();
  assert_equal(on_time.promised_cutoff, CUTOFF_FIRST);
  assert_equal(on_time.cutoff_at, CUTOFF_FIRST);
  // The second one, made at 4,800 s, is 4,200 s from 08:30.
  assert_equal(late.promised_cutoff, CUTOFF_FIRST);
  assert_equal(sim.yard.cutoffs.join(), "510,570");
});

test("nadie sale antes del corte y en el corte sale lo listo; lo demás pierde el corte", () => {
  const { sim, on_time, late, hooks } = two_orders_scenario();
  // One step before the cut-off: nothing left, and the ready order waits
  // packed in the pile of its city.
  run_seconds(sim, CUTOFF_FIRST - sim.now - 0.25, hooks);
  assert_equal(sim.now, CUTOFF_FIRST - 0.25);
  assert_equal(sim.counters.cutoffs_run, 0);
  assert_equal(sim.counters.orders_dispatched, 0);
  assert_equal(on_time.machine.state, "PACKED");
  assert_equal(sim.counters.late_shipments, 0);
  // The step of the cut-off.
  run_seconds(sim, 0.25, hooks);
  assert_equal(sim.now, CUTOFF_FIRST);
  assert_equal(sim.counters.cutoffs_run, 1);
  assert_equal(sim.counters.late_shipments, 1);
  assert_equal(on_time.late, false);
  assert_equal(on_time.cutoff_at, CUTOFF_FIRST);
  assert_equal(late.late, true);
  // The late order moves to the next cut-off, 09:30.
  assert_equal(late.cutoff_at, CUTOFF_SECOND);
  assert_equal(late.promised_cutoff, CUTOFF_FIRST);
});

test("el OTD solo cuenta entregas: despachado no es entregado", () => {
  const { sim, on_time, late, hooks } = two_orders_scenario();
  run_seconds(sim, CUTOFF_FIRST - sim.now + 100, hooks);
  sim.disruptions.set("belt_down", false, sim.now);

  // The first order leaves in the 08:30 cut-off and is on its way.
  assert_equal(
    run_until(sim, (s) => s.counters.orders_dispatched >= 1, 3000, hooks),
    true,
  );
  assert_equal(on_time.machine.state, "DISPATCHED");
  assert_equal(sim.counters.orders_delivered, 0);
  assert_equal(sim.get_kpis().orders_dispatched, 1);
  assert_equal(sim.get_kpis().orders_delivered, 0);
  // Dispatched but not delivered: no percentage yet, not 100 %.
  assert_equal(sim.get_kpis().otd_percent, null);
  assert_equal(sim.outbound.otd_report().totals.otd, null);
  assert_equal(sim.outbound.otd_report().totals.orders, 0);
  assert_equal(sim.outbound.otd_report().days.length, 0);

  // Its delivery: it left in the first cut-off, so it is neither late shipped
  // nor late arrived.
  const first = sim.outbound.deliveries[0];
  assert_equal(first.order_id, on_time.id);
  assert_equal(
    first.shipped_at >= CUTOFF_FIRST && first.shipped_at < CUTOFF_FIRST + 600,
    true,
  );
  assert_close(first.promised_at, CUTOFF_FIRST + (90 / 55) * 3600 + 3600, 1e-6);
  const trip = first.arrival_at - first.shipped_at;
  assert_equal(
    trip >= (90 / 65) * 3600 - 1e-6 && trip <= (90 / 45) * 3600 + 1e-6,
    true,
  );
  assert_equal(first.late_shipment, false);
  assert_equal(first.late_arrival, false);
  assert_equal(first.on_time, true);

  // The second one leaves in the 09:30 cut-off, as a late shipment.
  assert_equal(
    run_until(sim, (s) => s.counters.orders_dispatched >= 2, 6000, hooks),
    true,
  );
  assert_equal(late.machine.state, "DISPATCHED");
  const second = sim.outbound.deliveries[1];
  assert_equal(second.order_id, late.id);
  assert_equal(second.shipped_at >= CUTOFF_SECOND, true);
  assert_equal(second.late_shipment, true);
  assert_equal(second.on_time, false);
  assert_equal(sim.counters.orders_delivered, 0);
  assert_equal(sim.get_kpis().otd_percent, null);

  // When both trucks arrive, the order that lost its cut-off is delivered but
  // not on time: 1 of 2.
  assert_equal(
    run_until(sim, (s) => s.counters.orders_delivered >= 2, 12000, hooks),
    true,
  );
  assert_equal(sim.counters.orders_delivered, 2);
  assert_equal(sim.counters.orders_on_time, 1);
  assert_equal(sim.get_kpis().otd_percent, 50);
  const report = sim.outbound.otd_report();
  assert_deep_equal(report.totals, { orders: 2, on_time: 1, otd: 0.5 });
  // One row, for the day the delivery was promised (day 1), with the reason.
  assert_equal(report.days.length, 1);
  assert_equal(report.days[0].key, day_index(first.promised_at));
  assert_equal(report.days[0].orders, 2);
  assert_equal(report.days[0].on_time, 1);
  assert_equal(report.days[0].late_shipment, 1);
  assert_equal(report.days[0].late_arrival, 0);
  assert_equal(report.days[0].otd, 0.5);
});

test("un camión por ciudad en cada corte, con los pedidos de esa ciudad", () => {
  const { sim, on_time, hooks } = two_orders_scenario();
  run_seconds(sim, CUTOFF_FIRST - sim.now - 0.25, hooks);
  sim.drain_events();
  run_seconds(sim, 0.25, hooks);
  // Only the first order was ready: one truck, for Villavicencio, with it.
  const cutoff_events = sim.drain_events().filter((event) =>
    event.type === "dispatch_cutoff"
  );
  assert_equal(cutoff_events.length, 1);
  assert_equal(cutoff_events[0].trucks, 1);
  assert_equal(cutoff_events[0].at, CUTOFF_FIRST);
  // The truck takes the free door in the same step, so the job is not waiting.
  assert_equal(sim.outbound.jobs.length, 0);
  const truck = sim.outbound.trucks.find((candidate) => candidate.job);
  assert_equal(truck.job.destination, NEAR_CITY);
  assert_equal(truck.job.parcels.length, 1);
  assert_equal(truck.job.parcels[0].order, on_time);
  assert_equal(truck.job.boxes, 2);
});

// ---------------------------------------------------------------------------
// OTD edge cases, with orders and trucks made by hand
// ---------------------------------------------------------------------------

// A truck going to a city 110 km away at exactly the normal speed (55 km/h):
// the trip lasts 2 h = 7,200 s and the tolerance is 3,600 s.
const FAR_ORDER_KM = 110;
const NORMAL_SPEED_KMH = 55;

function fake_order(id, promised_cutoff, late = false) {
  return {
    id,
    created_at: 0,
    promised_cutoff,
    late,
    destination: { city: "Prueba", region: "Prueba", kilometers: FAR_ORDER_KM },
  };
}

test("llega a tiempo si se despacha a más tardar una hora después de su corte", () => {
  const { sim } = make_sim({ seed: 1 });
  const truck = { id: 900, speed_kmh: NORMAL_SPEED_KMH };
  // promised_at = cutoff + 7,200 + 3,600. Shipped at cutoff + 3,600 the trip
  // ends exactly at promised_at: not late (the rule is "arrives after").
  sim.outbound.record_delivery(
    fake_order(1, 21600),
    truck,
    21600 + 3600,
    4,
    40,
  );
  // One second later it is late.
  sim.outbound.record_delivery(
    fake_order(2, 21600),
    truck,
    21600 + 3601,
    4,
    40,
  );
  const [on_edge, after_edge] = sim.outbound.deliveries;
  assert_close(on_edge.promised_at, 21600 + 7200 + 3600, 1e-9);
  assert_close(on_edge.arrival_at, 21600 + 3600 + 7200, 1e-9);
  assert_equal(on_edge.late_arrival, false);
  assert_equal(on_edge.on_time, true);
  assert_equal(after_edge.late_arrival, true);
  assert_equal(after_edge.on_time, false);
});

test("un pedido que perdió su corte nunca es a tiempo, llegue cuando llegue", () => {
  const { sim } = make_sim({ seed: 1 });
  const truck = { id: 900, speed_kmh: NORMAL_SPEED_KMH };
  sim.outbound.record_delivery(fake_order(1, 21600, true), truck, 21600, 4, 40);
  const delivery = sim.outbound.deliveries[0];
  assert_equal(delivery.late_arrival, false);
  assert_equal(delivery.late_shipment, true);
  assert_equal(delivery.on_time, false);
});

test("una entrega solo cuenta al llegar el camión, y el OTD es a tiempo entre entregados", () => {
  const { sim } = make_sim({ seed: 1 });
  const truck = { id: 900, speed_kmh: NORMAL_SPEED_KMH };
  // Three deliveries that arrive at 28,800 s (2 h after 21,600): two on time,
  // one late shipment. A fourth one arrives later.
  sim.outbound.record_delivery(fake_order(1, 21600), truck, 21600, 2, 20);
  sim.outbound.record_delivery(fake_order(2, 21600), truck, 21600, 2, 20);
  sim.outbound.record_delivery(fake_order(3, 21600, true), truck, 21600, 2, 20);
  sim.outbound.record_delivery(
    fake_order(4, 21600),
    truck,
    21600 + 1800,
    2,
    20,
  );

  // Before the first arrival (28,800 s): nothing counts.
  sim.outbound.settle_arrivals(28799);
  assert_equal(sim.counters.orders_delivered, 0);
  assert_equal(sim.get_kpis().otd_percent, null);

  // At the arrival of the first three: 2 of 3 on time = 67 % (rounded).
  sim.outbound.settle_arrivals(28800);
  assert_equal(sim.counters.orders_delivered, 3);
  assert_equal(sim.counters.orders_on_time, 2);
  sim.now = 28800;
  assert_equal(sim.get_kpis().otd_percent, 67);

  // The fourth, 1,800 s later: 3 of 4 = 75 %.
  sim.outbound.settle_arrivals(28800 + 1799);
  assert_equal(sim.counters.orders_delivered, 3);
  sim.outbound.settle_arrivals(28800 + 1800);
  assert_equal(sim.counters.orders_delivered, 4);
  assert_equal(sim.counters.orders_on_time, 3);
  assert_equal(sim.get_kpis().otd_percent, 75);
  assert_deep_equal(sim.outbound.otd_report().totals, {
    orders: 4,
    on_time: 3,
    otd: 0.75,
  });
});

test("el OTD del día se agrupa por el día de la entrega prometida", () => {
  const { sim } = make_sim({ seed: 1 });
  const truck = { id: 900, speed_kmh: NORMAL_SPEED_KMH };
  // Promised cut-off 21,600 s: promised_at = 32,400 s (day 1). Promised cut-off
  // 75,600 s (03:00 of day 2): promised_at = 86,400 s (day 2).
  sim.outbound.record_delivery(fake_order(1, 21600), truck, 21600, 1, 10);
  sim.outbound.record_delivery(fake_order(2, 75600, true), truck, 75600, 1, 10);
  sim.outbound.settle_arrivals(200000);
  const rows = sim.outbound.otd_report().days;
  assert_deep_equal(rows.map((row) => [row.key, row.orders, row.on_time]), [[
    1,
    1,
    1,
  ], [2, 1, 0]]);
  assert_equal(rows[0].otd, 1);
  assert_equal(rows[1].otd, 0);
  assert_equal(rows[1].late_shipment, 1);
});
