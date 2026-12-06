// Tests of what the page remembers in localStorage (key text_diff_last) and of
// its limits, through the real page. Every limit is tested right at the edge
// and one unit beyond it (docs/03-arquitectura.md, 9.4).
//
// The limits come from the plan and the code: 1 MB and 20.000 lines in each
// box, 5.000 rows drawn, and 200 KB of remembered text in each box.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const STORAGE_KEY = "text_diff_last";
const KILOBYTE = 1024;
const MEGABYTE = 1024 * 1024;
const MAX_INPUT_BYTES = MEGABYTE;
const MAX_INPUT_LINES = 20000;
const MAX_DRAWN_ITEMS = 5000;
const MAX_SAVED_BYTES = 200 * KILOBYTE;
const MINUS = "\u{2212}";
const MIDDLE_DOT = "\u{b7}";
const HEADER = "--- antes\n+++ despues\n";
const NO_NEWLINE = "\\ No newline at end of file";

function stored_state(state) {
  return { [STORAGE_KEY]: JSON.stringify(state) };
}

function saved_state() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY));
}

// A text of exactly `bytes` bytes in one line (UTF-8, letters of one byte).
function text_of_bytes(bytes) {
  return "a".repeat(bytes);
}

// ---------------------------------------------------------------------------
// What is remembered
// ---------------------------------------------------------------------------

test("al abrir con lo guardado se recuperan vista, opciones y los dos textos", () =>
  with_page(
    (page) => {
      assert_equal(page.value("before_input"), "uno\ndos");
      assert_equal(page.value("after_input"), "uno\nDOS");
      assert_equal(page.attribute("tab_unified", "aria-selected"), "true");
      assert_true(page.is_checked("only_changes"));
      assert_true(page.is_checked("ignore_spaces"));
      assert_true(page.is_checked("ignore_case"));
      assert_equal(
        page.text("status_same_text"),
        "Los dos textos son iguales salvo mayúsculas",
      );
    },
    stored_state({
      view: "unified",
      only_changes: true,
      ignore_spaces: true,
      ignore_case: true,
      before: "uno\ndos",
      after: "uno\nDOS",
    }),
  ));

test("al escribir y cambiar opciones se guarda el estado completo", () =>
  with_page(async (page) => {
    await page.type("before_input", "a\nb");
    await page.type("after_input", "a\nc");
    assert_deep_equal(saved_state(), {
      view: "split",
      only_changes: false,
      ignore_spaces: false,
      ignore_case: false,
      before: "a\nb",
      after: "a\nc",
    });
    await page.click("tab_unified");
    await page.click("only_changes");
    await page.click("ignore_spaces");
    await page.click("ignore_case");
    assert_deep_equal(saved_state(), {
      view: "unified",
      only_changes: true,
      ignore_spaces: true,
      ignore_case: true,
      before: "a\nb",
      after: "a\nc",
    });
  }));

test("lo guardado se lee solo de la clave text_diff_last", () =>
  with_page(
    (page) => {
      assert_equal(page.value("before_input"), "");
      assert_equal(page.value("after_input"), "");
      assert_equal(page.attribute("tab_split", "aria-selected"), "true");
      assert_true(!page.is_checked("ignore_case"));
    },
    {
      text_diff_old: JSON.stringify({
        view: "unified",
        ignore_case: true,
        before: "a",
        after: "b",
      }),
      last: JSON.stringify({ before: "a", after: "b" }),
    },
  ));

test("datos guardados que no son JSON: se usan los valores iniciales y la página sirve", () =>
  with_page(
    async (page) => {
      assert_equal(page.value("before_input"), "");
      assert_equal(page.attribute("tab_split", "aria-selected"), "true");
      await page.type("before_input", "x");
      await page.type("after_input", "y");
      assert_equal(
        page.text("status_changes_text"),
        [
          "1 cambio",
          "+1 línea",
          `${MINUS}1 línea`,
          "0 iguales",
        ].join(` ${MIDDLE_DOT} `),
      );
    },
    { [STORAGE_KEY]: "esto no es json {" },
  ));

test("datos guardados con tipos equivocados se descartan campo por campo", () =>
  with_page(
    (page) => {
      // The view and the texts are good and stay; the three options are bad.
      assert_equal(page.attribute("tab_unified", "aria-selected"), "true");
      assert_equal(page.value("before_input"), "uno");
      assert_equal(page.value("after_input"), "dos");
      assert_true(!page.is_checked("only_changes"));
      assert_true(!page.is_checked("ignore_spaces"));
      assert_true(!page.is_checked("ignore_case"));
    },
    stored_state({
      view: "unified",
      only_changes: "yes",
      ignore_spaces: 1,
      ignore_case: null,
      before: "uno",
      after: "dos",
    }),
  ));

test("datos guardados con la vista fuera de la lista o los textos que no son texto", () =>
  with_page(
    (page) => {
      assert_equal(page.attribute("tab_split", "aria-selected"), "true");
      assert_equal(page.value("before_input"), "");
      assert_equal(page.value("after_input"), "");
    },
    stored_state({ view: "tiled", before: 5, after: ["a"] }),
  ));

test("si no se puede guardar, la página funciona igual", () =>
  with_page(async (page) => {
    page.block_storage();
    await page.type("before_input", "a");
    await page.type("after_input", "b");
    assert_equal(page.count("#diff_table tbody tr"), 1);
    await page.click("copy_button");
    assert_equal(
      page.copied[0],
      `${HEADER}@@ -1,1 +1,1 @@\n-a\n${NO_NEWLINE}\n+b\n${NO_NEWLINE}\n`,
    );
    // Only what the page saved when it opened is there.
    assert_equal(saved_state().before, "");
  }));

// ---------------------------------------------------------------------------
// Limit: remembered text, 200 KB (204.800 bytes) in each box
// ---------------------------------------------------------------------------

test("el texto de 204.800 bytes se recuerda y uno más no, en cada cuadro", () =>
  with_page(async (page) => {
    await page.type("before_input", text_of_bytes(MAX_SAVED_BYTES));
    await page.type("after_input", text_of_bytes(MAX_SAVED_BYTES + 1));
    assert_equal(saved_state().before.length, MAX_SAVED_BYTES);
    assert_equal(saved_state().after, "");
    await page.type("before_input", text_of_bytes(MAX_SAVED_BYTES + 1));
    await page.type("after_input", text_of_bytes(MAX_SAVED_BYTES));
    assert_equal(saved_state().before, "");
    assert_equal(saved_state().after.length, MAX_SAVED_BYTES);
  }));

test("el límite de lo recordado cuenta bytes, no caracteres", () =>
  with_page(async (page) => {
    // "é" is 2 bytes: 102.400 of them are exactly 204.800 bytes.
    await page.type("before_input", "é".repeat(102400));
    assert_equal(saved_state().before.length, 102400);
    await page.type("before_input", "é".repeat(102401));
    assert_equal(saved_state().before, "");
  }));

test("al abrir, el texto guardado de 204.800 bytes se carga y uno más no", async () => {
  const state = (before) =>
    stored_state({
      view: "split",
      only_changes: false,
      ignore_spaces: false,
      ignore_case: false,
      before,
      after: "",
    });
  await with_page((page) => {
    assert_equal(page.value("before_input").length, MAX_SAVED_BYTES);
  }, state(text_of_bytes(MAX_SAVED_BYTES)));
  await with_page((page) => {
    assert_equal(page.value("before_input"), "");
  }, state(text_of_bytes(MAX_SAVED_BYTES + 1)));
});

// ---------------------------------------------------------------------------
// Limit: input, 1 MB (1.048.576 bytes) in each box
// ---------------------------------------------------------------------------

test("un texto de 1 MB justo se compara", () =>
  with_page(async (page) => {
    await page.type("after_input", text_of_bytes(MAX_INPUT_BYTES));
    assert_true(page.is_hidden("status_warning"));
    assert_equal(
      page.text("status_changes_text"),
      [
        "1 cambio",
        "+1 línea",
        `${MINUS}0 líneas`,
        "0 iguales",
      ].join(` ${MIDDLE_DOT} `),
    );
  }));

test("un texto de 1 MB más un byte no se compara y lo dice, en cada cuadro", () =>
  with_page(async (page) => {
    await page.type("before_input", text_of_bytes(MAX_INPUT_BYTES + 1));
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: el texto de Antes pesa más de 1,0 MB, que es lo máximo que se procesa. Prueba con una parte.",
    );
    assert_true(page.is_hidden("status_changes"));
    assert_true(page.is_disabled("copy_button"));
    assert_equal(page.count("#diff_table tbody tr"), 0);
    await page.type("before_input", "");
    await page.type("after_input", text_of_bytes(MAX_INPUT_BYTES + 1));
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: el texto de Después pesa más de 1,0 MB, que es lo máximo que se procesa. Prueba con una parte.",
    );
  }));

test("el tope de 1 MB cuenta bytes y no caracteres", () =>
  with_page(async (page) => {
    // 524.288 letters "é" (2 bytes each) are exactly 1.048.576 bytes.
    await page.type("after_input", "é".repeat(524288));
    assert_true(page.is_hidden("status_warning"));
    await page.type("after_input", "é".repeat(524289));
    assert_true(!page.is_hidden("status_warning"));
  }));

test("un archivo de 1 MB justo se abre y uno de un byte más no", () =>
  with_page(async (page) => {
    page.choose_file("after_file", "justo.txt", MAX_INPUT_BYTES);
    await page.wait_for(
      () =>
        page.text("live_status") === "Archivo justo.txt abierto en Después.",
      "the file of exactly 1 MB",
    );
    assert_equal(page.value("after_input").length, MAX_INPUT_BYTES);
    page.choose_file("before_file", "pasado.txt", MAX_INPUT_BYTES + 1);
    await page.wait_for(
      () => page.text("status_warning_text").includes("pasado.txt"),
      "the warning of the file one byte over",
    );
    assert_equal(page.value("before_input"), "");
  }));

// ---------------------------------------------------------------------------
// Limit: lines, 20.000 in each box
// ---------------------------------------------------------------------------

function text_with_lines(count) {
  return Array(count).fill("x").join("\n");
}

test("un texto de 20.000 líneas se compara y uno de 20.001 no", () =>
  with_page(async (page) => {
    // The same 20.000 lines in both boxes: they are compared and found equal.
    await page.type("before_input", text_with_lines(MAX_INPUT_LINES));
    await page.type("after_input", text_with_lines(MAX_INPUT_LINES));
    assert_true(page.is_hidden("status_warning"));
    assert_true(!page.is_hidden("status_same"));
    await page.type("before_input", text_with_lines(MAX_INPUT_LINES + 1));
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: el texto de Antes tiene más de 20.000 líneas, que es lo máximo que se procesa. Prueba con una parte.",
    );
    assert_true(page.is_hidden("status_same"));
    assert_true(page.is_hidden("status_changes"));
    await page.type("before_input", "");
    await page.type("after_input", text_with_lines(MAX_INPUT_LINES + 1));
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: el texto de Después tiene más de 20.000 líneas, que es lo máximo que se procesa. Prueba con una parte.",
    );
  }));

// ---------------------------------------------------------------------------
// Limit: rows drawn, 5.000
// ---------------------------------------------------------------------------

test("5.000 renglones se dibujan completos y con 5.001 se avisa y se dibujan 5.000", () =>
  with_page(async (page) => {
    await page.type("after_input", text_with_lines(MAX_DRAWN_ITEMS));
    assert_equal(page.count("#diff_table tbody tr"), MAX_DRAWN_ITEMS);
    assert_true(page.is_hidden("table_notice"));

    await page.type("after_input", text_with_lines(MAX_DRAWN_ITEMS + 1));
    assert_equal(page.count("#diff_table tbody tr"), MAX_DRAWN_ITEMS);
    assert_true(!page.is_hidden("table_notice"));
    assert_equal(
      page.text("table_notice"),
      "Se muestran los primeros 5.000 renglones de 5.001. Marca «Solo cambios», o copia o descarga el diff completo. Anterior y Siguiente recorren lo que se ve.",
    );
    // Copy still gives the whole diff: the header, the hunk line and 5.001 lines.
    await page.click("copy_button");
    const copied = page.copied[0].split("\n");
    assert_equal(
      copied.filter((line) => line === "+x").length,
      MAX_DRAWN_ITEMS + 1,
    );
    assert_equal(copied[2], `@@ -0,0 +1,${MAX_DRAWN_ITEMS + 1} @@`);
  }));

test("con Solo cambios, 5.001 renglones de cambio siguen mostrando el aviso", () =>
  with_page(async (page) => {
    // 5.001 lines of change are not folded, so the notice is still there.
    await page.type("after_input", text_with_lines(MAX_DRAWN_ITEMS + 1));
    await page.click("only_changes");
    assert_true(!page.is_hidden("table_notice"));
  }));
