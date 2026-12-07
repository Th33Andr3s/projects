// Extra tests of dates (tester), for the rules that the developer's tests leave
// without a case that tells them apart.
//
// Where the expected values come from: written by hand.
// - A period that starts and ends in the same month of two different years
//   names both years: "5 de marzo de 2025 al 3 de marzo de 2026". Written
//   without the first year it would read as a few days of one month.
// - A corrections file only accepts dates written AAAA-MM-DD with two digits
//   for the month and two for the day, and that exist.
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";
import {
  make_entry,
  make_signed_in_state,
  make_uuid,
  with_page,
} from "./page_driver.js";
import { format_date_range } from "../js/utils.js";

test("periodo: el mismo mes de dos años distintos nombra los dos años", () => {
  assert_equal(
    format_date_range("2025-03-05", "2026-03-03"),
    "5 de marzo de 2025 al 3 de marzo de 2026",
  );
  assert_equal(
    format_date_range("2024-02-29", "2025-02-28"),
    "29 de febrero de 2024 al 28 de febrero de 2025",
  );
});

const DATE_ERROR =
  'Corrección 1: "entry_date" debe ser una fecha real AAAA-MM-DD, o null.';
const BAD_DATES = [
  ["día de una sola cifra", "2025-02-1"],
  ["día de tres cifras", "2025-02-001"],
  ["mes cero", "2025-00-10"],
  ["día cero", "2025-02-00"],
  ["mes trece", "2025-13-01"],
  ["con la hora pegada", "2025-02-10T00:00"],
  ["con espacios", " 2025-02-10"],
];

for (const [name, value] of BAD_DATES) {
  test(`correcciones: rechaza una fecha con ${name}`, async () => {
    const state = make_signed_in_state();
    state.tables.book_entries = [make_entry(1)];
    await with_page(state, async (page) => {
      await page.go_to("pages_screen");
      await page.wait_for(
        () => page.text("pages_summary").startsWith("Páginas del libro ("),
        "the list",
      );
      await page.review_corrections({
        format: "book_life_corrections",
        version: 1,
        entries: [{ id: make_uuid(1), entry_date: value }],
      });
      assert_deep_equal(page.correction_errors(), [DATE_ERROR]);
      assert_equal(page.element("import_preview").hidden, true);
    });
  });
}

test("correcciones: acepta el 1 de enero y el 31 de diciembre con ceros a la izquierda", async () => {
  for (const value of ["2025-01-01", "2025-12-31"]) {
    const state = make_signed_in_state();
    state.tables.book_entries = [make_entry(1, { entry_date: "2025-06-15" })];
    await with_page(state, async (page) => {
      await page.go_to("pages_screen");
      await page.wait_for(
        () => page.text("pages_summary").startsWith("Páginas del libro ("),
        "the list",
      );
      await page.review_corrections({
        format: "book_life_corrections",
        version: 1,
        entries: [{ id: make_uuid(1), entry_date: value }],
      });
      assert_deep_equal(page.correction_errors(), []);
      assert_equal(page.element("import_preview").hidden, false);
    });
  }
});
