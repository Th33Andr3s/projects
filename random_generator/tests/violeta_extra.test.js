// Extra tests written by Violeta (independent testing, phase 4 of order 2).
// The first suite checks the rules of the draws with the real random source
// and the exact values with sources written in the test, but nothing proves
// that the page itself draws from crypto.getRandomValues: replacing the source
// of js/main.js with Math.random kept every test green (control on a copy of
// the project). These tests open the real page, replace
// crypto.getRandomValues inside the iframe with a list of numbers written
// here, and check that what the page shows comes from those numbers.
//
// Expected values, worked out by hand:
//   numbers 1 to 1.000.000.000, one number, repeats allowed:
//     limit 1e9, accepted values are below 2^32 - (2^32 mod 1e9) =
//     4.000.000.000, so 123.456.789 is kept and the result is
//     1 + 123.456.789 % 1e9 = 123.456.790.
//   die of 6 faces: 1 + 4 % 6 = 5.
//   coin: index 0 is "Cara", index 1 is "Sello".
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";

const PAGE_URL = "../index.html";
const LOAD_TIMEOUT_MS = 15000;
const NO_STORAGE = [];

function wait_for_load(frame) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("the page did not load")),
      LOAD_TIMEOUT_MS,
    );
    frame.addEventListener("load", () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

// Opens the page with reduced motion on (the result shows at once) and gives
// the body a function to feed random numbers and the document to read.
async function with_fed_page(body) {
  const saved = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    saved.push([key, localStorage.getItem(key)]);
  }
  localStorage.clear();
  const frame = document.createElement("iframe");
  frame.title = "page under test";
  frame.width = "900";
  frame.height = "700";
  frame.style.position = "absolute";
  frame.style.left = "-10000px";
  try {
    const loaded = wait_for_load(frame);
    frame.src = PAGE_URL;
    document.body.append(frame);
    await loaded;
    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    win.matchMedia = (query) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    });
    // The values the page asked for are written down, and it fails if the
    // page asks for more than were given.
    const feed = (values) => {
      let next = 0;
      Object.defineProperty(win.crypto, "getRandomValues", {
        configurable: true,
        value: (buffer) => {
          if (next >= values.length) {
            throw new Error("the page asked for more random numbers");
          }
          buffer[0] = values[next];
          next += 1;
          return buffer;
        },
      });
      return () => values.length - next;
    };
    const click = async (id) => {
      doc.getElementById(id).click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    const type = (id, text) => {
      const field = doc.getElementById(id);
      field.value = text;
      field.dispatchEvent(new win.Event("input", { bubbles: true }));
    };
    const texts = (selector) =>
      [...doc.querySelectorAll(selector)].map((item) => item.textContent);
    await body({ feed, click, type, texts, doc });
  } finally {
    frame.remove();
    localStorage.clear();
    for (const [key, value] of saved.length ? saved : NO_STORAGE) {
      localStorage.setItem(key, value);
    }
  }
}

test("los números salen de crypto.getRandomValues: 123.456.789 da 123.456.790", () =>
  with_fed_page(async (page) => {
    const left = page.feed([123456789]);
    await page.click("tab_numbers");
    page.type("numbers_minimum", "1");
    page.type("numbers_maximum", "1000000000");
    page.type("numbers_count", "1");
    await page.click("draw_numbers");
    assert_deep_equal(
      page.texts("#result_content .chip").map((text) =>
        text.replaceAll(".", "")
      ),
      ["123456790"],
    );
    assert_equal(left(), 0, "random numbers left over");
  }));

test("un dado de 6 caras sale de crypto.getRandomValues: el 4 da un 5", () =>
  with_fed_page(async (page) => {
    const left = page.feed([4]);
    await page.click("tab_dice");
    page.type("dice_count", "1");
    await page.click("roll_dice_button");
    assert_deep_equal(page.texts("#result_content .chip"), ["5"]);
    assert_equal(left(), 0, "random numbers left over");
  }));

test("la moneda sale de crypto.getRandomValues: 0 es Cara y 1 es Sello", () =>
  with_fed_page(async (page) => {
    const left = page.feed([0, 1, 1]);
    await page.click("tab_dice");
    page.type("coin_count", "3");
    await page.click("flip_coin_button");
    assert_deep_equal(
      page.texts("#result_content .chip"),
      ["Cara", "Sello", "Sello"],
    );
    assert_equal(left(), 0, "random numbers left over");
  }));
