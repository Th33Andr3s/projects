// Extra tests written by Violeta (independent testing, phase 4 of order 2).
// They check the holidays of Colombia in six years the first suite does not
// use: the two ends of the range the calendar accepts (1900 and 2200), 2028 (a
// leap year) and the years whose Easter Sunday falls on 31 March (2024) or on
// 1 April (2018 and 2029). A control on a copy of the project (a one-unit
// change in the month formula of the Easter algorithm) kept every test of the
// first suite green because none of its years has an Easter on 1 April.
//
// The expected lists come from a separate program (Python, with the Oudin
// algorithm for Easter, not the one in js/dates.js) that applies Law 51 of
// 1983: fixed holidays, holidays moved to the next Monday and the ones that
// depend on Easter. The same program agreed with js/dates.js on all 5.367
// holidays of the years 1900 to 2200, run once outside the repository.
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";
import { get_holiday_name, get_holidays_between } from "../js/dates.js";

const HOLIDAYS_1900 = [
  ["1900-01-01", "Año Nuevo"],
  ["1900-01-08", "Día de los Reyes Magos"],
  ["1900-03-19", "Día de San José"],
  ["1900-04-12", "Jueves Santo"],
  ["1900-04-13", "Viernes Santo"],
  ["1900-05-01", "Día del Trabajo"],
  ["1900-05-28", "Ascensión del Señor"],
  ["1900-06-18", "Corpus Christi"],
  ["1900-06-25", "Sagrado Corazón de Jesús"],
  ["1900-07-02", "San Pedro y San Pablo"],
  ["1900-07-20", "Día de la Independencia"],
  ["1900-08-07", "Batalla de Boyacá"],
  ["1900-08-20", "La Asunción de la Virgen"],
  ["1900-10-15", "Día de la Raza"],
  ["1900-11-05", "Todos los Santos"],
  ["1900-11-12", "Independencia de Cartagena"],
  ["1900-12-08", "Inmaculada Concepción"],
  ["1900-12-25", "Navidad"],
];

const HOLIDAYS_2018 = [
  ["2018-01-01", "Año Nuevo"],
  ["2018-01-08", "Día de los Reyes Magos"],
  ["2018-03-19", "Día de San José"],
  ["2018-03-29", "Jueves Santo"],
  ["2018-03-30", "Viernes Santo"],
  ["2018-05-01", "Día del Trabajo"],
  ["2018-05-14", "Ascensión del Señor"],
  ["2018-06-04", "Corpus Christi"],
  ["2018-06-11", "Sagrado Corazón de Jesús"],
  ["2018-07-02", "San Pedro y San Pablo"],
  ["2018-07-20", "Día de la Independencia"],
  ["2018-08-07", "Batalla de Boyacá"],
  ["2018-08-20", "La Asunción de la Virgen"],
  ["2018-10-15", "Día de la Raza"],
  ["2018-11-05", "Todos los Santos"],
  ["2018-11-12", "Independencia de Cartagena"],
  ["2018-12-08", "Inmaculada Concepción"],
  ["2018-12-25", "Navidad"],
];

const HOLIDAYS_2024 = [
  ["2024-01-01", "Año Nuevo"],
  ["2024-01-08", "Día de los Reyes Magos"],
  ["2024-03-25", "Día de San José"],
  ["2024-03-28", "Jueves Santo"],
  ["2024-03-29", "Viernes Santo"],
  ["2024-05-01", "Día del Trabajo"],
  ["2024-05-13", "Ascensión del Señor"],
  ["2024-06-03", "Corpus Christi"],
  ["2024-06-10", "Sagrado Corazón de Jesús"],
  ["2024-07-01", "San Pedro y San Pablo"],
  ["2024-07-20", "Día de la Independencia"],
  ["2024-08-07", "Batalla de Boyacá"],
  ["2024-08-19", "La Asunción de la Virgen"],
  ["2024-10-14", "Día de la Raza"],
  ["2024-11-04", "Todos los Santos"],
  ["2024-11-11", "Independencia de Cartagena"],
  ["2024-12-08", "Inmaculada Concepción"],
  ["2024-12-25", "Navidad"],
];

const HOLIDAYS_2028 = [
  ["2028-01-01", "Año Nuevo"],
  ["2028-01-10", "Día de los Reyes Magos"],
  ["2028-03-20", "Día de San José"],
  ["2028-04-13", "Jueves Santo"],
  ["2028-04-14", "Viernes Santo"],
  ["2028-05-01", "Día del Trabajo"],
  ["2028-05-29", "Ascensión del Señor"],
  ["2028-06-19", "Corpus Christi"],
  ["2028-06-26", "Sagrado Corazón de Jesús"],
  ["2028-07-03", "San Pedro y San Pablo"],
  ["2028-07-20", "Día de la Independencia"],
  ["2028-08-07", "Batalla de Boyacá"],
  ["2028-08-21", "La Asunción de la Virgen"],
  ["2028-10-16", "Día de la Raza"],
  ["2028-11-06", "Todos los Santos"],
  ["2028-11-13", "Independencia de Cartagena"],
  ["2028-12-08", "Inmaculada Concepción"],
  ["2028-12-25", "Navidad"],
];

const HOLIDAYS_2029 = [
  ["2029-01-01", "Año Nuevo"],
  ["2029-01-08", "Día de los Reyes Magos"],
  ["2029-03-19", "Día de San José"],
  ["2029-03-29", "Jueves Santo"],
  ["2029-03-30", "Viernes Santo"],
  ["2029-05-01", "Día del Trabajo"],
  ["2029-05-14", "Ascensión del Señor"],
  ["2029-06-04", "Corpus Christi"],
  ["2029-06-11", "Sagrado Corazón de Jesús"],
  ["2029-07-02", "San Pedro y San Pablo"],
  ["2029-07-20", "Día de la Independencia"],
  ["2029-08-07", "Batalla de Boyacá"],
  ["2029-08-20", "La Asunción de la Virgen"],
  ["2029-10-15", "Día de la Raza"],
  ["2029-11-05", "Todos los Santos"],
  ["2029-11-12", "Independencia de Cartagena"],
  ["2029-12-08", "Inmaculada Concepción"],
  ["2029-12-25", "Navidad"],
];

const HOLIDAYS_2200 = [
  ["2200-01-01", "Año Nuevo"],
  ["2200-01-06", "Día de los Reyes Magos"],
  ["2200-03-24", "Día de San José"],
  ["2200-04-03", "Jueves Santo"],
  ["2200-04-04", "Viernes Santo"],
  ["2200-05-01", "Día del Trabajo"],
  ["2200-05-19", "Ascensión del Señor"],
  ["2200-06-09", "Corpus Christi"],
  ["2200-06-16", "Sagrado Corazón de Jesús"],
  ["2200-06-30", "San Pedro y San Pablo"],
  ["2200-07-20", "Día de la Independencia"],
  ["2200-08-07", "Batalla de Boyacá"],
  ["2200-08-18", "La Asunción de la Virgen"],
  ["2200-10-13", "Día de la Raza"],
  ["2200-11-03", "Todos los Santos"],
  ["2200-11-17", "Independencia de Cartagena"],
  ["2200-12-08", "Inmaculada Concepción"],
  ["2200-12-25", "Navidad"],
];

const YEARS = [
  [1900, HOLIDAYS_1900],
  [2018, HOLIDAYS_2018],
  [2024, HOLIDAYS_2024],
  [2028, HOLIDAYS_2028],
  [2029, HOLIDAYS_2029],
  [2200, HOLIDAYS_2200],
];

for (const [year, expected] of YEARS) {
  test(`los 18 festivos de ${year}, con su nombre y en orden`, () => {
    const found = get_holidays_between(`${year}-01-01`, `${year}-12-31`);
    assert_deep_equal(
      found.map(({ iso, name }) => [iso, name]),
      expected,
    );
  });

  test(`en ${year}, los días de alrededor de cada festivo no lo son`, () => {
    const holiday_dates = new Set(expected.map(([iso]) => iso));
    for (const [iso] of expected) {
      const [, month, day] = iso.split("-").map(Number);
      // The day before and after, inside the same month so the text stays
      // simple; the first suite already crosses months and years.
      for (const near of [day - 1, day + 1]) {
        if (near < 1 || near > 28) continue;
        const text = `${year}-${String(month).padStart(2, "0")}-${
          String(near).padStart(2, "0")
        }`;
        if (holiday_dates.has(text)) continue;
        assert_equal(get_holiday_name(text), "", text);
      }
    }
  });
}
