// Extra tests written by Violeta (independent testing, phase 4 of order 2).
// They cover what the first suite left unwatched, found with controls
// (mutations) on a copy of the project: the rounding of the entropy, the
// length field with decimals, wrongly typed saved options, the exact copied
// text and a loose check that no character is favoured.
//
// Expected values were worked out apart from the code under test:
//   log2(81) = 6.33985, so 11 characters with the four types and "avoid
//   confusing" on are 11 * 6.33985 = 69.74 bits, which rounds to 70 (a floor
//   would give 69).
import { assert_equal, assert_true, test } from "./test_runner.js";
import { with_page } from "./page_driver.js";

const STORAGE_KEY = "password_generator_options";
const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const UNIFORMITY_PASSWORDS = 400;
const MAX_LENGTH = 64;
// 400 passwords of 64 lowercase letters: 25.600 draws over 26 letters, 984.6
// each with a standard deviation of 30.8. Six deviations (185) make a false
// failure by chance practically impossible (about 10^-8 per letter).
const UNIFORMITY_TOLERANCE = 190;

test("la fortaleza se redondea al bit más cercano: 11 caracteres dan 70 bits", () =>
  with_page((page) => {
    page.slide("length_slider", "11");
    assert_equal(page.text("strength_bits"), "70 bits");
    // 9 * 6.33985 = 57.06: rounds down, so rounding and flooring agree here.
    page.slide("length_slider", "9");
    assert_equal(page.text("strength_bits"), "57 bits");
  }));

test("una longitud con decimales no cambia al escribirla y se corta al salir", () =>
  with_page((page) => {
    const before = page.text("password_output");
    page.type("length_input", "12.5");
    assert_equal(page.value("length_slider"), "16");
    assert_equal(page.text("password_output"), before);
    page.leave("length_input");
    assert_equal(page.value("length_input"), "12");
    assert_equal(page.value("length_slider"), "12");
    assert_equal(page.text("password_output").length, 12);
  }));

test("las opciones guardadas con el tipo de dato equivocado se descartan campo por campo", () =>
  with_page(
    (page) => {
      // A decimal length, null and 0 in place of a boolean (both falsy, so a
      // loose check would switch the option off): they fall back to the
      // initial value, which is on. The valid false of "symbols" is kept.
      assert_equal(page.value("length_slider"), "16");
      assert_true(page.is_checked("use_uppercase"), "null is not a boolean");
      assert_true(page.is_checked("avoid_confusing"), "0 is not a boolean");
      assert_true(!page.is_checked("use_symbols"), "the valid boolean is kept");
    },
    {
      [STORAGE_KEY]: JSON.stringify({
        length: 16.5,
        uppercase: null,
        lowercase: true,
        numbers: true,
        symbols: false,
        avoid_confusing: 0,
      }),
    },
  ));

test("una longitud guardada en texto se descarta", () =>
  with_page(
    (page) => {
      assert_equal(page.value("length_slider"), "16");
    },
    { [STORAGE_KEY]: JSON.stringify({ length: "30" }) },
  ));

test("la contraseña más larga se copia exacta, sin espacios ni saltos de línea", () =>
  with_page(async (page) => {
    page.slide("length_slider", String(MAX_LENGTH));
    for (let count = 0; count < 30; count += 1) {
      page.press("regenerate_button");
      const shown = page.text("password_output");
      assert_equal(shown.length, MAX_LENGTH);
      assert_true(/^\S+$/.test(shown), `whitespace in the password: ${shown}`);
      await page.click("copy_button");
      assert_equal(page.copied.at(-1), shown);
    }
  }));

test("sin otros tipos, cada letra sale con una frecuencia parecida (comprobación holgada)", () =>
  with_page(async (page) => {
    // "Avoid confusing" is switched off too, or "l" and "o" would not appear.
    for (
      const id of [
        "use_uppercase",
        "use_numbers",
        "use_symbols",
        "avoid_confusing",
      ]
    ) {
      await page.click(id);
    }
    page.slide("length_slider", String(MAX_LENGTH));
    const counts = new Map([...LOWERCASE].map((letter) => [letter, 0]));
    for (let count = 0; count < UNIFORMITY_PASSWORDS; count += 1) {
      page.press("regenerate_button");
      for (const character of page.text("password_output")) {
        counts.set(character, counts.get(character) + 1);
      }
    }
    const expected = (UNIFORMITY_PASSWORDS * MAX_LENGTH) / LOWERCASE.length;
    for (const [letter, seen] of counts) {
      assert_true(
        Math.abs(seen - expected) <= UNIFORMITY_TOLERANCE,
        `"${letter}" came out ${seen} times, expected about ${expected}`,
      );
    }
  }));
