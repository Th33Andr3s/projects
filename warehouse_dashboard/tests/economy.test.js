// Tests of the economy in js/inventory.js: what was bought, what the stock is
// worth, what was sold (with VAT) and the gross profit.
//
// Where the expected values come from: a scenario with chosen boxes and the
// factory prices, worked out by hand and checked with another tool (Python),
// outside the repository. SKU 1 (the doll, 12 units per box, cost 31,709 and
// price 62,890 per unit) and SKU 20 (the charger, 50 units per box, cost
// 58,765 and price 99,900):
//
//   bought     120 * 31,709 + 150 * 58,765             = 12,619,830
//   in stock    72 * 31,709 + 100 * 58,765             =  8,159,548
//   cost sold   48 * 31,709 +  50 * 58,765             =  4,460,282
//   sold (VAT)  48 * 62,890 +  50 * 99,900             =  8,013,720
//   without VAT 8,013,720 / 1.19                       =  6,734,218.487...
//   VAT         8,013,720 - 6,734,218.487...           =  1,279,501.512...
//   profit      6,734,218.487... - 4,460,282           =  2,273,936.487...
//
// and 12,619,830 = 8,159,548 + 4,460,282: bought = stock + cost of what was sold.
//
// The boxes are made with `new_box` and their state is set by hand to "in the
// active" or "in the truck" (not stock yet) so the numbers are the ones above.
// A second test checks the same identity on a real run.

import { SKUS, VAT_RATE } from "../js/catalog.js";
import {
  check_invariants,
  make_sim,
  run_seconds,
  stock_up,
} from "./sim_harness.js";
import { assert_close, assert_equal, test } from "./test_runner.js";

const DOLL = 0;
const CHARGER = 19;

function built_scenario() {
  const { sim } = make_sim({ seed: 1 });
  const plan = [
    // [sku, boxes received, boxes in stock, boxes shipped]
    [DOLL, 10, 6, 4],
    [CHARGER, 3, 2, 1],
  ];
  for (const [sku, received, in_stock, shipped] of plan) {
    for (let index = 0; index < received; index += 1) {
      const box = sim.new_box(sku, 0);
      sim.inventory.receive(box);
      if (index < in_stock) box.machine.state = "IN_ACTIVE";
      else if (index < in_stock + shipped) sim.inventory.ship(box);
    }
  }
  return sim;
}

test("los precios de fábrica de los dos productos del escenario son los esperados", () => {
  built_scenario();
  assert_equal(SKUS[DOLL].cost, 31709);
  assert_equal(SKUS[DOLL].price, 62890);
  assert_equal(SKUS[DOLL].units_per_box, 12);
  assert_equal(SKUS[CHARGER].cost, 58765);
  assert_equal(SKUS[CHARGER].price, 99900);
  assert_equal(SKUS[CHARGER].units_per_box, 50);
  assert_equal(VAT_RATE, 0.19);
});

test("comprado, inventario y costo de lo vendido, con las cuentas a mano", () => {
  const economy = built_scenario().inventory.economy();
  assert_equal(economy.purchased, 12619830);
  assert_equal(economy.inventory, 8159548);
  assert_equal(economy.cogs, 4460282);
  assert_equal(economy.purchased_units, 270);
  assert_equal(economy.inventory_units, 172);
  assert_equal(economy.sold_units, 98);
});

test("comprado = inventario + costo de lo vendido", () => {
  const economy = built_scenario().inventory.economy();
  assert_equal(economy.purchased, economy.inventory + economy.cogs);
});

test("la venta lleva el IVA del 19 %: sin IVA, IVA y utilidad bruta", () => {
  const economy = built_scenario().inventory.economy();
  assert_equal(economy.sold, 8013720);
  assert_close(economy.net, 6734218.487394959, 1e-4);
  assert_close(economy.vat, 1279501.5126050413, 1e-4);
  assert_close(economy.profit, 2273936.4873949587, 1e-4);
  assert_close(economy.margin, 0.3376689502503208, 1e-12);
  assert_close(economy.net + economy.vat, economy.sold, 1e-6);
});

test("el costo de lo vendido usa el precio de compra, no el de venta", () => {
  const economy = built_scenario().inventory.economy();
  // At the sale price it would be 8,013,720.
  assert_equal(economy.cogs, 4460282);
  const doll = economy.by_sku[DOLL];
  assert_equal(doll.cogs, 48 * 31709);
  assert_equal(doll.sold, 48 * 62890);
  assert_close(doll.net, 2536739.4957983196, 1e-4);
  assert_close(doll.profit, 1014707.4957983196, 1e-4);
});

test("por producto y por categoría suman el total", () => {
  const economy = built_scenario().inventory.economy();
  const charger = economy.by_sku[CHARGER];
  assert_equal(charger.purchased, 150 * 58765);
  assert_equal(charger.inventory, 100 * 58765);
  assert_equal(charger.sold, 50 * 99900);
  assert_close(charger.profit, 1259228.9915966392, 1e-4);
  // SKU 1 is in the first category (Juguetes) and SKU 20 in the fifth
  // (Tecnología).
  assert_equal(economy.by_category[0].purchased, 120 * 31709);
  assert_equal(economy.by_category[4].purchased, 150 * 58765);
  for (
    const key of ["purchased", "inventory", "sold", "cogs", "net", "profit"]
  ) {
    const by_category = economy.by_category.reduce(
      (sum, row) => sum + row[key],
      0,
    );
    assert_close(by_category, economy[key], 1e-4, key);
  }
});

test("el inventario por lugar suma el valor del inventario", () => {
  const economy = built_scenario().inventory.economy();
  // Both kinds of boxes were put "in the active".
  assert_equal(economy.places.active, 8159548);
  assert_equal(
    economy.places.staging + economy.places.reserve + economy.places.other,
    0,
  );
});

test("sin ventas no hay margen, y el promedio por día espera una hora simulada", () => {
  const { sim } = make_sim({ seed: 1 });
  assert_equal(sim.inventory.economy().margin, null);
  assert_equal(sim.inventory.economy().sold_per_day, null);
  assert_equal(sim.inventory.average_daily_sales(), null);
  sim.now = 3599;
  assert_equal(sim.inventory.average_daily_sales(), null);
  sim.now = 3600;
  assert_equal(sim.inventory.average_daily_sales().days, 1 / 24);
});

test("el promedio de ventas por día divide lo enviado entre los días simulados", () => {
  const sim = built_scenario();
  // One full simulated day: the daily averages are the totals.
  sim.now = 86400;
  const average = sim.inventory.average_daily_sales();
  assert_equal(average.days, 1);
  assert_equal(average.boxes, 5);
  assert_equal(average.units, 98);
  assert_equal(average.value, 8013720);
  assert_equal(sim.inventory.economy().sold_per_day, 8013720);
  // Two days: half.
  sim.now = 172800;
  assert_equal(sim.inventory.average_daily_sales().value, 4006860);
});

test("el resumen cuenta lo que hay por lugar y lo enviado", () => {
  const summary = built_scenario().inventory.summary();
  assert_equal(summary.active.boxes, 8);
  assert_equal(summary.active.units, 172);
  assert_equal(summary.total.boxes, 8);
  assert_equal(summary.shipped.boxes, 5);
  assert_equal(summary.shipped.units, 98);
  assert_equal(summary.capacity.staging.boxes, 100000);
  assert_equal(summary.capacity.active.boxes, 25000);
});

test("en una corrida real, comprado = inventario + costo de lo vendido a cada media hora", () => {
  const { sim } = make_sim({ seed: 7 });
  let checks = 0;
  const check_economy = (current) => {
    check_invariants(current);
    if (current.steps % 7200 !== 0) return;
    const economy = current.inventory.economy();
    checks += 1;
    assert_close(
      economy.purchased,
      economy.inventory + economy.cogs,
      1e-6,
      `t=${current.now}: comprado = inventario + costo de lo vendido`,
    );
    assert_close(economy.net + economy.vat, economy.sold, 1e-6);
  };
  stock_up(sim, 6, 1800, { on_minute: check_economy });
  sim.set_ecommerce(true);
  run_seconds(sim, 3 * 3600, { on_minute: check_economy });
  // Three and a half hours, one check every half hour. The 09:00 cut-off,
  // the first one that sells, falls inside.
  assert_equal(checks >= 7, true);
  // The run really sold something, so the identity was not checked on zeros.
  assert_equal(sim.inventory.economy().sold_units > 0, true);
  assert_equal(sim.inventory.economy().cogs > 0, true);
});

test("el precio de venta de todo producto de fábrica supera al de compra, incluso sin IVA", () => {
  built_scenario();
  for (const sku of SKUS) {
    assert_equal(sku.price > sku.cost, true, sku.key);
    assert_equal(sku.price / (1 + VAT_RATE) > sku.cost, true, sku.key);
  }
});
