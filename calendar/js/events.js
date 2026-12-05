// Calendar events: shape of an event, validation, repetitions and saving in
// localStorage. They are functions that do not touch the screen, so they can be
// tested with known values (see docs/03-arquitectura.md, section 4.4).
//
// An event is { id, title, date, all_day, start, end, color, repeat, notes }:
// - date is the date of the first day, as YYYY-MM-DD text (see dates.js).
// - start and end are "HH:MM", or "" when the event lasts all day (end can also
//   be empty with start).
// - repeat is "none", "weekly", "monthly" or "yearly". A repeated event is
//   saved only once: its occurrences are calculated when drawing, no copies are
//   saved.

import { add_days, days_between, parse_iso, parse_time } from "./dates.js";

const STORAGE_KEY = "calendar_events";
const DAYS_PER_WEEK = 7;
// Positions of the month and the day within a YYYY-MM-DD text
const DAY_START = 8;
const MONTH_DAY_START = 5;

const COLORS = ["red", "orange", "green", "teal", "purple", "pink"];
export const DEFAULT_COLOR = "green";
const REPEATS = ["none", "weekly", "monthly", "yearly"];
export const REPEAT_DESCRIPTIONS = {
  weekly: "Se repite cada semana",
  monthly: "Se repite cada mes",
  yearly: "Se repite cada año",
};

const MAX_TITLE_LENGTH = 80;
const MAX_NOTES_LENGTH = 500;
export const MAX_EVENTS = 5000;
const MAX_ID_LENGTH = 64;
// Years the calendar accepts, the same ones that limit the date picker of the
// dialog
export const MIN_YEAR = 1900;
export const MAX_YEAR = 2200;

// ---------------------------------------------------------------------------
// Shape and validation
// ---------------------------------------------------------------------------

export function create_id() {
  try {
    return crypto.randomUUID();
  } catch {
    // crypto.randomUUID only exists in secure pages (https or localhost)
    return `${Date.now().toString(36)}${
      Math.random().toString(36).slice(2, 10)
    }`;
  }
}

function is_valid_date(text) {
  const parsed = typeof text === "string" ? parse_iso(text) : null;
  return Boolean(parsed) && parsed.year >= MIN_YEAR && parsed.year <= MAX_YEAR;
}

// Checks what the person wrote in the dialog. It returns a message for each
// field with a problem: { title, date, times }. With no messages, everything is
// fine.
export function validate_event_fields({ title, date, all_day, start, end }) {
  const errors = {};
  if (!title.trim()) errors.title = "Escribe un título.";
  if (!is_valid_date(date)) errors.date = "Elige una fecha.";
  if (!all_day) {
    if (!parse_time(start)) errors.times = "Escribe la hora de inicio.";
    else if (end && (!parse_time(end) || end <= start)) {
      errors.times = "La hora de fin debe ser posterior a la de inicio.";
    }
  }
  return errors;
}

// Leaves an event in the exact shape the rest of the program expects, or
// returns null if it is no good (no title or no real date). It is used with
// what was saved and with what an imported file brings: what is damaged is
// discarded and the optional fields with odd values are fixed instead of losing
// the event.
export function sanitize_event(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = typeof raw.title === "string"
    ? raw.title.trim().slice(0, MAX_TITLE_LENGTH)
    : "";
  if (!title || !is_valid_date(raw.date)) return null;

  const has_start = raw.all_day === false && parse_time(raw.start);
  const start = has_start ? raw.start : "";
  const end = has_start && parse_time(raw.end) && raw.end > start
    ? raw.end
    : "";
  const has_valid_id = typeof raw.id === "string" && raw.id.length > 0 &&
    raw.id.length <= MAX_ID_LENGTH;
  return {
    id: has_valid_id ? raw.id : create_id(),
    title,
    date: raw.date,
    all_day: !has_start,
    start,
    end,
    color: COLORS.includes(raw.color) ? raw.color : DEFAULT_COLOR,
    repeat: REPEATS.includes(raw.repeat) ? raw.repeat : "none",
    notes: typeof raw.notes === "string"
      ? raw.notes.trim().slice(0, MAX_NOTES_LENGTH)
      : "",
  };
}

// ---------------------------------------------------------------------------
// Repetitions
// ---------------------------------------------------------------------------

// Does the event appear on this day? Every month: the same day of the month, so
// a 31st does not appear in 30-day months. Every year: the same date, so a 29
// February only appears in leap years. It never appears before its date.
function occurs_on(event, iso) {
  if (iso < event.date) return false;
  switch (event.repeat) {
    case "weekly":
      return days_between(event.date, iso) % DAYS_PER_WEEK === 0;
    case "monthly":
      return iso.slice(DAY_START) === event.date.slice(DAY_START);
    case "yearly":
      return iso.slice(MONTH_DAY_START) === event.date.slice(MONTH_DAY_START);
    default:
      return iso === event.date;
  }
}

// All-day first, then by start time and by title
function compare_in_day(first, second) {
  if (first.start !== second.start) return first.start < second.start ? -1 : 1;
  return first.title.localeCompare(second.title, "es");
}

// The events of each day between two dates (both included): { "YYYY-MM-DD":
// [events in order] }. It only brings the days that have something.
export function group_by_day(events, from_iso, to_iso) {
  const days = {};
  for (let iso = from_iso; iso <= to_iso; iso = add_days(iso, 1)) {
    const on_day = events.filter((event) => occurs_on(event, iso));
    if (on_day.length) days[iso] = on_day.sort(compare_in_day);
  }
  return days;
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

// Returns { events, can_save }. With the storage blocked or with damaged data
// the list is left empty; only in the first case is the person warned that
// saving will not be possible.
export function load_events() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const events = Array.isArray(stored)
      ? stored.map(sanitize_event).filter(Boolean).slice(0, MAX_EVENTS)
      : [];
    return { events, can_save: true };
  } catch (error) {
    // A damaged JSON can be replaced when saving; a blocked storage cannot.
    return { events: [], can_save: error instanceof SyntaxError };
  }
}

// Returns false if the browser did not allow saving (private mode, full or
// blocked storage)
export function save_events(events) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Backup in a JSON file
// ---------------------------------------------------------------------------

const BACKUP_APP = "calendar";
const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const NOT_A_BACKUP_MESSAGE = "Este archivo no es un respaldo del calendario.";

// The text of the file that is downloaded: { "app": "calendar", "version": 1,
// "events": [...] }
export function build_backup(events) {
  return JSON.stringify(
    { app: BACKUP_APP, version: BACKUP_VERSION, events },
    null,
    2,
  );
}

// Reads the text of a backup file. It returns { error } if it is no good, or {
// events, discarded }: the valid events and how many in the file were no good
// and were left out. If an identifier is repeated inside the file, the last one
// stays.
export function parse_backup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: NOT_A_BACKUP_MESSAGE };
  }
  if (
    !data || typeof data !== "object" || data.app !== BACKUP_APP ||
    !Array.isArray(data.events)
  ) return { error: NOT_A_BACKUP_MESSAGE };
  if (data.version !== BACKUP_VERSION) {
    return {
      error:
        "Este respaldo es de otra versión del calendario y no se puede importar.",
    };
  }

  const valid = data.events.map(sanitize_event).filter(Boolean);
  const unique = [...new Map(valid.map((event) => [event.id, event])).values()];
  return { events: unique, discarded: data.events.length - valid.length };
}

// Joins the events of the file with the ones already there: one with the same
// id replaces the one that was there. It returns { events, replaced }, with
// replaced = how many replaced an existing one.
export function merge_events(existing, incoming) {
  const merged = new Map(existing.map((event) => [event.id, event]));
  const replaced = incoming.filter((event) => merged.has(event.id)).length;
  incoming.forEach((event) => merged.set(event.id, event));
  return { events: [...merged.values()], replaced };
}
