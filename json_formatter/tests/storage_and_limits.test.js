// Tests of what the page remembers in localStorage (key json_formatter_last)
// and of its limits, through the real page. Every limit is tested right at
// the edge and one unit beyond it (docs/03-arquitectura.md, 3.4).
//
// The limits come from the plan and the decisions (D-09, section 6 of the
// plan and the code comments): 2 MB of input, 20.000 lines on screen and
// 200 KB of remembered text.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const STORAGE_KEY = "json_formatter_last";
const KILOBYTE = 1024;
const MEGABYTE = 1024 * 1024;
const MAX_INPUT_BYTES = 2 * MEGABYTE;
const MAX_SAVED_BYTES = 200 * KILOBYTE;
const MAX_DISPLAYED_LINES = 20000;

function stored_state(state) {
  return { [STORAGE_KEY]: JSON.stringify(state) };
}

function saved_state() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY));
}

// A valid JSON that is a single text of exactly `bytes` bytes (UTF-8): two
// quotes and the letters between them.
function text_of_bytes(bytes) {
  return `"${"a".repeat(bytes - 2)}"`;
}

// ---------------------------------------------------------------------------
// What is remembered
// ---------------------------------------------------------------------------

test("al abrir con lo guardado se recuperan modo, sangría, orden y texto", () =>
  with_page(
    (page) => {
      assert_equal(page.value("json_input"), '{"b":1,"a":[2]}');
      assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
      assert_equal(page.value("indent_select"), "tab");
      assert_true(page.is_checked("sort_keys"));
      assert_true(page.is_disabled("indent_select"));
      assert_equal(page.value("json_output"), '{"a":[2],"b":1}');
    },
    stored_state({
      mode: "minify",
      indent: "tab",
      sort_keys: true,
      text: '{"b":1,"a":[2]}',
    }),
  ));

test("al escribir y cambiar opciones se guarda el estado completo", () =>
  with_page(async (page) => {
    await page.type("json_input", '{"b":1,"a":2}');
    assert_deep_equal(saved_state(), {
      mode: "format",
      indent: "2",
      sort_keys: false,
      text: '{"b":1,"a":2}',
    });
    await page.click("tab_minify");
    await page.choose("indent_select", "4");
    await page.toggle("sort_keys");
    assert_deep_equal(saved_state(), {
      mode: "minify",
      indent: "4",
      sort_keys: true,
      text: '{"b":1,"a":2}',
    });
  }));

test("lo guardado se lee solo de la clave json_formatter_last", () =>
  with_page(
    (page) => {
      assert_equal(page.value("json_input"), "");
      assert_equal(page.attribute("tab_format", "aria-selected"), "true");
      assert_equal(page.value("indent_select"), "2");
    },
    {
      json_formatter_old: JSON.stringify({
        mode: "minify",
        indent: "tab",
        sort_keys: true,
        text: "[1]",
      }),
      last: JSON.stringify({ mode: "minify", text: "[1]" }),
    },
  ));

test("datos guardados que no son JSON: se usan los valores iniciales", () =>
  with_page(
    async (page) => {
      assert_equal(page.value("json_input"), "");
      assert_equal(page.attribute("tab_format", "aria-selected"), "true");
      assert_equal(page.value("indent_select"), "2");
      assert_true(!page.is_checked("sort_keys"));
      // The page still works.
      await page.type("json_input", "[1]");
      assert_equal(page.value("json_output"), "[\n  1\n]");
    },
    { [STORAGE_KEY]: "esto no es json {" },
  ));

test("datos guardados con tipos equivocados se descartan campo por campo", () =>
  with_page(
    (page) => {
      // The mode is valid and stays; the other three are bad and use the
      // initial value.
      assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
      assert_equal(page.value("indent_select"), "2");
      assert_true(!page.is_checked("sort_keys"));
      assert_equal(page.value("json_input"), "");
    },
    stored_state({ mode: "minify", indent: 4, sort_keys: "yes", text: 5 }),
  ));

test("datos guardados con valores fuera de la lista: se usan los iniciales", () =>
  with_page(
    (page) => {
      assert_equal(page.attribute("tab_format", "aria-selected"), "true");
      assert_equal(page.value("indent_select"), "2");
      assert_true(!page.is_checked("sort_keys"));
      assert_equal(page.value("json_input"), "");
    },
    stored_state({ mode: "pretty", indent: "8", sort_keys: 1, text: null }),
  ));

test("guardado vacío (null) o con un valor suelto: se usan los iniciales", () =>
  with_page(
    (page) => {
      assert_equal(page.value("indent_select"), "2");
    },
    { [STORAGE_KEY]: "null" },
  ));

test("si no se puede guardar, la página funciona igual", () =>
  with_page(async (page) => {
    page.block_storage();
    await page.type("json_input", '{"a":1}');
    assert_equal(page.value("json_output"), '{\n  "a": 1\n}');
    await page.click("tab_minify");
    assert_equal(page.value("json_output"), '{"a":1}');
    await page.click("copy_button");
    assert_equal(page.copied[0], '{"a":1}');
    // Only what the page saved when it opened is there: nothing typed after.
    assert_equal(saved_state().text, "");
    assert_equal(saved_state().mode, "format");
  }));

// ---------------------------------------------------------------------------
// Limit: remembered text, 200 KB (204.800 bytes)
// ---------------------------------------------------------------------------

test("el texto de 204.800 bytes se recuerda y uno más no", () =>
  with_page(async (page) => {
    await page.type("json_input", text_of_bytes(MAX_SAVED_BYTES));
    assert_equal(saved_state().text.length, MAX_SAVED_BYTES);
    await page.type("json_input", text_of_bytes(MAX_SAVED_BYTES + 1));
    assert_equal(saved_state().text, "");
    // The options are still remembered.
    assert_equal(saved_state().mode, "format");
  }));

test("el límite de lo recordado cuenta bytes, no caracteres", () =>
  with_page(async (page) => {
    // "é" is 2 bytes: 102.399 of them and two quotes are 204.800 bytes in
    // 102.401 characters.
    const fits = `"${"é".repeat(102399)}"`;
    await page.type("json_input", fits);
    assert_equal(saved_state().text, fits);
    // One more letter is 204.802 bytes.
    await page.type("json_input", `"${"é".repeat(102400)}"`);
    assert_equal(saved_state().text, "");
  }));

test("al abrir, el texto guardado de 204.800 bytes se carga y uno más no", async () => {
  await with_page(
    (page) => {
      assert_equal(page.value("json_input").length, MAX_SAVED_BYTES);
    },
    stored_state({
      mode: "format",
      indent: "2",
      sort_keys: false,
      text: text_of_bytes(MAX_SAVED_BYTES),
    }),
  );
  await with_page(
    (page) => {
      assert_equal(page.value("json_input"), "");
    },
    stored_state({
      mode: "format",
      indent: "2",
      sort_keys: false,
      text: text_of_bytes(MAX_SAVED_BYTES + 1),
    }),
  );
});

// ---------------------------------------------------------------------------
// Limit: input, 2 MB (2.097.152 bytes)
// ---------------------------------------------------------------------------

test("una entrada de 2 MB justos se procesa", () =>
  with_page(async (page) => {
    await page.type("json_input", text_of_bytes(MAX_INPUT_BYTES));
    assert_true(page.is_hidden("status_error"));
    assert_equal(
      page.text("status_valid_text"),
      "JSON válido \u{b7} 2,0 MB",
    );
    assert_true(!page.is_disabled("copy_button"));
  }));

test("una entrada de 2 MB más un byte no se procesa y lo dice", () =>
  with_page(async (page) => {
    await page.type("json_input", text_of_bytes(MAX_INPUT_BYTES + 1));
    assert_equal(
      page.text("status_error_text"),
      "La entrada pesa más de 2,0 MB, que es lo máximo que se procesa. Prueba con una parte.",
    );
    // There is no place in the text to go to.
    assert_true(page.is_hidden("go_to_error_button"));
    assert_equal(page.value("json_output"), "");
    assert_true(page.is_disabled("copy_button"));
  }));

test("el tope de 2 MB cuenta bytes y no caracteres", () =>
  with_page(async (page) => {
    // 1.048.575 letters "é" (2 bytes each) and two quotes: 2.097.152 bytes in
    // 1.048.577 characters.
    await page.type("json_input", `"${"é".repeat(1048575)}"`);
    assert_true(page.is_hidden("status_error"));
    assert_true(!page.is_disabled("copy_button"));
    // One more is 2.097.154 bytes.
    await page.type("json_input", `"${"é".repeat(1048576)}"`);
    assert_true(!page.is_hidden("status_error"));
    assert_true(page.is_hidden("go_to_error_button"));
  }));

// ---------------------------------------------------------------------------
// Limit: result on screen, 20.000 lines
// ---------------------------------------------------------------------------

// A formatted array has one line per item plus the two brackets.
function array_with_lines(lines) {
  return `[${Array(lines - 2).fill("0").join(",")}]`;
}

test("un resultado de 20.000 líneas se muestra completo", () =>
  with_page(async (page) => {
    await page.type("json_input", array_with_lines(MAX_DISPLAYED_LINES));
    const shown = page.value("json_output");
    assert_equal(shown.split("\n").length, MAX_DISPLAYED_LINES);
    assert_true(shown.startsWith("[\n  0,\n  0,"));
    assert_true(page.text("json_stats").includes("20.000 líneas"));
  }));

test("un resultado de 20.001 líneas no se muestra, pero se copia y se descarga completo", () =>
  with_page(async (page) => {
    const input = array_with_lines(MAX_DISPLAYED_LINES + 1);
    await page.type("json_input", input);
    assert_equal(
      page.value("json_output"),
      "Este resultado tiene 20.001 líneas, demasiadas para mostrarlas aquí sin frenar la página. Cópialo o descárgalo completo, o prueba el modo Minificado.",
    );
    assert_true(page.text("json_stats").includes("20.001 líneas"));
    assert_true(!page.is_disabled("copy_button"));

    await page.click("copy_button");
    const copied = page.copied[0];
    assert_equal(copied.split("\n").length, MAX_DISPLAYED_LINES + 1);
    assert_true(copied.startsWith("[\n  0,\n  0,"));
    assert_true(copied.endsWith("\n  0\n]"));

    await page.click("download_button");
    await page.downloads[0].ready;
    assert_equal(page.downloads[0].text, copied);

    // Minified it is one line and it is shown.
    await page.click("tab_minify");
    assert_equal(page.value("json_output"), input);
  }));

test("si no se puede copiar un resultado enorme, se muestra completo para seleccionarlo", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await page.type("json_input", array_with_lines(MAX_DISPLAYED_LINES + 1));
    await page.click("copy_button");
    const shown = page.value("json_output");
    assert_equal(shown.split("\n").length, MAX_DISPLAYED_LINES + 1);
    assert_equal(page.selection("json_output").join("-"), `0-${shown.length}`);
  }));
