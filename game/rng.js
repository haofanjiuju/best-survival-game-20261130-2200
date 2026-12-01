// Seeded random helpers and small math utilities for Emberfall Vale.
// Every random choice in the game flows through these so a fixed seed
// always grows the same vale (screenshots and replays stay deterministic).
const Emberfall = (window.Emberfall = window.Emberfall || {});

Emberfall.mulberry32 = function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

Emberfall.makeRng = function makeRng(seed) {
  const next = Emberfall.mulberry32(seed);
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    chance(p) {
      return next() < p;
    },
  };
};

Emberfall.clamp = function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
};

Emberfall.lerp = function lerp(a, b, t) {
  return a + (b - a) * t;
};

Emberfall.dist = function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
};

Emberfall.angleTo = function angleTo(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
};
