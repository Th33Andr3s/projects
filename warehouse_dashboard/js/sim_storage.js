// Storage: the reserve (pallet racks), the active area (the merchandise of each
// product on each floor of the multilevel), the two fleets of forklifts that
// work here (stock to reserve and reserve to active), the elevator that lifts
// the totes and the replenishment, which brings pallets from the reserve when
// the active area of a product runs short. (The dock-to-stock forklifts are in
// sim_dock_fleet.js.)
//
// The flow of the merchandise is always the same: stock -> reserve -> active.
// Only what comes out of a reserve pallet, taken apart into totes next to the
// elevator, reaches the active area. Each fleet does only one thing: the
// stock-to-reserve ones store pallets in the racks, and the reserve-to-active
// ones bring a pallet to the foot of the multilevel. A rack aisle is used by
// one forklift at a time.

import { FLOOR_COUNT, TOTE_CAPACITY } from "./config.js";
import { SKUS } from "./catalog.js";
import { ActiveShelf, Elevator, Forklift, Tote } from "./entities.js";
import {
  build_segments,
  segment_capacity,
  slot_position,
  visible_slots,
} from "./active_layout.js";
import {
  BELT_HEIGHT,
  CROSS_LANE_Z,
  ELEVATOR,
  ELEVATOR_DOOR,
  floor_y,
  FRONT_LANE_Z,
  GARAGE_LANE_Z,
  PALLET_SPOTS,
  PARK_SPOTS_REPLEN,
  PARK_SPOTS_STOCK,
  REPLEN_LANE_X,
  reserve_positions,
  TRUNK_X,
  UNLOAD_POINT,
} from "./layout.js";

const ELEVATOR_SPEED = 4;
const ELEVATOR_LOAD_SECONDS = 1.2;
const ELEVATOR_BOX_SECONDS = 0.5;
const UNPACK_INTERVAL_SECONDS = 3;
const LIFT_SECONDS = 1.2;
const TURN_SECONDS = 0.9;
const INSERT_DISTANCE = 1.2;
// The forklifts with the bottom row of the building strip: they stop at this
// distance from the spot, facing it
const PICKUP_DISTANCE = 1.75;
// The unpacking table next to the elevator is a single one: of the
// reserve-to-active forklifts, one unloads and another waits its turn. More on
// their way at the same time would only queue at the same point of the aisle.
const MAX_REPLEN_IN_FLIGHT = 2;
// A return (a cancelled order) can exceed a little what fits in a run; this way
// no box is lost
const OVERFLOW_FACTOR = 1.25;
const OVERFLOW_EXTRA = 2;

export class StorageSystem {
  constructor(sim) {
    this.sim = sim;

    this.positions = reserve_positions();
    // Which pallet occupies each location of the reserve, and which ones are
    // reserved by a forklift
    this.reserve_slots = this.positions.map(() => null);
    this.reserve_claims = this.positions.map(() => false);
    this.reserve_pallets = [];
    // The reserve pallets of each product, from the oldest to the newest
    this.reserve_by_sku = Array.from({ length: SKUS.length }, () => []);
    // From which location to look for a free place: this way the whole reserve
    // is not walked each time
    this.free_hint = 0;

    // The runs of the active area: one per product and floor, with the boxes it
    // has stored
    this.segments = build_segments(sim.allocation).map((segment) => {
      segment.boxes = [];
      segment.reserved = 0;
      segment.inbound = 0;
      const position = slot_position(segment, 0);
      segment.shelf = new ActiveShelf(segment, {
        x: position.x,
        y: position.y,
        z: position.z,
      });
      return segment;
    });
    this.segments_by_sku = Array.from({ length: SKUS.length }, () => []);
    // One run per floor and product, in a table (it is looked up very many
    // times per step)
    this.segment_grid = Array.from(
      { length: FLOOR_COUNT },
      () => Array(SKUS.length).fill(null),
    );
    this.segments.forEach((segment) => {
      this.segments_by_sku[segment.sku_id].push(segment);
      this.segment_grid[segment.floor][segment.sku_id] = segment;
    });
    // Boxes of each product on their way to the active area (on a pallet coming
    // from the replenishment or already in totes)
    this.inbound = Array(SKUS.length).fill(0);
    this.replen_pending = Array(SKUS.length).fill(false);
    // A product enters "replenishment" when it drops below the threshold and
    // stays in it until it reaches the target
    this.replen_mode = Array(SKUS.length).fill(false);

    // The two fleets: each with its quantity (a parameter), its row of spots in
    // the workshop and the task it gets
    this.groups = {
      stock: {
        fleet: "stock",
        forklifts: [],
        spots: PARK_SPOTS_STOCK,
        park_slots: PARK_SPOTS_STOCK.map(() => null),
        count_key: "forklift_count",
        max_in_flight: Infinity,
      },
      replen: {
        fleet: "replen",
        forklifts: [],
        spots: PARK_SPOTS_REPLEN,
        park_slots: PARK_SPOTS_REPLEN.map(() => null),
        count_key: "replen_forklift_count",
        max_in_flight: MAX_REPLEN_IN_FLIGHT,
      },
    };
    this.aisle_locks = new Map();
    this.unpack_jobs = [];

    this.elevator = new Elevator(ELEVATOR, 0);
    this.elevator_box_timer = 0;
    // The tote waiting at the door of the elevator (one at a time) and who has
    // the replenishment aisle busy
    this.door_tote = null;
    this.replen_lane_busy = false;
  }

  // The two fleets together
  get forklifts() {
    return [...this.groups.stock.forklifts, ...this.groups.replen.forklifts];
  }

  // ---------- Active area ----------
  active_capacity() {
    return this.sim.config.get("active_capacity");
  }

  capacity_of(segment) {
    return segment_capacity(segment, this.active_capacity());
  }

  segment_of(floor, sku_id) {
    return this.segment_grid[floor][sku_id];
  }

  // What fits of a product in the whole active area
  sku_capacity(sku_id) {
    return this.segments_by_sku[sku_id].reduce(
      (sum, segment) => sum + this.capacity_of(segment),
      0,
    );
  }

  active_count(sku_id) {
    return this.segments_by_sku[sku_id].reduce(
      (sum, segment) => sum + segment.boxes.length,
      0,
    );
  }

  // Boxes of the product that can be assigned to an order: those in the active
  // area without the ones already reserved
  available(sku_id) {
    return this.segments_by_sku[sku_id].reduce(
      (sum, segment) => sum + segment.boxes.length - segment.reserved,
      0,
    );
  }

  available_on_floor(sku_id, floor) {
    const segment = this.segment_of(floor, sku_id);
    return segment ? segment.boxes.length - segment.reserved : 0;
  }

  // How many more boxes of this product fit in the active area, counting those
  // on their way
  active_room(sku_id) {
    return Math.max(
      0,
      this.sku_capacity(sku_id) - this.active_count(sku_id) -
        this.inbound[sku_id],
    );
  }

  floor_count(floor) {
    return this.segments.reduce(
      (
        sum,
        segment,
      ) => (segment.floor === floor ? sum + segment.boxes.length : sum),
      0,
    );
  }

  active_total() {
    return this.segments.reduce(
      (sum, segment) => sum + segment.boxes.length,
      0,
    );
  }

  // What is left free in a run for the totes that keep arriving
  segment_room(segment) {
    return this.capacity_of(segment) - segment.boxes.length - segment.inbound;
  }

  segment_limit(segment) {
    return Math.ceil(this.capacity_of(segment) * OVERFLOW_FACTOR) +
      OVERFLOW_EXTRA;
  }

  // The run of the product with the most free room (the floor the next tote
  // should go to)
  roomiest_segment(sku_id) {
    let best = null;
    let best_room = -Infinity;
    for (const segment of this.segments_by_sku[sku_id]) {
      const room = this.segment_room(segment);
      if (room > best_room) {
        best = segment;
        best_room = room;
      }
    }
    return best;
  }

  // A box enters the active area, in the given run. Returns false if the run
  // already reached its cap.
  add_to_segment(box, segment, now, teleport = true) {
    if (!segment || segment.boxes.length >= this.segment_limit(segment)) {
      return false;
    }
    segment.boxes.push(box);
    box.segment = segment;
    box.container = null;
    box.order = null;
    box.line = null;
    box.reserved = false;
    box.machine.go_to("IN_ACTIVE", now);
    const position = this.top_position(segment, box);
    if (teleport) box.teleport(position.x, position.y, position.z, 0);
    else box.set_position(position.x, position.y, position.z, 0);
    this.sim.orders.on_stock_added(box.sku_id);
    return true;
  }

  // A box that returns to the active area (a cancelled order): to the floor it
  // left from if there is room, and if not, to the one with the most
  add_to_active(box, now, preferred_floor = null, teleport = true) {
    const preferred = preferred_floor === null
      ? null
      : this.segment_of(preferred_floor, box.sku_id);
    if (preferred && this.add_to_segment(box, preferred, now, teleport)) {
      return true;
    }
    const candidates = [...this.segments_by_sku[box.sku_id]].sort((
      first,
      second,
    ) => this.segment_room(second) - this.segment_room(first));
    return candidates.some((segment) =>
      this.add_to_segment(box, segment, now, teleport)
    );
  }

  // Where the last filled slot of a run is seen: the next box is picked from
  // there
  top_position(segment, box) {
    const capacity = this.capacity_of(segment);
    const slot = Math.max(
      0,
      visible_slots(segment, segment.boxes.length, capacity) - 1,
    );
    const position = slot_position(segment, slot);
    return { ...position, y: position.y + box.size[1] / 2 };
  }

  remove_from_active(box) {
    const segment = box.segment;
    if (!segment) return;
    const index = segment.boxes.lastIndexOf(box);
    if (index >= 0) {
      segment.boxes.splice(index, 1);
      if (box.reserved) segment.reserved -= 1;
    }
    box.segment = null;
    box.reserved = false;
  }

  // Reserves a box of the product on a floor for an order line (the uppermost
  // one that is not reserved)
  reserve_box(sku_id, floor) {
    const segment = this.segment_of(floor, sku_id);
    if (!segment) return null;
    for (let index = segment.boxes.length - 1; index >= 0; index -= 1) {
      const box = segment.boxes[index];
      if (box.reserved) continue;
      box.reserved = true;
      box.home_floor = segment.floor;
      segment.reserved += 1;
      // It is placed where the slot it is picked from is, so that the operator
      // walks up to it
      const position = this.top_position(segment, box);
      box.teleport(position.x, position.y, position.z, 0);
      box.aisle_z = position.aisle_z;
      return box;
    }
    return null;
  }

  unreserve_box(box) {
    if (!box.reserved) return;
    box.reserved = false;
    if (box.segment) box.segment.reserved -= 1;
  }

  // ---------- Reserve ----------
  reserve_used() {
    return this.reserve_pallets.length;
  }

  // How many pallets fit: the capacity (in boxes) divided by the size of the
  // pallet, without exceeding the locations the racks have
  reserve_pallet_capacity() {
    const { config } = this.sim;
    return Math.min(
      this.positions.length,
      Math.floor(config.get("reserve_capacity") / config.get("pallet_size")),
    );
  }

  find_free_reserve_index() {
    const capacity = this.reserve_pallet_capacity();
    for (let index = this.free_hint; index < capacity; index += 1) {
      if (!this.reserve_slots[index] && !this.reserve_claims[index]) {
        this.free_hint = index;
        return index;
      }
    }
    this.free_hint = Math.max(this.free_hint, capacity);
    return -1;
  }

  // A pallet is stored in its location
  store_pallet(pallet, index, now) {
    const position = this.positions[index];
    this.reserve_slots[index] = pallet;
    this.reserve_claims[index] = false;
    pallet.reserve_index = index;
    pallet.machine.go_to("IN_RESERVE", now);
    pallet.claimed = false;
    pallet.teleport(position.x, position.y + 0.07, position.z, 0);
    pallet.boxes.forEach((box) => box.machine.go_to("IN_RESERVE", now));
    this.reserve_pallets.push(pallet);
    this.reserve_by_sku[pallet.sku_id].push(pallet);
  }

  // A forklift takes a pallet out of its location: it is left free
  release_reserve_pallet(pallet) {
    this.reserve_slots[pallet.reserve_index] = null;
    this.free_hint = Math.min(this.free_hint, pallet.reserve_index);
    this.reserve_pallets = this.reserve_pallets.filter((candidate) =>
      candidate !== pallet
    );
    this.reserve_by_sku[pallet.sku_id] = this.reserve_by_sku[pallet.sku_id]
      .filter((candidate) => candidate !== pallet);
    pallet.reserve_index = -1;
  }

  oldest_reserve_pallet(sku_id) {
    return this.reserve_by_sku[sku_id].find((pallet) => !pallet.claimed) ||
      null;
  }

  reserve_boxes(sku_id) {
    return this.reserve_by_sku[sku_id].reduce(
      (total, pallet) => total + pallet.boxes.length,
      0,
    );
  }

  // ---------- Totes toward the elevator ----------
  // A tote is left at the door of the elevator (it is born there when a
  // replenishment pallet is taken apart)
  place_at_door(tote, now) {
    if (this.door_tote) {
      throw new Error("La puerta del elevador ya tiene una cubeta");
    }
    this.door_tote = tote;
    tote.machine.go_to("AT_DOOR", now);
    tote.teleport(ELEVATOR_DOOR.x, 0.2, ELEVATOR_DOOR.z, 0);
  }

  // The elevator, when it is free, takes the tote from the door
  elevator_take_from_door(now) {
    const elevator = this.elevator;
    const tote = this.door_tote;
    if (!tote || elevator.machine.state !== "IDLE") return;
    this.door_tote = null;
    elevator.tote = tote;
    elevator.target_floor = tote.floor;
    elevator.machine.go_to("LOADING", now);
    elevator.timer = ELEVATOR_LOAD_SECONDS;
    tote.machine.go_to("IN_ELEVATOR", now);
  }

  step_elevator(now, dt) {
    const elevator = this.elevator;
    const state = elevator.machine.state;
    elevator.prev_y = elevator.y;
    if (state === "IDLE") {
      this.elevator_take_from_door(now);
      return;
    }
    const tote = elevator.tote;
    if (state === "LOADING") {
      elevator.timer -= dt;
      if (elevator.timer <= 0) elevator.machine.go_to("RISING", now);
    } else if (state === "RISING") {
      const goal = floor_y(elevator.target_floor) + BELT_HEIGHT;
      elevator.y = Math.min(goal, elevator.y + ELEVATOR_SPEED * dt);
      if (elevator.y >= goal) {
        elevator.machine.go_to("UNLOADING", now);
        tote.machine.go_to("AT_FLOOR", now);
        this.elevator_box_timer = 0;
      }
    } else if (state === "UNLOADING") {
      this.elevator_box_timer -= dt;
      if (this.elevator_box_timer <= 0 && tote.boxes.length > 0) {
        const box = tote.boxes[0];
        if (this.add_to_segment(box, tote.segment, now)) {
          tote.boxes.shift();
          this.inbound[box.sku_id] -= 1;
          tote.segment.inbound -= 1;
          this.elevator_box_timer = ELEVATOR_BOX_SECONDS;
        }
      }
      if (tote.boxes.length === 0 && this.elevator_box_timer <= 0) {
        tote.machine.go_to("EMPTY", now);
        this.sim.totes = this.sim.totes.filter((candidate) =>
          candidate !== tote
        );
        elevator.tote = null;
        elevator.machine.go_to("DESCENDING", now);
      }
    } else if (state === "DESCENDING") {
      elevator.y = Math.max(BELT_HEIGHT, elevator.y - ELEVATOR_SPEED * dt);
      if (elevator.y <= BELT_HEIGHT) elevator.machine.go_to("IDLE", now);
    }
    if (elevator.tote) {
      elevator.tote.set_position(elevator.x, elevator.y + 0.2, elevator.z, 0);
    }
  }

  // ---------- Taking a replenishment pallet apart into totes ----------
  // Each tote goes to the floor where the product has the most free room; a
  // pallet can be split among several floors.
  step_unpack(now) {
    for (const job of [...this.unpack_jobs]) {
      if (now < job.next_at) continue;
      // The new tote needs the door of the elevator to be free
      if (this.door_tote) continue;
      const pallet = job.pallet;
      const segment = this.roomiest_segment(pallet.sku_id);
      if (!segment) continue;
      // If no floor has room (the layout or the capacity was changed in the
      // meantime) the tote leaves anyway and fills what it can
      const room = Math.max(1, this.segment_room(segment));
      const count = Math.min(TOTE_CAPACITY, pallet.boxes.length, room);
      const tote = new Tote(this.sim.next_id("tote"), "in", now);
      tote.floor = segment.floor;
      tote.segment = segment;
      for (let index = 0; index < count; index += 1) {
        const box = pallet.boxes.shift();
        box.machine.go_to("IN_TOTE", now);
        box.container = tote;
        tote.boxes.push(box);
      }
      segment.inbound += count;
      this.sim.totes.push(tote);
      this.place_at_door(tote, now);
      job.next_at = now + UNPACK_INTERVAL_SECONDS;
      if (pallet.boxes.length === 0) {
        pallet.machine.go_to("UNPACKED", now);
        this.sim.pallets = this.sim.pallets.filter((candidate) =>
          candidate !== pallet
        );
        this.unpack_jobs = this.unpack_jobs.filter((candidate) =>
          candidate !== job
        );
        this.replen_pending[pallet.sku_id] = false;
      }
    }
  }

  // ---------- Forklift fleets ----------
  sync_forklift_count(now, group) {
    const wanted = this.sim.config.get(group.count_key);
    const active = group.forklifts.filter((forklift) => !forklift.retiring);
    for (let index = active.length; index < wanted; index += 1) {
      this.add_forklift(now, group);
    }
    // If there are too many, the free ones retire as soon as they are in the
    // workshop
    let surplus = active.length - wanted;
    for (let index = active.length - 1; index >= 0 && surplus > 0; index -= 1) {
      active[index].retiring = true;
      surplus -= 1;
    }
  }

  add_forklift(now, group) {
    const forklift = new Forklift(
      this.sim.next_id("forklift"),
      now,
      group.fleet,
    );
    const slot = group.park_slots.findIndex((occupant) => occupant === null);
    forklift.park_index = slot;
    if (slot >= 0) group.park_slots[slot] = forklift;
    const spot = group.spots[Math.max(0, slot)];
    forklift.teleport(spot.x, 0, spot.z, -Math.PI / 2);
    forklift.on_idle = () => this.on_forklift_idle(forklift);
    group.forklifts.push(forklift);
  }

  on_forklift_idle(forklift) {
    if (forklift.machine.state !== "IDLE") {
      if (forklift.machine.state === "CARRYING") {
        forklift.machine.go_to("UNLOADING", this.sim.now);
      }
      if (forklift.machine.state === "UNLOADING") {
        forklift.machine.go_to("RETURNING", this.sim.now);
      }
      if (
        forklift.machine.state === "RETURNING" ||
        forklift.machine.state === "GOING_TO_PICKUP"
      ) forklift.machine.go_to("IDLE", this.sim.now);
    }
    forklift.task = null;
  }

  // Is it at its spot in the workshop?
  in_garage(forklift) {
    return forklift.z >= GARAGE_LANE_Z + 1;
  }

  // An aisle is used by one forklift at a time
  aisle_free(aisle_z) {
    return !this.aisle_locks.has(aisle_z);
  }

  lock_aisle(aisle_z, forklift) {
    this.aisle_locks.set(aisle_z, forklift);
  }

  unlock_aisle(aisle_z, forklift) {
    if (this.aisle_locks.get(aisle_z) === forklift) {
      this.aisle_locks.delete(aisle_z);
    }
  }

  // The tasks of the stock-to-reserve forklifts: storing the pallets that are
  // already ready in the building strip
  store_tasks() {
    return this.sim.receiving.ready_pallets().map((pallet) => ({
      type: "store",
      pallet,
    }));
  }

  // The tasks of the reserve-to-active forklifts: bringing a pallet of a
  // product whose active area ran short. A product enters replenishment when it
  // drops below the threshold (a percentage of what fits in its active area)
  // and stays in it until it reaches the target: this way the active area stays
  // full, but not to the brim, with all its products. If an order waits for a
  // product the active area does not have, that product goes first.
  replen_tasks() {
    const { sim } = this;
    const threshold = sim.config.get("replenish_threshold") / 100;
    const target = sim.config.get("replenish_target") / 100;
    const urgent = [];
    const normal = [];
    for (let sku = 0; sku < SKUS.length; sku += 1) {
      if (this.replen_pending[sku]) continue;
      const capacity = this.sku_capacity(sku);
      if (capacity <= 0) continue;
      const stock = this.active_count(sku) + this.inbound[sku];
      if (stock <= threshold * capacity) this.replen_mode[sku] = true;
      else if (stock >= target * capacity) this.replen_mode[sku] = false;
      const waiting = sim.orders.waiting_lines(sku) > 0 &&
        this.available(sku) <= 0;
      if (!waiting && !this.replen_mode[sku]) continue;
      const pallet = this.oldest_reserve_pallet(sku);
      if (!pallet || stock + pallet.boxes.length > capacity) continue;
      (waiting ? urgent : normal).push({
        type: "replen",
        sku,
        pallet,
        waiting,
      });
    }
    return [...urgent, ...normal];
  }

  assign_tasks(now) {
    this.assign_group_tasks(now, this.groups.stock, () => this.store_tasks());
    this.assign_group_tasks(now, this.groups.replen, () => this.replen_tasks());
  }

  assign_group_tasks(now, group, collect) {
    // A forklift going back to the workshop can take a new task on the way
    const idle = group.forklifts.filter((forklift) =>
      forklift.machine.state === "IDLE" &&
      (!forklift.is_busy || forklift.parking) && !forklift.retiring &&
      !forklift.wants_maintenance
    );
    let room = group.max_in_flight -
      group.forklifts.filter((forklift) => forklift.task).length;
    if (idle.length === 0 || room <= 0) return;
    const tasks = collect();
    for (const forklift of idle) {
      if (room <= 0) break;
      const task = tasks.find((candidate) =>
        !candidate.taken && this.can_start(candidate)
      );
      if (!task) break;
      room -= 1;
      task.taken = true;
      this.start_task(forklift, task, now);
    }
  }

  can_start(task) {
    if (task.type === "store") return this.find_free_reserve_index() >= 0;
    return true;
  }

  start_task(forklift, task, now) {
    const { sim } = this;
    if (forklift.parking) {
      forklift.abort_script();
      forklift.parking = false;
    }
    // Its workshop spot is free (if it was already heading to it, it continues
    // from where it was)
    this.free_park_slot(forklift);
    if (task.type === "store") {
      task.pallet.claimed = true;
      task.index = this.find_free_reserve_index();
      this.reserve_claims[task.index] = true;
      task.description = `Guardar pallet ${task.pallet.id} (${
        sim.sku_label(task.pallet.sku_id)
      }) en la reserva`;
      forklift.task = task;
      forklift.start_script(this.store_script(forklift, task));
    } else {
      task.pallet.claimed = true;
      this.replen_pending[task.sku] = true;
      this.inbound[task.sku] += task.pallet.boxes.length;
      task.description = `Reabastecer ${
        sim.sku_label(task.sku)
      } con el pallet ${task.pallet.id}`;
      forklift.task = task;
      forklift.start_script(this.replen_script(forklift, task));
    }
    forklift.machine.go_to("GOING_TO_PICKUP", now);
  }

  // The path to the trunk from wherever the forklift is (the workshop spot, the
  // workshop lane, the front of the building strip, the elevator aisle, the
  // cross lane or a rack aisle) and along it to the height `target_z`. Straight
  // segments are always followed and the trunk is entered through the lane of
  // its direction.
  to_trunk_steps(forklift, target_z) {
    const steps = [];
    let x = forklift.x;
    let z = forklift.z;
    const near = (value, goal, tolerance) =>
      Math.abs(value - goal) <= tolerance;
    if (z >= GARAGE_LANE_Z + 1) {
      // At its workshop spot: it goes out to the workshop lane
      steps.push({ do: "drive", points: [{ x, z: GARAGE_LANE_Z }] });
      z = GARAGE_LANE_Z;
    }
    if (near(z, GARAGE_LANE_Z, 0.8) && !near(x, TRUNK_X, 1)) {
      steps.push({
        do: "drive",
        points: [{ x: TRUNK_X - 0.3, z: GARAGE_LANE_Z }],
      });
      x = TRUNK_X - 0.3;
      z = GARAGE_LANE_Z;
    } else if (
      z > FRONT_LANE_Z + 0.8 && z < GARAGE_LANE_Z - 0.8 && !near(x, TRUNK_X, 1)
    ) {
      // In front of a spot of the building strip: it goes back to the front
      // lane
      steps.push({ do: "drive", points: [{ x, z: FRONT_LANE_Z }] });
      z = FRONT_LANE_Z;
    }
    if (near(z, FRONT_LANE_Z, 0.8) && !near(x, TRUNK_X, 1)) {
      steps.push({
        do: "drive",
        points: [{ x: TRUNK_X - 0.3, z: FRONT_LANE_Z }],
      });
      x = TRUNK_X - 0.3;
      z = FRONT_LANE_Z;
    } else if (
      x > TRUNK_X + 3 && z < FRONT_LANE_Z - 0.8 && near(x, REPLEN_LANE_X, 1)
    ) {
      // In the elevator aisle: it goes down to the front lane and on to the
      // trunk
      steps.push({
        do: "drive",
        points: [{ x, z: FRONT_LANE_Z }, { x: TRUNK_X - 0.3, z: FRONT_LANE_Z }],
      });
      x = TRUNK_X - 0.3;
      z = FRONT_LANE_Z;
    } else if (!near(x, TRUNK_X, 1)) {
      // In the cross lane or in a rack aisle: it goes out toward the trunk at
      // the same height
      steps.push({
        do: "drive",
        points: [{ x: target_z >= z ? TRUNK_X + 0.3 : TRUNK_X - 0.3, z }],
      });
      x = TRUNK_X;
    }
    const lane = target_z >= z ? TRUNK_X + 0.3 : TRUNK_X - 0.3;
    steps.push({
      do: "drive",
      points: [{ x: lane, z }, { x: lane, z: target_z }],
    });
    return steps;
  }

  // The group (fleet) a forklift belongs to
  group_of(forklift) {
    return this.groups[forklift.fleet];
  }

  free_park_slot(forklift) {
    const group = this.group_of(forklift);
    if (
      forklift.park_index >= 0 &&
      group.park_slots[forklift.park_index] === forklift
    ) group.park_slots[forklift.park_index] = null;
    forklift.park_index = -1;
  }

  // Entering an aisle, putting or taking a pallet from its location and leaving
  // in reverse
  aisle_steps(forklift, position, pallet_action) {
    const aisle_z = position.aisle_z;
    const faces_positive = position.z > aisle_z;
    const rack_yaw = faces_positive ? -Math.PI / 2 : Math.PI / 2;
    const level_height = position.y + 0.15;
    const direction = faces_positive ? 1 : -1;
    return [
      { do: "until", test: () => this.aisle_free(aisle_z) },
      { do: "call", fn: () => this.lock_aisle(aisle_z, forklift) },
      { do: "drive", points: [{ x: position.x, z: aisle_z }] },
      { do: "turn", yaw: rack_yaw, seconds: TURN_SECONDS },
      {
        do: "lift",
        to: level_height - (pallet_action.takes ? 0.15 : 0),
        seconds: LIFT_SECONDS,
      },
      {
        do: "drive",
        points: [{ x: position.x, z: aisle_z + direction * INSERT_DISTANCE }],
        speed: 0.8,
      },
      ...pallet_action.steps,
      {
        do: "drive",
        points: [{ x: position.x, z: aisle_z }],
        reverse: true,
        speed: 0.8,
      },
      { do: "lift", to: 0.15, seconds: LIFT_SECONDS },
      { do: "turn", yaw: 0, seconds: TURN_SECONDS },
      {
        do: "drive",
        points: [{ x: TRUNK_X + 0.3, z: aisle_z }],
        reverse: true,
      },
      { do: "call", fn: () => this.unlock_aisle(aisle_z, forklift) },
    ];
  }

  // Picks up something from the spot of the building strip: it comes along the
  // front lane, goes down until it is in front of the spot and goes back up in
  // reverse with the load
  armado_pickup_steps(_forklift, spot, pickup_action) {
    return [
      { do: "drive", points: [{ x: spot.x, z: FRONT_LANE_Z }] },
      {
        do: "drive",
        points: [{ x: spot.x, z: spot.z - PICKUP_DISTANCE }],
        speed: 1.5,
      },
      { do: "lift", to: 0.2, seconds: 1.0 },
      { do: "call", fn: pickup_action },
      { do: "drive", points: [{ x: spot.x, z: FRONT_LANE_Z }], reverse: true },
    ];
  }

  store_script(forklift, task) {
    const { sim } = this;
    const pallet = task.pallet;
    const spot = PALLET_SPOTS[pallet.spot_index];
    const position = this.positions[task.index];
    return [
      // To the front lane along the trunk, up to the height of the front of the
      // building strip
      ...this.to_trunk_steps(forklift, FRONT_LANE_Z),
      ...this.armado_pickup_steps(forklift, spot, (time) => {
        pallet.machine.go_to("CARRIED", time);
        sim.receiving.release_pallet_spot(pallet);
        forklift.carried = [pallet];
        forklift.machine.go_to("CARRYING", time);
      }),
      { do: "drive", points: [{ x: TRUNK_X - 0.3, z: FRONT_LANE_Z }] },
      { do: "drive", points: [{ x: TRUNK_X - 0.3, z: position.aisle_z }] },
      ...this.aisle_steps(forklift, position, {
        takes: false,
        steps: [
          {
            do: "call",
            fn: (time) => {
              forklift.machine.go_to("UNLOADING", time);
              forklift.carried = [];
              this.store_pallet(pallet, task.index, time);
            },
          },
        ],
      }),
      { do: "call", fn: (time) => forklift.machine.go_to("RETURNING", time) },
    ];
  }

  replen_script(forklift, task) {
    const { sim } = this;
    const pallet = task.pallet;
    const position = this.positions[pallet.reserve_index];
    return [
      ...this.to_trunk_steps(forklift, position.aisle_z),
      ...this.aisle_steps(forklift, position, {
        takes: true,
        steps: [
          { do: "lift", to: position.y + 0.3, seconds: 0.8 },
          {
            do: "call",
            fn: (time) => {
              pallet.machine.go_to("CARRIED_TO_REPLENISH", time);
              this.release_reserve_pallet(pallet);
              forklift.carried = [pallet];
              forklift.machine.go_to("CARRYING", time);
            },
          },
        ],
      }),
      // From the trunk to the cross lane and along the replenishment aisle to
      // the unpacking table next to the elevator
      { do: "drive", points: [{ x: TRUNK_X + 0.3, z: CROSS_LANE_Z }] },
      { do: "drive", points: [{ x: REPLEN_LANE_X, z: CROSS_LANE_Z }] },
      {
        do: "until",
        test: () => this.unpack_jobs.length === 0 && !this.replen_lane_busy,
      },
      { do: "call", fn: () => (this.replen_lane_busy = true) },
      {
        do: "drive",
        points: [{ x: REPLEN_LANE_X, z: UNLOAD_POINT.z + PICKUP_DISTANCE }],
        speed: 1.0,
      },
      {
        do: "call",
        fn: (time) => {
          forklift.machine.go_to("UNLOADING", time);
          forklift.carried = [];
          pallet.set_position(UNLOAD_POINT.x, 0.1, UNLOAD_POINT.z, 0);
          this.unpack_jobs.push({ pallet, next_at: time + 2 });
          sim.emit({ type: "replenish_started", sku: task.sku });
        },
      },
      { do: "lift", to: 0, seconds: 0.8 },
      {
        do: "drive",
        points: [{ x: REPLEN_LANE_X, z: CROSS_LANE_Z }],
        reverse: true,
        speed: 1.0,
      },
      { do: "call", fn: () => (this.replen_lane_busy = false) },
      { do: "drive", points: [{ x: TRUNK_X + 0.3, z: CROSS_LANE_Z }] },
      { do: "call", fn: (time) => forklift.machine.go_to("RETURNING", time) },
    ];
  }

  // With no tasks, the forklift goes back to its workshop spot: along the trunk
  // to the workshop lane and along it to its spot
  send_to_park(forklift) {
    const group = this.group_of(forklift);
    const slot = group.park_slots.findIndex((occupant) => occupant === null);
    if (slot < 0) return;
    group.park_slots[slot] = forklift;
    forklift.park_index = slot;
    const spot = group.spots[slot];
    forklift.parking = true;
    forklift.start_script([
      ...this.to_trunk_steps(forklift, GARAGE_LANE_Z),
      { do: "drive", points: [{ x: spot.x, z: GARAGE_LANE_Z }] },
      { do: "drive", points: [{ x: spot.x, z: spot.z }] },
      { do: "turn", yaw: -Math.PI / 2, seconds: 1.0 },
      { do: "call", fn: () => (forklift.parking = false) },
    ]);
  }

  // ---------- One step ----------
  step(now, dt) {
    Object.values(this.groups).forEach((group) =>
      this.sync_forklift_count(now, group)
    );
    this.assign_tasks(now);
    Object.values(this.groups).forEach((group) => {
      group.forklifts.forEach((forklift) => {
        forklift.update(dt, now);
        // The wheels turn with how far it advances
        if (forklift.moved_this_step) {
          forklift.wheel_angle += (Math.hypot(
            forklift.x - forklift.prev_x,
            forklift.z - forklift.prev_z,
          ) / 0.3) * (forklift.is_reversing ? -1 : 1);
        }
      });
      group.forklifts.forEach((forklift) =>
        this.settle_forklift(forklift, now)
      );
      group.forklifts = group.forklifts.filter((forklift) => {
        if (
          forklift.retiring && forklift.machine.state === "IDLE" &&
          this.in_garage(forklift) && !forklift.is_busy
        ) {
          this.free_park_slot(forklift);
          return false;
        }
        return true;
      });
    });
    this.step_unpack(now);
    this.step_elevator(now, dt);
  }

  // What a forklift that has nothing underway does: maintenance, going back to
  // the workshop or staying free
  settle_forklift(forklift, now) {
    if (forklift.is_busy) return;
    const state = forklift.machine.state;
    if (state === "MAINTENANCE") return;
    if (forklift.wants_maintenance && state === "IDLE") {
      forklift.machine.go_to("MAINTENANCE", now);
      this.send_to_park(forklift);
      return;
    }
    if (state === "IDLE" && !this.in_garage(forklift) && !forklift.task) {
      this.send_to_park(forklift);
    }
  }
}
