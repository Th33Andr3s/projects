// The four disruptions the person can turn on and off. They have no separate
// paths: they read and write the same state as the rest of the simulation (the
// main belt, a forklift, the order rate, the arrival of the next truck).

import { ORDER_SPIKE_SECONDS } from "./config.js";

export const DISRUPTION_KINDS = [
  "belt_down",
  "forklift_maintenance",
  "order_spike",
  "delayed_truck",
];

// The delayed truck takes this multiple of the time it had left
const DELAY_FACTOR = 3;

export class Disruptions {
  constructor(sim) {
    this.sim = sim;
    this.active = {
      belt_down: false,
      forklift_maintenance: false,
      order_spike: false,
      delayed_truck: false,
    };
    this.spike_ends_at = null;
    this.spike_event_id = null;
    this.maintenance_forklift = null;
    this.delayed_entry = null;
  }

  get spike_active() {
    return this.active.order_spike;
  }

  is_active(kind) {
    return this.active[kind];
  }

  // Simulated seconds left in the order spike, or 0
  spike_remaining(now) {
    return this.spike_ends_at === null
      ? 0
      : Math.max(0, this.spike_ends_at - now);
  }

  toggle(kind, now) {
    this.set(kind, !this.active[kind], now);
  }

  set(kind, on, now) {
    if (this.active[kind] === on) return;
    this.active[kind] = on;
    const { sim } = this;
    if (kind === "belt_down") {
      sim.orders.main.set_running(!on, now);
    } else if (kind === "forklift_maintenance") {
      this.set_maintenance(on, now);
    } else if (kind === "order_spike") {
      if (on) {
        this.spike_ends_at = now + ORDER_SPIKE_SECONDS;
        this.spike_event_id = sim.events.schedule(
          this.spike_ends_at,
          "spike_end",
        );
      } else {
        if (this.spike_event_id !== null) {
          sim.events.cancel(this.spike_event_id);
        }
        this.spike_event_id = null;
        this.spike_ends_at = null;
      }
      sim.orders.reschedule(now);
    } else if (kind === "delayed_truck") {
      if (on) {
        this.delayed_entry = sim.receiving.schedule.delay_next(
          now,
          DELAY_FACTOR,
        );
        // With no truck still to arrive there is nothing to delay
        if (!this.delayed_entry) this.active.delayed_truck = false;
      } else if (this.delayed_entry) {
        sim.receiving.schedule.undo_delay(this.delayed_entry, now);
        this.delayed_entry = null;
      }
    }
    sim.emit({ type: "disruption_changed", kind, on });
  }

  // The spike ended by itself
  on_spike_end(now) {
    this.spike_event_id = null;
    if (this.active.order_spike) this.set("order_spike", false, now);
  }

  // The delayed truck finally set out on the road: the disruption ends
  on_truck_spawned(entry) {
    if (entry !== this.delayed_entry) return;
    this.delayed_entry = null;
    this.active.delayed_truck = false;
    this.sim.emit({
      type: "disruption_changed",
      kind: "delayed_truck",
      on: false,
    });
  }

  // The forklift with the least work finishes what it is carrying and goes to
  // the workshop
  set_maintenance(on, now) {
    if (on) {
      const candidates = this.sim.forklifts.filter((forklift) =>
        !forklift.retiring && forklift.machine.state !== "MAINTENANCE"
      );
      if (candidates.length === 0) {
        this.active.forklift_maintenance = false;
        return;
      }
      candidates.sort((first, second) =>
        Number(first.is_busy) - Number(second.is_busy) ||
        first.busy_seconds - second.busy_seconds || first.id - second.id
      );
      this.maintenance_forklift = candidates[0];
      this.maintenance_forklift.wants_maintenance = true;
    } else if (this.maintenance_forklift) {
      const forklift = this.maintenance_forklift;
      forklift.wants_maintenance = false;
      if (forklift.machine.state === "MAINTENANCE") {
        forklift.machine.go_to("IDLE", now);
      }
      this.maintenance_forklift = null;
    }
  }
}
