// The inventory of the distribution center: it starts at zero and each box is
// recorded when a truck drops it on the rail (it comes in) and when it leaves
// on a dispatch truck (it goes out). What there is now is counted from the live
// boxes, grouped by product and by where it is: at receiving, in the reserve,
// in the active area or in an order. It also keeps the count of the money (in
// Colombian pesos): what was bought and what the current stock is worth are
// measured at the purchase price from the supplier, and what was sold at the
// sale price to the customer.

import { CATEGORIES, SKUS, VAT_RATE } from "./catalog.js";

const DAY_SECONDS = 86400;

// Which part of the process a box is in, according to its state. Those still on
// the truck are not inventory yet.
export const LOCATION_BY_STATE = {
  ON_RAIL: "rails",
  ON_DOCK_PALLET: "rails",
  IN_STAGING: "staging",
  ON_PALLET: "receiving",
  IN_TOTE: "receiving",
  IN_RESERVE: "reserve",
  IN_ACTIVE: "active",
  PICKED: "order",
  ON_FLOOR_BELT: "order",
  ON_MAIN_BELT: "order",
  IN_WALL_SLOT: "order",
  IN_ORDER_TOTE: "order",
  PACKING: "order",
  PACKED: "order",
  ON_DISPATCH_BELT: "order",
  IN_DISPATCH_BIN: "order",
  LOADED: "order",
};

export const LOCATIONS = [
  { key: "rails", label: "En muelle" },
  { key: "staging", label: "Bodega de recibo" },
  { key: "receiving", label: "Armando pallets" },
  { key: "reserve", label: "Reserva" },
  { key: "active", label: "Activo" },
  { key: "order", label: "En pedidos" },
];

export class Inventory {
  constructor(sim) {
    this.sim = sim;
    this.received_boxes = Array(SKUS.length).fill(0);
    this.received_units = Array(SKUS.length).fill(0);
    this.shipped_boxes = Array(SKUS.length).fill(0);
    this.shipped_units = Array(SKUS.length).fill(0);
  }

  // A box from the truck enters the inventory
  receive(box) {
    this.received_boxes[box.sku_id] += 1;
    this.received_units[box.sku_id] += box.units;
    if (box.truck && box.truck.entry) {
      box.truck.entry.unloaded_boxes = (box.truck.entry.unloaded_boxes || 0) +
        1;
      box.truck.entry.unloaded_units = (box.truck.entry.unloaded_units || 0) +
        box.units;
    }
  }

  ship(box) {
    this.shipped_boxes[box.sku_id] += 1;
    this.shipped_units[box.sku_id] += box.units;
  }

  // The total merchandise of the distribution center and how it is split: stock
  // warehouse, reserve, active area and the rest (dock, building of pallets and
  // totes, and orders in process), plus what was already shipped, with what
  // fits in each place. The capacities are in boxes (the reserve one does not
  // exceed what its locations give) and are also given in units with the
  // average of units per box.
  summary() {
    const { sim } = this;
    const places = {
      staging: { boxes: 0, units: 0 },
      reserve: { boxes: 0, units: 0 },
      active: { boxes: 0, units: 0 },
      other: { boxes: 0, units: 0 },
    };
    sim.boxes.forEach((box) => {
      const location = LOCATION_BY_STATE[box.machine.state];
      if (!location) return;
      const place = places[
        location === "staging" || location === "reserve" ||
          location === "active"
          ? location
          : "other"
      ];
      place.boxes += 1;
      place.units += box.units;
    });
    const average_units =
      SKUS.reduce((sum, sku) => sum + sku.units_per_box, 0) / SKUS.length;
    const capacity = {
      staging: sim.config.get("staging_capacity"),
      reserve: Math.min(
        sim.config.get("reserve_capacity"),
        sim.storage.positions.length * sim.config.get("pallet_size"),
      ),
      active: sim.config.get("active_capacity"),
    };
    const total = { boxes: 0, units: 0 };
    Object.values(places).forEach((place) => {
      total.boxes += place.boxes;
      total.units += place.units;
    });
    return {
      total,
      ...places,
      shipped: {
        boxes: this.shipped_boxes.reduce((sum, value) => sum + value, 0),
        units: this.shipped_units.reduce((sum, value) => sum + value, 0),
      },
      capacity: Object.fromEntries(
        Object.entries(capacity).map((
          [key, boxes],
        ) => [key, { boxes, units: Math.round(boxes * average_units) }]),
      ),
    };
  }

  // How many simulated days have passed (the clock starts at 0); with less than
  // an hour nothing can be averaged yet
  elapsed_days() {
    const days = this.sim.now / DAY_SECONDS;
    return days >= 1 / 24 ? days : null;
  }

  // The average of sales per day of what has been shipped so far: boxes, units
  // and pesos at sale price (null if it is too early)
  average_daily_sales() {
    const days = this.elapsed_days();
    if (days === null) return null;
    const boxes = this.shipped_boxes.reduce((sum, value) => sum + value, 0);
    const units = this.shipped_units.reduce((sum, value) => sum + value, 0);
    const value = SKUS.reduce(
      (sum, sku) => sum + this.shipped_units[sku.id] * sku.price,
      0,
    );
    return {
      days,
      boxes: boxes / days,
      units: units / days,
      value: value / days,
    };
  }

  // The economy of the distribution center: what was spent on purchases (each
  // box that comes in, at purchase price), what the merchandise on hand is
  // worth today (at purchase price, by place), what was sold (each box that
  // leaves, at the retail sale price, with VAT), the VAT of those sales, the
  // cost of what was sold and the gross profit (sales without VAT minus cost).
  // It is given in total, by product and by category. It always holds:
  // purchased = what is on hand + cost of what was sold.
  economy() {
    const places = { staging: 0, reserve: 0, active: 0, other: 0 };
    const stock_units = Array(SKUS.length).fill(0);
    this.sim.boxes.forEach((box) => {
      const location = LOCATION_BY_STATE[box.machine.state];
      if (!location) return;
      const value = box.units * SKUS[box.sku_id].cost;
      places[
        location === "staging" || location === "reserve" ||
          location === "active"
          ? location
          : "other"
      ] += value;
      stock_units[box.sku_id] += box.units;
    });
    const by_sku = SKUS.map((sku) => {
      const purchased = this.received_units[sku.id] * sku.cost;
      const sold = this.shipped_units[sku.id] * sku.price;
      const net = sold / (1 + VAT_RATE);
      const cogs = this.shipped_units[sku.id] * sku.cost;
      return {
        sku_id: sku.id,
        cost: sku.cost,
        price: sku.price,
        received_units: this.received_units[sku.id],
        stock_units: stock_units[sku.id],
        shipped_units: this.shipped_units[sku.id],
        purchased,
        inventory: stock_units[sku.id] * sku.cost,
        sold,
        net,
        cogs,
        profit: net - cogs,
      };
    });
    const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
    const by_category = CATEGORIES.map((_category, index) => {
      const rows = by_sku.filter((row) =>
        SKUS[row.sku_id].category_index === index
      );
      return {
        category_index: index,
        received_units: sum(rows, "received_units"),
        stock_units: sum(rows, "stock_units"),
        shipped_units: sum(rows, "shipped_units"),
        purchased: sum(rows, "purchased"),
        inventory: sum(rows, "inventory"),
        sold: sum(rows, "sold"),
        net: sum(rows, "net"),
        cogs: sum(rows, "cogs"),
        profit: sum(rows, "profit"),
      };
    });
    const sold = sum(by_sku, "sold");
    const net = sum(by_sku, "net");
    const cogs = sum(by_sku, "cogs");
    const days = this.elapsed_days();
    return {
      purchased: sum(by_sku, "purchased"),
      purchased_units: sum(by_sku, "received_units"),
      inventory: Object.values(places).reduce(
        (total, value) => total + value,
        0,
      ),
      inventory_units: sum(by_sku, "stock_units"),
      places,
      sold,
      vat: sold - net,
      net,
      sold_units: sum(by_sku, "shipped_units"),
      cogs,
      profit: net - cogs,
      margin: net > 0 ? (net - cogs) / net : null,
      sold_per_day: days === null ? null : sold / days,
      days,
      by_sku,
      by_category,
    };
  }

  // What there is now, by product, by category and in total
  snapshot() {
    const by_sku = SKUS.map((sku) => {
      const entry = {
        sku_id: sku.id,
        boxes: 0,
        units: 0,
        received_units: this.received_units[sku.id],
        shipped_units: this.shipped_units[sku.id],
      };
      LOCATIONS.forEach((location) => {
        entry[location.key] = 0;
      });
      return entry;
    });
    this.sim.boxes.forEach((box) => {
      const location = LOCATION_BY_STATE[box.machine.state];
      if (!location) return;
      const entry = by_sku[box.sku_id];
      entry.boxes += 1;
      entry.units += box.units;
      entry[location] += 1;
    });
    const by_category = CATEGORIES.map((_category, index) => {
      const rows = by_sku.filter((entry) =>
        SKUS[entry.sku_id].category_index === index
      );
      return {
        category_index: index,
        boxes: rows.reduce((sum, entry) => sum + entry.boxes, 0),
        units: rows.reduce((sum, entry) => sum + entry.units, 0),
        received_units: rows.reduce(
          (sum, entry) => sum + entry.received_units,
          0,
        ),
        shipped_units: rows.reduce(
          (sum, entry) => sum + entry.shipped_units,
          0,
        ),
      };
    });
    return {
      by_sku,
      by_category,
      boxes: by_category.reduce((sum, entry) => sum + entry.boxes, 0),
      units: by_category.reduce((sum, entry) => sum + entry.units, 0),
      received_units: by_category.reduce(
        (sum, entry) => sum + entry.received_units,
        0,
      ),
      shipped_units: by_category.reduce(
        (sum, entry) => sum + entry.shipped_units,
        0,
      ),
    };
  }
}
