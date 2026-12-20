// Tests written by Violeta for phase 9 (independent testing, 2026-12-20): the
// look of the page after the values of css/styles.css moved to :root (H-4).
// They cover what the tests of the phase left unwatched:
//
// - Criterion 2, as a test that stays: the computed value of about a hundred
//   properties of the real page, at three viewports, is the one the page had
//   before phase 9. The expected values are written here, measured on the page
//   of commit 09d628b (the last one before the phase) with the same method:
//   getComputedStyle on the real page. styles.test.js checks that no value is
//   written by hand; these cases check that the values behind the properties
//   are the right ones.
// - The notice (options and failed copy) and the five levels of the strength
//   bar, which only exist after an action.
// - The particles: with the real style sheet applied, the scene receives
//   #2dd4bf, the color that js/animations.js used to write as 0x2dd4bf.
// - The comment of show_copy_result (criterion 4).
//
// What they cannot check: pixels (that was done with screenshots, see
// docs/pruebas/), the states with the pointer over, pressed or focused, nor the
// reduced-motion media query, which the browser of the suite may or may not
// have on. The values were taken with the viewport of the iframe of the suite.
import { assert_equal, assert_true, test } from "./test_runner.js";

const LOAD_TIMEOUT_MS = 15000;
const ACCENT_BEFORE_PHASE_9 = "#2dd4bf";
const ACCENT_PROPERTY = "--color_accent";
let module_copies = 0;

// "selector | property" -> expected computed value, one block per viewport
// (width x height of the iframe). 900 x 700 is the iframe of the
// suite (short screen), 360 x 700 a phone and 900 x 900 a tall screen, which
// leaves the max-height: 880px media query out.
const EXPECTED = {
  "900x700": {
    "html | --color_accent": "#2dd4bf",
    "body | line-height": "24px",
    "body | background-image":
      "radial-gradient(circle at 20% 10%, rgb(20, 48, 58), rgba(0, 0, 0, 0) 45%), none",
    "body | background-color": "rgb(15, 23, 32)",
    "body | color": "rgb(232, 238, 244)",
    "#scene_canvas | position": "fixed",
    "#scene_canvas | z-index": "0",
    ".skip_link | top": "-100px",
    ".skip_link | left": "16px",
    ".skip_link | padding": "10px 16px",
    ".skip_link | border-radius": "10px",
    ".skip_link | z-index": "20",
    ".skip_link | background-color": "rgb(45, 212, 191)",
    ".skip_link | color": "rgb(4, 32, 28)",
    ".page | padding": "12px 16px",
    ".page | z-index": "1",
    ".card | max-width": "480px",
    ".card | padding": "16px 20px 14px",
    ".card | border-top-width": "1px",
    ".card | border-top-color": "rgb(38, 52, 67)",
    ".card | border-radius": "16px",
    ".card | box-shadow": "rgba(0, 0, 0, 0.35) 0px 20px 50px 0px",
    ".card | background-color": "rgb(23, 33, 44)",
    ".card_header | margin-bottom": "12px",
    ".page_title | font-size": "27.2px",
    ".page_title | line-height": "34px",
    ".page_title .fa-lock | margin-right": "6px",
    ".page_title .fa-lock | color": "rgb(45, 212, 191)",
    ".page_subtitle | margin-top": "4px",
    ".page_subtitle | font-size": "15.2px",
    ".page_subtitle | color": "rgb(159, 176, 192)",
    ".result | margin-bottom": "14px",
    ".password_output | min-height": "76.8px",
    ".password_output | padding": "14px 16px",
    ".password_output | font-size": "24px",
    ".password_output | line-height": "36px",
    ".password_output | letter-spacing": "0.96px",
    ".password_output | border-top-width": "1px",
    ".password_output | border-top-color": "rgb(106, 128, 148)",
    ".password_output | border-radius": "12px",
    ".password_output | background-color": "rgb(15, 23, 32)",
    ".char_digit | color": "rgb(125, 211, 252)",
    ".char_symbol | color": "rgb(251, 191, 119)",
    ".result_actions | gap": "10px",
    ".result_actions | margin-top": "12px",
    "#copy_button | flex-basis": "130px",
    "#copy_button | min-height": "48px",
    "#copy_button | gap": "8px",
    "#copy_button | padding": "10px 16px",
    "#copy_button | font-weight": "600",
    "#copy_button | border-top-width": "1px",
    "#copy_button | border-radius": "12px",
    "#copy_button | background-color": "rgb(45, 212, 191)",
    "#copy_button | color": "rgb(4, 32, 28)",
    "#regenerate_button | border-top-color": "rgb(106, 128, 148)",
    "#regenerate_button | background-color": "rgba(0, 0, 0, 0)",
    "#regenerate_button | border-radius": "12px",
    "#regenerate_button | color": "rgb(232, 238, 244)",
    ".strength | margin-top": "16px",
    ".strength_bar | column-gap": "6px",
    ".strength_bar span | height": "8px",
    ".strength_bar span | border-radius": "4px",
    ".strength_bar span | background-color": "rgb(45, 212, 191)",
    ".strength_text | font-size": "14.4px",
    ".strength_text | margin-top": "8px",
    ".strength_text | column-gap": "12px",
    ".strength_label | font-weight": "700",
    ".strength_label | color": "rgb(45, 212, 191)",
    ".options | padding-top": "12px",
    ".options | border-top-width": "1px",
    ".options | border-top-color": "rgb(38, 52, 67)",
    ".length_group | margin-bottom": "8px",
    ".length_header | margin-bottom": "6px",
    ".length_header | column-gap": "12px",
    "label[for=length_slider] | font-size": "15.2px",
    "label[for=length_slider] | font-weight": "600",
    ".length_input | width": "84px",
    ".length_input | min-height": "44px",
    ".length_input | padding": "6px 10px",
    ".length_input | font-size": "16px",
    ".length_input | border-top-width": "1px",
    ".length_input | border-radius": "10px",
    ".length_input | background-color": "rgb(15, 23, 32)",
    ".length_input | color": "rgb(232, 238, 244)",
    ".length_slider | min-height": "44px",
    ".length_slider | accent-color": "rgb(45, 212, 191)",
    ".types | margin-bottom": "4px",
    ".types legend | margin-bottom": "4px",
    ".types legend | font-size": "15.2px",
    ".types legend | font-weight": "600",
    ".option | gap": "12px",
    ".option | min-height": "44px",
    ".option | font-weight": "400",
    ".option input | width": "22px",
    ".option input | height": "22px",
    ".option input | flex-basis": "22px",
    ".option input | accent-color": "rgb(45, 212, 191)",
    ".option_text | column-gap": "10px",
    ".option_example | font-size": "13.6px",
    ".option_example | color": "rgb(159, 176, 192)",
    ".option_apart | margin-top": "8px",
    ".option_apart | padding-top": "8px",
    ".option_apart | border-top-style": "dashed",
    ".option_apart | border-top-width": "1px",
    ".privacy_note | margin-top": "10px",
    ".privacy_note | font-size": "13.6px",
    ".privacy_note | color": "rgb(159, 176, 192)",
    ".privacy_note .fa-shield-halved | margin-right": "4px",
    ".privacy_note .fa-shield-halved | color": "rgb(45, 212, 191)",
    ".copyright | margin-top": "12px",
    ".copyright | font-size": "12.8px",
    ".copyright | line-height": "17.92px",
    ".copyright | color": "rgb(159, 176, 192)",
  },
  "360x700": {
    "html | --color_accent": "#2dd4bf",
    "body | line-height": "24px",
    "body | background-image":
      "radial-gradient(circle at 20% 10%, rgb(20, 48, 58), rgba(0, 0, 0, 0) 45%), none",
    "body | background-color": "rgb(15, 23, 32)",
    "body | color": "rgb(232, 238, 244)",
    "#scene_canvas | position": "fixed",
    "#scene_canvas | z-index": "0",
    ".skip_link | top": "-100px",
    ".skip_link | left": "16px",
    ".skip_link | padding": "10px 16px",
    ".skip_link | border-radius": "10px",
    ".skip_link | z-index": "20",
    ".skip_link | background-color": "rgb(45, 212, 191)",
    ".skip_link | color": "rgb(4, 32, 28)",
    ".page | padding": "12px 16px",
    ".page | z-index": "1",
    ".card | max-width": "480px",
    ".card | padding": "16px 20px 14px",
    ".card | border-top-width": "1px",
    ".card | border-top-color": "rgb(38, 52, 67)",
    ".card | border-radius": "16px",
    ".card | box-shadow": "rgba(0, 0, 0, 0.35) 0px 20px 50px 0px",
    ".card | background-color": "rgb(23, 33, 44)",
    ".card_header | margin-bottom": "12px",
    ".page_title | font-size": "18.72px",
    ".page_title | line-height": "23.4px",
    ".page_title .fa-lock | margin-right": "6px",
    ".page_title .fa-lock | color": "rgb(45, 212, 191)",
    ".page_subtitle | margin-top": "4px",
    ".page_subtitle | font-size": "15.2px",
    ".page_subtitle | color": "rgb(159, 176, 192)",
    ".result | margin-bottom": "14px",
    ".password_output | min-height": "62.208px",
    ".password_output | padding": "14px 16px",
    ".password_output | font-size": "19.44px",
    ".password_output | line-height": "29.16px",
    ".password_output | letter-spacing": "0.7776px",
    ".password_output | border-top-width": "1px",
    ".password_output | border-top-color": "rgb(106, 128, 148)",
    ".password_output | border-radius": "12px",
    ".password_output | background-color": "rgb(15, 23, 32)",
    ".char_digit | color": "rgb(125, 211, 252)",
    ".char_symbol | color": "rgb(251, 191, 119)",
    ".result_actions | gap": "10px",
    ".result_actions | margin-top": "12px",
    "#copy_button | flex-basis": "130px",
    "#copy_button | min-height": "48px",
    "#copy_button | gap": "8px",
    "#copy_button | padding": "10px 16px",
    "#copy_button | font-weight": "600",
    "#copy_button | border-top-width": "1px",
    "#copy_button | border-radius": "12px",
    "#copy_button | background-color": "rgb(45, 212, 191)",
    "#copy_button | color": "rgb(4, 32, 28)",
    "#regenerate_button | border-top-color": "rgb(106, 128, 148)",
    "#regenerate_button | background-color": "rgba(0, 0, 0, 0)",
    "#regenerate_button | border-radius": "12px",
    "#regenerate_button | color": "rgb(232, 238, 244)",
    ".strength | margin-top": "16px",
    ".strength_bar | column-gap": "6px",
    ".strength_bar span | height": "8px",
    ".strength_bar span | border-radius": "4px",
    ".strength_bar span | background-color": "rgb(45, 212, 191)",
    ".strength_text | font-size": "14.4px",
    ".strength_text | margin-top": "8px",
    ".strength_text | column-gap": "12px",
    ".strength_label | font-weight": "700",
    ".strength_label | color": "rgb(45, 212, 191)",
    ".options | padding-top": "12px",
    ".options | border-top-width": "1px",
    ".options | border-top-color": "rgb(38, 52, 67)",
    ".length_group | margin-bottom": "8px",
    ".length_header | margin-bottom": "6px",
    ".length_header | column-gap": "12px",
    "label[for=length_slider] | font-size": "15.2px",
    "label[for=length_slider] | font-weight": "600",
    ".length_input | width": "84px",
    ".length_input | min-height": "44px",
    ".length_input | padding": "6px 10px",
    ".length_input | font-size": "16px",
    ".length_input | border-top-width": "1px",
    ".length_input | border-radius": "10px",
    ".length_input | background-color": "rgb(15, 23, 32)",
    ".length_input | color": "rgb(232, 238, 244)",
    ".length_slider | min-height": "44px",
    ".length_slider | accent-color": "rgb(45, 212, 191)",
    ".types | margin-bottom": "4px",
    ".types legend | margin-bottom": "4px",
    ".types legend | font-size": "15.2px",
    ".types legend | font-weight": "600",
    ".option | gap": "12px",
    ".option | min-height": "44px",
    ".option | font-weight": "400",
    ".option input | width": "22px",
    ".option input | height": "22px",
    ".option input | flex-basis": "22px",
    ".option input | accent-color": "rgb(45, 212, 191)",
    ".option_text | column-gap": "10px",
    ".option_example | font-size": "13.6px",
    ".option_example | color": "rgb(159, 176, 192)",
    ".option_apart | margin-top": "8px",
    ".option_apart | padding-top": "8px",
    ".option_apart | border-top-style": "dashed",
    ".option_apart | border-top-width": "1px",
    ".privacy_note | margin-top": "10px",
    ".privacy_note | font-size": "13.6px",
    ".privacy_note | color": "rgb(159, 176, 192)",
    ".privacy_note .fa-shield-halved | margin-right": "4px",
    ".privacy_note .fa-shield-halved | color": "rgb(45, 212, 191)",
    ".copyright | margin-top": "12px",
    ".copyright | font-size": "12.8px",
    ".copyright | line-height": "17.92px",
    ".copyright | color": "rgb(159, 176, 192)",
  },
  "900x900": {
    "html | --color_accent": "#2dd4bf",
    "body | line-height": "24px",
    "body | background-image":
      "radial-gradient(circle at 20% 10%, rgb(20, 48, 58), rgba(0, 0, 0, 0) 45%), none",
    "body | background-color": "rgb(15, 23, 32)",
    "body | color": "rgb(232, 238, 244)",
    "#scene_canvas | position": "fixed",
    "#scene_canvas | z-index": "0",
    ".skip_link | top": "-100px",
    ".skip_link | left": "16px",
    ".skip_link | padding": "10px 16px",
    ".skip_link | border-radius": "10px",
    ".skip_link | z-index": "20",
    ".skip_link | background-color": "rgb(45, 212, 191)",
    ".skip_link | color": "rgb(4, 32, 28)",
    ".page | padding": "24px 16px",
    ".page | z-index": "1",
    ".card | max-width": "480px",
    ".card | padding": "24px 20px 20px",
    ".card | border-top-width": "1px",
    ".card | border-top-color": "rgb(38, 52, 67)",
    ".card | border-radius": "16px",
    ".card | box-shadow": "rgba(0, 0, 0, 0.35) 0px 20px 50px 0px",
    ".card | background-color": "rgb(23, 33, 44)",
    ".card_header | margin-bottom": "20px",
    ".page_title | font-size": "27.2px",
    ".page_title | line-height": "34px",
    ".page_title .fa-lock | margin-right": "6px",
    ".page_title .fa-lock | color": "rgb(45, 212, 191)",
    ".page_subtitle | margin-top": "4px",
    ".page_subtitle | font-size": "15.2px",
    ".page_subtitle | color": "rgb(159, 176, 192)",
    ".result | margin-bottom": "22px",
    ".password_output | min-height": "76.8px",
    ".password_output | padding": "14px 16px",
    ".password_output | font-size": "24px",
    ".password_output | line-height": "36px",
    ".password_output | letter-spacing": "0.96px",
    ".password_output | border-top-width": "1px",
    ".password_output | border-top-color": "rgb(106, 128, 148)",
    ".password_output | border-radius": "12px",
    ".password_output | background-color": "rgb(15, 23, 32)",
    ".char_digit | color": "rgb(125, 211, 252)",
    ".char_symbol | color": "rgb(251, 191, 119)",
    ".result_actions | gap": "10px",
    ".result_actions | margin-top": "12px",
    "#copy_button | flex-basis": "130px",
    "#copy_button | min-height": "48px",
    "#copy_button | gap": "8px",
    "#copy_button | padding": "10px 16px",
    "#copy_button | font-weight": "600",
    "#copy_button | border-top-width": "1px",
    "#copy_button | border-radius": "12px",
    "#copy_button | background-color": "rgb(45, 212, 191)",
    "#copy_button | color": "rgb(4, 32, 28)",
    "#regenerate_button | border-top-color": "rgb(106, 128, 148)",
    "#regenerate_button | background-color": "rgba(0, 0, 0, 0)",
    "#regenerate_button | border-radius": "12px",
    "#regenerate_button | color": "rgb(232, 238, 244)",
    ".strength | margin-top": "16px",
    ".strength_bar | column-gap": "6px",
    ".strength_bar span | height": "8px",
    ".strength_bar span | border-radius": "4px",
    ".strength_bar span | background-color": "rgb(45, 212, 191)",
    ".strength_text | font-size": "14.4px",
    ".strength_text | margin-top": "8px",
    ".strength_text | column-gap": "12px",
    ".strength_label | font-weight": "700",
    ".strength_label | color": "rgb(45, 212, 191)",
    ".options | padding-top": "20px",
    ".options | border-top-width": "1px",
    ".options | border-top-color": "rgb(38, 52, 67)",
    ".length_group | margin-bottom": "18px",
    ".length_header | margin-bottom": "6px",
    ".length_header | column-gap": "12px",
    "label[for=length_slider] | font-size": "15.2px",
    "label[for=length_slider] | font-weight": "600",
    ".length_input | width": "84px",
    ".length_input | min-height": "44px",
    ".length_input | padding": "6px 10px",
    ".length_input | font-size": "16px",
    ".length_input | border-top-width": "1px",
    ".length_input | border-radius": "10px",
    ".length_input | background-color": "rgb(15, 23, 32)",
    ".length_input | color": "rgb(232, 238, 244)",
    ".length_slider | min-height": "44px",
    ".length_slider | accent-color": "rgb(45, 212, 191)",
    ".types | margin-bottom": "4px",
    ".types legend | margin-bottom": "4px",
    ".types legend | font-size": "15.2px",
    ".types legend | font-weight": "600",
    ".option | gap": "12px",
    ".option | min-height": "48px",
    ".option | font-weight": "400",
    ".option input | width": "22px",
    ".option input | height": "22px",
    ".option input | flex-basis": "22px",
    ".option input | accent-color": "rgb(45, 212, 191)",
    ".option_text | column-gap": "10px",
    ".option_example | font-size": "13.6px",
    ".option_example | color": "rgb(159, 176, 192)",
    ".option_apart | margin-top": "8px",
    ".option_apart | padding-top": "8px",
    ".option_apart | border-top-style": "dashed",
    ".option_apart | border-top-width": "1px",
    ".privacy_note | margin-top": "18px",
    ".privacy_note | font-size": "13.6px",
    ".privacy_note | color": "rgb(159, 176, 192)",
    ".privacy_note .fa-shield-halved | margin-right": "4px",
    ".privacy_note .fa-shield-halved | color": "rgb(45, 212, 191)",
    ".copyright | margin-top": "12px",
    ".copyright | font-size": "12.8px",
    ".copyright | line-height": "17.92px",
    ".copyright | color": "rgb(159, 176, 192)",
  },
};

function wait_for_load(frame) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`the page did not load in ${LOAD_TIMEOUT_MS} ms`)),
      LOAD_TIMEOUT_MS,
    );
    frame.addEventListener("load", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

// Like page_driver.js, but with the size of the iframe as a parameter, and what
// localStorage held before is put back at the end.
async function with_sized_page(width, height, body) {
  const saved = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    saved.push([key, localStorage.getItem(key)]);
  }
  localStorage.clear();
  const frame = document.createElement("iframe");
  frame.title = "page under test";
  frame.width = String(width);
  frame.height = String(height);
  frame.style.position = "absolute";
  frame.style.left = "-10000px";
  try {
    const loaded = wait_for_load(frame);
    frame.src = "../index.html";
    document.body.append(frame);
    await loaded;
    await body(frame.contentWindow, frame.contentDocument);
  } finally {
    frame.remove();
    localStorage.clear();
    for (const [key, value] of saved) localStorage.setItem(key, value);
  }
}

function read_property(win, doc, selector, property) {
  const element = doc.querySelector(selector);
  if (!element) return "NO ELEMENT";
  const style = win.getComputedStyle(element);
  return style.getPropertyValue(property).trim();
}

function check_viewport(width, height) {
  const expected = EXPECTED[`${width}x${height}`];
  return with_sized_page(width, height, (win, doc) => {
    const mismatches = [];
    for (const [key, wanted] of Object.entries(expected)) {
      const [selector, property] = key.split(" | ");
      const found = read_property(win, doc, selector, property);
      if (found !== wanted) {
        mismatches.push(`${key}: expected "${wanted}", found "${found}"`);
      }
    }
    assert_true(Object.keys(expected).length > 100, "the table is too short");
    assert_equal(mismatches.join("\n"), "", "values that changed:");
  });
}

test("la página real conserva las medidas y colores de antes de la fase 9 en un iframe de 900 × 700", () =>
  check_viewport(900, 700));

test("la página real conserva las medidas y colores de antes de la fase 9 en un iframe de 360 × 700", () =>
  check_viewport(360, 700));

test("la página real conserva las medidas y colores de antes de la fase 9 en un iframe de 900 × 900", () =>
  check_viewport(900, 900));

// The look of the notice. The failed copy uses the same class.
const NOTICE_LOOK = [
  ["margin-top", "10px"],
  ["padding", "10px 14px"],
  ["font-size", "14.4px"],
  ["font-weight", "600"],
  ["color", "rgb(251, 191, 119)"],
  ["background-color", "rgba(251, 191, 119, 0.1)"],
  ["border-left-width", "4px"],
  ["border-left-style", "solid"],
  ["border-left-color", "rgb(251, 191, 119)"],
  ["border-top-left-radius", "8px"],
];

function notice_mismatches(win, doc, selector) {
  return NOTICE_LOOK.map(([property, wanted]) => {
    const found = read_property(win, doc, selector, property);
    return found === wanted
      ? ""
      : `${selector} ${property}: expected "${wanted}", found "${found}"`;
  }).filter((line) => line !== "");
}

test("el aviso de las opciones y el de la copia fallida conservan el estilo de antes", () =>
  with_sized_page(900, 700, async (win, doc) => {
    // Switching off the four types: the last one cannot go, and the notice shows.
    for (
      const id of [
        "use_uppercase",
        "use_lowercase",
        "use_numbers",
        "use_symbols",
      ]
    ) {
      doc.getElementById(id).click();
    }
    assert_true(
      !doc.getElementById("options_notice").hidden,
      "the notice of the options is not shown",
    );
    assert_equal(
      notice_mismatches(win, doc, "#options_notice").join("\n"),
      "",
      "options notice:",
    );
    // A failed copy: the clipboard of the frame refuses.
    Object.defineProperty(win.navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("blocked")) },
    });
    doc.getElementById("copy_button").click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert_equal(
      doc.getElementById("copy_status").className,
      "notice",
      "class of #copy_status after a failed copy:",
    );
    assert_equal(
      notice_mismatches(win, doc, "#copy_status").join("\n"),
      "",
      "copy notice:",
    );
  }));

// Level -> color of the label and of the filled segments, from the page before
// the phase (the empty segments are --color_strength_empty).
const EMPTY_SEGMENT = "rgb(43, 58, 74)";
const MUTED_TEXT = "rgb(159, 176, 192)";
const LEVEL_COLORS = {
  1: "rgb(248, 113, 113)",
  2: "rgb(251, 191, 36)",
  3: "rgb(74, 222, 128)",
  4: "rgb(45, 212, 191)",
};

test("los cinco niveles de fortaleza pintan la etiqueta y los segmentos como antes de la fase 9", () =>
  with_sized_page(900, 700, (win, doc) => {
    const strength = doc.getElementById("strength");
    const problems = [];
    for (let level = 0; level <= 4; level += 1) {
      strength.dataset.level = String(level);
      const label = read_property(win, doc, "#strength_label", "color");
      const label_expected = level === 0 ? MUTED_TEXT : LEVEL_COLORS[level];
      if (label !== label_expected) {
        problems.push(
          `level ${level} label: expected ${label_expected}, found ${label}`,
        );
      }
      const segments = [...doc.querySelectorAll(".strength_bar span")].map((
        segment,
      ) => win.getComputedStyle(segment).backgroundColor);
      segments.forEach((found, index) => {
        const filled = index < level;
        const wanted = filled ? LEVEL_COLORS[level] : EMPTY_SEGMENT;
        if (found !== wanted) {
          problems.push(
            `level ${level} segment ${
              index + 1
            }: expected ${wanted}, found ${found}`,
          );
        }
      });
      assert_equal(segments.length, 4, "segments of the bar:");
    }
    assert_equal(problems.join("\n"), "", "strength colors that changed:");
  }));

// The states that the table cannot reach (pointer over, pressed, focused) and
// the transitions are written in :root as properties. Their values are read
// through a scratch element, which resolves them like a rule would.
test("el foco, la escala al pulsar y las duraciones conservan el valor de antes de la fase 9", () =>
  with_sized_page(900, 700, (win, doc) => {
    const root_style = win.getComputedStyle(doc.documentElement);
    const raw = (name) => root_style.getPropertyValue(name).trim();
    assert_equal(raw("--duration_press"), "0.1s", "--duration_press:");
    assert_equal(raw("--duration_hover"), "0.2s", "--duration_hover:");
    assert_equal(raw("--duration_strength"), "0.25s", "--duration_strength:");
    assert_equal(raw("--scale_pressed"), "0.98", "--scale_pressed:");
    const probe = doc.createElement("div");
    probe.style.outline = "var(--focus_outline_width) solid var(--color_focus)";
    probe.style.outlineOffset = "var(--focus_outline_offset)";
    probe.style.transform = "scale(var(--scale_pressed))";
    probe.style.transitionDuration =
      "var(--duration_press), var(--duration_hover), var(--duration_strength)";
    doc.body.append(probe);
    const style = win.getComputedStyle(probe);
    const found = {
      outline_width: style.outlineWidth,
      outline_style: style.outlineStyle,
      outline_color: style.outlineColor,
      outline_offset: style.outlineOffset,
      transform: style.transform,
      durations: style.transitionDuration,
    };
    probe.remove();
    assert_equal(
      JSON.stringify(found),
      JSON.stringify({
        outline_width: "3px",
        outline_style: "solid",
        outline_color: "rgb(255, 176, 32)",
        outline_offset: "2px",
        transform: "matrix(0.98, 0, 0, 0.98, 0, 0)",
        durations: "0.1s, 0.2s, 0.25s",
      }),
      "focus ring, pressed scale and durations:",
    );
  }));

// A stand-in for Three.js with just what build_scene calls; it records the
// color each Color and each PointsMaterial is created with.
function make_recording_library() {
  const record = { colors: [], material_colors: [] };
  const color_stub = {
    copy() {
      return this;
    },
    lerp() {
      return this;
    },
  };
  const library = {
    WebGLRenderer: class {
      setClearColor() {}
      setPixelRatio() {}
      setSize() {}
      render() {}
    },
    Scene: class {
      add() {}
    },
    PerspectiveCamera: class {
      position = {};
      updateProjectionMatrix() {}
    },
    BufferAttribute: class {
      setUsage() {}
    },
    DynamicDrawUsage: 0,
    BufferGeometry: class {
      setAttribute() {}
    },
    Color: class {
      constructor(value) {
        record.colors.push(value);
      }
      copy() {
        return this;
      }
      lerp() {
        return this;
      }
    },
    CanvasTexture: class {},
    SRGBColorSpace: "srgb",
    PointsMaterial: class {
      color = color_stub;
      constructor(options) {
        record.material_colors.push(options.color);
      }
    },
    AdditiveBlending: 2,
    Points: class {
      scale = { set() {} };
    },
    Group: class {
      rotation = {};
      scale = { setScalar() {} };
      add() {}
    },
  };
  return { record, load_library: () => Promise.resolve(library) };
}

test("con la hoja de estilos real aplicada, la escena recibe #2dd4bf, el color que js/animations.js escribía antes", async () => {
  const response = await fetch("../css/styles.css", { cache: "no-store" });
  assert_true(response.ok, `css/styles.css answered ${response.status}`);
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(await response.text());
  const original_sheets = document.adoptedStyleSheets;
  const original_media = globalThis.matchMedia;
  // Reduced motion on, so building the scene leaves no animation loop running.
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  document.adoptedStyleSheets = [...original_sheets, sheet];
  try {
    const read_from_page = globalThis.getComputedStyle(document.documentElement)
      .getPropertyValue(ACCENT_PROPERTY).trim();
    assert_equal(read_from_page, ACCENT_BEFORE_PHASE_9, "accent of the sheet:");
    module_copies += 1;
    const { start_scene } = await import(
      `../js/animations.js?violeta_phase9=${module_copies}`
    );
    const { record, load_library } = make_recording_library();
    await start_scene(document.createElement("canvas"), {
      is_webgl_available: () => true,
      load_library,
    });
    assert_equal(record.colors[0], ACCENT_BEFORE_PHASE_9, "base color:");
    assert_equal(
      record.material_colors.join(","),
      ACCENT_BEFORE_PHASE_9,
      "material colors:",
    );
  } finally {
    document.adoptedStyleSheets = original_sheets;
    globalThis.matchMedia = original_media;
  }
});

test("el comentario de show_copy_result dice que el aviso lo quita una acción o una copia que sale bien", async () => {
  const response = await fetch("../js/main.js", { cache: "no-store" });
  assert_true(response.ok, `js/main.js answered ${response.status}`);
  const source = await response.text();
  const start = source.indexOf("function show_copy_result(");
  assert_true(start > 0, "show_copy_result not found");
  const body = source.slice(start, source.indexOf("\n}\n", start));
  const comment = body.split("\n").filter((line) =>
    line.trim().startsWith("//")
  )
    .map((line) => line.trim().replace(/^\/\/ ?/, "")).join(" ");
  assert_true(
    comment.includes(
      "A failure stays until an action clears it: generating, changing an " +
        "option or a copy that succeeds. Another failed copy leaves it in " +
        "place.",
    ),
    `the comment says: ${comment}`,
  );
  assert_true(
    !comment.includes("copy again"),
    'the comment still says "copy again"',
  );
});

test("tests/index.html lista styles.test.js y este archivo: uno fuera de la lista no corre y nada lo avisa", async () => {
  const response = await fetch("./index.html", { cache: "no-store" });
  assert_true(response.ok, `tests/index.html answered ${response.status}`);
  const html = await response.text();
  for (const name of ["./styles.test.js", "./violeta_phase9.test.js"]) {
    assert_equal(
      html.split(`"${name}"`).length - 1,
      1,
      `times ${name} is in TEST_FILES:`,
    );
  }
});
