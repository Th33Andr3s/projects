// The receiving coordinator: it looks at how much of each product is requested,
// how much merchandise there is and how much is on the way, and when one is
// going to run short it orders trucks of that product. It knows what is already
// going to arrive (the trucks scheduled by time slot, those already in the yard
// unloading and those it ordered itself), so it does not order too much. If
// what is lacking runs out before help arrives, it orders an urgent truck that
// arrives in one hour; otherwise, a normal truck that takes as long as the trip
// from the region it leaves from.
//
// It is guided by the real demand: the customer order lines of the last hours.
// With e-commerce off there is no demand and it orders nothing; the warehouse
// is then filled with the scheduled trucks and with "Hacer llegar camiones
// ahora".

import { SKUS } from "./catalog.js";
import { LOCATION_BY_STATE } from "./inventory.js";

// How often it checks (simulated seconds)
const TICK_SECONDS = 300;
// Over how many hours of recent orders it computes the rate of each product
const DEMAND_WINDOW_SECONDS = 3 * 3600;
// The first hours of demand are averaged over at least this time, so that a few
// lines do not give an exaggerated rate
const MIN_WINDOW_SECONDS = 1800;
// An urgent truck reaches the barrier in this hour, wherever it leaves from
export const URGENT_SECONDS = 3600;
// Average speed used to compute how long a normal truck takes to arrive (km/h,
// that of the dispatches)
const NORMAL_SPEED_KMH = 55;
// A product does not order more than this many trucks in one check
const MAX_TRUCKS_PER_PRODUCT = 2;
// It does not order if with what was ordered the stock warehouse would exceed
// this part of its capacity
const STAGING_LIMIT = 0.9;
const LOG_KEPT = 60;

export class Coordinator {
  constructor(sim) {
    this.sim = sim;
    // When each order line was placed, by product (only the last hours)
    this.demand = SKUS.map(() => []);
    this.first_demand_at = null;
    this.next_tick_at = TICK_SECONDS;
    // What is shown in the interface: the total ordered and the latest
    // decisions
    this.requested_trucks = 0;
    this.requested_urgent = 0;
    this.log = [];
  }

  // Someone wanted a product (whether it could be served or not): this way the
  // coordinator sees the demand even if there is no stock
  register_demand(sku_id, now) {
    if (this.first_demand_at === null) this.first_demand_at = now;
    this.demand[sku_id].push(now);
  }

  // Boxes per hour requested of a product
  demand_rate(sku_id, now) {
    const list = this.demand[sku_id];
    const from = now - DEMAND_WINDOW_SECONDS;
    while (list.length > 0 && list[0] < from) list.shift();
    if (list.length === 0 || this.first_demand_at === null) return 0;
    const window = Math.min(
      DEMAND_WINDOW_SECONDS,
      Math.max(MIN_WINDOW_SECONDS, now - this.first_demand_at),
    );
    return (list.length / window) * 3600;
  }

  // The trucks already ordered or scheduled that have not finished yet: what
  // they bring and when they arrive, by product
  incoming(now) {
    const boxes = SKUS.map(() => ({ total: 0, arrivals: [] }));
    this.sim.receiving.schedule.entries.forEach((entry) => {
      if (entry.finished) return;
      const counts = new Map();
      if (entry.truck) {
        // The truck is already in the yard: only what is left to unload counts
        entry.truck.cargo.forEach((box) =>
          counts.set(box.sku_id, (counts.get(box.sku_id) || 0) + 1)
        );
      } else {
        entry.sku_ids.forEach((sku_id) =>
          counts.set(sku_id, (counts.get(sku_id) || 0) + 1)
        );
      }
      counts.forEach((count, sku_id) => {
        boxes[sku_id].total += count;
        boxes[sku_id].arrivals.push({
          time: Math.max(now, entry.arrival_time),
          boxes: count,
        });
      });
    });
    return boxes;
  }

  // How much merchandise of each product is already in the distribution center
  // (without what is in orders): everything is counted, the stock, the reserve,
  // the active area and what is on the way between them
  on_hand() {
    const counts = SKUS.map(() => 0);
    this.sim.boxes.forEach((box) => {
      const location = LOCATION_BY_STATE[box.machine.state];
      if (location && location !== "order") counts[box.sku_id] += 1;
    });
    return counts;
  }

  step(now) {
    if (now < this.next_tick_at) return;
    this.next_tick_at = now + TICK_SECONDS;
    const { sim } = this;
    const max_trucks = sim.config.get("coordinator_max_trucks");
    if (max_trucks <= 0) return;
    // With arrivals stopped nothing is ordered: no truck would set out on the
    // road
    if (sim.yard.arrivals_blocked) return;
    const cover_hours = sim.config.get("coordinator_cover_hours");
    const max_urgent = sim.config.get("coordinator_max_urgent");
    const schedule = sim.receiving.schedule;
    const requested_in_flight = () =>
      schedule.entries.filter((entry) => entry.coordinated && !entry.finished);
    const on_hand = this.on_hand();
    const incoming = this.incoming(now);
    // Nothing is ordered if the stock warehouse is already almost full
    const staging_full = () =>
      sim.receiving.staging.length + sim.receiving.inbound_boxes >
        sim.config.get("staging_capacity") * STAGING_LIMIT;

    // First the products that run out of merchandise sooner
    const needs = [];
    for (let sku_id = 0; sku_id < SKUS.length; sku_id += 1) {
      const rate = this.demand_rate(sku_id, now);
      if (rate < 0.5) continue;
      const covered = incoming[sku_id].arrivals.filter((arrival) =>
        arrival.time - now <= cover_hours * 3600
      ).reduce((sum, arrival) => sum + arrival.boxes, 0);
      const deficit = rate * cover_hours - (on_hand[sku_id] + covered);
      if (deficit <= 0) continue;
      const hours_left = on_hand[sku_id] / rate;
      needs.push({ sku_id, rate, deficit, hours_left });
    }
    needs.sort((first, second) => first.hours_left - second.hours_left);

    for (const need of needs) {
      let flight = requested_in_flight();
      if (flight.length >= max_trucks) break;
      const first_arrival_hours = incoming[need.sku_id].arrivals.length > 0
        ? (Math.min(
          ...incoming[need.sku_id].arrivals.map((arrival) => arrival.time),
        ) - now) / 3600
        : Infinity;
      const truck_boxes = sim.config.get("boxes_per_truck");
      const trucks = Math.min(
        MAX_TRUCKS_PER_PRODUCT,
        Math.ceil(need.deficit / truck_boxes),
      );
      for (let index = 0; index < trucks; index += 1) {
        flight = requested_in_flight();
        if (flight.length >= max_trucks) break;
        if (staging_full()) return;
        const route = schedule.pick_origin();
        const normal_hours = route.kilometers / NORMAL_SPEED_KMH;
        // If what there is runs out before help arrives, the truck is urgent
        // (if there are urgent ones left)
        const help_hours = Math.min(first_arrival_hours, normal_hours);
        const urgent_now = flight.filter((entry) => entry.urgent).length;
        const urgent = need.hours_left < help_hours && urgent_now < max_urgent;
        const arrival = now + (urgent ? URGENT_SECONDS : normal_hours * 3600);
        const entry = schedule.add_requested(
          need.sku_id,
          truck_boxes,
          arrival,
          urgent,
          route,
          now,
        );
        incoming[need.sku_id].arrivals.push({
          time: entry.arrival_time,
          boxes: entry.box_count,
        });
        incoming[need.sku_id].total += entry.box_count;
        this.requested_trucks += 1;
        if (urgent) this.requested_urgent += 1;
        this.record(now, need, entry, urgent);
      }
    }
  }

  record(now, need, entry, urgent) {
    const sku = SKUS[need.sku_id];
    const left = need.hours_left < 1
      ? `${Math.round(need.hours_left * 60)} min`
      : `${need.hours_left.toFixed(1).replace(".", ",")} h`;
    const arrives = this.sim.format_time(entry.arrival_time);
    this.log.unshift({
      time: now,
      text: `${this.sim.format_time(now)} · ${sku.name}: pidió un camión ${
        urgent ? "urgente" : "normal"
      } (la mercancía alcanza para ${left}, llega ${arrives})`,
      urgent,
      truck_id: entry.id,
    });
    if (this.log.length > LOG_KEPT) this.log.length = LOG_KEPT;
  }
}
