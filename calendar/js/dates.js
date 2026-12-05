// Date rules of the calendar: month grid, holidays of Colombia and Spanish
// format. They are pure functions: they receive and return text or numbers,
// without touching the screen, so they can be tested with known values (see
// docs/03-arquitectura.md, section 4.4).
//
// Every date is handled as "YYYY-MM-DD" text in the equipment's time zone. When
// a Date object is needed it is built with year, month and day separately
// (local time) and at noon, never with new Date("YYYY-MM-DD"), which would read
// it as UTC and make an event of the 12th appear on the 11th.

const NBSP = " ";
const DAYS_PER_WEEK = 7;
const GRID_WEEKS = 6;
const NOON = 12;

// First day of the week: 0 = Sunday, 1 = Monday. Changing this number is enough
// to start the week on Sunday.
const WEEK_STARTS_ON = 1;

// Index 0 = Sunday, as in Date.getDay()
const DAY_NAMES = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];
const MONTH_NAMES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

// Holidays of Colombia (Law 51 of 1983). Each line is [month, day, name]. If
// the law changes, it is changed here.
const FIXED_HOLIDAYS = [
  [1, 1, "Año Nuevo"],
  [5, 1, "Día del Trabajo"],
  [7, 20, "Día de la Independencia"],
  [8, 7, "Batalla de Boyacá"],
  [12, 8, "Inmaculada Concepción"],
  [12, 25, "Navidad"],
];

// These move to the next Monday if they do not fall on a Monday
const MOVED_TO_MONDAY_HOLIDAYS = [
  [1, 6, "Día de los Reyes Magos"],
  [3, 19, "Día de San José"],
  [6, 29, "San Pedro y San Pablo"],
  [8, 15, "La Asunción de la Virgen"],
  [10, 12, "Día de la Raza"],
  [11, 1, "Todos los Santos"],
  [11, 11, "Independencia de Cartagena"],
];

// Days before (−) or after (+) Easter Sunday. The Ascension, Corpus Christi and
// the Sacred Heart already land on Mondays with these offsets (they are
// Thursdays or Fridays moved to the next Monday).
const EASTER_HOLIDAYS = [
  [-3, "Jueves Santo"],
  [-2, "Viernes Santo"],
  [43, "Ascensión del Señor"],
  [64, "Corpus Christi"],
  [71, "Sagrado Corazón de Jesús"],
];

// ---------------------------------------------------------------------------
// Dates as text
// ---------------------------------------------------------------------------

function pad(number, length = 2) {
  return String(number).padStart(length, "0");
}

// month goes from 1 to 12
function format_iso(year, month, day) {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

function days_in_month(year, month) {
  return new Date(year, month, 0).getDate();
}

// Returns { year, month, day } or null if the text is not a real date (30
// February, for example)
export function parse_iso(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text));
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > days_in_month(year, month)) {
    return null;
  }
  return { year, month, day };
}

function to_date(iso) {
  const { year, month, day } = parse_iso(iso);
  // At noon, so a clock change does not move the date
  return new Date(year, month - 1, day, NOON);
}

function date_to_iso(date) {
  return format_iso(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function add_days(iso, days) {
  const date = to_date(iso);
  date.setDate(date.getDate() + days);
  return date_to_iso(date);
}

// How many days there are from one date to another (negative if the second one
// is earlier)
export function days_between(from_iso, to_iso) {
  return Math.round((to_date(to_iso) - to_date(from_iso)) / 86_400_000);
}

export function today_iso() {
  return date_to_iso(new Date());
}

// 0 = Sunday … 6 = Saturday
function day_of_week(iso) {
  return to_date(iso).getDay();
}

// Position of the day within its week (0 = first day of the week, according to
// WEEK_STARTS_ON)
export function weekday_position(iso) {
  return (day_of_week(iso) - WEEK_STARTS_ON + DAYS_PER_WEEK) % DAYS_PER_WEEK;
}

// Moves a date to another month keeping the day; if that month does not have
// the day, it ends on its last day
export function shift_month(iso, months) {
  const { year, month, day } = parse_iso(iso);
  const target_index = year * 12 + (month - 1) + months;
  const target_year = Math.floor(target_index / 12);
  const target_month = (target_index % 12) + 1;
  return format_iso(
    target_year,
    target_month,
    Math.min(day, days_in_month(target_year, target_month)),
  );
}

// ---------------------------------------------------------------------------
// Month grid
// ---------------------------------------------------------------------------

// 42 days (six weeks) that contain the month. The ones that are not in the
// month are marked with is_outside.
export function build_month_grid(year, month) {
  const first_day = format_iso(year, month, 1);
  const grid_start = add_days(first_day, -weekday_position(first_day));
  return Array.from({ length: DAYS_PER_WEEK * GRID_WEEKS }, (_, index) => {
    const iso = add_days(grid_start, index);
    const parsed = parse_iso(iso);
    return { iso, day: parsed.day, is_outside: parsed.month !== month };
  });
}

// Letters of the headers and full names of the days, starting with the first
// day of the week
export function get_weekday_headers() {
  return Array.from({ length: DAYS_PER_WEEK }, (_, index) => {
    const name = capitalize(
      DAY_NAMES[(WEEK_STARTS_ON + index) % DAYS_PER_WEEK],
    );
    return { letter: name[0], name };
  });
}

// ---------------------------------------------------------------------------
// Holidays of Colombia
// ---------------------------------------------------------------------------

// Easter Sunday (Meeus, Jones and Butcher algorithm for the Gregorian calendar)
function easter_sunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return format_iso(year, month, day);
}

// If the date does not fall on a Monday, it moves to the next Monday
function next_monday(iso) {
  const days_until_monday = (1 - day_of_week(iso) + DAYS_PER_WEEK) %
    DAYS_PER_WEEK;
  return add_days(iso, days_until_monday);
}

const holidays_cache = new Map();

// The holidays of a year as { "YYYY-MM-DD": name }. If two holidays fall on the
// same day (it happens in some years), the names are joined into one.
function get_holidays(year) {
  if (holidays_cache.has(year)) return holidays_cache.get(year);

  const holidays = {};
  const add = (iso, name) => {
    holidays[iso] = holidays[iso] ? `${holidays[iso]} y ${name}` : name;
  };
  FIXED_HOLIDAYS.forEach(([month, day, name]) =>
    add(format_iso(year, month, day), name)
  );
  MOVED_TO_MONDAY_HOLIDAYS.forEach(([month, day, name]) =>
    add(next_monday(format_iso(year, month, day)), name)
  );
  const easter = easter_sunday(year);
  EASTER_HOLIDAYS.forEach(([offset, name]) =>
    add(add_days(easter, offset), name)
  );

  holidays_cache.set(year, holidays);
  return holidays;
}

// Name of the holiday of a date, or "" if it is not a holiday
export function get_holiday_name(iso) {
  return get_holidays(parse_iso(iso).year)[iso] || "";
}

// Holidays between two dates (both included), in order: [{ iso, name }]
export function get_holidays_between(from_iso, to_iso) {
  const years = [];
  for (
    let year = parse_iso(from_iso).year;
    year <= parse_iso(to_iso).year;
    year += 1
  ) years.push(year);
  return years
    .flatMap((year) =>
      Object.entries(get_holidays(year)).map(([iso, name]) => ({ iso, name }))
    )
    .filter(({ iso }) => iso >= from_iso && iso <= to_iso)
    .sort((first, second) => (first.iso < second.iso ? -1 : 1));
}

// ---------------------------------------------------------------------------
// Spanish format
// ---------------------------------------------------------------------------

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "Lunes 12 de octubre de 2026"
export function format_long_date(iso) {
  const { year, month, day } = parse_iso(iso);
  return `${capitalize(DAY_NAMES[day_of_week(iso)])} ${day} de ${
    MONTH_NAMES[month - 1]
  } de ${year}`;
}

// "Lunes 12 de octubre", without the year
function format_short_date(iso) {
  const { month, day } = parse_iso(iso);
  return `${capitalize(DAY_NAMES[day_of_week(iso)])} ${day} de ${
    MONTH_NAMES[month - 1]
  }`;
}

// "Octubre de 2026"
export function format_month_title(year, month) {
  return `${capitalize(MONTH_NAMES[month - 1])} de ${year}`;
}

// "Hoy", "Mañana" or the date without the year (the one used in the upcoming
// list)
export function describe_day(iso, current_iso) {
  const distance = days_between(current_iso, iso);
  if (distance === 0) return "Hoy";
  if (distance === 1) return "Mañana";
  return format_short_date(iso);
}

// Valid "HH:MM" (from 00:00 to 23:59), or null
export function parse_time(text) {
  const match = /^(\d{2}):(\d{2})$/.exec(String(text));
  if (!match) return null;
  const [hours, minutes] = match.slice(1).map(Number);
  return hours < 24 && minutes < 60 ? { hours, minutes } : null;
}

// "15:30" → "3:30 p. m." (with spaces that do not break, so "p. m." does not
// end up on two lines)
function format_time(text) {
  const { hours, minutes } = parse_time(text);
  const suffix = hours < NOON ? `a.${NBSP}m.` : `p.${NBSP}m.`;
  return `${hours % NOON || NOON}:${pad(minutes)}${NBSP}${suffix}`;
}

// "8:00 a. m. – 9:30 a. m.", "3:30 p. m." (start only) or "Todo el día"
export function format_time_range(start, end) {
  if (!start) return "Todo el día";
  return end
    ? `${format_time(start)} – ${format_time(end)}`
    : format_time(start);
}
