// Tests of js/cutoffs.js: the dispatch cut-off times and the 60-minute rule.
//
// Where the expected values come from: a table made by hand. Simulation time
// counts seconds from 06:00 of day 1, so midnight of day 1 is -21,600 s and
// midnight of day 2 is 64,800 s. The factory cut-offs (03:00, 09:00, 12:00,
// 18:00 and 20:00) are, in seconds of the simulation: -10,800 (03:00 of day 1),
// 10,800 (09:00), 21,600 (12:00), 43,200 (18:00), 50,400 (20:00) and 75,600
// (03:00 of day 2). Each one is "minutes of the day * 60 - 21,600 + 86,400 per
// day".

import {
  assigned_cutoff,
  CUTOFF_MARGIN_SECONDS,
  day_index,
  day_start_time,
  DEFAULT_CUTOFFS,
  format_cutoff,
  MAX_CUTOFFS,
  next_cutoff_after,
  normalize_cutoffs,
  parse_cutoff,
} from "../js/cutoffs.js";
import {
  assert_deep_equal,
  assert_equal,
  assert_throws,
  test,
} from "./test_runner.js";

test("los cortes de fábrica son 03:00, 09:00, 12:00, 18:00 y 20:00", () => {
  assert_deep_equal(DEFAULT_CUTOFFS, [180, 540, 720, 1080, 1200]);
  assert_deep_equal(DEFAULT_CUTOFFS.map(format_cutoff), [
    "03:00",
    "09:00",
    "12:00",
    "18:00",
    "20:00",
  ]);
  assert_equal(CUTOFF_MARGIN_SECONDS, 3600);
  assert_equal(MAX_CUTOFFS, 24);
});

test("el día de la simulación y el segundo en que empieza", () => {
  assert_equal(day_start_time(1), -21600);
  assert_equal(day_start_time(2), 64800);
  assert_equal(day_start_time(3), 151200);
  assert_equal(day_index(0), 1);
  assert_equal(day_index(-21600), 1);
  assert_equal(day_index(-21601), 0);
  assert_equal(day_index(64799), 1);
  assert_equal(day_index(64800), 2);
  assert_equal(day_index(151199), 2);
  assert_equal(day_index(151200), 3);
});

test("regla de los 60 minutos: a 3.601 s del corte sale en él; a 3.600 y 3.599 s, en el siguiente", () => {
  // Cut-off 09:00 of day 1 is at 10,800 s; the next one (12:00) at 21,600 s.
  assert_equal(assigned_cutoff(10800 - 3601, DEFAULT_CUTOFFS), 10800);
  assert_equal(assigned_cutoff(10800 - 3600, DEFAULT_CUTOFFS), 21600);
  assert_equal(assigned_cutoff(10800 - 3599, DEFAULT_CUTOFFS), 21600);
  assert_equal(assigned_cutoff(10800, DEFAULT_CUTOFFS), 21600);
  assert_equal(assigned_cutoff(10800 + 1, DEFAULT_CUTOFFS), 21600);
});

test("el primer pedido del día 1 (a las 06:00) toma el corte de las 09:00 solo si falta más de una hora", () => {
  // 06:00 is time 0: 09:00 is 10,800 s away, more than 3,600 s.
  assert_equal(assigned_cutoff(0, DEFAULT_CUTOFFS), 10800);
  // 08:00 (7,200 s) is exactly 3,600 s from the 09:00 cut-off: it goes to 12:00.
  assert_equal(assigned_cutoff(7200, DEFAULT_CUTOFFS), 21600);
});

test("next_cutoff_after con margen 0 es estrictamente posterior", () => {
  assert_equal(next_cutoff_after(10799, DEFAULT_CUTOFFS), 10800);
  assert_equal(next_cutoff_after(10800, DEFAULT_CUTOFFS), 21600);
  assert_equal(next_cutoff_after(10801, DEFAULT_CUTOFFS), 21600);
  assert_equal(next_cutoff_after(0, DEFAULT_CUTOFFS), 10800);
});

test("pasada la última hora de corte del día, el siguiente es el primero del día siguiente", () => {
  // 20:00 of day 1 is 50,400 s. After it comes 03:00 of day 2: 75,600 s.
  assert_equal(next_cutoff_after(50400, DEFAULT_CUTOFFS), 75600);
  assert_equal(next_cutoff_after(60000, DEFAULT_CUTOFFS), 75600);
  assert_equal(assigned_cutoff(50400 - 3601, DEFAULT_CUTOFFS), 50400);
  assert_equal(assigned_cutoff(50400 - 3600, DEFAULT_CUTOFFS), 75600);
});

test("antes de las 06:00 el día empezó antes del reloj: el corte de las 03:00 del día 1 es negativo", () => {
  assert_equal(next_cutoff_after(-20000, DEFAULT_CUTOFFS), -10800);
  assert_equal(next_cutoff_after(-10800, DEFAULT_CUTOFFS), 10800);
});

test("varios días después se sigue contando desde la medianoche de ese día", () => {
  // Day 6 starts at 5 * 86,400 - 21,600 = 410,400 s. At 433,000 s it is 06:16
  // of day 6, and the next cut-off is 09:00 of that day: 410,400 + 32,400.
  assert_equal(day_index(433000), 6);
  assert_equal(next_cutoff_after(433000, DEFAULT_CUTOFFS), 442800);
  assert_equal(assigned_cutoff(433000, DEFAULT_CUTOFFS), 442800);
  assert_equal(assigned_cutoff(442800 - 3600, DEFAULT_CUTOFFS), 453600);
});

test("con otras horas de corte la regla es la misma", () => {
  // One cut-off a day, at 23:59 (1,439 minutes): 86,340 - 21,600 = 64,740 s.
  assert_equal(next_cutoff_after(0, [1439]), 64740);
  assert_equal(assigned_cutoff(64740 - 3601, [1439]), 64740);
  assert_equal(assigned_cutoff(64740 - 3600, [1439]), 64740 + 86400);
});

test("sin ninguna hora de corte no hay siguiente y lanza error", async () => {
  await assert_throws(() => next_cutoff_after(0, []));
});

test("normalize_cutoffs ordena, quita repetidas e inválidas y redondea", () => {
  assert_deep_equal(normalize_cutoffs([1200, 180, 180, 540]), [180, 540, 1200]);
  assert_deep_equal(
    normalize_cutoffs(["540", 179.6, -1, 1440, 1439, NaN, "abc"]),
    [180, 540, 1439],
  );
  assert_deep_equal(normalize_cutoffs([0, 1439]), [0, 1439]);
});

test("normalize_cutoffs sin ninguna válida da las de fábrica, y recorta a 24", () => {
  assert_deep_equal(normalize_cutoffs([]), DEFAULT_CUTOFFS);
  assert_deep_equal(normalize_cutoffs(null), DEFAULT_CUTOFFS);
  assert_deep_equal(normalize_cutoffs("540"), DEFAULT_CUTOFFS);
  assert_deep_equal(normalize_cutoffs([-5, 1500]), DEFAULT_CUTOFFS);
  const thirty = Array.from({ length: 30 }, (_, index) => index * 10);
  assert_deep_equal(normalize_cutoffs(thirty), thirty.slice(0, 24));
  assert_equal(normalize_cutoffs(thirty).length, 24);
  // The default list is a copy: changing the result does not change it.
  normalize_cutoffs([]).push(7);
  assert_deep_equal(DEFAULT_CUTOFFS, [180, 540, 720, 1080, 1200]);
});

test("format_cutoff y parse_cutoff son inversas y rechazan lo inválido", () => {
  assert_equal(format_cutoff(0), "00:00");
  assert_equal(format_cutoff(545), "09:05");
  assert_equal(format_cutoff(1439), "23:59");
  assert_equal(parse_cutoff("09:05"), 545);
  assert_equal(parse_cutoff("9:05"), 545);
  assert_equal(parse_cutoff(" 07:30 "), 450);
  assert_equal(parse_cutoff("00:00"), 0);
  assert_equal(parse_cutoff("23:59"), 1439);
  assert_equal(parse_cutoff("24:00"), null);
  assert_equal(parse_cutoff("12:60"), null);
  assert_equal(parse_cutoff("12:5"), null);
  assert_equal(parse_cutoff("abc"), null);
  assert_equal(parse_cutoff(""), null);
  assert_equal(parse_cutoff(undefined), null);
  for (let minutes = 0; minutes < 1440; minutes += 1) {
    assert_equal(parse_cutoff(format_cutoff(minutes)), minutes);
  }
});
