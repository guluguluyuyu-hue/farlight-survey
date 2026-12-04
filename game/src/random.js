// Farlight Survey — a small seeded random number generator (mulberry32) so a galaxy
// seed always grows the same galaxy, plus the handful of helpers the game uses.

/** A deterministic RNG stream from a numeric seed. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** Integer in [min, max], both ends included. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** True with probability p. */
    chance: (p) => next() < p,
    /** One element of a non-empty array. */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** Weighted pick: items carry a numeric `weight`. */
    weighted: (items) => {
      let total = 0;
      for (const item of items) total += item.weight;
      let roll = next() * total;
      for (const item of items) { roll -= item.weight; if (roll <= 0) return item; }
      return items[items.length - 1];
    },
  };
}

/** The seed from ?seed= in the page URL, or a fixed default for a plain open. */
export function seedFromUrl(fallback = 7) {
  const raw = new URLSearchParams(location.search).get('seed');
  const n = raw === null ? NaN : Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

/** Wrap an angle to [-PI, PI]. */
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Clamp v into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Linear interpolation. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
