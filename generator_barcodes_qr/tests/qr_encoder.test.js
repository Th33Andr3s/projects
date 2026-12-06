// Tests of js/qr_encoder.js: fixed values from docs/03-arquitectura.md, 4.6,
// and the read back of the matrix with the reader of tests/qr_reader.js.
//
// The expected values come from outside the encoder: the public example
// "HELLO WORLD" of the Thonky tutorial (the data and the Reed-Solomon bytes
// of 1-M), the example "01234567" of ISO/IEC 18004, the format and version
// tables of the standard, the block table of ZXing's Version.java (inside the
// reader), and numbers worked out by hand, which the tests say how.
import {
  assert_deep_equal,
  assert_equal,
  assert_true,
  test,
} from "./test_runner.js";
import {
  ALIGNMENT_CENTERS,
  BLOCK_TABLE,
  format_word,
  read_qr,
  with_mask,
} from "./qr_reader.js";
import {
  add_error_correction,
  build_contact_text,
  build_data_codewords,
  build_whatsapp_text,
  build_wifi_text,
  data_codeword_count,
  detect_mode,
  encode_qr,
  ERROR_LEVELS,
  find_version,
  fitting_level,
  format_bits_for,
  get_alignment_positions,
  gf_multiply,
  max_characters,
  penalty_score,
  QrError,
  reed_solomon_generator,
  reed_solomon_remainder,
  utf8_bytes,
  version_bits_for,
} from "../js/qr_encoder.js";

const LEVELS = ["L", "M", "Q", "H"];
const MAX_BYTES_L40 = 2953;

// The tutorial's example: HELLO WORLD in 1-M.
const HELLO_DATA = [
  0x20,
  0x5b,
  0x0b,
  0x78,
  0xd1,
  0x72,
  0xdc,
  0x4d,
  0x43,
  0x40,
  0xec,
  0x11,
  0xec,
  0x11,
  0xec,
  0x11,
];
const HELLO_ECC = [0xc4, 0x23, 0x27, 0x77, 0xeb, 0xd7, 0xe7, 0xe2, 0x5d, 0x17];

// The 15 bits of the format information of the standard, for the masks 0 to 7.
const FORMAT_TABLE = {
  L: [
    "111011111000100",
    "111001011110011",
    "111110110101010",
    "111100010011101",
    "110011000101111",
    "110001100011000",
    "110110001000001",
    "110100101110110",
  ],
  M: [
    "101010000010010",
    "101000100100101",
    "101111001111100",
    "101101101001011",
    "100010111111001",
    "100000011001110",
    "100111110010111",
    "100101010100000",
  ],
  Q: [
    "011010101011111",
    "011000001101000",
    "011111100110001",
    "011101000000110",
    "010010010110100",
    "010000110000011",
    "010111011011010",
    "010101111101101",
  ],
  H: [
    "001011010001001",
    "001001110111110",
    "001110011100111",
    "001100111010000",
    "000011101100010",
    "000001001010101",
    "000110100001100",
    "000100000111011",
  ],
};

// The 18 bits of the version information of the standard.
const VERSION_TABLE = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
  27: 0x1b08e,
  40: 0x28c69,
};

// Characters that fit, by version and level: [numeric, alphanumeric, bytes].
const CAPACITY = {
  "1-L": [41, 25, 17],
  "1-M": [34, 20, 14],
  "1-Q": [27, 16, 11],
  "1-H": [17, 10, 7],
  "40-L": [7089, 4296, 2953],
  "40-M": [5596, 3391, 2331],
  "40-Q": [3993, 2420, 1663],
  "40-H": [3057, 1852, 1273],
};

// Bytes that fit in the version, by level, for the versions that are read
// back. Worked out by hand from the data codewords of the block table (the
// ZXing one): (8 x data - 4 - 8) / 8 rounded down up to the version 9, and
// (8 x data - 4 - 16) / 8 from the version 10. For 7-Q: 88 words, 692 / 8 = 86.
const BYTE_CAPACITY = {
  1: { L: 17, M: 14, Q: 11, H: 7 },
  2: { L: 32, M: 26, Q: 20, H: 14 },
  7: { L: 154, M: 122, Q: 86, H: 64 },
  10: { L: 271, M: 213, Q: 151, H: 119 },
  27: { L: 1465, M: 1125, Q: 805, H: 625 },
  40: { L: 2953, M: 2331, Q: 1663, H: 1273 },
};

function bits_of(value, length) {
  return value.toString(2).padStart(length, "0");
}

function square(size, dark_at) {
  return Array.from(
    { length: size },
    (_, y) => Array.from({ length: size }, (_unused, x) => dark_at(x, y)),
  );
}

function error_code_of(action) {
  try {
    action();
  } catch (error) {
    if (!(error instanceof QrError)) throw error;
    return { code: error.code, message: error.message };
  }
  throw new Error("expected a QrError and none was thrown");
}

// ---------------------------------------------------------------------------
// Fixed values (4.6)
// ---------------------------------------------------------------------------

test("HELLO WORLD en 1-M: modo alfanumérico y versión 1", () => {
  assert_equal(detect_mode("HELLO WORLD"), "alphanumeric");
  assert_equal(find_version("alphanumeric", 11, "M"), 1);
  assert_equal(data_codeword_count(1, "M"), 16);
});

test("HELLO WORLD en 1-M: las 16 palabras de datos, byte a byte (ejemplo público)", () => {
  assert_deep_equal(
    build_data_codewords("HELLO WORLD", "alphanumeric", 1, "M"),
    HELLO_DATA,
  );
});

test("HELLO WORLD en 1-M: las 10 palabras de corrección, con 196 en la primera (ejemplo público)", () => {
  const remainder = reed_solomon_remainder(HELLO_DATA, 10);
  assert_deep_equal(remainder, HELLO_ECC);
  assert_equal(remainder[0], 196);
  // One block: the data and then the correction, in that order.
  assert_deep_equal(add_error_correction(HELLO_DATA, 1, "M"), [
    ...HELLO_DATA,
    ...HELLO_ECC,
  ]);
});

test("HELLO WORLD en 1-M: matriz de 21x21, tres patrones de búsqueda y formato de la tabla", () => {
  const encoded = encode_qr("HELLO WORLD", "M");
  assert_equal(encoded.size, 21);
  assert_equal(encoded.matrix.length, 21);
  assert_true(encoded.matrix.every((row) => row.length === 21));
  assert_equal(encoded.version, 1);
  assert_equal(encoded.level, "M");
  assert_equal(encoded.mode, "alphanumeric");
  assert_equal(encoded.bytes, 11);
  assert_equal(encoded.characters, 11);
  // The finder pattern: a 7x7 ring of dark, a light ring and a 3x3 dark center.
  for (const [origin_x, origin_y] of [[0, 0], [14, 0], [0, 14]]) {
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 7; x += 1) {
        const expected = Math.max(Math.abs(x - 3), Math.abs(y - 3)) !== 2;
        assert_equal(
          encoded.matrix[origin_y + y][origin_x + x],
          expected,
          `finder ${origin_x},${origin_y} at ${x},${y}`,
        );
      }
    }
  }
  // The 15 format bits, read where the standard puts them (first copy: row 8
  // and column 8 around the top left pattern; the most significant bit first).
  const first_copy = [
    ...[0, 1, 2, 3, 4, 5].map((x) => encoded.matrix[8][x]),
    encoded.matrix[8][7],
    encoded.matrix[8][8],
    encoded.matrix[7][8],
    ...[5, 4, 3, 2, 1, 0].map((y) => encoded.matrix[y][8]),
  ].map((dark) => (dark ? "1" : "0")).join("");
  assert_equal(first_copy, FORMAT_TABLE.M[encoded.mask]);
});

test("el ejemplo 01234567 de la norma da los datos 10 20 0C 56 61 80 y relleno", () => {
  // Worked out by hand: 0001 | 0000001000 | 0000001100 | 0101011001 | 1000011
  // is 41 bits, then the terminator and the zeros up to the byte.
  assert_deep_equal(build_data_codewords("01234567", "numeric", 1, "M"), [
    0x10,
    0x20,
    0x0c,
    0x56,
    0x61,
    0x80,
    0xec,
    0x11,
    0xec,
    0x11,
    0xec,
    0x11,
    0xec,
    0x11,
    0xec,
    0x11,
  ]);
});

test("un texto con tildes en bytes: Año son 4 bytes, datos 40 44 1C 3B 16 F0 y relleno", () => {
  assert_equal(detect_mode("Año"), "byte");
  assert_deep_equal(utf8_bytes("Año"), [65, 195, 177, 111]);
  assert_deep_equal(build_data_codewords("Año", "byte", 1, "M"), [
    0x40,
    0x44,
    0x1c,
    0x3b,
    0x16,
    0xf0,
    0xec,
    0x11,
    0xec,
    0x11,
    0xec,
    0x11,
    0xec,
    0x11,
    0xec,
    0x11,
  ]);
  const encoded = encode_qr("Año", "M");
  assert_equal(encoded.mode, "byte");
  assert_equal(encoded.bytes, 4);
  assert_equal(encoded.characters, 3);
});

test("los tres modos se detectan por el contenido", () => {
  assert_equal(detect_mode("0123456789"), "numeric");
  assert_equal(detect_mode("ABC 123 $%*+-./:"), "alphanumeric");
  assert_equal(detect_mode("abc"), "byte");
  assert_equal(detect_mode("HOLA!"), "byte");
  assert_equal(detect_mode("12a"), "byte");
});

test("GF(256): los pares inversos de 4.6 y las propiedades del campo", () => {
  assert_equal(gf_multiply(0x53, 0x8c), 0x01);
  assert_equal(gf_multiply(0x02, 0x8e), 0x01);
  assert_equal(gf_multiply(0x57, 0x01), 0x57);
  assert_equal(gf_multiply(0x57, 0x00), 0x00);
  assert_equal(gf_multiply(0x02, 0x02), 0x04);
  // x^8 = x^4 + x^3 + x^2 + 1 in this field: 0x80 * 2 = 0x1D.
  assert_equal(gf_multiply(0x80, 0x02), 0x1d);
  assert_equal(gf_multiply(0x1d, 0x03), gf_multiply(0x03, 0x1d));
});

test("el generador de Reed-Solomon de grado 10 empieza por 1, 216, 194, 159, 111, 199, 94, 95, 113, 157, 193", () => {
  assert_deep_equal(
    reed_solomon_generator(10),
    [1, 216, 194, 159, 111, 199, 94, 95, 113, 157, 193],
  );
  assert_deep_equal(
    reed_solomon_generator(7),
    [1, 127, 122, 154, 164, 11, 68, 117],
  );
  assert_equal(reed_solomon_generator(30).length, 31);
});

test("selección de versión: 25 alfanuméricos en L caben en la 1, 26 piden la 2", () => {
  assert_equal(find_version("alphanumeric", 25, "L"), 1);
  assert_equal(find_version("alphanumeric", 26, "L"), 2);
  assert_equal(encode_qr("A".repeat(25), "L").version, 1);
  assert_equal(encode_qr("A".repeat(26), "L").version, 2);
});

test("selección de versión: 2.953 bytes en L dan la versión 40 y 2.954 no caben", () => {
  assert_equal(find_version("byte", MAX_BYTES_L40, "L"), 40);
  assert_equal(find_version("byte", MAX_BYTES_L40 + 1, "L"), 0);
  assert_equal(encode_qr("a".repeat(MAX_BYTES_L40), "L").version, 40);
  const failure = error_code_of(() =>
    encode_qr("a".repeat(MAX_BYTES_L40 + 1), "L")
  );
  assert_equal(failure.code, "too_long");
  assert_equal(
    failure.message,
    "El contenido no cabe en un QR con ese nivel de corrección.",
  );
});

test("el aviso de que no cabe lleva el nivel, el modo, lo escrito y lo máximo", () => {
  try {
    encode_qr("a".repeat(MAX_BYTES_L40 + 1), "L");
    throw new Error("it should not fit");
  } catch (error) {
    assert_true(error instanceof QrError);
    assert_deep_equal(error.details, {
      level: "L",
      mode: "byte",
      count: MAX_BYTES_L40 + 1,
      max_count: MAX_BYTES_L40,
    });
  }
  // The same text in numbers: 7.089 fit and 7.090 do not.
  assert_equal(encode_qr("1".repeat(7089), "L").version, 40);
  const failure = error_code_of(() => encode_qr("1".repeat(7090), "L"));
  assert_equal(failure.code, "too_long");
});

test("capacidades de la norma, por modo, en las versiones 1 y 40 y en los cuatro niveles", () => {
  for (
    const [key, [numeric, alphanumeric, bytes]] of Object.entries(CAPACITY)
  ) {
    const [version, level] = key.split("-");
    assert_equal(
      max_characters(Number(version), level, "numeric"),
      numeric,
      `${key} numérico`,
    );
    assert_equal(
      max_characters(Number(version), level, "alphanumeric"),
      alphanumeric,
      `${key} alfanumérico`,
    );
    assert_equal(
      max_characters(Number(version), level, "byte"),
      bytes,
      `${key} bytes`,
    );
    // The edge: that many fit in this version and one more does not.
    assert_equal(find_version("numeric", numeric, level), Number(version));
    assert_equal(find_version("byte", bytes, level), Number(version));
    if (version === "1") {
      assert_equal(find_version("numeric", numeric + 1, level), 2);
      assert_equal(find_version("alphanumeric", alphanumeric + 1, level), 2);
      assert_equal(find_version("byte", bytes + 1, level), 2);
    } else {
      assert_equal(find_version("numeric", numeric + 1, level), 0);
      assert_equal(find_version("alphanumeric", alphanumeric + 1, level), 0);
      assert_equal(find_version("byte", bytes + 1, level), 0);
    }
  }
});

test("fitting_level da el nivel más alto, por debajo del pedido, en el que sí cabe", () => {
  assert_equal(fitting_level("a".repeat(1500), "H"), "Q");
  assert_equal(fitting_level("a".repeat(1700), "H"), "M");
  assert_equal(fitting_level("a".repeat(2400), "H"), "L");
  assert_equal(fitting_level("a".repeat(MAX_BYTES_L40 + 1), "H"), null);
  // Nothing is below L.
  assert_equal(fitting_level("a".repeat(10), "L"), null);
});

test("encode_qr rechaza lo vacío y un nivel que no existe, y usa M si no se dice", () => {
  assert_deep_equal(error_code_of(() => encode_qr("")), {
    code: "empty",
    message: "No hay nada que codificar.",
  });
  assert_deep_equal(error_code_of(() => encode_qr("a", "X")), {
    code: "invalid_input",
    message: "Nivel de corrección desconocido.",
  });
  assert_equal(encode_qr("hola").level, "M");
  assert_deep_equal(ERROR_LEVELS, LEVELS);
});

// ---------------------------------------------------------------------------
// Tables of the encoder against the standard
// ---------------------------------------------------------------------------

test("las 48 filas de bloques: las palabras de datos del codificador son las de la norma", () => {
  assert_equal(Object.keys(BLOCK_TABLE).length, 48);
  for (const [key, row] of Object.entries(BLOCK_TABLE)) {
    const [version, level] = key.split("-");
    const [, count_1, data_1, count_2, data_2] = row;
    assert_equal(
      data_codeword_count(Number(version), level),
      count_1 * data_1 + count_2 * data_2,
      key,
    );
  }
});

test("los bits de formato de los 32 casos (nivel y máscara) son los de la tabla de la norma", () => {
  for (const level of LEVELS) {
    for (let mask = 0; mask < 8; mask += 1) {
      assert_equal(
        bits_of(format_bits_for(level, mask), 15),
        FORMAT_TABLE[level][mask],
        `${level} máscara ${mask}`,
      );
      // The reader computes it on its own with the BCH code.
      assert_equal(
        bits_of(format_word(level, mask), 15),
        FORMAT_TABLE[level][mask],
        `lector ${level} máscara ${mask}`,
      );
    }
  }
});

test("los bits de versión de las versiones 7, 8, 9, 10, 27 y 40 son los de la norma", () => {
  for (const [version, expected] of Object.entries(VERSION_TABLE)) {
    assert_equal(
      bits_of(version_bits_for(Number(version)), 18),
      bits_of(expected, 18),
      `versión ${version}`,
    );
  }
});

test("los centros de los patrones de alineación coinciden con los de la norma", () => {
  for (const [version, centers] of Object.entries(ALIGNMENT_CENTERS)) {
    assert_deep_equal(
      get_alignment_positions(Number(version)),
      centers,
      `versión ${version}`,
    );
  }
  // The version 32 is the one that does not follow the rule of the others.
  assert_deep_equal(
    get_alignment_positions(32),
    [6, 34, 60, 86, 112, 138],
  );
  for (let version = 2; version <= 40; version += 1) {
    const positions = get_alignment_positions(version);
    assert_equal(positions.length, Math.floor(version / 7) + 2, `${version}`);
    assert_equal(positions[0], 6);
    assert_equal(positions[positions.length - 1], version * 4 + 10);
  }
});

// ---------------------------------------------------------------------------
// Mask penalty (4.6)
// ---------------------------------------------------------------------------

test("penalización: una matriz de 21x21 toda blanca suma 798 + 1.200 + 90 y un tablero de ajedrez 0", () => {
  // Runs: 42 lines of 21 give 3 + 16 each = 798. Blocks: 20 x 20 squares of
  // 2x2, 3 each = 1.200. Balance: 0 % dark is 9 steps of 10 from 45 = 90.
  assert_equal(penalty_score(square(21, () => false)), 798 + 1200 + 90);
  assert_equal(penalty_score(square(21, (x, y) => (x + y) % 2 === 0)), 0);
});

test("penalización: un caso de 11x11 sumado a mano con las cuatro reglas", () => {
  // All light except the first row, which is 1 0 1 1 1 0 1 0 0 0 0.
  //   Runs: the 10 rows of 11 give 9 each = 90; the 11 columns give 8 each
  //     for the 5 with a dark module on top (columns 0, 2, 3, 4, 6) and 9 for
  //     the other 6 = 40 + 54 = 94; the first row has no run of 5.
  //   Finder-like 1:1:3:1:1 with four light modules: once, in the first row = 40.
  //   Blocks: 3 in rows 0-1 (pairs of light at columns 7-8, 8-9, 9-10) and
  //     9 x 10 = 90 below = 93 x 3 = 279.
  //   Balance: 5 of 121 dark = 4.1 %, 9 steps of 10 = 90.
  const first_row = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const matrix = square(11, (x, y) => y === 0 && first_row[x] === 1);
  assert_equal(penalty_score(matrix), 90 + 94 + 40 + 279 + 90);
});

test("penalización: una corrida de 4 no suma, una de 5 suma 3 y una de 6 suma 4 (matrices blancas de 4, 5 y 6)", () => {
  // All light, n x n: 2n lines of n. Each line scores 3 + (n - 5) from n = 5
  // and nothing below. Blocks: (n - 1)^2 squares of 3. Balance: 90.
  //   n = 4: 0 + 9 x 3 + 90 = 117
  //   n = 5: 10 x 3 + 16 x 3 + 90 = 168
  //   n = 6: 12 x 4 + 25 x 3 + 90 = 213
  assert_equal(penalty_score(square(4, () => false)), 117);
  assert_equal(penalty_score(square(5, () => false)), 168);
  assert_equal(penalty_score(square(6, () => false)), 213);
});

test("penalización: un 2x2 con tres módulos iguales y uno distinto no cuenta como bloque", () => {
  // 5x5 all light except the last module. Runs: the 4 rows and 4 columns of 5
  // light give 3 each = 24. Blocks: 16 squares of 2x2, but the one that holds
  // the dark module is not a block: 15 x 3 = 45. Balance: 4 % dark is 9 steps
  // of 10 = 90.
  assert_equal(
    penalty_score(square(5, (x, y) => x === 4 && y === 4)),
    24 + 45 + 90,
  );
});

// ---------------------------------------------------------------------------
// Read back with the reader
// ---------------------------------------------------------------------------

function round_trip(text, level) {
  const encoded = encode_qr(text, level);
  const read = read_qr(encoded.matrix);
  assert_equal(read.text, text, `${level}: el texto leído es el escrito`);
  assert_equal(read.version, encoded.version, "versión leída");
  assert_equal(read.level, level, "nivel leído");
  assert_equal(read.mode, encoded.mode, "modo leído");
  assert_equal(read.mask, encoded.mask, "máscara leída");
  return { encoded, read };
}

test("lectura de vuelta: HELLO WORLD en 1-M da las mismas palabras de datos y de corrección", () => {
  const { read } = round_trip("HELLO WORLD", "M");
  assert_deep_equal(read.data_codewords, HELLO_DATA);
  assert_deep_equal(read.codewords, [...HELLO_DATA, ...HELLO_ECC]);
});

test("lectura de vuelta: los tres modos en las versiones 1 y 40, en los niveles L y H", () => {
  const texts = {
    numeric: ["1", "12", "123", "0123456789", "1".repeat(41)],
    alphanumeric: ["A", "AB", "HOLA MUNDO 2026", "A".repeat(25)],
    byte: ["a", "hola, mundo", "a".repeat(17)],
  };
  for (const level of ["L", "H"]) {
    for (const [mode, list] of Object.entries(texts)) {
      for (const text of list) {
        if (find_version(mode, text.length, level) === 0) continue;
        const { encoded } = round_trip(text, level);
        assert_equal(encoded.mode, mode, text);
      }
    }
  }
});

test("lectura de vuelta: la capacidad máxima de las versiones 1, 2, 7, 10, 27 y 40, en los cuatro niveles, y un byte más sube de versión", () => {
  for (const [version, by_level] of Object.entries(BYTE_CAPACITY)) {
    for (const level of LEVELS) {
      const full = "a".repeat(by_level[level]);
      const { encoded } = round_trip(full, level);
      assert_equal(encoded.version, Number(version), `${version}-${level}`);
      // Beyond the edge: the next version, or no room at all in the last.
      if (version === "40") {
        const failure = error_code_of(() => encode_qr(`${full}a`, level));
        assert_equal(failure.code, "too_long");
      } else {
        assert_true(
          encode_qr(`${full}a`, level).version > Number(version),
          `${version}-${level} + 1`,
        );
      }
    }
  }
});

test("lectura de vuelta: los 45 signos del modo alfanumérico, cada uno en su lugar", () => {
  const charset = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
  for (const text of [charset, [...charset].reverse().join("")]) {
    const { encoded } = round_trip(text, "L");
    assert_equal(encoded.mode, "alphanumeric", text);
  }
});

test("lectura de vuelta: la capacidad máxima numérica y alfanumérica de la versión 40 (L)", () => {
  round_trip("1234567890".repeat(708) + "123456789", "L");
  round_trip("A".repeat(4296), "L");
});

test("lectura de vuelta: tildes, eñes, japonés y emoji salen idénticos", () => {
  const texts = [
    "Año nuevo, ñandú y canción",
    "áéíóú ÁÉÍÓÚ ñ Ñ ü ¿? ¡!",
    "日本語のテキスト",
    "😀👍🎉 emoji",
    "mezcla: Año 日本 😀 fin",
    "https://ejemplo.com/ruta?x=á&y=ñ",
  ];
  for (const level of LEVELS) {
    for (const text of texts) {
      const { encoded } = round_trip(text, level);
      assert_equal(encoded.mode, "byte", text);
    }
  }
});

test("lectura de vuelta: saltos de línea, espacios y símbolos en un texto largo", () => {
  round_trip("línea 1\nlínea 2\r\n\tcon tabulación y   espacios", "M");
  round_trip('{"a": [1, 2, 3], "b": "x"}'.repeat(4), "Q");
});

test("el lector rechaza lo que está mal, y dice en qué capa: un módulo cambiado en cada una", () => {
  const { matrix } = encode_qr("HELLO WORLD", "M");
  const flipped = (x, y) =>
    matrix.map((row, row_index) =>
      row.map((dark, column) => row_index === y && column === x ? !dark : dark)
    );
  const reason = (changed) => {
    try {
      read_qr(changed);
    } catch (error) {
      return error.message;
    }
    return "it was read without a complaint";
  };
  // Row 0 of column 8 is one of the format bits of the first copy.
  assert_equal(
    reason(flipped(8, 0)),
    "qr_reader: format: the two copies differ",
  );
  assert_equal(
    reason(flipped(0, 0)),
    "qr_reader: fixed patterns: finder pattern at 0,0 (0,0)",
  );
  assert_equal(
    reason(flipped(10, 6)),
    "qr_reader: fixed patterns: timing row at 10",
  );
  assert_equal(
    reason(flipped(8, 13)),
    "qr_reader: fixed patterns: the dark module is light",
  );
  // One data module: the Reed-Solomon syndromes are no longer zero.
  assert_true(
    reason(flipped(20, 20)).startsWith("qr_reader: Reed-Solomon: block 0"),
    reason(flipped(20, 20)),
  );
  assert_equal(
    reason(square(22, () => false)),
    "qr_reader: size: 22 is not the size of a version in the tables",
  );
});

test("la máscara elegida es la de menor penalización (la de menor número si empatan), vista con el lector", () => {
  const texts = [
    ["HELLO WORLD", "M"],
    ["https://ejemplo.com/mesa-1", "Q"],
    ["0123456789012345", "L"],
    ["Año nuevo, ñandú y canción 日本語", "H"],
    ["a".repeat(200), "M"],
    ["WIFI:T:WPA;S:Casa;P:clave;;", "L"],
  ];
  for (const [text, level] of texts) {
    const { matrix, mask } = encode_qr(text, level);
    const scores = Array.from(
      { length: 8 },
      (_, candidate) => penalty_score(with_mask(matrix, candidate)),
    );
    const best = scores.indexOf(Math.min(...scores));
    assert_equal(mask, best, `${text}: puntajes ${scores.join(",")}`);
    // Putting the same mask back leaves the matrix as it is.
    assert_deep_equal(with_mask(matrix, mask), matrix);
    // Every mask gives a code that reads back to the same text.
    for (let candidate = 0; candidate < 8; candidate += 1) {
      assert_equal(
        read_qr(with_mask(matrix, candidate)).text,
        text,
        `${text}: máscara ${candidate}`,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// Content builders (4.6)
// ---------------------------------------------------------------------------

test("Wi-Fi: la red Casa;2 con clave p@ss,word en WPA (4.6)", () => {
  assert_equal(
    build_wifi_text({
      ssid: "Casa;2",
      password: "p@ss,word",
      security: "WPA",
      hidden: false,
    }),
    "WIFI:T:WPA;S:Casa\\;2;P:p@ss\\,word;;",
  );
});

test("Wi-Fi: un nombre o clave solo hexadecimal va entre comillas", () => {
  assert_equal(
    build_wifi_text({
      ssid: "1234",
      password: "abcdef",
      security: "WPA",
      hidden: false,
    }),
    'WIFI:T:WPA;S:"1234";P:"abcdef";;',
  );
  assert_equal(
    build_wifi_text({
      ssid: "123g",
      password: "x",
      security: "WEP",
      hidden: false,
    }),
    "WIFI:T:WEP;S:123g;P:x;;",
  );
});

test("Wi-Fi: red oculta, sin clave y los cinco signos que se escapan", () => {
  assert_equal(
    build_wifi_text({
      ssid: "Red",
      password: "k",
      security: "WPA",
      hidden: true,
    }),
    "WIFI:T:WPA;S:Red;P:k;H:true;;",
  );
  assert_equal(
    build_wifi_text({
      ssid: " Red ",
      password: "ignorada",
      security: "nopass",
      hidden: false,
    }),
    "WIFI:T:nopass;S:Red;;",
  );
  assert_equal(
    build_wifi_text({
      ssid: 'a\\b;c,d:e"f',
      password: "k",
      security: "WPA",
      hidden: false,
    }),
    'WIFI:T:WPA;S:a\\\\b\\;c\\,d\\:e\\"f;P:k;;',
  );
});

test("Wi-Fi: los avisos de lo que falta", () => {
  assert_deep_equal(
    error_code_of(() =>
      build_wifi_text({ ssid: "  ", password: "k", security: "WPA" })
    ),
    { code: "empty", message: "Escribe el nombre de la red." },
  );
  assert_deep_equal(
    error_code_of(() =>
      build_wifi_text({ ssid: "R", password: "k", security: "WPA3" })
    ),
    { code: "invalid_input", message: "Tipo de seguridad desconocido." },
  );
  assert_deep_equal(
    error_code_of(() =>
      build_wifi_text({ ssid: "R", password: "", security: "WPA" })
    ),
    {
      code: "invalid_input",
      message: "Escribe la clave de la red, o elige «Sin clave».",
    },
  );
});

test("Contacto: empieza por BEGIN:VCARD y VERSION:3.0, termina en END:VCARD, con N y FN", () => {
  const text = build_contact_text({
    first_name: "Ana",
    last_name: "Pérez",
    phone: "+57 300 123 4567",
    email: "ana@ejemplo.co",
    company: "ACME, S.A.",
    job_title: "Dev; QA",
    website: "https://ejemplo.co/a,b",
  });
  assert_equal(
    text,
    [
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:Pérez;Ana;;;",
      "FN:Ana Pérez",
      "ORG:ACME\\, S.A.",
      "TITLE:Dev\\; QA",
      "TEL;TYPE=CELL:+57 300 123 4567",
      "EMAIL:ana@ejemplo.co",
      "URL:https://ejemplo.co/a,b",
      "END:VCARD",
    ].join("\r\n"),
  );
  assert_true(text.startsWith("BEGIN:VCARD\r\nVERSION:3.0"));
  assert_true(text.endsWith("END:VCARD"));
});

test("Contacto: solo el nombre, y los escapes de barra y salto de línea", () => {
  assert_equal(
    build_contact_text({ first_name: " Ana " }),
    "BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Ana;;;\r\nFN:Ana\r\nEND:VCARD",
  );
  assert_equal(
    build_contact_text({ first_name: "A", company: "X\\Y\nZ" }),
    "BEGIN:VCARD\r\nVERSION:3.0\r\nN:;A;;;\r\nFN:A\r\nORG:X\\\\Y\\nZ\r\nEND:VCARD",
  );
});

test("Contacto: los avisos de nombre, teléfono y correo", () => {
  assert_deep_equal(
    error_code_of(() => build_contact_text({ first_name: " " })),
    { code: "empty", message: "Escribe al menos el nombre." },
  );
  assert_deep_equal(
    error_code_of(() =>
      build_contact_text({ first_name: "A", phone: "300 abc" })
    ),
    {
      code: "invalid_input",
      message:
        "El teléfono solo puede tener números, espacios y los signos + - ( ).",
    },
  );
  assert_deep_equal(
    error_code_of(() =>
      build_contact_text({ first_name: "A", email: "sin-arroba" })
    ),
    {
      code: "invalid_input",
      message: "El correo no parece válido. Revisa que tenga @ y un dominio.",
    },
  );
  // A phone with the allowed signs and an email with a subdomain are fine.
  assert_true(
    build_contact_text({
      first_name: "A",
      phone: "+57 (300) 123-4567",
      email: "a@b.c.co",
    }).includes("TEL;TYPE=CELL:+57 (300) 123-4567"),
  );
});

test("WhatsApp: 57, 3001234567 y Hola dan el enlace de 4.6", () => {
  assert_equal(
    build_whatsapp_text({
      country_code: "57",
      number: "3001234567",
      message: "Hola",
    }),
    "https://wa.me/573001234567?text=Hola",
  );
});

test("WhatsApp: signos y ceros del número, mensaje con tildes y sin mensaje", () => {
  assert_equal(
    build_whatsapp_text({
      country_code: "+57",
      number: "0300 123-4567",
      message: "  ",
    }),
    "https://wa.me/573001234567",
  );
  assert_equal(
    build_whatsapp_text({
      country_code: "57",
      number: "3001234567",
      message: "Hola, ¿qué tal?",
    }),
    "https://wa.me/573001234567?text=Hola%2C%20%C2%BFqu%C3%A9%20tal%3F",
  );
});

test("WhatsApp: de 7 a 15 dígitos con el indicativo, en el borde y uno más allá", () => {
  const number = (country, local) =>
    build_whatsapp_text({ country_code: country, number: local });
  assert_equal(number("1", "234567"), "https://wa.me/1234567");
  assert_equal(
    number("57", "1234567890123"),
    "https://wa.me/571234567890123",
  );
  const message =
    "El número completo debe tener entre 7 y 15 dígitos con el indicativo.";
  assert_deep_equal(error_code_of(() => number("1", "23456")), {
    code: "invalid_input",
    message,
  });
  assert_deep_equal(error_code_of(() => number("57", "12345678901234")), {
    code: "invalid_input",
    message,
  });
});

test("WhatsApp: los avisos del número y del indicativo", () => {
  assert_deep_equal(
    error_code_of(() =>
      build_whatsapp_text({ country_code: "57", number: "  " })
    ),
    { code: "empty", message: "Escribe el número de WhatsApp." },
  );
  assert_deep_equal(
    error_code_of(() =>
      build_whatsapp_text({ country_code: "", number: "3001234567" })
    ),
    {
      code: "invalid_input",
      message: "Escribe el indicativo del país, por ejemplo 57.",
    },
  );
});
