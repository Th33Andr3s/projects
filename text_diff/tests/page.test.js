// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// typing in the two boxes, the options, the two views, the table, moving
// between changes, opening files, swap, clear, copy and download.
//
// The expected texts were worked out by hand and are compared exactly, as a
// person sees them on screen. The sample used in most tests is
// "a\nb\nc" against "a\nc\nd" (docs/03-arquitectura.md, 4.7): a is equal, b
// is removed, c is equal and d is added.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";
import { build_unified_diff, compare_texts } from "../js/diff_tools.js";

const BEFORE = "a\nb\nc";
const AFTER = "a\nc\nd";
const MIDDLE_DOT = "\u{b7}";
const MINUS = "\u{2212}";
const BODY_ROWS = "#diff_table tbody tr";
const HEADER = "--- antes\n+++ despues\n";

function status_text(...parts) {
  return parts.join(` ${MIDDLE_DOT} `);
}

async function fill(page, before, after) {
  await page.type("before_input", before);
  await page.type("after_input", after);
}

test("al abrir sin nada guardado: tabla vacía, aviso de lugar y botones desactivados", () =>
  with_page((page) => {
    assert_equal(page.value("before_input"), "");
    assert_equal(page.value("after_input"), "");
    assert_true(page.is_hidden("status_same"));
    assert_true(page.is_hidden("status_changes"));
    assert_true(page.is_hidden("status_warning"));
    assert_true(!page.is_hidden("diff_placeholder"));
    assert_true(page.is_hidden("diff_scroll"));
    assert_true(page.is_disabled("copy_button"));
    assert_true(page.is_disabled("download_button"));
    assert_true(page.is_disabled("clear_button"));
    assert_true(page.is_disabled("previous_button"));
    assert_true(page.is_disabled("next_button"));
    assert_equal(page.text("change_counter"), "Sin cambios");
    assert_true(!page.is_checked("only_changes"));
    assert_true(!page.is_checked("ignore_spaces"));
    assert_true(!page.is_checked("ignore_case"));
  }));

test("la comparación espera 200 ms después de la última tecla", () =>
  with_page(async (page) => {
    page.type_without_waiting("before_input", BEFORE);
    page.type_without_waiting("after_input", AFTER);
    assert_true(page.is_hidden("status_changes"));
    assert_equal(page.count(BODY_ROWS), 0);
    assert_true(
      page.timers.some((timer) => timer.milliseconds === 200),
      "the page asked for a 200 ms pause",
    );
    await page.idle();
    assert_equal(page.count(BODY_ROWS), 4);
  }));

test("el estado cuenta cambios, líneas agregadas, quitadas e iguales", () =>
  with_page(async (page) => {
    await fill(page, BEFORE, AFTER);
    assert_equal(
      page.text("status_changes_text"),
      status_text("2 cambios", "+1 línea", `${MINUS}1 línea`, "2 iguales"),
    );
    assert_true(!page.is_hidden("status_changes"));
    assert_true(page.is_hidden("status_same"));
    assert_true(!page.is_disabled("copy_button"));
    assert_true(!page.is_disabled("download_button"));
    assert_true(!page.is_disabled("clear_button"));

    await fill(page, "a\nb", "a\nx\ny");
    assert_equal(
      page.text("status_changes_text"),
      status_text("1 cambio", "+2 líneas", `${MINUS}1 línea`, "1 igual"),
    );
    await fill(page, "a", "b");
    assert_equal(
      page.text("status_changes_text"),
      status_text("1 cambio", "+1 línea", `${MINUS}1 línea`, "0 iguales"),
    );
  }));

test("vista lado a lado: seis columnas por renglón, con el texto para lectores de pantalla", () =>
  with_page(async (page) => {
    await fill(page, BEFORE, AFTER);
    assert_equal(page.attribute("tab_split", "aria-selected"), "true");
    assert_true(page.has_class("diff_table", "is_split"));
    assert_deep_equal(page.cells(BODY_ROWS), [
      ["1", "", "a", "1", "", "a"],
      ["2", `${MINUS}Cambio 1, quitada`, "b", "", "", ""],
      ["3", "", "c", "2", "", "c"],
      ["", "", "", "3", "+Cambio 2, agregada", "d"],
    ]);
    assert_equal(page.count("#diff_table col"), 6);
  }));

test("vista unificada: cuatro columnas por renglón", () =>
  with_page(async (page) => {
    await fill(page, BEFORE, AFTER);
    await page.click("tab_unified");
    assert_equal(page.attribute("tab_unified", "aria-selected"), "true");
    assert_equal(page.attribute("tab_split", "aria-selected"), "false");
    assert_equal(
      page.attribute("result_panel", "aria-labelledby"),
      "tab_unified",
    );
    assert_true(!page.has_class("diff_table", "is_split"));
    assert_deep_equal(page.cells(BODY_ROWS), [
      ["1", "1", "", "a"],
      ["2", "", `${MINUS}Cambio 1, quitada`, "b"],
      ["3", "2", "", "c"],
      ["", "3", "+Cambio 2, agregada", "d"],
    ]);
    assert_equal(page.count("#diff_table col"), 4);
  }));

test("una línea modificada: en la unificada son dos renglones y en lado a lado, uno", () =>
  with_page(async (page) => {
    await fill(page, "El gato come", "El perro come");
    assert_deep_equal(page.cells(BODY_ROWS), [[
      "1",
      `${MINUS}Cambio 1, quitada`,
      "El gato come",
      "1",
      "+agregada",
      "El perro come",
    ]]);
    assert_deep_equal(page.texts("#diff_table del"), ["gato"]);
    assert_deep_equal(page.texts("#diff_table ins"), ["perro"]);
    await page.click("tab_unified");
    assert_deep_equal(page.cells(BODY_ROWS), [
      ["1", "", `${MINUS}Cambio 1, quitada`, "El gato come"],
      ["", "1", "+agregada", "El perro come"],
    ]);
    assert_deep_equal(page.texts("#diff_table del"), ["gato"]);
    assert_deep_equal(page.texts("#diff_table ins"), ["perro"]);
  }));

test("si las líneas se parecen poco no se resalta ninguna palabra", () =>
  with_page(async (page) => {
    await fill(page, "x = 1;", "y = 2;");
    assert_equal(page.count("#diff_table del"), 0);
    assert_equal(page.count("#diff_table ins"), 0);
    assert_equal(page.cells(BODY_ROWS)[0][2], "x = 1;");
  }));

test("una línea vacía se dibuja con una marca invisible para que el renglón no se hunda", () =>
  with_page(async (page) => {
    await fill(page, "a\n\nb", "a\nb");
    const rows = page.cells(BODY_ROWS);
    assert_equal(rows.length, 3);
    assert_equal(rows[1][2], "\u{200b}");
  }));

test("los dos textos iguales: cada mensaje según lo que se ignora", () =>
  with_page(async (page) => {
    const message = () => page.text("status_same_text");
    await fill(page, "a\nb", "a\nb");
    assert_equal(message(), "Los dos textos son iguales");
    assert_true(page.is_hidden("status_changes"));
    assert_true(!page.is_hidden("status_same"));
    assert_equal(page.text("change_counter"), "Sin cambios");
    assert_true(page.is_disabled("next_button"));

    await fill(page, "a\n", "a");
    assert_equal(
      message(),
      "Los dos textos son iguales salvo el salto de línea final",
    );

    await fill(page, "a  b", "a b");
    assert_true(!page.is_hidden("status_changes"));
    await page.click("ignore_spaces");
    assert_equal(message(), "Los dos textos son iguales salvo espacios");

    await fill(page, "Hola", "hola");
    assert_true(!page.is_hidden("status_changes"));
    await page.click("ignore_spaces");
    await page.click("ignore_case");
    assert_equal(message(), "Los dos textos son iguales salvo mayúsculas");

    await fill(page, "A  b", "a b");
    await page.click("ignore_spaces");
    assert_equal(
      message(),
      "Los dos textos son iguales salvo espacios y mayúsculas",
    );
    // Turning one off shows the change again.
    await page.click("ignore_case");
    assert_true(!page.is_hidden("status_changes"));
  }));

test("con las opciones activadas se muestra el texto tal como se escribió", () =>
  with_page(async (page) => {
    await page.click("ignore_spaces");
    await page.click("ignore_case");
    await fill(page, "  Hola  Mundo \nx", "hola mundo\ny");
    assert_deep_equal(page.cells(BODY_ROWS)[0], [
      "1",
      "",
      "  Hola  Mundo ",
      "1",
      "",
      "hola mundo",
    ]);
  }));

function folding_texts() {
  const before = Array.from({ length: 21 }, (_, index) => `l${index + 1}`);
  const after = [...before];
  after[10] = "CAMBIO";
  return [before.join("\n"), after.join("\n")];
}

test("Solo cambios pliega los tramos largos y Mostrar los abre", () =>
  with_page(async (page) => {
    const [before, after] = folding_texts();
    await fill(page, before, after);
    // 10 equal, one change, 10 equal: the whole text is 21 rows.
    assert_equal(page.count(BODY_ROWS), 21);
    await page.click("only_changes");
    assert_equal(page.count(BODY_ROWS), 9);
    assert_deep_equal(page.texts(".fold_button"), [
      `7 líneas iguales ${MIDDLE_DOT} Mostrar`,
      `7 líneas iguales ${MIDDLE_DOT} Mostrar`,
    ]);
    // The context around the change is three rows on each side.
    const fold_text = `7 líneas iguales ${MIDDLE_DOT} Mostrar`;
    assert_deep_equal(
      page.cells(BODY_ROWS).map((cells) => cells[0]),
      [fold_text, "8", "9", "10", "11", "12", "13", "14", fold_text],
    );

    await page.click_selector(".fold_button");
    assert_equal(page.count(BODY_ROWS), 15);
    assert_equal(page.count(".fold_button"), 1);
    // The focus goes to the first row that appeared, which is line 1.
    assert_equal(page.active_element().tagName, "TR");
    assert_equal(page.active_element().children[0].textContent, "1");
    await page.wait_for(
      () => page.text("live_status") === "7 líneas iguales mostradas.",
      "the announcement of the opened fold",
    );

    // Turning the option off shows everything. On again, the opened fold stays
    // open "until the result is worked out again" (docs 4.5).
    await page.click("only_changes");
    assert_equal(page.count(BODY_ROWS), 21);
    await page.click("only_changes");
    assert_equal(page.count(".fold_button"), 1);
    assert_equal(page.count(BODY_ROWS), 15);
    // A new comparison folds it again.
    await page.type("after_input", `${after}\nextra`);
    assert_equal(page.count(".fold_button"), 2);
  }));

test("un pliegue de una sola línea habla en singular", () =>
  with_page(async (page) => {
    const middle = Array.from({ length: 7 }, (_, index) => `m${index}`);
    await fill(
      page,
      ["x", ...middle, "y"].join("\n"),
      ["X", ...middle, "Y"].join("\n"),
    );
    await page.click("only_changes");
    assert_deep_equal(page.texts(".fold_button"), [
      `1 línea igual ${MIDDLE_DOT} Mostrar`,
    ]);
    await page.click_selector(".fold_button");
    await page.wait_for(
      () => page.text("live_status") === "1 línea igual mostrada.",
      "the singular announcement",
    );
  }));

test("Anterior y Siguiente recorren los cambios, dan la vuelta y llevan el foco", () =>
  with_page(async (page) => {
    await fill(page, BEFORE, AFTER);
    assert_equal(page.text("change_counter"), "2 cambios");
    assert_true(!page.is_disabled("next_button"));
    assert_true(!page.is_disabled("previous_button"));

    await page.click("next_button");
    assert_equal(page.text("change_counter"), "Cambio 1 de 2");
    assert_equal(page.active_element().dataset.change, "1");
    assert_true(page.active_element().classList.contains("is_current"));
    assert_equal(page.count("tr.is_current"), 1);

    await page.click("next_button");
    assert_equal(page.text("change_counter"), "Cambio 2 de 2");
    assert_equal(page.active_element().dataset.change, "2");
    assert_equal(page.count("tr.is_current"), 1);

    // After the last one comes the first.
    await page.click("next_button");
    assert_equal(page.text("change_counter"), "Cambio 1 de 2");
    // Before the first one comes the last.
    await page.click("previous_button");
    assert_equal(page.text("change_counter"), "Cambio 2 de 2");
    await page.click("previous_button");
    assert_equal(page.text("change_counter"), "Cambio 1 de 2");
  }));

test("Anterior sin haber elegido ningún cambio va al último", () =>
  with_page(async (page) => {
    await fill(page, BEFORE, AFTER);
    await page.click("previous_button");
    assert_equal(page.text("change_counter"), "Cambio 2 de 2");
  }));

test("un cambio de varias líneas marca todos sus renglones", () =>
  with_page(async (page) => {
    await fill(page, "a\nb\nc\nd", "a\nx\ny\nz\nd");
    await page.click("next_button");
    assert_equal(page.text("change_counter"), "Cambio 1 de 1");
    // Two modified rows (b>x and c>y) and one added (z).
    assert_equal(page.count("tr.is_current"), 3);
  }));

test("cambiar de vista con las flechas, Inicio y Fin, y se recuerda", () =>
  with_page(async (page) => {
    await fill(page, BEFORE, AFTER);
    const view = () =>
      page.attribute("tab_unified", "aria-selected") === "true"
        ? "unified"
        : "split";
    const saved_view = () =>
      JSON.parse(localStorage.getItem("text_diff_last")).view;
    assert_equal(view(), "split");
    assert_equal(page.attribute("tab_split", "tabindex"), "0");
    assert_equal(page.attribute("tab_unified", "tabindex"), "-1");
    await page.press_key("tab_split", "ArrowLeft");
    assert_equal(view(), "unified");
    assert_equal(page.focused_id(), "tab_unified");
    assert_equal(saved_view(), "unified");
    await page.press_key("tab_unified", "ArrowRight");
    assert_equal(view(), "split");
    assert_equal(saved_view(), "split");
    await page.press_key("tab_split", "End");
    assert_equal(view(), "split");
    await page.press_key("tab_split", "Home");
    assert_equal(view(), "unified");
    await page.press_key("tab_unified", "x");
    assert_equal(view(), "unified");
  }));

test("en una pantalla angosta la primera vez se abre la vista unificada", () =>
  with_page(
    (page) => {
      assert_equal(page.attribute("tab_unified", "aria-selected"), "true");
    },
    {},
    600,
  ));

test("en una pantalla ancha la primera vez se abre lado a lado", () =>
  with_page(
    (page) => {
      assert_equal(page.attribute("tab_split", "aria-selected"), "true");
    },
    {},
    700,
  ));

test("con 699 px de ancho todavía se abre la vista unificada", () =>
  with_page(
    (page) => {
      assert_equal(page.attribute("tab_unified", "aria-selected"), "true");
    },
    {},
    699,
  ));

test("Intercambiar cambia los dos textos de lugar y vuelve a comparar", () =>
  with_page(async (page) => {
    await fill(page, "x\nuno", "x\ndos");
    await page.click("swap_button");
    assert_equal(page.value("before_input"), "x\ndos");
    assert_equal(page.value("after_input"), "x\nuno");
    assert_equal(page.cells(BODY_ROWS)[1][2], "dos");
    assert_equal(page.cells(BODY_ROWS)[1][5], "uno");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === 50),
      "the announcement waits 50 ms",
    );
    await page.wait_for(
      () => page.text("live_status") === "Textos intercambiados.",
      "the swap announcement",
    );
  }));

test("Limpiar vacía los dos cuadros, deja el foco en Antes y desactiva Copiar", () =>
  with_page(async (page) => {
    await fill(page, BEFORE, AFTER);
    await page.click("clear_button");
    assert_equal(page.value("before_input"), "");
    assert_equal(page.value("after_input"), "");
    assert_equal(page.focused_id(), "before_input");
    assert_true(!page.is_hidden("diff_placeholder"));
    assert_true(page.is_hidden("diff_scroll"));
    assert_true(page.is_hidden("status_changes"));
    assert_true(page.is_disabled("copy_button"));
    assert_true(page.is_disabled("download_button"));
    assert_true(page.is_disabled("clear_button"));
    assert_equal(page.text("change_counter"), "Sin cambios");
    await page.wait_for(
      () => page.text("live_status") === "Textos vaciados.",
      "the clear announcement",
    );
  }));

test("Abrir archivo pone su texto en el cuadro, compara y avisa", () =>
  with_page(async (page) => {
    page.choose_file("before_file", "uno.txt", "hola\nmundo");
    await page.wait_for(
      () => page.text("live_status") === "Archivo uno.txt abierto en Antes.",
      "the announcement of the first file",
    );
    assert_equal(page.value("before_input"), "hola\nmundo");
    page.choose_file("after_file", "dos.txt", "hola\nmundo\nfin");
    await page.wait_for(
      () => page.text("live_status") === "Archivo dos.txt abierto en Después.",
      "the announcement of the second file",
    );
    assert_equal(page.value("after_input"), "hola\nmundo\nfin");
    assert_equal(
      page.text("status_changes_text"),
      status_text("1 cambio", "+1 línea", `${MINUS}0 líneas`, "2 iguales"),
    );
  }));

test("los botones Abrir archivo abren el selector de su cuadro", () =>
  with_page(async (page) => {
    await page.click("before_file_button");
    await page.click("after_file_button");
    assert_deep_equal(page.file_picker_clicks, ["before_file", "after_file"]);
  }));

test("un archivo que no es de texto o es demasiado grande no se abre y se avisa", () =>
  with_page(async (page) => {
    page.choose_file("before_file", "datos.bin", "ab\u{0}cd");
    await page.wait_for(
      () => !page.is_hidden("status_warning"),
      "the warning of the binary file",
    );
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: el archivo datos.bin no parece de texto, así que no se abrió.",
    );
    assert_equal(page.value("before_input"), "");

    page.choose_file("after_file", "grande.txt", 1024 * 1024 + 1);
    await page.wait_for(
      () => page.text("status_warning_text").includes("grande.txt"),
      "the warning of the big file",
    );
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: el archivo grande.txt pesa más de 1,0 MB, que es lo máximo que se procesa.",
    );
    assert_equal(page.value("after_input"), "");
  }));

test("textos tan distintos que no se alinean dan un aviso, y siguen mostrándose", () =>
  with_page(async (page) => {
    const side = (prefix, count) =>
      Array.from({ length: count }, (_, index) => `${prefix}${index}`).join(
        "\n",
      );
    await fill(page, side("a", 1500), side("b", 1501));
    assert_equal(
      page.text("status_warning_text"),
      "Aviso: los textos son tan distintos que no se alinearon línea por línea; se muestran como un bloque quitado y otro agregado.",
    );
    assert_true(!page.is_hidden("status_warning"));
    assert_true(!page.is_hidden("status_changes"));
    assert_equal(
      page.text("status_changes_text"),
      status_text(
        "1 cambio",
        "+1.501 líneas",
        `${MINUS}1.500 líneas`,
        "0 iguales",
      ),
    );
  }));

test("Copiar deja el diff exacto en el portapapeles y avisa", () =>
  with_page(async (page) => {
    await fill(page, "a\nb\nc\nd\ne\nf\ng\nh\n", "a\nb\nc\nd\nE\nf\ng\nh\n");
    await page.click("copy_button");
    assert_equal(
      page.copied[0],
      `${HEADER}@@ -2,7 +2,7 @@\n b\n c\n d\n-e\n+E\n f\n g\n h\n`,
    );
    assert_equal(page.text("copy_label"), "Copiado");
    await page.wait_for(
      () => page.text("live_status") === "Diff copiado al portapapeles.",
      "the copy announcement",
    );
    const reset = page.timers.find((timer) => timer.milliseconds === 2000);
    assert_true(reset !== undefined, "the page asked for a 2000 ms timer");
    reset.run();
    assert_equal(page.text("copy_label"), "Copiar");
  }));

test("copiar textos iguales entrega solo la cabecera", () =>
  with_page(async (page) => {
    await fill(page, "a\nb", "a\nb");
    await page.click("copy_button");
    assert_equal(page.copied[0], HEADER);
  }));

test("si el portapapeles falla, el diff aparece en un cuadro seleccionado", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await fill(page, "a\n", "b\n");
    assert_true(page.is_hidden("copy_fallback"));
    await page.click("copy_button");
    const diff = `${HEADER}@@ -1,1 +1,1 @@\n-a\n+b\n`;
    assert_equal(page.copied.length, 0);
    assert_true(!page.is_hidden("copy_fallback"));
    assert_equal(page.value("copy_fallback_text"), diff);
    assert_equal(page.focused_id(), "copy_fallback_text");
    assert_equal(
      page.selection("copy_fallback_text").join("-"),
      `0-${diff.length}`,
    );
    assert_equal(page.text("copy_label"), "Copia a mano");
    await page.wait_for(
      () =>
        page.text("live_status") ===
          "No se pudo copiar solo. El diff quedó seleccionado en un cuadro: cópialo con Ctrl y C, o mantén pulsado sobre él.",
      "the manual copy announcement",
    );
    // The box goes away when the texts change.
    await page.type("after_input", "c\n");
    assert_true(page.is_hidden("copy_fallback"));
  }));

test("Descargar guarda diferencias.diff con el diff exacto", () =>
  with_page(async (page) => {
    await fill(page, "a\nb\n", "a\nc\n");
    await page.click("download_button");
    assert_equal(page.downloads.length, 1);
    await page.downloads[0].ready;
    assert_equal(page.downloads[0].name, "diferencias.diff");
    assert_equal(
      page.downloads[0].text,
      `${HEADER}@@ -1,2 +1,2 @@\n a\n-b\n+c\n`,
    );
    assert_true(page.downloads[0].type.startsWith("text/plain"));
    await page.wait_for(
      () => page.text("live_status") === "Descargado como diferencias.diff.",
      "the download announcement",
    );
  }));

test("la página muestra y copia lo mismo que devuelven compare_texts y build_unified_diff", () =>
  with_page(async (page) => {
    const samples = [
      [BEFORE, AFTER],
      ["El gato come\nx\n", "El perro come\nx"],
      ["a\n", "a"],
      ["", "uno\ndos"],
      ["  Hola  \nMundo", "hola\nmundo\nmás"],
      ["f() {\n}\n", "f() {\n}\ng() {\n}\n"],
    ];
    const option_sets = [
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ];
    for (const [before, after] of samples) {
      await fill(page, before, after);
      for (const [ignore_spaces, ignore_case] of option_sets) {
        if (page.is_checked("ignore_spaces") !== ignore_spaces) {
          await page.click("ignore_spaces");
        }
        if (page.is_checked("ignore_case") !== ignore_case) {
          await page.click("ignore_case");
        }
        const result = compare_texts(before, after, {
          ignore_spaces,
          ignore_case,
        });
        const label = `${
          JSON.stringify([before, after, ignore_spaces, ignore_case])
        }:`;
        // Split view: one table row per row of the result.
        assert_equal(page.count(BODY_ROWS), result.rows.length, label);
        // The copied diff is the one made from the same result.
        const copies = page.copied.length;
        await page.click("copy_button");
        assert_equal(page.copied.length, copies + 1, label);
        assert_equal(page.copied[copies], build_unified_diff(result), label);
      }
    }
  }));
