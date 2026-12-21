// Phase 10, written by the tester and independent of architecture.test.js. That
// file reads the style sheet and the code as text; this one checks the same
// figures of section 4 of docs/03-arquitectura.md against what the real page
// does (computed styles, typed values, saved data and timing), reads section
// 1.14 against the launcher text, and watches the lists that nothing else
// watched. No network.
import { assert_equal, assert_true, test } from "./test_runner.js";
import { with_page } from "./page_driver.js";

const SECTION_HEADING = "\n## 4. El producto\n";
const LAUNCHER_SECTION_HEADING =
  "\n### 1.14 Lanzador de la consola sin WebGL\n";
const NEXT_SECTION_HEADING =
  "\n## 2. Integridad de los recursos por CDN (SRI)\n";
const COLORS_ANCHOR = "**Colores** (propiedades de `:root`):";
const COPY_FLASH_TOLERANCE_MS = 150;
const AFTER_RESET_MARGIN_MS = 250;

async function read_text(path) {
  const response = await fetch(path, { cache: "no-store" });
  assert_true(response.ok, `${path} answered ${response.status}`);
  return (await response.text()).replace(/\r\n/g, "\n");
}

// The part of `text` that starts at `heading`, which must appear once.
function from_heading(text, heading, end_heading = null) {
  const parts = text.split(heading);
  assert_equal(parts.length - 1, 1, `times "${heading.trim()}" appears:`);
  const body = parts[1];
  if (end_heading === null) return body;
  const end = body.indexOf(end_heading);
  assert_true(end > 0, `"${end_heading.trim()}" does not follow`);
  return body.slice(0, end);
}

function page_frame() {
  const frame = document.querySelector('iframe[title="page under test"]');
  assert_true(frame !== null, "the iframe of the page under test is missing");
  return frame;
}

function pause(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

test("la tabla de colores de 4.9 dice lo que calcula el navegador para cada propiedad --color_ de la página real, sin faltar ni sobrar", async () => {
  const section = from_heading(
    await read_text("../docs/03-arquitectura.md"),
    SECTION_HEADING,
  );
  const after_anchor = from_heading(section, `\n${COLORS_ANCHOR}\n`);
  const documented = new Map();
  for (const line of after_anchor.split("\n").slice(1)) {
    if (!line.startsWith("|")) {
      if (documented.size > 0) break;
      continue;
    }
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    const name = cells[0].replaceAll("`", "");
    if (name.startsWith("--color_")) {
      assert_true(!documented.has(name), `${name} is in the table twice`);
      documented.set(name, cells[1].replaceAll("`", ""));
    }
  }
  assert_true(documented.size > 0, "the color table has no rows");
  await with_page(() => {
    const frame = page_frame();
    const style = frame.contentWindow.getComputedStyle(
      frame.contentDocument.documentElement,
    );
    // Chrome lists the custom properties too; the page has no other source of
    // `--color_` than :root.
    const computed = new Map();
    for (const name of style) {
      if (name.startsWith("--color_")) {
        computed.set(name, style.getPropertyValue(name).trim());
      }
    }
    assert_equal(
      [...computed.keys()].sort().join(","),
      [...documented.keys()].sort().join(","),
      "the --color_ properties of the page:",
    );
    for (const [name, value] of documented) {
      assert_equal(computed.get(name), value, `${name}:`);
    }
  });
});

test("los topes de 4.4 se comportan en la página real: lo escrito bajo el mínimo sube al mínimo, sobre el máximo baja al máximo, y se abre en la longitud inicial", async () => {
  const section = from_heading(
    await read_text("../docs/03-arquitectura.md"),
    SECTION_HEADING,
  );
  const limit = (name) => {
    const found = [...section.matchAll(
      new RegExp(`\`${name}\` \\((\\d+)\\)`, "g"),
    )];
    assert_equal(found.length, 1, `times "${name} (n)" appears:`);
    return Number(found[0][1]);
  };
  const minimum = limit("MIN_LENGTH");
  const maximum = limit("MAX_LENGTH");
  const initial = limit("DEFAULT_OPTIONS\\.length");
  assert_true(minimum < initial && initial < maximum, "limits out of order");
  await with_page((page) => {
    assert_equal(page.value("length_slider"), String(initial), "on opening:");
    assert_equal(page.value("length_input"), String(initial), "on opening:");
    page.type("length_input", String(minimum - 1));
    page.leave("length_input");
    assert_equal(page.value("length_input"), String(minimum), "below:");
    assert_equal(page.value("length_slider"), String(minimum), "below:");
    page.type("length_input", String(maximum + 1));
    page.leave("length_input");
    assert_equal(page.value("length_input"), String(maximum), "above:");
    assert_equal(page.value("length_slider"), String(maximum), "above:");
    page.type("length_input", String(minimum));
    page.leave("length_input");
    assert_equal(page.value("length_input"), String(minimum), "at minimum:");
  });
});

test("lo guardado de 4.5: tras cambiar opciones, la clave y los seis campos son los del documento y el largo guardado es el elegido", async () => {
  const section = from_heading(
    await read_text("../docs/03-arquitectura.md"),
    SECTION_HEADING,
  );
  const key_match = section.match(
    /`STORAGE_KEY`, que vale `([a-z_]+)`/,
  );
  assert_true(key_match !== null, "4.5 does not say what STORAGE_KEY is");
  const value_line = section.split("\n").find((line) =>
    line.startsWith("- **El valor:**")
  );
  assert_true(value_line !== undefined, "4.5 has no line 'El valor:'");
  const fields = [...value_line.matchAll(/`([a-z_]+)`/g)].map((match) =>
    match[1]
  ).sort();
  assert_equal(fields.length, 6, "fields named in 4.5:");
  await with_page(async (page) => {
    page.slide("length_slider", "23");
    await page.click("regenerate_button");
    const saved = JSON.parse(localStorage.getItem(key_match[1]));
    assert_equal(Object.keys(saved).sort().join(","), fields.join(","));
    assert_equal(saved.length, 23, "saved length:");
    assert_equal(Object.keys(localStorage).join(","), key_match[1], "keys:");
  });
});

test("los 2.000 ms de 4.6: «Copiada» sigue unos instantes antes y el botón vuelve a «Copiar» poco después", async () => {
  const section = from_heading(
    await read_text("../docs/03-arquitectura.md"),
    SECTION_HEADING,
  );
  const found = [...section.matchAll(
    /a los ([\d.]+) ms \(`COPIED_MILLISECONDS`\)/g,
  )];
  assert_equal(found.length, 1, "times the 2.000 ms sentence appears:");
  const milliseconds = Number(found[0][1].replaceAll(".", ""));
  await with_page(async (page) => {
    const idle = page.text("copy_label");
    await page.click("copy_button");
    const done = page.text("copy_label");
    assert_true(done !== idle, "copying did not change the button");
    await pause(milliseconds - COPY_FLASH_TOLERANCE_MS);
    assert_equal(page.text("copy_label"), done, "just before the time:");
    await pause(COPY_FLASH_TOLERANCE_MS + AFTER_RESET_MARGIN_MS);
    assert_equal(page.text("copy_label"), idle, "just after the time:");
  });
});

test("tests/index.html lista architecture.test.js y este archivo una vez cada uno, y no lista el lanzador de la consola", async () => {
  const html = await read_text("./index.html");
  const files_block = from_heading(html, "const TEST_FILES = [", "];");
  for (const name of ["./architecture.test.js", "./violeta_phase10.test.js"]) {
    assert_equal(
      files_block.split(`"${name}"`).length - 1,
      1,
      `times ${name} is in TEST_FILES:`,
    );
  }
  assert_true(
    !html.includes("run_console_without_webgl"),
    "tests/index.html names the console launcher: it must stay out of the suite",
  );
  const runner = await read_text("./run_tests.py");
  assert_true(
    !runner.includes("run_console_without_webgl"),
    "run_tests.py names the console launcher: it must stay out of the suite",
  );
});

test("el lanzador de la consola conserva sus guardas y lo que oye, escritos en su texto", async () => {
  const launcher = await read_text("./run_console_without_webgl.py");
  const pieces = {
    "WebGL off flag": '"--disable-3d-apis",',
    "headless": '"--headless",',
    "a free debugging port": '"--remote-debugging-port=0",',
    "console events": '"Runtime.consoleAPICalled"',
    "uncaught errors": '"Runtime.exceptionThrown"',
    "browser log": '"Log.entryAdded"',
    "cache off": '"Network.setCacheDisabled"',
    "clear of the console memory": '"Runtime.discardConsoleEntries"',
    "clear of the browser log": '"Log.clear"',
    "clear of its own list": "watcher.reset()",
    "probe guard": "if not read_probe(cdp, watcher):",
    "WebGL 2 check": "['webgl2','webgl']",
    "WebGL guard": "if webgl is None or any(webgl):",
    "page started guard": "set(password) == {FILLER_CHARACTER}",
    "dev server polling is ignored": "DEV_STATUS_ROUTE not in url",
    "stops counting before the checks": "watcher.listening = False",
    "a failed page is not an empty run": "return EXIT_FAIL",
  };
  for (const [what, text] of Object.entries(pieces)) {
    assert_true(
      launcher.includes(text),
      `the launcher lost: ${what} (${text})`,
    );
  }
  // The three log kinds are all listened to, not only `console`.
  const events_start = launcher.indexOf("MESSAGE_EVENTS = (");
  const events_block = launcher.slice(
    events_start,
    launcher.indexOf(")", events_start),
  );
  assert_equal(
    events_block.split('"').length - 1,
    6,
    "quotes in MESSAGE_EVENTS:",
  );
});

test("1.14 de la arquitectura dice lo mismo que el lanzador: comando, tiempos y códigos de salida", async () => {
  const section = from_heading(
    await read_text("../docs/03-arquitectura.md"),
    LAUNCHER_SECTION_HEADING,
    NEXT_SECTION_HEADING,
  );
  const launcher = await read_text("./run_console_without_webgl.py");
  const quiet = launcher.match(/^QUIET_SECONDS = ([\d.]+)$/m);
  const timeout = launcher.match(/^TIMEOUT_SECONDS = (\d+)$/m);
  assert_true(
    quiet !== null && timeout !== null,
    "the launcher lost a constant",
  );
  assert_equal(Number(quiet[1]), 2, "QUIET_SECONDS:");
  assert_equal(Number(timeout[1]), 60, "TIMEOUT_SECONDS:");
  assert_true(
    section.includes(`pasen ${Number(quiet[1])} segundos sin mensajes`),
    "1.14 does not say the quiet time of the launcher",
  );
  assert_true(
    section.includes(`tiempo agotado (${timeout[1]} segundos)`),
    "1.14 does not say the time limit of the launcher",
  );
  assert_true(
    section.includes(
      "python tests/run_console_without_webgl.py [ruta de chrome.exe]",
    ),
    "1.14 does not say the command",
  );
  assert_true(
    launcher.includes(
      "python tests/run_console_without_webgl.py [path to chrome.exe]",
    ),
    "the launcher does not say its own command",
  );
  for (const row of ["| 0 | Ningún mensaje |", "| 1 | Algún mensaje |"]) {
    assert_true(section.includes(row), `1.14 lost the row ${row}`);
  }
  assert_true(
    /^\| 2 \| No pudo ejecutarse: /m.test(section),
    "1.14 lost the row of code 2",
  );
  assert_true(
    launcher.includes("    0  no message") &&
      launcher.includes("    1  some message") &&
      launcher.includes("    2  could not run"),
    "the launcher lost its table of exit codes",
  );
  assert_true(
    section.includes("--disable-3d-apis") &&
      launcher.includes('"--disable-3d-apis"'),
    "the flag that turns WebGL off is not in both",
  );
});
