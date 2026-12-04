// Tests of the unit table and the conversion in js/units.js.
//
// The reference factors below were contrasted one by one with their official
// source on 2026-12-04 (phase 3 of encargo 2, first task). Each line says
// where the value comes from. The sources are:
//
//   NIST SP 811 "Guide for the Use of the International System of Units"
//   (https://www.nist.gov/pml/special-publication-811), cited as:
//     - SP811 B.8 / B.9: Appendix B, conversion factors; "bold" means the page
//       prints the factor as exact. The page prints 7 significant digits for
//       the factors that are not bold.
//     - SP811 prefixes: chapter 4, Table 5 (SI prefixes).
//     - SP811 footnotes: the "NIST Guide to the SI, Footnotes" page.
//   NIST binary prefixes: https://physics.nist.gov/cuu/Units/binary.html
//   UK Weights and Measures Act 1985, Schedule 1 (legislation.gov.uk).
//   21 CFR 101.9(b)(5)(viii) (eCFR), household measures for nutrition labels.
//
// "Derived" means the exact value follows from a definition that is printed in
// the source (for example a gallon is 231 cubic inches, an inch is 0,0254 m),
// and agrees with the digits the source prints. Decimals are compared with a
// relative tolerance, never exactly.
import {
  assert_close,
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  convert_value,
  get_unit_label,
  get_unit_list,
  get_unit_text,
  get_unit_word,
  INGREDIENT_DENSITIES,
  MAGNITUDES,
  TEMPERATURE_FORMULAS,
} from "../js/units.js";

// A typo in a factor (0,025 for 0,0254) is a relative error of 1e-2; the
// smallest rounding of a printed value is far below this.
const RELATIVE_TOLERANCE = 1e-12;
// The value used to go round trip: large enough that the tolerance is far below
// the unit of any table.
const ROUND_TRIP_VALUE = 100;
const ROUND_TRIP_TOLERANCE = 1e-9;

function assert_relative(
  actual,
  expected,
  message = "",
  relative = RELATIVE_TOLERANCE,
) {
  assert_close(actual, expected, Math.abs(expected) * relative, message);
}

// What one unit is worth in the base unit of its magnitude: [key, factor,
// where the factor comes from].
const REFERENCES = {
  // Base: meter.
  length: [
    ["millimeter", 1e-3, "SP811 prefixes: milli"],
    ["centimeter", 1e-2, "SP811 prefixes: centi"],
    ["meter", 1, "base unit"],
    ["kilometer", 1e3, "SP811 prefixes: kilo"],
    ["inch", 0.0254, "SP811 B.8, bold: 2.54 E-02 m"],
    ["foot", 0.3048, "SP811 B.8, bold: 3.048 E-01 m"],
    ["yard", 0.9144, "SP811 B.8, bold: 9.144 E-01 m; UK 1985 Act: 0.9144 m"],
    ["mile", 1609.344, "SP811 B.8, bold: 1.609 344 E+03 m"],
    ["nautical_mile", 1852, "SP811 B.8, bold: 1.852 E+03 m"],
  ],
  // Base: kilogram.
  mass: [
    ["milligram", 1e-6, "SP811 prefixes: milli x gram"],
    ["gram", 1e-3, "SP811 prefixes: gram = 1e-3 kg"],
    ["kilogram", 1, "base unit"],
    ["tonne", 1000, "SP811 B.8, bold: 1.0 E+03 kg"],
    [
      "ounce",
      0.028349523125,
      "derived: 1/16 pound (UK 1985 Act); B.8 prints 2.834 952 E-02",
    ],
    [
      "pound",
      0.45359237,
      "SP811 footnote 22: exact 4.535 923 7 E-01; UK 1985 Act: 0.453 592 37 kg",
    ],
    [
      "stone",
      6.35029318,
      "derived: 14 pounds (UK 1985 Act); not on the NIST page",
    ],
  ],
  // Base: liter.
  volume: [
    ["milliliter", 1e-3, "SP811 prefixes: milli x liter"],
    ["liter", 1, "base unit; SP811 B.8, bold: 1.0 E-03 m3"],
    ["cubic_meter", 1000, "SP811 B.8, bold: liter = 1.0 E-03 m3"],
    [
      "fluid_ounce_us",
      0.0295735295625,
      "derived: gallon / 128; B.8 prints 2.957 353 E+01 mL",
    ],
    [
      "pint_us",
      0.473176473,
      "derived: gallon / 8; B.8 prints 4.731 765 E-01 L",
    ],
    [
      "quart_us",
      0.946352946,
      "derived: gallon / 4; B.8 prints 9.463 529 E-01 L",
    ],
    [
      "gallon_us",
      3.785411784,
      "derived: 231 in3 x 1.638 706 4 E-05 m3 (SP811 footnote 13); B.8 prints 3.785 412 E+00 L",
    ],
    [
      "gallon_imperial",
      4.54609,
      "SP811 B.8, bold: 4.546 09 E+00 L; UK 1985 Act: 4.54609 dm3",
    ],
  ],
  // Base: square meter.
  area: [
    ["square_centimeter", 1e-4, "SP811 prefixes: (centi)^2"],
    ["square_meter", 1, "base unit"],
    ["hectare", 1e4, "SP811 B.8, bold: 1.0 E+04 m2"],
    ["square_kilometer", 1e6, "SP811 prefixes: (kilo)^2"],
    ["square_inch", 6.4516e-4, "SP811 B.8, bold: 6.4516 E-04 m2"],
    ["square_foot", 9.290304e-2, "SP811 B.8, bold: 9.290 304 E-02 m2"],
    [
      "acre",
      4046.8564224,
      "derived: 43 560 square international feet; B.8 lists only the acre of the U.S. survey foot (4.046 873 E+03)",
    ],
    [
      "square_mile",
      2589988.110336,
      "derived: (1609.344 m)^2; B.8 prints 2.589 988 E+06",
    ],
  ],
  // Base: second.
  time: [
    ["millisecond", 1e-3, "SP811 prefixes: milli"],
    ["second", 1, "base unit"],
    ["minute", 60, "SP811 B.8, bold: 6.0 E+01 s"],
    ["hour", 3600, "SP811 B.8, bold: 3.6 E+03 s"],
    ["day", 86400, "SP811 B.8, bold: 8.64 E+04 s"],
    ["week", 604800, "derived: 7 days; not on the NIST page"],
    [
      "month",
      2592000,
      "convention of the page (month of 30 days, said on screen); no official definition",
    ],
    ["year", 31536000, "SP811 B.9, bold: year (365 days) 3.1536 E+07 s"],
  ],
  // Base: milliliter.
  cooking: [
    ["teaspoon", 5, "21 CFR 101.9(b)(5)(viii): a teaspoon means 5 mL"],
    ["tablespoon", 15, "21 CFR 101.9(b)(5)(viii): a tablespoon means 15 mL"],
    ["cup", 240, "21 CFR 101.9(b)(5)(viii): a cup means 240 mL"],
    [
      "fluid_ounce",
      29.5735295625,
      "derived: U.S. gallon / 128; B.8 prints 2.957 353 E+01 mL",
    ],
    ["milliliter", 1, "base unit"],
    ["liter", 1000, "SP811 prefixes: 1 L = 1000 mL"],
  ],
  // Base: meter per second.
  speed: [
    ["meter_per_second", 1, "base unit"],
    ["kilometer_per_hour", 1000 / 3600, "derived: 1000 m / 3600 s"],
    ["mile_per_hour", 0.44704, "SP811 B.8, bold: 4.4704 E-01 m/s"],
    [
      "knot",
      1852 / 3600,
      "derived: 1 nautical mile (1852 m) per hour; B.8 prints 5.144 444 E-01 m/s",
    ],
    ["foot_per_second", 0.3048, "SP811 B.9, bold: 3.048 E-01 m/s"],
  ],
  // Base: byte.
  data: [
    ["bit", 0.125, "NIST binary prefixes page: 1 B = 2^3 bit = 8 bit"],
    ["byte", 1, "base unit"],
    [
      "kilobyte",
      1e3,
      "SP811 prefixes: kilo; NIST binary page: 1 kbit = 1000 bit",
    ],
    ["megabyte", 1e6, "NIST binary page: 1 MB = 10^6 B"],
    ["gigabyte", 1e9, "SP811 prefixes: giga"],
    ["terabyte", 1e12, "SP811 prefixes: tera"],
    ["kibibyte", 1024, "NIST binary prefixes: kibi = 2^10"],
    ["mebibyte", 1048576, "NIST binary prefixes: mebi = 2^20"],
    ["gibibyte", 1073741824, "NIST binary prefixes: gibi = 2^30"],
    ["tebibyte", 1099511627776, "NIST binary prefixes: tebi = 2^40"],
  ],
  // Base: joule.
  energy: [
    ["joule", 1, "base unit"],
    ["kilojoule", 1e3, "SP811 prefixes: kilo"],
    ["calorie", 4.184, "SP811 B.8, bold: thermochemical calorie 4.184 E+00 J"],
    ["kilocalorie", 4184, "SP811 B.9, bold: 4.184 E+03 J"],
    ["watt_hour", 3600, "SP811 B.8, bold: 3.6 E+03 J"],
    ["kilowatt_hour", 3600000, "derived: kilo x watt hour"],
    [
      "btu",
      1055.05585262,
      "SP811 footnote 9: exact 1.055 055 852 62 kJ for the International Table Btu",
    ],
  ],
  // Base: pascal.
  pressure: [
    ["pascal", 1, "base unit"],
    ["kilopascal", 1e3, "SP811 prefixes: kilo"],
    ["bar", 1e5, "SP811 B.8, bold: 1.0 E+05 Pa"],
    ["millibar", 100, "derived: milli x bar"],
    [
      "psi",
      6894.757293168361,
      "derived: pound-force 0.453 592 37 kg x 9.806 65 m/s2 over (0.0254 m)^2; B.8 prints 6.894 757 E+03 Pa",
    ],
    ["atmosphere", 101325, "SP811 B.8, bold: 1.013 25 E+05 Pa"],
    [
      "mmhg",
      133.322387415,
      "derived: conventional mercury 13 595.1 kg/m3 x 9.806 65 m/s2 x 1 mm; B.8 prints 1.333 224 E+02 Pa",
    ],
  ],
};

const MAGNITUDE_KEYS = [
  "length",
  "mass",
  "volume",
  "temperature",
  "area",
  "time",
  "cooking",
  "speed",
  "data",
  "energy",
  "pressure",
];

// ---------------------------------------------------------------------------
// Factors against their official source
// ---------------------------------------------------------------------------

test("las magnitudes de la tabla son las once que se muestran", () => {
  assert_deep_equal(Object.keys(MAGNITUDES), MAGNITUDE_KEYS);
});

test("cada unidad de la tabla tiene su valor de referencia, y al revés", () => {
  for (const magnitude_key of MAGNITUDE_KEYS) {
    if (magnitude_key === "temperature") continue;
    const in_table = MAGNITUDES[magnitude_key].units.map((item) => item.key);
    const in_references = REFERENCES[magnitude_key].map(([key]) => key);
    assert_deep_equal(in_table, in_references, magnitude_key);
  }
});

test("el factor de cada unidad coincide con su fuente oficial", () => {
  let checked = 0;
  for (const [magnitude_key, references] of Object.entries(REFERENCES)) {
    const units = MAGNITUDES[magnitude_key].units;
    for (const [key, expected, source] of references) {
      const item = units.find((candidate) => candidate.key === key);
      assert_true(item, `${magnitude_key}.${key} is not in the table`);
      const label = `${magnitude_key}.${key} (${source})`;
      assert_relative(item.to_base(1), expected, label);
      // And back: the base value of the unit is one of the unit.
      assert_relative(item.from_base(expected), 1, label);
      checked += 1;
    }
  }
  // 9 + 7 + 8 + 8 + 8 + 6 + 5 + 10 + 7 + 7 units with a factor.
  assert_equal(checked, 75, "number of factors checked");
});

test("convertir entre unidades da la relación de la fuente", () => {
  const by_key = (magnitude_key, key) =>
    MAGNITUDES[magnitude_key].units.find((item) => item.key === key);
  const one = (magnitude_key, from_key, to_key, expected) =>
    assert_relative(
      convert_value(
        by_key(magnitude_key, from_key),
        by_key(magnitude_key, to_key),
        1,
      ),
      expected,
      `${from_key} to ${to_key}`,
    );
  one("length", "inch", "centimeter", 2.54);
  one("length", "mile", "kilometer", 1.609344);
  one("length", "yard", "foot", 3);
  one("length", "mile", "yard", 1760);
  one("mass", "pound", "ounce", 16);
  one("mass", "stone", "pound", 14);
  one("mass", "pound", "gram", 453.59237);
  one("volume", "gallon_us", "quart_us", 4);
  one("volume", "gallon_us", "fluid_ounce_us", 128);
  one("volume", "gallon_us", "milliliter", 3785.411784);
  one("area", "acre", "square_foot", 43560);
  one("area", "square_mile", "acre", 640);
  one("time", "day", "second", 86400);
  one("speed", "mile_per_hour", "kilometer_per_hour", 1.609344);
  one("speed", "knot", "kilometer_per_hour", 1.852);
  one("data", "gibibyte", "mebibyte", 1024);
  one("data", "gigabyte", "megabyte", 1000);
  one("energy", "kilocalorie", "kilojoule", 4.184);
  one("energy", "kilowatt_hour", "watt_hour", 1000);
  one("pressure", "atmosphere", "kilopascal", 101.325);
  one("pressure", "bar", "millibar", 1000);
  one("pressure", "psi", "pascal", 6894.757293168361);
});

// ---------------------------------------------------------------------------
// Temperature
// ---------------------------------------------------------------------------

const [CELSIUS, FAHRENHEIT, KELVIN] = MAGNITUDES.temperature.units;

test("temperatura: -40 °C son -40 °F", () => {
  assert_equal(convert_value(CELSIUS, FAHRENHEIT, -40), -40);
  assert_equal(convert_value(FAHRENHEIT, CELSIUS, -40), -40);
});

test("temperatura: los puntos fijos del agua", () => {
  // SP811 B.8: T/K = t/°C + 273.15 and t/°C = (t/°F - 32) / 1.8.
  assert_relative(convert_value(CELSIUS, FAHRENHEIT, 0), 32);
  assert_relative(convert_value(CELSIUS, KELVIN, 0), 273.15);
  assert_relative(convert_value(CELSIUS, FAHRENHEIT, 100), 212);
  assert_relative(convert_value(CELSIUS, KELVIN, 100), 373.15);
  assert_relative(convert_value(FAHRENHEIT, KELVIN, 212), 373.15);
  assert_relative(convert_value(KELVIN, FAHRENHEIT, 373.15), 212);
  assert_relative(convert_value(FAHRENHEIT, CELSIUS, 212), 100);
  assert_relative(convert_value(KELVIN, CELSIUS, 373.15), 100);
});

test("temperatura: 32 °F a Celsius da 0 exacto", () => {
  assert_true(Object.is(convert_value(FAHRENHEIT, CELSIUS, 32), 0));
  assert_true(Object.is(convert_value(KELVIN, CELSIUS, 273.15), 0));
});

test("temperatura: el residuo de la aritmética se limpia a 0", () => {
  // 0 °F to 0 °F is the same temperature: without zero_tolerance the
  // arithmetic leaves 1,07e-14 instead of 0 (the same limit that makes
  // (0 - 32) x 5 / 9 + 273.15 - 273.15 not exact).
  assert_true(Object.is(convert_value(FAHRENHEIT, FAHRENHEIT, 0), 0));
  // A small value that is real stays: the tolerance only cleans residues.
  assert_relative(
    convert_value(KELVIN, CELSIUS, 273.15 + 1e-6),
    1e-6,
    "",
    1e-6,
  );
});

test("temperatura: el cero absoluto es 0 K en las tres escalas", () => {
  assert_relative(convert_value(CELSIUS, KELVIN, -273.15), 0, "", 1);
  assert_close(convert_value(CELSIUS, KELVIN, -273.15), 0, 1e-9);
  assert_close(convert_value(FAHRENHEIT, KELVIN, -459.67), 0, 1e-9);
  assert_equal(MAGNITUDES.temperature.allows_negative, true);
});

test("temperatura: la fórmula que se muestra de cada par", () => {
  assert_deep_equal(Object.keys(TEMPERATURE_FORMULAS).sort(), [
    "celsius>fahrenheit",
    "celsius>kelvin",
    "fahrenheit>celsius",
    "fahrenheit>kelvin",
    "kelvin>celsius",
    "kelvin>fahrenheit",
  ]);
  assert_equal(
    TEMPERATURE_FORMULAS["celsius>fahrenheit"],
    "°F = °C × 9/5 + 32",
  );
  assert_equal(TEMPERATURE_FORMULAS["kelvin>celsius"], "°C = K − 273,15");
});

// ---------------------------------------------------------------------------
// Round trip of every pair
// ---------------------------------------------------------------------------

function check_round_trip(units, label) {
  let pairs = 0;
  for (const from_unit of units) {
    for (const to_unit of units) {
      const there = convert_value(from_unit, to_unit, ROUND_TRIP_VALUE);
      const back = convert_value(to_unit, from_unit, there);
      assert_relative(
        back,
        ROUND_TRIP_VALUE,
        `${label}: ${from_unit.key} to ${to_unit.key} and back`,
        ROUND_TRIP_TOLERANCE,
      );
      pairs += 1;
    }
  }
  return pairs;
}

test("ida y vuelta de todos los pares de cada magnitud", () => {
  let expected_pairs = 0;
  let pairs = 0;
  for (const magnitude_key of MAGNITUDE_KEYS) {
    const units = get_unit_list(magnitude_key);
    expected_pairs += units.length ** 2;
    pairs += check_round_trip(units, magnitude_key);
  }
  assert_equal(pairs, expected_pairs);
  assert_true(pairs > 0, "no pair was checked");
});

test("ida y vuelta de la cocina con cada ingrediente", () => {
  let pairs = 0;
  for (const ingredient of Object.keys(INGREDIENT_DENSITIES)) {
    const units = get_unit_list("cooking", ingredient);
    assert_equal(units.length, 7, ingredient);
    pairs += check_round_trip(units, `cooking with ${ingredient}`);
  }
  assert_equal(pairs, 10 * 7 * 7);
});

// ---------------------------------------------------------------------------
// Cooking
// ---------------------------------------------------------------------------

test("cocina: una taza de harina son 127,2 g", () => {
  const units = get_unit_list("cooking", "flour");
  const cup = units.find((item) => item.key === "cup");
  const gram = units.find((item) => item.key === "gram");
  // 240 ml x 0,53 g/ml.
  assert_relative(convert_value(cup, gram, 1), 127.2);
  assert_relative(convert_value(gram, cup, 127.2), 1);
});

test("cocina: el gramo solo aparece con un ingrediente elegido", () => {
  const keys = (list) => list.map((item) => item.key);
  assert_equal(keys(get_unit_list("cooking")).includes("gram"), false);
  assert_equal(keys(get_unit_list("cooking", "")).includes("gram"), false);
  assert_equal(keys(get_unit_list("cooking", "not_an_ingredient")).length, 6);
  assert_equal(keys(get_unit_list("cooking", "water")).includes("gram"), true);
  // The gram is only a cooking unit with an ingredient: other magnitudes do
  // not get it.
  assert_equal(get_unit_list("length", "water").length, 9);
  assert_equal(get_unit_list("volume", "water").length, 8);
});

test("cocina: las densidades son las de la tabla de la arquitectura", () => {
  // Table 2.3 of docs/03-arquitectura.md. They are approximate averages for
  // reference, not official values (see the phase 3 report).
  assert_deep_equal(INGREDIENT_DENSITIES, {
    water: 1.0,
    milk: 1.03,
    oil: 0.92,
    butter: 0.96,
    honey: 1.42,
    flour: 0.53,
    sugar: 0.85,
    rice: 0.8,
    salt: 1.2,
    cocoa: 0.5,
  });
  const milliliter = get_unit_list("cooking").find(
    (item) => item.key === "milliliter",
  );
  for (const [ingredient, density] of Object.entries(INGREDIENT_DENSITIES)) {
    const gram = get_unit_list("cooking", ingredient).find(
      (item) => item.key === "gram",
    );
    assert_relative(
      convert_value(milliliter, gram, 100),
      100 * density,
      ingredient,
    );
  }
});

// ---------------------------------------------------------------------------
// Unit texts
// ---------------------------------------------------------------------------

function find_unit(magnitude_key, key) {
  return get_unit_list(magnitude_key).find((item) => item.key === key);
}

test("texto de la lista desplegable de cada unidad", () => {
  assert_equal(get_unit_label(find_unit("length", "meter")), "Metro (m)");
  assert_equal(
    get_unit_label(find_unit("length", "nautical_mile")),
    "Milla náutica (nmi)",
  );
  assert_equal(
    get_unit_label(find_unit("volume", "fluid_ounce_us")),
    "Onza líquida (fl oz, EE. UU.)",
  );
  assert_equal(
    get_unit_label(find_unit("volume", "quart_us")),
    "Cuarto de galón (qt, EE. UU.)",
  );
  assert_equal(
    get_unit_label(find_unit("data", "gibibyte")),
    "Gibibyte (GiB, ×1024)",
  );
  assert_equal(
    get_unit_label(find_unit("data", "gigabyte")),
    "Gigabyte (GB, ×1000)",
  );
  // Without a symbol the name carries everything.
  assert_equal(get_unit_label(find_unit("cooking", "cup")), "Taza (240 ml)");
  assert_equal(get_unit_label(find_unit("time", "week")), "Semana");
  assert_equal(get_unit_label(find_unit("time", "year")), "Año de 365 días");
  assert_equal(get_unit_label(find_unit("pressure", "psi")), "PSI (psi)");
});

test("unidad junto a un número: el símbolo, o la palabra si no hay", () => {
  assert_equal(get_unit_text(find_unit("length", "meter"), 1), "m");
  assert_equal(get_unit_text(find_unit("length", "meter"), 25), "m");
  assert_equal(get_unit_text(find_unit("time", "week"), 1), "semana");
  assert_equal(get_unit_text(find_unit("time", "week"), 2), "semanas");
  assert_equal(get_unit_text(find_unit("time", "week"), 0), "semanas");
  assert_equal(get_unit_text(find_unit("time", "week"), 1.5), "semanas");
  // The sign does not decide singular or plural.
  assert_equal(get_unit_text(find_unit("time", "week"), -1), "semana");
  assert_equal(get_unit_text(find_unit("cooking", "cup"), 1), "taza");
  assert_equal(get_unit_text(find_unit("cooking", "cup"), 3), "tazas");
});

test("la palabra de la unidad en singular y en plural", () => {
  assert_equal(get_unit_word(find_unit("length", "meter"), 1), "metro");
  assert_equal(get_unit_word(find_unit("length", "meter"), 12), "metros");
  assert_equal(get_unit_word(find_unit("length", "meter"), -1), "metro");
  assert_equal(get_unit_word(find_unit("length", "meter"), 0), "metros");
  assert_equal(
    get_unit_word(find_unit("length", "nautical_mile"), 1),
    "milla náutica",
  );
  assert_equal(
    get_unit_word(find_unit("length", "nautical_mile"), 2),
    "millas náuticas",
  );
  // Same word in both numbers.
  assert_equal(get_unit_word(find_unit("temperature", "kelvin"), 1), "kelvin");
  assert_equal(get_unit_word(find_unit("temperature", "kelvin"), 5), "kelvin");
  assert_equal(get_unit_word(find_unit("pressure", "psi"), 5), "psi");
  assert_equal(get_unit_word(find_unit("energy", "btu"), 1), "BTU");
  assert_equal(get_unit_word(find_unit("energy", "btu"), 7), "BTU");
});
