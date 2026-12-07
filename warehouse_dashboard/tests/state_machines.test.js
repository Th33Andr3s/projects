// Tests of js/state_machines.js: every state machine is an explicit table, and
// a transition that is not in the table throws.
//
// Where the expected values come from: the tables of docs/03-arquitectura.md
// (section 4.2 and the rounds that changed them), written here by hand as a
// list of allowed arrows per machine. The test then tries EVERY ordered pair of
// states of each machine, so an arrow added to or removed from the code is
// found.

import {
  can_transition,
  initial_state,
  STATE_LABELS,
  StateMachine,
  TRANSITIONS,
} from "../js/state_machines.js";
import {
  assert_deep_equal,
  assert_equal,
  assert_throws,
  test,
} from "./test_runner.js";

// "FROM>TO" arrows; a machine lists its states first so a state with no exit
// (like GONE) is part of the table too.
const EXPECTED = {
  truck_receiving: {
    states: [
      "ARRIVING",
      "QUEUED",
      "DOCKING",
      "UNLOADING",
      "LEAVING_EMPTY",
      "GONE",
    ],
    arrows: [
      "ARRIVING>QUEUED",
      "ARRIVING>DOCKING",
      "QUEUED>DOCKING",
      "DOCKING>UNLOADING",
      "UNLOADING>LEAVING_EMPTY",
      "LEAVING_EMPTY>GONE",
    ],
  },
  truck_dispatch: {
    states: ["WAITING_AT_DOOR", "LOADING", "DEPARTING", "GONE"],
    arrows: [
      "WAITING_AT_DOOR>LOADING",
      "WAITING_AT_DOOR>DEPARTING",
      "LOADING>DEPARTING",
      "DEPARTING>GONE",
    ],
  },
  box: {
    states: [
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
    ],
    arrows: [
      "IN_TRUCK>ON_RAIL",
      "ON_RAIL>ON_DOCK_PALLET",
      "ON_DOCK_PALLET>IN_STAGING",
      "IN_STAGING>ON_PALLET",
      "IN_STAGING>IN_TOTE",
      "ON_PALLET>IN_RESERVE",
      "IN_RESERVE>IN_TOTE",
      "IN_TOTE>IN_ACTIVE",
      "IN_ACTIVE>PICKED",
      "PICKED>ON_FLOOR_BELT",
      "PICKED>IN_ACTIVE",
      "ON_FLOOR_BELT>ON_MAIN_BELT",
      "ON_FLOOR_BELT>IN_ACTIVE",
      "ON_MAIN_BELT>IN_WALL_SLOT",
      "ON_MAIN_BELT>IN_ACTIVE",
      "IN_WALL_SLOT>IN_ORDER_TOTE",
      "IN_WALL_SLOT>IN_ACTIVE",
      "IN_ORDER_TOTE>PACKING",
      "PACKING>PACKED",
      "PACKED>ON_DISPATCH_BELT",
      "ON_DISPATCH_BELT>IN_DISPATCH_BIN",
      "IN_DISPATCH_BIN>LOADED",
      "LOADED>SHIPPED",
    ],
  },
  pallet: {
    states: [
      "FORMING",
      "READY",
      "CARRIED",
      "DELIVERED",
      "IN_RESERVE",
      "CARRIED_TO_REPLENISH",
      "UNPACKED",
    ],
    arrows: [
      "FORMING>READY",
      "READY>CARRIED",
      "CARRIED>IN_RESERVE",
      "CARRIED>DELIVERED",
      "IN_RESERVE>CARRIED_TO_REPLENISH",
      "CARRIED_TO_REPLENISH>UNPACKED",
    ],
  },
  tote_in: {
    states: [
      "FILLING",
      "READY",
      "CARRIED",
      "AT_DOOR",
      "IN_ELEVATOR",
      "AT_FLOOR",
      "EMPTY",
    ],
    arrows: [
      "FILLING>READY",
      "FILLING>AT_DOOR",
      "READY>CARRIED",
      "CARRIED>AT_DOOR",
      "AT_DOOR>IN_ELEVATOR",
      "IN_ELEVATOR>AT_FLOOR",
      "AT_FLOOR>EMPTY",
    ],
  },
  tote_out: {
    states: ["FILLING_ORDER", "ON_OUT_BELT", "AT_PACK", "CONSUMED"],
    arrows: [
      "FILLING_ORDER>ON_OUT_BELT",
      "ON_OUT_BELT>AT_PACK",
      "AT_PACK>CONSUMED",
    ],
  },
  forklift: {
    states: [
      "IDLE",
      "GOING_TO_PICKUP",
      "CARRYING",
      "UNLOADING",
      "RETURNING",
      "MAINTENANCE",
    ],
    arrows: [
      "IDLE>GOING_TO_PICKUP",
      "IDLE>MAINTENANCE",
      "GOING_TO_PICKUP>CARRYING",
      "GOING_TO_PICKUP>IDLE",
      "CARRYING>UNLOADING",
      "UNLOADING>RETURNING",
      "RETURNING>IDLE",
      "MAINTENANCE>IDLE",
    ],
  },
  worker_picker: {
    states: ["IDLE", "WALKING_TO_SLOT", "PICKING", "PLACING_ON_BELT"],
    arrows: [
      "IDLE>WALKING_TO_SLOT",
      "WALKING_TO_SLOT>PICKING",
      "WALKING_TO_SLOT>IDLE",
      "PICKING>PLACING_ON_BELT",
      "PICKING>IDLE",
      "PLACING_ON_BELT>IDLE",
    ],
  },
  worker_wall: {
    states: ["IDLE", "EMPTYING_SLOT"],
    arrows: ["IDLE>EMPTYING_SLOT", "EMPTYING_SLOT>IDLE"],
  },
  worker_packer: {
    states: ["IDLE", "PACKING"],
    arrows: ["IDLE>PACKING", "PACKING>IDLE"],
  },
  order: {
    states: [
      "CREATED",
      "PICKING",
      "CONSOLIDATING",
      "COMPLETE",
      "PACKED",
      "DISPATCHED",
      "CANCELLED",
    ],
    arrows: [
      "CREATED>PICKING",
      "CREATED>CANCELLED",
      "PICKING>CONSOLIDATING",
      "PICKING>CANCELLED",
      "CONSOLIDATING>COMPLETE",
      "CONSOLIDATING>CANCELLED",
      "COMPLETE>PACKED",
      "PACKED>DISPATCHED",
    ],
  },
  order_line: {
    states: ["PENDING", "WAITING_STOCK", "PICKED", "AT_WALL"],
    arrows: [
      "PENDING>WAITING_STOCK",
      "PENDING>PICKED",
      "WAITING_STOCK>PICKED",
      "PICKED>AT_WALL",
    ],
  },
  belt: {
    states: ["RUNNING", "STOPPED"],
    arrows: ["RUNNING>STOPPED", "STOPPED>RUNNING"],
  },
  wall_slot: {
    states: ["FREE", "ASSIGNED", "COMPLETE", "EMPTYING"],
    arrows: [
      "FREE>ASSIGNED",
      "ASSIGNED>COMPLETE",
      "ASSIGNED>FREE",
      "COMPLETE>EMPTYING",
      "EMPTYING>FREE",
    ],
  },
  pack_station: {
    states: ["FREE", "BUSY"],
    arrows: ["FREE>BUSY", "BUSY>FREE"],
  },
  dispatch_door: {
    states: ["EMPTY", "OCCUPIED"],
    arrows: ["EMPTY>OCCUPIED", "OCCUPIED>EMPTY"],
  },
  elevator: {
    states: ["IDLE", "LOADING", "RISING", "UNLOADING", "DESCENDING"],
    arrows: [
      "IDLE>LOADING",
      "LOADING>RISING",
      "RISING>UNLOADING",
      "UNLOADING>DESCENDING",
      "DESCENDING>IDLE",
    ],
  },
};

test("el código tiene exactamente las 17 máquinas esperadas", () => {
  assert_deep_equal(
    Object.keys(TRANSITIONS).sort(),
    Object.keys(EXPECTED).sort(),
  );
  assert_equal(Object.keys(EXPECTED).length, 17);
});

test("cada máquina tiene sus estados, y el primero de la tabla es el inicial", () => {
  for (const [machine, expected] of Object.entries(EXPECTED)) {
    assert_deep_equal(
      Object.keys(TRANSITIONS[machine]),
      expected.states,
      machine,
    );
    assert_equal(initial_state(machine), expected.states[0], machine);
    assert_equal(
      new StateMachine(machine, 0).state,
      expected.states[0],
      machine,
    );
  }
});

test("can_transition permite cada flecha de la tabla y ninguna otra, en todos los pares", () => {
  let pairs = 0;
  for (const [machine, expected] of Object.entries(EXPECTED)) {
    const allowed = new Set(expected.arrows);
    for (const from of expected.states) {
      for (const to of expected.states) {
        pairs += 1;
        assert_equal(
          can_transition(machine, from, to),
          allowed.has(`${from}>${to}`),
          `${machine}: ${from} a ${to}`,
        );
      }
    }
    // Every arrow listed must name states of the machine (a typo here would
    // otherwise hide a missing arrow).
    for (const arrow of expected.arrows) {
      const [from, to] = arrow.split(">");
      assert_equal(
        expected.states.includes(from) && expected.states.includes(to),
        true,
        `${machine}: ${arrow}`,
      );
    }
  }
  assert_equal(pairs > 600, true);
});

test("go_to hace las transiciones permitidas y lanza error con las demás", async () => {
  for (const [machine, expected] of Object.entries(EXPECTED)) {
    const allowed = new Set(expected.arrows);
    for (const from of expected.states) {
      for (const to of expected.states) {
        const state_machine = new StateMachine(machine, 0);
        state_machine.state = from;
        if (allowed.has(`${from}>${to}`)) {
          state_machine.go_to(to, 12);
          assert_equal(state_machine.state, to, `${machine}: ${from} a ${to}`);
          assert_equal(state_machine.entered_at, 12);
        } else {
          await assert_throws(
            () => state_machine.go_to(to, 12),
            `${machine}: ${from} a ${to} debía lanzar error`,
          );
          assert_equal(state_machine.state, from, "no cambia al fallar");
        }
      }
    }
  }
});

test("el error de una transición no permitida dice la máquina y los estados", () => {
  const machine = new StateMachine("order", 0);
  let message = "";
  try {
    machine.go_to("DISPATCHED", 1);
  } catch (error) {
    message = error.message;
  }
  assert_equal(
    message,
    "Transición no permitida en order: CREATED → DISPATCHED",
  );
});

test("una máquina desconocida lanza error al crearla", async () => {
  await assert_throws(() => new StateMachine("no_existe", 0));
  assert_equal(can_transition("no_existe", "A", "B"), false);
  assert_equal(can_transition("order", "NADA", "CREATED"), false);
});

test("time_in_state cuenta desde que entró al estado", () => {
  const machine = new StateMachine("belt", 100);
  assert_equal(machine.time_in_state(130), 30);
  machine.go_to("STOPPED", 150);
  assert_equal(machine.time_in_state(155), 5);
});

test("todo estado de toda máquina tiene un texto para la persona", () => {
  for (const [machine, expected] of Object.entries(EXPECTED)) {
    for (const state of expected.states) {
      assert_equal(
        typeof STATE_LABELS[state] === "string" && STATE_LABELS[state] !== "",
        true,
        `${machine}: ${state} sin texto`,
      );
    }
  }
});

test("los textos de los estados que dos máquinas comparten son los que se ven hoy", () => {
  // READY is a state of both the pallet and the inbound tote, and its text is
  // the one the screen shows ("Lista para llevar"). It is the text in force:
  // the plan leaves its wording for a later phase.
  assert_equal(new StateMachine("pallet", 0).label, "Formándose");
  const pallet = new StateMachine("pallet", 0);
  pallet.go_to("READY", 1);
  assert_equal(pallet.label, "Lista para llevar");
  const tote = new StateMachine("tote_in", 0);
  tote.go_to("READY", 1);
  assert_equal(tote.label, "Lista para llevar");
  // The words that change with what they talk about.
  const order = new StateMachine("order", 0);
  order.go_to("PICKING", 1);
  assert_equal(order.label, "En picking");
  const picker = new StateMachine("worker_picker", 0);
  picker.go_to("WALKING_TO_SLOT", 1);
  picker.go_to("PICKING", 2);
  assert_equal(picker.label, "Tomando la caja");
  const packed_order = new StateMachine("order", 0);
  packed_order.state = "PACKED";
  assert_equal(packed_order.label, "Empacado");
  const packed_box = new StateMachine("box", 0);
  packed_box.state = "PACKED";
  assert_equal(packed_box.label, "Empacada");
});
