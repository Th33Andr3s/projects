// Tests of js/catalog.js: the factory catalog, the limits of the merchandise
// and the rule that the sale price is always above the purchase price.
//
// Where the expected values come from: tables made by hand from the design
// (docs/03-arquitectura.md, 30.7). Limits: at most 60 products, 20 categories
// and 40 letters in a name; 60 and 61, 20 and 21, 40 and 41 are the edges. The
// destination weights are summed by hand (Caribe 28, Andina 37, Pacífica 17,
// Orinoquía 7, Amazonía 3 = 92) and there are 27 cities (7 + 9 + 5 + 3 + 3).
//
// The catalog is a pair of arrays filled when the module loads, so every test
// puts the factory catalog back first.

import {
  apply_catalog,
  catalog_to_json,
  CATEGORIES,
  default_catalog,
  DESTINATION_WEIGHT_TOTAL,
  DESTINATIONS,
  make_route,
  MAX_CATEGORIES,
  MAX_NAME_LENGTH,
  MAX_PRICE,
  MAX_PRODUCTS,
  normalize_catalog,
  REGIONS,
  sku_category,
  sku_label,
  sku_name,
  SKUS,
  VAT_RATE,
} from "../js/catalog.js";
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

function factory() {
  apply_catalog(default_catalog());
}

// A valid product of the shape normalize_catalog reads.
function product(number, overrides = {}) {
  return {
    key: `product_${number}`,
    name: `Producto ${number}`,
    category: "cat_1",
    color: "#aabbcc",
    units: 10,
    size: [0.4, 0.3, 0.4],
    priority: 1,
    cost: 1000,
    price: 2000,
    ...overrides,
  };
}

function catalog_with(
  products,
  categories = [{ key: "cat_1", name: "Una", color: "#112233" }],
) {
  return { categories, products };
}

test("el catálogo de fábrica tiene 5 categorías y 20 productos", () => {
  factory();
  assert_equal(default_catalog().categories.length, 5);
  assert_equal(default_catalog().products.length, 20);
  assert_equal(CATEGORIES.length, 5);
  assert_equal(SKUS.length, 20);
  assert_deep_equal(
    CATEGORIES.map((category) => category.name),
    [
      "Juguetes",
      "Ropa de mujer",
      "Ropa de niño",
      "Ropa de hombre",
      "Tecnología",
    ],
  );
});

test("el SKU n es el producto floor(n / 5) de la categoría n mod 5", () => {
  factory();
  SKUS.forEach((sku, index) => {
    assert_equal(sku.id, index);
    assert_equal(sku.category_index, index % 5);
  });
  assert_equal(SKUS[0].key, "dolls");
  assert_equal(SKUS[1].key, "blouses");
  assert_equal(SKUS[5].key, "toy_cars");
  assert_equal(SKUS[19].key, "chargers");
  assert_equal(sku_category(7).name, "Ropa de niño");
});

test("el precio de venta de fábrica es siempre mayor al de compra, y hay datos válidos", () => {
  factory();
  const keys = new Set();
  SKUS.forEach((sku) => {
    assert_equal(sku.price > sku.cost, true, sku.key);
    assert_equal(Number.isInteger(sku.cost) && sku.cost >= 1, true, sku.key);
    assert_equal(
      Number.isInteger(sku.price) && sku.price <= MAX_PRICE,
      true,
      sku.key,
    );
    assert_equal(
      Number.isInteger(sku.units_per_box) && sku.units_per_box >= 1,
      true,
      sku.key,
    );
    assert_equal(/^#[0-9a-f]{6}$/.test(sku.color), true, sku.key);
    keys.add(sku.key);
  });
  assert_equal(keys.size, 20);
  // Two prices written by hand from the table of the design.
  assert_equal(SKUS[0].cost, 31709);
  assert_equal(SKUS[0].price, 62890);
});

test("los nombres de SKU se escriben con dos cifras y el nombre del producto", () => {
  factory();
  assert_equal(sku_name(0), "SKU 01");
  assert_equal(sku_name(9), "SKU 10");
  assert_equal(sku_name(19), "SKU 20");
  assert_equal(sku_label(0), "SKU 01 · Muñeca Barbie Fashionista");
});

test("el IVA es del 19 %", () => {
  assert_equal(VAT_RATE, 0.19);
});

test("normalize_catalog admite 60 productos y descarta el 61", () => {
  const sixty = Array.from({ length: 60 }, (_, index) => product(index + 1));
  const sixty_one = [...sixty, product(61)];
  assert_equal(MAX_PRODUCTS, 60);
  assert_equal(normalize_catalog(catalog_with(sixty)).products.length, 60);
  const cut = normalize_catalog(catalog_with(sixty_one));
  assert_equal(cut.products.length, 60);
  assert_equal(cut.products.some((item) => item.key === "product_61"), false);
});

test("normalize_catalog admite 20 categorías y descarta la 21", () => {
  const twenty = Array.from({ length: 20 }, (_, index) => ({
    key: `cat_${index + 1}`,
    name: `Categoría ${index + 1}`,
    color: "#112233",
  }));
  const twenty_one = [...twenty, {
    key: "cat_21",
    name: "Una más",
    color: "#112233",
  }];
  assert_equal(MAX_CATEGORIES, 20);
  const products = [product(1)];
  assert_equal(
    normalize_catalog(catalog_with(products, twenty)).categories.length,
    20,
  );
  const cut = normalize_catalog(catalog_with(products, twenty_one));
  assert_equal(cut.categories.length, 20);
  assert_equal(cut.categories.some((item) => item.key === "cat_21"), false);
});

test("un nombre de 40 letras se conserva y uno de 41 se recorta a 40", () => {
  const forty = "A".repeat(40);
  const forty_one = "B".repeat(41);
  assert_equal(MAX_NAME_LENGTH, 40);
  const result = normalize_catalog(
    catalog_with([
      product(1, { name: forty }),
      product(2, { name: forty_one }),
    ]),
  );
  assert_equal(result.products[0].name, forty);
  assert_equal(result.products[1].name, "B".repeat(40));
});

test("los espacios de un nombre se limpian y un nombre vacío descarta el producto", () => {
  const result = normalize_catalog(
    catalog_with([
      product(1, { name: "  Dos   palabras  " }),
      product(2, { name: "   " }),
      product(3, { name: 42 }),
    ]),
  );
  assert_deep_equal(result.products.map((item) => item.name), ["Dos palabras"]);
});

test("un precio de venta igual o menor al de compra se corrige a uno mayor", () => {
  // price == cost 5000: price becomes max(cost + 1, round(cost * 1.25)) = 6250.
  const equal = normalize_catalog(
    catalog_with([product(1, { cost: 5000, price: 5000 })]),
  );
  assert_equal(equal.products[0].cost, 5000);
  assert_equal(equal.products[0].price, 6250);
  // price below cost.
  const below = normalize_catalog(
    catalog_with([product(1, { cost: 8000, price: 100 })]),
  );
  assert_equal(below.products[0].price, 10000);
  // Cost 10: round(12.5) = 13 (Math.round rounds .5 up) and cost + 1 = 11.
  const tiny = normalize_catalog(
    catalog_with([product(1, { cost: 10, price: 10 })]),
  );
  assert_equal(tiny.products[0].price, 13);
});

test("en el tope de precios el de venta sigue siendo mayor: baja el de compra", () => {
  const result = normalize_catalog(
    catalog_with([product(1, { cost: MAX_PRICE, price: MAX_PRICE })]),
  );
  assert_equal(result.products[0].price, MAX_PRICE);
  assert_equal(result.products[0].cost, MAX_PRICE - 1);
  assert_equal(result.products[0].price > result.products[0].cost, true);
});

test("un precio que no sirve se sustituye: por el de fábrica del producto o uno genérico", () => {
  // Known key, no prices: the factory ones (31,709 / 62,890 for "dolls").
  const known = normalize_catalog(
    catalog_with([
      product(1, { key: "dolls", cost: undefined, price: undefined }),
    ]),
  );
  assert_equal(known.products[0].cost, 31709);
  assert_equal(known.products[0].price, 62890);
  // Unknown key, invalid prices: cost 10,000 and price 12,500 (x 1.25).
  const unknown = normalize_catalog(
    catalog_with([
      product(2, { cost: 0, price: -4 }),
      product(3, { cost: 1.5, price: 3000.5 }),
      product(4, { cost: MAX_PRICE + 1, price: "9" }),
    ]),
  );
  for (const item of unknown.products) {
    assert_equal(item.cost, 10000, item.key);
    assert_equal(item.price, 12500, item.key);
  }
});

test("normalize_catalog descarta lo que no se reconoce", () => {
  assert_equal(normalize_catalog(null), null);
  assert_equal(normalize_catalog("texto"), null);
  assert_equal(normalize_catalog({ categories: [], products: [] }), null);
  assert_equal(
    normalize_catalog({
      categories: [{ key: "a", name: "A", color: "#000000" }],
    }),
    null,
  );
  const result = normalize_catalog(
    catalog_with([
      product(1),
      product(2, { key: "product_1" }),
      product(3, { key: "Mal Nombre" }),
      product(4, { category: "no_existe" }),
      product(5, { color: "rojo" }),
      product(6, { units: 0 }),
      product(7, { units: 501 }),
      product(8, { units: 2.5 }),
      product(9, { size: [0.1, 0.3, 0.4] }),
      product(10, { size: [0.4, 0.3, 0.81] }),
      product(11, { size: [0.4, 0.3] }),
      product(12, { priority: 4 }),
    ]),
  );
  assert_deep_equal(result.products.map((item) => item.key), [
    "product_1",
    "product_12",
  ]);
  // A priority that is not one of the levels falls back to Normal.
  assert_equal(result.products[1].priority, 1);
});

test("una categoría con nombre o color malo se descarta con sus productos", () => {
  const result = normalize_catalog({
    categories: [
      { key: "good", name: "Buena", color: "#ABCDEF" },
      { key: "no_name", name: "  ", color: "#000000" },
      { key: "bad_color", name: "Mala", color: "azul" },
    ],
    products: [
      product(1, { category: "good" }),
      product(2, { category: "no_name" }),
      product(3, { category: "bad_color" }),
    ],
  });
  assert_deep_equal(result.categories, [{
    key: "good",
    name: "Buena",
    color: "#abcdef",
  }]);
  assert_deep_equal(result.products.map((item) => item.key), ["product_1"]);
});

test("apply_catalog llena los mismos arreglos y vuelve a la fábrica si el catálogo no sirve", () => {
  const same_skus = SKUS;
  const same_categories = CATEGORIES;
  apply_catalog(catalog_with([product(1), product(2)]));
  assert_equal(SKUS, same_skus);
  assert_equal(CATEGORIES, same_categories);
  assert_equal(SKUS.length, 2);
  assert_equal(CATEGORIES.length, 1);
  assert_equal(SKUS[1].id, 1);
  assert_equal(SKUS[1].units_per_box, 10);
  apply_catalog({ categories: [], products: [] });
  assert_equal(SKUS.length, 20);
  apply_catalog(null);
  assert_equal(SKUS.length, 20);
});

test("catalog_to_json devuelve lo que se aplicó, y volverlo a aplicar lo deja igual", () => {
  factory();
  const saved = catalog_to_json();
  assert_deep_equal(saved, default_catalog());
  apply_catalog(saved);
  assert_deep_equal(catalog_to_json(), saved);
  // It is a copy: changing it does not change the catalog.
  saved.products[0].name = "Cambiado";
  assert_equal(SKUS[0].name, "Muñeca Barbie Fashionista");
});

test("las regiones y los destinos: 5 regiones, 27 ciudades y peso total 92", () => {
  assert_equal(REGIONS.length, 5);
  assert_deep_equal(REGIONS.map((region) => region.cities.length), [
    7,
    9,
    5,
    3,
    3,
  ]);
  assert_equal(DESTINATIONS.length, 27);
  assert_equal(DESTINATION_WEIGHT_TOTAL, 92);
  DESTINATIONS.forEach((destination, index) =>
    assert_equal(destination.index, index)
  );
  assert_equal(DESTINATIONS[0].text, "Barranquilla (Región Caribe)");
  assert_equal(DESTINATIONS[0].kilometers, 1000);
});

test("make_route escribe el trayecto de ida o de vuelta desde Bogotá", () => {
  assert_equal(
    make_route(1, 0, true).text,
    "Medellín (Región Andina) → Bogotá",
  );
  assert_equal(
    make_route(1, 0, false).text,
    "Bogotá → Medellín (Región Andina)",
  );
  assert_equal(make_route(1, 0, true).kilometers, 415);
  assert_equal(make_route(3, 0, false).city, "Villavicencio");
});
