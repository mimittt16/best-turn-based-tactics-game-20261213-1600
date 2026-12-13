// Deterministic seeded RNG so ?seed= and shot modes render identically.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export function seedFromQuery(params) {
  const n = Number.parseInt(params.get('seed') || '1', 10);
  return Number.isFinite(n) ? n : 1;
}
