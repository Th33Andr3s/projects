// Minimal test runner for the browser (no Node, no npm: ../../CLAUDE.md 2.5).
//
// Contract with tests/run_tests.py (architecture, section 8.3): when the run
// ends, the page title is "PASS n/n" or "FAIL k/n: name; name". Zero tests,
// an uncaught error or an unhandled rejection also end in FAIL.

const TEST_TIMEOUT_MS = 30000;

const registeredTests = [];
const uncaughtErrors = [];

export function test(name, body) {
  registeredTests.push({ name, body });
}

export function assertTrue(value, message = "expected a true value") {
  if (!value) throw new Error(message);
}

export function assertEqual(actual, expected, message = "") {
  if (!Object.is(actual, expected)) {
    throw new Error(
      `${message} expected ${format(expected)} but got ${format(actual)}`
        .trim(),
    );
  }
}

export function assertDeepEqual(actual, expected, message = "") {
  const actualText = JSON.stringify(actual);
  const expectedText = JSON.stringify(expected);
  if (actualText !== expectedText) {
    throw new Error(
      `${message} expected ${expectedText} but got ${actualText}`.trim(),
    );
  }
}

/** Passes only if `body` throws or rejects with an error that has `code`. */
export async function assertFailsWithCode(body, expectedCode) {
  try {
    await body();
  } catch (error) {
    assertEqual(error?.code, expectedCode, "error code:");
    return;
  }
  throw new Error(`expected an error with code ${expectedCode}`);
}

function format(value) {
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}

function withTimeout(promise, name) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`timed out after ${TEST_TIMEOUT_MS} ms: ${name}`)),
      TEST_TIMEOUT_MS,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function showResults(results) {
  const list = document.getElementById("results");
  list.replaceChildren();
  for (const result of results) {
    const item = document.createElement("li");
    item.textContent = `${result.passed ? "PASS" : "FAIL"} ${result.name}` +
      (result.passed ? "" : ` -- ${result.message}`);
    item.className = result.passed ? "pass" : "fail";
    list.append(item);
  }
}

function finish(results) {
  const failed = results.filter((result) => !result.passed);
  showResults(results);
  document.title = results.length === 0
    ? "FAIL 0/0: no tests ran"
    : failed.length === 0
    ? `PASS ${results.length}/${results.length}`
    : `FAIL ${failed.length}/${results.length}: ${
      failed.map((result) => result.name).join("; ")
    }`;
}

/** Reports a problem found before the tests could run (for example, a test file that does not load). */
export function reportFatal(error) {
  uncaughtErrors.push(`setup: ${error?.message ?? error}`);
}

export async function runAll() {
  const results = [];
  for (const { name, body } of registeredTests) {
    try {
      await withTimeout(Promise.resolve().then(body), name);
      results.push({ name, passed: true });
    } catch (error) {
      results.push({ name, passed: false, message: error?.message ?? error });
    }
  }
  for (const message of uncaughtErrors) {
    results.push({ name: `uncaught: ${message}`, passed: false, message });
  }
  finish(results);
  return results;
}

globalThis.addEventListener("error", (event) => {
  uncaughtErrors.push(event.message);
});
globalThis.addEventListener("unhandledrejection", (event) => {
  uncaughtErrors.push(String(event.reason?.message ?? event.reason));
});

document.title = "RUNNING";
