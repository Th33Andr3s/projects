// Receiving: the scheduled trucks go out onto the road, wait at the barrier,
// enter, go to a free dock or park in order until one frees up, back in and
// unload the boxes along the rail onto an unloading pallet that a forklift
// takes to the stock warehouse. From there, each box goes onto a pallet of its
// SKU, which goes to the reserve; the reserve supplies the active area (see
// sim_storage.js). It is the only place where new boxes enter the warehouse.
//
// Who goes first to a free dock: the trucks of the category with the highest
// priority and, among equals, the one that arrived first. A truck with a
// restriction is only given the dock it asked for and only from the time slot
// it asked for; meanwhile it waits parked and does not get in the way of the
// others.

import { PALLET_FLUSH_SECONDS, RAIL_SPEED } from "./config.js";
import { CATEGORIES, SKUS } from "./catalog.js";
import { Belt } from "./belts.js";
import { Dock, Pallet, StockStack, Truck } from "./entities.js";
import {
  GATES,
  PALLET_SPOTS,
  PARKING,
  ROAD_SPAWN_X,
  staging_slot,
} from "./layout.js";
import { heading_yaw } from "./path_tools.js";
import { entry_priority, TruckSchedule } from "./truck_schedule.js";

const DOOR_SECONDS = 1.5;
const TURN_SECONDS = 2.5;
const ROAD_SPEED = 9;
const GATE_CROSSING_SPEED = 3.5;
const YARD_SPEED = 5;
// How far a truck moves away from the barrier before releasing it, so that the
// barrier drops behind it
const GATE_CLEARANCE = 9;
// Distance between the centers of two trucks waiting in a line on the road: the
// length of a truck plus a gap
const ROAD_QUEUE_SPACING = 13;
const ROAD_RETRY_SECONDS = 3;
// The distribution accumulates at most this much credit (boxes) and checks up
// to this many boxes per step
const MAX_RELEASE_CREDIT = 3;
const RELEASE_SCAN_LIMIT = 80;
// The unloading pallet of a dock: boxes it carries and seconds without
// receiving boxes before it leaves incomplete
const DOCK_PALLET_SIZE = 24;
const DOCK_PALLET_FLUSH_SECONDS = 40;
// The coordinates of the lanes inside the site, see PARKING in layout.js
const INNER_IN_LANE_Z = GATES.west.in_lane_z;
const INNER_OUT_LANE_Z = GATES.west.out_lane_z;

export class ReceivingSystem {
  constructor(sim) {
    this.sim = sim;
    const { layout, paths } = sim;
    this.docks = layout.docks.map((layout_dock, index) => {
      const dock = new Dock(index, layout_dock, 0);
      dock.rail = new Belt(
        `rail_${index + 1}`,
        "rail",
        paths.rails[index],
        () => RAIL_SPEED,
      );
      dock.rail.on_end = (box, _belt, now) => this.on_rail_end(dock, box, now);
      sim.belts.push(dock.rail);
      return dock;
    });
    this.bays = layout.parking_bays.map((bay) => ({
      ...bay,
      truck: null,
      kind: "parking_bay",
    }));
    this.trucks = [];
    // Trucks that already entered the site and do not have a dock yet: parked
    // or going to their space
    this.waiting = [];
    this.forming_pallets = [];
    this.pallet_spots = PALLET_SPOTS.map(() => null);
    this.schedule = new TruckSchedule(sim);
    // The stock warehouse: everything that comes down from the trucks enters
    // here (in order of arrival) and from here it is distributed to pallets.
    // This way the unloading does not wait for a free pallet.
    this.staging = [];
    this.stacks = SKUS.map((sku) =>
      new StockStack(sku.id, staging_slot(sku.id))
    );
    // How much "accumulated" distribution there is: it is spent one box at a
    // time
    this.release_credit = 0;
    // Boxes that already came down from the truck and have not reached the
    // warehouse yet: on the rails, on unloading pallets or on the way
    this.inbound_boxes = 0;
  }

  get staged_by_sku() {
    return this.stacks.map((stack) => stack.boxes);
  }

  staged_boxes_of(sku_id) {
    return this.stacks[sku_id].boxes;
  }

  // ---------- From the edge of the screen to the barrier ----------
  on_truck_spawn(entry, now) {
    const { sim } = this;
    // With arrivals stopped the truck does not leave: the entry is left as
    // finished without having arrived (when resumed they do not arrive all at
    // once)
    if (sim.yard.arrivals_blocked) {
      entry.skipped = true;
      entry.finished = true;
      return;
    }
    // If the line on the road already reaches the edge of the screen, the truck
    // waits a few seconds outside so as not to appear on top of the last one
    if (
      this.trucks.some((truck) =>
        truck.on_road && truck.x < -ROAD_SPAWN_X + ROAD_QUEUE_SPACING + 2
      )
    ) {
      entry.spawn_event_id = sim.events.schedule(
        now + ROAD_RETRY_SECONDS,
        "truck_spawn",
        { entry },
      );
      return;
    }
    entry.spawned = true;
    sim.disruptions.on_truck_spawned(entry);
    const truck = new Truck(entry.id, "receiving", now);
    truck.entry = entry;
    entry.truck = truck;
    truck.route = entry.route;
    truck.on_road = true;
    truck.category = CATEGORIES[entry.category_index];
    truck.box_count = entry.box_count;
    truck.units = entry.units;
    truck.cargo = entry.sku_ids.map((sku_id) => {
      const box = sim.new_box(sku_id, now);
      box.truck = truck;
      return box;
    });
    truck.restriction_text = this.schedule.restriction_text(entry);
    const lane = sim.gates.west_in;
    truck.teleport(-ROAD_SPAWN_X, 0, lane.z, 0);
    this.trucks.push(truck);
    sim.emit({ type: "truck_arrived", truck });
    truck.start_script([
      {
        do: "drive",
        points: [{ x: lane.stop_x, z: lane.z }],
        speed: ROAD_SPEED,
      },
      // Before asking for the barrier it must be known that there is somewhere
      // to go inside: a free dock or a parking space
      {
        do: "until",
        test: () => {
          if (!this.has_room_for(truck) || !lane.try_claim(truck)) return false;
          truck.on_road = false;
          truck.s_limit = null;
          return true;
        },
      },
      { do: "until", test: () => lane.is_open_for(truck) },
      {
        do: "drive",
        points: [{ x: GATES.west.x + GATE_CLEARANCE, z: lane.z }],
        speed: GATE_CROSSING_SPEED,
      },
      {
        do: "call",
        fn: (time) => {
          lane.release(truck);
          this.on_entered(truck, time);
        },
      },
    ]);
  }

  has_room_for(truck) {
    return this.find_dock_for(truck, this.sim.now) !== null ||
      this.free_bay() !== null;
  }

  on_entered(truck, now) {
    const { sim } = this;
    truck.arrived_text = sim.format_time(now);
    truck.entry.entered_at = now;
    sim.counters.trucks_received += 1;
    this.waiting.push(truck);
    truck.needs_route = true;
  }

  // ---------- Docks and parking ----------
  free_bay() {
    return this.bays.find((bay) => bay.truck === null) || null;
  }

  // The first dock (by number) this truck can use now: enabled, free and within
  // its restriction
  find_dock_for(truck, now) {
    return this.docks.find((dock) =>
      dock.enabled && !dock.truck &&
      this.schedule.can_use_dock(truck.entry, dock.index, now)
    ) || null;
  }

  // Higher priority of its merchandise first; among equals, the one that
  // arrived first
  rank(first, second) {
    return entry_priority(second.entry) - entry_priority(first.entry) ||
      first.entry.arrival_time - second.entry.arrival_time ||
      first.id - second.id;
  }

  // The trucks coming along the road toward the barrier form a line: each one
  // stays behind the one ahead of it
  queue_road_trucks() {
    const road = this.trucks.filter((truck) => truck.on_road).sort((
      first,
      second,
    ) => second.x - first.x);
    road.forEach((truck, index) => {
      // The path starts at the edge of the screen and is straight, so the
      // distance covered is x + ROAD_SPAWN_X
      truck.s_limit = index === 0
        ? null
        : road[index - 1].x - ROAD_QUEUE_SPACING + ROAD_SPAWN_X;
    });
  }

  // One truck at a time reaches the exit barrier; the others wait at their dock
  // with the door open
  exit_is_free() {
    return !this.trucks.some((truck) =>
      truck.machine.state === "LEAVING_EMPTY" && !truck.exit_claimed
    );
  }

  // Each step: the waiting trucks are given the dock that falls to them and, if
  // none, a space
  route_waiting_trucks(now) {
    const candidates = this.waiting.filter((truck) =>
      truck.needs_route || truck.machine.state === "QUEUED"
    ).sort((first, second) => this.rank(first, second));
    for (const truck of candidates) {
      const dock = this.find_dock_for(truck, now);
      if (dock) {
        this.waiting = this.waiting.filter((candidate) => candidate !== truck);
        this.send_to_dock(truck, dock, now);
      } else if (truck.needs_route) {
        const bay = this.free_bay();
        if (bay) this.send_to_bay(truck, bay, now);
      }
    }
  }

  send_to_bay(truck, bay, _now) {
    truck.needs_route = false;
    bay.truck = truck;
    truck.bay = bay;
    truck.start_script([
      {
        do: "drive",
        points: [{ x: PARKING.aisle_x, z: INNER_IN_LANE_Z }, {
          x: PARKING.aisle_x,
          z: bay.z,
        }, { x: bay.x, z: bay.z }],
        speed: YARD_SPEED,
      },
      { do: "turn", yaw: bay.yaw, seconds: 0.5 },
      { do: "call", fn: (time) => truck.machine.go_to("QUEUED", time) },
    ]);
  }

  send_to_dock(truck, dock, now) {
    truck.needs_route = false;
    dock.truck = truck;
    truck.dock = dock;
    dock.machine.go_to("OCCUPIED", now);
    truck.machine.go_to("DOCKING", now);
    const steps = [];
    const bay = truck.bay;
    let to_lane;
    if (bay) {
      // It leaves its space in reverse to the aisle and there it turns toward
      // where it goes
      const next_z = INNER_IN_LANE_Z;
      steps.push(
        {
          do: "drive",
          points: [{ x: PARKING.aisle_x, z: bay.z }],
          reverse: true,
          speed: 2.5,
        },
        {
          do: "call",
          fn: () => {
            bay.truck = null;
            truck.bay = null;
          },
        },
        { do: "turn", yaw: heading_yaw(0, next_z - bay.z), seconds: 1.5 },
      );
      to_lane = [{ x: PARKING.aisle_x, z: INNER_IN_LANE_Z }];
    } else {
      to_lane = [];
    }
    steps.push(
      {
        do: "drive",
        points: [...to_lane, { x: PARKING.yard_lane_x, z: INNER_IN_LANE_Z }, {
          x: PARKING.yard_lane_x,
          z: dock.z,
        }, { x: dock.layout.approach_x, z: dock.z }],
        speed: YARD_SPEED,
      },
      { do: "turn", yaw: Math.PI, seconds: TURN_SECONDS },
      {
        do: "drive",
        points: [{ x: dock.layout.truck_x, z: dock.z }],
        reverse: true,
        speed: 2.5,
      },
      {
        do: "call",
        fn: (time) => {
          truck.machine.go_to("UNLOADING", time);
          truck.door_target = 1;
        },
      },
    );
    truck.start_script(steps);
  }

  // An empty truck leaves: it closes the door, goes out through the exit lane,
  // passes the barrier and disappears along the road
  start_leaving(truck, now) {
    const { sim } = this;
    const dock = truck.dock;
    const lane = sim.gates.west_out;
    truck.door_target = 0;
    truck.machine.go_to("LEAVING_EMPTY", now);
    sim.emit({ type: "truck_leaving", truck });
    truck.start_script([
      { do: "until", test: () => truck.door_open <= 0 },
      {
        do: "drive",
        points: [{ x: dock.layout.approach_x, z: dock.z }],
        speed: YARD_SPEED,
      },
      {
        do: "call",
        fn: (time) => {
          dock.truck = null;
          dock.machine.go_to("EMPTY", time);
          truck.dock = null;
        },
      },
      {
        do: "drive",
        points: [{ x: PARKING.yard_lane_x, z: dock.z }, {
          x: PARKING.yard_lane_x,
          z: INNER_OUT_LANE_Z,
        }, { x: lane.stop_x, z: lane.z }],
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
        points: [{ x: GATES.west.x - GATE_CLEARANCE, z: lane.z }],
        speed: GATE_CROSSING_SPEED,
      },
      { do: "call", fn: () => lane.release(truck) },
      {
        do: "drive",
        points: [{ x: -ROAD_SPAWN_X - 10, z: lane.z }],
        speed: ROAD_SPEED,
      },
      {
        do: "call",
        fn: (time) => {
          truck.machine.go_to("GONE", time);
          truck.entry.finished = true;
          this.trucks = this.trucks.filter((candidate) => candidate !== truck);
        },
      },
    ]);
  }

  // ---------- Unloading and receiving warehouse ----------
  staging_capacity() {
    return this.sim.config.get("staging_capacity");
  }

  // A box reaches the end of the rail and is placed on the unloading pallet of
  // its dock that is being filled. If that one is full and a forklift has not
  // taken it yet, the second one starts; if both are waiting, the box waits on
  // the rail.
  on_rail_end(dock, box, now) {
    const { sim } = this;
    let pallet = dock.pallets.find((candidate) =>
      candidate.machine.state === "FORMING" &&
      candidate.boxes.length < candidate.capacity
    );
    if (!pallet) {
      const slot = dock.layout.pallet_spots.findIndex((_spot, index) =>
        !dock.pallets.some((candidate) => candidate.spot_slot === index)
      );
      if (slot < 0) return false;
      const spot = dock.layout.pallet_spots[slot];
      pallet = new Pallet(
        sim.next_id("pallet"),
        box.sku_id,
        DOCK_PALLET_SIZE,
        now,
      );
      pallet.mixed = true;
      pallet.dock_index = dock.index;
      pallet.spot_slot = slot;
      pallet.teleport(spot.x, 0.07, spot.z, 0);
      dock.pallets.push(pallet);
      sim.pallets.push(pallet);
    }
    box.machine.go_to("ON_DOCK_PALLET", now);
    box.container = pallet;
    pallet.boxes.push(box);
    pallet.last_added_at = now;
    box.teleport(pallet.x, pallet.y, pallet.z, 0);
    if (pallet.boxes.length >= pallet.capacity) {
      pallet.machine.go_to("READY", now);
    }
    return true;
  }

  // The ready unloading pallets that no forklift has yet (the oldest first)
  ready_dock_pallets() {
    return this.docks
      .flatMap((dock) => dock.pallets)
      .filter((pallet) => pallet.machine.state === "READY" && !pallet.claimed)
      .sort((first, second) => first.id - second.id);
  }

  // A forklift lifted the unloading pallet: its spot at the dock is free for
  // the next one
  release_dock_pallet(pallet) {
    const dock = this.docks[pallet.dock_index];
    if (dock) {
      dock.pallets = dock.pallets.filter((candidate) => candidate !== pallet);
    }
  }

  // The forklift reached the platform of the warehouse: the boxes of the pallet
  // go to their pile
  deliver_dock_pallet(pallet, now) {
    const { sim } = this;
    pallet.boxes.forEach((box) => {
      box.machine.go_to("IN_STAGING", now);
      box.container = null;
      const stack = this.stacks[box.sku_id];
      stack.boxes += 1;
      stack.units += box.units;
      box.teleport(stack.x, 0, stack.z, 0);
      this.staging.push(box);
    });
    this.inbound_boxes -= pallet.boxes.length;
    pallet.boxes = [];
    pallet.machine.go_to("DELIVERED", now);
    sim.pallets = sim.pallets.filter((candidate) => candidate !== pallet);
  }

  // The unloading pallets that have been a while without receiving boxes leave
  // even if they are not full
  flush_dock_pallets(now) {
    this.docks.forEach((dock) => {
      dock.pallets.forEach((pallet) => {
        if (
          pallet.machine.state === "FORMING" && pallet.boxes.length > 0 &&
          now - pallet.last_added_at >= DOCK_PALLET_FLUSH_SECONDS
        ) pallet.machine.go_to("READY", now);
      });
    });
  }

  // Distribution: boxes leave the stock warehouse toward reserve pallets at the
  // configured rate. If a box has no place yet (no pallet spot), it moves on to
  // the next one.
  release_staging(now, dt) {
    const rate = this.sim.config.get("staging_release_per_minute") / 60;
    this.release_credit = Math.min(
      this.release_credit + rate * dt,
      MAX_RELEASE_CREDIT,
    );
    let scanned = 0;
    for (
      let index = 0;
      index < this.staging.length && this.release_credit >= 1 &&
      scanned < RELEASE_SCAN_LIMIT;
      scanned += 1
    ) {
      const box = this.staging[index];
      if (this.add_to_pallet(box, now)) {
        this.staging.splice(index, 1);
        const stack = this.stacks[box.sku_id];
        stack.boxes -= 1;
        stack.units -= box.units;
        this.release_credit -= 1;
      } else {
        index += 1;
      }
    }
  }

  // ---------- Pallets ----------
  add_to_pallet(box, now) {
    const { sim } = this;
    let pallet = this.forming_pallets.find((candidate) =>
      candidate.sku_id === box.sku_id &&
      candidate.boxes.length < candidate.capacity
    );
    if (!pallet) {
      const spot = this.pallet_spots.findIndex((occupant) => occupant === null);
      // No room to form another pallet: the box waits on the table until a
      // forklift takes away one that is ready
      if (spot < 0) return false;
      pallet = new Pallet(
        sim.next_id("pallet"),
        box.sku_id,
        sim.config.get("pallet_size"),
        now,
      );
      pallet.spot_index = spot;
      pallet.teleport(PALLET_SPOTS[spot].x, 0.07, PALLET_SPOTS[spot].z, 0);
      this.pallet_spots[spot] = pallet;
      this.forming_pallets.push(pallet);
      sim.pallets.push(pallet);
    }
    box.machine.go_to("ON_PALLET", now);
    box.container = pallet;
    pallet.boxes.push(box);
    pallet.last_added_at = now;
    if (pallet.boxes.length >= pallet.capacity) this.close_pallet(pallet, now);
    return true;
  }

  close_pallet(pallet, now) {
    pallet.machine.go_to("READY", now);
    this.forming_pallets = this.forming_pallets.filter((candidate) =>
      candidate !== pallet
    );
  }

  // ---------- One step ----------
  step(now, dt) {
    const { sim } = this;
    this.schedule.update(now);
    this.docks.forEach((dock, index) => {
      dock.enabled = !sim.yard.is_dock_blocked(index);
    });
    this.trucks.forEach((truck) => {
      truck.restriction_text = this.schedule.restriction_text(truck.entry);
    });
    this.route_waiting_trucks(now);
    this.queue_road_trucks();

    this.docks.forEach((dock) => {
      const truck = dock.truck;
      if (truck) {
        // The rear door opens and closes gradually
        const target = truck.door_target || 0;
        truck.door_open = Math.min(
          1,
          Math.max(
            0,
            truck.door_open +
              Math.sign(target - truck.door_open) * (dt / DOOR_SECONDS),
          ),
        );
        if (Math.abs(target - truck.door_open) < dt / DOOR_SECONDS) {
          truck.door_open = target;
        }
        if (truck.machine.state === "UNLOADING") this.unload(dock, truck, now);
      }
    });

    this.release_staging(now, dt);

    // What is incomplete and has waited a long time leaves anyway
    this.forming_pallets
      .filter((pallet) =>
        now - pallet.last_added_at >= PALLET_FLUSH_SECONDS &&
        pallet.boxes.length > 0
      )
      .forEach((pallet) => this.close_pallet(pallet, now));
    this.flush_dock_pallets(now);
  }

  // The truck drops boxes onto the rail while there is room on the rail and in
  // the receiving warehouse (counting what already came down and is on its way
  // to it)
  unload(dock, truck, now) {
    if (truck.door_open < 1) return;
    // The boxes have different sizes: the space asked for is that of the next
    // box, not a fixed one, or the rail could reject it after having noted it
    // as received
    const next_box = truck.cargo[0];
    if (
      this.staging.length + this.inbound_boxes < this.staging_capacity() &&
      next_box && dock.rail.has_space_at(0, next_box.belt_length)
    ) {
      const box = truck.cargo.shift();
      box.machine.go_to("ON_RAIL", now);
      box.teleport(dock.layout.rail_start.x - 1, 1.5, dock.z, 0);
      dock.rail.try_insert(box, 0, now);
      this.sim.counters.boxes_received += 1;
      this.sim.inventory.receive(box);
      this.inbound_boxes += 1;
    }
    if (truck.cargo.length === 0 && this.exit_is_free()) {
      this.start_leaving(truck, now);
    }
  }

  // The closed pallets that no forklift has yet (the oldest first)
  ready_pallets() {
    return this.pallet_spots.filter((pallet) =>
      pallet && pallet.machine.state === "READY" && !pallet.claimed
    ).sort((first, second) => first.id - second.id);
  }

  release_pallet_spot(pallet) {
    if (pallet.spot_index >= 0) this.pallet_spots[pallet.spot_index] = null;
    pallet.spot_index = -1;
  }

  get parked_count() {
    return this.bays.filter((bay) => bay.truck !== null).length;
  }
}
