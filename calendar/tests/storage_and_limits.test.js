// Tests of what is saved in localStorage and of the limits, through the real
// page (tests/page_driver.js). Each limit is tested right at the edge and one
// step beyond it: the title of 80 characters, the notes of 500, the years 1900
// to 2200, the 5.000 events and the backup file of 5 MB.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const EVENTS_KEY = "calendar_events";
const VIEW_KEY = "calendar_view";
const MAX_TITLE_LENGTH = 80;
const MAX_NOTES_LENGTH = 500;
const MAX_EVENTS = 5000;
const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

function make_event(changes = {}) {
  return {
    id: "e1",
    title: "Reunión",
    date: "2026-10-14",
    all_day: true,
    start: "",
    end: "",
    color: "green",
    repeat: "none",
    notes: "",
    ...changes,
  };
}

// `count` events far from the month the page shows, so drawing them is cheap.
function many_events(count) {
  return Array.from(
    { length: count },
    (_, index) =>
      make_event({
        id: `e${index}`,
        title: `Evento ${index}`,
        date: "2025-01-01",
      }),
  );
}

const with_events = (...events) => ({ [EVENTS_KEY]: JSON.stringify(events) });
const saved_events = () => JSON.parse(localStorage.getItem(EVENTS_KEY));

// Opens the dialog on 14 October 2026, fills it and saves.
async function add_event(page, fields) {
  await page.click("add_event_button");
  page.set_value("event_title", fields.title ?? "Algo");
  if (fields.date) page.set_value("event_date", fields.date);
  if (fields.notes !== undefined) page.set_value("event_notes", fields.notes);
  await page.click("save_button");
}

function with_today(body, stored = {}) {
  return with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await body(page);
  }, stored);
}

// ---------------------------------------------------------------------------
// Opening the page with what was saved
// ---------------------------------------------------------------------------

test("abre con los eventos guardados", () =>
  with_today(
    (page) => {
      assert_deep_equal(page.texts("#day_events .event_title"), ["Uno"]);
      assert_deep_equal(page.day_marks("2026-10-20"), ["mark color_pink"]);
      assert_true(page.is_hidden("storage_warning"), "no warning");
      assert_true(!page.is_disabled("export_button"), "export is on");
    },
    with_events(
      make_event({ id: "a", title: "Uno" }),
      make_event({ id: "b", title: "Dos", date: "2026-10-20", color: "pink" }),
    ),
  ));

const DAMAGED_EVENTS = [
  ["texto que no es JSON", "{not json"],
  ["un objeto en lugar de una lista", '{"events":[]}'],
  ["null", "null"],
  ["un número", "5"],
  ["una lista de cosas que no son eventos", '[1, "a", null, {"id": 1}]'],
];

for (const [name, text] of DAMAGED_EVENTS) {
  test(`datos dañados (${name}): abre con el calendario vacío y sin aviso`, () =>
    with_today((page) => {
      assert_equal(page.count("#day_events li"), 0);
      assert_true(
        page.is_hidden("storage_warning"),
        "damaged data is not blocked",
      );
      assert_true(page.is_disabled("export_button"), "nothing to export");
    }, { [EVENTS_KEY]: text }));
}

test("de una lista mezclada se salvan los eventos buenos", () =>
  with_today(
    (page) => {
      assert_deep_equal(page.texts("#day_events .event_title"), [
        "Buena",
        "Con color raro",
      ]);
      assert_deep_equal(page.day_marks("2026-10-14"), [
        "mark color_green",
        "mark color_green",
      ]);
    },
    with_events(
      make_event({ id: "a", title: "Buena" }),
      { id: "b", title: "", date: "2026-10-14" },
      make_event({ id: "c", title: "Con color raro", color: "azul" }),
    ),
  ));

test("una clave con otro nombre no se lee", () =>
  with_today((page) => {
    assert_equal(page.count("#day_events li"), 0);
  }, {
    calendar_event: JSON.stringify([make_event()]),
    events: JSON.stringify([make_event()]),
    calendar: JSON.stringify([make_event()]),
  }));

test("abre en la vista que se recordó", () =>
  with_page((page) => {
    assert_equal(page.attribute("tab_upcoming", "aria-selected"), "true");
    assert_true(page.is_hidden("panel_month"), "month is hidden");
    assert_true(!page.is_hidden("panel_upcoming"), "upcoming is shown");
  }, { [VIEW_KEY]: JSON.stringify({ view: "upcoming" }) }));

const DAMAGED_VIEWS = [
  ["texto que no es JSON", "{not json"],
  ["una vista que no existe", '{"view":"semana"}'],
  ["null", "null"],
  ["un número", "5"],
  ["la vista no es un texto", '{"view":["upcoming"]}'],
];

for (const [name, text] of DAMAGED_VIEWS) {
  test(`vista guardada dañada (${name}): abre en Mes`, () =>
    with_page((page) => {
      assert_equal(page.attribute("tab_month", "aria-selected"), "true");
      assert_true(!page.is_hidden("panel_month"), "month is shown");
    }, { [VIEW_KEY]: text }));
}

// ---------------------------------------------------------------------------
// What is saved
// ---------------------------------------------------------------------------

test("la vista se guarda al abrir y al cambiar, bajo calendar_view", () =>
  with_today(async (page) => {
    assert_deep_equal(JSON.parse(localStorage.getItem(VIEW_KEY)), {
      view: "month",
    });
    await page.click("tab_upcoming");
    assert_deep_equal(JSON.parse(localStorage.getItem(VIEW_KEY)), {
      view: "upcoming",
    });
  }));

test("los eventos se guardan al instante bajo calendar_events y se vuelven a abrir iguales", async () => {
  let written;
  await with_today(async (page) => {
    assert_equal(localStorage.getItem(EVENTS_KEY), null);
    await add_event(page, { title: "Uno", notes: "nota" });
    await add_event(page, { title: "Dos", date: "2026-10-20" });
    written = localStorage.getItem(EVENTS_KEY);
    assert_deep_equal(saved_events().map((event) => event.title), [
      "Uno",
      "Dos",
    ]);
  });
  await with_today((page) => {
    assert_deep_equal(page.texts("#day_events .event_title"), ["Uno"]);
    assert_deep_equal(page.day_marks("2026-10-20"), ["mark color_green"]);
  }, { [EVENTS_KEY]: written });
});

test("cada evento guardado trae su identificador, de 64 caracteres como máximo y distinto", () =>
  with_today(async (page) => {
    for (const title of ["Uno", "Dos", "Tres"]) {
      await add_event(page, { title });
    }
    const ids = saved_events().map((event) => event.id);
    assert_equal(new Set(ids).size, 3);
    assert_true(
      ids.every((id) =>
        typeof id === "string" && id.length > 0 && id.length <= 64
      ),
      "valid ids",
    );
  }));

test("si el navegador no deja guardar, avisa una vez y el calendario sigue funcionando", () =>
  with_today(async (page) => {
    assert_true(page.is_hidden("storage_warning"), "no warning at first");
    page.block_storage();
    await add_event(page, { title: "Uno" });
    assert_true(!page.is_hidden("storage_warning"), "the warning is shown");
    assert_equal(
      page.text("storage_warning").replace(/\s+/g, " ").trim(),
      "Tu navegador no permite guardar. Los eventos se perderán al cerrar la página.",
    );
    assert_deep_equal(page.texts("#day_events .event_title"), ["Uno"]);
    assert_equal(localStorage.getItem(EVENTS_KEY), null);
    await add_event(page, { title: "Dos" });
    // Same day: they are listed by title.
    assert_deep_equal(page.texts("#day_events .event_title"), ["Dos", "Uno"]);
  }));

// ---------------------------------------------------------------------------
// Limits: title of 80, notes of 500 and years 1900 to 2200
// ---------------------------------------------------------------------------

test("un título de 80 caracteres se guarda entero y uno de 81 se guarda en 80", () =>
  with_today(async (page) => {
    await add_event(page, { title: "t".repeat(MAX_TITLE_LENGTH) });
    await add_event(page, { title: "u".repeat(MAX_TITLE_LENGTH + 1) });
    const [first, second] = saved_events();
    assert_equal(first.title, "t".repeat(MAX_TITLE_LENGTH));
    assert_equal(second.title, "u".repeat(MAX_TITLE_LENGTH));
    assert_equal(
      page.attribute("event_title", "maxlength"),
      String(MAX_TITLE_LENGTH),
    );
  }));

test("las notas de 500 caracteres se guardan enteras y las de 501 se guardan en 500", () =>
  with_today(async (page) => {
    await add_event(page, { title: "a", notes: "n".repeat(MAX_NOTES_LENGTH) });
    await add_event(page, {
      title: "b",
      notes: "m".repeat(MAX_NOTES_LENGTH + 1),
    });
    const [first, second] = saved_events();
    assert_equal(first.notes.length, MAX_NOTES_LENGTH);
    assert_equal(second.notes, "m".repeat(MAX_NOTES_LENGTH));
    assert_equal(
      page.attribute("event_notes", "maxlength"),
      String(MAX_NOTES_LENGTH),
    );
  }));

test("los años de 1900 y 2200 sirven y los de 1899 y 2201 no", () =>
  with_today(async (page) => {
    for (
      const [date, works] of [
        ["1899-12-31", false],
        ["1900-01-01", true],
        ["2200-12-31", true],
        ["2201-01-01", false],
      ]
    ) {
      await page.click("add_event_button");
      page.set_value("event_title", date);
      page.set_value("event_date", date);
      await page.click("save_button");
      assert_equal(page.is_open("event_dialog"), !works, date);
      if (!works) {
        assert_equal(page.text("event_date_error"), "Elige una fecha.", date);
        await page.click("cancel_button");
      }
    }
    assert_deep_equal(saved_events().map((event) => event.date), [
      "1900-01-01",
      "2200-12-31",
    ]);
  }));

// ---------------------------------------------------------------------------
// Limit: 5.000 events
// ---------------------------------------------------------------------------

const AT_THE_LIMIT_MESSAGE =
  "Llegaste al máximo de 5.000 eventos. Borra alguno para agregar otro.";

test("con 4.999 eventos se puede agregar el 5.000 y con 5.000 ya no", () =>
  with_today(async (page) => {
    await add_event(page, { title: "El que llena" });
    assert_true(!page.is_open("event_dialog"), "the 5.000th is saved");
    assert_equal(saved_events().length, MAX_EVENTS);

    await add_event(page, { title: "El que sobra" });
    assert_true(page.is_open("event_dialog"), "the dialog stays open");
    assert_equal(page.text("event_title_error"), AT_THE_LIMIT_MESSAGE);
    assert_equal(page.focused_id(), "event_title");
    assert_equal(saved_events().length, MAX_EVENTS);
  }, { [EVENTS_KEY]: JSON.stringify(many_events(MAX_EVENTS - 1)) }));

test("con 5.000 eventos, editar uno sigue sirviendo y borrar deja agregar otro", () =>
  with_today(async (page) => {
    await page.click_event("Hoy");
    page.set_value("event_title", "Hoy cambiado");
    await page.click("save_button");
    assert_true(!page.is_open("event_dialog"), "editing is allowed");
    assert_equal(saved_events().length, MAX_EVENTS);
    assert_equal(saved_events().at(-1).title, "Hoy cambiado");

    await page.click_event("Hoy cambiado");
    await page.click("delete_button");
    await page.click("delete_yes");
    assert_equal(saved_events().length, MAX_EVENTS - 1);
    await add_event(page, { title: "Cabe otra vez" });
    assert_equal(saved_events().length, MAX_EVENTS);
  }, {
    [EVENTS_KEY]: JSON.stringify([
      ...many_events(MAX_EVENTS - 1),
      make_event({ id: "hoy", title: "Hoy" }),
    ]),
  }));

test("de 5.001 eventos guardados se abren 5.000", () =>
  with_today(async (page) => {
    await add_event(page, { title: "Sobra" });
    assert_equal(page.text("event_title_error"), AT_THE_LIMIT_MESSAGE);
  }, { [EVENTS_KEY]: JSON.stringify(many_events(MAX_EVENTS + 1)) }));

test("importar hasta 5.000 eventos se puede y pasarse de 5.000 no", () =>
  with_today(async (page) => {
    const backup = (...events) =>
      JSON.stringify({ app: "calendar", version: 1, events });
    await page.choose_file(
      "import_file",
      backup(make_event({ id: "n1", title: "Nuevo uno" })),
    );
    await page.wait_for(() => !page.is_hidden("import_summary"), "the summary");
    assert_equal(page.text("import_summary_text"), "El archivo trae 1 evento.");
    assert_true(!page.is_hidden("import_confirm"), "can import up to 5.000");
    await page.click("import_confirm");
    assert_equal(saved_events().length, MAX_EVENTS);

    await page.choose_file(
      "import_file",
      backup(make_event({ id: "n2", title: "Uno de más" })),
    );
    await page.wait_for(
      () =>
        page.text("import_summary_text") ===
          "Con estos eventos pasarías el máximo de 5.000. Borra algunos antes de importar.",
      "the limit message",
    );
    assert_true(page.is_hidden("import_confirm"), "cannot import");
    assert_equal(page.text("import_cancel"), "Cerrar");
    assert_equal(saved_events().length, MAX_EVENTS);

    // An event that replaces one that is already there does not add to the count.
    await page.click("import_cancel");
    await page.choose_file(
      "import_file",
      backup(make_event({ id: "n1", title: "Reemplazo" })),
    );
    await page.wait_for(() => !page.is_hidden("import_confirm"), "can replace");
    assert_equal(
      page.text("import_summary_text"),
      "El archivo trae 1 evento. 1 reemplazará a uno que ya tienes.",
    );
  }, { [EVENTS_KEY]: JSON.stringify(many_events(MAX_EVENTS - 1)) }));

// ---------------------------------------------------------------------------
// Limit: backup file of 5 MB
// ---------------------------------------------------------------------------

test("un archivo de 5 MB se lee y uno de 5 MB más un byte es muy grande", () =>
  with_today(async (page) => {
    // Zeros are not a JSON: the file passes the size gate and then is not a
    // backup, which is a different message from the size one.
    await page.choose_file("import_file", new Uint8Array(MAX_BACKUP_BYTES));
    await page.wait_for(() => !page.is_hidden("import_summary"), "a message");
    assert_equal(
      page.text("import_summary_text"),
      "Este archivo no es un respaldo del calendario.",
    );
    await page.click("import_cancel");

    await page.choose_file(
      "import_file",
      new Uint8Array(MAX_BACKUP_BYTES + 1),
    );
    await page.wait_for(
      () =>
        page.text("import_summary_text") ===
          "El archivo es demasiado grande para ser un respaldo del calendario.",
      "the size message",
    );
    assert_true(page.is_hidden("import_confirm"), "cannot import");
    assert_equal(page.text("import_cancel"), "Cerrar");
  }));
