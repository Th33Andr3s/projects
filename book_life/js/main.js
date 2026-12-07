// Application start-up and navigation between screens. Privacy rule: without a
// session only the sign-in screen can be seen.
import {
  get_current_session,
  get_display_name,
  on_session_change,
  sign_in,
  sign_out,
} from "./auth.js";
import {
  add_card_sparkles,
  burst_hearts,
  land_book_animation,
  open_book_animation,
  peek_book_animation,
  release_book_animation,
  set_home_book_slot,
  set_scene_mode,
  start_scene,
} from "./animations.js";
import {
  clear_unsent_text,
  init_write,
  on_write_shown,
  set_current_user,
} from "./write.js";
import { init_pages, on_pages_shown, reset_pages } from "./pages.js";
import {
  init_chapters,
  on_chapters_shown,
  reset_chapters,
} from "./chapters.js";
import {
  init_cover,
  on_cover_panel_shown,
  refresh_home_book_cover,
  reset_cover,
} from "./cover.js";
import { clear_photo_cache } from "./images.js";
import { init_book, on_read_shown, reset_book } from "./book.js";

const HOME_SCREEN = "home_screen";
const LOGIN_SCREEN = "login_screen";
const LOADING_SCREEN = "loading_screen";
const READ_SCREEN = "read_screen";

// Timings of the opening of the book for reading. They must match the
// transitions in styles.css (.is_leaving of the home screen and .is_arriving of
// the reading).
const HOME_FADE_MILLISECONDS = 350;
const READER_FADE_MILLISECONDS = 650;

const screen_elements = document.querySelectorAll(".screen");
const login_form = document.getElementById("login_form");
const login_email = document.getElementById("login_email");
const login_password = document.getElementById("login_password");
const login_error = document.getElementById("login_error");
const login_submit = document.getElementById("login_submit");
const toggle_password = document.getElementById("toggle_password");
const home_greeting = document.getElementById("home_greeting");
const logout_button = document.getElementById("logout_button");
const home_book_button = document.getElementById("home_book_button");
const open_reading_button = document.getElementById("open_reading_button");
const home_screen = document.getElementById(HOME_SCREEN);
const reader_screen = document.getElementById(READ_SCREEN);
const reader_viewport = document.getElementById("book_viewport");
const reader_book = document.getElementById("book");

let is_signed_in = false;
let current_user_id = null;
let is_opening_book = false;

// What to do each time a screen that loads or prepares data is opened.
const screen_hooks = {
  write_screen: on_write_shown,
  pages_screen: () => {
    on_cover_panel_shown();
    return on_pages_shown();
  },
  chapters_screen: on_chapters_shown,
  read_screen: on_read_shown,
};

// Shows a single screen and moves the focus to its title for keyboard and
// screen readers. With keep_book the 3D book is not hidden: the opening to read
// uses it, and it fades it out at the end. Returns whatever the screen takes to
// get ready (for example, the reading while the book loads).
function show_screen(screen_id, { keep_book = false } = {}) {
  screen_elements.forEach((screen) => {
    screen.hidden = screen.id !== screen_id;
  });
  // The background changes according to the screen: hearts and stars on the way
  // in, rose petals inside.
  const is_entry_screen = screen_id === LOGIN_SCREEN ||
    screen_id === LOADING_SCREEN;
  set_scene_mode(is_entry_screen ? "login" : "home");
  // The 3D book is only drawn while the home screen is shown, in the place its
  // button takes up.
  if (!keep_book) {
    set_home_book_slot(screen_id === HOME_SCREEN ? home_book_button : null);
  }
  const heading = document.querySelector(`#${screen_id} [tabindex="-1"]`);
  if (heading) heading.focus({ preventScroll: true });
  globalThis.scrollTo(0, 0);
  const hook = screen_hooks[screen_id];
  return hook ? hook() : undefined;
}

// When the book is tapped: it opens the cover to show its first page, with
// fireworks, and closes. It does not change screen or size: the reading opens
// only with the "Leer el libro" button.
async function show_first_page() {
  if (is_opening_book) return;
  await peek_book_animation();
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

// Opens the book to read, only with the "Leer el libro" button. The 3D book
// opens the cover while the home screen fades out and the reading loads unseen.
// Then the 3D slides until it sits right over the real book, the reading
// (leaves, buttons and texts) appears on top and the 3D fades away: there is no
// abrupt change between one and the other. Without 3D animation (reduced
// motion, no WebGL, hidden tab) it goes straight to the reading.
async function open_reading() {
  if (is_opening_book) return;
  const cover_opening = open_book_animation();
  if (!cover_opening) {
    go_to(READ_SCREEN);
    return;
  }

  is_opening_book = true;
  // If in the meantime the person went to another screen or signed out, the
  // opening is abandoned.
  try {
    home_screen.classList.add("is_leaving");
    await wait(HOME_FADE_MILLISECONDS);
    if (!is_signed_in || home_screen.hidden) return;

    reader_screen.classList.add("is_arriving");
    const reader_ready = go_to(READ_SCREEN, { keep_book: true });
    await Promise.all([cover_opening, reader_ready]);
    if (!is_signed_in || reader_screen.hidden) return;

    // If the book could not be shown (empty or with an error) there is nowhere
    // to land: it just fades away
    if (!reader_viewport.hidden) await land_book_animation(reader_book);
    if (!is_signed_in || reader_screen.hidden) return;

    reader_screen.classList.remove("is_arriving");
    await wait(READER_FADE_MILLISECONDS);
  } finally {
    is_opening_book = false;
    home_screen.classList.remove("is_leaving");
    reader_screen.classList.remove("is_arriving");
    // The 3D book fades away at the end, or if the opening was abandoned, so
    // that it is not left floating. If the person already went back to the home
    // screen, that book is the new one and is not touched.
    if (home_screen.hidden) release_book_animation();
  }
}

// Screens that require a session. If someone tries to open them without one,
// they go back to sign-in.
function go_to(screen_id, options) {
  if (!is_signed_in && screen_id !== LOGIN_SCREEN) {
    show_screen(LOGIN_SCREEN);
    return undefined;
  }
  return show_screen(screen_id, options);
}

function show_login_error(message) {
  login_error.textContent = message;
  login_error.hidden = false;
}

function clear_login_error() {
  login_error.textContent = "";
  login_error.hidden = true;
}

// Applies the session state to the interface. It is used at start-up and every
// time the session changes.
async function apply_session(session) {
  if (!session) {
    is_signed_in = false;
    current_user_id = null;
    set_current_user(null);
    reset_pages();
    reset_chapters();
    reset_cover();
    clear_photo_cache();
    reset_book();
    home_greeting.textContent = "";
    login_form.reset();
    show_screen(LOGIN_SCREEN);
    return;
  }

  // Supabase announces "signed in" again when the person returns to the tab. If
  // it is the same person the screen is not touched, so as not to pull them
  // away from what they were writing.
  if (is_signed_in && current_user_id === session.user.id) return;

  is_signed_in = true;
  current_user_id = session.user.id;
  set_current_user(session.user.id);
  const display_name = await get_display_name(session.user.id);
  home_greeting.textContent = display_name ? `Hola, ${display_name}.` : "Hola.";
  show_screen(HOME_SCREEN);
  // The cover of the 3D book (photo and names) arrives later, without making
  // the home screen wait
  refresh_home_book_cover();
}

async function handle_login_submit(event) {
  event.preventDefault();
  clear_login_error();

  const email = login_email.value.trim();
  const password = login_password.value;

  if (!email || !password) {
    show_login_error("Escribe tu correo y tu contraseña.");
    (email ? login_password : login_email).focus();
    return;
  }

  // The button is blocked while the server answers, to avoid double
  // submissions.
  login_submit.disabled = true;
  login_submit.textContent = "Entrando...";

  const result = await sign_in(email, password);

  login_submit.disabled = false;
  login_submit.textContent = "Entrar";

  if (!result.ok) {
    show_login_error(result.message);
    login_password.select();
  }
  // If it went well, on_session_change takes care of changing the screen.
  if (result.ok) burst_hearts();
}

// When signing out on purpose the local copy of whatever had not been sent is
// also deleted.
function handle_logout() {
  clear_unsent_text();
  clear_photo_cache();
  sign_out();
}

function handle_toggle_password() {
  const is_hidden = login_password.type === "password";
  login_password.type = is_hidden ? "text" : "password";
  toggle_password.setAttribute("aria-pressed", String(is_hidden));
  toggle_password.setAttribute(
    "aria-label",
    is_hidden ? "Ocultar contraseña" : "Mostrar contraseña",
  );
  toggle_password.firstElementChild.className = is_hidden
    ? "fa-solid fa-eye-slash"
    : "fa-solid fa-eye";
}

function setup_events() {
  login_form.addEventListener("submit", handle_login_submit);
  toggle_password.addEventListener("click", handle_toggle_password);
  logout_button.addEventListener("click", handle_logout);
  home_book_button.addEventListener("click", show_first_page);
  open_reading_button.addEventListener("click", open_reading);

  // Navigation buttons: each one declares its destination in data-go_to.
  document.querySelectorAll("[data-go_to]").forEach((button) => {
    button.addEventListener("click", () => go_to(button.dataset.go_to));
  });

  // Escape goes back to the home screen from any inner screen.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !is_signed_in) return;
    // Do not interfere with the confirmation dialog or with someone who is
    // typing in a field.
    if (document.querySelector("dialog[open]")) return;
    if (
      event.target instanceof Element &&
      event.target.closest("input, textarea, select")
    ) return;
    const visible_screen = document.querySelector(".screen:not([hidden])");
    if (visible_screen && visible_screen.id !== HOME_SCREEN) go_to(HOME_SCREEN);
  });

  // Sign-out, expiry or sign-in from another tab.
  on_session_change((event, session) => {
    if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
    apply_session(session);
  });
}

async function start_app() {
  document.querySelectorAll(".card").forEach((card) => add_card_sparkles(card));
  // The 3D scene is decorative: the application does not wait for it to load
  // before being shown.
  start_scene(document.getElementById("scene_canvas"));
  init_write({ navigate: go_to });
  init_pages({ navigate: go_to });
  init_chapters();
  init_cover();
  init_book();
  setup_events();
  const session = await get_current_session();
  await apply_session(session);
}

start_app();
