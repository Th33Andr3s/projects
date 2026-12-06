// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// typing a JSON, the options, the error and its button, copy, download and
// clear.
//
// The expected texts were worked out by hand (counting characters and lines)
// and are compared exactly, as a person sees them on screen. For the sample
// {"a":1,"b":[true,null,"x"]}: 27 bytes in, and 54 bytes and 8 lines out when
// formatted with 2 spaces (2 + 10 + 9 + 10 + 10 + 8 + 4 + 1 bytes, counting the
// line break after each line but the last).
import { assert_equal, assert_true, test } from "./test_runner.js";
import { with_page } from "./page_driver.js";
import { parse_json, write_json } from "../js/json_tools.js";

const SAMPLE = '{"a":1,"b":[true,null,"x"]}';
const SAMPLE_FORMATTED = [
  "{",
  '  "a": 1,',
  '  "b": [',
  "    true,",
  "    null,",
  '    "x"',
  "  ]",
  "}",
].join("\n");
const MIDDLE_DOT = "\u{b7}";

test("al abrir sin nada guardado: todo vacío y sin botones activos", () =>
  with_page((page) => {
    assert_equal(page.value("json_input"), "");
    assert_equal(page.value("json_output"), "");
    assert_true(page.is_hidden("status_valid"));
    assert_true(page.is_hidden("status_error"));
    assert_true(page.is_hidden("json_stats"));
    assert_true(page.is_disabled("copy_button"));
    assert_true(page.is_disabled("download_button"));
    assert_true(page.is_disabled("clear_button"));
    assert_equal(page.attribute("tab_format", "aria-selected"), "true");
    assert_equal(page.attribute("tab_minify", "aria-selected"), "false");
    assert_equal(page.value("indent_select"), "2");
    assert_true(!page.is_checked("sort_keys"));
  }));

test("pegar un JSON válido da el resultado, el estado y las estadísticas", () =>
  with_page(async (page) => {
    await page.type("json_input", SAMPLE);
    assert_equal(page.value("json_output"), SAMPLE_FORMATTED);
    assert_equal(
      page.text("status_valid_text"),
      `JSON válido ${MIDDLE_DOT} 2 claves ${MIDDLE_DOT} 27 B`,
    );
    assert_true(!page.is_hidden("status_valid"));
    assert_true(page.is_hidden("status_error"));
    assert_equal(
      page.text("json_stats"),
      [
        "Entrada 27 B",
        "Salida 54 B",
        "8 líneas",
        "2 claves",
        "3 elementos",
        "profundidad 2",
      ].join(` ${MIDDLE_DOT} `),
    );
    assert_true(!page.is_hidden("json_stats"));
    assert_true(!page.is_disabled("copy_button"));
    assert_true(!page.is_disabled("download_button"));
    assert_true(!page.is_disabled("clear_button"));
    assert_equal(page.attribute("json_input", "aria-invalid"), "false");
  }));

test("el resultado espera una pausa de 150 ms después de la última tecla", () =>
  with_page(async (page) => {
    page.type_without_waiting("json_input", SAMPLE);
    // Right after typing nothing has been worked out yet.
    assert_equal(page.value("json_output"), "");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === 150),
      "the page asked for a 150 ms pause",
    );
    await page.idle();
    assert_equal(page.value("json_output"), SAMPLE_FORMATTED);
  }));

test("el resumen del estado: claves, o elementos si no hay objetos, o solo el tamaño", () =>
  with_page(async (page) => {
    const status = () => page.text("status_valid_text");
    await page.type("json_input", '{"a":1}');
    assert_equal(
      status(),
      `JSON válido ${MIDDLE_DOT} 1 clave ${MIDDLE_DOT} 7 B`,
    );
    await page.type("json_input", "[1,2,3]");
    assert_equal(
      status(),
      `JSON válido ${MIDDLE_DOT} 3 elementos ${MIDDLE_DOT} 7 B`,
    );
    await page.type("json_input", "[1]");
    assert_equal(
      status(),
      `JSON válido ${MIDDLE_DOT} 1 elemento ${MIDDLE_DOT} 3 B`,
    );
    await page.type("json_input", "[]");
    assert_equal(status(), `JSON válido ${MIDDLE_DOT} 2 B`);
    await page.type("json_input", "true");
    assert_equal(status(), `JSON válido ${MIDDLE_DOT} 4 B`);
    assert_equal(page.value("json_output"), "true");
    assert_equal(
      page.text("json_stats"),
      [
        "Entrada 4 B",
        "Salida 4 B",
        "1 línea",
        "0 claves",
        "0 elementos",
        "profundidad 0",
      ].join(` ${MIDDLE_DOT} `),
    );
  }));

test("Minificado: una sola línea, y la sangría queda desactivada", () =>
  with_page(async (page) => {
    await page.type("json_input", SAMPLE_FORMATTED);
    await page.click("tab_minify");
    assert_equal(page.value("json_output"), SAMPLE);
    assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
    assert_equal(page.attribute("tab_format", "aria-selected"), "false");
    assert_true(page.is_disabled("indent_select"));
    assert_equal(
      page.attribute("output_panel", "aria-labelledby"),
      "tab_minify",
    );
    assert_equal(
      page.text("json_stats"),
      [
        "Entrada 54 B",
        "Salida 27 B",
        "1 línea",
        "2 claves",
        "3 elementos",
        "profundidad 2",
      ].join(` ${MIDDLE_DOT} `),
    );
    await page.click("tab_format");
    assert_equal(page.value("json_output"), SAMPLE_FORMATTED);
    assert_true(!page.is_disabled("indent_select"));
  }));

test("las flechas, Inicio y Fin cambian de modo, y solo la pestaña activa entra en Tab", () =>
  with_page(async (page) => {
    await page.type("json_input", SAMPLE);
    const selected = () =>
      page.attribute("tab_format", "aria-selected") === "true"
        ? "format"
        : "minify";
    assert_equal(page.attribute("tab_format", "tabindex"), "0");
    assert_equal(page.attribute("tab_minify", "tabindex"), "-1");
    await page.press_key("tab_format", "ArrowRight");
    assert_equal(selected(), "minify");
    assert_equal(page.focused_id(), "tab_minify");
    assert_equal(page.attribute("tab_minify", "tabindex"), "0");
    assert_equal(page.attribute("tab_format", "tabindex"), "-1");
    assert_equal(page.value("json_output"), SAMPLE);
    // The arrows go round: right from the last one is the first one.
    await page.press_key("tab_minify", "ArrowRight");
    assert_equal(selected(), "format");
    await page.press_key("tab_format", "ArrowLeft");
    assert_equal(selected(), "minify");
    await page.press_key("tab_minify", "Home");
    assert_equal(selected(), "format");
    await page.press_key("tab_format", "End");
    assert_equal(selected(), "minify");
    // Another key does nothing.
    await page.press_key("tab_minify", "a");
    assert_equal(selected(), "minify");
  }));

test("la sangría: 2 espacios, 4 espacios o tabulación", () =>
  with_page(async (page) => {
    await page.type("json_input", '{"a":[1]}');
    assert_equal(page.value("json_output"), '{\n  "a": [\n    1\n  ]\n}');
    await page.choose("indent_select", "4");
    assert_equal(
      page.value("json_output"),
      '{\n    "a": [\n        1\n    ]\n}',
    );
    await page.choose("indent_select", "tab");
    assert_equal(page.value("json_output"), '{\n\t"a": [\n\t\t1\n\t]\n}');
    await page.choose("indent_select", "2");
    assert_equal(page.value("json_output"), '{\n  "a": [\n    1\n  ]\n}');
  }));

test("Ordenar claves: se aplica en todos los niveles y se puede apagar", () =>
  with_page(async (page) => {
    await page.click("tab_minify");
    await page.type("json_input", '{"z":1,"a":{"c":2,"b":[]}}');
    assert_equal(page.value("json_output"), '{"z":1,"a":{"c":2,"b":[]}}');
    await page.toggle("sort_keys");
    assert_equal(page.value("json_output"), '{"a":{"b":[],"c":2},"z":1}');
    await page.toggle("sort_keys");
    assert_equal(page.value("json_output"), '{"z":1,"a":{"c":2,"b":[]}}');
  }));

test("un error muestra su línea y columna, vacía el resultado y marca el campo", () =>
  with_page(async (page) => {
    await page.type("json_input", SAMPLE);
    await page.type("json_input", '{"a":1,}');
    assert_equal(
      page.text("status_error_text"),
      "Línea 1, columna 8: sobra una coma antes de }",
    );
    assert_true(!page.is_hidden("status_error"));
    assert_true(page.is_hidden("status_valid"));
    assert_true(!page.is_hidden("go_to_error_button"));
    assert_equal(page.attribute("json_input", "aria-invalid"), "true");
    assert_equal(page.value("json_output"), "");
    assert_true(page.is_hidden("json_stats"));
    assert_true(page.is_disabled("copy_button"));
    assert_true(page.is_disabled("download_button"));
    // The error clears when the text is fixed.
    await page.type("json_input", '{"a":1}');
    assert_true(page.is_hidden("status_error"));
    assert_equal(page.value("json_output"), '{\n  "a": 1\n}');
  }));

test("el error de la segunda línea se escribe con su número de línea", () =>
  with_page(async (page) => {
    await page.type("json_input", '{\n"a" 1}');
    assert_equal(
      page.text("status_error_text"),
      "Línea 2, columna 5: faltan los dos puntos después de la clave",
    );
  }));

test("Ir al error pone el cursor y deja seleccionado el carácter del error", () =>
  with_page(async (page) => {
    await page.type("json_input", '{\n"a" 1}');
    await page.click("go_to_error_button");
    assert_equal(page.focused_id(), "json_input");
    // The error is at offset 6 (the 1), and that character is selected.
    assert_equal(page.selection("json_input").join("-"), "6-7");

    await page.type("json_input", '{"a":1,}');
    await page.click("go_to_error_button");
    assert_equal(page.selection("json_input").join("-"), "7-8");

    // At the very end of the text there is nothing to select.
    await page.type("json_input", '{"a":1');
    await page.click("go_to_error_button");
    assert_equal(page.selection("json_input").join("-"), "6-6");
  }));

test("Copiar deja el resultado exacto en el portapapeles y avisa", () =>
  with_page(async (page) => {
    await page.type("json_input", SAMPLE);
    await page.click("copy_button");
    assert_equal(page.copied.length, 1);
    assert_equal(page.copied[0], SAMPLE_FORMATTED);
    assert_equal(page.text("copy_label"), "Copiado");
    await page.wait_for(
      () => page.text("live_status") === "Resultado copiado al portapapeles.",
      "the copy announcement",
    );
    // The label goes back to "Copiar" after two seconds (the timer is run at
    // once instead of waiting).
    const reset = page.timers.find((timer) => timer.milliseconds === 2000);
    assert_true(reset !== undefined, "the page asked for a 2000 ms timer");
    reset.run();
    assert_equal(page.text("copy_label"), "Copiar");

    // In minified mode it copies the minified text.
    await page.click("tab_minify");
    await page.click("copy_button");
    assert_equal(page.copied[1], SAMPLE);
  }));

test("si el portapapeles falla, el resultado queda seleccionado y se avisa", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await page.type("json_input", SAMPLE);
    await page.click("copy_button");
    assert_equal(page.copied.length, 0);
    assert_equal(page.text("copy_label"), "Copia a mano");
    assert_equal(page.focused_id(), "json_output");
    assert_equal(
      page.selection("json_output").join("-"),
      `0-${SAMPLE_FORMATTED.length}`,
    );
    await page.wait_for(
      () =>
        page.text("live_status") ===
          "No se pudo copiar solo. Quedó seleccionado: cópialo con Ctrl y C, o mantén pulsado sobre él.",
      "the manual copy announcement",
    );
  }));

test("Descargar guarda resultado.json con el resultado exacto", () =>
  with_page(async (page) => {
    await page.type("json_input", SAMPLE);
    await page.click("download_button");
    assert_equal(page.downloads.length, 1);
    await page.downloads[0].ready;
    assert_equal(page.downloads[0].name, "resultado.json");
    assert_equal(page.downloads[0].text, SAMPLE_FORMATTED);
    assert_true(page.downloads[0].type.startsWith("application/json"));
    await page.wait_for(
      () => page.text("live_status") === "Descargado como resultado.json.",
      "the download announcement",
    );
    await page.click("tab_minify");
    await page.click("download_button");
    await page.downloads[1].ready;
    assert_equal(page.downloads[1].text, SAMPLE);
  }));

test("Limpiar vacía la entrada y el resultado, deja el foco en la entrada y borra lo recordado", () =>
  with_page(async (page) => {
    await page.type("json_input", SAMPLE);
    await page.click("clear_button");
    assert_equal(page.value("json_input"), "");
    assert_equal(page.value("json_output"), "");
    assert_true(page.is_hidden("status_valid"));
    assert_true(page.is_hidden("json_stats"));
    assert_true(page.is_disabled("clear_button"));
    assert_true(page.is_disabled("copy_button"));
    assert_equal(page.focused_id(), "json_input");
    await page.wait_for(
      () => page.text("live_status") === "Entrada vaciada.",
      "the clear announcement",
    );
    assert_equal(
      JSON.parse(localStorage.getItem("json_formatter_last")).text,
      "",
    );
  }));

test("Limpiar también quita un error", () =>
  with_page(async (page) => {
    await page.type("json_input", "[1 2]");
    assert_true(!page.is_hidden("status_error"));
    await page.click("clear_button");
    assert_true(page.is_hidden("status_error"));
    assert_equal(page.attribute("json_input", "aria-invalid"), "false");
  }));

test("la página muestra lo mismo que devuelven parse_json y write_json", () =>
  with_page(async (page) => {
    const samples = [
      SAMPLE,
      '{"z":1,"a":{"c":2,"b":[]}}',
      '[12345678901234567890, 1.50, 1e5, "é", "café"]',
      '{"2":"b","1":"a","ñ":[{},[]]}',
      '"solo texto"',
    ];
    const indents = { 2: "  ", 4: "    ", tab: "\t" };
    for (const sample of samples) {
      await page.type("json_input", sample);
      for (const mode of ["format", "minify"]) {
        await page.click(mode === "format" ? "tab_format" : "tab_minify");
        for (const sort_keys of [false, true]) {
          if (page.is_checked("sort_keys") !== sort_keys) {
            await page.toggle("sort_keys");
          }
          for (const [key, indent] of Object.entries(indents)) {
            await page.choose("indent_select", key);
            const expected = write_json(parse_json(sample).tree, {
              mode,
              indent,
              sort_keys,
            });
            assert_equal(
              page.value("json_output"),
              expected,
              `${sample} ${mode} ${key} ${sort_keys}:`,
            );
          }
        }
      }
    }
  }));
