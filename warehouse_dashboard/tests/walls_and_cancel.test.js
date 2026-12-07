// Tests of the consolidation walls and of the cancellation of orders:
//  - an order is only sent to packing when all its boxes are in its wall slot;
//  - never more orders started than wall slots;
//  - a jam of the walls (lowering the walls while orders are on their way)
//    raises the alert "wall_jam", it does not clear by itself, and it clears
//    when its orders are cancelled or when the sliders are restored;
//  - a cancelled order gives its boxes back to the active and frees its slot.
//
// Where the expected values come from: the rules of the plan (4.10) and the
// code of the walls. The jam scenario was found by exploring the simulation
// with a fixed seed: 12 orders released with 30 slots, then the walls are
// lowered to 4 slots, so the orders that have no slot yet wait for ever. The
// alert appears after 120 s of a box waiting (docs/03-arquitectura.md, 4.9:
// "no se ha liberado ninguna en 120 s simulados"; the number is written here on
// purpose, not read from js/config.js, so changing the constant breaks the
// test), and cancelling the order of the waiting box moves the jam to the next
// order until the started orders fit in the slots again.

import {
  check_complete_orders_only,
  check_invariants,
  make_sim,
  run_seconds,
  run_until,
  stock_up,
} from "./sim_harness.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

const HOUR = 3600;
// Seconds of waiting after which the jam alert appears (4.9).
const JAM_ALERT_SECONDS = 120;
// Time for the first boxes to reach the active before the e-commerce starts.
const STOCK_SECONDS = 1800;
const BUSY_ORDERS = { orders_per_minute: 6, pickers_per_floor: 3 };
const JAM_SEED = 4;
const STARTED_ORDERS = 12;
const REDUCED_SLOTS = 4;

// Every segment of the active keeps its count of reserved boxes right.
function check_reservations(sim) {
  for (const segments of sim.storage.segments_by_sku) {
    for (const segment of segments) {
      const reserved = segment.boxes.filter((box) => box.reserved).length;
      assert_equal(
        segment.reserved,
        reserved,
        `apartadas del tramo en t=${sim.now} s:`,
      );
    }
  }
}

// A busy simulation with the active stocked and the e-commerce on.
function busy_sim(seed = JAM_SEED, hooks = {}) {
  const made = make_sim({ seed, params: BUSY_ORDERS });
  stock_up(made.sim, 6, STOCK_SECONDS, hooks);
  made.sim.set_ecommerce(true);
  return made;
}

// ---------------------------------------------------------------------------
// Only complete orders
// ---------------------------------------------------------------------------

test("un pedido solo pasa a empaque con todas sus cajas, y nunca hay más pedidos empezados que casillas", () => {
  const { sim } = busy_sim(JAM_SEED, { on_minute: check_invariants });
  let complete_seen = 0;
  let totes_seen = 0;
  run_seconds(sim, 45 * 60, {
    on_step: (current) => {
      check_complete_orders_only(current);
      if (current.steps % 16 !== 0) return;
      for (const wall of current.orders.walls) {
        for (const slot of wall.slots) {
          if (slot.machine.state === "COMPLETE") complete_seen += 1;
        }
      }
      totes_seen += current.totes.filter((tote) =>
        tote.variant === "out"
      ).length;
    },
    on_minute: (current) => {
      check_invariants(current);
      check_reservations(current);
      assert_equal(
        current.orders.released_count() <= current.orders.wall_slot_total(),
        true,
        `pedidos empezados ${current.orders.released_count()} de ${current.orders.wall_slot_total()} casillas`,
      );
    },
  });
  // The property was judged on orders that did reach the walls and the totes.
  assert_equal(complete_seen > 20, true, "casillas completas vistas");
  assert_equal(totes_seen > 20, true, "cubetas de salida vistas");
  assert_equal(sim.counters.orders_packed > 20, true, "pedidos empacados");
});

// ---------------------------------------------------------------------------
// The jam of the walls
// ---------------------------------------------------------------------------

// The walls are lowered to a wall of 4 slots when 12 orders are started.
function jammed_sim() {
  const { sim, config } = busy_sim(JAM_SEED, { on_minute: check_invariants });
  const hooks = { on_minute: check_invariants };
  const reached = run_until(
    sim,
    (current) => current.orders.released_count() >= STARTED_ORDERS,
    HOUR,
    hooks,
  );
  assert_equal(reached, true, "se empezaron los pedidos");
  config.set("wall_count", 1);
  config.set("slots_per_wall", REDUCED_SLOTS);
  return { sim, config, hooks };
}

function jam_alert(sim) {
  return sim.compute_alerts(sim.now).find((alert) => alert.key === "wall_jam");
}

test("con los muros bajados el aviso 'muros llenos' sale a los 120 s de espera, y es de peligro", () => {
  const { sim, hooks } = jammed_sim();
  // The timer restarts whenever the box that waited gets through, so the
  // alert is looked for step by step: the first step in which it is active is
  // the one that reaches the 120 s (the step before, 119.75 s, is not).
  const became_active = run_until(
    sim,
    (current) => current.orders.wall_jam_active,
    HOUR,
    hooks,
  );
  assert_equal(became_active, true);
  assert_equal(sim.orders.wall_slot_total(), REDUCED_SLOTS);
  assert_equal(sim.now - sim.orders.jam_started_at, JAM_ALERT_SECONDS);
  assert_equal(jam_alert(sim) !== undefined, true);
  const alert = jam_alert(sim);
  assert_equal(alert.severity, "danger");
  assert_equal(alert.order_id, sim.orders.jam_box.order.id);
  assert_equal(alert.text.includes(`#${alert.order_id}`), true);
  // The jam does not clear by itself.
  run_seconds(sim, 20 * 60, hooks);
  assert_equal(sim.orders.wall_jam_active, true);
  assert_equal(jam_alert(sim) !== undefined, true);
});

test("cancelar el pedido que espera casilla pasa el atasco al siguiente, hasta que los pedidos caben", () => {
  const { sim, hooks } = jammed_sim();
  assert_equal(
    run_until(sim, (current) => current.orders.wall_jam_active, 600, hooks),
    true,
  );
  const cancelled_ids = [];
  const boxes_before = sim.boxes.length;
  for (let round = 0; round < 6 && sim.orders.wall_jam_active; round += 1) {
    const order_id = sim.orders.jam_box.order.id;
    assert_equal(jam_alert(sim).order_id, order_id);
    assert_equal(sim.cancel_order(order_id, false).ok, true);
    cancelled_ids.push(order_id);
    // The jam may start again with the next order: wait for its alert.
    run_seconds(sim, JAM_ALERT_SECONDS + 10, hooks);
  }
  assert_equal(cancelled_ids.length >= 1, true);
  assert_equal(
    new Set(cancelled_ids).size,
    cancelled_ids.length,
    "cada pedido se cancela una vez",
  );
  assert_equal(sim.orders.wall_jam_active, false, "el atasco se resolvió");
  assert_equal(jam_alert(sim), undefined);
  assert_equal(sim.orders.released_count() <= REDUCED_SLOTS, true);
  // The boxes were given back, none was lost, and each one is in one place.
  assert_equal(sim.boxes.length >= boxes_before, true);
  assert_equal(
    new Set(sim.boxes.map((box) => box.id)).size,
    sim.boxes.length,
    "cajas únicas",
  );
  check_reservations(sim);
  // The flow moves again.
  const packed = sim.counters.orders_packed;
  run_seconds(sim, 20 * 60, hooks);
  assert_equal(
    sim.counters.orders_packed > packed,
    true,
    "se siguen empacando pedidos",
  );
  assert_equal(sim.orders.wall_jam_active, false);
});

test("devolver los muros a su valor también deshace el atasco, sin perder ni repetir cajas", () => {
  const { sim, config, hooks } = jammed_sim();
  assert_equal(
    run_until(sim, (current) => current.orders.wall_jam_active, 600, hooks),
    true,
  );
  const boxes_before = sim.boxes.length;
  config.set("wall_count", 3);
  config.set("slots_per_wall", 10);
  run_seconds(sim, 10, hooks);
  assert_equal(sim.orders.wall_jam_active, false);
  assert_equal(sim.orders.jam_started_at, null);
  assert_equal(jam_alert(sim), undefined);
  const packed = sim.counters.orders_packed;
  run_seconds(sim, 30 * 60, hooks);
  assert_equal(sim.counters.orders_packed > packed, true);
  assert_equal(sim.orders.wall_jam_active, false);
  assert_equal(sim.counters.orders_cancelled, 0);
  assert_equal(
    sim.boxes.length >= boxes_before - sim.counters.boxes_shipped,
    true,
  );
  assert_equal(
    new Set(sim.boxes.map((box) => box.id)).size,
    sim.boxes.length,
    "cajas únicas",
  );
  check_reservations(sim);
});

// ---------------------------------------------------------------------------
// Cancelling an order
// ---------------------------------------------------------------------------

const TRAVELLING_STATES = [
  "PICKED",
  "ON_FLOOR_BELT",
  "ON_MAIN_BELT",
  "IN_WALL_SLOT",
];

function travelling_order(sim) {
  return sim.orders.orders.find(
    (order) =>
      order.is_cancellable &&
      order.lines.some((line) =>
        line.box && TRAVELLING_STATES.includes(line.box.machine.state)
      ),
  );
}

test("al cancelar, cada caja del pedido vuelve al activo, sin apartar, y el pedido queda aparte", () => {
  const { sim } = busy_sim(2, { on_minute: check_invariants });
  const hooks = { on_minute: check_invariants };
  assert_equal(
    run_until(
      sim,
      (current) => travelling_order(current) !== undefined,
      HOUR,
      hooks,
    ),
    true,
  );
  const order = travelling_order(sim);
  const boxes = order.lines.filter((line) => line.box).map((line) => line.box);
  const cancelled_before = sim.counters.orders_cancelled;
  const orders_before = sim.orders.orders.length;
  const result = sim.cancel_order(order.id, false);

  assert_equal(result.ok, true);
  assert_equal(result.order, order);
  assert_equal(result.new_order, null);
  assert_equal(order.machine.state, "CANCELLED");
  assert_equal(sim.counters.orders_cancelled, cancelled_before + 1);
  assert_equal(sim.orders.orders.length, orders_before - 1);
  assert_equal(sim.orders.orders.includes(order), false);
  assert_equal(sim.finished_orders.includes(order), true);
  assert_equal(sim.orders.pending.includes(order), false);
  assert_equal(order.slot, null);
  assert_equal(boxes.length > 0, true);
  for (const box of boxes) {
    assert_equal(box.machine.state, "IN_ACTIVE", `caja ${box.id} en el activo`);
    assert_equal(box.reserved, false);
    assert_equal(box.segment !== null, true);
    assert_equal(box.segment.boxes.includes(box), true);
  }
  for (const line of order.lines) assert_equal(line.box, null);
  check_invariants(sim);
  check_reservations(sim);
  // It cannot be cancelled twice.
  assert_equal(sim.cancel_order(order.id, false).ok, false);
  assert_equal(sim.counters.orders_cancelled, cancelled_before + 1);
  run_seconds(sim, 30 * 60, {
    on_minute: (current) => {
      check_invariants(current);
      check_reservations(current);
    },
  });
});

test("al cancelar, la caja vuelve al activo desde cada punto del recorrido", () => {
  const { sim } = busy_sim(2, { on_minute: check_invariants });
  const hooks = { on_minute: check_invariants };
  for (const state of TRAVELLING_STATES) {
    const find = (current) =>
      current.orders.orders.find((order) =>
        order.is_cancellable &&
        order.lines.some((line) => line.box && line.box.machine.state === state)
      );
    assert_equal(
      run_until(sim, (current) => find(current) !== undefined, 2 * HOUR, hooks),
      true,
      `un pedido con una caja en ${state}`,
    );
    const order = find(sim);
    const box = order.lines.find((line) =>
      line.box && line.box.machine.state === state
    ).box;
    assert_equal(sim.cancel_order(order.id, false).ok, true);
    assert_equal(
      box.machine.state,
      "IN_ACTIVE",
      `la caja que estaba en ${state}`,
    );
    assert_equal(box.reserved, false);
    assert_equal(box.segment.boxes.includes(box), true);
    check_invariants(sim);
    check_reservations(sim);
  }
});

test("al cancelar un pedido con casilla, la casilla queda libre y vacía", () => {
  const { sim } = busy_sim(2, { on_minute: check_invariants });
  const hooks = { on_minute: check_invariants };
  const has_slot = (current) =>
    current.orders.orders.find((order) =>
      order.is_cancellable && order.slot && order.slot.boxes.length > 0
    );
  assert_equal(
    run_until(sim, (current) => has_slot(current) !== undefined, HOUR, hooks),
    true,
  );
  const order = has_slot(sim);
  const slot = order.slot;
  const boxes = [...slot.boxes];
  assert_equal(slot.machine.state, "ASSIGNED");
  assert_equal(sim.cancel_order(order.id, false).ok, true);
  assert_equal(slot.machine.state, "FREE");
  assert_equal(slot.order, null);
  assert_equal(slot.boxes.length, 0);
  assert_equal(order.slot, null);
  for (const box of boxes) assert_equal(box.machine.state, "IN_ACTIVE");
  check_invariants(sim);
  check_reservations(sim);
});

test("al reprocesar, el pedido nuevo lleva lo mismo, al mismo destino, y dice a quién reemplaza", () => {
  const { sim } = busy_sim(2);
  const order = sim.orders.create_order(sim.now, [3, 7, 11]);
  const skus = order.lines.map((line) => line.sku_id);
  const result = sim.cancel_order(order.id, true);
  assert_equal(result.ok, true);
  assert_equal(result.new_order !== null, true);
  assert_deep_equal(result.new_order.lines.map((line) => line.sku_id), skus);
  assert_equal(result.new_order.destination, order.destination);
  assert_equal(result.new_order.replaces, order.id);
  assert_equal(result.new_order.id !== order.id, true);
  assert_equal(sim.orders.orders.includes(result.new_order), true);
  assert_equal(sim.orders.orders.includes(order), false);
});

test("solo se cancelan pedidos creados, en picking o en consolidación", () => {
  const { sim } = make_sim({ seed: 1 });
  const expected = {
    CREATED: true,
    PICKING: true,
    CONSOLIDATING: true,
    COMPLETE: false,
    PACKED: false,
    DISPATCHED: false,
    CANCELLED: false,
  };
  for (const [state, cancellable] of Object.entries(expected)) {
    const order = sim.orders.create_order(sim.now, [0, 1]);
    order.machine.state = state;
    assert_equal(order.is_cancellable, cancellable, state);
    const before = sim.counters.orders_cancelled;
    const result = sim.cancel_order(order.id, false);
    assert_equal(result.ok, cancellable, `cancelar un pedido ${state}`);
    assert_equal(
      sim.counters.orders_cancelled,
      before + (cancellable ? 1 : 0),
      state,
    );
    assert_equal(sim.orders.orders.includes(order), !cancellable, state);
  }
  // An order that does not exist.
  assert_equal(sim.cancel_order(987654, false).ok, false);
});

test("cancelar todos cancela los que se pueden, y 'con problema' solo los que tienen aviso", () => {
  const { sim } = make_sim({ seed: 1 });
  const pending = [
    sim.orders.create_order(sim.now, [0]),
    sim.orders.create_order(sim.now, [1]),
  ];
  const done = sim.orders.create_order(sim.now, [2]);
  done.machine.state = "PACKED";
  assert_equal(sim.cancellable_orders("all").length, 2);
  // No alert yet: none has a problem.
  assert_equal(sim.cancellable_orders("problems").length, 0);
  assert_equal(sim.cancel_orders("problems"), 0);
  assert_equal(sim.cancel_orders("all"), 2);
  assert_equal(
    pending.every((order) => order.machine.state === "CANCELLED"),
    true,
  );
  assert_equal(done.machine.state, "PACKED");
  assert_equal(sim.orders.orders.length, 1);
  assert_equal(sim.counters.orders_cancelled, 2);
});
