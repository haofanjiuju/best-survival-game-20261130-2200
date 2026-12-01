// Boot, game loop, input and screenshot scenes for Emberfall Vale.
// ?shot=1..4 stages a deterministic moment (day gathering, night campfire,
// dusk building, dawn fight) so the entry's screenshots show the real game
// at its best. Without it the game starts on the morning of Day 1.
// The Emberfall namespace is created in rng.js; classic scripts share it.


Emberfall.createState = function createState() {
  const world = Emberfall.createWorld();
  return {
    world,
    player: Emberfall.createPlayer(world.spawn.x, world.spawn.y),
    wolves: [],
    campfires: [],
    walls: [],
    inventory: { wood: 0, stone: 0, berries: 0, meat: 0, cooked: 0 },
    selected: 'axe',
    torchOwned: false,
    torchOn: false,
    clock: 0.25,
    day: 1,
    time: 0,
    score: { wolves: 0, gathered: 0 },
    particles: [],
    floats: [],
    messages: [],
    camera: { x: 0, y: 0 },
    keys: {},
    mouse: { x: 640, y: 360, active: false },
    shake: 0,
    over: false,
    overReason: '',
    prevPhase: 'day',
    shotMode: false,
  };
};

function updateCamera(state) {
  const p = state.player;
  state.camera.x = Emberfall.clamp(p.x - 640, 0, Emberfall.WORLD_PX - 1280);
  state.camera.y = Emberfall.clamp(p.y - 360, 0, Emberfall.WORLD_PX - 720);
}

function advanceClock(state, dt) {
  const before = state.clock;
  state.clock += dt / Emberfall.DAY_LENGTH;
  if (state.clock >= 1) {
    state.clock -= 1;
    state.day += 1;
    Emberfall.regrowResources(state);
    Emberfall.toast(state, 'Day ' + state.day + ' — the vale regrows a little');
  }
  const phase = Emberfall.dayPhase(state.clock);
  if (phase !== state.prevPhase) {
    if (phase === 'night') Emberfall.spawnNightWolves(state);
    if (phase === 'dawn') Emberfall.toast(state, 'Dawn — the wolves flee');
    if (phase === 'dusk') Emberfall.toast(state, 'Dusk — light a fire before dark');
    state.prevPhase = phase;
  }
  return before;
}

function spawnAmbientParticles(state, dt) {
  const p = state.player;
  const phase = Emberfall.dayPhase(state.clock);
  // Campfire embers.
  for (const f of state.campfires) {
    if (Math.random() < dt * 14) {
      state.particles.push({
        x: f.x + (Math.random() - 0.5) * 14,
        y: f.y - 8,
        vx: (Math.random() - 0.5) * 12,
        vy: -28 - Math.random() * 26,
        life: 0.9, maxLife: 0.9,
        color: Math.random() < 0.5 ? '#ffb13d' : '#ff7a2e',
        size: 2, grav: -14,
      });
    }
  }
  // Fireflies at night, drifting leaves by day.
  if (phase === 'night' && Math.random() < dt * 6) {
    state.particles.push({
      x: p.x + (Math.random() - 0.5) * 900,
      y: p.y + (Math.random() - 0.5) * 560,
      vx: (Math.random() - 0.5) * 12,
      vy: (Math.random() - 0.5) * 10,
      life: 2.4, maxLife: 2.4,
      color: '#d8f79a', size: 2, grav: 0,
    });
  } else if (phase === 'day' && Math.random() < dt * 3) {
    state.particles.push({
      x: p.x + (Math.random() - 0.5) * 900,
      y: p.y - 300 + (Math.random() - 0.5) * 100,
      vx: 14 + Math.random() * 20,
      vy: 22 + Math.random() * 18,
      life: 3, maxLife: 3,
      color: '#c9a86a', size: 2, grav: 0,
    });
  }
}

function stepGame(state, dt) {
  state.time += dt;
  if (!state.over) {
    advanceClock(state, dt);
    Emberfall.updatePlayer(state, dt);
    Emberfall.updateWolves(state, dt);
  }
  Emberfall.updateParticles(state, dt);
  spawnAmbientParticles(state, dt);
  updateCamera(state);
}

// --- Screenshot scenes: deterministic moments, built with the game's own
// systems (real positions, real inventory, real wolves, real firelight). ---
function applyShotScene(state, n) {
  const p = state.player;
  const world = state.world;
  const treeNearSpawn = world.resources
    .filter((r) => r.kind === 'tree')
    .sort((a, b) => Emberfall.dist(a.x, a.y, world.spawn.x, world.spawn.y) - Emberfall.dist(b.x, b.y, world.spawn.x, world.spawn.y))[0];
  const bushNearSpawn = world.resources
    .filter((r) => r.kind === 'bush')
    .sort((a, b) => Emberfall.dist(a.x, a.y, world.spawn.x, world.spawn.y) - Emberfall.dist(b.x, b.y, world.spawn.x, world.spawn.y))[0];

  // Settle the simulation first (flames, particles) at the default morning
  // clock, before staging anything the settle could move, fade or spawn.
  for (let i = 0; i < 60; i++) stepGame(state, 1 / 60);

  if (n === 1) {
    // Late morning: gathering wood beside a pine, berries in hand.
    state.clock = 0.28;
    state.inventory = { wood: 6, stone: 2, berries: 4, meat: 0, cooked: 0 };
    state.score.gathered = 12;
    p.x = treeNearSpawn.x + 62;
    p.y = treeNearSpawn.y + 30;
    p.facing = Emberfall.angleTo(p.x, p.y, treeNearSpawn.x, treeNearSpawn.y);
    p.swing = 0.55;
    Emberfall.addFloat(state, treeNearSpawn.x, treeNearSpawn.y - 30, '+2 wood', '#ffe9a8');
    state.floats[state.floats.length - 1].life = 4;
    Emberfall.spawnGatherChips(state, treeNearSpawn.x, treeNearSpawn.y, 'tree');
    for (const pt of state.particles) pt.life = Math.max(pt.life, 3);
    if (bushNearSpawn) {
      Emberfall.addFloat(state, bushNearSpawn.x, bushNearSpawn.y - 26, '+3 berries', '#ff8fb3');
      state.floats[state.floats.length - 1].life = 4;
    }
  } else if (n === 2) {
    // Deep night: campfire lit, a wolf circling the edge of the light.
    state.clock = 0.78;
    state.inventory = { wood: 12, stone: 6, berries: 2, meat: 1, cooked: 0 };
    state.score.gathered = 21;
    state.torchOwned = true;
    state.torchOn = true;
    state.selected = 'torch';
    p.x = world.spawn.x;
    p.y = world.spawn.y;
    const fx = p.x + 78;
    const fy = p.y + 26;
    state.campfires.push({ x: fx, y: fy, lit: true, flame: 1.3 });
    // Put the wolf on dry land at the firelight's edge, never in the pond.
    const wolfSpot = Emberfall.pickLandSpot(state, fx, fy, [[170, 30], [150, -90], [-185, 55], [-140, -115]]);
    const wolf = Emberfall.createWolf(wolfSpot.x, wolfSpot.y);
    wolf.facing = Emberfall.angleTo(wolf.x, wolf.y, p.x, p.y);
    wolf.state = 'stalk';
    state.wolves.push(wolf);
    p.facing = Emberfall.angleTo(p.x, p.y, wolf.x, wolf.y);
    Emberfall.toast(state, 'Night falls — something hunts in the dark');
  } else if (n === 3) {
    // Golden dusk: fire lit, log walls going up, pack full of the day's work.
    state.clock = 0.58;
    state.inventory = { wood: 18, stone: 9, berries: 6, meat: 2, cooked: 1 };
    state.score.gathered = 36;
    state.selected = 'wall';
    p.x = world.spawn.x;
    p.y = world.spawn.y;
    state.campfires.push({ x: p.x - 70, y: p.y + 40, lit: true, flame: 0.4 });
    state.walls.push({ x: p.x + 58, y: p.y - 40 });
    state.walls.push({ x: p.x + 58, y: p.y + 4 });
    state.walls.push({ x: p.x + 14, y: p.y - 62 });
    p.facing = Emberfall.angleTo(p.x, p.y, p.x + 58, p.y - 40);
    Emberfall.toast(state, 'Dusk — light a fire before dark');
  } else if (n === 4) {
    // Dawn: two wolves closing in, axe mid-swing, health already dented.
    state.clock = 0.965;
    state.inventory = { wood: 8, stone: 4, berries: 1, meat: 2, cooked: 0 };
    state.score.gathered = 15;
    state.selected = 'axe';
    p.health = 68;
    p.x = world.spawn.x;
    p.y = world.spawn.y;
    const w1Spot = Emberfall.pickLandSpot(state, p.x, p.y, [[-120, -70], [-60, -145], [140, -85]]);
    const w2Spot = Emberfall.pickLandSpot(state, p.x, p.y, [[-50, 120], [-155, 55], [70, 145]]);
    const w1 = Emberfall.createWolf(w1Spot.x, w1Spot.y);
    const w2 = Emberfall.createWolf(w2Spot.x, w2Spot.y);
    w1.facing = Emberfall.angleTo(w1.x, w1.y, p.x, p.y);
    w2.facing = Emberfall.angleTo(w2.x, w2.y, p.x, p.y);
    state.wolves.push(w1, w2);
    p.facing = Emberfall.angleTo(p.x, p.y, w1.x, w1.y);
    p.swing = 0.6;
    Emberfall.addFloat(state, w1.x, w1.y - 26, '-35', '#ff6b6b');
    state.floats[state.floats.length - 1].life = 4;
    Emberfall.toast(state, 'Dawn — the wolves flee');
  }
  state.prevPhase = Emberfall.dayPhase(state.clock);
  updateCamera(state);
}

function bindInput(state, canvas) {
  const keymap = {
    KeyW: 'w', ArrowUp: 'arrowup',
    KeyA: 'a', ArrowLeft: 'arrowleft',
    KeyS: 's', ArrowDown: 'arrowdown',
    KeyD: 'd', ArrowRight: 'arrowright',
    ShiftLeft: 'shift', ShiftRight: 'shift',
  };
  window.addEventListener('keydown', (e) => {
    const k = keymap[e.code];
    if (k) {
      state.keys[k] = true;
      e.preventDefault();
    }
    if (e.code === 'KeyE') Emberfall.eatBerries(state);
    if (e.code === 'KeyF') Emberfall.cookMeal(state);
    if (e.code === 'Digit1') { state.selected = 'axe'; Emberfall.playClick(); }
    if (e.code === 'Digit2') { state.selected = 'torch'; Emberfall.playClick(); }
    if (e.code === 'Digit3') { state.selected = 'campfire'; Emberfall.playClick(); }
    if (e.code === 'Digit4') { state.selected = 'wall'; Emberfall.playClick(); }
    if (e.code === 'Digit5') { state.selected = 'meal'; Emberfall.playClick(); }
    if (e.code === 'KeyR' && state.over) restartGame();
    Emberfall.ensureAudio();
  });
  window.addEventListener('keyup', (e) => {
    const k = keymap[e.code];
    if (k) state.keys[k] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
    state.mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
    state.mouse.active = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    Emberfall.ensureAudio();
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
    state.mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
    state.mouse.active = true;
    // Aim now, not on the next frame: a click must swing at the click point
    // even when the mouse just arrived there.
    state.player.facing = Emberfall.angleTo(state.player.x, state.player.y, state.camera.x + state.mouse.x, state.camera.y + state.mouse.y);
    if (!state.over) Emberfall.useSelected(state);
  });
  document.getElementById('restart-btn').addEventListener('click', restartGame);
}

let state = Emberfall.createState();
let canvas = null;
let ctx = null;

function restartGame() {
  state = Emberfall.createState();
  document.getElementById('gameover').classList.remove('show');
  Emberfall.toast(state, 'Day 1 — gather by day, light a fire before dark');
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame._last || now)) / 1000);
  frame._last = now;
  if (!state.shotMode) stepGame(state, dt);
  else {
    // In shot mode the scene is staged; keep flames and particles alive.
    state.time += dt;
    Emberfall.updateParticles(state, dt);
    spawnAmbientParticles(state, dt);
    updateCamera(state);
  }
  Emberfall.drawGame(state, ctx);
  Emberfall.updateHud(state);
  if (state.over) {
    const go = document.getElementById('gameover');
    if (!go.classList.contains('show')) {
      document.getElementById('over-title').textContent = state.overReason === 'starved' ? 'You starved in the vale' : 'The wolves got you';
      document.getElementById('over-stats').textContent =
        'Survived ' + (state.day - 1) + ' day' + (state.day - 1 === 1 ? '' : 's') +
        ' · ' + state.score.wolves + ' wolves slain · ' + state.score.gathered + ' gathered';
      go.classList.add('show');
    }
  }
}

function boot() {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = parseInt(params.get('shot') || '0', 10);
  if (shot >= 1 && shot <= 4) {
    state.shotMode = true;
    applyShotScene(state, shot);
  } else {
    Emberfall.toast(state, 'Day 1 — gather by day, light a fire before dark');
  }
  bindInput(state, canvas);
  // Read-only handle for play-testing (used by the maker's own test driver).
  window.Emberfall.debugState = () => state;
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
