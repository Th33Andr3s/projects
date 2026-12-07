// Tests of the yard: the configuration the person handles (trucks per slot,
// docks, stopped arrivals, rules per truck, cut-off hours) and what the
// simulation does with it (closed docks, stopped arrivals, fixed dock,
// manual trucks).
//
// Where the expected values come from: the rules of the plan and the yard
// (10 docks, 3 slots of the day, 0 to 60 trucks per slot, factory 8, 10 and 6),
// worked out by hand. The slots are counted in seconds from 06:00, the hour
// at which the simulated clock starts: morning 06:00 to 12:00 (0 to 21,600 s),
// afternoon 12:00 to 18:00 and night 18:00 to 22:00.

import { DOCK_COUNT } from "../js/config.js";
import {
  MAX_TRUCKS_PER_SLOT,
  slot_label,
  SLOT_OFFSETS,
  SLOTS,
  YardConfig,
} from "../js/yard_config.js";
import {
  MAX_MANUAL_TRUCKS,
  slot_threshold,
  slot_window,
} from "../js/truck_schedule.js";
import { make_sim, run_seconds, run_until } from "./sim_harness.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

test("el patio tiene 10 muelles y tres franjas que no cubren la noche", () => {
  assert_equal(DOCK_COUNT, 10);
  assert_deep_equal(SLOTS.map((slot) => slot.key), [
    "morning",
    "afternoon",
    "night",
  ]);
  assert_deep_equal(SLOT_OFFSETS.morning, { start: 0, length: 21600 });
  assert_deep_equal(SLOT_OFFSETS.afternoon, { start: 21600, length: 21600 });
  assert_deep_equal(SLOT_OFFSETS.night, { start: 43200, length: 14400 });
  assert_equal(MAX_TRUCKS_PER_SLOT, 60);
  assert_equal(MAX_MANUAL_TRUCKS, 40);
  assert_deep_equal(slot_window(2, "afternoon"), {
    start: 86400 + 21600,
    end: 86400 + 43200,
  });
});

test("los nombres de las franjas", () => {
  assert_equal(slot_label("morning"), "Mañana");
  assert_equal(slot_label("afternoon"), "Tarde");
  assert_equal(slot_label("night"), "Noche");
  assert_equal(slot_label("coordinator"), "Coordinador");
  assert_equal(slot_label("urgent"), "Urgente");
  assert_equal(slot_label("manual"), "Manual");
});

test("de fábrica: 8, 10 y 6 camiones, todos los muelles abiertos y las llegadas en marcha", () => {
  const yard = new YardConfig();
  assert_equal(yard.get_count("morning"), 8);
  assert_equal(yard.get_count("afternoon"), 10);
  assert_equal(yard.get_count("night"), 6);
  assert_equal(yard.daily_total, 24);
  assert_equal(yard.blocked_docks.length, 10);
  assert_equal(yard.blocked_docks.some(Boolean), false);
  assert_equal(yard.arrivals_blocked, false);
  assert_equal(yard.dispatch_blocked, false);
  assert_deep_equal(yard.cutoffs, [180, 540, 720, 1080, 1200]);
  assert_deep_equal(yard.rules, {});
});

test("los camiones por franja se redondean y se quedan entre 0 y 60", () => {
  const yard = new YardConfig();
  const changes = [];
  yard.subscribe((kind) => changes.push(kind));
  yard.set_count("morning", 12.6);
  assert_equal(yard.get_count("morning"), 13);
  yard.set_count("morning", 61);
  assert_equal(yard.get_count("morning"), 60);
  yard.set_count("morning", -4);
  assert_equal(yard.get_count("morning"), 0);
  // What is not a number changes nothing and warns of nothing.
  const before = changes.length;
  yard.set_count("morning", "abc");
  yard.set_count("morning", 0);
  assert_equal(yard.get_count("morning"), 0);
  assert_equal(changes.length, before);
  assert_equal(yard.daily_total, 16);
  assert_deep_equal(changes, ["counts", "counts", "counts"]);
});

test("cerrar y abrir muelles, uno a uno y todos de una vez, avisa solo si algo cambia", () => {
  const yard = new YardConfig();
  const changes = [];
  yard.subscribe((kind) => changes.push(kind));
  yard.set_dock_blocked(3, true);
  yard.set_dock_blocked(3, true);
  assert_equal(yard.is_dock_blocked(3), true);
  assert_equal(yard.is_dock_blocked(2), false);
  assert_equal(yard.all_docks_blocked, false);
  yard.set_all_docks_blocked(true);
  assert_equal(yard.all_docks_blocked, true);
  yard.set_all_docks_blocked(true);
  yard.set_all_docks_blocked(false);
  assert_equal(yard.blocked_docks.some(Boolean), false);
  assert_deep_equal(changes, ["docks", "docks", "docks"]);
});

test("las llegadas y la entrada de despacho se detienen y se reanudan", () => {
  const yard = new YardConfig();
  const changes = [];
  yard.subscribe((kind) => changes.push(kind));
  yard.set_arrivals_blocked(true);
  yard.set_arrivals_blocked(true);
  yard.set_dispatch_blocked(1);
  yard.set_dispatch_blocked(true);
  assert_equal(yard.arrivals_blocked, true);
  assert_equal(yard.dispatch_blocked, true);
  yard.set_arrivals_blocked(false);
  yard.set_dispatch_blocked(false);
  assert_deep_equal(changes, ["arrivals", "dispatch", "arrivals", "dispatch"]);
});

test("la restricción de un camión se guarda y, sin muelle ni franja, se borra", () => {
  const yard = new YardConfig();
  assert_equal(yard.get_rule(7), null);
  yard.set_rule(7, 4, null);
  assert_deep_equal(yard.get_rule(7), { dock: 4, from_slot: null });
  yard.set_rule(7, null, "afternoon");
  assert_deep_equal(yard.get_rule(7), { dock: null, from_slot: "afternoon" });
  yard.set_rule(7, null, null);
  assert_equal(yard.get_rule(7), null);
});

test("las horas de corte se ordenan, sin repetidas ni inválidas, y devuelve la lista que quedó", () => {
  const yard = new YardConfig();
  const changes = [];
  yard.subscribe((kind) => changes.push(kind));
  assert_deep_equal(yard.set_cutoffs([900, 60, 900, -5, 1440, "x", 1439]), [
    60,
    900,
    1439,
  ]);
  assert_deep_equal(yard.cutoffs, [60, 900, 1439]);
  // The same hours again: nothing changes and nothing is announced.
  yard.set_cutoffs([1439, 60, 900]);
  assert_deep_equal(changes, ["cutoffs"]);
});

test("guardar y cargar devuelve lo mismo, y lo que no se reconoce se ignora", () => {
  const yard = new YardConfig();
  yard.set_count("morning", 3);
  yard.set_count("night", 0);
  yard.set_dock_blocked(9, true);
  yard.set_arrivals_blocked(true);
  yard.set_dispatch_blocked(true);
  yard.set_cutoffs([600, 1200]);
  yard.set_rule(12, 2, "night");
  const saved = JSON.parse(JSON.stringify(yard.to_json()));

  const loaded = new YardConfig();
  loaded.load(saved);
  assert_deep_equal(loaded.to_json(), saved);

  const damaged = new YardConfig();
  damaged.load({
    counts: { morning: 200, afternoon: "x", night: -3 },
    blocked_docks: [true, "yes", 1],
    dispatch_blocked: "true",
    arrivals_blocked: 1,
    cutoffs: "no",
    rules: {
      5: { dock: 10, from_slot: "dawn" },
      6: { dock: 3, from_slot: "bogus" },
      7: { dock: -1, from_slot: "morning" },
    },
  });
  assert_equal(damaged.get_count("morning"), 60);
  assert_equal(damaged.get_count("afternoon"), 10);
  assert_equal(damaged.get_count("night"), 0);
  assert_deep_equal(damaged.blocked_docks, [true, ...Array(9).fill(false)]);
  assert_equal(damaged.dispatch_blocked, false);
  assert_equal(damaged.arrivals_blocked, false);
  assert_deep_equal(damaged.cutoffs, [180, 540, 720, 1080, 1200]);
  assert_deep_equal(damaged.rules, {
    6: { dock: 3, from_slot: null },
    7: { dock: null, from_slot: "morning" },
  });
  // Nonsense changes nothing.
  const before = JSON.stringify(damaged.to_json());
  damaged.load(null);
  damaged.load("texto");
  assert_equal(JSON.stringify(damaged.to_json()), before);
});

test("reiniciar devuelve todo a de fábrica y lo avisa", () => {
  const yard = new YardConfig();
  yard.set_count("afternoon", 1);
  yard.set_all_docks_blocked(true);
  yard.set_rule(1, 1, null);
  const changes = [];
  yard.subscribe((kind) => changes.push(kind));
  yard.reset();
  assert_deep_equal(changes, ["reset"]);
  assert_equal(yard.get_count("afternoon"), 10);
  assert_equal(yard.all_docks_blocked, false);
  assert_deep_equal(yard.rules, {});
});

test("quien se desuscribe ya no oye los cambios", () => {
  const yard = new YardConfig();
  let heard = 0;
  const stop = yard.subscribe(() => {
    heard += 1;
  });
  yard.set_count("morning", 1);
  stop();
  yard.set_count("morning", 2);
  assert_equal(heard, 1);
});

// ---------------------------------------------------------------------------
// What the simulation does with it
// ---------------------------------------------------------------------------

test("la restricción 'desde la franja' vale desde que empieza esa franja", () => {
  const { sim, yard } = make_sim({ seed: 1 });
  const [entry] = sim.receiving.schedule.add_manual(1, 0);
  yard.set_rule(entry.id, null, "afternoon");
  // The truck arrives at 30 s; the afternoon starts at 21,600 s.
  assert_equal(slot_threshold(entry, "afternoon"), 21600);
  assert_equal(sim.receiving.schedule.can_use_dock(entry, 0, 21599.75), false);
  assert_equal(sim.receiving.schedule.can_use_dock(entry, 0, 21600), true);
  // The morning has already started when it arrives: valid from its arrival.
  yard.set_rule(entry.id, null, "morning");
  assert_equal(sim.receiving.schedule.can_use_dock(entry, 5, 30), true);
  // A fixed dock and a slot: both must hold.
  yard.set_rule(entry.id, 4, "afternoon");
  assert_equal(sim.receiving.schedule.can_use_dock(entry, 3, 21600), false);
  assert_equal(sim.receiving.schedule.can_use_dock(entry, 4, 21599.75), false);
  assert_equal(sim.receiving.schedule.can_use_dock(entry, 4, 21600), true);
  // No rule: any dock, any time.
  yard.set_rule(entry.id, null, null);
  assert_equal(sim.receiving.schedule.can_use_dock(entry, 9, 0), true);
});

test("los camiones que la persona pide salen uno tras otro, cada 5 s, y no cuentan en la franja", () => {
  const { sim, yard } = make_sim({ seed: 1 });
  const entries = sim.receiving.schedule.add_manual(4, 100);
  assert_deep_equal(entries.map((entry) => entry.spawn_time), [
    100,
    105,
    110,
    115,
  ]);
  assert_deep_equal(entries.map((entry) => entry.arrival_time), [
    130,
    135,
    140,
    145,
  ]);
  assert_equal(entries.every((entry) => entry.manual === true), true);
  assert_equal(new Set(entries.map((entry) => entry.id)).size, 4);
  assert_equal(yard.daily_total, 24);
  assert_equal(slot_label(entries[0].slot), "Manual");
});

test("con todos los muelles cerrados los camiones esperan parqueados; al abrir uno, descargan allí", () => {
  const { sim, yard } = make_sim({ seed: 1 });
  yard.set_all_docks_blocked(true);
  const entries = sim.receiving.schedule.add_manual(3, sim.now);
  run_seconds(sim, 600, {});
  assert_equal(entries.every((entry) => entry.spawned), true);
  assert_deep_equal(entries.map((entry) => entry.truck.machine.state), [
    "QUEUED",
    "QUEUED",
    "QUEUED",
  ]);
  assert_equal(sim.counters.boxes_received, 0);
  assert_equal(sim.receiving.docks.some((dock) => dock.enabled), false);

  yard.set_dock_blocked(2, false);
  assert_equal(
    run_until(sim, () => entries.some((entry) => entry.truck.dock), 300, {}),
    true,
  );
  const docked = entries.find((entry) => entry.truck.dock);
  assert_equal(docked.truck.dock.index, 2);
  run_seconds(sim, 600, {});
  assert_equal(sim.counters.boxes_received > 0, true);
  assert_equal(sim.receiving.docks.filter((dock) => dock.enabled).length, 1);
});

test("un camión con muelle fijo solo usa ese muelle", () => {
  const { sim, yard } = make_sim({ seed: 1 });
  const entries = sim.receiving.schedule.add_manual(2, sim.now);
  yard.set_rule(entries[0].id, 6, null);
  assert_equal(
    run_until(sim, () => entries[0].truck && entries[0].truck.dock, 600, {}),
    true,
  );
  assert_equal(entries[0].truck.dock.index, 6);
  assert_equal(sim.receiving.schedule.restriction_text(entries[0]), "muelle 7");
  assert_equal(sim.receiving.schedule.restriction_text(entries[1]), "Ninguna");
});

test("con las llegadas detenidas ningún camión sale, los programados se saltan y al reanudar no llegan de golpe", () => {
  const { sim, yard } = make_sim({ seed: 1 });
  yard.set_arrivals_blocked(true);
  const manual = sim.receiving.schedule.add_manual(2, sim.now);
  run_seconds(sim, 120, {});
  for (const entry of manual) {
    assert_equal(entry.skipped, true);
    assert_equal(entry.finished, true);
    assert_equal(entry.spawned, false);
    assert_equal(entry.truck, null);
    assert_equal(
      sim.receiving.schedule.status_text(entry),
      "No llegó (llegadas detenidas)",
    );
  }
  // The first scheduled truck of the day (at 40 s) was skipped too.
  const scheduled = sim.receiving.schedule.entries.find((entry) =>
    entry.slot === "morning"
  );
  assert_equal(scheduled.skipped, true);
  assert_equal(sim.counters.boxes_created, 0);

  // Arrivals resume: the skipped ones do not come back; a new one does.
  yard.set_arrivals_blocked(false);
  run_seconds(sim, 60, {});
  assert_equal(manual.some((entry) => entry.spawned), false);
  const [later] = sim.receiving.schedule.add_manual(1, sim.now);
  assert_equal(run_until(sim, () => later.spawned, 60, {}), true);
  assert_equal(sim.counters.boxes_created > 0, true);
});
