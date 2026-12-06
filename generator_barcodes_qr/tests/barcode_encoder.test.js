// Tests of js/barcode_encoder.js: the check digits and the modules of each type
// (docs/03-arquitectura.md, 4.6), the rules of the pattern tables, and the
// limit of 80 characters.
//
// The expected values come from outside the encoder: real codes with their
// published check digits (4006381333931, 96385074, 036000291452), the
// widths of the Code 128 symbols of the standard, and modules written out by
// hand from the L, G and R tables of the standard, typed again in this file.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  BARCODE_TYPES,
  BarcodeError,
  calculate_check_digit,
  code128_checksum,
  code128_values,
  encode_barcode,
} from "../js/barcode_encoder.js";

const MAX_TEXT_LENGTH = 80;
const CODE128_SYMBOL_MODULES = 11;
const CODE128_STOP_MODULES = 13;

// The standard's tables of the digit patterns, typed here and not taken from
// the encoder: L (left, odd parity). R is its complement and G is R reversed.
const EAN_L = [
  "0001101",
  "0011001",
  "0010011",
  "0111101",
  "0100011",
  "0110001",
  "0101111",
  "0111011",
  "0110111",
  "0001011",
];
const EAN_PARITY = [
  "LLLLLL",
  "LLGLGG",
  "LLGGLG",
  "LLGGGL",
  "LGLLGG",
  "LGGLLG",
  "LGGGLL",
  "LGLGLG",
  "LGLGGL",
  "LGGLGL",
];

function complement(pattern) {
  return [...pattern].map((bit) => (bit === "1" ? "0" : "1")).join("");
}

function reversed(pattern) {
  return [...pattern].reverse().join("");
}

function ean_pattern(set, digit) {
  const left = EAN_L[digit];
  if (set === "L") return left;
  return set === "R" ? complement(left) : reversed(complement(left));
}

// The modules of a model as a text of 0 and 1, from its bars.
function modules_of(model) {
  const modules = new Array(model.width).fill("0");
  let end_of_previous = 0;
  for (const bar of model.bars) {
    assert_true(bar.x >= end_of_previous, `the bars overlap at ${bar.x}`);
    assert_true(
      bar.x + bar.width <= model.width,
      `a bar leaves the symbol at ${bar.x}`,
    );
    for (let x = bar.x; x < bar.x + bar.width; x += 1) modules[x] = "1";
    end_of_previous = bar.x + bar.width;
  }
  return modules.join("");
}

// The widths of the bars and spaces of a text of modules, in order.
function runs_of(modules) {
  return modules.match(/0+|1+/g).map((run) => run.length);
}

// A list of widths, bar first, as modules.
function modules_from_widths(widths) {
  return widths.map((width, index) =>
    (index % 2 === 0 ? "1" : "0").repeat(width)
  )
    .join("");
}

function pattern_modules(pattern) {
  return modules_from_widths([...pattern].map(Number));
}

function error_of(action) {
  try {
    action();
  } catch (error) {
    if (!(error instanceof BarcodeError)) throw error;
    return { code: error.code, message: error.message };
  }
  throw new Error("expected a BarcodeError and none was thrown");
}

function ean13_modules(digits) {
  const parity = EAN_PARITY[Number(digits[0])];
  let modules = "101";
  for (let index = 0; index < 6; index += 1) {
    modules += ean_pattern(parity[index], Number(digits[1 + index]));
  }
  modules += "01010";
  for (let index = 0; index < 6; index += 1) {
    modules += ean_pattern("R", Number(digits[7 + index]));
  }
  return `${modules}101`;
}

// ---------------------------------------------------------------------------
// Check digits (4.6)
// ---------------------------------------------------------------------------

test("dígito de control de EAN-13, EAN-8, UPC-A e ITF-14 con los valores de 4.6", () => {
  assert_equal(calculate_check_digit("770200400350"), 8);
  assert_equal(calculate_check_digit("400638133393"), 1);
  assert_equal(calculate_check_digit("9638507"), 4);
  assert_equal(calculate_check_digit("03600029145"), 2);
  assert_equal(calculate_check_digit("1770200400350"), 5);
});

test("el dígito de control pesa 3 el de más a la derecha y 1 el siguiente", () => {
  // 0 + 0 + 1 x 3: sum 3, and 10 - 3 = 7.
  assert_equal(calculate_check_digit("1"), 7);
  // 1 x 1 + 1 x 3 = 4, and 10 - 4 = 6.
  assert_equal(calculate_check_digit("11"), 6);
  // A sum that is already a multiple of ten needs a 0.
  assert_equal(calculate_check_digit("71"), 0);
  assert_equal(calculate_check_digit("0000000"), 0);
});

// ---------------------------------------------------------------------------
// EAN-13, EAN-8 and UPC-A
// ---------------------------------------------------------------------------

test("EAN-13 770200400350 calcula el 8, dibuja 95 módulos y empieza en 101 (4.6)", () => {
  const model = encode_barcode("ean13", "770200400350");
  assert_equal(model.type, "ean13");
  assert_equal(model.type_label, "EAN-13");
  assert_equal(model.value, "7702004003508");
  assert_equal(model.width, 95);
  assert_equal(model.quiet_left, 11);
  assert_equal(model.quiet_right, 7);
  assert_equal(model.frame, 0);
  assert_deep_equal(model.notes, []);
  assert_true(modules_of(model).startsWith("101"));
});

test("EAN-13 7702004003508: los 95 módulos escritos a mano, con la paridad L G L G L G del 7", () => {
  const expected = [
    "101",
    // Left: 7 L, 0 G, 2 L, 0 G, 0 L, 4 G.
    "0111011",
    "0100111",
    "0010011",
    "0100111",
    "0001101",
    "0011101",
    "01010",
    // Right: 0, 0, 3, 5, 0, 8, all R.
    "1110010",
    "1110010",
    "1000010",
    "1001110",
    "1110010",
    "1001000",
    "101",
  ].join("");
  assert_equal(expected.length, 95);
  assert_equal(modules_of(encode_barcode("ean13", "7702004003508")), expected);
});

test("EAN-13: los diez primeros dígitos eligen la paridad de la norma, módulo por módulo", () => {
  for (let first = 0; first <= 9; first += 1) {
    const body = `${first}20040035012`.slice(0, 12);
    const digits = body + calculate_check_digit(body);
    assert_equal(
      modules_of(encode_barcode("ean13", digits)),
      ean13_modules(digits),
      `primer dígito ${first}`,
    );
  }
});

test("EAN-13: las guardas bajan hasta el texto y cada dígito lleva su texto centrado", () => {
  const model = encode_barcode("ean13", "7702004003508");
  const extended = model.bars.filter((bar) => bar.extended).map((bar) => bar.x);
  assert_deep_equal(extended, [0, 2, 46, 48, 92, 94]);
  // The first digit sits to the left of the first guard; the other twelve
  // are centered under their seven modules.
  const labels = model.labels.map((label) => [label.text, label.center]);
  assert_deep_equal(labels, [
    ["7", -4.5],
    ["7", 6.5],
    ["0", 53.5],
    ["0", 13.5],
    ["0", 60.5],
    ["2", 20.5],
    ["3", 67.5],
    ["0", 27.5],
    ["5", 74.5],
    ["0", 34.5],
    ["0", 81.5],
    ["4", 41.5],
    ["8", 88.5],
  ]);
});

test("EAN-13: 12 dígitos calculan el de control, 13 lo comprueban y los espacios se ignoran", () => {
  assert_equal(
    encode_barcode("ean13", "400638133393").value,
    "4006381333931",
  );
  assert_equal(
    encode_barcode("ean13", "4006381333931").value,
    "4006381333931",
  );
  assert_equal(
    encode_barcode("ean13", "770 200 400 350").value,
    "7702004003508",
  );
});

test("EAN-13: los avisos de 4.6 y los de dígitos, largo y vacío", () => {
  assert_deep_equal(error_of(() => encode_barcode("ean13", "7702004003507")), {
    code: "invalid_input",
    message:
      "El dígito de control debería ser 8, no 7. Corrígelo o bórralo para que se calcule solo.",
  });
  assert_deep_equal(error_of(() => encode_barcode("ean13", "77020040035")), {
    code: "invalid_input",
    message: "Un EAN-13 lleva 12 o 13 dígitos; escribiste 11.",
  });
  assert_deep_equal(
    error_of(() => encode_barcode("ean13", "77020040035089")),
    {
      code: "invalid_input",
      message: "Un EAN-13 lleva 12 o 13 dígitos; escribiste 14.",
    },
  );
  assert_deep_equal(error_of(() => encode_barcode("ean13", "77020040035a")), {
    code: "invalid_input",
    message: "EAN-13 solo admite dígitos, del 0 al 9.",
  });
  assert_deep_equal(error_of(() => encode_barcode("ean13", " ")), {
    code: "empty",
    message: "Escribe los dígitos del código.",
  });
});

test("EAN-8 9638507 calcula el 4: 67 módulos, cuatro L y cuatro R, guardas 101 01010 101", () => {
  const model = encode_barcode("ean8", "9638507");
  assert_equal(model.value, "96385074");
  assert_equal(model.width, 67);
  assert_equal(model.quiet_left, 7);
  assert_equal(model.quiet_right, 7);
  const expected = [
    "101",
    ean_pattern("L", 9),
    ean_pattern("L", 6),
    ean_pattern("L", 3),
    ean_pattern("L", 8),
    "01010",
    ean_pattern("R", 5),
    ean_pattern("R", 0),
    ean_pattern("R", 7),
    ean_pattern("R", 4),
    "101",
  ].join("");
  assert_equal(modules_of(model), expected);
  assert_deep_equal(
    model.bars.filter((bar) => bar.extended).map((bar) => bar.x),
    [0, 2, 32, 34, 64, 66],
  );
  assert_deep_equal(
    model.labels.map((label) => [label.text, label.center]),
    [
      ["9", 6.5],
      ["5", 39.5],
      ["6", 13.5],
      ["0", 46.5],
      ["3", 20.5],
      ["7", 53.5],
      ["8", 27.5],
      ["4", 60.5],
    ],
  );
});

test("EAN-8: 8 dígitos se comprueban y el aviso dice cuántos dígitos lleva", () => {
  assert_equal(encode_barcode("ean8", "96385074").value, "96385074");
  assert_equal(
    error_of(() => encode_barcode("ean8", "96385075")).message,
    "El dígito de control debería ser 4, no 5. Corrígelo o bórralo para que se calcule solo.",
  );
  assert_equal(
    error_of(() => encode_barcode("ean8", "963850")).message,
    "Un EAN-8 lleva 7 o 8 dígitos; escribiste 6.",
  );
});

test("UPC-A 03600029145 calcula el 2: seis L, seis R, y el primer y el último dígito fuera de las guardas", () => {
  const model = encode_barcode("upca", "03600029145");
  assert_equal(model.value, "036000291452");
  assert_equal(model.width, 95);
  assert_equal(model.quiet_left, 9);
  assert_equal(model.quiet_right, 9);
  const left = [0, 3, 6, 0, 0, 0].map((digit) => ean_pattern("L", digit));
  const right = [2, 9, 1, 4, 5, 2].map((digit) => ean_pattern("R", digit));
  assert_equal(
    modules_of(model),
    ["101", ...left, "01010", ...right, "101"].join(""),
  );
  // The first digit and the last one are outside the guards.
  assert_deep_equal(
    [model.labels[0], model.labels[model.labels.length - 1]],
    [{ text: "0", center: -5 }, { text: "2", center: 100 }],
  );
  // UPC-A is an EAN-13 with a 0 in front.
  assert_equal(
    modules_of(model),
    modules_of(encode_barcode("ean13", "0036000291452")),
  );
});

test("UPC-A: las barras de los dígitos de los extremos también bajan hasta el texto", () => {
  const model = encode_barcode("upca", "03600029145");
  const extended = model.bars.filter((bar) => bar.extended).map((bar) => bar.x);
  // First digit (modules 0 to 9), middle guard (45 to 49) and the last
  // digit (85 to 94): the bars that start in those ranges.
  for (const bar of model.bars) {
    const in_range = bar.x <= 9 || (bar.x >= 45 && bar.x <= 49) || bar.x >= 85;
    assert_equal(bar.extended, in_range, `bar at ${bar.x}`);
  }
  assert_true(extended.includes(0) && extended.includes(94));
});

test("EAN y UPC: los patrones L, G y R de la norma tienen 7 módulos, son distintos y L tiene paridad impar", () => {
  const sets = { L: [], R: [], G: [] };
  for (let digit = 0; digit <= 9; digit += 1) {
    for (const set of ["L", "R", "G"]) sets[set].push(ean_pattern(set, digit));
  }
  for (const set of ["L", "R", "G"]) {
    assert_equal(new Set(sets[set]).size, 10, `${set} distintos`);
    assert_true(sets[set].every((pattern) => pattern.length === 7), set);
  }
  const ones = (pattern) => [...pattern].filter((bit) => bit === "1").length;
  assert_true(sets.L.every((pattern) => ones(pattern) % 2 === 1));
  assert_true(sets.R.every((pattern) => ones(pattern) % 2 === 0));
  assert_true(sets.G.every((pattern) => ones(pattern) % 2 === 0));
  // L and G never share a pattern, so a reader can tell them apart.
  assert_true(sets.L.every((pattern) => !sets.G.includes(pattern)));
  // The encoder writes digit 5 of a UPC-A on the left as the table says.
  const model = encode_barcode("upca", "50000000000");
  assert_equal(modules_of(model).slice(3, 10), sets.L[5]);
});

// ---------------------------------------------------------------------------
// Code 128
// ---------------------------------------------------------------------------

test("Code 128 'A': inicio B (104), valor 33 y control 34 (4.6)", () => {
  assert_deep_equal(code128_values("A"), [104, 33]);
  assert_equal(code128_checksum([104, 33]), 34);
  const model = encode_barcode("code128", "A");
  assert_deep_equal(model.symbol_values, [104, 33, 34, 106]);
  // 11 x (n + 2) + 13 with n = 1.
  assert_equal(model.width, 46);
  assert_equal(model.quiet_left, 10);
  assert_equal(model.quiet_right, 10);
  assert_equal(model.value, "A");
  assert_deep_equal(model.labels, [{ text: "A", center: 23 }]);
});

test("Code 128 'A': los módulos son los de los símbolos 104, 33, 34 y la parada", () => {
  const expected = ["211214", "111323", "131123", "2331112"].map(
    pattern_modules,
  )
    .join("");
  assert_equal(expected.length, 46);
  assert_equal(modules_of(encode_barcode("code128", "A")), expected);
  // The first three bars of the start B symbol: widths 2, 1 and 1.
  assert_deep_equal(
    encode_barcode("code128", "A").bars.slice(0, 3),
    [
      { x: 0, width: 2, extended: false },
      { x: 3, width: 1, extended: false },
      { x: 6, width: 1, extended: false },
    ],
  );
});

test("Code 128 '1234567890': inicio C, cinco pares y control 85 (4.6)", () => {
  // (105 + 1 x 12 + 2 x 34 + 3 x 56 + 4 x 78 + 5 x 90) mod 103
  //   = 1115 mod 103 = 85.
  assert_deep_equal(code128_values("1234567890"), [105, 12, 34, 56, 78, 90]);
  const model = encode_barcode("code128", "1234567890");
  assert_deep_equal(model.symbol_values, [105, 12, 34, 56, 78, 90, 85, 106]);
  assert_equal(model.width, 11 * (5 + 2) + 13);
});

test("Code 128 'AB123456CD': pasa a C para 123456 y vuelve a B, en 10 símbolos y no 11 (4.6)", () => {
  // 104 + 33 + 2 x 34 + 3 x 99 + 4 x 12 + 5 x 34 + 6 x 56 + 7 x 100
  //   + 8 x 35 + 9 x 36 = 2360, and 2360 mod 103 = 94.
  assert_deep_equal(
    code128_values("AB123456CD"),
    [104, 33, 34, 99, 12, 34, 56, 100, 35, 36],
  );
  assert_equal(code128_checksum(code128_values("AB123456CD")), 94);
});

test("Code 128: con empate de símbolos se queda en B ('AB1234CD' y '123')", () => {
  // 104 + 33 + 2 x 34 + 3 x 17 + 4 x 18 + 5 x 19 + 6 x 20 + 7 x 35 + 8 x 36
  //   = 1076, and 1076 mod 103 = 46.
  assert_deep_equal(
    code128_values("AB1234CD"),
    [104, 33, 34, 17, 18, 19, 20, 35, 36],
  );
  assert_equal(code128_checksum(code128_values("AB1234CD")), 46);
  assert_deep_equal(code128_values("123"), [104, 17, 18, 19]);
  assert_equal(code128_checksum(code128_values("123")), 8);
  // A pair of digits only: it starts in C.
  assert_deep_equal(code128_values("12"), [105, 12]);
  assert_equal(code128_checksum(code128_values("12")), 14);
});

test("Code 128: lo que no es imprimible o lleva tilde se rechaza con su aviso (4.6)", () => {
  assert_deep_equal(error_of(() => encode_barcode("code128", "Año")), {
    code: "invalid_input",
    message:
      "Code 128 no admite «ñ»: solo letras sin tilde, números y los símbolos del teclado inglés.",
  });
  assert_equal(
    error_of(() => encode_barcode("code128", "a\tb")).code,
    "invalid_input",
  );
  assert_equal(
    error_of(() => encode_barcode("code128", "a\u007fb")).code,
    "invalid_input",
  );
  assert_deep_equal(error_of(() => encode_barcode("code128", "")), {
    code: "empty",
    message: "Escribe el texto del código.",
  });
  // The first and the last printable character are accepted.
  assert_equal(encode_barcode("code128", " ~").value, " ~");
});

test("Code 128: 80 caracteres se dibujan y 81 no (el tope)", () => {
  const eighty = "A".repeat(MAX_TEXT_LENGTH);
  assert_equal(encode_barcode("code128", eighty).value, eighty);
  assert_deep_equal(error_of(() => encode_barcode("code128", `${eighty}A`)), {
    code: "invalid_input",
    message:
      "Más de 80 caracteres no lo leen bien los escáneres de mano (escribiste 81).",
  });
  // Digits count by characters, not by symbols: 80 digits are 40 symbols.
  assert_equal(
    encode_barcode("code128", "1".repeat(MAX_TEXT_LENGTH)).value.length,
    MAX_TEXT_LENGTH,
  );
  assert_equal(
    error_of(() => encode_barcode("code128", "1".repeat(MAX_TEXT_LENGTH + 1)))
      .code,
    "invalid_input",
  );
});

test("Code 128: la tabla de patrones tiene 107 símbolos, de 11 módulos (13 la parada), sin dos iguales y con barras de ancho par", () => {
  const found = new Map();
  const remember = (model) => {
    const values = model.symbol_values;
    const modules = modules_of(model);
    values.forEach((value, index) => {
      const is_stop = index === values.length - 1;
      const start = index * CODE128_SYMBOL_MODULES;
      const length = is_stop ? CODE128_STOP_MODULES : CODE128_SYMBOL_MODULES;
      found.set(value, modules.slice(start, start + length));
    });
  };
  // Every character, every pair of digits and a sweep of pairs of printable
  // characters, so that the check symbol takes all its values.
  for (let code = 32; code <= 126; code += 1) {
    remember(encode_barcode("code128", String.fromCharCode(code)));
  }
  for (let pair = 0; pair <= 99; pair += 1) {
    remember(encode_barcode("code128", String(pair).padStart(2, "0")));
  }
  for (let first = 32; first <= 126; first += 1) {
    for (let second = 32; second <= 126; second += 1) {
      remember(
        encode_barcode(
          "code128",
          String.fromCharCode(first) + String.fromCharCode(second),
        ),
      );
    }
  }
  remember(encode_barcode("code128", "AB123456CD"));
  // Values 0 to 102 (data and check), the starts B and C and the stop. The
  // 103 (start A) is never written: the set A is not used.
  assert_equal(found.size, 106);
  assert_true(!found.has(103));
  const patterns = [...found.values()];
  assert_equal(new Set(patterns).size, 106, "no hay dos patrones iguales");
  for (const [value, modules] of found) {
    const runs = runs_of(modules);
    if (value === 106) {
      assert_equal(modules.length, 13);
      assert_equal(runs.length, 7);
      continue;
    }
    assert_equal(modules.length, 11, `símbolo ${value}`);
    assert_equal(runs.length, 6, `símbolo ${value}`);
    // Bars are the runs 0, 2 and 4: their total width is even.
    assert_equal((runs[0] + runs[2] + runs[4]) % 2, 0, `símbolo ${value}`);
    assert_true(runs.every((run) => run >= 1 && run <= 4), `símbolo ${value}`);
  }
  // A few symbols of the standard, widths in order.
  assert_deep_equal(runs_of(found.get(0)), [2, 1, 2, 2, 2, 2]);
  assert_deep_equal(runs_of(found.get(33)), [1, 1, 1, 3, 2, 3]);
  assert_deep_equal(runs_of(found.get(99)), [1, 1, 3, 1, 4, 1]);
  assert_deep_equal(runs_of(found.get(100)), [1, 1, 4, 1, 3, 1]);
  assert_deep_equal(runs_of(found.get(104)), [2, 1, 1, 2, 1, 4]);
  assert_deep_equal(runs_of(found.get(105)), [2, 1, 1, 2, 3, 2]);
  assert_deep_equal(runs_of(found.get(106)), [2, 3, 3, 1, 1, 1, 2]);
});

// ---------------------------------------------------------------------------
// Code 39
// ---------------------------------------------------------------------------

const CODE39_CHARACTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";

test("Code 39 'ABC-123': 9 caracteres con asteriscos, 9 x 15 + 8 = 143 módulos (4.6)", () => {
  const model = encode_barcode("code39", "ABC-123");
  assert_equal(model.value, "ABC-123");
  assert_equal(model.width, 143);
  assert_equal(model.quiet_left, 10);
  assert_equal(model.quiet_right, 10);
  assert_deep_equal(model.notes, []);
  // 9 characters of 5 bars each.
  assert_equal(model.bars.length, 45);
  assert_deep_equal(model.labels, [{ text: "ABC-123", center: 71.5 }]);
});

test("Code 39 'A': los módulos son *, A y * con un espacio fino entre ellos (anchos de la norma, 3 a 1)", () => {
  // Elements n = 1 and w = 3, bar and space in turn.
  const widths = (word) => [...word].map((e) => (e === "w" ? 3 : 1));
  const star = widths("nwnnwnwnn");
  const letter_a = widths("wnnnnwnnw");
  const expected = modules_from_widths([
    ...star,
    1,
    ...letter_a,
    1,
    ...star,
  ]);
  assert_equal(expected.length, 3 * 15 + 2);
  assert_equal(modules_of(encode_barcode("code39", "A")), expected);
});

test("Code 39: las minúsculas pasan a mayúsculas con su aviso (4.6)", () => {
  const model = encode_barcode("code39", "abc");
  assert_equal(model.value, "ABC");
  assert_deep_equal(model.notes, [
    "Code 39 no tiene minúsculas: se pasaron a mayúsculas.",
  ]);
  assert_equal(
    modules_of(model),
    modules_of(encode_barcode("code39", "ABC")),
  );
});

test("Code 39: los 43 caracteres son distintos, de 9 elementos con 3 anchos, y cada uno mide 15 módulos", () => {
  assert_equal(CODE39_CHARACTERS.length, 43);
  const inner_patterns = new Set();
  for (const character of CODE39_CHARACTERS) {
    const model = encode_barcode("code39", character);
    assert_equal(model.width, 3 * 15 + 2, character);
    const modules = modules_of(model);
    // Skip the first star and its gap; take the 15 modules of the character.
    const inner = modules.slice(16, 31);
    inner_patterns.add(inner);
    const runs = runs_of(inner);
    assert_equal(runs.length, 9, `${character}: elementos`);
    assert_equal(
      runs.filter((run) => run === 3).length,
      3,
      `${character}: anchos`,
    );
    assert_equal(
      runs.filter((run) => run === 1).length,
      6,
      `${character}: finos`,
    );
  }
  assert_equal(inner_patterns.size, 43);
});

test("Code 39: los avisos de un carácter que no sirve y de lo vacío", () => {
  assert_deep_equal(error_of(() => encode_barcode("code39", "A*B")), {
    code: "invalid_input",
    message: "Code 39 no admite «*»: solo A-Z, 0-9 y - . $ / + % espacio.",
  });
  assert_deep_equal(error_of(() => encode_barcode("code39", "año")), {
    code: "invalid_input",
    message: "Code 39 no admite «Ñ»: solo A-Z, 0-9 y - . $ / + % espacio.",
  });
  assert_equal(error_of(() => encode_barcode("code39", "")).code, "empty");
  assert_equal(
    error_of(() => encode_barcode("code39", "A_B")).code,
    "invalid_input",
  );
});

test("Code 39: 80 caracteres se dibujan y 81 no, también si eran minúsculas", () => {
  const eighty = "A".repeat(MAX_TEXT_LENGTH);
  assert_equal(encode_barcode("code39", eighty).value, eighty);
  assert_deep_equal(error_of(() => encode_barcode("code39", `${eighty}A`)), {
    code: "invalid_input",
    message:
      "Más de 80 caracteres no lo leen bien los escáneres de mano (escribiste 81).",
  });
  assert_equal(
    encode_barcode("code39", "a".repeat(MAX_TEXT_LENGTH)).value,
    eighty,
  );
  assert_equal(
    error_of(() => encode_barcode("code39", "a".repeat(MAX_TEXT_LENGTH + 1)))
      .code,
    "invalid_input",
  );
});

// ---------------------------------------------------------------------------
// ITF-14
// ---------------------------------------------------------------------------

const ITF_PATTERNS = [
  "nnwwn",
  "wnnnw",
  "nwnnw",
  "wwnnn",
  "nnwnw",
  "wnwnn",
  "nwwnn",
  "nnnww",
  "wnnwn",
  "nwnwn",
];

function itf_widths(digits) {
  const widths = [1, 1, 1, 1];
  for (let index = 0; index < digits.length; index += 2) {
    const bars = ITF_PATTERNS[Number(digits[index])];
    const spaces = ITF_PATTERNS[Number(digits[index + 1])];
    for (let element = 0; element < 5; element += 1) {
      widths.push(
        bars[element] === "w" ? 3 : 1,
        spaces[element] === "w" ? 3 : 1,
      );
    }
  }
  widths.push(3, 1, 1);
  return widths;
}

test("ITF-14 1770200400350 calcula el 5: 135 módulos y marco portador de 5 (4.6)", () => {
  const model = encode_barcode("itf14", "1770200400350");
  assert_equal(model.value, "17702004003505");
  assert_equal(model.width, 135);
  assert_equal(model.frame, 5);
  assert_equal(model.quiet_left, 10);
  assert_equal(model.quiet_right, 10);
  assert_deep_equal(model.labels, [{ text: "17702004003505", center: 67.5 }]);
});

test("ITF-14: inicio de cuatro módulos finos, siete pares entrelazados y parada de barra ancha, espacio y barra finos", () => {
  const model = encode_barcode("itf14", "17702004003505");
  const expected = modules_from_widths(itf_widths("17702004003505"));
  assert_equal(expected.length, 135);
  assert_equal(modules_of(model), expected);
  assert_true(modules_of(model).startsWith("1010"));
  assert_true(modules_of(model).endsWith("11101"));
});

test("ITF-14: los diez patrones tienen 5 elementos con 2 anchos, y son distintos", () => {
  assert_equal(new Set(ITF_PATTERNS).size, 10);
  for (const pattern of ITF_PATTERNS) {
    assert_equal(pattern.length, 5);
    assert_equal([...pattern].filter((element) => element === "w").length, 2);
  }
  // Each digit written on its own gives the same widths as the table.
  for (let digit = 0; digit <= 9; digit += 1) {
    const digits = `${digit}0000000000000`.slice(0, 13);
    const model = encode_barcode("itf14", digits);
    assert_equal(
      modules_of(model),
      modules_from_widths(itf_widths(model.value)),
      `dígito ${digit}`,
    );
  }
});

test("ITF-14: los avisos de dígito de control y de largo", () => {
  assert_deep_equal(error_of(() => encode_barcode("itf14", "17702004003500")), {
    code: "invalid_input",
    message:
      "El dígito de control debería ser 5, no 0. Corrígelo o bórralo para que se calcule solo.",
  });
  assert_equal(
    error_of(() => encode_barcode("itf14", "177020040035")).message,
    "Un ITF-14 lleva 13 o 14 dígitos; escribiste 12.",
  );
  assert_equal(
    encode_barcode("itf14", "17702004003505").value,
    "17702004003505",
  );
});

// ---------------------------------------------------------------------------
// The list of types
// ---------------------------------------------------------------------------

test("los seis tipos, con su nombre, su teclado y su largo", () => {
  assert_deep_equal(
    BARCODE_TYPES.map((type) => [type.id, type.label, type.numeric]),
    [
      ["code128", "Code 128", false],
      ["ean13", "EAN-13", true],
      ["ean8", "EAN-8", true],
      ["upca", "UPC-A", true],
      ["code39", "Code 39", false],
      ["itf14", "ITF-14", true],
    ],
  );
  assert_deep_equal(
    BARCODE_TYPES.filter((type) => type.numeric).map((type) => type.max_length),
    [13, 8, 12, 14],
  );
});

test("el ejemplo de cada tipo (el que se ve en el campo) se dibuja", () => {
  const expected = {
    code128: "PEDIDO-2026-001",
    ean13: "7702004003508",
    ean8: "96385074",
    upca: "036000291452",
    code39: "ABC-123",
    itf14: "17702004003505",
  };
  for (const type of BARCODE_TYPES) {
    assert_true(type.hint.length > 0 && type.placeholder.length > 0, type.id);
    assert_equal(
      encode_barcode(type.id, type.placeholder).value,
      expected[type.id],
    );
  }
});

test("un tipo que no existe se rechaza", () => {
  assert_deep_equal(error_of(() => encode_barcode("qr", "x")), {
    code: "invalid_input",
    message: "Tipo de código desconocido.",
  });
});
