// Tests of js/belts.js: a conveyor belt moves items without letting one pass
// or touch the one ahead, piles them up when the exit is blocked, and releases
// them in order.
//
// Where the expected values come from: the spacing rule of docs/03-arquitectura.md
// (4.4 and 30.7): two items never get closer than half the sum of their
// lengths plus 0.12 m, and with the exit blocked they pile up at exactly that
// distance. The item lengths and the order of arrival are chosen here by hand
// or by a small generator of the test; the checks use their own arithmetic.

import { Belt } from "../js/belts.js";
import { make_path } from "../js/path_tools.js";
import {
  assert_close,
  assert_deep_equal,
  assert_equal,
  test,
} from "./test_runner.js";

const GAP_METERS = 0.12;
const STEP_SECONDS = 0.25;
const BELT_SPEED = 0.6;
const BELT_LENGTH_METERS = 10;
const EPSILON = 1e-9;

// What a belt needs from an item: a length on the belt, the fields the belt
// writes, and the two position functions of the real entities.
function make_item(name, belt_length) {
  return {
    name,
    belt_length,
    s: 0,
    belt: null,
    gate_index: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    set_position(x, y, z, yaw = this.yaw) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.yaw = yaw;
    },
    teleport(x, y, z, yaw) {
      this.set_position(x, y, z, yaw);
    },
  };
}

function make_belt(speed = BELT_SPEED) {
  const path = make_path([{ x: 0, z: 0 }, { x: BELT_LENGTH_METERS, z: 0 }]);
  return new Belt("test_belt", "floor", path, () => speed);
}

// A generator of lengths between 0.4 and 0.9 m, from a fixed seed.
function make_lengths(count) {
  let state = 12345;
  return Array.from({ length: count }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return 0.4 + (state % 6) * 0.1;
  });
}

// The distance two neighbours must keep, computed from their lengths.
function required_distance(front, back) {
  return (front.belt_length + back.belt_length) / 2 + GAP_METERS;
}

function assert_spacing(belt) {
  for (let index = 1; index < belt.items.length; index += 1) {
    const front = belt.items[index - 1];
    const back = belt.items[index];
    const distance = front.s - back.s;
    if (distance < required_distance(front, back) - EPSILON) {
      throw new Error(
        `${back.name} quedó a ${distance} m de ${front.name} (mínimo ${
          required_distance(front, back)
        })`,
      );
    }
  }
}

test("has_space_at respeta el hueco de 0,12 m por los dos lados", () => {
  const belt = make_belt();
  const first = make_item("a", 0.5);
  assert_equal(belt.try_insert(first, 5, 0), true);
  // Two items of 0.5 m: they need 0.5 + 0.12 = 0.62 m between centres.
  assert_equal(belt.has_space_at(5.619, 0.5), false);
  assert_equal(belt.has_space_at(5.621, 0.5), true);
  assert_equal(belt.has_space_at(4.381, 0.5), false);
  assert_equal(belt.has_space_at(4.379, 0.5), true);
  // The length of the new item counts too: 0.9 m needs 0.5/2 + 0.9/2 + 0.12.
  assert_equal(belt.has_space_at(5.819, 0.9), false);
  assert_equal(belt.has_space_at(5.821, 0.9), true);
});

test("try_insert no mete un elemento sin lugar y guarda la banda ordenada de adelante hacia atrás", () => {
  const belt = make_belt();
  assert_equal(belt.try_insert(make_item("back", 0.5), 1, 0), true);
  assert_equal(belt.try_insert(make_item("front", 0.5), 6, 0), true);
  assert_equal(belt.try_insert(make_item("middle", 0.5), 3, 0), true);
  assert_equal(belt.try_insert(make_item("blocked", 0.5), 3.1, 0), false);
  assert_deep_equal(belt.items.map((item) => item.name), [
    "front",
    "middle",
    "back",
  ]);
  assert_equal(belt.items[0].belt, belt);
});

test("a velocidad 0,6 m/s un elemento avanza 0,15 m por paso", () => {
  const belt = make_belt();
  const item = make_item("solo", 0.5);
  belt.try_insert(item, 0, 0);
  belt.update(STEP_SECONDS, STEP_SECONDS);
  assert_close(item.s, 0.15, 1e-12);
  for (let step = 0; step < 9; step += 1) {
    belt.update(STEP_SECONDS, STEP_SECONDS);
  }
  assert_close(item.s, 1.5, 1e-9);
  assert_close(item.x, 1.5, 1e-9);
});

test("una banda detenida no mueve nada y se marca atascada", () => {
  const belt = make_belt();
  const item = make_item("solo", 0.5);
  belt.try_insert(item, 2, 0);
  belt.set_running(false, 1);
  belt.update(STEP_SECONDS, 2);
  assert_equal(item.s, 2);
  assert_equal(belt.is_running, false);
  // Stopped is not "stalled": stalled means running but with nothing moving.
  assert_equal(belt.is_stalled, false);
  belt.set_running(true, 3);
  belt.update(STEP_SECONDS, 4);
  assert_close(item.s, 2.15, 1e-12);
});

test("con la salida bloqueada las cajas se acumulan al hueco exacto sin perderse ni pisarse", () => {
  const belt = make_belt();
  const lengths = make_lengths(40);
  const queued = lengths.map((length, index) =>
    make_item(`item_${index}`, length)
  );
  let next = 0;
  let inserted = 0;
  // The exit refuses everything.
  belt.on_end = () => false;
  for (let step = 0; step < 4000; step += 1) {
    if (
      next < queued.length &&
      belt.try_insert(queued[next], 0, step * STEP_SECONDS)
    ) {
      next += 1;
      inserted += 1;
    }
    belt.update(STEP_SECONDS, step * STEP_SECONDS);
    assert_spacing(belt);
    assert_equal(belt.items.length, inserted, "no se pierde ninguno");
  }
  // The belt is 10 m long and each item takes about 0.6 + 0.12 m: not all of
  // the 40 fit, and the ones that did are piled against the end.
  assert_equal(inserted > 8 && inserted < 40, true);
  assert_equal(belt.is_stalled, true);
  const first = belt.items[0];
  assert_close(first.s, BELT_LENGTH_METERS, 1e-9);
  // Piled up: every neighbour sits at exactly the required distance (not
  // farther), which is what moving the gap constant would change.
  for (let index = 1; index < belt.items.length; index += 1) {
    const front = belt.items[index - 1];
    const back = belt.items[index];
    assert_close(
      front.s - back.s,
      required_distance(front, back),
      1e-9,
      `${back.name}`,
    );
  }
  // The first to enter is the one at the front: the order is preserved.
  assert_deep_equal(
    belt.items.map((item) => item.name),
    queued.slice(0, inserted).map((item) => item.name),
  );
});

test("al desbloquear la salida salen todas, en el orden en que llegaron", () => {
  const belt = make_belt();
  const items = make_lengths(12).map((length, index) =>
    make_item(`item_${index}`, length)
  );
  let accepting = false;
  const received = [];
  belt.on_end = (item) => {
    if (!accepting) return false;
    received.push(item.name);
    return true;
  };
  for (const item of items) {
    // Wait until the previous one has moved off the entry.
    while (!belt.try_insert(item, 0, 0)) belt.update(STEP_SECONDS, 0);
  }
  for (let step = 0; step < 400; step += 1) belt.update(STEP_SECONDS, 0);
  assert_equal(received.length, 0);
  assert_equal(belt.items.length, 12);
  accepting = true;
  for (let step = 0; step < 400; step += 1) belt.update(STEP_SECONDS, 0);
  assert_deep_equal(received, items.map((item) => item.name));
  assert_equal(belt.items.length, 0);
  assert_equal(items.every((item) => item.belt === null), true);
});

test("una compuerta que retiene deja pasar hasta ella y acumula a los de atrás; take saca el elemento", () => {
  const belt = make_belt();
  let decision = "hold";
  const handled = [];
  belt.add_gate({
    s: 4,
    name: "test_gate",
    handle: (item) => {
      handled.push(item.name);
      return decision;
    },
  });
  const first = make_item("first", 0.5);
  const second = make_item("second", 0.5);
  belt.try_insert(first, 0, 0);
  for (let step = 0; step < 100; step += 1) belt.update(STEP_SECONDS, 0);
  belt.try_insert(second, 0, 0);
  for (let step = 0; step < 100; step += 1) belt.update(STEP_SECONDS, 0);
  assert_close(first.s, 4, 1e-9);
  // The second one waits behind the first at the exact distance.
  assert_close(first.s - second.s, required_distance(first, second), 1e-9);
  assert_equal(handled[0], "first");
  decision = "take";
  belt.update(STEP_SECONDS, 0);
  assert_equal(belt.items.includes(first), false);
  assert_equal(first.belt, null);
  decision = "pass";
  for (let step = 0; step < 100; step += 1) belt.update(STEP_SECONDS, 0);
  assert_equal(second.s > 4, true);
});

test("las compuertas se ordenan por su distancia al inicio", () => {
  const belt = make_belt();
  belt.add_gate({ s: 7, name: "far", handle: () => "pass" });
  belt.add_gate({ s: 2, name: "near", handle: () => "pass" });
  belt.add_gate({ s: 5, name: "middle", handle: () => "pass" });
  assert_deep_equal(belt.gates.map((gate) => gate.name), [
    "near",
    "middle",
    "far",
  ]);
  // An item inserted after the first gate starts looking at the next one.
  const item = make_item("late", 0.5);
  belt.try_insert(item, 3, 0);
  assert_equal(item.gate_index, 1);
});

test("get_info da el estado de la banda y cuántos elementos lleva", () => {
  const belt = make_belt();
  belt.try_insert(make_item("a", 0.5), 1, 0);
  belt.try_insert(make_item("b", 0.5), 3, 0);
  const info = belt.get_info(10);
  assert_equal(info.type, "Banda de piso");
  assert_equal(info.state, "En marcha");
  assert_deep_equal(info.extra, [["Elementos encima", "2"]]);
});
