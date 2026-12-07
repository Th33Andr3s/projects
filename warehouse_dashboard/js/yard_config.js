// The configuration of the receiving yard and of the docks that the person
// manages: how many trucks arrive in each time slot of the day, which docks are
// blocked, whether the arrivals of trucks are stopped, the cutoff hours of the
// dispatches and the restrictions of each truck. It is saved in the browser and
// the simulation reads it live. Changing the trucks per time slot applies to
// the slots that have not started yet.

import { DOCK_COUNT, SIM_START_HOUR } from "./config.js";
import { DEFAULT_CUTOFFS, normalize_cutoffs } from "./cutoffs.js";

// The time slots in which trucks arrive. From 10 at night to 6 in the morning
// the yard does not receive.
export const SLOTS = [
  { key: "morning", label: "Mañana", start_hour: 6, end_hour: 12 },
  { key: "afternoon", label: "Tarde", start_hour: 12, end_hour: 18 },
  { key: "night", label: "Noche", start_hour: 18, end_hour: 22 },
];

// Each time slot in seconds since 6 in the morning, which is the hour the
// simulated clock starts
export const SLOT_OFFSETS = Object.fromEntries(
  SLOTS.map((
    slot,
  ) => [slot.key, {
    start: (slot.start_hour - SIM_START_HOUR) * 3600,
    length: (slot.end_hour - slot.start_hour) * 3600,
  }]),
);

export const MAX_TRUCKS_PER_SLOT = 60;
const DEFAULT_COUNTS = { morning: 8, afternoon: 10, night: 6 };

export function slot_label(slot_key) {
  const slot = SLOTS.find((candidate) => candidate.key === slot_key);
  // "manual" are the trucks the person made arrive with the immediate arrival
  // button; the other two are requested by the coordinator
  if (slot_key === "coordinator") return "Coordinador";
  if (slot_key === "urgent") return "Urgente";
  return slot ? slot.label : "Manual";
}

export class YardConfig {
  constructor() {
    this.listeners = new Set();
    this.reset();
  }

  reset() {
    this.counts = { ...DEFAULT_COUNTS };
    this.blocked_docks = Array(DOCK_COUNT).fill(false);
    // Arrivals stopped "until further notice": while true, no receiving truck
    // goes out onto the road (the scheduled ones are skipped)
    this.arrivals_blocked = false;
    // Restriction by truck number: { dock: dock index or null, from_slot: time
    // slot or null }
    this.rules = {};
    // The entrance of dispatch trucks: when it is closed no new trucks enter
    // the doors
    this.dispatch_blocked = false;
    // The cutoff hours of the dispatches, in minutes since midnight
    this.cutoffs = [...DEFAULT_CUTOFFS];
    this.notify("reset");
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(kind) {
    this.listeners.forEach((listener) => listener(kind));
  }

  get_count(slot_key) {
    return this.counts[slot_key];
  }

  set_count(slot_key, value) {
    const number = Math.min(
      MAX_TRUCKS_PER_SLOT,
      Math.max(0, Math.round(Number(value))),
    );
    if (!Number.isFinite(number) || this.counts[slot_key] === number) return;
    this.counts[slot_key] = number;
    this.notify("counts");
  }

  // The total of the day is the sum of the three time slots
  get daily_total() {
    return SLOTS.reduce((total, slot) => total + this.counts[slot.key], 0);
  }

  is_dock_blocked(index) {
    return this.blocked_docks[index];
  }

  set_dock_blocked(index, blocked) {
    if (this.blocked_docks[index] === blocked) return;
    this.blocked_docks[index] = blocked;
    this.notify("docks");
  }

  // Closes all the docks at once (or opens them all). A truck already unloading
  // finishes.
  set_all_docks_blocked(blocked) {
    const next = Boolean(blocked);
    if (this.blocked_docks.every((value) => value === next)) return;
    this.blocked_docks = Array(DOCK_COUNT).fill(next);
    this.notify("docks");
  }

  get all_docks_blocked() {
    return this.blocked_docks.every(Boolean);
  }

  // Stops or resumes the arrival of receiving trucks. Those already on the road
  // or on the site go on their way.
  set_arrivals_blocked(blocked) {
    if (this.arrivals_blocked === Boolean(blocked)) return;
    this.arrivals_blocked = Boolean(blocked);
    this.notify("arrivals");
  }

  get_rule(truck_id) {
    return this.rules[truck_id] || null;
  }

  // Without a fixed dock and without a time slot, the restriction does not
  // exist
  set_rule(truck_id, dock, from_slot) {
    if (dock === null && from_slot === null) delete this.rules[truck_id];
    else this.rules[truck_id] = { dock, from_slot };
    this.notify("rules");
  }

  // Changes the cutoff hours (they are sorted and repeated or invalid ones are
  // removed). Returns the list that remained.
  set_cutoffs(values) {
    const next = normalize_cutoffs(values);
    if (
      next.length === this.cutoffs.length &&
      next.every((value, index) => value === this.cutoffs[index])
    ) return this.cutoffs;
    this.cutoffs = next;
    this.notify("cutoffs");
    return this.cutoffs;
  }

  set_dispatch_blocked(blocked) {
    if (this.dispatch_blocked === Boolean(blocked)) return;
    this.dispatch_blocked = Boolean(blocked);
    this.notify("dispatch");
  }

  to_json() {
    return {
      arrivals_blocked: this.arrivals_blocked,
      dispatch_blocked: this.dispatch_blocked,
      cutoffs: [...this.cutoffs],
      counts: { ...this.counts },
      blocked_docks: [...this.blocked_docks],
      rules: JSON.parse(JSON.stringify(this.rules)),
    };
  }

  // Loads what was saved; whatever is not recognized is ignored
  load(data) {
    if (!data || typeof data !== "object") return;
    if (data.counts && typeof data.counts === "object") {
      SLOTS.forEach((slot) => {
        const value = Number(data.counts[slot.key]);
        if (Number.isFinite(value)) {
          this.counts[slot.key] = Math.min(
            MAX_TRUCKS_PER_SLOT,
            Math.max(0, Math.round(value)),
          );
        }
      });
    }
    if (Array.isArray(data.blocked_docks)) {
      this.blocked_docks = Array.from(
        { length: DOCK_COUNT },
        (_, index) => data.blocked_docks[index] === true,
      );
    }
    this.dispatch_blocked = data.dispatch_blocked === true;
    this.arrivals_blocked = data.arrivals_blocked === true;
    this.cutoffs = Array.isArray(data.cutoffs)
      ? normalize_cutoffs(data.cutoffs)
      : [...DEFAULT_CUTOFFS];
    if (data.rules && typeof data.rules === "object") {
      this.rules = {};
      Object.entries(data.rules).forEach(([truck_id, rule]) => {
        const dock = Number.isInteger(rule && rule.dock) && rule.dock >= 0 &&
            rule.dock < DOCK_COUNT
          ? rule.dock
          : null;
        const from_slot = rule && SLOTS.some((slot) =>
            slot.key === rule.from_slot
          )
          ? rule.from_slot
          : null;
        if (dock !== null || from_slot !== null) {
          this.rules[truck_id] = { dock, from_slot };
        }
      });
    }
    this.notify("reset");
  }
}
