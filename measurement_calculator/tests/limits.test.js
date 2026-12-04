// Violeta's tests of the edges of the number display and of the absolute-zero
// warning, through the real page. Phase 3 of order 2 tested these far from
// their limits: mutations that moved the exponent limits, the digits kept when
// repeating what was typed, or the absolute-zero tolerance survived the
// official run.
//
// Expected texts were worked out by hand from the rule of docs/03-arquitectura.md
// 2.4 (6 significant digits, exponent from 1e15 up and below 1e-6), not with the
// code under test.
import { assert_equal, assert_true, test } from "./test_runner.js";
import { with_page } from "./page_driver.js";

test("el exponente empieza justo en 1e15: debajo se escribe entero, desde ahí con exponente", () =>
  with_page((page) => {
    // Same unit on both sides, so the number shown is the one typed.
    page.choose("to_select", "meter", "change");
    page.type("value_input", "100000000000000");
    assert_equal(page.text("result_number"), "100.000.000.000.000", "1e14");
    page.type("value_input", "999999999999999");
    assert_equal(
      page.text("result_number"),
      "1.000.000.000.000.000",
      "casi 1e15",
    );
    page.type("value_input", "1000000000000000");
    assert_equal(page.text("result_number"), "1e+15", "1e15");
  }));

test("el exponente de los números pequeños empieza justo debajo de 1e-6", () =>
  with_page((page) => {
    page.choose("to_select", "meter", "change");
    page.type("value_input", "0,000001");
    assert_equal(page.text("result_number"), "0,000001", "1e-6");
    page.type("value_input", "0,00000099");
    assert_equal(page.text("result_number"), "9,9e-7", "9,9e-7");
    page.type("value_input", "0,00001");
    assert_equal(page.text("result_number"), "0,00001", "1e-5");
  }));

test("lo que la persona escribió se repite con hasta 15 cifras significativas", () =>
  with_page((page) => {
    page.choose("to_select", "kilometer", "change");
    page.type("value_input", "1,23456789012345");
    assert_equal(
      page.text("result_sentence"),
      "1,23456789012345 metros equivalen a 0,00123457 kilómetros",
    );
    // A 16th digit is not kept.
    page.type("value_input", "1,234567890123456");
    assert_equal(
      page.text("result_sentence"),
      "1,23456789012346 metros equivalen a 0,00123457 kilómetros",
    );
  }));

test("el cero absoluto avisa desde unas milésimas por debajo, no solo con un grado de más", () =>
  with_page(async (page) => {
    await page.click("tab_temperature");
    page.type("value_input", "-273,1505");
    assert_equal(page.text("value_hint"), "Eso es menos que el cero absoluto.");
    page.type("value_input", "-273,15");
    assert_true(page.is_hidden("value_hint"));
  }));
