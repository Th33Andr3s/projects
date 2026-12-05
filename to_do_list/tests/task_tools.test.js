// Tests of the pure functions of js/task_tools.js: dates, groups, order,
// search, validation and backup. "Today" is always a parameter, so no test
// depends on the day it runs or on the time zone.
//
// The cases are the check values of docs/01-plan-de-trabajo.md, section 5,
// plus borders around them. Every expected value was worked out by hand from
// the calendar of 2026 (14 October 2026 is a Wednesday), not with the code
// under test.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  add_days,
  create_task,
  export_backup,
  format_due_date,
  group_tasks,
  matches,
  merge_tasks,
  parse_backup,
  sanitize_task,
  summarize,
  today_key,
  update_task,
} from "../js/task_tools.js";

const NOW = "2026-10-14T15:30:00.000Z";
const WEDNESDAY = "2026-10-14";
const SUNDAY = "2026-10-18";

// A task with every field, so a test only writes what it is about.
function make_task(id, changes = {}) {
  return {
    id,
    title: `task ${id}`,
    note: "",
    due_date: null,
    priority: "normal",
    done: false,
    created_at: "2026-10-01T10:00:00.000Z",
    done_at: null,
    ...changes,
  };
}

// The ids of each group of group_tasks, for the given tasks and today.
function group_ids(tasks, today) {
  const groups = group_tasks(tasks, today);
  const result = {};
  for (const [name, list] of Object.entries(groups)) {
    result[name] = list.map((task) => task.id);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

test("today_key da la fecha local con ceros a la izquierda", () => {
  assert_equal(today_key(new Date(2026, 9, 14, 0, 0, 0)), "2026-10-14");
  assert_equal(today_key(new Date(2026, 9, 14, 23, 59, 59)), "2026-10-14");
  assert_equal(today_key(new Date(2026, 0, 5, 12)), "2026-01-05");
  const year_five = new Date(2026, 0, 1, 12);
  year_five.setFullYear(5);
  assert_equal(today_key(year_five), "0005-01-01");
});

test("add_days pasa de año, de mes y por el 29 de febrero", () => {
  assert_equal(add_days("2026-12-31", 1), "2027-01-01");
  assert_equal(add_days("2024-02-28", 1), "2024-02-29");
  assert_equal(add_days("2024-02-29", 1), "2024-03-01");
  assert_equal(add_days("2023-02-28", 1), "2023-03-01");
  assert_equal(add_days("2026-10-31", 1), "2026-11-01");
  assert_equal(add_days("2026-03-01", -1), "2026-02-28");
  assert_equal(add_days("2027-01-01", -1), "2026-12-31");
  assert_equal(add_days("2026-10-14", 0), "2026-10-14");
  assert_equal(add_days("2026-10-14", 7), "2026-10-21");
  assert_equal(add_days("2026-10-14", 365), "2027-10-14");
});

test("format_due_date: hoy, mañana, ayer y las demás fechas", () => {
  assert_equal(format_due_date("2026-10-14", WEDNESDAY), "hoy");
  assert_equal(format_due_date("2026-10-15", WEDNESDAY), "mañana");
  assert_equal(format_due_date("2026-10-13", WEDNESDAY), "ayer");
  assert_equal(format_due_date("2026-10-16", WEDNESDAY), "vie 16 oct");
  assert_equal(format_due_date("2026-10-30", WEDNESDAY), "vie 30 oct");
  assert_equal(format_due_date("2026-10-12", WEDNESDAY), "lun 12 oct");
});

test("format_due_date agrega el año cuando no es el de hoy", () => {
  assert_equal(format_due_date("2027-01-05", WEDNESDAY), "mar 5 ene, 2027");
  assert_equal(format_due_date("2025-12-31", WEDNESDAY), "mié 31 dic, 2025");
  // Across the new year: tomorrow is still "mañana"; the day after has a year.
  assert_equal(format_due_date("2027-01-01", "2026-12-31"), "mañana");
  assert_equal(format_due_date("2027-01-02", "2026-12-31"), "sáb 2 ene, 2027");
  assert_equal(format_due_date("2026-12-30", "2026-12-31"), "ayer");
});

test("format_due_date escribe cada día de la semana y cada mes", () => {
  const days = [
    ["2026-10-11", "dom 11 oct"],
    ["2026-10-12", "lun 12 oct"],
    ["2026-10-13", "mar 13 oct"],
    ["2026-10-14", "mié 14 oct"],
    ["2026-10-15", "jue 15 oct"],
    ["2026-10-16", "vie 16 oct"],
    ["2026-10-17", "sáb 17 oct"],
  ];
  // Seen from a far-away "today", none of them is "hoy", "mañana" or "ayer".
  for (const [key, expected] of days) {
    assert_equal(format_due_date(key, "2026-01-01"), expected);
  }
  const months = [
    ["2026-01-20", "mar 20 ene"],
    ["2026-02-20", "vie 20 feb"],
    ["2026-03-20", "vie 20 mar"],
    ["2026-04-20", "lun 20 abr"],
    ["2026-05-20", "mié 20 may"],
    ["2026-06-20", "sáb 20 jun"],
    ["2026-07-20", "lun 20 jul"],
    ["2026-08-20", "jue 20 ago"],
    ["2026-09-20", "dom 20 sep"],
    ["2026-10-20", "mar 20 oct"],
    ["2026-11-20", "vie 20 nov"],
    ["2026-12-20", "dom 20 dic"],
  ];
  for (const [key, expected] of months) {
    assert_equal(format_due_date(key, "2026-01-01"), expected);
  }
});

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

test("grupos con hoy miércoles 14 de octubre de 2026", () => {
  const tasks = [
    make_task("overdue", { due_date: "2026-10-13" }),
    make_task("today", { due_date: "2026-10-14" }),
    make_task("tomorrow", { due_date: "2026-10-15" }),
    make_task("friday", { due_date: "2026-10-16" }),
    make_task("sunday", { due_date: "2026-10-18" }),
    make_task("monday", { due_date: "2026-10-19" }),
    make_task("no_date"),
    make_task("done", {
      due_date: "2026-10-13",
      done: true,
      done_at: "2026-10-13T12:00:00.000Z",
    }),
  ];
  assert_deep_equal(group_ids(tasks, WEDNESDAY), {
    overdue: ["overdue"],
    today: ["today"],
    tomorrow: ["tomorrow"],
    this_week: ["friday", "sunday"],
    later: ["monday"],
    no_date: ["no_date"],
    done: ["done"],
  });
});

test("una hecha va a Hechas con cualquier fecha", () => {
  const tasks = ["2026-10-01", "2026-10-14", "2026-10-15", "2027-01-01", null]
    .map((due_date, index) =>
      make_task(`d${index}`, { due_date, done: true, done_at: NOW })
    );
  const groups = group_ids(tasks, WEDNESDAY);
  assert_equal(groups.done.length, 5);
  for (const name of ["overdue", "today", "tomorrow", "this_week", "later"]) {
    assert_equal(groups[name].length, 0, name);
  }
});

test("con hoy domingo, mañana es lunes y Esta semana queda vacío", () => {
  const tasks = [
    make_task("yesterday", { due_date: "2026-10-17" }),
    make_task("sunday", { due_date: "2026-10-18" }),
    make_task("monday", { due_date: "2026-10-19" }),
    make_task("tuesday", { due_date: "2026-10-20" }),
    make_task("next_sunday", { due_date: "2026-10-25" }),
  ];
  assert_deep_equal(group_ids(tasks, SUNDAY), {
    overdue: ["yesterday"],
    today: ["sunday"],
    tomorrow: ["monday"],
    this_week: [],
    later: ["tuesday", "next_sunday"],
    no_date: [],
    done: [],
  });
});

test("con hoy sábado, Esta semana tampoco tiene nada hasta el domingo", () => {
  const tasks = [
    make_task("sunday", { due_date: "2026-10-18" }),
    make_task("monday", { due_date: "2026-10-19" }),
  ];
  const groups = group_ids(tasks, "2026-10-17");
  assert_deep_equal(groups.tomorrow, ["sunday"]);
  assert_deep_equal(groups.this_week, []);
  assert_deep_equal(groups.later, ["monday"]);
});

test("con hoy lunes, Esta semana llega hasta el domingo 18", () => {
  const tasks = [
    make_task("tuesday", { due_date: "2026-10-13" }),
    make_task("sunday", { due_date: "2026-10-18" }),
    make_task("monday", { due_date: "2026-10-19" }),
  ];
  const groups = group_ids(tasks, "2026-10-12");
  assert_deep_equal(groups.tomorrow, ["tuesday"]);
  assert_deep_equal(groups.this_week, ["sunday"]);
  assert_deep_equal(groups.later, ["monday"]);
});

test("el grupo se calcula con el día de hoy que se le da", () => {
  const tasks = [make_task("a", { due_date: "2026-12-31" })];
  assert_deep_equal(group_ids(tasks, "2026-12-30").tomorrow, ["a"]);
  assert_deep_equal(group_ids(tasks, "2026-12-31").today, ["a"]);
  assert_deep_equal(group_ids(tasks, "2027-01-01").overdue, ["a"]);
  assert_deep_equal(group_ids(tasks, "2026-12-29").this_week, ["a"]);
});

// ---------------------------------------------------------------------------
// Order
// ---------------------------------------------------------------------------

test("dentro de un grupo: prioridad, luego fecha y luego orden de creación", () => {
  const tasks = [
    make_task("low", { due_date: "2026-10-20", priority: "low" }),
    make_task("far", { due_date: "2026-10-25" }),
    make_task("near_late", {
      due_date: "2026-10-20",
      created_at: "2026-10-03T10:00:00.000Z",
    }),
    make_task("near_early", {
      due_date: "2026-10-20",
      created_at: "2026-10-02T10:00:00.000Z",
    }),
    make_task("high_far", { due_date: "2026-10-30", priority: "high" }),
  ];
  assert_deep_equal(group_ids(tasks, WEDNESDAY).later, [
    "high_far",
    "near_early",
    "near_late",
    "far",
    "low",
  ]);
});

test("sin fecha: alta, normal y baja, y a igualdad la creada antes", () => {
  const tasks = [
    make_task("normal_late", { created_at: "2026-10-05T10:00:00.000Z" }),
    make_task("low", { priority: "low" }),
    make_task("high", { priority: "high" }),
    make_task("normal_early", { created_at: "2026-10-04T10:00:00.000Z" }),
  ];
  assert_deep_equal(group_ids(tasks, WEDNESDAY).no_date, [
    "high",
    "normal_early",
    "normal_late",
    "low",
  ]);
});

test("las vencidas van de la más antigua a la más reciente", () => {
  const tasks = [
    make_task("c", { due_date: "2026-10-13" }),
    make_task("a", { due_date: "2026-09-01" }),
    make_task("b", { due_date: "2026-10-01" }),
  ];
  assert_deep_equal(group_ids(tasks, WEDNESDAY).overdue, ["a", "b", "c"]);
});

test("las hechas van de la más reciente a la más antigua", () => {
  const tasks = [
    make_task("old", { done: true, done_at: "2026-10-01T10:00:00.000Z" }),
    make_task("new", { done: true, done_at: "2026-10-13T10:00:00.000Z" }),
    make_task("middle", { done: true, done_at: "2026-10-07T10:00:00.000Z" }),
  ];
  assert_deep_equal(group_ids(tasks, WEDNESDAY).done, ["new", "middle", "old"]);
});

test("group_tasks no cambia la lista que recibe", () => {
  const tasks = [
    make_task("b", { due_date: "2026-10-20" }),
    make_task("a", { due_date: "2026-10-19" }),
  ];
  group_tasks(tasks, WEDNESDAY);
  assert_deep_equal(tasks.map((task) => task.id), ["b", "a"]);
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

test("summarize cuenta pendientes, vencidas y hechas", () => {
  const tasks = [
    make_task("a", { due_date: "2026-10-13" }),
    make_task("b", { due_date: "2026-10-14" }),
    make_task("c"),
    make_task("d", { done: true, due_date: "2026-10-01", done_at: NOW }),
    make_task("e", { done: true, done_at: NOW }),
  ];
  assert_deep_equal(summarize(tasks, WEDNESDAY), {
    pending: 3,
    overdue: 1,
    done: 2,
  });
  assert_deep_equal(summarize([], WEDNESDAY), {
    pending: 0,
    overdue: 0,
    done: 0,
  });
});

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

test("la búsqueda ignora mayúsculas, tildes y espacios de más", () => {
  const task = make_task("a", {
    title: "  Canción ÁÉÍÓÚ ü ñ ",
    note: "Pagar la factura de la LUZ",
  });
  assert_true(matches(task, "cancion aeiou u n"), "accents");
  assert_true(matches(task, "CANCIÓN"), "capitals");
  assert_true(matches(task, "  cancion    aeiou "), "extra spaces");
  assert_true(matches(task, "pagar"), "note");
  assert_true(matches(task, "luz"), "capitals in the note");
  assert_true(!matches(task, "agua"), "no match");
});

test("la ñ pierde la tilde: «ano» encuentra «año»", () => {
  assert_true(matches(make_task("a", { title: "Cumpleaños" }), "cumpleanos"));
  assert_true(matches(make_task("a", { title: "Fin de año" }), "ano"));
  assert_true(matches(make_task("a", { title: "Ano" }), "año"));
});

test("una búsqueda vacía o de solo espacios encuentra todo", () => {
  const task = make_task("a", { title: "Cualquier cosa" });
  assert_true(matches(task, ""));
  assert_true(matches(task, "   "));
});

test("la búsqueda encuentra la luz en el título y en la nota", () => {
  assert_true(matches(make_task("a", { title: "luz" }), "LUZ"));
  assert_true(matches(make_task("a", { note: "pagar" }), "pagar"));
  assert_true(!matches(make_task("a", { title: "pagos" }), "pagar"));
});

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

test("create_task arma la tarea con sus campos", () => {
  const result = create_task(
    {
      title: "  Pagar la luz  ",
      note: "  antes del 20  ",
      due_date: "2026-10-20",
      priority: "high",
    },
    NOW,
    "id-1",
  );
  assert_deep_equal(result, {
    task: {
      id: "id-1",
      title: "Pagar la luz",
      note: "antes del 20",
      due_date: "2026-10-20",
      priority: "high",
      done: false,
      created_at: NOW,
      done_at: null,
    },
  });
});

test("create_task sin fecha ni nota ni prioridad usa los valores de siempre", () => {
  for (const due_date of [undefined, null, ""]) {
    const result = create_task({ title: "x", due_date }, NOW, "id-1");
    assert_equal(result.task.due_date, null);
    assert_equal(result.task.note, "");
    assert_equal(result.task.priority, "normal");
  }
});

test("create_task rechaza un título vacío", () => {
  for (const title of ["", "  ", "\n\t", undefined, null]) {
    assert_deep_equal(create_task({ title }, NOW, "id-1"), {
      error: "La tarea necesita un título.",
    });
  }
});

test("create_task: el título de 200 caracteres sirve y el de 201 no", () => {
  assert_equal(
    create_task({ title: "a".repeat(200) }, NOW, "id-1").task.title.length,
    200,
  );
  assert_deep_equal(create_task({ title: "a".repeat(201) }, NOW, "id-1"), {
    error: "El título es muy largo (máximo 200 caracteres).",
  });
  // The spaces around do not count: they are trimmed first.
  assert_equal(
    create_task({ title: ` ${"a".repeat(200)} ` }, NOW, "id-1").task.title
      .length,
    200,
  );
});

test("create_task: la nota de 2.000 caracteres sirve y la de 2.001 no", () => {
  assert_equal(
    create_task({ title: "x", note: "n".repeat(2000) }, NOW, "id-1").task.note
      .length,
    2000,
  );
  assert_deep_equal(
    create_task({ title: "x", note: "n".repeat(2001) }, NOW, "id-1"),
    { error: "La nota es muy larga (máximo 2.000 caracteres)." },
  );
});

test("create_task rechaza una fecha que no existe", () => {
  for (
    const due_date of [
      "2026-02-30",
      "2026-13-01",
      "2026-00-10",
      "2026-10-32",
      "2023-02-29",
      "26-10-14",
      "hoy",
    ]
  ) {
    assert_deep_equal(create_task({ title: "x", due_date }, NOW, "id-1"), {
      error: "La fecha no es válida.",
    }, due_date);
  }
  assert_equal(
    create_task({ title: "x", due_date: "2024-02-29" }, NOW, "id-1").task
      .due_date,
    "2024-02-29",
  );
});

test("create_task: una prioridad desconocida queda en normal", () => {
  assert_equal(
    create_task({ title: "x", priority: "urgente" }, NOW, "id-1").task.priority,
    "normal",
  );
  for (const priority of ["high", "normal", "low"]) {
    assert_equal(
      create_task({ title: "x", priority }, NOW, "id-1").task.priority,
      priority,
    );
  }
});

test("update_task: marcar hecha pone done_at y desmarcar lo quita", () => {
  const pending = make_task("a");
  const done = update_task(pending, { done: true }, NOW).task;
  assert_equal(done.done, true);
  assert_equal(done.done_at, NOW);
  const back = update_task(done, { done: false }, "2026-10-15T09:00:00.000Z")
    .task;
  assert_equal(back.done, false);
  assert_equal(back.done_at, null);
});

test("update_task: marcar hecha una hecha conserva su fecha, y editar no la toca", () => {
  const done = make_task("a", {
    done: true,
    done_at: "2026-10-10T08:00:00.000Z",
  });
  assert_equal(
    update_task(done, { done: true }, NOW).task.done_at,
    "2026-10-10T08:00:00.000Z",
  );
  const edited = update_task(done, { title: "otro" }, NOW).task;
  assert_equal(edited.title, "otro");
  assert_equal(edited.done, true);
  assert_equal(edited.done_at, "2026-10-10T08:00:00.000Z");
});

test("update_task cambia los campos y valida lo mismo que al crear", () => {
  const task = make_task("a", { due_date: "2026-10-20" });
  const changed = update_task(task, {
    title: " nuevo ",
    note: "n",
    due_date: "",
    priority: "low",
  }, NOW).task;
  assert_equal(changed.title, "nuevo");
  assert_equal(changed.note, "n");
  assert_equal(changed.due_date, null);
  assert_equal(changed.priority, "low");
  assert_equal(changed.id, "a");
  assert_equal(changed.created_at, task.created_at);
  assert_deep_equal(update_task(task, { title: " " }, NOW), {
    error: "La tarea necesita un título.",
  });
  assert_deep_equal(update_task(task, { due_date: "2026-02-30" }, NOW), {
    error: "La fecha no es válida.",
  });
  assert_equal(task.title, "task a", "the original is not changed");
});

test("sanitize_task descarta lo que no se puede salvar", () => {
  assert_equal(sanitize_task({ id: 5 }, NOW), null);
  for (const value of [null, undefined, "texto", 5, true]) {
    assert_equal(sanitize_task(value, NOW), null);
  }
  assert_equal(sanitize_task({ id: "", title: "x" }, NOW), null);
  assert_equal(sanitize_task({ id: "a" }, NOW), null);
  assert_equal(sanitize_task({ id: "a", title: 5 }, NOW), null);
  assert_equal(sanitize_task({ id: "a", title: "   " }, NOW), null);
  assert_equal(sanitize_task({ id: "a", title: "x".repeat(201) }, NOW), null);
  assert_equal(sanitize_task({ id: "a".repeat(65), title: "x" }, NOW), null);
});

test("sanitize_task acepta los topes: título de 200 e id de 64", () => {
  assert_equal(
    sanitize_task({ id: "a", title: "x".repeat(200) }, NOW).title.length,
    200,
  );
  assert_equal(
    sanitize_task({ id: "a".repeat(64), title: "x" }, NOW).id.length,
    64,
  );
});

test("sanitize_task arregla campo por campo", () => {
  const task = sanitize_task({
    id: "a",
    title: " x ",
    done: "sí",
    due_date: "2026-02-30",
    priority: "urgente",
    note: 7,
    created_at: "no es una fecha",
  }, NOW);
  assert_deep_equal(task, {
    id: "a",
    title: "x",
    note: "",
    due_date: null,
    priority: "normal",
    done: false,
    created_at: NOW,
    done_at: null,
  });
});

test("sanitize_task recorta la nota a 2.000 caracteres", () => {
  const task = sanitize_task(
    { id: "a", title: "x", note: "n".repeat(3000) },
    NOW,
  );
  assert_equal(task.note.length, 2000);
});

test("sanitize_task: una hecha sin fecha de hecha usa la de creación", () => {
  const created = "2026-10-02T10:00:00.000Z";
  const task = sanitize_task(
    { id: "a", title: "x", done: true, created_at: created },
    NOW,
  );
  assert_equal(task.done, true);
  assert_equal(task.done_at, created);
  const with_date = sanitize_task({
    id: "a",
    title: "x",
    done: true,
    created_at: created,
    done_at: "2026-10-09T10:00:00.000Z",
  }, NOW);
  assert_equal(with_date.done_at, "2026-10-09T10:00:00.000Z");
  const pending = sanitize_task({
    id: "a",
    title: "x",
    done: false,
    done_at: "2026-10-09T10:00:00.000Z",
  }, NOW);
  assert_equal(pending.done_at, null);
});

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

test("parse_backup: los cuatro errores y el de JSON", () => {
  assert_deep_equal(parse_backup("{", NOW), {
    error: "Este archivo no es un JSON válido.",
  });
  assert_deep_equal(parse_backup("{}", NOW), {
    error: "Este archivo no es un respaldo de la lista de tareas.",
  });
  assert_deep_equal(parse_backup("null", NOW), {
    error: "Este archivo no es un respaldo de la lista de tareas.",
  });
  assert_deep_equal(
    parse_backup(
      JSON.stringify({ app: "calendar", version: 1, events: [] }),
      NOW,
    ),
    { error: "Este archivo no es un respaldo de la lista de tareas." },
  );
  assert_deep_equal(
    parse_backup(
      JSON.stringify({ app: "to_do_list", version: 2, tasks: [] }),
      NOW,
    ),
    { error: "Este respaldo es de otra versión de la página." },
  );
  assert_deep_equal(
    parse_backup(
      JSON.stringify({ app: "to_do_list", version: 1, tasks: [{ id: 1 }] }),
      NOW,
    ),
    { error: "El respaldo no trae ninguna tarea válida." },
  );
  assert_deep_equal(
    parse_backup(JSON.stringify({ app: "to_do_list", version: 1 }), NOW),
    { error: "El respaldo no trae ninguna tarea válida." },
  );
});

test("parse_backup conserva las tareas buenas y deja las malas", () => {
  const text = JSON.stringify({
    app: "to_do_list",
    version: 1,
    tasks: [make_task("a"), { id: 1 }, null, make_task("b")],
  });
  const result = parse_backup(text, NOW);
  assert_deep_equal(result.tasks.map((task) => task.id), ["a", "b"]);
});

test("export_backup y parse_backup: ida y vuelta", () => {
  const tasks = [
    make_task("a", { due_date: "2026-10-20", priority: "high", note: "nota" }),
    make_task("b", { done: true, done_at: "2026-10-12T10:00:00.000Z" }),
  ];
  const text = export_backup(tasks, NOW);
  assert_deep_equal(parse_backup(text, "otra hora").tasks, tasks);
  const data = JSON.parse(text);
  assert_equal(data.app, "to_do_list");
  assert_equal(data.version, 1);
  assert_equal(data.exported_at, NOW);
  assert_true(text.startsWith('{\n  "app": "to_do_list"'), "two-space indent");
});

test("merge_tasks reemplaza por id y agrega las nuevas", () => {
  const current = [make_task("a", { title: "viejo" })];
  const imported = [make_task("a", { title: "nuevo" }), make_task("b")];
  const merged = merge_tasks(current, imported);
  assert_equal(merged.added, 1);
  assert_equal(merged.replaced, 1);
  assert_deep_equal(merged.tasks.map((task) => task.id), ["a", "b"]);
  assert_equal(merged.tasks[0].title, "nuevo");
  assert_equal(current[0].title, "viejo", "the current list is not changed");
});

test("merge_tasks: si el archivo repite un id, vale la última", () => {
  const imported = [
    make_task("a", { title: "primera" }),
    make_task("a", { title: "última" }),
  ];
  const merged = merge_tasks([], imported);
  assert_equal(merged.tasks.length, 1);
  assert_equal(merged.tasks[0].title, "última");
  assert_equal(merged.added, 1);
  assert_equal(merged.replaced, 0);
});

test("merge_tasks sin nada que reemplazar ni agregar", () => {
  const current = [make_task("a"), make_task("b")];
  const merged = merge_tasks(current, [make_task("b", { title: "x" })]);
  assert_equal(merged.added, 0);
  assert_equal(merged.replaced, 1);
  assert_deep_equal(merged.tasks.map((task) => task.id), ["a", "b"]);
  assert_deep_equal(merge_tasks(current, []).tasks, current);
});
