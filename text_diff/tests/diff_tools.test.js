// Tests of js/diff_tools.js: the comparison, folding and the unified diff.
//
// The expected values come from docs/03-arquitectura.md, section 4.7 (worked
// out by hand when the project was designed) and from counting by hand. The
// random properties use two small checkers written here (a diff applier and a
// longest common subsequence), which do not import anything from js/.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
  TEST_SEED,
} from "./test_runner.js";
import {
  build_unified_diff,
  compare_texts,
  fold_rows,
} from "../js/diff_tools.js";

const PLAIN = { ignore_spaces: false, ignore_case: false };
const SPACES = { ignore_spaces: true, ignore_case: false };
const CASE = { ignore_spaces: false, ignore_case: true };
const BOTH = { ignore_spaces: true, ignore_case: true };
const HEADER = "--- antes\n+++ despues\n";
const NO_NEWLINE = "\\ No newline at end of file";

// One short string per row, so a whole result reads in one line.
function summary(rows) {
  return rows.map((row) => {
    if (row.type === "equal") {
      return `= ${row.a_number}>${row.b_number} ${row.a_text}`;
    }
    if (row.type === "removed") return `- ${row.a_number} ${row.a_text}`;
    if (row.type === "added") return `+ ${row.b_number} ${row.b_text}`;
    return `~ ${row.a_number}>${row.b_number} ${row.a_text} | ${row.b_text}`;
  });
}

function lines_text(count, make_line) {
  return Array.from({ length: count }, (_, index) => make_line(index)).join(
    "\n",
  );
}

// The best of three runs, in milliseconds (one run can be slowed by the machine).
function best_of_three(body) {
  let best = Infinity;
  for (let run = 0; run < 3; run += 1) {
    const start = performance.now();
    body();
    best = Math.min(best, performance.now() - start);
  }
  return best;
}

// ---------------------------------------------------------------------------
// The values of check of the architecture (4.7)
// ---------------------------------------------------------------------------

test("a b c contra a c d: dos cambios, +1, −1 y 2 iguales", () => {
  const result = compare_texts("a\nb\nc", "a\nc\nd", PLAIN);
  assert_deep_equal(summary(result.rows), [
    "= 1>1 a",
    "- 2 b",
    "= 3>2 c",
    "+ 3 d",
  ]);
  assert_deep_equal(result.stats, {
    changes: 2,
    added: 1,
    removed: 1,
    equal: 2,
  });
  assert_deep_equal(result.changes, [
    { number: 1, first_row: 1, last_row: 1 },
    { number: 2, first_row: 3, last_row: 3 },
  ]);
  assert_equal(result.rows[1].change, 1);
  assert_equal(result.rows[3].change, 2);
  assert_equal(result.equality, null);
  assert_equal(result.truncated, false);
});

test("hola mundo contra hola mundo cruel: ' cruel' agregado y nada quitado", () => {
  const result = compare_texts("hola mundo", "hola mundo cruel", PLAIN);
  assert_equal(result.rows.length, 1);
  const [row] = result.rows;
  assert_equal(row.type, "modified");
  assert_deep_equal(row.old_parts, [{ text: "hola mundo", changed: false }]);
  assert_deep_equal(row.new_parts, [
    { text: "hola mundo", changed: false },
    { text: " cruel", changed: true },
  ]);
});

test("El gato come contra El perro come: solo gato y perro cambian", () => {
  const [row] = compare_texts("El gato come", "El perro come", PLAIN).rows;
  assert_equal(row.type, "modified");
  assert_deep_equal(row.old_parts, [
    { text: "El ", changed: false },
    { text: "gato", changed: true },
    { text: " come", changed: false },
  ]);
  assert_deep_equal(row.new_parts, [
    { text: "El ", changed: false },
    { text: "perro", changed: true },
    { text: " come", changed: false },
  ]);
});

test("x = 1; contra y = 2; se parecen poco: líneas enteras, sin resaltado", () => {
  const [row] = compare_texts("x = 1;", "y = 2;", PLAIN).rows;
  assert_equal(row.type, "modified");
  assert_equal(row.old_parts, null);
  assert_equal(row.new_parts, null);
  assert_equal(row.a_text, "x = 1;");
  assert_equal(row.b_text, "y = 2;");
});

test("textos iguales: sin cambios y la razón de ser iguales", () => {
  const same = compare_texts("a\nb", "a\nb", PLAIN);
  assert_deep_equal(same.stats, { changes: 0, added: 0, removed: 0, equal: 2 });
  assert_equal(same.changes.length, 0);
  assert_equal(same.equality, "exact");
  assert_equal(compare_texts("Hola", "hola", PLAIN).equality, null);
  assert_equal(compare_texts("Hola", "hola", CASE).equality, "case");
  assert_equal(compare_texts("a  b ", "a b", PLAIN).equality, null);
  assert_equal(compare_texts("a  b ", "a b", SPACES).equality, "spaces");
  assert_equal(compare_texts("A  b ", "a b", BOTH).equality, "spaces_and_case");
  // With both options on, the one that is enough is the one reported.
  assert_equal(compare_texts("a  b ", "a b", BOTH).equality, "spaces");
  assert_equal(compare_texts("Hola", "hola", BOTH).equality, "case");
  assert_equal(compare_texts("a", "a", BOTH).equality, "exact");
  assert_equal(compare_texts("", "", PLAIN).equality, "exact");
  assert_equal(compare_texts("", "", PLAIN).rows.length, 0);
});

test("vacío contra a b: dos agregadas en un cambio; a b contra vacío: dos quitadas", () => {
  const added = compare_texts("", "a\nb", PLAIN);
  assert_deep_equal(summary(added.rows), ["+ 1 a", "+ 2 b"]);
  assert_deep_equal(added.stats, {
    changes: 1,
    added: 2,
    removed: 0,
    equal: 0,
  });
  const removed = compare_texts("a\nb", "", PLAIN);
  assert_deep_equal(summary(removed.rows), ["- 1 a", "- 2 b"]);
  assert_deep_equal(removed.stats, {
    changes: 1,
    added: 0,
    removed: 2,
    equal: 0,
  });
});

test("a con salto final contra a sin él: la misma línea y 'iguales salvo el salto final'", () => {
  const result = compare_texts("a\n", "a", PLAIN);
  assert_deep_equal(summary(result.rows), ["= 1>1 a"]);
  assert_equal(result.equality, "newline");
  assert_equal(result.changes.length, 0);
  // The unified diff does show it, with the mark on the side that lacks it.
  assert_equal(
    build_unified_diff(result),
    `${HEADER}@@ -1,1 +1,1 @@\n-a\n+a\n${NO_NEWLINE}\n`,
  );
  // The other way round the mark goes after the line that is removed.
  assert_equal(
    build_unified_diff(compare_texts("a", "a\n", PLAIN)),
    `${HEADER}@@ -1,1 +1,1 @@\n-a\n${NO_NEWLINE}\n+a\n`,
  );
});

test("la regla de deslizar deja el cambio en g() { y }", () => {
  const result = compare_texts("f() {\n}\n", "f() {\n}\ng() {\n}\n", PLAIN);
  assert_deep_equal(summary(result.rows), [
    "= 1>1 f() {",
    "= 2>2 }",
    "+ 3 g() {",
    "+ 4 }",
  ]);
});

test("la regla de deslizar también corre un bloque quitado hacia abajo", () => {
  const result = compare_texts("a\nb\nb\nc", "a\nb\nc", PLAIN);
  assert_deep_equal(summary(result.rows), [
    "= 1>1 a",
    "= 2>2 b",
    "- 3 b",
    "= 4>3 c",
  ]);
});

test("deslizar: un bloque agregado al principio baja hasta la llave de cierre", () => {
  // Without the rule, the added "}" would stay before "c"; with it, the block
  // ends with the "}" that closes the new part.
  const result = compare_texts("c\n}", "}\nc\n}\n}", PLAIN);
  assert_deep_equal(summary(result.rows), [
    "+ 1 }",
    "= 1>2 c",
    "= 2>3 }",
    "+ 4 }",
  ]);
});

test("deslizar: un bloque agregado pegado a uno quitado no se corre", () => {
  // The removed "{" and the added lines are one change that is not a pure
  // block, so the equal "}" at the end stays where it is.
  const result = compare_texts("{\n}", "}\n}\na\na\na\n}", PLAIN);
  assert_deep_equal(summary(result.rows), [
    "~ 1>1 { | }",
    "+ 2 }",
    "+ 3 a",
    "+ 4 a",
    "+ 5 a",
    "= 2>6 }",
  ]);
});

test("el diff de a..h contra a..E..h: un bloque @@ -2,7 +2,7 @@ con tres líneas de contexto", () => {
  const before = "a\nb\nc\nd\ne\nf\ng\nh";
  const after = "a\nb\nc\nd\nE\nf\ng\nh";
  const body = " b\n c\n d\n-e\n+E\n f\n g\n h\n";
  // Without a final line break, the last line carries the mark.
  assert_equal(
    build_unified_diff(compare_texts(before, after, PLAIN)),
    `${HEADER}@@ -2,7 +2,7 @@\n${body}${NO_NEWLINE}\n`,
  );
  // With it, there is no mark.
  assert_equal(
    build_unified_diff(compare_texts(`${before}\n`, `${after}\n`, PLAIN)),
    `${HEADER}@@ -2,7 +2,7 @@\n${body}`,
  );
});

test("dos cambios con 6 líneas iguales entre ellos van en un bloque; con 7, en dos", () => {
  const middle = (count) =>
    Array.from({ length: count }, (_, index) => `e${index + 1}`).join("\n");
  const make = (count) => [
    `a1\n${middle(count)}\na2\n`,
    `b1\n${middle(count)}\nb2\n`,
  ];
  const [before_six, after_six] = make(6);
  assert_equal(
    build_unified_diff(compare_texts(before_six, after_six, PLAIN)),
    `${HEADER}@@ -1,8 +1,8 @@\n-a1\n+b1\n e1\n e2\n e3\n e4\n e5\n e6\n-a2\n+b2\n`,
  );
  const [before_seven, after_seven] = make(7);
  assert_equal(
    build_unified_diff(compare_texts(before_seven, after_seven, PLAIN)),
    `${HEADER}@@ -1,4 +1,4 @@\n-a1\n+b1\n e1\n e2\n e3\n@@ -6,4 +6,4 @@\n e5\n e6\n e7\n-a2\n+b2\n`,
  );
});

test("el diff con dos bloques numera el segundo contando las líneas agregadas del primero", () => {
  const numbers = Array.from({ length: 20 }, (_, index) => `l${index + 1}`);
  const before = numbers.join("\n");
  const after = ["new", ...numbers.slice(0, 19), "X"].join("\n");
  assert_equal(
    build_unified_diff(compare_texts(before, after, PLAIN)),
    `${HEADER}@@ -1,3 +1,4 @@\n+new\n l1\n l2\n l3\n` +
      `@@ -17,4 +18,4 @@\n l17\n l18\n l19\n-l20\n${NO_NEWLINE}\n+X\n${NO_NEWLINE}\n`,
  );
});

test("el diff cuando un lado no tiene líneas, cuando son iguales y con quitadas y agregadas", () => {
  assert_equal(
    build_unified_diff(compare_texts("", "x\n", PLAIN)),
    `${HEADER}@@ -0,0 +1,1 @@\n+x\n`,
  );
  assert_equal(
    build_unified_diff(compare_texts("", "x", PLAIN)),
    `${HEADER}@@ -0,0 +1,1 @@\n+x\n${NO_NEWLINE}\n`,
  );
  assert_equal(
    build_unified_diff(compare_texts("x\n", "", PLAIN)),
    `${HEADER}@@ -1,1 +0,0 @@\n-x\n`,
  );
  // Equal texts: only the header.
  assert_equal(
    build_unified_diff(compare_texts("a\nb\n", "a\nb\n", PLAIN)),
    HEADER,
  );
  assert_equal(build_unified_diff(compare_texts("", "", PLAIN)), HEADER);
  assert_equal(
    build_unified_diff(compare_texts("a\nb\n", "a\n", PLAIN)),
    `${HEADER}@@ -1,2 +1,1 @@\n a\n-b\n`,
  );
  // A modification is written as all its removed lines and then all its added ones.
  assert_equal(
    build_unified_diff(compare_texts("a\nb\n", "x\ny\nz\n", PLAIN)),
    `${HEADER}@@ -1,2 +1,3 @@\n-a\n-b\n+x\n+y\n+z\n`,
  );
});

test("un salto de línea CRLF o CR cuenta como \\n", () => {
  assert_equal(compare_texts("a\r\nb", "a\nb", PLAIN).equality, "exact");
  assert_equal(compare_texts("a\rb", "a\nb", PLAIN).equality, "exact");
  assert_equal(compare_texts("a\r\nb\r\n", "a\nb\n", PLAIN).equality, "exact");
  // A final empty line is a line.
  assert_deep_equal(summary(compare_texts("a\n\n", "a\n", PLAIN).rows), [
    "= 1>1 a",
    "- 2 ",
  ]);
});

// ---------------------------------------------------------------------------
// What is shown is the text as written (D-05)
// ---------------------------------------------------------------------------

test("con Ignorar espacios las líneas salen como se escribieron", () => {
  const result = compare_texts("  a  b \nx\n", "a b\ny\n", SPACES);
  assert_deep_equal(summary(result.rows), [
    "= 1>1   a  b ",
    "~ 2>2 x | y",
  ]);
  assert_equal(result.rows[0].b_text, "a b");
  // The line that is "equal" is written with the text of the first side.
  assert_equal(
    build_unified_diff(result),
    `${HEADER}@@ -1,2 +1,2 @@\n   a  b \n-x\n+y\n`,
  );
  // Tabs and runs of spaces are one space; a non-breaking space is not.
  assert_equal(compare_texts("a\t\tb", "a b", SPACES).equality, "spaces");
  assert_equal(compare_texts("a\u{a0}b", "a b", SPACES).equality, null);
});

test("con Ignorar mayúsculas las líneas salen como se escribieron", () => {
  const result = compare_texts("Hola\nÉ", "hola\né", CASE);
  assert_equal(result.equality, "case");
  assert_equal(result.rows[0].a_text, "Hola");
  assert_equal(result.rows[0].b_text, "hola");
  assert_equal(result.rows[1].a_text, "É");
  assert_equal(result.rows[1].b_text, "é");
});

test("el resaltado por palabras también respeta las opciones y muestra el texto original", () => {
  const [spaces] = compare_texts("a  b", "a b c", SPACES).rows;
  assert_deep_equal(spaces.old_parts, [{ text: "a  b", changed: false }]);
  assert_deep_equal(spaces.new_parts, [
    { text: "a b", changed: false },
    { text: " c", changed: true },
  ]);
  const [case_row] = compare_texts("Hola Mundo", "hola mundo cruel", CASE).rows;
  assert_deep_equal(case_row.old_parts, [{
    text: "Hola Mundo",
    changed: false,
  }]);
  assert_deep_equal(case_row.new_parts, [
    { text: "hola mundo", changed: false },
    { text: " cruel", changed: true },
  ]);
});

// ---------------------------------------------------------------------------
// Folding ("Solo cambios")
// ---------------------------------------------------------------------------

function equal_row(number) {
  return { type: "equal", a_number: number, b_number: number };
}

function rows_with_runs(...parts) {
  // parts: numbers are runs of equal rows; "change" is one modified row
  const rows = [];
  for (const part of parts) {
    if (part === "change") rows.push({ type: "modified" });
    else {for (let count = 0; count < part; count += 1) {
        rows.push(equal_row(rows.length + 1));
      }}
  }
  return rows;
}

function shape(items) {
  return items.map((item) =>
    item.type === "fold"
      ? `fold:${item.key}:${item.count}`
      : item.type === "equal"
      ? "e"
      : "m"
  ).join(" ");
}

test("plegar: tres líneas de contexto junto a cada cambio y el resto en un pliegue", () => {
  const rows = rows_with_runs(10, "change", 10);
  const items = fold_rows(rows, new Set());
  // The run at the start has context only on the side of the change.
  assert_equal(shape(items), "fold:0:7 e e e m e e e fold:11:7");
  assert_equal(items[0].rows.length, 7);
  assert_equal(items[0].rows[0], rows[0]);
  assert_equal(items[8].rows[0], rows[14]);
});

test("plegar: un tramo de 6 o menos no se pliega y uno de 7 sí, entre dos cambios", () => {
  assert_equal(
    shape(fold_rows(rows_with_runs("change", 6, "change"), new Set())),
    "m e e e e e e m",
  );
  assert_equal(
    shape(fold_rows(rows_with_runs("change", 7, "change"), new Set())),
    "m e e e fold:1:1 e e e m",
  );
});

test("plegar: al inicio o al final, un tramo de 6 no se pliega y uno de 7 deja 3", () => {
  assert_equal(
    shape(fold_rows(rows_with_runs(6, "change"), new Set())),
    "e e e e e e m",
  );
  assert_equal(
    shape(fold_rows(rows_with_runs(7, "change"), new Set())),
    "fold:0:4 e e e m",
  );
  assert_equal(
    shape(fold_rows(rows_with_runs("change", 6), new Set())),
    "m e e e e e e",
  );
  assert_equal(
    shape(fold_rows(rows_with_runs("change", 7), new Set())),
    "m e e e fold:1:4",
  );
});

test("plegar: un pliegue abierto (su clave está en expanded) no se pliega", () => {
  const rows = rows_with_runs(10, "change", 10);
  assert_equal(
    shape(fold_rows(rows, new Set([0]))),
    "e e e e e e e e e e m e e e fold:11:7",
  );
  assert_equal(
    shape(fold_rows(rows, new Set([0, 11]))),
    "e e e e e e e e e e m e e e e e e e e e e",
  );
});

test("plegar y desplegar no pierde renglones (con un resultado real)", () => {
  const before = lines_text(40, (index) => `line ${index}`);
  const after = lines_text(
    40,
    (index) => (index % 13 === 0 ? `changed ${index}` : `line ${index}`),
  );
  const { rows } = compare_texts(before, after, PLAIN);
  const folded = fold_rows(rows, new Set());
  const flattened = folded.flatMap((item) =>
    item.type === "fold" ? item.rows : [item]
  );
  assert_deep_equal(
    flattened.map((row) => row.index),
    rows.map((row) => row.index),
  );
  assert_true(folded.some((item) => item.type === "fold"));
});

// ---------------------------------------------------------------------------
// The limits, right at the edge and one unit beyond
// ---------------------------------------------------------------------------

test("tope de 3.000 ediciones: 1.500 contra 1.500 distintas se alinean, 1.500 contra 1.501 no", () => {
  const side = (prefix, count) =>
    lines_text(count, (index) => `${prefix}${index}`);
  const at_limit = compare_texts(side("a", 1500), side("b", 1500), PLAIN);
  assert_equal(at_limit.truncated, false);
  assert_deep_equal(at_limit.stats, {
    changes: 1,
    added: 1500,
    removed: 1500,
    equal: 0,
  });
  const over = compare_texts(side("a", 1500), side("b", 1501), PLAIN);
  assert_equal(over.truncated, true);
  // They are shown as one removed block and one added block.
  assert_deep_equal(over.stats, {
    changes: 1,
    added: 1501,
    removed: 1500,
    equal: 0,
  });
});

test("dos textos de 3.000 líneas sin nada en común: aviso y menos de un segundo", () => {
  const before = lines_text(3000, (index) => `izquierda ${index}`);
  const after = lines_text(3000, (index) => `derecha ${index}`);
  let result;
  const elapsed = best_of_three(() => {
    result = compare_texts(before, after, PLAIN);
  });
  assert_equal(result.truncated, true);
  assert_deep_equal(result.stats, {
    changes: 1,
    added: 3000,
    removed: 3000,
    equal: 0,
  });
  assert_true(
    elapsed < 1000,
    `took ${Math.round(elapsed)} ms (the limit is 1000)`,
  );
});

test("12.000 líneas con 6.000 cambios repartidos se alinean con puntos fijos, sin aviso", () => {
  const before = lines_text(12000, (index) => `line ${index}`);
  const after = lines_text(
    12000,
    (index) => index % 2 === 0 ? `changed ${index}` : `line ${index}`,
  );
  let result;
  const elapsed = best_of_three(() => {
    result = compare_texts(before, after, PLAIN);
  });
  assert_equal(result.truncated, false);
  assert_deep_equal(result.stats, {
    changes: 6000,
    added: 6000,
    removed: 6000,
    equal: 6000,
  });
  assert_equal(result.rows[0].type, "modified");
  assert_equal(result.rows[1].type, "equal");
  assert_true(
    elapsed < 1000,
    `took ${Math.round(elapsed)} ms (the limit is 1000)`,
  );
});

test("20.000 líneas con 200 cambios repartidos se comparan en menos de un segundo", () => {
  const before = lines_text(20000, (index) => `line ${index}`);
  const after = lines_text(
    20000,
    (index) => index % 100 === 50 ? `changed ${index}` : `line ${index}`,
  );
  let result;
  const elapsed = best_of_three(() => {
    result = compare_texts(before, after, PLAIN);
  });
  assert_deep_equal(result.stats, {
    changes: 200,
    added: 200,
    removed: 200,
    equal: 19800,
  });
  assert_true(
    elapsed < 1000,
    `took ${Math.round(elapsed)} ms (the limit is 1000)`,
  );
});

test("parecido mínimo de 40 %: con 40 % se resalta y con 39 % no", () => {
  const shared = (length) => "a".repeat(length);
  // Words of 40 + 60 characters: the shared word is 40 of the 100 that count.
  const [forty] = compare_texts(
    `${shared(40)} ${"b".repeat(60)}`,
    `${shared(40)} ${"c".repeat(60)}`,
    PLAIN,
  ).rows;
  assert_true(forty.old_parts !== null, "40 % should be highlighted");
  // 39 of 100.
  const [thirty_nine] = compare_texts(
    `${shared(39)} ${"b".repeat(61)}`,
    `${shared(39)} ${"c".repeat(61)}`,
    PLAIN,
  ).rows;
  assert_equal(thirty_nine.old_parts, null);
  assert_equal(thirty_nine.new_parts, null);
});

test("líneas de solo signos se comparan por los signos y las de solo espacios no se resaltan", () => {
  const [signs] = compare_texts("(+)", "(-)", PLAIN).rows;
  assert_deep_equal(signs.old_parts, [
    { text: "(", changed: false },
    { text: "+", changed: true },
    { text: ")", changed: false },
  ]);
  assert_deep_equal(signs.new_parts, [
    { text: "(", changed: false },
    { text: "-", changed: true },
    { text: ")", changed: false },
  ]);
  const [spaces] = compare_texts("  ", "   ", PLAIN).rows;
  assert_equal(spaces.type, "modified");
  assert_equal(spaces.old_parts, null);
  assert_equal(spaces.new_parts, null);
});

test("una línea de 2.000 caracteres se compara por palabras y una de 2.001 no", () => {
  // The long run of letters is the same in both lines, so the only reason for
  // not highlighting a line is its length.
  const word_line = (length, last) =>
    `${"a".repeat(1900)} ${last}${"z".repeat(length - 1901 - last.length)}`;
  const [at_limit] =
    compare_texts(word_line(2000, "uno"), word_line(2000, "dos"), PLAIN).rows;
  assert_true(at_limit.old_parts !== null, "2000 characters");
  assert_equal(at_limit.old_parts.at(-1).changed, true);
  const [over_old] =
    compare_texts(word_line(2001, "uno"), word_line(2000, "dos"), PLAIN).rows;
  assert_equal(over_old.old_parts, null);
  const [over_new] =
    compare_texts(word_line(2000, "uno"), word_line(2001, "dos"), PLAIN).rows;
  assert_equal(over_new.new_parts, null);
});

// A line of `tokens` tokens: words and spaces alternate, so every character is
// a token. `mark` is the first word, which makes old and new lines differ.
function line_of_tokens(tokens, mark) {
  const parts = [];
  for (let index = 0; index < tokens; index += 1) {
    parts.push(index % 2 === 1 ? " " : index === 0 ? mark : "a");
  }
  return parts.join("");
}

// A text with one pair of lines per entry of `sizes` ([old tokens, new tokens]).
function texts_with_pairs(sizes) {
  return [
    sizes.map(([old_tokens]) => line_of_tokens(old_tokens, "a")).join("\n"),
    sizes.map(([, new_tokens]) => line_of_tokens(new_tokens, "b")).join("\n"),
  ];
}

test("tope de 400.000 trozos por comparación: con 400.000 todas se resaltan, con 400.001 la última no", () => {
  const full = Array.from({ length: 99 }, () => [2000, 2000]);
  const [before_at, after_at] = texts_with_pairs([...full, [2000, 2000]]);
  const at_limit = compare_texts(before_at, after_at, PLAIN);
  assert_equal(at_limit.rows.length, 100);
  assert_true(
    at_limit.rows.every((row) => row.old_parts !== null),
    "400.000 tokens",
  );

  // 99 x 4.000 + 3.995 = 399.995 tokens, and the last pair adds 6: 400.001.
  const [before_over, after_over] = texts_with_pairs([...full, [2000, 1995], [
    3,
    3,
  ]]);
  const over = compare_texts(before_over, after_over, PLAIN);
  assert_equal(over.rows.length, 101);
  assert_true(
    over.rows.slice(0, 100).every((row) => row.old_parts !== null),
    "the first 100 pairs fit",
  );
  assert_equal(over.rows[100].old_parts, null);
});

// Lines made of a long shared word and a tail of single-character tokens: the
// tails are the word edits (every punctuation mark is a token).
function tail_pair(old_tail, new_tail) {
  const shared = "a".repeat(600);
  return compare_texts(
    `${shared}${"(".repeat(old_tail)}`,
    `${shared}${")".repeat(new_tail)}`,
    PLAIN,
  ).rows[0];
}

test("tope de 300 ediciones por palabras: 150 contra 150 se resaltan, 150 contra 151 no", () => {
  const at_limit = tail_pair(150, 150);
  assert_true(at_limit.old_parts !== null, "300 edits");
  assert_equal(at_limit.old_parts[0].text, "a".repeat(600));
  assert_equal(at_limit.old_parts[0].changed, false);
  assert_equal(at_limit.old_parts[1].text, "(".repeat(150));
  assert_equal(at_limit.old_parts[1].changed, true);
  const over = tail_pair(150, 151);
  assert_equal(over.old_parts, null);
  assert_equal(over.new_parts, null);
});

// ---------------------------------------------------------------------------
// Properties with random texts (fixed seed)
// ---------------------------------------------------------------------------

// mulberry32: a small generator with a seed, so every run makes the same texts.
function make_random(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const LINE_POOL = [
  "a",
  "b",
  "c",
  "A",
  " a",
  "a ",
  "\tb",
  "",
  "ab",
  "x y",
  "x  y",
  "é",
];

function random_text(random) {
  const count = Math.floor(random() * 9);
  const lines = Array.from(
    { length: count },
    () => LINE_POOL[Math.floor(random() * LINE_POOL.length)],
  );
  return lines.join("\n") + (count > 0 && random() < 0.5 ? "\n" : "");
}

// The lines of a text, as an independent reading of the rules in 4.1.
function lines_of(text) {
  const normalized = text.replace(/\r\n?/g, "\n");
  if (normalized === "") return [];
  const lines = normalized.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function key_of(line, options) {
  let key = line;
  if (options.ignore_spaces) key = key.trim().replace(/[ \t]+/g, " ");
  if (options.ignore_case) key = key.toLowerCase();
  return key;
}

// Length of the longest common subsequence, by dynamic programming.
function longest_common_subsequence(first, second) {
  const table = Array.from(
    { length: first.length + 1 },
    () => new Array(second.length + 1).fill(0),
  );
  for (let row = 1; row <= first.length; row += 1) {
    for (let column = 1; column <= second.length; column += 1) {
      table[row][column] = first[row - 1] === second[column - 1]
        ? table[row - 1][column - 1] + 1
        : Math.max(table[row - 1][column], table[row][column - 1]);
    }
  }
  return table[first.length][second.length];
}

// Applies a unified diff to a text and returns the new text. It throws if the
// diff does not fit the text.
function apply_unified_diff(text, diff) {
  const old_lines = lines_of(text);
  const before_has_newline = old_lines.length > 0 && text.endsWith("\n");
  const diff_lines = diff.split("\n");
  if (diff_lines.at(-1) === "") diff_lines.pop();
  assert_equal(diff_lines[0], "--- antes");
  assert_equal(diff_lines[1], "+++ despues");
  const output = [];
  let position = 0;
  let last_output_has_newline = before_has_newline;
  let index = 2;
  while (index < diff_lines.length) {
    const header = /^@@ -(\d+),(\d+) \+(\d+),(\d+) @@$/.exec(diff_lines[index]);
    if (!header) throw new Error(`bad hunk header: ${diff_lines[index]}`);
    const old_start = Number(header[1]);
    const old_count = Number(header[2]);
    const hunk_position = old_count === 0 ? old_start : old_start - 1;
    while (position < hunk_position) {
      output.push(old_lines[position]);
      last_output_has_newline = before_has_newline;
      position += 1;
    }
    index += 1;
    let previous_sign = "";
    while (index < diff_lines.length && !diff_lines[index].startsWith("@@")) {
      const line = diff_lines[index];
      const sign = line[0];
      const content = line.slice(1);
      if (sign === " " || sign === "-") {
        if (old_lines[position] !== content) {
          throw new Error(
            `line ${position + 1} is ${
              JSON.stringify(old_lines[position])
            } but the diff has ${JSON.stringify(content)}`,
          );
        }
        position += 1;
      }
      if (sign === " " || sign === "+") {
        output.push(content);
        last_output_has_newline = true;
      }
      if (sign === "\\") {
        if (previous_sign === " " || previous_sign === "+") {
          last_output_has_newline = false;
        }
      } else previous_sign = sign;
      index += 1;
    }
  }
  while (position < old_lines.length) {
    output.push(old_lines[position]);
    last_output_has_newline = before_has_newline;
    position += 1;
  }
  const ends_with_newline = output.length > 0 && last_output_has_newline;
  return output.join("\n") + (ends_with_newline ? "\n" : "");
}

test("400 pares de textos al azar: reconstruir, mínimo de ediciones, números y plegado", () => {
  const random = make_random(TEST_SEED);
  const option_sets = [PLAIN, SPACES, CASE, BOTH];
  for (let pair = 0; pair < 400; pair += 1) {
    const before = random_text(random);
    const after = random_text(random);
    const context = `seed ${TEST_SEED}, pair ${pair}: ${
      JSON.stringify([before, after])
    }`;
    for (const options of option_sets) {
      const label = `${context}, options ${JSON.stringify(options)}:`;
      const result = compare_texts(before, after, options);
      const old_lines = lines_of(before);
      const new_lines = lines_of(after);
      assert_equal(result.truncated, false, label);

      // The equal and removed rows rebuild the text before, and the equal and
      // added rows the text after, with the text as it was written.
      assert_deep_equal(
        result.rows.filter((row) => row.type !== "added").map((row) =>
          row.a_text
        ),
        old_lines,
        `${label} text before:`,
      );
      assert_deep_equal(
        result.rows.filter((row) => row.type !== "removed").map((row) =>
          row.b_text
        ),
        new_lines,
        `${label} text after:`,
      );

      // The number of edits is the smallest possible.
      const common = longest_common_subsequence(
        old_lines.map((line) => key_of(line, options)),
        new_lines.map((line) => key_of(line, options)),
      );
      assert_equal(
        result.stats.removed,
        old_lines.length - common,
        `${label} removed lines:`,
      );
      assert_equal(
        result.stats.added,
        new_lines.length - common,
        `${label} added lines:`,
      );
      assert_equal(result.stats.equal, common, `${label} equal lines:`);

      // Every line number appears once, in order.
      assert_deep_equal(
        result.rows.filter((row) => row.type !== "added").map((row) =>
          row.a_number
        ),
        old_lines.map((_, index) => index + 1),
        `${label} numbers before:`,
      );
      assert_deep_equal(
        result.rows.filter((row) => row.type !== "removed").map((row) =>
          row.b_number
        ),
        new_lines.map((_, index) => index + 1),
        `${label} numbers after:`,
      );

      // Folding and unfolding does not lose rows.
      const folded = fold_rows(result.rows, new Set());
      assert_deep_equal(
        folded.flatMap((item) => item.type === "fold" ? item.rows : [item]).map(
          (row) => row.index,
        ),
        result.rows.map((row) => row.index),
        `${label} folding:`,
      );

      // The diff applied to the text before gives the text after (only exact
      // comparison: with the options, "equal" lines may differ in the text).
      if (options === PLAIN) {
        let applied;
        try {
          applied = apply_unified_diff(before, build_unified_diff(result));
        } catch (error) {
          throw new Error(
            `${label} ${error.message}\n${build_unified_diff(result)}`,
          );
        }
        assert_equal(applied, after, `${label} diff applied:`);
      }
    }
  }
});

test("el aplicador del diff de la prueba cae si el diff no corresponde al texto", () => {
  // Control of the checker itself: a diff of other texts must not apply.
  const diff = build_unified_diff(compare_texts("a\nb\n", "a\nc\n", PLAIN));
  assert_equal(apply_unified_diff("a\nb\n", diff), "a\nc\n");
  let failed = false;
  try {
    apply_unified_diff("a\nz\n", diff);
  } catch {
    failed = true;
  }
  assert_true(failed, "the applier accepted a diff that does not fit");
});
