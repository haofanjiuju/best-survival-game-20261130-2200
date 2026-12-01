// Rendering for Emberfall Vale: canvas world, day/night light, and the HUD.
// The world is drawn tile by tile in camera view; night is a darkness layer
// with light punched out around the player, the torch and every campfire.
// The Emberfall namespace is created in rng.js; classic scripts share it.


Emberfall.spawnHitSparks = function spawnHitSparks(state, x, y) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 140;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, maxLife: 0.45, color: '#ffd76a', size: 3, grav: 0 });
  }
};

Emberfall.spawnGatherChips = function spawnGatherChips(state, x, y, kind) {
  const color = kind === 'tree' ? '#7ec850' : kind === 'rock' ? '#b8b0a0' : '#ff8fb3';
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 40 + Math.random() * 90;
    state.particles.push({ x, y: y - 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.6, maxLife: 0.6, color, size: 3, grav: 220 });
  }
};

Emberfall.updateParticles = function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    pt.vy += (pt.grav || 0) * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
  }
  for (let i = state.floats.length - 1; i >= 0; i--) {
    const f = state.floats[i];
    f.life -= dt * 0.9;
    f.y -= 26 * dt;
    if (f.life <= 0) state.floats.splice(i, 1);
  }
};

function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

Emberfall.drawGame = function drawGame(state, ctx) {
  const W = 1280;
  const H = 720;
  const cam = state.camera;
  const T = Emberfall.TILE;
  const world = state.world;
  const time = state.time;

  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // Screen shake.
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.88;
  } else {
    state.shake = 0;
  }

  // --- Ground tiles in view ---
  const x0 = Math.max(0, Math.floor(cam.x / T) - 1);
  const x1 = Math.min(Emberfall.WORLD_TILES - 1, Math.ceil((cam.x + W) / T) + 1);
  const y0 = Math.max(0, Math.floor(cam.y / T) - 1);
  const y1 = Math.min(Emberfall.WORLD_TILES - 1, Math.ceil((cam.y + H) / T) + 1);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const kind = world.tiles[ty * Emberfall.WORLD_TILES + tx];
      const sx = tx * T - cam.x;
      const sy = ty * T - cam.y;
      const sh = world.shade[ty * Emberfall.WORLD_TILES + tx];
      const h = tileHash(tx, ty);
      if (kind === Emberfall.T_WATER) {
        ctx.fillStyle = '#2b6a8f';
        ctx.fillRect(sx, sy, T, T);
        ctx.strokeStyle = 'rgba(180,220,255,0.35)';
        ctx.lineWidth = 2;
        const wob = Math.sin(time * 1.6 + tx * 1.3 + ty) * 4;
        ctx.beginPath();
        ctx.moveTo(sx + 6, sy + 14 + wob);
        ctx.quadraticCurveTo(sx + 20, sy + 10 + wob, sx + 34, sy + 14 + wob);
        ctx.stroke();
        continue;
      }
      if (kind === Emberfall.T_SAND) {
        ctx.fillStyle = '#c9b183';
        ctx.fillRect(sx, sy, T, T);
      } else if (kind === Emberfall.T_MEADOW) {
        const g = Math.floor(148 + sh * 90);
        ctx.fillStyle = 'rgb(96,' + g + ',74)';
        ctx.fillRect(sx, sy, T, T);
        // Flower dots, fixed per tile.
        ctx.fillStyle = h > 0.66 ? '#e8e6f0' : h > 0.33 ? '#f2d06b' : '#e58bb1';
        ctx.beginPath();
        ctx.arc(sx + 8 + h * 22, sy + 10 + ((h * 37) % 1) * 18, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx + 26 - h * 14, sy + 26, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const g = Math.floor(122 + sh * 90);
        ctx.fillStyle = 'rgb(88,' + g + ',66)';
        ctx.fillRect(sx, sy, T, T);
        if (h > 0.86) {
          ctx.fillStyle = 'rgba(60,110,60,0.5)';
          ctx.beginPath();
          ctx.arc(sx + 10 + h * 18, sy + 12 + h * 14, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  const inView = (x, y, m) => x > cam.x - m && x < cam.x + W + m && y > cam.y - m && y < cam.y + H + m;

  // --- Campfires ---
  for (const f of state.campfires) {
    if (!inView(f.x, f.y, 260)) continue;
    const fx = f.x - cam.x;
    const fy = f.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 12, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d8578';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 20, fy + Math.sin(a) * 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx - 13, fy + 6);
    ctx.lineTo(fx + 13, fy - 2);
    ctx.moveTo(fx + 13, fy + 6);
    ctx.lineTo(fx - 13, fy - 2);
    ctx.stroke();
    const fl = 1 + Math.sin(time * 9 + f.flame) * 0.18;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 26 * fl);
    ctx.quadraticCurveTo(fx + 11, fy - 6, fx, fy + 2);
    ctx.quadraticCurveTo(fx - 11, fy - 6, fx, fy - 26 * fl);
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 15 * fl);
    ctx.quadraticCurveTo(fx + 6, fy - 2, fx, fy + 2);
    ctx.quadraticCurveTo(fx - 6, fy - 2, fx, fy - 15 * fl);
    ctx.fill();
  }

  // --- Walls ---
  for (const w of state.walls) {
    if (!inView(w.x, w.y, 60)) continue;
    const wx = w.x - cam.x;
    const wy = w.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(wx - 20, wy + 12, 40, 6);
    ctx.fillStyle = '#7a5a38';
    ctx.fillRect(wx - 20, wy - 18, 40, 34);
    ctx.fillStyle = '#8f6d45';
    ctx.fillRect(wx - 20, wy - 18, 40, 10);
    ctx.strokeStyle = '#5d4226';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 20, wy - 7);
    ctx.lineTo(wx + 20, wy - 7);
    ctx.moveTo(wx - 20, wy + 4);
    ctx.lineTo(wx + 20, wy + 4);
    ctx.stroke();
    ctx.fillStyle = '#5d4226';
    ctx.fillRect(wx - 22, wy - 20, 5, 38);
    ctx.fillRect(wx + 17, wy - 20, 5, 38);
  }

  // --- Resources ---
  for (const r of state.world.resources) {
    if (!inView(r.x, r.y, 70)) continue;
    const rx = r.x - cam.x + (r.shake > 0 ? (Math.random() - 0.5) * 5 : 0);
    const ry = r.y - cam.y;
    if (r.shake > 0) r.shake -= 1 / 60;
    if (r.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 12, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(rx - 4, ry - 6, 8, 20);
      const sway = Math.sin(time * 1.1 + r.seed * 9) * 2;
      ctx.fillStyle = '#2f6b34';
      ctx.beginPath();
      ctx.arc(rx + sway, ry - 22, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a8040';
      ctx.beginPath();
      ctx.arc(rx - 9 + sway, ry - 12, 13, 0, Math.PI * 2);
      ctx.arc(rx + 10 + sway, ry - 12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#57a05a';
      ctx.beginPath();
      ctx.arc(rx + sway, ry - 32, 11, 0, Math.PI * 2);
      ctx.fill();
    } else if (r.kind === 'rock') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 10, 19, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9a958c';
      ctx.beginPath();
      ctx.moveTo(rx - 17, ry + 10);
      ctx.lineTo(rx - 10, ry - 14);
      ctx.lineTo(rx + 6, ry - 18);
      ctx.lineTo(rx + 18, ry + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b8b2a6';
      ctx.beginPath();
      ctx.moveTo(rx - 10, ry - 14);
      ctx.lineTo(rx + 6, ry - 18);
      ctx.lineTo(rx + 2, ry - 4);
      ctx.lineTo(rx - 8, ry - 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 8, 17, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2c5e2e';
      ctx.beginPath();
      ctx.arc(rx, ry - 4, 15, 0, Math.PI * 2);
      ctx.arc(rx - 10, ry + 2, 9, 0, Math.PI * 2);
      ctx.arc(rx + 10, ry + 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5d7a';
      const dots = r.hp;
      for (let i = 0; i < dots + 1; i++) {
        ctx.beginPath();
        ctx.arc(rx - 8 + i * 8, ry - 8 + (i % 2) * 6, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // --- Wolves ---
  for (const w of state.wolves) {
    if (!inView(w.x, w.y, 60)) continue;
    const wx = w.x - cam.x;
    const wy = w.y - cam.y + Math.sin(w.runPhase) * 1.5;
    const dir = Math.cos(w.facing) >= 0 ? 1 : -1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(wx, wy + 12, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c6068';
    ctx.beginPath();
    ctx.ellipse(wx, wy, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wx + dir * 20, wy - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wx + dir * 16, wy - 13);
    ctx.lineTo(wx + dir * 20, wy - 21);
    ctx.lineTo(wx + dir * 24, wy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c6068';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wx - dir * 20, wy - 2);
    ctx.quadraticCurveTo(wx - dir * 32, wy - 8, wx - dir * 30, wy + 4);
    ctx.stroke();
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(wx + dir * 23, wy - 8, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (w.hp < Emberfall.WOLF_HP) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(wx - 18, wy - 26, 36, 4);
      ctx.fillStyle = '#ff5d5d';
      ctx.fillRect(wx - 18, wy - 26, 36 * (w.hp / Emberfall.WOLF_HP), 4);
    }
  }

  // --- Player ---
  const p = state.player;
  const px = p.x - cam.x;
  const py = p.y - cam.y + Math.sin(p.steps * 2) * (p.moving ? 1.5 : 0);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(px, py + 14, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.moveTo(px, py - 20);
  ctx.quadraticCurveTo(px + 13, py - 4, px + 11, py + 12);
  ctx.lineTo(px - 11, py + 12);
  ctx.quadraticCurveTo(px - 13, py - 4, px, py - 20);
  ctx.fill();
  ctx.fillStyle = '#245954';
  ctx.beginPath();
  ctx.arc(px, py - 16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c98a';
  ctx.beginPath();
  ctx.arc(px + Math.cos(p.facing) * 3, py - 15, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1d24';
  ctx.beginPath();
  ctx.arc(px + Math.cos(p.facing) * 3, py - 17, 5.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  // Axe, swinging around the facing direction.
  const swingA = p.swing > 0 ? Emberfall.lerp(1.1, -1.3, 1 - p.swing) : -0.5;
  const ax = p.facing + swingA;
  ctx.strokeStyle = '#7a5a38';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + Math.cos(p.facing) * 10, py + 2);
  ctx.lineTo(px + Math.cos(ax) * 26, py + Math.sin(ax) * 26);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.arc(px + Math.cos(ax) * 28, py + Math.sin(ax) * 28, 5, 0, Math.PI * 2);
  ctx.fill();
  if (state.torchOn) {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(px + Math.cos(p.facing) * 20, py - 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Particles ---
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- Floating texts ---
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;

  // --- Night darkness with light holes ---
  const dark = Emberfall.darknessAt(state.clock);
  if (dark > 0.01) {
    const lc = Emberfall._lightCanvas || (Emberfall._lightCanvas = document.createElement('canvas'));
    lc.width = W;
    lc.height = H;
    const lctx = lc.getContext('2d');
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = 'rgba(6,9,28,' + dark + ')';
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = lctx.createRadialGradient(x, y, r * 0.25, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, r, 0, Math.PI * 2);
      lctx.fill();
    };
    hole(px, py, state.torchOn ? 300 : 185);
    for (const f of state.campfires) hole(f.x - cam.x, f.y - cam.y, 250);
    ctx.drawImage(lc, 0, 0);
    // Warm firelight wash.
    ctx.globalCompositeOperation = 'lighter';
    for (const f of state.campfires) {
      const g = ctx.createRadialGradient(f.x - cam.x, f.y - cam.y, 10, f.x - cam.x, f.y - cam.y, 200);
      g.addColorStop(0, 'rgba(255,150,50,0.20)');
      g.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x - cam.x, f.y - cam.y, 200, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Dusk warmth.
  const dusk = Emberfall.duskGlowAt(state.clock);
  if (dusk > 0) {
    ctx.fillStyle = 'rgba(255,120,40,' + (dusk * 0.08) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  // Vignette + hurt flash.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  if (p.hurtFlash > 0) {
    ctx.fillStyle = 'rgba(255,40,40,' + (p.hurtFlash * 0.28) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
};

Emberfall.updateHud = function updateHud(state) {
  const p = state.player;
  const setW = (id, pct) => {
    const el = document.getElementById(id);
    if (el) el.style.width = Math.max(0, Math.min(100, pct)) + '%';
  };
  setW('hp-fill', (p.health / p.maxHealth) * 100);
  setW('hunger-fill', (p.hunger / p.maxHunger) * 100);
  const hpBar = document.getElementById('hp-bar');
  if (hpBar) hpBar.classList.toggle('low', p.health < 30);
  const dayEl = document.getElementById('day-label');
  if (dayEl) dayEl.textContent = 'Day ' + state.day + ' · ' + Emberfall.phaseLabel(state.clock);
  const scoreEl = document.getElementById('score-label');
  if (scoreEl) scoreEl.textContent = 'Wolves ' + state.score.wolves + ' · Gathered ' + state.score.gathered;
  const counts = {
    'count-wood': state.inventory.wood,
    'count-stone': state.inventory.stone,
    'count-berries': state.inventory.berries,
    'count-meat': state.inventory.meat,
    'count-cooked': state.inventory.cooked,
  };
  for (const [id, v] of Object.entries(counts)) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(v);
  }
  const slots = { axe: 'slot-axe', campfire: 'slot-campfire', wall: 'slot-wall', torch: 'slot-torch', meal: 'slot-meal' };
  for (const [key, id] of Object.entries(slots)) {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('selected', state.selected === key);
  }
  const fireHint = document.getElementById('cook-hint');
  if (fireHint) {
    const near = Emberfall.nearestCampfire(state, p.x, p.y);
    fireHint.classList.toggle('show', !!near && near.dist < 130 && state.inventory.meat > 0);
  }
};
