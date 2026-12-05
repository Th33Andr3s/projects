// Extra tests written by Violeta (independent testing, phase 4 of order 2).
// They add the borders the first suite does not use: the week group across the
// change of year and the leap day, the year in the date text, and the keys of
// the calendar that exist or do not (leap years of the century). "Today" is
// always a parameter.
//
// Every expected value was worked out by hand from the calendar:
//   31 December 2026 is a Thursday, so its week ends on Sunday 3 January 2027.
//   28 February 2028 is a Monday, so 2028 has a 29 February and the week ends
//   on Sunday 5 March 2028.
//   2000 was a leap year (divisible by 400); 2100 is not (divisible by 100).
import { assert_equal, assert_true, test } from "./test_runner.js";
import {
  add_days,
  create_task,
  format_due_date,
  group_tasks,
} from "../js/task_tools.js";

const NOW = "2026-01-01T00:00:00.000Z";

function task_due(id, due_date) {
  return {
    id,
    title: id,
    note: "",
    due_date,
    priority: "normal",
    done: false,
    created_at: NOW,
    done_at: null,
  };
}

function group_ids(groups, name) {
  return groups[name].map((task) => task.id);
}

test("con hoy jueves 31 de diciembre, esta semana llega al domingo 3 de enero del año siguiente", () => {
  const today = "2026-12-31";
  const groups = group_tasks(
    [
      task_due("friday", "2027-01-01"),
      task_due("saturday", "2027-01-02"),
      task_due("sunday", "2027-01-03"),
      task_due("monday", "2027-01-04"),
    ],
    today,
  );
  assert_equal(group_ids(groups, "tomorrow").join(), "friday");
  assert_equal(group_ids(groups, "this_week").join(), "saturday,sunday");
  assert_equal(group_ids(groups, "later").join(), "monday");
});

test("con hoy lunes 28 de febrero de 2028 (bisiesto), mañana es el 29 y la semana llega al 5 de marzo", () => {
  const today = "2028-02-28";
  const groups = group_tasks(
    [
      task_due("leap_day", "2028-02-29"),
      task_due("first_of_march", "2028-03-01"),
      task_due("sunday", "2028-03-05"),
      task_due("monday", "2028-03-06"),
    ],
    today,
  );
  assert_equal(group_ids(groups, "tomorrow").join(), "leap_day");
  assert_equal(group_ids(groups, "this_week").join(), "first_of_march,sunday");
  assert_equal(group_ids(groups, "later").join(), "monday");
});

test("con hoy sábado 26 de febrero de 2028, el domingo 27 es mañana y el 29 ya es más adelante", () => {
  // 26 February 2028 is a Saturday: its week ends the next day.
  const groups = group_tasks(
    [task_due("sunday", "2028-02-27"), task_due("tuesday", "2028-02-29")],
    "2028-02-26",
  );
  assert_equal(group_ids(groups, "tomorrow").join(), "sunday");
  assert_equal(group_ids(groups, "this_week").join(), "");
  assert_equal(group_ids(groups, "later").join(), "tuesday");
});

test("format_due_date pone el año cuando la fecha cae en otro año, aunque sea al día siguiente de hoy", () => {
  // 5 January 2027 is a Tuesday.
  assert_equal(format_due_date("2027-01-05", "2026-12-31"), "mar 5 ene, 2027");
  assert_equal(format_due_date("2027-01-01", "2026-12-31"), "mañana");
  assert_equal(format_due_date("2026-12-31", "2027-01-01"), "ayer");
  // Same year on both sides: no year in the text.
  assert_equal(format_due_date("2026-12-24", "2026-01-02"), "jue 24 dic");
});

test("format_due_date: el 29 de febrero y el 1 de marzo de un año bisiesto son días seguidos", () => {
  assert_equal(format_due_date("2028-02-29", "2028-02-28"), "mañana");
  assert_equal(format_due_date("2028-03-01", "2028-02-29"), "mañana");
  assert_equal(format_due_date("2027-03-01", "2027-02-28"), "mañana");
  assert_equal(format_due_date("2028-02-28", "2028-03-01"), "lun 28 feb");
});

test("add_days: ida y vuelta de un año completo da la misma fecha", () => {
  assert_equal(add_days("2026-12-31", 366), "2028-01-01");
  assert_equal(add_days("2028-01-01", -366), "2026-12-31");
  assert_equal(add_days("2028-02-29", 365), "2029-02-28");
  assert_equal(add_days("2028-02-29", -365), "2027-03-01");
});

test("el 29 de febrero vale en 2000 y 2028, y no en 2100 ni en 2027", () => {
  for (
    const [key, is_real] of [
      ["2000-02-29", true],
      ["2028-02-29", true],
      ["2100-02-29", false],
      ["2027-02-29", false],
      ["2026-04-31", false],
      ["2026-06-31", false],
    ]
  ) {
    const result = create_task({ title: "x", due_date: key }, NOW, "id");
    assert_equal(!result.error, is_real, `due date ${key}`);
  }
});

test("una fecha con otro formato no se acepta", () => {
  for (
    const key of [
      "2026-1-1",
      "26-01-01",
      " 2026-01-01",
      "2026-01-01 ",
      "2026-01-01\n",
      "2026/01/01",
      "01-01-2026",
    ]
  ) {
    const result = create_task({ title: "x", due_date: key }, NOW, "id");
    assert_true(Boolean(result.error), `"${key}" should be refused`);
  }
});
