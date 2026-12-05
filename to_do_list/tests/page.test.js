// Tests of what js/main.js does, through the real page (tests/page_driver.js):
// groups, adding, marking, editing, deleting with Undo, search, filter and
// backup. "Today" is fixed inside the page (docs/03-arquitectura.md, 3.6), so
// no test depends on the day it runs or on the time zone.
//
// Dates: 14 October 2026 is a Wednesday, so the 13th is a Tuesday and the 18th
// the Sunday that ends the week. The expected texts were written by hand from
// the plan (docs/01-plan-de-trabajo.md, sections 3.1 and 3.2).
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

const TASKS_KEY = "to_do_list_tasks";
const UNDO_MILLISECONDS = 6000;
const FADE_MILLISECONDS = 250;
const SETTLE_MILLISECONDS = 100;

// The local date at noon, as the text the page saves in `created_at` and
// `done_at`. Built from local numbers: the same local day in any time zone.
function local_iso(year, month, day) {
  return new Date(year, month - 1, day, 12).toISOString();
}

// A complete saved task, so a test only writes what it is about.
function saved_task(id, title, changes = {}) {
  return {
    id,
    title,
    note: "",
    due_date: null,
    priority: "normal",
    done: false,
    created_at: local_iso(2026, 10, 1),
    done_at: null,
    ...changes,
  };
}

const stored = (tasks) => ({ [TASKS_KEY]: JSON.stringify(tasks) });
const saved_tasks = () => JSON.parse(localStorage.getItem(TASKS_KEY));

// The tasks of the check values: one for each group and one done.
const WEEK_TASKS = [
  saved_task("a", "Pagar la luz", { due_date: "2026-10-13", priority: "high" }),
  saved_task("b", "Llamar al banco", { due_date: "2026-10-14" }),
  saved_task("c", "Comprar pan", { due_date: "2026-10-15" }),
  saved_task("d", "Revisar el contrato", { due_date: "2026-10-18" }),
  saved_task("e", "Pedir cita", { due_date: "2026-10-19" }),
  saved_task("f", "Ordenar el cuarto", { note: "Hay mucho\n  que ordenar" }),
  saved_task("g", "Enviar informe", {
    due_date: "2026-10-10",
    done: true,
    done_at: local_iso(2026, 10, 12),
  }),
];

// Adds a task by its title, the way a person does: writes and presses Enter.
async function add_task(page, title) {
  page.type("title_input", title);
  await page.submit("add_form");
}

// Waits until the confirmation dialog is open.
async function wait_for_confirmation(page) {
  await page.wait_for(() => page.is_open("confirm_dialog"), "the question");
}

// ---------------------------------------------------------------------------
// Groups and summary
// ---------------------------------------------------------------------------

test("los seis grupos y el resumen con hoy miércoles", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    assert_equal(page.text("summary"), "6 pendientes · 1 vencida");
    assert_deep_equal(page.texts(".group_title"), [
      "Vencidas · 1",
      "Hoy · 1",
      "Mañana · 1",
      "Esta semana · 1",
      "Más adelante · 1",
      "Sin fecha · 1",
    ]);
    assert_equal(page.text("done_summary"), "Hechas · 1");
    assert_true(!page.is_hidden("done_section"), "the done section is shown");
    assert_true(page.is_hidden("empty_message"), "no empty message");
  }, stored(WEEK_TASKS)));

test("cada renglón dice su fecha, su prioridad y su nota", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    assert_deep_equal(page.meta_of("Pagar la luz"), [
      "Vencida · ayer",
      "Prioridad alta",
    ]);
    assert_deep_equal(page.meta_of("Llamar al banco"), ["Hoy"]);
    assert_deep_equal(page.meta_of("Comprar pan"), ["Mañana"]);
    assert_deep_equal(page.meta_of("Revisar el contrato"), ["Dom 18 oct"]);
    assert_deep_equal(page.meta_of("Pedir cita"), ["Lun 19 oct"]);
    // The note is shown on one line, with its spaces gathered.
    assert_deep_equal(page.meta_of("Ordenar el cuarto"), [
      "Hay mucho que ordenar",
    ]);
    assert_deep_equal(page.meta_of("Enviar informe"), ["hecha el lun 12 oct"]);
  }, stored(WEEK_TASKS)));

test("una tarea de prioridad baja lo dice, y una normal sin fecha no dice nada", () =>
  with_page(
    async (page) => {
      await page.set_today(2026, 10, 14);
      assert_deep_equal(page.meta_of("Tarea baja"), ["Prioridad baja"]);
      assert_equal(page.count(".task:not(.is_done) .task_meta"), 1);
    },
    stored([
      saved_task("a", "Tarea baja", { priority: "low" }),
      saved_task("b", "Tarea normal"),
    ]),
  ));

test("hechas ayer y hoy dicen «hecha ayer» y «hecha hoy»", () =>
  with_page(
    async (page) => {
      await page.set_today(2026, 10, 14);
      assert_deep_equal(page.meta_of("De ayer"), ["hecha ayer"]);
      assert_deep_equal(page.meta_of("De hoy"), ["hecha hoy"]);
    },
    stored([
      saved_task("a", "De ayer", {
        done: true,
        done_at: local_iso(2026, 10, 13),
      }),
      saved_task("b", "De hoy", {
        done: true,
        done_at: local_iso(2026, 10, 14),
      }),
    ]),
  ));

test("con hoy domingo, Esta semana no aparece", () =>
  with_page(
    async (page) => {
      await page.set_today(2026, 10, 18);
      assert_deep_equal(page.texts(".group_title"), [
        "Vencidas · 1",
        "Hoy · 1",
        "Mañana · 1",
        "Más adelante · 1",
      ]);
    },
    stored([
      saved_task("a", "Sábado", { due_date: "2026-10-17" }),
      saved_task("b", "Domingo", { due_date: "2026-10-18" }),
      saved_task("c", "Lunes", { due_date: "2026-10-19" }),
      saved_task("d", "Martes", { due_date: "2026-10-20" }),
    ]),
  ));

test("si la página sigue abierta y cambia el día, la lista se redibuja", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    assert_deep_equal(page.texts(".group_title"), ["Hoy · 1"]);
    assert_equal(page.text("summary"), "1 pendiente");
    await page.set_today(2026, 10, 15);
    assert_deep_equal(page.texts(".group_title"), ["Vencidas · 1"]);
    assert_equal(page.text("summary"), "1 pendiente · 1 vencida");
  }, stored([saved_task("a", "Tarea", { due_date: "2026-10-14" })])));

test("el resumen: singular, plural y punto de miles", async () => {
  const many = (count) =>
    Array.from(
      { length: count },
      (_, index) => saved_task(`id-${index}`, `Tarea ${index}`),
    );
  const cases = [
    [1, "1 pendiente"],
    [2, "2 pendientes"],
    [999, "999 pendientes"],
    [1000, "1.000 pendientes"],
    [1250, "1.250 pendientes"],
  ];
  for (const [count, expected] of cases) {
    await with_page(async (page) => {
      await page.set_today(2026, 10, 14);
      assert_equal(page.text("summary"), expected);
    }, stored(many(count)));
  }
});

test("el resumen sin tareas y con todo hecho", async () => {
  await with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    assert_equal(page.text("summary"), "Sin tareas");
    assert_true(!page.has_class("summary", "is_clear"), "no green");
    assert_equal(
      page.text("empty_message"),
      "Todavía no hay tareas. Escribe la primera arriba.",
    );
    assert_true(page.is_disabled("export_button"), "nothing to export");
  });
  await with_page(
    async (page) => {
      await page.set_today(2026, 10, 14);
      assert_equal(page.text("summary"), "Nada pendiente");
      assert_true(page.has_class("summary", "is_clear"), "green");
      assert_true(!page.is_disabled("export_button"), "there is something");
    },
    stored([
      saved_task("a", "Hecha", { done: true, done_at: local_iso(2026, 10, 1) }),
    ]),
  );
});

// ---------------------------------------------------------------------------
// Adding
// ---------------------------------------------------------------------------

test("agregar una tarea la pone en Sin fecha y deja listo el cuadro", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await add_task(page, "Comprar leche");
    assert_true(page.has_task("Comprar leche"), "the task is on the list");
    assert_deep_equal(page.texts(".group_title"), ["Sin fecha · 1"]);
    assert_equal(page.text("summary"), "1 pendiente");
    assert_equal(page.value("title_input"), "");
    assert_equal(page.focused_id(), "title_input");
    await page.sleep(SETTLE_MILLISECONDS);
    assert_equal(page.text("live_status"), "Tarea agregada: Comprar leche.");
    const saved = saved_tasks();
    assert_equal(saved.length, 1);
    assert_equal(saved[0].title, "Comprar leche");
    assert_equal(saved[0].done, false);
    assert_equal(saved[0].due_date, null);
  }));

test("un título vacío no se agrega y avisa", () =>
  with_page(async (page) => {
    await page.submit("add_form");
    assert_true(!page.is_hidden("add_warning"), "the warning is shown");
    assert_equal(page.text("add_warning"), "La tarea necesita un título.");
    assert_equal(page.focused_id(), "title_input");
    assert_equal(page.count(".task"), 0);
    page.type("title_input", "a");
    assert_true(page.is_hidden("add_warning"), "typing hides the warning");
    page.type("title_input", "   ");
    await page.submit("add_form");
    assert_true(!page.is_hidden("add_warning"), "spaces alone are empty");
    assert_equal(page.count(".task"), 0);
  }));

test("Más opciones se abre y se cierra", () =>
  with_page(async (page) => {
    assert_true(page.is_hidden("more_options"), "closed at the start");
    assert_equal(page.attribute("more_button", "aria-expanded"), "false");
    await page.click("more_button");
    assert_true(!page.is_hidden("more_options"), "open");
    assert_equal(page.attribute("more_button", "aria-expanded"), "true");
    await page.click("more_button");
    assert_true(page.is_hidden("more_options"), "closed again");
    assert_equal(page.attribute("more_button", "aria-expanded"), "false");
  }));

test("los botones Hoy, Mañana y Quitar ponen la fecha", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click("due_today_button");
    assert_equal(page.value("due_input"), "2026-10-14");
    await page.click("due_tomorrow_button");
    assert_equal(page.value("due_input"), "2026-10-15");
    await page.click("due_clear_button");
    assert_equal(page.value("due_input"), "");
  }));

test("Mañana el 31 de diciembre da el 1 de enero del año siguiente", () =>
  with_page(async (page) => {
    await page.set_today(2026, 12, 31);
    await page.click("due_tomorrow_button");
    assert_equal(page.value("due_input"), "2027-01-01");
    await page.click("due_today_button");
    assert_equal(page.value("due_input"), "2026-12-31");
  }));

test("agregar con fecha, prioridad y nota", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click("more_button");
    await page.click("due_today_button");
    page.set_radio("priority", "high");
    page.type("note_input", "Llevar la cédula");
    await add_task(page, "Ir al banco");
    assert_deep_equal(page.texts(".group_title"), ["Hoy · 1"]);
    assert_deep_equal(page.meta_of("Ir al banco"), [
      "Hoy",
      "Prioridad alta",
      "Llevar la cédula",
    ]);
    // The form goes back to its first state.
    assert_equal(page.value("due_input"), "");
    assert_equal(page.value("note_input"), "");
    assert_equal(page.checked_radio("priority"), "normal");
    const saved = saved_tasks()[0];
    assert_equal(saved.due_date, "2026-10-14");
    assert_equal(saved.priority, "high");
    assert_equal(saved.note, "Llevar la cédula");
  }));

test("la tarea nueva aparece aunque el filtro Hechas o una búsqueda la escondan", () =>
  with_page(
    async (page) => {
      await page.set_today(2026, 10, 14);
      page.choose("filter_select", "done");
      assert_equal(page.count(".task"), 1);
      await add_task(page, "Nueva uno");
      assert_equal(page.value("filter_select"), "pending");
      assert_true(page.has_task("Nueva uno"), "visible with the filter off");

      page.type("search_input", "zzz");
      assert_equal(page.count(".task"), 0);
      await add_task(page, "Nueva dos");
      assert_equal(page.value("search_input"), "");
      assert_true(page.has_task("Nueva dos"), "visible with the search off");
    },
    stored([
      saved_task("a", "Vieja", { done: true, done_at: local_iso(2026, 10, 1) }),
    ]),
  ));

test("los identificadores de las tareas no se repiten", () =>
  with_page(async (page) => {
    for (const title of ["Uno", "Dos", "Tres"]) await add_task(page, title);
    const ids = saved_tasks().map((task) => task.id);
    assert_equal(new Set(ids).size, 3);
    for (const id of ids) {
      assert_true(typeof id === "string" && id !== "", "a non-empty text");
      assert_true(id.length <= 64, "at most 64 characters");
    }
  }));

// ---------------------------------------------------------------------------
// Marking as done
// ---------------------------------------------------------------------------

test("marcar hecha con movimiento reducido cambia la tarea de sitio al instante", () =>
  with_page(
    async (page) => {
      await page.set_today(2026, 10, 14);
      await page.click_check("Llamar al banco");
      assert_true(page.is_task_done("Llamar al banco"), "it is done");
      assert_deep_equal(page.texts(".group_title"), [
        "Vencidas · 1",
        "Sin fecha · 1",
      ]);
      assert_equal(page.text("done_summary"), "Hechas · 1");
      assert_equal(page.text("summary"), "2 pendientes · 1 vencida");
      await page.sleep(SETTLE_MILLISECONDS);
      assert_equal(page.text("live_status"), "Tarea hecha: Llamar al banco.");
      const saved = saved_tasks().find((task) => task.id === "b");
      assert_equal(saved.done, true);
      assert_true(typeof saved.done_at === "string", "it has a done date");
    },
    stored([
      saved_task("a", "Pagar la luz", { due_date: "2026-10-13" }),
      saved_task("b", "Llamar al banco", { due_date: "2026-10-14" }),
      saved_task("c", "Ordenar"),
    ]),
  ));

test("sin movimiento reducido espera la transición de 250 ms", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    page.set_reduced_motion(false);
    await page.click_check("Ordenar");
    assert_true(page.is_task_fading("Ordenar"), "it is fading");
    assert_true(page.is_checkbox_disabled("Ordenar"), "the box is locked");
    assert_true(!page.is_task_done("Ordenar"), "it has not moved yet");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === FADE_MILLISECONDS),
      "the page asked for a 250 ms wait",
    );
    await page.sleep(FADE_MILLISECONDS + 150);
    assert_true(page.is_task_done("Ordenar"), "it moved after the wait");
    assert_equal(page.text("summary"), "Nada pendiente");
  }, stored([saved_task("a", "Ordenar")])));

test("desmarcar una hecha la devuelve a pendientes", () =>
  with_page(
    async (page) => {
      await page.set_today(2026, 10, 14);
      await page.click_check("Enviar informe");
      assert_true(!page.is_task_done("Enviar informe"), "pending again");
      assert_deep_equal(page.texts(".group_title"), ["Sin fecha · 1"]);
      assert_true(page.is_hidden("done_section"), "no done tasks left");
      const saved = saved_tasks()[0];
      assert_equal(saved.done, false);
      assert_equal(saved.done_at, null);
    },
    stored([
      saved_task("a", "Enviar informe", {
        done: true,
        done_at: local_iso(2026, 10, 13),
      }),
    ]),
  ));

// ---------------------------------------------------------------------------
// Editing
// ---------------------------------------------------------------------------

const EDIT_TASK = saved_task("a", "Pagar la luz", {
  due_date: "2026-10-20",
  priority: "low",
  note: "Con el recibo",
});

test("tocar el título abre el diálogo con los datos de la tarea", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click_title("Pagar la luz");
    assert_true(page.is_open("edit_dialog"), "the dialog is open");
    assert_equal(page.value("edit_title_input"), "Pagar la luz");
    assert_equal(page.value("edit_due_input"), "2026-10-20");
    assert_equal(page.checked_radio("edit_priority"), "low");
    assert_equal(page.value("edit_note_input"), "Con el recibo");
    assert_equal(page.focused_id(), "edit_title_input");
    assert_true(page.is_hidden("edit_warning"), "no warning");
  }, stored([EDIT_TASK])));

test("el lápiz también abre el diálogo", () =>
  with_page(async (page) => {
    await page.click_edit("Pagar la luz");
    assert_true(page.is_open("edit_dialog"), "the dialog is open");
    assert_equal(page.value("edit_title_input"), "Pagar la luz");
  }, stored([EDIT_TASK])));

test("guardar cambios actualiza la lista, lo guardado y el foco", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click_title("Pagar la luz");
    page.type("edit_title_input", "Pagar el agua");
    await page.click("edit_due_today_button");
    page.set_radio("edit_priority", "high");
    page.type("edit_note_input", "Hoy mismo");
    await page.submit("edit_form");
    assert_true(!page.is_open("edit_dialog"), "the dialog is closed");
    assert_true(!page.has_task("Pagar la luz"), "the old title is gone");
    assert_deep_equal(page.meta_of("Pagar el agua"), [
      "Hoy",
      "Prioridad alta",
      "Hoy mismo",
    ]);
    assert_deep_equal(page.texts(".group_title"), ["Hoy · 1"]);
    assert_equal(page.focused_task_title(), "Pagar el agua");
    await page.sleep(SETTLE_MILLISECONDS);
    assert_equal(page.text("live_status"), "Tarea guardada: Pagar el agua.");
    const saved = saved_tasks()[0];
    assert_equal(saved.title, "Pagar el agua");
    assert_equal(saved.due_date, "2026-10-14");
    assert_equal(saved.priority, "high");
    assert_equal(saved.note, "Hoy mismo");
  }, stored([EDIT_TASK])));

test("Quitar saca la fecha de la tarea", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click_title("Pagar la luz");
    await page.click("edit_due_clear_button");
    await page.submit("edit_form");
    assert_equal(saved_tasks()[0].due_date, null);
    assert_deep_equal(page.texts(".group_title"), ["Sin fecha · 1"]);
  }, stored([EDIT_TASK])));

test("un título vacío en el diálogo avisa y no lo cierra", () =>
  with_page(async (page) => {
    await page.click_title("Pagar la luz");
    page.type("edit_title_input", "  ");
    await page.submit("edit_form");
    assert_true(page.is_open("edit_dialog"), "the dialog stays open");
    assert_true(!page.is_hidden("edit_warning"), "the warning is shown");
    assert_equal(page.text("edit_warning"), "La tarea necesita un título.");
    assert_equal(page.focused_id(), "edit_title_input");
    assert_equal(saved_tasks()[0].title, "Pagar la luz", "nothing changed");
  }, stored([EDIT_TASK])));

test("Cancelar y Escape cierran sin cambiar nada y devuelven el foco", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click_title("Pagar la luz");
    page.type("edit_title_input", "Otro título");
    await page.click("edit_cancel_button");
    assert_true(!page.is_open("edit_dialog"), "closed");
    assert_true(page.has_task("Pagar la luz"), "the title did not change");
    assert_equal(page.focused_task_title(), "Pagar la luz");

    await page.click_title("Pagar la luz");
    page.type("edit_title_input", "Otro título");
    await page.close_dialog("edit_dialog");
    assert_true(page.has_task("Pagar la luz"), "Escape changed nothing");
    assert_equal(page.focused_task_title(), "Pagar la luz");
  }, stored([EDIT_TASK])));

// ---------------------------------------------------------------------------
// Deleting and Undo
// ---------------------------------------------------------------------------

const THREE_TASKS = [
  saved_task("a", "Primera"),
  saved_task("b", "Segunda", { created_at: local_iso(2026, 10, 2) }),
  saved_task("c", "Tercera", { created_at: local_iso(2026, 10, 3) }),
];

test("borrar quita la tarea, ofrece Deshacer y pasa el foco a la siguiente", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    assert_true(page.is_hidden("undo_bar"), "no undo bar yet");
    await page.click_delete("Primera");
    assert_true(!page.has_task("Primera"), "the task is gone");
    assert_equal(saved_tasks().length, 2);
    assert_true(!page.is_hidden("undo_bar"), "the undo bar is shown");
    assert_equal(page.text("undo_text"), "Tarea borrada");
    assert_equal(page.focused_task_title(), "Segunda");
    assert_true(
      page.timers.some((timer) => timer.milliseconds === UNDO_MILLISECONDS),
      "the page asked for a 6000 ms wait",
    );
    await page.sleep(SETTLE_MILLISECONDS);
    assert_equal(
      page.text("live_status"),
      "Tarea borrada. Deshacer disponible durante unos segundos.",
    );
  }, stored(THREE_TASKS)));

test("al borrar la última, el foco vuelve a la anterior", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click_delete("Tercera");
    assert_equal(page.focused_task_title(), "Segunda");
  }, stored(THREE_TASKS)));

test("al borrar la única, el foco va al cuadro de agregar", () =>
  with_page(async (page) => {
    await page.click_delete("Sola");
    assert_equal(page.focused_id(), "title_input");
    assert_equal(page.text("summary"), "Sin tareas");
  }, stored([saved_task("a", "Sola")])));

test("Deshacer trae la tarea de vuelta y esconde el aviso", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click_delete("Segunda");
    await page.click("undo_button");
    assert_true(page.has_task("Segunda"), "the task is back");
    assert_equal(saved_tasks().length, 3);
    assert_true(page.is_hidden("undo_bar"), "the undo bar is hidden");
    assert_equal(page.focused_task_title(), "Segunda");
    await page.sleep(SETTLE_MILLISECONDS);
    assert_equal(page.text("live_status"), "Tarea restaurada.");
  }, stored(THREE_TASKS)));

test("pasados los 6 segundos el aviso se va y ya no se puede deshacer", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click_delete("Segunda");
    const timer = page.timers.find(
      (entry) => entry.milliseconds === UNDO_MILLISECONDS,
    );
    timer.run();
    assert_true(page.is_hidden("undo_bar"), "the bar is hidden");
    await page.click("undo_button");
    assert_true(!page.has_task("Segunda"), "it was not restored");
    assert_equal(saved_tasks().length, 2);
  }, stored(THREE_TASKS)));

test("borrar desde el diálogo de edición", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click_title("Segunda");
    await page.click("edit_delete_button");
    assert_true(!page.is_open("edit_dialog"), "the dialog is closed");
    assert_true(!page.has_task("Segunda"), "the task is gone");
    assert_equal(page.text("undo_text"), "Tarea borrada");
    assert_true(!page.is_hidden("undo_bar"), "the undo bar is shown");
  }, stored(THREE_TASKS)));

// ---------------------------------------------------------------------------
// Delete the done ones
// ---------------------------------------------------------------------------

const DONE_TASKS = [
  saved_task("a", "Pendiente"),
  saved_task("b", "Informe uno", {
    done: true,
    done_at: local_iso(2026, 10, 12),
  }),
  saved_task("c", "Informe dos", {
    done: true,
    done_at: local_iso(2026, 10, 13),
  }),
  saved_task("d", "Compra", { done: true, done_at: local_iso(2026, 10, 11) }),
];

test("Borrar hechas pregunta y, si se acepta, las borra con Deshacer", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click("clear_done_button");
    await wait_for_confirmation(page);
    assert_equal(
      page.text("confirm_text"),
      "¿Borrar 3 tareas hechas? Podrás deshacerlo unos segundos.",
    );
    assert_equal(page.text("confirm_ok_button"), "Borrar");
    assert_equal(page.focused_id(), "confirm_cancel_button");
    await page.click("confirm_ok_button");
    assert_true(!page.is_open("confirm_dialog"), "the question is closed");
    assert_equal(saved_tasks().length, 1);
    assert_equal(page.text("undo_text"), "3 tareas borradas");
    assert_true(page.is_hidden("done_section"), "no done tasks left");
    await page.click("undo_button");
    assert_equal(saved_tasks().length, 4);
  }, stored(DONE_TASKS)));

test("Borrar hechas y cancelar no borra nada y vuelve al botón", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    page.set_open("done_section", true);
    await page.click("clear_done_button");
    await wait_for_confirmation(page);
    await page.click("confirm_cancel_button");
    assert_true(!page.is_open("confirm_dialog"), "the question is closed");
    assert_equal(saved_tasks().length, 4);
    assert_equal(page.focused_id(), "clear_done_button");
    assert_true(page.is_hidden("undo_bar"), "nothing to undo");
  }, stored(DONE_TASKS)));

test("Borrar hechas con Escape cuenta como cancelar", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    page.set_open("done_section", true);
    await page.click("clear_done_button");
    await wait_for_confirmation(page);
    await page.close_dialog("confirm_dialog");
    assert_equal(saved_tasks().length, 4);
    assert_equal(page.focused_id(), "clear_done_button");
  }, stored(DONE_TASKS)));

test("con una sola hecha la pregunta y el aviso van en singular", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click("clear_done_button");
    await wait_for_confirmation(page);
    assert_equal(
      page.text("confirm_text"),
      "¿Borrar 1 tarea hecha? Podrás deshacerlo unos segundos.",
    );
    await page.click("confirm_ok_button");
    assert_equal(page.text("undo_text"), "Tarea borrada");
  }, stored([DONE_TASKS[0], DONE_TASKS[1]])));

test("Borrar hechas solo borra las que muestra la búsqueda", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    page.type("search_input", "informe");
    await page.click("clear_done_button");
    await wait_for_confirmation(page);
    assert_equal(
      page.text("confirm_text"),
      "¿Borrar 2 tareas hechas? Podrás deshacerlo unos segundos.",
    );
    await page.click("confirm_ok_button");
    assert_deep_equal(
      saved_tasks().map((task) => task.title),
      ["Pendiente", "Compra"],
    );
  }, stored(DONE_TASKS)));

// ---------------------------------------------------------------------------
// Search and filter
// ---------------------------------------------------------------------------

const SEARCH_TASKS = [
  saved_task("a", "Pagar la LUZ"),
  saved_task("b", "Llamar", {
    note: "Pagar el seguro",
    created_at: local_iso(2026, 10, 2),
  }),
  saved_task("c", "Cumpleaños de mamá", { created_at: local_iso(2026, 10, 3) }),
  saved_task("d", "Cita médica", {
    done: true,
    done_at: local_iso(2026, 10, 12),
  }),
];

test("la búsqueda ignora mayúsculas y tildes, y mira el título y la nota", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    page.type("search_input", "luz");
    assert_deep_equal(page.texts(".task_title"), ["Pagar la LUZ"]);
    page.type("search_input", "PAGAR");
    assert_deep_equal(page.texts(".task_title"), ["Pagar la LUZ", "Llamar"]);
    page.type("search_input", "cumpleanos de MAMA");
    assert_deep_equal(page.texts(".task_title"), ["Cumpleaños de mamá"]);
    page.type("search_input", "medica");
    assert_deep_equal(page.texts("#done_list .task_title"), ["Cita médica"]);
    page.type("search_input", "");
    assert_equal(page.count(".task"), 4);
  }, stored(SEARCH_TASKS)));

test("sin resultados dice qué no coincide", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    page.type("search_input", "  xyz ");
    assert_equal(page.text("empty_message"), "Nada coincide con «xyz».");
    assert_true(!page.is_hidden("empty_message"), "the message is shown");
    assert_equal(page.count(".task"), 0);
    page.type("search_input", "");
    assert_true(page.is_hidden("empty_message"), "the message is gone");
  }, stored(SEARCH_TASKS)));

test("el filtro Pendientes, Hechas y Todas", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    assert_equal(page.value("filter_select"), "pending");
    assert_true(!page.is_open("done_section"), "done tasks are folded");
    assert_equal(page.count("#task_groups .task"), 3);

    page.choose("filter_select", "done");
    assert_equal(page.count("#task_groups .task"), 0);
    assert_true(page.is_open("done_section"), "done tasks are open");
    assert_equal(page.count("#done_list .task"), 1);

    page.choose("filter_select", "all");
    assert_equal(page.count("#task_groups .task"), 3);
    assert_true(page.is_open("done_section"), "done tasks stay open");

    page.choose("filter_select", "pending");
    assert_true(!page.is_open("done_section"), "folded again");
  }, stored(SEARCH_TASKS)));

test("el filtro Hechas sin ninguna hecha lo dice", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    page.choose("filter_select", "done");
    assert_equal(page.text("empty_message"), "Todavía no hay tareas hechas.");
  }, stored([saved_task("a", "Pendiente")])));

// ---------------------------------------------------------------------------
// Export and import
// ---------------------------------------------------------------------------

function backup_text(tasks) {
  return JSON.stringify({ app: "to_do_list", version: 1, tasks });
}

test("Exportar descarga tareas.json con todas las tareas", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await page.click("export_button");
    assert_equal(page.downloads.length, 1);
    assert_equal(page.downloads[0].name, "tareas.json");
    const data = JSON.parse(await page.read_download(0));
    assert_equal(data.app, "to_do_list");
    assert_equal(data.version, 1);
    assert_equal(
      data.exported_at,
      new Date(2026, 9, 14, 10, 30).toISOString(),
    );
    assert_deep_equal(data.tasks, WEEK_TASKS);
    await page.sleep(SETTLE_MILLISECONDS);
    assert_equal(page.text("live_status"), "Descargado como tareas.json.");
  }, stored(WEEK_TASKS)));

test("Importar pregunta, y al aceptar suma las tareas y reemplaza las repetidas", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    const file = backup_text([
      saved_task("a", "Pagar la luz y el agua"),
      saved_task("z", "Tarea de otro equipo"),
    ]);
    await page.choose_file("import_file", file);
    await wait_for_confirmation(page);
    assert_equal(
      page.text("confirm_text"),
      "El archivo trae 2 tareas (1 reemplaza a una que ya está). ¿Importar?",
    );
    assert_equal(page.text("confirm_ok_button"), "Importar");
    await page.click("confirm_ok_button");
    assert_true(page.has_task("Pagar la luz y el agua"), "replaced");
    assert_true(!page.has_task("Pagar la luz"), "the old one is gone");
    assert_true(page.has_task("Tarea de otro equipo"), "added");
    assert_true(page.has_task("Llamar al banco"), "the others stay");
    assert_equal(saved_tasks().length, 8);
    assert_equal(page.text("backup_message"), "2 tareas importadas.");
    assert_true(!page.has_class("backup_message", "is_error"), "not an error");
    assert_true(!page.is_hidden("backup_message"), "shown");
  }, stored(WEEK_TASKS)));

test("Importar con una sola tarea nueva", () =>
  with_page(async (page) => {
    await page.choose_file(
      "import_file",
      backup_text([saved_task("z", "Sola")]),
    );
    await wait_for_confirmation(page);
    assert_equal(
      page.text("confirm_text"),
      "El archivo trae 1 tarea. ¿Importar?",
    );
    await page.click("confirm_ok_button");
    assert_equal(page.text("backup_message"), "1 tarea importada.");
  }));

test("Importar y cancelar no cambia nada", () =>
  with_page(async (page) => {
    await page.choose_file(
      "import_file",
      backup_text([saved_task("z", "Sola")]),
    );
    await wait_for_confirmation(page);
    await page.click("confirm_cancel_button");
    assert_true(!page.has_task("Sola"), "nothing imported");
    assert_equal(saved_tasks().length, 1);
    assert_equal(page.focused_id(), "import_button");
    assert_true(page.is_hidden("backup_message"), "no message");
  }, stored([saved_task("a", "Mía")])));

const NOT_A_BACKUP = "Este archivo no es un respaldo de la lista de tareas.";
const BAD_BACKUPS = [
  [
    "un texto que no es JSON",
    "esto no es un respaldo",
    "Este archivo no es un JSON válido.",
  ],
  ["un JSON vacío", "{}", NOT_A_BACKUP],
  [
    "un respaldo de otra página",
    JSON.stringify({ app: "calendar", version: 1, events: [] }),
    NOT_A_BACKUP,
  ],
  [
    "otra versión",
    JSON.stringify({ app: "to_do_list", version: 2, tasks: [] }),
    "Este respaldo es de otra versión de la página.",
  ],
  [
    "sin tareas válidas",
    JSON.stringify({ app: "to_do_list", version: 1, tasks: [{ id: 1 }] }),
    "El respaldo no trae ninguna tarea válida.",
  ],
];

for (const [name, text, message] of BAD_BACKUPS) {
  test(`Importar ${name} avisa y no toca nada`, () =>
    with_page(async (page) => {
      await page.choose_file("import_file", text);
      await page.wait_for(
        () => !page.is_hidden("backup_message"),
        "the message",
      );
      assert_equal(page.text("backup_message"), message);
      assert_true(page.has_class("backup_message", "is_error"), "is an error");
      assert_true(!page.is_open("confirm_dialog"), "no question asked");
      assert_equal(saved_tasks().length, 1);
    }, stored([saved_task("a", "Mía")])));
}

// ---------------------------------------------------------------------------
// Saving fails
// ---------------------------------------------------------------------------

test("si no se puede guardar, avisa y la lista sigue funcionando", () =>
  with_page(async (page) => {
    assert_true(page.is_hidden("storage_notice"), "no notice yet");
    page.block_storage();
    await add_task(page, "No se guarda");
    assert_true(!page.is_hidden("storage_notice"), "the notice is shown");
    assert_true(page.has_task("No se guarda"), "the task is on the list");
    assert_equal(page.text("summary"), "1 pendiente");
  }));
