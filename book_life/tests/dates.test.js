// Tests of js/utils.js called by themselves: dates, periods, the order query
// and the error messages. The file imports nothing else, so it runs without
// the page.
//
// Where the expected values come from: examples written by hand, which are the
// ones in the comments of js/utils.js and docs/03-arquitectura.md (section
// 10.7): "12 de marzo de 2025", "1 al 3 de octubre de 2026",
// "1 de septiembre al 3 de octubre de 2026", plus a period that crosses a year
// and a leap day. The optional-dates table (D-07) is written from section 3 of
// the plan: no dates, only a start, an end without a start, an end before the
// start, an end equal to the start (one date) and an end one day later.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  describe_error,
  format_date,
  format_date_range,
  get_today_iso,
  link_date_range_inputs,
  normalize_date_range,
  order_book,
} from "../js/utils.js";

test("fecha: se escribe con día, mes en letras y año", () => {
  assert_equal(format_date("2025-03-12"), "12 de marzo de 2025");
  assert_equal(format_date("2026-01-01"), "1 de enero de 2026");
  assert_equal(format_date("2026-12-31"), "31 de diciembre de 2026");
  assert_equal(format_date("2024-02-29"), "29 de febrero de 2024");
});

test("periodo: dentro de un mes, entre dos meses y entre dos años", () => {
  assert_equal(
    format_date_range("2026-10-01", "2026-10-03"),
    "1 al 3 de octubre de 2026",
  );
  assert_equal(
    format_date_range("2026-09-01", "2026-10-03"),
    "1 de septiembre al 3 de octubre de 2026",
  );
  assert_equal(
    format_date_range("2025-12-30", "2026-01-02"),
    "30 de diciembre de 2025 al 2 de enero de 2026",
  );
});

test("periodo: una sola fecha, sin fecha, y un fin sin inicio no se muestra", () => {
  assert_equal(format_date_range("2025-03-12", null), "12 de marzo de 2025");
  assert_equal(format_date_range("2025-03-12", ""), "12 de marzo de 2025");
  assert_equal(format_date_range(null, null), "Sin fecha");
  assert_equal(format_date_range("", ""), "Sin fecha");
  assert_equal(format_date_range(undefined, undefined), "Sin fecha");
  assert_equal(format_date_range(null, "2026-10-03"), "Sin fecha");
});

test("fechas opcionales (D-07): la tabla de casos", () => {
  const cases = [
    {
      name: "sin fechas",
      start: "",
      end: "",
      expected: { entry_date: null, entry_date_end: null, error: "" },
    },
    {
      name: "solo inicio",
      start: "2026-10-14",
      end: "",
      expected: { entry_date: "2026-10-14", entry_date_end: null, error: "" },
    },
    {
      name: "fin sin inicio",
      start: "",
      end: "2026-10-14",
      expected: { error: "Para un periodo, pon también la fecha de inicio." },
    },
    {
      name: "fin anterior al inicio",
      start: "2026-10-14",
      end: "2026-10-13",
      expected: { error: "La fecha final no puede ser anterior a la inicial." },
    },
    {
      name: "fin igual al inicio: queda una sola fecha",
      start: "2026-10-14",
      end: "2026-10-14",
      expected: { entry_date: "2026-10-14", entry_date_end: null, error: "" },
    },
    {
      name: "fin un día después",
      start: "2026-10-14",
      end: "2026-10-15",
      expected: {
        entry_date: "2026-10-14",
        entry_date_end: "2026-10-15",
        error: "",
      },
    },
    {
      name: "fin un día después, cruzando de año",
      start: "2026-12-31",
      end: "2027-01-01",
      expected: {
        entry_date: "2026-12-31",
        entry_date_end: "2027-01-01",
        error: "",
      },
    },
    {
      name: "fin anterior, cruzando de año",
      start: "2027-01-01",
      end: "2026-12-31",
      expected: { error: "La fecha final no puede ser anterior a la inicial." },
    },
    {
      name: "periodo con fin un mes después",
      start: "2026-09-30",
      end: "2026-10-01",
      expected: {
        entry_date: "2026-09-30",
        entry_date_end: "2026-10-01",
        error: "",
      },
    },
  ];
  for (const { name, start, end, expected } of cases) {
    assert_deep_equal(normalize_date_range(start, end), expected, name);
  }
});

test("hoy: se arma con las partes locales, con ceros a la izquierda y sin correrse un día", () => {
  const RealDate = globalThis.Date;
  const cases = [
    [[2026, 0, 5, 23], "2026-01-05"],
    [[2026, 11, 31, 0], "2026-12-31"],
    [[2024, 1, 29, 12], "2024-02-29"],
    [[2026, 9, 14, 0], "2026-10-14"],
  ];
  try {
    for (const [parts, expected] of cases) {
      const [year, month_index, day, hour] = parts;
      globalThis.Date = class extends RealDate {
        constructor(...arguments_) {
          super(
            ...(arguments_.length === 0
              ? [year, month_index, day, hour, 59, 59]
              : arguments_),
          );
        }
      };
      assert_equal(get_today_iso(), expected);
    }
  } finally {
    globalThis.Date = RealDate;
  }
});

test("campos de fecha: «Hasta» depende de la fecha principal", () => {
  const start = document.createElement("input");
  const end = document.createElement("input");
  start.type = "date";
  end.type = "date";
  const sync = link_date_range_inputs(start, end);
  const type_in = (field, value) => {
    field.value = value;
    field.dispatchEvent(new Event("input"));
  };

  // No start date: "Hasta" is off and empty.
  assert_equal(end.disabled, true);
  assert_equal(end.hasAttribute("min"), false);

  type_in(start, "2026-10-14");
  assert_equal(end.disabled, false);
  assert_equal(end.min, "2026-10-14");

  type_in(end, "2026-10-20");
  assert_equal(end.value, "2026-10-20");

  // A start date after the end empties it; one on the same day keeps it.
  type_in(start, "2026-10-20");
  assert_equal(end.value, "2026-10-20");
  type_in(start, "2026-10-21");
  assert_equal(end.value, "");
  assert_equal(end.min, "2026-10-21");

  // Without a start date, "Hasta" is emptied and turned off again.
  type_in(end, "2026-10-25");
  type_in(start, "");
  assert_equal(end.value, "");
  assert_equal(end.disabled, true);
  assert_equal(end.hasAttribute("min"), false);

  // A value changed by code needs the returned function.
  start.value = "2026-11-01";
  end.value = "2026-10-01";
  sync();
  assert_equal(end.value, "");
  assert_equal(end.disabled, false);
});

test("orden del libro: fecha, momento de guardado y order_index, los tres en el mismo sentido", () => {
  for (const ascending of [true, false]) {
    const calls = [];
    const query = {
      order(column, options) {
        calls.push([column, options.ascending]);
        return this;
      },
    };
    const returned = order_book(query, ascending);
    assert_equal(returned, query);
    assert_deep_equal(calls, [
      ["sort_date", ascending],
      ["created_at", ascending],
      ["order_index", ascending],
    ]);
  }
});

test("mensajes de error: sin conexión, sin permiso, sesión vencida y el genérico", () => {
  const no_connection =
    "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";
  const generic = "Algo salió mal. Inténtalo de nuevo en un momento.";
  const cases = [
    [{ message: "Failed to fetch" }, no_connection],
    [
      { message: "NetworkError when attempting to fetch resource." },
      no_connection,
    ],
    [{ message: "Load failed" }, no_connection],
    [{ message: "network request failed" }, no_connection],
    [
      { code: "42501", message: "permission denied" },
      "No tienes permiso para hacer esto.",
    ],
    [
      { message: "JWT expired" },
      "Tu sesión expiró. Cierra sesión y vuelve a entrar.",
    ],
    [
      { code: "PGRST301", message: "x" },
      "Tu sesión expiró. Cierra sesión y vuelve a entrar.",
    ],
    [{ code: "XX000", message: "boom" }, generic],
    [{}, generic],
    [null, generic],
    [undefined, generic],
  ];
  for (const [error, expected] of cases) {
    assert_equal(describe_error(error), expected, JSON.stringify(error));
  }
  // A message about the network wins over a code.
  assert_equal(
    describe_error({ code: "42501", message: "Failed to fetch" }),
    no_connection,
  );
  assert_true(describe_error({ message: 12 }).length > 0);
});
