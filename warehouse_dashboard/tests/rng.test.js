// Tests of js/rng.js: the seeded random generator (mulberry32) and the
// streams derived from it with `fork`.
//
// Where the expected values come from: a separate implementation of mulberry32
// and of the name mixing (xmur3) written in Python, outside the repository
// (docs/03-arquitectura.md, section 30.7). No expected value was taken from the
// code under test.

import { Rng } from "../js/rng.js";
import {
  assert_close,
  assert_deep_equal,
  assert_equal,
  test,
} from "./test_runner.js";

function take(rng, count) {
  return Array.from({ length: count }, () => rng.next());
}

test("la semilla 1 da la secuencia de la implementación aparte", () => {
  assert_deep_equal(take(new Rng(1), 5), [
    0.6270739405881613,
    0.002735721180215478,
    0.5274470399599522,
    0.9810509674716741,
    0.9683778982143849,
  ]);
});

test("las semillas 0 y 4294967295 (los extremos) dan su secuencia", () => {
  assert_deep_equal(take(new Rng(0), 5), [
    0.26642920868471265,
    0.0003297457005828619,
    0.2232720274478197,
    0.1462021479383111,
    0.46732782293111086,
  ]);
  assert_deep_equal(take(new Rng(4294967295), 5), [
    0.8964226141106337,
    0.189478256739676,
    0.7156526781618595,
    0.9440599093213677,
    0.8452364315744489,
  ]);
});

test("una semilla negativa se toma como su equivalente de 32 bits", () => {
  assert_deep_equal(take(new Rng(-1), 3), take(new Rng(4294967295), 3));
  assert_equal(new Rng(4294967296 + 5).seed, 5);
});

test("dos generadores con la misma semilla dan la misma secuencia", () => {
  assert_deep_equal(
    take(new Rng(20261207), 2000),
    take(new Rng(20261207), 2000),
  );
});

test("otra semilla da otra secuencia", () => {
  const first = take(new Rng(1), 20);
  const second = take(new Rng(2), 20);
  assert_equal(first.some((value, index) => value !== second[index]), true);
});

test("next() queda siempre en [0, 1)", () => {
  const rng = new Rng(7);
  for (let count = 0; count < 20000; count += 1) {
    const value = rng.next();
    if (!(value >= 0 && value < 1)) throw new Error(`fuera de rango: ${value}`);
  }
});

test("int(minimo, maximo) incluye los dos extremos y no sale de ellos", () => {
  // Expected: floor(next * 6) + 1 on the values of seed 1, from the Python
  // reference.
  const rng = new Rng(1);
  const got = Array.from({ length: 12 }, () => rng.int(1, 6));
  assert_deep_equal(got, [4, 1, 4, 6, 6, 2, 4, 5, 3, 6, 3, 3]);
  const seen = new Set();
  const wide = new Rng(3);
  for (let count = 0; count < 2000; count += 1) seen.add(wide.int(-2, 2));
  assert_deep_equal([...seen].sort((a, b) => a - b), [-2, -1, 0, 1, 2]);
});

test("float(minimo, maximo) queda en el rango pedido", () => {
  const rng = new Rng(9);
  for (let count = 0; count < 5000; count += 1) {
    const value = rng.float(10, 12.5);
    if (!(value >= 10 && value < 12.5)) throw new Error(`fuera: ${value}`);
  }
  // The first value of seed 1 is 0.6270739405881613.
  assert_close(new Rng(1).float(10, 20), 16.270739405881613, 1e-12);
});

test("chance(0) nunca y chance(1) siempre", () => {
  const rng = new Rng(5);
  for (let count = 0; count < 2000; count += 1) {
    assert_equal(rng.chance(0), false);
    assert_equal(rng.chance(1), true);
  }
  // Seed 1 gives 0.627..., 0.0027...: below 0.5 only the second one.
  const decided = new Rng(1);
  assert_equal(decided.chance(0.5), false);
  assert_equal(decided.chance(0.5), true);
});

test("pick() elige por la posición floor(next * largo)", () => {
  const rng = new Rng(1);
  const letters = "abcdef".split("");
  assert_deep_equal(
    Array.from({ length: 6 }, () => rng.pick(letters)),
    ["d", "a", "d", "f", "f", "b"],
  );
});

test("shuffle() mezcla con Fisher-Yates y no pierde ni repite elementos", () => {
  const items = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const returned = new Rng(1).shuffle(items);
  assert_equal(returned, items);
  assert_deep_equal(items, [7, 8, 3, 2, 1, 5, 9, 4, 0, 6]);
  assert_deep_equal([...items].sort((a, b) => a - b), [
    0,
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8,
    9,
  ]);
});

test("normal(media, desviación) usa Box-Muller sobre los dos primeros números", () => {
  assert_close(new Rng(1).normal(0, 1), 0.9659740590152261, 1e-12);
  assert_close(new Rng(1).normal(100, 4), 100 + 4 * 0.9659740590152261, 1e-9);
});

test("fork(nombre) da el flujo de la implementación aparte", () => {
  const cases = [
    [1, "camiones", [
      0.697873045457527,
      0.24013166152872145,
      0.47491555544547737,
    ]],
    [1, "pedidos", [
      0.1522855800576508,
      0.024239452788606286,
      0.7211069457698613,
    ]],
    [2, "camiones", [
      0.4782179200556129,
      0.852387685328722,
      0.22105812607333064,
    ]],
    [20261207, "agenda", [
      0.8835584004409611,
      0.6872489438392222,
      0.19350643642246723,
    ]],
  ];
  for (const [seed, name, expected] of cases) {
    assert_deep_equal(
      take(new Rng(seed).fork(name), 3),
      expected,
      `${seed}:${name}`,
    );
  }
});

test("consumir números de un flujo no cambia lo que da otro", () => {
  const quiet = new Rng(1);
  const reference = take(quiet.fork("camiones"), 5);

  const busy = new Rng(1);
  const orders = busy.fork("pedidos");
  const trucks = busy.fork("camiones");
  take(orders, 500);
  take(busy, 500);
  assert_deep_equal(take(trucks, 5), reference);
});

test("fork() depende del nombre y de la semilla, y no mueve al padre", () => {
  const parent = new Rng(1);
  const before = parent.state;
  parent.fork("camiones");
  assert_equal(parent.state, before);
  assert_equal(
    take(new Rng(1).fork("a"), 3).join() ===
      take(new Rng(1).fork("b"), 3).join(),
    false,
  );
  assert_equal(
    take(new Rng(1).fork("a"), 3).join() ===
      take(new Rng(2).fork("a"), 3).join(),
    false,
  );
});
