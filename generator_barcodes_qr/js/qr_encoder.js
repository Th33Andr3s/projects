// QR code encoder (model 2, ISO/IEC 18004), written by hand: CLAUDE.md 2.2 does
// not allow extra libraries. These are pure functions that do not touch the
// screen, so they can be tested with known values.
//
// Path: text -> mode (numeric, alphanumeric or bytes) -> smallest version that
// fits -> data codewords -> blocks with Reed-Solomon correction -> matrix with
// fixed patterns -> best of the 8 masks -> final matrix. The output is a matrix
// of booleans: true = dark module.
//
// At the end of the file are the content builders (Wi-Fi, contact and
// WhatsApp): they build the text that is then encoded like any other.

export const ERROR_LEVELS = ["L", "M", "Q", "H"];

const MIN_VERSION = 1;
const MAX_VERSION = 40;

// Index of each level in the tables below
const LEVEL_INDEX = { L: 0, M: 1, Q: 2, H: 3 };
// The two bits of the level inside the format information (they do not follow
// the order L, M, Q, H)
const FORMAT_LEVEL_BITS = { L: 1, M: 0, Q: 3, H: 2 };

// Error-correction codewords per block, by level and version (index 0 of
// each row is not used)
// deno-fmt-ignore
const ECC_CODEWORDS_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];

// Number of error-correction blocks, by level and version
// deno-fmt-ignore
const BLOCK_COUNTS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

// The 45 characters of the alphanumeric mode: the value of each one is its
// position
const ALPHANUMERIC_CHARACTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

const MODE_NUMERIC = "numeric";
const MODE_ALPHANUMERIC = "alphanumeric";
const MODE_BYTE = "byte";
const MODE_INDICATORS = {
  [MODE_NUMERIC]: 0b0001,
  [MODE_ALPHANUMERIC]: 0b0010,
  [MODE_BYTE]: 0b0100,
};

// Padding codewords that alternate until the data is filled
const PAD_BYTES = [0xec, 0x11];

// Penalties of the four mask rules
const PENALTY_RUN = 3;
const PENALTY_BLOCK = 3;
const PENALTY_FINDER_LIKE = 40;
const PENALTY_BALANCE = 10;
const MIN_RUN_LENGTH = 5;
// Pattern like the finder one (1:1:3:1:1) with four light modules on one side,
// in both directions
const FINDER_LIKE_PATTERNS = [
  [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0],
  [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1],
];

// Own error of the encoder: `code` says what happened so the screen can
// choose the notice.
// empty: there is nothing to encode · too_long: it does not fit ·
// invalid_input: a field is not valid
export class QrError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = "QrError";
    this.code = code;
    this.details = details;
  }
}

// ---------------------------------------------------------------------------
// Mode, version and capacity
// ---------------------------------------------------------------------------

export function utf8_bytes(text) {
  return Array.from(new TextEncoder().encode(text));
}

// The most compact mode in which all the text fits. No ECI: current readers
// assume UTF-8.
export function detect_mode(text) {
  if (/^[0-9]+$/.test(text)) return MODE_NUMERIC;
  if (
    [...text].every((character) => ALPHANUMERIC_CHARACTERS.includes(character))
  ) return MODE_ALPHANUMERIC;
  return MODE_BYTE;
}

function count_characters(text, mode) {
  // In bytes mode the counter counts UTF-8 bytes; in the other two, characters
  // (all ASCII)
  return mode === MODE_BYTE ? utf8_bytes(text).length : text.length;
}

// How many bits the character counter takes: it grows with the version
function count_bit_length(mode, version) {
  const sizes = {
    [MODE_NUMERIC]: [10, 12, 14],
    [MODE_ALPHANUMERIC]: [9, 11, 13],
    [MODE_BYTE]: [8, 16, 16],
  }[mode];
  if (version <= 9) return sizes[0];
  return version <= 26 ? sizes[1] : sizes[2];
}

function payload_bit_length(mode, count) {
  if (mode === MODE_NUMERIC) {
    return Math.floor(count / 3) * 10 + [0, 4, 7][count % 3];
  }
  if (mode === MODE_ALPHANUMERIC) {
    return Math.floor(count / 2) * 11 + (count % 2) * 6;
  }
  return count * 8;
}

// Modules left for data and correction once the fixed patterns are discounted
function raw_data_modules(version) {
  let modules = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const alignment_count = Math.floor(version / 7) + 2;
    modules -= (25 * alignment_count - 10) * alignment_count - 55;
    if (version >= 7) modules -= 36;
  }
  return modules;
}

export function data_codeword_count(version, level) {
  const index = LEVEL_INDEX[level];
  return Math.floor(raw_data_modules(version) / 8) -
    ECC_CODEWORDS_PER_BLOCK[index][version] * BLOCK_COUNTS[index][version];
}

// The smallest version in which `count` characters fit in that mode and level;
// 0 if it fits in none
export function find_version(mode, count, level) {
  for (let version = MIN_VERSION; version <= MAX_VERSION; version++) {
    const needed_bits = 4 + count_bit_length(mode, version) +
      payload_bit_length(mode, count);
    if (needed_bits <= data_codeword_count(version, level) * 8) return version;
  }
  return 0;
}

// How many characters fit at most in that version, mode and level
export function max_characters(version, level, mode) {
  const available_bits = data_codeword_count(version, level) * 8 - 4 -
    count_bit_length(mode, version);
  if (mode === MODE_NUMERIC) {
    const remainder = available_bits % 10;
    return Math.floor(available_bits / 10) * 3 +
      (remainder >= 7 ? 2 : remainder >= 4 ? 1 : 0);
  }
  if (mode === MODE_ALPHANUMERIC) {
    return Math.floor(available_bits / 11) * 2 +
      (available_bits % 11 >= 6 ? 1 : 0);
  }
  return Math.floor(available_bits / 8);
}

// The highest level, below the requested one, in which the text does fit; null
// if in none
export function fitting_level(text, level) {
  const mode = detect_mode(text);
  const count = count_characters(text, mode);
  for (let index = LEVEL_INDEX[level] - 1; index >= 0; index--) {
    if (find_version(mode, count, ERROR_LEVELS[index])) {
      return ERROR_LEVELS[index];
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Data codewords
// ---------------------------------------------------------------------------

function append_bits(bits, value, length) {
  for (let position = length - 1; position >= 0; position--) {
    bits.push((value >>> position) & 1);
  }
}

export function build_data_codewords(text, mode, version, level) {
  const bits = [];
  append_bits(bits, MODE_INDICATORS[mode], 4);
  append_bits(
    bits,
    count_characters(text, mode),
    count_bit_length(mode, version),
  );

  if (mode === MODE_NUMERIC) {
    for (let index = 0; index < text.length; index += 3) {
      const group = text.slice(index, index + 3);
      append_bits(bits, Number(group), [0, 4, 7, 10][group.length]);
    }
  } else if (mode === MODE_ALPHANUMERIC) {
    for (let index = 0; index < text.length; index += 2) {
      const first = ALPHANUMERIC_CHARACTERS.indexOf(text[index]);
      if (index + 1 < text.length) {
        append_bits(
          bits,
          first * 45 + ALPHANUMERIC_CHARACTERS.indexOf(text[index + 1]),
          11,
        );
      } else {
        append_bits(bits, first, 6);
      }
    }
  } else {
    utf8_bytes(text).forEach((byte) => append_bits(bits, byte, 8));
  }

  const capacity_bits = data_codeword_count(version, level) * 8;
  // Terminator of up to 4 zeros, then zeros until the byte is complete
  append_bits(bits, 0, Math.min(4, capacity_bits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let index = 0; index < bits.length; index += 8) {
    codewords.push(parseInt(bits.slice(index, index + 8).join(""), 2));
  }
  // Alternating padding until all the data codewords are filled
  for (let pad = 0; codewords.length < capacity_bits / 8; pad++) {
    codewords.push(PAD_BYTES[pad % 2]);
  }
  return codewords;
}

// ---------------------------------------------------------------------------
// Reed-Solomon error correction in GF(256)
// ---------------------------------------------------------------------------

// Multiplication in GF(256) with the reducing polynomial 0x11D, bit by bit
export function gf_multiply(left, right) {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >>> 7) * 0x11d);
    product ^= ((right >>> bit) & 1) * left;
  }
  return product;
}

const generator_cache = new Map();

// Generator polynomial of the given degree, from highest to lowest power and
// starting with 1: product of (x - 2^i)
export function reed_solomon_generator(degree) {
  if (generator_cache.has(degree)) return generator_cache.get(degree);
  let generator = [1];
  let root = 1;
  for (let step = 0; step < degree; step++) {
    const next = new Array(generator.length + 1).fill(0);
    for (let index = 0; index < generator.length; index++) {
      next[index] ^= generator[index];
      next[index + 1] ^= gf_multiply(generator[index], root);
    }
    generator = next;
    root = gf_multiply(root, 2);
  }
  generator_cache.set(degree, generator);
  return generator;
}

// The correction codewords of a block: the remainder of dividing the data by
// the generator
export function reed_solomon_remainder(data, degree) {
  const generator = reed_solomon_generator(degree);
  const remainder = new Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder.shift();
    remainder.push(0);
    for (let index = 0; index < degree; index++) {
      remainder[index] ^= gf_multiply(generator[index + 1], factor);
    }
  }
  return remainder;
}

// Splits the data into blocks, computes the correction of each one and
// interleaves everything as the standard says
export function add_error_correction(data, version, level) {
  const index = LEVEL_INDEX[level];
  const block_count = BLOCK_COUNTS[index][version];
  const ecc_length = ECC_CODEWORDS_PER_BLOCK[index][version];
  const raw_codewords = Math.floor(raw_data_modules(version) / 8);
  const short_block_count = block_count - (raw_codewords % block_count);
  const short_block_length = Math.floor(raw_codewords / block_count);

  const blocks = [];
  let offset = 0;
  for (let block = 0; block < block_count; block++) {
    // The first blocks are short; the last ones carry one more data codeword
    const data_length = short_block_length - ecc_length +
      (block < short_block_count ? 0 : 1);
    const block_data = data.slice(offset, offset + data_length);
    offset += data_length;
    blocks.push({
      data: block_data,
      ecc: reed_solomon_remainder(block_data, ecc_length),
    });
  }

  const result = [];
  const longest = Math.max(...blocks.map((block) => block.data.length));
  for (let position = 0; position < longest; position++) {
    blocks.forEach((block) => {
      if (position < block.data.length) result.push(block.data[position]);
    });
  }
  for (let position = 0; position < ecc_length; position++) {
    blocks.forEach((block) => result.push(block.ecc[position]));
  }
  return result;
}

// ---------------------------------------------------------------------------
// Matrix
// ---------------------------------------------------------------------------

function make_grid(size, value) {
  return Array.from({ length: size }, () => new Array(size).fill(value));
}

function get_bit(value, index) {
  return ((value >>> index) & 1) !== 0;
}

// Positions of the alignment patterns (the same value serves as row and as
// column)
export function get_alignment_positions(version) {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = version === 32
    ? 26
    : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
  const positions = [6];
  for (
    let position = version * 4 + 10;
    positions.length < count;
    position -= step
  ) positions.splice(1, 0, position);
  return positions;
}

// The 15 format bits: level and mask, with their BCH code, and masked with
// 0x5412
export function format_bits_for(level, mask) {
  const data = (FORMAT_LEVEL_BITS[level] << 3) | mask;
  let remainder = data;
  for (let step = 0; step < 10; step++) {
    remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
  }
  return ((data << 10) | remainder) ^ 0x5412;
}

// The 18 version bits (only versions 7 or more), with their BCH code
export function version_bits_for(version) {
  let remainder = version;
  for (let step = 0; step < 12; step++) {
    remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
  }
  return (version << 12) | remainder;
}

function set_function_module(grid, x, y, dark) {
  grid.modules[y][x] = dark;
  grid.is_function[y][x] = true;
}

function draw_finder_pattern(grid, center_x, center_y) {
  for (let delta_y = -4; delta_y <= 4; delta_y++) {
    for (let delta_x = -4; delta_x <= 4; delta_x++) {
      const x = center_x + delta_x;
      const y = center_y + delta_y;
      if (x < 0 || y < 0 || x >= grid.size || y >= grid.size) continue;
      const distance = Math.max(Math.abs(delta_x), Math.abs(delta_y));
      // Rings: dark (3x3 center), light, dark, and a light separator around
      set_function_module(grid, x, y, distance !== 2 && distance !== 4);
    }
  }
}

function draw_alignment_pattern(grid, center_x, center_y) {
  for (let delta_y = -2; delta_y <= 2; delta_y++) {
    for (let delta_x = -2; delta_x <= 2; delta_x++) {
      set_function_module(
        grid,
        center_x + delta_x,
        center_y + delta_y,
        Math.max(Math.abs(delta_x), Math.abs(delta_y)) !== 1,
      );
    }
  }
}

function draw_format_bits(grid, level, mask) {
  const bits = format_bits_for(level, mask);
  const size = grid.size;
  // First copy, around the finder pattern at the top left
  for (let index = 0; index <= 5; index++) {
    set_function_module(grid, 8, index, get_bit(bits, index));
  }
  set_function_module(grid, 8, 7, get_bit(bits, 6));
  set_function_module(grid, 8, 8, get_bit(bits, 7));
  set_function_module(grid, 7, 8, get_bit(bits, 8));
  for (let index = 9; index < 15; index++) {
    set_function_module(grid, 14 - index, 8, get_bit(bits, index));
  }
  // Second copy, split between the other two finder patterns
  for (let index = 0; index < 8; index++) {
    set_function_module(grid, size - 1 - index, 8, get_bit(bits, index));
  }
  for (let index = 8; index < 15; index++) {
    set_function_module(grid, 8, size - 15 + index, get_bit(bits, index));
  }
  // The fixed dark module
  set_function_module(grid, 8, size - 8, true);
}

function draw_version_bits(grid, version) {
  if (version < 7) return;
  const bits = version_bits_for(version);
  for (let index = 0; index < 18; index++) {
    const dark = get_bit(bits, index);
    const a = grid.size - 11 + (index % 3);
    const b = Math.floor(index / 3);
    set_function_module(grid, a, b, dark);
    set_function_module(grid, b, a, dark);
  }
}

// Everything that is not data: finder, timing, alignment, format (with any
// mask) and version
function build_function_grid(version) {
  const size = version * 4 + 17;
  const grid = {
    size,
    modules: make_grid(size, false),
    is_function: make_grid(size, false),
  };

  for (let index = 0; index < size; index++) {
    set_function_module(grid, 6, index, index % 2 === 0);
    set_function_module(grid, index, 6, index % 2 === 0);
  }
  draw_finder_pattern(grid, 3, 3);
  draw_finder_pattern(grid, size - 4, 3);
  draw_finder_pattern(grid, 3, size - 4);

  const positions = get_alignment_positions(version);
  const last = positions.length - 1;
  positions.forEach((x, column) => {
    positions.forEach((y, row) => {
      // The three that would fall on top of a finder pattern are not drawn
      const overlaps_finder = (column === 0 && row === 0) ||
        (column === 0 && row === last) || (column === last && row === 0);
      if (!overlaps_finder) draw_alignment_pattern(grid, x, y);
    });
  });

  // Reserves the place of the format (the real mask is written later) and
  // writes the version
  draw_format_bits(grid, "L", 0);
  draw_version_bits(grid, version);
  return grid;
}

// Places the bits in a zigzag, two columns at a time from right to left,
// skipping what is already taken
function place_codewords(grid, codewords) {
  const size = grid.size;
  let bit_index = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    // Column 6 is the vertical timing line: it is skipped
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      for (let offset = 0; offset < 2; offset++) {
        const x = right - offset;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - step : step;
        if (!grid.is_function[y][x] && bit_index < codewords.length * 8) {
          grid.modules[y][x] = get_bit(
            codewords[bit_index >>> 3],
            7 - (bit_index & 7),
          );
          bit_index++;
        }
      }
    }
  }
}

const MASK_CONDITIONS = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function apply_mask(grid, mask) {
  const condition = MASK_CONDITIONS[mask];
  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      if (!grid.is_function[y][x] && condition(x, y)) {
        grid.modules[y][x] = !grid.modules[y][x];
      }
    }
  }
}

function line_run_penalty(line) {
  let penalty = 0;
  let run = 1;
  for (let index = 1; index <= line.length; index++) {
    if (index < line.length && line[index] === line[index - 1]) {
      run++;
      continue;
    }
    if (run >= MIN_RUN_LENGTH) penalty += PENALTY_RUN + (run - MIN_RUN_LENGTH);
    run = 1;
  }
  return penalty;
}

function line_finder_like_count(line) {
  const values = line.map((dark) => (dark ? 1 : 0));
  let count = 0;
  for (let start = 0; start + 11 <= values.length; start++) {
    if (
      FINDER_LIKE_PATTERNS.some((pattern) =>
        pattern.every((value, offset) => values[start + offset] === value)
      )
    ) count++;
  }
  return count;
}

// Score of a matrix according to the four rules of the standard: less is better
export function penalty_score(modules) {
  const size = modules.length;
  let penalty = 0;

  const columns = Array.from(
    { length: size },
    (_, x) => modules.map((row) => row[x]),
  );
  [...modules, ...columns].forEach((line) => {
    penalty += line_run_penalty(line);
    penalty += line_finder_like_count(line) * PENALTY_FINDER_LIKE;
  });

  // 2x2 blocks of the same color
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const color = modules[y][x];
      if (
        modules[y][x + 1] === color && modules[y + 1][x] === color &&
        modules[y + 1][x + 1] === color
      ) penalty += PENALTY_BLOCK;
    }
  }

  // Proportion of dark modules: every 5 % away from 50 % adds 10
  const dark_count = modules.reduce(
    (total, row) => total + row.filter(Boolean).length,
    0,
  );
  const dark_percent = (dark_count * 100) / (size * size);
  const previous_multiple = Math.floor(dark_percent / 5) * 5;
  const steps = Math.min(
    Math.abs(previous_multiple - 50),
    Math.abs(previous_multiple + 5 - 50),
  ) / 5;
  penalty += steps * PENALTY_BALANCE;
  return penalty;
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------

// Encodes a text. It returns { matrix, size, version, level, mode, mask, bytes,
// characters }. It throws QrError: "empty" if there is no text, "too_long" if
// it does not fit with that correction level.
export function encode_qr(text, level = "M") {
  if (!ERROR_LEVELS.includes(level)) {
    throw new QrError("invalid_input", "Nivel de corrección desconocido.");
  }
  if (!text) throw new QrError("empty", "No hay nada que codificar.");

  const mode = detect_mode(text);
  const count = count_characters(text, mode);
  const version = find_version(mode, count, level);
  if (!version) {
    throw new QrError(
      "too_long",
      "El contenido no cabe en un QR con ese nivel de corrección.",
      {
        level,
        mode,
        count,
        max_count: max_characters(MAX_VERSION, level, mode),
      },
    );
  }

  const data = build_data_codewords(text, mode, version, level);
  const codewords = add_error_correction(data, version, level);
  const base = build_function_grid(version);
  place_codewords(base, codewords);

  // The 8 masks are tried and the one with the lowest penalty is kept (the
  // lowest number if they tie)
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = {
      size: base.size,
      modules: base.modules.map((row) => row.slice()),
      is_function: base.is_function,
    };
    apply_mask(candidate, mask);
    draw_format_bits(candidate, level, mask);
    const score = penalty_score(candidate.modules);
    if (best === null || score < best.score) {
      best = { mask, score, modules: candidate.modules };
    }
  }

  return {
    matrix: best.modules,
    size: base.size,
    version,
    level,
    mode,
    mask: best.mask,
    bytes: utf8_bytes(text).length,
    characters: [...text].length,
  };
}

// ---------------------------------------------------------------------------
// Content builders: each one builds the text that is encoded.
// They throw QrError("empty") if something required is missing and
// QrError("invalid_input") if something is not valid.
// ---------------------------------------------------------------------------

const WIFI_SECURITIES = { WPA: "WPA", WEP: "WEP", nopass: "nopass" };
const WHATSAPP_MIN_DIGITS = 7;
const WHATSAPP_MAX_DIGITS = 15;

// Escapes what the Wi-Fi format uses as a separator: \ ; , : and the quotes
function escape_wifi_value(value) {
  const escaped = value.replace(/[\\;,:"]/g, (character) => `\\${character}`);
  // A value that has only hexadecimal digits could be taken as hexadecimal:
  // between quotes it is read as it is
  return /^[0-9a-fA-F]+$/.test(value) ? `"${escaped}"` : escaped;
}

// Wi-Fi network: WIFI:T:WPA;S:nombre;P:clave;H:true;;
export function build_wifi_text({ ssid, password, security, hidden }) {
  const network_name = (ssid || "").trim();
  if (!network_name) throw new QrError("empty", "Escribe el nombre de la red.");
  const type = WIFI_SECURITIES[security];
  if (!type) {
    throw new QrError("invalid_input", "Tipo de seguridad desconocido.");
  }
  if (type !== "nopass" && !password) {
    throw new QrError(
      "invalid_input",
      "Escribe la clave de la red, o elige «Sin clave».",
    );
  }

  let text = `WIFI:T:${type};S:${escape_wifi_value(network_name)};`;
  if (type !== "nopass") text += `P:${escape_wifi_value(password)};`;
  if (hidden) text += "H:true;";
  return `${text};`;
}

// In a vCard the backslash, the comma, the semicolon and the line breaks are
// escaped
function escape_vcard_value(value) {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(
    /,/g,
    "\\,",
  ).replace(/;/g, "\\;");
}

// Contact in vCard 3.0 format, which all phones read
export function build_contact_text(
  { first_name, last_name, phone, email, company, job_title, website },
) {
  const given = (first_name || "").trim();
  const family = (last_name || "").trim();
  if (!given) throw new QrError("empty", "Escribe al menos el nombre.");

  const phone_text = (phone || "").trim();
  if (phone_text && !/^[0-9+\-()\s]+$/.test(phone_text)) {
    throw new QrError(
      "invalid_input",
      "El teléfono solo puede tener números, espacios y los signos + - ( ).",
    );
  }
  const email_text = (email || "").trim();
  if (email_text && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email_text)) {
    throw new QrError(
      "invalid_input",
      "El correo no parece válido. Revisa que tenga @ y un dominio.",
    );
  }

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escape_vcard_value(family)};${escape_vcard_value(given)};;;`,
  ];
  lines.push(
    `FN:${escape_vcard_value([given, family].filter(Boolean).join(" "))}`,
  );
  if ((company || "").trim()) {
    lines.push(`ORG:${escape_vcard_value(company.trim())}`);
  }
  if ((job_title || "").trim()) {
    lines.push(`TITLE:${escape_vcard_value(job_title.trim())}`);
  }
  if (phone_text) lines.push(`TEL;TYPE=CELL:${phone_text}`);
  if (email_text) lines.push(`EMAIL:${email_text}`);
  // A web address is not escaped: it is a URI, not a text
  if ((website || "").trim()) lines.push(`URL:${website.trim()}`);
  lines.push("END:VCARD");
  return lines.join("\r\n");
}

// WhatsApp chat: https://wa.me/<indicativo><número>?text=<mensaje>
export function build_whatsapp_text({ country_code, number, message }) {
  const country_digits = (country_code || "").replace(/\D/g, "");
  // Leading zeros of the local number are left out: the country code already
  // identifies the country
  const number_digits = (number || "").replace(/\D/g, "").replace(/^0+/, "");
  if (!number_digits) {
    throw new QrError("empty", "Escribe el número de WhatsApp.");
  }
  if (!country_digits) {
    throw new QrError(
      "invalid_input",
      "Escribe el indicativo del país, por ejemplo 57.",
    );
  }
  const full_number = country_digits + number_digits;
  if (
    full_number.length < WHATSAPP_MIN_DIGITS ||
    full_number.length > WHATSAPP_MAX_DIGITS
  ) {
    throw new QrError(
      "invalid_input",
      `El número completo debe tener entre ${WHATSAPP_MIN_DIGITS} y ${WHATSAPP_MAX_DIGITS} dígitos con el indicativo.`,
    );
  }
  const text = (message || "").trim();
  return `https://wa.me/${full_number}${
    text ? `?text=${encodeURIComponent(text)}` : ""
  }`;
}
