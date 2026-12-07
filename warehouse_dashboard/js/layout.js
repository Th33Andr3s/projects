// The table of the warehouse: where each zone, dock, rack, floor, belt, wall,
// station and door is. All the measurements are here, in meters, and not spread
// around the code. They are pure numbers (no Three.js), so they can be tested
// directly.
//
// Coordinate system: x grows to the right (the flow goes from left to right), z
// grows "forward" (toward the viewer) and y upward. The origin is at the center
// of the route.
//
// The receiving docks are always 10. The quantities the person changes with
// sliders (doors, walls, slots, stations) go into `build_layout` and the design
// fits them in; the rest is fixed.

import { DOCK_COUNT, FLOOR_COUNT, PARAMETERS } from "./config.js";
import { SKUS } from "./catalog.js";
import { make_path } from "./path_tools.js";
import { Rng } from "./rng.js";

// ---- Terrain, site and building ----
// The terrain is huge (the roads leave the screen on any device); SITE is what
// is framed at the start and where the camera moves: the site with its
// perimeter road, and the customers to the north.
export const WORLD = { half_size: 900 };
export const SITE = { x0: -145, x1: 129, z0: -80, z1: 58 };
// The site is a closed rectangle with wire fences; it can only be entered
// through the two gatehouses with a barrier
export const COMPOUND = { x0: -126, x1: 110, z0: -40, z1: 40 };
export const BUILDING = { x0: -53, x1: 78, z0: -30, z1: 30 };
// The walls of the building are low (model cutaway) so that they never hide
// what is inside, however the camera turns
export const BUILDING_WALL_HEIGHT = 1.4;
// The height at which the belts run above the floor of each level
export const BELT_HEIGHT = 0.9;

// ---- Roads ----
// The perimeter road surrounds the fence at RING_OFFSET meters; four roads
// leave from it to the edge of the world. The receiving trucks arrive and leave
// by the west one; the dispatch ones, by the east one. Traffic drives on the
// right.
export const ROAD_WIDTH = 10;
export const RING_OFFSET = 14;
export const ROAD_END = 420;
export const ROAD_NORTH_SOUTH_X = -60;
// Where the trucks arrive and leave, along x, when they are not at a gatehouse
export const ROAD_SPAWN_X = 400;

// Each gatehouse: the barrier is at `x` and each lane has the point where the
// truck stops before the barrier
export const GATES = {
  west: {
    id: "west",
    label: "Entrada de camiones",
    x: COMPOUND.x0,
    in_lane_z: 3.5,
    out_lane_z: -3.5,
    in_stop_x: COMPOUND.x0 - 7,
    out_stop_x: COMPOUND.x0 + 7,
  },
  east: {
    id: "east",
    label: "Acceso de despacho",
    x: COMPOUND.x1,
    in_lane_z: -3.5,
    out_lane_z: 3.5,
    in_stop_x: COMPOUND.x1 + 7,
    out_stop_x: COMPOUND.x1 - 7,
  },
};

// ---- Zones with a sign ----
// kind: indoor (under a roof), yard (asphalt yard), gate (gatehouse) or
// customers (outside, off the site). sign: where the sign post is (x, z) and at
// what height (y) the label floats. priority: if two labels overlap on the
// screen, the one with the higher priority stays where it is and the other is
// moved up.
export const ZONES = [
  {
    id: "gate_west",
    label: "Entrada de camiones",
    kind: "gate",
    priority: 3,
    x0: -138,
    x1: -118,
    z0: -8,
    z1: 8,
    sign: { x: -131, z: -9, y: 7 },
  },
  {
    id: "parking",
    label: "Parqueadero de camiones",
    kind: "yard",
    priority: 8,
    x0: -124,
    x1: -86,
    z0: -24,
    z1: 24,
    sign: { x: -105, z: 25, y: 7 },
  },
  {
    id: "yard",
    label: "Patio de recibo y muelles",
    kind: "yard",
    priority: 9,
    x0: -86,
    x1: -53,
    z0: -38,
    z1: 38,
    sign: { x: -70, z: -36, y: 8 },
  },
  {
    id: "receiving",
    label: "Recibo (rieles)",
    kind: "indoor",
    priority: 9,
    x0: -53,
    x1: -39,
    z0: -30,
    z1: 25,
    sign: { x: -46, z: 0, y: 5 },
  },
  {
    id: "reserve",
    label: "Racks de reserva",
    kind: "indoor",
    priority: 11,
    x0: -39,
    x1: -13,
    z0: -30,
    z1: 4,
    sign: { x: -26, z: -23, y: 18 },
  },
  {
    id: "active",
    label: "Multinivel activo",
    kind: "indoor",
    priority: 12,
    x0: -9,
    x1: 19,
    z0: -23,
    z1: -9,
    sign: { x: 5, z: -25, y: 29 },
  },
  {
    id: "staging",
    label: "Bodega de recibo (stock)",
    kind: "indoor",
    priority: 10,
    x0: -38,
    x1: -4,
    z0: 8,
    z1: 24.5,
    sign: { x: -21, z: 9, y: 7 },
  },
  {
    id: "workshop",
    label: "Taller de montacargas",
    kind: "indoor",
    priority: 3,
    x0: -52,
    x1: -3,
    z0: 26,
    z1: 29.8,
    sign: { x: -27.5, z: 27.9, y: 4 },
  },
  {
    id: "walls",
    label: "Muros de consolidación",
    kind: "indoor",
    priority: 10,
    x0: 24,
    x1: 40,
    z0: -30,
    z1: 30,
    sign: { x: 38, z: -26, y: 11 },
  },
  {
    id: "packing",
    label: "Empaque",
    kind: "indoor",
    priority: 7,
    x0: 40,
    x1: 56,
    z0: -30,
    z1: 30,
    sign: { x: 53, z: -26, y: 5 },
  },
  {
    id: "dispatch",
    label: "Despacho y puertas",
    kind: "indoor",
    priority: 6,
    x0: 56,
    x1: 78,
    z0: -30,
    z1: 30,
    sign: { x: 66, z: -26, y: 10 },
  },
  {
    id: "exit_yard",
    label: "Patio de salida",
    kind: "yard",
    priority: 5,
    x0: 78,
    x1: 108,
    z0: -38,
    z1: 38,
    sign: { x: 92, z: 30, y: 6 },
  },
  {
    id: "gate_east",
    label: "Acceso de despacho",
    kind: "gate",
    priority: 2,
    x0: 100,
    x1: 120,
    z0: -8,
    z1: 8,
    sign: { x: 114, z: 9, y: 7 },
  },
  {
    id: "customers",
    label: "Clientes / e-commerce",
    kind: "customers",
    priority: 4,
    x0: 0,
    x1: 48,
    z0: -76,
    z1: -62,
    sign: { x: 24, z: -69, y: 7 },
  },
];

// ---- Receiving warehouse (stock) ----
// A big room south of the racks, next to the dock rails. All the merchandise
// that comes down from the trucks arrives here on unloading pallets (the
// dock-to-stock forklifts) and from here the pallets that the stock-to-reserve
// forklifts take to the reserve racks are built. One pile per product: one row
// per category and one column per product. North of the piles there is a
// building strip with the pallet spots.
export const STAGING = {
  x0: -38,
  x1: -4,
  z0: 8,
  z1: 24.5,
  columns: 4,
  rows: 5,
  pitch_x: 8.2,
  pitch_z: 2.4,
  pile_width: 3.4,
  pile_depth: 2.2,
  first_x: -33.4,
  first_z: 13.2,
};

// The grid of piles according to how many products there are: with 20 or fewer,
// the usual big piles; with more, they shrink so that up to the 60 products the
// catalog admits fit in the same room
export function staging_grid(count = SKUS.length) {
  if (count <= 20) return STAGING;
  if (count <= 40) {
    return { ...STAGING, columns: 8, rows: 5, pitch_x: 3.8, pile_width: 3.0 };
  }
  return {
    ...STAGING,
    columns: 10,
    rows: 6,
    pitch_x: 3.0,
    pitch_z: 1.9,
    pile_width: 2.5,
    pile_depth: 1.6,
  };
}

export function staging_slot(sku_id, count = SKUS.length) {
  const grid = staging_grid(count);
  const row = sku_id % grid.rows;
  const column = Math.floor(sku_id / grid.rows);
  return {
    x: grid.first_x + column * grid.pitch_x,
    z: grid.first_z + row * grid.pitch_z,
  };
}
// The building strip (north of the warehouse): ten pallet spots, in a single
// row
export const ARMADO_Z = 9.4;
export const PALLET_SPOTS = Array.from(
  { length: 10 },
  (_, index) => ({ x: -36.6 + index * 2.1, z: ARMADO_Z }),
);
// The platforms where the dock-to-stock forklifts unload, on the west wall of
// the warehouse
export const UNLOAD_BAYS = [13.2, 15.6, 18, 20.4, 22.8].map((z) => ({
  x: -36.8,
  z,
}));

// ---- Dispatch piles by destination ----
// The packed parcels wait for their cutoff in one pile per destination city, in
// the dispatch zone between the belt and the doors: three columns by nine rows,
// with the cities in the order of the catalog (by region).
export const DISPATCH_BINS = {
  columns: 3,
  rows: 9,
  first_x: 62.5,
  pitch_x: 5,
  first_z: -24,
  pitch_z: 6,
  size: 3.6,
};
export function dispatch_bin_slot(index) {
  const column = Math.floor(index / DISPATCH_BINS.rows);
  const row = index % DISPATCH_BINS.rows;
  return {
    x: DISPATCH_BINS.first_x + column * DISPATCH_BINS.pitch_x,
    z: DISPATCH_BINS.first_z + row * DISPATCH_BINS.pitch_z,
  };
}

// ---- Reserve (pallet racks) ----
export const RESERVE = {
  x0: -38.5,
  bay_width: 1.95,
  bays_per_row: 13,
  // Each row is a double rack (two faces back to back); the row is identified
  // by its center in z
  row_z: [-26, -20, -14, -8],
  sides: 2,
  side_offset: 0.65,
  rack_depth: 1.1,
  levels: 10,
  level_height: 1.5,
  // Height of the first beam; the pallet rests on top of it
  first_level_y: 0.3,
};

export const RESERVE_POSITION_COUNT = RESERVE.row_z.length * RESERVE.sides *
  RESERVE.bays_per_row * RESERVE.levels;

// The locations of the reserve, one per pallet, in the order they are filled:
// floor by floor, from bottom to top, and on each floor from receiving toward
// the back; in each gap it goes through the eight rack faces in a row, so that
// pallets that arrive together go to different aisles and the forklifts do not
// queue at the same one.
export function reserve_positions() {
  const positions = [];
  for (let level = 0; level < RESERVE.levels; level += 1) {
    for (let bay = 0; bay < RESERVE.bays_per_row; bay += 1) {
      for (let row = RESERVE.row_z.length - 1; row >= 0; row -= 1) {
        for (let side = 0; side < RESERVE.sides; side += 1) {
          positions.push({
            index: positions.length,
            row,
            side,
            bay,
            level,
            x: RESERVE.x0 + (bay + 0.5) * RESERVE.bay_width,
            y: RESERVE.first_level_y + level * RESERVE.level_height,
            z: RESERVE.row_z[row] +
              (side === 0 ? -RESERVE.side_offset : RESERVE.side_offset),
            // From where it is accessed: the aisle that face looks toward
            aisle_z: RESERVE.row_z[row] + (side === 0 ? -3 : 3),
          });
        }
      }
    }
  }
  return positions;
}

// ---- Active multilevel ----
export const ACTIVE = {
  x0: -9,
  x1: 19,
  z0: -23,
  z1: -9,
  floors: FLOOR_COUNT,
  floor_height: 3.2,
  slab_thickness: 0.25,
  // The belt of each floor runs along the central aisle
  belt_z: -16,
  rack_a_z: -21.8,
  rack_b_z: -10.2,
  rack_depth: 1.2,
  rack_height: 2.2,
};

export function floor_y(floor) {
  return floor * ACTIVE.floor_height;
}

// Which product goes on each floor and in what proportion is decided by the
// layout of the active area (active_layout.js).

// ---- Tote elevator and spiral ----
export const ELEVATOR = {
  x: -11.5,
  z: -16,
  size: 2.2,
  height: ACTIVE.floors * ACTIVE.floor_height + 2.2,
};

export const SPIRAL = {
  center_x: 23.5,
  center_z: -16,
  radius: 2.6,
  turns: ACTIVE.floors - 1,
  segments_per_turn: 16,
  // At the top, at the height of the belt of the last floor; at the bottom, at
  // the height of the ground-level belt
  top_y: floor_y(ACTIVE.floors - 1) + BELT_HEIGHT,
  bottom_y: BELT_HEIGHT,
};

// A point of the spiral: t goes from 0 (top) to 1 (bottom). It starts and ends
// on the west side, where the floor belts arrive: with one turn per floor, the
// spiral passes the west side exactly at the height of the belt of each floor.
export function spiral_point(t) {
  const angle = Math.PI - t * SPIRAL.turns * Math.PI * 2;
  return {
    x: SPIRAL.center_x + Math.cos(angle) * SPIRAL.radius,
    y: SPIRAL.top_y + (SPIRAL.bottom_y - SPIRAL.top_y) * t,
    z: SPIRAL.center_z + Math.sin(angle) * SPIRAL.radius,
  };
}

// ---- Trucks ----
export const TRUCK = { length: 11, width: 2.6, height: 3.4 };

// ---- Forklift network ----
// Dock to stock: a north-south lane next to the rails (A_LANE_X) and, to the
// south, the workshop lane. Stock to reserve and reserve to active: a
// north-south axis between the warehouse and the racks (the trunk), a
// horizontal aisle for each rack face (the one of each location is in
// `reserve_positions`), a cross lane in front of the racks, a lane in front of
// the building strip and an aisle between the racks and the multilevel that
// goes up to the elevator.
export const TRUNK_X = -39.3;
export const CROSS_LANE_Z = 1.2;
export const FRONT_LANE_Z = 6;
export const A_LANE_X = -41.9;
export const GARAGE_LANE_Z = 25.2;
// The aisle between the racks and the multilevel: the replenishment pallets go
// along it to the unpacking table next to the elevator
export const REPLEN_LANE_X = -10;
// Where the tote is left for the elevator (the unpacking table leaves it), and
// where the pallet to be taken apart into totes is left
export const ELEVATOR_DOOR = { x: -12.2, z: -13.8 };
export const UNLOAD_POINT = { x: REPLEN_LANE_X, z: -8 };
// The unloading pallet spots, at the end of each rail
export const DOCK_ZS = spread(DOCK_COUNT, -27, 27);
// The workshop: ten spots for each fleet, in a row: dock-to-stock,
// stock-to-reserve and reserve-to-active
export const PARK_SPOTS_DOCK = Array.from(
  { length: 10 },
  (_, index) => ({ x: -51 + index * 1.6, z: 27.9 }),
);
export const PARK_SPOTS_STOCK = Array.from(
  { length: 10 },
  (_, index) => ({ x: -34.8 + index * 1.6, z: 27.9 }),
);
export const PARK_SPOTS_REPLEN = Array.from(
  { length: 10 },
  (_, index) => ({ x: -18.6 + index * 1.6, z: 27.9 }),
);

// ---- Truck parking ----
// Two columns of 10 spaces on both sides of a north-south aisle, with a gap in
// the middle for the entrance lane. The trucks enter their space head-on; the
// spaces are numbered in the order they are filled: first the entrance column,
// alternating north and south from the center outward.
export const PARKING = {
  aisle_x: -105,
  left_x: -117,
  right_x: -93,
  bay_width: 3.4,
  yard_lane_x: -83,
  pivot_x: -74,
};
const PARKING_ROWS_Z = [
  -6.6,
  6.6,
  -10.2,
  10.2,
  -13.8,
  13.8,
  -17.4,
  17.4,
  -21,
  21,
];

export function parking_bays() {
  const bays = [];
  [["left", PARKING.left_x, Math.PI], ["right", PARKING.right_x, 0]].forEach(
    ([side, x, yaw]) => {
      PARKING_ROWS_Z.forEach((z) => {
        const number = bays.length + 1;
        bays.push({
          index: number - 1,
          id: `bay_${number}`,
          number,
          side,
          x,
          z,
          yaw,
        });
      });
    },
  );
  return bays;
}

// The maximum number of each structure that can be opened with the sliders. The
// warehouse is always drawn with all of them; the simulation decides how many
// are in service and the others are shown closed.
export function max_counts() {
  const maximum = (key) =>
    PARAMETERS.find((parameter) => parameter.key === key).max;
  return {
    door_count: maximum("door_count"),
    wall_count: maximum("wall_count"),
    slots_per_wall: maximum("slots_per_wall"),
    pack_station_count: maximum("pack_station_count"),
  };
}

// ---- Utilities ----
// `count` positions spread evenly between `from` and `to`, each one at the
// center of its segment
export function spread(count, from, to) {
  const pitch = (to - from) / count;
  return Array.from(
    { length: count },
    (_, index) => from + (index + 0.5) * pitch,
  );
}

function belt(id, kind, points) {
  return { id, kind, points };
}

// ---- The complete warehouse for given quantities ----
export function build_layout(counts = max_counts()) {
  const { door_count, wall_count, slots_per_wall, pack_station_count } = counts;

  // Receiving docks on the left wall of the building, with their rail going
  // inside
  const docks = DOCK_ZS.map((z, index) => ({
    id: `dock_${index + 1}`,
    x: BUILDING.x0,
    z,
    // Where the center of the truck is: reversed against the dock, with the cab
    // toward the yard
    truck_x: BUILDING.x0 - 0.9 - TRUCK.length / 2,
    // Where it starts to reverse, after turning
    approach_x: PARKING.pivot_x,
    rail_start: { x: BUILDING.x0, y: 1.3, z },
    rail_end: { x: -45, y: BELT_HEIGHT, z },
    // Two unloading pallet spots at the foot of the rail: while one waits for a
    // forklift, the boxes keep arriving at the other
    pallet_spot: { x: -43.8, z },
    pallet_spots: [{ x: -43.8, z }, { x: -43.8, z: z + 1.9 }],
  }));

  // Floor belts: one per floor, along the central aisle to the west side of the
  // spiral
  const floor_belts = Array.from(
    { length: ACTIVE.floors },
    (_, floor) =>
      belt(`floor_belt_${floor + 1}`, "floor", [
        { x: ACTIVE.x0, y: floor_y(floor) + BELT_HEIGHT, z: ACTIVE.belt_z },
        {
          x: spiral_point(0).x,
          y: floor_y(floor) + BELT_HEIGHT,
          z: ACTIVE.belt_z,
        },
      ]),
  );

  // Main belt: it leaves the spiral, goes around the spiral on the north and
  // runs along the walls from top to bottom
  const main_belt = belt("main_belt", "main", [
    { x: spiral_point(1).x, y: BELT_HEIGHT, z: SPIRAL.center_z },
    { x: spiral_point(1).x, y: BELT_HEIGHT, z: -20.5 },
    { x: 30, y: BELT_HEIGHT, z: -20.5 },
    { x: 30, y: BELT_HEIGHT, z: 27 },
  ]);

  // Consolidation walls on both sides of the main belt, in pairs
  const per_side = Math.ceil(wall_count / 2);
  const wall_rows = spread(per_side, -11, 23);
  const wall_pitch = per_side > 0 ? 34 / per_side : 34;
  const wall_columns = slots_per_wall / 2;
  const slot_pitch = Math.min(0.9, (wall_pitch - 1.2) / wall_columns);
  const walls = Array.from({ length: wall_count }, (_, index) => {
    const side = index % 2 === 0 ? "west" : "east";
    const row = Math.floor(index / 2);
    const center_z = wall_rows[row];
    // The face with the slots looks toward the main belt; the slots stick out
    // from it toward the belt
    const face_x = side === "west" ? 28.7 : 31.3;
    const toward_belt = side === "west" ? 1 : -1;
    const slots = [];
    for (let slot = 0; slot < slots_per_wall; slot += 1) {
      const column = slot % wall_columns;
      const level = Math.floor(slot / wall_columns);
      slots.push({
        id: `wall_${index + 1}_slot_${slot + 1}`,
        x: face_x + toward_belt * 0.3,
        y: 0.35 + level * 1.0,
        z: center_z + (column - (wall_columns - 1) / 2) * slot_pitch,
      });
    }
    return {
      id: `wall_${index + 1}`,
      side,
      center_z,
      face_x,
      depth: 2.4,
      length: wall_columns * slot_pitch,
      slot_pitch,
      slots,
      // Where the tote of the completed order leaves
      out_x: side === "west" ? 25.4 : 34.6,
    };
  });

  // Exit belts from the walls to packing
  const wall_out_west = belt("wall_out_west", "tote_out", [
    { x: 25.4, y: BELT_HEIGHT, z: -13 },
    { x: 25.4, y: BELT_HEIGHT, z: 28.5 },
    { x: 42, y: BELT_HEIGHT, z: 28.5 },
  ]);
  const wall_out_east = belt("wall_out_east", "tote_out", [
    { x: 34.6, y: BELT_HEIGHT, z: -13 },
    { x: 34.6, y: BELT_HEIGHT, z: 28.5 },
  ]);

  // Packing: feed belt, stations on the side and exit belt
  const pack_feed = belt("pack_feed", "pack", [
    { x: 42, y: BELT_HEIGHT, z: 28.5 },
    { x: 42, y: BELT_HEIGHT, z: -24 },
  ]);
  const pack_stations = spread(pack_station_count, -24, 24).map((z, index) => ({
    id: `pack_${index + 1}`,
    x: 45.5,
    z,
    // Where the tote enters and where the sealed box leaves
    in_x: 42,
    out_x: 50,
  }));
  const pack_out = belt("pack_out", "pack", [
    { x: 50, y: BELT_HEIGHT, z: 24 },
    { x: 50, y: BELT_HEIGHT, z: -28.5 },
    { x: 58, y: BELT_HEIGHT, z: -28.5 },
  ]);

  // Dispatch: a belt along the zone and a roller lane toward each door
  const dispatch_belt = belt("dispatch_belt", "dispatch", [
    { x: 58, y: BELT_HEIGHT, z: -28.5 },
    { x: 58, y: BELT_HEIGHT, z: 28 },
  ]);
  const doors = spread(door_count, -24, 24).map((z, index) => ({
    id: `door_${index + 1}`,
    x: BUILDING.x1,
    z,
    lane: belt(`door_lane_${index + 1}`, "door", [
      { x: 58, y: BELT_HEIGHT, z },
      { x: 75, y: BELT_HEIGHT, z },
    ]),
    // Where the center of the dispatch truck is, reversed against the door,
    // with the cab toward the yard
    truck_x: BUILDING.x1 + 0.9 + TRUCK.length / 2,
    approach_x: 95,
  }));

  const belts = [
    ...floor_belts,
    main_belt,
    wall_out_west,
    wall_out_east,
    pack_feed,
    pack_out,
    dispatch_belt,
  ];

  return {
    site: SITE,
    building: BUILDING,
    zones: ZONES,
    docks,
    parking_bays: parking_bays(),
    walls,
    pack_stations,
    doors,
    belts,
    workshop: { x: -35.5, z: 27.9 },
    // How many locations each structure has, to check that what is drawn
    // matches what is simulated
    counts: {
      dock_count: DOCK_COUNT,
      door_count,
      wall_count,
      slots_per_wall,
      pack_station_count,
      sku_count: SKUS.length,
      reserve_positions: RESERVE_POSITION_COUNT,
    },
  };
}

// The continuous paths that the boxes, totes and parcels travel. Some drawn
// belts are chained into a single one for the simulation: the spiral continues
// as the main belt, and the exit of the walls continues as the feed of packing.
export function build_belt_paths(layout) {
  const spiral_total = SPIRAL.turns * SPIRAL.segments_per_turn;
  const spiral_points = Array.from(
    { length: spiral_total + 1 },
    (_, index) => spiral_point(index / spiral_total),
  );
  const belt_by_id = new Map(layout.belts.map((item) => [item.id, item]));
  const joined = (...ids) => {
    const points = [];
    ids.forEach((id) => {
      const next = belt_by_id.get(id).points;
      points.push(...(points.length ? next.slice(1) : next));
    });
    return points;
  };

  const main_points = [
    ...spiral_points,
    ...belt_by_id.get("main_belt").points.slice(1),
  ];
  return {
    rails: layout.docks.map((dock) =>
      make_path([dock.rail_start, dock.rail_end])
    ),
    floor_belts: layout.belts.filter((item) => item.kind === "floor").map((
      item,
    ) => make_path(item.points)),
    // The index of each turn of the spiral where the belt of each floor enters:
    // from top to bottom
    main_chain: make_path(main_points),
    wall_chain: make_path(joined("wall_out_west", "pack_feed")),
    wall_east: make_path(belt_by_id.get("wall_out_east").points),
    dispatch_chain: make_path(joined("pack_out", "dispatch_belt")),
    door_lanes: layout.doors.map((door) => make_path(door.lane.points)),
  };
}

// ---- Roads and trees (decoration of the terrain only) ----
// The asphalt rectangles of the roads: the perimeter one, the four that go out
// to the edge of the world and the accesses to the gatehouses. `axis` is the
// direction the dashed center line runs.
export function road_segments() {
  const half = ROAD_WIDTH / 2;
  const ring_x0 = COMPOUND.x0 - RING_OFFSET;
  const ring_x1 = COMPOUND.x1 + RING_OFFSET;
  const ring_z0 = COMPOUND.z0 - RING_OFFSET;
  const ring_z1 = COMPOUND.z1 + RING_OFFSET;
  return [
    {
      id: "ring_north",
      axis: "x",
      x0: ring_x0 - half,
      x1: ring_x1 + half,
      z0: ring_z0 - half,
      z1: ring_z0 + half,
    },
    {
      id: "ring_south",
      axis: "x",
      x0: ring_x0 - half,
      x1: ring_x1 + half,
      z0: ring_z1 - half,
      z1: ring_z1 + half,
    },
    {
      id: "ring_west",
      axis: "z",
      x0: ring_x0 - half,
      x1: ring_x0 + half,
      z0: ring_z0 - half,
      z1: ring_z1 + half,
    },
    {
      id: "ring_east",
      axis: "z",
      x0: ring_x1 - half,
      x1: ring_x1 + half,
      z0: ring_z0 - half,
      z1: ring_z1 + half,
    },
    {
      id: "spur_west",
      axis: "x",
      x0: -ROAD_END,
      x1: ring_x0 - half,
      z0: -half,
      z1: half,
    },
    {
      id: "spur_east",
      axis: "x",
      x0: ring_x1 + half,
      x1: ROAD_END,
      z0: -half,
      z1: half,
    },
    {
      id: "spur_north",
      axis: "z",
      x0: ROAD_NORTH_SOUTH_X - half,
      x1: ROAD_NORTH_SOUTH_X + half,
      z0: -ROAD_END,
      z1: ring_z0 - half,
    },
    {
      id: "spur_south",
      axis: "z",
      x0: ROAD_NORTH_SOUTH_X - half,
      x1: ROAD_NORTH_SOUTH_X + half,
      z0: ring_z1 + half,
      z1: ROAD_END,
    },
    {
      id: "access_west",
      axis: "x",
      x0: ring_x0 + half,
      x1: COMPOUND.x0,
      z0: -half,
      z1: half,
    },
    {
      id: "access_east",
      axis: "x",
      x0: COMPOUND.x1,
      x1: ring_x1 - half,
      z0: -half,
      z1: half,
    },
  ];
}

// Trees spread with a fixed seed (not with the browser's randomness), far from
// the site, the roads and the customers
export function build_trees(count = 520) {
  const rng = new Rng(20260711);
  const margin = RING_OFFSET + ROAD_WIDTH / 2 + 5;
  const half = ROAD_WIDTH / 2 + 3;
  const trees = [];
  for (
    let attempt = 0;
    attempt < count * 40 && trees.length < count;
    attempt += 1
  ) {
    const x = rng.float(-300, 300);
    const z = rng.float(-240, 240);
    const near_compound = x > COMPOUND.x0 - margin &&
      x < COMPOUND.x1 + margin && z > COMPOUND.z0 - margin &&
      z < COMPOUND.z1 + margin;
    const near_east_west_road = Math.abs(z) < half;
    const near_north_south_road = Math.abs(x - ROAD_NORTH_SOUTH_X) < half;
    const near_customers = x > -8 && x < 56 && z > -84 && z < -54;
    if (
      near_compound || near_east_west_road || near_north_south_road ||
      near_customers
    ) continue;
    trees.push({
      x,
      z,
      scale: rng.float(0.8, 1.5),
      tint: rng.float(0.82, 1.12),
    });
  }
  return trees;
}
