// Shade wolves: the night's threat for Emberfall Vale.
// They spawn after dark at the map's edge, hunt the player, and keep their
// distance from campfire light — the fire is the only safe ground at night.
// At dawn they flee. A slain wolf leaves raw meat behind.
// The Emberfall namespace is created in rng.js; classic scripts share it.


Emberfall.WOLF_SPEED = 150;
Emberfall.WOLF_BITE = 10;
Emberfall.WOLF_HP = 100;
Emberfall.FIRE_KEEPOUT = 245;

Emberfall.createWolf = function createWolf(x, y) {
  return {
    x,
    y,
    r: 15,
    hp: Emberfall.WOLF_HP,
    facing: 0,
    biteCooldown: 0,
    runPhase: Math.random() * 6,
    state: 'chase',
  };
};

Emberfall.spawnNightWolves = function spawnNightWolves(state) {
  const count = Math.min(2 + state.day, 5);
  const rng = Emberfall.makeRng(Emberfall.WORLD_SEED + state.day * 7919);
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(620, 780);
    const x = Emberfall.clamp(state.player.x + Math.cos(a) * d, 40, Emberfall.WORLD_PX - 40);
    const y = Emberfall.clamp(state.player.y + Math.sin(a) * d, 40, Emberfall.WORLD_PX - 40);
    state.wolves.push(Emberfall.createWolf(x, y));
  }
  Emberfall.toast(state, 'Night falls — something hunts in the dark');
  Emberfall.playSting();
};

Emberfall.nearestCampfire = function nearestCampfire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const f of state.campfires) {
    const d = Emberfall.dist(x, y, f.x, f.y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best ? { fire: best, dist: bestD } : null;
};

Emberfall.updateWolves = function updateWolves(state, dt) {
  const p = state.player;
  const phase = Emberfall.dayPhase(state.clock);
  for (let i = state.wolves.length - 1; i >= 0; i--) {
    const w = state.wolves[i];
    w.biteCooldown = Math.max(0, w.biteCooldown - dt);
    w.runPhase += dt * 9;

    if (phase === 'day' || phase === 'dawn') {
      // Flee to the nearest edge at dawn.
      const dx = w.x < Emberfall.WORLD_PX / 2 ? -1 : 1;
      const dy = w.y < Emberfall.WORLD_PX / 2 ? -1 : 1;
      const ex = Math.abs(w.x - Emberfall.WORLD_PX / 2) > Math.abs(w.y - Emberfall.WORLD_PX / 2) ? dx : 0;
      const ey = ex === 0 ? dy : 0;
      w.x += ex * 190 * dt;
      w.y += ey * 190 * dt;
      w.facing = Math.atan2(ey, ex);
      if (w.x < 10 || w.y < 10 || w.x > Emberfall.WORLD_PX - 10 || w.y > Emberfall.WORLD_PX - 10) {
        state.wolves.splice(i, 1);
      }
      continue;
    }

    const nearFire = Emberfall.nearestCampfire(state, w.x, w.y);
    const dPlayer = Emberfall.dist(w.x, w.y, p.x, p.y);
    if (nearFire && nearFire.dist < Emberfall.FIRE_KEEPOUT) {
      // Circle the firelight, snarling, just out of reach.
      const a = Emberfall.angleTo(nearFire.fire.x, nearFire.fire.y, w.x, w.y) + dt * 0.55;
      const r = Emberfall.FIRE_KEEPOUT + 12;
      w.x = nearFire.fire.x + Math.cos(a) * r;
      w.y = nearFire.fire.y + Math.sin(a) * r;
      w.facing = Emberfall.angleTo(w.x, w.y, p.x, p.y);
      w.state = 'stalk';
    } else {
      const a = Emberfall.angleTo(w.x, w.y, p.x, p.y);
      w.x += Math.cos(a) * Emberfall.WOLF_SPEED * dt;
      w.y += Math.sin(a) * Emberfall.WOLF_SPEED * dt;
      w.facing = a;
      w.state = 'chase';
      if (dPlayer < 30 && w.biteCooldown <= 0) {
        w.biteCooldown = 1.2;
        Emberfall.damagePlayer(state, Emberfall.WOLF_BITE);
        Emberfall.addFloat(state, p.x, p.y - 34, '-' + Emberfall.WOLF_BITE + ' HP', '#ff6b6b');
      }
    }
    // Keep wolves from stacking on each other.
    for (const o of state.wolves) {
      if (o === w) continue;
      const d = Emberfall.dist(w.x, w.y, o.x, o.y);
      if (d > 0 && d < 30) {
        const push = (30 - d) / 2;
        const a = Emberfall.angleTo(o.x, o.y, w.x, w.y);
        w.x += Math.cos(a) * push;
        w.y += Math.sin(a) * push;
      }
    }
  }
};

Emberfall.damageWolf = function damageWolf(state, wolf, amount) {
  wolf.hp -= amount;
  wolf.x += Math.cos(wolf.facing) * -14;
  wolf.y += Math.sin(wolf.facing) * -14;
  Emberfall.spawnHitSparks(state, wolf.x, wolf.y);
  if (wolf.hp <= 0) {
    const idx = state.wolves.indexOf(wolf);
    if (idx >= 0) state.wolves.splice(idx, 1);
    state.inventory.meat += 2;
    state.score.wolves += 1;
    Emberfall.addFloat(state, wolf.x, wolf.y - 24, '+2 raw meat', '#ffb08a');
    Emberfall.toast(state, 'Wolf down — +2 raw meat. Cook it at a campfire.');
    Emberfall.playPickup();
  } else {
    Emberfall.playChop();
  }
};
