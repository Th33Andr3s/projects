// Utilities shared by the write and pages screens. What lives here belongs to
// no screen in particular: dates, error messages, DOM elements and the
// confirmation dialog.

// Turns a Supabase or network error into a clear message for the person.
export function describe_error(error) {
  const text = String(error?.message || "").toLowerCase();
  if (
    text.includes("fetch") || text.includes("network") ||
    text.includes("load failed")
  ) {
    return "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";
  }
  if (error?.code === "42501") {
    return "No tienes permiso para hacer esto.";
  }
  if (text.includes("jwt") || error?.code === "PGRST301") {
    return "Tu sesión expiró. Cierra sesión y vuelve a entrar.";
  }
  return "Algo salió mal. Inténtalo de nuevo en un momento.";
}

// Today's date in the person's time zone, in YYYY-MM-DD format for the date
// field.
export function get_today_iso() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

// The date is built from its parts so that the time zone does not shift it by a
// day.
export function format_date(iso_date) {
  const [year, month, day] = iso_date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// Text to show a date, a period or the lack of a date. Examples: "12 de marzo
// de 2025", "1 al 3 de octubre de 2026", "1 de septiembre al 3 de octubre de
// 2026".
export function format_date_range(start_iso, end_iso) {
  if (!start_iso) return "Sin fecha";
  if (!end_iso) return format_date(start_iso);

  const [start_year, start_month, start_day] = start_iso.split("-").map(Number);
  const [end_year, end_month, end_day] = end_iso.split("-").map(Number);
  const month_name = (year, month) =>
    new Date(year, month - 1, 1).toLocaleDateString("es", { month: "long" });

  if (start_year === end_year && start_month === end_month) {
    return `${start_day} al ${end_day} de ${
      month_name(end_year, end_month)
    } de ${end_year}`;
  }
  if (start_year === end_year) {
    return `${start_day} de ${
      month_name(start_year, start_month)
    } al ${end_day} de ${month_name(end_year, end_month)} de ${end_year}`;
  }
  return `${format_date(start_iso)} al ${format_date(end_iso)}`;
}

// Validates and normalizes the optional dates of a text: a date, a period or
// none. A period that starts and ends on the same day is saved as a single
// date.
export function normalize_date_range(start_iso, end_iso) {
  const entry_date = start_iso || null;
  let entry_date_end = end_iso || null;

  if (entry_date_end && !entry_date) {
    return { error: "Para un periodo, pon también la fecha de inicio." };
  }
  // ISO dates (YYYY-MM-DD) sort correctly when compared as text.
  if (entry_date_end && entry_date_end < entry_date) {
    return { error: "La fecha final no puede ser anterior a la inicial." };
  }
  if (entry_date_end === entry_date) entry_date_end = null;

  return { entry_date, entry_date_end, error: "" };
}

// Links the "Hasta" field with the main date field:
// - while there is no main date, "Hasta" stays disabled and empty;
// - the calendar of "Hasta" does not allow choosing dates before the main one
//   (min attribute);
// - if the main date changes and leaves "Hasta" ahead of it, "Hasta" is
//   emptied.
// Returns the function that synchronizes the state; it has to be called after
// changing values from code.
export function link_date_range_inputs(start_input, end_input) {
  const sync = () => {
    const start_value = start_input.value;
    end_input.disabled = !start_value;
    if (start_value) end_input.min = start_value;
    else end_input.removeAttribute("min");
    // ISO dates (YYYY-MM-DD) sort correctly when compared as text.
    if (!start_value || (end_input.value && end_input.value < start_value)) {
      end_input.value = "";
    }
  };
  start_input.addEventListener("input", sync);
  start_input.addEventListener("change", sync);
  sync();
  return sync;
}

// Reading order of the book, applied in the database: by the date of the page
// or, if it has no date, by the day it was saved (sort_date column); on a tie,
// by the moment it was saved and then order_index. Sorting in the database
// makes it possible to ask for only a chunk of the book instead of downloading
// all of it.
export function order_book(query, ascending) {
  return query
    .order("sort_date", { ascending })
    .order("created_at", { ascending })
    .order("order_index", { ascending });
}

// Messages and requests that pass from one screen to another (for example,
// "edit this page"). They are read only once: whoever takes them deletes them.
const handoff = { edit_entry: null, notice: "" };

export function set_edit_request(entry) {
  handoff.edit_entry = entry;
}

export function take_edit_request() {
  const entry = handoff.edit_entry;
  handoff.edit_entry = null;
  return entry;
}

export function set_notice(text) {
  handoff.notice = text;
}

export function take_notice() {
  const text = handoff.notice;
  handoff.notice = "";
  return text;
}

export function create_element(tag_name, class_name, text) {
  const element = document.createElement(tag_name);
  if (class_name) element.className = class_name;
  // textContent and not innerHTML: the person's text is never interpreted as
  // HTML.
  if (text !== undefined) element.textContent = text;
  return element;
}

// Small button with an icon. The id of the element it refers to travels in
// data-item_id.
export function create_action_button(
  label,
  icon_class,
  action,
  item_id,
  extra_class = "",
) {
  const button = create_element(
    "button",
    `button button_secondary button_small ${extra_class}`.trim(),
  );
  button.type = "button";
  button.dataset.action = action;
  button.dataset.item_id = item_id;
  const icon = create_element("i", `fa-solid ${icon_class}`);
  icon.setAttribute("aria-hidden", "true");
  button.append(icon, ` ${label}`);
  return button;
}

// Expands or clamps a long text and updates the button that controls it.
export function toggle_content(button) {
  const content = button.closest(".list_item").querySelector(
    ".list_item_content",
  );
  const is_expanded = content.classList.toggle("is_clamped") === false;
  button.setAttribute("aria-expanded", String(is_expanded));
  const icon = create_element(
    "i",
    `fa-solid ${is_expanded ? "fa-chevron-up" : "fa-chevron-down"}`,
  );
  icon.setAttribute("aria-hidden", "true");
  button.replaceChildren(
    icon,
    is_expanded ? " Mostrar menos" : " Leer completo",
  );
}

// Confirmation dialog. It returns true only if the person confirms; Escape or
// Cancel return false. It answers the buttons and Escape directly, without
// depending on the "close" event.
export function ask_confirmation({ title, text, confirm_label }) {
  const dialog = document.getElementById("confirm_dialog");
  const confirm_button = dialog.querySelector('[value="confirm"]');
  const cancel_button = dialog.querySelector('[value="cancel"]');
  document.getElementById("confirm_title").textContent = title;
  document.getElementById("confirm_text").textContent = text;
  confirm_button.textContent = confirm_label;

  return new Promise((resolve) => {
    const listeners = new AbortController();

    const finish = (confirmed) => {
      listeners.abort();
      if (dialog.open) dialog.close();
      resolve(confirmed);
    };

    const options = { signal: listeners.signal };
    confirm_button.addEventListener("click", (event) => {
      event.preventDefault();
      finish(true);
    }, options);
    cancel_button.addEventListener("click", (event) => {
      event.preventDefault();
      finish(false);
    }, options);
    // Escape closes the dialog natively and announces it with "cancel".
    dialog.addEventListener("cancel", () => finish(false), options);
    // In case it is closed in any other way.
    dialog.addEventListener("close", () => finish(false), options);

    dialog.showModal();
  });
}
