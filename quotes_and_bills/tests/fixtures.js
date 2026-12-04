// Fixtures for the tests: an invented business, client and documents, and two
// tiny JPEG images made for the tests (an RGB one and a grayscale one). Nothing
// here is real data. Every function returns fresh objects, so a test can change
// what it gets without affecting another test.
import { TEST_SEED } from "./test_runner.js";

// The date and time the tests treat as "today" (never the real clock).
export const TODAY = "2026-10-12";
export const NOW = "2026-10-12T15:00:00.000Z";

export const RGB_LOGO_WIDTH = 60;
export const RGB_LOGO_HEIGHT = 30;

// A 60 x 30 baseline JPEG with three color components.
const RGB_JPEG_BASE64 = [
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikx",
  "MC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01",
  "T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAAR",
  "CAAeADwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAA",
  "AgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkK",
  "FhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWG",
  "h4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl",
  "5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREA",
  "AgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYk",
  "NOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOE",
  "hYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk",
  "5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDEWL2qRYvarSxe1SrFXuVKh4dGqVVi9qlW",
  "KrKxe1SrF7V59SoepRqlZYvapFi9qtLF7VKsXtXBUqHp0apVWL2qQRcVbWL2qQRcdK4KlQ9O",
  "lV0MxYvapVi9qsrGKlWMV79SofmVGqVli9qlWL2qysYqRYxXBUqHqUapWWL2qVYvarKxipVj",
  "FefUqHqUapWWL2qQRcVaWMVIIxiuCpUPTpVdD//Z",
].join("");

// A 40 x 40 baseline JPEG with one (gray) component.
const GRAY_JPEG_BASE64 = [
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikx",
  "MC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//wAALCAAoACgBAREA/8QAHwAA",
  "AQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQR",
  "BRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RF",
  "RkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ip",
  "qrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEB",
  "AAA/AOBs4+lb1nH0res4+lbtnH0res4+leJWcfSt6zj6Vu2cfSt6zj6Vc1W/XRtBvNRJUNBE",
  "Sm5SQXPCggc4LED8a8ks4+lb1nH0rds4+lb1nH0rl/inqPlabZaVG+GuHM0oWTB2LwAy9wSc",
  "jPdPy5izj6VvWcfSt2zj6VvWcfSvJPG1+2p+MLw5by7Vvs0YZQCoThunUbtxGecH8KuWcfSt",
  "2zj6VvWcfSrmq366NoN5qJKhoIiU3KSC54UEDnBYgfjXiFnH0r//2Q==",
].join("");

// A 30 x 60 baseline JPEG (taller than wide), to check that a tall logo is
// scaled by its height.
const TALL_JPEG_BASE64 = [
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikx",
  "MC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01",
  "T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAAR",
  "CAA8AB4DASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAA",
  "AgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkK",
  "FhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWG",
  "h4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl",
  "5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREA",
  "AgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYk",
  "NOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOE",
  "hYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk",
  "5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDCtj0rXtj0rFtj0rXtj0rCvTPocTUNq1PS",
  "taA/LWNanpWtAflrx69M8HEVDze2PSte2PSsW2PSte1PSvpq9M78TUNu1PStaA/LWLanpWtA",
  "flrx61M8DEVDzi2PSte1PSsS2PSti1PSvpq9M78TUNq1PStaA/LWNanpWtAflrx61M8HEVDz",
  "e2PSte1PSsW2PSti17V9LXgj0MTNmzanpWtAflrHtj0rWgPy149aCPBxE2f/2Q==",
].join("");

export const TALL_LOGO_WIDTH = 30;
export const TALL_LOGO_HEIGHT = 60;

export function base64_to_bytes(base64) {
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

export function rgb_logo_bytes() {
  return base64_to_bytes(RGB_JPEG_BASE64);
}

export function gray_logo_bytes() {
  return base64_to_bytes(GRAY_JPEG_BASE64);
}

// The logo as the page stores it in the business data.
export function logo_data_url() {
  return `data:image/jpeg;base64,${RGB_JPEG_BASE64}`;
}

// A small seeded random generator (mulberry32). The tests never use
// Math.random; a failing test prints its seed so the run can be repeated.
export function create_random(seed = TEST_SEED) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return {
    seed,
    next,
    int: (minimum, maximum) =>
      minimum + Math.floor(next() * (maximum - minimum + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

export function sample_business(overrides = {}) {
  return {
    name: "Taller Ejemplo S.A.S.",
    tax_id: "900123456-7",
    phone: "3001234567",
    email: "ventas@ejemplo.test",
    address: "Calle 1 # 2-3",
    city: "Medellín",
    logo: "",
    charges_vat: true,
    footer_text: "Gracias por confiar en nosotros.",
    payment_info: "Cuenta de ahorros 000-000000-00 (dato de ejemplo)",
    quote_prefix: "COT",
    bill_prefix: "CC",
    default_withholding: 0,
    default_validity_days: 15,
    ...overrides,
  };
}

export function sample_client(overrides = {}) {
  return {
    name: "Álvaro Gómez Peña",
    tax_id: "1020304050",
    phone: "3109876543",
    email: "alvaro@ejemplo.test",
    address: "Carrera 7 # 8-9, Bogotá",
    ...overrides,
  };
}

export function make_line(
  description,
  quantity,
  unit_price,
  discount_percent = 0,
  tax_rate = 0,
) {
  return { description, quantity, unit_price, discount_percent, tax_rate };
}

// An empty quote with the number COT-0150, dated TODAY.
export function make_document(overrides = {}) {
  return {
    id: "doc_test_1",
    kind: "quote",
    number: "COT-0150",
    status: "draft",
    date: TODAY,
    due_date: "2026-10-27",
    client: sample_client(),
    lines: [],
    discount_percent: 0,
    withholding_percent: 0,
    charges_vat: true,
    notes: "",
    converted_to: null,
    converted_from: null,
    created_at: NOW,
    ...overrides,
  };
}

// The reference line of the architecture (section 4.6): 3 x 12.345 with 10 %
// off, VAT 19 % and withholding 4 %. Its total is $ 38.332.
export function reference_document(overrides = {}) {
  return make_document({
    lines: [make_line("Servicio de instalación", 3, 12345, 10, 19)],
    withholding_percent: 4,
    ...overrides,
  });
}

const VAT_RATES_IN_ROTATION = [19, 5, 0];
const QUANTITIES_IN_ROTATION = [1, 2, 3, 2.5];
const FIRST_PRICE = 10000;
const PRICE_STEP = 1500;

// `count` lines with descriptions "Producto 1", "Producto 2"... and values that
// repeat in a fixed pattern.
export function numbered_lines(count) {
  return Array.from({ length: count }, (_, index) =>
    make_line(
      `Producto ${index + 1}`,
      QUANTITIES_IN_ROTATION[index % QUANTITIES_IN_ROTATION.length],
      FIRST_PRICE + index * PRICE_STEP,
      0,
      VAT_RATES_IN_ROTATION[index % VAT_RATES_IN_ROTATION.length],
    ));
}

// A document with `count` numbered lines.
export function document_with_lines(count, overrides = {}) {
  return make_document({ lines: numbered_lines(count), ...overrides });
}

// A tall logo, as the page stores it in the business data.
export function tall_logo_data_url() {
  return `data:image/jpeg;base64,${TALL_JPEG_BASE64}`;
}
