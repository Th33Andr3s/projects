// Tests of the access and the session, through the real page (js/main.js and
// js/auth.js) against the fake Supabase client.
//
// Where the expected values come from: the texts and the rules are the ones in
// the comments and messages of js/main.js and js/auth.js, written here by hand
// (for example "Hola, Ana." for a profile named Ana). What "no data is shown or
// asked without a session" means is read from the notes of the fake client: it
// must have zero calls to tables, functions or storage.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  ANA,
  BETO,
  data_calls,
  labels,
  make_chapter,
  make_entry,
  make_signed_in_state,
  make_state,
  with_page,
} from "./page_driver.js";

const LIBRARY_HOSTS = [
  "fonts.googleapis.com",
  "cdnjs.cloudflare.com",
  "unpkg.com",
  "cdn.jsdelivr.net",
];
const CONNECTION_MESSAGE =
  "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.";

function host_of(address) {
  try {
    return new URL(address).host;
  } catch {
    return address;
  }
}

test("sin sesión: solo se ve el acceso y no se pide ningún dato", async () => {
  const state = make_state();
  await with_page(state, async (page) => {
    await page.settle();
    assert_deep_equal(page.visible_screens(), ["login_screen"]);
    assert_deep_equal(data_calls(state), []);
    assert_equal(state.clients_created, 1);
    assert_equal(page.text("home_greeting"), "");
    assert_equal(page.query_all(".list_item, #spread *").length, 0);
  });
});

test("sin sesión: abrir una pantalla interna vuelve al acceso y no pide datos", async () => {
  const state = make_state();
  await with_page(state, async (page) => {
    for (const target of ["write_screen", "chapters_screen", "pages_screen"]) {
      page.click(page.query(`[data-go_to="${target}"]`));
      await page.settle();
      assert_deep_equal(page.visible_screens(), ["login_screen"], target);
    }
    page.click("open_reading_button");
    await page.settle();
    assert_deep_equal(page.visible_screens(), ["login_screen"]);
    page.press("Escape");
    await page.settle();
    assert_deep_equal(page.visible_screens(), ["login_screen"]);
    assert_deep_equal(data_calls(state), []);
  });
});

test("acceso: sin escribir nada avisa y lleva el foco al campo que falta", async () => {
  const state = make_state();
  await with_page(state, (page) => {
    page.submit("login_form");
    assert_equal(
      page.text("login_error"),
      "Escribe tu correo y tu contraseña.",
    );
    assert_equal(page.element("login_error").hidden, false);
    assert_equal(page.doc.activeElement.id, "login_email");

    page.type("login_email", "ana@example.test");
    page.submit("login_form");
    assert_equal(page.doc.activeElement.id, "login_password");
    assert_equal(
      state.notes.filter((item) => item.operation === "signInWithPassword")
        .length,
      0,
    );
  });
});

test("acceso: una contraseña equivocada avisa, deja el botón listo y se queda en el acceso", async () => {
  const state = make_state();
  await with_page(state, async (page) => {
    page.type("login_email", ANA.email);
    page.type("login_password", "otra-clave");
    page.submit("login_form");
    await page.wait_for(
      () => !page.element("login_error").hidden,
      "the error",
    );
    assert_equal(page.text("login_error"), "Correo o contraseña incorrectos.");
    assert_equal(page.element("login_submit").textContent, "Entrar");
    assert_equal(page.element("login_submit").disabled, false);
    assert_deep_equal(page.visible_screens(), ["login_screen"]);
    const password = page.element("login_password");
    assert_equal(password.selectionStart, 0);
    assert_equal(password.selectionEnd, "otra-clave".length);
    assert_deep_equal(data_calls(state), []);
  });
});

test("acceso: entrar con una cuenta inventada muestra el inicio con el nombre del perfil", async () => {
  const state = make_state();
  await with_page(state, async (page) => {
    await page.sign_in(ANA);
    assert_deep_equal(page.visible_screens(), ["home_screen"]);
    assert_equal(page.text("home_greeting"), "Hola, Ana.");
    assert_equal(page.element("login_error").hidden, true);
  });
  await with_page(make_state(), async (page) => {
    await page.sign_in(BETO);
    assert_equal(page.text("home_greeting"), "Hola, Beto.");
  });
});

test("acceso: sin nombre en el perfil el saludo es «Hola.»", async () => {
  const state = make_state();
  state.tables.profiles = [];
  await with_page(state, async (page) => {
    await page.sign_in(ANA);
    assert_equal(page.text("home_greeting"), "Hola.");
  });
});

test("acceso: los fallos al entrar se traducen a un aviso claro", async () => {
  const cases = [
    [
      { error: { code: "over_request_rate_limit", message: "x" } },
      "Demasiados intentos. Espera un momento e inténtalo de nuevo.",
    ],
    [
      { error: { status: 429, message: "x" } },
      "Demasiados intentos. Espera un momento e inténtalo de nuevo.",
    ],
    [{ error: { message: "Failed to fetch" } }, CONNECTION_MESSAGE],
    [{ error: { message: "Network request failed" } }, CONNECTION_MESSAGE],
    [{ throws: new TypeError("Failed to fetch") }, CONNECTION_MESSAGE],
    [
      { error: { message: "boom" } },
      "No se pudo iniciar sesión. Inténtalo de nuevo.",
    ],
  ];
  const state = make_state();
  await with_page(state, async (page) => {
    for (const [failure, expected] of cases) {
      state.failures.push({
        auth: "signInWithPassword",
        once: true,
        ...failure,
      });
      page.type("login_email", ANA.email);
      page.type("login_password", ANA.password);
      page.submit("login_form");
      await page.wait_for(
        () => page.text("login_error") === expected,
        `"${expected}"`,
      );
      assert_deep_equal(page.visible_screens(), ["login_screen"]);
    }
  });
});

test("con sesión al abrir la página: va directo al inicio, sin pasar por el acceso", async () => {
  const state = make_signed_in_state();
  await with_page(state, async (page) => {
    await page.wait_for(
      () => page.text("home_greeting") === "Hola, Ana.",
      "the greeting",
    );
    assert_deep_equal(page.visible_screens(), ["home_screen"]);
  });
});

test("cerrar sesión: vuelve al acceso y no queda nada del libro en pantalla", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [{
    id: "00000000-0000-4000-8000-000000000001",
    entry_date: "2025-03-01",
    entry_date_end: null,
    title: "Título secreto",
    content: "Texto secreto",
    order_index: 1,
    sort_date: "2025-03-01",
    created_at: "2026-01-01T00:00:01.000Z",
    author_id: ANA.id,
    image_path: null,
  }];
  await with_page(state, async (page) => {
    await page.go_to("pages_screen");
    await page.wait_for(
      () => page.query_all("#pages_list .list_item").length === 1,
      "the list",
    );
    await page.go_to("home_screen");
    page.click("logout_button");
    await page.wait_for(
      () => !page.element("login_screen").hidden,
      "the access screen",
    );
    assert_deep_equal(page.visible_screens(), ["login_screen"]);
    assert_equal(page.element("login_email").value, "");
    assert_equal(page.element("login_password").value, "");
    assert_equal(page.text("home_greeting"), "");
    assert_equal(page.query_all("#pages_list .list_item").length, 0);
    assert_equal(page.element("book_viewport").hidden, true);
    assert_true(
      !page.doc.body.innerText.includes("secreto"),
      "text of the book is still on the page",
    );
    assert_equal(state.session, null);
  });
});

// E-001 regression. The sheet of a chapter is the only view whose description
// carries data of the book (the chapter name).
test("cerrar sesión desde una hoja de capítulo: el indicador y el texto del deslizador quedan vacíos", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [
    make_entry(1, { title: "Título", content: "T" }),
  ];
  state.tables.book_chapters = [
    make_chapter(1, "Capítulo secreto", "2025-01-01"),
  ];
  await with_page(state, async (page) => {
    await page.wait_for(
      () => page.text("home_greeting") === "Hola, Ana.",
      "the greeting",
    );
    page.click("open_reading_button");
    await page.wait_for(
      () => !page.element("book_viewport").hidden,
      "the open book",
    );
    page.type("page_slider", "1");
    await page.wait_for(
      () =>
        page.text("page_indicator").startsWith("Capítulo") &&
        page.element("book").getAttribute("aria-busy") !== "true",
      `the chapter sheet (now "${page.text("page_indicator")}")`,
    );
    assert_true(
      page.element("page_slider").getAttribute("aria-valuetext")
        .includes("secreto"),
      "the slider text names the chapter before signing out",
    );
    await page.go_to("home_screen");
    page.click("logout_button");
    await page.wait_for(
      () => !page.element("login_screen").hidden,
      "the access screen",
    );
    await page.settle();
    assert_equal(page.text("page_indicator"), "");
    assert_equal(
      page.element("page_slider").hasAttribute("aria-valuetext"),
      false,
    );
  });
});

test("cerrar sesión sin red: se pide salir en todos lados y después solo aquí", async () => {
  const state = make_signed_in_state();
  state.failures.push({
    auth: "signOut",
    throws: new TypeError("Failed to fetch"),
    once: true,
  });
  await with_page(state, async (page) => {
    await page.wait_for(
      () => page.text("home_greeting") === "Hola, Ana.",
      "the greeting",
    );
    page.click("logout_button");
    await page.wait_for(
      () => !page.element("login_screen").hidden,
      "the access screen",
    );
    const scopes = state.notes.filter((item) => item.operation === "signOut")
      .map((item) => item.scope);
    assert_deep_equal(scopes, ["global", "local"]);
  });
});

test("la sesión termina en otra pestaña: vuelve al acceso y se vacía lo que había", async () => {
  const state = make_signed_in_state();
  await with_page(state, async (page) => {
    await page.go_to("write_screen");
    page.type("entry_content", "Un texto a medias");
    page.sign_out_elsewhere();
    await page.wait_for(
      () => !page.element("login_screen").hidden,
      "the access screen",
    );
    assert_deep_equal(page.visible_screens(), ["login_screen"]);
    assert_equal(page.element("entry_content").value, "");
  });
});

test("avisos repetidos de la misma sesión no sacan a la persona de su pantalla", async () => {
  const state = make_signed_in_state();
  await with_page(state, async (page) => {
    await page.go_to("write_screen");
    page.type("entry_content", "Sigo escribiendo");

    // The library repeats "signed in" when the tab comes back.
    state.notify_auth("SIGNED_IN");
    await page.settle();
    assert_deep_equal(page.visible_screens(), ["write_screen"]);
    assert_equal(page.element("entry_content").value, "Sigo escribiendo");

    // These two never change the screen, even with no session in the event.
    const session = state.session;
    state.session = null;
    state.notify_auth("TOKEN_REFRESHED");
    state.notify_auth("INITIAL_SESSION");
    await page.settle();
    state.session = session;
    assert_deep_equal(page.visible_screens(), ["write_screen"]);
  });
});

test("Escape vuelve al inicio, salvo mientras se escribe en un campo", async () => {
  const state = make_signed_in_state();
  await with_page(state, async (page) => {
    await page.go_to("write_screen");
    page.press("Escape", { target_id: "entry_content" });
    await page.settle();
    assert_deep_equal(page.visible_screens(), ["write_screen"]);
    page.press("Escape");
    await page.wait_for(
      () => !page.element("home_screen").hidden,
      "the home screen",
    );
    page.press("Escape");
    await page.settle();
    assert_deep_equal(page.visible_screens(), ["home_screen"]);
  });
});

test("contraseña: el ojo la muestra y la oculta, y avisa su estado", async () => {
  const state = make_state();
  await with_page(state, (page) => {
    const password = page.element("login_password");
    const toggle = page.element("toggle_password");
    assert_equal(password.type, "password");
    assert_equal(toggle.getAttribute("aria-pressed"), "false");
    assert_equal(toggle.getAttribute("aria-label"), "Mostrar contraseña");

    page.click(toggle);
    assert_equal(password.type, "text");
    assert_equal(toggle.getAttribute("aria-pressed"), "true");
    assert_equal(toggle.getAttribute("aria-label"), "Ocultar contraseña");
    assert_equal(toggle.firstElementChild.className, "fa-solid fa-eye-slash");

    page.click(toggle);
    assert_equal(password.type, "password");
    assert_equal(toggle.firstElementChild.className, "fa-solid fa-eye");
  });
});

test("navegación: cada botón del inicio lleva a su pantalla y «Volver» regresa", async () => {
  const state = make_signed_in_state();
  await with_page(state, async (page) => {
    for (
      const screen of ["write_screen", "chapters_screen", "pages_screen"]
    ) {
      await page.go_to(screen);
      assert_deep_equal(page.visible_screens(), [screen]);
      await page.go_to("home_screen");
      assert_deep_equal(page.visible_screens(), ["home_screen"]);
    }
  });
});

test("muro de red: solo se bloquean las librerías de la página, y no la de Supabase", async () => {
  const state = make_state();
  await with_page(state, async (page) => {
    await page.sign_in(ANA);
    await page.settle();
    const blocked = page.blocked_addresses();
    assert_true(blocked.length > 0, "nothing was blocked: the wall is not set");
    const hosts = [...new Set(blocked.map(host_of))];
    assert_deep_equal(
      hosts.filter((host) => !LIBRARY_HOSTS.includes(host)),
      [],
    );
    assert_true(
      blocked.every((address) => !address.includes("supabase")),
      "the Supabase library must come from the fake, not from the network",
    );
    assert_true(
      blocked.filter((address) => host_of(address) === "cdn.jsdelivr.net")
        .every((address) => address.includes("three")),
      "the only blocked jsDelivr address is Three.js",
    );
  });
});

test("muro de red: una petición a cualquier otra dirección queda bloqueada", async () => {
  const state = make_state();
  await with_page(state, async (page) => {
    const outcome = await page.win.fetch("https://datos.example.test/libro")
      .then(() => "reached", () => "blocked");
    assert_equal(outcome, "blocked");
    await page.wait_for(
      () =>
        page.blocked_addresses().includes("https://datos.example.test/libro"),
      "the block to be logged",
    );
  });
});

test("anotación de la sesión: el falso solo recibió la consulta de sesión al abrir", async () => {
  const state = make_state();
  await with_page(state, async (page) => {
    await page.settle();
    assert_deep_equal(labels(state), ["auth:getSession"]);
  });
});
