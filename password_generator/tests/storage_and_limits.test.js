// Tests of what is saved in localStorage and of the limits of the options,
// through the real page (tests/page_driver.js). Each limit is tested right at
// the edge and one step beyond it (the lengths 8 and 64).
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const STORAGE_KEY = "password_generator_options";
const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.<>?";
const DEFAULT_LENGTH = "16";
const TYPE_IDS = [
  "use_uppercase",
  "use_lowercase",
  "use_numbers",
  "use_symbols",
];

const save = (options) => ({ [STORAGE_KEY]: JSON.stringify(options) });

function assert_default_options(page, message) {
  assert_equal(page.value("length_slider"), DEFAULT_LENGTH, message);
  assert_equal(page.value("length_input"), DEFAULT_LENGTH, message);
  for (const id of [...TYPE_IDS, "avoid_confusing"]) {
    assert_true(page.is_checked(id), `${message}: ${id} should be on`);
  }
  assert_equal(page.text("password_output").length, 16, message);
}

// ---------------------------------------------------------------------------
// Opening the page with what was saved
// ---------------------------------------------------------------------------

test("sin nada guardado, abre con las opciones iniciales", () =>
  with_page((page) => {
    assert_default_options(page, "nothing saved");
  }));

test("abre con las opciones guardadas", () =>
  with_page(
    (page) => {
      assert_equal(page.value("length_slider"), "24");
      assert_equal(page.value("length_input"), "24");
      assert_true(!page.is_checked("use_uppercase"), "uppercase off");
      assert_true(page.is_checked("use_lowercase"), "lowercase on");
      assert_true(!page.is_checked("use_numbers"), "numbers off");
      assert_true(page.is_checked("use_symbols"), "symbols on");
      assert_true(!page.is_checked("avoid_confusing"), "avoid_confusing off");
      const password = page.text("password_output");
      assert_equal(password.length, 24);
      for (const character of password) {
        assert_true(
          (LOWERCASE + SYMBOLS).includes(character),
          `"${character}" is not a lowercase letter or a symbol (${password})`,
        );
      }
    },
    save({
      length: 24,
      uppercase: false,
      lowercase: true,
      numbers: false,
      symbols: true,
      avoid_confusing: false,
    }),
  ));

const DAMAGED_VALUES = [
  ["texto que no es JSON", "{not json"],
  ["null", "null"],
  ["una lista", "[]"],
  ["un texto", '"text"'],
  ["un número", "123"],
  ["longitud como texto", '{"length":"20"}'],
  ["longitud con decimales", '{"length":20.5}'],
  ["opciones que no son sí o no", '{"uppercase":"yes","symbols":1}'],
];

for (const [name, stored_text] of DAMAGED_VALUES) {
  test(`datos dañados (${name}): abre con las opciones iniciales`, () =>
    with_page((page) => {
      assert_default_options(page, stored_text);
    }, { [STORAGE_KEY]: stored_text }));
}

test("con todos los tipos apagados abre con todos encendidos", () =>
  with_page(
    (page) => {
      for (const id of TYPE_IDS) {
        assert_true(page.is_checked(id), `${id} should be on`);
      }
      assert_equal(page.text("password_output").length, 16);
    },
    save({
      length: 16,
      uppercase: false,
      lowercase: false,
      numbers: false,
      symbols: false,
      avoid_confusing: true,
    }),
  ));

test("una clave con otro nombre no se lee", () =>
  with_page((page) => {
    assert_default_options(page, "renamed key");
  }, { password_generator_option: JSON.stringify({ length: 30 }) }));

// ---------------------------------------------------------------------------
// What is saved
// ---------------------------------------------------------------------------

test("guarda solo las opciones y nunca la contraseña", () =>
  with_page(async (page) => {
    page.slide("length_slider", "30");
    await page.click("use_symbols");
    const password = page.text("password_output");
    assert_equal(password.length, 30);
    assert_equal(localStorage.length, 1, "only one key is saved");
    assert_equal(localStorage.key(0), STORAGE_KEY);
    assert_deep_equal(JSON.parse(localStorage.getItem(STORAGE_KEY)), {
      length: 30,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: false,
      avoid_confusing: true,
    });
    assert_true(
      !localStorage.getItem(STORAGE_KEY).includes(password),
      "the password is in what was saved",
    );
  }));

test("si no se puede guardar, la página sigue funcionando", () =>
  with_page(async (page) => {
    // The page saved the first options when it opened.
    const saved_before = localStorage.getItem(STORAGE_KEY);
    page.block_storage();
    page.slide("length_slider", "20");
    assert_equal(page.text("password_output").length, 20);
    await page.click("use_symbols");
    assert_equal(page.text("password_output").length, 20);
    assert_equal(
      localStorage.getItem(STORAGE_KEY),
      saved_before,
      "nothing new could be saved",
    );
  }));

// ---------------------------------------------------------------------------
// Limits: length 8 and 64, at the edge and one step beyond
// ---------------------------------------------------------------------------

test("una longitud guardada de 8 y de 64 se usa", async () => {
  for (const length of [8, 64]) {
    await with_page((page) => {
      assert_equal(page.value("length_input"), String(length));
      assert_equal(page.text("password_output").length, length);
    }, save({ length }));
  }
});

test("una longitud guardada de 7 y de 65 no se usa", async () => {
  for (const length of [7, 65]) {
    await with_page((page) => {
      assert_default_options(page, `saved length ${length}`);
    }, save({ length }));
  }
});

test("al escribir, 8 y 64 se aplican y 7 y 65 no", () =>
  with_page((page) => {
    page.type("length_input", "8");
    assert_equal(page.value("length_slider"), "8");
    assert_equal(page.text("password_output").length, 8);
    page.type("length_input", "64");
    assert_equal(page.value("length_slider"), "64");
    assert_equal(page.text("password_output").length, 64);

    page.type("length_input", "7");
    assert_equal(page.value("length_slider"), "64");
    assert_equal(page.text("password_output").length, 64);
    page.type("length_input", "65");
    assert_equal(page.value("length_slider"), "64");
    assert_equal(page.text("password_output").length, 64);
  }));

test("al salir del campo, 7 sube a 8 y 65 baja a 64", () =>
  with_page((page) => {
    page.type("length_input", "7");
    page.leave("length_input");
    assert_equal(page.value("length_input"), "8");
    page.type("length_input", "65");
    page.leave("length_input");
    assert_equal(page.value("length_input"), "64");
  }));

test("el deslizante y el campo tienen los topes 8 y 64", () =>
  with_page((page) => {
    assert_equal(page.attribute("length_slider", "min"), "8");
    assert_equal(page.attribute("length_slider", "max"), "64");
    assert_equal(page.attribute("length_input", "min"), "8");
    assert_equal(page.attribute("length_input", "max"), "64");
  }));
