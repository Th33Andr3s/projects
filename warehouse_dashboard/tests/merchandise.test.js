// Tests of the "Mercancía" section of the real page: the validation of the
// prices and of the rest of the catalog, the limits of the catalog, and what
// "Aplicar y reiniciar" does.
//
// Where the expected values come from:
//  - The rule of the plan: the sale price must be higher than the purchase
//    price, and a catalog that breaks it can be neither applied nor saved. The
//    texts of the warnings are written by hand as the person reads them, with
//    the Colombian thousands separator ($ 31.709).
//  - The factory prices of the first product (the doll): purchase 31,709 and
//    sale 62,890 per unit.
//  - The limits: 60 products and 20 categories (docs/03-arquitectura.md, 30.7).

import { assert_deep_equal, assert_equal, test } from "./test_runner.js";
import { SETTINGS_KEY, with_page } from "./page_driver.js";
import { default_catalog } from "../js/catalog.js";

const DOLL = "Muñeca Barbie Fashionista";
const BLOUSE = "Blusa tank top bordada Studio F";
const MAX_PRODUCTS = 60;
const MAX_CATEGORIES = 20;
const FACTORY_PRODUCTS = 20;
const FACTORY_CATEGORIES = 5;

function field(page, label) {
  const found = page.query_all("#catalog_body input").find((candidate) =>
    candidate.getAttribute("aria-label") === label
  );
  if (!found) throw new Error(`the catalog has no field "${label}"`);
  return found;
}

const sale_price = (page, product) =>
  field(page, `Precio de venta por unidad de ${product}`);
const purchase_price = (page, product) =>
  field(page, `Precio de compra por unidad de ${product}`);

function catalog_button(page, text) {
  const found = page.query_all("#catalog_body button").find((candidate) =>
    candidate.textContent.trim() === text
  );
  if (!found) throw new Error(`the catalog has no button "${text}"`);
  return found;
}

const problems = (page) =>
  page.query_all("#catalog_body .catalog_problems li").map((item) =>
    item.textContent
  );
const status = (page) =>
  page.query("#catalog_body .catalog_status").textContent;

test("al empezar no hay cambios, ni avisos, y no se puede aplicar", async () => {
  await with_page({}, (page) => {
    assert_equal(status(page), "Sin cambios.");
    assert_deep_equal(problems(page), []);
    assert_equal(catalog_button(page, "Aplicar y reiniciar").disabled, true);
    assert_equal(catalog_button(page, "Descartar cambios").disabled, true);
    assert_equal(sale_price(page, DOLL).value, "62890");
    assert_equal(purchase_price(page, DOLL).value, "31709");
    assert_equal(sale_price(page, DOLL).getAttribute("aria-invalid"), "false");
    assert_equal(
      page.query_all("#catalog_body .catalog_category").length,
      FACTORY_CATEGORIES,
    );
    assert_equal(
      page.query_all("#catalog_body input[aria-label^='Nombre del producto']")
        .length,
      FACTORY_PRODUCTS,
    );
  });
});

test("un precio de venta igual al de compra se avisa y no se puede aplicar", async () => {
  await with_page({}, (page) => {
    page.type(sale_price(page, DOLL), 31709, "change");
    assert_deep_equal(problems(page), [
      "El precio de venta de «Muñeca Barbie Fashionista» ($ 31.709) tiene que ser mayor al de compra ($ 31.709).",
    ]);
    assert_equal(sale_price(page, DOLL).getAttribute("aria-invalid"), "true");
    assert_equal(status(page), "Hay cambios sin aplicar.");
    const apply = catalog_button(page, "Aplicar y reiniciar");
    assert_equal(apply.disabled, true);
    // Even if it is pressed (a person cannot, a script can), nothing opens.
    apply.click();
    assert_equal(page.element("merch_dialog").open, false);
    assert_equal(page.saved_settings(), null);
  });
});

test("un precio de venta menor al de compra se avisa con los dos precios", async () => {
  await with_page({}, (page) => {
    page.type(sale_price(page, DOLL), 20000, "change");
    assert_deep_equal(problems(page), [
      "El precio de venta de «Muñeca Barbie Fashionista» ($ 20.000) tiene que ser mayor al de compra ($ 31.709).",
    ]);
    assert_equal(catalog_button(page, "Aplicar y reiniciar").disabled, true);
  });
});

test("subir el precio de compra por encima del de venta también se avisa", async () => {
  await with_page({}, (page) => {
    page.type(purchase_price(page, DOLL), 70000, "change");
    assert_deep_equal(problems(page), [
      "El precio de venta de «Muñeca Barbie Fashionista» ($ 62.890) tiene que ser mayor al de compra ($ 70.000).",
    ]);
    assert_equal(sale_price(page, DOLL).getAttribute("aria-invalid"), "true");
    assert_equal(catalog_button(page, "Aplicar y reiniciar").disabled, true);
  });
});

test("un peso por encima del de compra ya es válido, y con dos errores salen los dos avisos", async () => {
  await with_page({}, (page) => {
    page.type(sale_price(page, DOLL), 31710, "change");
    assert_deep_equal(problems(page), []);
    assert_equal(sale_price(page, DOLL).getAttribute("aria-invalid"), "false");
    assert_equal(catalog_button(page, "Aplicar y reiniciar").disabled, false);

    page.type(sale_price(page, DOLL), 31709, "change");
    page.type(sale_price(page, BLOUSE), 1000, "change");
    assert_equal(problems(page).length, 2);
    assert_equal(
      problems(page)[1].startsWith(
        "El precio de venta de «Blusa tank top bordada Studio F» ($ 1.000)",
      ),
      true,
    );
    assert_equal(catalog_button(page, "Aplicar y reiniciar").disabled, true);
  });
});

test("un precio fuera del tope o con decimales se ajusta al entero válido más cercano", async () => {
  await with_page({}, (page) => {
    const price = sale_price(page, DOLL);
    page.type(price, 62890.6, "change");
    assert_equal(price.value, "62891");
    page.type(price, 0, "change");
    assert_equal(price.value, "1");
    page.type(price, 999999999999, "change");
    // The cap of a price: 100 million pesos per unit.
    assert_equal(price.value, "100000000");
  });
});

test("descartar los cambios devuelve el catálogo guardado y los avisos se van", async () => {
  await with_page({}, (page) => {
    page.type(sale_price(page, DOLL), 100, "change");
    assert_equal(problems(page).length, 1);
    catalog_button(page, "Descartar cambios").click();
    assert_equal(sale_price(page, DOLL).value, "62890");
    assert_deep_equal(problems(page), []);
    assert_equal(status(page), "Sin cambios.");
    assert_equal(catalog_button(page, "Descartar cambios").disabled, true);
  });
});

test("un producto sin nombre y una categoría sin nombre se avisan, y un nombre no pasa de 40 letras", async () => {
  await with_page({}, (page) => {
    page.type(field(page, "Nombre del producto 1"), "   ");
    assert_equal(
      problems(page).includes("Todos los productos necesitan un nombre."),
      true,
    );
    page.type(field(page, "Nombre del producto 1"), "Otro nombre");
    assert_deep_equal(problems(page), []);
    page.type(field(page, "Nombre de la categoría 1"), "");
    assert_equal(
      problems(page).includes("Todas las categorías necesitan un nombre."),
      true,
    );
    assert_equal(catalog_button(page, "Aplicar y reiniciar").disabled, true);
    // A name has at most 40 letters.
    assert_equal(field(page, "Nombre del producto 1").maxLength, 40);
  });
});

// A saved catalog one product and one category short of the limits: the page
// is opened with it and the last ones are added by hand.
function catalog_near_the_limits() {
  const catalog = default_catalog();
  while (catalog.categories.length < MAX_CATEGORIES - 1) {
    const number = catalog.categories.length + 1;
    catalog.categories.push({
      key: `category_${number}`,
      name: `Categoría ${number}`,
      color: "#445566",
    });
  }
  while (catalog.products.length < MAX_PRODUCTS - 1) {
    const number = catalog.products.length + 1;
    catalog.products.push({
      key: `product_${number}`,
      name: `Producto ${number}`,
      category: "toys",
      color: "#445566",
      units: 10,
      size: [0.4, 0.3, 0.4],
      priority: 1,
      cost: 1000,
      price: 2000,
    });
  }
  return catalog;
}

test("el catálogo llega a 60 productos y a 20 categorías, y ahí se cierra el botón de agregar", async () => {
  const stored = JSON.stringify({ catalog: catalog_near_the_limits() });
  await with_page({ storage: { [SETTINGS_KEY]: stored } }, (page) => {
    assert_equal(
      page.query_all("#catalog_body input[aria-label^='Nombre del producto']")
        .length,
      MAX_PRODUCTS - 1,
    );
    assert_equal(
      page.query_all("#catalog_body .catalog_category").length,
      MAX_CATEGORIES - 1,
    );
    const add_product = catalog_button(page, "Agregar producto");
    assert_equal(add_product.disabled, false, "con 59 productos");
    add_product.click();
    assert_equal(add_product.disabled, true);
    assert_equal(
      page.query_all("#catalog_body input[aria-label^='Nombre del producto']")
        .length,
      MAX_PRODUCTS,
    );
    assert_equal(
      page.query("#catalog_body").textContent.includes("60 de 60 productos."),
      true,
    );

    const add_category = catalog_button(page, "Agregar categoría");
    assert_equal(add_category.disabled, false, "con 19 categorías");
    add_category.click();
    assert_equal(add_category.disabled, true);
    assert_equal(
      page.query_all("#catalog_body .catalog_category").length,
      MAX_CATEGORIES,
    );
  });
});

test("aplicar con el catálogo bien pide confirmar; Volver no guarda nada", async () => {
  await with_page({}, (page) => {
    page.type(sale_price(page, DOLL), 70000, "change");
    assert_deep_equal(problems(page), []);
    catalog_button(page, "Aplicar y reiniciar").click();
    assert_equal(page.element("merch_dialog").open, true);
    page.click("merch_cancel_button");
    assert_equal(page.element("merch_dialog").open, false);
    assert_equal(page.saved_settings(), null);
  });
});

test("al confirmar, el catálogo se guarda en el equipo y la página recarga con él", async () => {
  await with_page({}, async (page) => {
    page.type(sale_price(page, DOLL), 70000, "change");
    catalog_button(page, "Aplicar y reiniciar").click();
    const reloaded = page.next_load();
    page.click("merch_confirm_button");
    const { doc } = await reloaded;
    const saved = page.saved_settings();
    assert_equal(saved.catalog.products[0].price, 70000);
    assert_equal(saved.catalog.products.length, FACTORY_PRODUCTS);
    assert_equal(localStorage.getItem(SETTINGS_KEY) !== null, true);
    // The new page starts from the saved catalog, from zero.
    const price = [...doc.querySelectorAll("#catalog_body input")].find(
      (input) =>
        input.getAttribute("aria-label") ===
          `Precio de venta por unidad de ${DOLL}`,
    );
    assert_equal(price.value, "70000");
    assert_equal(
      doc.getElementById("clock_display").textContent.trim(),
      "06:00 · Día 1",
    );
    assert_equal(
      doc.getElementById("ecommerce_button").getAttribute("aria-pressed"),
      "false",
    );
  });
});

test("un catálogo guardado con el precio de venta igual al de compra no se acepta al abrir la página", async () => {
  // The saved catalog is read when the page opens: a damaged one must not
  // break the page, and the factory prices come back.
  const damaged = {
    catalog: {
      categories: [{ key: "toys", name: "Juguetes", color: "#f97316" }],
      products: [
        {
          key: "dolls",
          name: DOLL,
          category: "toys",
          color: "#f97316",
          units: 12,
          size: [0.5, 0.42, 0.5],
          priority: 1,
          cost: 5000,
          price: 5000,
        },
      ],
    },
  };
  await with_page(
    { storage: { [SETTINGS_KEY]: JSON.stringify(damaged) } },
    (page) => {
      const price = sale_price(page, DOLL);
      const cost = purchase_price(page, DOLL);
      assert_equal(
        Number(price.value) > Number(cost.value),
        true,
        `venta ${price.value}, compra ${cost.value}`,
      );
    },
  );
});
