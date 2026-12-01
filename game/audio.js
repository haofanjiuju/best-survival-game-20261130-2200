// Procedural sound for Emberfall Vale: every effect is synthesized with
// WebAudio, no audio files. Audio starts on the first gesture (the browser
// requires it) and stays silent until then.
// The Emberfall namespace is created in rng.js; classic scripts share it.


Emberfall.ensureAudio = function ensureAudio() {
  if (Emberfall._ctx) {
    if (Emberfall._ctx.state === 'suspended') Emberfall._ctx.resume();
    return Emberfall._ctx;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    Emberfall._ctx = new Ctx();
    return Emberfall._ctx;
  } catch (e) {
    return null;
  }
};

function tone(freq, dur, type, vol, slideTo) {
  const ctx = Emberfall.ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  const ctx = Emberfall.ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 1200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.15, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

Emberfall.playChop = function playChop() {
  noiseBurst(0.09, 0.2, 900);
  tone(140, 0.08, 'triangle', 0.1, 70);
};
Emberfall.playSwing = function playSwing() {
  noiseBurst(0.12, 0.06, 2400);
};
Emberfall.playPickup = function playPickup() {
  tone(660, 0.09, 'sine', 0.1, 990);
};
Emberfall.playEat = function playEat() {
  tone(420, 0.08, 'sine', 0.1);
  setTimeout(() => tone(540, 0.1, 'sine', 0.1), 90);
};
Emberfall.playCraft = function playCraft() {
  tone(300, 0.07, 'square', 0.07, 220);
  setTimeout(() => tone(440, 0.09, 'square', 0.07, 330), 80);
};
Emberfall.playCook = function playCook() {
  noiseBurst(0.25, 0.1, 3000);
  tone(520, 0.12, 'sine', 0.09, 780);
};
Emberfall.playHurt = function playHurt() {
  tone(180, 0.25, 'sawtooth', 0.14, 60);
  noiseBurst(0.15, 0.12, 700);
};
Emberfall.playGrowl = function playGrowl() {
  tone(70, 0.7, 'sawtooth', 0.08, 55);
};
Emberfall.playClick = function playClick() {
  tone(800, 0.05, 'sine', 0.06);
};
Emberfall.playSting = function playSting() {
  tone(220, 0.9, 'sine', 0.07, 110);
  setTimeout(() => tone(330, 0.9, 'sine', 0.05, 165), 120);
};
