// Tests of the accessible names of the controls, through the real page
// (index.html and the screens of js/) against the fake Supabase client.
//
// Written by the tester. The rule they protect (guide D.3 and W-26, CLAUDE.md
// 1.5): every control a person can use, and every image with meaning, has a
// name that a screen reader can say; what is decorative is hidden from it.
//
// Where the expected values come from: the rule above. A control passes if it
// has any of: `aria-label`, `aria-labelledby` that points to an element with
// text, a `<label>` for it (or around it), visible text of its own (the text
// of icons marked `aria-hidden` does not count), or, for an image, an `alt`
// attribute. This is a check of the DOM, not of the real accessibility tree of
// the browser: it can miss a name that the browser builds in another way and it
// does not replace a test with a real screen reader (not done, see the report).
import { assert_deep_equal, test } from "./test_runner.js";
import {
  make_chapter,
  make_entry,
  make_signed_in_state,
  make_state,
  with_page,
} from "./page_driver.js";

const CONTROLS = "button, a[href], input, select, textarea, [role='button']";

function text_without_hidden_parts(element) {
  let text = "";
  const walk = (node) => {
    if (node.nodeType === 3) {
      text += node.textContent;
    } else if (
      node.nodeType === 1 && node.getAttribute("aria-hidden") !== "true"
    ) {
      node.childNodes.forEach(walk);
    }
  };
  element.childNodes.forEach(walk);
  return text.trim();
}

function accessible_name(element, doc) {
  const label = element.getAttribute("aria-label");
  if (label && label.trim()) return label.trim();
  const labelled_by = element.getAttribute("aria-labelledby");
  if (labelled_by) {
    const text = labelled_by.split(/\s+/)
      .map((id) => doc.getElementById(id))
      .filter(Boolean)
      .map((target) => text_without_hidden_parts(target))
      .join(" ")
      .trim();
    if (text) return text;
  }
  if (element.id) {
    const label_for = doc.querySelector(`label[for="${element.id}"]`);
    if (label_for && text_without_hidden_parts(label_for)) {
      return text_without_hidden_parts(label_for);
    }
  }
  const wrapping = element.closest("label");
  if (wrapping && text_without_hidden_parts(wrapping)) {
    return text_without_hidden_parts(wrapping);
  }
  if (
    element.tagName === "INPUT" && ["button", "submit"].includes(element.type)
  ) {
    return element.value.trim();
  }
  return text_without_hidden_parts(element);
}

// A control counts only if a person could meet it: not hidden by `hidden`,
// not inside a closed dialog, and not `type="hidden"`.
function is_reachable(element) {
  if (element.type === "hidden") return false;
  if (element.closest("[hidden], [inert]")) return false;
  const dialog = element.closest("dialog");
  if (dialog && !dialog.open) return false;
  return true;
}

function nameless_controls(page) {
  const found = [];
  for (const element of page.query_all(CONTROLS)) {
    if (!is_reachable(element)) continue;
    if (!accessible_name(element, page.doc)) {
      found.push(element.outerHTML.slice(0, 120));
    }
  }
  for (const image of page.query_all("img")) {
    if (!is_reachable(image)) continue;
    if (!image.hasAttribute("alt")) found.push(image.outerHTML.slice(0, 120));
  }
  return found;
}

const SCREENS = [
  "home_screen",
  "write_screen",
  "pages_screen",
  "chapters_screen",
];

test("nombres accesibles: la pantalla de acceso no tiene controles sin nombre", async () => {
  await with_page(make_state(), async (page) => {
    await page.settle();
    assert_deep_equal(nameless_controls(page), []);
  });
});

for (const screen_id of SCREENS) {
  test(`nombres accesibles: ${screen_id} no tiene controles sin nombre`, async () => {
    const state = make_signed_in_state();
    state.tables.book_entries = [make_entry(1), make_entry(2)];
    state.tables.book_chapters = [make_chapter(1, "Primavera", "2025-01-01")];
    await with_page(state, async (page) => {
      if (screen_id !== "home_screen") await page.go_to(screen_id);
      await page.settle();
      await page.settle();
      assert_deep_equal(nameless_controls(page), []);
    });
  });
}

test("nombres accesibles: la lectura del libro no tiene controles sin nombre", async () => {
  const state = make_signed_in_state();
  state.tables.book_entries = [make_entry(1), make_entry(2)];
  await with_page(state, async (page) => {
    page.click("open_reading_button");
    await page.wait_for(
      () =>
        !page.element("book_viewport").hidden &&
        page.text("page_indicator") !== "",
      "the open book",
    );
    assert_deep_equal(nameless_controls(page), []);
  });
});
