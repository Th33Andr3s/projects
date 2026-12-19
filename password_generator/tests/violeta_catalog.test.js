// Tests written by Violeta with the bot catalog (pilot of step 6.7 of
// agents-work, 2026-12-19). They add what the earlier suites left unwatched:
//
// - BotDeValidaciónDeCálculos: the entropy and the level for every
//   combination of types, with and without "avoid confusing", at every length.
// - BotDePruebaAleatoria + BotDePruebaBasadaEnPropiedades: a random walk of
//   actions with a fixed seed, checking the rules of the plan after each step.
// - BotDePruebaDeCasosExtremos: lengths written with an exponent and saved
//   options of the wrong kind (E-010 and E-011 fail until they are fixed).
// - BotDeValidaciónDeEstados: the copy button goes back to "Copiar" after
//   2 seconds, not before.
//
// Expected values are worked out apart from the code under test:
// - The sizes of the alphabets are counted from the character sets of the plan
//   (section 3.2): 26 + 26 + 10 + 25, and 24 + 24 + 8 + 25 without the confusing
//   characters 0 O o 1 l I |, because "|" is in none of the four sets.
// - LOG2_OF_SIZE comes from Python's decimal module (40 digits), not from
//   Math.log2. The product rounds length * log2(size) to the nearest bit and
//   then applies the levels 40, 60 and 90 (plan, section 3.4).
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const STORAGE_KEY = "password_generator_options";
const MIN_LENGTH = 8;
const MAX_LENGTH = 64;
const WALK_SEED = 20261219;
const WALK_STEPS = 300;
// Each step asks for at most 2 numbers per character plus the rejected ones.
const WALK_RANDOM_VALUES = 100000;
const COPIED_MILLISECONDS = 2000;
const CONFUSING = "0Oo1lI|";

const TYPES = [
  { id: "use_uppercase", key: "uppercase", set: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  { id: "use_lowercase", key: "lowercase", set: "abcdefghijklmnopqrstuvwxyz" },
  { id: "use_numbers", key: "numbers", set: "0123456789" },
  { id: "use_symbols", key: "symbols", set: "!@#$%^&*()-_=+[]{};:,.<>?" },
];

const LOG2_OF_SIZE = {
  8: 3,
  10: 3.3219280948874,
  24: 4.5849625007212,
  25: 4.6438561897747,
  26: 4.7004397181411,
  32: 5,
  33: 5.0443941193585,
  35: 5.1292830169450,
  36: 5.1699250014423,
  48: 5.5849625007212,
  49: 5.6147098441152,
  51: 5.6724253419715,
  52: 5.7004397181411,
  56: 5.8073549220576,
  57: 5.8328900141647,
  61: 5.9307373375629,
  62: 5.9541963103869,
  73: 6.1898245588800,
  77: 6.2667865406949,
  81: 6.3398500028846,
  87: 6.4429434958487,
};

// The levels of the plan: below 40 weak, 40 to 59 acceptable, 60 to 89 strong,
// 90 or more very strong.
function expected_level(bits) {
  if (bits >= 90) return { level: "4", label: "Muy fuerte" };
  if (bits >= 60) return { level: "3", label: "Fuerte" };
  if (bits >= 40) return { level: "2", label: "Aceptable" };
  return { level: "1", label: "Débil" };
}

// The characters a type can give, with or without the confusing ones.
function characters_of(type, avoid_confusing) {
  return [...type.set].filter((character) =>
    !(avoid_confusing && CONFUSING.includes(character))
  ).join("");
}

// Small seeded generator (mulberry32): the same seed gives the same numbers on
// every run. It returns whole numbers from 0 to 2^32 - 1.
function seeded_numbers(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return (mixed ^ (mixed >>> 14)) >>> 0;
  };
}

const WAIT = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

// ---------------------------------------------------------------------------
// BotDeValidaciónDeCálculos
// ---------------------------------------------------------------------------

test("entropía y nivel correctos en las 30 combinaciones y las 57 longitudes", async () => {
  let checked = 0;
  for (let mask = 1; mask <= 15; mask += 1) {
    for (const avoid_confusing of [false, true]) {
      const active = TYPES.filter((_, index) => (mask >> index) & 1);
      const size = active.reduce(
        (total, type) => total + characters_of(type, avoid_confusing).length,
        0,
      );
      assert_true(size in LOG2_OF_SIZE, `no expected value for size ${size}`);
      const stored = { length: MIN_LENGTH, avoid_confusing };
      for (const type of TYPES) stored[type.key] = active.includes(type);
      await with_page((page) => {
        for (let length = MIN_LENGTH; length <= MAX_LENGTH; length += 1) {
          page.slide("length_slider", String(length));
          const bits = Math.round(length * LOG2_OF_SIZE[size]);
          const where =
            `types ${mask}, avoid ${avoid_confusing}, size ${size}, length ${length}:`;
          assert_equal(page.text("strength_bits"), `${bits} bits`, where);
          const level = expected_level(bits);
          assert_equal(page.text("strength_label"), level.label, where);
          assert_equal(page.data("strength", "level"), level.level, where);
          checked += 1;
        }
      }, { [STORAGE_KEY]: JSON.stringify(stored) });
    }
  }
  assert_equal(checked, 30 * 57);
});

// ---------------------------------------------------------------------------
// BotDePruebaAleatoria + BotDePruebaBasadaEnPropiedades
// ---------------------------------------------------------------------------

test("recorrido al azar con semilla fija: las reglas se cumplen tras cada acción", () =>
  with_page(async (page) => {
    const pick = seeded_numbers(WALK_SEED);
    // The page draws its random numbers from a list made with another seed,
    // so the passwords of this walk are the same on every run too.
    const draw = seeded_numbers(WALK_SEED + 1);
    page.feed_random_values(Array.from({ length: WALK_RANDOM_VALUES }, draw));
    const log = [];
    const frame = document.querySelector('iframe[title="page under test"]');
    const page_errors = [];
    frame.contentWindow.addEventListener(
      "error",
      (event) => page_errors.push(event.message),
    );
    frame.contentWindow.addEventListener(
      "unhandledrejection",
      (event) => page_errors.push(String(event.reason)),
    );
    const where = () =>
      `seed ${WALK_SEED}, ${log.length} steps: ${log.slice(-6).join(" > ")}`;

    function check() {
      const active = TYPES.filter((type) => page.is_checked(type.id));
      assert_true(active.length >= 1, `no type is active; ${where()}`);
      const avoid_confusing = page.is_checked("avoid_confusing");
      const length = Number(page.value("length_slider"));
      assert_true(
        Number.isInteger(length) && length >= MIN_LENGTH &&
          length <= MAX_LENGTH,
        `length ${length} out of range; ${where()}`,
      );
      assert_equal(page.value("length_input"), String(length), where());
      const password = page.text("password_output");
      assert_equal(password.length, length, where());
      const alphabets = active.map((type) =>
        characters_of(type, avoid_confusing)
      );
      for (const character of password) {
        assert_true(
          alphabets.some((alphabet) => alphabet.includes(character)),
          `"${character}" is not allowed; ${where()}`,
        );
      }
      for (const alphabet of alphabets) {
        assert_true(
          [...password].some((character) => alphabet.includes(character)),
          `no character of ${alphabet.slice(0, 6)}...; ${where()}`,
        );
      }
      const size = alphabets.join("").length;
      const bits = Math.round(length * LOG2_OF_SIZE[size]);
      assert_equal(page.text("strength_bits"), `${bits} bits`, where());
      assert_equal(
        page.text("strength_label"),
        expected_level(bits).label,
        where(),
      );
      // Only the options are saved, and they are the ones on screen.
      const raw = localStorage.getItem(STORAGE_KEY);
      assert_true(!raw.includes(password), `password saved; ${where()}`);
      const expected_options = { length, avoid_confusing };
      for (const type of TYPES) {
        expected_options[type.key] = page.is_checked(type.id);
      }
      assert_deep_equal(JSON.parse(raw), expected_options, where());
    }

    check();
    for (let step = 0; step < WALK_STEPS; step += 1) {
      const kind = pick() % 10;
      const unit = () => pick() / 2 ** 32;
      if (kind <= 2) {
        const length = MIN_LENGTH + Math.floor(unit() * 57);
        log.push(`slide ${length}`);
        page.slide("length_slider", String(length));
      } else if (kind === 3) {
        const text = String(1 + Math.floor(unit() * 80));
        log.push(`type ${text}`);
        page.type("length_input", text);
        page.leave("length_input");
      } else if (kind === 4) {
        const junk = ["", "abc", "-3", "7.9", "  "][pick() % 5];
        log.push(`type "${junk}"`);
        page.type("length_input", junk);
        page.leave("length_input");
      } else if (kind === 5) {
        const type = TYPES[pick() % 4];
        log.push(`toggle ${type.key}`);
        await page.click(type.id);
      } else if (kind === 6) {
        log.push("toggle avoid_confusing");
        await page.click("avoid_confusing");
      } else if (kind <= 8) {
        log.push("regenerate");
        await page.click("regenerate_button");
      } else {
        log.push("copy");
        await page.click("copy_button");
        assert_equal(page.copied.at(-1), page.text("password_output"), where());
      }
      check();
    }
    assert_deep_equal(page_errors, [], `errors in the page; ${where()}`);
  }));

// With the four types and length 8 there are only four mandatory characters,
// one of each type. If they were not shuffled they would always come first and
// in the same order, so the first character would always be an uppercase
// letter. With the real random source, the chance that 200 shuffled passwords
// all start with an uppercase letter is below 10^-90.
test("el barajado mueve los caracteres obligatorios: la primera posición no es siempre del mismo tipo", () =>
  with_page((page) => {
    page.slide("length_slider", "8");
    const uppercase = TYPES[0].set;
    let starts_with_uppercase = 0;
    for (let count = 0; count < 200; count += 1) {
      page.press("regenerate_button");
      if (uppercase.includes(page.text("password_output")[0])) {
        starts_with_uppercase += 1;
      }
    }
    assert_true(
      starts_with_uppercase < 200,
      "all 200 passwords start with an uppercase letter",
    );
  }));

// ---------------------------------------------------------------------------
// BotDePruebaDeCasosExtremos
// ---------------------------------------------------------------------------

// E-010. A number field accepts "2e1" (20). The page applies 20 while it is
// typed, and then, on leaving the field, reads it again with parseInt, which
// stops at the "e" and sees 2.
test("una longitud escrita con exponente vale lo mismo al salir del campo (E-010)", () =>
  with_page((page) => {
    const cases = [
      ["2e1", "20"],
      ["1e1", "10"],
      ["9e0", "9"],
      ["0.5e2", "50"],
      // 1e2 is 100: out of range, so the nearest valid length is 64.
      ["1e2", "64"],
    ];
    for (const [typed, expected] of cases) {
      page.type("length_input", typed);
      page.leave("length_input");
      assert_equal(page.value("length_input"), expected, `typed ${typed}:`);
      assert_equal(page.value("length_slider"), expected, `typed ${typed}:`);
      assert_equal(
        page.text("password_output").length,
        Number(expected),
        `typed ${typed}:`,
      );
    }
  }));

// E-011. The plan says a saved value that is not valid is discarded. A text or
// a list saved as the whole value has its own "length", and that is taken as
// the length of the password.
test("un valor guardado que no es un objeto se descarta, aunque tenga longitud (E-011)", async () => {
  const wrong_values = {
    "a text of 20 characters": JSON.stringify("a".repeat(20)),
    "a list of 30 items": JSON.stringify(new Array(30).fill(0)),
  };
  for (const [name, stored] of Object.entries(wrong_values)) {
    await with_page((page) => {
      assert_equal(page.value("length_slider"), "16", name);
      assert_equal(page.text("password_output").length, 16, name);
    }, { [STORAGE_KEY]: stored });
  }
});

test("una clave __proto__ guardada no cambia ninguna opción", () =>
  with_page(
    (page) => {
      assert_true(page.is_checked("use_symbols"), "symbols stay on");
      assert_equal(page.value("length_slider"), "16");
    },
    {
      [STORAGE_KEY]:
        '{"length":16,"uppercase":true,"__proto__":{"symbols":false}}',
    },
  ));

// ---------------------------------------------------------------------------
// BotDeValidaciónDeEstados
// ---------------------------------------------------------------------------

test("el botón dice «Copiada» durante unos 2 segundos y luego vuelve a «Copiar»", () =>
  with_page(async (page) => {
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), "Copiada");
    await WAIT(COPIED_MILLISECONDS / 2);
    assert_equal(page.text("copy_label"), "Copiada", "after 1 second");
    await WAIT(COPIED_MILLISECONDS / 2 + 300);
    assert_equal(page.text("copy_label"), "Copiar", "after 2.3 seconds");
    assert_equal(page.text("copy_status"), "");
  }));

// ---------------------------------------------------------------------------
// Check of the correction of E-009 (D-11): taller slider, no new horizontal
// scroll. The sizes and text scales are the ones of the D-11 criteria.
// ---------------------------------------------------------------------------

const D11_WIDTHS_PX = [320, 360, 390, 768, 1440];
const D11_TEXT_SCALES_PERCENT = [100, 200];

test("con el deslizador de 44 px no hay desplazamiento horizontal ni el deslizador se sale de la pantalla (D-11)", async () => {
  for (const width of D11_WIDTHS_PX) {
    for (const scale of D11_TEXT_SCALES_PERCENT) {
      await with_page(
        (page) => {
          page.set_text_scale(scale);
          const frame = document.querySelector(
            "iframe[title='page under test']",
          );
          const root = frame.contentDocument.documentElement;
          const label = `${width} px wide, text at ${scale} %`;
          assert_true(
            root.scrollWidth <= root.clientWidth,
            `${label}: scrollWidth ${root.scrollWidth} is wider than ${root.clientWidth}`,
          );
          const slider = frame.contentDocument.getElementById("length_slider");
          const rect = slider.getBoundingClientRect();
          assert_true(rect.left >= 0, `${label}: the slider starts off screen`);
          assert_true(
            rect.right <= root.clientWidth,
            `${label}: the slider ends at ${rect.right}, past ${root.clientWidth}`,
          );
        },
        {},
        width,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// Check of the corrections of E-010 (D-12) and E-011 (D-13). They go beyond the
// four values of the D-12 criteria: other ways to write an exponent, the
// borders of 8 and 64, and every shape of saved value that is not an object.
// ---------------------------------------------------------------------------

const DEFAULT_SAVED_OPTIONS = {
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  avoid_confusing: true,
};

// [typed text, slider right after typing, field after leaving it]. A text that
// is a whole number from 8 to 64 is applied while typing; any other is applied
// only on leaving, cut to the nearest length (a decimal part is dropped, as
// before D-12: 12.5 gives 12).
const EXPONENT_CASES = [
  ["2E1", "20", "20"],
  ["1e+1", "10", "10"],
  ["2e+1", "20", "20"],
  ["2e01", "20", "20"],
  ["1.2e1", "12", "12"],
  ["1.99e1", "16", "19"],
  [".5e2", "50", "50"],
  ["5e1", "50", "50"],
  ["8e0", "8", "8"],
  ["6.4e1", "64", "64"],
  ["6.5e1", "16", "64"],
  ["7e0", "16", "8"],
  ["1e3", "16", "64"],
  ["1e308", "16", "64"],
  ["1e-1", "16", "8"],
  ["-5e1", "16", "8"],
  ["0e0", "16", "8"],
];

test("longitudes con exponente: lo escrito y lo que queda al salir coinciden y se cortan a 8 o 64 (D-12)", async () => {
  for (const [typed, while_typing, after_leaving] of EXPONENT_CASES) {
    await with_page((page) => {
      const label = `typed ${typed}:`;
      page.type("length_input", typed);
      assert_equal(page.value("length_slider"), while_typing, label);
      page.leave("length_input");
      assert_equal(page.value("length_input"), after_leaving, label);
      assert_equal(page.value("length_slider"), after_leaving, label);
      assert_equal(
        page.text("password_output").length,
        Number(after_leaving),
        label,
      );
      assert_equal(
        JSON.parse(localStorage.getItem(STORAGE_KEY)).length,
        Number(after_leaving),
        `${label} saved length`,
      );
    });
  }
});

test("una longitud con exponente no cambia lo que ya funcionaba: enteros, vacío y texto inválido (D-12)", async () => {
  // [typed text, field after leaving]. "abc" is refused by a number field, so
  // it is left empty, and an empty field keeps the length it had.
  const unchanged_cases = [
    ["24", "24"],
    ["8", "8"],
    ["64", "64"],
    ["7", "8"],
    ["65", "64"],
    ["12.5", "12"],
    ["", "16"],
    ["abc", "16"],
  ];
  for (const [typed, after_leaving] of unchanged_cases) {
    await with_page((page) => {
      page.type("length_input", typed);
      page.leave("length_input");
      assert_equal(
        page.value("length_input"),
        after_leaving,
        `typed "${typed}":`,
      );
      assert_equal(
        page.value("length_slider"),
        after_leaving,
        `typed "${typed}":`,
      );
    });
  }
});

const NOT_AN_OBJECT_VALUES = {
  "a text of 8 characters": "a".repeat(8),
  "a text of 20 characters": "a".repeat(20),
  "a text of 64 characters": "a".repeat(64),
  "a text that looks like options": '{"length":24,"symbols":false}',
  "an empty list": [],
  "a list of 8 items": new Array(8).fill(true),
  "a list of 30 items": new Array(30).fill(0),
  "a list of 64 items": new Array(64).fill(false),
  "a list with an options object": [{ length: 24, symbols: false }],
};

test("un valor guardado que es un texto o una lista deja todas las opciones por defecto y se reescribe como objeto (D-13)", async () => {
  for (const [name, value] of Object.entries(NOT_AN_OBJECT_VALUES)) {
    await with_page((page) => {
      assert_equal(page.value("length_slider"), "16", name);
      assert_equal(page.value("length_input"), "16", name);
      assert_equal(page.text("password_output").length, 16, name);
      for (const type of TYPES) {
        assert_true(page.is_checked(type.id), `${name}: ${type.key} on`);
      }
      assert_true(page.is_checked("avoid_confusing"), `${name}: avoid on`);
      assert_deep_equal(
        JSON.parse(localStorage.getItem(STORAGE_KEY)),
        DEFAULT_SAVED_OPTIONS,
        name,
      );
    }, { [STORAGE_KEY]: JSON.stringify(value) });
  }
});

test("los valores guardados que ya se descartaban bien y los objetos válidos siguen igual (D-13)", async () => {
  const discarded = {
    "a number": "20",
    "true": "true",
    "null": "null",
    "text that is not JSON": "{not json",
    "length as text": '{"length":"20"}',
    "length with decimals": '{"length":20.5}',
    "length below 8": '{"length":7}',
    "length above 64": '{"length":65}',
    "length null": '{"length":null}',
  };
  for (const [name, stored] of Object.entries(discarded)) {
    await with_page((page) => {
      assert_equal(page.value("length_slider"), "16", name);
      assert_equal(page.text("password_output").length, 16, name);
    }, { [STORAGE_KEY]: stored });
  }
  // A real object of options is still read: its valid fields are kept, and the
  // fields it lacks or has wrong go back to the default.
  await with_page((page) => {
    assert_equal(page.value("length_slider"), "30", "object");
    assert_equal(page.is_checked("use_uppercase"), false, "uppercase off");
    assert_equal(page.is_checked("use_numbers"), true, "numbers default");
    assert_equal(page.is_checked("avoid_confusing"), true, "avoid default");
    assert_equal(page.text("password_output").length, 30, "object");
  }, {
    [STORAGE_KEY]: '{"length":30,"uppercase":false,"numbers":"no","extra":[1]}',
  });
});
