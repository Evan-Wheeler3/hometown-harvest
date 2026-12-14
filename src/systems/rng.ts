/**
 * Seeded, serializable PRNG (mulberry32). Systems take an Rng instead of
 * calling Math.random, so a save restores the same future and tests are exact.
 */
export interface Rng {
  /** Internal state; store it in the save to resume the sequence. */
  state: number;
}

export function makeRng(seed: number): Rng {
  return { state: seed >>> 0 };
}

/** Next float in [0, 1). Advances `rng.state`. */
export function nextFloat(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) | 0;
  let t = Math.imul(rng.state ^ (rng.state >>> 15), 1 | rng.state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [min, max] inclusive. */
export function nextInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(nextFloat(rng) * (max - min + 1));
}

export function chance(rng: Rng, p: number): boolean {
  return nextFloat(rng) < p;
}
