// Tests of the functions of js/dates.js: the month grid, the holidays of
// Colombia, the date arithmetic and the Spanish format. Every expected value
// was worked out by hand from the calendar and from the rules of
// docs/03-arquitectura.md, section 4, not with the code under test
// (docs/03-arquitectura.md, 9.4).
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  add_days,
  build_month_grid,
  days_between,
  describe_day,
  format_long_date,
  format_month_title,
  format_time_range,
  get_holiday_name,
  get_holidays_between,
  get_weekday_headers,
  parse_iso,
  parse_time,
  shift_month,
  today_iso,
  weekday_position,
} from "../js/dates.js";

// H-cal-1 (docs/01-plan-de-trabajo.md, decision of 2026-12-04): the NBSP
// constant of js/dates.js holds a normal space, not a non-breaking one, so
// "3:30 p. m." could break in two lines. The test compares with the space that
// is there today. When H-cal-1 is fixed, this constant must become
// "\u{00A0}" and the time tests below change with it.
const SPACE = " ";
const EN_DASH = "\u{2013}";

const days_of = (grid) => grid.map((day) => day.iso);

// ---------------------------------------------------------------------------
// The month grid
// ---------------------------------------------------------------------------

test("octubre de 2026 va del lunes 28 de septiembre al domingo 8 de noviembre, 42 días", () => {
  const grid = build_month_grid(2026, 10);
  assert_equal(grid.length, 42);
  assert_equal(grid[0].iso, "2026-09-28");
  assert_equal(grid[41].iso, "2026-11-08");
  assert_equal(grid[0].day, 28);
  assert_equal(grid[41].day, 8);
});

test("los días de la cuadrícula son seguidos y los de fuera del mes están marcados", () => {
  const grid = build_month_grid(2026, 10);
  for (let index = 1; index < grid.length; index += 1) {
    assert_equal(
      grid[index].iso,
      add_days(grid[index - 1].iso, 1),
      `day ${index}`,
    );
  }
  const outside = grid.filter((day) => day.is_outside).map((day) => day.iso);
  assert_deep_equal(outside, [
    "2026-09-28",
    "2026-09-29",
    "2026-09-30",
    "2026-11-01",
    "2026-11-02",
    "2026-11-03",
    "2026-11-04",
    "2026-11-05",
    "2026-11-06",
    "2026-11-07",
    "2026-11-08",
  ]);
  assert_equal(grid.filter((day) => !day.is_outside).length, 31);
});

test("febrero de 2026 empieza en domingo: la cuadrícula arranca el 26 de enero y llega al 8 de marzo", () => {
  const grid = build_month_grid(2026, 2);
  assert_equal(grid[0].iso, "2026-01-26");
  assert_equal(grid[41].iso, "2026-03-08");
  assert_equal(grid.filter((day) => !day.is_outside).length, 28);
});

test("febrero de 2024 (bisiesto) tiene 29 días dentro de la cuadrícula", () => {
  const grid = build_month_grid(2024, 2);
  assert_equal(grid[0].iso, "2024-01-29");
  assert_equal(grid[41].iso, "2024-03-10");
  assert_equal(grid.filter((day) => !day.is_outside).length, 29);
});

test("un mes que empieza en lunes arranca ese mismo día, sin días de antes", () => {
  const grid = build_month_grid(2026, 6);
  assert_equal(grid[0].iso, "2026-06-01");
  assert_equal(grid[0].is_outside, false);
  assert_equal(grid[41].iso, "2026-07-12");
});

test("diciembre pasa de año en la cuadrícula", () => {
  const grid = build_month_grid(2026, 12);
  // 1 December 2026 is a Tuesday: the grid starts on Monday 30 November.
  assert_equal(grid[0].iso, "2026-11-30");
  assert_equal(grid[41].iso, "2027-01-10");
  assert_true(days_of(grid).includes("2026-12-31"), "has the last day");
});

test("los encabezados de la semana empiezan en lunes", () => {
  const headers = get_weekday_headers();
  assert_deep_equal(
    headers.map((header) => header.letter),
    ["L", "M", "M", "J", "V", "S", "D"],
  );
  assert_deep_equal(
    headers.map((header) => header.name),
    ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"],
  );
});

test("la posición en la semana: lunes 0 y domingo 6", () => {
  assert_equal(weekday_position("2026-10-12"), 0);
  assert_equal(weekday_position("2026-10-14"), 2);
  assert_equal(weekday_position("2026-10-17"), 5);
  assert_equal(weekday_position("2026-10-18"), 6);
});

// ---------------------------------------------------------------------------
// Holidays of Colombia
// ---------------------------------------------------------------------------

// Worked out by hand: Easter 2026 is Sunday 5 April. The fixed ones keep
// their day; the ones that move go to the next Monday; the ones of Easter are
// 3 and 2 days before it and 43, 64 and 71 days after it.
const HOLIDAYS_2026 = [
  ["2026-01-01", "Año Nuevo"],
  ["2026-01-12", "Día de los Reyes Magos"],
  ["2026-03-23", "Día de San José"],
  ["2026-04-02", "Jueves Santo"],
  ["2026-04-03", "Viernes Santo"],
  ["2026-05-01", "Día del Trabajo"],
  ["2026-05-18", "Ascensión del Señor"],
  ["2026-06-08", "Corpus Christi"],
  ["2026-06-15", "Sagrado Corazón de Jesús"],
  ["2026-06-29", "San Pedro y San Pablo"],
  ["2026-07-20", "Día de la Independencia"],
  ["2026-08-07", "Batalla de Boyacá"],
  ["2026-08-17", "La Asunción de la Virgen"],
  ["2026-10-12", "Día de la Raza"],
  ["2026-11-02", "Todos los Santos"],
  ["2026-11-16", "Independencia de Cartagena"],
  ["2026-12-08", "Inmaculada Concepción"],
  ["2026-12-25", "Navidad"],
];

test("los 18 festivos de 2026, con su nombre y en orden", () => {
  const found = get_holidays_between("2026-01-01", "2026-12-31");
  assert_equal(found.length, 18);
  assert_deep_equal(
    found.map(({ iso, name }) => [iso, name]),
    HOLIDAYS_2026,
  );
});

for (const [iso, name] of HOLIDAYS_2026) {
  test(`${iso} es festivo: ${name}`, () => {
    assert_equal(get_holiday_name(iso), name);
  });
}

test("el día antes y el día después de un festivo no lo son", () => {
  for (const [iso] of HOLIDAYS_2026) {
    const neighbours = [add_days(iso, -1), add_days(iso, 1)].filter(
      (day) => !HOLIDAYS_2026.some(([holiday]) => holiday === day),
    );
    for (const day of neighbours) {
      assert_equal(get_holiday_name(day), "", `${day} next to ${iso}`);
    }
  }
});

test("el domingo de Pascua de 2026 y los festivos que se pasan al lunes no caen en su día de origen", () => {
  assert_equal(get_holiday_name("2026-04-05"), "");
  // 6 January 2026 is a Tuesday and 19 March a Thursday: both move.
  assert_equal(get_holiday_name("2026-01-06"), "");
  assert_equal(get_holiday_name("2026-03-19"), "");
  // 12 October 2026 is already a Monday and does not move.
  assert_equal(get_holiday_name("2026-10-12"), "Día de la Raza");
  // 1 November 2026 is a Sunday: it moves to the Monday after.
  assert_equal(get_holiday_name("2026-11-01"), "");
});

test("la Pascua de 2025 es el 20 de abril: Jueves y Viernes Santo el 17 y el 18", () => {
  assert_equal(get_holiday_name("2025-04-17"), "Jueves Santo");
  assert_equal(get_holiday_name("2025-04-18"), "Viernes Santo");
  assert_equal(get_holiday_name("2025-04-20"), "");
  // 43 days after Easter 2025 is Monday 2 June.
  assert_equal(get_holiday_name("2025-06-02"), "Ascensión del Señor");
  // 64 days after: Monday 23 June.
  assert_equal(get_holiday_name("2025-06-23"), "Corpus Christi");
});

test("la Pascua de 2027 es el 28 de marzo: Jueves y Viernes Santo el 25 y el 26", () => {
  assert_equal(get_holiday_name("2027-03-25"), "Jueves Santo");
  assert_equal(get_holiday_name("2027-03-26"), "Viernes Santo");
  assert_equal(get_holiday_name("2027-03-28"), "");
  // 43 days after Easter 2027 is Monday 10 May.
  assert_equal(get_holiday_name("2027-05-10"), "Ascensión del Señor");
  // 19 March 2027 is a Friday: San José moves to Monday 22.
  assert_equal(get_holiday_name("2027-03-22"), "Día de San José");
});

test("2025 tiene 17 días festivos distintos: dos nombres caen el lunes 30 de junio", () => {
  const found = get_holidays_between("2025-01-01", "2025-12-31");
  assert_equal(found.length, 17);
  assert_equal(
    get_holiday_name("2025-06-30"),
    "San Pedro y San Pablo y Sagrado Corazón de Jesús",
  );
  assert_equal(new Set(found.map(({ iso }) => iso)).size, 17);
});

test("un año con Pascua tardía (2038) y uno con Pascua temprana (2008) caen bien", () => {
  // Easter 2038 is 25 April; Easter 2008 is 23 March.
  assert_equal(get_holiday_name("2038-04-22"), "Jueves Santo");
  assert_equal(get_holiday_name("2038-04-23"), "Viernes Santo");
  assert_equal(get_holiday_name("2008-03-20"), "Jueves Santo");
  assert_equal(get_holiday_name("2008-03-21"), "Viernes Santo");
});

test("festivos entre dos fechas: los dos extremos entran y pasan de un año al otro", () => {
  assert_deep_equal(get_holidays_between("2026-12-20", "2027-01-10"), [
    { iso: "2026-12-25", name: "Navidad" },
    { iso: "2027-01-01", name: "Año Nuevo" },
  ]);
  assert_deep_equal(get_holidays_between("2026-12-25", "2026-12-25"), [
    { iso: "2026-12-25", name: "Navidad" },
  ]);
  assert_deep_equal(get_holidays_between("2026-12-26", "2026-12-26"), []);
  assert_deep_equal(get_holidays_between("2026-12-24", "2026-12-24"), []);
});

test("un día sin festivo da un texto vacío", () => {
  assert_equal(get_holiday_name("2026-10-13"), "");
  assert_equal(get_holiday_name("2026-02-14"), "");
});

// ---------------------------------------------------------------------------
// Dates as text
// ---------------------------------------------------------------------------

test("sumar días pasa de mes, de año y de febrero bisiesto", () => {
  assert_equal(add_days("2026-12-31", 1), "2027-01-01");
  assert_equal(add_days("2026-01-01", -1), "2025-12-31");
  assert_equal(add_days("2028-02-28", 1), "2028-02-29");
  assert_equal(add_days("2028-02-29", 1), "2028-03-01");
  assert_equal(add_days("2027-02-28", 1), "2027-03-01");
  assert_equal(add_days("2026-10-14", 0), "2026-10-14");
  assert_equal(add_days("2026-10-14", 90), "2027-01-12");
  assert_equal(add_days("2026-03-01", -1), "2026-02-28");
});

test("los días entre dos fechas, con signo", () => {
  assert_equal(days_between("2026-10-14", "2026-10-14"), 0);
  assert_equal(days_between("2026-10-14", "2026-10-15"), 1);
  assert_equal(days_between("2026-10-15", "2026-10-14"), -1);
  assert_equal(days_between("2026-01-01", "2027-01-01"), 365);
  assert_equal(days_between("2028-01-01", "2029-01-01"), 366);
  assert_equal(days_between("2026-10-14", "2027-01-12"), 90);
});

test("cambiar de mes desde un día 31 deja el último día del mes de llegada", () => {
  assert_equal(shift_month("2026-01-31", 1), "2026-02-28");
  assert_equal(shift_month("2028-01-31", 1), "2028-02-29");
  assert_equal(shift_month("2026-03-31", -1), "2026-02-28");
  assert_equal(shift_month("2026-10-31", 1), "2026-11-30");
  assert_equal(shift_month("2026-05-31", 12), "2027-05-31");
  assert_equal(shift_month("2026-12-15", 1), "2027-01-15");
  assert_equal(shift_month("2026-01-15", -1), "2025-12-15");
  assert_equal(shift_month("2026-01-15", -13), "2024-12-15");
  assert_equal(shift_month("2026-10-14", 0), "2026-10-14");
});

test("parse_iso devuelve la fecha o null si no existe", () => {
  assert_deep_equal(parse_iso("2026-10-14"), {
    year: 2026,
    month: 10,
    day: 14,
  });
  assert_deep_equal(parse_iso("2028-02-29"), { year: 2028, month: 2, day: 29 });
  assert_deep_equal(parse_iso("2026-12-31"), {
    year: 2026,
    month: 12,
    day: 31,
  });
  const not_dates = [
    "2026-02-30",
    "2027-02-29",
    "2026-04-31",
    "2026-13-01",
    "2026-00-10",
    "2026-10-00",
    "2026-10-32",
    "2026-1-5",
    "20261005",
    "2026-10-14 ",
    "",
    "hoy",
    null,
    undefined,
    20261014,
  ];
  for (const text of not_dates) {
    assert_equal(parse_iso(text), null, `${String(text)}`);
  }
});

test("today_iso toma el día local del equipo, aunque sea justo después de medianoche o antes de ella", () => {
  const RealDate = globalThis.Date;
  try {
    for (
      const [year, month, day, hour, minute, expected] of [
        [2026, 10, 14, 0, 1, "2026-10-14"],
        [2026, 10, 14, 12, 0, "2026-10-14"],
        [2026, 10, 14, 23, 59, "2026-10-14"],
        [2026, 12, 31, 23, 59, "2026-12-31"],
        [2027, 1, 1, 0, 0, "2027-01-01"],
      ]
    ) {
      const fixed = new RealDate(year, month - 1, day, hour, minute).getTime();
      globalThis.Date = class extends RealDate {
        constructor(...args) {
          super(...(args.length === 0 ? [fixed] : args));
        }
        static now() {
          return fixed;
        }
      };
      assert_equal(today_iso(), expected, `${hour}:${minute} of ${expected}`);
    }
  } finally {
    globalThis.Date = RealDate;
  }
  assert_true(/^\d{4}-\d{2}-\d{2}$/.test(today_iso()), "the real date is ISO");
});

// ---------------------------------------------------------------------------
// Spanish format
// ---------------------------------------------------------------------------

test("la fecha larga: día de la semana, día, mes y año", () => {
  assert_equal(format_long_date("2026-10-12"), "Lunes 12 de octubre de 2026");
  assert_equal(format_long_date("2026-01-01"), "Jueves 1 de enero de 2026");
  assert_equal(
    format_long_date("2026-12-25"),
    "Viernes 25 de diciembre de 2026",
  );
  assert_equal(format_long_date("2028-02-29"), "Martes 29 de febrero de 2028");
  assert_equal(format_long_date("2026-10-18"), "Domingo 18 de octubre de 2026");
  assert_equal(format_long_date("2026-10-17"), "Sábado 17 de octubre de 2026");
});

test("el título del mes con sus doce nombres", () => {
  const names = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];
  names.forEach((name, index) => {
    assert_equal(format_month_title(2026, index + 1), `${name} de 2026`);
  });
});

test("describe_day dice Hoy y Mañana, y a los demás días su fecha sin el año", () => {
  assert_equal(describe_day("2026-10-14", "2026-10-14"), "Hoy");
  assert_equal(describe_day("2026-10-15", "2026-10-14"), "Mañana");
  assert_equal(
    describe_day("2026-10-16", "2026-10-14"),
    "Viernes 16 de octubre",
  );
  assert_equal(
    describe_day("2026-10-13", "2026-10-14"),
    "Martes 13 de octubre",
  );
  assert_equal(describe_day("2026-11-01", "2026-10-31"), "Mañana");
  assert_equal(
    describe_day("2026-11-01", "2026-10-14"),
    "Domingo 1 de noviembre",
  );
  assert_equal(describe_day("2027-01-01", "2026-12-31"), "Mañana");
});

test("parse_time acepta de 00:00 a 23:59 y rechaza lo demás", () => {
  assert_deep_equal(parse_time("08:00"), { hours: 8, minutes: 0 });
  assert_deep_equal(parse_time("00:00"), { hours: 0, minutes: 0 });
  assert_deep_equal(parse_time("23:59"), { hours: 23, minutes: 59 });
  assert_deep_equal(parse_time("12:30"), { hours: 12, minutes: 30 });
  for (
    const text of ["24:00", "12:60", "8:00", "08:0", "", "abc", "08-00", null]
  ) {
    assert_equal(parse_time(text), null, `${String(text)}`);
  }
});

test("las horas se escriben a la colombiana: a. m. y p. m., sin hora 0", () => {
  // H-cal-1: the space before "a. m." is a normal one today (see SPACE).
  const hour = (start) => format_time_range(start, "");
  assert_equal(hour("15:30"), `3:30${SPACE}p.${SPACE}m.`);
  assert_equal(hour("00:00"), `12:00${SPACE}a.${SPACE}m.`);
  assert_equal(hour("00:30"), `12:30${SPACE}a.${SPACE}m.`);
  assert_equal(hour("09:05"), `9:05${SPACE}a.${SPACE}m.`);
  assert_equal(hour("11:59"), `11:59${SPACE}a.${SPACE}m.`);
  assert_equal(hour("12:00"), `12:00${SPACE}p.${SPACE}m.`);
  assert_equal(hour("12:45"), `12:45${SPACE}p.${SPACE}m.`);
  assert_equal(hour("13:00"), `1:00${SPACE}p.${SPACE}m.`);
  assert_equal(hour("23:59"), `11:59${SPACE}p.${SPACE}m.`);
});

test("un rango de horas y el todo el día", () => {
  assert_equal(
    format_time_range("08:00", "09:30"),
    `8:00${SPACE}a.${SPACE}m. ${EN_DASH} 9:30${SPACE}a.${SPACE}m.`,
  );
  assert_equal(
    format_time_range("11:00", "13:15"),
    `11:00${SPACE}a.${SPACE}m. ${EN_DASH} 1:15${SPACE}p.${SPACE}m.`,
  );
  assert_equal(format_time_range("", ""), "Todo el día");
  assert_equal(format_time_range("", "10:00"), "Todo el día");
  assert_equal(format_time_range(undefined, undefined), "Todo el día");
});
