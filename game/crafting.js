// Gathering, inventory and crafting for Emberfall Vale.
// Wood from pines, stone from outcrops, berries from thickets. The axe is
// the only tool: it fells, mines, picks and fights. Crafting turns what you
// gather into light, shelter and food — the three answers to the night.
// The Emberfall namespace is created in rng.js; classic scripts share it.


Emberfall.RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire' },
  wall: { wood: 4, label: 'Log wall' },
  torch: { wood: 2, label: 'Torch' },
};

Emberfall.addFloat = function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color: color || '#ffffff', life: 1 });
  if (state.floats.length > 24) state.floats.shift();
};

Emberfall.toast = function toast(state, text) {
  state.messages.push({ text, life: 4 });
  if (state.messages.length > 3) state.messages.shift();
  const el = document.getElementById('toasts');
  if (el) {
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 3600);
  }
};

Emberfall.isBlocked = function isBlocked(state, x, y) {
  if (x < 20 || y < 20 || x > Emberfall.WORLD_PX - 20 || y > Emberfall.WORLD_PX - 20) return true;
  if (state.world.isWaterAt(x, y)) return true;
  for (const r of state.world.resources) {
    if (r.kind === 'bush') continue;
    if (Emberfall.dist(x, y, r.x, r.y) < 24) return true;
  }
  for (const w of state.walls) {
    if (Math.abs(x - w.x) < 34 && Math.abs(y - w.y) < 34) return true;
  }
  return false;
};

Emberfall.nearestResource = function nearestResource(state, x, y, range) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.world.resources) {
    const d = Emberfall.dist(x, y, r.x, r.y);
    if (d < range && d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
};

Emberfall.nearestWolf = function nearestWolf(state, x, y, range) {
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    const d = Emberfall.dist(x, y, w.x, w.y);
    if (d < range && d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
};

Emberfall.swingAxe = function swingAxe(state) {
  const p = state.player;
  if (p.swingCooldown > 0 || state.over) return;
  p.swingCooldown = 0.35;
  p.swing = 1;
  const reach = 88;
  const ax = p.x + Math.cos(p.facing) * 55;
  const ay = p.y + Math.sin(p.facing) * 55;
  const wolf = Emberfall.nearestWolf(state, ax, ay, 62);
  if (wolf) {
    Emberfall.damageWolf(state, wolf, 35);
    return;
  }
  const res = Emberfall.nearestResource(state, ax, ay, 66);
  if (res) {
    res.hp -= 1;
    res.shake = 0.35;
    const yieldMap = { tree: ['wood', 2, '+2 wood'], rock: ['stone', 2, '+2 stone'], bush: ['berries', 3, '+3 berries'] };
    const [key, amount, label] = yieldMap[res.kind];
    state.inventory[key] += amount;
    state.score.gathered += amount;
    Emberfall.addFloat(state, res.x, res.y - 28, label, key === 'berries' ? '#ff8fb3' : '#ffe9a8');
    Emberfall.spawnGatherChips(state, res.x, res.y, res.kind);
    Emberfall.playChop();
    if (res.hp <= 0) {
      const idx = state.world.resources.indexOf(res);
      if (idx >= 0) state.world.resources.splice(idx, 1);
      Emberfall.addFloat(state, res.x, res.y - 44, res.kind === 'tree' ? 'Felled!' : res.kind === 'rock' ? 'Mined out!' : 'Picked clean!', '#ffffff');
    }
    return;
  }
  Emberfall.playSwing();
};

Emberfall.canAfford = function canAfford(state, recipe) {
  const inv = state.inventory;
  return Object.entries(recipe).every(([k, v]) => k === 'label' || inv[k] >= v);
};

Emberfall.payRecipe = function payRecipe(state, recipe) {
  for (const [k, v] of Object.entries(recipe)) {
    if (k !== 'label') state.inventory[k] -= v;
  }
};

Emberfall.placeCampfire = function placeCampfire(state) {
  const p = state.player;
  const recipe = Emberfall.RECIPES.campfire;
  if (!Emberfall.canAfford(state, recipe)) {
    Emberfall.toast(state, 'Campfire needs 5 wood + 3 stone');
    return false;
  }
  const fx = p.x + Math.cos(p.facing) * 52;
  const fy = p.y + Math.sin(p.facing) * 52;
  if (state.world.isWaterAt(fx, fy)) {
    Emberfall.toast(state, 'Too wet here for a fire');
    return false;
  }
  Emberfall.payRecipe(state, recipe);
  state.campfires.push({ x: fx, y: fy, lit: true, flame: Math.random() * 10 });
  Emberfall.toast(state, 'Campfire lit — its light holds the wolves back');
  Emberfall.playCraft();
  return true;
};

Emberfall.placeWall = function placeWall(state) {
  const p = state.player;
  const recipe = Emberfall.RECIPES.wall;
  if (!Emberfall.canAfford(state, recipe)) {
    Emberfall.toast(state, 'Log wall needs 4 wood');
    return false;
  }
  const wx = p.x + Math.cos(p.facing) * 56;
  const wy = p.y + Math.sin(p.facing) * 56;
  if (Emberfall.isBlocked(state, wx, wy)) {
    Emberfall.toast(state, 'No room to build there');
    return false;
  }
  Emberfall.payRecipe(state, recipe);
  state.walls.push({ x: wx, y: wy });
  Emberfall.toast(state, 'Log wall raised');
  Emberfall.playCraft();
  return true;
};

Emberfall.craftTorch = function craftTorch(state) {
  if (state.torchOwned) {
    state.torchOn = !state.torchOn;
    Emberfall.toast(state, state.torchOn ? 'Torch lit' : 'Torch doused');
    return true;
  }
  const recipe = Emberfall.RECIPES.torch;
  if (!Emberfall.canAfford(state, recipe)) {
    Emberfall.toast(state, 'Torch needs 2 wood');
    return false;
  }
  Emberfall.payRecipe(state, recipe);
  state.torchOwned = true;
  state.torchOn = true;
  Emberfall.toast(state, 'Torch crafted — carry light into the dark');
  Emberfall.playCraft();
  return true;
};

Emberfall.cookMeal = function cookMeal(state) {
  const near = Emberfall.nearestCampfire(state, state.player.x, state.player.y);
  if (!near || near.dist > 130) {
    Emberfall.toast(state, 'Stand by a lit campfire to cook');
    return false;
  }
  if (state.inventory.meat <= 0) {
    Emberfall.toast(state, 'No raw meat — wolves drop it');
    return false;
  }
  state.inventory.meat -= 1;
  state.inventory.cooked += 1;
  Emberfall.addFloat(state, state.player.x, state.player.y - 30, '+1 cooked meal', '#ffb08a');
  Emberfall.playCook();
  return true;
};

Emberfall.eatCooked = function eatCooked(state) {
  if (state.inventory.cooked <= 0) {
    Emberfall.toast(state, 'No cooked meal — cook raw meat at a campfire (F)');
    return false;
  }
  state.inventory.cooked -= 1;
  state.player.hunger = Math.min(state.player.maxHunger, state.player.hunger + 40);
  state.player.health = Math.min(state.player.maxHealth, state.player.health + 8);
  Emberfall.addFloat(state, state.player.x, state.player.y - 30, '+40 food  +8 HP', '#9be15d');
  Emberfall.playEat();
  return true;
};

Emberfall.useSelected = function useSelected(state) {
  const sel = state.selected;
  if (sel === 'axe') Emberfall.swingAxe(state);
  else if (sel === 'campfire') Emberfall.placeCampfire(state);
  else if (sel === 'wall') Emberfall.placeWall(state);
  else if (sel === 'torch') Emberfall.craftTorch(state);
  else if (sel === 'meal') Emberfall.eatCooked(state);
};

// At each dawn the vale regrows a little of what was taken.
Emberfall.regrowResources = function regrowResources(state) {
  const rng = Emberfall.makeRng(Emberfall.WORLD_SEED + state.day * 104729);
  const kinds = ['tree', 'tree', 'bush', 'rock'];
  let added = 0;
  for (let i = 0; i < 10 && added < 5; i++) {
    const kind = kinds[Math.floor(rng.next() * kinds.length)];
    const x = rng.range(60, Emberfall.WORLD_PX - 60);
    const y = rng.range(60, Emberfall.WORLD_PX - 60);
    if (state.world.isWaterAt(x, y)) continue;
    if (Emberfall.dist(x, y, state.player.x, state.player.y) < 200) continue;
    if (state.world.resources.some((r) => Emberfall.dist(r.x, r.y, x, y) < 40)) continue;
    const hp = kind === 'bush' ? 2 : 3;
    state.world.resources.push({ kind, x, y, hp, maxHp: hp, shake: 0, seed: rng.next() });
    added++;
  }
};
