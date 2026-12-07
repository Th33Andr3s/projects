// The cutoff hours of the dispatches. They are hours of the day (in minutes
// since midnight) that repeat every day. The simulation time counts in seconds
// from SIM_START_HOUR of the first day, so midnight of day 1 is a negative
// value. Pure functions: they do not touch the simulation or the page.

import { SIM_START_HOUR } from "./config.js";

export const DAY_SECONDS = 86400;
// An order that falls LESS than this margin before a cutoff (or exactly at it)
// no longer leaves in that cutoff, but in the next one
export const CUTOFF_MARGIN_SECONDS = 3600;
export const MAX_CUTOFFS = 24;
// 03:00, 09:00, 12:00, 18:00 and 20:00
export const DEFAULT_CUTOFFS = [180, 540, 720, 1080, 1200];

// The simulation second at which each day starts (at midnight): day 1 starts
// before the clock starts
const MIDNIGHT_OFFSET = -SIM_START_HOUR * 3600;

// The simulation day (1 is the first) a moment belongs to, and the second at
// which that day starts (at midnight)
export function day_index(time) {
  return Math.floor((time - MIDNIGHT_OFFSET) / DAY_SECONDS) + 1;
}

export function day_start_time(day) {
  return MIDNIGHT_OFFSET + (day - 1) * DAY_SECONDS;
}

// A valid list of cutoff hours: integers from 0 to 1439, without repeats and in
// ascending order; if none is left, the factory one
export function normalize_cutoffs(values) {
  const list = Array.isArray(values) ? values : [];
  const valid = [
    ...new Set(
      list.map((value) => Math.round(Number(value))).filter((value) =>
        Number.isFinite(value) && value >= 0 && value < 1440
      ),
    ),
  ].sort((first, second) => first - second);
  return valid.length > 0 ? valid.slice(0, MAX_CUTOFFS) : [...DEFAULT_CUTOFFS];
}

// The first cutoff (as a simulation second) that is MORE than `margin` seconds
// after `time`. With margin 0 it is the first cutoff after that moment.
export function next_cutoff_after(time, cutoffs, margin = 0) {
  const first_day = Math.floor((time - MIDNIGHT_OFFSET) / DAY_SECONDS) - 1;
  for (let day = first_day; day < first_day + 4; day += 1) {
    for (const minutes of cutoffs) {
      const at = MIDNIGHT_OFFSET + day * DAY_SECONDS + minutes * 60;
      if (at - time > margin) return at;
    }
  }
  throw new Error("No se encontró el siguiente corte");
}

// The cutoff that an order falling at `time` gets: the first one that is more
// than 60 minutes away
export function assigned_cutoff(time, cutoffs) {
  return next_cutoff_after(time, cutoffs, CUTOFF_MARGIN_SECONDS);
}

// "HH:MM" of a cutoff hour given in minutes of the day
export function format_cutoff(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${
    String(minutes % 60).padStart(2, "0")
  }`;
}

// From "HH:MM" to minutes of the day, or null if it is not a valid hour
export function parse_cutoff(text) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(text).trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return Number(match[1]) < 24 && Number(match[2]) < 60 ? minutes : null;
}
