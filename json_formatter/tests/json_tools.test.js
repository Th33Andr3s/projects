// Tests of js/json_tools.js: parser, writer and statistics.
//
// The expected values come from docs/01-plan-de-trabajo.md, section 5 (worked
// out by hand when the project was designed), from RFC 8259 and from counting
// by hand. None of them is calculated with the code under test.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  byte_length,
  compute_stats,
  format_count,
  format_size,
  parse_json,
  write_json,
} from "../js/json_tools.js";

const FORMAT_2 = { mode: "format", indent: "  ", sort_keys: false };
const MINIFY = { mode: "minify", indent: "  ", sort_keys: false };

function write(text, options) {
  const parsed = parse_json(text);
  assert_true(parsed.tree !== undefined, `not valid JSON: ${text}`);
  return write_json(parsed.tree, options);
}

function error_of(text) {
  const parsed = parse_json(text);
  assert_true(parsed.error !== undefined, `expected an error for ${text}`);
  const { line, column, message } = parsed.error;
  return { line, column, message };
}

// ---------------------------------------------------------------------------
// Values of check from the plan (section 5)
// ---------------------------------------------------------------------------

const PLAN_SAMPLE = '{"a":1,"b":[true,null,"x"]}';

test("formatear con 2 espacios da el resultado exacto del plan", () => {
  const expected = [
    "{",
    '  "a": 1,',
    '  "b": [',
    "    true,",
    "    null,",
    '    "x"',
    "  ]",
    "}",
  ].join("\n");
  assert_equal(write(PLAN_SAMPLE, FORMAT_2), expected);
});

test("minificar el ejemplo del plan lo deja igual", () => {
  assert_equal(write(PLAN_SAMPLE, MINIFY), PLAN_SAMPLE);
  // Formatted text, minified, comes back to the same line.
  const formatted = write(PLAN_SAMPLE, FORMAT_2);
  assert_equal(write(formatted, MINIFY), PLAN_SAMPLE);
});

test("estadísticas del ejemplo del plan: 2 claves, 3 elementos, profundidad 2", () => {
  assert_deep_equal(compute_stats(parse_json(PLAN_SAMPLE).tree), {
    keys: 2,
    items: 3,
    depth: 2,
  });
});

test("ordenar claves con 4 espacios conserva [] en una línea", () => {
  const expected = [
    "{",
    '    "a": {',
    '        "b": [],',
    '        "c": 2',
    "    },",
    '    "z": 1',
    "}",
  ].join("\n");
  assert_equal(
    write('{"z":1,"a":{"c":2,"b":[]}}', {
      mode: "format",
      indent: "    ",
      sort_keys: true,
    }),
    expected,
  );
});

test("la tabulación sirve de sangría y {} vacío queda en una línea", () => {
  assert_equal(
    write('{"a":{},"b":[1]}', {
      mode: "format",
      indent: "\t",
      sort_keys: false,
    }),
    '{\n\t"a": {},\n\t"b": [\n\t\t1\n\t]\n}',
  );
});

// ---------------------------------------------------------------------------
// What the formatter must not touch (D-04)
// ---------------------------------------------------------------------------

test("números grandes, ceros finales y exponentes salen como entraron", () => {
  const compact = '[12345678901234567890,1.50,1e5,"é","café"]';
  assert_equal(write(compact, MINIFY), compact);
  // With spaces in the input, only the spaces change.
  assert_equal(
    write('[12345678901234567890, 1.50, 1e5, "é", "café"]', MINIFY),
    compact,
  );
  assert_equal(
    write("[1E+5, -0, -0.0e-0, 0.10, 100000000000000000000000000001]", MINIFY),
    "[1E+5,-0,-0.0e-0,0.10,100000000000000000000000000001]",
  );
});

test("el orden de las claves se conserva (con JSON.parse se invertiría)", () => {
  assert_equal(write('{"2":"b","1":"a"}', MINIFY), '{"2":"b","1":"a"}');
  assert_equal(
    write('{"b":1,"a":2,"b":3}', MINIFY),
    '{"b":1,"a":2,"b":3}',
    "keys that repeat stay where they are",
  );
});

test("al ordenar, las claves repetidas conservan su orden y los arreglos no se tocan", () => {
  assert_equal(
    write('{"b":1,"a":[3,1,2],"b":0}', {
      mode: "minify",
      indent: "  ",
      sort_keys: true,
    }),
    '{"a":[3,1,2],"b":1,"b":0}',
  );
  assert_equal(
    write('{"2":"b","1":"a"}', {
      mode: "minify",
      indent: "  ",
      sort_keys: true,
    }),
    '{"1":"a","2":"b"}',
  );
});

test("al ordenar se usa el orden del español: la ñ va después de la n", () => {
  assert_equal(
    write('{"o":1,"ñ":2,"n":3}', {
      mode: "minify",
      indent: "  ",
      sort_keys: true,
    }),
    '{"n":3,"ñ":2,"o":1}',
  );
});

test("al ordenar se decodifica la clave: \\u0061 va como a", () => {
  assert_equal(
    write('{"b":1,"\\u0061":2}', {
      mode: "minify",
      indent: "  ",
      sort_keys: true,
    }),
    '{"\\u0061":2,"b":1}',
  );
});

test("al ordenar se decodifica la clave: \\u007a va como z, después de b", () => {
  // Raw, the backslash would sort before the letter b; decoded, it is a z.
  assert_equal(
    write('{"\\u007a":1,"b":2,"a":3}', {
      mode: "minify",
      indent: "  ",
      sort_keys: true,
    }),
    '{"a":3,"b":2,"\\u007a":1}',
  );
});

test("al ordenar tres claves sin escapes: b, z, a pasa a a, b, z", () => {
  assert_equal(
    write('{"b":1,"z":2,"a":3}', {
      mode: "minify",
      indent: "  ",
      sort_keys: true,
    }),
    '{"a":3,"b":1,"z":2}',
  );
});

test("los escapes de los textos salen tal como se escribieron", () => {
  const text = '["\\u00e9","\\n\\t\\"\\\\\\/","\\ud83d\\ude00","é"]';
  assert_equal(write(text, MINIFY), text);
  assert_equal(write(text, FORMAT_2).replaceAll(/\s/g, ""), text);
});

test("un texto con espacios, llaves y comas dentro no se altera", () => {
  const text = '{"k  ey":"a , b : { } [ ]  "}';
  assert_equal(write(text, MINIFY), text);
});

test("un valor suelto (número, texto, true, null) es JSON válido", () => {
  for (const text of ["1", '"a"', "true", "false", "null", "-0.5e+3"]) {
    assert_equal(write(` ${text} \n`, FORMAT_2), text);
  }
  assert_deep_equal(compute_stats(parse_json("7").tree), {
    keys: 0,
    items: 0,
    depth: 0,
  });
});

test("un BOM al principio se ignora", () => {
  assert_equal(write("\u{feff}[1]", MINIFY), "[1]");
});

// ---------------------------------------------------------------------------
// Errors: line, column and message
// ---------------------------------------------------------------------------

test("los siete errores del plan, con su línea, columna y mensaje", () => {
  assert_deep_equal(error_of('{"a":1,}'), {
    line: 1,
    column: 8,
    message: "Sobra una coma antes de }",
  });
  assert_deep_equal(error_of("{'a':1}"), {
    line: 1,
    column: 2,
    message: "Las comillas deben ser dobles",
  });
  assert_deep_equal(error_of("[1 2]"), {
    line: 1,
    column: 4,
    message: "Falta una coma entre los elementos",
  });
  assert_deep_equal(error_of('{"a":01}'), {
    line: 1,
    column: 6,
    message: "Los números no pueden empezar por 0",
  });
  assert_deep_equal(error_of('{"a":"sin cerrar}'), {
    line: 1,
    column: 6,
    message: "Falta cerrar el texto con comillas",
  });
  assert_deep_equal(error_of('{"a":1}x'), {
    line: 1,
    column: 8,
    message: "Hay texto después del final del JSON",
  });
  assert_deep_equal(error_of('{\n"a" 1}'), {
    line: 2,
    column: 5,
    message: "Faltan los dos puntos después de la clave",
  });
});

test("el error trae también la posición del texto (offset) a la que ir", () => {
  assert_equal(parse_json('{"a":1,}').error.offset, 7);
  assert_equal(parse_json('{\n"a" 1}').error.offset, 6);
});

test("otros errores de la arquitectura, cada uno con su posición", () => {
  assert_deep_equal(error_of("[1,]"), {
    line: 1,
    column: 4,
    message: "Sobra una coma antes de ]",
  });
  assert_deep_equal(error_of('{"a":1'), {
    line: 1,
    column: 7,
    message: "Falta cerrar el objeto con }",
  });
  assert_deep_equal(error_of("[1"), {
    line: 1,
    column: 3,
    message: "Falta cerrar el arreglo con ]",
  });
  assert_deep_equal(error_of("{"), {
    line: 1,
    column: 2,
    message: "Falta cerrar el objeto con }",
  });
  assert_deep_equal(error_of("["), {
    line: 1,
    column: 2,
    message: "Falta cerrar el arreglo con ]",
  });
  assert_deep_equal(error_of('{"a":1 "b":2}'), {
    line: 1,
    column: 8,
    message: "Falta una coma entre las propiedades",
  });
  assert_deep_equal(error_of("{a:1}"), {
    line: 1,
    column: 2,
    message: "Se esperaba una clave entre comillas dobles",
  });
  assert_deep_equal(error_of('{"a"}'), {
    line: 1,
    column: 5,
    message: "Faltan los dos puntos después de la clave",
  });
  assert_deep_equal(error_of('{"a":}'), {
    line: 1,
    column: 6,
    message: "Se esperaba un valor",
  });
  assert_deep_equal(error_of("[1}"), {
    line: 1,
    column: 3,
    message: "Se esperaba ] pero hay }",
  });
  assert_deep_equal(error_of('{"a":1]'), {
    line: 1,
    column: 7,
    message: "Se esperaba } pero hay ]",
  });
});

test("las palabras que no son true, false ni null piden un valor", () => {
  for (const word of ["undefined", "True", "NaN", "Infinity", "nul", "nulls"]) {
    assert_deep_equal(error_of(`[${word}]`), {
      line: 1,
      column: 2,
      message: "Se esperaba un valor",
    });
  }
});

test("números mal escritos: signo más, punto suelto, sin dígitos", () => {
  assert_equal(error_of("[+1]").message, "Número no válido");
  assert_equal(error_of("[.5]").message, "Número no válido");
  assert_equal(error_of("[-]").message, "Número no válido");
  assert_deep_equal(error_of("[1.]"), {
    line: 1,
    column: 4,
    message: "Faltan dígitos después del punto",
  });
  assert_deep_equal(error_of("[1e]"), {
    line: 1,
    column: 4,
    message: "Faltan dígitos en el exponente",
  });
  assert_deep_equal(error_of("[1e+]"), {
    line: 1,
    column: 5,
    message: "Faltan dígitos en el exponente",
  });
  assert_deep_equal(error_of("[-01]"), {
    line: 1,
    column: 2,
    message: "Los números no pueden empezar por 0",
  });
  assert_equal(write("[0,-0,0.5,10]", MINIFY), "[0,-0,0.5,10]");
});

test("escapes y caracteres de control dentro de un texto", () => {
  assert_deep_equal(error_of('["\\x"]'), {
    line: 1,
    column: 3,
    message: "Escape no válido",
  });
  // \u needs exactly four hexadecimal digits.
  assert_equal(error_of('["\\u12"]').message, "Escape no válido");
  assert_equal(error_of('["\\u12G4"]').message, "Escape no válido");
  assert_equal(
    write('["\\u00e9", "\\u00E9"]', MINIFY),
    '["\\u00e9","\\u00E9"]',
  );
  // A raw tab or any other control character below U+0020 is not allowed...
  assert_deep_equal(error_of('["a\tb"]'), {
    line: 1,
    column: 4,
    message: "Carácter no permitido dentro del texto",
  });
  assert_equal(
    error_of('["a\u{1f}b"]').message,
    "Carácter no permitido dentro del texto",
  );
  // ...but U+0020 (a space) and everything above it is.
  assert_equal(write('[" a "]', MINIFY), '[" a "]');
  assert_equal(write('["\u{7f}"]', MINIFY), '["\u{7f}"]');
  // A line break inside a text has its own message.
  assert_equal(
    error_of('["a\nb"]').message,
    "Un texto no puede tener saltos de línea; escribe \\n en su lugar",
  );
  assert_equal(
    error_of('["a\rb"]').message,
    "Un texto no puede tener saltos de línea; escribe \\n en su lugar",
  );
  // A backslash at the very end of the text.
  assert_equal(error_of('["\\').message, "Falta cerrar el texto con comillas");
});

test("la línea y la columna cuentan \\n, \\r\\n y \\r, y cada emoji como un carácter", () => {
  assert_deep_equal(error_of('{\n"a" 1}'), {
    line: 2,
    column: 5,
    message: "Faltan los dos puntos después de la clave",
  });
  assert_deep_equal(error_of('{\r\n"a" 1}'), {
    line: 2,
    column: 5,
    message: "Faltan los dos puntos después de la clave",
  });
  assert_deep_equal(error_of('{\r"a" 1}'), {
    line: 2,
    column: 5,
    message: "Faltan los dos puntos después de la clave",
  });
  // Three line breaks of different kinds make four lines.
  assert_equal(error_of("[\n\r\n\r1 2]").line, 4);
  assert_equal(error_of("[\n\r\n\r1 2]").column, 3);
  // The emoji is one character (two UTF-16 units): the 1 is at column 6.
  assert_deep_equal(error_of('["😀" 1]'), {
    line: 1,
    column: 6,
    message: "Falta una coma entre los elementos",
  });
  // A tab counts as one character.
  assert_equal(error_of("[\t1 2]").column, 5);
});

test("texto vacío o solo con espacios no es un error: no hay resultado", () => {
  for (const text of ["", " ", "  \n\t\r\n ", "\u{feff}"]) {
    assert_deep_equal(parse_json(text), { empty: true });
  }
});

test("cualquier carácter que no sea espacio JSON cuenta como texto", () => {
  // A non-breaking space is not JSON whitespace.
  assert_equal(error_of("\u{a0}[1]").message, "Se esperaba un valor");
});

// ---------------------------------------------------------------------------
// The depth limit (1000 levels)
// ---------------------------------------------------------------------------

function nested(levels) {
  return "[".repeat(levels) + "]".repeat(levels);
}

test("1000 niveles de anidación se aceptan, sin agotar la pila", () => {
  const parsed = parse_json(nested(1000));
  assert_true(parsed.tree !== undefined);
  assert_equal(compute_stats(parsed.tree).depth, 1000);
  assert_equal(write_json(parsed.tree, MINIFY), nested(1000));
});

test("1001 niveles son un error, en el corchete que pasa del límite", () => {
  assert_deep_equal(error_of(nested(1001)), {
    line: 1,
    column: 1001,
    message:
      "El JSON tiene demasiados niveles de anidación (el máximo es 1000)",
  });
  // The same with objects.
  const objects = '{"a":'.repeat(1001) + "1" + "}".repeat(1001);
  assert_equal(error_of(objects).column, 1000 * 5 + 1);
  assert_true(
    parse_json('{"a":'.repeat(1000) + "1" + "}".repeat(1000)).tree !==
      undefined,
  );
});

// ---------------------------------------------------------------------------
// Statistics and number formats
// ---------------------------------------------------------------------------

test("estadísticas: claves de todos los objetos, elementos de todos los arreglos, profundidad", () => {
  const stats = (text) => compute_stats(parse_json(text).tree);
  assert_deep_equal(stats('{"a":[1]}'), { keys: 1, items: 1, depth: 2 });
  assert_deep_equal(stats("[]"), { keys: 0, items: 0, depth: 1 });
  assert_deep_equal(stats("{}"), { keys: 0, items: 0, depth: 1 });
  assert_deep_equal(stats('[{"a":1,"b":{"c":[1,2]}},[[]]]'), {
    keys: 3,
    items: 5,
    depth: 4,
  });
});

test("el tamaño se cuenta en bytes UTF-8", () => {
  assert_equal(byte_length(""), 0);
  assert_equal(byte_length("abc"), 3);
  assert_equal(byte_length("é"), 2);
  assert_equal(byte_length("€"), 3);
  assert_equal(byte_length("😀"), 4);
});

test("format_size: bytes enteros y una cifra decimal con coma", () => {
  assert_equal(format_size(0), "0 B");
  assert_equal(format_size(850), "850 B");
  assert_equal(format_size(1023), "1023 B");
  assert_equal(format_size(1024), "1,0 KB");
  assert_equal(format_size(1229), "1,2 KB");
  assert_equal(format_size(1536), "1,5 KB");
  assert_equal(format_size(1024 * 1024), "1,0 MB");
  assert_equal(format_size(3565158), "3,4 MB");
  assert_equal(format_size(2 * 1024 * 1024), "2,0 MB");
  assert_equal(format_size(1024 ** 3), "1,0 GB");
});

test("format_count: punto de miles solo a partir de 1.000", () => {
  assert_equal(format_count(0), "0");
  assert_equal(format_count(999), "999");
  assert_equal(format_count(1000), "1.000");
  assert_equal(format_count(1250), "1.250");
  assert_equal(format_count(20000), "20.000");
  assert_equal(format_count(1234567), "1.234.567");
});
