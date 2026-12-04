// Tests of the tables and formulas in js/materials.js.
//
// Every expected value was calculated apart from the code under test, on
// 2026-12-04, with exact fractions (Python, outside the repository), from the
// formulas and tables of docs/03-arquitectura.md section 1. Decimals are
// compared with a relative tolerance, never exactly.
import { assert_close, assert_equal, test } from "./test_runner.js";
import {
  calculate_concrete,
  calculate_floor,
  calculate_paint,
  calculate_plaster,
  calculate_wall,
  CONCRETE_MIXES,
  FLOOR_LAYOUT_WASTE_PERCENT,
  FLOOR_TILES,
  GLUE_BAG_KG,
  PAINT_BUCKET_GALLONS,
  WALL_PIECES,
} from "../js/materials.js";

// Far below the smallest difference a wrong table value would make.
const RELATIVE_TOLERANCE = 1e-12;

function assert_relative(actual, expected, message = "") {
  assert_close(
    actual,
    expected,
    Math.abs(expected) * RELATIVE_TOLERANCE,
    message,
  );
}

// ---------------------------------------------------------------------------
// Wall
// ---------------------------------------------------------------------------

test("muro de 5 × 2,4 m de ladrillo tolete con 5 % de desperdicio", () => {
  const wall = calculate_wall(5, 2.4, 0, "common_brick", 5);
  assert_relative(wall.net_area_m2, 12);
  assert_relative(wall.pieces, 594.3396226415094);
  assert_relative(wall.mortar_m3, 0.3530377358490566);
  assert_relative(wall.cement_bags, 2.824301886792453);
  assert_relative(wall.sand_m3, 0.3883415094339623);
});

// Pieces and mortar per square meter, with one wall of 1 m² and no waste.
// Expected: 10000 / ((length + 1,5) x (height + 1,5)) pieces, and
// thickness x (1 - pieces x length x height / 10000) cubic meters of mortar.
const WALL_TABLE = {
  common_brick: [47.16981132075472, 0.0280188679245283],
  clay_block_4: [14.765596160944998, 0.011406423034330012],
  clay_block_5: [11.830819284235433, 0.012244897959183673],
  concrete_block_10: [11.207621182404035, 0.010339030540767721],
  concrete_block_15: [11.207621182404035, 0.015508545811151584],
};

test("piezas y mortero por m² de cada pieza", () => {
  assert_equal(
    Object.keys(WALL_PIECES).sort().join(),
    Object.keys(WALL_TABLE).sort().join(),
    "the pieces of the table",
  );
  for (const [key, [pieces, mortar]] of Object.entries(WALL_TABLE)) {
    const wall = calculate_wall(1, 1, 0, key, 0);
    assert_relative(wall.pieces, pieces, `${key}: pieces per m²`);
    assert_relative(wall.mortar_m3, mortar, `${key}: mortar per m²`);
  }
});

test("las cifras redondeadas de la tabla de la arquitectura", () => {
  // Table of docs/03-arquitectura.md section 1.1.
  const printed = {
    common_brick: ["47.2", "0.028"],
    clay_block_4: ["14.8", "0.011"],
    clay_block_5: ["11.8", "0.012"],
    concrete_block_10: ["11.2", "0.010"],
    concrete_block_15: ["11.2", "0.016"],
  };
  for (const [key, [pieces, mortar]] of Object.entries(printed)) {
    const wall = calculate_wall(1, 1, 0, key, 0);
    assert_equal(wall.pieces.toFixed(1), pieces, key);
    assert_equal(wall.mortar_m3.toFixed(3), mortar, key);
  }
});

test("los vanos restan del área del muro", () => {
  const wall = calculate_wall(5, 2.4, 2, "common_brick", 5);
  assert_relative(wall.net_area_m2, 10);
  assert_relative(wall.pieces, 495.2830188679245);
  assert_relative(wall.mortar_m3, 0.2941981132075472);
  assert_relative(wall.cement_bags, 2.3535849056603775);
  assert_relative(wall.sand_m3, 0.3236179245283019);
});

test("muro con desperdicio 0: la cantidad justa", () => {
  const wall = calculate_wall(5, 2.4, 2, "common_brick", 0);
  assert_relative(wall.pieces, 471.6981132075472);
  assert_relative(wall.mortar_m3, 0.280188679245283);
  assert_relative(wall.cement_bags, 2.241509433962264);
  assert_relative(wall.sand_m3, 0.3082075471698113);
});

// ---------------------------------------------------------------------------
// Concrete
// ---------------------------------------------------------------------------

test("columna de 0,3 × 0,3 × 3 m, 4 piezas, 1:2:3 con 5 % de desperdicio", () => {
  const concrete = calculate_concrete(0.3, 0.3, 3, 4, "mix_1_2_3", 5);
  assert_relative(concrete.volume_m3, 1.134);
  assert_relative(concrete.cement_bags, 9.639);
  assert_relative(concrete.sand_m3, 0.6237);
  assert_relative(concrete.gravel_m3, 0.9072);
  assert_relative(concrete.water_liters, 215.46);
});

test("las tres dosificaciones de concreto, por metro cúbico", () => {
  // Table of docs/03-arquitectura.md section 1.3: cement bags, sand, gravel
  // and water per cubic meter.
  const table = {
    mix_1_2_3: [8.5, 0.55, 0.8, 190],
    mix_1_2_4: [7, 0.55, 0.9, 180],
    mix_1_3_5: [5, 0.6, 0.95, 170],
  };
  assert_equal(
    Object.keys(CONCRETE_MIXES).sort().join(),
    Object.keys(table).sort().join(),
    "the mixes of the table",
  );
  for (const [key, [cement, sand, gravel, water]] of Object.entries(table)) {
    const concrete = calculate_concrete(1, 1, 1, 1, key, 0);
    assert_equal(concrete.volume_m3, 1, key);
    assert_relative(concrete.cement_bags, cement, `${key}: cement`);
    assert_relative(concrete.sand_m3, sand, `${key}: sand`);
    assert_relative(concrete.gravel_m3, gravel, `${key}: gravel`);
    assert_relative(concrete.water_liters, water, `${key}: water`);
  }
});

test("concreto con desperdicio 0: largo × ancho × alto × cantidad", () => {
  const concrete = calculate_concrete(2, 3, 0.5, 4, "mix_1_2_4", 0);
  assert_relative(concrete.volume_m3, 12);
  assert_relative(concrete.cement_bags, 84);
});

// ---------------------------------------------------------------------------
// Plaster and paint
// ---------------------------------------------------------------------------

test("pañete de 40 m² a 1,5 cm con 10 % de desperdicio", () => {
  const plaster = calculate_plaster(40, 1.5, 10);
  assert_relative(plaster.volume_m3, 0.66);
  assert_relative(plaster.cement_bags, 5.28);
  assert_relative(plaster.sand_m3, 0.726);
});

test("pintura de 40 m², 2 manos, 35 m² por galón, 10 % de desperdicio", () => {
  assert_relative(calculate_paint(40, 2, 35, 10).gallons, 2.5142857142857142);
});

test("un cuñete son 5 galones", () => {
  assert_equal(PAINT_BUCKET_GALLONS, 5);
});

// ---------------------------------------------------------------------------
// Floor
// ---------------------------------------------------------------------------

test("piso de 20 m², baldosa 33 × 33, 8 mm, junta 3 mm, 1,5 m² por caja, 10 %", () => {
  const floor = calculate_floor(20, 33, 33, 8, 3, 1.5, 10);
  assert_relative(floor.pieces, 202.02020202020202);
  assert_relative(floor.boxes, 14.666666666666666);
  assert_relative(floor.glue_bags, 4.4);
  assert_relative(floor.grout_kg, 5.12);
});

test("boquilla de una baldosa rectangular: los dos lados cuentan", () => {
  // 20 x 60 cm: (200 + 600) / (200 x 600) x 10 x 5 x 1,6 = 0,5333 kg per m²;
  // 10 m² with 20 % waste is 12 m².
  const floor = calculate_floor(10, 20, 60, 10, 5, 2, 20);
  assert_relative(floor.grout_kg, 6.4);
  assert_relative(floor.pieces, 100);
  assert_relative(floor.boxes, 6);
});

test("pegante: 5 kg por m² hasta 33 cm de lado y 6 kg por m² para más grandes", () => {
  // 25 m² with no waste in 25 kg bags: the bags are the kilos per square meter.
  assert_relative(calculate_floor(25, 33, 33, 8, 3, 1.5, 0).glue_bags, 5);
  assert_relative(calculate_floor(25, 30, 30, 8, 3, 1.5, 0).glue_bags, 5);
  assert_relative(calculate_floor(25, 45, 45, 8, 3, 1.5, 0).glue_bags, 6);
  assert_relative(calculate_floor(25, 60, 60, 8, 3, 1.5, 0).glue_bags, 6);
  // The longest side decides: a 20 x 60 tile is a large one.
  assert_relative(calculate_floor(25, 20, 60, 8, 3, 1.5, 0).glue_bags, 6);
  assert_equal(GLUE_BAG_KG, 25);
});

test("baldosas y desperdicio sugerido por la forma de instalar", () => {
  assert_equal(FLOOR_TILES.tile_33_33.width_cm, 33);
  assert_equal(FLOOR_TILES.tile_33_33.length_cm, 33);
  assert_equal(FLOOR_TILES.tile_20_60.width_cm, 20);
  assert_equal(FLOOR_TILES.tile_20_60.length_cm, 60);
  assert_equal(FLOOR_LAYOUT_WASTE_PERCENT.straight, 10);
  assert_equal(FLOOR_LAYOUT_WASTE_PERCENT.diagonal, 15);
});
