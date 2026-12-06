// Minimal test runner for the browser (no Node, no npm, no test library:
// ../../CLAUDE.md 2.2 and 2.5).
//
// Contract with tests/run_tests.py (docs/03-arquitectura.md, test page
// contract): when the run ends, the page title is "PASS n/n" or
// "FAIL k/n: name; name". Zero tests, an uncaught error, an unhandled rejection
// or a test file that does not load also end in FAIL.

// The seed of every random generator of the tests. It is printed on the page,
// and a test that uses it puts it in its failure message.
export const TEST_SEED = 20261204;

const TEST_TIMEOUT_MS = 30000;
const NO_FILE = "(sin archivo)";
const ERRORS_GROUP = "(errores sin capturar)";

const registered_tests = [];
const uncaught_errors = [];
let current_file = NO_FILE;

// The page calls this before it imports each test file, so every test is
// listed under the file that registered it.
export function begin_file(file_name) {
  current_file = file_name;
}

export function test(name, body) {
  registered_tests.push({ file: current_file, name, body });
}

export function assert_true(value, message = "expected a true value") {
  if (!value) throw new Error(message);
}

export function assert_equal(actual, expected, message = "") {
  if (!Object.is(actual, expected)) {
    throw new Error(
      `${message} expected ${format(expected)} but got ${format(actual)}`
        .trim(),
    );
  }
}

// Structural comparison: arrays, plain objects (key order does not matter),
// typed arrays and primitives (compared with Object.is).
export function assert_deep_equal(actual, expected, message = "") {
  const difference = find_difference(actual, expected, "value");
  if (difference) throw new Error(`${message} ${difference}`.trim());
}

// Decimals are compared with a tolerance, never exactly (lessons, 2026-11-30).
export function assert_close(actual, expected, tolerance, message = "") {
  if (!(Math.abs(actual - expected) <= tolerance)) {
    throw new Error(
      `${message} expected ${expected} +/- ${tolerance} but got ${actual}`
        .trim(),
    );
  }
}

// Passes only if `body` throws.
export async function assert_throws(body, message = "expected an error") {
  try {
    await body();
  } catch {
    return;
  }
  throw new Error(message);
}

function format(value) {
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}

function find_difference(actual, expected, path) {
  if (Object.is(actual, expected)) return "";
  const both_objects = actual !== null && expected !== null &&
    typeof actual === "object" && typeof expected === "object";
  if (!both_objects) {
    return `at ${path}: expected ${format(expected)} but got ${format(actual)}`;
  }
  if (Array.isArray(actual) !== Array.isArray(expected)) {
    return `at ${path}: an array and a non-array were compared`;
  }
  if (ArrayBuffer.isView(actual) || ArrayBuffer.isView(expected)) {
    if (actual.length !== expected.length) {
      return `at ${path}: expected length ${expected.length} but got ${actual.length}`;
    }
    for (let index = 0; index < actual.length; index += 1) {
      if (actual[index] !== expected[index]) {
        return `at ${path}[${index}]: expected ${expected[index]} but got ${
          actual[index]
        }`;
      }
    }
    return "";
  }
  const actual_keys = Object.keys(actual).sort();
  const expected_keys = Object.keys(expected).sort();
  if (actual_keys.join("\u0000") !== expected_keys.join("\u0000")) {
    return `at ${path}: expected keys [${expected_keys}] but got [${actual_keys}]`;
  }
  for (const key of actual_keys) {
    const difference = find_difference(
      actual[key],
      expected[key],
      `${path}.${key}`,
    );
    if (difference) return difference;
  }
  return "";
}

function with_timeout(promise, name) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`timed out after ${TEST_TIMEOUT_MS} ms: ${name}`)),
      TEST_TIMEOUT_MS,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function result_line(result) {
  const item = document.createElement("li");
  item.textContent = `${result.passed ? "PASS" : "FAIL"} ${result.name}` +
    (result.passed ? "" : ` -- ${result.message}`);
  item.className = result.passed ? "pass" : "fail";
  return item;
}

function group_section(title, results) {
  const section = document.createElement("section");
  const heading = document.createElement("h2");
  heading.textContent = title;
  const list = document.createElement("ul");
  list.className = "results";
  list.append(...results.map(result_line));
  section.append(heading, list);
  return section;
}

// The verdict first, then the failures, then everything grouped by file.
function show_results(results, verdict) {
  const verdict_element = document.getElementById("verdict");
  verdict_element.textContent = `${verdict} (semilla ${TEST_SEED})`;
  const failed = results.filter((result) => !result.passed);
  verdict_element.className = failed.length === 0 && results.length > 0
    ? "pass"
    : "fail";

  const container = document.getElementById("results");
  container.replaceChildren();
  if (failed.length > 0) container.append(group_section("Fallan", failed));
  const files = [...new Set(results.map((result) => result.file))];
  for (const file of files) {
    container.append(
      group_section(file, results.filter((result) => result.file === file)),
    );
  }
}

function finish(results) {
  const failed = results.filter((result) => !result.passed);
  const verdict = results.length === 0
    ? "FAIL 0/0: no tests ran"
    : failed.length === 0
    ? `PASS ${results.length}/${results.length}`
    : `FAIL ${failed.length}/${results.length}: ${
      failed.map((result) => result.name).join("; ")
    }`;
  show_results(results, verdict);
  document.title = verdict;
}

// Reports a problem found before the tests could run (for example, a test file
// that does not load).
export function report_fatal(error) {
  uncaught_errors.push(`setup: ${error?.message ?? error}`);
}

export async function run_all() {
  const results = [];
  for (const { file, name, body } of registered_tests) {
    try {
      await with_timeout(Promise.resolve().then(body), name);
      results.push({ file, name, passed: true });
    } catch (error) {
      results.push({
        file,
        name,
        passed: false,
        message: error?.message ?? String(error),
      });
    }
  }
  for (const message of uncaught_errors) {
    results.push({
      file: ERRORS_GROUP,
      name: `uncaught: ${message}`,
      passed: false,
      message,
    });
  }
  finish(results);
  return results;
}

globalThis.addEventListener("error", (event) => {
  uncaught_errors.push(event.message);
});
globalThis.addEventListener("unhandledrejection", (event) => {
  uncaught_errors.push(String(event.reason?.message ?? event.reason));
});

document.title = "RUNNING";
