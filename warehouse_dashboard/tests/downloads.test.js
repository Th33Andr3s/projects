// Tests of the CSV files the page lets the person download: the writer
// (separator, quotes, the mark for Excel, the chunks) and the files of the
// tables, compared with texts written by hand.
//
// Where the expected values come from:
//  - The writer: texts written by hand. The separator is ";" and the decimal
//    mark is a comma, as Excel in Spanish expects them; a cell with ";", a
//    quote or a line break is wrapped in quotes and its quotes are doubled; the
//    lines end in CRLF; the file starts with the UTF-8 mark so that the accents
//    are read right.
//  - The files at the start: the 20 products of the factory catalog, written by
//    hand from the catalog (name, category, purchase and sale price per unit).
//    The margin of each one was calculated apart, in Python: (price / 1.19 -
//    cost) / (price / 1.19), with one decimal.
//  - The OTD files: a report made by hand (4 delivered orders, 3 on time) and
//    the dates worked out from 06:00 of 2026-10-14, the start of the clock.
//  - The connection with the simulation: the inventory file of the page, after
//    one simulated hour, equals what a simulation built apart (same seed) says.

import { otd_day_lines, otd_order_lines } from "../js/ui_dispatch.js";
import { decimal_percent, download_csv } from "../js/table_tools.js";
import { PAGE_SEED, with_page } from "./page_driver.js";
import { make_sim, run_seconds } from "./sim_harness.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

const CHUNK_ROWS = 5000;

// ---------------------------------------------------------------------------
// The writer
// ---------------------------------------------------------------------------

// Runs `make_file`, which calls download_csv, and returns the files the page
// would have downloaded, without downloading anything.
async function capture_files(make_file) {
  const taken = [];
  const blobs = new Map();
  const real_click = HTMLAnchorElement.prototype.click;
  const real_create = URL.createObjectURL;
  URL.createObjectURL = (object) => {
    const url = real_create.call(URL, object);
    blobs.set(url, object);
    return url;
  };
  HTMLAnchorElement.prototype.click = function () {
    taken.push({ file_name: this.download, blob: blobs.get(this.href) });
  };
  try {
    make_file();
  } finally {
    HTMLAnchorElement.prototype.click = real_click;
    URL.createObjectURL = real_create;
  }
  const files = [];
  for (const { file_name, blob } of taken) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const has_mark = bytes[0] === 0xef && bytes[1] === 0xbb &&
      bytes[2] === 0xbf;
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
    files.push({
      file_name,
      has_mark,
      text: has_mark ? text.slice(1) : text,
      type: blob.type,
    });
  }
  return files;
}

test("el archivo lleva la marca de Excel, separa con punto y coma y termina cada línea con CRLF", async () => {
  const [file] = await capture_files(() =>
    download_csv("prueba.csv", [["a", "b", "c"], [1, 2.5, 0]])
  );
  assert_equal(file.file_name, "prueba.csv");
  assert_equal(file.has_mark, true);
  assert_equal(file.type, "text/csv;charset=utf-8");
  assert_equal(file.text, "a;b;c\r\n1;2.5;0\r\n");
});

test("una celda con punto y coma, comillas o salto de línea va entre comillas, y las comillas se duplican", async () => {
  const [file] = await capture_files(() =>
    download_csv("c.csv", [
      ["a;b", 'dijo "hola"', "uno\ndos", "uno\r\ndos", "1,5", "sin nada"],
    ])
  );
  assert_equal(
    file.text,
    '"a;b";"dijo ""hola""";"uno\ndos";"uno\r\ndos";1,5;sin nada\r\n',
  );
});

test("lo que no hay (null y undefined) sale vacío, el cero sale como cero y una línea vacía es una línea vacía", async () => {
  const [file] = await capture_files(() =>
    download_csv("c.csv", [[null, undefined, 0, false, ""], [], ["fin"]])
  );
  assert_equal(file.text, ";;0;false;\r\n\r\nfin\r\n");
});

test("sin renglones el archivo solo lleva la marca", async () => {
  const [file] = await capture_files(() => download_csv("vacio.csv", []));
  assert_equal(file.has_mark, true);
  assert_equal(file.text, "");
});

test("acepta un generador de renglones", async () => {
  function* rows() {
    yield ["x"];
    yield ["y"];
  }
  const [file] = await capture_files(() => download_csv("g.csv", rows()));
  assert_equal(file.text, "x\r\ny\r\n");
});

test("en trozos de 5.000 renglones no se pierde ni se repite ninguno, en los bordes", async () => {
  for (
    const count of [
      CHUNK_ROWS - 1,
      CHUNK_ROWS,
      CHUNK_ROWS + 1,
      2 * CHUNK_ROWS,
      2 * CHUNK_ROWS + 1,
    ]
  ) {
    const rows = Array.from(
      { length: count },
      (_, index) => [index, `fila ${index}`],
    );
    const [file] = await capture_files(() => download_csv("grande.csv", rows));
    let expected = "";
    for (let index = 0; index < count; index += 1) {
      expected += `${index};fila ${index}\r\n`;
    }
    assert_equal(file.text === expected, true, `${count} renglones`);
  }
});

test("el porcentaje se escribe con una decimal y coma, y sin dato queda vacío", () => {
  assert_equal(decimal_percent(0.5), "50,0");
  assert_equal(decimal_percent(2 / 3), "66,7");
  assert_equal(decimal_percent(1), "100,0");
  assert_equal(decimal_percent(0), "0,0");
  assert_equal(decimal_percent(0.12345), "12,3");
  assert_equal(decimal_percent(null), "");
});

// ---------------------------------------------------------------------------
// The OTD files, with a report made by hand
// ---------------------------------------------------------------------------

// The report the page would give, with the orders worked out by hand. The sim
// is only used to write the dates (the clock starts at 06:00 of 2026-10-14).
function sim_with_report(report, now) {
  const { sim } = make_sim({ seed: 1 });
  sim.outbound.otd_report = () => report;
  sim.now = now;
  return sim;
}

test("el archivo del OTD por día lleva una fila por día, el total y las dos notas", () => {
  const report = {
    days: [
      {
        date: "2026-10-14",
        orders: 3,
        on_time: 2,
        late_shipment: 1,
        late_arrival: 0,
        otd: 2 / 3,
        units: 60,
      },
      {
        date: "2026-10-15",
        orders: 1,
        on_time: 1,
        late_shipment: 0,
        late_arrival: 0,
        otd: 1,
        units: 12,
      },
    ],
    totals: { orders: 4, on_time: 3, otd: 0.75 },
    pending_late: 2,
  };
  const lines = otd_day_lines(sim_with_report(report, 0));
  assert_deep_equal(lines.slice(0, 6), [
    [
      "Fecha de entrega prometida",
      "Pedidos entregados",
      "A tiempo",
      "Tarde: perdió su corte",
      "Tarde: llegó después de lo prometido",
      "OTD %",
      "Unidades",
    ],
    ["2026-10-14", 3, 2, 1, 0, "66,7", 60],
    ["2026-10-15", 1, 1, 0, 0, "100,0", 12],
    ["Total", 4, 3, 1, 0, "75,0", 72],
    [],
    ["Pedidos que ya perdieron su corte y siguen sin salir al descargar: 2"],
  ]);
  assert_equal(lines.length, 8);
  assert_equal(
    lines[6][0].startsWith("OTD = pedidos entregados a tiempo"),
    true,
  );
  assert_equal(
    lines[7][0].startsWith(
      "Promesa = hora de corte + viaje a 55 km/h + 1 hora de tolerancia.",
    ),
    true,
  );
});

test("sin entregas, el total del OTD queda sin porcentaje", () => {
  const report = {
    days: [],
    totals: { orders: 0, on_time: 0, otd: null },
    pending_late: 0,
  };
  const lines = otd_day_lines(sim_with_report(report, 0));
  assert_deep_equal(lines[1], ["Total", 0, 0, 0, 0, "", 0]);
});

test("el detalle por pedido cuenta como entregado solo lo que ya llegó", () => {
  // Dates worked out from 06:00 of 2026-10-14: 7,200 s is 08:00, 12,600 s is
  // 09:30, 12,700 s is 09:31:40, 22,090 s is 12:08:10, 20,000 s is 11:33:20.
  const report = {
    days: [],
    totals: { orders: 0, on_time: 0, otd: null },
    pending_late: 0,
    deliveries: [
      {
        order_id: 7,
        city: "Villavicencio",
        region: "Región Orinoquía",
        kilometers: 90,
        boxes: 2,
        units: 24,
        created_at: 7200,
        promised_cutoff: 12600,
        shipped_at: 12700,
        truck_id: 301,
        promised_at: 22090,
        arrival_at: 20000,
        late_shipment: false,
        late_arrival: false,
        on_time: true,
      },
      {
        order_id: 8,
        city: "Arauca",
        region: "Región Orinoquía",
        kilometers: 600,
        boxes: 3,
        units: 40,
        created_at: 8400,
        promised_cutoff: 12600,
        shipped_at: 16200,
        truck_id: 302,
        promised_at: 80000,
        arrival_at: 90000,
        late_shipment: true,
        late_arrival: true,
        on_time: false,
      },
    ],
  };
  // Now is 21,000 s: the first one arrived at 20,000 s, the second one is still
  // on the road.
  const lines = otd_order_lines(sim_with_report(report, 21000));
  assert_equal(lines.length, 3);
  assert_deep_equal(lines[1], [
    7,
    "Villavicencio",
    "Región Orinoquía",
    90,
    2,
    24,
    "2026-10-14 08:00",
    "2026-10-14 09:30",
    "2026-10-14 09:31",
    301,
    "2026-10-14 12:08",
    "2026-10-14 11:33",
    "No",
    "No",
    "Sí",
    "Entregado",
  ]);
  assert_equal(lines[2][12], "Sí");
  assert_equal(lines[2][13], "Sí");
  assert_equal(lines[2][14], "No");
  assert_equal(lines[2][15], "En camino (no cuenta todavía)");
});

// ---------------------------------------------------------------------------
// The files of the page
// ---------------------------------------------------------------------------

// The 20 products of the factory catalog: name, category, purchase price, sale
// price (both per unit) and margin (calculated apart).
// deno-fmt-ignore
const FACTORY_PRODUCTS = [
  ["SKU 01 Muñeca Barbie Fashionista", "Juguetes", 31709, 62890, "40"],
  ["SKU 02 Blusa tank top bordada Studio F", "Ropa de mujer", 34564, 97930, "58"],
  ["SKU 03 Camiseta niño algodón Ecko", "Ropa de niño", 17013, 44990, "55"],
  ["SKU 04 Camisa business Arturo Calle", "Ropa de hombre", 47997, 135991, "58"],
  ["SKU 05 Celular Motorola Moto G06 128 GB", "Tecnología", 393202, 519900, "10"],
  ["SKU 06 Hot Wheels pack x5 autos", "Juguetes", 26164, 47900, "35"],
  ["SKU 07 Jean skinny mujer Levi's 721", "Ropa de mujer", 73368, 167900, "48"],
  ["SKU 08 Pijama niño algodón Federation", "Ropa de niño", 20165, 59990, "60"],
  ["SKU 09 Pantalón casual slim Arturo Calle", "Ropa de hombre", 67055, 189990, "58"],
  ["SKU 10 Audífonos Sony WH-CH520", "Tecnología", 72545, 119900, "28"],
  ["SKU 11 LEGO Classic caja mediana 10696", "Juguetes", 147000, 249900, "30"],
  ["SKU 12 Vestido midi casual Basement", "Ropa de mujer", 33610, 99990, "60"],
  ["SKU 13 Sudadera escolar Urban Plus", "Ropa de niño", 37773, 89900, "50"],
  ["SKU 14 Camiseta Nike Dri-FIT running", "Ropa de hombre", 87726, 179990, "42"],
  ["SKU 15 Tablet Samsung Galaxy Tab A11", "Tecnología", 443624, 599900, "12"],
  ["SKU 16 Peluche Squishmallows 6,5 pulgadas", "Juguetes", 48483, 104900, "45"],
  ["SKU 17 Chaqueta mujer cuello alto Arturo Calle", "Ropa de mujer", 59965, 169900, "58"],
  ["SKU 18 Buzo niño algodón Levi's", "Ropa de niño", 40962, 97490, "50"],
  ["SKU 19 Chaqueta impermeable Arturo Calle", "Ropa de hombre", 95259, 269900, "58"],
  ["SKU 20 Cargador USB-C 20 W Apple", "Tecnología", 58765, 99900, "30"],
];

// Presses the item of the download menu with that name and reads the file.
async function download_from_page(page, item_label, index) {
  const item = page.query_all(".download_item").find((candidate) =>
    candidate.querySelector("strong").textContent === item_label
  );
  if (!item) throw new Error(`the page has no download "${item_label}"`);
  page.click(item);
  return await page.read_download(index);
}

test("el inventario descargado al empezar es el escrito a mano: 20 productos en cero", async () => {
  await with_page({}, async (page) => {
    page.show_sections();
    page.advance_seconds(1);
    const file = await download_from_page(
      page,
      "Inventario por producto (CSV)",
      0,
    );
    assert_equal(file.file_name, "inventario_2026-10-14.csv");
    assert_equal(file.has_bom, true);
    const header =
      "Producto;Categoría;Cajas;Unidades;En muelle (cajas);Bodega de recibo (cajas);Armando pallets (cajas);" +
      "Reserva (cajas);Activo (cajas);En pedidos (cajas);Recibidas (u);Despachadas (u)";
    const rows = FACTORY_PRODUCTS.map(([name, category]) =>
      `${name};${category};0;0;0;0;0;0;0;0;0;0`
    );
    assert_equal(file.text, [header, ...rows].join("\r\n") + "\r\n");
  });
});

test("la economía descargada al empezar lleva los precios de fábrica y el margen de cada producto", async () => {
  await with_page({}, async (page) => {
    page.show_sections();
    page.advance_seconds(1);
    const file = await download_from_page(
      page,
      "Economía por producto (CSV)",
      0,
    );
    assert_equal(file.file_name, "economia_2026-10-14.csv");
    const header =
      "Producto;Categoría;Precio de compra (u);Precio de venta (u, con IVA);Margen % (sobre precio sin IVA);" +
      "Unidades compradas;Unidades en el CD;Unidades vendidas;Comprado;Inventario (a precio de compra);" +
      "Vendido (con IVA);Costo de lo vendido;Utilidad bruta";
    const rows = FACTORY_PRODUCTS.map(([name, category, cost, price, margin]) =>
      `${name};${category};${cost};${price};${margin};0;0;0;0;0;0;0;0`
    );
    const note =
      '"Pesos colombianos. Compra y costo sin IVA; venta con IVA incluido; ' +
      'utilidad bruta = ventas sin IVA - costo de lo vendido."';
    assert_equal(
      file.text,
      [header, ...rows, "", "Total;;;;;0;0;0;0;0;0;0;0", note].join("\r\n") +
        "\r\n",
    );
  });
});

test("los archivos de despachos y de posiciones, sin nada que contar, llevan su encabezado", async () => {
  await with_page({}, async (page) => {
    page.show_sections();
    page.advance_seconds(1);
    const day = await download_from_page(page, "KPI OTD por día (CSV)", 0);
    assert_equal(day.file_name, "otd_por_dia_2026-10-14.csv");
    const day_lines = day.text.split("\r\n");
    assert_equal(
      day_lines[0],
      "Fecha de entrega prometida;Pedidos entregados;A tiempo;Tarde: perdió su corte;" +
        "Tarde: llegó después de lo prometido;OTD %;Unidades",
    );
    assert_equal(day_lines[1], "Total;0;0;0;0;;0");
    assert_equal(
      day_lines[3],
      "Pedidos que ya perdieron su corte y siguen sin salir al descargar: 0",
    );

    const orders = await download_from_page(
      page,
      "Detalle por pedido (CSV)",
      1,
    );
    assert_equal(orders.file_name, "otd_detalle_pedidos_2026-10-14.csv");
    assert_equal(
      orders.text,
      "Pedido;Ciudad;Región;Kilómetros;Cajas;Unidades;Creado;Corte prometido;Salida real;Camión;" +
        "Llegada prometida;Llegada estimada;Perdió su corte;Llegó tarde;A tiempo;Estado\r\n",
    );

    const trucks = await download_from_page(
      page,
      "Informe de camiones (CSV)",
      2,
    );
    assert_equal(trucks.file_name, "informe_camiones_2026-10-14.csv");
    assert_equal(
      trucks.text,
      "N.º;Hora de corte;Salida real;Puerta;Camión;Destino;Kilómetros;Pedidos;Pedidos tardíos;Cajas;Unidades\r\n",
    );

    const positions = await download_from_page(
      page,
      "Histórico de posiciones completo (CSV)",
      3,
    );
    assert_equal(positions.file_name, "gps_historico_2026-10-14.csv");
    assert_equal(
      positions.text.split("\r\n")[0],
      "Viaje;Camión;Destino;Región;Momento simulado;Latitud;Longitud;Km recorridos;Km restantes;Estado;Velocidad (km/h)",
    );
    const on_the_way = await download_from_page(
      page,
      "Solo los que van en camino (CSV)",
      4,
    );
    assert_equal(on_the_way.file_name, "gps_en_camino_2026-10-14.csv");
  });
});

test("tras media hora simulada, el inventario descargado coincide con la simulación armada aparte", async () => {
  await with_page({ seed: PAGE_SEED }, async (page) => {
    page.show_sections();
    page.click("speed_100");
    page.advance_seconds(4.5);
    page.click("play_button");
    page.advance_frames(10);
    assert_equal(page.text("clock_display"), "06:30 · Día 1");
    const file = await download_from_page(
      page,
      "Inventario por producto (CSV)",
      0,
    );

    const { sim } = make_sim({ seed: PAGE_SEED });
    run_seconds(sim, 1800);
    const snapshot = sim.inventory.snapshot();
    const lines = file.text.split("\r\n");
    // Header, 20 products and the empty end.
    assert_equal(lines.length, 22);
    let total_boxes = 0;
    snapshot.by_sku.forEach((entry, index) => {
      const cells = lines[index + 1].split(";");
      assert_equal(
        Number(cells[2]),
        entry.boxes,
        `cajas de la fila ${index + 1}`,
      );
      assert_equal(
        Number(cells[3]),
        entry.units,
        `unidades de la fila ${index + 1}`,
      );
      assert_equal(
        Number(cells[10]),
        entry.received_units,
        `recibidas de la fila ${index + 1}`,
      );
      total_boxes += entry.boxes;
    });
    assert_equal(total_boxes > 0, true, "había mercancía que comparar");
    assert_equal(total_boxes, sim.inventory.summary().total.boxes);
  });
});
