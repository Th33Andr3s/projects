// Tests of what the page remembers in localStorage and of its limits, through
// the real page (tests/page_driver.js). Every limit is tested at its edge (it
// works) and one unit beyond (it does not).
//
// The limits come from docs/03-arquitectura.md, 9.4: 2 MB of input, 20,000
// lines on screen and 200 KB of saved text.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const STORAGE_KEY = "code_formatter_last";
const KILOBYTE = 1024;
const MEGABYTE = 1024 * 1024;
const MAX_INPUT_BYTES = 2 * MEGABYTE;
const MAX_SAVED_BYTES = 200 * KILOBYTE;
const MAX_DISPLAYED_LINES = 20000;
const MIDDLE_DOT = "\u{b7}";
const E_ACUTE_BYTES = 2;

function stored_json(state) {
  return { [STORAGE_KEY]: JSON.stringify(state) };
}

// What the page has saved, read back as a person's browser would hold it.
function saved_state() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY));
}

// Lines of "x", joined with a line break: `count` lines.
function lines_of_x(count) {
  return Array.from({ length: count }, () => "x").join("\n");
}

// ---------------------------------------------------------------------------
// What is remembered
// ---------------------------------------------------------------------------

test("al abrir sin nada guardado, la página guarda sus valores iniciales bajo code_formatter_last", () =>
  with_page(() => {
    assert_deep_equal(saved_state(), {
      language: "auto",
      mode: "format",
      indent: "2",
      uppercase_keywords: true,
      text: "",
    });
  }));

test("al escribir y cambiar opciones, lo guardado sigue a la pantalla", () =>
  with_page(async (page) => {
    await page.type("code_input", "select 1");
    await page.choose("language_select", "sql");
    await page.choose("indent_select", "tab");
    await page.toggle("uppercase_keywords");
    await page.click("tab_minify");
    assert_deep_equal(saved_state(), {
      language: "sql",
      mode: "minify",
      indent: "tab",
      uppercase_keywords: false,
      text: "select 1",
    });
  }));

test("al abrir con lo guardado: el texto, las opciones y el resultado vuelven", () =>
  with_page(
    (page) => {
      assert_equal(page.value("code_input"), "a { b : c }");
      assert_equal(page.value("language_select"), "css");
      assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
      assert_equal(page.value("indent_select"), "4");
      assert_true(!page.is_checked("uppercase_keywords"));
      assert_equal(page.value("code_output"), "a{b:c}");
      assert_equal(
        page.text("status_ready_text"),
        `Listo ${MIDDLE_DOT} CSS`,
      );
    },
    stored_json({
      language: "css",
      mode: "minify",
      indent: "4",
      uppercase_keywords: false,
      text: "a { b : c }",
    }),
  ));

test("la clave renombrada no se lee: con otra clave la página abre con los valores iniciales", () =>
  with_page(
    (page) => {
      assert_equal(page.value("code_input"), "");
      assert_equal(page.value("language_select"), "auto");
    },
    {
      code_formatter_old: JSON.stringify({ language: "css", text: "a{b:c}" }),
      formatter_last: JSON.stringify({ language: "css", text: "a{b:c}" }),
    },
  ));

test("con datos que no son JSON, la página abre con los valores iniciales", () =>
  with_page(
    (page) => {
      assert_equal(page.value("code_input"), "");
      assert_equal(page.value("language_select"), "auto");
      assert_equal(page.value("indent_select"), "2");
      assert_equal(page.attribute("tab_format", "aria-selected"), "true");
      assert_true(page.is_checked("uppercase_keywords"));
    },
    { [STORAGE_KEY]: "{esto no es json" },
  ));

test("con datos de otro tipo o fuera de la lista, se usan los valores iniciales campo por campo", () =>
  with_page(
    (page) => {
      assert_equal(page.value("language_select"), "auto");
      assert_equal(page.attribute("tab_format", "aria-selected"), "true");
      assert_equal(page.value("indent_select"), "2");
      assert_true(page.is_checked("uppercase_keywords"));
      assert_equal(page.value("code_input"), "");
    },
    stored_json({
      language: "klingon",
      mode: "zip",
      indent: "9",
      uppercase_keywords: "no",
      text: 5,
    }),
  ));

test("datos nulos, un número, una lista o un texto guardados se ignoran", async () => {
  // One page at a time: they all share the same localStorage.
  for (const raw of ["null", "42", "[]", '"css"']) {
    await with_page(
      (page) => {
        assert_equal(page.value("language_select"), "auto", raw);
        assert_equal(page.value("code_input"), "", raw);
      },
      { [STORAGE_KEY]: raw },
    );
  }
});

test("con una parte válida y otra dañada, se conserva la válida", () =>
  with_page(
    (page) => {
      assert_equal(page.value("language_select"), "sql");
      assert_equal(page.value("indent_select"), "tab");
      assert_equal(page.attribute("tab_format", "aria-selected"), "true");
      assert_equal(page.value("code_input"), "");
    },
    stored_json({ language: "sql", mode: "zip", indent: "tab", text: 7 }),
  ));

test("solo se guarda uppercase_keywords en falso: cualquier otro valor deja la casilla marcada", () =>
  with_page(
    (page) => assert_true(page.is_checked("uppercase_keywords")),
    stored_json({ uppercase_keywords: 0 }),
  ));

test("si no se puede guardar, la página sigue funcionando", () =>
  with_page(async (page) => {
    page.block_storage();
    await page.type("code_input", "a{b:c}");
    assert_equal(page.value("code_output"), "a {\n  b: c;\n}");
    await page.choose("indent_select", "4");
    assert_equal(page.value("code_output"), "a {\n    b: c;\n}");
    // What was saved at the start is all there is: the later changes were not.
    assert_equal(saved_state().text, "");
  }));

// ---------------------------------------------------------------------------
// Saved text: 200 KB
// ---------------------------------------------------------------------------

test("texto guardado: 204.800 bytes se guardan y 204.801 no (se guarda vacío)", () =>
  with_page(async (page) => {
    await page.type("code_input", "a".repeat(MAX_SAVED_BYTES));
    assert_equal(saved_state().text.length, MAX_SAVED_BYTES);
    await page.type("code_input", "a".repeat(MAX_SAVED_BYTES + 1));
    assert_equal(saved_state().text, "");
    // The text is still processed and shown: only the memory is skipped.
    assert_equal(page.value("code_output").length, MAX_SAVED_BYTES + 1);
  }));

test("texto guardado: se cuentan bytes, no letras (102.400 é caben, 102.401 no)", () =>
  with_page(async (page) => {
    const edge = MAX_SAVED_BYTES / E_ACUTE_BYTES;
    await page.type("code_input", "é".repeat(edge));
    assert_equal(saved_state().text.length, edge);
    await page.type("code_input", "é".repeat(edge + 1));
    assert_equal(saved_state().text, "");
  }));

test("al abrir, un texto guardado de 204.800 bytes se carga y uno de 204.801 se descarta", () => {
  const edge = "a".repeat(MAX_SAVED_BYTES);
  return with_page(
    (page) => assert_equal(page.value("code_input").length, MAX_SAVED_BYTES),
    stored_json({ text: edge }),
  ).then(() =>
    with_page(
      (page) => assert_equal(page.value("code_input"), ""),
      stored_json({ text: `${edge}a` }),
    )
  ).then(() =>
    with_page(
      (page) => assert_equal(page.value("code_input"), ""),
      stored_json({ text: "é".repeat(MAX_SAVED_BYTES / E_ACUTE_BYTES + 1) }),
    )
  );
});

// ---------------------------------------------------------------------------
// Input: 2 MB
// ---------------------------------------------------------------------------

test("entrada de 2 MB justos (2.097.152 bytes): se procesa", () =>
  with_page(async (page) => {
    await page.type("code_input", "a".repeat(MAX_INPUT_BYTES));
    assert_true(page.is_hidden("status_warning"));
    assert_equal(
      page.text("code_stats"),
      [
        "Texto",
        "Entrada 2,0 MB",
        "Salida 2,0 MB",
        "1 línea",
      ].join(` ${MIDDLE_DOT} `),
    );
    assert_true(!page.is_disabled("copy_button"));
    assert_equal(page.value("code_output").length, MAX_INPUT_BYTES);
  }));

test("entrada de 2 MB más un byte: no se procesa, se avisa y no hay resultado", () =>
  with_page(async (page) => {
    await page.type("code_input", "a".repeat(MAX_INPUT_BYTES + 1));
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: la entrada pesa más de 2,0 MB, que es lo máximo que se procesa. Prueba con una parte.",
    );
    assert_true(page.is_hidden("go_to_line_button"));
    assert_equal(page.value("code_output"), "");
    assert_true(page.is_hidden("code_stats"));
    assert_true(page.is_disabled("copy_button"));
    assert_true(page.is_disabled("download_button"));
    // The text can still be cleared.
    assert_true(!page.is_disabled("clear_button"));
  }));

test("entrada de 2 MB contada en bytes: 1.048.576 é caben y 1.048.577 no", () =>
  with_page(async (page) => {
    const edge = MAX_INPUT_BYTES / E_ACUTE_BYTES;
    await page.type("code_input", "é".repeat(edge));
    assert_true(page.is_hidden("status_warning"));
    assert_equal(page.value("code_output").length, edge);
    await page.type("code_input", "é".repeat(edge + 1));
    assert_true(!page.is_hidden("status_warning"));
    assert_equal(page.value("code_output"), "");
  }));

test("tras pasarse de 2 MB, volver a un texto corto recupera el resultado", () =>
  with_page(async (page) => {
    await page.type("code_input", "a".repeat(MAX_INPUT_BYTES + 1));
    await page.type("code_input", "a{b:c}");
    assert_true(page.is_hidden("status_warning"));
    assert_equal(page.value("code_output"), "a {\n  b: c;\n}");
  }));

// ---------------------------------------------------------------------------
// Result on screen: 20,000 lines
// ---------------------------------------------------------------------------

test("resultado de 20.000 líneas: se muestra completo", () =>
  with_page(async (page) => {
    const text = lines_of_x(MAX_DISPLAYED_LINES);
    await page.type("code_input", text);
    assert_equal(page.value("code_output"), text);
    assert_equal(
      page.text("code_stats").endsWith("20.000 líneas"),
      true,
    );
  }));

test("resultado de 20.001 líneas: se muestra un aviso en su lugar y Copiar y Descargar dan el resultado completo", () =>
  with_page(async (page) => {
    const text = lines_of_x(MAX_DISPLAYED_LINES + 1);
    await page.type("code_input", text);
    assert_equal(
      page.value("code_output"),
      "Este resultado tiene 20.001 líneas, demasiadas para mostrarlas aquí sin frenar la página. Cópialo o descárgalo completo, o prueba el modo Minificado.",
    );
    assert_equal(page.text("code_stats").endsWith("20.001 líneas"), true);
    assert_true(page.is_hidden("status_warning"));
    await page.click("copy_button");
    assert_equal(page.copied[0], text);
    await page.click("download_button");
    const file = page.downloads[0];
    await file.ready;
    assert_equal(file.text, text);
  }));

test("resultado de 20.001 líneas con el portapapeles bloqueado: el cuadro muestra el resultado completo para copiarlo a mano", () =>
  with_page(async (page) => {
    const text = lines_of_x(MAX_DISPLAYED_LINES + 1);
    await page.type("code_input", text);
    page.block_clipboard();
    await page.click("copy_button");
    assert_equal(page.value("code_output"), text);
    assert_equal(page.text("copy_label"), "Copia a mano");
  }));
