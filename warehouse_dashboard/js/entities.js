// The things that exist in the warehouse: boxes, pallets, totes, parcels,
// trucks, forklifts, people, orders, wall slots, stations, doors and the
// elevator. Each one has its state machine (see state_machines.js), its
// position to draw it and a `get_info` with what the inspection panel shows.
//
// The position of whatever moves is stored twice, the one from the previous
// step and the current one: the drawing interpolates between the two, so the
// movement looks continuous even though the simulation advances in 0.25 s
// steps.

import { StateMachine } from "./state_machines.js";
import { TOTE_CAPACITY } from "./config.js";
import { make_path, sample_path } from "./path_tools.js";
import { sku_category, sku_label, SKUS } from "./catalog.js";

// The number of the simulation step in progress (set by Simulation.step). With
// it we know whether something moved in this step: what did not move is drawn
// still in its place; if it were interpolated with an old previous position, it
// would "dance" between the two as the fraction of the step repeats on every
// frame (it was the flicker of parked trucks, stopped boxes and waiting
// forklifts).
export const step_clock = { current: 0 };

export class Renderable {
  constructor(kind, id) {
    this.kind = kind;
    this.id = id;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.prev_x = 0;
    this.prev_y = 0;
    this.prev_z = 0;
    this.prev_yaw = 0;
    this.moved_step = -1;
  }

  // Did it move in the last simulation step? Only then does it make sense to
  // interpolate from the previous position
  get moved_this_step() {
    return this.moved_step === step_clock.current;
  }

  set_position(x, y, z, yaw = this.yaw) {
    this.moved_step = step_clock.current;
    this.prev_x = this.x;
    this.prev_y = this.y;
    this.prev_z = this.z;
    this.prev_yaw = this.yaw;
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
  }

  // Changes place without the drawing traveling the path between the two points
  teleport(x, y, z, yaw = this.yaw) {
    this.moved_step = -1;
    this.x = this.prev_x = x;
    this.y = this.prev_y = y;
    this.z = this.prev_z = z;
    this.yaw = this.prev_yaw = yaw;
  }
}

// How the time in a state is counted for the panel: "1 min 5 s"
export function describe_duration(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  if (whole < 60) return `${whole} s`;
  const minutes = Math.floor(whole / 60);
  if (minutes < 60) return `${minutes} min ${whole % 60} s`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function info(entity, type, destination, now, extra = []) {
  return {
    type,
    id_text: `${type} ${entity.id}`,
    state: entity.machine ? entity.machine.label : "",
    destination: destination || "—",
    order: entity.order ? `#${entity.order.id}` : "—",
    time_in_state: entity.machine
      ? describe_duration(entity.machine.time_in_state(now))
      : "—",
    extra,
  };
}

// ---------- Boxes ----------
export class Box extends Renderable {
  constructor(id, sku_id, now) {
    super("box", id);
    this.sku_id = sku_id;
    this.machine = new StateMachine("box", now);
    this.order = null;
    this.line = null;
    // Container it is in: pallet, tote, wall slot...
    this.container = null;
    // The run of the active area (floor and product) where it is stored, or
    // null; and the floor it left from for an order
    this.segment = null;
    this.home_floor = null;
    // From which aisle of the floor it is picked, when it is reserved
    this.aisle_z = 0;
    // It is reserved for an order line but still in its place in the active
    // area
    this.reserved = false;
    // The product defines how many units the box holds and how big it is
    // (length, height, depth in meters)
    this.units = SKUS[sku_id].units_per_box;
    this.size = SKUS[sku_id].size;
    // The truck that brought it (none if it came from the initial inventory)
    this.truck = null;
    this.belt_length = this.size[0] + 0.1;
    // Its place in the list of boxes of the simulation (to remove it without
    // walking the list)
    this.list_index = -1;
    this.s = 0;
    this.gate_index = 0;
    this.belt = null;
    this.created_at = now;
  }

  get_info(now) {
    const destinations = {
      IN_TRUCK: "Rieles de recibo",
      ON_RAIL: "Pallet de descarga del muelle",
      ON_DOCK_PALLET: "Bodega de recibo",
      IN_STAGING: "Pallet de la reserva",
      ON_PALLET: "Racks de reserva",
      IN_RESERVE: "Multinivel activo (si hace falta reabasto)",
      IN_TOTE: "Elevador y piso del activo",
      IN_ACTIVE: "Esperando un pedido",
      PICKED: "Banda del piso",
      ON_FLOOR_BELT: "Banda principal",
      ON_MAIN_BELT: "Casilla de su pedido",
      IN_WALL_SLOT: "Cubeta del pedido",
      IN_ORDER_TOTE: "Estación de empaque",
      PACKING: "Caja sellada",
      PACKED: "Puerta de despacho",
      ON_DISPATCH_BELT: "Pila de despacho de su destino",
      IN_DISPATCH_BIN: "Camión de su destino en el corte",
      LOADED: "Salida del camión",
      SHIPPED: "Entregada",
    };
    const truck = this.truck;
    return info(this, "Caja", destinations[this.machine.state], now, [
      ["Número de caja", String(this.id)],
      ["SKU", sku_label(this.sku_id)],
      ["Categoría", sku_category(this.sku_id).name],
      ["Piso del activo", this.segment ? String(this.segment.floor + 1) : "—"],
      ["Unidades en la caja", String(this.units)],
      [
        "Lugar de procedencia",
        truck
          ? `${truck.route.city} · Región ${truck.route.region}`
          : "Inventario inicial",
      ],
      ["Camión asociado", truck ? `Camión ${truck.id}` : "—"],
      ["Unidades que trae el camión", truck ? String(truck.units) : "—"],
    ]);
  }
}

// ---------- Pallets and totes ----------
export class Pallet extends Renderable {
  constructor(id, sku_id, capacity, now) {
    super("pallet", id);
    this.sku_id = sku_id;
    this.capacity = capacity;
    this.boxes = [];
    this.machine = new StateMachine("pallet", now);
    this.last_added_at = now;
    // Where it is: forming spot at receiving or location in the reserve
    this.spot_index = -1;
    this.reserve_index = -1;
    this.order = null;
    // An unloading pallet carries boxes of several products from the same
    // truck, from the dock to the receiving warehouse
    this.mixed = false;
    this.dock_index = -1;
  }

  get_info(now) {
    if (this.mixed) {
      const destinations = {
        FORMING: "Esperando una montacarga de muelle a stock",
        READY: "Bodega de recibo",
        CARRIED: "Bodega de recibo",
        DELIVERED: "—",
      };
      return info(
        this,
        "Pallet de descarga",
        destinations[this.machine.state] || "—",
        now,
        [
          ["Muelle", this.dock_index >= 0 ? String(this.dock_index + 1) : "—"],
          ["Cajas", `${this.boxes.length} de ${this.capacity}`],
        ],
      );
    }
    const destinations = {
      FORMING: "Esperando una montacarga de stock a reserva",
      READY: "Racks de reserva",
      CARRIED: "Racks de reserva",
      IN_RESERVE: "Reserva (hasta que haga falta en el activo)",
      CARRIED_TO_REPLENISH: "Pie del multinivel",
      UNPACKED: "—",
    };
    return info(this, "Pallet", destinations[this.machine.state], now, [
      ["Producto", sku_label(this.sku_id)],
      ["Cajas", `${this.boxes.length} de ${this.capacity}`],
    ]);
  }
}

export class Tote extends Renderable {
  // variant: "in" (inbound tote, goes up to the active area) or "out" (tote of
  // an order, goes to packing)
  constructor(id, variant, now) {
    super("tote", id);
    this.variant = variant;
    this.machine = new StateMachine(
      variant === "in" ? "tote_in" : "tote_out",
      now,
    );
    this.boxes = [];
    this.floor = -1;
    // The run of the active area an inbound tote goes to
    this.segment = null;
    this.order = null;
    this.capacity = TOTE_CAPACITY;
    this.last_added_at = now;
    this.belt_length = 1.1;
    this.s = 0;
    this.gate_index = 0;
    this.belt = null;
  }

  get_info(now) {
    const destination = this.variant === "in"
      ? (this.floor >= 0 ? `Piso ${this.floor + 1} del activo` : "Activo")
      : "Empaque";
    return info(
      this,
      this.variant === "in" ? "Cubeta de entrada" : "Cubeta de pedido",
      destination,
      now,
      [["Cajas", String(this.boxes.length)]],
    );
  }
}

// The sealed parcel the tote of an order becomes when it is packed
export class Parcel extends Renderable {
  constructor(id, order, boxes) {
    super("parcel", id);
    this.order = order;
    this.boxes = boxes;
    this.door = null;
    this.belt_length = 0.95;
    this.s = 0;
    this.gate_index = 0;
    this.belt = null;
    // Set when packing: for the inspection panel
    this.machine = null;
  }

  get_info(now) {
    return info(
      this,
      "Paquete",
      this.door ? `Puerta ${this.door.index + 1}` : "Despacho",
      now,
      [["Cajas", String(this.boxes.length)]],
    );
  }
}

// ---------- Whoever moves: trucks, forklifts and people ----------
// An Actor follows a script: a list of steps it does one after another. The
// steps that spend no time (call) are chained in the same frame; the others use
// up the time of the step and pass what is left to the next one.
//   { do: "drive", points, speed, reverse }  goes along the points from here
//   { do: "turn", yaw, seconds }             turns in place
//   { do: "lift", to, seconds }              raises or lowers the fork
//   { do: "wait", seconds }                  waits
//   { do: "until", test }                    waits until test() is true
//   { do: "call", fn }                       runs fn(now) without spending time
const TURN_RATE = 2.6;

function approach_angle(current, target, max_step) {
  let difference = (target - current) % (Math.PI * 2);
  if (difference > Math.PI) difference -= Math.PI * 2;
  else if (difference < -Math.PI) difference += Math.PI * 2;
  if (Math.abs(difference) <= max_step) return target;
  return current + Math.sign(difference) * max_step;
}

export class Actor extends Renderable {
  constructor(kind, id, machine_type, speed, now) {
    super(kind, id);
    this.machine = new StateMachine(machine_type, now);
    this.speed = speed;
    this.script = [];
    this.cursor = 0;
    this.entered = false;
    this.timer = 0;
    this.drive_path = null;
    this.drive_s = 0;
    this.drive_reverse = false;
    // How far it can advance along the current path (distance covered): this
    // way a truck does not run over the one ahead of it in a line
    this.s_limit = null;
    this.turn_from = 0;
    this.turn_total = 0;
    this.lift_from = 0;
    this.lift_total = 0;
    this.fork_height = 0;
    this.is_reversing = false;
    // What it carries: it moves with the actor (pallets, boxes, totes)
    this.carried = [];
    this.carry_forward = 1.0;
    this.carry_up = 0.2;
    this.on_idle = null;
    this.scratch = { x: 0, y: 0, z: 0, yaw: 0 };
    this.busy_seconds = 0;
  }

  get is_busy() {
    return this.script.length > 0;
  }

  start_script(steps) {
    this.script = steps;
    this.cursor = 0;
    this.entered = false;
    this.is_reversing = false;
  }

  abort_script() {
    this.script = [];
    this.cursor = 0;
    this.entered = false;
    this.is_reversing = false;
  }

  enter_step(step) {
    if (step.do === "drive") {
      const start = { x: this.x, y: this.y, z: this.z };
      const points = [
        start,
        ...step.points.map((point) => ({
          x: point.x,
          y: point.y === undefined ? this.y : point.y,
          z: point.z,
        })),
      ];
      this.drive_path = make_path(points);
      this.drive_s = 0;
      this.s_limit = null;
      this.drive_reverse = Boolean(step.reverse);
      this.is_reversing = this.drive_reverse;
      this.scratch.yaw = this.yaw;
    } else if (step.do === "turn") {
      this.timer = 0;
      this.turn_from = this.yaw;
      this.turn_total = Math.max(0.01, step.seconds);
    } else if (step.do === "lift") {
      this.timer = 0;
      this.lift_from = this.fork_height;
      this.lift_total = Math.max(0.01, step.seconds);
    } else if (step.do === "wait") {
      this.timer = step.seconds;
    }
  }

  // Advances the current step with `remaining` seconds. Returns what is left if
  // it finished, or -1 if it goes on.
  run_step(step, remaining, now) {
    switch (step.do) {
      case "call":
        step.fn(now);
        return remaining;
      case "wait":
        this.timer -= remaining;
        return this.timer <= 0 ? -this.timer : -1;
      case "until":
        return step.test() ? remaining : -1;
      case "turn": {
        this.timer += remaining;
        const fraction = Math.min(1, this.timer / this.turn_total);
        const eased = fraction * fraction * (3 - 2 * fraction);
        let difference = (step.yaw - this.turn_from) % (Math.PI * 2);
        if (difference > Math.PI) difference -= Math.PI * 2;
        else if (difference < -Math.PI) difference += Math.PI * 2;
        this.set_position(
          this.x,
          this.y,
          this.z,
          this.turn_from + difference * eased,
        );
        return fraction >= 1 ? this.timer - this.turn_total : -1;
      }
      case "lift": {
        this.timer += remaining;
        const fraction = Math.min(1, this.timer / this.lift_total);
        this.fork_height = this.lift_from +
          (step.to - this.lift_from) * fraction;
        return fraction >= 1 ? this.timer - this.lift_total : -1;
      }
      case "drive": {
        const speed = step.speed || this.speed;
        const path = this.drive_path;
        const distance = speed * remaining;
        const reach = this.s_limit === null
          ? path.length
          : Math.min(path.length, Math.max(this.drive_s, this.s_limit));
        const finished = reach >= path.length - 1e-9 &&
          this.drive_s + distance >= path.length - 1e-9;
        const next_s = finished
          ? path.length
          : Math.min(this.drive_s + distance, reach);
        const used = finished
          ? (path.length - this.drive_s) / speed
          : remaining;
        this.drive_s = next_s;
        sample_path(path, next_s, this.scratch);
        // It looks where it is heading (or the opposite way if it is reversing)
        // and turns smoothly at the corners
        const heading = this.scratch.yaw + (this.drive_reverse ? Math.PI : 0);
        const yaw = approach_angle(
          this.yaw,
          heading,
          TURN_RATE * Math.max(used, 0.05),
        );
        this.set_position(this.scratch.x, this.scratch.y, this.scratch.z, yaw);
        return finished ? remaining - used : -1;
      }
      default:
        throw new Error(`Paso desconocido: ${step.do}`);
    }
  }

  update(dt, now) {
    if (this.script.length === 0) return;
    this.busy_seconds += dt;
    let remaining = dt;
    for (let guard = 0; guard < 64; guard += 1) {
      const step = this.script[this.cursor];
      if (!step) {
        this.script = [];
        this.cursor = 0;
        this.is_reversing = false;
        if (this.on_idle) this.on_idle(now);
        break;
      }
      if (!this.entered) {
        this.enter_step(step);
        this.entered = true;
      }
      const script_before = this.script;
      const left = this.run_step(step, remaining, now);
      if (left < 0) break;
      remaining = left;
      // A new script (or none) set from inside a step (call) replaces the
      // current one and starts from its first step
      if (this.script !== script_before) continue;
      this.cursor += 1;
      this.entered = false;
    }
    this.update_carried();
  }

  update_carried() {
    if (this.carried.length === 0) return;
    const forward_x = Math.cos(this.yaw) * this.carry_forward;
    const forward_z = -Math.sin(this.yaw) * this.carry_forward;
    this.carried.forEach((item, index) => {
      item.set_position(
        this.x + forward_x,
        this.y + this.carry_up + this.fork_height + index * 0.0,
        this.z + forward_z,
        this.yaw,
      );
    });
  }
}

// ---------- Trucks ----------
export class Truck extends Actor {
  // role: "receiving" (brings boxes) or "dispatch" (takes them away). `id` is
  // the number painted on the container.
  constructor(id, role, now) {
    super(
      "truck",
      id,
      role === "receiving" ? "truck_receiving" : "truck_dispatch",
      5,
      now,
    );
    this.role = role;
    this.cargo = [];
    this.loaded_count = 0;
    this.dock = null;
    this.door = null;
    this.door_open = 0;
    this.door_target = 0;
    // The region route (where it comes from or goes to) and when it crossed the
    // barrier
    this.route = null;
    this.arrived_text = "—";
    // What it brings: category, boxes and units (receiving trucks)
    this.category = null;
    this.box_count = 0;
    this.units = 0;
    this.restriction_text = "Ninguna";
    this.bay = null;
    // What the dock assignment and the scheduling notebook use
    this.entry = null;
    // Dispatch truck: the city it goes to, the parcels it still has to load and
    // the average speed it travels at
    this.destination = null;
    this.load_queue = null;
    this.speed_kmh = 55;
  }

  get_info(now) {
    const rows = [
      ["Número del camión", String(this.id)],
      ["Llegada", this.arrived_text],
      ["Ruta", this.route ? this.route.text : "—"],
    ];
    if (this.role === "receiving") {
      rows.push(
        ["Mercancía", this.category ? this.category.name : "—"],
        ["Cajas", String(this.box_count)],
        ["Unidades", String(this.units)],
        ["Restricción", this.restriction_text],
        ["Cajas por descargar", String(this.cargo.length)],
      );
      const place = this.dock
        ? `Muelle ${this.dock.index + 1}`
        : this.bay
        ? `Parqueadero, plaza ${this.bay.number}`
        : "Patio";
      return info(this, "Camión de recibo", place, now, rows);
    }
    rows.push(["Destino", this.destination ? this.destination.text : "—"]);
    rows.push([
      "Paquetes por cargar",
      String(this.load_queue ? this.load_queue.length : 0),
    ], ["Paquetes cargados", String(this.loaded_count)]);
    rows.push([
      "Pedidos tardíos a bordo",
      String(this.cargo.filter((parcel) => parcel.order.late).length),
    ]);
    rows.push(["Hora de corte", this.cutoff_text || "—"]);
    return info(
      this,
      "Camión de despacho",
      this.door ? `Puerta ${this.door.index + 1}` : "Salida",
      now,
      rows,
    );
  }
}

// ---------- Forklifts and people ----------
const FLEET_NAMES = {
  dock: "Montacarga de muelle a stock",
  stock: "Montacarga de stock a reserva",
  replen: "Montacarga de reserva a activo",
};

export class Forklift extends Actor {
  // fleet: "dock" (takes unloading pallets from the dock to the stock
  // warehouse), "stock" (takes the pallets from the stock warehouse to the
  // reserve racks) or "replen" (brings pallets from the reserve to the foot of
  // the multilevel to supply the active area)
  constructor(id, now, fleet = "stock") {
    super("forklift", id, "forklift", 3.0, now);
    this.fleet = fleet;
    this.task = null;
    this.carry_forward = 1.15;
    this.park_index = -1;
    this.wants_maintenance = false;
    this.retiring = false;
    this.wheel_angle = 0;
  }

  get_info(now) {
    const task = this.task;
    const destination = task ? task.description : "Taller de montacargas";
    const type = FLEET_NAMES[this.fleet];
    return info(this, type, destination, now, [[
      "Tarea",
      task ? task.description : "Ninguna",
    ]]);
  }
}

export class Worker extends Actor {
  // role: "picker" (active area floor), "wall" (operator of a wall) or "packer"
  // (packing station)
  constructor(id, role, now) {
    super(
      "worker",
      id,
      role === "picker"
        ? "worker_picker"
        : role === "wall"
        ? "worker_wall"
        : "worker_packer",
      1.4,
      now,
    );
    this.role = role;
    this.floor = -1;
    this.home = { x: 0, y: 0, z: 0 };
    this.order = null;
    this.retiring = false;
    this.carry_forward = 0.35;
    this.carry_up = 0.95;
    this.current_line = null;
  }

  get_info(now) {
    const names = {
      picker: "Operario de picking",
      wall: "Operario de muro",
      packer: "Empacador",
    };
    const place = this.role === "picker"
      ? `Piso ${this.floor + 1}`
      : this.role === "wall"
      ? "Muro de consolidación"
      : "Estación de empaque";
    return info(this, names[this.role], place, now, []);
  }
}

// ---------- Orders ----------
export class OrderLine {
  constructor(order, sku_id, now) {
    this.order = order;
    this.sku_id = sku_id;
    this.machine = new StateMachine("order_line", now);
    this.box = null;
    // When it started waiting for stock, if it is waiting for it
    this.waiting_since = null;
  }
}

export class Order {
  constructor(id, sku_ids, now) {
    this.kind = "order";
    this.id = id;
    this.machine = new StateMachine("order", now);
    this.lines = sku_ids.map((sku_id) => new OrderLine(this, sku_id, now));
    this.created_at = now;
    this.last_progress_at = now;
    this.slot = null;
    this.packed_at = null;
    this.dispatched_at = null;
    // If it came from "Cancel and reprocess", the number of the order it
    // replaces
    this.replaces = null;
    // Where it goes (a city of Colombia) and in which cutoff it leaves: the one
    // it gets by the 60-minute rule. If it does not manage to leave in it, it
    // stays as a late shipment and moves to the next cutoff.
    this.destination = null;
    this.promised_cutoff = null;
    this.cutoff_at = null;
    this.late = false;
    // Its place in the list of orders of the simulation (to remove it without
    // walking the list)
    this.list_index = -1;
    // It was already released to the operators (its lines are in the picking
    // queue or already picked)
    this.released = false;
    this.order = this;
    this.x = 0;
    this.y = 0;
    this.z = 0;
  }

  get is_cancellable() {
    return ["CREATED", "PICKING", "CONSOLIDATING"].includes(this.machine.state);
  }

  get_info(now) {
    const lines = this.lines.map((line) =>
      `${sku_label(line.sku_id)}: ${line.machine.label}`
    );
    return {
      type: "Pedido",
      id_text: `Pedido #${this.id}`,
      state: this.machine.label,
      destination: this.slot
        ? `Casilla ${this.slot.label}`
        : "Muros de consolidación",
      order: `#${this.id}`,
      time_in_state: describe_duration(this.machine.time_in_state(now)),
      extra: [
        ["Destino", this.destination ? this.destination.text : "—"],
        ["Corte en que sale", this.cutoff_text || "—"],
        [
          "Envío",
          this.late ? "Tardío: perdió su corte" : "A tiempo hasta ahora",
        ],
        ["Líneas", lines.join("; ")],
        ...(this.replaces
          ? [["Reemplaza al pedido", `#${this.replaces}`]]
          : []),
      ],
    };
  }
}

// ---------- Walls, stations, doors, docks and elevator ----------
export class WallSlot {
  constructor(wall, index, position) {
    this.kind = "wall_slot";
    this.wall = wall;
    this.index = index;
    this.id = `${wall.index + 1}.${index + 1}`;
    this.label = this.id;
    this.position = position;
    this.machine = new StateMachine("wall_slot", 0);
    this.order = null;
    this.boxes = [];
    this.enabled = true;
    this.x = position.x;
    this.y = position.y;
    this.z = position.z;
  }

  get_info(now) {
    const progress = this.order
      ? `${this.boxes.length} de ${this.order.lines.length}`
      : "—";
    return {
      type: "Casilla de muro",
      id_text: `Casilla ${this.label}`,
      state: this.enabled ? this.machine.label : "Cerrada",
      destination: "Cubeta del pedido",
      order: this.order ? `#${this.order.id}` : "—",
      time_in_state: describe_duration(this.machine.time_in_state(now)),
      extra: [["Progreso", progress]],
    };
  }
}

export class Wall {
  constructor(index, layout_wall) {
    this.kind = "wall";
    this.index = index;
    this.id = layout_wall.id;
    this.layout = layout_wall;
    this.slots = layout_wall.slots.map((position, slot_index) =>
      new WallSlot(this, slot_index, position)
    );
    this.operator = null;
    this.enabled = true;
    this.x = layout_wall.face_x;
    this.y = 1;
    this.z = layout_wall.center_z;
    this.machine = null;
  }

  get_info() {
    const free =
      this.slots.filter((slot) => slot.enabled && slot.machine.state === "FREE")
        .length;
    const active = this.slots.filter((slot) => slot.enabled).length;
    return {
      type: "Muro de consolidación",
      id_text: `Muro ${this.index + 1}`,
      state: this.enabled ? `${free} de ${active} casillas libres` : "Cerrado",
      destination: "Empaque",
      order: "—",
      time_in_state: "—",
      extra: [],
    };
  }
}

export class PackStation {
  constructor(index, layout_station, now) {
    this.kind = "pack_station";
    this.index = index;
    this.id = layout_station.id;
    this.layout = layout_station;
    this.machine = new StateMachine("pack_station", now);
    this.tote = null;
    this.parcel = null;
    this.timer = 0;
    this.enabled = true;
    this.worker = null;
    this.busy_seconds = 0;
    this.x = layout_station.x;
    this.y = 1;
    this.z = layout_station.z;
    this.order = null;
  }

  get_info(now) {
    return {
      type: "Estación de empaque",
      id_text: `Estación ${this.index + 1}`,
      state: this.enabled ? this.machine.label : "Cerrada",
      destination: "Banda de despacho",
      order: this.tote && this.tote.order ? `#${this.tote.order.id}` : "—",
      time_in_state: describe_duration(this.machine.time_in_state(now)),
      extra: [],
    };
  }
}

export class DispatchDoor {
  constructor(index, layout_door, now) {
    this.kind = "door";
    this.index = index;
    this.id = layout_door.id;
    this.layout = layout_door;
    this.machine = new StateMachine("dispatch_door", now);
    this.truck = null;
    this.enabled = true;
    this.x = layout_door.x;
    this.y = 1;
    this.z = layout_door.z;
    this.order = null;
  }

  get_info(now) {
    return {
      type: "Puerta de despacho",
      id_text: `Puerta ${this.index + 1}`,
      state: this.enabled ? this.machine.label : "Cerrada",
      destination: "Patio de salida",
      order: "—",
      time_in_state: describe_duration(this.machine.time_in_state(now)),
      extra: [["Camión", this.truck ? this.truck.id : "ninguno"], [
        "Destino",
        this.truck && this.truck.destination
          ? this.truck.destination.text
          : "—",
      ], [
        "Paquetes por cargar",
        String(
          this.truck && this.truck.load_queue
            ? this.truck.load_queue.length
            : 0,
        ),
      ]],
    };
  }
}

export class Dock {
  constructor(index, layout_dock, now) {
    this.kind = "dock";
    this.index = index;
    this.id = layout_dock.id;
    this.layout = layout_dock;
    this.machine = new StateMachine("dispatch_door", now);
    this.truck = null;
    this.rail = null;
    // The unloading pallets at the end of the rail (up to two: one being filled
    // and another waiting for a forklift)
    this.pallets = [];
    this.enabled = true;
    this.x = layout_dock.x;
    this.y = 1;
    this.z = layout_dock.z;
    this.order = null;
  }

  get_info(now) {
    return {
      type: "Muelle de recibo",
      id_text: `Muelle ${this.index + 1}`,
      state: this.enabled ? this.machine.label : "Cerrado",
      destination: "Rieles y bodega de recibo",
      order: "—",
      time_in_state: describe_duration(this.machine.time_in_state(now)),
      extra: [["Camión", this.truck ? this.truck.id : "ninguno"], [
        "Cajas en el riel",
        String(this.rail ? this.rail.count : 0),
      ]],
    };
  }
}

// What there is of one product in the receiving warehouse: one pile per SKU
export class StockStack {
  constructor(sku_id, slot) {
    this.kind = "stock_stack";
    this.sku_id = sku_id;
    this.id = sku_id + 1;
    this.x = slot.x;
    this.y = 0;
    this.z = slot.z;
    this.boxes = 0;
    this.units = 0;
    this.order = null;
  }

  get_info() {
    return {
      type: "Pila de la bodega de recibo",
      id_text: sku_label(this.sku_id),
      state: this.boxes > 0
        ? `${this.boxes} ${this.boxes === 1 ? "caja" : "cajas"}`
        : "Vacía",
      destination: "Pallets de la reserva",
      order: "—",
      time_in_state: "—",
      extra: [
        ["Categoría", sku_category(this.sku_id).name],
        ["Cajas en la pila", String(this.boxes)],
        ["Unidades en la pila", String(this.units)],
      ],
    };
  }
}

// The ready parcels of a destination, waiting for the cutoff: one pile per city
// in the dispatch area
export class DispatchBin {
  constructor(destination, slot) {
    this.kind = "dispatch_bin";
    this.destination = destination;
    this.id = destination.index + 1;
    this.x = slot.x;
    this.y = 0;
    this.z = slot.z;
    this.parcels = [];
    this.order = null;
    this.next_cutoff_text = "—";
  }

  get boxes() {
    return this.parcels.reduce((sum, parcel) => sum + parcel.boxes.length, 0);
  }

  get units() {
    return this.parcels.reduce(
      (sum, parcel) =>
        sum + parcel.boxes.reduce((total, box) => total + box.units, 0),
      0,
    );
  }

  get_info() {
    const late = this.parcels.filter((parcel) => parcel.order.late).length;
    return {
      type: "Pila de despacho por destino",
      id_text: this.destination.text,
      state: this.parcels.length > 0
        ? `${this.parcels.length} ${
          this.parcels.length === 1 ? "pedido listo" : "pedidos listos"
        }`
        : "Vacía",
      destination: `Camión a ${this.destination.city}`,
      order: "—",
      time_in_state: "—",
      extra: [
        ["Kilómetros desde Bogotá", String(this.destination.kilometers)],
        ["Pedidos listos", String(this.parcels.length)],
        ["Cajas", String(this.boxes)],
        ["Unidades", String(this.units)],
        ["Pedidos tardíos", String(late)],
        ["Próximo corte", this.next_cutoff_text],
      ],
    };
  }
}

// A run of the active area: what there is of one product on one floor of the
// multilevel. It is what gets picked when a shelf slot is touched.
export class ActiveShelf {
  constructor(segment, center) {
    this.kind = "active_shelf";
    this.segment = segment;
    this.id = `${segment.floor + 1}.${segment.sku_id + 1}`;
    this.x = center.x;
    this.y = center.y;
    this.z = center.z;
    this.order = null;
    // They are filled by Storage: how much fits and how much is coming in totes
    this.capacity = 0;
  }

  get_info() {
    const { segment } = this;
    return {
      type: "Estante del activo",
      id_text: `Piso ${segment.floor + 1} · ${sku_label(segment.sku_id)}`,
      state: `${segment.boxes.length} de ${this.capacity} cajas`,
      destination: "Pedidos de clientes",
      order: "—",
      time_in_state: "—",
      extra: [
        ["Producto", sku_label(segment.sku_id)],
        ["Piso", String(segment.floor + 1)],
        ["Cajas apartadas para pedidos", String(segment.reserved)],
        ["Cajas en camino (cubetas)", String(segment.inbound)],
      ],
    };
  }
}

export class Elevator {
  constructor(layout_elevator, now) {
    this.kind = "elevator";
    this.id = 1;
    this.machine = new StateMachine("elevator", now);
    this.tote = null;
    this.x = layout_elevator.x;
    this.z = layout_elevator.z;
    this.y = 0.9;
    this.prev_y = 0.9;
    this.target_floor = 0;
    this.timer = 0;
    this.order = null;
  }

  get_info(now) {
    return {
      type: "Elevador",
      id_text: "Elevador de cubetas",
      state: this.machine.label,
      destination: this.tote ? `Piso ${this.tote.floor + 1}` : "Piso de recibo",
      order: "—",
      time_in_state: describe_duration(this.machine.time_in_state(now)),
      extra: [],
    };
  }
}
