// Pieces shared by the tables of the page: the filter bar (search box, lists
// and checkboxes), the "Descargar" menu that sits apart from the table and the
// writing of CSV files (with ";" and a decimal comma, as Excel in Spanish
// expects).

import { normalize_search_text } from "./format.js";

export function make(tag, class_name, text) {
  const element = document.createElement(tag);
  if (class_name) element.className = class_name;
  if (text !== undefined) element.textContent = text;
  return element;
}

function make_icon(name) {
  const icon = make("i", `fa-solid ${name}`);
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

// ---------- Filter bar ----------
// `filters`: a list of { kind: "search" | "select" | "check", label,
// placeholder?, options?: [[value, text]] }. Returns the bar, a function that
// reads the values ({ search, select_n, check_n }) and `on_change(callback)` to
// learn of any change.
export function make_filter_bar(filters) {
  const bar = make("div", "filter_bar");
  const controls = [];
  const listeners = [];
  const notify = () => listeners.forEach((listener) => listener());
  filters.forEach((filter, index) => {
    const wrapper = make("label", `filter_field filter_${filter.kind}`);
    let input;
    if (filter.kind === "search") {
      wrapper.append(make("span", "filter_label", filter.label));
      input = make("input", "filter_input");
      input.type = "search";
      input.placeholder = filter.placeholder || "";
      input.autocomplete = "off";
      input.addEventListener("input", notify);
      wrapper.append(input);
    } else if (filter.kind === "select") {
      wrapper.append(make("span", "filter_label", filter.label));
      input = make("select", "table_select");
      filter.options.forEach(([value, text]) => {
        const option = make("option", "", text);
        option.value = value;
        input.append(option);
      });
      input.addEventListener("change", notify);
      wrapper.append(input);
    } else {
      input = make("input");
      input.type = "checkbox";
      input.addEventListener("change", notify);
      wrapper.append(input, make("span", "", filter.label));
    }
    controls[index] = { filter, input };
    bar.append(wrapper);
  });
  return {
    bar,
    on_change(listener) {
      listeners.push(listener);
    },
    // What the person typed or picked, in the order of `filters`: normalized
    // text (without accents or capitals), chosen value or yes/no
    values() {
      return controls.map(({ filter, input }) => {
        if (filter.kind === "search") return normalize_search_text(input.value);
        if (filter.kind === "select") return input.value;
        return input.checked;
      });
    },
    reset() {
      controls.forEach(({ filter, input }) => {
        if (filter.kind === "check") input.checked = false;
        else input.value = filter.kind === "select" ? filter.options[0][0] : "";
      });
      notify();
    },
  };
}

// A text matches the search if all its words appear (ignoring accents and
// capitals)
export function matches_search(normalized_query, text) {
  if (normalized_query === "") return true;
  const haystack = normalize_search_text(text);
  return normalized_query.split(/\s+/).every((word) => haystack.includes(word));
}

// ---------- Download menu ----------
// A small "Descargar" button that opens a short list of files. It sits beside
// the title of the table, not inside it. `items`: [{ label, hint, run }]. It
// closes when something is picked, with Escape or when tapping outside.
export function make_download_menu(items) {
  const details = make("details", "download_menu");
  const summary = make(
    "summary",
    "text_button text_button_small download_summary",
  );
  summary.append(
    make_icon("fa-file-arrow-down"),
    make("span", "", "Descargar"),
    make_icon("fa-chevron-down"),
  );
  const list = make("ul", "download_list");
  items.forEach((item) => {
    const entry = make("li");
    const button = make("button", "download_item");
    button.type = "button";
    button.append(make("strong", "", item.label), make("small", "", item.hint));
    button.addEventListener("click", () => {
      details.open = false;
      summary.focus();
      item.run();
    });
    entry.append(button);
    list.append(entry);
  });
  details.append(summary, list);
  details.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && details.open) {
      details.open = false;
      summary.focus();
      event.stopPropagation();
    }
  });
  document.addEventListener("click", (event) => {
    if (details.open && !details.contains(event.target)) details.open = false;
  });
  return details;
}

// ---------- CSV ----------
const SEPARATOR = ";";

// A CSV cell: quoted if it contains a separator, quotes or line breaks
function csv_cell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// A percentage with a decimal comma, as Excel in Spanish expects
export function decimal_percent(ratio) {
  return ratio === null ? "" : (ratio * 100).toFixed(1).replace(".", ",");
}

// How many rows are gathered in each chunk of the file
const CSV_CHUNK_ROWS = 5000;

// `lines` can be a list or a generator of rows (lists of cells). The file is
// built in chunks, so a history of hundreds of thousands of rows is not
// gathered into a single giant text.
export function download_csv(file_name, lines) {
  // The BOM makes Excel open the accents correctly
  const parts = ["\ufeff"];
  let chunk = [];
  for (const line of lines) {
    chunk.push(line.map(csv_cell).join(SEPARATOR));
    if (chunk.length >= CSV_CHUNK_ROWS) {
      parts.push(chunk.join("\r\n") + "\r\n");
      chunk = [];
    }
  }
  if (chunk.length > 0) parts.push(chunk.join("\r\n") + "\r\n");
  const url = URL.createObjectURL(
    new Blob(parts, { type: "text/csv;charset=utf-8" }),
  );
  const link = make("a");
  link.href = url;
  link.download = file_name;
  document.body.append(link);
  link.click();
  link.remove();
  globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A bar with the title on the left and, if there is one, the download menu on
// the right
export function make_table_header(title, download_menu) {
  const header = make("div", "table_header");
  header.append(make("h3", "table_title", title));
  if (download_menu) header.append(download_menu);
  return header;
}
