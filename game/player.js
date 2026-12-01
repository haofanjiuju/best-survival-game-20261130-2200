// The wanderer: movement, health, hunger and eating for Emberfall Vale.
// Hunger is the clock that kills you slowly; health is what the night takes.
// The Emberfall namespace is created in rng.js; classic scripts share it.


Emberfall.createPlayer = function createPlayer(x, y) {
  return {
    x,
    y,
    r: 16,
    facing: -Math.PI / 2,
    walkSpeed: 175,
    sprintSpeed: 265,
    health: 100,
    maxHealth: 100,
    hunger: 100,
    maxHunger: 100,
    swing: 0, // axe swing animation 0..1
    swingCooldown: 0,
    hurtFlash: 0,
    lastDamageAt: -99,
    moving: false,
    sprinting: false,
    steps: 0,
  };
};

Emberfall.updatePlayer = function updatePlayer(state, dt) {
  const p = state.player;
  const keys = state.keys;
  let mx = 0;
  let my = 0;
  if (keys['arrowleft'] || keys['a']) mx -= 1;
  if (keys['arrowright'] || keys['d']) mx += 1;
  if (keys['arrowup'] || keys['w']) my -= 1;
  if (keys['arrowdown'] || keys['s']) my += 1;
  p.moving = mx !== 0 || my !== 0;
  p.sprinting = p.moving && !!keys['shift'] && p.hunger > 5;
  if (p.moving) {
    const len = Math.hypot(mx, my);
    const speed = p.sprinting ? p.sprintSpeed : p.walkSpeed;
    const nx = p.x + (mx / len) * speed * dt;
    const ny = p.y + (my / len) * speed * dt;
    // Axis-separated collision so the player slides along obstacles.
    if (!Emberfall.isBlocked(state, nx, p.y)) p.x = nx;
    if (!Emberfall.isBlocked(state, p.x, ny)) p.y = ny;
    p.x = Emberfall.clamp(p.x, 24, Emberfall.WORLD_PX - 24);
    p.y = Emberfall.clamp(p.y, 24, Emberfall.WORLD_PX - 24);
    p.steps += dt * (p.sprinting ? 11 : 7);
  }

  // Face the mouse.
  const m = state.mouse;
  if (m.active) p.facing = Emberfall.angleTo(p.x, p.y, state.camera.x + m.x, state.camera.y + m.y);

  if (p.swingCooldown > 0) p.swingCooldown -= dt;
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt / 0.28);
  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // Hunger drains; sprinting burns it three times as fast — speed for food.
  const drain = p.sprinting ? 0.95 : 0.3;
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.health = Math.max(0, p.health - 2 * dt);
    p.lastDamageAt = state.time;
  } else if (p.hunger > 60 && state.time - p.lastDamageAt > 6) {
    p.health = Math.min(p.maxHealth, p.health + 1.5 * dt);
  }
  if (p.health <= 0 && !state.over) {
    state.over = true;
    state.overReason = p.hunger <= 0 ? 'starved' : 'slain';
  }
};

Emberfall.damagePlayer = function damagePlayer(state, amount) {
  const p = state.player;
  if (state.over) return;
  p.health = Math.max(0, p.health - amount);
  p.lastDamageAt = state.time;
  p.hurtFlash = 0.6;
  state.shake = Math.min(10, state.shake + 6);
  Emberfall.playHurt();
  if (p.health <= 0) {
    state.over = true;
    state.overReason = 'slain';
  }
};

Emberfall.eatBerries = function eatBerries(state) {
  const inv = state.inventory;
  if (inv.berries <= 0) {
    Emberfall.toast(state, 'No berries — gather from bushes');
    return false;
  }
  inv.berries -= 1;
  state.player.hunger = Math.min(state.player.maxHunger, state.player.hunger + 14);
  Emberfall.addFloat(state, state.player.x, state.player.y - 30, '+14 food', '#9be15d');
  Emberfall.playEat();
  return true;
};
