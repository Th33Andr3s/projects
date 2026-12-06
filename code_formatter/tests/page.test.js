// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// typing a code, the language, the mode and the options, the warning and its
// button, copy, download and clear.
//
// The expected texts were worked out by hand (counting characters and lines)
// and are compared exactly, as a person sees them on screen. For the CSS
// sample: 54 bytes in, and 75 bytes and 9 lines out with 2 spaces. For the SQL
// sample: 50 bytes in, and 61 bytes and 7 lines out.
import { assert_equal, assert_true, test } from "./test_runner.js";
import { with_page } from "./page_driver.js";
import { format_code } from "../js/formatters.js";

const MIDDLE_DOT = "\u{b7}";
const CSS_SAMPLE = 'a{color:red;background:url("a b.png")}p,span{margin:0}';
const CSS_FORMATTED = [
  "a {",
  "  color: red;",
  '  background: url("a b.png");',
  "}",
  "",
  "p,",
  "span {",
  "  margin: 0;",
  "}",
].join("\n");
const SQL_SAMPLE = "select a,b from t where x=1 and y='a b' order by a";
const SQL_FORMATTED = [
  "SELECT",
  "  a,",
  "  b",
  "FROM t",
  "WHERE x = 1",
  "  AND y = 'a b'",
  "ORDER BY a",
].join("\n");
const HTML_SAMPLE = "<div><p>Hola <b>mundo</b></p></div>";
const HTML_FORMATTED = "<div>\n  <p>Hola <b>mundo</b></p>\n</div>";
const COPY_RESET_MS = 2000;
const TYPING_PAUSE_MS = 150;

function dotted(...parts) {
  return parts.join(` ${MIDDLE_DOT} `);
}

test("al abrir sin nada guardado: todo vacío y sin botones activos", () =>
  with_page((page) => {
    assert_equal(page.value("code_input"), "");
    assert_equal(page.value("code_output"), "");
    assert_true(page.is_hidden("status_ready"));
    assert_true(page.is_hidden("status_warning"));
    assert_true(page.is_hidden("code_stats"));
    assert_true(page.is_disabled("copy_button"));
    assert_true(page.is_disabled("download_button"));
    assert_true(page.is_disabled("clear_button"));
    assert_equal(page.value("language_select"), "auto");
    assert_equal(page.attribute("tab_format", "aria-selected"), "true");
    assert_equal(page.attribute("tab_minify", "aria-selected"), "false");
    assert_equal(page.value("indent_select"), "2");
    assert_true(page.is_checked("uppercase_keywords"));
    // The option for capitals only exists with SQL.
    assert_true(page.is_hidden("uppercase_option"));
    assert_equal(
      page.text("language_select").includes("Detectar ("),
      false,
    );
  }));

test("pegar un CSS: lo detecta, da el resultado, el estado y las estadísticas", () =>
  with_page(async (page) => {
    await page.type("code_input", CSS_SAMPLE);
    assert_equal(page.value("code_output"), CSS_FORMATTED);
    assert_equal(page.text("status_ready_text"), `Listo ${MIDDLE_DOT} CSS`);
    assert_true(!page.is_hidden("status_ready"));
    assert_true(page.is_hidden("status_warning"));
    assert_equal(
      page.text("code_stats"),
      dotted("CSS", "Entrada 54 B", "Salida 75 B", "9 líneas"),
    );
    assert_true(!page.is_hidden("code_stats"));
    assert_true(!page.is_disabled("copy_button"));
    assert_true(!page.is_disabled("download_button"));
    assert_true(!page.is_disabled("clear_button"));
    assert_equal(
      page.doc.querySelector('#language_select option[value="auto"]')
        .textContent,
      "Detectar (CSS)",
    );
  }));

test("pegar un SQL: lo detecta y muestra la casilla de mayúsculas", () =>
  with_page(async (page) => {
    await page.type("code_input", SQL_SAMPLE);
    assert_equal(page.value("code_output"), SQL_FORMATTED);
    assert_equal(page.text("status_ready_text"), `Listo ${MIDDLE_DOT} SQL`);
    assert_equal(
      page.text("code_stats"),
      dotted("SQL", "Entrada 50 B", "Salida 61 B", "7 líneas"),
    );
    assert_true(!page.is_hidden("uppercase_option"));
  }));

test("pegar un HTML, y un texto cualquiera con su una sola línea", () =>
  with_page(async (page) => {
    await page.type("code_input", HTML_SAMPLE);
    assert_equal(page.value("code_output"), HTML_FORMATTED);
    assert_equal(page.text("status_ready_text"), `Listo ${MIDDLE_DOT} HTML`);
    assert_true(page.is_hidden("uppercase_option"));
    await page.type("code_input", "hola");
    assert_equal(page.value("code_output"), "hola");
    assert_equal(page.text("status_ready_text"), `Listo ${MIDDLE_DOT} Texto`);
    assert_equal(
      page.text("code_stats"),
      dotted("Texto", "Entrada 4 B", "Salida 4 B", "1 línea"),
    );
  }));

test("las estadísticas cuentan bytes, no letras: la é pesa dos", () =>
  with_page(async (page) => {
    await page.type("code_input", "éé");
    assert_equal(
      page.text("code_stats"),
      dotted("Texto", "Entrada 4 B", "Salida 4 B", "1 línea"),
    );
  }));

test("el resultado se pone al día tras una pausa de 150 ms al escribir, no con cada tecla", () =>
  with_page(async (page) => {
    page.type_without_waiting("code_input", CSS_SAMPLE);
    // Nothing yet: the page waits for the typing pause.
    assert_equal(page.value("code_output"), "");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === TYPING_PAUSE_MS),
    );
    await page.idle();
    assert_equal(page.value("code_output"), CSS_FORMATTED);
  }));

test("escribir y vaciar el cuadro a mano vuelve el lenguaje a Detectar", () =>
  with_page(async (page) => {
    await page.type("code_input", CSS_SAMPLE);
    await page.choose("language_select", "html");
    assert_equal(page.value("language_select"), "html");
    // The language chosen by hand is kept while there is text.
    await page.type("code_input", "<p>x</p>");
    assert_equal(page.value("language_select"), "html");
    await page.type("code_input", "");
    assert_equal(page.value("language_select"), "auto");
    assert_equal(page.value("code_output"), "");
    assert_true(page.is_hidden("status_ready"));
    assert_true(page.is_hidden("code_stats"));
    assert_true(page.is_disabled("copy_button"));
  }));

test("elegir el lenguaje a mano manda sobre la detección, y la lista dice qué se detectó", () =>
  with_page(async (page) => {
    await page.type("code_input", "a{b:c}");
    await page.choose("language_select", "text");
    assert_equal(page.value("code_output"), "a{b:c}");
    assert_equal(page.text("status_ready_text"), `Listo ${MIDDLE_DOT} Texto`);
    assert_equal(
      page.doc.querySelector('#language_select option[value="auto"]')
        .textContent,
      "Detectar (CSS)",
    );
    await page.choose("language_select", "css");
    assert_equal(page.value("code_output"), "a {\n  b: c;\n}");
    await page.choose("language_select", "auto");
    assert_equal(page.text("status_ready_text"), `Listo ${MIDDLE_DOT} CSS`);
  }));

test("modo Minificado: el resultado, la sangría desactivada y la pestaña activa", () =>
  with_page(async (page) => {
    await page.type("code_input", "a { b : c ; }\n\n/* x */");
    await page.click("tab_minify");
    assert_equal(page.value("code_output"), "a{b:c}");
    assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
    assert_equal(page.attribute("tab_format", "aria-selected"), "false");
    assert_equal(page.attribute("tab_minify", "tabindex"), "0");
    assert_equal(page.attribute("tab_format", "tabindex"), "-1");
    assert_equal(
      page.attribute("output_panel", "aria-labelledby"),
      "tab_minify",
    );
    assert_true(page.is_disabled("indent_select"));
    await page.click("tab_format");
    assert_true(!page.is_disabled("indent_select"));
    assert_equal(page.value("code_output"), "a {\n  b: c;\n}\n\n/* x */");
  }));

test("con Texto no hay Minificado: la pestaña se desactiva y se muestra el Formateado", () =>
  with_page(async (page) => {
    await page.type("code_input", "a{b:c}");
    await page.click("tab_minify");
    assert_equal(page.value("code_output"), "a{b:c}");
    // Choosing Text: the mode that was chosen is kept, but only Format exists.
    await page.choose("language_select", "text");
    assert_true(page.is_disabled("tab_minify"));
    assert_equal(page.attribute("tab_format", "aria-selected"), "true");
    assert_equal(page.attribute("tab_minify", "aria-selected"), "false");
    assert_true(!page.is_disabled("indent_select"));
    await page.choose("language_select", "css");
    assert_true(!page.is_disabled("tab_minify"));
    assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
    assert_equal(page.value("code_output"), "a{b:c}");
  }));

test("las pestañas se manejan con las flechas, Inicio y Fin, y pasan el foco", () =>
  with_page(async (page) => {
    await page.type("code_input", "a{b:c}");
    await page.press_key("tab_format", "ArrowRight");
    assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
    assert_equal(page.focused_id(), "tab_minify");
    await page.press_key("tab_minify", "ArrowRight");
    assert_equal(page.attribute("tab_format", "aria-selected"), "true");
    assert_equal(page.focused_id(), "tab_format");
    await page.press_key("tab_format", "ArrowLeft");
    assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
    await page.press_key("tab_minify", "Home");
    assert_equal(page.attribute("tab_format", "aria-selected"), "true");
    await page.press_key("tab_format", "End");
    assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
    // Another key does nothing.
    await page.press_key("tab_minify", "a");
    assert_equal(page.attribute("tab_minify", "aria-selected"), "true");
  }));

test("sangría: 2 espacios, 4 espacios y tabulación", () =>
  with_page(async (page) => {
    await page.type("code_input", "a{b:c}");
    assert_equal(page.value("code_output"), "a {\n  b: c;\n}");
    await page.choose("indent_select", "4");
    assert_equal(page.value("code_output"), "a {\n    b: c;\n}");
    await page.choose("indent_select", "tab");
    assert_equal(page.value("code_output"), "a {\n\tb: c;\n}");
  }));

test("mayúsculas de SQL: con la casilla marcada y sin marcar", () =>
  with_page(async (page) => {
    await page.type("code_input", SQL_SAMPLE);
    await page.toggle("uppercase_keywords");
    assert_true(!page.is_checked("uppercase_keywords"));
    assert_equal(
      page.value("code_output"),
      "select\n  a,\n  b\nfrom t\nwhere x = 1\n  and y = 'a b'\norder by a",
    );
    await page.click("tab_minify");
    assert_equal(
      page.value("code_output"),
      "select a, b from t where x = 1 and y = 'a b' order by a",
    );
    await page.toggle("uppercase_keywords");
    assert_equal(
      page.value("code_output"),
      "SELECT a, b FROM t WHERE x = 1 AND y = 'a b' ORDER BY a",
    );
  }));

test("un aviso con su línea: el texto, el botón Ir a la línea y el cursor en esa línea", () =>
  with_page(async (page) => {
    await page.type("code_input", "a{b:c}\n\n}");
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: sobra una llave de cierre en la línea 3",
    );
    assert_true(!page.is_hidden("status_warning"));
    assert_true(page.is_hidden("status_ready"));
    assert_true(!page.is_hidden("go_to_line_button"));
    // The result is still shown next to the warning.
    assert_equal(page.value("code_output"), "a {\n  b: c;\n}");
    await page.click("go_to_line_button");
    assert_equal(page.focused_id(), "code_input");
    // Line 3 starts after "a{b:c}" and two line breaks: 8 characters.
    assert_equal(page.selection("code_input").join("-"), "8-8");
  }));

test("Ir a la línea con un aviso en la primera línea, y el aviso de una llave sin cerrar", () =>
  with_page(async (page) => {
    await page.type("code_input", "a { color: red;");
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: hay una llave sin cerrar desde la línea 1",
    );
    assert_equal(page.value("code_output"), "a {\n  color: red;\n}");
    await page.click("go_to_line_button");
    assert_equal(page.selection("code_input").join("-"), "0-0");
  }));

test("un aviso sin línea (demasiada anidación) no muestra el botón Ir a la línea", () =>
  with_page(async (page) => {
    const levels = 20000;
    await page.type(
      "code_input",
      `${"<div>".repeat(levels)}x${"</div>".repeat(levels)}`,
    );
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: el código tiene demasiados niveles anidados para formatearlo, así que se deja como estaba",
    );
    assert_true(page.is_hidden("go_to_line_button"));
    assert_true(!page.is_hidden("status_warning"));
  }));

test("al corregir el texto, el aviso se quita y vuelve el Listo", () =>
  with_page(async (page) => {
    await page.type("code_input", "a { b: c;");
    assert_true(!page.is_hidden("status_warning"));
    await page.type("code_input", "a { b: c; }");
    assert_true(page.is_hidden("status_warning"));
    assert_equal(page.text("status_ready_text"), `Listo ${MIDDLE_DOT} CSS`);
  }));

test("Copiar: copia el resultado exacto y el botón dice Copiado hasta pasar 2 segundos", () =>
  with_page(async (page) => {
    await page.type("code_input", CSS_SAMPLE);
    assert_equal(page.text("copy_label"), "Copiar");
    await page.click("copy_button");
    assert_equal(page.copied.length, 1);
    assert_equal(page.copied[0], CSS_FORMATTED);
    assert_equal(page.text("copy_label"), "Copiado");
    const reset = page.timers.find((timer) =>
      timer.milliseconds === COPY_RESET_MS
    );
    assert_true(reset !== undefined);
    reset.run();
    assert_equal(page.text("copy_label"), "Copiar");
  }));

test("Copiar en modo Minificado copia el minificado", () =>
  with_page(async (page) => {
    await page.type("code_input", CSS_SAMPLE);
    await page.click("tab_minify");
    await page.click("copy_button");
    assert_equal(page.copied[0], CSS_SAMPLE);
  }));

test("Copiar con el portapapeles bloqueado: dice Copia a mano y deja el resultado seleccionado", () =>
  with_page(async (page) => {
    await page.type("code_input", CSS_SAMPLE);
    page.block_clipboard();
    await page.click("copy_button");
    assert_equal(page.copied.length, 0);
    assert_equal(page.text("copy_label"), "Copia a mano");
    assert_equal(page.focused_id(), "code_output");
    assert_equal(
      page.selection("code_output").join("-"),
      `0-${CSS_FORMATTED.length}`,
    );
  }));

test("Descargar: el nombre lleva la extensión del lenguaje y el contenido es el resultado", () =>
  with_page(async (page) => {
    const cases = [
      ["css", CSS_SAMPLE, CSS_FORMATTED, "resultado.css", "text/css"],
      ["html", HTML_SAMPLE, HTML_FORMATTED, "resultado.html", "text/html"],
      ["sql", SQL_SAMPLE, SQL_FORMATTED, "resultado.sql", "application/sql"],
      ["text", "hola  ", "hola", "resultado.txt", "text/plain"],
    ];
    for (const [language, input, output, name, type] of cases) {
      await page.type("code_input", input);
      assert_equal(
        page.text("status_ready_text").endsWith(
          { css: "CSS", html: "HTML", sql: "SQL", text: "Texto" }[language],
        ),
        true,
        language,
      );
      await page.click("download_button");
      const file = page.downloads[page.downloads.length - 1];
      await file.ready;
      assert_equal(file.name, name);
      assert_equal(file.text, output, language);
      assert_true(file.type.startsWith(type), `${language}: ${file.type}`);
      assert_true(file.type.includes("charset=utf-8"), file.type);
    }
    assert_equal(page.downloads.length, 4);
  }));

test("Descargar anuncia el archivo, y suelta el enlace temporal tras un segundo", () =>
  with_page(async (page) => {
    await page.type("code_input", CSS_SAMPLE);
    await page.click("download_button");
    await page.idle();
    assert_equal(page.text("live_status"), "Descargado como resultado.css.");
    assert_true(page.timers.some((timer) => timer.milliseconds === 1000));
  }));

test("Vaciar: limpia la entrada, el resultado y el estado, vuelve a Detectar y deja el cursor listo", () =>
  with_page(async (page) => {
    await page.type("code_input", CSS_SAMPLE);
    await page.choose("language_select", "html");
    await page.click("clear_button");
    assert_equal(page.value("code_input"), "");
    assert_equal(page.value("code_output"), "");
    assert_equal(page.value("language_select"), "auto");
    assert_true(page.is_hidden("status_ready"));
    assert_true(page.is_hidden("status_warning"));
    assert_true(page.is_hidden("code_stats"));
    assert_true(page.is_disabled("copy_button"));
    assert_true(page.is_disabled("download_button"));
    assert_true(page.is_disabled("clear_button"));
    assert_equal(page.focused_id(), "code_input");
    await page.idle();
    assert_equal(page.text("live_status"), "Entrada vaciada.");
  }));

test("Vaciar el cuadro a mano apaga Vaciar al instante, sin esperar el cálculo", () =>
  with_page(async (page) => {
    await page.type("code_input", "a{b:c}");
    assert_true(!page.is_disabled("clear_button"));
    page.type_without_waiting("code_input", "");
    assert_true(page.is_disabled("clear_button"));
    await page.idle();
    assert_true(page.is_disabled("clear_button"));
  }));

test("Vaciar con un aviso a la vista también quita el aviso", () =>
  with_page(async (page) => {
    await page.type("code_input", "a { b: c;");
    assert_true(!page.is_hidden("status_warning"));
    await page.click("clear_button");
    assert_true(page.is_hidden("status_warning"));
  }));

test("conexión con los módulos: lo que muestra la página es lo que devuelve format_code", () =>
  with_page(async (page) => {
    const samples = [
      ["css", CSS_SAMPLE],
      ["html", HTML_SAMPLE],
      ["sql", SQL_SAMPLE],
      ["text", "\tuno  \n\n\n\tdos"],
    ];
    const indents = { 2: "  ", 4: "    ", tab: "\t" };
    for (const [language, text] of samples) {
      await page.type("code_input", text);
      await page.choose("language_select", language);
      for (const [key, indent] of Object.entries(indents)) {
        await page.choose("indent_select", key);
        const modes = language === "text" ? ["format"] : ["format", "minify"];
        for (const mode of modes) {
          await page.click(`tab_${mode}`);
          const expected = format_code(text, language, {
            mode,
            indent,
            uppercase_keywords: true,
          });
          assert_equal(
            page.value("code_output"),
            expected.text,
            `${language} ${mode} sangría ${key}`,
          );
        }
      }
    }
  }));
