'use strict';

const TILE = 40, COLS = 20, ROWS = 14;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---- Karte ----
const WAYPOINTS = [[-1, 2], [4, 2], [4, 10], [9, 10], [9, 4], [14, 4], [14, 11], [17, 11], [17, 6], [20, 6]];
const path = WAYPOINTS.map(([c, r]) => ({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 }));
const pathTiles = new Set();
for (let i = 0; i < WAYPOINTS.length - 1; i++) {
  let [c, r] = WAYPOINTS[i];
  const [c2, r2] = WAYPOINTS[i + 1];
  const dc = Math.sign(c2 - c), dr = Math.sign(r2 - r);
  while (true) {
    pathTiles.add(c + ',' + r);
    if (c === c2 && r === r2) break;
    c += dc; r += dr;
  }
}

// ---- Definitionen ----
const TOWERS = {
  arrow: {
    name: 'Pfeilturm', key: '1', color: '#66bb6a', cost: 50,
    desc: 'Schnell, Einzelziel',
    levels: [
      { dmg: 8, range: 110, rate: 0.5 },
      { dmg: 15, range: 125, rate: 0.4, cost: 60 },
      { dmg: 26, range: 140, rate: 0.3, cost: 110 },
    ],
  },
  cannon: {
    name: 'Kanone', key: '2', color: '#ef6c00', cost: 100,
    desc: 'Langsam, Flächenschaden',
    levels: [
      { dmg: 22, range: 100, rate: 1.4, splash: 45 },
      { dmg: 40, range: 110, rate: 1.2, splash: 55, cost: 110 },
      { dmg: 70, range: 120, rate: 1.0, splash: 65, cost: 180 },
    ],
  },
  frost: {
    name: 'Frostturm', key: '3', color: '#4fc3f7', cost: 75,
    desc: 'Verlangsamt Gegner',
    levels: [
      { dmg: 3, range: 90, rate: 0.8, slow: 0.5, slowDur: 1.5 },
      { dmg: 6, range: 100, rate: 0.7, slow: 0.4, slowDur: 2.0, cost: 80 },
      { dmg: 10, range: 115, rate: 0.6, slow: 0.3, slowDur: 2.5, cost: 130 },
    ],
  },
};

const ENEMIES = {
  normal: { hp: 40, speed: 60, reward: 5, color: '#e57373', r: 10 },
  fast:   { hp: 24, speed: 110, reward: 6, color: '#fff176', r: 8 },
  tank:   { hp: 160, speed: 38, reward: 12, color: '#9575cd', r: 14 },
  boss:   { hp: 900, speed: 32, reward: 80, color: '#d32f2f', r: 18 },
};

// ---- Zustand ----
let S;
function reset() {
  S = {
    gold: 150, lives: 20, wave: 0,
    waveActive: false, queue: [], spawnTimer: 0,
    enemies: [], towers: [], shots: [], effects: [],
    placing: null, selected: null, hover: null,
    speed: 1, paused: false, over: false,
  };
  document.getElementById('overlay').classList.add('hidden');
  updateUI();
}

// ---- Wellen ----
function buildWave(n) {
  const q = [];
  const count = 8 + n * 2;
  const interval = Math.max(0.3, 0.8 - n * 0.02);
  for (let i = 0; i < count; i++) {
    let type = 'normal';
    const roll = Math.random();
    if (n >= 5 && roll < 0.2) type = 'tank';
    else if (n >= 3 && roll < 0.45) type = 'fast';
    q.push({ type, delay: interval });
  }
  if (n % 10 === 0) q.push({ type: 'boss', delay: 2 });
  return q;
}

function startWave() {
  if (S.waveActive || S.over) return;
  S.wave++;
  S.queue = buildWave(S.wave);
  S.spawnTimer = 0;
  S.waveActive = true;
  updateUI();
}

function spawn(type) {
  const d = ENEMIES[type];
  const hp = Math.round(d.hp * Math.pow(1.14, S.wave - 1));
  S.enemies.push({
    type, x: path[0].x, y: path[0].y, wp: 1, dist: 0,
    hp, maxHp: hp, speed: d.speed, reward: d.reward + Math.floor(S.wave / 4),
    r: d.r, color: d.color, slowFactor: 1, slowTime: 0,
  });
}

// ---- Update ----
function update(dt) {
  if (S.waveActive && S.queue.length) {
    S.spawnTimer -= dt;
    if (S.spawnTimer <= 0) {
      const next = S.queue.shift();
      spawn(next.type);
      S.spawnTimer = S.queue.length ? S.queue[0].delay : 0;
    }
  }

  for (const e of S.enemies) {
    if (e.slowTime > 0) { e.slowTime -= dt; if (e.slowTime <= 0) e.slowFactor = 1; }
    let move = e.speed * e.slowFactor * dt;
    while (move > 0 && e.wp < path.length) {
      const t = path[e.wp];
      const dx = t.x - e.x, dy = t.y - e.y;
      const len = Math.hypot(dx, dy);
      if (len <= move) { e.x = t.x; e.y = t.y; e.wp++; move -= len; e.dist += len; }
      else { e.x += dx / len * move; e.y += dy / len * move; e.dist += move; move = 0; }
    }
    if (e.wp >= path.length) {
      e.dead = true;
      S.lives -= e.type === 'boss' ? 5 : 1;
    }
  }

  for (const t of S.towers) {
    const L = TOWERS[t.type].levels[t.level];
    t.cooldown -= dt;
    let target = null;
    for (const e of S.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - t.x, e.y - t.y) <= L.range && (!target || e.dist > target.dist)) target = e;
    }
    if (target) {
      t.angle = Math.atan2(target.y - t.y, target.x - t.x);
      if (t.cooldown <= 0) {
        t.cooldown = L.rate;
        fire(t, L, target);
      }
    }
  }

  for (const s of S.shots) {
    const tx = s.target && !s.target.dead ? s.target.x : s.tx;
    const ty = s.target && !s.target.dead ? s.target.y : s.ty;
    s.tx = tx; s.ty = ty;
    const dx = tx - s.x, dy = ty - s.y, len = Math.hypot(dx, dy);
    const step = s.speed * dt;
    if (len <= step) { s.x = tx; s.y = ty; s.done = true; hit(s); }
    else { s.x += dx / len * step; s.y += dy / len * step; }
  }

  for (const fx of S.effects) fx.t -= dt;

  for (const e of S.enemies) {
    if (!e.dead && e.hp <= 0) { e.dead = true; S.gold += e.reward; }
  }
  S.enemies = S.enemies.filter(e => !e.dead);
  S.shots = S.shots.filter(s => !s.done);
  S.effects = S.effects.filter(f => f.t > 0);

  if (S.lives <= 0) {
    S.lives = 0;
    S.over = true;
    showOverlay('Game Over', `Du hast Welle ${S.wave} erreicht.`);
  } else if (S.waveActive && !S.queue.length && !S.enemies.length) {
    S.waveActive = false;
    S.gold += 20 + S.wave * 5;
  }
  updateUI();
}

function fire(t, L, target) {
  if (t.type === 'frost') {
    S.effects.push({ kind: 'beam', x1: t.x, y1: t.y, x2: target.x, y2: target.y, t: 0.12, max: 0.12 });
    target.hp -= L.dmg;
    target.slowFactor = Math.min(target.slowFactor, L.slow);
    target.slowTime = Math.max(target.slowTime, L.slowDur);
    return;
  }
  S.shots.push({
    x: t.x, y: t.y, target, tx: target.x, ty: target.y,
    speed: t.type === 'cannon' ? 260 : 450, dmg: L.dmg, splash: L.splash || 0, type: t.type,
  });
}

function hit(s) {
  if (s.splash) {
    S.effects.push({ kind: 'boom', x: s.x, y: s.y, r: s.splash, t: 0.25, max: 0.25 });
    for (const e of S.enemies) {
      if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) <= s.splash + e.r) e.hp -= s.dmg;
    }
  } else if (s.target && !s.target.dead) {
    s.target.hp -= s.dmg;
  }
}

// ---- Zeichnen ----
function draw() {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const onPath = pathTiles.has(c + ',' + r);
      ctx.fillStyle = onPath ? '#a1887f' : ((c + r) % 2 ? '#558b2f' : '#5d9732');
      ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
    }
  }

  // Platzierungsvorschau
  if (S.placing && S.hover) {
    const { c, r } = S.hover;
    const ok = canPlace(c, r) && S.gold >= TOWERS[S.placing].cost;
    const x = c * TILE + TILE / 2, y = r * TILE + TILE / 2;
    drawRange(x, y, TOWERS[S.placing].levels[0].range, ok);
    ctx.fillStyle = ok ? 'rgba(255,255,255,.3)' : 'rgba(255,0,0,.4)';
    ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
  }
  if (S.selected) drawRange(S.selected.x, S.selected.y, TOWERS[S.selected.type].levels[S.selected.level].range, true);

  for (const t of S.towers) drawTower(t);

  for (const e of S.enemies) {
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
    if (e.slowFactor < 1) {
      ctx.strokeStyle = '#81d4fa'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 2, 0, Math.PI * 2); ctx.stroke();
    }
    const w = e.r * 2.4;
    ctx.fillStyle = '#000'; ctx.fillRect(e.x - w / 2, e.y - e.r - 8, w, 4);
    ctx.fillStyle = '#76ff03'; ctx.fillRect(e.x - w / 2, e.y - e.r - 8, w * Math.max(0, e.hp / e.maxHp), 4);
  }

  for (const s of S.shots) {
    ctx.fillStyle = s.type === 'cannon' ? '#212121' : '#fff59d';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.type === 'cannon' ? 5 : 3, 0, Math.PI * 2); ctx.fill();
  }

  for (const f of S.effects) {
    const a = f.t / f.max;
    if (f.kind === 'boom') {
      ctx.fillStyle = `rgba(255,152,0,${0.5 * a})`;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.2 - a * 0.4), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(129,212,250,${a})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke();
    }
  }

  if (S.paused && !S.over) {
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 40px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('PAUSE', canvas.width / 2, canvas.height / 2);
  }
}

function drawRange(x, y, range, ok) {
  ctx.fillStyle = ok ? 'rgba(255,255,255,.12)' : 'rgba(255,0,0,.15)';
  ctx.strokeStyle = ok ? 'rgba(255,255,255,.5)' : 'rgba(255,0,0,.6)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function drawTower(t) {
  const d = TOWERS[t.type];
  ctx.fillStyle = '#37474f';
  ctx.fillRect(t.x - 16, t.y - 16, 32, 32);
  ctx.fillStyle = d.color;
  ctx.beginPath(); ctx.arc(t.x, t.y, 12, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(t.x, t.y); ctx.rotate(t.angle);
  ctx.fillStyle = '#263238';
  ctx.fillRect(0, -3, t.type === 'cannon' ? 18 : 16, t.type === 'cannon' ? 6 : 4);
  ctx.restore();
  for (let i = 0; i <= t.level; i++) {
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(t.x - 14 + i * 7, t.y + 11, 5, 4);
  }
}

// ---- Eingabe ----
function canPlace(c, r) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
  if (pathTiles.has(c + ',' + r)) return false;
  return !S.towers.some(t => t.c === c && t.r === r);
}

function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * canvas.width / rect.width;
  const y = (ev.clientY - rect.top) * canvas.height / rect.height;
  return { c: Math.floor(x / TILE), r: Math.floor(y / TILE) };
}

canvas.addEventListener('pointermove', ev => { S.hover = tileFromEvent(ev); });
canvas.addEventListener('pointerleave', () => { S.hover = null; });
canvas.addEventListener('pointerdown', ev => {
  if (S.over) return;
  const { c, r } = tileFromEvent(ev);
  S.hover = { c, r };
  const existing = S.towers.find(t => t.c === c && t.r === r);
  if (existing) { S.selected = existing; S.placing = null; updateUI(true); return; }
  if (S.placing) {
    const d = TOWERS[S.placing];
    if (canPlace(c, r) && S.gold >= d.cost) {
      S.gold -= d.cost;
      S.towers.push({ type: S.placing, c, r, x: c * TILE + TILE / 2, y: r * TILE + TILE / 2, level: 0, cooldown: 0, angle: 0, spent: d.cost });
      if (!ev.shiftKey) S.placing = null;
    }
  } else {
    S.selected = null;
  }
  updateUI(true);
});

document.addEventListener('keydown', ev => {
  if (ev.code === 'Space') { ev.preventDefault(); startWave(); }
  else if (ev.key === 'Escape') { S.placing = null; S.selected = null; updateUI(true); }
  else if (ev.key === 'p') togglePause();
  else {
    const type = Object.keys(TOWERS).find(k => TOWERS[k].key === ev.key);
    if (type) selectPlacing(type);
  }
});

function selectPlacing(type) {
  S.placing = S.placing === type ? null : type;
  S.selected = null;
  updateUI(true);
}

function upgrade() {
  const t = S.selected; if (!t) return;
  const next = TOWERS[t.type].levels[t.level + 1];
  if (!next || S.gold < next.cost) return;
  S.gold -= next.cost; t.spent += next.cost; t.level++;
  updateUI(true);
}

function sell() {
  const t = S.selected; if (!t) return;
  S.gold += Math.floor(t.spent * 0.7);
  S.towers = S.towers.filter(x => x !== t);
  S.selected = null;
  updateUI(true);
}

function togglePause() {
  if (S.over) return;
  S.paused = !S.paused;
  document.getElementById('pause').textContent = S.paused ? 'Weiter' : 'Pause';
}

// ---- UI ----
const shop = document.getElementById('shop');
for (const [type, d] of Object.entries(TOWERS)) {
  const b = document.createElement('button');
  b.dataset.type = type;
  b.innerHTML = `<b>[${d.key}] ${d.name}</b> – ${d.cost}💰<br><small>${d.desc}</small>`;
  b.addEventListener('click', () => selectPlacing(type));
  shop.appendChild(b);
}
document.getElementById('start').addEventListener('click', startWave);
document.getElementById('speed').addEventListener('click', e => {
  S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 3 : 1;
  e.target.textContent = `Tempo: ${S.speed}x`;
});
document.getElementById('pause').addEventListener('click', togglePause);
document.getElementById('restart').addEventListener('click', reset);

let lastInfoKey = '';
function updateUI(force) {
  document.getElementById('gold').textContent = S.gold;
  document.getElementById('lives').textContent = S.lives;
  document.getElementById('wave').textContent = S.wave;
  document.getElementById('start').disabled = S.waveActive || S.over;
  for (const b of shop.children) {
    b.classList.toggle('active', S.placing === b.dataset.type);
    b.disabled = S.gold < TOWERS[b.dataset.type].cost;
  }

  const info = document.getElementById('info');
  const t = S.selected;
  const key = t ? `${S.towers.indexOf(t)}-${t.level}-${S.gold}` : '';
  if (!force && key === lastInfoKey) return;
  lastInfoKey = key;
  if (!t) { info.innerHTML = ''; return; }
  const d = TOWERS[t.type], L = d.levels[t.level], next = d.levels[t.level + 1];
  info.innerHTML = `<b>${d.name}</b> – Stufe ${t.level + 1}<br>
    Schaden ${L.dmg} · Reichweite ${L.range} · ${(1 / L.rate).toFixed(1)}/s
    ${L.splash ? `<br>Fläche ${L.splash}` : ''}${L.slow ? `<br>Verlangsamung ${Math.round((1 - L.slow) * 100)}%` : ''}
    <div class="row">
      <button id="upg" ${!next || S.gold < next.cost ? 'disabled' : ''}>${next ? `Upgrade ${next.cost}💰` : 'Max'}</button>
      <button id="sell">Verkauf ${Math.floor(t.spent * 0.7)}💰</button>
    </div>`;
  document.getElementById('upg').addEventListener('click', upgrade);
  document.getElementById('sell').addEventListener('click', sell);
}

function showOverlay(title, text) {
  document.getElementById('overlay-title').textContent = title;
  document.getElementById('overlay-text').textContent = text;
  document.getElementById('overlay').classList.remove('hidden');
}

// ---- Loop ----
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!S.paused && !S.over) for (let i = 0; i < S.speed; i++) update(dt);
  draw();
  requestAnimationFrame(loop);
}

reset();
requestAnimationFrame(loop);
