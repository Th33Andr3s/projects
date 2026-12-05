// Tests of the page (js/main.js) through the real page, in an iframe
// (tests/page_driver.js). "Today" is fixed at Wednesday 14 October 2026
// (docs/03-arquitectura.md, 9.6); every expected text is worked out by hand
// from that day and from the calendar of October 2026 to January 2027.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";

// H-cal-1 (docs/01-plan-de-trabajo.md, decision of 2026-12-04): the space
// inside "3:30 p. m." is a normal one today, not a non-breaking one. When
// H-cal-1 is fixed, this constant becomes "\u{00A0}" and the texts below
// follow it.
const SPACE = " ";
const EN_DASH = "\u{2013}";
const EVENTS_KEY = "calendar_events";
const VIEW_KEY = "calendar_view";
const MAX_MARKS_PER_DAY = 3;
const REVOKE_URL_DELAY_MILLISECONDS = 1000;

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

const with_events = (...events) => ({ [EVENTS_KEY]: JSON.stringify(events) });
const saved_events = () => JSON.parse(localStorage.getItem(EVENTS_KEY));

// Opens the page with "today" fixed.
function with_today(body, stored = {}) {
  return with_page(async (page) => {
    await page.set_today(2026, 10, 14);
    await body(page);
  }, stored);
}

// Fills the dialog as a person would and saves.
async function fill_and_save(page, fields) {
  const {
    title,
    date,
    all_day = true,
    start = "",
    end = "",
    color,
    repeat,
    notes,
  } = fields;
  if (title !== undefined) page.set_value("event_title", title);
  if (date !== undefined) page.set_value("event_date", date);
  if (page.is_checked("event_all_day") !== all_day) {
    await page.click("event_all_day");
  }
  if (!all_day) {
    page.set_value("event_start", start);
    page.set_value("event_end", end);
  }
  if (color) await page.pick_color(color);
  if (repeat) page.choose("event_repeat", repeat);
  if (notes !== undefined) page.set_value("event_notes", notes);
  await page.click("save_button");
}

// ---------------------------------------------------------------------------
// The month
// ---------------------------------------------------------------------------

test("la cuadrícula tiene 42 días y los encabezados empiezan en lunes", () =>
  with_page((page) => {
    assert_equal(page.count(".day_button"), 42);
    assert_deep_equal(
      page.texts("#month_grid thead th"),
      ["L", "M", "M", "J", "V", "S", "D"],
    );
    assert_deep_equal(page.attributes("#month_grid thead th", "abbr"), [
      "Lunes",
      "Martes",
      "Miércoles",
      "Jueves",
      "Viernes",
      "Sábado",
      "Domingo",
    ]);
    assert_equal(page.count('.day_button[tabindex="0"]'), 1);
    assert_equal(page.count(".day_button.is_today"), 1);
    assert_equal(page.count('.day_button[aria-current="date"]'), 1);
  }));

test("con hoy el miércoles 14 de octubre de 2026: el mes, el día elegido y el detalle", () =>
  with_today((page) => {
    assert_equal(page.text("month_title"), "Octubre de 2026");
    const days = page.grid_days();
    assert_equal(days[0], "2026-09-28");
    assert_equal(days[41], "2026-11-08");
    assert_equal(page.selected_day(), "2026-10-14");
    assert_true(
      page.day_has_class("2026-10-14", "is_today"),
      "today is marked",
    );
    assert_equal(page.count(".day_button.is_today"), 1);
    assert_equal(page.count(".day_button.is_outside"), 11);
    assert_true(
      page.day_has_class("2026-09-28", "is_outside"),
      "28 Sep is outside",
    );
    assert_true(
      !page.day_has_class("2026-10-01", "is_outside"),
      "1 Oct is inside",
    );
    assert_equal(page.text("day_title"), "Miércoles 14 de octubre de 2026");
    assert_true(!page.is_hidden("day_empty"), "the empty note is shown");
    assert_equal(page.text("day_empty"), "No hay eventos este día.");
    assert_true(page.is_hidden("day_events"), "no list of events");
    assert_true(page.is_hidden("day_holiday"), "not a holiday");
  }));

test("lo que lee un lector de pantalla en cada día: fecha, hoy, festivo y eventos", () =>
  with_today((page) => {
    assert_equal(
      page.day_label("2026-10-14"),
      "Miércoles 14 de octubre de 2026, hoy",
    );
    assert_equal(page.day_label("2026-10-15"), "Jueves 15 de octubre de 2026");
    assert_equal(
      page.day_label("2026-10-12"),
      "Lunes 12 de octubre de 2026, festivo: Día de la Raza",
    );
    assert_equal(
      page.day_label("2026-10-20"),
      "Martes 20 de octubre de 2026, 1 evento",
    );
    assert_equal(
      page.day_label("2026-10-21"),
      "Miércoles 21 de octubre de 2026, 2 eventos",
    );
  }, {
    ...with_events(
      make_event({ id: "a", date: "2026-10-20" }),
      make_event({ id: "b", date: "2026-10-21" }),
      make_event({ id: "c", date: "2026-10-21", title: "Otro" }),
    ),
  }));

test("el día de hoy con festivo y con eventos dice todo, en orden", () =>
  with_page(async (page) => {
    await page.set_today(2026, 10, 12);
    assert_equal(
      page.day_label("2026-10-12"),
      "Lunes 12 de octubre de 2026, hoy, festivo: Día de la Raza, 1 evento",
    );
  }, with_events(make_event({ date: "2026-10-12" }))));

test("mes anterior, mes siguiente y Hoy mueven el mes y conservan el día", () =>
  with_today(async (page) => {
    await page.click("month_next");
    assert_equal(page.text("month_title"), "Noviembre de 2026");
    assert_equal(page.selected_day(), "2026-11-14");
    assert_equal(page.grid_days()[0], "2026-10-26");
    await page.click("month_prev");
    await page.click("month_prev");
    assert_equal(page.text("month_title"), "Septiembre de 2026");
    assert_equal(page.selected_day(), "2026-09-14");
    await page.click("month_today");
    assert_equal(page.text("month_title"), "Octubre de 2026");
    assert_equal(page.selected_day(), "2026-10-14");
  }));

test("cambiar de mes desde un día 31 deja el último día del otro mes", () =>
  with_today(async (page) => {
    await page.click_day("2026-10-31");
    await page.click("month_next");
    assert_equal(page.selected_day(), "2026-11-30");
    await page.click("month_next");
    assert_equal(page.selected_day(), "2026-12-30");
    await page.click_day("2026-12-31");
    await page.click("month_next");
    assert_equal(page.text("month_title"), "Enero de 2027");
    await page.click("month_next");
    assert_equal(page.selected_day(), "2027-02-28");
  }));

test("tocar un día lo elige, lo deja con el foco y muestra su detalle", () =>
  with_today(async (page) => {
    await page.click_day("2026-10-20");
    assert_equal(page.selected_day(), "2026-10-20");
    assert_equal(page.focused_day(), "2026-10-20");
    assert_equal(page.text("day_title"), "Martes 20 de octubre de 2026");
    assert_equal(
      page.attributes('td[aria-selected="true"] .day_button', "data-date")
        .join(),
      "2026-10-20",
    );
    assert_equal(page.count('td[aria-selected="true"]'), 1);
  }));

test("tocar un día de otro mes cambia de mes", () =>
  with_today(async (page) => {
    await page.click_day("2026-11-03");
    assert_equal(page.text("month_title"), "Noviembre de 2026");
    assert_equal(page.selected_day(), "2026-11-03");
    await page.click_day("2026-10-26");
    assert_equal(page.text("month_title"), "Octubre de 2026");
  }));

test("un festivo muestra su nombre en el detalle y se quita al elegir otro día", () =>
  with_today(async (page) => {
    await page.click_day("2026-10-12");
    assert_true(!page.is_hidden("day_holiday"), "the holiday is shown");
    assert_equal(page.text("day_holiday_name"), "Festivo: Día de la Raza");
    await page.click_day("2026-10-13");
    assert_true(page.is_hidden("day_holiday"), "the holiday is gone");
    assert_equal(page.text("day_holiday_name"), "");
  }));

test("las flechas mueven el día, Inicio y Fin van a los extremos de la semana, Re Pág y Av Pág cambian de mes", () =>
  with_today(async (page) => {
    // Wednesday 14 October 2026.
    const steps = [
      ["ArrowRight", "2026-10-15"],
      ["ArrowLeft", "2026-10-14"],
      ["ArrowDown", "2026-10-21"],
      ["ArrowUp", "2026-10-14"],
      ["Home", "2026-10-12"],
      ["End", "2026-10-18"],
      ["PageDown", "2026-11-18"],
      ["PageUp", "2026-10-18"],
    ];
    for (const [key, expected] of steps) {
      const handled = await page.press_on_day(page.selected_day(), key);
      assert_true(handled, `${key} was taken by the page`);
      assert_equal(page.selected_day(), expected, key);
      assert_equal(page.focused_day(), expected, `${key} moves the focus`);
    }
  }));

test("las flechas cruzan el límite del mes y del año", () =>
  with_today(async (page) => {
    await page.click_day("2026-10-01");
    await page.press_on_day("2026-10-01", "ArrowLeft");
    assert_equal(page.selected_day(), "2026-09-30");
    assert_equal(page.text("month_title"), "Septiembre de 2026");
    await page.click_day("2026-09-30");
    await page.press_on_day("2026-09-30", "ArrowRight");
    assert_equal(page.text("month_title"), "Octubre de 2026");
    await page.click_day("2026-10-31");
    await page.press_on_day("2026-10-31", "PageDown");
    assert_equal(page.selected_day(), "2026-11-30");
    await page.click_day("2026-11-30");
    await page.press_on_day("2026-11-30", "ArrowDown");
    assert_equal(page.selected_day(), "2026-12-07");
  }));

test("otra tecla no hace nada y se deja pasar", () =>
  with_today(async (page) => {
    const handled = await page.press_on_day("2026-10-14", "a");
    assert_equal(handled, false);
    assert_equal(page.selected_day(), "2026-10-14");
    assert_true(!page.is_open("event_dialog"), "no dialog");
  }));

test("Enter sobre un día abre el diálogo para agregar un evento ese día", () =>
  with_today(async (page) => {
    await page.click_day("2026-10-20");
    const handled = await page.press_on_day("2026-10-20", "Enter");
    assert_true(handled, "Enter was taken by the page");
    assert_true(page.is_open("event_dialog"), "the dialog is open");
    assert_equal(page.text("dialog_title"), "Agregar evento");
    assert_equal(page.value("event_date"), "2026-10-20");
  }));

// ---------------------------------------------------------------------------
// Marks on the days
// ---------------------------------------------------------------------------

test("cada día muestra un punto por evento, del color del evento", () =>
  with_today(
    (page) => {
      assert_deep_equal(page.day_marks("2026-10-20"), ["mark color_red"]);
      assert_deep_equal(page.day_marks("2026-10-21"), [
        "mark color_teal",
        "mark color_pink",
      ]);
      assert_deep_equal(page.day_marks("2026-10-22"), []);
    },
    with_events(
      make_event({ id: "a", date: "2026-10-20", color: "red" }),
      make_event({ id: "b", date: "2026-10-21", color: "teal", title: "B" }),
      make_event({ id: "c", date: "2026-10-21", color: "pink", title: "C" }),
    ),
  ));

test("hasta 3 puntos por día y, si hay más, un +N", () =>
  with_today((page) => {
    for (
      const [iso, total] of [["2026-10-20", 3], ["2026-10-21", 4], [
        "2026-10-22",
        5,
      ]]
    ) {
      const marks = page.day_marks(iso);
      const dots = marks.filter((mark) => mark.startsWith("mark "));
      assert_equal(dots.length, MAX_MARKS_PER_DAY, `${iso} dots`);
      const extra = total - MAX_MARKS_PER_DAY;
      assert_equal(marks.length, extra > 0 ? 4 : 3, `${iso} marks`);
      assert_equal(
        page.day_marks_text(iso),
        extra > 0 ? `+${extra}` : "",
        `${iso} text`,
      );
    }
  }, {
    [EVENTS_KEY]: JSON.stringify(
      [["2026-10-20", 3], ["2026-10-21", 4], ["2026-10-22", 5]].flatMap(
        ([date, total]) =>
          Array.from({ length: total }, (_, index) =>
            make_event({ id: `${date}-${index}`, date, title: `E${index}` })),
      ),
    ),
  }));

test("un festivo lleva su anillo antes de los puntos de los eventos", () =>
  with_today((page) => {
    assert_deep_equal(page.day_marks("2026-10-12"), [
      "holiday_mark",
      "mark color_orange",
    ]);
    assert_deep_equal(page.day_marks("2026-11-02"), ["holiday_mark"]);
  }, with_events(make_event({ date: "2026-10-12", color: "orange" }))));

test("el anillo del festivo y 3 puntos dejan el +N en 1 más", () =>
  with_today((page) => {
    assert_equal(page.day_marks("2026-10-12").length, 5);
    assert_equal(page.day_marks_text("2026-10-12"), "+1");
  }, {
    [EVENTS_KEY]: JSON.stringify(
      Array.from(
        { length: 4 },
        (_, index) =>
          make_event({
            id: `h${index}`,
            date: "2026-10-12",
            title: `H${index}`,
          }),
      ),
    ),
  }));

test("un evento repetido sale en cada fecha que le toca dentro del mes que se ve", () =>
  with_today(
    (page) => {
      // Weekly from Monday 5 October: the 12th, 19th and 26th.
      for (
        const iso of ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"]
      ) {
        assert_true(
          page.day_marks(iso).some((mark) => mark.startsWith("mark ")),
          `${iso} has the weekly event`,
        );
      }
      assert_deep_equal(page.day_marks("2026-10-06"), []);
      // Monthly on the 31st: only in October's 31st, in this grid.
      assert_true(
        page.day_marks("2026-10-31").some((mark) => mark.startsWith("mark ")),
        "31 Oct has the monthly event",
      );
    },
    with_events(
      make_event({
        id: "w",
        date: "2026-10-05",
        repeat: "weekly",
        title: "Semanal",
      }),
      make_event({
        id: "m",
        date: "2026-01-31",
        repeat: "monthly",
        title: "Mensual",
      }),
    ),
  ));

test("un evento mensual del 31 no sale en un mes de 30 días", () =>
  with_today(async (page) => {
    await page.click("month_next");
    assert_equal(page.text("month_title"), "Noviembre de 2026");
    // The grid also shows 26 to 31 October, where the 31st does have it.
    for (const iso of page.grid_days().filter((day) => day >= "2026-11-01")) {
      assert_deep_equal(
        page.day_marks(iso).filter((mark) => mark.startsWith("mark ")),
        [],
        iso,
      );
    }
  }, with_events(make_event({ date: "2026-01-31", repeat: "monthly" }))));

// ---------------------------------------------------------------------------
// Detail of the day
// ---------------------------------------------------------------------------

test("el detalle del día lista los eventos en orden, con su hora y su repetición", () =>
  with_today(
    (page) => {
      assert_deep_equal(page.texts("#day_events .event_title"), [
        "Pago",
        "Desayuno",
        "Cena",
      ]);
      assert_deep_equal(page.texts("#day_events .event_time"), [
        "Todo el día · Se repite cada mes",
        `8:00${SPACE}a.${SPACE}m. ${EN_DASH} 9:30${SPACE}a.${SPACE}m.`,
        `7:00${SPACE}p.${SPACE}m. · Se repite cada semana`,
      ]);
      assert_true(page.is_hidden("day_empty"), "the empty note is gone");
      assert_true(!page.is_hidden("day_events"), "the list is shown");
      assert_deep_equal(
        page.attributes("#day_events .icon_button", "aria-label"),
        [
          "Editar evento: Pago",
          "Editar evento: Desayuno",
          "Editar evento: Cena",
        ],
      );
    },
    with_events(
      make_event({
        id: "a",
        title: "Cena",
        date: "2026-10-07",
        all_day: false,
        start: "19:00",
        repeat: "weekly",
      }),
      make_event({
        id: "b",
        title: "Desayuno",
        all_day: false,
        start: "08:00",
        end: "09:30",
      }),
      make_event({
        id: "c",
        title: "Pago",
        date: "2026-09-14",
        repeat: "monthly",
      }),
    ),
  ));

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

test("las pestañas Mes y Próximos muestran su panel y recuerdan la vista", () =>
  with_today(async (page) => {
    assert_equal(page.attribute("tab_month", "aria-selected"), "true");
    await page.click("tab_upcoming");
    assert_equal(page.attribute("tab_upcoming", "aria-selected"), "true");
    assert_equal(page.attribute("tab_month", "aria-selected"), "false");
    assert_equal(page.attribute("tab_upcoming", "tabindex"), "0");
    assert_equal(page.attribute("tab_month", "tabindex"), "-1");
    assert_true(page.is_hidden("panel_month"), "month is hidden");
    assert_true(!page.is_hidden("panel_upcoming"), "upcoming is shown");
    assert_deep_equal(JSON.parse(localStorage.getItem(VIEW_KEY)), {
      view: "upcoming",
    });
    await page.click("tab_month");
    assert_deep_equal(JSON.parse(localStorage.getItem(VIEW_KEY)), {
      view: "month",
    });
  }));

test("las flechas, Inicio y Fin cambian de pestaña y mueven el foco", () =>
  with_today(async (page) => {
    const steps = [
      ["tab_month", "ArrowRight", "tab_upcoming"],
      ["tab_upcoming", "ArrowRight", "tab_month"],
      ["tab_month", "ArrowLeft", "tab_upcoming"],
      ["tab_upcoming", "Home", "tab_month"],
      ["tab_month", "End", "tab_upcoming"],
    ];
    for (const [from, key, to] of steps) {
      await page.press_key(from, key);
      assert_equal(
        page.attribute(to, "aria-selected"),
        "true",
        `${key} from ${from}`,
      );
      assert_equal(page.focused_id(), to, `${key} from ${from}`);
    }
    await page.press_key("tab_upcoming", "a");
    assert_equal(page.attribute("tab_upcoming", "aria-selected"), "true");
  }));

// ---------------------------------------------------------------------------
// The dialog: add
// ---------------------------------------------------------------------------

test("Agregar evento abre el diálogo vacío, con la fecha del día elegido y el foco en el título", () =>
  with_today(async (page) => {
    await page.click_day("2026-10-20");
    await page.click("add_event_button");
    assert_true(page.is_open("event_dialog"), "the dialog is open");
    assert_equal(page.text("dialog_title"), "Agregar evento");
    assert_equal(page.value("event_title"), "");
    assert_equal(page.value("event_date"), "2026-10-20");
    assert_equal(page.is_checked("event_all_day"), true);
    assert_true(page.is_hidden("event_times"), "no hours for an all-day event");
    assert_equal(page.color_checked(), "green");
    assert_equal(page.value("event_repeat"), "none");
    assert_equal(page.value("event_notes"), "");
    assert_true(page.is_hidden("delete_button"), "nothing to delete yet");
    assert_true(page.is_hidden("delete_confirm"), "no confirmation");
    assert_equal(page.focused_id(), "event_title");
    assert_equal(page.attribute("event_date", "min"), "1900-01-01");
    assert_equal(page.attribute("event_date", "max"), "2200-12-31");
  }));

test("las horas aparecen al quitar Todo el día y el aviso de repetición, al elegir una", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    await page.click("event_all_day");
    assert_true(!page.is_hidden("event_times"), "hours are shown");
    await page.click("event_all_day");
    assert_true(page.is_hidden("event_times"), "hours are hidden again");
    assert_true(page.is_hidden("event_repeat_hint"), "no hint");
    for (const repeat of ["weekly", "monthly", "yearly"]) {
      page.choose("event_repeat", repeat);
      assert_true(
        !page.is_hidden("event_repeat_hint"),
        `${repeat} shows the hint`,
      );
    }
    page.choose("event_repeat", "none");
    assert_true(page.is_hidden("event_repeat_hint"), "none hides the hint");
  }));

test("guardar un evento con horas: se ve en el detalle, con su punto, y el foco vuelve al día", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    await fill_and_save(page, {
      title: "Reunión",
      all_day: false,
      start: "08:00",
      end: "09:30",
      color: "purple",
      notes: "Llevar el contrato",
    });
    assert_true(!page.is_open("event_dialog"), "the dialog is closed");
    assert_deep_equal(page.texts("#day_events .event_title"), ["Reunión"]);
    assert_deep_equal(page.texts("#day_events .event_time"), [
      `8:00${SPACE}a.${SPACE}m. ${EN_DASH} 9:30${SPACE}a.${SPACE}m.`,
    ]);
    assert_deep_equal(page.day_marks("2026-10-14"), ["mark color_purple"]);
    assert_equal(page.focused_day(), "2026-10-14");
    assert_true(!page.is_disabled("export_button"), "export is on");
    const [saved] = saved_events();
    assert_equal(saved_events().length, 1);
    assert_deep_equal(
      [
        saved.title,
        saved.date,
        saved.all_day,
        saved.start,
        saved.end,
        saved.color,
        saved.repeat,
        saved.notes,
      ],
      [
        "Reunión",
        "2026-10-14",
        false,
        "08:00",
        "09:30",
        "purple",
        "none",
        "Llevar el contrato",
      ],
    );
    await page.wait_for(
      () => page.text("live_status") === "Evento guardado.",
      "the announcement",
    );
  }));

test("guardar un evento de todo el día que se repite cada mes", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    await fill_and_save(page, { title: "Pagar", repeat: "monthly" });
    assert_deep_equal(page.texts("#day_events .event_time"), [
      "Todo el día · Se repite cada mes",
    ]);
    assert_equal(saved_events()[0].repeat, "monthly");
    assert_equal(saved_events()[0].all_day, true);
    assert_equal(saved_events()[0].start, "");
  }));

test("un evento de otro mes lleva el calendario a ese día", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    await fill_and_save(page, { title: "Viaje", date: "2026-11-20" });
    assert_equal(page.text("month_title"), "Noviembre de 2026");
    assert_equal(page.selected_day(), "2026-11-20");
    assert_deep_equal(page.texts("#day_events .event_title"), ["Viaje"]);
  }));

test("la hora de inicio sin hora de fin se guarda y se muestra sola", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    await fill_and_save(page, {
      title: "Cita",
      all_day: false,
      start: "15:30",
    });
    assert_deep_equal(page.texts("#day_events .event_time"), [
      `3:30${SPACE}p.${SPACE}m.`,
    ]);
    assert_equal(saved_events()[0].end, "");
  }));

test("cada color del diálogo se guarda y se ve en el punto", () =>
  with_today(async (page) => {
    for (const color of ["red", "orange", "green", "teal", "purple", "pink"]) {
      await page.click("add_event_button");
      await fill_and_save(page, { title: `C ${color}`, color });
    }
    assert_deep_equal(
      saved_events().map((event) => event.color),
      ["red", "orange", "green", "teal", "purple", "pink"],
    );
    // The day lists them by title ("C green", "C orange", "C pink", ...).
    assert_deep_equal(page.day_marks("2026-10-14"), [
      "mark color_green",
      "mark color_orange",
      "mark color_pink",
      "mark_more",
    ]);
    assert_equal(page.day_marks_text("2026-10-14"), "+3");
  }));

test("Cancelar cierra el diálogo sin guardar nada", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    page.set_value("event_title", "No se guarda");
    await page.click("cancel_button");
    assert_true(!page.is_open("event_dialog"), "closed");
    assert_equal(page.count("#day_events li"), 0);
    assert_equal(localStorage.getItem(EVENTS_KEY), null);
  }));

// ---------------------------------------------------------------------------
// The dialog: warnings
// ---------------------------------------------------------------------------

test("sin título: avisa bajo el campo, marca el error y deja el foco en el título", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    await page.click("save_button");
    assert_true(page.is_open("event_dialog"), "the dialog stays open");
    assert_equal(page.text("event_title_error"), "Escribe un título.");
    assert_true(!page.is_hidden("event_title_error"), "the warning is shown");
    assert_equal(page.attribute("event_title", "aria-invalid"), "true");
    assert_equal(page.attribute("event_date", "aria-invalid"), "false");
    assert_equal(page.focused_id(), "event_title");
    assert_equal(localStorage.getItem(EVENTS_KEY), null);
  }));

test("sin fecha: avisa y deja el foco en la fecha", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    page.set_value("event_title", "Algo");
    page.set_value("event_date", "");
    await page.click("save_button");
    assert_equal(page.text("event_date_error"), "Elige una fecha.");
    assert_equal(page.attribute("event_date", "aria-invalid"), "true");
    assert_equal(page.focused_id(), "event_date");
  }));

test("con horas y sin inicio: avisa y deja el foco en el inicio", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    page.set_value("event_title", "Algo");
    await page.click("event_all_day");
    await page.click("save_button");
    assert_equal(page.text("event_times_error"), "Escribe la hora de inicio.");
    assert_equal(page.attribute("event_start", "aria-invalid"), "true");
    assert_equal(page.attribute("event_end", "aria-invalid"), "true");
    assert_equal(page.focused_id(), "event_start");
  }));

test("con un fin que no es posterior al inicio: avisa y deja el foco en el fin", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    page.set_value("event_title", "Algo");
    await page.click("event_all_day");
    page.set_value("event_start", "10:00");
    page.set_value("event_end", "10:00");
    await page.click("save_button");
    assert_equal(
      page.text("event_times_error"),
      "La hora de fin debe ser posterior a la de inicio.",
    );
    assert_equal(page.focused_id(), "event_end");
    page.set_value("event_end", "10:01");
    await page.click("save_button");
    assert_true(!page.is_open("event_dialog"), "a minute later is enough");
  }));

test("varios problemas se avisan juntos y el foco va al primero; al abrir de nuevo no quedan avisos", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    page.set_value("event_date", "");
    await page.click("event_all_day");
    await page.click("save_button");
    assert_equal(page.text("event_title_error"), "Escribe un título.");
    assert_equal(page.text("event_date_error"), "Elige una fecha.");
    assert_equal(page.text("event_times_error"), "Escribe la hora de inicio.");
    assert_equal(page.focused_id(), "event_title");
    await page.click("cancel_button");
    await page.click("add_event_button");
    for (
      const id of ["event_title_error", "event_date_error", "event_times_error"]
    ) {
      assert_true(page.is_hidden(id), `${id} is hidden`);
      assert_equal(page.text(id), "");
    }
    assert_equal(page.attribute("event_title", "aria-invalid"), "false");
  }));

test("las fechas fuera de 1900 a 2200 no se guardan", () =>
  with_today(async (page) => {
    await page.click("add_event_button");
    for (const date of ["1899-12-31", "2201-01-01"]) {
      page.set_value("event_title", "Antiguo");
      page.set_value("event_date", date);
      await page.click("save_button");
      assert_equal(page.text("event_date_error"), "Elige una fecha.", date);
    }
    page.set_value("event_date", "1900-01-01");
    await page.click("save_button");
    assert_true(!page.is_open("event_dialog"), "1900 is fine");
    assert_equal(page.text("month_title"), "Enero de 1900");
  }));

// ---------------------------------------------------------------------------
// The dialog: edit and delete
// ---------------------------------------------------------------------------

const EDITABLE = make_event({
  title: "Reunión",
  all_day: false,
  start: "08:00",
  end: "09:30",
  color: "teal",
  repeat: "yearly",
  notes: "Con el equipo",
});

test("editar abre el diálogo con los datos del evento", () =>
  with_today(async (page) => {
    await page.click_event("Reunión");
    assert_true(page.is_open("event_dialog"), "the dialog is open");
    assert_equal(page.text("dialog_title"), "Editar evento");
    assert_equal(page.value("event_title"), "Reunión");
    assert_equal(page.value("event_date"), "2026-10-14");
    assert_equal(page.is_checked("event_all_day"), false);
    assert_true(!page.is_hidden("event_times"), "hours are shown");
    assert_equal(page.value("event_start"), "08:00");
    assert_equal(page.value("event_end"), "09:30");
    assert_equal(page.color_checked(), "teal");
    assert_equal(page.value("event_repeat"), "yearly");
    assert_true(!page.is_hidden("event_repeat_hint"), "the hint is shown");
    assert_equal(page.value("event_notes"), "Con el equipo");
    assert_true(!page.is_hidden("delete_button"), "can delete");
    assert_true(page.is_hidden("delete_confirm"), "no confirmation yet");
  }, with_events(EDITABLE)));

test("guardar los cambios reemplaza al evento: no se agrega otro y conserva su identificador", () =>
  with_today(async (page) => {
    await page.click_event("Reunión");
    await fill_and_save(page, {
      title: "Reunión larga",
      all_day: false,
      start: "08:00",
      end: "11:00",
      color: "red",
      repeat: "none",
      notes: "",
    });
    const events = saved_events();
    assert_equal(events.length, 1);
    assert_equal(events[0].id, "e1");
    assert_deep_equal(
      [events[0].title, events[0].end, events[0].color, events[0].repeat],
      ["Reunión larga", "11:00", "red", "none"],
    );
    assert_deep_equal(page.texts("#day_events .event_title"), [
      "Reunión larga",
    ]);
    assert_equal(page.focused_day(), "2026-10-14");
  }, with_events(EDITABLE)));

test("editar un evento y cambiarle la fecha lleva el calendario a la nueva", () =>
  with_today(async (page) => {
    await page.click_event("Reunión");
    await fill_and_save(page, {
      title: "Reunión",
      date: "2026-12-01",
      all_day: false,
      start: "08:00",
      end: "09:30",
    });
    assert_equal(page.selected_day(), "2026-12-01");
    assert_equal(page.text("month_title"), "Diciembre de 2026");
    assert_equal(saved_events()[0].date, "2026-12-01");
  }, with_events(EDITABLE)));

test("borrar pide confirmar: el foco va a No, y No vuelve al botón Borrar", () =>
  with_today(async (page) => {
    await page.click_event("Reunión");
    await page.click("delete_button");
    assert_true(!page.is_hidden("delete_confirm"), "the confirmation is shown");
    assert_equal(page.focused_id(), "delete_no");
    await page.click("delete_no");
    assert_true(page.is_hidden("delete_confirm"), "the confirmation is hidden");
    assert_equal(page.focused_id(), "delete_button");
    assert_true(page.is_open("event_dialog"), "the dialog is still open");
    assert_equal(saved_events().length, 1);
  }, with_events(EDITABLE)));

test("Sí, borrar quita el evento, cierra el diálogo, avisa y apaga Exportar", () =>
  with_today(async (page) => {
    await page.click_event("Reunión");
    await page.click("delete_button");
    await page.click("delete_yes");
    assert_true(!page.is_open("event_dialog"), "the dialog is closed");
    assert_deep_equal(saved_events(), []);
    assert_equal(page.count("#day_events li"), 0);
    assert_true(!page.is_hidden("day_empty"), "the empty note is back");
    assert_deep_equal(page.day_marks("2026-10-14"), []);
    assert_true(page.is_disabled("export_button"), "nothing to export");
    assert_equal(page.focused_day(), "2026-10-14");
    await page.wait_for(
      () => page.text("live_status") === "Evento borrado.",
      "the announcement",
    );
  }, with_events(EDITABLE)));

test("al cerrar el diálogo, con Cancelar o con Escape, la confirmación de borrar se esconde", () =>
  with_today(async (page) => {
    await page.click_event("Reunión");
    await page.click("delete_button");
    await page.click("cancel_button");
    // The dialog tells it closed with an event that arrives a moment later.
    await page.wait_for(
      () => page.is_hidden("delete_confirm"),
      "the confirmation to hide after Cancelar",
    );
    await page.click_event("Reunión");
    await page.click("delete_button");
    assert_true(!page.is_hidden("delete_confirm"), "shown again");
    await page.close_dialog_like_escape();
    await page.wait_for(
      () => page.is_hidden("delete_confirm"),
      "the confirmation to hide after Escape",
    );
    assert_equal(saved_events().length, 1);
  }, with_events(EDITABLE)));

// ---------------------------------------------------------------------------
// Upcoming
// ---------------------------------------------------------------------------

test("sin eventos, Próximos lo avisa y lista solo los festivos de los 90 días", () =>
  with_today(async (page) => {
    await page.click("tab_upcoming");
    assert_true(!page.is_hidden("upcoming_empty"), "the empty note is shown");
    assert_deep_equal(page.texts(".upcoming_day_title"), [
      "Lunes 2 de noviembre",
      "Lunes 16 de noviembre",
      "Martes 8 de diciembre",
      "Viernes 25 de diciembre",
      "Viernes 1 de enero",
      "Lunes 11 de enero",
    ]);
    assert_deep_equal(page.texts(".upcoming_holiday"), [
      " Festivo: Todos los Santos",
      " Festivo: Independencia de Cartagena",
      " Festivo: Inmaculada Concepción",
      " Festivo: Navidad",
      " Festivo: Año Nuevo",
      " Festivo: Día de los Reyes Magos",
    ]);
  }));

test("Próximos dice Hoy y Mañana, y trae hora y notas de cada evento", () =>
  with_today(
    async (page) => {
      await page.click("tab_upcoming");
      assert_true(page.is_hidden("upcoming_empty"), "the empty note is hidden");
      const titles = page.texts(".upcoming_day_title");
      assert_equal(titles[0], "Hoy");
      assert_equal(titles[1], "Mañana");
      assert_equal(titles[2], "Viernes 16 de octubre");
      assert_deep_equal(
        page.texts(".upcoming_event .event_title").slice(0, 3),
        [
          "Hoy todo",
          "Mañana cita",
          "Viernes",
        ],
      );
      assert_deep_equal(page.texts(".upcoming_event .event_time").slice(0, 3), [
        "Todo el día",
        `3:30${SPACE}p.${SPACE}m.`,
        "Todo el día",
      ]);
      assert_deep_equal(page.texts(".upcoming_event .event_notes"), [
        "Una nota",
      ]);
    },
    with_events(
      make_event({ id: "a", title: "Hoy todo", notes: "Una nota" }),
      make_event({
        id: "b",
        title: "Mañana cita",
        date: "2026-10-15",
        all_day: false,
        start: "15:30",
      }),
      make_event({ id: "c", title: "Viernes", date: "2026-10-16" }),
    ),
  ));

test("Próximos junta un festivo y un evento del mismo día bajo un solo título", () =>
  with_today(async (page) => {
    await page.click("tab_upcoming");
    const titles = page.texts(".upcoming_day_title");
    assert_equal(
      titles.filter((title) => title === "Lunes 2 de noviembre").length,
      1,
    );
    assert_equal(page.count(".upcoming_day"), 6);
    const section = [...page.texts(".upcoming_day")].find((text) =>
      text.includes("Lunes 2 de noviembre")
    );
    assert_true(
      section.includes("Festivo: Todos los Santos"),
      "has the holiday",
    );
    assert_true(section.includes("Misa"), "has the event");
  }, with_events(make_event({ title: "Misa", date: "2026-11-02" }))));

test("Próximos llega hasta 90 días: el 12 de enero de 2027 entra y el 13 no; ayer no entra", () =>
  with_today(
    async (page) => {
      await page.click("tab_upcoming");
      const titles = page.texts(".upcoming_event .event_title");
      assert_deep_equal(titles, ["Límite"]);
    },
    with_events(
      make_event({ id: "a", title: "Ayer", date: "2026-10-13" }),
      make_event({ id: "b", title: "Límite", date: "2027-01-12" }),
      make_event({ id: "c", title: "Fuera", date: "2027-01-13" }),
    ),
  ));

test("Próximos trae las repeticiones ya resueltas", () =>
  with_today(
    async (page) => {
      await page.click("tab_upcoming");
      const days = page.texts(".upcoming_day_title");
      // Weekly from Wednesday 7 October: today, then each Wednesday.
      assert_equal(days[0], "Hoy");
      assert_true(days.includes("Miércoles 21 de octubre"), "next Wednesday");
      assert_true(days.includes("Miércoles 28 de octubre"), "the one after");
      // Yearly from 20 October 2020: 20 October 2026.
      assert_true(days.includes("Martes 20 de octubre"), "the birthday");
      // Monthly on the 15th: 15 November.
      assert_true(days.includes("Domingo 15 de noviembre"), "the 15th");
      assert_equal(days.filter((day) => day === "Hoy").length, 1);
    },
    with_events(
      make_event({
        id: "w",
        title: "Semanal",
        date: "2026-10-07",
        repeat: "weekly",
      }),
      make_event({
        id: "y",
        title: "Cumple",
        date: "2020-10-20",
        repeat: "yearly",
      }),
      make_event({
        id: "m",
        title: "Pago",
        date: "2026-09-15",
        repeat: "monthly",
      }),
    ),
  ));

test("tocar un evento de Próximos abre su edición y, al guardar, el foco vuelve a ese evento", () =>
  with_today(async (page) => {
    await page.click("tab_upcoming");
    await page.click_event("Hoy todo");
    assert_true(page.is_open("event_dialog"), "the dialog is open");
    assert_equal(page.value("event_title"), "Hoy todo");
    await page.click("save_button");
    assert_true(!page.is_open("event_dialog"), "closed");
    assert_equal(page.focused_event_id(), "a");
  }, with_events(make_event({ id: "a", title: "Hoy todo" }))));

test("borrar desde Próximos deja el foco en la pestaña Próximos", () =>
  with_today(async (page) => {
    await page.click("tab_upcoming");
    await page.click_event("Hoy todo");
    await page.click("delete_button");
    await page.click("delete_yes");
    assert_equal(page.focused_id(), "tab_upcoming");
    assert_true(!page.is_hidden("upcoming_empty"), "the empty note is back");
  }, with_events(make_event({ id: "a", title: "Hoy todo" }))));

test("Agregar evento desde un Próximos vacío abre el diálogo con la fecha de hoy", () =>
  with_today(async (page) => {
    await page.click("tab_upcoming");
    await page.click("upcoming_add_button");
    assert_true(page.is_open("event_dialog"), "the dialog is open");
    assert_equal(page.value("event_date"), "2026-10-14");
    await fill_and_save(page, { title: "Nuevo" });
    assert_deep_equal(page.texts(".upcoming_event .event_title"), ["Nuevo"]);
    assert_true(page.is_hidden("upcoming_empty"), "the empty note is gone");
  }));

// ---------------------------------------------------------------------------
// A new day
// ---------------------------------------------------------------------------

test("si la página queda abierta de un día para otro, al volver se mueve el círculo de hoy y Próximos", () =>
  with_today(
    async (page) => {
      await page.click("tab_upcoming");
      assert_deep_equal(page.texts(".upcoming_day_title").slice(0, 2), [
        "Mañana",
        "Viernes 16 de octubre",
      ]);
      page.pass_to(2026, 10, 15);
      assert_true(page.day_has_class("2026-10-15", "is_today"), "15 is today");
      assert_true(!page.day_has_class("2026-10-14", "is_today"), "14 is not");
      assert_equal(page.count(".day_button.is_today"), 1);
      // The selected day does not move on its own.
      assert_equal(page.selected_day(), "2026-10-14");
      // The event of tomorrow is now today.
      assert_deep_equal(page.texts(".upcoming_day_title").slice(0, 2), [
        "Hoy",
        "Mañana",
      ]);
    },
    with_events(
      make_event({ id: "a", title: "Uno", date: "2026-10-15" }),
      make_event({ id: "b", title: "Dos", date: "2026-10-16" }),
    ),
  ));

test("si el día no cambió, volver a la página no cambia nada", () =>
  with_today(async (page) => {
    await page.click_day("2026-10-20");
    page.pass_to(2026, 10, 14, 23, 59);
    assert_equal(page.selected_day(), "2026-10-20");
    assert_true(page.day_has_class("2026-10-14", "is_today"), "still the 14th");
  }));

// ---------------------------------------------------------------------------
// Backup: export
// ---------------------------------------------------------------------------

test("sin eventos, Exportar está apagado", () =>
  with_today((page) => {
    assert_true(page.is_disabled("export_button"), "nothing to export");
  }));

test("Exportar descarga calendario.json con todos los eventos y avisa", () =>
  with_today(
    async (page) => {
      assert_true(!page.is_disabled("export_button"), "export is on");
      await page.click("export_button");
      assert_equal(page.downloads.length, 1);
      assert_equal(page.downloads[0].name, "calendario.json");
      const backup = JSON.parse(await page.read_download(0));
      assert_equal(backup.app, "calendar");
      assert_equal(backup.version, 1);
      assert_deep_equal(
        backup.events.map((event) => event.title),
        ["Uno", "Dos"],
      );
      assert_true(
        page.timers.some((timer) =>
          timer.milliseconds === REVOKE_URL_DELAY_MILLISECONDS
        ),
        "the temporary file is released after 1 s",
      );
      await page.wait_for(
        () => page.text("live_status") === "Respaldo descargado.",
        "the announcement",
      );
    },
    with_events(
      make_event({ id: "a", title: "Uno" }),
      make_event({ id: "b", title: "Dos" }),
    ),
  ));

// ---------------------------------------------------------------------------
// Backup: import
// ---------------------------------------------------------------------------

function backup_text(events, changes = {}) {
  return JSON.stringify({ app: "calendar", version: 1, events, ...changes });
}

const summary = (page) => page.text("import_summary_text");

test("importar muestra qué trae el archivo, ofrece Importar y, al aceptar, suma los eventos", () =>
  with_today(async (page) => {
    await page.choose_file(
      "import_file",
      backup_text([
        make_event({ id: "b", title: "Dos" }),
        make_event({ id: "c", title: "Tres" }),
      ]),
    );
    await page.wait_for(() => !page.is_hidden("import_summary"), "the summary");
    assert_equal(summary(page), "El archivo trae 2 eventos.");
    assert_true(!page.is_hidden("import_confirm"), "can confirm");
    assert_equal(page.text("import_cancel"), "Cancelar");
    assert_equal(page.focused_id(), "import_confirm");
    assert_equal(saved_events().length, 1);

    await page.click("import_confirm");
    assert_equal(saved_events().length, 3);
    assert_true(page.is_hidden("import_summary"), "the summary is closed");
    assert_equal(page.value("import_file"), "");
    assert_equal(page.focused_id(), "import_button");
    await page.wait_for(
      () => page.text("live_status") === "Se importaron 2 eventos.",
      "the announcement",
    );
  }, with_events(make_event({ id: "a", title: "Uno" }))));

test("importar dice cuántos eventos reemplazan a otros y cuántos no servían", () =>
  with_today(async (page) => {
    const cases = [
      [
        [make_event({ id: "a" })],
        "El archivo trae 1 evento. 1 reemplazará a uno que ya tienes.",
      ],
      [
        [make_event({ id: "a" }), make_event({ id: "b" })],
        "El archivo trae 2 eventos. 2 reemplazarán a otros que ya tienes.",
      ],
      [
        [make_event({ id: "c" }), { title: "" }],
        "El archivo trae 1 evento. 1 evento no servía y se dejó fuera.",
      ],
      [
        [make_event({ id: "c" }), { title: "" }, null, 5],
        "El archivo trae 1 evento. 3 eventos no servían y se dejaron fuera.",
      ],
      [
        [make_event({ id: "a" }), { title: "" }],
        "El archivo trae 1 evento. 1 reemplazará a uno que ya tienes. 1 evento no servía y se dejó fuera.",
      ],
    ];
    for (const [events, expected] of cases) {
      await page.choose_file("import_file", backup_text(events));
      await page.wait_for(
        () => !page.is_hidden("import_summary") && summary(page) === expected,
        `the summary "${expected}"`,
      );
      await page.click("import_cancel");
    }
  }, with_events(make_event({ id: "a" }), make_event({ id: "b" }))));

test("Cancelar cierra el resumen sin tocar los eventos y devuelve el foco a Importar", () =>
  with_today(async (page) => {
    await page.choose_file(
      "import_file",
      backup_text([make_event({ id: "z", title: "Nuevo" })]),
    );
    await page.wait_for(() => !page.is_hidden("import_summary"), "the summary");
    await page.click("import_cancel");
    assert_true(page.is_hidden("import_summary"), "closed");
    assert_equal(page.value("import_file"), "");
    assert_equal(page.focused_id(), "import_button");
    assert_equal(saved_events().length, 1);
  }, with_events(make_event({ id: "a" }))));

test("un archivo que no sirve da su motivo y solo se puede cerrar", () =>
  with_today(async (page) => {
    const cases = [
      ["no es json", "Este archivo no es un respaldo del calendario."],
      [
        JSON.stringify({ app: "otra", version: 1, events: [] }),
        "Este archivo no es un respaldo del calendario.",
      ],
      [
        backup_text([], { version: 2 }),
        "Este respaldo es de otra versión del calendario y no se puede importar.",
      ],
      [backup_text([]), "El archivo no trae ningún evento que sirva."],
      [
        backup_text([{ title: "" }, null]),
        "El archivo no trae ningún evento que sirva.",
      ],
    ];
    for (const [text, expected] of cases) {
      await page.choose_file("import_file", text);
      await page.wait_for(
        () => !page.is_hidden("import_summary") && summary(page) === expected,
        `the summary "${expected}"`,
      );
      assert_true(page.is_hidden("import_confirm"), "cannot confirm");
      assert_equal(page.text("import_cancel"), "Cerrar");
      assert_equal(page.focused_id(), "import_cancel");
      await page.click("import_cancel");
    }
    assert_equal(saved_events().length, 1);
  }, with_events(make_event({ id: "a" }))));

test("el botón Importar abre el selector de archivo", () =>
  with_today(async (page) => {
    let opened = 0;
    page.stub_click("import_file", () => {
      opened += 1;
    });
    await page.click("import_button");
    assert_equal(opened, 1);
  }));
