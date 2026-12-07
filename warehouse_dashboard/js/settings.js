// What the page remembers between visits: the values of the sliders, the
// configuration of the yard, the merchandise catalog, the layout of the active
// area by floor, the speed and the mute. It goes in `localStorage` with the
// project name as a prefix (so as not to clash with other projects on the same
// domain) and every read or write goes inside try/catch: in private mode or
// with storage blocked it can fail, and the page carries on the same.

import { SPEED_FACTORS } from "./config.js";

const STORAGE_KEY = "warehouse_dashboard_settings";

// Returns what was saved already validated, or an empty object if there is
// nothing or it is not usable
export function load_settings() {
  try {
    const raw = globalThis.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return {};
    const settings = {};
    if (data.params && typeof data.params === "object") {
      settings.params = data.params;
    }
    if (data.yard && typeof data.yard === "object") settings.yard = data.yard;
    // The catalog and the layout of the active area are checked where they are
    // used (catalog.js and active_layout.js)
    if (data.catalog && typeof data.catalog === "object") {
      settings.catalog = data.catalog;
    }
    if (Array.isArray(data.allocation)) settings.allocation = data.allocation;
    if (SPEED_FACTORS.includes(data.speed)) settings.speed = data.speed;
    if (typeof data.muted === "boolean") settings.muted = data.muted;
    return settings;
  } catch {
    return {};
  }
}

export function save_settings(settings) {
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Without storage the page works the same, it just does not remember
  }
}

export function clear_settings() {
  try {
    globalThis.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Same as above
  }
}
