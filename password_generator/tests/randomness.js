// Statistical test of the password randomness (D-15, phase 6). It opens the
// real page in an iframe with the helper of the suite, presses "Generar otra"
// many times, reads each password on screen and only counts: no password is
// kept. It is not part of the suite (it is not in TEST_FILES of index.html):
// run it with `python tests/run_randomness.py` (docs/03-arquitectura.md,
// section 3).
//
// Three families of chi-square tests, 60 in total:
//   F1  every character of a type appears as often as the others of its type;
//   F2  the non-mandatory characters split among the types by alphabet size;
//   P   after the shuffle, every type falls in every position equally often.
// Parameters, critical values and what is not covered are fixed in section 3
// of docs/03-arquitectura.md.

import { with_page } from "./page_driver.js";

// ---------------------------------------------------------------------------
// Parameters fixed before running (docs/03-arquitectura.md, 3.2)
// ---------------------------------------------------------------------------

const OFFICIAL_PASSWORDS = 300000;
const LENGTHS = [8, 16, 64];
// Pass/fail threshold of one chi-square test: significance 0.01 for the whole
// set, Bonferroni-corrected over 60 tests, upper tail only (3.5).
const CRITICAL_VALUES = {
  3: 20.0383,
  7: 28.6628,
  9: 32.4464,
  15: 42.8408,
  23: 55.4909,
  24: 57.0110,
  25: 58.5205,
  63: 111.3577,
  77: 129.5955,
  83: 137.2931,
};

// ---------------------------------------------------------------------------
// Other constants
// ---------------------------------------------------------------------------

// Written here on purpose, as in the other tests: they must not be read from
// js/main.js, which cannot be imported and is the thing under test.
const STORAGE_KEY = "password_generator_options";
const CONFUSING_CHARACTERS = "0Oo1lI|";
const ALL_TYPES = [
  { name: "uppercase", characters: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  { name: "lowercase", characters: "abcdefghijklmnopqrstuvwxyz" },
  { name: "numbers", characters: "0123456789" },
  { name: "symbols", characters: "!@#$%^&*()-_=+[]{};:,.<>?" },
];
const FOUR_TYPES_NAME = "four_types";
const ASCII_LIMIT = 128;
// Control is given back to the page every so many clicks so the title shows
// the progress.
const YIELD_EVERY = 5000;
const MAX_TRIAL_PASSWORDS = 10000000;
const RELATIVE_TOLERANCE = 1e-9;
const MAX_FAILED_NAMES_IN_TITLE = 5;
const RECEIVER_PATTERN = /^http:\/\/127\.0\.0\.1:\d{1,5}\/?$/;
const PAYLOAD_VERSION = 1;

const TEXTS = {
  running: "Ejecutando…",
  rule_length: "una contraseña no mide lo pedido",
  rule_character: "una contraseña tiene un carácter fuera del alfabeto",
  rule_type: "a una contraseña le falta un tipo de los activos",
  rule_form: "el formulario no muestra las opciones pedidas",
  self_check: "la autocomprobación de los estadísticos no coincide",
  send_failed: "No se pudo enviar el detalle al lanzador: ",
  trial_note:
    "Es un ensayo: la muestra no es la oficial, así que el veredicto nunca es PASS.",
  no_receiver:
    "Sin receptor: el detalle solo se muestra en esta página, no se guarda.",
};

// ---------------------------------------------------------------------------
// Configurations (docs/03-arquitectura.md, 3.3)
// ---------------------------------------------------------------------------

function alphabet_of(type, avoid_confusing) {
  return avoid_confusing
    ? [...type.characters].filter((character) =>
      !CONFUSING_CHARACTERS.includes(character)
    ).join("")
    : type.characters;
}

// Every set of types, with and without "avoid confusing", at every length.
// The four types go first.
function build_configurations() {
  const sets = [
    { name: FOUR_TYPES_NAME, types: ALL_TYPES },
    ...ALL_TYPES.map((type) => ({ name: type.name, types: [type] })),
  ];
  const configurations = [];
  for (const set of sets) {
    for (const avoid_confusing of [true, false]) {
      for (const length of LENGTHS) {
        const mode = avoid_confusing ? "avoid" : "keep";
        configurations.push({
          key: `${set.name}/${mode}/${length}`,
          set_name: set.name,
          avoid_confusing,
          length,
          types: set.types.map((type) => ({
            name: type.name,
            characters: alphabet_of(type, avoid_confusing),
          })),
        });
      }
    }
  }
  return configurations;
}

// What the page saves in localStorage for that configuration.
function stored_options(configuration) {
  const options = {
    length: configuration.length,
    avoid_confusing: configuration.avoid_confusing,
  };
  for (const type of ALL_TYPES) {
    options[type.name] = configuration.types.some((active) =>
      active.name === type.name
    );
  }
  return options;
}

// ---------------------------------------------------------------------------
// Counting
// ---------------------------------------------------------------------------

// `counts` holds everything the statistics need and nothing else, so it can
// be written to a file and the tests recomputed apart. No password is kept.
function create_tally(configuration) {
  const four = configuration.set_name === FOUR_TYPES_NAME;
  const length = configuration.length;
  const counts = {
    key: configuration.key,
    length,
    avoid_confusing: configuration.avoid_confusing,
    passwords: 0,
    types: configuration.types.map((type) => ({
      name: type.name,
      characters: type.characters,
      character_counts: new Array(type.characters.length).fill(0),
      // How many passwords have exactly d characters of this type.
      amount_histogram: new Array(length + 1).fill(0),
      // In how many passwords this type is in each position (four types only).
      position_counts: four ? new Array(length).fill(0) : null,
    })),
  };

  const type_lookup = new Int8Array(ASCII_LIMIT).fill(-1);
  const index_lookup = new Int16Array(ASCII_LIMIT);
  counts.types.forEach((type, type_index) => {
    [...type.characters].forEach((character, character_index) => {
      type_lookup[character.charCodeAt(0)] = type_index;
      index_lookup[character.charCodeAt(0)] = character_index;
    });
  });
  const per_type = new Int32Array(counts.types.length);

  // Returns null if the password is fine, or the text of the rule it breaks.
  function add_password(password) {
    if (password.length !== length) return TEXTS.rule_length;
    per_type.fill(0);
    for (let position = 0; position < length; position += 1) {
      const code = password.charCodeAt(position);
      const type_index = code < ASCII_LIMIT ? type_lookup[code] : -1;
      if (type_index < 0) return TEXTS.rule_character;
      const type = counts.types[type_index];
      type.character_counts[index_lookup[code]] += 1;
      per_type[type_index] += 1;
      if (four) type.position_counts[position] += 1;
    }
    for (let type_index = 0; type_index < per_type.length; type_index += 1) {
      if (per_type[type_index] === 0) return TEXTS.rule_type;
      counts.types[type_index].amount_histogram[per_type[type_index]] += 1;
    }
    counts.passwords += 1;
    return null;
  }

  return { counts, add_password };
}

// ---------------------------------------------------------------------------
// Statistics (docs/03-arquitectura.md, 3.4)
// ---------------------------------------------------------------------------

function sum(numbers) {
  return numbers.reduce((total, value) => total + value, 0);
}

function critical_value(degrees_of_freedom) {
  const critical = CRITICAL_VALUES[degrees_of_freedom];
  if (critical === undefined) {
    throw new Error(`no critical value for ${degrees_of_freedom} degrees`);
  }
  return critical;
}

function make_result(counts, kind, detail, statistic, degrees_of_freedom) {
  if (!Number.isFinite(statistic)) {
    throw new Error(
      `${counts.key} ${kind} ${detail}: statistic is ${statistic}`,
    );
  }
  const critical = critical_value(degrees_of_freedom);
  return {
    id: detail ? `${counts.key} ${kind}:${detail}` : `${counts.key} ${kind}`,
    kind,
    detail,
    statistic,
    degrees_of_freedom,
    critical,
    ratio: statistic / critical,
    passed: statistic <= critical,
  };
}

// The chi-square tests of one configuration, computed from its counts alone.
function compute_tests(counts) {
  const results = [];
  const total_characters = sum(
    counts.types.map((type) => type.characters.length),
  );
  const type_totals = counts.types.map((type) => sum(type.character_counts));

  // F1: inside each type, every character as often as its neighbours.
  let f1 = 0;
  counts.types.forEach((type, type_index) => {
    const expected = type_totals[type_index] / type.characters.length;
    if (!(expected > 0)) throw new Error(`${counts.key}: nothing counted`);
    for (const observed of type.character_counts) {
      f1 += (observed - expected) ** 2 / expected;
    }
  });
  results.push(
    make_result(counts, "F1", "", f1, total_characters - counts.types.length),
  );

  if (counts.types.length !== ALL_TYPES.length) return results;

  // F2: the characters that are not mandatory split by alphabet size.
  const free_characters = counts.passwords * (counts.length - ALL_TYPES.length);
  let f2 = 0;
  counts.types.forEach((type, type_index) => {
    const observed = type_totals[type_index] - counts.passwords;
    const expected = free_characters * type.characters.length /
      total_characters;
    f2 += (observed - expected) ** 2 / expected;
  });
  results.push(make_result(counts, "F2", "", f2, ALL_TYPES.length - 1));

  // P: given how many characters of a type each password has, they must be
  // spread evenly over the positions. S is the variance of that spread.
  counts.types.forEach((type, type_index) => {
    const length = counts.length;
    const mean = type_totals[type_index] / length;
    let spread = 0;
    for (const in_position of type.position_counts) {
      spread += (in_position - mean) ** 2;
    }
    let variance = 0;
    type.amount_histogram.forEach((passwords, amount) => {
      variance += passwords * amount * (length - amount) /
        (length * (length - 1));
    });
    if (!(variance > 0)) throw new Error(`${counts.key}: no variance`);
    results.push(
      make_result(counts, "P", type.name, spread / variance, length - 1),
    );
  });
  return results;
}

// ---------------------------------------------------------------------------
// Self-check: fixed passwords whose statistics were computed apart (Python,
// exact fractions, outside the repository, 2026-12-19)
// ---------------------------------------------------------------------------

const SELF_CHECK_CASES = [
  {
    configuration_key: `${FOUR_TYPES_NAME}/avoid/8`,
    passwords: [
      "aB3$kLm9",
      "Xy7!Qw2#",
      "pR4&tU8@",
      "5eZ%vN6^",
      "Mg2*Hj9(",
      "d-Cs3Tb8",
      "FFa7?uuA",
      "9;zK4yWr",
    ],
    expected: [
      { id: "F1", statistic: 35.55686274509804, degrees_of_freedom: 77 },
      { id: "F2", statistic: 8.854375, degrees_of_freedom: 3 },
      { id: "P:uppercase", statistic: 5.02020202020202, degrees_of_freedom: 7 },
      {
        id: "P:lowercase",
        statistic: 4.148148148148148,
        degrees_of_freedom: 7,
      },
      {
        id: "P:numbers",
        statistic: 10.384615384615385,
        degrees_of_freedom: 7,
      },
      { id: "P:symbols", statistic: 20.63157894736842, degrees_of_freedom: 7 },
    ],
  },
  {
    configuration_key: "numbers/avoid/8",
    passwords: [
      "23456789",
      "22334455",
      "98765432",
      "55555555",
      "27384956",
      "34343434",
    ],
    expected: [
      { id: "F1", statistic: 17.333333333333332, degrees_of_freedom: 7 },
    ],
  },
];

function is_close(value, expected) {
  return Math.abs(value - expected) <=
    RELATIVE_TOLERANCE * Math.max(1, Math.abs(expected));
}

// Returns the list of differences; an empty list means the code that turns
// counts into statistics agrees with the independent calculation.
function run_self_check(configurations) {
  const differences = [];
  for (const check of SELF_CHECK_CASES) {
    const configuration = configurations.find((candidate) =>
      candidate.key === check.configuration_key
    );
    const { counts, add_password } = create_tally(configuration);
    for (const password of check.passwords) {
      if (add_password(password) !== null) {
        differences.push(`${check.configuration_key}: fixed password refused`);
      }
    }
    const results = compute_tests(counts);
    for (const expected of check.expected) {
      const found = results.find((result) =>
        (result.detail ? `${result.kind}:${result.detail}` : result.kind) ===
          expected.id
      );
      if (
        !found || found.degrees_of_freedom !== expected.degrees_of_freedom ||
        !is_close(found.statistic, expected.statistic)
      ) {
        differences.push(`${check.configuration_key} ${expected.id}`);
      }
    }
    if (results.length !== check.expected.length) {
      differences.push(`${check.configuration_key}: number of tests`);
    }
  }
  return differences;
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

function read_parameters() {
  const query = new URLSearchParams(globalThis.location.search);
  let passwords = OFFICIAL_PASSWORDS;
  const raw_passwords = query.get("passwords");
  if (raw_passwords !== null) {
    passwords = Number(raw_passwords);
    if (
      !/^[1-9][0-9]*$/.test(raw_passwords) || passwords > MAX_TRIAL_PASSWORDS
    ) {
      throw new Error(
        `passwords must be a whole number up to ${MAX_TRIAL_PASSWORDS}`,
      );
    }
  }
  const receiver = query.get("receiver");
  // Only a receiver in this same computer is accepted.
  if (receiver !== null && !RECEIVER_PATTERN.test(receiver)) {
    throw new Error("receiver must be http://127.0.0.1:<port>/");
  }
  return {
    passwords,
    receiver,
    fail_fast: query.get("fail_fast") === "1",
    official: passwords === OFFICIAL_PASSWORDS,
  };
}

// The form must show what was asked for before anything is counted.
function check_form(page, configuration) {
  const options = stored_options(configuration);
  const matches = page.value("length_input") === String(options.length) &&
    page.value("length_slider") === String(options.length) &&
    page.is_checked("avoid_confusing") === options.avoid_confusing &&
    ALL_TYPES.every((type) =>
      page.is_checked(`use_${type.name}`) === options[type.name]
    );
  return matches ? null : TEXTS.rule_form;
}

function pause() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function set_progress(text) {
  document.title = `RUNNING ${text}`;
  document.getElementById("progress").textContent = text;
}

function judge(results, official) {
  const failed = results.filter((result) => !result.passed);
  const passed = results.length - failed.length;
  const names = failed.slice(0, MAX_FAILED_NAMES_IN_TITLE).map((result) =>
    result.id
  ).join("; ");
  const more = failed.length > MAX_FAILED_NAMES_IN_TITLE ? "; …" : "";
  const counts_text = `${passed}/${results.length}`;
  if (!official) {
    return `TRIAL ${counts_text}${names ? `: ${names}${more}` : ""}`;
  }
  return failed.length === 0
    ? `PASS ${counts_text}`
    : `FAIL ${counts_text}: ${names}${more}`;
}

function format_number(value, decimals) {
  return value.toFixed(decimals);
}

function show_results(entries, title, notes) {
  document.getElementById("verdict").textContent = title;
  const container = document.getElementById("results");
  container.replaceChildren();
  for (const note of notes) {
    const paragraph = document.createElement("p");
    paragraph.textContent = note;
    container.append(paragraph);
  }
  const list = document.createElement("ul");
  list.className = "results";
  for (const entry of entries) {
    for (const result of entry.tests) {
      const item = document.createElement("li");
      item.className = result.passed ? "pass" : "fail";
      item.textContent = `${result.passed ? "PASS" : "FAIL"} ${result.id} ` +
        `estadístico ${format_number(result.statistic, 4)} ` +
        `gl ${result.degrees_of_freedom} ` +
        `crítico ${format_number(result.critical, 4)} ` +
        `cociente ${format_number(result.ratio, 4)}`;
      list.append(item);
    }
  }
  container.append(list);
}

async function send_to_receiver(receiver, payload) {
  // "no-cors" and a plain text body make this a simple request: the launcher
  // does not need to answer a preflight.
  await fetch(receiver, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(payload),
  });
}

async function count_configuration(configuration, parameters, progress) {
  const started = performance.now();
  const { counts, add_password } = create_tally(configuration);
  let violation = null;
  const stored = {
    [STORAGE_KEY]: JSON.stringify(stored_options(configuration)),
  };
  await with_page(async (page) => {
    violation = check_form(page, configuration);
    for (let done = 0; violation === null && done < parameters.passwords;) {
      page.press("regenerate_button");
      violation = add_password(page.text("password_output"));
      done += 1;
      if (done % YIELD_EVERY === 0) {
        set_progress(
          `${progress} ${configuration.key} ${done}/${parameters.passwords}`,
        );
        await pause();
      }
    }
  }, stored);
  return { counts, violation, elapsed_ms: performance.now() - started };
}

async function main() {
  const run_started = performance.now();
  const parameters = read_parameters();
  const configurations = build_configurations();
  const entries = [];
  const notes = [];
  let verdict_title = null;
  let violation = null;

  const differences = run_self_check(configurations);
  if (differences.length > 0) {
    violation = `${TEXTS.self_check}: ${differences.join("; ")}`;
    verdict_title = `FAIL ${TEXTS.self_check}`;
  }

  for (let index = 0; violation === null && index < configurations.length;) {
    const configuration = configurations[index];
    index += 1;
    set_progress(`${index}/${configurations.length} ${configuration.key}`);
    const counted = await count_configuration(
      configuration,
      parameters,
      `${index}/${configurations.length}`,
    );
    if (counted.violation !== null) {
      violation = `${configuration.key}: ${counted.violation}`;
      verdict_title = `FAIL ${violation}`;
      break;
    }
    const tests = compute_tests(counted.counts);
    entries.push({
      key: configuration.key,
      counts: counted.counts,
      tests,
      elapsed_ms: counted.elapsed_ms,
    });
    if (parameters.fail_fast && tests.some((result) => !result.passed)) break;
  }

  const results = entries.flatMap((entry) => entry.tests);
  if (verdict_title === null) {
    verdict_title = judge(results, parameters.official);
  }
  if (!parameters.official) notes.push(TEXTS.trial_note);
  if (parameters.receiver === null) notes.push(TEXTS.no_receiver);
  show_results(entries, verdict_title, notes);

  const payload = {
    version: PAYLOAD_VERSION,
    title: verdict_title,
    official: parameters.official,
    passwords_per_configuration: parameters.passwords,
    fail_fast: parameters.fail_fast,
    violation,
    total_ms: performance.now() - run_started,
    configurations: entries,
  };
  if (parameters.receiver !== null) {
    try {
      await send_to_receiver(parameters.receiver, payload);
    } catch (error) {
      notes.push(`${TEXTS.send_failed}${error.message}`);
      show_results(entries, verdict_title, notes);
    }
  }
  // The title goes last: the launcher reads it as the signal that the detail
  // is already delivered.
  document.title = verdict_title;
}

function show_error(error) {
  const message = error instanceof Error ? error.message : String(error);
  document.title = `ERROR ${message}`;
  document.getElementById("verdict").textContent = `ERROR ${message}`;
}

globalThis.addEventListener("error", (event) => show_error(event.error));
globalThis.addEventListener(
  "unhandledrejection",
  (event) => show_error(event.reason),
);
document.getElementById("verdict").textContent = TEXTS.running;
main().catch(show_error);
