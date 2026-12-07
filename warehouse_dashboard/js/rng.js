// Seeded random numbers (mulberry32). The same seed always gives the same
// sequence, and all the randomness of the simulation goes through here: the
// browser's randomness is never used, so a run can be repeated exactly.
//
// Each part of the simulation (truck arrivals, orders, box distribution...)
// takes its numbers from a stream of its own, derived from the seed with
// `fork`. This way, changing a parameter that changes how many numbers one part
// uses does not change those that another receives.

// Mixes a text into a 32-bit number (xmur3): it serves to derive the seed of a
// stream from its name
function hash_text(text) {
  let hash = 1779033703 ^ text.length;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return (hash ^ (hash >>> 16)) >>> 0;
}

export class Rng {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.state = this.seed;
  }

  // A number from 0 (included) to 1 (excluded)
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let value = this.state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  // A number between minimum (included) and maximum (excluded)
  float(minimum, maximum) {
    return minimum + this.next() * (maximum - minimum);
  }

  // An integer between minimum and maximum, both included
  int(minimum, maximum) {
    return minimum + Math.floor(this.next() * (maximum - minimum + 1));
  }

  // True with the given probability (from 0 to 1)
  chance(probability) {
    return this.next() < probability;
  }

  // An element of a non-empty list
  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }

  // Shuffles a list in place (Fisher-Yates) and returns it
  shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const other = Math.floor(this.next() * (index + 1));
      [items[index], items[other]] = [items[other], items[index]];
    }
    return items;
  }

  // A number with normal distribution (Box-Muller), with the given mean and
  // deviation
  normal(mean, deviation) {
    const first = Math.max(this.next(), 1e-12);
    const second = this.next();
    return mean +
      deviation * Math.sqrt(-2 * Math.log(first)) *
        Math.cos(2 * Math.PI * second);
  }

  // A new stream, independent of this one, that depends only on the seed and
  // the name
  fork(name) {
    return new Rng(hash_text(`${this.seed}:${name}`));
  }
}
