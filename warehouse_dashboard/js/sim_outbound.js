// Outbound: when an order completes its slot, a wall operator empties it into a
// tote that goes by belt to packing; a station turns it into a sealed parcel
// that continues along the dispatch belt to the pile of its destination. At
// each cutoff hour trucks leave, one per city, with the parcels of the orders
// that were due for that cutoff; those that were not ready are late shipments
// and leave in the next one. Each departure is recorded in the report. The
// On-Time Delivery (OTD) record measures only deliveries: an order counts (on
// time or late) when its truck reaches the customer, not when it leaves. The
// person can close the entrance of dispatch trucks.

import { Belt } from "./belts.js";
import { DESTINATIONS, make_route } from "./catalog.js";
import { day_index, day_start_time, next_cutoff_after } from "./cutoffs.js";
import {
  DispatchBin,
  DispatchDoor,
  PackStation,
  Parcel,
  Tote,
  Truck,
  Worker,
} from "./entities.js";
import { dispatch_bin_slot, GATES, ROAD_SPAWN_X } from "./layout.js";
import { project_on_path } from "./path_tools.js";

const EMPTY_SLOT_SECONDS = 4;
const TOTE_OUT_HEIGHT = 0.3;
// How many trucks the report remembers at most
// How many trucks that left the simulation remembers (report and map trips) and
// how many deliveries per order (for the OTD detail). The OTD per day does not
// depend on these caps: it is added up separately.
const DISPATCH_LOG_LIMIT = 20000;
const TRIPS_LIMIT = 20000;
const DELIVERIES_LIMIT = 60000;
// How long a parcel takes to be loaded onto the truck, and how often a new
// truck can go out onto the road
const LOAD_SECONDS = 0.6;
const SPAWN_GAP_SECONDS = 8;
// The trip: at what average speed the delivery is promised (km/h), how much the
// one of each truck varies and the tolerance of the promise
const NOMINAL_SPEED_KMH = 55;
const SPEED_DEVIATION_KMH = 4;
const MIN_SPEED_KMH = 45;
const MAX_SPEED_KMH = 65;
const DELIVERY_TOLERANCE_SECONDS = 3600;
// Spacing between the trucks waiting on the road, so that they do not overlap
const ROAD_QUEUE_SPACING = 13;
const TURN_SECONDS = 2.5;
const ROAD_SPEED = 9;
const GATE_CROSSING_SPEED = 3.5;
const YARD_SPEED = 5;
const GATE_CLEARANCE = 9;
// The dispatch trucks carry numbers from here on, so as not to confuse them
// with the receiving ones
const DISPATCH_FIRST_NUMBER = 501;

export class OutboundSystem {
  constructor(sim) {
    this.sim = sim;
    const { layout, paths, config } = sim;

    this.feed = new Belt(
      "pack_feed",
      "pack",
      paths.wall_chain,
      () => sim.belt_speed(),
    );
    this.east = new Belt(
      "wall_out_east",
      "tote_out",
      paths.wall_east,
      () => sim.belt_speed(),
    );
    this.out = new Belt(
      "dispatch_belt",
      "dispatch",
      paths.dispatch_chain,
      () => sim.belt_speed(),
    );
    sim.belts.push(this.feed, this.east, this.out);

    // The belt on the east side joins the main feed one
    const merge_s = project_on_path(paths.wall_chain, 34.6, 28.5);
    this.east.on_end = (tote, _belt, now) => {
      if (!this.feed.has_space_at(merge_s, tote.belt_length)) return false;
      this.feed.try_insert(tote, merge_s, now);
      return true;
    };

    this.stations = layout.pack_stations.map((layout_station, index) => {
      const station = new PackStation(index, layout_station, 0);
      station.pickup_s = project_on_path(
        paths.wall_chain,
        42,
        layout_station.z,
      );
      station.drop_s = project_on_path(
        paths.dispatch_chain,
        50,
        layout_station.z,
      );
      this.feed.add_gate({
        s: station.pickup_s,
        name: `station_${index + 1}`,
        handle: (tote, _belt, now) => this.station_gate(station, tote, now),
      });
      return station;
    });
    this.packers = [];

    this.out.on_end = (parcel, _belt, now) => this.receive_parcel(parcel, now);

    this.doors = layout.doors.map((layout_door, index) => {
      const door = new DispatchDoor(index, layout_door, 0);
      door.enabled = index < config.get("door_count");
      return door;
    });
    this.trucks = [];
    this.operators = [];
    // The dispatch report: one row for each truck that leaves in a cutoff
    this.log = [];
    this.log_count = 0;
    // A pile of ready parcels per destination, the trucks still to enter in the
    // wave of the cutoff and the registered deliveries
    this.bins = DESTINATIONS.map((destination) =>
      new DispatchBin(destination, dispatch_bin_slot(destination.index))
    );
    this.jobs = [];
    this.deliveries = [];
    // The OTD added up by promised delivery day, which is not lost when the
    // per-order detail reaches its cap
    this.otd_days = new Map();
    this.otd_totals = { orders: 0, on_time: 0 };
    // The deliveries of orders that already left and have not reached the
    // customer yet, and when the next one arrives
    this.in_transit = [];
    this.next_arrival_at = Infinity;
    // The trips of the trucks that left, for the map: where they are going, how
    // much they carry and when they arrive
    this.trips = [];
    this.last_spawn_at = -Infinity;
    this.cutoff_event_id = null;
    this.cutoff_event_time = null;
    this.schedule_next_cutoff(0);
  }

  // ---------- Dispatch trucks: one wave per cutoff hour ----------
  // The packed parcels arrive at the end of the dispatch belt and wait in the
  // pile of their destination. At each cutoff hour those of the orders that
  // were due for that cutoff leave (or an earlier one, if they had become
  // late): one truck per city, or more if they do not fit in one. The orders
  // that were not ready lose the cutoff: they are late shipments and leave in
  // the next one.

  // The parcel reaches the end of the belt: it stays in the pile of its
  // destination, waiting for the cutoff
  receive_parcel(parcel, now) {
    const { sim } = this;
    const bin = this.bins[parcel.order.destination.index];
    parcel.boxes.forEach((box) => box.machine.go_to("IN_DISPATCH_BIN", now));
    parcel.ready_at = now;
    bin.parcels.push(parcel);
    sim.parcels = sim.parcels.filter((candidate) => candidate !== parcel);
    return true;
  }

  // ---------- Cutoffs ----------
  schedule_next_cutoff(now) {
    const at = next_cutoff_after(now, this.sim.yard.cutoffs, 0);
    this.cutoff_event_time = at;
    this.cutoff_event_id = this.sim.events.schedule(at, "dispatch_cutoff", {});
  }

  // The person changed the cutoff hours: the cutoff that was coming is
  // cancelled, the next one is scheduled and the orders take their new cutoff
  reschedule_cutoffs(now) {
    if (this.cutoff_event_id !== null) {
      this.sim.events.cancel(this.cutoff_event_id);
    }
    this.sim.orders.reassign_cutoffs(now);
    this.schedule_next_cutoff(now);
  }

  on_cutoff_event(now) {
    this.run_cutoff(now);
    this.schedule_next_cutoff(now);
  }

  // A cutoff hour arrived: the trucks are built with what is ready and the
  // other orders of the cutoff become late
  run_cutoff(now) {
    const { sim } = this;
    const capacity = sim.config.get("dispatch_truck_capacity");
    const going_orders = new Set();
    const created = [];
    this.bins.forEach((bin) => {
      const going = bin.parcels.filter((parcel) =>
        parcel.order.cutoff_at <= now
      ).sort((first, second) =>
        first.order.created_at - second.order.created_at
      );
      if (going.length === 0) return;
      bin.parcels = bin.parcels.filter((parcel) => !going.includes(parcel));
      going.forEach((parcel) => going_orders.add(parcel.order));
      // One truck per city; if they do not fit, another one from the same city
      let current = null;
      going.forEach((parcel) => {
        const boxes = parcel.boxes.length;
        if (
          !current || (current.boxes > 0 && current.boxes + boxes > capacity)
        ) {
          current = {
            destination: bin.destination,
            parcels: [],
            boxes: 0,
            cutoff_at: now,
            cutoff_text: sim.format_time(now),
          };
          created.push(current);
        }
        current.parcels.push(parcel);
        current.boxes += boxes;
      });
    });
    // The orders of this cutoff that were not ready (in process, or packed but
    // still on the belt) lose the cutoff
    sim.orders.orders.forEach((order) => {
      if (order.cutoff_at <= now && !going_orders.has(order)) {
        sim.orders.mark_late(order, now);
        sim.counters.late_shipments += 1;
      }
    });
    // The longest routes leave first
    created.sort((first, second) =>
      second.destination.kilometers - first.destination.kilometers
    );
    this.jobs.push(...created);
    sim.counters.cutoffs_run += 1;
    sim.emit({ type: "dispatch_cutoff", trucks: created.length, at: now });
  }

  // ---------- Trucks ----------
  new_dispatch_truck(door, job, now) {
    const { sim } = this;
    const truck = new Truck(
      DISPATCH_FIRST_NUMBER - 1 + sim.next_id("truck_dispatch"),
      "dispatch",
      now,
    );
    truck.door = door;
    truck.destination = job.destination;
    truck.route = make_route(
      job.destination.region_index,
      job.destination.city_index,
      false,
    );
    truck.docked = false;
    truck.job = job;
    truck.load_queue = [...job.parcels];
    truck.load_timer = 0;
    truck.cutoff_at = job.cutoff_at;
    truck.cutoff_text = job.cutoff_text;
    // At what average speed it makes the trip (with stops and traffic): it
    // changes from one truck to another
    truck.speed_kmh = Math.min(
      MAX_SPEED_KMH,
      Math.max(
        MIN_SPEED_KMH,
        sim.rng_routes.normal(NOMINAL_SPEED_KMH, SPEED_DEVIATION_KMH),
      ),
    );
    door.truck = truck;
    door.machine.go_to("OCCUPIED", now);
    this.trucks.push(truck);
    return truck;
  }

  // The truck arrives along the east road, waits at the barrier, enters and
  // backs into its door
  spawn_entering_truck(door, job, now) {
    const { sim } = this;
    const truck = this.new_dispatch_truck(door, job, now);
    const lane = sim.gates.east_in;
    truck.teleport(ROAD_SPAWN_X, 0, lane.z, Math.PI);
    truck.start_script([
      // Each door waits in its own place in the line, so two trucks stopped by
      // the blockage do not end up one on top of the other
      {
        do: "drive",
        points: [{
          x: lane.stop_x + door.index * ROAD_QUEUE_SPACING,
          z: lane.z,
        }],
        speed: ROAD_SPEED,
      },
      { do: "until", test: () => !sim.yard.dispatch_blocked },
      {
        do: "drive",
        points: [{ x: lane.stop_x, z: lane.z }],
        speed: ROAD_SPEED,
      },
      { do: "until", test: () => lane.try_claim(truck) },
      { do: "until", test: () => lane.is_open_for(truck) },
      {
        do: "drive",
        points: [{ x: GATES.east.x - GATE_CLEARANCE, z: lane.z }],
        speed: GATE_CROSSING_SPEED,
      },
      {
        do: "call",
        fn: (time) => {
          lane.release(truck);
          truck.arrived_text = sim.format_time(time);
        },
      },
      {
        do: "drive",
        points: [{ x: GATES.east.x - GATE_CLEARANCE - 1, z: lane.z }, {
          x: GATES.east.x - GATE_CLEARANCE - 1,
          z: door.z,
        }, { x: door.layout.approach_x, z: door.z }],
        speed: YARD_SPEED,
      },
      { do: "turn", yaw: 0, seconds: TURN_SECONDS },
      {
        do: "drive",
        points: [{ x: door.layout.truck_x, z: door.z }],
        reverse: true,
        speed: 2.5,
      },
      {
        do: "call",
        fn: (time) => {
          truck.docked = true;
          truck.door_open = 1;
          truck.machine.go_to("LOADING", time);
        },
      },
    ]);
  }

  // The trucks still to come enter the free doors, one at a time every so often
  // so that they do not leave stacked on screen
  fill_doors(now) {
    if (this.sim.yard.dispatch_blocked || this.jobs.length === 0) return;
    for (const door of this.doors) {
      if (
        this.jobs.length === 0 || now - this.last_spawn_at < SPAWN_GAP_SECONDS
      ) break;
      if (!door.enabled || door.truck) continue;
      this.last_spawn_at = now;
      this.spawn_entering_truck(door, this.jobs.shift(), now);
    }
  }

  // A docked truck loads its parcels one by one; when it finishes, it leaves
  step_loading(now, dt) {
    this.doors.forEach((door) => {
      const truck = door.truck;
      if (!truck || !truck.docked || truck.machine.state !== "LOADING") return;
      truck.load_timer -= dt;
      while (truck.load_timer <= 0 && truck.load_queue.length > 0) {
        this.load_one(door, truck, now);
        truck.load_timer += LOAD_SECONDS;
      }
      // One truck at a time goes to the exit barrier; the others wait loaded at
      // their door
      if (truck.load_queue.length === 0 && this.exit_is_free()) {
        this.depart(door, truck, now);
      }
    });
  }

  exit_is_free() {
    return !this.trucks.some((truck) =>
      truck.machine.state === "DEPARTING" && !truck.exit_claimed
    );
  }

  load_one(door, truck, now) {
    const parcel = truck.load_queue.shift();
    parcel.boxes.forEach((box) => box.machine.go_to("LOADED", now));
    truck.cargo.push(parcel);
    truck.loaded_count += 1;
    this.sim.emit({ type: "parcel_loaded", door });
  }

  depart(door, truck, now) {
    const { sim } = this;
    this.record(door, truck, now);
    truck.cargo.forEach((parcel) => this.ship_parcel(parcel, now, truck));
    sim.counters.trucks_dispatched += 1;
    this.record_trip(truck, now);
    truck.machine.go_to("DEPARTING", now);
    truck.docked = false;
    sim.emit({ type: "truck_departing", truck, empty: false });
    door.truck = null;
    door.machine.go_to("EMPTY", now);
    const lane = sim.gates.east_out;
    truck.start_script([
      {
        do: "drive",
        points: [
          { x: door.layout.approach_x, z: door.z },
          { x: GATES.east.x - GATE_CLEARANCE - 1, z: door.z },
          { x: GATES.east.x - GATE_CLEARANCE - 1, z: lane.z },
          { x: lane.stop_x, z: lane.z },
        ],
        speed: YARD_SPEED,
      },
      {
        do: "until",
        test: () => {
          if (!lane.try_claim(truck)) return false;
          truck.exit_claimed = true;
          return true;
        },
      },
      { do: "until", test: () => lane.is_open_for(truck) },
      {
        do: "drive",
        points: [{ x: GATES.east.x + GATE_CLEARANCE, z: lane.z }],
        speed: GATE_CROSSING_SPEED,
      },
      { do: "call", fn: () => lane.release(truck) },
      {
        do: "drive",
        points: [{ x: ROAD_SPAWN_X + 10, z: lane.z }],
        speed: ROAD_SPEED,
      },
      {
        do: "call",
        fn: (time) => {
          truck.machine.go_to("GONE", time);
          this.trucks = this.trucks.filter((candidate) => candidate !== truck);
        },
      },
    ]);
    truck.door_open = 0;
  }

  // The trip of a truck that left: where it goes, at what speed, what it
  // carries and when it reaches the customer. The deliveries of its orders have
  // just been registered (they are the last ones of the list).
  record_trip(truck, now) {
    const delivered = this.deliveries.slice(
      this.deliveries.length - truck.cargo.length,
    );
    const products = new Map();
    truck.cargo.forEach((parcel) =>
      parcel.boxes.forEach((box) =>
        products.set(box.sku_id, (products.get(box.sku_id) || 0) + 1)
      )
    );
    const { kilometers } = truck.destination;
    this.trips.push({
      id: this.log_count,
      truck_id: truck.id,
      destination: truck.destination,
      kilometers,
      departed_at: now,
      speed_kmh: truck.speed_kmh,
      arrival_at: now + (kilometers / truck.speed_kmh) * 3600,
      cutoff_text: truck.cutoff_text,
      orders: truck.cargo.length,
      late_shipments: delivered.filter((delivery) =>
        delivery.late_shipment
      ).length,
      late_arrivals:
        delivered.filter((delivery) => delivery.late_arrival).length,
      boxes: delivered.reduce((sum, delivery) => sum + delivery.boxes, 0),
      units: delivered.reduce((sum, delivery) => sum + delivery.units, 0),
      products: [...products.entries()].map(([sku_id, boxes]) => ({
        sku_id,
        boxes,
      })).sort((first, second) => second.boxes - first.boxes),
    });
    if (this.trips.length > TRIPS_LIMIT) this.trips.shift();
  }

  // A row of the dispatch report: a truck that left in a cutoff
  record(door, truck, now) {
    let boxes = 0;
    let units = 0;
    let late = 0;
    truck.cargo.forEach((parcel) => {
      boxes += parcel.boxes.length;
      if (parcel.order.late) late += 1;
      parcel.boxes.forEach((box) => {
        units += box.units;
      });
    });
    this.log_count += 1;
    this.log.push({
      id: this.log_count,
      cutoff_at: truck.cutoff_at,
      cutoff_text: truck.cutoff_text,
      departed_at: now,
      departed_text: this.sim.format_time(now),
      door: door.index + 1,
      truck_id: truck.id,
      destination: truck.route.text,
      kilometers: truck.destination.kilometers,
      orders: truck.cargo.length,
      late_orders: late,
      boxes,
      units,
    });
    if (this.log.length > DISPATCH_LOG_LIMIT) this.log.shift();
  }

  // What goes in the truck that leaves is dispatched, and its delivery is
  // registered for the On-Time Delivery (OTD)
  ship_parcel(parcel, now, truck) {
    const { sim } = this;
    const order = parcel.order;
    let units = 0;
    parcel.boxes.forEach((box) => {
      units += box.units;
      box.machine.go_to("SHIPPED", now);
      sim.inventory.ship(box);
      sim.retire_box(box);
    });
    order.machine.go_to("DISPATCHED", now);
    order.dispatched_at = now;
    sim.counters.orders_dispatched += 1;
    sim.counters.cycle_time_total += now - order.created_at;
    sim.counters.cycle_count += 1;
    sim.orders.remove_order(order);
    sim.finished_orders.push(order);
    sim.parcels = sim.parcels.filter((candidate) => candidate !== parcel);
    this.record_delivery(order, truck, now, parcel.boxes.length, units);
  }

  // When the order reaches the customer (departure plus the trip) against when
  // it was promised (cutoff plus the trip at normal speed plus a tolerance). An
  // order that lost its cutoff is never on time.
  record_delivery(order, truck, now, boxes, units) {
    const { kilometers } = order.destination;
    const arrival_at = now + (kilometers / truck.speed_kmh) * 3600;
    const promised_at = order.promised_cutoff +
      (kilometers / NOMINAL_SPEED_KMH) * 3600 + DELIVERY_TOLERANCE_SECONDS;
    const late_shipment = order.late;
    const late_arrival = arrival_at > promised_at;
    const on_time = !late_shipment && !late_arrival;
    const delivery = {
      order_id: order.id,
      city: order.destination.city,
      region: order.destination.region,
      kilometers,
      boxes,
      units,
      created_at: order.created_at,
      promised_cutoff: order.promised_cutoff,
      shipped_at: now,
      truck_id: truck.id,
      arrival_at,
      promised_at,
      late_shipment,
      late_arrival,
      on_time,
    };
    this.deliveries.push(delivery);
    // When the cap is passed, the oldest ones are dropped all at once (not one
    // by one, which costs moving the whole array each time)
    if (this.deliveries.length > DELIVERIES_LIMIT * 1.1) {
      this.deliveries.splice(0, this.deliveries.length - DELIVERIES_LIMIT);
    }
    // It is not a delivery yet: it counts for the OTD when the truck reaches
    // the customer
    this.in_transit.push(delivery);
    this.next_arrival_at = Math.min(this.next_arrival_at, arrival_at);
  }

  // The orders whose truck already reached the customer start to count: on time
  // or late, by promised delivery day
  settle_arrivals(now) {
    if (now < this.next_arrival_at) return;
    const { sim } = this;
    let next = Infinity;
    const waiting = [];
    this.in_transit.forEach((delivery) => {
      if (delivery.arrival_at > now) {
        waiting.push(delivery);
        next = Math.min(next, delivery.arrival_at);
        return;
      }
      sim.counters.orders_delivered += 1;
      if (delivery.on_time) sim.counters.orders_on_time += 1;
      const day = day_index(delivery.promised_at);
      if (!this.otd_days.has(day)) {
        this.otd_days.set(day, {
          key: day,
          orders: 0,
          on_time: 0,
          late_shipment: 0,
          late_arrival: 0,
          units: 0,
        });
      }
      const row = this.otd_days.get(day);
      row.orders += 1;
      row.units += delivery.units;
      if (delivery.on_time) row.on_time += 1;
      else if (delivery.late_shipment) row.late_shipment += 1;
      else row.late_arrival += 1;
      this.otd_totals.orders += 1;
      if (delivery.on_time) this.otd_totals.on_time += 1;
    });
    this.in_transit = waiting;
    this.next_arrival_at = next;
  }

  // The On-Time Delivery report by promised delivery day: { days, deliveries,
  // pending_late, totals }
  otd_report() {
    const { sim } = this;
    const rows = [...this.otd_days.values()]
      .sort((first, second) => first.key - second.key)
      .map((row) => ({
        ...row,
        date: sim.format_iso_date(day_start_time(row.key)),
        otd: row.orders > 0 ? row.on_time / row.orders : null,
      }));
    const { orders: total, on_time } = this.otd_totals;
    // Orders that already lost their cutoff and have not left yet: late and not
    // shipped
    const pending_late = sim.orders.orders.filter((order) => order.late).length;
    return {
      days: rows,
      deliveries: this.deliveries,
      pending_late,
      totals: {
        orders: total,
        on_time,
        otd: total > 0 ? on_time / total : null,
      },
    };
  }

  // Doors that are opened with the slider
  sync_doors() {
    const wanted = this.sim.config.get("door_count");
    this.doors.forEach((door, index) => {
      door.enabled = index < wanted;
    });
  }

  // The ready orders of each destination and the trucks still to leave (for the
  // interface)
  pending_summary() {
    return {
      bins: this.bins.filter((bin) => bin.parcels.length > 0),
      jobs: this.jobs.length,
      next_cutoff_at: this.cutoff_event_time,
    };
  }

  // ---------- Walls: emptying a complete slot ----------
  step_operators(now) {
    const { sim } = this;
    this.sim.orders.walls.forEach((wall) => {
      let operator = this.operators.find((candidate) =>
        candidate.wall === wall
      );
      const needs_operator = wall.enabled ||
        wall.slots.some((slot) => slot.machine.state !== "FREE");
      if (needs_operator && !operator) {
        operator = new Worker(sim.next_id("worker"), "wall", now);
        operator.wall = wall;
        const side = wall.layout.side === "west" ? 1 : -1;
        operator.home = {
          x: wall.layout.out_x + side * 0.65,
          y: 0,
          z: wall.layout.center_z,
        };
        operator.teleport(
          operator.home.x,
          0,
          operator.home.z,
          wall.layout.side === "west" ? 0 : Math.PI,
        );
        this.operators.push(operator);
        wall.operator = operator;
      }
      if (!operator || operator.is_busy) return;
      const slot = wall.slots.filter((candidate) =>
        candidate.machine.state === "COMPLETE"
      ).sort((first, second) => first.order.id - second.order.id)[0];
      if (slot) this.start_emptying(operator, wall, slot, now);
    });
  }

  start_emptying(operator, wall, slot, now) {
    const belt = wall.layout.side === "west" ? this.feed : this.east;
    const path = belt.path;
    const drop_s = project_on_path(path, wall.layout.out_x, slot.position.z);
    const order = slot.order;
    slot.machine.go_to("EMPTYING", now);
    operator.machine.go_to("EMPTYING_SLOT", now);
    operator.order = order;
    const side = wall.layout.side === "west" ? 1 : -1;
    let tote = null;
    operator.start_script([
      {
        do: "drive",
        points: [{ x: wall.layout.out_x + side * 0.65, z: slot.position.z }],
      },
      { do: "wait", seconds: EMPTY_SLOT_SECONDS },
      {
        do: "call",
        fn: (time) => {
          tote = new Tote(this.sim.next_id("tote"), "out", time);
          tote.order = order;
          tote.boxes = [...slot.boxes];
          tote.boxes.forEach((box) => {
            box.machine.go_to("IN_ORDER_TOTE", time);
            box.container = tote;
          });
          tote.teleport(wall.layout.out_x, TOTE_OUT_HEIGHT, slot.position.z, 0);
          this.sim.totes.push(tote);
          // The slot is free from the moment it is emptied
          slot.boxes = [];
          slot.order = null;
          order.slot = null;
          slot.machine.go_to("FREE", time);
        },
      },
      { do: "until", test: () => belt.has_space_at(drop_s, 1.1) },
      {
        do: "call",
        fn: (time) => {
          tote.machine.go_to("ON_OUT_BELT", time);
          belt.try_insert(tote, drop_s, time);
          operator.order = null;
          operator.machine.go_to("IDLE", time);
        },
      },
      { do: "drive", points: [{ x: operator.home.x, z: operator.home.z }] },
    ]);
  }

  // ---------- Packing ----------
  // A tote takes the first free station it finds on its way; if none is free,
  // it waits at the first gate. When passing an occupied station, the tote
  // already carries another free one from further ahead reserved
  // (`reserved_for`), so two totes never go to the same one and none is left
  // waiting in front of a station while others are free.
  station_gate(station, tote, now) {
    if (!station.enabled) {
      if (tote.target_station === station) tote.target_station = null;
      return "pass";
    }
    if (tote.target_station === station) {
      this.take_tote(station, tote, now);
      return "take";
    }
    if (tote.target_station) return "pass";
    if (this.is_station_free(station)) {
      this.take_tote(station, tote, now);
      return "take";
    }
    // "Further ahead" means further along the belt, which is not the order of
    // the station numbers
    const next = this.stations
      .filter((other) =>
        other.enabled && other.pickup_s > station.pickup_s &&
        this.is_station_free(other)
      )
      .sort((first, second) => first.pickup_s - second.pickup_s)[0];
    if (!next) return "hold";
    next.reserved_for = tote;
    tote.target_station = next;
    return "pass";
  }

  is_station_free(station) {
    return station.machine.state === "FREE" && !station.tote &&
      !station.reserved_for;
  }

  take_tote(station, tote, now) {
    station.reserved_for = null;
    tote.target_station = null;
    station.tote = tote;
    station.machine.go_to("BUSY", now);
    const variation = 0.85 + this.sim.rng_pack.next() * 0.3;
    station.timer = this.sim.config.get("pack_seconds") * variation;
    tote.machine.go_to("AT_PACK", now);
    tote.set_position(station.x - 0.7, 1.15, station.z, 0);
    tote.boxes.forEach((box) => box.machine.go_to("PACKING", now));
  }

  sync_stations() {
    const wanted = this.sim.config.get("pack_station_count");
    this.stations.forEach((station, index) => {
      station.enabled = index < wanted;
    });
  }

  // A packer standing next to each open station; it works while the station is
  // occupied
  sync_packers(now) {
    this.stations.forEach((station) => {
      let packer = station.worker;
      if (station.enabled && !packer) {
        packer = new Worker(this.sim.next_id("worker"), "packer", now);
        packer.teleport(station.x, 0, station.z + 1.5, Math.PI / 2);
        station.worker = packer;
        this.packers.push(packer);
      } else if (
        !station.enabled && packer && station.machine.state === "FREE"
      ) {
        this.packers = this.packers.filter((candidate) => candidate !== packer);
        station.worker = null;
        return;
      }
      if (!packer) return;
      if (station.machine.state === "BUSY" && packer.machine.state === "IDLE") {
        packer.machine.go_to("PACKING", now);
      } else if (
        station.machine.state !== "BUSY" && packer.machine.state === "PACKING"
      ) packer.machine.go_to("IDLE", now);
    });
  }

  step_stations(now, dt) {
    const { sim } = this;
    this.stations.forEach((station) => {
      if (station.machine.state !== "BUSY" || !station.tote) return;
      station.busy_seconds += dt;
      if (!station.parcel) {
        station.timer -= dt;
        if (station.timer > 0) return;
        const tote = station.tote;
        const order = tote.order;
        const parcel = new Parcel(sim.next_id("parcel"), order, tote.boxes);
        parcel.boxes.forEach((box) => box.machine.go_to("PACKED", now));
        tote.machine.go_to("CONSUMED", now);
        sim.totes = sim.totes.filter((candidate) => candidate !== tote);
        order.machine.go_to("PACKED", now);
        order.packed_at = now;
        sim.counters.orders_packed += 1;
        station.parcel = parcel;
        sim.parcels.push(parcel);
        parcel.teleport(station.x + 1.0, 1.1, station.z, 0);
        sim.emit({ type: "parcel_packed", station });
      }
      // It is put on the exit belt when there is room; meanwhile the station
      // stays occupied
      const parcel = station.parcel;
      if (!this.out.has_space_at(station.drop_s, parcel.belt_length)) return;
      parcel.boxes.forEach((box) => box.machine.go_to("ON_DISPATCH_BELT", now));
      this.out.try_insert(parcel, station.drop_s, now);
      station.parcel = null;
      station.tote = null;
      station.machine.go_to("FREE", now);
    });
  }

  // ---------- One step ----------
  step(now, dt) {
    this.sync_stations();
    this.sync_packers(now);
    this.sync_doors();
    this.fill_doors(now);
    this.step_operators(now);
    this.step_stations(now, dt);
    this.step_loading(now, dt);
    this.settle_arrivals(now);
    this.operators.forEach((operator) => operator.update(dt, now));
    this.trucks.forEach((truck) => truck.update(dt, now));
  }

  update_belts(dt, now) {
    this.east.update(dt, now);
    this.feed.update(dt, now);
    this.out.update(dt, now);
  }
}
