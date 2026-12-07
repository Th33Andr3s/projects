// The layout of the active area: which product is kept on each floor of the
// multilevel and how much of the floor it takes. Each floor has two racks (A at
// the back and B in front) that count as one continuous run; each product on a
// floor takes a piece of that run proportional to its percentage. A product can
// be on more than one floor. This is data and pure calculation (no Three.js).
//
// The drawing of the active area is representative: a shelf has few visible
// slots and many countable goods. So each run has a fixed number of drawn slots
// (`slots`) and the number of boxes it holds decides how many of them look
// full.

import { FLOOR_COUNT } from "./config.js";
import { catalog_to_json, SKUS } from "./catalog.js";
import { ACTIVE, floor_y } from "./layout.js";

// Height of each shelf above the slab, and what each slot takes along the rack
const SHELF_TOPS = [0.7, 1.45, 2.2];
const COLUMN_PITCH = 0.69;
// How far the picking aisle sits from each rack, on both sides of the floor
// belt
const AISLE_OFFSET = 2.8;
const RACK_LENGTH = ACTIVE.x1 - ACTIVE.x0;

// Splits a list of keys into consecutive blocks among the floors (with 20
// products and 8 floors, four floors take 3 and four take 2), and each floor
// splits its space in equal parts (the rounding remainder goes to the first
// one)
function distribute_keys(keys) {
  const base = Math.floor(keys.length / FLOOR_COUNT);
  const extra = keys.length % FLOOR_COUNT;
  const allocation = [];
  let cursor = 0;
  for (let floor = 0; floor < FLOOR_COUNT; floor += 1) {
    const size = base + (floor < extra ? 1 : 0);
    const floor_keys = keys.slice(cursor, cursor + size);
    cursor += size;
    allocation.push(equal_shares(floor_keys));
  }
  return allocation;
}

// The percentages of a floor in equal parts: integers that add up to 100
export function equal_shares(keys) {
  const share = keys.length > 0 ? Math.floor(100 / keys.length) : 0;
  return keys.map((key, index) => ({
    key,
    percent: share + (index === 0 ? 100 - share * keys.length : 0),
  }));
}

// The factory layout for a catalog: the products, sorted by category, split
// into blocks among the floors
export function default_allocation_json(catalog) {
  const category_order = new Map(
    catalog.categories.map((category, index) => [category.key, index]),
  );
  const keys = catalog.products
    .map((product, index) => ({ product, index }))
    .sort((first, second) =>
      category_order.get(first.product.category) -
        category_order.get(second.product.category) ||
      first.index - second.index
    )
    .map((entry) => entry.product.key);
  return distribute_keys(keys);
}

// The factory layout of the current catalog, with the number of each product
export function default_allocation() {
  const by_key = new Map(SKUS.map((sku) => [sku.key, sku.id]));
  return default_allocation_json(catalog_to_json()).map((entries) =>
    entries.map((entry) => ({
      sku_id: by_key.get(entry.key),
      percent: entry.percent,
    }))
  );
}

// The layout saved in the browser uses the key of each product (not its number,
// which changes when one is deleted). Anything not recognized is discarded; if
// nothing is left, the factory one is used.
export function allocation_to_json(allocation) {
  return allocation.map((entries) =>
    entries.map((entry) => ({
      key: SKUS[entry.sku_id].key,
      percent: entry.percent,
    }))
  );
}

export function allocation_from_json(saved) {
  if (!Array.isArray(saved)) return default_allocation();
  const by_key = new Map(SKUS.map((sku) => [sku.key, sku.id]));
  let assigned = 0;
  const allocation = Array.from({ length: FLOOR_COUNT }, (_, floor) => {
    const seen = new Set();
    const entries = [];
    (Array.isArray(saved[floor]) ? saved[floor] : []).forEach((entry) => {
      const sku_id = entry && by_key.get(entry.key);
      if (
        sku_id === undefined || seen.has(sku_id) ||
        !Number.isInteger(entry.percent) || entry.percent < 1 ||
        entry.percent > 100
      ) return;
      seen.add(sku_id);
      entries.push({ sku_id, percent: entry.percent });
    });
    assigned += entries.length;
    return entries;
  });
  return assigned > 0 ? allocation : default_allocation();
}

// The runs of the active area, one per product and floor. The percentage of a
// floor that does not add up to 100 is shared as it is over the total it has,
// so the floor is always fully used.
export function build_segments(allocation) {
  const segments = [];
  allocation.forEach((entries, floor) => {
    const total = entries.reduce((sum, entry) => sum + entry.percent, 0);
    let cursor = 0;
    entries.forEach((entry) => {
      if (entry.percent <= 0 || total <= 0) return;
      const length = (entry.percent / total) * RACK_LENGTH * 2;
      const columns = Math.max(1, Math.floor(length / COLUMN_PITCH));
      segments.push({
        floor,
        sku_id: entry.sku_id,
        percent: entry.percent,
        start: cursor,
        length,
        columns,
        slots: columns * SHELF_TOPS.length,
      });
      cursor += length;
    });
  });
  return segments;
}

// How many boxes fit in a run: its part of the floor (the capacity of the
// active area divided among the floors), times its percentage
export function segment_capacity(segment, active_capacity) {
  return Math.max(
    1,
    Math.round(((active_capacity / FLOOR_COUNT) * segment.percent) / 100),
  );
}

// How many drawn slots look full with `count` boxes out of `capacity`
export function visible_slots(segment, count, capacity) {
  if (count <= 0) return 0;
  return Math.min(
    segment.slots,
    Math.max(1, Math.ceil((count * segment.slots) / Math.max(capacity, count))),
  );
}

// Where drawn slot number `slot` of a run is: it fills the bottom shelf first,
// from left to right
export function slot_position(segment, slot) {
  const column = slot % segment.columns;
  const shelf = Math.floor(slot / segment.columns) % SHELF_TOPS.length;
  const along = segment.start +
    ((column + 0.5) * segment.length) / segment.columns;
  const rack = along < RACK_LENGTH ? 0 : 1;
  return {
    x: ACTIVE.x0 + (along - rack * RACK_LENGTH),
    y: floor_y(segment.floor) + ACTIVE.slab_thickness + SHELF_TOPS[shelf],
    z: rack === 0 ? ACTIVE.rack_a_z : ACTIVE.rack_b_z,
    // Where the picker stands: the aisle, on the side of the rack that holds
    // the slot
    aisle_z: rack === 0
      ? ACTIVE.belt_z - AISLE_OFFSET
      : ACTIVE.belt_z + AISLE_OFFSET,
  };
}

// The pieces of rack a run takes up, to paint its colored strip: one if it fits
// in one rack, two if it crosses from A to B
export function segment_pieces(segment) {
  const end = segment.start + segment.length;
  const pieces = [];
  if (segment.start < RACK_LENGTH) {
    pieces.push({
      z: ACTIVE.rack_a_z,
      x0: ACTIVE.x0 + segment.start,
      x1: ACTIVE.x0 + Math.min(end, RACK_LENGTH),
    });
  }
  if (end > RACK_LENGTH) {
    pieces.push({
      z: ACTIVE.rack_b_z,
      x0: ACTIVE.x0 + Math.max(segment.start, RACK_LENGTH) - RACK_LENGTH,
      x1: ACTIVE.x0 + end - RACK_LENGTH,
    });
  }
  return pieces;
}
