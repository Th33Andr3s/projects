// JSON parsing and writing: an own parser that keeps the original text of each
// value, a writer that only changes the whitespace, and the statistics. They
// are pure functions: they receive text and return text or numbers, without
// touching the screen, so they can be tested with known values (see
// docs/01-plan-de-trabajo.md, section 5).
//
// Why JSON.parse is not used: a formatter must not change anything in the
// content, and JSON.parse loses digits in big numbers (12345678901234567890),
// reorders keys that look like numbers ("2" and "1" become "1" and "2"),
// normalizes the escapes of strings and gives different error messages in each
// browser, without line or column. Here every number and every string is kept
// exactly as it was written.
//
// Strict JSON is accepted (RFC 8259): double quotes, no trailing commas, no
// comments, no NaN or Infinity.

const BYTE_ORDER_MARK = 0xfeff;
// How many levels of objects or arrays are accepted, so a malicious text cannot
// exhaust the stack
const MAX_DEPTH = 1000;
const FIRST_PRINTABLE_CODE = 0x20;
const HEX_DIGITS_IN_UNICODE_ESCAPE = 4;
const SIMPLE_ESCAPES = '"\\/bfnrt';
const BYTES_PER_KILOBYTE = 1024;
const BYTE_UNITS = ["B", "KB", "MB", "GB"];
const LITERAL_WORDS = new Set(["true", "false", "null"]);

// A syntax error carries the position (character number, from 0) where it was
// detected
class JsonSyntaxError extends Error {
  constructor(message, offset) {
    super(message);
    this.offset = offset;
  }
}

function is_digit(character) {
  return character >= "0" && character <= "9";
}

function is_letter(character) {
  return (character >= "a" && character <= "z") ||
    (character >= "A" && character <= "Z");
}

// Line and column (from 1, counting characters and not UTF-16 units) of a
// position in the text. A line break can be \n, \r\n or \r.
function locate(text, offset) {
  let line = 1;
  let line_start = 0;
  for (let index = 0; index < offset; index += 1) {
    const code = text.charCodeAt(index);
    if (code === 10 || code === 13) {
      if (code === 13 && text.charCodeAt(index + 1) === 10) index += 1;
      line += 1;
      line_start = index + 1;
    }
  }
  return {
    line,
    column: Array.from(text.slice(line_start, offset)).length + 1,
  };
}

// Returns { tree } if the text is valid JSON, { error: { message, line, column,
// offset } } if not, or { empty: true } if nothing is written (empty or only
// spaces, which is not an error).
export function parse_json(text) {
  const length = text.length;
  let position = text.charCodeAt(0) === BYTE_ORDER_MARK ? 1 : 0;

  function fail(message, at = position) {
    throw new JsonSyntaxError(message, at);
  }

  function skip_whitespace() {
    while (position < length) {
      const character = text[position];
      if (
        character !== " " && character !== "\t" && character !== "\n" &&
        character !== "\r"
      ) return;
      position += 1;
    }
  }

  // Reads a quoted string and returns its original text, quotes included
  function read_string() {
    const start = position;
    position += 1;
    while (position < length) {
      const character = text[position];
      if (character === '"') {
        position += 1;
        return text.slice(start, position);
      }
      if (character === "\\") {
        const next = text[position + 1];
        if (next === undefined) break;
        if (SIMPLE_ESCAPES.includes(next)) {
          position += 2;
          continue;
        }
        const hex = text.slice(
          position + 2,
          position + 2 + HEX_DIGITS_IN_UNICODE_ESCAPE,
        );
        if (next !== "u" || !/^[0-9a-fA-F]{4}$/.test(hex)) {
          fail("Escape no válido");
        }
        position += 2 + HEX_DIGITS_IN_UNICODE_ESCAPE;
        continue;
      }
      if (text.charCodeAt(position) < FIRST_PRINTABLE_CODE) {
        if (character === "\n" || character === "\r") {
          fail(
            "Un texto no puede tener saltos de línea; escribe \\n en su lugar",
          );
        }
        fail("Carácter no permitido dentro del texto");
      }
      position += 1;
    }
    return fail("Falta cerrar el texto con comillas", start);
  }

  function skip_digits() {
    while (position < length && is_digit(text[position])) position += 1;
  }

  function read_number() {
    const start = position;
    if (text[position] === "-") position += 1;
    if (!is_digit(text[position] ?? "")) fail("Número no válido", start);
    if (text[position] === "0") {
      position += 1;
      if (is_digit(text[position] ?? "")) {
        fail("Los números no pueden empezar por 0", start);
      }
    } else {
      skip_digits();
    }
    if (text[position] === ".") {
      position += 1;
      if (!is_digit(text[position] ?? "")) {
        fail("Faltan dígitos después del punto");
      }
      skip_digits();
    }
    if (text[position] === "e" || text[position] === "E") {
      position += 1;
      if (text[position] === "+" || text[position] === "-") position += 1;
      if (!is_digit(text[position] ?? "")) {
        fail("Faltan dígitos en el exponente");
      }
      skip_digits();
    }
    return { type: "literal", text: text.slice(start, position) };
  }

  // true, false and null; any other word (undefined, True, NaN…) is not a value
  function read_word() {
    const start = position;
    while (position < length && is_letter(text[position])) position += 1;
    const word = text.slice(start, position);
    if (!LITERAL_WORDS.has(word)) fail("Se esperaba un valor", start);
    return { type: "literal", text: word };
  }

  // An object or array at the given depth is level number depth + 1
  function check_depth(depth) {
    if (depth >= MAX_DEPTH) {
      fail(
        `El JSON tiene demasiados niveles de anidación (el máximo es ${MAX_DEPTH})`,
      );
    }
  }

  function read_object(depth) {
    check_depth(depth);
    position += 1;
    const pairs = [];
    skip_whitespace();
    if (position >= length) fail("Falta cerrar el objeto con }");
    if (text[position] === "}") {
      position += 1;
      return { type: "object", pairs };
    }
    for (;;) {
      skip_whitespace();
      const character = text[position];
      if (character === "}") fail("Sobra una coma antes de }");
      if (character === "'") fail("Las comillas deben ser dobles");
      if (character !== '"') {
        fail("Se esperaba una clave entre comillas dobles");
      }
      const key = read_string();
      skip_whitespace();
      if (text[position] !== ":") {
        fail("Faltan los dos puntos después de la clave");
      }
      position += 1;
      pairs.push({ key, value: read_value(depth + 1) });

      skip_whitespace();
      if (position >= length) fail("Falta cerrar el objeto con }");
      const next = text[position];
      position += next === "," || next === "}" ? 1 : 0;
      if (next === "}") return { type: "object", pairs };
      if (next === ",") continue;
      if (next === '"' || next === "'") {
        fail("Falta una coma entre las propiedades");
      }
      if (next === "]") fail("Se esperaba } pero hay ]");
      fail("Se esperaba una coma o }");
    }
  }

  function read_array(depth) {
    check_depth(depth);
    position += 1;
    const items = [];
    skip_whitespace();
    if (position >= length) fail("Falta cerrar el arreglo con ]");
    if (text[position] === "]") {
      position += 1;
      return { type: "array", items };
    }
    for (;;) {
      skip_whitespace();
      if (text[position] === "]") fail("Sobra una coma antes de ]");
      items.push(read_value(depth + 1));

      skip_whitespace();
      if (position >= length) fail("Falta cerrar el arreglo con ]");
      const next = text[position];
      position += next === "," || next === "]" ? 1 : 0;
      if (next === "]") return { type: "array", items };
      if (next === ",") continue;
      if (next === "}") fail("Se esperaba ] pero hay }");
      // If what follows could be another element, what is missing is the comma
      if (
        next === '"' || next === "'" || next === "{" || next === "[" ||
        next === "-" || is_digit(next) || is_letter(next)
      ) {
        fail("Falta una coma entre los elementos");
      }
      fail("Se esperaba una coma o ]");
    }
  }

  function read_value(depth) {
    skip_whitespace();
    if (position >= length) fail("Se esperaba un valor");
    const character = text[position];
    if (character === "{") return read_object(depth);
    if (character === "[") return read_array(depth);
    if (character === '"') return { type: "literal", text: read_string() };
    if (character === "'") fail("Las comillas deben ser dobles");
    if (character === "-" || is_digit(character)) return read_number();
    if (character === "+" || character === ".") fail("Número no válido");
    if (is_letter(character)) return read_word();
    return fail("Se esperaba un valor");
  }

  try {
    skip_whitespace();
    if (position >= length) return { empty: true };
    const tree = read_value(0);
    skip_whitespace();
    if (position < length) fail("Hay texto después del final del JSON");
    return { tree };
  } catch (error) {
    if (!(error instanceof JsonSyntaxError)) throw error;
    return {
      error: {
        message: error.message,
        offset: error.offset,
        ...locate(text, error.offset),
      },
    };
  }
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

// The text of a key without quotes or escapes ("é" → "é"), only for sorting
function decode_key(raw_key) {
  return JSON.parse(raw_key);
}

// Writes the tree. mode is "format" (one key or element per line) or "minify"
// (everything on one line); indent is what is repeated for each level (" ", " "
// or "\t"); sort_keys sorts the keys of all objects (arrays are never
// reordered). Only the whitespace changes: every number and every string comes
// out as it came in.
export function write_json(tree, { mode, indent, sort_keys }) {
  const is_minified = mode === "minify";

  function sorted(pairs) {
    if (!sort_keys) return pairs;
    // sort is stable: repeated keys keep their order
    return pairs
      .map((pair) => ({ pair, name: decode_key(pair.key) }))
      .sort((first, second) => first.name.localeCompare(second.name, "es"))
      .map(({ pair }) => pair);
  }

  function write(node, level) {
    if (node.type === "literal") return node.text;
    const entries = node.type === "array"
      ? node.items.map((item) => write(item, level + 1))
      : sorted(node.pairs).map(({ key, value }) =>
        `${key}${is_minified ? ":" : ": "}${write(value, level + 1)}`
      );
    const [open, close] = node.type === "array" ? ["[", "]"] : ["{", "}"];
    if (entries.length === 0) return open + close;
    if (is_minified) return `${open}${entries.join(",")}${close}`;
    const inner = indent.repeat(level + 1);
    return `${open}\n${entries.map((entry) => inner + entry).join(",\n")}\n${
      indent.repeat(level)
    }${close}`;
  }

  return write(tree, 0);
}

// ---------------------------------------------------------------------------
// Statistics and number format
// ---------------------------------------------------------------------------

// Keys (pairs of all objects), elements (values of all arrays) and depth (a
// lone value is 0; {"a":[1]} is 2)
export function compute_stats(tree) {
  const stats = { keys: 0, items: 0, depth: 0 };
  function visit(node, level) {
    if (node.type === "literal") return;
    stats.depth = Math.max(stats.depth, level + 1);
    if (node.type === "array") {
      stats.items += node.items.length;
      node.items.forEach((item) => visit(item, level + 1));
    } else {
      stats.keys += node.pairs.length;
      node.pairs.forEach(({ value }) => visit(value, level + 1));
    }
  }
  visit(tree, 0);
  return stats;
}

// Size of the text in UTF-8 bytes
export function byte_length(text) {
  return new TextEncoder().encode(text).length;
}

// Dots for the thousands, as in Colombia: 1250 → "1.250". It is built by hand
// so it does not depend on the language of the browser.
export function format_count(count) {
  return String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// "850 B", "1,2 KB", "3,4 MB"
export function format_size(bytes) {
  let value = bytes;
  let unit_index = 0;
  while (value >= BYTES_PER_KILOBYTE && unit_index < BYTE_UNITS.length - 1) {
    value /= BYTES_PER_KILOBYTE;
    unit_index += 1;
  }
  if (unit_index === 0) return `${bytes} ${BYTE_UNITS[0]}`;
  return `${value.toFixed(1).replace(".", ",")} ${BYTE_UNITS[unit_index]}`;
}
