// The barriers of the gatehouses, toll-booth style: each lane has a barrier
// that rises when the truck waiting in front has already registered and drops
// as soon as it passes. A lane serves one truck at a time; the others wait
// their turn.
//
// The simulation only keeps the state of each barrier (how far it is raised);
// the drawing paints it with that number.

import { GATES } from "./layout.js";

// How long the registration takes with the truck stopped before the barrier
// starts to rise, and how long it takes to rise or drop
const REGISTER_SECONDS = 1.2;
const MOVE_SECONDS = 1.0;

export class GateLane {
  // gate: "west" or "east"; direction: "in" (enters the site) or "out" (leaves)
  constructor(gate_key, direction) {
    const gate = GATES[gate_key];
    this.kind = "gate_lane";
    this.id = `${gate_key}_${direction}`;
    this.gate_key = gate_key;
    this.direction = direction;
    this.label = `${gate.label} · carril de ${
      direction === "in" ? "entrada" : "salida"
    }`;
    this.x = gate.x;
    this.y = 1;
    this.z = direction === "in" ? gate.in_lane_z : gate.out_lane_z;
    this.stop_x = direction === "in" ? gate.in_stop_x : gate.out_stop_x;
    this.occupant = null;
    // How far the barrier is raised: 0 closed, 1 fully open
    this.progress = 0;
    this.timer = 0;
    this.machine = null;
    this.order = null;
  }

  // A truck asks for the lane; it gets it if it is free (or already its own).
  // Returns whether it has it.
  try_claim(truck) {
    if (this.occupant === null || this.occupant === truck) {
      this.occupant = truck;
      return true;
    }
    return false;
  }

  is_open_for(truck) {
    return this.occupant === truck && this.progress >= 1;
  }

  // The truck has already passed: the barrier starts to drop
  release(truck) {
    if (this.occupant === truck) this.occupant = null;
  }

  update(dt) {
    if (this.occupant) {
      this.timer += dt;
      if (this.timer >= REGISTER_SECONDS) {
        this.progress = Math.min(1, this.progress + dt / MOVE_SECONDS);
      }
    } else {
      this.timer = 0;
      this.progress = Math.max(0, this.progress - dt / MOVE_SECONDS);
    }
  }

  get state_label() {
    if (this.progress >= 1) return "Abierta";
    if (this.progress <= 0) {
      return this.occupant ? "Registrando el camión" : "Cerrada";
    }
    return this.occupant ? "Subiendo" : "Bajando";
  }

  get_info() {
    return {
      type: "Talanquera",
      id_text: this.label,
      state: this.state_label,
      destination: this.direction === "in"
        ? "Parqueadero y muelles"
        : "Carretera",
      order: "—",
      time_in_state: "—",
      extra: [[
        "Camión en el carril",
        this.occupant ? `Camión ${this.occupant.id}` : "ninguno",
      ]],
    };
  }
}

export function build_gate_lanes() {
  return {
    west_in: new GateLane("west", "in"),
    west_out: new GateLane("west", "out"),
    east_in: new GateLane("east", "in"),
    east_out: new GateLane("east", "out"),
  };
}
