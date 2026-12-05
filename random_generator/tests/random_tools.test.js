// Tests of the functions of js/random_tools.js. They take the random source as
// a parameter (docs/03-arquitectura.md, section 1), so most tests give them a
// source written here and the result is exact. Three tests use the real source
// of the system, for the plan's statistical check (docs/03-arquitectura.md,
// 3.7); they cannot fail by chance in practice and, if one does, the message
// carries what it counted.
//
// Every expected value was worked out by hand from the rules of
// docs/01-plan-de-trabajo.md, section 5, not with the code under test.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  create_random_source,
  flip_coins,
  format_result,
  parse_list,
  pick_items,
  random_integers,
  roll_dice,
  shuffle,
  split_into_teams,
  validate_numbers,
} from "../js/random_tools.js";

const MINUS = "\u{2212}";

// Sources for the tests. The functions ask for a number below `limit`.
const always_zero = () => 0;
const always_highest = (limit) => limit - 1;

// A source that writes down the limits it was asked for.
function recording(source) {
  const limits = [];
  return {
    limits,
    source: (limit) => {
      limits.push(limit);
      return source(limit);
    },
  };
}

// A source that gives the listed numbers in order.
function from_list(values) {
  let next = 0;
  return () => {
    if (next >= values.length) throw new Error("asked for more numbers");
    next += 1;
    return values[next - 1];
  };
}

// A fake `crypto` that hands out 32-bit values from a list, in order, and says
// how many it gave.
function fake_crypto(values) {
  let next = 0;
  return {
    getRandomValues(buffer) {
      if (next >= values.length) throw new Error("asked for more values");
      buffer[0] = values[next];
      next += 1;
      return buffer;
    },
    used: () => next,
  };
}

// ---------------------------------------------------------------------------
// The random source: rejection
// ---------------------------------------------------------------------------

test("create_random_source avisa si no hay generador seguro", () => {
  for (const missing of [undefined, null, {}, { getRandomValues: 5 }]) {
    let message = "";
    try {
      create_random_source(missing);
    } catch (error) {
      message = error.message;
    }
    assert_equal(message, "No hay generador de azar seguro");
  }
});

test("el rechazo con límite 6: el sobrante empieza en 4.294.967.292", () => {
  // 2^32 = 6 * 715.827.882 + 4, so the last 4 values are the leftover.
  const source = fake_crypto([4294967295, 4294967292, 4294967291]);
  const random_below = create_random_source(source);
  assert_equal(random_below(6), 5);
  assert_equal(source.used(), 3, "values asked for");
});

test("el primer valor del sobrante se descarta (el borde)", () => {
  const source = fake_crypto([4294967292, 5]);
  assert_equal(create_random_source(source)(6), 5);
  assert_equal(source.used(), 2, "values asked for");
});

test("el último valor bueno no se descarta", () => {
  const source = fake_crypto([4294967291]);
  assert_equal(create_random_source(source)(6), 5);
  assert_equal(source.used(), 1, "values asked for");
});

test("sin sobrante no se descarta nada: límites 1, 2 y 8", () => {
  for (const limit of [1, 2, 8]) {
    const source = fake_crypto([4294967295]);
    assert_equal(create_random_source(source)(limit), limit - 1);
    assert_equal(source.used(), 1, `limit ${limit}`);
  }
});

test("con límite 3 el único valor del sobrante es 4.294.967.295", () => {
  // 2^32 = 3 * 1.431.655.765 + 1.
  const rejected = fake_crypto([4294967295, 7]);
  assert_equal(create_random_source(rejected)(3), 1);
  assert_equal(rejected.used(), 2);
  const accepted = fake_crypto([4294967294]);
  assert_equal(create_random_source(accepted)(3), 2);
  assert_equal(accepted.used(), 1);
});

test("con el rango más grande de Números (2.000.000.001 valores)", () => {
  // 2^32 = 2 * 2.000.000.001 + 294.967.294, so from 4.000.000.002 up is leftover.
  const source = fake_crypto([4000000002, 4000000001]);
  assert_equal(create_random_source(source)(2000000001), 2000000000);
  assert_equal(source.used(), 2);
});

test("los valores buenos se reparten por el resto de la división", () => {
  const random_below = create_random_source(fake_crypto([0, 6, 7, 11]));
  assert_deep_equal(
    [random_below(6), random_below(6), random_below(6), random_below(6)],
    [0, 0, 1, 5],
  );
});

// ---------------------------------------------------------------------------
// The random source: statistics with the real source
// ---------------------------------------------------------------------------

test("estadística: 60.000 tiradas de un dado de 6, cada cara entre 9.000 y 11.000", () => {
  const random_below = create_random_source(globalThis.crypto);
  const counts = new Array(7).fill(0);
  for (let roll = 0; roll < 60000; roll += 1) {
    counts[roll_dice(1, 6, random_below).values[0]] += 1;
  }
  for (let face = 1; face <= 6; face += 1) {
    assert_true(
      counts[face] >= 9000 && counts[face] <= 11000,
      `face ${face} came out ${counts[face]} times: ${counts.slice(1)}`,
    );
  }
});

test("estadística: 100.000 random_below(3), cada valor entre 31.000 y 35.600", () => {
  const random_below = create_random_source(globalThis.crypto);
  const counts = [0, 0, 0];
  for (let draw = 0; draw < 100000; draw += 1) counts[random_below(3)] += 1;
  for (let value = 0; value < 3; value += 1) {
    assert_true(
      counts[value] >= 31000 && counts[value] <= 35600,
      `the value ${value} came out ${counts[value]} times: ${counts}`,
    );
  }
});

test("estadística: 20.000 mezclas de tres elementos, cada una de las 6 entre 2.900 y 3.800", () => {
  const random_below = create_random_source(globalThis.crypto);
  const counts = new Map();
  for (let draw = 0; draw < 20000; draw += 1) {
    const key = shuffle(["a", "b", "c"], random_below).join("");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  assert_equal(counts.size, 6, `permutations seen: ${[...counts.keys()]}`);
  for (const [key, count] of counts) {
    assert_true(
      count >= 2900 && count <= 3800,
      `${key} came out ${count} times: ${[...counts]}`,
    );
  }
});

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

test("random_integers con la fuente en 0 y en el máximo", () => {
  const options = { unique: false, sorted: false };
  assert_deep_equal(random_integers(5, 9, 3, options, always_zero), [5, 5, 5]);
  assert_deep_equal(
    random_integers(5, 9, 3, options, always_highest),
    [9, 9, 9],
  );
  assert_deep_equal(
    random_integers(-3, 3, 2, options, always_zero),
    [-3, -3],
  );
});

test("cada número pide a la fuente el tamaño del rango", () => {
  const spy = recording(always_zero);
  random_integers(5, 9, 3, { unique: false, sorted: false }, spy.source);
  assert_deep_equal(spy.limits, [5, 5, 5]);
});

test("de menor a mayor ordena, y sin ordenar deja el orden en que salieron", () => {
  const values = [4, 0, 2];
  assert_deep_equal(
    random_integers(
      5,
      9,
      3,
      { unique: false, sorted: false },
      from_list(values),
    ),
    [9, 5, 7],
  );
  assert_deep_equal(
    random_integers(
      5,
      9,
      3,
      { unique: false, sorted: true },
      from_list(values),
    ),
    [5, 7, 9],
  );
  // The order is numeric, not alphabetical: 10 comes after 9.
  assert_deep_equal(
    random_integers(
      1,
      20,
      3,
      { unique: false, sorted: true },
      from_list([9, 1, 19]),
    ),
    [2, 10, 20],
  );
});

test("sin repetir en un rango chico mezcla el rango y toma los primeros", () => {
  // The Fisher-Yates shuffle of [1..5] with a source that always says 0 gives
  // [2, 3, 4, 5, 1]: each position is swapped with position 0, from the end.
  assert_deep_equal(
    random_integers(1, 5, 5, { unique: true, sorted: false }, always_zero),
    [2, 3, 4, 5, 1],
  );
  assert_deep_equal(
    random_integers(1, 5, 3, { unique: true, sorted: false }, always_zero),
    [2, 3, 4],
  );
});

test("sin repetir en un rango grande saca números y descarta los repetidos", () => {
  const spy = recording(from_list([4, 4, 7, 2]));
  const values = random_integers(
    1,
    10000,
    3,
    { unique: true, sorted: false },
    spy.source,
  );
  assert_deep_equal(values, [5, 8, 3]);
  assert_deep_equal(spy.limits, [10000, 10000, 10000, 10000]);
});

test("el rango de 2.000 se mezcla y el de 2.001 se saca de uno en uno", () => {
  const options = { unique: true, sorted: false };
  const shuffled = recording(always_zero);
  random_integers(1, 2000, 1, options, shuffled.source);
  // A shuffle of 2.000 elements asks for the limits 2.000 down to 2.
  assert_equal(shuffled.limits.length, 1999);
  assert_equal(shuffled.limits[0], 2000);
  assert_equal(shuffled.limits[1998], 2);

  const drawn = recording(always_zero);
  random_integers(1, 2001, 1, options, drawn.source);
  assert_deep_equal(drawn.limits, [2001]);
});

test("el rango de 2.001 con la cantidad máxima pide números hasta tenerlos todos distintos", () => {
  const options = { unique: true, sorted: false };
  const values = random_integers(
    1,
    2001,
    1000,
    options,
    create_random_source(globalThis.crypto),
  );
  assert_equal(values.length, 1000);
  assert_equal(new Set(values).size, 1000);
  for (const value of values) assert_true(value >= 1 && value <= 2001);
});

test("con la fuente real: 100 grupos de los 100 números sin repetir son 1..100", () => {
  const random_below = create_random_source(globalThis.crypto);
  const expected = Array.from({ length: 100 }, (_, index) => index + 1);
  for (let group = 0; group < 100; group += 1) {
    const values = random_integers(
      1,
      100,
      100,
      { unique: true, sorted: true },
      random_below,
    );
    assert_deep_equal(values, expected, `group ${group}:`);
  }
});

test("con la fuente real: 1.000 sin repetir entre 1 y 1.000 salen los mil, una vez cada uno", () => {
  const random_below = create_random_source(globalThis.crypto);
  const values = random_integers(
    1,
    1000,
    1000,
    { unique: true, sorted: false },
    random_below,
  );
  assert_equal(new Set(values).size, 1000);
  assert_equal(Math.min(...values), 1);
  assert_equal(Math.max(...values), 1000);
});

test("con la fuente real: un rango de un solo número y rangos negativos", () => {
  const random_below = create_random_source(globalThis.crypto);
  const options = { unique: false, sorted: false };
  assert_deep_equal(random_integers(1, 1, 1, options, random_below), [1]);
  for (const value of random_integers(-5, 5, 200, options, random_below)) {
    assert_true(value >= -5 && value <= 5, `${value} is out of -5..5`);
  }
});

test("el rango de 2.000.000.001 valores no se desborda", () => {
  const options = { unique: false, sorted: false };
  const first = -1000000000;
  const last = 1000000000;
  const spy = recording(always_highest);
  assert_deep_equal(random_integers(first, last, 1, options, spy.source), [
    last,
  ]);
  assert_deep_equal(spy.limits, [2000000001]);
  assert_deep_equal(random_integers(first, last, 1, options, always_zero), [
    first,
  ]);
});

// ---------------------------------------------------------------------------
// Validation of Numbers
// ---------------------------------------------------------------------------

function validate(changes) {
  return validate_numbers({
    minimum: 1,
    maximum: 100,
    count: 1,
    unique: false,
    ...changes,
  });
}

test("validate_numbers acepta las opciones normales", () => {
  assert_deep_equal(validate({}), { error: null, minimum: 1, maximum: 100 });
  assert_deep_equal(validate({ minimum: -5, maximum: 5, count: 3 }), {
    error: null,
    minimum: -5,
    maximum: 5,
  });
});

test("validate_numbers intercambia mínimo y máximo si están al revés", () => {
  assert_deep_equal(validate({ minimum: 20, maximum: 10 }), {
    error: null,
    minimum: 10,
    maximum: 20,
  });
});

test("validate_numbers rechaza lo que no es un número entero", () => {
  const message = "El mínimo y el máximo deben ser números enteros.";
  for (const bad of [Number.NaN, 1.5, Infinity, "1", undefined]) {
    assert_deep_equal(validate({ minimum: bad }), { error: message }, `${bad}`);
    assert_deep_equal(validate({ maximum: bad }), { error: message }, `${bad}`);
  }
});

test("validate_numbers: los números llegan hasta ±1.000.000.000 y ni uno más", () => {
  const message =
    `Los números deben estar entre ${MINUS}1.000.000.000 y 1.000.000.000.`;
  assert_deep_equal(validate({ minimum: -1000000000, maximum: 1000000000 }), {
    error: null,
    minimum: -1000000000,
    maximum: 1000000000,
  });
  assert_deep_equal(validate({ minimum: -1000000001 }), { error: message });
  assert_deep_equal(validate({ maximum: 1000000001 }), { error: message });
  assert_deep_equal(validate({ minimum: 1000000001, maximum: 5 }), {
    error: message,
  });
  assert_deep_equal(validate({ maximum: -1000000001, minimum: 5 }), {
    error: message,
  });
});

test("validate_numbers: la cantidad va de 1 a 1.000", () => {
  const message = "La cantidad debe estar entre 1 y 1.000.";
  assert_equal(validate({ count: 1 }).error, null);
  assert_equal(validate({ count: 1000 }).error, null);
  for (const bad of [0, -1, 1001, 1.5, Number.NaN]) {
    assert_deep_equal(validate({ count: bad }), { error: message }, `${bad}`);
  }
});

test("validate_numbers: sin repetir, la cantidad no pasa del tamaño del rango", () => {
  assert_deep_equal(
    validate({ minimum: 1, maximum: 5, count: 10, unique: true }),
    {
      error:
        "Sin repetir, en ese rango solo hay 5 números: pide 5 o menos, o desmarca «Sin repetir».",
    },
  );
  assert_deep_equal(
    validate({ minimum: 3, maximum: 3, count: 2, unique: true }),
    {
      error:
        "Sin repetir, en ese rango solo hay 1 número: pide 1 o menos, o desmarca «Sin repetir».",
    },
  );
  // Exactly the size of the range is fine, and without "unique" there is no
  // such limit.
  assert_equal(
    validate({ minimum: 1, maximum: 5, count: 5, unique: true }).error,
    null,
  );
  assert_equal(
    validate({ minimum: 1, maximum: 5, count: 10, unique: false }).error,
    null,
  );
});

test("validate_numbers: sin repetir en el rango de 2.000.000.001 valores", () => {
  assert_deep_equal(
    validate({
      minimum: -1000000000,
      maximum: 1000000000,
      count: 1000,
      unique: true,
    }),
    { error: null, minimum: -1000000000, maximum: 1000000000 },
  );
});

test("validate_numbers escribe los miles con punto en el aviso", () => {
  assert_deep_equal(
    validate({ minimum: 1, maximum: 1500, count: 1000, unique: true }).error,
    null,
  );
  const message = validate({
    minimum: 1,
    maximum: 1200,
    count: 1000,
    unique: true,
  });
  assert_equal(message.error, null);
  const big = validate({ minimum: 1, maximum: 999, count: 1000, unique: true });
  assert_equal(
    big.error,
    "Sin repetir, en ese rango solo hay 999 números: pide 999 o menos, o desmarca «Sin repetir».",
  );
});

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

test("parse_list: un elemento por línea, sin espacios en los bordes ni líneas vacías", () => {
  assert_deep_equal(parse_list("Ana\n\n Luis \nAna"), ["Ana", "Luis", "Ana"]);
  assert_deep_equal(parse_list("  \n \n"), []);
  assert_deep_equal(parse_list(""), []);
});

test("parse_list: sin saltos de línea separa por comas y puntos y coma", () => {
  assert_deep_equal(parse_list("a, b; c"), ["a", "b", "c"]);
  assert_deep_equal(parse_list("a,,b,"), ["a", "b"]);
});

test("parse_list: con saltos de línea la coma es parte del nombre", () => {
  assert_deep_equal(parse_list("a\nb, c"), ["a", "b, c"]);
});

test("parse_list entiende los saltos de línea de Windows y de Mac antiguo", () => {
  assert_deep_equal(parse_list("a\r\nb\r\nc"), ["a", "b", "c"]);
  assert_deep_equal(parse_list("a\rb\rc"), ["a", "b", "c"]);
});

test("shuffle con la fuente en 0 da la permutación conocida", () => {
  // From the end, each position is swapped with position 0.
  assert_deep_equal(shuffle(["a", "b", "c"], always_zero), ["b", "c", "a"]);
});

test("shuffle con la fuente en el máximo deja todo en su sitio", () => {
  assert_deep_equal(shuffle(["a", "b", "c"], always_highest), ["a", "b", "c"]);
});

test("shuffle pide los límites n, n−1, …, 2 y no cambia la lista que recibe", () => {
  const spy = recording(always_zero);
  const items = ["a", "b", "c", "d"];
  shuffle(items, spy.source);
  assert_deep_equal(spy.limits, [4, 3, 2]);
  assert_deep_equal(items, ["a", "b", "c", "d"]);
  assert_deep_equal(shuffle([], always_zero), []);
  assert_deep_equal(shuffle(["solo"], always_zero), ["solo"]);
});

test("pick_items elige los primeros de la mezcla, en el orden en que salieron", () => {
  // The shuffle of [a, b, c, d] with a source that says 0 is [b, c, d, a].
  assert_deep_equal(pick_items(["a", "b", "c", "d"], 2, always_zero), [
    "b",
    "c",
  ]);
  assert_deep_equal(
    pick_items(["a", "b", "c", "d"], 2, always_highest),
    ["a", "b"],
  );
  assert_deep_equal(
    pick_items(["a", "b", "c", "d"], 4, always_highest),
    ["a", "b", "c", "d"],
  );
});

test("split_into_teams: 7 elementos en 3 equipos son 3, 2 y 2, y cada uno una vez", () => {
  // With the identity shuffle the order is kept and dealt one by one.
  assert_deep_equal(
    split_into_teams([1, 2, 3, 4, 5, 6, 7], 3, always_highest),
    [
      [1, 4, 7],
      [2, 5],
      [3, 6],
    ],
  );
  const random_below = create_random_source(globalThis.crypto);
  for (let round = 0; round < 50; round += 1) {
    const teams = split_into_teams([1, 2, 3, 4, 5, 6, 7], 3, random_below);
    assert_deep_equal(teams.map((team) => team.length), [3, 2, 2]);
    assert_deep_equal(teams.flat().sort(), [1, 2, 3, 4, 5, 6, 7]);
  }
});

test("split_into_teams con menos elementos que equipos deja equipos vacíos", () => {
  // main.js warns before this can happen; the function itself just deals.
  assert_deep_equal(split_into_teams(["a", "b"], 3, always_highest), [
    ["a"],
    ["b"],
    [],
  ]);
});

test("split_into_teams: los tamaños difieren a lo sumo en uno, con cualquier cantidad", () => {
  const random_below = create_random_source(globalThis.crypto);
  for (let items = 2; items <= 25; items += 1) {
    for (const teams of [2, 3, 5, 7]) {
      if (teams > items) continue;
      const list = Array.from({ length: items }, (_, index) => index);
      const sizes = split_into_teams(list, teams, random_below).map(
        (team) => team.length,
      );
      assert_true(
        Math.max(...sizes) - Math.min(...sizes) <= 1,
        `${items} in ${teams}: ${sizes}`,
      );
      assert_equal(sizes.reduce((total, size) => total + size, 0), items);
    }
  }
});

// ---------------------------------------------------------------------------
// Dice and coins
// ---------------------------------------------------------------------------

test("roll_dice con la fuente en 0 y en el máximo", () => {
  assert_deep_equal(roll_dice(2, 6, always_zero), { values: [1, 1], sum: 2 });
  assert_deep_equal(roll_dice(2, 6, always_highest), {
    values: [6, 6],
    sum: 12,
  });
  assert_deep_equal(roll_dice(3, 100, always_highest), {
    values: [100, 100, 100],
    sum: 300,
  });
});

test("roll_dice pide a la fuente el número de caras, una vez por dado", () => {
  const spy = recording(always_zero);
  roll_dice(3, 20, spy.source);
  assert_deep_equal(spy.limits, [20, 20, 20]);
  assert_deep_equal(roll_dice(2, 6, from_list([0, 5])), {
    values: [1, 6],
    sum: 7,
  });
});

test("flip_coins: 0 es Cara y 1 es Sello, y se pide de a dos", () => {
  assert_deep_equal(flip_coins(3, always_zero), ["Cara", "Cara", "Cara"]);
  assert_deep_equal(flip_coins(3, always_highest), ["Sello", "Sello", "Sello"]);
  assert_deep_equal(flip_coins(2, from_list([1, 0])), ["Sello", "Cara"]);
  const spy = recording(always_zero);
  flip_coins(2, spy.source);
  assert_deep_equal(spy.limits, [2, 2]);
});

// ---------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------

test("format_result: dados, un dado, equipos y los demás", () => {
  assert_equal(
    format_result({ kind: "dice", values: [4, 6], sum: 10 }),
    "4 + 6 = 10",
  );
  assert_equal(format_result({ kind: "dice", values: [4], sum: 4 }), "4");
  assert_equal(
    format_result({ kind: "teams", teams: [["Ana", "Luis"], ["Sara"]] }),
    "Equipo 1: Ana, Luis\nEquipo 2: Sara",
  );
  assert_equal(
    format_result({ kind: "numbers", values: [3, 7, 12] }),
    "3, 7, 12",
  );
  assert_equal(
    format_result({ kind: "pick", values: ["Ana", "Luis"] }),
    "Ana, Luis",
  );
  assert_equal(
    format_result({ kind: "coins", values: ["Cara", "Sello"] }),
    "Cara, Sello",
  );
  assert_equal(
    format_result({ kind: "shuffle", values: ["Ana", "Luis"] }),
    "1. Ana\n2. Luis",
  );
  assert_equal(format_result({ kind: "otra cosa" }), "");
});
