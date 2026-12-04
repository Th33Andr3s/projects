// Quotes and bills: startup, navigation between the five sections and wiring of
// the views. The rules (totals, numbering, statuses, backup) live in
// document_model.js; the PDF, in pdf_writer.js and document_layout.js.
import { start_scene } from "./animations.js";
import { hooks } from "./navigation.js";
import { load_data, on_save_failure, save_now } from "./store.js";
import { by_id } from "./ui_helpers.js";
import {
  export_data,
  init_business,
  render_business,
  show_welcome,
} from "./view_business.js";
import {
  init_documents,
  render_documents,
  render_reminder,
} from "./view_documents.js";
import {
  close_editor,
  init_editor,
  is_editor_open,
  open_editor,
  refresh_editor_clients,
} from "./view_editor.js";
import { init_lists, render_clients, render_products } from "./view_lists.js";
import { init_summary, render_summary } from "./view_summary.js";

const VIEWS = ["documents", "clients", "catalog", "summary", "business"];
const RENDERERS = {
  documents: render_documents,
  clients: render_clients,
  catalog: render_products,
  summary: render_summary,
  business: render_business,
};

let current_view = "documents";

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

function show_view(name) {
  current_view = name;
  document.querySelectorAll(".tab").forEach((tab) => {
    const is_active = tab.dataset.view === name;
    tab.setAttribute("aria-selected", String(is_active));
    // Only the active tab is in the Tab order; the arrow keys move to the
    // others.
    tab.tabIndex = is_active ? 0 : -1;
  });
  VIEWS.forEach((view) => (by_id(`view_${view}`).hidden = view !== name));
  RENDERERS[name]();
}

function handle_tab_keydown(event) {
  const index = VIEWS.indexOf(current_view);
  const last = VIEWS.length - 1;
  const next = {
    ArrowRight: index === last ? 0 : index + 1,
    ArrowLeft: index === 0 ? last : index - 1,
    Home: 0,
    End: last,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  show_view(VIEWS[next]);
  by_id(`tab_${VIEWS[next]}`).focus();
}

// Redraws everything (after importing a backup): if a document was open, it
// goes back to the list
function refresh_all() {
  if (is_editor_open()) close_editor();
  RENDERERS[current_view]();
}

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

function connect() {
  hooks.go_to_view = (name, focus_id = null) => {
    show_view(name);
    if (focus_id) by_id(focus_id).focus();
  };
  hooks.open_document = (id) => {
    show_view("documents");
    open_editor(id);
  };
  hooks.refresh_all = refresh_all;
  hooks.refresh_reminder = render_reminder;
  hooks.refresh_clients = () => {
    render_clients();
    refresh_editor_clients();
  };
  hooks.refresh_products = render_products;
}

function setup_events() {
  document.querySelectorAll(".tab").forEach((tab) =>
    tab.addEventListener("click", () => show_view(tab.dataset.view))
  );
  document.querySelector(".tabs").addEventListener(
    "keydown",
    handle_tab_keydown,
  );
  by_id("storage_export_button").addEventListener("click", () => export_data());
  by_id("reminder_export_button").addEventListener(
    "click",
    () => export_data(),
  );
  // What was typed last is saved even if the tab is closed before the 300 ms
  // wait ends
  globalThis.addEventListener("pagehide", save_now);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save_now();
  });
}

on_save_failure(() => (by_id("storage_strip").hidden = false));
const first_time = load_data();
connect();
init_business();
init_lists();
init_summary();
init_documents();
init_editor();
setup_events();
render_business();
if (first_time) {
  // The first time it starts at «Mi negocio», with a welcome notice
  show_view("business");
  show_welcome();
} else {
  show_view("documents");
}
// The background is decorative: it is set up without waiting and the page
// already works while it loads.
start_scene(by_id("scene_canvas"));
