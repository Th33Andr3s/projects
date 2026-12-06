// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// the tabs, the four kinds of QR, the six kinds of barcode, the warnings, the
// downloads, copy, print and "Varios a la vez".
//
// A QR on screen is read back with the independent reader (qr_reader.js), so
// the test checks the text a phone would read, not only that something was
// drawn. The check digits and the file names were worked out by hand.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";
import { matrix_from_svg, read_qr, rects_from_svg } from "./qr_reader.js";
import { encode_barcode } from "../js/barcode_encoder.js";
import { build_barcode_drawing } from "../js/code_renderer.js";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const TYPING_MS = 150;
const BATCH_MS = 300;
const ANNOUNCE_MS = 900;
const COPIED_MS = 2000;
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;

// The SVG on screen, as text.
function shown_svg(page) {
  return page.element("code_holder").querySelector("svg").outerHTML;
}

// What a phone reads from the QR on screen.
function shown_qr(page) {
  return read_qr(matrix_from_svg(shown_svg(page)));
}

// The text of the QR in one of the cells of "Varios a la vez".
function cell_qr(page, kind, index) {
  const svg = page.doc.querySelectorAll(`#batch_grid_${kind} li`)[index]
    .querySelector("svg").outerHTML;
  return read_qr(matrix_from_svg(svg));
}

function lines_text(count, make_line) {
  return Array.from({ length: count }, (_, index) => make_line(index)).join(
    "\n",
  );
}

// Runs at once the last timer the page asked for with that delay.
function run_timer(page, milliseconds) {
  const found = page.timers.filter((timer) =>
    timer.milliseconds === milliseconds
  );
  assert_true(
    found.length > 0,
    `the page asked for no ${milliseconds} ms timer`,
  );
  found[found.length - 1].run();
}

function big_endian(bytes, offset) {
  return new DataView(bytes.buffer, bytes.byteOffset).getUint32(offset);
}

function buttons_enabled(page) {
  return [
    "download_svg_button",
    "download_png_button",
    "copy_button",
    "print_button",
  ]
    .map((id) => !page.is_disabled(id));
}

async function wait_for_batch(page, kind, text) {
  await page.wait_for(
    () => page.text(`batch_count_${kind}`) === text,
    `the count "${text}" of the ${kind} batch`,
  );
}

// ---------------------------------------------------------------------------
// Start and tabs
// ---------------------------------------------------------------------------

test("al abrir: pestaña QR, ejemplo atenuado, sin código y sin botones", async () => {
  await with_page((page) => {
    assert_equal(page.attribute("tab_qr", "aria-selected"), "true");
    assert_equal(page.attribute("tab_barcode", "aria-selected"), "false");
    assert_true(page.is_checked("qr_type_text"));
    assert_equal(page.text("qr_counter"), "0 caracteres");
    assert_true(page.is_hidden("code_holder"));
    assert_true(!page.is_hidden("code_placeholder"));
    assert_true(page.is_hidden("result_detail"));
    assert_true(page.is_hidden("form_warning"));
    assert_deep_equal(buttons_enabled(page), [false, false, false, false]);
    assert_equal(page.value("qr_level"), "M");
    assert_equal(page.value("qr_size"), "512");
  });
});

test("el código de ejemplo de la pantalla vacía es un QR que se lee de verdad", async () => {
  await with_page((page) => {
    const svg =
      page.element("placeholder_drawing").querySelector("svg").outerHTML;
    const read = read_qr(matrix_from_svg(svg));
    assert_equal(read.text, "Escribe algo para generar tu código");
    assert_equal(read.level, "M");
    assert_equal(page.element("placeholder_drawing").dataset.kind, "qr");
  });
});

test("pasar a la pestaña Barras cambia los paneles, el lote y el ejemplo", async () => {
  await with_page(async (page) => {
    await page.click("tab_barcode");
    assert_equal(page.attribute("tab_barcode", "aria-selected"), "true");
    assert_equal(page.attribute("tab_qr", "aria-selected"), "false");
    assert_equal(page.element("tab_barcode").tabIndex, 0);
    assert_equal(page.element("tab_qr").tabIndex, -1);
    assert_true(page.is_hidden("panel_qr"));
    assert_true(!page.is_hidden("panel_barcode"));
    assert_true(page.is_hidden("batch_qr"));
    assert_true(!page.is_hidden("batch_barcode"));
    assert_equal(page.element("placeholder_drawing").dataset.kind, "barcode");
    assert_true(page.is_hidden("code_holder"));
  });
});

test("las flechas, Inicio y Fin cambian de pestaña y mueven el foco", async () => {
  await with_page(async (page) => {
    await page.press_key("tab_qr", "ArrowRight");
    assert_equal(page.attribute("tab_barcode", "aria-selected"), "true");
    assert_equal(page.focused_id(), "tab_barcode");
    await page.press_key("tab_barcode", "ArrowRight");
    assert_equal(page.attribute("tab_qr", "aria-selected"), "true");
    assert_equal(page.focused_id(), "tab_qr");
    await page.press_key("tab_qr", "ArrowLeft");
    assert_equal(page.attribute("tab_barcode", "aria-selected"), "true");
    await page.press_key("tab_barcode", "Home");
    assert_equal(page.attribute("tab_qr", "aria-selected"), "true");
    await page.press_key("tab_qr", "End");
    assert_equal(page.attribute("tab_barcode", "aria-selected"), "true");
    await page.press_key("tab_barcode", "a");
    assert_equal(page.attribute("tab_barcode", "aria-selected"), "true");
  });
});

// ---------------------------------------------------------------------------
// QR of free text
// ---------------------------------------------------------------------------

test("un texto libre da un QR que se lee igual, con su contador y su detalle", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    const read = shown_qr(page);
    assert_equal(read.text, "HELLO WORLD");
    assert_equal(read.level, "M");
    assert_equal(read.version, 1);
    assert_equal(page.text("qr_counter"), "11 caracteres · versión 1-M");
    assert_equal(
      page.text("result_detail"),
      "QR · 11 bytes · versión 1 · corrección M",
    );
    assert_true(!page.is_hidden("code_holder"));
    assert_true(page.is_hidden("code_placeholder"));
    assert_deep_equal(buttons_enabled(page), [true, true, true, true]);
    assert_equal(page.element("code_holder").dataset.kind, "qr");
  });
});

test("el contador dice 1 carácter en singular y cuenta letras, no bytes", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "A");
    assert_equal(page.text("qr_counter"), "1 carácter · versión 1-M");
    await page.type("qr_text", "Año");
    assert_equal(page.text("qr_counter"), "3 caracteres · versión 1-M");
    assert_equal(
      page.text("result_detail"),
      "QR · 4 bytes · versión 1 · corrección M",
    );
    assert_equal(shown_qr(page).text, "Año");
  });
});

test("los espacios de los extremos no se codifican", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "   hola   ");
    assert_equal(shown_qr(page).text, "hola");
  });
});

test("cambiar la corrección o el tamaño redibuja al instante", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    await page.choose("qr_level", "H");
    const read = shown_qr(page);
    assert_equal(read.level, "H");
    assert_equal(read.text, "HELLO WORLD");
    // 1-H holds 10 letters or digits in this mode; 11 need version 2.
    assert_equal(read.version, 2);
    assert_equal(page.text("qr_counter"), "11 caracteres · versión 2-H");
    assert_equal(
      page.text("result_detail"),
      "QR · 11 bytes · versión 2 · corrección H",
    );
  });
});

test("borrar el texto vuelve al ejemplo y apaga los botones", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "hola");
    assert_deep_equal(buttons_enabled(page), [true, true, true, true]);
    await page.type("qr_text", "");
    assert_true(page.is_hidden("code_holder"));
    assert_true(!page.is_hidden("code_placeholder"));
    assert_true(page.is_hidden("result_detail"));
    assert_true(page.is_hidden("form_warning"));
    assert_deep_equal(buttons_enabled(page), [false, false, false, false]);
    assert_equal(page.text("qr_counter"), "0 caracteres");
  });
});

test("el aviso para lectores de pantalla llega pasado un momento", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    assert_equal(page.text("live_status"), "");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === TYPING_MS),
      "the page waits 150 ms after typing",
    );
    run_timer(page, ANNOUNCE_MS);
    assert_equal(page.text("live_status"), "Código listo: QR de 11 bytes");
  });
});

test("un texto que no cabe avisa con las cifras y atenúa el código anterior", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "hola");
    assert_deep_equal(buttons_enabled(page), [true, true, true, true]);
    await page.type("qr_text", "a".repeat(2500));
    assert_true(!page.is_hidden("form_warning"));
    assert_equal(
      page.text("form_warning_text"),
      "No cabe en un QR con corrección M: tiene 2.500 bytes y caben 2.331 como máximo.",
    );
    assert_equal(
      page.text("qr_counter"),
      "2.500 caracteres · no cabe con esa corrección",
    );
    assert_true(page.element("result_box").classList.contains("is_stale"));
    assert_deep_equal(buttons_enabled(page), [false, false, false, false]);
  });
});

test("el botón de corrección menor deja caber el texto y quita el aviso", async () => {
  await with_page(async (page) => {
    // 2.900 bytes do not fit in M (2.331) and need version 40 in L, one of the
    // versions the reader knows.
    await page.type("qr_text", "a".repeat(2900));
    assert_true(!page.is_hidden("lower_level_button"));
    assert_equal(page.text("lower_level_button"), "Usar corrección L");
    await page.click("lower_level_button");
    assert_equal(page.value("qr_level"), "L");
    assert_true(page.is_hidden("form_warning"));
    assert_true(page.is_hidden("lower_level_button"));
    const read = shown_qr(page);
    assert_equal(read.level, "L");
    assert_equal(read.text, "a".repeat(2900));
    assert_true(!page.element("result_box").classList.contains("is_stale"));
  });
});

test("si ni la corrección más baja alcanza, pide acortar y no ofrece botón", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "a".repeat(3000));
    assert_equal(
      page.text("form_warning_text"),
      "No cabe en un QR con corrección M: tiene 3.000 bytes y caben 2.331 como máximo. Acórtalo para que quepa.",
    );
    assert_true(page.is_hidden("lower_level_button"));
  });
});

test("el texto de 2.953 bytes cabe con la corrección L y es el máximo", async () => {
  await with_page(async (page) => {
    await page.choose("qr_level", "L");
    await page.type("qr_text", "a".repeat(2953));
    assert_true(page.is_hidden("form_warning"));
    assert_equal(shown_qr(page).version, 40);
    await page.type("qr_text", "a".repeat(2954));
    assert_equal(
      page.text("form_warning_text"),
      "No cabe en un QR con corrección L: tiene 2.954 bytes y caben 2.953 como máximo. Acórtalo para que quepa.",
    );
  });
});

// ---------------------------------------------------------------------------
// The four kinds of QR
// ---------------------------------------------------------------------------

test("elegir el tipo Wi-Fi muestra sus campos y esconde los demás", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_wifi");
    assert_true(!page.is_hidden("fields_wifi"));
    assert_true(page.is_hidden("fields_text"));
    assert_true(page.is_hidden("fields_contact"));
    assert_true(page.is_hidden("fields_whatsapp"));
    assert_true(page.is_checked("qr_type_wifi"));
    assert_true(!page.is_checked("qr_type_text"));
    await page.click("qr_type_contact");
    assert_true(!page.is_hidden("fields_contact"));
    assert_true(page.is_hidden("fields_wifi"));
    await page.click("qr_type_whatsapp");
    assert_true(!page.is_hidden("fields_whatsapp"));
    await page.click("qr_type_text");
    assert_true(!page.is_hidden("fields_text"));
  });
});

test("Inicio y Fin saltan al primer y al último tipo de QR", async () => {
  await with_page(async (page) => {
    await page.press_key("qr_type_text", "End");
    assert_true(page.is_checked("qr_type_whatsapp"));
    assert_equal(page.focused_id(), "qr_type_whatsapp");
    assert_true(!page.is_hidden("fields_whatsapp"));
    await page.press_key("qr_type_whatsapp", "Home");
    assert_true(page.is_checked("qr_type_text"));
    assert_true(!page.is_hidden("fields_text"));
  });
});

test("Wi-Fi: la red y la clave dan el texto WIFI de siempre", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_wifi");
    assert_true(page.is_hidden("form_warning"));
    await page.type("wifi_ssid", "MiRed");
    assert_equal(
      page.text("form_warning_text"),
      "Escribe la clave de la red, o elige «Sin clave».",
    );
    await page.type("wifi_password", "clave123");
    assert_true(page.is_hidden("form_warning"));
    assert_equal(shown_qr(page).text, "WIFI:T:WPA;S:MiRed;P:clave123;;");
    assert_equal(
      page.element("code_holder").querySelector("svg").getAttribute(
        "aria-label",
      ),
      "Código QR de la red Wi-Fi MiRed",
    );
  });
});

test("Wi-Fi: red oculta, WEP y sin clave cambian el texto", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_wifi");
    await page.type("wifi_ssid", "MiRed");
    await page.type("wifi_password", "clave123");
    await page.toggle("wifi_hidden");
    assert_equal(shown_qr(page).text, "WIFI:T:WPA;S:MiRed;P:clave123;H:true;;");
    await page.choose("wifi_security", "WEP");
    assert_equal(shown_qr(page).text, "WIFI:T:WEP;S:MiRed;P:clave123;H:true;;");
    await page.choose("wifi_security", "nopass");
    assert_equal(shown_qr(page).text, "WIFI:T:nopass;S:MiRed;H:true;;");
  });
});

test("Wi-Fi: sin nombre de red no hay aviso mientras no se haya empezado", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_wifi");
    assert_true(page.is_hidden("form_warning"));
    assert_true(page.is_hidden("code_holder"));
    await page.type("wifi_password", "clave123");
    assert_equal(
      page.text("form_warning_text"),
      "Escribe el nombre de la red.",
    );
  });
});

test("Wi-Fi: el ojo muestra y oculta la clave, y Escape la vuelve a ocultar", async () => {
  await with_page(async (page) => {
    assert_equal(page.element("wifi_password").type, "password");
    assert_equal(
      page.attribute("wifi_password_toggle", "aria-label"),
      "Mostrar la clave",
    );
    await page.click("wifi_password_toggle");
    assert_equal(page.element("wifi_password").type, "text");
    assert_equal(
      page.attribute("wifi_password_toggle", "aria-label"),
      "Ocultar la clave",
    );
    assert_equal(
      page.attribute("wifi_password_toggle", "aria-pressed"),
      "true",
    );
    await page.press_key("wifi_password", "Escape");
    assert_equal(page.element("wifi_password").type, "password");
    assert_equal(
      page.attribute("wifi_password_toggle", "aria-pressed"),
      "false",
    );
    await page.press_key("wifi_password", "Escape");
    assert_equal(page.element("wifi_password").type, "password");
  });
});

test("Contacto: da una vCard 3.0 completa que se lee igual", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_contact");
    await page.type("contact_first_name", "Ana");
    await page.type("contact_last_name", "Pérez");
    await page.type("contact_phone", "+57 300 123 4567");
    await page.type("contact_email", "ana@ejemplo.com");
    await page.type("contact_company", "Casa Verde");
    await page.type("contact_job_title", "Gerente");
    await page.type("contact_website", "https://ejemplo.com");
    assert_equal(
      shown_qr(page).text,
      [
        "BEGIN:VCARD",
        "VERSION:3.0",
        "N:Pérez;Ana;;;",
        "FN:Ana Pérez",
        "ORG:Casa Verde",
        "TITLE:Gerente",
        "TEL;TYPE=CELL:+57 300 123 4567",
        "EMAIL:ana@ejemplo.com",
        "URL:https://ejemplo.com",
        "END:VCARD",
      ].join("\r\n"),
    );
    assert_equal(
      page.element("code_holder").querySelector("svg").getAttribute(
        "aria-label",
      ),
      "Código QR del contacto Ana Pérez",
    );
  });
});

test("Contacto: sin nombre, con teléfono malo o con correo malo avisa qué falta", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_contact");
    await page.type("contact_phone", "300 123");
    assert_equal(page.text("form_warning_text"), "Escribe al menos el nombre.");
    await page.type("contact_first_name", "Ana");
    assert_true(page.is_hidden("form_warning"));
    await page.type("contact_phone", "abc");
    assert_equal(
      page.text("form_warning_text"),
      "El teléfono solo puede tener números, espacios y los signos + - ( ).",
    );
    await page.type("contact_phone", "");
    await page.type("contact_email", "ana.ejemplo.com");
    assert_equal(
      page.text("form_warning_text"),
      "El correo no parece válido. Revisa que tenga @ y un dominio.",
    );
  });
});

test("WhatsApp: indicativo, número y mensaje dan el enlace wa.me", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_whatsapp");
    assert_equal(page.value("whatsapp_country_code"), "57");
    await page.type("whatsapp_number", "300 123 4567");
    assert_equal(shown_qr(page).text, "https://wa.me/573001234567");
    await page.type("whatsapp_message", "Hola, ¿qué tal?");
    assert_equal(
      shown_qr(page).text,
      "https://wa.me/573001234567?text=Hola%2C%20%C2%BFqu%C3%A9%20tal%3F",
    );
  });
});

test("WhatsApp: avisa si falta el número, el indicativo o el largo no sirve", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_whatsapp");
    await page.type("whatsapp_message", "Hola");
    assert_equal(
      page.text("form_warning_text"),
      "Escribe el número de WhatsApp.",
    );
    await page.type("whatsapp_number", "3001234567");
    await page.type("whatsapp_country_code", "");
    assert_equal(
      page.text("form_warning_text"),
      "Escribe el indicativo del país, por ejemplo 57.",
    );
    await page.type("whatsapp_country_code", "57");
    await page.type("whatsapp_number", "12");
    assert_equal(
      page.text("form_warning_text"),
      "El número completo debe tener entre 7 y 15 dígitos con el indicativo.",
    );
  });
});

// ---------------------------------------------------------------------------
// Barcodes
// ---------------------------------------------------------------------------

async function open_barcodes(page) {
  await page.click("tab_barcode");
}

test("Barras, los seis tipos: valor completo, detalle y archivo", async () => {
  // Typed text, type, value shown, file name. The check digits are worked out
  // by hand: EAN-13 8, EAN-8 4, UPC-A 2 and ITF-14 5.
  const cases = [
    [
      "code128",
      "PEDIDO-001",
      "Code 128",
      "PEDIDO-001",
      "barcode_code128_pedido_001",
    ],
    [
      "ean13",
      "770200400350",
      "EAN-13",
      "7702004003508",
      "barcode_ean13_7702004003508",
    ],
    ["ean8", "9638507", "EAN-8", "96385074", "barcode_ean8_96385074"],
    [
      "upca",
      "03600029145",
      "UPC-A",
      "036000291452",
      "barcode_upca_036000291452",
    ],
    ["code39", "ABC-123", "Code 39", "ABC-123", "barcode_code39_abc_123"],
    [
      "itf14",
      "1770200400350",
      "ITF-14",
      "17702004003505",
      "barcode_itf14_17702004003505",
    ],
  ];
  for (const [type, typed, label, value, file_base] of cases) {
    await with_page(async (page) => {
      await open_barcodes(page);
      await page.choose("barcode_type", type);
      await page.type("barcode_input", typed);
      assert_true(page.is_hidden("form_warning"), `${type}: no warning`);
      assert_equal(page.text("result_detail"), `${label} · ${value}`, type);
      assert_equal(page.element("code_holder").dataset.kind, "barcode", type);
      assert_equal(
        page.element("code_holder").querySelector("svg").getAttribute(
          "aria-label",
        ),
        `Código de barras ${label}: ${value}`,
        type,
      );
      // The bars on screen are the bars of the encoder, rectangle by rectangle.
      const expected = build_barcode_drawing(encode_barcode(type, typed), {
        height: "normal",
        show_text: true,
      });
      assert_deep_equal(
        rects_from_svg(shown_svg(page)),
        expected.rects.map((rect) => [rect.x, rect.y, rect.width, rect.height]),
        type,
      );
      await page.click("download_svg_button");
      assert_equal(page.downloads[0].name, `${file_base}.svg`, type);
    });
  }
});

test("Barras: se muestra el valor completo solo si se calculó el dígito de control", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.choose("barcode_type", "ean13");
    await page.type("barcode_input", "770200400350");
    assert_true(!page.is_hidden("barcode_value"));
    assert_equal(page.text("barcode_value_text"), "7702004003508");
    await page.type("barcode_input", "7702004003508");
    assert_true(page.is_hidden("barcode_value"));
  });
});

test("Barras: cada tipo trae su pista, su ejemplo y su teclado", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    assert_equal(page.element("barcode_input").placeholder, "PEDIDO-2026-001");
    assert_equal(page.element("barcode_input").inputMode, "text");
    await page.choose("barcode_type", "ean13");
    assert_equal(page.element("barcode_input").placeholder, "770200400350");
    assert_equal(page.element("barcode_input").inputMode, "numeric");
    assert_equal(
      page.text("barcode_hint"),
      "12 o 13 dígitos. Si escribes 12, el último (de control) se calcula solo.",
    );
    await page.choose("barcode_type", "code39");
    assert_equal(page.element("barcode_input").inputMode, "text");
  });
});

test("Barras: las minúsculas de Code 39 pasan a mayúsculas y se avisa", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.choose("barcode_type", "code39");
    await page.type("barcode_input", "abc-123");
    assert_equal(page.text("result_detail"), "Code 39 · ABC-123");
    assert_true(!page.is_hidden("result_note"));
    assert_equal(
      page.text("result_note"),
      "Code 39 no tiene minúsculas: se pasaron a mayúsculas.",
    );
    await page.type("barcode_input", "ABC-123");
    assert_true(page.is_hidden("result_note"));
  });
});

test("Barras: los errores salen con su motivo y atenúan el código anterior", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.choose("barcode_type", "ean13");
    await page.type("barcode_input", "770200400350");
    assert_deep_equal(buttons_enabled(page), [true, true, true, true]);

    await page.type("barcode_input", "7702004003509");
    assert_equal(
      page.text("form_warning_text"),
      "El dígito de control debería ser 8, no 9. Corrígelo o bórralo para que se calcule solo.",
    );
    assert_true(page.element("result_box").classList.contains("is_stale"));
    assert_deep_equal(buttons_enabled(page), [false, false, false, false]);
    assert_true(page.is_hidden("barcode_value"));

    await page.type("barcode_input", "12345");
    assert_equal(
      page.text("form_warning_text"),
      "Un EAN-13 lleva 12 o 13 dígitos; escribiste 5.",
    );
    await page.type("barcode_input", "77020040035a");
    assert_equal(
      page.text("form_warning_text"),
      "EAN-13 solo admite dígitos, del 0 al 9.",
    );

    await page.type("barcode_input", "770200400350");
    assert_true(page.is_hidden("form_warning"));
    assert_true(!page.element("result_box").classList.contains("is_stale"));
    assert_deep_equal(buttons_enabled(page), [true, true, true, true]);
  });
});

test("Barras: Code 128 rechaza lo que no es del teclado inglés", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.type("barcode_input", "Año");
    assert_equal(
      page.text("form_warning_text"),
      "Code 128 no admite «ñ»: solo letras sin tilde, números y los símbolos del teclado inglés.",
    );
  });
});

test("Barras: borrar el contenido no avisa de nada", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.type("barcode_input", "ABC");
    await page.type("barcode_input", "");
    assert_true(page.is_hidden("form_warning"));
    assert_true(page.is_hidden("code_holder"));
    assert_deep_equal(buttons_enabled(page), [false, false, false, false]);
  });
});

test("Barras: la altura y el texto de abajo cambian el dibujo", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.choose("barcode_type", "ean13");
    await page.type("barcode_input", "7702004003508");
    const height_of = () =>
      Number(
        /viewBox="0 0 [0-9]+ ([0-9]+)"/.exec(shown_svg(page))[1],
      );
    const normal = height_of();
    assert_true(page.count("#code_holder text") > 0);
    await page.choose("barcode_height", "tall");
    assert_true(height_of() > normal, "tall is higher than normal");
    await page.choose("barcode_height", "short");
    assert_true(height_of() < normal, "short is lower than normal");
    await page.toggle("barcode_show_text");
    assert_equal(page.count("#code_holder text"), 0);
  });
});

// ---------------------------------------------------------------------------
// Download, copy and print
// ---------------------------------------------------------------------------

test("Descargar SVG: nombre, tamaño de módulos enteros y el mismo QR", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    await page.click("download_svg_button");
    assert_equal(page.downloads.length, 1);
    const file = page.downloads[0];
    assert_equal(file.name, "qr_hello_world.svg");
    await file.ready;
    assert_true(file.type.startsWith("image/svg+xml"), file.type);
    assert_true(file.text.startsWith("<svg "));
    // 29 modules (21 and the quiet zone) at 17 pixels each: 512 / 29 rounded down.
    assert_true(file.text.includes('width="493" height="493"'), "493 px");
    assert_true(file.text.includes('role="img"'));
    assert_equal(read_qr(matrix_from_svg(file.text)).text, "HELLO WORLD");
    assert_equal(page.text("live_status"), "Se descargó el archivo SVG");
  });
});

test("Descargar SVG: el tamaño elegido cambia los píxeles por módulo", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    await page.choose("qr_size", "1024");
    await page.click("download_svg_button");
    await page.downloads[0].ready;
    // 1024 / 29 rounded down is 35; 29 * 35 = 1015.
    assert_true(page.downloads[0].text.includes('width="1015" height="1015"'));
  });
});

test("Descargar PNG: nombre, firma PNG y el tamaño pedido", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    await page.click("download_png_button");
    await page.wait_for(() => page.downloads.length === 1, "the PNG download");
    const file = page.downloads[0];
    assert_equal(file.name, "qr_hello_world.png");
    await file.ready;
    assert_true(file.type.startsWith("image/png"), file.type);
    assert_deep_equal([...file.bytes.slice(0, 8)], PNG_SIGNATURE);
    assert_equal(big_endian(file.bytes, PNG_WIDTH_OFFSET), 512);
    assert_equal(big_endian(file.bytes, PNG_HEIGHT_OFFSET), 512);
    assert_equal(page.text("live_status"), "Se descargó la imagen PNG");
  });
});

test("Descargar un código de barras: el nombre lleva el tipo y el valor", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.choose("barcode_type", "ean13");
    await page.type("barcode_input", "770200400350");
    await page.click("download_png_button");
    await page.wait_for(() => page.downloads.length === 1, "the PNG download");
    assert_equal(page.downloads[0].name, "barcode_ean13_7702004003508.png");
    await page.downloads[0].ready;
    // 113 modules wide and 67 high at 4 pixels (512 / 113 rounded down).
    assert_equal(big_endian(page.downloads[0].bytes, PNG_WIDTH_OFFSET), 512);
    assert_equal(
      big_endian(page.downloads[0].bytes, PNG_HEIGHT_OFFSET),
      67 * 4,
    );
  });
});

test("Descargar: el nombre de Wi-Fi, Contacto y WhatsApp lleva la red, el nombre completo y el número", async () => {
  await with_page(async (page) => {
    await page.click("qr_type_wifi");
    await page.type("wifi_ssid", "Mi Red");
    await page.type("wifi_password", "SecretoMuyLargo9");
    await page.click("download_svg_button");
    // The password never goes into the name of a file.
    assert_equal(page.downloads[0].name, "qr_wifi_mi_red.svg");
    await page.click("qr_type_contact");
    await page.type("contact_first_name", "Ana");
    await page.type("contact_last_name", "Pérez");
    await page.type("contact_phone", "+57 300 123 4567");
    await page.click("download_svg_button");
    assert_equal(page.downloads[1].name, "qr_contact_ana_perez.svg");
    await page.click("qr_type_whatsapp");
    await page.type("whatsapp_number", "300 123 4567");
    await page.click("download_svg_button");
    assert_equal(page.downloads[2].name, "qr_whatsapp_300_123_4567.svg");
  });
});

test("el nombre del archivo no lleva tildes, símbolos ni más de 30 letras", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "¡Año nuevo! Ñandú & café: " + "x".repeat(60));
    await page.click("download_svg_button");
    const name = page.downloads[0].name;
    assert_true(/^qr_[a-z0-9_]+\.svg$/.test(name), name);
    assert_true(name.startsWith("qr_ano_nuevo_nandu_cafe_xxxx"), name);
    assert_equal(name.length, "qr_".length + 30 + ".svg".length, name);
  });
});

test("Copiar: entrega la imagen PNG al portapapeles y avisa", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    await page.click("copy_button");
    await page.wait_for(
      () => page.copied_images.length === 1,
      "the copied image",
    );
    assert_equal(page.copied_images[0].type, "image/png");
    assert_deep_equal(
      [...page.copied_images[0].bytes.slice(0, 8)],
      PNG_SIGNATURE,
    );
    await page.wait_for(
      () => page.text("copy_label") === "Copiado",
      "the label",
    );
    assert_equal(page.text("live_status"), "Imagen copiada");
    // The write was asked for during the click, with the PNG still to come.
    assert_deep_equal(page.writes_inside_click, [true]);
    run_timer(page, COPIED_MS);
    assert_equal(page.text("copy_label"), "Copiar");
  });
});

test("Copiar: si el portapapeles falla, lo dice y manda a Descargar PNG", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    page.block_clipboard();
    await page.click("copy_button");
    await page.wait_for(
      () => page.text("copy_label") === "No se pudo",
      "the failure",
    );
    assert_equal(page.copied_images.length, 0);
    assert_equal(
      page.text("live_status"),
      "No se pudo copiar la imagen. Usa Descargar PNG.",
    );
    run_timer(page, COPIED_MS);
    assert_equal(page.text("copy_label"), "Copiar");
  });
});

test("Imprimir: marca la impresión del código solo y la quita al terminar", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "HELLO WORLD");
    await page.click("print_button");
    assert_deep_equal(page.prints, ["single"]);
    assert_equal(page.doc.body.dataset.print, "single");
    page.after_print();
    assert_equal(page.doc.body.dataset.print, undefined);
  });
});

// ---------------------------------------------------------------------------
// Varios a la vez
// ---------------------------------------------------------------------------

test("Varios a la vez (QR): una etiqueta por línea, sin contar las vacías", async () => {
  await with_page(async (page) => {
    page.type_without_waiting("batch_input_qr", "uno\n\n  dos  \r\ntres\n");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === BATCH_MS),
      "the batch waits 300 ms after typing",
    );
    await wait_for_batch(page, "qr", "3 códigos");
    assert_equal(page.count("#batch_grid_qr li"), 3);
    assert_equal(page.count("#batch_grid_qr li.is_error"), 0);
    assert_deep_equal(
      page.texts("#batch_grid_qr li p"),
      ["uno", "dos", "tres"],
    );
    assert_equal(cell_qr(page, "qr", 0).text, "uno");
    assert_equal(cell_qr(page, "qr", 1).text, "dos");
    assert_equal(cell_qr(page, "qr", 2).text, "tres");
    assert_true(!page.is_disabled("print_sheet_qr"));
  });
});

test("Varios a la vez (QR): si el texto cambia a mitad del dibujo, la tanda vieja se descarta", async () => {
  await with_page(async (page) => {
    page.type_without_waiting(
      "batch_input_qr",
      lines_text(60, (index) => `a${index}`),
    );
    run_timer(page, BATCH_MS);
    // Only the first group of 20 is drawn; the rest waits for the next frame.
    assert_equal(page.count("#batch_grid_qr li"), 20);
    page.type_without_waiting("batch_input_qr", "x1\nx2\nx3");
    run_timer(page, BATCH_MS);
    // The frame that was already queued runs before this one.
    await new Promise((resolve) => page.win.requestAnimationFrame(resolve));
    assert_equal(page.count("#batch_grid_qr li"), 3);
    assert_deep_equal(page.texts("#batch_grid_qr li p"), ["x1", "x2", "x3"]);
    assert_equal(page.text("batch_count_qr"), "3 códigos");
  });
});

test("Varios a la vez (QR): una línea sola dice 1 código en singular", async () => {
  await with_page(async (page) => {
    page.type_without_waiting("batch_input_qr", "solo");
    await wait_for_batch(page, "qr", "1 código");
    assert_equal(page.count("#batch_grid_qr li"), 1);
  });
});

test("Varios a la vez (QR): cambiar la corrección redibuja las etiquetas", async () => {
  await with_page(async (page) => {
    page.type_without_waiting("batch_input_qr", "uno");
    await wait_for_batch(page, "qr", "1 código");
    assert_equal(cell_qr(page, "qr", 0).level, "M");
    await page.choose("qr_level", "H");
    await page.wait_for(
      () => cell_qr(page, "qr", 0).level === "H",
      "the batch drawn again with level H",
    );
    assert_equal(cell_qr(page, "qr", 0).text, "uno");
  });
});

test("Varios a la vez (QR): una línea que no cabe sale como ficha con su motivo", async () => {
  await with_page(async (page) => {
    page.type_without_waiting("batch_input_qr", `bien\n${"a".repeat(2500)}`);
    await wait_for_batch(page, "qr", "2 códigos (1 con error)");
    assert_equal(page.count("#batch_grid_qr li.is_error"), 1);
    assert_equal(
      page.texts("#batch_grid_qr li.is_error .batch_error_reason")[0],
      "No cabe con corrección M.",
    );
    assert_true(!page.is_disabled("print_sheet_qr"));
  });
});

test("Varios a la vez (barras): líneas buenas y malas, con el motivo de cada una", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.choose("barcode_type", "ean13");
    page.type_without_waiting(
      "batch_input_barcode",
      "770200400350\nabc\n7702004003509",
    );
    await wait_for_batch(page, "barcode", "3 códigos (2 con error)");
    assert_equal(page.count("#batch_grid_barcode li"), 3);
    assert_deep_equal(
      page.texts("#batch_grid_barcode li.is_error .batch_error_reason"),
      [
        "EAN-13 solo admite dígitos, del 0 al 9.",
        "El dígito de control debería ser 8, no 9. Corrígelo o bórralo para que se calcule solo.",
      ],
    );
    assert_equal(
      page.texts("#batch_grid_barcode li:not(.is_error) p")[0],
      "770200400350",
    );
    assert_true(!page.is_disabled("print_sheet_barcode"));
  });
});

test("Varios a la vez: si todas las líneas fallan, no se puede imprimir la hoja", async () => {
  await with_page(async (page) => {
    await open_barcodes(page);
    await page.choose("barcode_type", "ean13");
    page.type_without_waiting("batch_input_barcode", "abc\n12");
    await wait_for_batch(page, "barcode", "2 códigos (2 con error)");
    assert_true(page.is_disabled("print_sheet_barcode"));
  });
});

test("Varios a la vez: vaciar el cuadro deja 0 códigos y apaga la hoja", async () => {
  await with_page(async (page) => {
    page.type_without_waiting("batch_input_qr", "uno\ndos");
    await wait_for_batch(page, "qr", "2 códigos");
    page.type_without_waiting("batch_input_qr", "  \n ");
    await wait_for_batch(page, "qr", "0 códigos");
    assert_equal(page.count("#batch_grid_qr li"), 0);
    assert_true(page.is_disabled("print_sheet_qr"));
  });
});

test("Imprimir la hoja: abre el lote y marca la impresión de la hoja", async () => {
  await with_page(async (page) => {
    page.type_without_waiting("batch_input_qr", "uno\ndos");
    await wait_for_batch(page, "qr", "2 códigos");
    page.element("batch_qr").open = false;
    await page.click("print_sheet_qr");
    assert_deep_equal(page.prints, ["sheet"]);
    assert_true(page.element("batch_qr").open);
    page.after_print();
    assert_equal(page.doc.body.dataset.print, undefined);
  });
});
