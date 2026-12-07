// Small maths every other file shares: clamped numbers, vectors kept as plain {x, y} pairs,
// angles, distance to a segment, and the seeded random the whole match draws from so a fixed
// seed always plays out the same ninety seconds.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
export const len = (x, y) => Math.hypot(x, y);
export const deg = (rad) => (rad * 180) / Math.PI;

/** Distance from a point to the segment ab, and where along it the closest point falls. */
export function segmentDistance(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSq = abx * abx + aby * aby;
  const t = lengthSq === 0 ? 0 : clamp(((px - ax) * abx + (py - ay) * aby) / lengthSq, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return { distance: Math.hypot(px - cx, py - cy), t, x: cx, y: cy };
}

/** A unit vector along `angle`, and the angle of a vector (0 pointing right, growing clockwise on screen). */
export const along = (angle, scale = 1) => ({ x: Math.cos(angle) * scale, y: Math.sin(angle) * scale });
export const angleOf = (x, y) => Math.atan2(y, x);

/** The signed difference between two angles, always in (-PI, PI]. */
export function angleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** `v` moved toward `want` by at most `step`. */
export const approach = (v, want, step) => (v < want ? Math.min(v + step, want) : Math.max(v - step, want));

/** A small deterministic random source (mulberry32): the same seed always gives the same draw. */
export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** A number in [lo, hi). */
    range: (lo, hi) => lo + next() * (hi - lo),
    /** -1 or 1, evenly. */
    side: () => (next() < 0.5 ? -1 : 1),
    /** A value near its middle: three draws added, so small kicks stay small. */
    bell: (spread) => (next() + next() + next() - 1.5) * (spread / 1.5),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}
