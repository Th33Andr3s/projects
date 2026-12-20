// Tests written by Violeta for phase 8 (independent testing, 2026-12-20): the
// notice of the failed copy, the privacy note, js/texts.js and what leaves the
// page. They cover what the tests of the phase left unwatched:
//
// - js/texts.js as a module: its exact keys, that it is frozen, and that the ten
//   texts that existed before the phase still say the same words (the
//   expected words are written here, taken from js/main.js at commit 32af4aa).
// - The notice as a layout: inside the card, between the buttons and the
//   strength bar, with no horizontal scroll, from 320 px and with the text at
//   200 %.
// - The notice when the copy fails because the browser has no clipboard at all.
// - The timer of the success message must not hide a later failure.
// - Nothing leaves the page when a password is generated or copied.
//
// What they cannot check: the console of the real page without WebGL (the
// suite cannot switch WebGL off; see docs/03-arquitectura.md, 1.13 and 4.10).
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const FAILED_COPY_TEXT =
  "No se pudo copiar. La contraseña quedó seleccionada: cópiala con Ctrl + C o, en el celular, mantén pulsado sobre ella y elige Copiar.";
const COPIED_MILLISECONDS = 2000;
const HIDDEN_BOX_PX = 1;
const STORAGE_KEY = "password_generator_options";

// Written here, not imported: they are the words of js/main.js before the phase.
const WORDS_BEFORE_PHASE_8 = {
  strength_very_strong: "Muy fuerte",
  strength_strong: "Fuerte",
  strength_fair: "Aceptable",
  strength_weak: "Débil",
  copy_idle_label: "Copiar",
  copy_done_label: "Copiada",
  copy_done_status: "Contraseña copiada al portapapeles.",
  copy_failed_label: "Copia a mano",
  last_type_notice: "Debe quedar al menos un tipo de caracteres.",
};
const TEXTS_KEYS = [
  ...Object.keys(WORDS_BEFORE_PHASE_8),
  "copy_failed_status",
  "strength_bits",
].sort();

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function frame_window() {
  return document.querySelector('iframe[title="page under test"]')
    .contentWindow;
}

function rect_of(selector) {
  const element = frame_window().document.querySelector(selector);
  return element.getBoundingClientRect();
}

function is_seen(page, id) {
  const { width, height } = page.box(id);
  return width > HIDDEN_BOX_PX && height > HIDDEN_BOX_PX;
}

test("js/texts.js: las once claves, congelado, y las diez palabras de antes siguen igual", async () => {
  const { TEXTS } = await import("../js/texts.js");
  assert_deep_equal(Object.keys(TEXTS).sort(), TEXTS_KEYS, "keys of TEXTS:");
  assert_true(Object.isFrozen(TEXTS), "TEXTS must be frozen");
  for (const [key, words] of Object.entries(WORDS_BEFORE_PHASE_8)) {
    assert_equal(TEXTS[key], words, `TEXTS.${key}:`);
  }
  assert_equal(TEXTS.copy_failed_status, FAILED_COPY_TEXT);
  // The one text with a number.
  assert_equal(TEXTS.strength_bits(101), "101 bits");
  assert_equal(TEXTS.strength_bits(0), "0 bits");
  // A frozen object ignores (or refuses) a change: the words stay.
  try {
    TEXTS.copy_idle_label = "Otro";
  } catch {
    // In strict mode a frozen object throws; either way the text must not change.
  }
  assert_equal(TEXTS.copy_idle_label, "Copiar");
});

test("la página dice las palabras de antes: niveles, bits, copiada y el aviso de la última casilla", () =>
  with_page(async (page) => {
    // Written against the words of 32af4aa, one level at a time.
    assert_equal(page.text("strength_label"), "Muy fuerte");
    assert_equal(page.text("strength_bits"), "101 bits");
    page.slide("length_slider", "13");
    page.press("use_uppercase");
    page.press("use_lowercase");
    page.press("use_symbols");
    assert_equal(page.text("strength_label"), "Débil");
    assert_equal(page.text("strength_bits"), "39 bits");
    // Uppercase and numbers, without the confusing ones: 32 characters.
    page.press("use_uppercase");
    assert_equal(page.text("strength_label"), "Fuerte");
    assert_equal(page.text("strength_bits"), "65 bits");
    page.slide("length_slider", "8");
    assert_equal(page.text("strength_label"), "Aceptable");
    assert_equal(page.text("strength_bits"), "40 bits");
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), "Copiada");
    assert_equal(
      page.text("copy_status"),
      "Contraseña copiada al portapapeles.",
    );
    await wait(COPIED_MILLISECONDS + 400);
    assert_equal(page.text("copy_label"), "Copiar");
    assert_equal(page.text("copy_status"), "");
    // The last type cannot be switched off.
    page.press("use_numbers");
    page.press("use_uppercase");
    assert_equal(
      page.text("options_notice"),
      "Debe quedar al menos un tipo de caracteres.",
    );
  }));

for (const width of [320, 360, 390, 768, 1440]) {
  for (const scale of [100, 200]) {
    test(`aviso de copia fallida dentro de la tarjeta, entre los botones y la fortaleza, sin desplazamiento horizontal (${width} px, texto al ${scale} %)`, () =>
      with_page(
        async (page) => {
          page.set_text_scale(scale);
          page.block_clipboard();
          await page.click("copy_button");
          const where = `${width} px at ${scale}%:`;
          assert_true(is_seen(page, "copy_status"), `${where} seen`);
          const card = rect_of(".card");
          const notice = rect_of("#copy_status");
          const actions = rect_of(".result_actions");
          const strength = rect_of("#strength");
          assert_true(
            notice.left >= card.left - 0.5 && notice.right <= card.right + 0.5,
            `${where} notice [${notice.left}, ${notice.right}] outside card [${card.left}, ${card.right}]`,
          );
          assert_true(
            notice.top >= actions.bottom - 0.5,
            `${where} notice overlaps the buttons`,
          );
          assert_true(
            notice.bottom <= strength.top + 0.5,
            `${where} notice overlaps the strength bar`,
          );
          const root = frame_window().document.documentElement;
          assert_true(
            root.scrollWidth <= root.clientWidth,
            `${where} horizontal scroll: ${root.scrollWidth} > ${root.clientWidth}`,
          );
        },
        {},
        width,
      ));
  }
}

test("sin portapapeles en el navegador también se avisa a la vista y la contraseña queda seleccionada", () =>
  with_page(async (page) => {
    Object.defineProperty(frame_window().navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    const password = page.text("password_output");
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), "Copia a mano");
    assert_equal(page.text("copy_status"), FAILED_COPY_TEXT);
    assert_true(is_seen(page, "copy_status"), "seen without a clipboard");
    assert_equal(page.selection(), password);
  }));

test("un fallo poco después de una copia buena no lo oculta el temporizador de la copia buena", () =>
  with_page(async (page) => {
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), "Copiada");
    await wait(COPIED_MILLISECONDS / 2);
    page.block_clipboard();
    await page.click("copy_button");
    assert_true(is_seen(page, "copy_status"), "seen after the failure");
    // The first timer would have fired at 2 s counted from the good copy.
    await wait(COPIED_MILLISECONDS / 2 + 600);
    assert_true(is_seen(page, "copy_status"), "still seen after the old timer");
    assert_equal(page.text("copy_status"), FAILED_COPY_TEXT);
    assert_equal(page.text("copy_label"), "Copia a mano");
  }));

test("una longitud escrita que no vale no cambia nada, y el aviso de copia sigue ahí", () =>
  with_page(async (page) => {
    page.block_clipboard();
    await page.click("copy_button");
    page.type("length_input", "3");
    assert_true(
      is_seen(page, "copy_status"),
      "seen after a value that is ignored",
    );
    assert_equal(page.text("copy_label"), "Copia a mano");
    // The same field with a valid value is an action: the notice goes away.
    page.type("length_input", "20");
    assert_true(!is_seen(page, "copy_status"), "hidden after a valid length");
    assert_equal(page.text("copy_label"), "Copiar");
  }));

test("copiar con éxito, fallar y volver a generar deja el botón y el aviso como al inicio", () =>
  with_page(async (page) => {
    const icon = (page_window) =>
      page_window.document.querySelector("#copy_button i").className;
    const win = frame_window();
    const initial_icon = icon(win);
    page.block_clipboard();
    await page.click("copy_button");
    assert_equal(icon(win), "fa-regular fa-copy");
    await page.click("regenerate_button");
    assert_equal(page.text("copy_label"), "Copiar");
    assert_equal(page.text("copy_status"), "");
    assert_equal(icon(win), initial_icon);
    assert_equal(page.attribute("copy_status", "class"), "visually_hidden");
    assert_equal(page.attribute("copy_status", "role"), "status");
  }));

test("nada sale de la página al generar, cambiar opciones y copiar: ni fetch, ni XHR, ni beacon, ni WebSocket", () =>
  with_page(async (page) => {
    const win = frame_window();
    const calls = [];
    win.fetch = (...args) => {
      calls.push(`fetch ${args[0]}`);
      return Promise.reject(new Error("blocked by the test"));
    };
    win.XMLHttpRequest.prototype.open = function (method, url) {
      calls.push(`xhr ${method} ${url}`);
    };
    win.navigator.sendBeacon = (url) => {
      calls.push(`beacon ${url}`);
      return false;
    };
    win.WebSocket = function (url) {
      calls.push(`websocket ${url}`);
      throw new Error("blocked by the test");
    };
    win.Image = function () {
      calls.push("image");
    };
    for (let count = 0; count < 5; count += 1) page.press("regenerate_button");
    page.press("avoid_confusing");
    page.slide("length_slider", "30");
    await page.click("copy_button");
    page.block_clipboard();
    await page.click("copy_button");
    assert_deep_equal(calls, [], "calls to the network:");
    const password = page.text("password_output");
    assert_true(password.length === 30, "a password of 30 characters");
    // The only thing in localStorage is the options.
    assert_deep_equal(
      Object.keys(win.localStorage),
      [STORAGE_KEY],
      "localStorage keys:",
    );
    assert_true(
      !JSON.stringify(win.localStorage).includes(password),
      "the password is in localStorage",
    );
    assert_equal(win.sessionStorage.length, 0, "sessionStorage items:");
    assert_equal(win.document.cookie, "", "cookies:");
  }));
