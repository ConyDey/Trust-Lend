
export type Rng = () => number;

export function createRng(seed: number): Rng {
  if (!Number.isInteger(seed)) {
    throw new TypeError("Seed must be an integer");
  }

  let state = seed >>> 0;

  return function rng() {
    state = (state + 0x6D2B79F5) >>> 0;

    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function intBetween(
  rng: Rng,
  min: number,
  max: number,
): number {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
    throw new RangeError("min and max must be safe integers with min <= max");
  }

  return Math.floor(rng() * (max - min + 1)) + min;
}
