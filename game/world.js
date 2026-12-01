// World generation and the day/night clock for Emberfall Vale.
// The vale is one fixed-seed island: meadows, pine woods, stone outcrops,
// berry thickets and a single pond. Resources are entities on top of tiles;
// water tiles, trees and rocks block movement.
// The Emberfall namespace is created in rng.js; classic scripts share it.


Emberfall.TILE = 40;
Emberfall.WORLD_TILES = 72;
Emberfall.WORLD_PX = Emberfall.WORLD_TILES * Emberfall.TILE;
Emberfall.WORLD_SEED = 20261201;

// Tile kinds
Emberfall.T_GRASS = 0;
Emberfall.T_MEADOW = 1;
Emberfall.T_SAND = 2;
Emberfall.T_WATER = 3;

Emberfall.createWorld = function createWorld() {
  const rng = Emberfall.makeRng(Emberfall.WORLD_SEED);
  const size = Emberfall.WORLD_TILES;
  const tiles = new Uint8Array(size * size);
  const shade = new Float32Array(size * size);
  for (let i = 0; i < tiles.length; i++) shade[i] = rng.range(-0.05, 0.05);

  // Meadow patches (flower grass).
  for (let b = 0; b < 12; b++) {
    const cx = rng.int(4, size - 5);
    const cy = rng.int(4, size - 5);
    const r = rng.range(3, 7);
    for (let y = Math.max(0, cy - 8); y < Math.min(size, cy + 9); y++) {
      for (let x = Math.max(0, cx - 8); x < Math.min(size, cx + 9); x++) {
        if (Emberfall.dist(x, y, cx, cy) < r && rng.chance(0.8)) tiles[y * size + x] = Emberfall.T_MEADOW;
      }
    }
  }

  // One pond with a sandy rim.
  const pond = { cx: rng.int(18, size - 19), cy: rng.int(18, size - 19), r: rng.range(6, 9) };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Emberfall.dist(x, y, pond.cx, pond.cy);
      if (d < pond.r) tiles[y * size + x] = Emberfall.T_WATER;
      else if (d < pond.r + 1.6) tiles[y * size + x] = Emberfall.T_SAND;
    }
  }

  const tileAt = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= size || ty >= size) return Emberfall.T_WATER;
    return tiles[ty * size + tx];
  };
  const isWaterAt = (px, py) => tileAt(Math.floor(px / Emberfall.TILE), Math.floor(py / Emberfall.TILE)) === Emberfall.T_WATER;

  // Spawn: a dry clearing near the middle, clear of water in a 3-tile
  // radius, so a new player can walk in every direction from the start.
  let spawn = null;
  outer: for (let ring = 0; ring < 14 && !spawn; ring++) {
    for (let ty = size / 2 - ring; ty <= size / 2 + ring && !spawn; ty++) {
      for (let tx = size / 2 - ring; tx <= size / 2 + ring && !spawn; tx++) {
        if (Math.max(Math.abs(tx - size / 2), Math.abs(ty - size / 2)) !== ring) continue;
        let dry = true;
        for (let dy = -3; dy <= 3 && dry; dy++) {
          for (let dx = -3; dx <= 3 && dry; dx++) {
            if (tileAt(tx + dx, ty + dy) === Emberfall.T_WATER) dry = false;
          }
        }
        if (dry) spawn = { x: tx * Emberfall.TILE + Emberfall.TILE / 2, y: ty * Emberfall.TILE + Emberfall.TILE / 2 };
      }
    }
  }
  if (!spawn) spawn = { x: (size / 2) * Emberfall.TILE, y: (size / 2) * Emberfall.TILE };
  const resources = [];
  const farFromSpawn = (x, y, d) => Emberfall.dist(x, y, spawn.x, spawn.y) > d;
  const scatter = (kind, count, minGap) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = rng.range(60, Emberfall.WORLD_PX - 60);
      const y = rng.range(60, Emberfall.WORLD_PX - 60);
      if (isWaterAt(x, y) || !farFromSpawn(x, y, 220)) continue;
      if (resources.some((r) => Emberfall.dist(r.x, r.y, x, y) < minGap)) continue;
      const hp = kind === 'bush' ? 2 : 3;
      resources.push({ kind, x, y, hp, maxHp: hp, shake: 0, seed: rng.next() });
      placed++;
    }
  };
  scatter('tree', 95, 34);
  scatter('rock', 42, 40);
  scatter('bush', 34, 44);

  return { tiles, shade, pond, resources, tileAt, isWaterAt, spawn };
};

// First candidate offset from (cx, cy) that lands on dry land, else the first.
Emberfall.pickLandSpot = function pickLandSpot(state, cx, cy, offsets) {
  for (const [dx, dy] of offsets) {
    const x = cx + dx;
    const y = cy + dy;
    if (!state.world.isWaterAt(x, y)) return { x, y };
  }
  return { x: cx + offsets[0][0], y: cy + offsets[0][1] };
};

// --- Day/night clock. A full cycle is 240 s. clock in [0, 1). ---
Emberfall.DAY_LENGTH = 240;

Emberfall.dayPhase = function dayPhase(clock) {
  if (clock < 0.55) return 'day';
  if (clock < 0.65) return 'dusk';
  if (clock < 0.95) return 'night';
  return 'dawn';
};

Emberfall.phaseLabel = function phaseLabel(clock) {
  const p = Emberfall.dayPhase(clock);
  if (p === 'day') return 'Day';
  if (p === 'dusk') return 'Dusk';
  if (p === 'night') return 'Night';
  return 'Dawn';
};

// 0 = full daylight, ~0.82 = deep night.
Emberfall.darknessAt = function darknessAt(clock) {
  if (clock < 0.55) return 0;
  if (clock < 0.65) return Emberfall.lerp(0, 0.55, (clock - 0.55) / 0.1);
  if (clock < 0.95) return 0.82;
  return Emberfall.lerp(0.82, 0, (clock - 0.95) / 0.05);
};

// Warm dusk tint strength 0..1.
Emberfall.duskGlowAt = function duskGlowAt(clock) {
  if (clock < 0.55 || clock > 0.68) return 0;
  if (clock < 0.6) return (clock - 0.55) / 0.05;
  return 1 - (clock - 0.6) / 0.08;
};
