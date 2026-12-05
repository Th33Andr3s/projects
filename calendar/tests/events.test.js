// Tests of the functions of js/events.js: validation, cleaning of what was
// saved or imported, repetitions, saving and the backup file. Every expected
// value was worked out by hand from the rules of
// docs/03-arquitectura.md, section 4.3, not with the code under test
// (docs/03-arquitectura.md, 9.4).
//
// The identifiers of the events are random (crypto.randomUUID): the tests
// check rules about them (a text, 64 characters at most, never repeated) and
// never an exact value.
//
// load_events and save_events use the localStorage of this test page, so each
// test that touches it keeps what was there and puts it back at the end.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  build_backup,
  create_id,
  DEFAULT_COLOR,
  group_by_day,
  load_events,
  MAX_BACKUP_BYTES,
  MAX_EVENTS,
  MAX_YEAR,
  merge_events,
  MIN_YEAR,
  parse_backup,
  REPEAT_DESCRIPTIONS,
  sanitize_event,
  save_events,
  validate_event_fields,
} from "../js/events.js";

const STORAGE_KEY = "calendar_events";
const MAX_TITLE_LENGTH = 80;
const MAX_NOTES_LENGTH = 500;
const MAX_ID_LENGTH = 64;
const NOT_A_BACKUP = "Este archivo no es un respaldo del calendario.";
const OTHER_VERSION =
  "Este respaldo es de otra versión del calendario y no se puede importar.";

// An event in the exact shape the program expects.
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

// Keeps what is in localStorage, gives the body a clean one and puts it back.
async function with_clean_storage(body) {
  const saved = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    saved.push([key, localStorage.getItem(key)]);
  }
  localStorage.clear();
  try {
    await body();
  } finally {
    localStorage.clear();
    for (const [key, value] of saved) localStorage.setItem(key, value);
  }
}

// Replaces one method of Storage for the body and always puts it back.
async function with_storage_method(name, replacement, body) {
  const original = Storage.prototype[name];
  Storage.prototype[name] = replacement;
  try {
    await body();
  } finally {
    Storage.prototype[name] = original;
  }
}

const days_with_events = (events, from, to) =>
  Object.keys(group_by_day(events, from, to));

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

test("los topes públicos: 5.000 eventos, años de 1900 a 2200 y un respaldo de 5 MB", () => {
  assert_equal(MAX_EVENTS, 5000);
  assert_equal(MIN_YEAR, 1900);
  assert_equal(MAX_YEAR, 2200);
  assert_equal(MAX_BACKUP_BYTES, 5 * 1024 * 1024);
  assert_equal(DEFAULT_COLOR, "green");
  assert_deep_equal(REPEAT_DESCRIPTIONS, {
    weekly: "Se repite cada semana",
    monthly: "Se repite cada mes",
    yearly: "Se repite cada año",
  });
});

// ---------------------------------------------------------------------------
// Identifiers
// ---------------------------------------------------------------------------

test("create_id da un texto no vacío de 64 caracteres como máximo y no se repite", () => {
  const ids = Array.from({ length: 200 }, () => create_id());
  for (const id of ids) {
    assert_true(typeof id === "string", "is a text");
    assert_true(id.length > 0 && id.length <= MAX_ID_LENGTH, `length of ${id}`);
  }
  assert_equal(new Set(ids).size, ids.length);
});

test("sin crypto.randomUUID (página no segura) se arma un identificador igual de válido", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: {
      randomUUID() {
        throw new Error("only in secure pages");
      },
    },
  });
  try {
    const ids = Array.from({ length: 100 }, () => create_id());
    for (const id of ids) {
      assert_true(
        /^[0-9a-z]+$/.test(id),
        `${id} is lowercase letters and digits`,
      );
      assert_true(
        id.length > 0 && id.length <= MAX_ID_LENGTH,
        `length of ${id}`,
      );
    }
    assert_equal(new Set(ids).size, ids.length);
  } finally {
    Object.defineProperty(globalThis, "crypto", original);
  }
});

// ---------------------------------------------------------------------------
// Validation of the dialog
// ---------------------------------------------------------------------------

const VALID_FIELDS = {
  title: "Cita",
  date: "2026-10-14",
  all_day: false,
  start: "08:00",
  end: "09:30",
};

test("un evento bien escrito no tiene avisos", () => {
  assert_deep_equal(validate_event_fields(VALID_FIELDS), {});
  assert_deep_equal(
    validate_event_fields({
      ...VALID_FIELDS,
      all_day: true,
      start: "",
      end: "",
    }),
    {},
  );
  assert_deep_equal(validate_event_fields({ ...VALID_FIELDS, end: "" }), {});
});

test("sin título o con solo espacios pide un título", () => {
  for (const title of ["", "   ", "\t\n"]) {
    assert_deep_equal(validate_event_fields({ ...VALID_FIELDS, title }), {
      title: "Escribe un título.",
    });
  }
});

test("la fecha debe existir y estar entre los años 1900 y 2200", () => {
  const ask = { date: "Elige una fecha." };
  for (
    const date of [
      "",
      "2026-02-30",
      "2026-13-01",
      "hoy",
      "1899-12-31",
      "2201-01-01",
    ]
  ) {
    assert_deep_equal(
      validate_event_fields({ ...VALID_FIELDS, date }),
      ask,
      date,
    );
  }
  for (const date of ["1900-01-01", "2200-12-31", "2028-02-29"]) {
    assert_deep_equal(
      validate_event_fields({ ...VALID_FIELDS, date }),
      {},
      date,
    );
  }
});

test("con horas, el inicio es obligatorio y el fin debe ser posterior", () => {
  const start_missing = { times: "Escribe la hora de inicio." };
  for (const start of ["", "8:00", "24:00", "12:60"]) {
    assert_deep_equal(
      validate_event_fields({ ...VALID_FIELDS, start, end: "" }),
      start_missing,
      `start "${start}"`,
    );
  }
  const end_late = {
    times: "La hora de fin debe ser posterior a la de inicio.",
  };
  for (const end of ["08:00", "07:59", "25:00", "abc"]) {
    assert_deep_equal(
      validate_event_fields({ ...VALID_FIELDS, end }),
      end_late,
      `end "${end}"`,
    );
  }
  assert_deep_equal(
    validate_event_fields({ ...VALID_FIELDS, end: "08:01" }),
    {},
  );
});

test("si el evento dura todo el día, las horas no se revisan", () => {
  assert_deep_equal(
    validate_event_fields({
      ...VALID_FIELDS,
      all_day: true,
      start: "x",
      end: "y",
    }),
    {},
  );
});

test("varios problemas a la vez se avisan juntos", () => {
  assert_deep_equal(
    validate_event_fields({
      title: "",
      date: "",
      all_day: false,
      start: "",
      end: "",
    }),
    {
      title: "Escribe un título.",
      date: "Elige una fecha.",
      times: "Escribe la hora de inicio.",
    },
  );
});

// ---------------------------------------------------------------------------
// Cleaning of what was saved or imported
// ---------------------------------------------------------------------------

test("sanitize_event deja la forma exacta y conserva lo que ya estaba bien", () => {
  const event = make_event({
    all_day: false,
    start: "08:00",
    end: "09:30",
    color: "purple",
    repeat: "monthly",
    notes: "Llevar el contrato",
  });
  assert_deep_equal(sanitize_event(event), event);
  assert_deep_equal(Object.keys(sanitize_event(event)), [
    "id",
    "title",
    "date",
    "all_day",
    "start",
    "end",
    "color",
    "repeat",
    "notes",
  ]);
});

test("sanitize_event rechaza lo que no es un evento", () => {
  for (const raw of [null, undefined, 5, "texto", true, [], {}]) {
    assert_equal(sanitize_event(raw), null, JSON.stringify(raw));
  }
  assert_equal(sanitize_event({ date: "2026-10-14" }), null);
  assert_equal(sanitize_event({ title: "Sin fecha" }), null);
  assert_equal(sanitize_event({ title: 5, date: "2026-10-14" }), null);
  assert_equal(sanitize_event({ title: "   ", date: "2026-10-14" }), null);
});

test("sanitize_event rechaza fechas que no existen o fuera de 1900 a 2200", () => {
  for (
    const date of ["2026-02-30", "1899-12-31", "2201-01-01", "", 20261014, null]
  ) {
    assert_equal(sanitize_event({ title: "x", date }), null, String(date));
  }
  assert_equal(
    sanitize_event({ title: "x", date: "1900-01-01" }).date,
    "1900-01-01",
  );
  assert_equal(
    sanitize_event({ title: "x", date: "2200-12-31" }).date,
    "2200-12-31",
  );
});

test("el título se recorta a 80 caracteres y se le quitan los espacios de los bordes", () => {
  const long = sanitize_event({
    title: "a".repeat(MAX_TITLE_LENGTH),
    date: "2026-10-14",
  });
  assert_equal(long.title.length, MAX_TITLE_LENGTH);
  const too_long = sanitize_event({
    title: "a".repeat(MAX_TITLE_LENGTH + 1),
    date: "2026-10-14",
  });
  assert_equal(too_long.title, "a".repeat(MAX_TITLE_LENGTH));
  assert_equal(
    sanitize_event({ title: "  Cita  ", date: "2026-10-14" }).title,
    "Cita",
  );
  // The spaces go first, then the cut: 5 spaces and 80 letters keep all 80.
  const padded = sanitize_event({
    title: `     ${"b".repeat(MAX_TITLE_LENGTH)}`,
    date: "2026-10-14",
  });
  assert_equal(padded.title, "b".repeat(MAX_TITLE_LENGTH));
});

test("las notas se recortan a 500 caracteres y las que no son texto quedan vacías", () => {
  const base = { title: "x", date: "2026-10-14" };
  assert_equal(
    sanitize_event({ ...base, notes: "n".repeat(MAX_NOTES_LENGTH) }).notes
      .length,
    MAX_NOTES_LENGTH,
  );
  assert_equal(
    sanitize_event({ ...base, notes: "n".repeat(MAX_NOTES_LENGTH + 1) }).notes
      .length,
    MAX_NOTES_LENGTH,
  );
  assert_equal(sanitize_event({ ...base, notes: "  hola  " }).notes, "hola");
  for (const notes of [5, null, undefined, ["a"], {}]) {
    assert_equal(
      sanitize_event({ ...base, notes }).notes,
      "",
      JSON.stringify(notes),
    );
  }
});

test("el color y la repetición que no existen quedan en los de siempre", () => {
  const base = { title: "x", date: "2026-10-14" };
  for (const color of ["red", "orange", "green", "teal", "purple", "pink"]) {
    assert_equal(sanitize_event({ ...base, color }).color, color);
  }
  for (const color of ["blue", "", 5, null, undefined]) {
    assert_equal(
      sanitize_event({ ...base, color }).color,
      "green",
      String(color),
    );
  }
  for (const repeat of ["none", "weekly", "monthly", "yearly"]) {
    assert_equal(sanitize_event({ ...base, repeat }).repeat, repeat);
  }
  for (const repeat of ["daily", "", 1, null, undefined]) {
    assert_equal(
      sanitize_event({ ...base, repeat }).repeat,
      "none",
      String(repeat),
    );
  }
});

test("las horas: solo cuentan si el evento no es de todo el día y son válidas", () => {
  const base = { title: "x", date: "2026-10-14" };
  const timed = sanitize_event({
    ...base,
    all_day: false,
    start: "08:00",
    end: "09:30",
  });
  assert_deep_equal(
    [timed.all_day, timed.start, timed.end],
    [false, "08:00", "09:30"],
  );
  // Only an explicit false means "with hours".
  for (const all_day of [true, undefined, null, "false", 0]) {
    const event = sanitize_event({
      ...base,
      all_day,
      start: "08:00",
      end: "09:30",
    });
    assert_deep_equal([event.all_day, event.start, event.end], [true, "", ""]);
  }
  // A bad start turns the event into an all-day one.
  const bad_start = sanitize_event({
    ...base,
    all_day: false,
    start: "8:00",
    end: "09:30",
  });
  assert_deep_equal([bad_start.all_day, bad_start.start, bad_start.end], [
    true,
    "",
    "",
  ]);
  // A bad end, or one that is not after the start, is dropped; the start stays.
  for (const end of ["08:00", "07:00", "25:00", "x", "", undefined]) {
    const event = sanitize_event({
      ...base,
      all_day: false,
      start: "08:00",
      end,
    });
    assert_deep_equal([event.all_day, event.start, event.end], [
      false,
      "08:00",
      "",
    ], String(end));
  }
});

test("el identificador se conserva si es un texto de 1 a 64 caracteres y si no, se hace uno nuevo", () => {
  const base = { title: "x", date: "2026-10-14" };
  assert_equal(sanitize_event({ ...base, id: "abc" }).id, "abc");
  assert_equal(sanitize_event({ ...base, id: "a" }).id, "a");
  const edge = "i".repeat(MAX_ID_LENGTH);
  assert_equal(sanitize_event({ ...base, id: edge }).id, edge);
  for (
    const id of ["i".repeat(MAX_ID_LENGTH + 1), "", 5, null, undefined, ["a"]]
  ) {
    const made = sanitize_event({ ...base, id }).id;
    assert_true(typeof made === "string" && made.length > 0, "a new id");
    assert_true(made.length <= MAX_ID_LENGTH, "a short one");
    assert_true(made !== id, "not the one it had");
  }
});

// ---------------------------------------------------------------------------
// Repetitions
// ---------------------------------------------------------------------------

test("sin repetición, el evento sale solo en su fecha", () => {
  const events = [make_event({ date: "2026-10-14" })];
  assert_deep_equal(days_with_events(events, "2026-10-01", "2026-10-31"), [
    "2026-10-14",
  ]);
});

test("mensual el 31 de enero: sale el 31 de marzo y no en febrero ni en abril", () => {
  const events = [make_event({ date: "2026-01-31", repeat: "monthly" })];
  assert_deep_equal(days_with_events(events, "2026-01-01", "2026-04-30"), [
    "2026-01-31",
    "2026-03-31",
  ]);
  assert_deep_equal(days_with_events(events, "2026-02-01", "2026-02-28"), []);
  assert_deep_equal(days_with_events(events, "2026-04-01", "2026-04-30"), []);
  assert_deep_equal(days_with_events(events, "2026-05-01", "2026-05-31"), [
    "2026-05-31",
  ]);
});

test("mensual el día 15: sale cada mes el 15", () => {
  const events = [make_event({ date: "2026-10-15", repeat: "monthly" })];
  assert_deep_equal(days_with_events(events, "2026-10-01", "2027-02-28"), [
    "2026-10-15",
    "2026-11-15",
    "2026-12-15",
    "2027-01-15",
    "2027-02-15",
  ]);
});

test("anual el 29 de febrero de 2024: sale en 2028 y no en 2026 ni en los años sin 29 de febrero", () => {
  const events = [make_event({ date: "2024-02-29", repeat: "yearly" })];
  assert_deep_equal(days_with_events(events, "2024-01-01", "2028-12-31"), [
    "2024-02-29",
    "2028-02-29",
  ]);
  assert_deep_equal(days_with_events(events, "2026-01-01", "2026-12-31"), []);
  assert_deep_equal(days_with_events(events, "2026-02-28", "2026-03-01"), []);
});

test("anual el 14 de octubre: sale cada año ese día", () => {
  const events = [make_event({ date: "2026-10-14", repeat: "yearly" })];
  assert_deep_equal(days_with_events(events, "2026-01-01", "2029-12-31"), [
    "2026-10-14",
    "2027-10-14",
    "2028-10-14",
    "2029-10-14",
  ]);
});

test("semanal el lunes 5 de octubre de 2026: sale el 12, el 19 y el 26", () => {
  const events = [make_event({ date: "2026-10-05", repeat: "weekly" })];
  assert_deep_equal(days_with_events(events, "2026-10-01", "2026-10-31"), [
    "2026-10-05",
    "2026-10-12",
    "2026-10-19",
    "2026-10-26",
  ]);
  // It goes on across the change of month and year.
  assert_deep_equal(days_with_events(events, "2026-12-28", "2027-01-05"), [
    "2026-12-28",
    "2027-01-04",
  ]);
});

test("una repetición nunca sale antes de su fecha", () => {
  for (const repeat of ["weekly", "monthly", "yearly"]) {
    const events = [make_event({ date: "2026-10-15", repeat })];
    assert_deep_equal(
      days_with_events(events, "2020-01-01", "2026-10-14"),
      [],
      repeat,
    );
    assert_deep_equal(
      days_with_events(events, "2026-10-15", "2026-10-15"),
      ["2026-10-15"],
      repeat,
    );
  }
});

test("los dos extremos del rango entran y solo salen los días con algo", () => {
  const events = [
    make_event({ date: "2026-10-14" }),
    make_event({ id: "e2", date: "2026-10-20" }),
  ];
  const grouped = group_by_day(events, "2026-10-14", "2026-10-20");
  assert_deep_equal(Object.keys(grouped), ["2026-10-14", "2026-10-20"]);
  assert_deep_equal(group_by_day(events, "2026-10-15", "2026-10-19"), {});
  assert_deep_equal(group_by_day([], "2026-10-01", "2026-10-31"), {});
});

test("dentro de un día: primero los de todo el día, luego por hora y por título", () => {
  const events = [
    make_event({ id: "a", title: "Tarde", all_day: false, start: "15:00" }),
    make_event({ id: "b", title: "Zeta", all_day: true }),
    make_event({ id: "c", title: "Mañana", all_day: false, start: "08:00" }),
    make_event({ id: "d", title: "Alfa", all_day: true }),
    make_event({ id: "e", title: "Beto", all_day: false, start: "08:00" }),
    make_event({ id: "f", title: "Álvaro", all_day: false, start: "08:00" }),
  ];
  const titles = group_by_day(events, "2026-10-14", "2026-10-14")["2026-10-14"]
    .map((event) => event.title);
  // "Álvaro" goes before "Beto": the comparison is in Spanish, not by code.
  assert_deep_equal(titles, [
    "Alfa",
    "Zeta",
    "Álvaro",
    "Beto",
    "Mañana",
    "Tarde",
  ]);
});

test("un evento repetido y uno suelto el mismo día salen juntos y en orden", () => {
  const events = [
    make_event({
      id: "r",
      title: "Pastilla",
      all_day: false,
      start: "20:00",
      repeat: "weekly",
      date: "2026-10-07",
    }),
    make_event({
      id: "s",
      title: "Cine",
      all_day: false,
      start: "19:00",
      date: "2026-10-14",
    }),
  ];
  const day = group_by_day(events, "2026-10-14", "2026-10-14")["2026-10-14"];
  assert_deep_equal(day.map((event) => event.id), ["s", "r"]);
});

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

test("guardar y cargar devuelven los mismos eventos, bajo la clave calendar_events", () =>
  with_clean_storage(() => {
    const events = [
      make_event({ id: "a", title: "Uno", repeat: "monthly", notes: "nota" }),
      make_event({
        id: "b",
        title: "Dos",
        all_day: false,
        start: "08:00",
        end: "09:00",
        color: "pink",
      }),
    ];
    assert_equal(save_events(events), true);
    assert_deep_equal(JSON.parse(localStorage.getItem(STORAGE_KEY)), events);
    assert_deep_equal(load_events(), { events, can_save: true });
  }));

test("sin nada guardado, la lista está vacía y sí se puede guardar", () =>
  with_clean_storage(() => {
    assert_deep_equal(load_events(), { events: [], can_save: true });
  }));

test("con datos dañados la lista queda vacía y se puede volver a guardar", () =>
  with_clean_storage(() => {
    for (const damaged of ["{not json", "[1,", "texto"]) {
      localStorage.setItem(STORAGE_KEY, damaged);
      assert_deep_equal(load_events(), { events: [], can_save: true }, damaged);
    }
    assert_equal(save_events([make_event()]), true);
    assert_equal(load_events().events.length, 1);
  }));

test("lo guardado que no es una lista da una lista vacía", () =>
  with_clean_storage(() => {
    for (const stored of ['{"events":[]}', "5", "null", '"texto"', "true"]) {
      localStorage.setItem(STORAGE_KEY, stored);
      assert_deep_equal(load_events(), { events: [], can_save: true }, stored);
    }
  }));

test("de una lista mezclada se salvan los eventos buenos y se arreglan los dudosos", () =>
  with_clean_storage(() => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        make_event({ id: "a", title: "Bueno" }),
        { id: "b", title: "", date: "2026-10-14" },
        null,
        "texto",
        { id: "c", title: "Color raro", date: "2026-10-15", color: "azul" },
      ]),
    );
    const { events } = load_events();
    assert_deep_equal(events.map((event) => event.title), [
      "Bueno",
      "Color raro",
    ]);
    assert_equal(events[1].color, "green");
  }));

test("se cargan como mucho 5.000 eventos", () =>
  with_clean_storage(() => {
    const many = Array.from(
      { length: MAX_EVENTS + 1 },
      (_, index) => make_event({ id: `e${index}`, title: `Evento ${index}` }),
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(many));
    const { events } = load_events();
    assert_equal(events.length, MAX_EVENTS);
    assert_equal(events[0].id, "e0");
    assert_equal(events.at(-1).id, `e${MAX_EVENTS - 1}`);

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(many.slice(0, MAX_EVENTS)),
    );
    assert_equal(load_events().events.length, MAX_EVENTS);
  }));

test("con la lectura bloqueada la lista queda vacía y no se podrá guardar", () =>
  with_clean_storage(() =>
    with_storage_method("getItem", () => {
      throw new Error("the storage is blocked");
    }, () => {
      assert_deep_equal(load_events(), { events: [], can_save: false });
    })
  ));

test("si el navegador no deja escribir, guardar devuelve false", () =>
  with_clean_storage(() =>
    with_storage_method("setItem", () => {
      throw new Error("the storage is full");
    }, () => {
      assert_equal(save_events([make_event()]), false);
    })
  ));

// ---------------------------------------------------------------------------
// The backup file
// ---------------------------------------------------------------------------

test("el respaldo es un JSON con la aplicación, la versión y los eventos, con sangría de 2", () => {
  const events = [
    make_event({ id: "a" }),
    make_event({ id: "b", title: "Dos" }),
  ];
  const text = build_backup(events);
  assert_deep_equal(JSON.parse(text), { app: "calendar", version: 1, events });
  assert_true(
    text.startsWith('{\n  "app": "calendar",\n  "version": 1,'),
    "indented",
  );
  assert_deep_equal(JSON.parse(build_backup([])), {
    app: "calendar",
    version: 1,
    events: [],
  });
});

test("lo que se exporta se vuelve a leer igual", () => {
  const events = [
    make_event({ id: "a", repeat: "yearly", notes: "ñandú" }),
    make_event({ id: "b", all_day: false, start: "08:00", end: "09:00" }),
  ];
  assert_deep_equal(parse_backup(build_backup(events)), {
    events,
    discarded: 0,
  });
});

test("un archivo que no es un respaldo del calendario da el aviso", () => {
  const not_backups = [
    "no es json",
    "",
    "null",
    "5",
    "[]",
    "[1, 2]",
    '"texto"',
    "{}",
    '{"app":"otra","version":1,"events":[]}',
    '{"app":"calendar","version":1}',
    '{"app":"calendar","version":1,"events":{}}',
    '{"app":"calendar","version":1,"events":"x"}',
  ];
  for (const text of not_backups) {
    assert_deep_equal(parse_backup(text), { error: NOT_A_BACKUP }, text);
  }
});

test("un respaldo de otra versión no se importa", () => {
  for (const version of ["0", "2", '"1"', "null"]) {
    assert_deep_equal(
      parse_backup(`{"app":"calendar","version":${version},"events":[]}`),
      { error: OTHER_VERSION },
      version,
    );
  }
  assert_deep_equal(
    parse_backup('{"app":"calendar","events":[]}'),
    { error: OTHER_VERSION },
  );
});

test("los eventos que no sirven se dejan fuera y se cuentan", () => {
  const text = JSON.stringify({
    app: "calendar",
    version: 1,
    events: [
      make_event({ id: "a", title: "Bueno" }),
      { id: "b", title: "", date: "2026-10-14" },
      { id: "c", title: "Sin fecha" },
      null,
      5,
      make_event({ id: "d", title: "Otro bueno" }),
    ],
  });
  const parsed = parse_backup(text);
  assert_deep_equal(parsed.events.map((event) => event.title), [
    "Bueno",
    "Otro bueno",
  ]);
  assert_equal(parsed.discarded, 4);
});

test("si un identificador se repite dentro del archivo, queda el último y no cuenta como descartado", () => {
  const text = JSON.stringify({
    app: "calendar",
    version: 1,
    events: [
      make_event({ id: "x", title: "Primero" }),
      make_event({ id: "y", title: "Otro" }),
      make_event({ id: "x", title: "Último" }),
    ],
  });
  const parsed = parse_backup(text);
  assert_equal(parsed.discarded, 0);
  assert_equal(parsed.events.length, 2);
  assert_equal(parsed.events.find((event) => event.id === "x").title, "Último");
});

test("un archivo sin ningún evento es un respaldo válido, vacío", () => {
  assert_deep_equal(
    parse_backup('{"app":"calendar","version":1,"events":[]}'),
    { events: [], discarded: 0 },
  );
});

test("merge_events: el de igual id reemplaza al que estaba y los demás se agregan", () => {
  const existing = [
    make_event({ id: "a", title: "Viejo A" }),
    make_event({ id: "b", title: "B" }),
  ];
  const incoming = [
    make_event({ id: "a", title: "Nuevo A" }),
    make_event({ id: "c", title: "C" }),
  ];
  const merged = merge_events(existing, incoming);
  assert_equal(merged.replaced, 1);
  assert_deep_equal(
    merged.events.map((event) => [event.id, event.title]),
    [["a", "Nuevo A"], ["b", "B"], ["c", "C"]],
  );
});

test("merge_events sin coincidencias, con todo repetido y con listas vacías", () => {
  const a = make_event({ id: "a" });
  const b = make_event({ id: "b" });
  assert_deep_equal(merge_events([a], [b]), { events: [a, b], replaced: 0 });
  assert_deep_equal(merge_events([a, b], [a, b]), {
    events: [a, b],
    replaced: 2,
  });
  assert_deep_equal(merge_events([], [a]), { events: [a], replaced: 0 });
  assert_deep_equal(merge_events([a], []), { events: [a], replaced: 0 });
  assert_deep_equal(merge_events([], []), { events: [], replaced: 0 });
});
