// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// reading what is typed, rounding up to what is bought, warnings and copy.
//
// The expected texts were calculated apart from the code under test (Python,
// exact fractions, 2026-12-04) and are compared exactly, as a person sees them
// on screen.
import { assert_equal, assert_true, test } from "./test_runner.js";
import { with_page } from "./page_driver.js";

// The page keeps the space between a number and its unit in a constant called
// NBSP, but that constant holds a plain space (U+0020), so the unit can wrap
// to the next line. The tests describe what is on screen today; if the
// constant becomes a real non-breaking space, this one changes with it.
const UNIT_SPACE = " ";
const EM_DASH = "\u{2014}";

const area = (digits) => `${digits}${UNIT_SPACE}m²`;
const volume = (digits) => `${digits}${UNIT_SPACE}m³`;

// ---------------------------------------------------------------------------
// Values on first load: round up to what is bought, raw value in parentheses
// ---------------------------------------------------------------------------

test("muro con los valores iniciales", () =>
  with_page((page) => {
    assert_equal(page.text("wall_area"), area("12"));
    assert_equal(page.text("wall_pieces_name"), "Ladrillos");
    assert_equal(page.text("wall_pieces"), "595");
    assert_equal(page.text("wall_pieces_unit"), "piezas");
    assert_equal(page.text("wall_pieces_raw"), "(594,3)");
    assert_equal(page.text("wall_cement"), "3");
    assert_equal(page.text("wall_cement_unit"), "bultos de 50 kg");
    assert_equal(page.text("wall_cement_raw"), "(2,8)");
    assert_equal(page.text("wall_sand"), "0,39");
  }));

test("concreto con los valores iniciales", () =>
  with_page((page) => {
    assert_equal(page.text("concrete_volume"), volume("1,13"));
    assert_equal(page.text("concrete_cement"), "10");
    assert_equal(page.text("concrete_cement_unit"), "bultos de 50 kg");
    assert_equal(page.text("concrete_cement_raw"), "(9,6)");
    assert_equal(page.text("concrete_sand"), "0,62");
    assert_equal(page.text("concrete_gravel"), "0,91");
    assert_equal(page.text("concrete_water"), "215");
  }));

test("pañete y pintura con los valores iniciales", () =>
  with_page((page) => {
    assert_equal(page.text("finish_cement"), "6");
    assert_equal(page.text("finish_cement_raw"), "(5,3)");
    assert_equal(page.text("finish_sand"), "0,73");
    assert_equal(page.text("finish_paint"), "3");
    assert_equal(page.text("finish_paint_unit"), "galones");
    assert_equal(page.text("finish_paint_raw"), "(2,5)");
    assert_equal(page.is_hidden("finish_buckets"), true);
  }));

test("piso con los valores iniciales: la boquilla a décimas", () =>
  with_page((page) => {
    assert_equal(page.text("floor_pieces"), "203");
    assert_equal(page.text("floor_pieces_raw"), "(202,02)");
    assert_equal(page.text("floor_boxes"), "15");
    assert_equal(page.text("floor_boxes_raw"), "(14,7)");
    assert_equal(page.text("floor_glue"), "5");
    assert_equal(page.text("floor_glue_unit"), "bultos de 25 kg");
    assert_equal(page.text("floor_glue_raw"), "(4,4)");
    assert_equal(page.text("floor_grout"), "5,2");
    assert_equal(page.text("floor_grout_raw"), "(5,12)");
  }));

test("un resultado que ya es entero no se muestra con el cálculo sin redondear", () =>
  with_page((page) => {
    // 12 x 1,05 / 0,63 is 20,000000000000004 in floating point: it must be
    // shown as 20 and not rounded up to 21.
    page.choose("floor_tile", "custom");
    page.type("floor_tile_width", "90");
    page.type("floor_tile_length", "70");
    page.type("floor_area", "12");
    page.type("floor_waste", "5");
    assert_equal(page.text("floor_pieces"), "20");
    assert_equal(page.text("floor_pieces_unit"), "piezas");
    assert_equal(page.is_hidden("floor_pieces_raw"), true);
    assert_equal(page.text("floor_pieces_raw"), "");
    assert_equal(page.text("floor_boxes"), "9");
    assert_equal(page.text("floor_boxes_raw"), "(8,4)");
  }));

test("lo que se compra sube siempre al entero siguiente", () =>
  with_page((page) => {
    // 12 m² of tolete with no waste: 566,04 pieces and 2,7 bags.
    page.type("wall_waste", "0");
    assert_equal(page.text("wall_pieces"), "567");
    assert_equal(page.text("wall_pieces_raw"), "(566,04)");
    assert_equal(page.text("wall_cement"), "3");
    assert_equal(page.text("wall_cement_raw"), "(2,7)");
  }));

test("singular cuando es uno, plural en el resto", () =>
  with_page((page) => {
    // A wall of 0,1 x 0,1 m needs less than one piece and one bag: one each.
    page.type("wall_length", "0,1");
    page.type("wall_height", "0,1");
    assert_equal(page.text("wall_pieces"), "1");
    assert_equal(page.text("wall_pieces_unit"), "pieza");
    assert_equal(page.text("wall_cement"), "1");
    assert_equal(page.text("wall_cement_unit"), "bulto de 50 kg");
    assert_equal(page.text("wall_sand"), "0,01");

    // Paint: 10 m², one coat, 10 m² per gallon and no waste are exactly 1.
    page.type("finish_area", "10");
    page.type("finish_coats", "1");
    page.type("finish_yield", "10");
    page.type("finish_waste", "0");
    assert_equal(page.text("finish_paint"), "1");
    assert_equal(page.text("finish_paint_unit"), "galón");
    assert_equal(page.is_hidden("finish_paint_raw"), true);

    // Floor: 5 m² with no waste, 5 m² boxes and 5 kg of glue per m².
    page.type("floor_area", "5");
    page.type("floor_box", "5");
    page.type("floor_waste", "0");
    assert_equal(page.text("floor_boxes"), "1");
    assert_equal(page.text("floor_boxes_unit"), "caja");
    assert_equal(page.text("floor_glue"), "1");
    assert_equal(page.text("floor_glue_unit"), "bulto de 25 kg");
  }));

test("la pintura que pasa de un cuñete dice cuántos son", () =>
  with_page((page) => {
    page.type("finish_coats", "1");
    page.type("finish_yield", "10");
    page.type("finish_waste", "0");
    const cases = [
      ["55", "6", "Equivale a 1 cuñete de 5 galones y 1 galón."],
      ["100", "10", "Equivale a 2 cuñetes de 5 galones."],
      ["200", "20", "Equivale a 4 cuñetes de 5 galones."],
      ["130", "13", "Equivale a 2 cuñetes de 5 galones y 3 galones."],
    ];
    for (const [typed_area, gallons, sentence] of cases) {
      page.type("finish_area", typed_area);
      assert_equal(page.text("finish_paint"), gallons, typed_area);
      assert_equal(page.is_hidden("finish_buckets"), false, typed_area);
      assert_equal(page.text("finish_buckets"), sentence, typed_area);
    }
    // Five gallons or less fit in one bucket: no sentence.
    page.type("finish_area", "50");
    assert_equal(page.text("finish_paint"), "5");
    assert_equal(page.is_hidden("finish_buckets"), true);
  }));

// ---------------------------------------------------------------------------
// Reading what is typed
// ---------------------------------------------------------------------------

test("los números aceptan coma o punto decimal y no tienen miles", () =>
  with_page((page) => {
    for (const typed of ["2,4", "2.4", " 2,4 "]) {
      page.type("wall_height", typed);
      assert_equal(page.text("wall_area"), area("12"), typed);
    }
    // "1.250" is 1,25 here: these are small measures, not money.
    page.type("wall_length", "1.250");
    page.type("wall_height", "2,4");
    assert_equal(page.text("wall_area"), area("3"));
  }));

test("una pieza distinta cambia la ayuda y el nombre", () =>
  with_page((page) => {
    page.choose("wall_piece", "clay_block_4");
    assert_equal(page.text("wall_pieces_name"), "Bloques");
    assert_equal(
      page.text("wall_piece_hint"),
      "Cara a la vista de 30 × 20 cm, en muro de 10 cm de espesor.",
    );
    assert_equal(page.text("wall_pieces"), "187");
    assert_equal(page.text("wall_cement"), "2");
    assert_equal(page.text("wall_sand"), "0,16");
  }));

test("la forma de instalar propone el desperdicio y se puede ajustar", () =>
  with_page((page) => {
    page.choose("floor_layout", "diagonal");
    assert_equal(page.value("floor_waste"), "15");
    page.choose("floor_layout", "straight");
    assert_equal(page.value("floor_waste"), "10");
    page.type("floor_waste", "12");
    assert_equal(page.value("floor_layout"), "straight");
  }));

test("la ayuda del área de pañete calcula y la usa", () =>
  with_page(async (page) => {
    page.type("finish_helper_length", "5");
    page.type("finish_helper_height", "2,4");
    page.type("finish_helper_openings", "0");
    assert_equal(page.text("finish_helper_area"), area("12"));
    assert_equal(page.is_disabled("finish_helper_use"), false);
    await page.click("finish_helper_use");
    assert_equal(page.value("finish_area"), "12");
    assert_equal(page.text("finish_cement"), "2");
    assert_equal(page.text("finish_cement_raw"), "(1,6)");
    assert_equal(page.text("finish_sand"), "0,22");
    assert_equal(page.text("finish_paint"), "1");
    assert_equal(page.text("finish_paint_unit"), "galón");
  }));

// ---------------------------------------------------------------------------
// Warnings
// ---------------------------------------------------------------------------

// Each case types a value, checks the warning under the form and the empty
// result, and then puts the original value back to see the result return.
function check_warnings(page, cases, error_id, result_id, result_text) {
  for (const [id, typed, message] of cases) {
    const original = page.value(id);
    page.type(id, typed);
    assert_equal(page.is_hidden(error_id), false, `${id} ${typed}`);
    assert_equal(page.text(error_id), message, `${id} ${typed}`);
    assert_equal(page.text(result_id), EM_DASH, `${id} ${typed}`);
    page.type(id, original);
    assert_equal(page.is_hidden(error_id), true, `${id} fixed`);
    assert_equal(page.text(result_id), result_text, `${id} fixed`);
  }
}

test("muro: avisos por valores que no sirven", () =>
  with_page((page) => {
    check_warnings(
      page,
      [
        ["wall_length", "-1", "No puede ser negativo."],
        ["wall_length", "abc", "Escribe un número."],
        ["wall_length", "0", "El largo debe ser mayor que 0."],
        ["wall_height", "0", "El alto debe ser mayor que 0."],
        ["wall_length", "1001", `El máximo es 1.000${UNIT_SPACE}m.`],
        [
          "wall_openings",
          "12",
          "Las puertas y ventanas deben ser menores que el área del muro.",
        ],
        ["wall_waste", "101", `El máximo es 100${UNIT_SPACE}%.`],
        ["wall_waste", "-5", "No puede ser negativo."],
      ],
      "wall_error",
      "wall_cement",
      "3",
    );
    page.type("wall_length", "1000");
    page.type("wall_height", "1000");
    assert_equal(
      page.text("wall_error"),
      `El muro no puede pasar de 100.000${UNIT_SPACE}m².`,
    );
    assert_equal(page.text("wall_pieces"), EM_DASH);
    assert_true(page.is_disabled("copy_wall_button"));
  }));

test("concreto: avisos por valores que no sirven", () =>
  with_page((page) => {
    check_warnings(
      page,
      [
        ["concrete_length", "0", "El largo debe ser mayor que 0."],
        ["concrete_width", "0", "El ancho debe ser mayor que 0."],
        ["concrete_height", "101", `El máximo es 100${UNIT_SPACE}m.`],
        ["concrete_quantity", "0", "Mínimo 1 pieza."],
        ["concrete_quantity", "1,5", "Escribe un número entero."],
        [
          "concrete_quantity",
          "10000",
          `El máximo es 9.999${UNIT_SPACE}piezas.`,
        ],
      ],
      "concrete_error",
      "concrete_cement",
      "10",
    );
    page.type("concrete_length", "100");
    page.type("concrete_width", "100");
    page.type("concrete_height", "2");
    assert_equal(
      page.text("concrete_error"),
      `El volumen no puede pasar de 10.000${UNIT_SPACE}m³.`,
    );
    assert_equal(page.text("concrete_volume"), EM_DASH);
  }));

test("pañete y pintura: avisos y nada que calcular", () =>
  with_page(async (page) => {
    check_warnings(
      page,
      [
        ["finish_area", "0", "El área debe ser mayor que 0."],
        ["finish_thickness", "11", `El máximo es 10${UNIT_SPACE}cm.`],
        ["finish_coats", "0", "Mínimo 1 mano."],
        ["finish_yield", "0", "El rendimiento debe ser mayor que 0."],
      ],
      "finish_error",
      "finish_cement",
      "6",
    );
    await page.click("finish_include_plaster");
    await page.click("finish_include_paint");
    assert_equal(page.text("finish_error"), "Marca pañete, pintura o los dos.");
    assert_equal(page.text("finish_paint"), EM_DASH);
    assert_true(page.is_disabled("copy_finish_button"));
    // Only the paint: the plaster fields are not asked for or checked.
    await page.click("finish_include_paint");
    page.type("finish_thickness", "abc");
    assert_equal(page.is_hidden("finish_error"), true);
    assert_equal(page.text("finish_paint"), "3");
  }));

test("piso: avisos por valores que no sirven", () =>
  with_page((page) => {
    check_warnings(
      page,
      [
        ["floor_area", "0", "El área debe ser mayor que 0."],
        ["floor_thickness", "0", "El espesor debe ser mayor que 0."],
        ["floor_joint", "51", `El máximo es 50${UNIT_SPACE}mm.`],
        ["floor_box", "0", "Los m² de la caja deben ser más de 0."],
      ],
      "floor_error",
      "floor_pieces",
      "203",
    );
    page.choose("floor_tile", "custom");
    page.type("floor_tile_width", "0");
    assert_equal(
      page.text("floor_error"),
      "El ancho de la baldosa debe ser mayor que 0.",
    );
    page.type("floor_tile_width", "40");
    page.type("floor_tile_length", "201");
    assert_equal(page.text("floor_error"), `El máximo es 200${UNIT_SPACE}cm.`);
  }));

test("un campo vacío deja el resultado vacío y sin aviso", () =>
  with_page((page) => {
    page.type("wall_length", "");
    assert_equal(page.is_hidden("wall_error"), true);
    assert_equal(page.text("wall_pieces"), EM_DASH);
    assert_equal(page.text("wall_sand"), EM_DASH);
    assert_true(page.is_disabled("copy_wall_button"));
  }));

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

test("copiar la lista del muro", () =>
  with_page(async (page) => {
    page.choose("wall_piece", "clay_block_4");
    page.type("wall_openings", "2");
    await page.click("copy_wall_button");
    assert_equal(page.copied.length, 1);
    assert_equal(
      page.copied[0],
      [
        "Muro de 5 × 2,4 m, menos 2 m² de puertas y ventanas (área neta 10 m²)",
        "Bloque arcilla n.º 4, desperdicio 5 %",
        "Bloques: 156 piezas",
        "Cemento para la pega: 1 bulto de 50 kg",
        "Arena para la pega: 0,13 m³",
      ].join("\n"),
    );
    assert_equal(page.text("copy_wall_label"), "Copiado");
  }));

test("copiar la lista del concreto", () =>
  with_page(async (page) => {
    page.choose("concrete_mix", "mix_1_2_4");
    await page.click("copy_concrete_button");
    assert_equal(
      page.copied[0],
      [
        "Concreto: 4 piezas de 0,3 × 0,3 × 3 m",
        "Dosificación 1:2:4 · vigas y zapatas, desperdicio 5 %",
        "Volumen: 1,13 m³",
        "Cemento: 8 bultos de 50 kg",
        "Arena: 0,62 m³",
        "Grava: 1,02 m³",
        "Agua: 204 litros",
      ].join("\n"),
    );
  }));

test("copiar la lista de pañete y pintura", () =>
  with_page(async (page) => {
    await page.click("copy_finish_button");
    assert_equal(
      page.copied[0],
      [
        "Pañete y pintura de 40 m² de paredes, desperdicio 10 %",
        "Cemento para el pañete (1,5 cm): 6 bultos de 50 kg",
        "Arena para el pañete: 0,73 m³",
        "Pintura (2 manos, rinde 35 m² por galón): 3 galones",
      ].join("\n"),
    );
    // Only the paint, with more than one bucket: the sentence goes on the line.
    await page.click("finish_include_plaster");
    page.type("finish_area", "200");
    await page.click("copy_finish_button");
    assert_equal(
      page.copied[1],
      [
        "Pintura de 200 m² de paredes, desperdicio 10 %",
        "Pintura (2 manos, rinde 35 m² por galón): 13 galones. Equivale a 2 cuñetes de 5 galones y 3 galones.",
      ].join("\n"),
    );
  }));

test("copiar la lista del piso", () =>
  with_page(async (page) => {
    await page.click("copy_floor_button");
    assert_equal(
      page.copied[0],
      [
        "Piso de 20 m², baldosa de 33 × 33 cm",
        "Espesor 8 mm, junta 3 mm, desperdicio 10 %",
        "Baldosas: 203 piezas",
        "Cajas de 1,5 m²: 15 cajas",
        "Pegante: 5 bultos de 25 kg",
        "Boquilla: 5,2 kg",
      ].join("\n"),
    );
  }));

test("si el navegador no deja copiar, avisa y deja la lista seleccionada", () =>
  with_page(async (page) => {
    // The text is only selected if it can be seen: open the floor tab.
    await page.click("tab_floor");
    page.block_clipboard();
    await page.click("copy_floor_button");
    assert_equal(page.copied.length, 0);
    assert_equal(page.text("copy_floor_label"), "Copia a mano");
    assert_true(page.text("copy_status").startsWith("No se pudo copiar solo."));
    assert_true(page.selection().includes("Baldosas"));
  }));
