/* ===== Code War — game engine ===== */
'use strict';

const W = 1000, H = 560;
const G = 0.28;                 // gravity per physics step
const WIND_FACTOR = 0.006;      // wind acceleration per step per wind unit
const MAX_SHOTS = 8;            // shots per program
const BOOM_R = 75;              // damage radius
const BOOM_DMG = 26;            // damage at epicentre
const STEP_MS = 1000 / 60;

const PLAYER_COLORS = ['#4C97FF', '#FF5C7A'];
const PLAYER_NAMES = ['Player 1', 'Player 2'];
const LEVEL_MSG = {
  1: 'aim, power and fire',
  2: 'loops + change blocks',
  3: 'variables, math & sensing',
  4: 'if / else conditions',
};

const state = {
  level: 1, current: 0, starter: 0, turn: 0,
  wind: 0, busy: false, over: false,
  ground: [], stars: [], hills: [],
  cats: [],
  proj: null, explosions: [], parts: [], floats: [],
  shake: 0, shotsUsed: 0,
  aim: { angle: 45, power: 50 },
};

/* ---------- DOM ---------- */
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const logEl = $('log');
const overlayEl = $('overlay');
const overlayCard = $('overlayCard');

/* ---------- helpers ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

function log(msg, cls) {
  const d = document.createElement('div');
  d.className = 'log-line' + (cls ? ' ' + cls : '');
  d.textContent = msg;
  logEl.appendChild(d);
  while (logEl.children.length > 60) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop = logEl.scrollHeight;
}

/* ---------- audio (free SFX from Mixkit, see README credits) ---------- */
const SFX = {};
(function loadSfx() {
  const files = { fire: 'sfx/fire.mp3', boom: 'sfx/boom.mp3', win: 'sfx/win.mp3' };
  for (const [name, url] of Object.entries(files)) {
    try {
      const a = new Audio();
      a.preload = 'auto';
      a.src = url;
      SFX[name] = a;
    } catch (e) { /* audio unavailable */ }
  }
})();

function playSfx(name, vol = 1) {
  const base = SFX[name];
  if (!base) return;
  try {
    const a = base.cloneNode();
    a.volume = Math.max(0, Math.min(1, vol));
    a.play().catch(() => { /* autoplay guard / missing file */ });
  } catch (e) { /* no audio support */ }
}
function sfxFire() { playSfx('fire', 0.85); }
function sfxBoom() { playSfx('boom', 0.9); }
function sfxWin() { playSfx('win', 0.9); }

/* ---------- world generation ---------- */
function generateTerrain() {
  const waves = [];
  for (let i = 0; i < 4; i++) {
    waves.push({ a: rand(14, 34), f: (i + 1) * rand(0.004, 0.008), p: rand(0, Math.PI * 2) });
  }
  const g = new Array(W);
  for (let x = 0; x < W; x++) {
    let y = 405;
    for (const w of waves) y -= w.a * Math.sin(w.f * x + w.p);
    g[x] = clamp(y, 250, 500);
  }
  // smooth
  for (let pass = 0; pass < 2; pass++) {
    for (let x = 1; x < W - 1; x++) g[x] = (g[x - 1] + g[x] + g[x + 1]) / 3;
  }
  state.ground = g;
}

function flattenPad(cx, half) {
  const g = state.ground;
  const lo = Math.max(0, cx - half), hi = Math.min(W - 1, cx + half);
  let avg = 0;
  for (let x = lo; x <= hi; x++) avg += g[x];
  avg /= (hi - lo + 1);
  for (let x = lo; x <= hi; x++) {
    const t = 1 - Math.abs(x - cx) / half;
    g[x] = g[x] * (1 - t) + avg * t;
  }
}

function placeCats() {
  const xs = [rand(170, 230), rand(770, 830)];
  flattenPad(Math.round(xs[0]), 55);
  flattenPad(Math.round(xs[1]), 55);
  state.cats = xs.map((x, i) => ({
    x: Math.round(x), y: state.ground[Math.round(x)],
    hp: 100, dir: i === 0 ? 1 : -1, color: PLAYER_COLORS[i],
  }));
}

function generateWorld() {
  generateTerrain();
  placeCats();
  state.stars = [];
  for (let i = 0; i < 90; i++) {
    state.stars.push({ x: rand(0, W), y: rand(0, 330), r: rand(0.4, 1.6), ph: rand(0, 6.3) });
  }
  state.hills = [];
  for (let layer = 0; layer < 2; layer++) {
    const pts = [];
    const base = 400 + layer * 40, amp = 60 - layer * 15;
    for (let i = 0; i <= 40; i++) {
      pts.push(base - amp * (0.5 * Math.sin(i * 0.5 + layer * 2) + 0.5 * Math.sin(i * 0.23 + layer)));
    }
    state.hills.push({ pts, color: layer === 0 ? '#141a38' : '#1a2145' });
  }
}

function resetCats() {
  state.cats.forEach((c) => { c.hp = 100; c.y = state.ground[c.x]; });
}

/* ---------- UI ---------- */
function updateHP() {
  state.cats.forEach((c, i) => {
    $('hp' + (i + 1) + 'fill').style.width = c.hp + '%';
    $('hp' + (i + 1) + 'num').textContent = c.hp;
  });
}
function updateWindUI() {
  const w = state.wind;
  $('windText').textContent = w > 0 ? '→ ' + w : w < 0 ? '← ' + (-w) : 'calm';
}
function updateTurnUI() {
  const badge = $('turnBadge');
  badge.textContent = state.over ? 'GAME OVER'
    : (state.busy ? '▶ RUNNING…' : `▶ ${PLAYER_NAMES[state.current].toUpperCase()} — BUILD!`);
  badge.className = state.current === 0 ? 'p1' : 'p2';
  document.documentElement.style.setProperty('--turn', PLAYER_COLORS[state.current]);
  const lock = state.busy || state.over;
  $('runBtn').disabled = lock;
  $('skipBtn').disabled = lock;
  $('exampleBtn').disabled = lock;
  $('clearBtn').disabled = lock;
  $('levelSelect').disabled = state.busy;
}
function updateAllUI() { updateHP(); updateWindUI(); updateTurnUI(); }

function setBusy(b) {
  state.busy = b;
  Editor.setLocked(b);
  updateTurnUI();
}

function showOverlay(html, onBtn) {
  overlayCard.innerHTML = html;
  overlayEl.classList.remove('hidden');
  const btn = document.getElementById('ovBtn');
  if (btn) btn.onclick = () => { hideOverlay(); if (onBtn) onBtn(); };
}
function hideOverlay() { overlayEl.classList.add('hidden'); }

/* ---------- turn flow ---------- */
function rollWind() {
  state.wind = Math.floor(Math.random() * 13) - 6;
  updateWindUI();
  log(state.wind === 0 ? '🌬️ The air is still (wind 0).'
      : `🌬️ Wind is now ${state.wind > 0 ? '→ +' : '← '}${Math.abs(state.wind)}.`, 'info');
}

async function onRun() {
  if (state.busy || state.over) return;
  const code = Editor.getCode();
  if (!code || !code.trim()) {
    log('⚠️ Nothing to run — drag some blocks into the workspace first!', 'warn');
    return;
  }
  setBusy(true);
  log(`▶ ${PLAYER_NAMES[state.current]} runs the program`);
  await executeProgram(code);
  while (state.explosions.length) await new Promise((r) => setTimeout(r, 60));
  finishTurn();
}

function onSkip() {
  if (state.busy || state.over) return;
  log(`⏭ ${PLAYER_NAMES[state.current]} skips the turn.`, 'info');
  setBusy(true);
  finishTurn();
}

const playerSaves = [null, null];

function finishTurn() {
  const dead0 = state.cats[0].hp <= 0, dead1 = state.cats[1].hp <= 0;
  playerSaves[state.current] = Editor.save();
  if (dead0 || dead1) { gameOver(dead0, dead1); return; }
  state.current = 1 - state.current;
  state.turn++;
  rollWind();
  state.aim = Editor.peek();
  const cls = state.current === 0 ? 'p1c' : 'p2c';
  setBusy(true);
  showOverlay(
    `<h2>👋 Pass to <span class="${cls}">${PLAYER_NAMES[state.current]}</span></h2>
     <p>They can edit the blocks, then press <b>▶ RUN</b>.</p>
     <button class="big-btn" id="ovBtn">I'm ready! →</button>`,
    () => {
      Editor.load(playerSaves[state.current]);
      state.aim = Editor.peek();
      setBusy(false);
    }
  );
}

function gameOver(dead0, dead1) {
  state.over = true;
  setBusy(true);
  updateTurnUI();
  if (!dead0 || !dead1) sfxWin(); // no fanfare on a draw
  let title;
  if (dead0 && dead1) title = `💥 It's a draw!`;
  else {
    const w = dead0 ? 1 : 0;
    title = `🏆 <span class="${w === 0 ? 'p1c' : 'p2c'}">${PLAYER_NAMES[w]}</span> wins!`;
  }
  log('🏁 ' + (dead0 && dead1 ? 'Draw!' : `Game over after ${state.turn} turn${state.turn === 1 ? '' : 's'}.`), 'boom');
  showOverlay(
    `<h1>${title}</h1>
     <p>The battle lasted ${state.turn} turn${state.turn === 1 ? '' : 's'}.</p>
     <p>Blocks stay in the editor — tweak your program and fight again!</p>
     <button class="big-btn" id="ovBtn">Play again ↻</button>`,
    () => resetGame()
  );
}

function resetGame() {
  state.starter = 1 - state.starter;
  state.current = state.starter;
  state.turn = 0;
  state.over = false;
  state.proj = null;
  state.explosions = [];
  state.parts = [];
  state.floats = [];
  state.shotsUsed = 0;
  generateWorld();
  resetCats();
  rollWind();
  Editor.load(playerSaves[state.current]);
  state.aim = Editor.peek();
  setBusy(false);
  updateAllUI();
  log('🎮 New battle — terrain regenerated!', 'info');
}

/* ---------- program execution ---------- */
async function executeProgram(code) {
  state.shotsUsed = 0;
  const api = {
    showAim: (v) => { state.aim.angle = v; },
    showPower: (v) => { state.aim.power = v; },
    getWind: () => state.wind,
    getDistance: () => Math.abs(state.cats[0].x - state.cats[1].x),
    fire: async (aim, pow) => {
      if (state.cats[0].hp <= 0 || state.cats[1].hp <= 0) throw new Error('The battle is already over!');
      if (state.shotsUsed >= MAX_SHOTS) throw new Error(`Maximum ${MAX_SHOTS} shots per turn!`);
      state.shotsUsed++;
      await fireShot(state.current, aim, pow);
    },
  };

  let fn;
  try {
    fn = new Function('__api', `
      let __aim = ${state.aim.angle}, __pow = ${state.aim.power};
      const __setAim = (v) => { __aim = clamp(v, 0, 90); __api.showAim(__aim); };
      const __setPower = (v) => { __pow = clamp(v, 1, 100); __api.showPower(__pow); };
      const __wind = () => __api.getWind();
      const __distance = () => __api.getDistance();
      const __fire = () => __api.fire(__aim, __pow);
      return (async () => { ${code} })();
    `);
  } catch (e) {
    log('⚠️ Program error: ' + e.message, 'warn');
    return;
  }
  try {
    await fn(api);
  } catch (e) {
    log('⚠️ ' + (e.message || String(e)), 'warn');
  }
}

/* ---------- physics ---------- */
function fireShot(player, angleDeg, power) {
  return new Promise((resolve) => {
    const cat = state.cats[player];
    const dir = cat.dir;
    const a = angleDeg * Math.PI / 180;
    const speed = 3 + power * 0.13;
    const mx = cat.x + dir * Math.cos(a) * 32;
    const my = cat.y - 24 - Math.sin(a) * 32;
    state.proj = {
      x: mx, y: my,
      vx: dir * Math.cos(a) * speed,
      vy: -Math.sin(a) * speed,
      owner: player, age: 0, trail: [], resolve,
    };
    spawnParts(mx, my, 5, '#ffd9a0', 1.6, 260);
    log(`💥 ${PLAYER_NAMES[player]} fires — aim ${Math.round(angleDeg)}°, power ${Math.round(power)} (shot ${state.shotsUsed}/${MAX_SHOTS})`);
    sfxFire();
  });
}

function endProj(proj, hit) {
  const r = proj.resolve;
  if (state.proj === proj) state.proj = null;
  if (!hit) log('💨 The shot flew away…', 'info');
  if (r) r();
}

function stepProjectile() {
  const p = state.proj;
  if (!p) return;
  p.vx += state.wind * WIND_FACTOR;
  p.vy += G;
  p.x += p.vx;
  p.y += p.vy;
  p.age++;
  p.trail.push([p.x, p.y]);
  if (p.trail.length > 45) p.trail.shift();

  if (p.x < -120 || p.x > W + 120 || p.y > H + 90 || p.age > 1500) { endProj(p, false); return; }

  for (let i = 0; i < 2; i++) {
    const c = state.cats[i];
    if (i === p.owner && p.age < 6) continue;
    const dx = p.x - c.x, dy = p.y - (c.y - 18);
    if (dx * dx + dy * dy < 22 * 22) { explode(p.x, p.y, p); return; }
  }
  if (p.x >= 0 && p.x < W && p.y >= state.ground[Math.floor(p.x)]) {
    explode(p.x, Math.min(p.y, state.ground[Math.floor(p.x)]), p);
  }
}

function spawnParts(x, y, n, color, spread, life) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(0.5, spread);
    state.parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6,
      t: 0, life: rand(life * 0.6, life), color, size: rand(2, 4.5),
    });
  }
}

function explode(x, y, proj) {
  state.explosions.push({ x, y, t: 0, dur: 400, resolve: proj.resolve });
  state.proj = null;
  state.shake = 9;
  sfxBoom();
  spawnParts(x, y, 16, '#ffb347', 4, 500);
  spawnParts(x, y, 8, '#fff1c9', 2.5, 350);

  // carve terrain
  const R = 70;
  const x0 = Math.max(0, Math.floor(x - R)), x1 = Math.min(W - 1, Math.ceil(x + R));
  for (let xi = x0; xi <= x1; xi++) {
    const dx = xi - x, d2 = R * R - dx * dx;
    if (d2 > 0) {
      const floor = y + Math.sqrt(d2) * 0.75;
      if (floor > state.ground[xi] && floor < H - 6) state.ground[xi] = floor;
    }
  }

  // damage
  state.cats.forEach((c, i) => {
    const d = Math.hypot(x - c.x, y - (c.y - 18));
    if (d < BOOM_R) {
      const dmg = Math.round(BOOM_DMG * (1 - d / BOOM_R));
      if (dmg > 0) {
        c.hp = Math.max(0, c.hp - dmg);
        addFloat(c.x, c.y - 62, '-' + dmg, PLAYER_COLORS[i]);
        log(`🎯 ${PLAYER_NAMES[i]} takes ${dmg} damage!`, 'boom');
      } else if (d < 26) {
        log(`🎯 Direct hit on ${PLAYER_NAMES[i]}!`, 'boom');
      }
    }
  });

  // re-seat catapults on the new ground
  state.cats.forEach((c) => { c.y = state.ground[c.x]; });
  updateHP();
}

function addFloat(x, y, text, color) {
  state.floats.push({ x, y, text, color, t: 0 });
}

function stepWorld() {
  stepProjectile();

  for (let i = state.explosions.length - 1; i >= 0; i--) {
    const e = state.explosions[i];
    e.t += STEP_MS;
    if (e.t >= e.dur) {
      state.explosions.splice(i, 1);
      if (e.resolve) e.resolve();
    }
  }
  for (let i = state.parts.length - 1; i >= 0; i--) {
    const p = state.parts[i];
    p.t += STEP_MS;
    p.x += p.vx; p.y += p.vy; p.vy += 0.12;
    if (p.t >= p.life) state.parts.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i--) {
    const f = state.floats[i];
    f.t += STEP_MS; f.y -= 0.75;
    if (f.t > 950) state.floats.splice(i, 1);
  }
  state.shake *= 0.88;
  if (state.shake < 0.2) state.shake = 0;
}

/* ---------- drawing ---------- */
function draw() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const r = canvas.getBoundingClientRect();
  const bw = Math.max(1, Math.round(r.width * dpr));
  const bh = Math.max(1, Math.round(r.height * dpr));
  if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, bw, bh);

  const scale = Math.min(r.width / W, r.height / H) * dpr;
  const ox = (bw - W * scale) / 2, oy = (bh - H * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);

  ctx.save();
  if (state.shake > 0) ctx.translate(rand(-state.shake, state.shake), rand(-state.shake, state.shake));

  drawSky();
  drawHills();
  drawTerrain();
  drawAimIndicator();
  state.cats.forEach(drawCat);
  drawProjectile();
  drawParts();
  drawExplosions();
  drawFloats();
  ctx.restore();

  drawWindArrow();
  drawHUDChip();
  drawBanner();
}

function drawSky() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0b1026');
  grad.addColorStop(1, '#2a2f5e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // moon
  ctx.fillStyle = '#f4f1de';
  ctx.beginPath(); ctx.arc(870, 80, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(11,16,38,.55)';
  ctx.beginPath(); ctx.arc(858, 72, 26, 0, Math.PI * 2); ctx.fill();

  const t = performance.now() / 1000;
  for (const s of state.stars) {
    ctx.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2 + s.ph));
    ctx.fillStyle = '#dfe7ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHills() {
  for (const h of state.hills) {
    ctx.fillStyle = h.color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    const n = h.pts.length;
    for (let i = 0; i < n; i++) ctx.lineTo((i / (n - 1)) * W, h.pts[i]);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTerrain() {
  const g = state.ground;
  ctx.fillStyle = '#4a3524';
  ctx.beginPath();
  ctx.moveTo(0, g[0]);
  for (let x = 1; x < W; x++) ctx.lineTo(x, g[x]);
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#57b84f';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, g[0]);
  for (let x = 1; x < W; x++) ctx.lineTo(x, g[x]);
  ctx.stroke();
}

function muzzleOf(cat, angleDeg) {
  const a = angleDeg * Math.PI / 180;
  return {
    x: cat.x + cat.dir * Math.cos(a) * 32,
    y: cat.y - 24 - Math.sin(a) * 32,
  };
}

function drawAimIndicator() {
  const cat = state.cats[state.current];
  if (!cat) return;
  const a = state.aim.angle * Math.PI / 180;
  const m = muzzleOf(cat, state.aim.angle);
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = cat.color;
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(m.x, m.y);
  ctx.lineTo(m.x + cat.dir * Math.cos(a) * 60, m.y - Math.sin(a) * 60);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawCat(cat, i) {
  const x = cat.x, y = cat.y, dir = cat.dir;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  // wheels
  ctx.fillStyle = '#5d3a1a';
  for (const wx of [-15, 15]) {
    ctx.beginPath(); ctx.arc(wx, -8, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(wx - 7, -8); ctx.lineTo(wx + 7, -8);
    ctx.moveTo(wx, -15); ctx.lineTo(wx, -1); ctx.stroke();
  }
  // body
  ctx.fillStyle = '#8b5a2b';
  ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-21, -12); ctx.lineTo(21, -12); ctx.lineTo(15, -26); ctx.lineTo(-15, -26);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // arm
  const a = state.aim.angle * Math.PI / 180;
  const tipX = Math.cos(a) * 26, tipY = -24 - Math.sin(a) * 26;
  ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(tipX, tipY); ctx.stroke();
  // bucket
  ctx.fillStyle = '#3a2410';
  ctx.beginPath(); ctx.arc(tipX, tipY, 5, 0, Math.PI * 2); ctx.fill();

  // flag
  ctx.strokeStyle = '#cfd6e4'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-18, -26); ctx.lineTo(-18, -50); ctx.stroke();
  ctx.fillStyle = cat.color;
  ctx.beginPath();
  ctx.moveTo(-18, -50); ctx.lineTo(-2, -45); ctx.lineTo(-18, -40);
  ctx.closePath(); ctx.fill();

  ctx.restore();

  // hp bar + name above
  const bw2 = 64;
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(x - bw2 / 2 - 1, y - 66, bw2 + 2, 8);
  ctx.fillStyle = cat.hp > 50 ? '#3ec46b' : cat.hp > 25 ? '#ffd166' : '#ff5c5c';
  ctx.fillRect(x - bw2 / 2, y - 65, bw2 * (cat.hp / 100), 6);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = cat.color;
  ctx.fillText('P' + (i + 1), x, y - 72);
}

function drawProjectile() {
  const p = state.proj;
  if (!p) return;
  const n = p.trail.length;
  for (let i = 1; i < n; i++) {
    ctx.globalAlpha = (i / n) * 0.5;
    ctx.strokeStyle = '#ffd9a0';
    ctx.lineWidth = (i / n) * 4;
    ctx.beginPath();
    ctx.moveTo(p.trail[i - 1][0], p.trail[i - 1][1]);
    ctx.lineTo(p.trail[i][0], p.trail[i][1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b6b6b';
  ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2, 3, 0, Math.PI * 2); ctx.fill();
}

function drawParts() {
  for (const p of state.parts) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawExplosions() {
  for (const e of state.explosions) {
    const k = e.t / e.dur;
    const r = 70 * k;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = '#fff7d6';
    ctx.beginPath(); ctx.arc(e.x, e.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 6 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawFloats() {
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 950);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,.7)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawWindArrow() {
  const w = state.wind;
  const cx = W / 2, cy = 30;
  const len = 26 + Math.abs(w) * 7;
  const dir = w >= 0 ? 1 : -1;
  ctx.save();
  ctx.globalAlpha = 0.9;
  if (w === 0) {
    ctx.fillStyle = '#9fd7ff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌬️ wind: calm', cx, cy + 5);
  } else {
    ctx.strokeStyle = '#9fd7ff';
    ctx.fillStyle = '#9fd7ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - dir * len / 2, cy);
    ctx.lineTo(cx + dir * len / 2, cy);
    ctx.stroke();
    const hx = cx + dir * len / 2;
    ctx.beginPath();
    ctx.moveTo(hx, cy);
    ctx.lineTo(hx - dir * 10, cy - 7);
    ctx.lineTo(hx - dir * 10, cy + 7);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`wind ${w > 0 ? '+' : ''}${w}`, cx, cy + 24);
  }
  ctx.restore();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHUDChip() {
  const txt = `🎯 ${Math.round(state.aim.angle)}°   ⚡ ${Math.round(state.aim.power)}   💥 ${state.shotsUsed}/${MAX_SHOTS}`;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(txt).width + 26;
  ctx.fillStyle = 'rgba(10,12,24,.78)';
  roundRect(12, H - 46, w, 32, 10);
  ctx.fill();
  ctx.strokeStyle = PLAYER_COLORS[state.current];
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#e8ecf8';
  ctx.textAlign = 'left';
  ctx.fillText(txt, 25, H - 25);
}

function drawBanner() {
  const cat = state.cats[state.current];
  if (!cat || state.over) return;
  const txt = state.busy ? `▶ ${PLAYER_NAMES[state.current]} is firing…`
                         : `▶ ${PLAYER_NAMES[state.current].toUpperCase()} — BUILD YOUR PROGRAM`;
  ctx.font = 'bold 17px system-ui, sans-serif';
  const w = ctx.measureText(txt).width + 28;
  ctx.fillStyle = 'rgba(10,12,24,.78)';
  roundRect(12, 12, w, 36, 12);
  ctx.fill();
  ctx.strokeStyle = cat.color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = cat.color;
  ctx.textAlign = 'left';
  ctx.fillText(txt, 26, 36);
}

/* ---------- main loop ---------- */
let acc = 0, lastTs = 0;
function loop(ts) {
  if (!lastTs) lastTs = ts;
  acc += Math.min(50, ts - lastTs);
  lastTs = ts;
  while (acc >= STEP_MS) { stepWorld(); acc -= STEP_MS; }
  draw();
  requestAnimationFrame(loop);
}

/* ---------- wiring ---------- */
function onEditorChange() {
  if (state.busy || state.over) return;
  state.aim = Editor.peek();
}

function wire() {
  $('runBtn').onclick = onRun;
  $('skipBtn').onclick = onSkip;
  $('clearBtn').onclick = () => {
    if (state.busy || state.over) return;
    const n = Editor.ws ? Editor.ws.getAllBlocks(false).length : 0;
    if (n && !window.confirm('Delete all blocks?')) return;
    Editor.clear();
    log('🗑 Workspace cleared.', 'info');
  };
  $('exampleBtn').onclick = () => {
    if (state.busy || state.over) return;
    const n = Editor.ws ? Editor.ws.getAllBlocks(false).length : 0;
    if (n && !window.confirm('Replace your blocks with the example?')) return;
    Editor.loadExample(state.level);
    log(`💡 Loaded the Level ${state.level} example — press ▶ RUN to try it.`, 'info');
  };
  $('levelSelect').onchange = (e) => {
    const n = +e.target.value;
    state.level = n;
    Editor.setLevel(n);
    log(`📘 Level ${n} unlocked: ${LEVEL_MSG[n]}.`, 'info');
  };
  $('newGameBtn').onclick = () => {
    if (state.busy) return;
    if (!window.confirm('Start a new battle?')) return;
    resetGame();
  };
}

function showWelcome() {
  showOverlay(
    `<h1>⚔️ CODE WAR</h1>
     <p>Program a catapult. Blast your opponent to <b>0 HP</b>.</p>
     <ol>
       <li>🧱 Drag blocks to build your program</li>
       <li>▶ Press <b>RUN</b> — your catapult fires!</li>
       <li>💥 Direct hits deal more damage than near misses</li>
     </ol>
     <p>Start at <b>Level 1</b>. Your teacher unlocks loops, variables and
        conditions as you learn — and the wind changes every turn!</p>
     <button class="big-btn" id="ovBtn">LET'S BATTLE! 🚀</button>`,
    () => log('⚔️ Battle started — Player 1, build your program!', 'info')
  );
}

/* ---------- boot ---------- */
generateWorld();
rollWind();
Editor.init($('blocklyHost'), onEditorChange);
wire();
updateAllUI();
state.aim = Editor.peek();
log('⚔️ Welcome to Code War! Press 💡 Example for a starter program.', 'info');
showWelcome();
requestAnimationFrame(loop);

window.__cw = { state, Editor };
