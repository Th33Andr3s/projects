// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// generation rules, strength levels, the options and copy.
//
// The password comes from the system's random source, so the tests check rules
// that must hold whatever comes out, not fixed results. A rule that fails
// reports the password that broke it; with the real random source there is no
// seed to print, and that password is used nowhere. The rejection of biased
// numbers cannot be seen from the rules, so one test feeds the page a list of
// numbers written here (docs/03-arquitectura.md, section 1.7).
import { assert_equal, assert_true, test } from "./test_runner.js";
import { with_page } from "./page_driver.js";

// The character sets of the plan (docs/01-plan-de-trabajo.md, 3.2) and the
// characters that "avoid confusing" removes.
const UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const NUMBERS = "0123456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.<>?";
const CONFUSING = "0Oo1lI|";

const PASSWORDS_PER_CONFIGURATION = 200;
const NOTICE_TEXT = "Debe quedar al menos un tipo de caracteres.";
// Approved by the titular on 2026-12-20 (phase 8, option 2).
const FAILED_COPY_TEXT =
  "No se pudo copiar. La contraseña quedó seleccionada: cópiala con Ctrl + C o, en el celular, mantén pulsado sobre ella y elige Copiar.";
// How long the success message lasts (plan, 3.1), and the box of a text hidden
// with .visually_hidden.
const COPIED_MILLISECONDS = 2000;
const HIDDEN_BOX_PX = 1;

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const TYPE_CHARACTERS = {
  use_uppercase: UPPERCASE,
  use_lowercase: LOWERCASE,
  use_numbers: NUMBERS,
  use_symbols: SYMBOLS,
};

// Turns the types off one by one until only `keep` is left. The page does not
// allow the last one to be switched off, so the order does not matter.
async function keep_only(page, keep) {
  for (const id of Object.keys(TYPE_CHARACTERS)) {
    if (!keep.includes(id)) await page.click(id);
  }
}

function remove_confusing(characters) {
  return [...characters].filter((character) => !CONFUSING.includes(character))
    .join("");
}

// The sets a password must draw from, given the active types.
function active_sets(keep, avoid_confusing) {
  return keep.map((id) =>
    avoid_confusing
      ? remove_confusing(TYPE_CHARACTERS[id])
      : TYPE_CHARACTERS[id]
  );
}

// Checks the rules of docs/01-plan-de-trabajo.md 3.2 and 3.4 on many
// passwords. The failure message carries the password that broke the rule.
function check_rules(page, length, sets, avoid_confusing) {
  const allowed = sets.join("");
  for (let count = 0; count < PASSWORDS_PER_CONFIGURATION; count += 1) {
    page.press("regenerate_button");
    const password = page.text("password_output");
    const context = `(password: ${password})`;
    assert_equal(password.length, length, `length ${context}`);
    for (const character of password) {
      assert_true(
        allowed.includes(character),
        `"${character}" is not in the active types ${context}`,
      );
      if (avoid_confusing) {
        assert_true(
          !CONFUSING.includes(character),
          `"${character}" is confusing ${context}`,
        );
      }
    }
    for (const set of sets) {
      assert_true(
        [...password].some((character) => set.includes(character)),
        `no character of the set "${set.slice(0, 5)}..." ${context}`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Generation rules
// ---------------------------------------------------------------------------

test("con las opciones iniciales hay una contraseña de 16 con los cuatro tipos", () =>
  with_page((page) => {
    assert_equal(page.value("length_slider"), "16");
    assert_equal(page.value("length_input"), "16");
    for (const id of Object.keys(TYPE_CHARACTERS)) {
      assert_true(page.is_checked(id), `${id} should start on`);
    }
    assert_true(
      page.is_checked("avoid_confusing"),
      "avoid_confusing starts on",
    );
    const all_types = Object.keys(TYPE_CHARACTERS);
    check_rules(page, 16, active_sets(all_types, true), true);
  }));

test("sin evitar confusos, también salen los caracteres confusos", () =>
  with_page(async (page) => {
    await page.click("avoid_confusing");
    const all_types = Object.keys(TYPE_CHARACTERS);
    check_rules(page, 16, active_sets(all_types, false), false);
    // Of the 87 characters of the alphabet, 6 are confusing: a confusing
    // character is missing from all 200 passwords of 16 with a chance below
    // 10^-90, so this also shows the option does something.
    let seen_confusing = false;
    for (let count = 0; count < PASSWORDS_PER_CONFIGURATION; count += 1) {
      page.press("regenerate_button");
      const password = page.text("password_output");
      if ([...password].some((character) => CONFUSING.includes(character))) {
        seen_confusing = true;
      }
    }
    assert_true(seen_confusing, "no confusing character in 200 passwords");
  }));

test("solo mayúsculas", () =>
  with_page(async (page) => {
    await keep_only(page, ["use_uppercase"]);
    check_rules(page, 16, active_sets(["use_uppercase"], true), true);
  }));

test("solo símbolos con la longitud mínima de 8", () =>
  with_page(async (page) => {
    await keep_only(page, ["use_symbols"]);
    page.slide("length_slider", "8");
    check_rules(page, 8, active_sets(["use_symbols"], true), true);
  }));

test("números y símbolos de longitud 8 llevan uno de cada tipo", () =>
  with_page(async (page) => {
    const keep = ["use_numbers", "use_symbols"];
    await keep_only(page, keep);
    page.slide("length_slider", "8");
    check_rules(page, 8, active_sets(keep, false), false);
  }));

test("los cuatro tipos con la longitud máxima de 64", () =>
  with_page((page) => {
    page.slide("length_slider", "64");
    const all_types = Object.keys(TYPE_CHARACTERS);
    check_rules(page, 64, active_sets(all_types, true), true);
  }));

test("con cuatro tipos y longitud 8, cada tipo aparece al menos una vez", () =>
  with_page((page) => {
    page.slide("length_slider", "8");
    const all_types = Object.keys(TYPE_CHARACTERS);
    check_rules(page, 8, active_sets(all_types, false), false);
  }));

test("Generar otra da una contraseña distinta", () =>
  with_page((page) => {
    const seen = new Set();
    for (let count = 0; count < 20; count += 1) {
      page.press("regenerate_button");
      seen.add(page.text("password_output"));
    }
    // 20 passwords of 16 characters: all equal has a chance below 10^-300.
    assert_true(seen.size > 1, "20 passwords came out identical");
  }));

// ---------------------------------------------------------------------------
// Rejection of biased numbers
// ---------------------------------------------------------------------------

// Only lowercase, no "avoid confusing": an alphabet of 26 characters. 2^32 =
// 26 * 165.191.049 + 22, so the numbers from 4.294.967.274 up are the leftover
// that would favor the first letters and must be thrown away.
//
// The page asks for 2 * 8 - 1 numbers of the alphabet (8 characters, then the
// shuffle, which asks for limits 8 down to 2). The test knows that count: if
// the algorithm changes on purpose, this test changes with it.
const FIRST_LEFTOVER = 4294967274;
const LAST_VALID = 4294967273;
const LAST_NUMBER = 4294967295;

test("descarta los números del sobrante y pide otro", () =>
  with_page(async (page) => {
    await keep_only(page, ["use_lowercase"]);
    await page.click("avoid_confusing");
    page.slide("length_slider", "8");

    // Draw 1, 3, 5, 7: the first leftover and the last number are thrown away
    // and the following 3 gives "d". Draw 2, 4, 6, 8: the last valid number is
    // 25, "z". The shuffle then asks for the limits 8 to 2 and each answer
    // equals its index, so no element moves (index 7 of 8 is 7, and so on).
    const values = [];
    for (let draw = 0; draw < 8; draw += 1) {
      if (draw % 2 === 0) values.push(FIRST_LEFTOVER, LAST_NUMBER, 3);
      else values.push(LAST_VALID);
    }
    for (let index = 7; index >= 1; index -= 1) values.push(index);
    const remaining = page.feed_random_values(values);

    await page.click("regenerate_button");
    assert_equal(page.text("password_output"), "dzdzdzdz");
    assert_equal(remaining(), 0, "numbers not used");
  }));

// ---------------------------------------------------------------------------
// Entropy and levels
// ---------------------------------------------------------------------------

// Calculated apart from the code under test (Python, 2026-12-04); see the table
// of docs/03-arquitectura.md, section 1.4. Each pair of rows lies on both
// sides of a level change.
const STRENGTH_CASES = [
  {
    name: "los cuatro tipos, longitud 16, sin confusos",
    keep: ["use_uppercase", "use_lowercase", "use_numbers", "use_symbols"],
    avoid: true,
    length: "16",
    bits: "101 bits",
    level: "Muy fuerte",
    data_level: "4",
  },
  {
    name: "números, longitud 13",
    keep: ["use_numbers"],
    avoid: true,
    length: "13",
    bits: "39 bits",
    level: "Débil",
    data_level: "1",
  },
  {
    name: "mayúsculas y números, longitud 8",
    keep: ["use_uppercase", "use_numbers"],
    avoid: true,
    length: "8",
    bits: "40 bits",
    level: "Aceptable",
    data_level: "2",
  },
  {
    name: "mayúsculas, números y símbolos, longitud 10, con confusos",
    keep: ["use_uppercase", "use_numbers", "use_symbols"],
    avoid: false,
    length: "10",
    bits: "59 bits",
    level: "Aceptable",
    data_level: "2",
  },
  {
    name: "números, longitud 20",
    keep: ["use_numbers"],
    avoid: true,
    length: "20",
    bits: "60 bits",
    level: "Fuerte",
    data_level: "3",
  },
  {
    name: "mayúsculas, longitud 19, con confusos",
    keep: ["use_uppercase"],
    avoid: false,
    length: "19",
    bits: "89 bits",
    level: "Fuerte",
    data_level: "3",
  },
  {
    name: "números, longitud 30",
    keep: ["use_numbers"],
    avoid: true,
    length: "30",
    bits: "90 bits",
    level: "Muy fuerte",
    data_level: "4",
  },
];

for (const strength_case of STRENGTH_CASES) {
  test(`fortaleza: ${strength_case.name}`, () =>
    with_page(async (page) => {
      await keep_only(page, strength_case.keep);
      if (!strength_case.avoid) await page.click("avoid_confusing");
      page.slide("length_slider", strength_case.length);
      assert_equal(page.text("strength_bits"), strength_case.bits);
      assert_equal(page.text("strength_label"), strength_case.level);
      assert_equal(page.data("strength", "level"), strength_case.data_level);
    }));
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

test("la última casilla de tipo no se deja quitar y se avisa", () =>
  with_page(async (page) => {
    assert_true(page.is_hidden("options_notice"), "no notice at the start");
    await keep_only(page, ["use_symbols"]);
    assert_true(page.is_hidden("options_notice"), "no notice yet");
    await page.click("use_symbols");
    // The page refused to switch off the last type and said why.
    assert_true(page.is_checked("use_symbols"), "the last type stays on");
    assert_true(!page.is_hidden("options_notice"), "the notice is shown");
    assert_equal(page.text("options_notice"), NOTICE_TEXT);
    await page.click("use_symbols");
    assert_true(page.is_checked("use_symbols"), "still on after another click");
    // Switching another one on makes the notice go away.
    await page.click("use_numbers");
    assert_true(page.is_hidden("options_notice"), "the notice is hidden");
    assert_equal(page.text("options_notice"), "");
  }));

test("el deslizante y el campo de longitud van juntos", () =>
  with_page((page) => {
    page.slide("length_slider", "30");
    assert_equal(page.value("length_input"), "30");
    assert_equal(page.text("password_output").length, 30);

    page.type("length_input", "45");
    assert_equal(page.value("length_slider"), "45");
    assert_equal(page.text("password_output").length, 45);
  }));

test("una longitud a medio escribir no cambia nada", () =>
  with_page((page) => {
    const before = page.text("password_output");
    page.type("length_input", "5");
    assert_equal(page.value("length_slider"), "16");
    assert_equal(page.text("password_output"), before);
    page.type("length_input", "65");
    assert_equal(page.value("length_slider"), "16");
    assert_equal(page.text("password_output"), before);
    page.type("length_input", "");
    assert_equal(page.value("length_slider"), "16");
    assert_equal(page.text("password_output"), before);
  }));

test("al salir del campo, una longitud fuera de rango se corrige", () =>
  with_page((page) => {
    page.type("length_input", "5");
    page.leave("length_input");
    assert_equal(page.value("length_input"), "8");
    assert_equal(page.value("length_slider"), "8");
    assert_equal(page.text("password_output").length, 8);

    page.type("length_input", "200");
    page.leave("length_input");
    assert_equal(page.value("length_input"), "64");
    assert_equal(page.value("length_slider"), "64");
    assert_equal(page.text("password_output").length, 64);

    // An empty field goes back to what the slider says.
    page.type("length_input", "");
    page.leave("length_input");
    assert_equal(page.value("length_input"), "64");
  }));

test("cambiar una opción genera una contraseña nueva", () =>
  with_page(async (page) => {
    // Numbers only, 30 characters: switching "avoid confusing" off changes the
    // alphabet from 8 to 10 digits, and two equal passwords have a chance
    // below 10^-30.
    await keep_only(page, ["use_numbers"]);
    page.slide("length_slider", "30");
    const seen = new Set([page.text("password_output")]);
    await page.click("avoid_confusing");
    seen.add(page.text("password_output"));
    assert_equal(seen.size, 2, "a new password after the option changed");
  }));

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

test("Copiar copia la contraseña exacta y lo dice", () =>
  with_page(async (page) => {
    const password = page.text("password_output");
    assert_equal(page.text("copy_label"), "Copiar");
    await page.click("copy_button");
    assert_equal(page.copied.length, 1);
    assert_equal(page.copied[0], password);
    assert_equal(page.text("copy_label"), "Copiada");
    assert_equal(
      page.text("copy_status"),
      "Contraseña copiada al portapapeles.",
    );
  }));

test("generar otra después de copiar deja el botón como al inicio", () =>
  with_page(async (page) => {
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), "Copiada");
    await page.click("regenerate_button");
    assert_equal(page.text("copy_label"), "Copiar");
    assert_equal(page.text("copy_status"), "");
  }));

test("si el navegador no deja copiar, queda seleccionada y se avisa", () =>
  with_page(async (page) => {
    page.block_clipboard();
    const password = page.text("password_output");
    await page.click("copy_button");
    assert_equal(page.copied.length, 0);
    assert_equal(page.selection(), password);
    assert_equal(page.text("copy_label"), "Copia a mano");
    assert_equal(page.text("copy_status"), FAILED_COPY_TEXT);
  }));

// The text is hidden with a box of 1 x 1 px (.visually_hidden); seen, it is as
// wide as the card.
function is_seen(page, id) {
  const { width, height } = page.box(id);
  return width > HIDDEN_BOX_PX && height > HIDDEN_BOX_PX;
}

test("copia fallida: el aviso se ve en pantalla, sigue como status y no desaparece solo", () =>
  with_page(async (page) => {
    assert_true(!is_seen(page, "copy_status"), "hidden before copying");
    page.block_clipboard();
    await page.click("copy_button");
    assert_equal(page.text("copy_status"), FAILED_COPY_TEXT);
    assert_true(is_seen(page, "copy_status"), "seen after the copy failed");
    assert_equal(page.attribute("copy_status", "role"), "status");
    // More than the 2 seconds the success message lasts: it stays, and so
    // does the button text.
    await wait(COPIED_MILLISECONDS + 500);
    assert_equal(page.text("copy_status"), FAILED_COPY_TEXT);
    assert_true(is_seen(page, "copy_status"), "still seen after 2.5 seconds");
    assert_equal(page.text("copy_label"), "Copia a mano");
    // Copying again keeps it seen.
    await page.click("copy_button");
    assert_true(is_seen(page, "copy_status"), "seen after a second attempt");
  }));

test("copia fallida: generar otra, cambiar una opción o copiar bien ocultan el aviso", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await page.click("copy_button");
    assert_true(is_seen(page, "copy_status"), "seen after the copy failed");
    await page.click("regenerate_button");
    assert_true(!is_seen(page, "copy_status"), "hidden after generating");
    assert_equal(page.text("copy_status"), "");
    assert_equal(page.text("copy_label"), "Copiar");

    await page.click("copy_button");
    assert_true(is_seen(page, "copy_status"), "seen after failing again");
    await page.click("avoid_confusing");
    assert_true(!is_seen(page, "copy_status"), "hidden after an option");

    await page.click("copy_button");
    assert_true(is_seen(page, "copy_status"), "seen after failing once more");
    page.allow_clipboard();
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), "Copiada");
    assert_equal(
      page.text("copy_status"),
      "Contraseña copiada al portapapeles.",
    );
    assert_true(!is_seen(page, "copy_status"), "hidden after copying well");
  }));

test("copia correcta: el mensaje sigue oculto a la vista", () =>
  with_page(async (page) => {
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), "Copiada");
    assert_true(!is_seen(page, "copy_status"), "the success message is hidden");
  }));

test("la contraseña mostrada es la que se copia, con símbolos y números", () =>
  with_page(async (page) => {
    // The numbers and symbols are drawn in their own element; the copied text
    // is the whole password, with no line breaks or spaces.
    page.slide("length_slider", "64");
    await page.click("copy_button");
    const copied = page.copied[0];
    assert_equal(copied.length, 64);
    assert_equal(copied, page.text("password_output"));
    assert_true(!/\s/.test(copied), "the copied text has no white space");
  }));
