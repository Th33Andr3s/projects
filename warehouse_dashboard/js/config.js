// Every operating constant of the simulation lives here. There are two kinds:
// - The fixed constants (simulation step, time scale, SKUs, floors): exported
//   one by one.
// - The parameters with a slider (PARAMETERS): they have a default value, a
//   range and a step, and the Config class stores them and notifies whoever
//   listens when one changes. Changes apply without restarting.

// ---- Fixed constants ----
// Each step of the simulation advances this much simulated time
export const SIM_STEP_SECONDS = 0.25;
// At 1x this many simulated seconds pass per real second
export const BASE_TIME_SCALE = 4;
// At 100x a whole day (24 simulated hours) passes in about 3.5 real minutes
export const SPEED_FACTORS = [1, 2, 5, 10, 25, 50, 100];
// Cap on steps per frame: it avoids freezing the page if the machine cannot
// keep up at 10x
export const MAX_STEPS_PER_FRAME = 80;
// The simulated clock starts at this hour
export const SIM_START_HOUR = 6;
// The first truck of the first day reaches the barrier at this many simulated
// seconds, so as not to wait hours for something to happen
export const FIRST_TRUCK_SECONDS = 40;
// Receiving docks (the person enables or blocks them from the yard panel)
export const DOCK_COUNT = 10;

// Floors of the active multilevel. Which product goes on each floor and in what
// proportion is decided by the layout of the active area (active_layout.js)
export const FLOOR_COUNT = 8;
// An incomplete pallet leaves anyway if this many seconds pass without more
// boxes of its SKU arriving (with 20 SKUs, each truck brings few of each)
export const PALLET_FLUSH_SECONDS = 600;
// Duration of the order spike and how much it multiplies the rate
export const ORDER_SPIKE_SECONDS = 120;
export const ORDER_SPIKE_FACTOR = 5;
// If a box waits for a wall slot and none is freed in this time, the jam is
// reported
export const WALL_JAM_SECONDS = 120;

// An inbound tote, when a pallet is taken apart next to the elevator, holds up
// to this many boxes
export const TOTE_CAPACITY = 10;
// Speed of the unloading rails (m/s); the other belts follow the slider
export const RAIL_SPEED = 0.8;

// ---- Parameters with a slider ----
// group: which panel section it goes in. unit: what is shown next to the value.
// input: "number" asks for the value in an open field (no slider) when there is
// no natural cap; hint is the help text of that field.
export const PARAMETER_GROUPS = [
  { key: "receiving", label: "Recibo" },
  { key: "reserve", label: "Reserva y reabasto" },
  { key: "coordinator", label: "Coordinador de recibo" },
  { key: "orders", label: "Pedidos" },
  { key: "belts", label: "Bandas" },
  { key: "walls_packing", label: "Muros y empaque" },
  { key: "dispatch", label: "Despacho" },
];

export const PARAMETERS = [
  {
    key: "boxes_per_truck",
    label: "Cajas por camión",
    unit: "",
    group: "receiving",
    default: 120,
    min: 20,
    max: 300,
    step: 5,
  },
  {
    key: "staging_capacity",
    label: "Capacidad de la bodega de stock",
    unit: "cajas",
    group: "receiving",
    default: 100000,
    min: 5000,
    max: 100000,
    step: 5000,
  },
  {
    key: "dock_forklift_count",
    label: "Montacargas de muelle a stock",
    unit: "",
    group: "receiving",
    default: 10,
    min: 1,
    max: 10,
    step: 1,
  },
  {
    key: "staging_release_per_minute",
    label: "Reparto de stock a reserva",
    unit: "cajas/min",
    group: "receiving",
    default: 90,
    min: 10,
    max: 300,
    step: 10,
  },
  {
    key: "coordinator_cover_hours",
    label: "Horas de pedidos que debe cubrir la mercancía",
    unit: "h",
    group: "coordinator",
    default: 8,
    min: 1,
    max: 48,
    step: 1,
  },
  {
    key: "coordinator_max_trucks",
    label: "Camiones pedidos en camino a la vez (0 lo apaga)",
    unit: "",
    group: "coordinator",
    default: 6,
    min: 0,
    max: 20,
    step: 1,
  },
  {
    key: "coordinator_max_urgent",
    label: "Camiones urgentes a la vez",
    unit: "",
    group: "coordinator",
    default: 3,
    min: 0,
    max: 10,
    step: 1,
  },
  {
    key: "pallet_size",
    label: "Tamaño de pallet",
    unit: "cajas",
    group: "reserve",
    default: 50,
    min: 10,
    max: 60,
    step: 5,
  },
  {
    key: "forklift_count",
    label: "Montacargas de stock a reserva",
    unit: "",
    group: "reserve",
    default: 10,
    min: 1,
    max: 10,
    step: 1,
  },
  {
    key: "reserve_capacity",
    label: "Capacidad de la reserva",
    unit: "cajas",
    group: "reserve",
    default: 50000,
    min: 5000,
    max: 50000,
    step: 1000,
  },
  {
    key: "replen_forklift_count",
    label: "Montacargas de reserva a activo",
    unit: "",
    group: "reserve",
    default: 10,
    min: 1,
    max: 10,
    step: 1,
  },
  {
    key: "active_capacity",
    label: "Capacidad del activo",
    unit: "cajas",
    group: "reserve",
    default: 25000,
    min: 4000,
    max: 25000,
    step: 1000,
  },
  {
    key: "replenish_threshold",
    label: "Reabasto cuando un producto baja de (% de lo que le cabe)",
    unit: "%",
    group: "reserve",
    default: 40,
    min: 5,
    max: 90,
    step: 5,
  },
  {
    key: "replenish_target",
    label: "Reabasto hasta llenarlo al (% de lo que le cabe)",
    unit: "%",
    group: "reserve",
    default: 75,
    min: 20,
    max: 100,
    step: 5,
  },
  {
    key: "orders_per_minute",
    label: "Pedidos por minuto",
    unit: "",
    group: "orders",
    default: 0.8,
    min: 0.1,
    max: 20,
    step: 0.1,
  },
  {
    key: "max_order_lines",
    label: "Líneas máximas por pedido",
    unit: "",
    group: "orders",
    default: 4,
    min: 1,
    max: 8,
    step: 1,
  },
  {
    key: "pickers_per_floor",
    label: "Operarios de picking por piso",
    unit: "",
    group: "orders",
    default: 1,
    min: 1,
    max: Infinity,
    step: 1,
    input: "number",
    hint:
      "Sin tope: escribe la cantidad. Con cifras muy altas la simulación se vuelve lenta.",
  },
  {
    key: "blocked_order_alert_seconds",
    label: "Alerta de pedido bloqueado",
    unit: "s",
    group: "orders",
    default: 300,
    min: 60,
    max: 1800,
    step: 30,
  },
  {
    key: "belt_speed",
    label: "Velocidad de las bandas",
    unit: "m/s",
    group: "belts",
    default: 0.6,
    min: 0.2,
    max: 1.5,
    step: 0.1,
  },
  {
    key: "wall_count",
    label: "Muros de consolidación",
    unit: "",
    group: "walls_packing",
    default: 3,
    min: 1,
    max: 6,
    step: 1,
  },
  {
    key: "slots_per_wall",
    label: "Casillas por muro",
    unit: "",
    group: "walls_packing",
    default: 10,
    min: 4,
    max: 20,
    step: 2,
  },
  {
    key: "pack_station_count",
    label: "Estaciones de empaque",
    unit: "",
    group: "walls_packing",
    default: 3,
    min: 1,
    max: 8,
    step: 1,
  },
  {
    key: "pack_seconds",
    label: "Tiempo de empaque",
    unit: "s",
    group: "walls_packing",
    default: 25,
    min: 5,
    max: 90,
    step: 5,
  },
  {
    key: "door_count",
    label: "Puertas de despacho",
    unit: "",
    group: "dispatch",
    default: 6,
    min: 1,
    max: 6,
    step: 1,
  },
  {
    key: "dispatch_truck_capacity",
    label: "Cajas por camión de despacho",
    unit: "cajas",
    group: "dispatch",
    default: 200,
    min: 20,
    max: 400,
    step: 10,
  },
];

const PARAMETER_BY_KEY = new Map(
  PARAMETERS.map((parameter) => [parameter.key, parameter]),
);

// How many decimals a step has (0.5 -> 1; 10 -> 0)
function step_decimals(step) {
  const text = String(step);
  return text.includes(".") ? text.split(".")[1].length : 0;
}

export function clamp_parameter(parameter, value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return parameter.default;
  const stepped =
    Math.round((number - parameter.min) / parameter.step) * parameter.step +
    parameter.min;
  const bounded = Math.min(parameter.max, Math.max(parameter.min, stepped));
  return Number(bounded.toFixed(step_decimals(parameter.step)));
}

export class Config {
  constructor() {
    this.values = {};
    this.listeners = new Set();
    this.reset();
  }

  get(key) {
    return this.values[key];
  }

  // Changes a parameter (adjusted to the range and the step) and notifies.
  // Returns the value that was set.
  set(key, value) {
    const parameter = PARAMETER_BY_KEY.get(key);
    if (!parameter) return undefined;
    const next = clamp_parameter(parameter, value);
    if (this.values[key] !== next) {
      this.values[key] = next;
      this.listeners.forEach((listener) => listener(key, next));
    }
    return next;
  }

  reset() {
    PARAMETERS.forEach((parameter) =>
      this.set(parameter.key, parameter.default)
    );
  }

  // Every time a parameter changes, `listener(key, value)` is called. Returns
  // the function that stops listening.
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  to_json() {
    return { ...this.values };
  }

  // Loads saved values; whatever is not recognized or is not a number is
  // ignored
  load(saved) {
    if (!saved || typeof saved !== "object") return;
    PARAMETERS.forEach((parameter) => {
      if (Object.prototype.hasOwnProperty.call(saved, parameter.key)) {
        this.set(parameter.key, saved[parameter.key]);
      }
    });
  }
}
