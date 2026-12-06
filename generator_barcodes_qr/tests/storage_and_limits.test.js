// Tests of what the page remembers and of its limits: the saved options and
// last short text, damaged data, a blocked storage, what is never saved (the
// Wi-Fi password, the contact and the WhatsApp number) and the sizes where the
// page changes its answer: 2.048 characters saved, 200 lines in "Varios a la
// vez", the shortened texts of the labels and the names of the files.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";
import { matrix_from_svg, read_qr } from "./qr_reader.js";

const STORAGE_KEY = "generator_barcodes_qr_last";
const SAVE_DELAY_MS = 400;
const MAX_SAVED_TEXT_LENGTH = 2048;
const MAX_BATCH_LINES = 200;
const MAX_LABEL_TEXT = 80;
const MAX_CAPTION_TEXT = 60;

const SAVED_KEYS = [
  "barcode_height",
  "barcode_show_text",
  "barcode_size",
  "barcode_text",
  "barcode_type",
  "qr_level",
  "qr_size",
  "qr_text",
  "qr_type",
  "tab",
];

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

function save_now(page) {
  run_timer(page, SAVE_DELAY_MS);
}

function saved(page) {
  return JSON.parse(page.win.localStorage.getItem(STORAGE_KEY));
}

function shown_qr(page) {
  const svg = page.element("code_holder").querySelector("svg").outerHTML;
  return read_qr(matrix_from_svg(svg));
}

const GOOD_STATE = {
  tab: "barcode",
  qr_type: "wifi",
  qr_level: "H",
  qr_size: "1024",
  barcode_type: "ean13",
  barcode_show_text: false,
  barcode_height: "tall",
  barcode_size: "256",
  qr_text: "guardado",
  barcode_text: "770200400350",
};

// ---------------------------------------------------------------------------
// Restoring
// ---------------------------------------------------------------------------

test("lo guardado vuelve: pestaña, tipo, opciones y textos", async () => {
  await with_page((page) => {
    assert_equal(page.attribute("tab_barcode", "aria-selected"), "true");
    assert_true(page.is_checked("qr_type_wifi"));
    assert_true(!page.is_hidden("fields_wifi"));
    assert_equal(page.value("qr_level"), "H");
    assert_equal(page.value("qr_size"), "1024");
    assert_equal(page.value("barcode_type"), "ean13");
    assert_equal(page.is_checked("barcode_show_text"), false);
    assert_equal(page.value("barcode_height"), "tall");
    assert_equal(page.value("barcode_size"), "256");
    assert_equal(page.value("qr_text"), "guardado");
    assert_equal(page.value("barcode_input"), "770200400350");
    // The barcode is drawn again from the saved text.
    assert_equal(page.text("result_detail"), "EAN-13 · 7702004003508");
    assert_equal(page.count("#code_holder text"), 0);
  }, { [STORAGE_KEY]: JSON.stringify(GOOD_STATE) });
});

test("el último texto libre se dibuja al abrir, en la pestaña QR", async () => {
  await with_page((page) => {
    assert_equal(page.value("qr_text"), "otra vez");
    assert_equal(shown_qr(page).text, "otra vez");
    assert_equal(page.text("qr_counter"), "8 caracteres · versión 1-M");
  }, {
    [STORAGE_KEY]: JSON.stringify({ tab: "qr", qr_text: "otra vez" }),
  });
});

test("datos dañados o de otra forma: la página abre con lo de fábrica", async () => {
  const damaged = ["{{no es json", "[1,2]", "null", "7", '"texto"', ""];
  for (const text of damaged) {
    await with_page((page) => {
      assert_equal(page.attribute("tab_qr", "aria-selected"), "true", text);
      assert_true(page.is_checked("qr_type_text"), text);
      assert_equal(page.value("qr_level"), "M", text);
      assert_equal(page.value("qr_size"), "512", text);
      assert_equal(page.value("barcode_type"), "code128", text);
      assert_equal(page.value("qr_text"), "", text);
      assert_equal(page.is_checked("barcode_show_text"), true, text);
      assert_true(page.is_hidden("code_holder"), text);
    }, { [STORAGE_KEY]: text });
  }
});

test("cada dato malo se descarta solo y los buenos se recuperan", async () => {
  await with_page((page) => {
    // Bad: level, size, type of QR, tab, show-text and the QR text.
    assert_equal(page.value("qr_level"), "M");
    assert_equal(page.value("qr_size"), "512");
    assert_true(page.is_checked("qr_type_text"));
    assert_equal(page.attribute("tab_qr", "aria-selected"), "true");
    assert_equal(page.is_checked("barcode_show_text"), true);
    assert_equal(page.value("qr_text"), "");
    // Good: the type, the height, the size and the text of the barcode.
    assert_equal(page.value("barcode_type"), "upca");
    assert_equal(page.value("barcode_height"), "short");
    assert_equal(page.value("barcode_size"), "2048");
    assert_equal(page.value("barcode_input"), "03600029145");
  }, {
    [STORAGE_KEY]: JSON.stringify({
      tab: "pestaña",
      qr_type: "otro",
      qr_level: "Z",
      qr_size: "999",
      barcode_type: "upca",
      barcode_show_text: "sí",
      barcode_height: "short",
      barcode_size: "2048",
      qr_text: 5,
      barcode_text: "03600029145",
    }),
  });
});

test("un texto guardado de más de 2.048 caracteres no se restaura", async () => {
  await with_page((page) => {
    assert_equal(page.value("qr_text"), "");
    assert_equal(page.value("barcode_input"), "");
  }, {
    [STORAGE_KEY]: JSON.stringify({
      qr_text: "a".repeat(MAX_SAVED_TEXT_LENGTH + 1),
      barcode_text: "b".repeat(MAX_SAVED_TEXT_LENGTH + 1),
    }),
  });
});

test("lo guardado bajo otro nombre de clave se ignora", async () => {
  await with_page((page) => {
    assert_equal(page.value("qr_text"), "");
    assert_equal(page.value("qr_level"), "M");
  }, {
    generator_barcodes_qr_other: JSON.stringify(GOOD_STATE),
    generator_barcodes_qr: JSON.stringify(GOOD_STATE),
  });
});

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

test("guarda las opciones y el texto con la clave del proyecto, pasados 400 ms", async () => {
  await with_page(async (page) => {
    assert_equal(page.win.localStorage.getItem(STORAGE_KEY), null);
    await page.type("qr_text", "hola");
    await page.choose("qr_level", "Q");
    assert_equal(page.win.localStorage.getItem(STORAGE_KEY), null);
    // The page waits for 400 ms of calm; the real wait is not repeated here.
    assert_true(
      page.timers.some((timer) => timer.milliseconds === SAVE_DELAY_MS),
    );
    save_now(page);
    assert_deep_equal(saved(page), {
      tab: "qr",
      qr_type: "text",
      qr_level: "Q",
      qr_size: "512",
      barcode_type: "code128",
      barcode_show_text: true,
      barcode_height: "normal",
      barcode_size: "512",
      qr_text: "hola",
      barcode_text: "",
    });
    assert_deep_equal(Object.keys(saved(page)).sort(), SAVED_KEYS);
  });
});

test("el guardado real ocurre solo tras la pausa de 400 ms", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "hola");
    await page.wait_for(
      () => page.win.localStorage.getItem(STORAGE_KEY) !== null,
      "the saved state",
    );
    assert_equal(saved(page).qr_text, "hola");
  });
});

test("cambiar de pestaña y de tipo también se recuerda", async () => {
  await with_page(async (page) => {
    await page.click("tab_barcode");
    await page.choose("barcode_type", "itf14");
    await page.type("barcode_input", "1770200400350");
    save_now(page);
    const state = saved(page);
    assert_equal(state.tab, "barcode");
    assert_equal(state.barcode_type, "itf14");
    assert_equal(state.barcode_text, "1770200400350");
    await page.click("tab_qr");
    await page.click("qr_type_whatsapp");
    save_now(page);
    assert_equal(saved(page).tab, "qr");
    assert_equal(saved(page).qr_type, "whatsapp");
  });
});

test("nunca se guarda la clave del Wi-Fi, un contacto ni un número de WhatsApp", async () => {
  // Every value has a mark that nothing else on the page can have.
  const secrets = {
    wifi_ssid: "MARCA_RED_Zq81",
    wifi_password: "MARCA_CLAVE_Zq82",
    contact_first_name: "MARCA_NOMBRE_Zq83",
    contact_last_name: "MARCA_APELLIDO_Zq84",
    contact_phone: "+57 399 888 7766",
    contact_email: "marca_zq85@secreto.org",
    contact_company: "MARCA_EMPRESA_Zq86",
    contact_job_title: "MARCA_CARGO_Zq87",
    contact_website: "https://marca-zq88.secreto.org",
    whatsapp_number: "3998887755",
    whatsapp_message: "MARCA_MENSAJE_Zq89",
  };
  const marks = [
    ...Object.values(secrets),
    "MARCA_",
    "Zq8",
    "secreto.org",
    "8887766",
    "888 7766",
    "8887755",
  ];
  await with_page(async (page) => {
    await page.type("qr_text", "texto libre visible");
    await page.click("qr_type_wifi");
    await page.type("wifi_ssid", secrets.wifi_ssid);
    await page.type("wifi_password", secrets.wifi_password);
    save_now(page);
    await page.click("qr_type_contact");
    for (
      const id of Object.keys(secrets).filter((key) =>
        key.startsWith("contact_")
      )
    ) {
      await page.type(id, secrets[id]);
    }
    save_now(page);
    await page.click("qr_type_whatsapp");
    await page.type("whatsapp_number", secrets.whatsapp_number);
    await page.type("whatsapp_message", secrets.whatsapp_message);
    save_now(page);

    const local = page.win.localStorage;
    const everything = [];
    for (let index = 0; index < local.length; index += 1) {
      const key = local.key(index);
      everything.push(key, local.getItem(key));
    }
    const session = page.win.sessionStorage;
    for (let index = 0; index < session.length; index += 1) {
      const key = session.key(index);
      everything.push(key, session.getItem(key));
    }
    everything.push(page.doc.cookie);
    const kept = everything.join("\n");
    for (const mark of marks) {
      assert_true(!kept.includes(mark), `"${mark}" was kept in the browser`);
    }
    // What is saved is the free text, and nothing but the page's own key.
    assert_equal(local.length, 1);
    assert_equal(local.key(0), STORAGE_KEY);
    assert_equal(saved(page).qr_text, "texto libre visible");
    assert_equal(saved(page).qr_type, "whatsapp");
    assert_equal(session.length, 0);
    assert_equal(page.doc.cookie, "");
  });
});

// ---------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------

test("con 2.048 caracteres el texto libre se guarda; con 2.049, no", async () => {
  await with_page(async (page) => {
    await page.type("qr_text", "a".repeat(MAX_SAVED_TEXT_LENGTH));
    save_now(page);
    assert_equal(saved(page).qr_text.length, MAX_SAVED_TEXT_LENGTH);
    await page.type("qr_text", "a".repeat(MAX_SAVED_TEXT_LENGTH + 1));
    save_now(page);
    assert_equal("qr_text" in saved(page), false);
  });
});

test("con 2.048 caracteres el contenido de barras se guarda; con 2.049, no", async () => {
  await with_page(async (page) => {
    await page.click("tab_barcode");
    await page.type("barcode_input", "A".repeat(MAX_SAVED_TEXT_LENGTH));
    save_now(page);
    assert_equal(saved(page).barcode_text.length, MAX_SAVED_TEXT_LENGTH);
    await page.type("barcode_input", "A".repeat(MAX_SAVED_TEXT_LENGTH + 1));
    save_now(page);
    assert_equal("barcode_text" in saved(page), false);
  });
});

// H-gen-1 (docs/03-arquitectura.md, section 9; decision of the owner,
// 2026-12-06): D-03 says that the last content is saved "if it weighs 2 KB or
// less", but the code counts 2.048 characters, not bytes. This test pins what
// the code does today. When H-gen-1 is solved in a future phase, this test
// changes too.
test("H-gen-1: se cuentan caracteres, no bytes: 2.048 letras con tilde se guardan", async () => {
  await with_page(async (page) => {
    const text = "ñ".repeat(MAX_SAVED_TEXT_LENGTH);
    await page.type("qr_text", text);
    save_now(page);
    assert_equal(saved(page).qr_text, text);
    assert_true(new TextEncoder().encode(text).length > MAX_SAVED_TEXT_LENGTH);
  });
});

// Drawing 200 labels takes several seconds in the page, so each of these two
// tests draws them once and waits longer than the usual limit.
const LONG_WAIT_MS = 20000;
const BLANK_LINES = "\n\n";

test("Varios a la vez: 200 líneas se dibujan todas, aunque haya líneas vacías entre ellas", async () => {
  await with_page(async (page) => {
    const lines = Array.from(
      { length: MAX_BATCH_LINES },
      (_, i) => `linea ${i}`,
    );
    page.type_without_waiting(
      "batch_input_qr",
      lines.join(BLANK_LINES) + BLANK_LINES,
    );
    await page.wait_for(
      () => page.text("batch_count_qr") === "200 códigos",
      "200 codes",
      LONG_WAIT_MS,
    );
    assert_equal(page.count("#batch_grid_qr li"), MAX_BATCH_LINES);
    const last = page.doc.querySelectorAll("#batch_grid_qr li")[199];
    assert_equal(
      read_qr(matrix_from_svg(last.querySelector("svg").outerHTML)).text,
      "linea 199",
    );
  });
});

test("Varios a la vez: con 201 líneas se dibujan 200 y se avisa de la de más", async () => {
  await with_page(async (page) => {
    const lines = Array.from(
      { length: MAX_BATCH_LINES + 1 },
      (_, i) => `linea ${i}`,
    );
    page.type_without_waiting("batch_input_qr", lines.join("\n"));
    await page.wait_for(
      () =>
        page.text("batch_count_qr") ===
          "200 códigos · se ignoraron 1 líneas de más: el máximo es 200",
      "201 lines",
      LONG_WAIT_MS,
    );
    assert_equal(page.count("#batch_grid_qr li"), MAX_BATCH_LINES);
  });
});

test("la descripción del código se acorta a 80 letras y la etiqueta del lote a 60", async () => {
  await with_page(async (page) => {
    const long = "b".repeat(100);
    await page.type("qr_text", long);
    assert_equal(
      page.element("code_holder").querySelector("svg").getAttribute(
        "aria-label",
      ),
      `Código QR con el texto: ${"b".repeat(MAX_LABEL_TEXT - 1)}…`,
    );
    const exact = "c".repeat(MAX_LABEL_TEXT);
    await page.type("qr_text", exact);
    assert_equal(
      page.element("code_holder").querySelector("svg").getAttribute(
        "aria-label",
      ),
      `Código QR con el texto: ${exact}`,
    );
    page.type_without_waiting(
      "batch_input_qr",
      `${long}\n${"d".repeat(MAX_CAPTION_TEXT)}`,
    );
    await page.wait_for(
      () => page.text("batch_count_qr") === "2 códigos",
      "the batch",
    );
    assert_deep_equal(page.texts("#batch_grid_qr li p"), [
      `${"b".repeat(MAX_CAPTION_TEXT - 1)}…`,
      "d".repeat(MAX_CAPTION_TEXT),
    ]);
  });
});

// ---------------------------------------------------------------------------
// A storage that fails
// ---------------------------------------------------------------------------

test("con el almacenamiento bloqueado la página sigue funcionando sin errores", async () => {
  await with_page(async (page) => {
    const errors = [];
    page.win.addEventListener("error", (event) => errors.push(event.message));
    page.win.addEventListener(
      "unhandledrejection",
      (event) => errors.push(String(event.reason)),
    );
    page.block_storage();
    await page.type("qr_text", "HELLO WORLD");
    save_now(page);
    await page.click("tab_barcode");
    await page.type("barcode_input", "ABC");
    save_now(page);
    assert_equal(page.text("result_detail"), "Code 128 · ABC");
    assert_equal(page.win.localStorage.getItem(STORAGE_KEY), null);
    assert_deep_equal(errors, []);
  });
});
