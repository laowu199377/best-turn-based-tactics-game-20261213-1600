// A tiny seeded PRNG (mulberry32) so screenshot scenes and replays are reproducible,
// while ordinary battles seed from the clock and never play the same twice.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [lo, hi] inclusive. */
export function randInt(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/** True with the given percentage chance (0–100). */
export function chance(rng, pct) {
  return rng() * 100 < pct;
}

/** Pick one element of a non-empty array with the seeded rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Deterministic per-tile hash in [0,1) — decor variation that never flickers between frames. */
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
