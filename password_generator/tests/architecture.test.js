// Phase 10: section 4 of docs/03-arquitectura.md against the product. The
// document says what the product does; this file takes each figure and name the
// document writes, finds it in the product and fails when the two stop saying
// the same thing. Nothing is expected from a table written here: a change made
// in both places needs no change in this file, and a change made in one place
// makes it fail.
//
// It reads the document and the product files as text, imports js/texts.js and
// opens the real page (page_driver.js) for what the page itself shows: the
// attributes of the length fields, what it saves and the text of the copy
// button. No network.
//
// Every anchor (a sentence or the paragraph that opens a table) must appear
// exactly once, in the document and in the code. If it is missing or repeated,
// the test fails and names it, so a rewritten sentence cannot make a check pass
// by checking nothing. The functions that read, find and compare are pure and
// have their own tests with invented texts.
import {
  assert_close,
  assert_equal,
  assert_throws,
  assert_true,
  test,
} from "./test_runner.js";
import { with_page } from "./page_driver.js";
import { TEXTS } from "../js/texts.js";

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

const JS_FILES = ["main.js", "animations.js", "texts.js"];
const SECTION_HEADING = "\n## 4. El producto\n";
const NAMES_START = "\n### 4.1 ";
const NAMES_END = "\n### 4.10 ";
// A table must start within this many lines of its anchor (a blank line, at
// most): otherwise the anchor does not open that table any more.
const MAX_LINES_TO_TABLE = 3;
// Not an `id`: a format, not something the page has.
const NOT_AN_ID = new Set(["#rrggbb"]);
// The notice background in the contrast table is written as the color it gives
// on the card, in prose, not as a property.
const NOTICE_BACKGROUND_LABEL = "Fondo del aviso sobre la tarjeta";
// Contrasts are cut to two decimals, never rounded up. Without this, a ratio
// that floating point leaves at 9.179999999 would be cut to 9.17.
const CUT_EPSILON = 1e-9;
const WCAG_LINEAR_THRESHOLD = 0.03928;
const PERCENT_DENOMINATOR = 100;

async function read_text(path) {
  const response = await fetch(path, { cache: "no-store" });
  assert_true(response.ok, `${path} answered ${response.status}`);
  return response.text();
}

async function read_section() {
  const document_text = (await read_text("../docs/03-arquitectura.md"))
    .replace(/\r\n/g, "\n");
  return document_text.slice(
    find_unique(document_text, SECTION_HEADING, "the title of section 4"),
  );
}

function count_occurrences(text, needle) {
  let count = 0;
  let from = text.indexOf(needle);
  while (from >= 0) {
    count += 1;
    from = text.indexOf(needle, from + 1);
  }
  return count;
}

// The position of `needle`, which must appear exactly once.
function find_unique(text, needle, label) {
  const count = count_occurrences(text, needle);
  if (count !== 1) {
    throw new Error(
      `the anchor "${label}" appears ${count} times and must appear exactly once`,
    );
  }
  return text.indexOf(needle);
}

// The match of `pattern`, which must match exactly once.
function unique_match(text, pattern, label) {
  const flags = pattern.flags.includes("g")
    ? pattern.flags
    : `${pattern.flags}g`;
  const matches = [...text.matchAll(new RegExp(pattern.source, flags))];
  if (matches.length !== 1) {
    throw new Error(
      `the anchor "${label}" appears ${matches.length} times and must appear exactly once`,
    );
  }
  return matches[0];
}

function split_row(line) {
  return line.split("|").slice(1, -1).map((cell) => cell.trim());
}

// The data rows (without header or separator) of the table that the anchor
// opens. The anchor can be the paragraph before the table or its header row.
function table_after(text, anchor, label) {
  const at = find_unique(text, anchor, label);
  const lines = text.slice(at).split("\n");
  const first = lines.slice(0, MAX_LINES_TO_TABLE).findIndex((line) =>
    line.startsWith("|")
  );
  if (first < 0) throw new Error(`no table follows the anchor "${label}"`);
  const rows = [];
  for (const line of lines.slice(first)) {
    if (!line.startsWith("|")) break;
    rows.push(split_row(line));
  }
  return rows.slice(2);
}

function backticked(cell) {
  return [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
}

function strip_ticks(cell) {
  return cell.replaceAll("`", "");
}

function strip_comments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

function strip_css_comments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "");
}

// The custom properties of the single :root block of the style sheet.
function read_root_properties(css) {
  const blocks = [
    ...strip_css_comments(css).matchAll(/:root\s*\{([^}]*)\}/g),
  ];
  if (blocks.length !== 1) {
    throw new Error(`there are ${blocks.length} :root blocks, expected one`);
  }
  const properties = new Map();
  for (
    const [, name, value] of blocks[0][1].matchAll(
      /(--[a-z0-9_]+)\s*:\s*([^;]+);/g,
    )
  ) {
    properties.set(name, value.trim());
  }
  return properties;
}

// ---------------------------------------------------------------------------
// Colors, typography and contrasts (4.9)
// ---------------------------------------------------------------------------

// Problems between the color table and the `--color_` properties of :root, in
// both directions: nothing missing and nothing extra.
function compare_colors(rows, root) {
  const problems = [];
  const documented = new Set();
  for (const cells of rows) {
    if (cells.length < 2) {
      problems.push(`a row of the color table has ${cells.length} cells`);
      continue;
    }
    const name = strip_ticks(cells[0]);
    const value = strip_ticks(cells[1]);
    if (documented.has(name)) problems.push(`${name} is in the table twice`);
    documented.add(name);
    if (!root.has(name)) {
      problems.push(`${name} is in the table but not in :root`);
    } else if (root.get(name) !== value) {
      problems.push(
        `${name}: the table says ${value}, :root says ${root.get(name)}`,
      );
    }
  }
  for (const name of root.keys()) {
    if (name.startsWith("--color_") && !documented.has(name)) {
      problems.push(`${name} is in :root but not in the table`);
    }
  }
  return problems;
}

// In each row, the first value between backticks is the one the property of
// that row has in :root.
function compare_typography(rows, root) {
  const problems = [];
  for (const cells of rows) {
    if (cells.length < 4) {
      problems.push(`a row of the typography table has ${cells.length} cells`);
      continue;
    }
    const name = strip_ticks(cells[2]);
    const value = backticked(cells[3])[0];
    if (value === undefined) {
      problems.push(`${name}: the value has no text between backticks`);
    } else if (!root.has(name)) {
      problems.push(`${name} is in the table but not in :root`);
    } else if (root.get(name) !== value) {
      problems.push(
        `${name}: the table says ${value}, :root says ${root.get(name)}`,
      );
    }
  }
  return problems;
}

// A color as [red, green, blue, alpha], channels from 0 to 255.
function parse_color(text) {
  const hex = text.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (hex) return [...hex.slice(1).map((pair) => parseInt(pair, 16)), 1];
  const rgba = text.match(
    /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/,
  );
  if (rgba) {
    return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), Number(rgba[4])];
  }
  throw new Error(`cannot read the color "${text}"`);
}

// The color a translucent foreground gives over an opaque background. It is
// not rounded: it is what the browser measures.
function blend_over(foreground_text, background_text) {
  const [red, green, blue, alpha] = parse_color(foreground_text);
  const background = parse_color(background_text);
  return [red, green, blue].map((channel, index) =>
    channel * alpha + background[index] * (1 - alpha)
  );
}

function relative_luminance(channels) {
  const [red, green, blue] = channels.map((channel) => {
    const unit = channel / 255;
    return unit <= WCAG_LINEAR_THRESHOLD
      ? unit / 12.92
      : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast_ratio(first_channels, second_channels) {
  const lights = [
    relative_luminance(first_channels),
    relative_luminance(second_channels),
  ].sort((a, b) => b - a);
  return (lights[0] + 0.05) / (lights[1] + 0.05);
}

// The ratio as the document writes it: two decimals cut, comma as separator.
function format_ratio(ratio) {
  const cut = Math.floor(ratio * PERCENT_DENOMINATOR + CUT_EPSILON) /
    PERCENT_DENOMINATOR;
  return cut.toFixed(2).replace(".", ",");
}

// The channels of the color a cell of the contrast table names.
function resolve_color_cell(cell, root) {
  if (cell.startsWith(NOTICE_BACKGROUND_LABEL)) {
    return blend_over(
      root.get("--color_notice_background"),
      root.get("--color_card"),
    );
  }
  const name = backticked(cell).find((token) => token.startsWith("--color_"));
  if (name === undefined || !root.has(name)) {
    throw new Error(`cannot find the color of "${cell}" in :root`);
  }
  return parse_color(root.get(name)).slice(0, 3);
}

function compare_contrasts(rows, root) {
  const problems = [];
  for (const cells of rows) {
    if (cells.length < 4) {
      problems.push(`a row of the contrast table has ${cells.length} cells`);
      continue;
    }
    let ratio;
    try {
      ratio = contrast_ratio(
        resolve_color_cell(cells[0], root),
        resolve_color_cell(cells[1], root),
      );
    } catch (error) {
      problems.push(error.message);
      continue;
    }
    const row_name = `${cells[0]} on ${cells[1]}`;
    if (format_ratio(ratio) !== cells[2]) {
      problems.push(
        `${row_name}: the table says ${cells[2]}, the calculation gives ${
          format_ratio(ratio)
        }`,
      );
    }
    if (/^\d+(,\d+)?$/.test(cells[3])) {
      const minimum = Number(cells[3].replace(",", "."));
      if (ratio < minimum) {
        problems.push(
          `${row_name}: ${ratio} does not reach the minimum ${cells[3]}`,
        );
      }
    } else if (!cells[3].startsWith("Ninguno")) {
      problems.push(`${row_name}: the minimum "${cells[3]}" is not a number`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Names that exist (4.1 to 4.9)
// ---------------------------------------------------------------------------

const HEX_COLOR = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

// What kind of name a piece of text between backticks is, or "other" if it is
// not one of the kinds the product can be asked about.
function classify_name(span) {
  if (/^--[a-z0-9_]+$/.test(span)) return "custom_property";
  if (HEX_COLOR.test(span) || NOT_AN_ID.has(span)) return "other";
  if (/^#[a-z_]+$/.test(span)) return "id";
  if (/^\.[a-z_]+$/.test(span)) return "css_class";
  if (/^[A-Z][A-Z0-9_]+$/.test(span)) return "constant";
  if (/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(span)) return "snake_name";
  return "other";
}

// The names the document writes that the product does not have. `product` has
// the text of the JavaScript, the style sheet and the page, without comments.
function find_missing_names(spans, product) {
  const has_word = (text, word) => new RegExp(`\\b${word}\\b`).test(text);
  const missing = [];
  for (const span of spans) {
    const kind = classify_name(span);
    const bare = span.replace(/^[#.]/, "");
    let exists = true;
    if (kind === "custom_property") {
      exists = new RegExp(`${span}\\s*:`).test(product.css);
    } else if (kind === "id") {
      exists = product.page.getElementById(bare) !== null;
    } else if (kind === "css_class") {
      exists = product.page.querySelector(span) !== null ||
        new RegExp(`\\.${bare}(?![A-Za-z0-9_-])`).test(product.css);
    } else if (kind === "constant") {
      exists = has_word(product.js, span);
    } else if (kind === "snake_name") {
      exists = has_word(product.js, span) || has_word(product.css, span) ||
        has_word(product.html, span);
    }
    if (!exists) missing.push(`${span} (${kind})`);
  }
  return missing;
}

function documented_spans(section) {
  const start = find_unique(section, NAMES_START, "the title of 4.1");
  const end = find_unique(section, NAMES_END, "the title of 4.10");
  const body = section.slice(start, end);
  return [
    ...new Set([...body.matchAll(/`([^`\n]+)`/g)].map((match) => match[1])),
  ];
}

// ---------------------------------------------------------------------------
// Tests of the rules themselves, with invented texts
// ---------------------------------------------------------------------------

test("un ancla que falta o que se repite hace fallar y se nombra", async () => {
  assert_equal(find_unique("abc def", "def", "def"), 4);
  await assert_throws(() => find_unique("abc", "zzz", "zzz anchor"));
  await assert_throws(() => find_unique("abc abc", "abc", "abc anchor"));
  try {
    find_unique("abc abc", "abc", "abc anchor");
  } catch (error) {
    assert_true(
      error.message.includes("abc anchor") &&
        error.message.includes("2 times"),
      `the message does not name the anchor and the count: ${error.message}`,
    );
  }
  assert_equal(unique_match("a=1;", /a=(\d)/, "a")[1], "1");
  await assert_throws(() => unique_match("a=1;a=2;", /a=(\d)/, "a"));
  await assert_throws(() => unique_match("b=1;", /a=(\d)/, "a"));
});

test("la lectura de una tabla da solo sus filas de datos, tras el ancla", async () => {
  const text = [
    "Otra tabla:",
    "| X | Y |",
    "|---|---|",
    "| `no` | `esa` |",
    "",
    "**Mi tabla** (ancla):",
    "",
    "| Nombre | Valor |",
    "|---|---|",
    "| `--a` | `1` |",
    "| `--b` | `2` |",
    "",
    "texto aparte",
    "| Clave | Qué |",
    "|---|---|",
    "| `uno` | cosa |",
  ].join("\n");
  const rows = table_after(text, "**Mi tabla** (ancla):", "mi tabla");
  assert_equal(JSON.stringify(rows), '[["`--a`","`1`"],["`--b`","`2`"]]');
  // The anchor can be the header row itself.
  const by_header = table_after(text, "| Clave | Qué |", "clave");
  assert_equal(JSON.stringify(by_header), '[["`uno`","cosa"]]');
  // An anchor with no table just after it, or repeated, fails.
  await assert_throws(() => table_after("ancla\n\n\n\n| a |", "ancla", "x"));
  await assert_throws(() => table_after("ancla ancla\n| a |", "ancla", "x"));
});

test("la lectura de :root ignora comentarios y exige un solo bloque", async () => {
  const css =
    "/* --hidden: 1; */\n:root {\n  --a: #fff;\n  --b: 1px 2px;\n}\n" +
    ".x { --c: 3; }";
  const properties = read_root_properties(css);
  assert_equal(properties.size, 2);
  assert_equal(properties.get("--a"), "#fff");
  assert_equal(properties.get("--b"), "1px 2px");
  assert_equal(properties.has("--hidden"), false);
  await assert_throws(() =>
    read_root_properties(":root {--a: 1;}\n:root {--b: 2;}")
  );
  await assert_throws(() => read_root_properties(".x { --a: 1; }"));
});

test("la comparación de colores marca valor distinto, fila que falta y fila que sobra", () => {
  const root = new Map([
    ["--color_one", "#111111"],
    ["--color_two", "rgba(1, 2, 3, 0.5)"],
    ["--font_size", "1rem"],
  ]);
  const good = [
    ["`--color_one`", "`#111111`", "uso"],
    ["`--color_two`", "`rgba(1, 2, 3, 0.5)`", "uso"],
  ];
  assert_equal(compare_colors(good, root).join(" | "), "");
  const different = [good[0], ["`--color_two`", "`rgba(1, 2, 3, 0.6)`", "uso"]];
  assert_true(
    compare_colors(different, root).some((problem) =>
      problem.includes("--color_two")
    ),
    "a changed value was not flagged",
  );
  assert_true(
    compare_colors([good[0]], root).some((problem) =>
      problem.includes("--color_two is in :root but not in the table")
    ),
    "a missing row was not flagged",
  );
  const extra = [...good, ["`--color_three`", "`#222222`", "uso"]];
  assert_true(
    compare_colors(extra, root).some((problem) =>
      problem.includes("--color_three is in the table but not in :root")
    ),
    "an extra row was not flagged",
  );
  assert_true(
    compare_colors([...good, good[0]], root).some((problem) =>
      problem.includes("twice")
    ),
    "a repeated row was not flagged",
  );
});

test("la comparación de tipografía usa el primer valor entre comillas invertidas", () => {
  const root = new Map([
    ["--font_size_title", "clamp(1.15rem, 5.2vw, 1.7rem)"],
    ["--font_size_input", "1rem"],
  ]);
  const good = [
    [
      "Título",
      "`.t`",
      "`--font_size_title`",
      "`clamp(1.15rem, 5.2vw, 1.7rem)`, con `x` (`0.04em`)",
    ],
    ["Campo", "`.i`", "`--font_size_input`", "`1rem`, para que iOS no amplíe"],
  ];
  assert_equal(compare_typography(good, root).join(" | "), "");
  const wrong = [good[0], [
    "Campo",
    "`.i`",
    "`--font_size_input`",
    "`2rem`, y más",
  ]];
  assert_equal(compare_typography(wrong, root).length, 1);
  const unknown = [["Otro", "`.o`", "`--font_size_none`", "`1rem`"]];
  assert_equal(compare_typography(unknown, root).length, 1);
  const no_value = [["Otro", "`.o`", "`--font_size_input`", "sin comillas"]];
  assert_equal(compare_typography(no_value, root).length, 1);
});

test("el contraste sigue WCAG 2: blanco sobre negro es 21 y se corta, no se redondea", () => {
  const white = [255, 255, 255];
  const black = [0, 0, 0];
  assert_close(contrast_ratio(white, black), 21, 1e-9);
  assert_close(contrast_ratio(black, white), 21, 1e-9);
  assert_close(contrast_ratio(white, white), 1, 1e-9);
  assert_equal(format_ratio(21), "21,00");
  assert_equal(format_ratio(8.013), "8,01");
  // Cut, not rounded: 7.999 is 7,99 and not 8,00.
  assert_equal(format_ratio(7.999), "7,99");
  assert_equal(format_ratio(9.179999999999), "9,18");
  // A known pair, calculated apart (Python, decimal, 2026-12-20): #777777 on
  // white is 4.4780..., which is cut to 4,47, not rounded to 4,48.
  assert_equal(
    format_ratio(contrast_ratio([0x77, 0x77, 0x77], white)),
    "4,47",
  );
  // A translucent color over an opaque one is not rounded.
  assert_equal(
    blend_over("rgba(255, 255, 255, 0.5)", "#000000").join(","),
    "127.5,127.5,127.5",
  );
  assert_equal(blend_over("#102030", "#ffffff").join(","), "16,32,48");
});

test("la comparación de contrastes marca una cifra vieja y un mínimo no alcanzado", () => {
  const root = new Map([
    ["--color_text", "#ffffff"],
    ["--color_card", "#000000"],
    ["--color_edge", "#777777"],
    ["--color_notice", "#ffffff"],
    ["--color_notice_background", "rgba(255, 255, 255, 0.5)"],
  ]);
  const good = [
    ["`--color_text`", "`--color_card`", "21,00", "4,5"],
    ["`--color_edge` (borde)", "`--color_card`", "4,68", "3"],
    ["`--color_edge`", "`--color_card`", "4,68", "Ninguno: decoración"],
  ];
  assert_equal(compare_contrasts(good, root).join(" | "), "");
  // A figure that went stale because a color changed.
  const stale = [["`--color_text`", "`--color_card`", "20,00", "4,5"]];
  assert_equal(compare_contrasts(stale, root).length, 1);
  // The figure is right but the minimum is not reached.
  const below = [["`--color_edge`", "`--color_card`", "4,68", "7"]];
  const below_problems = compare_contrasts(below, root);
  assert_equal(below_problems.length, 1);
  assert_true(below_problems[0].includes("does not reach"));
  // A color the table names but :root does not have.
  const unknown = [["`--color_nothing`", "`--color_card`", "1,00", "3"]];
  assert_equal(compare_contrasts(unknown, root).length, 1);
  // The notice background, in prose, is the blend over the card: 127.5 gray.
  const ratio = contrast_ratio([255, 255, 255], [127.5, 127.5, 127.5]);
  const notice = [[
    "`--color_notice` (texto)",
    `${NOTICE_BACKGROUND_LABEL} (\`#7f7f7f\`)`,
    format_ratio(ratio),
    "3",
  ]];
  assert_equal(compare_contrasts(notice, root).join(" | "), "");
});

test("la regla de nombres distingue propiedades, id, clases, constantes y nombres", () => {
  const kinds = {
    "--color_card": "custom_property",
    "#copy_status": "id",
    ".notice": "css_class",
    "STORAGE_KEY": "constant",
    "load_options": "snake_name",
    "#rrggbb": "other",
    "#2dd4bf": "other",
    "#fff": "other",
    "refresh": "other",
    "fa-solid fa-check": "other",
    "Math.random": "other",
  };
  for (const [span, kind] of Object.entries(kinds)) {
    assert_equal(classify_name(span), kind, `${span}:`);
  }
});

test("la regla de nombres marca los que el producto no tiene y deja pasar los que tiene", () => {
  const product = {
    css: ":root { --color_card: #000; }\n.notice { color: red; }",
    html: '<p id="copy_status" class="visually_hidden"></p>',
    js: 'const STORAGE_KEY = "k";\nfunction load_options() {}',
    page: new DOMParser().parseFromString(
      '<p id="copy_status" class="visually_hidden"></p>',
      "text/html",
    ),
  };
  const present = [
    "--color_card",
    "#copy_status",
    ".notice",
    ".visually_hidden",
    "STORAGE_KEY",
    "load_options",
    "#rrggbb",
    "#2dd4bf",
    "refresh",
  ];
  assert_equal(find_missing_names(present, product).join(" | "), "");
  const absent = [
    "--color_gone",
    "#gone_id",
    ".gone_class",
    "GONE_CONSTANT",
    "gone_function",
  ];
  assert_equal(find_missing_names(absent, product).length, absent.length);
  // A longer name does not stand for a shorter one: --color_card_edge is not
  // --color_card, and load_options_now is not load_options.
  assert_equal(
    find_missing_names(["--color_car", "load_option"], product).length,
    2,
  );
});

test("los nombres del documento se toman de 4.1 a 4.9, sin repetir", () => {
  const section = "intro `fuera_a`\n### 4.1 Uno\n`uno_a` y `uno_a` y `--x`\n" +
    "### 4.9 Nueve\n`nueve_a`\n### 4.10 Diez\n`fuera_b`\n";
  assert_equal(documented_spans(section).join(","), "uno_a,--x,nueve_a");
});

test("las frases de la sección 4 no se confunden con comentarios del código", () => {
  const source =
    "// Math.random in a comment\n/* innerHTML here */\nconst a = 1;";
  assert_equal(strip_comments(source).includes("Math.random"), false);
  assert_equal(strip_comments(source).includes("innerHTML"), false);
  assert_equal(strip_comments("x.innerHTML = 1;").includes("innerHTML"), true);
});

// ---------------------------------------------------------------------------
// Section 4 against the product
// ---------------------------------------------------------------------------

test("la tabla de colores de 4.9 y las propiedades --color_ de :root son las mismas", async () => {
  const section = await read_section();
  const root = read_root_properties(await read_text("../css/styles.css"));
  const rows = table_after(
    section,
    "**Colores** (propiedades de `:root`):",
    "the color table",
  );
  assert_true(rows.length > 0, "the color table has no rows");
  assert_true(root.size > 0, ":root has no properties");
  assert_equal(compare_colors(rows, root).join("\n"), "");
});

test("la tabla de tipografía de 4.9 dice el valor que cada propiedad tiene en :root", async () => {
  const section = await read_section();
  const root = read_root_properties(await read_text("../css/styles.css"));
  const rows = table_after(section, "**Tipografía.**", "the typography table");
  assert_true(rows.length > 0, "the typography table has no rows");
  assert_equal(compare_typography(rows, root).join("\n"), "");
});

test("la tabla de contrastes de 4.9 sale de los colores de :root y alcanza su mínimo", async () => {
  const section = await read_section();
  const root = read_root_properties(await read_text("../css/styles.css"));
  const rows = table_after(section, "**Contrastes.**", "the contrast table");
  assert_true(rows.length > 0, "the contrast table has no rows");
  assert_equal(compare_contrasts(rows, root).join("\n"), "");
});

test("la fila del aviso se calcula con la mezcla sin redondear: da 8,01 y no 7,98", async () => {
  // Decision of the titular, 2026-12-20: the row stays as written (8,01 with the
  // color #2e3134, which is the rounded blend and would give 7,98) and the
  // difference is an observation. The calculation uses the unrounded blend.
  const section = await read_section();
  const root = read_root_properties(await read_text("../css/styles.css"));
  const rows = table_after(section, "**Contrastes.**", "the contrast table");
  const notice_rows = rows.filter((cells) =>
    cells[1].startsWith(NOTICE_BACKGROUND_LABEL)
  );
  assert_equal(notice_rows.length, 1, "rows about the notice background:");
  const notice = notice_rows[0];
  const text = parse_color(root.get("--color_notice")).slice(0, 3);
  const unrounded = blend_over(
    root.get("--color_notice_background"),
    root.get("--color_card"),
  );
  assert_equal(format_ratio(contrast_ratio(text, unrounded)), notice[2]);
  const rounded = unrounded.map(Math.round);
  assert_true(
    format_ratio(contrast_ratio(text, rounded)) !== notice[2],
    "the rounded blend gives the same figure: the observation is no longer true",
  );
});

test("los topes de 4.4 son los de js/main.js y los de los campos de la página", async () => {
  const section = await read_section();
  const main_js = strip_comments(await read_text("../js/main.js"));
  const documented = {
    min: unique_match(section, /`MIN_LENGTH` \((\d+)\)/, "MIN_LENGTH (n)")[1],
    max: unique_match(section, /`MAX_LENGTH` \((\d+)\)/, "MAX_LENGTH (n)")[1],
    value: unique_match(
      section,
      /`DEFAULT_OPTIONS\.length` \((\d+)\)/,
      "DEFAULT_OPTIONS.length (n)",
    )[1],
  };
  const coded = {
    min:
      unique_match(main_js, /const MIN_LENGTH = (\d+);/, "const MIN_LENGTH")[1],
    max:
      unique_match(main_js, /const MAX_LENGTH = (\d+);/, "const MAX_LENGTH")[1],
    value: unique_match(
      main_js,
      /const DEFAULT_OPTIONS = \{\s*length: (\d+),/,
      "DEFAULT_OPTIONS length",
    )[1],
  };
  assert_equal(
    JSON.stringify(coded),
    JSON.stringify(documented),
    "js/main.js:",
  );
  await with_page((page) => {
    for (const id of ["length_input", "length_slider"]) {
      for (const attribute of ["min", "max", "value"]) {
        assert_equal(
          page.attribute(id, attribute),
          documented[attribute],
          `#${id} ${attribute}:`,
        );
      }
    }
  });
});

test("la clave guardada y sus seis campos de 4.5 son los que la página deja en localStorage", async () => {
  const section = await read_section();
  const main_js = strip_comments(await read_text("../js/main.js"));
  const documented_key = unique_match(
    section,
    /`STORAGE_KEY`, que vale `([a-z_]+)`/,
    "STORAGE_KEY, que vale",
  )[1];
  const coded_key = unique_match(
    main_js,
    /const STORAGE_KEY = "([^"]+)";/,
    "const STORAGE_KEY",
  )[1];
  assert_equal(coded_key, documented_key, "js/main.js:");
  const value_line = unique_match(
    section,
    /^- \*\*El valor:\*\*.*$/m,
    "El valor:",
  )[0];
  const documented_fields = backticked(value_line).sort();
  assert_true(documented_fields.length > 0, "4.5 names no saved fields");
  await with_page(() => {
    // Nothing was stored before opening the page, so what is here is its own.
    const keys = Object.keys(localStorage);
    assert_equal(keys.join(","), documented_key, "keys in localStorage:");
    const saved = JSON.parse(localStorage.getItem(documented_key));
    assert_equal(
      Object.keys(saved).sort().join(","),
      documented_fields.join(","),
      "fields of the saved object:",
    );
  });
});

test("los textos de copiar de 4.6 son los de TEXTS y los del botón de la página", async () => {
  const section = await read_section();
  const rows = table_after(
    section,
    "`copy_password` copia la variable",
    "the copy results table",
  );
  const quoted = (name) => {
    const row = rows.find((cells) => cells[0] === name);
    assert_true(row !== undefined, `the copy table has no row "${name}"`);
    return unique_match(row[1], /«([^»]+)»/, `${name}: text of the button`)[1];
  };
  const copied = quoted("Se copió");
  const failed = quoted("No se pudo");
  const idle = unique_match(
    section,
    /devuelve el botón a «([^»]+)»/,
    "devuelve el botón a",
  )[1];
  assert_equal(TEXTS.copy_idle_label, idle, "TEXTS.copy_idle_label:");
  assert_equal(TEXTS.copy_done_label, copied, "TEXTS.copy_done_label:");
  assert_equal(TEXTS.copy_failed_label, failed, "TEXTS.copy_failed_label:");
  await with_page(async (page) => {
    assert_equal(page.text("copy_label"), idle, "on opening:");
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), copied, "after copying:");
  });
  await with_page(async (page) => {
    page.block_clipboard();
    await page.click("copy_button");
    assert_equal(page.text("copy_label"), failed, "after a blocked copy:");
  });
});

test("los 2.000 ms de 4.6 son COPIED_MILLISECONDS de js/main.js", async () => {
  const section = await read_section();
  const main_js = strip_comments(await read_text("../js/main.js"));
  const documented = unique_match(
    section,
    /a los ([\d.]+) ms \(`COPIED_MILLISECONDS`\)/,
    "a los n ms (COPIED_MILLISECONDS)",
  )[1].replaceAll(".", "");
  const coded = unique_match(
    main_js,
    /const COPIED_MILLISECONDS = (\d+);/,
    "const COPIED_MILLISECONDS",
  )[1];
  assert_equal(coded, documented, "js/main.js:");
});

test("las claves de TEXTS de la tabla de 4.6 son las del objeto de js/texts.js", async () => {
  const section = await read_section();
  const rows = table_after(
    section,
    "| Clave de `TEXTS` | Qué es | Dónde se usa |",
    "the TEXTS keys table",
  );
  const documented = rows.flatMap((cells) => backticked(cells[0]));
  assert_true(documented.length > 0, "the TEXTS table names no keys");
  assert_equal(
    new Set(documented).size,
    documented.length,
    "a key is in the table twice, out of",
  );
  assert_equal(
    documented.sort().join(","),
    Object.keys(TEXTS).sort().join(","),
    "keys of TEXTS:",
  );
});

test("cada nombre entre comillas invertidas de 4.1 a 4.9 existe en el producto", async () => {
  const section = await read_section();
  const product = {
    css: strip_css_comments(await read_text("../css/styles.css")),
    html: (await read_text("../index.html")).replace(/<!--[\s\S]*?-->/g, ""),
    js: strip_comments(
      (await Promise.all(
        JS_FILES.map((name) => read_text(`../js/${name}`)),
      )).join("\n"),
    ),
  };
  product.page = new DOMParser().parseFromString(product.html, "text/html");
  const spans = documented_spans(section);
  assert_true(spans.length > 0, "4.1 to 4.9 write no names between backticks");
  assert_equal(find_missing_names(spans, product).join("\n"), "");
});

test("cuatro frases negativas de la sección 4 siguen siendo ciertas", async () => {
  const main_js = strip_comments(await read_text("../js/main.js"));
  const css = await read_text("../css/styles.css");
  assert_true(main_js.length > 0, "js/main.js is empty");
  assert_true(css.length > 0, "css/styles.css is empty");
  // 4.2 and 4.6: the password never uses Math.random and nothing is written
  // with innerHTML.
  assert_equal(
    main_js.includes("Math.random"),
    false,
    "Math.random in main.js:",
  );
  assert_equal(main_js.includes("innerHTML"), false, "innerHTML in main.js:");
  // 4.9: a single dark theme.
  assert_equal(
    css.includes("prefers-color-scheme"),
    false,
    "prefers-color-scheme:",
  );
  assert_equal(css.includes("color-scheme"), false, "color-scheme:");
});
