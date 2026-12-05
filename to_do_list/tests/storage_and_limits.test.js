// Tests of what is saved in localStorage and of the limits, through the real
// page (tests/page_driver.js). Each limit is tested right at the edge and one
// step beyond it: title of 200 characters, note of 2.000 and a backup file of
// 5 MB.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const TASKS_KEY = "to_do_list_tasks";
const VIEW_KEY = "to_do_list_view";
const MAX_TITLE_LENGTH = 200;
const MAX_NOTE_LENGTH = 2000;
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

function saved_task(id, title, changes = {}) {
  return {
    id,
    title,
    note: "",
    due_date: null,
    priority: "normal",
    done: false,
    created_at: new Date(2026, 9, 1, 12).toISOString(),
    done_at: null,
    ...changes,
  };
}

const saved_tasks = () => JSON.parse(localStorage.getItem(TASKS_KEY));

async function add_task(page, title) {
  page.type("title_input", title);
  await page.submit("add_form");
}

// ---------------------------------------------------------------------------
// Opening the page with what was saved
// ---------------------------------------------------------------------------

test("abre con las tareas guardadas", () =>
  with_page((page) => {
    assert_deep_equal(page.texts(".task_title"), ["Una", "Dos"]);
    assert_equal(page.text("summary"), "2 pendientes");
  }, {
    [TASKS_KEY]: JSON.stringify([
      saved_task("a", "Una"),
      saved_task("b", "Dos"),
    ]),
  }));

const DAMAGED_TASKS = [
  ["texto que no es JSON", "{not json"],
  ["un objeto en lugar de una lista", '{"tasks":[]}'],
  ["null", "null"],
  ["un número", "5"],
  ["una lista de cosas que no son tareas", '[1, "a", null, {"id": 1}]'],
];

for (const [name, text] of DAMAGED_TASKS) {
  test(`datos dañados (${name}): abre con la lista vacía`, () =>
    with_page((page) => {
      assert_equal(page.count(".task"), 0);
      assert_equal(page.text("summary"), "Sin tareas");
    }, { [TASKS_KEY]: text }));
}

test("de una lista mezclada se salvan las tareas buenas", () =>
  with_page((page) => {
    assert_deep_equal(page.texts(".task_title"), [
      "Buena",
      "Con prioridad mala",
    ]);
    assert_equal(page.text("summary"), "2 pendientes");
  }, {
    [TASKS_KEY]: JSON.stringify([
      saved_task("a", "Buena"),
      { id: 5, title: "Sin identificador de texto" },
      saved_task("b", "Con prioridad mala", { priority: "urgente" }),
    ]),
  }));

test("una clave con otro nombre no se lee", () =>
  with_page((page) => {
    assert_equal(page.count(".task"), 0);
    assert_equal(page.text("summary"), "Sin tareas");
  }, {
    to_do_list_task: JSON.stringify([saved_task("a", "Una")]),
    to_do_tasks: JSON.stringify([saved_task("b", "Dos")]),
  }));

test("abre con el filtro y Más opciones que se recordaron", () =>
  with_page((page) => {
    assert_equal(page.value("filter_select"), "all");
    assert_true(!page.is_hidden("more_options"), "Más opciones is open");
    assert_equal(page.attribute("more_button", "aria-expanded"), "true");
  }, { [VIEW_KEY]: JSON.stringify({ filter: "all", more_open: true }) }));

const DAMAGED_VIEWS = [
  ["texto que no es JSON", "{not json"],
  ["un filtro que no existe", '{"filter":"todas","more_open":"sí"}'],
  ["null", "null"],
];

for (const [name, text] of DAMAGED_VIEWS) {
  test(`opciones de pantalla dañadas (${name}): abre con las de siempre`, () =>
    with_page((page) => {
      assert_equal(page.value("filter_select"), "pending");
      assert_true(page.is_hidden("more_options"), "Más opciones is closed");
    }, { [VIEW_KEY]: text }));
}

// ---------------------------------------------------------------------------
// What is saved
// ---------------------------------------------------------------------------

test("las tareas se guardan al instante bajo to_do_list_tasks", () =>
  with_page(async (page) => {
    await add_task(page, "Una");
    await add_task(page, "Dos");
    assert_deep_equal(saved_tasks().map((task) => task.title), ["Una", "Dos"]);
    await page.click_check("Una");
    assert_equal(saved_tasks()[0].done, true);
    await page.click_delete("Dos");
    assert_equal(saved_tasks().length, 1);
  }));

test("el filtro y Más opciones se guardan bajo to_do_list_view", () =>
  with_page(async (page) => {
    await page.click("more_button");
    assert_deep_equal(JSON.parse(localStorage.getItem(VIEW_KEY)), {
      filter: "pending",
      more_open: true,
    });
    page.choose("filter_select", "done");
    assert_deep_equal(JSON.parse(localStorage.getItem(VIEW_KEY)), {
      filter: "done",
      more_open: true,
    });
    await page.click("more_button");
    assert_deep_equal(JSON.parse(localStorage.getItem(VIEW_KEY)), {
      filter: "done",
      more_open: false,
    });
  }));

test("la búsqueda no se guarda", () =>
  with_page((page) => {
    page.type("search_input", "algo");
    assert_true(
      !(localStorage.getItem(VIEW_KEY) ?? "").includes("algo"),
      "the search text is not saved",
    );
    assert_equal(localStorage.getItem(TASKS_KEY), null);
  }));

// ---------------------------------------------------------------------------
// Limits: title of 200, note of 2.000 and file of 5 MB
// ---------------------------------------------------------------------------

test("un título de 200 caracteres se agrega y uno de 201 no", () =>
  with_page(async (page) => {
    await add_task(page, "a".repeat(MAX_TITLE_LENGTH));
    assert_equal(saved_tasks().length, 1);
    assert_equal(saved_tasks()[0].title.length, MAX_TITLE_LENGTH);
    assert_true(page.is_hidden("add_warning"), "no warning at the edge");

    await add_task(page, "a".repeat(MAX_TITLE_LENGTH + 1));
    assert_equal(saved_tasks().length, 1);
    assert_equal(
      page.text("add_warning"),
      "El título es muy largo (máximo 200 caracteres).",
    );
    assert_true(!page.is_hidden("add_warning"), "the warning is shown");
  }));

test("una nota de 2.000 caracteres se agrega y una de 2.001 no", () =>
  with_page(async (page) => {
    await page.click("more_button");
    page.type("note_input", "n".repeat(MAX_NOTE_LENGTH));
    await add_task(page, "Con nota");
    assert_equal(saved_tasks().length, 1);
    assert_equal(saved_tasks()[0].note.length, MAX_NOTE_LENGTH);

    page.type("note_input", "n".repeat(MAX_NOTE_LENGTH + 1));
    await add_task(page, "Con nota larga");
    assert_equal(saved_tasks().length, 1);
    assert_equal(
      page.text("add_warning"),
      "La nota es muy larga (máximo 2.000 caracteres).",
    );
  }));

test("al editar, el título de 200 caracteres sirve y el de 201 no", () =>
  with_page(async (page) => {
    await page.click_title("Una");
    page.type("edit_title_input", "a".repeat(MAX_TITLE_LENGTH + 1));
    await page.submit("edit_form");
    assert_true(page.is_open("edit_dialog"), "the dialog stays open");
    assert_equal(
      page.text("edit_warning"),
      "El título es muy largo (máximo 200 caracteres).",
    );
    page.type("edit_title_input", "a".repeat(MAX_TITLE_LENGTH));
    await page.submit("edit_form");
    assert_true(!page.is_open("edit_dialog"), "the dialog closes");
    assert_equal(saved_tasks()[0].title.length, MAX_TITLE_LENGTH);
  }, { [TASKS_KEY]: JSON.stringify([saved_task("a", "Una")]) }));

test("al editar, la nota de 2.001 caracteres no se guarda", () =>
  with_page(async (page) => {
    await page.click_title("Una");
    page.type("edit_note_input", "n".repeat(MAX_NOTE_LENGTH + 1));
    await page.submit("edit_form");
    assert_true(page.is_open("edit_dialog"), "the dialog stays open");
    assert_equal(
      page.text("edit_warning"),
      "La nota es muy larga (máximo 2.000 caracteres).",
    );
    page.type("edit_note_input", "n".repeat(MAX_NOTE_LENGTH));
    await page.submit("edit_form");
    assert_equal(saved_tasks()[0].note.length, MAX_NOTE_LENGTH);
  }, { [TASKS_KEY]: JSON.stringify([saved_task("a", "Una")]) }));

test("un archivo de 5 MB se lee y uno de 5 MB más un byte es muy grande", () =>
  with_page(async (page) => {
    // Zeros are not a JSON: the file passes the size gate and then fails to
    // read, which is a different message from the size one.
    await page.choose_file("import_file", new Uint8Array(MAX_IMPORT_BYTES));
    await page.wait_for(() => !page.is_hidden("backup_message"), "a message");
    assert_equal(
      page.text("backup_message"),
      "Este archivo no es un JSON válido.",
    );

    await page.choose_file(
      "import_file",
      new Uint8Array(MAX_IMPORT_BYTES + 1),
    );
    await page.wait_for(
      () =>
        page.text("backup_message") ===
          "Este archivo es demasiado grande para ser un respaldo de la lista de tareas.",
      "the size message",
    );
    assert_true(page.has_class("backup_message", "is_error"), "is an error");
  }));
