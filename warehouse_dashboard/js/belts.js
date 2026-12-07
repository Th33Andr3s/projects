// A conveyor belt: a path with elements on top that move at the belt speed
// without passing the one ahead and without touching it. If something blocks (a
// stopped belt, a full exit, a gate that does not let through), the ones behind
// pile up.
//
// The elements (boxes, totes, parcels) have `belt_length`, which is what they
// take up on the belt, and the fields `s` (distance traveled), `belt` and
// `gate_index`, which the belt manages.
//
// The gates (`gates`) are points of the belt where it is decided what each
// arriving element does: go on ("pass"), stay waiting ("hold") or leave the
// belt because someone takes it ("take"). They make the consolidation walls,
// the packing stations and the dispatch doors possible without the belt knowing
// anything about them.

import { StateMachine } from "./state_machines.js";
import { sample_path } from "./path_tools.js";
import { describe_duration } from "./entities.js";

// Minimum gap between one element and the next, besides half of what each one
// measures (meters)
const ITEM_GAP = 0.12;

export class Belt {
  constructor(id, kind, path, get_speed) {
    this.id = id;
    this.kind = kind;
    this.path = path;
    this.get_speed = get_speed;
    this.machine = new StateMachine("belt", 0);
    // From front to back: the first one is the one with the largest `s`
    this.items = [];
    this.gates = [];
    // What to do with an element that reaches the end: returns true if someone
    // took it
    this.on_end = null;
    // True if there are elements and none moved in the last step while the belt
    // is running (the belt is jammed)
    this.is_stalled = false;
    this.stalled_since = null;
    this.scratch = { x: 0, y: 0, z: 0, yaw: 0 };
    this.entity_type = "belt";
  }

  get is_running() {
    return this.machine.state === "RUNNING";
  }

  get count() {
    return this.items.length;
  }

  set_running(running, now) {
    const next = running ? "RUNNING" : "STOPPED";
    if (this.machine.state !== next) this.machine.go_to(next, now);
  }

  // What the inspection panel shows
  get_info(now) {
    const names = {
      rail: "Riel de descarga",
      tote_in: "Banda de cubetas al elevador",
      floor: "Banda de piso",
      main: "Banda principal",
      tote_out: "Banda de salida de muros",
      pack: "Banda de alimentación de empaque",
      dispatch: "Banda de despacho",
      door: "Carril de puerta",
    };
    const type = names[this.kind] || "Banda";
    const state = this.machine.label + (this.is_stalled ? " (atascada)" : "");
    return {
      type,
      id_text: `${type} ${this.id}`,
      state,
      destination: "Siguiente etapa del flujo",
      order: "—",
      time_in_state: describe_duration(this.machine.time_in_state(now)),
      extra: [["Elementos encima", String(this.items.length)]],
    };
  }

  // The gates are sorted by distance from the start; an element only looks at
  // the next one it meets
  add_gate(gate) {
    this.gates.push(gate);
    this.gates.sort((first, second) => first.s - second.s);
  }

  // Does an element of length `length` centered at `s` fit, without touching
  // the others?
  has_space_at(s, length) {
    for (const other of this.items) {
      if (Math.abs(other.s - s) < (other.belt_length + length) / 2 + ITEM_GAP) {
        return false;
      }
    }
    return true;
  }

  // Puts the element on the belt at `s` meters from the start if there is room.
  // Returns whether it succeeded.
  try_insert(item, s, _now) {
    if (!this.has_space_at(s, item.belt_length)) return false;
    item.s = s;
    item.belt = this;
    item.gate_index = this.gates.findIndex((gate) => gate.s > s);
    if (item.gate_index < 0) item.gate_index = this.gates.length;
    let position = 0;
    while (position < this.items.length && this.items[position].s > s) {
      position += 1;
    }
    this.items.splice(position, 0, item);
    this.place(item);
    // A box that enters does not start from the previous point it had on
    // another belt
    item.teleport(item.x, item.y, item.z, item.yaw);
    this.is_stalled = false;
    this.stalled_since = null;
    return true;
  }

  remove(item) {
    const position = this.items.indexOf(item);
    if (position >= 0) this.items.splice(position, 1);
    if (item.belt === this) item.belt = null;
  }

  // Writes the position of the element from its `s`
  place(item) {
    sample_path(this.path, item.s, this.scratch);
    item.set_position(
      this.scratch.x,
      this.scratch.y,
      this.scratch.z,
      this.scratch.yaw,
    );
  }

  update(dt, now) {
    const items = this.items;
    const speed = this.is_running ? this.get_speed(this) : 0;
    const taken = [];
    let moved = false;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      let limit = this.path.length;
      if (index > 0) {
        const ahead = items[index - 1];
        limit = Math.min(
          limit,
          ahead.s - (ahead.belt_length + item.belt_length) / 2 - ITEM_GAP,
        );
      }
      let target = Math.max(item.s, Math.min(item.s + speed * dt, limit));
      let removed = false;
      // Gates: what the element does is decided when it reaches the next one it
      // meets (a paused belt decides nothing)
      while (speed > 0 && item.gate_index < this.gates.length) {
        const gate = this.gates[item.gate_index];
        if (target < gate.s) break;
        const decision = gate.handle(item, this, now);
        if (decision === "pass") {
          item.gate_index += 1;
        } else if (decision === "take") {
          removed = true;
          break;
        } else {
          target = Math.min(target, Math.max(item.s, gate.s));
          break;
        }
      }
      if (removed) {
        taken.push(item);
        continue;
      }
      // At the end of the belt, the next link decides whether to take it
      if (
        speed > 0 && target >= this.path.length - 1e-9 && this.on_end &&
        this.on_end(item, this, now)
      ) {
        taken.push(item);
        continue;
      }
      if (target > item.s + 1e-9) moved = true;
      item.s = target;
      this.place(item);
    }
    taken.forEach((item) => this.remove(item));
    const stalled = speed > 0 && items.length > 0 && !moved;
    if (stalled && !this.is_stalled) this.stalled_since = now;
    if (!stalled) this.stalled_since = null;
    this.is_stalled = stalled;
  }
}
