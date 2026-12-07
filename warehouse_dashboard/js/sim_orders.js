// Orders: they are created at a random rate, each line is picked by an operator
// of the floor of its SKU and put on the belt of that floor; the floor belts go
// down the spiral to the main belt, which passes by the consolidation walls.
// The action of the administrator person to cancel an order (and reprocess it)
// also lives here.
//
// Rule of the walls: the first box of an order that reaches the wall zone takes
// a free slot. If there is none, the box stays on the belt even if that jams
// the ones behind it; the jam is reported but does not resolve by itself.

import { ORDER_SPIKE_FACTOR, WALL_JAM_SECONDS } from "./config.js";
import { Belt } from "./belts.js";
import { DESTINATION_WEIGHT_TOTAL, DESTINATIONS, SKUS } from "./catalog.js";
import { assigned_cutoff, next_cutoff_after } from "./cutoffs.js";
import { Order, Wall, Worker } from "./entities.js";
import { ACTIVE, floor_y } from "./layout.js";
import { project_on_path } from "./path_tools.js";

const PICK_SECONDS = 1.5;
const WALK_SPEED = 1.4;
// Where the picking operators stand next to the belt: on this side of the axis
const PICKER_HOME_OFFSET_Z = 1.3;
// The position where the wall zone starts: before the first slot of the first
// row
const WALL_ZONE_Z = -11.8;
// How many waiting orders are checked at each step to release them to the
// operators (the others wait their turn)
const RELEASE_SCAN_LIMIT = 150;
const RELEASE_INTERVAL_SECONDS = 1;
// Cap on customer orders waiting their turn. If the demand exceeds the capacity
// by a lot, the queue would grow without end and after days of simulation the
// page would become slow; at the cap no new orders come in (they are counted as
// rejected and a warning is shown).
const PENDING_ORDERS_LIMIT = 5000;

export class OrdersSystem {
  constructor(sim) {
    this.sim = sim;
    const { layout, paths } = sim;

    this.orders = [];
    // The created orders not yet released to the operators (they wait for stock
    // in the active area or for a place in the walls), in order of arrival.
    // Only when they are released do their lines move to the operators' queue.
    this.pending = [];
    // The lines of the released orders that wait for an operator: each floor
    // takes those of the products it has on its shelves
    this.line_queue = [];
    // By product: lines that have not reserved a box (in waiting orders or in
    // the queue), lines in the queue, and lines waiting for stock in the active
    // area (to request the replenishment)
    this.unpicked_by_sku = Array(SKUS.length).fill(0);
    this.queued_by_sku = Array(SKUS.length).fill(0);
    this.waiting_by_sku = Array(SKUS.length).fill(0);
    this.wanted_pickers = 0;
    this.released_orders = [];
    this.last_release_at = -Infinity;
    this.pickers = Array.from({ length: ACTIVE.floors }, () => []);
    this.pending_order_event = null;
    // E-commerce starts off: no customer orders until the person turns it on
    this.ecommerce_enabled = false;

    // Floor belts and main belt (the spiral is included)
    this.main = new Belt(
      "main_belt",
      "main",
      paths.main_chain,
      () => sim.belt_speed(),
    );
    this.floor_belts = paths.floor_belts.map((path, floor) => {
      const belt = new Belt(
        `floor_belt_${floor + 1}`,
        "floor",
        path,
        () => sim.belt_speed(),
      );
      // The belt of each floor joins the main one at the point of the spiral
      // that is at its height
      const entry_index = (ACTIVE.floors - 1 - floor) * 16;
      belt.entry_s = paths.main_chain.cumulative[entry_index];
      belt.on_end = (box, _from, now) => this.merge_into_main(belt, box, now);
      return belt;
    });
    sim.belts.push(this.main, ...this.floor_belts);
    this.merge_start = 0;

    // Consolidation walls (all drawn; the enabled ones depend on the slider)
    this.walls = layout.walls.map((layout_wall, index) => {
      const wall = new Wall(index, layout_wall);
      wall.row = Math.floor(index / 2);
      return wall;
    });
    this.wall_zone_s = project_on_path(paths.main_chain, 30, WALL_ZONE_Z);
    this.main.add_gate({
      s: this.wall_zone_s,
      name: "wall_zone",
      handle: (box, _belt, now) => this.zone_gate(box, now),
    });
    const rows = new Map();
    this.walls.forEach((wall) => rows.set(wall.row, wall.layout.center_z));
    this.row_count = rows.size;
    rows.forEach((center_z, row) => {
      this.main.add_gate({
        s: project_on_path(paths.main_chain, 30, center_z),
        name: `wall_row_${row}`,
        row,
        handle: (box) => this.row_gate(box, row),
      });
    });
    // When the wall jam started (the first box waiting without a slot) and
    // whether any frame saw it waiting
    this.jam_started_at = null;
    this.jam_box = null;
    this.saw_waiting_box = false;
  }

  // ---------- Creating orders ----------
  order_rate_per_second() {
    const { config, disruptions } = this.sim;
    return (config.get("orders_per_minute") / 60) *
      (disruptions.spike_active ? ORDER_SPIKE_FACTOR : 1);
  }

  schedule_next_order(now) {
    const { sim } = this;
    this.pending_order_event = null;
    if (!this.ecommerce_enabled) return;
    const rate = this.order_rate_per_second();
    const interval = -Math.log(1 - sim.rng_orders.next()) / rate;
    this.pending_order_event = {
      time: now + interval,
      id: sim.events.schedule(now + interval, "order_created"),
    };
  }

  // When the rate changes (slider or order spike) the next order is drawn again
  reschedule(now) {
    if (this.pending_order_event) {
      this.sim.events.cancel(this.pending_order_event.id);
    }
    this.schedule_next_order(now);
  }

  // Turns e-commerce on or off. When off no new orders are born; those already
  // in process finish normally.
  set_ecommerce(enabled, now) {
    if (this.ecommerce_enabled === enabled) return;
    this.ecommerce_enabled = enabled;
    this.reschedule(now);
  }

  on_order_event(now) {
    this.create_order(now, null);
    this.schedule_next_order(now);
  }

  // The queue of waiting orders reached the cap: the demand exceeds what the
  // warehouse can serve
  backlog_full() {
    return this.pending.length >= PENDING_ORDERS_LIMIT;
  }

  // How many boxes of a product can still be ordered: those in the active area
  // (without what is already reserved), in the reserve and on the way to the
  // active area, minus what the orders that have not reserved a box already
  // wait for. If an order asks for something the active area does not have but
  // the reserve does, the order waits and the replenishment of that product is
  // requested.
  orderable_boxes(sku_id) {
    const { storage } = this.sim;
    return storage.available(sku_id) + storage.reserve_boxes(sku_id) +
      storage.inbound[sku_id] - this.unpicked_by_sku[sku_id];
  }

  // Removes an order from the list by swapping it with the last one (walking
  // the list for each order that leaves does not hold up with thousands)
  remove_order(order) {
    const last = this.orders.pop();
    if (last !== order) {
      this.orders[order.list_index] = last;
      last.list_index = order.list_index;
    }
  }

  // How many wall places are in service
  wall_slot_total() {
    return this.walls.reduce(
      (
        sum,
        wall,
      ) => (wall.enabled
        ? sum + wall.slots.filter((slot) => slot.enabled).length
        : sum),
      0,
    );
  }

  // How many already released orders still occupy or are going to occupy a wall
  // slot: those in picking, in consolidation or complete with a slot. A
  // separate list of the released ones is kept (they are few) and cleaned here.
  released_count() {
    this.released_orders = this.released_orders.filter((order) => {
      const state = order.machine.state;
      return state === "CREATED" || state === "PICKING" ||
        state === "CONSOLIDATING" || (state === "COMPLETE" && order.slot);
    });
    return this.released_orders.length;
  }

  // Releases to the operators the orders that can already be served: all their
  // products are in the active area (not counting what the lines of released
  // orders already wait for) and there is a place in the walls for them. An
  // order that waits for a product the active area does not have does not take
  // a slot with its first boxes, and there are never more started orders than
  // places in the walls: this way the walls do not fill with incomplete orders
  // and the belt does not jam however much is ordered. The lines waiting for
  // stock are also counted here.
  release_orders(now) {
    if (this.pending.length === 0) {
      this.waiting_by_sku.fill(0);
      return;
    }
    // Checking the waiting orders once per simulated second is enough (and
    // avoids walking them at every step)
    if (now - this.last_release_at < RELEASE_INTERVAL_SECONDS) return;
    this.last_release_at = now;
    this.waiting_by_sku.fill(0);
    const { storage } = this.sim;
    const slots = this.wall_slot_total();
    let started = this.released_count();
    const kept = [];
    let scanned = 0;
    for (let index = 0; index < this.pending.length; index += 1) {
      const order = this.pending[index];
      if (scanned >= RELEASE_SCAN_LIMIT) {
        for (let rest = index; rest < this.pending.length; rest += 1) {
          kept.push(this.pending[rest]);
        }
        break;
      }
      scanned += 1;
      const needed = new Map();
      order.lines.forEach((line) =>
        needed.set(line.sku_id, (needed.get(line.sku_id) || 0) + 1)
      );
      let in_stock = true;
      needed.forEach((count, sku_id) => {
        if (storage.available(sku_id) - this.queued_by_sku[sku_id] < count) {
          in_stock = false;
        }
      });
      if (!in_stock) {
        // The lines with no stock in the active area wait (and the
        // replenishment is requested from there)
        order.lines.forEach((line) => {
          if (
            storage.available(line.sku_id) - this.queued_by_sku[line.sku_id] >=
              1
          ) return;
          this.waiting_by_sku[line.sku_id] += 1;
          if (line.machine.state === "PENDING") {
            line.machine.go_to("WAITING_STOCK", now);
            line.waiting_since = now;
          }
        });
      }
      if (in_stock && started < slots) {
        started += 1;
        order.released = true;
        this.released_orders.push(order);
        order.lines.forEach((line) => {
          this.queued_by_sku[line.sku_id] += 1;
          this.line_queue.push(line);
        });
      } else {
        kept.push(order);
      }
    }
    this.pending = kept;
  }

  // Creates an order. If the products are not given, the customer wants some at
  // random (among those that have a place in the active area): the receiving
  // coordinator notes that they were requested, and the order carries only
  // those the active area has; if it has none, nothing is created.
  create_order(now, sku_ids, replaces = null) {
    const { sim } = this;
    let skus = sku_ids;
    if (!skus) {
      if (this.backlog_full()) {
        sim.counters.orders_rejected += 1;
        return null;
      }
      const wanted = [];
      for (let sku = 0; sku < SKUS.length; sku += 1) {
        // A product with no place in the active area cannot be picked, so it is
        // not ordered
        if (sim.storage.sku_capacity(sku) > 0) wanted.push(sku);
      }
      if (wanted.length === 0) return null;
      const count = Math.min(
        wanted.length,
        sim.rng_orders.int(1, sim.config.get("max_order_lines")),
      );
      const chosen = sim.rng_orders.shuffle(wanted).slice(0, count);
      chosen.forEach((sku) => sim.coordinator.register_demand(sku, now));
      skus = chosen.filter((sku) => this.orderable_boxes(sku) > 0);
      sim.counters.lines_unfilled += chosen.length - skus.length;
      if (skus.length === 0) return null;
    }
    const order = new Order(sim.next_id("order"), skus, now);
    order.replaces = replaces;
    order.destination = this.pick_destination();
    this.assign_cutoff(order, now);
    order.list_index = this.orders.length;
    this.orders.push(order);
    this.pending.push(order);
    order.lines.forEach((line) => {
      this.unpicked_by_sku[line.sku_id] += 1;
    });
    sim.counters.orders_created += 1;
    sim.emit({ type: "order_created", order });
    return order;
  }

  // ---------- Destination and cutoff ----------
  // A city of Colombia with road access, at random and with more weight for the
  // big cities
  pick_destination() {
    let pick = this.sim.rng_order_destinations.float(
      0,
      DESTINATION_WEIGHT_TOTAL,
    );
    for (const destination of DESTINATIONS) {
      pick -= destination.weight;
      if (pick < 0) return destination;
    }
    return DESTINATIONS[DESTINATIONS.length - 1];
  }

  set_cutoff(order, time) {
    order.cutoff_at = time;
    order.cutoff_text = this.sim.format_time(time);
  }

  // The cutoff an order falling now gets: the first one more than 60 minutes
  // away
  assign_cutoff(order, now) {
    order.promised_cutoff = assigned_cutoff(now, this.sim.yard.cutoffs);
    this.set_cutoff(order, order.promised_cutoff);
  }

  // An order that was not ready at its cutoff time loses the cutoff: it is a
  // late shipment and leaves in the next one
  mark_late(order, now) {
    order.late = true;
    this.set_cutoff(order, next_cutoff_after(now, this.sim.yard.cutoffs, 0));
  }

  // The person changed the cutoff hours: the orders not yet shipped take the
  // cutoff they get with the new hours
  reassign_cutoffs(now) {
    const { cutoffs } = this.sim.yard;
    this.orders.forEach((order) => {
      if (order.late) {
        this.set_cutoff(order, next_cutoff_after(now, cutoffs, 0));
        return;
      }
      order.promised_cutoff = assigned_cutoff(order.created_at, cutoffs);
      if (order.promised_cutoff <= now) this.mark_late(order, now);
      else this.set_cutoff(order, order.promised_cutoff);
    });
  }

  // ---------- Stock and lines ----------
  waiting_lines(sku_id) {
    return this.waiting_by_sku[sku_id];
  }

  // Stock of a SKU arrived: nothing to do here, the operators see it in their
  // next search
  on_stock_added() {}

  mark_progress(order, now) {
    order.last_progress_at = now;
  }

  // ---------- Picking operators ----------
  sync_pickers(now) {
    const wanted = this.sim.config.get("pickers_per_floor");
    // With many operators, checking the lists at every step is costly: they are
    // only checked if the number changed or if any of them is retiring
    if (
      wanted === this.wanted_pickers &&
      !this.pickers.some((list) => list.some((worker) => worker.retiring))
    ) return;
    this.wanted_pickers = wanted;
    for (let floor = 0; floor < ACTIVE.floors; floor += 1) {
      const list = this.pickers[floor];
      const active = list.filter((worker) => !worker.retiring);
      for (let index = active.length; index < wanted; index += 1) {
        this.add_picker(floor, list.length, now);
      }
      for (let index = active.length - 1; index >= wanted; index -= 1) {
        active[index].retiring = true;
      }
      this.pickers[floor] = list.filter((worker) =>
        !(worker.retiring && !worker.is_busy && worker.machine.state === "IDLE")
      );
    }
  }

  add_picker(floor, slot, now) {
    const { sim } = this;
    const picker = new Worker(sim.next_id("worker"), "picker", now);
    picker.floor = floor;
    const y = floor_y(floor) + ACTIVE.slab_thickness;
    picker.home = {
      x: ACTIVE.x0 + 1.2 + (slot % 3) * 1.1,
      y,
      z: ACTIVE.belt_z + PICKER_HOME_OFFSET_Z,
    };
    picker.teleport(picker.home.x, y, picker.home.z, 0);
    this.pickers[floor].push(picker);
  }

  // Each free picker takes the first line that has stock available on its floor
  assign_lines(now) {
    const { sim } = this;
    const queue = this.line_queue;
    if (queue.length === 0) return;
    // The lines with no stock on any floor move to waiting (and the
    // replenishment is requested from there)
    queue.forEach((line) => {
      if (
        line.machine.state === "PENDING" &&
        sim.storage.available(line.sku_id) <= 0
      ) {
        line.machine.go_to("WAITING_STOCK", now);
        line.waiting_since = now;
      }
    });
    for (let floor = 0; floor < ACTIVE.floors; floor += 1) {
      for (const picker of this.pickers[floor]) {
        if (picker.is_busy || picker.retiring || queue.length === 0) continue;
        const position = queue.findIndex((line) =>
          sim.storage.available_on_floor(line.sku_id, floor) > 0
        );
        if (position < 0) break;
        const line = queue.splice(position, 1)[0];
        this.queued_by_sku[line.sku_id] -= 1;
        this.unpicked_by_sku[line.sku_id] -= 1;
        this.start_pick(picker, line, now);
      }
    }
  }

  start_pick(picker, line, now) {
    const { sim } = this;
    const box = sim.storage.reserve_box(line.sku_id, picker.floor);
    if (line.machine.state === "WAITING_STOCK") line.waiting_since = null;
    line.box = box;
    box.line = line;
    box.order = line.order;
    const order = line.order;
    if (order.machine.state === "CREATED") order.machine.go_to("PICKING", now);
    this.mark_progress(order, now);
    picker.order = order;
    picker.current_line = line;
    picker.machine.go_to("WALKING_TO_SLOT", now);

    const belt = this.floor_belts[picker.floor];
    const belt_x = Math.min(ACTIVE.x1 - 1, Math.max(ACTIVE.x0 + 0.5, box.x));
    const belt_s = belt_x - ACTIVE.x0;
    const y = floor_y(picker.floor) + ACTIVE.slab_thickness;
    picker.start_script([
      {
        do: "drive",
        points: [{ x: box.x, y, z: box.aisle_z }],
        speed: WALK_SPEED,
      },
      { do: "call", fn: (time) => picker.machine.go_to("PICKING", time) },
      { do: "wait", seconds: PICK_SECONDS },
      {
        do: "call",
        fn: (time) => {
          sim.storage.remove_from_active(box);
          box.machine.go_to("PICKED", time);
          picker.carried = [box];
          picker.machine.go_to("PLACING_ON_BELT", time);
        },
      },
      {
        do: "drive",
        points: [{ x: belt_x, y, z: ACTIVE.belt_z + 0.8 }],
        speed: WALK_SPEED,
      },
      { do: "until", test: () => belt.has_space_at(belt_s, box.belt_length) },
      {
        do: "call",
        fn: (time) => {
          picker.carried = [];
          box.machine.go_to("ON_FLOOR_BELT", time);
          belt.try_insert(box, belt_s, time);
          line.machine.go_to("PICKED", time);
          this.mark_progress(order, time);
          picker.order = null;
          picker.current_line = null;
          picker.machine.go_to("IDLE", time);
        },
      },
      {
        do: "drive",
        points: [{ x: picker.home.x, y, z: picker.home.z }],
        speed: WALK_SPEED,
      },
    ]);
  }

  // ---------- From the floor belt to the main one ----------
  merge_into_main(belt, box, now) {
    if (!this.main.has_space_at(belt.entry_s, box.belt_length)) return false;
    box.machine.go_to("ON_MAIN_BELT", now);
    this.main.try_insert(box, belt.entry_s, now);
    return true;
  }

  // ---------- Consolidation walls ----------
  zone_gate(box, now) {
    const order = box.order;
    if (!order || order.slot) return "pass";
    const slot = this.find_free_slot();
    if (!slot) {
      this.saw_waiting_box = true;
      if (this.jam_started_at === null) {
        this.jam_started_at = now;
        this.jam_box = box;
      }
      return "hold";
    }
    slot.machine.go_to("ASSIGNED", now);
    slot.order = order;
    order.slot = slot;
    if (order.machine.state === "PICKING") {
      order.machine.go_to("CONSOLIDATING", now);
    }
    this.mark_progress(order, now);
    return "pass";
  }

  // The free slot of the nearest wall in the direction of the belt (the upper
  // rows first)
  find_free_slot() {
    for (const wall of this.walls) {
      if (!wall.enabled) continue;
      for (const slot of wall.slots) {
        if (slot.enabled && slot.machine.state === "FREE") return slot;
      }
    }
    return null;
  }

  row_gate(box, row) {
    const slot = box.order && box.order.slot;
    if (!slot || slot.wall.row !== row) return "pass";
    this.put_in_slot(box, slot, this.sim.now);
    return "take";
  }

  put_in_slot(box, slot, now) {
    const order = box.order;
    box.machine.go_to("IN_WALL_SLOT", now);
    box.container = slot;
    slot.boxes.push(box);
    box.line.machine.go_to("AT_WALL", now);
    this.mark_progress(order, now);
    // The boxes of a slot are stacked one beside the other
    const index = slot.boxes.length - 1;
    box.set_position(
      slot.position.x,
      slot.position.y + 0.3,
      slot.position.z + (index % 3 - 1) * 0.2,
      0,
    );
    if (slot.boxes.length === order.lines.length) {
      slot.machine.go_to("COMPLETE", now);
      order.machine.go_to("COMPLETE", now);
      this.sim.emit({ type: "order_complete", order });
    }
  }

  // Enables or closes walls and slots according to the sliders
  sync_walls() {
    const { config } = this.sim;
    const wall_count = config.get("wall_count");
    const slot_count = config.get("slots_per_wall");
    this.walls.forEach((wall, index) => {
      wall.enabled = index < wall_count;
      wall.slots.forEach((slot, slot_index) => {
        slot.enabled = wall.enabled && slot_index < slot_count;
      });
    });
  }

  // ---------- Cancelling an order ----------
  // Returns { ok, order, new_order }. An order that is already complete, packed
  // or dispatched cannot be cancelled.
  cancel_order(order_id, reprocess, now) {
    const { sim } = this;
    const order = this.orders.find((candidate) => candidate.id === order_id);
    if (!order || !order.is_cancellable) return { ok: false };
    const sku_ids = order.lines.map((line) => line.sku_id);
    this.pending = this.pending.filter((candidate) => candidate !== order);

    order.lines.forEach((line) => {
      // Lines still waiting for an operator or stock
      // A line that did not manage to reserve a box stops counting as pending
      if (!line.box) {
        const queued = this.line_queue.indexOf(line);
        if (queued >= 0) {
          this.line_queue.splice(queued, 1);
          this.queued_by_sku[line.sku_id] -= 1;
        }
        this.unpicked_by_sku[line.sku_id] -= 1;
      }
      const box = line.box;
      if (!box) return;
      const state = box.machine.state;
      if (state === "IN_ACTIVE" || state === "PICKED") {
        // An operator is going to pick it up or already carries it in the hand:
        // it drops what it was doing
        this.pickers.flat().forEach((picker) => {
          if (picker.current_line === line) {
            picker.abort_script();
            picker.carried = [];
            picker.order = null;
            picker.current_line = null;
            if (picker.machine.state !== "IDLE") {
              picker.machine.go_to("IDLE", now);
            }
          }
        });
        // Reserved but still in its place: the reservation is released; in the
        // hand: it goes back to the active area
        if (state === "IN_ACTIVE") sim.storage.unreserve_box(box);
        else this.return_box(box, now);
      } else if (state === "ON_FLOOR_BELT" || state === "ON_MAIN_BELT") {
        if (box.belt) box.belt.remove(box);
        this.return_box(box, now);
      } else if (state === "IN_WALL_SLOT") {
        const slot = box.container;
        if (slot) {
          slot.boxes = slot.boxes.filter((candidate) => candidate !== box);
        }
        this.return_box(box, now);
      }
      line.box = null;
    });

    // Its slot is freed, and the box that was waiting on the belt takes it
    const slot = order.slot;
    if (slot) {
      slot.order = null;
      slot.boxes = [];
      slot.machine.go_to("FREE", now);
      order.slot = null;
    }
    order.machine.go_to("CANCELLED", now);
    sim.counters.orders_cancelled += 1;
    sim.emit({ type: "order_cancelled", order });

    let new_order = null;
    if (reprocess) {
      new_order = this.create_order(now, sku_ids, order.id);
      // It is the same customer: the reprocessed order goes to the same
      // destination
      if (new_order) new_order.destination = order.destination;
    }
    this.remove_order(order);
    sim.finished_orders.push(order);
    return { ok: true, order, new_order };
  }

  // A box leaves the order: it disappears with a flash and goes back to the
  // stock of the active area
  return_box(box, now) {
    const { sim } = this;
    sim.effects.push({
      type: "flash",
      x: box.x,
      y: box.y,
      z: box.z,
      born: now,
    });
    sim.storage.add_to_active(box, now, box.home_floor, true);
  }

  // ---------- One step ----------
  step(now, dt) {
    this.sync_pickers(now);
    this.sync_walls();
    this.release_orders(now);
    this.assign_lines(now);
    this.pickers.flat().forEach((picker) => picker.update(dt, now));
  }

  // The belts move after everyone has decided; the floor ones take turns to
  // enter the main one
  update_belts(dt, now) {
    this.saw_waiting_box = false;
    this.main.update(dt, now);
    const count = this.floor_belts.length;
    for (let offset = 0; offset < count; offset += 1) {
      this.floor_belts[(this.merge_start + offset) % count].update(dt, now);
    }
    this.merge_start = (this.merge_start + 1) % count;
    if (!this.saw_waiting_box) {
      this.jam_started_at = null;
      this.jam_box = null;
    }
  }

  get wall_jam_active() {
    return this.jam_started_at !== null &&
      this.sim.now - this.jam_started_at >= WALL_JAM_SECONDS;
  }
}
