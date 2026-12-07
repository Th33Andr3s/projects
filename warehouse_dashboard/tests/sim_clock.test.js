// Tests of js/sim_clock.js and of the constants in js/config.js that the clock
// reads.
//
// Where the expected values come from: arithmetic done by hand. At 1x, one
// real second is 4 simulated seconds, and a step is 0.25 s, so 16 steps per
// real second; at 100x the frame cap of 80 steps applies. The real durations
// used are powers of two (0.5, 0.0625, 0.5078125...) so the products are exact
// in floating point and a result is never a rounding accident.

import { SimClock } from "../js/sim_clock.js";
import {
  BASE_TIME_SCALE,
  MAX_STEPS_PER_FRAME,
  SIM_START_HOUR,
  SIM_STEP_SECONDS,
  SPEED_FACTORS,
} from "../js/config.js";
import {
  assert_close,
  assert_deep_equal,
  assert_equal,
  test,
} from "./test_runner.js";

test("las constantes del reloj son las del diseño", () => {
  assert_equal(SIM_STEP_SECONDS, 0.25);
  assert_equal(BASE_TIME_SCALE, 4);
  assert_equal(MAX_STEPS_PER_FRAME, 80);
  assert_equal(SIM_START_HOUR, 6);
  assert_deep_equal(SPEED_FACTORS, [1, 2, 5, 10, 25, 50, 100]);
});

test("a 1x, 1 s real da 16 pasos de 0,25 s", () => {
  const clock = new SimClock();
  assert_equal(clock.steps_for(1), 16);
  assert_equal(clock.step_progress, 0);
});

test("a 1x, la fracción de paso sobrante se acumula para el cuadro siguiente", () => {
  const clock = new SimClock();
  // 0.015625 s real = 0.0625 s simulated = a quarter of a step.
  assert_equal(clock.steps_for(0.015625), 0);
  assert_close(clock.step_progress, 0.25, 1e-12);
  assert_equal(clock.steps_for(0.015625), 0);
  assert_equal(clock.steps_for(0.015625), 0);
  assert_equal(clock.steps_for(0.015625), 1);
  assert_close(clock.step_progress, 0, 1e-12);
});

test("la velocidad multiplica los pasos: a 2x, 5x y 10x", () => {
  for (const [factor, steps] of [[2, 32], [5, 80], [10, 80]]) {
    const clock = new SimClock();
    clock.set_speed(factor);
    assert_equal(clock.steps_for(1), steps, `velocidad ${factor}x`);
  }
  const clock = new SimClock();
  clock.set_speed(10);
  assert_equal(clock.steps_for(0.25), 40);
});

test("el tope por cuadro es de 80 pasos, ni 79 ni 81", () => {
  // At 10x, 0.5 s real = 20 s simulated = exactly 80 steps.
  const exact = new SimClock();
  exact.set_speed(10);
  assert_equal(exact.steps_for(0.5), 80);
  assert_equal(exact.step_progress, 0);

  // 0.5078125 s real = 20.3125 s simulated = 81.25 steps: capped to 80 and the
  // rest is dropped, not carried to the next frame.
  const over = new SimClock();
  over.set_speed(10);
  assert_equal(over.steps_for(0.5078125), 80);
  assert_equal(over.step_progress, 0);

  // 0.4921875 s real = 19.6875 s simulated = 78.75 steps: not capped, and the
  // remaining 0.75 of a step is kept.
  const under = new SimClock();
  under.set_speed(10);
  assert_equal(under.steps_for(0.4921875), 78);
  assert_close(under.step_progress, 0.75, 1e-12);
});

test("a 100x un cuadro largo solo avanza 80 pasos", () => {
  const clock = new SimClock();
  clock.set_speed(100);
  assert_equal(clock.steps_for(5), 80);
  assert_equal(clock.steps_for(0.0625), 80);
});

test("en pausa no hay pasos", () => {
  const clock = new SimClock();
  clock.paused = true;
  assert_equal(clock.steps_for(10), 0);
  clock.paused = false;
  assert_equal(clock.steps_for(0.0625), 1);
});

test("set_speed acepta las 7 velocidades y ninguna otra", () => {
  // A factor counts as accepted when the clock ends at it starting from two
  // different speeds, so the starting speed cannot hide a rejection.
  const accepted = [];
  for (let factor = -2; factor <= 130; factor += 1) {
    const from_one = new SimClock();
    from_one.set_speed(factor);
    const from_two = new SimClock();
    from_two.set_speed(2);
    from_two.set_speed(factor);
    if (from_one.speed_factor === factor && from_two.speed_factor === factor) {
      accepted.push(factor);
    }
  }
  assert_deep_equal(accepted, [1, 2, 5, 10, 25, 50, 100]);
  const clock = new SimClock();
  clock.set_speed(25);
  clock.set_speed(7);
  assert_equal(clock.speed_factor, 25);
  clock.set_speed("5");
  assert_equal(clock.speed_factor, 25);
});

test("step() cuenta pasos y el tiempo simulado es pasos por 0,25", () => {
  const clock = new SimClock();
  assert_equal(clock.step(), 0.25);
  assert_equal(clock.step(), 0.5);
  assert_equal(clock.steps_done, 2);
  for (let count = 0; count < 14398; count += 1) clock.step();
  assert_equal(clock.elapsed, 3600);
});

test("el reloj arranca a las 06:00 del día 1 y marca las horas siguientes", () => {
  const clock = new SimClock();
  assert_equal(clock.clock_text, "06:00");
  assert_equal(clock.day, 1);
  // 3600 s = 14400 steps.
  for (let count = 0; count < 14400; count += 1) clock.step();
  assert_equal(clock.clock_text, "07:00");
  assert_equal(clock.day, 1);
});

test("el reloj cambia de día a las 00:00 y no antes", () => {
  const before = new SimClock();
  // 17 h 59 min 59.75 s after 06:00 -> 23:59, still day 1.
  before.elapsed = 18 * 3600 - 0.25;
  assert_equal(before.clock_text, "23:59");
  assert_equal(before.day, 1);
  const after = new SimClock();
  after.elapsed = 18 * 3600;
  assert_equal(after.clock_text, "00:00");
  assert_equal(after.day, 2);
  const third = new SimClock();
  third.elapsed = 42 * 3600 + 30 * 60;
  assert_equal(third.clock_text, "00:30");
  assert_equal(third.day, 3);
});

test("reset() deja el reloj como nuevo", () => {
  const clock = new SimClock();
  clock.set_speed(50);
  clock.paused = true;
  for (let count = 0; count < 10; count += 1) clock.step();
  clock.reset();
  assert_equal(clock.elapsed, 0);
  assert_equal(clock.steps_done, 0);
  assert_equal(clock.speed_factor, 1);
  assert_equal(clock.paused, false);
  assert_equal(clock.step_progress, 0);
});
