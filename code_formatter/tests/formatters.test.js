// Tests of js/formatters.js: the common cleaning, the language detection and the
// CSS, HTML and SQL formatters. The functions are pure, so they are imported
// as they are.
//
// The expected values are the check values of docs/03-arquitectura.md, 4.6,
// worked out by hand from the rules of 4.1 to 4.5. Nothing is computed with the
// code under test. Each case that goes beyond 4.6 says which rule it comes from.
import { assert_deep_equal, assert_equal, test } from "./test_runner.js";
import { detect_language, format_code } from "../js/formatters.js";

const TWO = "  ";
const FOUR = "    ";
const TAB = "\t";
// The page shows "Listo" only when the warning is null.
const NO_WARNING = null;
// Docs 4.1 and the code: the indentation stops growing at 40 levels.
const MAX_INDENT_LEVELS = 40;
// A depth that no real code reaches and that no browser's call stack holds.
const TOO_DEEP_LEVELS = 20000;
const TOO_DEEP_MESSAGE =
  "el código tiene demasiados niveles anidados para formatearlo, así que se deja como estaba";

function format(language, text, overrides = {}) {
  return format_code(text, language, {
    mode: "format",
    indent: TWO,
    uppercase_keywords: true,
    ...overrides,
  });
}

function minify(language, text, overrides = {}) {
  return format(language, text, { mode: "minify", ...overrides });
}

function leading_spaces(text) {
  return text.split("\n").map((line) => line.length - line.trimStart().length);
}

// ---------------------------------------------------------------------------
// 4.1 Common cleaning and the Text language
// ---------------------------------------------------------------------------

test("texto: saltos de línea, espacios al final, líneas en blanco seguidas y bordes (4.6)", () => {
  assert_deep_equal(format("text", "hola  \r\n\r\n\r\nmundo \t\n"), {
    text: "hola\n\nmundo",
    warning: NO_WARNING,
  });
});

test("texto: un \\r suelto también es un salto de línea", () => {
  assert_equal(format("text", "a\rb\r\rc").text, "a\nb\n\nc");
});

test("texto: la sangría del inicio de línea no se toca, solo las tabulaciones pasan a la elegida", () => {
  assert_equal(format("text", "\tuno\n\t\tdos").text, "  uno\n    dos");
  assert_equal(
    format("text", "\tuno\n\t\tdos", { indent: FOUR }).text,
    "    uno\n        dos",
  );
  // With the tab chosen nothing is converted: there is no way to know how many
  // spaces make one tab (docs 4.1).
  assert_equal(
    format("text", "  uno\n    dos", { indent: TAB }).text,
    "  uno\n    dos",
  );
  assert_equal(format("text", "a\tb").text, "a\tb");
});

test("texto: sin nada que limpiar queda igual, y el vacío queda vacío", () => {
  assert_equal(format("text", "una línea").text, "una línea");
  assert_equal(format("text", "").text, "");
  assert_equal(format("text", " \n\t\n  ").text, "");
});

// ---------------------------------------------------------------------------
// 4.5 Language detection
// ---------------------------------------------------------------------------

test("detección: los cinco casos de 4.6", () => {
  assert_equal(detect_language("<p>x</p>"), "html");
  assert_equal(detect_language("select 1"), "sql");
  assert_equal(detect_language("a{b:c}"), "css");
  assert_equal(detect_language("hola mundo"), "text");
  assert_equal(detect_language("x = { a: 1 }"), "text");
});

test("detección: las nueve primeras palabras de SQL, en cualquier mayúscula", () => {
  for (
    const word of [
      "SELECT",
      "INSERT",
      "UPDATE",
      "DELETE",
      "CREATE",
      "ALTER",
      "DROP",
      "WITH",
      "EXPLAIN",
    ]
  ) {
    assert_equal(detect_language(`${word} x`), "sql", word);
    assert_equal(detect_language(`${word.toLowerCase()} x`), "sql", word);
  }
  assert_equal(detect_language("MERGE INTO t"), "text");
});

test("detección: HTML pide empezar por < y tener un >", () => {
  assert_equal(detect_language("  <div>"), "html");
  assert_equal(detect_language("<"), "text");
  assert_equal(detect_language("<a"), "text");
  assert_equal(detect_language("< a >"), "html");
});

test("detección: SQL salta los comentarios del principio", () => {
  assert_equal(detect_language("-- nota\nselect 1"), "sql");
  assert_equal(detect_language("/* nota */ select 1"), "sql");
});

test("detección: CSS con arroba, con comentario delante, con una pseudoclase y sin la llave de cierre", () => {
  assert_equal(detect_language("@media x{a:b}"), "css");
  // The parenthesis of a media query is not a pseudo-class: only the at sign
  // lets this head pass as a selector.
  assert_equal(
    detect_language("@media (min-width: 600px) { a { b: c } }"),
    "css",
  );
  assert_equal(detect_language("  /* c */ a{b:c}"), "css");
  assert_equal(detect_language("a:not(.b){c:d}"), "css");
  // The closing brace is not required (docs 4.5, rule 3).
  assert_equal(detect_language("a { color: red;"), "css");
  assert_equal(detect_language("a{b:"), "css");
});

test("detección: no es CSS si no hay selector, ni dos puntos tras la llave, ni código de programación", () => {
  assert_equal(detect_language("a{"), "text");
  assert_equal(detect_language("a{b}"), "text");
  assert_equal(detect_language("{a:b}"), "text");
  assert_equal(detect_language("function f() {x: 1;}"), "text");
  assert_equal(detect_language(""), "text");
});

// ---------------------------------------------------------------------------
// 4.2 CSS
// ---------------------------------------------------------------------------

const CSS_SAMPLE = 'a{color:red;background:url("a b.png")}p,span{margin:0}';
const CSS_SAMPLE_FORMATTED = [
  "a {",
  "  color: red;",
  '  background: url("a b.png");',
  "}",
  "",
  "p,",
  "span {",
  "  margin: 0;",
  "}",
].join("\n");

test("css: el caso de 4.6 con 2 espacios", () => {
  assert_deep_equal(format("css", CSS_SAMPLE), {
    text: CSS_SAMPLE_FORMATTED,
    warning: NO_WARNING,
  });
});

test("css: el caso de 4.6 minificado conserva el espacio de la cadena", () => {
  assert_deep_equal(minify("css", CSS_SAMPLE), {
    text: CSS_SAMPLE,
    warning: NO_WARNING,
  });
});

test("css: con 4 espacios y con tabulación", () => {
  assert_equal(
    format("css", "a{b:c}", { indent: FOUR }).text,
    "a {\n    b: c;\n}",
  );
  assert_equal(
    format("css", "a{b:c}", { indent: TAB }).text,
    "a {\n\tb: c;\n}",
  );
});

test("css: @media con el bloque interno en doble sangría (4.6)", () => {
  assert_equal(
    format("css", "@media (max-width: 600px) { .card { padding: 8px } }").text,
    [
      "@media (max-width: 600px) {",
      "  .card {",
      "    padding: 8px;",
      "  }",
      "}",
    ].join("\n"),
  );
});

test("css: un comentario entre dos reglas se conserva en su línea (4.6)", () => {
  assert_equal(
    format("css", "a{x:1}/* nota */b{y:2}").text,
    "a {\n  x: 1;\n}\n\n/* nota */\nb {\n  y: 2;\n}",
  );
});

test("css: una arroba sin bloque lleva punto y coma, y una línea en blanco la separa de la regla siguiente", () => {
  assert_equal(
    format("css", '@import "a.css";a{b:c}').text,
    '@import "a.css";\n\na {\n  b: c;\n}',
  );
});

test("css: una arroba sin bloque que sigue a una llave de cierre lleva una línea en blanco antes", () => {
  assert_equal(
    format("css", "a{b:c}@import url(x);d{e:f}").text,
    "a {\n  b: c;\n}\n\n@import url(x);\n\nd {\n  e: f;\n}",
  );
});

test("css: las comas dentro de paréntesis y de corchetes no parten el selector ni el valor", () => {
  assert_equal(
    format("css", "a{color:rgb(0, 0, 0)}b>c,d{x:y}").text,
    "a {\n  color: rgb(0, 0, 0);\n}\n\nb>c,\nd {\n  x: y;\n}",
  );
  assert_equal(
    format("css", 'a[x="1,2"],b{c:d}').text,
    'a[x="1,2"],\nb {\n  c: d;\n}',
  );
});

test("css: lo que va en cadenas, en comentarios y en url() sin comillas sale intacto", () => {
  assert_equal(
    format("css", 'a{content:"x;}  y"}').text,
    'a {\n  content: "x;}  y";\n}',
  );
  assert_equal(
    format("css", "a{content:'a  b'}").text,
    "a {\n  content: 'a  b';\n}",
  );
  assert_equal(
    format("css", "a{b:c;/*  dos  espacios; {  */d:e}").text,
    "a {\n  b: c;\n  /*  dos  espacios; {  */\n  d: e;\n}",
  );
  assert_equal(
    format("css", "a{background:url(data:image/png;base64,AA==)}").text,
    "a {\n  background: url(data:image/png;base64,AA==);\n}",
  );
  assert_equal(
    format("css", 'a{content:"\\"  x"}').text,
    'a {\n  content: "\\"  x";\n}',
  );
  assert_equal(
    minify("css", 'a{content:"a  b";b:url( x  y )}').text,
    'a{content:"a  b";b:url( x  y )}',
  );
});

test("css: minificado quita los comentarios, salvo los de licencia /*! */, y el último ;", () => {
  assert_equal(
    minify("css", "/*! lic */a{color:red;/* gone */}").text,
    "/*! lic */a{color:red}",
  );
  assert_equal(
    minify("css", "a , b { c : d ; e : f ; }").text,
    "a,b{c:d;e:f}",
  );
  assert_equal(
    minify("css", "@media (max-width: 1px) { a { b: c } }").text,
    "@media (max-width: 1px){a{b:c}}",
  );
  assert_equal(
    minify("css", "a{color:rgb(0, 0, 0)}").text,
    "a{color:rgb(0,0,0)}",
  );
});

test("css: una declaración sin valor y una sin dos puntos se escriben como vienen", () => {
  assert_equal(format("css", "a{b:}").text, "a {\n  b:;\n}");
  assert_equal(format("css", "a{b}").text, "a {\n  b;\n}");
});

test("css: avisos del plan, con su línea y el resultado cerrado (4.6)", () => {
  assert_deep_equal(format("css", "a { color: red;"), {
    text: "a {\n  color: red;\n}",
    warning: { line: 1, message: "hay una llave sin cerrar desde la línea 1" },
  });
  assert_deep_equal(format("css", "a { color: red; } }"), {
    text: "a {\n  color: red;\n}",
    warning: {
      line: 1,
      message: "sobra una llave de cierre en la línea 1",
    },
  });
});

test("html: con una etiqueta sin cerrar y otra sobrante, avisa la de la línea más temprana", () => {
  assert_deep_equal(format("html", "<div>\n</span>").warning, {
    line: 1,
    message: "falta cerrar `<div>` abierto en la línea 1",
  });
});

test("sql: con un paréntesis sobrante y otro sin cerrar, avisa el de la línea más temprana", () => {
  assert_deep_equal(format("sql", "select a)\nfrom (b").warning, {
    line: 1,
    message: "sobra un paréntesis de cierre en la línea 1",
  });
});

test("css: avisos en otras líneas, y el de la línea más temprana si hay varios", () => {
  assert_equal(
    format("css", "a{}\n\n}").warning.message,
    "sobra una llave de cierre en la línea 3",
  );
  assert_equal(
    format("css", "a{\n\nb{\nc:d").warning.message,
    "hay una llave sin cerrar desde la línea 1",
  );
  // A string stops at the end of its line, so the brace closes on line 3.
  assert_deep_equal(format("css", 'a{}\nb{c:"x\n}').warning, {
    line: 2,
    message: "hay una cadena sin cerrar en la línea 2",
  });
  // The same string with no closing brace gives two warnings: the brace of
  // line 1 is the earliest and is the one reported.
  assert_deep_equal(format("css", 'a{\nc:"x').warning, {
    line: 1,
    message: "hay una llave sin cerrar desde la línea 1",
  });
  assert_deep_equal(format("css", "a{}\n/* x").warning, {
    line: 2,
    message: "hay un comentario sin cerrar desde la línea 2",
  });
  // Two warnings: a stray brace on line 1 and an unclosed string on line 3.
  // The one of the earliest line is the one reported.
  assert_deep_equal(format("css", '}\na{}\nb{c:"x').warning, {
    line: 1,
    message: "sobra una llave de cierre en la línea 1",
  });
});

test("css: un comentario sin cerrar se conserva hasta el final", () => {
  assert_equal(
    format("css", "a{x:1} /* abc").text,
    "a {\n  x: 1;\n}\n\n/* abc",
  );
});

test("css: las llaves dentro de una cadena no cuentan para el aviso", () => {
  assert_equal(format("css", 'a{content:"}"}').warning, NO_WARNING);
  assert_equal(format("css", 'a{content:"{"}').warning, NO_WARNING);
});

// ---------------------------------------------------------------------------
// 4.3 HTML
// ---------------------------------------------------------------------------

const HTML_SAMPLE =
  "<div><p>Hola <b>mundo</b></p><ul><li>a</li><li>b</li></ul></div>";
const HTML_SAMPLE_FORMATTED = [
  "<div>",
  "  <p>Hola <b>mundo</b></p>",
  "  <ul>",
  "    <li>a</li>",
  "    <li>b</li>",
  "  </ul>",
  "</div>",
].join("\n");

test("html: el caso de 4.6 formateado y minificado (vuelve al original)", () => {
  assert_deep_equal(format("html", HTML_SAMPLE), {
    text: HTML_SAMPLE_FORMATTED,
    warning: NO_WARNING,
  });
  assert_deep_equal(minify("html", HTML_SAMPLE), {
    text: HTML_SAMPLE,
    warning: NO_WARNING,
  });
});

test("html: <pre> conserva sus espacios y su salto en los dos modos (4.6)", () => {
  const pre = "<pre>  dos\n espacios</pre>";
  assert_equal(format("html", pre).text, pre);
  assert_equal(minify("html", pre).text, pre);
});

test("html: el > dentro de un atributo de una etiqueta de bloque no la parte", () => {
  const block = '<div data-x="a > b"><p>x</p></div>';
  assert_equal(
    format("html", block).text,
    '<div data-x="a > b">\n  <p>x</p>\n</div>',
  );
  assert_equal(minify("html", block).text, block);
});

test("html: <ul> y <ol> van en su propia línea aunque tengan texto suelto", () => {
  assert_equal(
    format("html", "<div>a <ul>x</ul> b</div>").text,
    "<div>\n  a\n  <ul>x</ul>\n  b\n</div>",
  );
  assert_equal(
    format("html", "<div>a <ol>x</ol> b</div>").text,
    "<div>\n  a\n  <ol>x</ol>\n  b\n</div>",
  );
});

test("html: el > dentro de un atributo con comillas no parte la etiqueta (4.6)", () => {
  const image = '<img src="a.png" alt="x > y">';
  assert_equal(format("html", image).text, image);
  assert_equal(minify("html", image).text, image);
  assert_equal(
    format("html", `<div>${image}</div>`).text,
    `<div>${image}</div>`,
  );
});

test("html: los atributos salen como entraron (orden, comillas, espacios internos)", () => {
  const link = `<a   href="x"   class='y  z'  data-n=3 >t</a>`;
  assert_equal(format("html", `<div>${link}</div>`).text, `<div>${link}</div>`);
});

test("html: </div> cierra el <p> sin cerrar, sin aviso (4.6)", () => {
  assert_deep_equal(format("html", "<div><p>Hola</div>"), {
    text: "<div>\n  <p>Hola\n</div>",
    warning: NO_WARNING,
  });
});

test("html: avisos de 4.6", () => {
  assert_deep_equal(format("html", "<div><p>Hola").warning, {
    line: 1,
    message: "falta cerrar `<div>` abierto en la línea 1",
  });
  assert_deep_equal(format("html", "<p>Hola</p></div>"), {
    text: "<p>Hola</p>\n</div>",
    warning: {
      line: 1,
      message: "sobra una etiqueta de cierre `</div>` en la línea 1",
    },
  });
});

test("html: avisos en otras líneas, comentario sin cerrar y etiqueta sin cerrar", () => {
  assert_deep_equal(format("html", "<div>x</div>\n<p>y</p>\n</span>").warning, {
    line: 3,
    message: "sobra una etiqueta de cierre `</span>` en la línea 3",
  });
  assert_deep_equal(format("html", "<div>\n\n<section>\n<p>x</p>").warning, {
    line: 1,
    message: "falta cerrar `<div>` abierto en la línea 1",
  });
  assert_deep_equal(format("html", "<p>a</p>\n<!-- x").warning, {
    line: 2,
    message: "hay un comentario sin cerrar desde la línea 2",
  });
  assert_deep_equal(format("html", "<p>a</p>\n<b").warning, {
    line: 2,
    message: "hay una etiqueta sin cerrar en la línea 2",
  });
  assert_deep_equal(format("html", "<p>a</p>\n</b>").warning, {
    line: 2,
    message: "sobra una etiqueta de cierre `</b>` en la línea 2",
  });
});

test("html: las etiquetas que el HTML deja sin cerrar no dan aviso", () => {
  assert_equal(format("html", "<ul><li>a<li>b</ul>").warning, NO_WARNING);
  assert_equal(
    format("html", "<table><tr><td>a<td>b<tr><td>c</table>").warning,
    NO_WARNING,
  );
  assert_equal(format("html", "<p>a<p>b").warning, NO_WARNING);
});

test("html: script, style, textarea y comentarios salen sin cambiar una letra", () => {
  assert_equal(
    format(
      "html",
      "<div><!-- hi --><script>var a  =  1;\n  b</script><style>a{ }</style><textarea>  x\n y</textarea></div>",
    ).text,
    [
      "<div>",
      "  <!-- hi -->",
      "  <script>var a  =  1;",
      "  b</script>",
      "  <style>a{ }</style>",
      "  <textarea>  x",
      " y</textarea>",
      "</div>",
    ].join("\n"),
  );
  const raw =
    "<div><script>if (a < b) {  x  }</script><style>p>a{  c:d  }</style></div>";
  assert_equal(
    minify("html", raw).text,
    raw,
  );
});

test("html: el minificado quita comentarios, salvo los condicionales, y reduce los espacios", () => {
  assert_equal(
    minify(
      "html",
      "<div>\n<!--[if IE]>x<![endif]--><!-- gone -->a  b\n\n\n\nc</div>",
    )
      .text,
    "<div><!--[if IE]>x<![endif]-->a b c</div>",
  );
  assert_equal(
    minify("html", "<ul>\n  <li>a</li>\n  <li>b</li>\n</ul>").text,
    "<ul><li>a</li><li>b</li></ul>",
  );
  assert_equal(
    minify("html", "<p>uno   <b>dos</b>   tres</p>").text,
    "<p>uno <b>dos</b> tres</p>",
  );
});

test("html: una etiqueta desconocida va en su línea solo si ya estaba sola (4.4.1)", () => {
  assert_equal(
    format("html", "<div><span>a</span>\n<mi-boton>x</mi-boton></div>").text,
    "<div>\n  <span>a</span>\n  <mi-boton>x</mi-boton>\n</div>",
  );
  assert_equal(
    format("html", "<div>texto <mi-boton>x</mi-boton> fin</div>").text,
    "<div>texto <mi-boton>x</mi-boton> fin</div>",
  );
});

test("html: una línea en blanco entre bloques se conserva, una sola", () => {
  assert_equal(
    format("html", "<div>\n<p>a</p>\n\n\n\n<p>b</p>\n</div>").text,
    "<div>\n  <p>a</p>\n\n  <p>b</p>\n</div>",
  );
});

test("html: el DOCTYPE y las etiquetas vacías no abren nivel", () => {
  assert_equal(
    format(
      "html",
      "<!DOCTYPE html><html><head><meta charset=utf-8><title>t</title></head><body><br><hr><img src=a></body></html>",
    ).text,
    [
      "<!DOCTYPE html>",
      "<html>",
      "  <head>",
      "    <meta charset=utf-8>",
      "    <title>t</title>",
      "  </head>",
      "  <body>",
      "    <br>",
      "    <hr>",
      "    <img src=a>",
      "  </body>",
      "</html>",
    ].join("\n"),
  );
});

test("html: con 4 espacios, con tabulación, y un < suelto es texto", () => {
  assert_equal(
    format("html", "<div><p>x</p></div>", { indent: FOUR }).text,
    "<div>\n    <p>x</p>\n</div>",
  );
  assert_equal(
    format("html", "<div><p>x</p></div>", { indent: TAB }).text,
    "<div>\n\t<p>x</p>\n</div>",
  );
  assert_equal(format("html", "<p>a < b</p>").text, "<p>a < b</p>");
});

// ---------------------------------------------------------------------------
// 4.4 SQL
// ---------------------------------------------------------------------------

const SQL_SAMPLE = "select a,b from t where x=1 and y='a b' order by a";
const SQL_SAMPLE_FORMATTED = [
  "SELECT",
  "  a,",
  "  b",
  "FROM t",
  "WHERE x = 1",
  "  AND y = 'a b'",
  "ORDER BY a",
].join("\n");

test("sql: el caso de 4.6 con mayúsculas", () => {
  assert_deep_equal(format("sql", SQL_SAMPLE), {
    text: SQL_SAMPLE_FORMATTED,
    warning: NO_WARNING,
  });
});

test("sql: el caso de 4.6 minificado, y sin la casilla las palabras se quedan en minúscula", () => {
  assert_deep_equal(minify("sql", SQL_SAMPLE), {
    text: "SELECT a, b FROM t WHERE x = 1 AND y = 'a b' ORDER BY a",
    warning: NO_WARNING,
  });
  assert_equal(
    format("sql", SQL_SAMPLE, { uppercase_keywords: false }).text,
    "select\n  a,\n  b\nfrom t\nwhere x = 1\n  and y = 'a b'\norder by a",
  );
  assert_equal(
    minify("sql", SQL_SAMPLE, { uppercase_keywords: false }).text,
    "select a, b from t where x = 1 and y = 'a b' order by a",
  );
});

test("sql: la subconsulta con sangría y JOIN al nivel de FROM, con ON sangrado (4.6)", () => {
  assert_equal(
    format("sql", "select * from (select id from t) s join u on u.id=s.id")
      .text,
    [
      "SELECT *",
      "FROM (",
      "  SELECT id",
      "  FROM t",
      ") s",
      "JOIN u",
      "  ON u.id = s.id",
    ].join("\n"),
  );
});

test("sql: las cadenas, los identificadores entre comillas y los nombres nunca se tocan", () => {
  assert_equal(
    format("sql", "select 'select  from', \"Col  Name\", `x y` from t").text,
    "SELECT\n  'select  from',\n  \"Col  Name\",\n  `x y`\nFROM t",
  );
  assert_equal(
    format("sql", "select 'it''s' from Tabla").text,
    "SELECT 'it''s'\nFROM Tabla",
  );
});

test("sql: COUNT solo pasa a mayúscula con paréntesis, y una palabra con punto no se toca", () => {
  assert_equal(
    format("sql", "select count(*), count from t").text,
    "SELECT\n  COUNT(*),\n  count\nFROM t",
  );
  assert_equal(
    format("sql", "select t.key, t.name from t").text,
    "SELECT\n  t.key,\n  t.name\nFROM t",
  );
});

test("sql: las cinco funciones (MIN, MAX, SUM, AVG y COUNT) pasan a mayúscula con paréntesis", () => {
  assert_equal(
    format("sql", "select min(a), max(b), sum(c), avg(d), count(e) from t")
      .text,
    "SELECT\n  MIN(a),\n  MAX(b),\n  SUM(c),\n  AVG(d),\n  COUNT(e)\nFROM t",
  );
});

test("sql: IN con paréntesis, BETWEEN con su AND, CASE con cada WHEN en su línea", () => {
  assert_equal(
    format("sql", "select a from t where x in (1,2)").text,
    "SELECT a\nFROM t\nWHERE x IN (1, 2)",
  );
  assert_equal(
    format("sql", "select a from t where x between 1 and 2 and y=3").text,
    "SELECT a\nFROM t\nWHERE x BETWEEN 1 AND 2\n  AND y = 3",
  );
  assert_equal(
    format("sql", "select case when a=1 then 2 else 3 end from t").text,
    "SELECT CASE\n  WHEN a = 1 THEN 2\n  ELSE 3\nEND\nFROM t",
  );
});

test("sql: varias sentencias, con una línea en blanco entre ellas", () => {
  assert_equal(
    format("sql", "select 1; select 2;").text,
    "SELECT 1;\n\nSELECT 2;",
  );
  assert_equal(
    minify("sql", "select 1;  select 2 ;").text,
    "SELECT 1;\nSELECT 2;",
  );
});

test("sql: CREATE TABLE con una columna por línea, y INSERT, UPDATE y DELETE", () => {
  assert_equal(
    format("sql", "create table t(id int primary key, name text)").text,
    "CREATE TABLE t (\n  id int PRIMARY KEY,\n  name text\n)",
  );
  assert_equal(
    format("sql", "insert into t (a,b) values (1,2)").text,
    "INSERT INTO t (a, b)\nVALUES (1, 2)",
  );
  assert_equal(
    format("sql", "update t set a=1, b=2 where id=3").text,
    "UPDATE t\nSET\n  a = 1,\n  b = 2\nWHERE id = 3",
  );
  assert_equal(
    format("sql", "delete from t where a=1").text,
    "DELETE FROM t\nWHERE a = 1",
  );
});

test("sql: el comentario de línea no deja pegado lo que sigue, y el minificado quita los comentarios", () => {
  assert_equal(
    format("sql", "select t.key from t -- c\nwhere a in (1,2)").text,
    "SELECT t.key\nFROM t -- c\nWHERE a IN (1, 2)",
  );
  assert_equal(
    minify("sql", "select a -- c\nfrom t /* d */ where b=1").text,
    "SELECT a FROM t WHERE b = 1",
  );
});

test("sql: un signo de número no se separa, y los operadores de dos letras se juntan", () => {
  assert_equal(
    format("sql", "select a from t where x=-1 and y<>2 and z>=3").text,
    "SELECT a\nFROM t\nWHERE x = -1\n  AND y <> 2\n  AND z >= 3",
  );
});

test("sql: avisos con su línea (paréntesis, cadena y comentario)", () => {
  assert_deep_equal(format("sql", "select 1\nfrom (a").warning, {
    line: 2,
    message: "hay un paréntesis sin cerrar desde la línea 2",
  });
  assert_deep_equal(format("sql", "select a)\nfrom t").warning, {
    line: 1,
    message: "sobra un paréntesis de cierre en la línea 1",
  });
  assert_deep_equal(format("sql", "select 1;\nselect 'a").warning, {
    line: 2,
    message: "hay una cadena sin cerrar desde la línea 2",
  });
  assert_deep_equal(format("sql", "select 1;\nselect a /* x").warning, {
    line: 2,
    message: "hay un comentario sin cerrar desde la línea 2",
  });
});

test("sql: lo que queda abierto no se cierra por cuenta propia", () => {
  assert_equal(format("sql", "select (a from t").text, "SELECT (a FROM t");
  assert_equal(format("sql", "select 'abc").text, "SELECT 'abc");
  assert_equal(format("sql", "select a /* x").text, "SELECT a /* x");
});

// ---------------------------------------------------------------------------
// Idempotence (4.6): formatting what is already formatted changes nothing
// ---------------------------------------------------------------------------

test("idempotencia: formatear lo ya formateado no cambia nada, en CSS, HTML y SQL", () => {
  const samples = {
    css: [
      CSS_SAMPLE,
      "@media (max-width: 600px) { .card { padding: 8px } }",
      "a{x:1}/* nota */b{y:2}",
      'a{content:"x;}  y";background:url(data:a;b)}',
      "a{color:rgb(0, 0, 0)}b>c,d{x:y}",
    ],
    html: [
      HTML_SAMPLE,
      "<div><!-- hi --><script>var a  =  1;\n  b</script><textarea>  x\n y</textarea></div>",
      "<!DOCTYPE html><html><head><meta charset=utf-8><title>t</title></head><body><p>a<b>b</b></p></body></html>",
      "<div>\n<p>a</p>\n\n\n<p>b</p>\n</div>",
    ],
    sql: [
      SQL_SAMPLE,
      "select * from (select id from t) s join u on u.id=s.id",
      "select case when a=1 then 2 else 3 end from t; select 2;",
      "create table t(id int primary key, name text)",
      "select t.key from t -- c\nwhere a in (1,2)",
      "with x as (select 1) select * from x",
    ],
  };
  for (const [language, list] of Object.entries(samples)) {
    for (const indent of [TWO, FOUR, TAB]) {
      for (const sample of list) {
        const once = format(language, sample, { indent }).text;
        const twice = format(language, once, { indent }).text;
        assert_equal(
          twice,
          once,
          `${language} con sangría ${JSON.stringify(indent)}: ${sample}`,
        );
      }
    }
  }
});

test("idempotencia: el minificado de lo ya minificado tampoco cambia", () => {
  for (
    const [language, sample] of [
      ["css", CSS_SAMPLE],
      ["html", HTML_SAMPLE],
      ["sql", SQL_SAMPLE],
    ]
  ) {
    const once = minify(language, sample).text;
    assert_equal(minify(language, once).text, once, language);
  }
});

// ---------------------------------------------------------------------------
// The indentation stops growing at 40 levels (the edge and one beyond)
// ---------------------------------------------------------------------------

// The indentation of a line at depth `depth` is two spaces per level, up to 40.
function expected_indent(depth) {
  return 2 * Math.min(depth, MAX_INDENT_LEVELS);
}

function css_levels(count) {
  return "a{".repeat(count) + "x:1" + "}".repeat(count);
}

// `count` blocks, one inside the other: the opening lines are at depths
// 0..count-1, the declaration at depth count, and the closing lines go back.
function expected_css_indents(count) {
  const indents = [];
  for (let depth = 0; depth < count; depth += 1) {
    indents.push(expected_indent(depth));
  }
  indents.push(expected_indent(count));
  for (let depth = count - 1; depth >= 0; depth -= 1) {
    indents.push(expected_indent(depth));
  }
  return indents;
}

test("tope de sangría en CSS: 41 niveles (el borde) llegan a 80 espacios, 42 (uno más) se quedan en 80", () => {
  for (const count of [MAX_INDENT_LEVELS + 1, MAX_INDENT_LEVELS + 2]) {
    const result = format("css", css_levels(count));
    assert_equal(result.warning, NO_WARNING);
    assert_deep_equal(
      leading_spaces(result.text),
      expected_css_indents(count),
      `${count} niveles`,
    );
  }
});

test("tope de sangría en CSS: 39 y 40 niveles no se tocan", () => {
  for (const count of [MAX_INDENT_LEVELS - 1, MAX_INDENT_LEVELS]) {
    assert_deep_equal(
      leading_spaces(format("css", css_levels(count)).text),
      expected_css_indents(count),
      `${count} niveles`,
    );
  }
});

// A div inside a div, `count` levels, with a text in the innermost one. That
// one is written in a single line: <div>x</div>.
function expected_html_indents(count) {
  const indents = [];
  for (let depth = 0; depth < count; depth += 1) {
    indents.push(expected_indent(depth));
  }
  for (let depth = count - 2; depth >= 0; depth -= 1) {
    indents.push(expected_indent(depth));
  }
  return indents;
}

test("tope de sangría en HTML: 41 niveles llegan a 80 espacios y 42 se quedan en 80", () => {
  for (const count of [MAX_INDENT_LEVELS + 1, MAX_INDENT_LEVELS + 2]) {
    const html = "<div>".repeat(count) + "x" + "</div>".repeat(count);
    const result = format("html", html);
    assert_equal(result.warning, NO_WARNING);
    assert_deep_equal(
      leading_spaces(result.text),
      expected_html_indents(count),
      `${count} niveles`,
    );
  }
});

// `select * from (` repeated: each level writes two lines ("SELECT *" and
// "FROM (") at its depth, the next level goes one deeper, the innermost
// "select 1" is at depth `count`, and each ")" goes back up.
function expected_sql_indents(count) {
  const indents = [];
  for (let depth = 0; depth < count; depth += 1) {
    indents.push(expected_indent(depth), expected_indent(depth));
  }
  indents.push(expected_indent(count));
  for (let depth = count - 1; depth >= 0; depth -= 1) {
    indents.push(expected_indent(depth));
  }
  return indents;
}

test("tope de sangría en SQL: 41 niveles llegan a 80 espacios y 42 se quedan en 80", () => {
  for (const count of [MAX_INDENT_LEVELS + 1, MAX_INDENT_LEVELS + 2]) {
    const sql = "select * from (".repeat(count) + "select 1" +
      ")".repeat(count);
    const result = format("sql", sql);
    assert_equal(result.warning, NO_WARNING);
    assert_deep_equal(
      leading_spaces(result.text),
      expected_sql_indents(count),
      `${count} niveles`,
    );
  }
});

test("tope de sangría con tabulación: más allá de 40 niveles no sigue creciendo", () => {
  const result = format("css", css_levels(MAX_INDENT_LEVELS + 2), {
    indent: TAB,
  });
  const tabs = result.text.split("\n").map((line) =>
    line.length - line.replace(/^\t+/, "").length
  );
  assert_equal(Math.max(...tabs), MAX_INDENT_LEVELS);
  assert_equal(tabs[MAX_INDENT_LEVELS], MAX_INDENT_LEVELS);
  assert_equal(tabs[MAX_INDENT_LEVELS + 1], MAX_INDENT_LEVELS);
});

// ---------------------------------------------------------------------------
// Too deep to format (4.4.1)
// ---------------------------------------------------------------------------

test("anidación excesiva en HTML: se devuelve sin cambios y con el aviso, sin línea", () => {
  const html = "<div>".repeat(TOO_DEEP_LEVELS) + "x" +
    "</div>".repeat(TOO_DEEP_LEVELS);
  const result = format("html", html);
  assert_equal(result.text, html);
  assert_deep_equal(result.warning, {
    line: null,
    message: TOO_DEEP_MESSAGE,
  });
});

test("anidación excesiva en SQL: se devuelve sin cambios y con el aviso, sin línea", () => {
  const sql = "select * from (".repeat(TOO_DEEP_LEVELS) + "select 1" +
    ")".repeat(TOO_DEEP_LEVELS);
  const result = format("sql", sql);
  assert_equal(result.text, sql);
  assert_deep_equal(result.warning, {
    line: null,
    message: TOO_DEEP_MESSAGE,
  });
});

test("anidación excesiva: el texto que se devuelve lleva los saltos de línea normalizados", () => {
  const html = "<div>\r\n".repeat(TOO_DEEP_LEVELS) + "x" +
    "</div>".repeat(TOO_DEEP_LEVELS);
  const result = format("html", html);
  assert_equal(result.text, html.replaceAll("\r\n", "\n"));
});

test("anidación excesiva: CSS no usa la pila y se formatea completo", () => {
  const result = format("css", css_levels(TOO_DEEP_LEVELS));
  assert_equal(result.warning, NO_WARNING);
  assert_equal(result.text.split("\n").length, 2 * TOO_DEEP_LEVELS + 1);
});
