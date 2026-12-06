// A QR reader, only for the tests (docs/03-arquitectura.md, 9.7). It takes the
// matrix of dark modules that js/qr_encoder.js makes and reads it back to the
// text, checking every layer of the standard on the way.
//
// It is independent of the encoder on purpose, so that one cannot hide the
// mistakes of the other:
//   - it imports nothing from js/;
//   - its tables are typed from the public ISO/IEC 18004 data (the block table
//     and the alignment pattern centers, as published in the ZXing project's
//     Version.java), not from the encoder;
//   - its field arithmetic is GF(256) with logarithm tables, not the bit by
//     bit multiplication of the encoder.
//
// Limits: it reads only the versions of its tables (1 to 10, 27 and 40) and one
// segment of text (numeric, alphanumeric or bytes), which is all the encoder
// writes. It does not check that the mask chosen is the best one: any of the
// eight is read the same way. The penalty values of the tests cover that.

// Per version and level: [ECC codewords per block, blocks of group 1, data
// codewords of each, blocks of group 2, data codewords of each]. Group 1 has
// the shorter blocks.
const BLOCK_TABLE = {
  "1-L": [7, 1, 19, 0, 0],
  "1-M": [10, 1, 16, 0, 0],
  "1-Q": [13, 1, 13, 0, 0],
  "1-H": [17, 1, 9, 0, 0],
  "2-L": [10, 1, 34, 0, 0],
  "2-M": [16, 1, 28, 0, 0],
  "2-Q": [22, 1, 22, 0, 0],
  "2-H": [28, 1, 16, 0, 0],
  "3-L": [15, 1, 55, 0, 0],
  "3-M": [26, 1, 44, 0, 0],
  "3-Q": [18, 2, 17, 0, 0],
  "3-H": [22, 2, 13, 0, 0],
  "4-L": [20, 1, 80, 0, 0],
  "4-M": [18, 2, 32, 0, 0],
  "4-Q": [26, 2, 24, 0, 0],
  "4-H": [16, 4, 9, 0, 0],
  "5-L": [26, 1, 108, 0, 0],
  "5-M": [24, 2, 43, 0, 0],
  "5-Q": [18, 2, 15, 2, 16],
  "5-H": [22, 2, 11, 2, 12],
  "6-L": [18, 2, 68, 0, 0],
  "6-M": [16, 4, 27, 0, 0],
  "6-Q": [24, 4, 19, 0, 0],
  "6-H": [28, 4, 15, 0, 0],
  "7-L": [20, 2, 78, 0, 0],
  "7-M": [18, 4, 31, 0, 0],
  "7-Q": [18, 2, 14, 4, 15],
  "7-H": [26, 4, 13, 1, 14],
  "8-L": [24, 2, 97, 0, 0],
  "8-M": [22, 2, 38, 2, 39],
  "8-Q": [22, 4, 18, 2, 19],
  "8-H": [26, 4, 14, 2, 15],
  "9-L": [30, 2, 116, 0, 0],
  "9-M": [22, 3, 36, 2, 37],
  "9-Q": [20, 4, 16, 4, 17],
  "9-H": [24, 4, 12, 4, 13],
  "10-L": [18, 2, 68, 2, 69],
  "10-M": [26, 4, 43, 1, 44],
  "10-Q": [24, 6, 19, 2, 20],
  "10-H": [28, 6, 15, 2, 16],
  "27-L": [30, 8, 122, 4, 123],
  "27-M": [28, 22, 45, 3, 46],
  "27-Q": [30, 8, 23, 26, 24],
  "27-H": [30, 12, 15, 28, 16],
  "40-L": [30, 19, 118, 6, 119],
  "40-M": [28, 18, 47, 31, 48],
  "40-Q": [30, 34, 24, 34, 25],
  "40-H": [30, 20, 15, 61, 16],
};

const ALIGNMENT_CENTERS = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  27: [6, 34, 62, 90, 118],
  40: [6, 30, 58, 86, 114, 142, 170],
};

// Bits left over after the last codeword, by version.
const REMAINDER_BITS = {
  1: 0,
  2: 7,
  3: 7,
  4: 7,
  5: 7,
  6: 7,
  7: 0,
  8: 0,
  9: 0,
  10: 0,
  27: 4,
  40: 0,
};

// The two bits of the level in the format information (not in order).
const LEVEL_OF_BITS = { 1: "L", 0: "M", 3: "Q", 2: "H" };
const BITS_OF_LEVEL = { L: 1, M: 0, Q: 3, H: 2 };
const FORMAT_GENERATOR = 0x537;
const FORMAT_XOR = 0x5412;
const VERSION_GENERATOR = 0x1f25;
const ALPHANUMERIC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
const PAD_BYTES = [0xec, 0x11];

// ---------------------------------------------------------------------------
// GF(256) with logarithm tables (primitive polynomial 0x11D)
// ---------------------------------------------------------------------------

const GF_EXP = new Array(512).fill(0);
const GF_LOG = new Array(256).fill(0);

function build_gf_tables() {
  let value = 1;
  for (let power = 0; power < 255; power += 1) {
    GF_EXP[power] = value;
    GF_LOG[value] = power;
    value <<= 1;
    if (value >= 256) value ^= 0x11d;
  }
  // Doubled, so that a sum of two logarithms needs no remainder.
  for (let power = 255; power < 512; power += 1) {
    GF_EXP[power] = GF_EXP[power - 255];
  }
}
build_gf_tables();

function gf_multiply(left, right) {
  if (left === 0 || right === 0) return 0;
  return GF_EXP[GF_LOG[left] + GF_LOG[right]];
}

// The value of the block (its coefficients from the highest power) at 2^power.
function evaluate_at_power(block, power) {
  const point = GF_EXP[power];
  let result = 0;
  for (const coefficient of block) {
    result = gf_multiply(result, point) ^ coefficient;
  }
  return result;
}

// ---------------------------------------------------------------------------
// BCH codes of the format and version information
// ---------------------------------------------------------------------------

function bit_length(value) {
  return value === 0 ? 0 : 32 - Math.clz32(value);
}

function bch_remainder(value, generator) {
  const generator_length = bit_length(generator);
  let remainder = value;
  for (
    let shift = bit_length(value) - generator_length;
    shift >= 0;
    shift -= 1
  ) {
    if ((remainder >>> (shift + generator_length - 1)) & 1) {
      remainder ^= generator << shift;
    }
  }
  return remainder;
}

// The 15 bits of the format information of a level and a mask, ready to write.
export function format_word(level, mask) {
  const data = (BITS_OF_LEVEL[level] << 3) | mask;
  return ((data << 10) | bch_remainder(data << 10, FORMAT_GENERATOR)) ^
    FORMAT_XOR;
}

// Where the format bits are, most significant bit first: [x, y] of each.
function format_positions(size) {
  const first = [];
  for (let x = 0; x <= 5; x += 1) first.push([x, 8]);
  first.push([7, 8], [8, 8], [8, 7]);
  for (let y = 5; y >= 0; y -= 1) first.push([8, y]);
  const second = [];
  for (let y = size - 1; y >= size - 7; y -= 1) second.push([8, y]);
  for (let x = size - 8; x <= size - 1; x += 1) second.push([x, 8]);
  return [first, second];
}

function read_bits(matrix, positions) {
  return positions.reduce(
    (value, [x, y]) => (value << 1) | (matrix[y][x] ? 1 : 0),
    0,
  );
}

// Where the version bits are (versions 7 and up), most significant bit first.
function version_positions(size) {
  const first = [];
  const second = [];
  for (let y = 5; y >= 0; y -= 1) {
    for (let x = size - 9; x >= size - 11; x -= 1) {
      first.push([x, y]);
      second.push([y, x]);
    }
  }
  return [first, second];
}

// ---------------------------------------------------------------------------
// Layout of the fixed patterns
// ---------------------------------------------------------------------------

const MASKS = [
  (row, column) => (row + column) % 2 === 0,
  (row) => row % 2 === 0,
  (_row, column) => column % 3 === 0,
  (row, column) => (row + column) % 3 === 0,
  (row, column) => (Math.floor(row / 2) + Math.floor(column / 3)) % 2 === 0,
  (row, column) => ((row * column) % 2) + ((row * column) % 3) === 0,
  (row, column) => (((row * column) % 2) + ((row * column) % 3)) % 2 === 0,
  (row, column) => (((row + column) % 2) + ((row * column) % 3)) % 2 === 0,
];

function alignment_origins(version) {
  const centers = ALIGNMENT_CENTERS[version];
  const last = centers.length - 1;
  const origins = [];
  centers.forEach((x, column) => {
    centers.forEach((y, row) => {
      const on_finder = (column === 0 && row === 0) ||
        (column === 0 && row === last) ||
        (column === last && row === 0);
      if (!on_finder) origins.push([x, y]);
    });
  });
  return origins;
}

// true where the module belongs to a fixed pattern (not to the data).
function function_map(version) {
  const size = version * 4 + 17;
  const map = Array.from({ length: size }, () => new Array(size).fill(false));
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const finder_zone = (x < 8 && y < 8) || (x >= size - 8 && y < 8) ||
        (x < 8 && y >= size - 8);
      const format_zone = (y === 8 && (x <= 8 || x >= size - 8)) ||
        (x === 8 && (y <= 8 || y >= size - 8));
      const timing = x === 6 || y === 6;
      const version_zone = version >= 7 &&
        ((x >= size - 11 && x <= size - 9 && y <= 5) ||
          (y >= size - 11 && y <= size - 9 && x <= 5));
      if (finder_zone || format_zone || timing || version_zone) {
        map[y][x] = true;
      }
    }
  }
  for (const [center_x, center_y] of alignment_origins(version)) {
    for (let delta_y = -2; delta_y <= 2; delta_y += 1) {
      for (let delta_x = -2; delta_x <= 2; delta_x += 1) {
        map[center_y + delta_y][center_x + delta_x] = true;
      }
    }
  }
  return map;
}

function check_fixed_patterns(matrix, version) {
  const size = version * 4 + 17;
  const fail = (what) => {
    throw new Error(`qr_reader: fixed patterns: ${what}`);
  };
  for (const [origin_x, origin_y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    for (let delta_y = 0; delta_y < 7; delta_y += 1) {
      for (let delta_x = 0; delta_x < 7; delta_x += 1) {
        const expected =
          Math.max(Math.abs(delta_x - 3), Math.abs(delta_y - 3)) !== 2;
        if (matrix[origin_y + delta_y][origin_x + delta_x] !== expected) {
          fail(
            `finder pattern at ${origin_x},${origin_y} (${delta_x},${delta_y})`,
          );
        }
      }
    }
  }
  // The separators: the light ring around each finder pattern.
  for (let index = 0; index < 8; index += 1) {
    for (
      const [x, y] of [
        [7, index],
        [index, 7],
        [size - 8, index],
        [size - 8 + index, 7],
        [7, size - 8 + index],
        [index, size - 8],
      ]
    ) {
      if (matrix[y][x]) fail(`separator at ${x},${y}`);
    }
  }
  for (let index = 8; index < size - 8; index += 1) {
    const expected = index % 2 === 0;
    if (matrix[6][index] !== expected) fail(`timing row at ${index}`);
    if (matrix[index][6] !== expected) fail(`timing column at ${index}`);
  }
  for (const [center_x, center_y] of alignment_origins(version)) {
    for (let delta_y = -2; delta_y <= 2; delta_y += 1) {
      for (let delta_x = -2; delta_x <= 2; delta_x += 1) {
        const expected = Math.max(Math.abs(delta_x), Math.abs(delta_y)) !== 1;
        if (matrix[center_y + delta_y][center_x + delta_x] !== expected) {
          fail(`alignment pattern at ${center_x},${center_y}`);
        }
      }
    }
  }
  if (!matrix[size - 8][8]) fail("the dark module is light");
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

function read_format(matrix, size) {
  const [first, second] = format_positions(size).map((positions) =>
    read_bits(matrix, positions)
  );
  if (first !== second) {
    throw new Error("qr_reader: format: the two copies differ");
  }
  const data = first ^ FORMAT_XOR;
  if (bch_remainder(data, FORMAT_GENERATOR) !== 0) {
    throw new Error("qr_reader: format: the BCH code does not check");
  }
  return { level: LEVEL_OF_BITS[data >>> 13], mask: (data >>> 10) & 7 };
}

function check_version_bits(matrix, size, version) {
  if (version < 7) return;
  const [first, second] = version_positions(size).map((positions) =>
    read_bits(matrix, positions)
  );
  if (first !== second) {
    throw new Error("qr_reader: version: the two copies differ");
  }
  if (bch_remainder(first, VERSION_GENERATOR) !== 0) {
    throw new Error("qr_reader: version: the BCH code does not check");
  }
  if (first >>> 12 !== version) {
    throw new Error(
      `qr_reader: version: the bits say ${
        first >>> 12
      }, the size says ${version}`,
    );
  }
}

// The data bits in reading order, with the mask taken off: two columns at a
// time from the right, upward and downward in turn, skipping the timing column.
function read_data_bits(matrix, version, mask) {
  const size = version * 4 + 17;
  const fixed = function_map(version);
  const bits = [];
  // The right column of each pair: 6 is the timing column, so the pairs
  // after it are shifted by one.
  const rights = [];
  for (let right = size - 1; right >= 7; right -= 2) rights.push(right);
  for (let right = 5; right >= 1; right -= 2) rights.push(right);
  rights.forEach((right, index) => {
    const upward = index % 2 === 0;
    for (let step = 0; step < size; step += 1) {
      const y = upward ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (!fixed[y][x]) bits.push(matrix[y][x] !== MASKS[mask](y, x));
      }
    }
  });
  return bits;
}

function bits_to_bytes(bits) {
  const bytes = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    let value = 0;
    for (let offset = 0; offset < 8; offset += 1) {
      value = (value << 1) | (bits[index + offset] ? 1 : 0);
    }
    bytes.push(value);
  }
  return bytes;
}

// Splits the codewords into blocks, undoing the interleaving, and checks that
// the Reed-Solomon syndromes of each block are zero.
function deinterleave(codewords, version, level) {
  const [ecc_length, count_1, data_1, count_2, data_2] =
    BLOCK_TABLE[`${version}-${level}`];
  const data_lengths = [
    ...new Array(count_1).fill(data_1),
    ...new Array(count_2).fill(data_2),
  ];
  const blocks = data_lengths.map(() => ({ data: [], ecc: [] }));
  let cursor = 0;
  for (let position = 0; position < Math.max(...data_lengths); position += 1) {
    blocks.forEach((block, index) => {
      if (position < data_lengths[index]) block.data.push(codewords[cursor++]);
    });
  }
  for (let position = 0; position < ecc_length; position += 1) {
    blocks.forEach((block) => block.ecc.push(codewords[cursor++]));
  }
  blocks.forEach((block, index) => {
    const whole = [...block.data, ...block.ecc];
    for (let power = 0; power < ecc_length; power += 1) {
      if (evaluate_at_power(whole, power) !== 0) {
        throw new Error(
          `qr_reader: Reed-Solomon: block ${index} has a syndrome that is not zero (2^${power})`,
        );
      }
    }
  });
  return { blocks, ecc_length, total: cursor };
}

function count_bit_length(mode, version) {
  const sizes = { 1: [10, 12, 14], 2: [9, 11, 13], 4: [8, 16, 16] }[mode];
  return version <= 9 ? sizes[0] : version <= 26 ? sizes[1] : sizes[2];
}

// The text in the data codewords, and a check of the terminator and the padding.
function decode_data(data_codewords, version) {
  const bits = data_codewords.flatMap((byte) =>
    Array.from({ length: 8 }, (_, index) => (byte >>> (7 - index)) & 1)
  );
  let cursor = 0;
  const take = (length) => {
    if (cursor + length > bits.length) {
      throw new Error("qr_reader: data: runs past the end of the data");
    }
    let value = 0;
    for (let index = 0; index < length; index += 1) {
      value = (value << 1) | bits[cursor++];
    }
    return value;
  };
  const mode = take(4);
  if (![1, 2, 4].includes(mode)) {
    throw new Error(`qr_reader: data: unknown mode ${mode}`);
  }
  const count = take(count_bit_length(mode, version));
  let text = "";
  if (mode === 1) {
    for (let left = count; left > 0; left -= 3) {
      const digits = Math.min(left, 3);
      text += String(take([0, 4, 7, 10][digits])).padStart(digits, "0");
    }
  } else if (mode === 2) {
    for (let left = count; left > 0; left -= 2) {
      if (left >= 2) {
        const pair = take(11);
        text += ALPHANUMERIC[Math.floor(pair / 45)] + ALPHANUMERIC[pair % 45];
      } else {
        text += ALPHANUMERIC[take(6)];
      }
    }
  } else {
    const bytes = Array.from({ length: count }, () => take(8));
    text = new TextDecoder("utf-8", { fatal: true }).decode(
      new Uint8Array(bytes),
    );
  }
  // The terminator (up to four zeros), the zeros up to the byte and then the
  // pad bytes 0xEC and 0x11 one after the other.
  if (take(Math.min(4, bits.length - cursor)) !== 0) {
    throw new Error("qr_reader: padding: the terminator is not zero");
  }
  while (cursor % 8 !== 0) {
    if (take(1) !== 0) {
      throw new Error(
        "qr_reader: padding: a bit that is not zero before the pad bytes",
      );
    }
  }
  for (let pad = 0; cursor < bits.length; pad += 1) {
    if (take(8) !== PAD_BYTES[pad % 2]) {
      throw new Error(`qr_reader: padding: pad byte ${pad} is wrong`);
    }
  }
  return { text, mode: { 1: "numeric", 2: "alphanumeric", 4: "byte" }[mode] };
}

// Reads a matrix (rows of true = dark) back to its text. Throws an Error that
// says in which layer the matrix is wrong.
export function read_qr(matrix) {
  const size = matrix.length;
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || !BLOCK_TABLE[`${version}-L`]) {
    throw new Error(
      `qr_reader: size: ${size} is not the size of a version in the tables`,
    );
  }
  if (matrix.some((row) => row.length !== size)) {
    throw new Error("qr_reader: size: the matrix is not square");
  }

  const { level, mask } = read_format(matrix, size);
  check_version_bits(matrix, size, version);
  check_fixed_patterns(matrix, version);
  const bits = read_data_bits(matrix, version, mask);
  const remainder = bits.length % 8;
  if (remainder !== REMAINDER_BITS[version]) {
    throw new Error(
      `qr_reader: layout: ${remainder} bits are left over, the standard says ${
        REMAINDER_BITS[version]
      }`,
    );
  }
  const tail = bits.slice(bits.length - remainder);
  if (tail.some(Boolean)) {
    throw new Error("qr_reader: layout: the bits left over are not zero");
  }

  const codewords = bits_to_bytes(bits);
  const { blocks, ecc_length, total } = deinterleave(codewords, version, level);
  if (total !== codewords.length) {
    throw new Error(
      `qr_reader: layout: ${codewords.length} codewords in the matrix, ${total} in the table`,
    );
  }
  const data = blocks.flatMap((block) => block.data);
  return {
    ...decode_data(data, version),
    version,
    level,
    mask,
    data_codewords: data,
    ecc_length,
    codewords,
  };
}

// The same code with another mask (taken off and put on again), with its format
// information written again. Used to check that the encoder chose the mask of
// least penalty.
export function with_mask(matrix, mask) {
  const size = matrix.length;
  const version = (size - 17) / 4;
  const current = read_format(matrix, size);
  const fixed = function_map(version);
  const result = matrix.map((row, y) =>
    row.map((dark, x) => {
      if (fixed[y][x]) return dark;
      const without_old = dark !== MASKS[current.mask](y, x);
      return without_old !== MASKS[mask](y, x);
    })
  );
  const word = format_word(current.level, mask);
  for (const positions of format_positions(size)) {
    positions.forEach(([x, y], index) => {
      result[y][x] = ((word >>> (14 - index)) & 1) === 1;
    });
  }
  return result;
}

// The rectangles of the path of an SVG made by js/code_renderer.js, as
// [x, y, width, height]. The path is written as "M x y h w v h h -w z" for each
// rectangle; this reads it with its own pattern.
export function rects_from_svg(svg_text) {
  const number = "(-?[0-9.]+)";
  const pattern = new RegExp(
    `M${number} ${number}h${number}v${number}h${number}z`,
    "g",
  );
  return [...svg_text.matchAll(pattern)].map((match) =>
    match.slice(1, 5).map(Number)
  );
}

// The matrix a QR SVG draws: the module at (x, y) is dark if a rectangle covers
// it. The viewBox is the matrix plus four modules of quiet zone on each side.
export function matrix_from_svg(svg_text) {
  const view_box = /viewBox="0 0 ([0-9]+) ([0-9]+)"/.exec(svg_text);
  if (!view_box || view_box[1] !== view_box[2]) {
    throw new Error("qr_reader: svg: no square viewBox");
  }
  const quiet_zone = 4;
  const size = Number(view_box[1]) - 2 * quiet_zone;
  const matrix = Array.from(
    { length: size },
    () => new Array(size).fill(false),
  );
  for (const [x, y, width, height] of rects_from_svg(svg_text)) {
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        const inside = row >= quiet_zone && row < size + quiet_zone &&
          column >= quiet_zone && column < size + quiet_zone;
        if (!inside) {
          throw new Error(
            `qr_reader: svg: a dark module at ${column},${row} is in the quiet zone`,
          );
        }
        matrix[row - quiet_zone][column - quiet_zone] = true;
      }
    }
  }
  return matrix;
}

export { ALIGNMENT_CENTERS, BLOCK_TABLE, REMAINDER_BITS };
