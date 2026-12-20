// Tests of phase 9 (H-4) and of its round 1 (E-012, O-1). They read
// css/styles.css, js/animations.js and index.html as text, without network:
//
// - Outside :root, css/styles.css writes no color, size, spacing, radius,
//   shadow or duration by hand: every value is a var(--...) of :root, apart
//   from the exceptions listed below (GUIA_PROYECTOS.md D.2, rule 1).
// - The custom properties are sane: every one that is used is defined, none is
//   defined twice, none refers to itself, and none of :root is left unused.
// - The color of the 3D particles has a single source, --color_accent, which
//   js/animations.js reads.
// - index.html has no style attribute and no <style> block, which would write
//   a style outside the style sheet.
//
// What they do not check: that the value of each property is the right one
// (that is checked with screenshots when the phase is tested), nor a style
// that the JavaScript writes on an element.
//
// The expected values are written here and not imported from the code under
// test (lessons, 2026-12-07).
import { assert_equal, assert_true, test } from "./test_runner.js";

// Any var(--name) with no fallback, and the same capturing the name.
const VAR_PATTERN = /var\(--[a-z0-9_-]+\)/g;
const VAR_NAME_PATTERN = /var\((--[a-z0-9_-]+)\)/g;

// What a loose value looks like: a hexadecimal color, a color function or any
// digit (every measure, duration and number has one).
const HEX_COLOR_PATTERN = /#[0-9a-f]{3,8}\b/i;
const COLOR_FUNCTION_PATTERN =
  /\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/i;
const DIGIT_PATTERN = /\d/;

// Exceptions to the rule, approved by the titular on 2026-12-20 with the
// technical proposal of phase 9. Each one removes what it allows from the
// value; if anything with a digit is left, the declaration is loose. The ones
// with a selector or a property only apply there.
const ALLOWED_VALUES = [
  // A 0 without unit is not a design measure.
  { pattern: /(?<![\w.-])0(?![\w.%-])/g },
  // The whole container or the whole window.
  { pattern: /(?<![\w.-])100(?:%|vh|dvh)(?![\w.%-])/g },
  // The four segments of the strength bar that index.html draws.
  { property: "grid-template-columns", pattern: /repeat\(4, 1fr\)/g },
  // The two factors of flex are a share, not a measure.
  { property: "flex", pattern: /^[01] [01]\s*$/ },
  // The standard way to hide a text without taking it from screen readers.
  { selector: ".visually_hidden", property: "width", pattern: /^1px$/ },
  { selector: ".visually_hidden", property: "height", pattern: /^1px$/ },
  {
    selector: ".visually_hidden",
    property: "clip-path",
    pattern: /^inset\(50%\)$/,
  },
];

// The properties that carry no color and no size in a word: any other property
// may carry one (text-shadow, caret-color, fill...), so it can only write the
// words of ALLOWED_WORDS besides var(--...). A property that is not in this list
// is checked: adding a keyword property to the style sheet obliges to add it
// here in the same step, knowing it carries no color.
const NON_COLOR_PROPERTIES = [
  "-webkit-user-select",
  "align-items",
  "border-radius",
  "box-sizing",
  "clip-path",
  "column-gap",
  "cursor",
  "display",
  "flex",
  "flex-wrap",
  "font",
  "font-family",
  "font-size",
  "font-weight",
  "gap",
  "grid-template-columns",
  "height",
  "inset",
  "justify-content",
  "left",
  "letter-spacing",
  "line-height",
  "margin",
  "margin-bottom",
  "margin-right",
  "margin-top",
  "max-width",
  "min-height",
  "overflow",
  "overflow-wrap",
  "padding",
  "padding-block",
  "padding-top",
  "place-items",
  "pointer-events",
  "position",
  "text-align",
  "top",
  "transform",
  "transition",
  "user-select",
  "white-space",
  "width",
  "word-break",
  "z-index",
];
// The size words CSS has for a font size or a border width: a measure written
// by hand without a digit.
const SIZE_WORDS = [
  "xx-small",
  "x-small",
  "small",
  "medium",
  "large",
  "x-large",
  "xx-large",
  "xxx-large",
  "smaller",
  "larger",
  "thin",
  "thick",
];
const ALLOWED_COLOR_WORDS = [
  "solid",
  "dashed",
  "transparent",
  "none",
  "circle",
  "at",
  "radial-gradient",
  "inherit",
];

const ACCENT_PROPERTY = "--color_accent";
// The format Three.js reads without writing a warning to the console.
const HEX_SIX_PATTERN = /^#[0-9a-fA-F]{6}$/;
// The color the accent had before phase 9, written in the JavaScript.
const OLD_PARTICLE_COLOR = "2dd4bf";

async function read_text(path) {
  const response = await fetch(path, { cache: "no-store" });
  assert_true(response.ok, `${path} answered ${response.status}`);
  return response.text();
}

function strip_comments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

// The JavaScript comment that explains the color may quote an example of it, so
// the search for a color written in the code looks only at the code. The rule
// does not look inside strings: js/animations.js has no "//" inside one.
function strip_js_comments(source) {
  return strip_comments(source).replace(/\/\/.*$/gm, "");
}

// Splits a style sheet into its declarations, each with the selector of the
// block it is in (the innermost one, inside a media query), and counts the
// :root blocks. Quotes are skipped, so a ; or a { inside one does not split.
function parse_css(css) {
  const declarations = [];
  const blocks = [];
  let root_blocks = 0;
  let buffer = "";
  let quote = "";

  function flush() {
    const text = buffer.trim();
    buffer = "";
    const colon = text.indexOf(":");
    if (colon < 0 || blocks.length === 0) return;
    declarations.push({
      selector: blocks[blocks.length - 1],
      property: text.slice(0, colon).trim(),
      value: text.slice(colon + 1).trim(),
    });
  }

  for (const character of strip_comments(css)) {
    if (quote) {
      buffer += character;
      if (character === quote) quote = "";
    } else if (character === '"' || character === "'") {
      quote = character;
      buffer += character;
    } else if (character === "{") {
      const prelude = buffer.trim().replace(/\s+/g, " ");
      if (prelude === ":root") root_blocks += 1;
      blocks.push(prelude);
      buffer = "";
    } else if (character === "}") {
      flush();
      blocks.pop();
    } else if (character === ";") {
      flush();
    } else {
      buffer += character;
    }
  }
  return { declarations, root_blocks };
}

function describe(declaration) {
  return `${declaration.selector} { ${declaration.property}: ${declaration.value} }`;
}

function outside_root(declarations) {
  return declarations.filter((declaration) => declaration.selector !== ":root");
}

function is_loose(declaration) {
  let rest = declaration.value.replace(VAR_PATTERN, "");
  for (const allowed of ALLOWED_VALUES) {
    if (allowed.selector && allowed.selector !== declaration.selector) continue;
    if (allowed.property && allowed.property !== declaration.property) continue;
    rest = rest.replace(allowed.pattern, "");
  }
  return DIGIT_PATTERN.test(rest) || HEX_COLOR_PATTERN.test(rest) ||
    COLOR_FUNCTION_PATTERN.test(rest);
}

// The declarations outside :root that write a value by hand.
function find_loose_values(css) {
  return outside_root(parse_css(css).declarations).filter(is_loose)
    .map(describe);
}

function words_of(declaration) {
  return declaration.value.replace(VAR_PATTERN, "").match(/[a-z][a-z-]*/gi) ??
    [];
}

// The declarations outside :root, in a property that is not listed as carrying
// no color, with a word that is neither a var(--...) nor one of the allowed
// ones.
function find_unknown_color_words(css) {
  return outside_root(parse_css(css).declarations).filter((declaration) => {
    if (NON_COLOR_PROPERTIES.includes(declaration.property)) return false;
    return words_of(declaration).some((word) =>
      !ALLOWED_COLOR_WORDS.includes(word)
    );
  }).map(describe);
}

// The declarations outside :root that write a size with a word (large,
// medium, thick...), which the search for digits does not see.
function find_size_words(css) {
  return outside_root(parse_css(css).declarations).filter((declaration) =>
    words_of(declaration).some((word) =>
      SIZE_WORDS.includes(word.toLowerCase())
    )
  ).map(describe);
}

// What index.html writes as a style of its own: every element with a style
// attribute and every <style> block.
function find_inline_styles(html) {
  const page = new DOMParser().parseFromString(html, "text/html");
  return [
    ...[...page.querySelectorAll("[style]")].map((element) =>
      `<${element.localName} style="${element.getAttribute("style")}">`
    ),
    ...[...page.querySelectorAll("style")].map(() => "<style> block"),
  ];
}

// The problems of the custom properties: used and never defined, defined twice
// in :root, referring to itself, and defined in :root but used by nobody else.
// A property defined outside :root (--strength_color) counts as defined.
function analyse_properties(css) {
  const { declarations } = parse_css(css);
  const is_custom = (declaration) => declaration.property.startsWith("--");
  const root_names = declarations
    .filter((declaration) => declaration.selector === ":root")
    .filter(is_custom).map((declaration) => declaration.property);
  const defined = new Set([
    ...root_names,
    ...outside_root(declarations).filter(is_custom)
      .map((declaration) => declaration.property),
  ]);
  const uses = declarations.flatMap((declaration) =>
    [...declaration.value.matchAll(VAR_NAME_PATTERN)].map((match) => ({
      by: declaration.property,
      name: match[1],
    }))
  );
  const unique = (names) => [...new Set(names)];
  return {
    duplicated: unique(
      root_names.filter((name, index) => root_names.indexOf(name) !== index),
    ),
    undefined_names: unique(
      uses.map((use) => use.name).filter((name) => !defined.has(name)),
    ),
    self_referenced: unique(
      uses.filter((use) => use.by === use.name).map((use) => use.name),
    ),
    unused: unique(root_names).filter((name) =>
      !uses.some((use) => use.name === name && use.by !== name)
    ),
  };
}

test("la regla de valores sueltos marca uno de cada clase y deja pasar las excepciones", () => {
  // Negative control of the rule itself: each of these must be flagged.
  const must_flag = [
    ".a { color: #fff; }",
    ".a { color: #2dd4bf; }",
    ".a { background: rgba(251, 191, 119, 0.1); }",
    ".a { color: hsl(10, 20%, 30%); }",
    ".a { color: color-mix(in srgb, red, blue); }",
    ".a { padding: 12px; }",
    ".a { font-size: 0.9rem; }",
    ".a { transition: color 0.2s ease; }",
    ".a { border-radius: 8px; }",
    ".a { z-index: 20; }",
    ".a { line-height: 1.5; }",
    ".a { font-weight: 600; }",
    ".a { transform: scale(0.98); }",
    ".a { width: var(--size_a, 10px); }",
    ".a { margin: 0px; }",
    ".a { padding: 0 12px; }",
    // The exceptions only count where they were approved.
    ".a { width: 1px; }",
    ".visually_hidden { width: 2px; }",
    ".a { flex: 2 1 var(--size_a); }",
    ".a { grid-template-columns: repeat(3, 1fr); }",
    ".a { clip-path: inset(40%); }",
    "@media (max-height: 880px) { .a { padding: 12px; } }",
  ];
  for (const css of must_flag) {
    assert_equal(
      find_loose_values(css).length,
      1,
      `${css} was not flagged exactly once:`,
    );
  }
  // And each exception of docs/03-arquitectura.md 4.9 must pass, together with
  // the numbers that are not values.
  const must_allow = [
    "*, *::before { margin: 0; padding: 0; }",
    ".a { inset: 0; border: 0; }",
    ".a { width: 100%; height: 100%; }",
    ".a { min-height: 100vh; min-height: 100dvh; }",
    ".a { grid-template-columns: repeat(4, 1fr); }",
    ".a { flex: 1 1 var(--size_a); }",
    ".a { flex: 0 0 var(--size_a); }",
    ".visually_hidden { width: 1px; height: 1px; clip-path: inset(50%); }",
    ".a { transition: color var(--duration_a) ease; }",
    ".a { border: var(--border_a) solid transparent; }",
    ".a { border-top: var(--border_a) dashed var(--color_a); }",
    ".a { outline: var(--outline_a) solid var(--color_a); }",
    ".a { padding: var(--space_2) var(--space_3); }",
    ".a { transform: scale(var(--scale_a)); }",
    ".a { display: none !important; }",
    ".s[data-level='1'] .b span:nth-child(-n + 2) { color: var(--color_a); }",
    ".a { --strength_color: var(--color_a); }",
    "@media (max-height: 880px) { .a { padding: var(--space_6); } }",
    ".a { background: radial-gradient(circle at var(--p), var(--c), transparent var(--r)), var(--d); }",
  ];
  for (const css of must_allow) {
    assert_equal(
      find_loose_values(css).join(" | "),
      "",
      `${css} was flagged:`,
    );
  }
  // Comments are not declarations, and a ; inside a quote does not split.
  assert_equal(
    find_loose_values("/* .a { color: #fff; } */ .a { color: var(--c); }")
      .length,
    0,
  );
  assert_equal(
    find_loose_values('.a[title="x;y"] { color: #fff; }').length,
    1,
  );
});

test("css/styles.css no escribe ningún color, tamaño, espaciado, radio, sombra ni duración fuera de :root", async () => {
  const css = await read_text("../css/styles.css");
  const { declarations, root_blocks } = parse_css(css);
  assert_equal(root_blocks, 1, ":root blocks in css/styles.css:");
  const rules = outside_root(declarations);
  assert_true(
    rules.length > 0,
    "no declarations found: the rule reads nothing",
  );
  assert_equal(
    find_loose_values(css).join(" | "),
    "",
    "values written by hand outside :root:",
  );
});

test("la regla de los colores con nombre deja pasar solo las palabras permitidas", () => {
  const must_flag = [
    ".a { color: red; }",
    ".a { background: white; }",
    ".a { background-color: black; }",
    ".a { border: var(--b) solid red; }",
    ".a { border-left: var(--b) solid tomato; }",
    ".a { outline: var(--b) solid blue; }",
    ".a { box-shadow: var(--b) gray; }",
    ".a { accent-color: green; }",
    ".a { background: radial-gradient(circle at var(--p), red, transparent); }",
    // Every other property that can carry a color (E-012).
    ".a { text-shadow: 0 0 var(--space_2) red; }",
    ".a { caret-color: red; }",
    ".a { fill: red; }",
    ".a { stroke: red; }",
    ".a { text-decoration-color: red; }",
    ".a { text-decoration: underline red; }",
    ".a { column-rule: var(--b) solid red; }",
    ".a { --strength_color: red; }",
  ];
  for (const css of must_flag) {
    assert_equal(
      find_unknown_color_words(css).length,
      1,
      `${css} was not flagged exactly once:`,
    );
  }
  const must_allow = [
    ".a { color: var(--c); }",
    ".a { border: var(--b) solid transparent; }",
    ".a { border-top: var(--b) dashed var(--c); }",
    ".a { border: 0; }",
    ".a { outline: var(--b) solid var(--c); }",
    ".a { background: none; }",
    ".a { color: inherit; }",
    ".a { text-shadow: var(--shadow_a); caret-color: var(--c); fill: var(--c); }",
    ".a { text-decoration: none; }",
    ".a { border-radius: var(--radius_a); }",
    ".a { background: radial-gradient(circle at var(--p), var(--c), transparent var(--r)), var(--d); }",
    // A word in a property listed as carrying no color is not this rule's
    // business.
    ".a { display: flex; align-items: center; cursor: pointer; }",
    ".a { transition: transform var(--d) ease; font: inherit; }",
  ];
  for (const css of must_allow) {
    assert_equal(
      find_unknown_color_words(css).join(" | "),
      "",
      `${css} was flagged:`,
    );
  }
});

test("css/styles.css solo usa palabras de color permitidas fuera de :root", async () => {
  const css = await read_text("../css/styles.css");
  assert_equal(
    find_unknown_color_words(css).join(" | "),
    "",
    "color words outside the allowed list:",
  );
  // Guard: the list of properties without color must not hide the whole sheet.
  const checked = outside_root(parse_css(css).declarations).filter(
    (declaration) => !NON_COLOR_PROPERTIES.includes(declaration.property),
  );
  assert_true(
    checked.length > 20,
    `only ${checked.length} declarations are checked for color words`,
  );
});

test("la regla de las palabras de tamaño marca una medida escrita con palabra", () => {
  const must_flag = [
    ".a { font-size: large; }",
    ".a { font-size: medium; }",
    ".a { font-size: xx-small; }",
    ".a { font-size: smaller; }",
    ".a { border: medium solid var(--c); }",
    ".a { border-width: thick; }",
    ".a { outline: thin solid var(--c); }",
    ".a { --space_2: large; }",
    // CSS does not tell upper from lower case (E-013).
    ".a { font-size: LARGE; }",
    ".a { font-size: Large; }",
    ".a { border-width: Thick; }",
    ".a { FONT-SIZE: X-Large; }",
  ];
  for (const css of must_flag) {
    assert_equal(
      find_size_words(css).length,
      1,
      `${css} was not flagged exactly once:`,
    );
  }
  const must_allow = [
    ".a { font-size: var(--font_size_note); }",
    ".a { font: inherit; }",
    ".a { display: flex; text-align: center; }",
    ".a { font-variant: small-caps; }",
    ".a { padding: var(--space_2); }",
  ];
  for (const css of must_allow) {
    assert_equal(find_size_words(css).join(" | "), "", `${css} was flagged:`);
  }
});

test("css/styles.css no escribe ninguna medida con palabra fuera de :root", async () => {
  const css = await read_text("../css/styles.css");
  assert_equal(
    find_size_words(css).join(" | "),
    "",
    "size words outside :root:",
  );
});

test("la regla de los estilos de index.html marca un atributo style y un bloque style", () => {
  const must_flag = [
    '<p style="color:red">x</p>',
    '<p style="">x</p>',
    "<style>p { color: red; }</style>",
    '<style media="print">p { margin: 0; }</style>',
    '<svg><g style="fill:red"></g></svg>',
    '<body style="margin:0"><p>x</p></body>',
  ];
  for (const html of must_flag) {
    assert_true(
      find_inline_styles(html).length >= 1,
      `${html} was not flagged`,
    );
  }
  // Two on one page are two findings.
  assert_equal(
    find_inline_styles('<p style="a:b"></p><style></style>').length,
    2,
  );
  const must_allow = [
    '<link rel="stylesheet" href="./css/styles.css"><p class="notice">x</p>',
    '<p data-style="x">x</p>',
    '<p class="style">x</p>',
    '<script type="module" src="./js/main.js"></script>',
  ];
  for (const html of must_allow) {
    assert_equal(find_inline_styles(html).join(" | "), "", `${html} flagged:`);
  }
});

test("index.html no tiene atributos style ni bloques style", async () => {
  const html = await read_text("../index.html");
  assert_true(
    html.includes('href="./css/styles.css"'),
    "index.html does not link the style sheet: the rule reads nothing",
  );
  assert_equal(
    find_inline_styles(html).join(" | "),
    "",
    "styles written in index.html:",
  );
});

test("la regla de las propiedades marca la indefinida, la repetida, la que se refiere a sí misma y la sin usar", () => {
  const healthy = ":root { --a: 1px; --b: var(--a); } .x { width: var(--b); }";
  const clean = analyse_properties(healthy);
  assert_equal(
    JSON.stringify(clean),
    JSON.stringify({
      duplicated: [],
      undefined_names: [],
      self_referenced: [],
      unused: [],
    }),
  );
  // A property defined outside :root counts as defined.
  assert_equal(
    analyse_properties(
      ":root { --a: red; } .s { --c: var(--a); } .s span { color: var(--c); }",
    ).undefined_names.length,
    0,
  );
  assert_equal(
    analyse_properties(":root { --a: 1px; } .x { width: var(--b); }")
      .undefined_names.join(),
    "--b",
  );
  assert_equal(
    analyse_properties(":root { --a: 1px; --a: 2px; } .x { width: var(--a); }")
      .duplicated.join(),
    "--a",
  );
  assert_equal(
    analyse_properties(":root { --a: var(--a); } .x { width: var(--a); }")
      .self_referenced.join(),
    "--a",
  );
  // A property that only refers to itself is also unused.
  assert_equal(
    analyse_properties(":root { --a: var(--a); } .x { width: 1px; }")
      .unused.join(),
    "--a",
  );
  assert_equal(
    analyse_properties(":root { --a: 1px; --b: 2px; } .x { width: var(--a); }")
      .unused.join(),
    "--b",
  );
});

test("las propiedades de css/styles.css están definidas una vez, usadas y sin referirse a sí mismas", async () => {
  const css = await read_text("../css/styles.css");
  const found = analyse_properties(css);
  assert_equal(found.undefined_names.join(" "), "", "used but not defined:");
  assert_equal(found.duplicated.join(" "), "", "defined twice in :root:");
  assert_equal(found.self_referenced.join(" "), "", "referring to itself:");
  assert_equal(found.unused.join(" "), "", "defined in :root and not used:");
  // Guard: the rule must have read something.
  const { declarations } = parse_css(css);
  assert_true(
    declarations.filter((declaration) => declaration.selector === ":root")
      .length > 0,
    "no declarations in :root: the rule reads nothing",
  );
});

test("el color de las partículas se define una vez: --color_accent, que js/animations.js lee", async () => {
  const source = await read_text("../js/animations.js");
  const code = strip_js_comments(source);
  assert_true(code.length > 0, "no code found: the rule reads nothing");
  assert_true(
    !code.toLowerCase().includes(OLD_PARTICLE_COLOR),
    `js/animations.js still writes ${OLD_PARTICLE_COLOR}`,
  );
  assert_true(
    code.includes(`"${ACCENT_PROPERTY}"`),
    `js/animations.js does not read ${ACCENT_PROPERTY}`,
  );
  assert_true(
    code.includes("getComputedStyle"),
    "js/animations.js does not read the computed style",
  );
  const { declarations } = parse_css(await read_text("../css/styles.css"));
  const accent = declarations.filter((declaration) =>
    declaration.selector === ":root" && declaration.property === ACCENT_PROPERTY
  );
  assert_equal(accent.length, 1, `${ACCENT_PROPERTY} definitions in :root:`);
  assert_true(
    HEX_SIX_PATTERN.test(accent[0].value),
    `${ACCENT_PROPERTY} is "${
      accent[0].value
    }": Three.js needs # and six hexadecimal digits`,
  );
  // Comments are not code: a color quoted in one does not count, in any form.
  assert_equal(
    strip_js_comments('// "#2dd4bf"\n/* 0x2dd4bf */\nconst a = 1;')
      .trim(),
    "const a = 1;",
  );
  assert_true(
    strip_js_comments("const c = 0x2dd4bf; // x").includes(OLD_PARTICLE_COLOR),
  );
  // The format rule itself: what Three.js reads quietly, and what it does not.
  assert_true(HEX_SIX_PATTERN.test("#2dd4bf"));
  assert_true(!HEX_SIX_PATTERN.test("#2db"));
  assert_true(!HEX_SIX_PATTERN.test("rgb(45, 212, 191)"));
  assert_true(!HEX_SIX_PATTERN.test(" #2dd4bf"));
  assert_true(!HEX_SIX_PATTERN.test("var(--other)"));
});
