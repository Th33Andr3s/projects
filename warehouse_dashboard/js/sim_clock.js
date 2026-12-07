// The clock of the simulation. It is independent of the real clock: it keeps
// the simulated seconds, has a speed factor (1x, 2x, 5x, 10x) and a pause, and
// converts the real time that passed between two frames into how many
// simulation steps must advance. At 1x BASE_TIME_SCALE simulated seconds pass
// per real second.

import {
  BASE_TIME_SCALE,
  MAX_STEPS_PER_FRAME,
  SIM_START_HOUR,
  SIM_STEP_SECONDS,
  SPEED_FACTORS,
} from "./config.js";

export class SimClock {
  constructor() {
    this.reset();
  }

  reset() {
    // Simulated seconds since SIM_START_HOUR of the first day
    this.elapsed = 0;
    this.speed_factor = 1;
    this.paused = false;
    // Simulated time still to be converted into whole steps
    this.accumulator = 0;
    this.steps_done = 0;
  }

  set_speed(factor) {
    if (SPEED_FACTORS.includes(factor)) this.speed_factor = factor;
  }

  // The steps due for `real_seconds` real seconds. With a cap per frame: if the
  // page froze, it does not try to catch up all at once (that would freeze the
  // page at 10x), it simply goes on from now.
  steps_for(real_seconds) {
    if (this.paused) return 0;
    this.accumulator += real_seconds * BASE_TIME_SCALE * this.speed_factor;
    let steps = Math.floor(this.accumulator / SIM_STEP_SECONDS);
    this.accumulator -= steps * SIM_STEP_SECONDS;
    if (steps > MAX_STEPS_PER_FRAME) {
      steps = MAX_STEPS_PER_FRAME;
      this.accumulator = 0;
    }
    return steps;
  }

  // How far into the current step we are (from 0 to 1): the drawing
  // interpolates with this
  get step_progress() {
    return this.accumulator / SIM_STEP_SECONDS;
  }

  // Takes a step: advances the simulated time and returns the new time
  step() {
    this.steps_done += 1;
    this.elapsed = this.steps_done * SIM_STEP_SECONDS;
    return this.elapsed;
  }

  // The hour of the simulated clock as "HH:MM" (with SIM_START_HOUR as the
  // start hour)
  get clock_text() {
    const total_minutes = Math.floor(this.elapsed / 60) + SIM_START_HOUR * 60;
    const minutes_of_day = total_minutes % 1440;
    const hours = Math.floor(minutes_of_day / 60);
    return `${String(hours).padStart(2, "0")}:${
      String(minutes_of_day % 60).padStart(2, "0")
    }`;
  }

  // Simulated day, starting at 1
  get day() {
    return Math.floor(
      (Math.floor(this.elapsed / 60) + SIM_START_HOUR * 60) / 1440,
    ) + 1;
  }
}
