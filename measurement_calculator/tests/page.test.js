// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// reading what is typed, showing the result, the warnings, copying and the
// memory of the last conversion.
//
// The expected numbers were calculated apart from the code under test (Python,
// exact fractions, 2026-12-04) and are compared exactly, as a person sees them
// on screen.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const STORAGE_KEY = "measurement_calculator_last";
const EM_DASH = "\u{2014}";

// ---------------------------------------------------------------------------
// First load
// ---------------------------------------------------------------------------

test("al abrir: 1 metro son 3,28084 pies", () =>
  with_page((page) => {
    assert_equal(page.value("value_input"), "1");
    assert_equal(page.value("from_select"), "meter");
    assert_equal(page.value("to_select"), "foot");
    assert_equal(page.text("result_number"), "3,28084");
    assert_equal(page.text("result_symbol"), "ft");
    assert_equal(
      page.text("result_sentence"),
      "1 metro equivale a 3,28084 pies",
    );
    assert_equal(page.text("result_formula"), "1 m = 3,28084 ft");
    assert_true(page.is_hidden("value_hint"));
    assert_equal(page.is_disabled("copy_button"), false);
    assert_true(page.is_hidden("ingredient_field"));
  }));

test("con otro valor el verbo y las palabras van en plural", () =>
  with_page((page) => {
    page.type("value_input", "2");
    assert_equal(page.text("result_number"), "6,56168");
    assert_equal(
      page.text("result_sentence"),
      "2 metros equivalen a 6,56168 pies",
    );
  }));

// ---------------------------------------------------------------------------
// Reading what is typed
// ---------------------------------------------------------------------------

test("la coma y el punto valen como decimal, y el último de los dos es el decimal", () =>
  with_page((page) => {
    page.choose("to_select", "kilometer", "change");
    for (const typed of ["1234,5", "1234.5", "1.234,5", "1,234.5", "1 234,5"]) {
      page.type("value_input", typed);
      assert_equal(page.text("result_number"), "1,2345", typed);
    }
    // The same sign repeated separates thousands.
    page.type("value_input", "1.234.500");
    assert_equal(page.text("result_number"), "1234,5");
    page.type("value_input", "1,234,500");
    assert_equal(page.text("result_number"), "1234,5");
  }));

test("un número a medio escribir no es un error", () =>
  with_page((page) => {
    for (const typed of ["", "-", "+", ".", ",", "-."]) {
      page.type("value_input", typed);
      assert_true(page.is_hidden("value_hint"), `"${typed}"`);
      assert_equal(page.text("result_number"), EM_DASH, `"${typed}"`);
      assert_true(page.is_disabled("copy_button"), `"${typed}"`);
    }
  }));

test("lo que no es un número avisa y deja el resultado vacío", () =>
  with_page((page) => {
    for (const typed of ["abc", "1,2,3x", "1e", "--5", "5 m"]) {
      page.type("value_input", typed);
      assert_equal(page.is_hidden("value_hint"), false, `"${typed}"`);
      assert_equal(page.text("value_hint"), "Escribe un número.", `"${typed}"`);
      assert_equal(page.text("result_number"), EM_DASH, `"${typed}"`);
      assert_equal(page.text("result_formula"), "", `"${typed}"`);
      assert_true(page.is_disabled("copy_button"), `"${typed}"`);
    }
    page.type("value_input", "4");
    assert_true(page.is_hidden("value_hint"), "the warning goes away");
    assert_equal(page.text("result_number"), "13,1234");
  }));

test("un número demasiado grande avisa", () =>
  with_page((page) => {
    page.type("value_input", "1e999");
    assert_equal(page.text("value_hint"), "Ese número es demasiado grande.");
    assert_equal(page.text("result_number"), EM_DASH);
  }));

test("un valor negativo avisa donde no cabe y se acepta en temperatura", () =>
  with_page(async (page) => {
    page.type("value_input", "-3");
    assert_equal(
      page.text("value_hint"),
      "En esta magnitud el valor no puede ser negativo.",
    );
    assert_equal(page.text("result_number"), EM_DASH);
    await page.click("tab_temperature");
    assert_true(page.is_hidden("value_hint"));
    assert_equal(page.text("result_number"), "26,6");
  }));

test("por debajo del cero absoluto avisa; justo en el cero absoluto no", () =>
  with_page(async (page) => {
    await page.click("tab_temperature");
    page.type("value_input", "-273,16");
    assert_equal(page.text("value_hint"), "Eso es menos que el cero absoluto.");
    assert_equal(page.text("result_number"), EM_DASH);
    page.type("value_input", "-273,15");
    assert_true(page.is_hidden("value_hint"));
    assert_equal(page.text("result_number"), "-459,67");
  }));

test("el cero absoluto en Fahrenheit y en Kelvin no avisa por residuos de la aritmética", () =>
  with_page(async (page) => {
    await page.click("tab_temperature");
    page.choose("from_select", "fahrenheit", "change");
    page.choose("to_select", "kelvin", "change");
    page.type("value_input", "-459,67");
    assert_true(page.is_hidden("value_hint"));
    assert_equal(page.text("result_number"), "0");
    // One digit beyond what the arithmetic can tell apart from absolute zero
    // (-5.7e-14 K, a residue): it is not a warning.
    page.type("value_input", "-459,6700000000001");
    assert_true(page.is_hidden("value_hint"));
    page.type("value_input", "-459,68");
    assert_equal(page.text("value_hint"), "Eso es menos que el cero absoluto.");
  }));

test("el signo no decide el singular: -1 °C equivale", () =>
  with_page(async (page) => {
    await page.click("tab_temperature");
    page.type("value_input", "-1");
    assert_equal(
      page.text("result_sentence"),
      "-1 grado Celsius equivale a 30,2 grados Fahrenheit",
    );
  }));

test("los resultados muy grandes o muy pequeños llevan exponente", () =>
  with_page((page) => {
    page.choose("to_select", "kilometer", "change");
    page.type("value_input", "1e20");
    assert_equal(page.text("result_number"), "1e+17");
    page.choose("from_select", "kilometer", "change");
    page.choose("to_select", "millimeter", "change");
    page.type("value_input", "1e-13");
    assert_equal(page.text("result_number"), "1e-7");
    page.type("value_input", "1234567890");
    assert_equal(page.text("result_number"), "1,23457e+15");
  }));

test("el resultado lleva hasta 6 cifras significativas y separador de miles desde cinco cifras", () =>
  with_page((page) => {
    page.choose("from_select", "kilometer", "change");
    page.choose("to_select", "foot", "change");
    page.type("value_input", "1");
    assert_equal(page.text("result_number"), "3280,84");
    page.type("value_input", "1000");
    assert_equal(page.text("result_number"), "3.280.840");
  }));

// ---------------------------------------------------------------------------
// Units, tabs and swap
// ---------------------------------------------------------------------------

test("intercambiar deja cada unidad en el lugar de la otra", () =>
  with_page(async (page) => {
    await page.click("swap_button");
    assert_equal(page.value("from_select"), "foot");
    assert_equal(page.value("to_select"), "meter");
    assert_equal(page.text("result_number"), "0,3048");
    assert_equal(page.text("result_formula"), "1 ft = 0,3048 m");
  }));

test("la misma unidad en las dos listas lo dice", () =>
  with_page((page) => {
    page.choose("to_select", "meter", "change");
    assert_equal(page.text("result_number"), "1");
    assert_equal(page.text("result_formula"), "Es la misma unidad.");
  }));

test("cada magnitud se abre con su par más común", () =>
  with_page(async (page) => {
    const expected = {
      length: ["meter", "foot"],
      mass: ["kilogram", "pound"],
      volume: ["liter", "gallon_us"],
      temperature: ["celsius", "fahrenheit"],
      area: ["square_meter", "square_foot"],
      time: ["hour", "minute"],
      cooking: ["cup", "milliliter"],
    };
    for (const [magnitude, [from, to]] of Object.entries(expected)) {
      await page.click(`tab_${magnitude}`);
      assert_equal(page.value("from_select"), from, magnitude);
      assert_equal(page.value("to_select"), to, magnitude);
    }
    const others = ["speed", "data", "energy", "pressure"];
    for (const magnitude of others) {
      await page.click(`tab_${magnitude}`);
      assert_true(
        page.value("from_select") !== page.value("to_select"),
        magnitude,
      );
    }
  }));

test("al volver a una magnitud se recuerda el último par que se usó en ella", () =>
  with_page(async (page) => {
    page.choose("to_select", "inch", "change");
    await page.click("tab_mass");
    await page.click("tab_length");
    assert_equal(page.value("from_select"), "meter");
    assert_equal(page.value("to_select"), "inch");
    assert_equal(page.text("result_number"), "39,3701");
  }));

test("la pestaña activa se marca y las flechas pasan de una a otra", () =>
  with_page((page) => {
    const selected = (id) => page.attribute(id, "aria-selected");
    assert_equal(selected("tab_length"), "true");
    page.press("tab_length", "ArrowRight");
    assert_equal(selected("tab_mass"), "true");
    assert_equal(selected("tab_length"), "false");
    page.press("tab_mass", "ArrowLeft");
    page.press("tab_length", "ArrowLeft");
    assert_equal(selected("tab_pressure"), "true", "wraps to the last one");
    page.press("tab_pressure", "ArrowRight");
    assert_equal(selected("tab_length"), "true", "wraps to the first one");
    page.press("tab_length", "End");
    assert_equal(selected("tab_pressure"), "true");
    page.press("tab_pressure", "Home");
    assert_equal(selected("tab_length"), "true");
    // Other keys change nothing.
    page.press("tab_length", "a");
    assert_equal(selected("tab_length"), "true");
  }));

test("temperatura: la fórmula del par aparece en lugar de la razón", () =>
  with_page(async (page) => {
    await page.click("tab_temperature");
    page.type("value_input", "100");
    assert_equal(page.text("result_number"), "212");
    assert_equal(page.text("result_symbol"), "°F");
    assert_equal(page.text("result_formula"), "°F = °C × 9/5 + 32");
    assert_equal(
      page.text("result_sentence"),
      "100 grados Celsius equivalen a 212 grados Fahrenheit",
    );
  }));

// ---------------------------------------------------------------------------
// Cooking
// ---------------------------------------------------------------------------

test("cocina: el ingrediente agrega el gramo y convierte volumen a peso", () =>
  with_page(async (page) => {
    await page.click("tab_cooking");
    assert_equal(page.is_hidden("ingredient_field"), false);
    assert_equal(page.has_option("to_select", "gram"), false);
    page.choose("ingredient_select", "flour", "change");
    assert_equal(page.has_option("to_select", "gram"), true);
    page.choose("to_select", "gram", "change");
    assert_equal(page.text("result_number"), "127,2");
    assert_equal(page.text("result_symbol"), "g");
  }));

test("cocina: quitar el ingrediente saca el gramo y vuelve al par común", () =>
  with_page(async (page) => {
    await page.click("tab_cooking");
    page.choose("ingredient_select", "sugar", "change");
    page.choose("to_select", "gram", "change");
    assert_equal(page.text("result_number"), "204");
    page.choose("ingredient_select", "", "change");
    assert_equal(page.has_option("to_select", "gram"), false);
    assert_equal(page.value("to_select"), "milliliter");
    assert_equal(page.text("result_number"), "240");
  }));

test("el campo de ingrediente solo se ve en cocina", () =>
  with_page(async (page) => {
    await page.click("tab_cooking");
    assert_equal(page.is_hidden("ingredient_field"), false);
    await page.click("tab_volume");
    assert_true(page.is_hidden("ingredient_field"));
  }));

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

test("copiar envía solo el número, tal como se ve", () =>
  with_page(async (page) => {
    await page.click("copy_button");
    assert_deep_equal(page.copied, ["3,28084"]);
    assert_equal(page.text("copy_label"), "Copiado");
    assert_equal(
      page.text("copy_status"),
      "Resultado copiado al portapapeles.",
    );
    // A new result puts the button back as it was.
    page.type("value_input", "5");
    assert_equal(page.text("copy_label"), "Copiar resultado");
    assert_equal(page.text("copy_status"), "");
  }));

test("sin permiso para copiar, el número queda seleccionado", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await page.click("copy_button");
    assert_deep_equal(page.copied, []);
    assert_equal(page.text("copy_label"), "Copia a mano");
    assert_equal(page.selection(), "3,28084");
    assert_true(page.text("copy_status").includes("seleccionado"));
  }));

// ---------------------------------------------------------------------------
// Memory of the last conversion
// ---------------------------------------------------------------------------

test("la última conversión queda guardada en el navegador", () =>
  with_page(async (page) => {
    page.type("value_input", "7,5");
    await page.click("tab_mass");
    page.choose("to_select", "ounce", "change");
    const saved = JSON.parse(page.stored(STORAGE_KEY));
    assert_equal(saved.magnitude, "mass");
    assert_equal(saved.value, "7,5");
    assert_deep_equal(saved.pairs.mass, { from: "kilogram", to: "ounce" });
    assert_deep_equal(saved.pairs.length, { from: "meter", to: "foot" });
  }));

test("al volver se abre con la última conversión", () =>
  with_page((page) => {
    assert_equal(page.value("value_input"), "5");
    assert_equal(page.value("from_select"), "pound");
    assert_equal(page.value("to_select"), "kilogram");
    assert_equal(page.attribute("tab_mass", "aria-selected"), "true");
    assert_equal(page.text("result_number"), "2,26796");
  }, {
    [STORAGE_KEY]: JSON.stringify({
      magnitude: "mass",
      value: "5",
      ingredient: "",
      pairs: { mass: { from: "pound", to: "kilogram" } },
    }),
  }));

test("al volver a cocina se recuerda el ingrediente y su gramo", () =>
  with_page((page) => {
    assert_equal(page.value("ingredient_select"), "flour");
    assert_equal(page.value("to_select"), "gram");
    assert_equal(page.text("result_number"), "127,2");
  }, {
    [STORAGE_KEY]: JSON.stringify({
      magnitude: "cooking",
      value: "1",
      ingredient: "flour",
      pairs: { cooking: { from: "cup", to: "gram" } },
    }),
  }));

test("lo guardado que no sirve se cambia por los valores iniciales", () => {
  const broken = [
    "{not json",
    "null",
    "[]",
    JSON.stringify({ magnitude: "nope", value: 5, ingredient: 3, pairs: 7 }),
    JSON.stringify({
      magnitude: "length",
      value: "x".repeat(31),
      ingredient: "gold",
      pairs: { length: { from: "meter", to: "gram" } },
    }),
  ];
  return Promise.all(broken.map((stored) =>
    with_page((page) => {
      assert_equal(
        page.attribute("tab_length", "aria-selected"),
        "true",
        stored,
      );
      assert_equal(page.value("value_input"), "1", stored);
      assert_equal(page.value("from_select"), "meter", stored);
      assert_equal(page.value("to_select"), "foot", stored);
      assert_equal(page.text("result_number"), "3,28084", stored);
    }, { [STORAGE_KEY]: stored })
  ));
});
