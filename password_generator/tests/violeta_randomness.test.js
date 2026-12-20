// Tests written by Violeta when testing phase 6 (statistical randomness test,
// D-15, 2026-12-20). They watch, without network and without running the long
// test, what the phase fixed before the first run and what it promised:
//
// - The three files of the statistical test are served and none of them is in
//   the list of the suite or in the launcher of the suite ("Queda fuera").
// - The sample, the lengths and the ten critical values written in
//   randomness.js are the ones of the approved architecture (3.2 and 3.5).
//   The expected values are written here and not read from the code
//   (lessons, 2026-12-07).
// - The same values are in the architecture document, so the document and the
//   code cannot drift apart.
// - The statistical test uses the real page as it is: it does not replace the
//   random source, the storage or the clipboard (criterion 1).
// - The receiver the page accepts is only this same computer.
//
// The statistics themselves are checked apart, with
// tests/violeta_randomness_recount.py, and the test that must fail is checked
// by the copies of tests/violeta_randomness_mutations.py.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";

const EXPECTED_SAMPLE = 300000;
const EXPECTED_LENGTHS = [8, 16, 64];
const EXPECTED_CRITICAL = {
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
const EXPECTED_TIMEOUT_MINUTES = 90;

async function read_text(path) {
  const response = await fetch(path, { cache: "no-store" });
  assert_true(response.ok, `${path} answered ${response.status}`);
  return response.text();
}

function critical_values_of(text) {
  const block = text.match(/const CRITICAL_VALUES = \{([^}]*)\}/);
  assert_true(block !== null, "randomness.js has no CRITICAL_VALUES table");
  const values = {};
  for (const [, key, value] of block[1].matchAll(/(\d+):\s*([0-9.]+)/g)) {
    values[Number(key)] = Number(value);
  }
  return values;
}

test("los tres archivos de la prueba estadística existen y no están en la suite", async () => {
  for (
    const path of [
      "./randomness.html",
      "./randomness.js",
      "./run_randomness.py",
    ]
  ) {
    assert_true((await read_text(path)).length > 0, `${path} is empty`);
  }
  const runner_page = await read_text("./index.html");
  const listed = runner_page.match(/"\.\/[a-z_]+\.test\.js"/g) ?? [];
  assert_true(
    !listed.some((file) => file.includes("randomness.js")) &&
      !/randomness\.(html|js)/.test(
        runner_page.replace(/violeta_randomness\.test\.js/g, ""),
      ),
    "tests/index.html lists or loads the statistical test: it must stay out of the suite",
  );
  const launcher = await read_text("./run_tests.py");
  assert_true(
    !/randomness/.test(launcher),
    "run_tests.py mentions the statistical test: it must not change",
  );
});

test("la muestra, las longitudes y los valores críticos son los aprobados", async () => {
  const text = await read_text("./randomness.js");
  const sample = text.match(/const OFFICIAL_PASSWORDS = ([0-9_]+);/);
  assert_true(sample !== null, "OFFICIAL_PASSWORDS not found in randomness.js");
  assert_equal(Number(sample[1].replace(/_/g, "")), EXPECTED_SAMPLE, "sample:");
  const lengths = text.match(/const LENGTHS = \[([^\]]*)\];/);
  assert_true(lengths !== null, "LENGTHS not found in randomness.js");
  assert_deep_equal(
    lengths[1].split(",").map(Number),
    EXPECTED_LENGTHS,
    "lengths:",
  );
  assert_deep_equal(
    critical_values_of(text),
    EXPECTED_CRITICAL,
    "critical values:",
  );
});

test("la arquitectura (3.2 y 3.5) dice lo mismo que el código", async () => {
  const document_text = await read_text("../docs/03-arquitectura.md");
  const start = document_text.indexOf("## 3. Prueba estadística del azar");
  assert_true(start >= 0, "section 3 of the architecture is missing");
  const section = document_text.slice(start);
  assert_true(
    /\| Contraseñas por configuración \| 300\.000 \|/.test(section),
    "architecture 3.2 does not say 300.000 passwords per configuration",
  );
  assert_true(
    /\| Corrección \| Bonferroni: 1\/6000 por prueba \|/.test(section),
    "architecture 3.2 does not say Bonferroni 1/6000",
  );
  assert_true(
    section.includes("python tests/run_randomness.py"),
    "architecture 3.1 does not give the command",
  );
  const rows = [...section.matchAll(/^\| (\d+) \| (\d+),(\d{4}) \|/gm)];
  const in_document = {};
  for (const [, degrees, whole, decimals] of rows) {
    in_document[Number(degrees)] = Number(`${whole}.${decimals}`);
  }
  assert_deep_equal(
    in_document,
    EXPECTED_CRITICAL,
    "critical values of the architecture:",
  );
});

test("la prueba estadística usa la página real: no sustituye el azar, el almacenamiento ni el portapapeles", async () => {
  const text = await read_text("./randomness.js");
  for (
    const forbidden of [
      "feed_random_values",
      "block_storage",
      "block_clipboard",
      "defineProperty",
      "getRandomValues",
      "Math.random",
      "setItem",
      "navigator.clipboard",
    ]
  ) {
    assert_true(
      !text.includes(forbidden),
      `randomness.js uses ${forbidden}: it would no longer measure the real page`,
    );
  }
  assert_true(
    /with_page\(/.test(text) && text.includes('"regenerate_button"'),
    "randomness.js does not open the real page with with_page and press regenerate_button",
  );
});

test("el receptor que acepta la página es solo este mismo equipo, con tope de 90 minutos en el lanzador", async () => {
  const text = await read_text("./randomness.js");
  assert_true(
    text.includes(
      "const RECEIVER_PATTERN = /^http:\\/\\/127\\.0\\.0\\.1:\\d{1,5}\\/?$/;",
    ),
    "the pattern of the receiver changed",
  );
  const launcher = await read_text("./run_randomness.py");
  assert_true(
    launcher.includes(`TIMEOUT_SECONDS = ${EXPECTED_TIMEOUT_MINUTES} * 60`),
    "the launcher no longer times out at 90 minutes",
  );
  assert_true(
    launcher.includes('HTTPServer(("127.0.0.1", self.port), Handler)'),
    "the receiver of the launcher is not bound to 127.0.0.1 only",
  );
});

test("una muestra distinta de la oficial nunca da PASS, y una muestra inválida se rechaza", async () => {
  const text = await read_text("./randomness.js");
  assert_true(
    text.includes("official: passwords === OFFICIAL_PASSWORDS,"),
    "the page no longer marks another sample as a trial",
  );
  assert_true(
    text.includes("return `TRIAL ${counts_text}"),
    "the verdict of a trial no longer starts with TRIAL",
  );
  assert_true(
    text.includes("!/^[1-9][0-9]*$/.test(raw_passwords)") &&
      text.includes("passwords > MAX_TRIAL_PASSWORDS"),
    "the page no longer rejects a sample that is not a positive whole number up to the limit",
  );
  assert_true(
    /const MAX_TRIAL_PASSWORDS = 10000000;/.test(text),
    "the limit of the trial sample changed",
  );
});
