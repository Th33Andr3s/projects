// The state machines of each entity. Each one is an explicit table: from each
// state, which ones can be moved to. A transition that is not in the table is
// an error (it throws an exception), so a logic failure is found at that moment
// and not as a box that shows up in an impossible place.
//
// The names of the states come from the brief and stay in English because they
// are identifiers; what the person sees is translated in `STATE_LABELS` (for
// the inspection panel).

// Each table: { state: [states that can be moved to] }. The first state of the
// table is the initial one.
export const TRANSITIONS = {
  // Receiving truck: it arrives, waits if there is no dock, docks, unloads and
  // leaves empty
  truck_receiving: {
    ARRIVING: ["QUEUED", "DOCKING"],
    QUEUED: ["DOCKING"],
    DOCKING: ["UNLOADING"],
    UNLOADING: ["LEAVING_EMPTY"],
    LEAVING_EMPTY: ["GONE"],
    GONE: [],
  },
  // Dispatch truck: it waits at its door, is loaded and leaves (or leaves
  // empty)
  truck_dispatch: {
    WAITING_AT_DOOR: ["LOADING", "DEPARTING"],
    LOADING: ["DEPARTING"],
    DEPARTING: ["GONE"],
    GONE: [],
  },
  // Box: from the truck to the dispatch. Those of the 70 % go through pallet
  // and reserve; those of the 30 %, through a tote. From the reserve it can
  // also go to a tote (replenishment). When an order is cancelled, its boxes go
  // back to the active area.
  box: {
    IN_TRUCK: ["ON_RAIL"],
    ON_RAIL: ["ON_DOCK_PALLET"],
    ON_DOCK_PALLET: ["IN_STAGING"],
    IN_STAGING: ["ON_PALLET", "IN_TOTE"],
    ON_PALLET: ["IN_RESERVE"],
    IN_RESERVE: ["IN_TOTE"],
    IN_TOTE: ["IN_ACTIVE"],
    IN_ACTIVE: ["PICKED"],
    PICKED: ["ON_FLOOR_BELT", "IN_ACTIVE"],
    ON_FLOOR_BELT: ["ON_MAIN_BELT", "IN_ACTIVE"],
    ON_MAIN_BELT: ["IN_WALL_SLOT", "IN_ACTIVE"],
    IN_WALL_SLOT: ["IN_ORDER_TOTE", "IN_ACTIVE"],
    IN_ORDER_TOTE: ["PACKING"],
    PACKING: ["PACKED"],
    PACKED: ["ON_DISPATCH_BELT"],
    ON_DISPATCH_BELT: ["IN_DISPATCH_BIN"],
    IN_DISPATCH_BIN: ["LOADED"],
    LOADED: ["SHIPPED"],
    SHIPPED: [],
  },
  // Reserve pallet: it is formed at receiving, a forklift takes it to a rack
  // and, if needed, another one takes it to replenish
  pallet: {
    FORMING: ["READY"],
    READY: ["CARRIED"],
    CARRIED: ["IN_RESERVE", "DELIVERED"],
    DELIVERED: [],
    IN_RESERVE: ["CARRIED_TO_REPLENISH"],
    CARRIED_TO_REPLENISH: ["UNPACKED"],
    UNPACKED: [],
  },
  // Inbound tote: it is filled in the building strip of the warehouse, a
  // forklift takes it to the door of the elevator and it goes up to its floor
  // (those that come from taking a replenishment pallet apart are born already
  // at the door of the elevator)
  tote_in: {
    FILLING: ["READY", "AT_DOOR"],
    READY: ["CARRIED"],
    CARRIED: ["AT_DOOR"],
    AT_DOOR: ["IN_ELEVATOR"],
    IN_ELEVATOR: ["AT_FLOOR"],
    AT_FLOOR: ["EMPTY"],
    EMPTY: [],
  },
  // Outbound tote: it is filled at a wall with a complete order and goes to
  // packing
  tote_out: {
    FILLING_ORDER: ["ON_OUT_BELT"],
    ON_OUT_BELT: ["AT_PACK"],
    AT_PACK: ["CONSUMED"],
    CONSUMED: [],
  },
  // Forklift: the maintenance disruption takes it out of circulation and brings
  // it back
  forklift: {
    IDLE: ["GOING_TO_PICKUP", "MAINTENANCE"],
    GOING_TO_PICKUP: ["CARRYING", "IDLE"],
    CARRYING: ["UNLOADING"],
    UNLOADING: ["RETURNING"],
    RETURNING: ["IDLE"],
    MAINTENANCE: ["IDLE"],
  },
  // Picking operator of a floor
  worker_picker: {
    IDLE: ["WALKING_TO_SLOT"],
    // If the order is cancelled, the operator who was going to pick drops what
    // they were doing and becomes free
    WALKING_TO_SLOT: ["PICKING", "IDLE"],
    PICKING: ["PLACING_ON_BELT", "IDLE"],
    PLACING_ON_BELT: ["IDLE"],
  },
  worker_wall: {
    IDLE: ["EMPTYING_SLOT"],
    EMPTYING_SLOT: ["IDLE"],
  },
  worker_packer: {
    IDLE: ["PACKING"],
    PACKING: ["IDLE"],
  },
  // Order. It can only be cancelled while it is not complete.
  order: {
    CREATED: ["PICKING", "CANCELLED"],
    PICKING: ["CONSOLIDATING", "CANCELLED"],
    CONSOLIDATING: ["COMPLETE", "CANCELLED"],
    COMPLETE: ["PACKED"],
    PACKED: ["DISPATCHED"],
    DISPATCHED: [],
    CANCELLED: [],
  },
  // Line of an order (one SKU). It waits for stock if the active area has none.
  order_line: {
    PENDING: ["WAITING_STOCK", "PICKED"],
    WAITING_STOCK: ["PICKED"],
    PICKED: ["AT_WALL"],
    AT_WALL: [],
  },
  belt: {
    RUNNING: ["STOPPED"],
    STOPPED: ["RUNNING"],
  },
  // Slot of a consolidation wall
  wall_slot: {
    FREE: ["ASSIGNED"],
    ASSIGNED: ["COMPLETE", "FREE"],
    COMPLETE: ["EMPTYING"],
    EMPTYING: ["FREE"],
  },
  pack_station: {
    FREE: ["BUSY"],
    BUSY: ["FREE"],
  },
  dispatch_door: {
    EMPTY: ["OCCUPIED"],
    OCCUPIED: ["EMPTY"],
  },
  // Tote elevator: it takes one tote at a time up to the floor of its boxes and
  // returns empty
  elevator: {
    IDLE: ["LOADING"],
    LOADING: ["RISING"],
    RISING: ["UNLOADING"],
    UNLOADING: ["DESCENDING"],
    DESCENDING: ["IDLE"],
  },
};

// What the person sees in the inspection panel
export const STATE_LABELS = {
  ARRIVING: "Llegando",
  QUEUED: "Parqueado en el patio",
  DOCKING: "Yendo al muelle",
  UNLOADING: "Descargando",
  LEAVING_EMPTY: "Saliendo vacío",
  GONE: "Fuera de la bodega",
  WAITING_AT_DOOR: "Esperando en la puerta",
  LOADING: "Cargando",
  DEPARTING: "Saliendo",
  IN_TRUCK: "En el camión",
  ON_RAIL: "Bajando por el riel",
  ON_DOCK_PALLET: "En un pallet de descarga",
  IN_STAGING: "En la bodega de recibo",
  ON_PALLET: "En un pallet",
  IN_RESERVE: "En la reserva",
  IN_TOTE: "En una cubeta",
  IN_ACTIVE: "En el activo",
  PICKED: "Recién tomada",
  ON_FLOOR_BELT: "En la banda del piso",
  ON_MAIN_BELT: "En la banda principal",
  IN_WALL_SLOT: "En una casilla del muro",
  IN_ORDER_TOTE: "En la cubeta del pedido",
  PACKING: "Empacando",
  PACKED: "Empacada",
  ON_DISPATCH_BELT: "En la banda de despacho",
  IN_DISPATCH_BIN: "Esperando su hora de corte",
  LOADED: "Cargada en el camión",
  SHIPPED: "Despachada",
  FORMING: "Formándose",
  CARRIED: "Llevada por un montacarga",
  CARRIED_TO_REPLENISH: "Llevada a reabastecer",
  UNPACKED: "Desarmada en cubetas",
  DELIVERED: "Entregada a la bodega",
  FILLING: "Llenándose",
  READY: "Lista para llevar",
  AT_DOOR: "Esperando el elevador",
  IN_ELEVATOR: "Subiendo en el elevador",
  AT_FLOOR: "En su piso",
  EMPTY: "Vacío",
  FILLING_ORDER: "Llenándose con un pedido",
  ON_OUT_BELT: "En la banda a empaque",
  AT_PACK: "En empaque",
  CONSUMED: "Procesada",
  IDLE: "Libre",
  GOING_TO_PICKUP: "Yendo a recoger",
  CARRYING: "Llevando una carga",
  RETURNING: "Volviendo",
  MAINTENANCE: "En mantenimiento",
  WALKING_TO_SLOT: "Caminando a la posición",
  PICKING: "Tomando la caja",
  PLACING_ON_BELT: "Poniéndola en la banda",
  EMPTYING_SLOT: "Vaciando la casilla",
  CREATED: "Creado",
  CONSOLIDATING: "Consolidando",
  COMPLETE: "Completo",
  DISPATCHED: "Despachado",
  CANCELLED: "Cancelado",
  PENDING: "Pendiente",
  WAITING_STOCK: "Esperando stock",
  AT_WALL: "En el muro",
  RUNNING: "En marcha",
  STOPPED: "Detenida",
  FREE: "Libre",
  ASSIGNED: "Asignada",
  EMPTYING: "Vaciándose",
  BUSY: "Ocupada",
  OCCUPIED: "Ocupado",
  RISING: "Subiendo",
  DESCENDING: "Bajando",
};

// Words that change depending on what is being talked about: "PICKING" in an
// order is "En picking", in a person it is "Tomando la caja"
const MACHINE_LABELS = {
  order: { PICKING: "En picking", PACKED: "Empacado" },
};

export function initial_state(machine_type) {
  return Object.keys(TRANSITIONS[machine_type])[0];
}

export function can_transition(machine_type, from, to) {
  const table = TRANSITIONS[machine_type];
  return Boolean(table && table[from] && table[from].includes(to));
}

// A concrete state machine: it keeps its state and since when it has been in it
export class StateMachine {
  constructor(machine_type, now = 0) {
    if (!TRANSITIONS[machine_type]) {
      throw new Error(`Máquina de estados desconocida: ${machine_type}`);
    }
    this.machine_type = machine_type;
    this.state = initial_state(machine_type);
    this.entered_at = now;
  }

  can_go_to(next_state) {
    return can_transition(this.machine_type, this.state, next_state);
  }

  // Moves to another state; if it is not allowed, it throws an error that says
  // which transition it was
  go_to(next_state, now) {
    if (!this.can_go_to(next_state)) {
      throw new Error(
        `Transición no permitida en ${this.machine_type}: ${this.state} → ${next_state}`,
      );
    }
    this.state = next_state;
    this.entered_at = now;
  }

  // Simulated seconds it has been in the current state
  time_in_state(now) {
    return now - this.entered_at;
  }

  get label() {
    const overrides = MACHINE_LABELS[this.machine_type];
    return (overrides && overrides[this.state]) || STATE_LABELS[this.state] ||
      this.state;
  }
}
