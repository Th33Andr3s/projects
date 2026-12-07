// The schedule of the receiving trucks: for each day and each time slot
// (morning, afternoon, night) as many trucks as the person configured are
// drawn, at what time they reach the barrier, which category they bring
// (according to the priority of its products), which region of Colombia they
// come from and which boxes they carry. The schedule for today and tomorrow is
// always built, so restrictions can be set on a truck before it arrives.
//
// Each truck has a number (the one painted on its container) that does not
// change. If the person changes how many trucks go in a time slot that has not
// started yet, that slot is drawn again with new numbers.

import { FIRST_TRUCK_SECONDS } from "./config.js";
import {
  CATEGORIES,
  category_sku_ids,
  make_route,
  REGIONS,
  SKUS,
} from "./catalog.js";
import { slot_label, SLOT_OFFSETS, SLOTS } from "./yard_config.js";

export const DAY_SECONDS = 86400;

// The priority of a truck: the highest of the products it brings. The one with
// the highest priority goes first to a free dock.
export function entry_priority(entry) {
  return Math.max(...entry.product_ids.map((sku_id) => SKUS[sku_id].priority));
}
// How long a truck takes to travel the road from the edge of the screen to the
// barrier
export const TRUCK_LEAD_SECONDS = 30;
// How far apart the departures of two manually requested trucks are
const MANUAL_SPACING_SECONDS = 5;
export const MAX_MANUAL_TRUCKS = 40;
// How many trucks the schedule remembers before dropping the oldest finished
// ones, and how many finished ones it keeps
const PRUNE_ENTRIES_AT = 500;
const FINISHED_ENTRIES_KEPT = 150;

// When a time slot of a day starts and ends (seconds since the start of the
// clock)
export function slot_window(day, slot_key) {
  const { start, length } = SLOT_OFFSETS[slot_key];
  const base = (day - 1) * DAY_SECONDS + start;
  return { start: base, end: base + length };
}

// Since when a time-slot restriction is valid for a truck: the first time that
// slot starts at the moment the truck arrives or later (if it is already in it,
// since it arrives)
export function slot_threshold(entry, from_slot) {
  const { start, length } = SLOT_OFFSETS[from_slot];
  for (let day = Math.max(1, entry.day - 1); day < entry.day + 3; day += 1) {
    const base = (day - 1) * DAY_SECONDS + start;
    if (base + length > entry.arrival_time) return base;
  }
  return entry.arrival_time;
}

export class TruckSchedule {
  constructor(sim) {
    this.sim = sim;
    this.entries = [];
    this.next_id = 1;
    // For each day and time slot: how many trucks were drawn and which ones
    this.generated = new Map();
  }

  // Called at every step: it leaves today and tomorrow built, and draws the
  // future slots again if the number of trucks changed
  update(now) {
    const day = Math.floor(now / DAY_SECONDS) + 1;
    for (let offset = 0; offset < 2; offset += 1) {
      SLOTS.forEach((slot) => this.ensure(day + offset, slot, now));
    }
    if (this.entries.length > PRUNE_ENTRIES_AT) this.prune(day);
  }

  // After days of running the list of trucks grows without end: the oldest
  // finished ones are dropped (the table only shows the latest) and the slots
  // of days that already passed
  prune(day) {
    let finished = this.entries.filter((entry) => entry.finished).length;
    this.entries = this.entries.filter((entry) => {
      if (!entry.finished) return true;
      finished -= 1;
      return finished < FINISHED_ENTRIES_KEPT;
    });
    [...this.generated.keys()].forEach((key) => {
      if (Number(key.split(":")[0]) < day - 1) this.generated.delete(key);
    });
  }

  ensure(day, slot, now) {
    const key = `${day}:${slot.key}`;
    const count = this.sim.yard.get_count(slot.key);
    const generated = this.generated.get(key);
    if (!generated) {
      this.generate(key, day, slot, count, now);
      return;
    }
    if (generated.count !== count && slot_window(day, slot.key).start > now) {
      // The trucks of that slot that have not yet gone out onto the road are
      // removed and drawn again
      generated.entries.forEach((entry) => {
        if (entry.spawned) return;
        this.sim.events.cancel(entry.spawn_event_id);
        this.entries = this.entries.filter((candidate) => candidate !== entry);
      });
      this.generate(key, day, slot, count, now);
    }
  }

  generate(key, day, slot, count, now) {
    const { sim } = this;
    const window = slot_window(day, slot.key);
    const created = [];
    for (let index = 0; index < count; index += 1) {
      const jitter = sim.rng_agenda.float(0.1, 0.9);
      let arrival = window.start +
        ((index + jitter) * (window.end - window.start)) / count;
      // The first truck of the first day arrives soon: this way there is no
      // need to wait hours for something to happen
      if (day === 1 && slot.key === "morning" && index === 0) {
        arrival = FIRST_TRUCK_SECONDS;
      }
      created.push(this.make_entry(day, slot.key, arrival, now));
    }
    created.sort((first, second) => first.arrival_time - second.arrival_time);
    // The numbers are handed out in order of arrival
    created.forEach((entry) => {
      entry.id = this.next_id;
      this.next_id += 1;
      entry.spawn_time = Math.max(now, entry.arrival_time - TRUCK_LEAD_SECONDS);
      entry.spawn_event_id = sim.events.schedule(
        entry.spawn_time,
        "truck_spawn",
        { entry },
      );
      this.entries.push(entry);
    });
    this.entries.sort((first, second) =>
      first.arrival_time - second.arrival_time || first.id - second.id
    );
    this.generated.set(key, { count, entries: created });
  }

  // Draws what a truck brings: category according to the priority of its
  // products, region and city of origin, and the boxes (of the products of that
  // category, more often those of higher priority)
  make_entry(day, slot_key, arrival, now) {
    const { sim } = this;
    const weights = CATEGORIES.map((_, index) =>
      category_sku_ids(index).reduce(
        (sum, sku_id) => sum + SKUS[sku_id].priority,
        0,
      )
    );
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let pick = sim.rng_agenda.float(0, total);
    let category_index = weights.findIndex((weight) => weight > 0);
    for (let index = 0; index < weights.length; index += 1) {
      pick -= weights[index];
      if (pick < 0) {
        category_index = index;
        break;
      }
    }
    const region_index = sim.rng_agenda.int(0, REGIONS.length - 1);
    const city_index = sim.rng_agenda.int(
      0,
      REGIONS[region_index].cities.length - 1,
    );
    const box_count = Math.max(
      4,
      Math.round(
        sim.config.get("boxes_per_truck") * sim.rng_agenda.float(0.85, 1.15),
      ),
    );
    const category_skus = category_sku_ids(category_index);
    const sku_weight = category_skus.reduce(
      (sum, sku_id) => sum + SKUS[sku_id].priority,
      0,
    );
    const sku_ids = [];
    while (sku_ids.length < box_count) {
      let box_pick = sim.rng_agenda.float(0, sku_weight);
      let chosen = category_skus[category_skus.length - 1];
      for (const sku_id of category_skus) {
        box_pick -= SKUS[sku_id].priority;
        if (box_pick < 0) {
          chosen = sku_id;
          break;
        }
      }
      sku_ids.push(chosen);
    }
    return {
      id: 0,
      day,
      slot: slot_key,
      arrival_time: arrival,
      arrival_text: sim.format_time(arrival),
      spawn_time: 0,
      spawn_event_id: null,
      spawned: false,
      category_index,
      product_ids: [...new Set(sku_ids)],
      sku_ids,
      box_count,
      units: sku_ids.reduce(
        (sum, sku_id) => sum + SKUS[sku_id].units_per_box,
        0,
      ),
      route: make_route(region_index, city_index, true),
      truck: null,
      finished: false,
      created_at: now,
    };
  }

  // A random origin route (region and city of Colombia), for a truck requested
  // by the coordinator
  pick_origin() {
    const { sim } = this;
    const region_index = sim.rng_coordinator.int(0, REGIONS.length - 1);
    const city_index = sim.rng_coordinator.int(
      0,
      REGIONS[region_index].cities.length - 1,
    );
    return make_route(region_index, city_index, true);
  }

  // The coordinator orders a truck with `box_count` boxes of a single product,
  // which reaches the barrier at `arrival` seconds. It goes out onto the road
  // 30 s earlier and does not count in the trucks per time slot.
  add_requested(sku_id, box_count, arrival, urgent, route, now) {
    const { sim } = this;
    const sku_ids = Array(box_count).fill(sku_id);
    const entry = {
      id: this.next_id,
      day: Math.floor(arrival / DAY_SECONDS) + 1,
      slot: urgent ? "urgent" : "coordinator",
      arrival_time: arrival,
      arrival_text: sim.format_time(arrival),
      spawn_time: Math.max(now, arrival - TRUCK_LEAD_SECONDS),
      spawn_event_id: null,
      spawned: false,
      category_index: SKUS[sku_id].category_index,
      product_ids: [sku_id],
      sku_ids,
      box_count,
      units: box_count * SKUS[sku_id].units_per_box,
      route,
      truck: null,
      finished: false,
      created_at: now,
      coordinated: true,
      urgent,
    };
    this.next_id += 1;
    entry.spawn_event_id = sim.events.schedule(
      entry.spawn_time,
      "truck_spawn",
      { entry },
    );
    this.entries.push(entry);
    this.entries.sort((first, second) =>
      first.arrival_time - second.arrival_time || first.id - second.id
    );
    return entry;
  }

  // The person asks for `count` trucks to arrive now: they go out onto the road
  // one after another, with a few seconds between them so that they do not
  // overlap, and they do not count in the trucks per time slot. Returns the new
  // entries.
  add_manual(count, now) {
    const { sim } = this;
    const day = Math.floor(now / DAY_SECONDS) + 1;
    const created = [];
    for (let index = 0; index < count; index += 1) {
      const spawn_time = now + index * MANUAL_SPACING_SECONDS;
      const entry = this.make_entry(
        day,
        "manual",
        spawn_time + TRUCK_LEAD_SECONDS,
        now,
      );
      entry.manual = true;
      entry.id = this.next_id;
      this.next_id += 1;
      entry.spawn_time = spawn_time;
      entry.spawn_event_id = sim.events.schedule(spawn_time, "truck_spawn", {
        entry,
      });
      this.entries.push(entry);
      created.push(entry);
    }
    this.entries.sort((first, second) =>
      first.arrival_time - second.arrival_time || first.id - second.id
    );
    return created;
  }

  // The next truck that has not yet gone out onto the road takes `factor` times
  // what it had left to arrive. Returns that truck.
  delay_next(now, factor) {
    const entry = this.entries.find((candidate) => !candidate.spawned);
    if (!entry) return null;
    entry.original_arrival_time = entry.arrival_time;
    this.move_arrival(
      entry,
      now + Math.max(0, entry.arrival_time - now) * factor,
      now,
    );
    return entry;
  }

  undo_delay(entry, now) {
    if (entry.spawned || entry.original_arrival_time === undefined) return;
    this.move_arrival(entry, entry.original_arrival_time, now);
    delete entry.original_arrival_time;
  }

  move_arrival(entry, arrival, now) {
    const { sim } = this;
    sim.events.cancel(entry.spawn_event_id);
    entry.arrival_time = arrival;
    entry.arrival_text = sim.format_time(arrival);
    entry.spawn_time = Math.max(now, arrival - TRUCK_LEAD_SECONDS);
    entry.spawn_event_id = sim.events.schedule(
      entry.spawn_time,
      "truck_spawn",
      { entry },
    );
    this.entries.sort((first, second) =>
      first.arrival_time - second.arrival_time || first.id - second.id
    );
  }

  find(id) {
    return this.entries.find((entry) => entry.id === id) || null;
  }

  // Can this truck enter dock `dock_index` now? It respects its fixed dock and
  // the time slot from which it can enter.
  can_use_dock(entry, dock_index, now) {
    const rule = this.sim.yard.get_rule(entry.id);
    if (!rule) return true;
    if (rule.dock !== null && rule.dock !== dock_index) return false;
    return rule.from_slot === null ||
      now >= slot_threshold(entry, rule.from_slot);
  }

  restriction_text(entry) {
    const rule = this.sim.yard.get_rule(entry.id);
    if (!rule) return "Ninguna";
    const parts = [];
    if (rule.dock !== null) parts.push(`muelle ${rule.dock + 1}`);
    if (rule.from_slot !== null) {
      parts.push(`desde la ${slot_label(rule.from_slot).toLowerCase()}`);
    }
    return parts.join(", ");
  }

  // What the table says in the status column
  status_text(entry) {
    const truck = entry.truck;
    if (entry.skipped) return "No llegó (llegadas detenidas)";
    if (!truck) return entry.spawned ? "En camino" : "Programado";
    const states = {
      ARRIVING: "En la entrada",
      QUEUED: `Parqueado, plaza ${truck.bay ? truck.bay.number : "—"}`,
      DOCKING: `Yendo al muelle ${truck.dock ? truck.dock.index + 1 : "—"}`,
      UNLOADING: `Descargando en el muelle ${
        truck.dock ? truck.dock.index + 1 : "—"
      }`,
      LEAVING_EMPTY: "Saliendo",
      GONE: "Terminado",
    };
    return states[truck.machine.state] || truck.machine.label;
  }
}
