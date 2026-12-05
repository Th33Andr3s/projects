// Fair randomness: pure functions that receive the source of randomness as a
// parameter (a function random_below(limit) that returns an integer from 0 to
// limit − 1), so they can be tested with a fixed source and so main.js can pass
// them the one from crypto.

const MIN_NUMBER = -1000000000;
const MAX_NUMBER = 1000000000;
const MAX_COUNT = 1000;
// Up to this range size, "without repeating" is solved by shuffling the whole
// range, which never keeps going around; with larger ranges the amount (1.000
// at most) is always less than half of the range and it is enough to draw and
// discard
const MAX_SHUFFLED_RANGE = 2000;
const UINT32_RANGE = 2 ** 32;
const COIN_SIDES = ["Cara", "Sello"];

// The system's source of randomness (crypto.getRandomValues). Each number is
// drawn by rejection: the values of the "remainder" that would make some come
// out more than others are discarded, so all of them have exactly the same
// probability. It throws an error if the browser has no crypto: it does not
// fall back to Math.random without saying so.
export function create_random_source(crypto_source) {
  if (!crypto_source || typeof crypto_source.getRandomValues !== "function") {
    throw new Error("No hay generador de azar seguro");
  }
  const buffer = new Uint32Array(1);
  return function random_below(limit) {
    const accepted_below = UINT32_RANGE - (UINT32_RANGE % limit);
    let value;
    do {
      crypto_source.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= accepted_below);
    return value % limit;
  };
}

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

function format_integer(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Checks the Numbers options before drawing. If the minimum is greater than the
// maximum, they are swapped by themselves. It returns { error, minimum, maximum
// }; error is null if everything is fine.
export function validate_numbers({ minimum, maximum, count, unique }) {
  if (!Number.isInteger(minimum) || !Number.isInteger(maximum)) {
    return { error: "El mínimo y el máximo deben ser números enteros." };
  }
  if (
    minimum < MIN_NUMBER || maximum > MAX_NUMBER || maximum < MIN_NUMBER ||
    minimum > MAX_NUMBER
  ) {
    return {
      error: `Los números deben estar entre −${format_integer(-MIN_NUMBER)} y ${
        format_integer(MAX_NUMBER)
      }.`,
    };
  }
  if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
    return {
      error: `La cantidad debe estar entre 1 y ${format_integer(MAX_COUNT)}.`,
    };
  }
  const low = Math.min(minimum, maximum);
  const high = Math.max(minimum, maximum);
  const range_size = high - low + 1;
  if (unique && count > range_size) {
    return {
      error: `Sin repetir, en ese rango solo hay ${
        format_integer(range_size)
      } ${range_size === 1 ? "número" : "números"}: pide ${
        format_integer(range_size)
      } o menos, o desmarca «Sin repetir».`,
    };
  }
  return { error: null, minimum: low, maximum: high };
}

// Fisher-Yates shuffle: from the end, each element is swapped with a random one
// among those that remain, which gives all the permutations the same
// probability. It returns a new list.
export function shuffle(items, random_below) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = random_below(index + 1);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

// Random integers between minimum and maximum, already validated (see
// validate_numbers)
export function random_integers(
  minimum,
  maximum,
  count,
  { unique, sorted },
  random_below,
) {
  const range_size = maximum - minimum + 1;
  let values;
  if (!unique) {
    values = Array.from(
      { length: count },
      () => minimum + random_below(range_size),
    );
  } else if (range_size <= MAX_SHUFFLED_RANGE) {
    const range = Array.from(
      { length: range_size },
      (_, offset) => minimum + offset,
    );
    values = shuffle(range, random_below).slice(0, count);
  } else {
    const seen = new Set();
    while (seen.size < count) seen.add(minimum + random_below(range_size));
    values = [...seen];
  }
  return sorted ? values.sort((first, second) => first - second) : values;
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

// One item per line; if there is no line break at all, it is also split by
// commas or semicolons. The spaces at the edges and the empty lines are
// ignored; repeated items are kept.
export function parse_list(text) {
  const normalized = text.replace(/\r\n?/g, "\n");
  const parts = normalized.includes("\n")
    ? normalized.split("\n")
    : normalized.split(/[,;]/);
  return parts.map((part) => part.trim()).filter((part) => part !== "");
}

// Picks `count` different items from the list, in the order they came out
export function pick_items(items, count, random_below) {
  return shuffle(items, random_below).slice(0, count);
}

// Splits the list into teams: it is shuffled and dealt in order, so the sizes
// differ by one at most
export function split_into_teams(items, team_count, random_below) {
  const teams = Array.from({ length: team_count }, () => []);
  shuffle(items, random_below).forEach((item, index) =>
    teams[index % team_count].push(item)
  );
  return teams;
}

// ---------------------------------------------------------------------------
// Dice and coin
// ---------------------------------------------------------------------------

export function roll_dice(count, faces, random_below) {
  const values = Array.from({ length: count }, () => 1 + random_below(faces));
  return { values, sum: values.reduce((total, value) => total + value, 0) };
}

export function flip_coins(count, random_below) {
  return Array.from({ length: count }, () => COIN_SIDES[random_below(2)]);
}

// ---------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------

// The result as text: what is copied and, with the line breaks changed to " /
// ", what goes to the history. result is { kind, ... } with kind "numbers",
// "pick", "shuffle", "teams", "dice" or "coins".
export function format_result(result) {
  switch (result.kind) {
    case "numbers":
    case "pick":
    case "coins":
      return result.values.join(", ");
    case "shuffle":
      return result.values.map((value, index) => `${index + 1}. ${value}`).join(
        "\n",
      );
    case "teams":
      return result.teams.map((team, index) =>
        `Equipo ${index + 1}: ${team.join(", ")}`
      ).join("\n");
    case "dice":
      return result.values.length === 1
        ? String(result.values[0])
        : `${result.values.join(" + ")} = ${result.sum}`;
    default:
      return "";
  }
}
