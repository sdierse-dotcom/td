// Grafik der Echtzeit-Schlacht: Gelände, Einheiten von oben, Effekte
export const FW = 1200, FH = 700, WALL_X = FW - 330;

function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const TAU = Math.PI * 2;

// ---------- Boden ----------
const GROUND = {
  ebene: ['#93b85f', '#86ad53', '#a3c46e'],
  wald: ['#7a9f52', '#6d9347', '#88ab5d'],
  huegel: ['#b3a46b', '#a6965e', '#c2b37b'],
  berg: ['#9c968a', '#8e887c', '#aaa498'],
  wasser: ['#93b85f', '#86ad53', '#a3c46e'],
};

export function makeGround(B) {
  const c = document.createElement('canvas');
  c.width = FW; c.height = FH;
  const g = c.getContext('2d'), r = rnd(B.seed || 7), pal = GROUND[B.terrain];
  g.fillStyle = pal[0]; g.fillRect(0, 0, FW, FH);
  // weiche Flecken
  for (let i = 0; i < 70; i++) {
    const x = r() * FW, y = r() * FH, rad = 40 + r() * 120;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = r() < 0.5 ? pal[1] : pal[2];
    gr.addColorStop(0, col + 'aa'); gr.addColorStop(1, col + '00');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  // Feldweg
  g.strokeStyle = 'rgba(150,120,80,.35)'; g.lineWidth = 26; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-20, FH * (0.3 + r() * 0.4));
  for (let x = 0; x <= FW + 40; x += 200) g.lineTo(x, FH * (0.35 + r() * 0.3));
  g.stroke();
  g.strokeStyle = 'rgba(120,95,60,.18)'; g.lineWidth = 2; g.stroke();
  // Grasbüschel und Steinchen
  for (let i = 0; i < 900; i++) {
    const x = r() * FW, y = r() * FH;
    if (r() < 0.85) {
      g.strokeStyle = `rgba(${40 + r() * 30},${80 + r() * 40},${30},${0.25 + r() * 0.25})`; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y - 4); g.moveTo(x, y); g.lineTo(x + 1, y - 5); g.moveTo(x, y); g.lineTo(x + 3, y - 3); g.stroke();
    } else {
      g.fillStyle = `rgba(110,105,95,${0.4 + r() * 0.3})`; g.beginPath(); g.ellipse(x, y, 1.5 + r() * 2, 1 + r() * 1.5, r() * 3, 0, TAU); g.fill();
    }
  }
  // Blumen auf Wiesen
  if (B.terrain === 'ebene') for (let i = 0; i < 120; i++) {
    g.fillStyle = ['#f4e36b', '#ffffff', '#e98fb0'][Math.floor(r() * 3)];
    g.beginPath(); g.arc(r() * FW, r() * FH, 1.3, 0, TAU); g.fill();
  }
  // Geländeflecken
  for (const p of B.patches) {
    if (p.k === 'wald') drawGrove(g, p, r); else drawRocks(g, p, r);
  }
  if (B.city) drawCityBack(g, B, r);
  if (B.walls) drawWalls(g, B);
  // Vignette
  const v = g.createRadialGradient(FW / 2, FH / 2, FH * 0.35, FW / 2, FH / 2, FW * 0.7);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = v; g.fillRect(0, 0, FW, FH);
  return c;
}

function drawGrove(g, p, r) {
  g.fillStyle = 'rgba(40,70,30,.35)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
  const trees = [];
  const n = Math.round(p.r * p.r / 160);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * p.r * 0.9;
    trees.push([p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 7 + r() * 7, r() < 0.4]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s] of trees) { g.fillStyle = 'rgba(20,35,15,.35)'; g.beginPath(); g.ellipse(x + s * 0.5, y + s * 0.6, s, s * 0.7, 0, 0, TAU); g.fill(); }
  for (const [x, y, s, pine] of trees) {
    if (pine) {
      g.fillStyle = '#2f5a2e'; g.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * TAU / 8, rr = k % 2 ? s * 0.55 : s; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.fill();
      g.fillStyle = '#3f7039'; g.beginPath(); g.arc(x - s * 0.15, y - s * 0.15, s * 0.45, 0, TAU); g.fill();
    } else {
      const gr = g.createRadialGradient(x - s * 0.35, y - s * 0.35, s * 0.1, x, y, s);
      gr.addColorStop(0, '#6fa34f'); gr.addColorStop(1, '#3a6a33');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
  }
}

function drawRocks(g, p, r) {
  const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
  gr.addColorStop(0, 'rgba(120,112,100,.55)'); gr.addColorStop(1, 'rgba(120,112,100,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
  const n = Math.round(p.r / 8);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * p.r * 0.8, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, s = 6 + r() * 12;
    g.fillStyle = 'rgba(40,35,30,.35)'; g.beginPath(); g.ellipse(x + 3, y + 4, s, s * 0.6, 0, 0, TAU); g.fill();
    const pts = []; for (let k = 0; k < 6; k++) { const aa = k * TAU / 6 + r() * 0.5, rr = s * (0.7 + r() * 0.4); pts.push([x + Math.cos(aa) * rr, y + Math.sin(aa) * rr * 0.8]); }
    g.fillStyle = '#8a8478'; g.beginPath(); pts.forEach(q => g.lineTo(q[0], q[1])); g.fill();
    g.fillStyle = '#a49e92'; g.beginPath(); g.moveTo(pts[3][0], pts[3][1]); g.lineTo(pts[4][0], pts[4][1]); g.lineTo(pts[5][0], pts[5][1]); g.lineTo(x, y); g.fill();
  }
}

function drawCityBack(g, B, r) {
  const era = B.cityEra || 0;
  for (let i = 0; i < 14; i++) {
    const x = FW - 250 + (i % 4) * 62 + r() * 10, y = 70 + Math.floor(i / 4) * 150 + r() * 30;
    const w = 34 + r() * 20, h = 26 + r() * 18;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 5, y + 6, w, h);
    if (era <= 1) { g.fillStyle = '#b9a58a'; g.fillRect(x, y, w, h); g.fillStyle = '#9a4b32'; g.fillRect(x, y, w, h / 2); g.fillStyle = '#7d3a27'; g.fillRect(x, y + h / 2 - 2, w, 3); }
    else if (era === 2) { g.fillStyle = '#9b5a44'; g.fillRect(x, y, w, h); g.fillStyle = '#6e3f30'; g.fillRect(x + 4, y + 4, w - 8, h - 8); }
    else { g.fillStyle = '#7f8a92'; g.fillRect(x, y, w, h); g.fillStyle = '#a9b7c0'; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.fillStyle = '#5d6870'; g.fillRect(x + w / 2 - 3, y + 3, 6, 6); }
  }
}

function drawWalls(g, B) {
  const stone = B.walls === 2 ? '#8c857a' : '#8a6a42', dark = B.walls === 2 ? '#5f594f' : '#5e472b';
  for (let y = 30; y < FH - 30; y += 90) {
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(WALL_X - 5, y + 4, 16, 62);
    g.fillStyle = stone; g.fillRect(WALL_X - 8, y, 16, 62);
    g.fillStyle = dark;
    for (let k = 0; k < 62; k += 10) g.fillRect(WALL_X - 8, y + k, 5, 5);
    if (B.walls === 2) { g.fillStyle = stone; g.fillRect(WALL_X - 13, y - 4, 26, 18); g.fillStyle = dark; g.fillRect(WALL_X - 13, y - 4, 26, 4); }
    else { g.fillStyle = '#6b4f30'; for (let k = 0; k < 62; k += 7) { g.beginPath(); g.arc(WALL_X, y + k + 3, 3.5, 0, TAU); g.fill(); } }
  }
}

// ---------- Spuren auf dem Boden ----------
export function addDecal(B, kind, x, y, s = 1) {
  const g = B.decal; if (!g) return;
  if (kind === 'crater') {
    const rad = 10 + 14 * s;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(35,25,15,.75)'); gr.addColorStop(0.6, 'rgba(60,45,30,.45)'); gr.addColorStop(1, 'rgba(60,45,30,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  } else if (kind === 'scorch') {
    g.fillStyle = 'rgba(30,25,20,.25)'; g.beginPath(); g.arc(x, y, 18 * s, 0, TAU); g.fill();
  } else if (kind === 'fallen') {
    g.fillStyle = 'rgba(60,30,20,.45)';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 10, 3.5, 2, Math.random() * 3, 0, TAU); g.fill(); }
  } else if (kind === 'wreck') {
    g.save(); g.translate(x, y); g.rotate(Math.random() * TAU);
    g.fillStyle = 'rgba(20,18,16,.85)'; g.fillRect(-12, -8, 24, 16);
    g.fillStyle = 'rgba(50,45,40,.9)'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill();
    g.restore();
  }
}

// ---------- Effekte erzeugen ----------
const PROJ = {
  fernkampf: ['arrow', 'bolt', 'musket', 'tracer', 'rocket'],
  infanterie: ['clash', 'clash', 'musket', 'tracer', 'tracer'],
  schnell: [null, 'clash', 'clash', 'shell', 'shell'],
  artillerie: ['rock', 'rock', 'ball', 'shell_arc', 'rocket_arc'],
  flak: [null, null, null, 'flak', 'missile'],
  luft: [null, null, null, 'tracer', 'missile'],
  drohne: [null, null, null, null, 'missile'],
};
export function shotFx(B, e, t) {
  const kind = PROJ[e.cls][e.era] || 'tracer';
  const ang = Math.atan2(t.y - e.y, t.x - e.x);
  const mx = e.x + Math.cos(ang) * 14, my = e.y + Math.sin(ang) * 14;
  const push = f => { if (B.fx.length < 500) B.fx.push(f); };
  if (kind === 'clash') {
    for (let i = 0; i < 4; i++) push({ k: 'spark', x: (e.x + t.x) / 2, y: (e.y + t.y) / 2, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, t: 0, dur: 0.25 });
    return;
  }
  const arc = ['arrow', 'bolt', 'rock', 'ball', 'shell_arc', 'rocket_arc'].includes(kind);
  const speed = { arrow: 520, bolt: 600, rock: 300, ball: 380, shell_arc: 420, rocket_arc: 460, musket: 1400, tracer: 1600, shell: 1500, flak: 1300, missile: 650, rocket: 700 }[kind];
  const dist = Math.hypot(t.x - e.x, t.y - e.y);
  push({ k: 'shot', kind, x1: mx, y1: my, x2: t.x + (Math.random() - 0.5) * 8, y2: t.y + (Math.random() - 0.5) * 8, t: 0, dur: Math.max(0.06, dist / speed), arc, h: arc ? Math.min(120, dist * 0.3) : 0, air: t.air });
  if (['musket', 'tracer', 'shell', 'flak', 'ball', 'shell_arc'].includes(kind)) push({ k: 'flash', x: mx, y: my, a: ang, t: 0, dur: 0.07, s: kind === 'shell' || kind === 'ball' || kind === 'shell_arc' ? 1.8 : 1 });
  if (kind === 'musket' || kind === 'ball' || kind === 'shell') push({ k: 'smoke', x: mx, y: my, vx: Math.cos(ang) * 10, vy: Math.sin(ang) * 10 - 6, r: kind === 'musket' ? 6 : 10, t: 0, dur: 1.2, c: 230 });
}

export function impactFx(B, x, y, kind, big) {
  const push = f => { if (B.fx.length < 500) B.fx.push(f); };
  if (big) {
    push({ k: 'boom', x, y, r: big, t: 0, dur: 0.5 });
    for (let i = 0; i < 6; i++) push({ k: 'smoke', x: x + (Math.random() - 0.5) * big, y: y + (Math.random() - 0.5) * big, vx: (Math.random() - 0.5) * 20, vy: -10 - Math.random() * 15, r: big * 0.35, t: -Math.random() * 0.2, dur: 1.6 + Math.random(), c: 70 + Math.random() * 40 });
    for (let i = 0; i < 8; i++) push({ k: 'debris', x, y, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, t: 0, dur: 0.5 });
    if (kind !== 'air') addDecal(B, 'crater', x, y, big / 50);
  } else {
    push({ k: 'puff', x, y, t: 0, dur: 0.3 });
  }
}

export function deathFx(B, e) {
  const vehicle = e.cls === 'schnell' && e.era >= 3 || e.cls === 'artillerie' && e.era >= 3 || e.cls === 'flak' || e.air;
  if (vehicle) {
    impactFx(B, e.x, e.y, e.air ? 'air' : 'ground', 40);
    addDecal(B, e.air ? 'scorch' : 'wreck', e.x, e.y, 1);
    if (B.fx.length < 500) B.fx.push({ k: 'burn', x: e.x, y: e.y, t: 0, dur: 5 });
  } else addDecal(B, 'fallen', e.x, e.y);
}

// ---------- Effekte zeichnen ----------
export function drawFx(g, B, f, dt) {
  if (f.t < 0) return;
  const p = Math.min(1, f.t / f.dur);
  switch (f.k) {
    case 'shot': {
      const x = f.x1 + (f.x2 - f.x1) * p, y = f.y1 + (f.y2 - f.y1) * p, lift = f.arc ? Math.sin(p * Math.PI) * f.h : 0;
      const dx = f.x2 - f.x1, dy = f.y2 - f.y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const vyArc = f.arc ? -Math.cos(p * Math.PI) * f.h * Math.PI / (len || 1) : 0;
      if (f.arc) { g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
      if (f.kind === 'arrow' || f.kind === 'bolt') {
        const a = Math.atan2(uy + vyArc * 0.6, ux);
        g.strokeStyle = '#3b2a1a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - Math.cos(a) * 9, y - lift - Math.sin(a) * 9); g.lineTo(x, y - lift); g.stroke();
      } else if (f.kind === 'rock' || f.kind === 'ball') {
        g.fillStyle = f.kind === 'rock' ? '#6d665b' : '#222'; g.beginPath(); g.arc(x, y - lift, f.kind === 'rock' ? 5 : 4, 0, TAU); g.fill();
      } else if (f.kind === 'shell_arc') {
        g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(x, y - lift, 2.5, 0, TAU); g.fill();
      } else if (f.kind === 'rocket_arc' || f.kind === 'missile' || f.kind === 'rocket') {
        const tx = x - ux * 30, ty = y - uy * 30 - (f.arc ? Math.sin(Math.max(0, p - 0.1) * Math.PI) * f.h : 0);
        const gr = g.createLinearGradient(tx, ty, x, y - lift);
        gr.addColorStop(0, 'rgba(220,220,220,0)'); gr.addColorStop(1, 'rgba(230,230,230,.8)');
        g.strokeStyle = gr; g.lineWidth = 3; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y - lift); g.stroke();
        g.fillStyle = '#ffb347'; g.beginPath(); g.arc(x, y - lift, 2.5, 0, TAU); g.fill();
      } else {
        const l = f.kind === 'shell' ? 26 : 18;
        g.strokeStyle = f.kind === 'flak' ? 'rgba(255,200,120,.95)' : 'rgba(255,240,170,.95)'; g.lineWidth = f.kind === 'shell' ? 2.5 : 1.6;
        g.beginPath(); g.moveTo(x - ux * l, y - uy * l); g.lineTo(x, y); g.stroke();
      }
      if (p >= 1 && !f.hit) {
        f.hit = true;
        const big = { rock: 30, ball: 28, shell_arc: 42, rocket_arc: 46, shell: 26, missile: 30, rocket: 28 }[f.kind];
        impactFx(B, f.x2, f.y2, f.air ? 'air' : 'ground', big || 0);
        if (f.kind === 'flak') B.fx.push({ k: 'smoke', x: f.x2, y: f.y2, vx: 0, vy: -4, r: 7, t: 0, dur: 1, c: 60 });
      }
      break;
    }
    case 'flash': {
      g.save(); g.translate(f.x, f.y); g.rotate(f.a); g.globalAlpha = 1 - p;
      g.fillStyle = '#fff6c8'; g.beginPath(); g.moveTo(0, -3 * f.s); g.lineTo(12 * f.s, 0); g.lineTo(0, 3 * f.s); g.closePath(); g.fill();
      g.fillStyle = '#ffb33d'; g.beginPath(); g.arc(2, 0, 3.5 * f.s, 0, TAU); g.fill();
      g.restore();
      break;
    }
    case 'smoke': {
      const r = f.r * (0.6 + p * 1.6), x = f.x + f.vx * f.t, y = f.y + f.vy * f.t;
      g.fillStyle = `rgba(${f.c},${f.c},${f.c},${0.45 * (1 - p)})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      break;
    }
    case 'boom': {
      const r = f.r * (0.3 + p * 0.9);
      const gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      gr.addColorStop(0, `rgba(255,250,210,${1 - p})`); gr.addColorStop(0.35, `rgba(255,170,40,${0.9 * (1 - p)})`); gr.addColorStop(1, 'rgba(200,60,20,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.fill();
      if (p < 0.3) { g.strokeStyle = `rgba(255,255,255,${0.5 - p * 1.6})`; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, f.r * (0.5 + p * 3), 0, TAU); g.stroke(); }
      break;
    }
    case 'debris': {
      g.fillStyle = `rgba(60,45,30,${1 - p})`; g.fillRect(f.x + f.vx * f.t * (1 - p * 0.5), f.y + f.vy * f.t * (1 - p * 0.5), 2.5, 2.5);
      break;
    }
    case 'spark': {
      g.fillStyle = `rgba(255,240,180,${1 - p})`; g.fillRect(f.x + f.vx * f.t, f.y + f.vy * f.t, 2, 2);
      break;
    }
    case 'puff': {
      g.fillStyle = `rgba(200,190,170,${0.6 * (1 - p)})`; g.beginPath(); g.arc(f.x, f.y, 3 + p * 7, 0, TAU); g.fill();
      break;
    }
    case 'dust': {
      g.fillStyle = `rgba(170,150,110,${0.3 * (1 - p)})`; g.beginPath(); g.arc(f.x, f.y, 4 + p * 9, 0, TAU); g.fill();
      break;
    }
    case 'burn': {
      if (Math.random() < dt * 6 && B.fx.length < 500) B.fx.push({ k: 'smoke', x: f.x + (Math.random() - 0.5) * 8, y: f.y, vx: 6, vy: -18, r: 6, t: 0, dur: 1.8, c: 50 });
      if (p < 0.6) { g.fillStyle = `rgba(255,${120 + Math.random() * 80},30,${0.8 * (1 - p / 0.6)})`; g.beginPath(); g.arc(f.x + (Math.random() - 0.5) * 4, f.y - 2, 4 + Math.random() * 3, 0, TAU); g.fill(); }
      break;
    }
    case 'heal': {
      g.strokeStyle = `rgba(110,255,170,${1 - p})`; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, 10 + p * 20, 0, TAU); g.stroke();
      g.fillStyle = `rgba(110,255,170,${1 - p})`; g.fillRect(f.x - 1.5, f.y - 8 - p * 14, 3, 9); g.fillRect(f.x - 4.5, f.y - 5 - p * 14, 9, 3);
      break;
    }
    case 'ping': {
      g.strokeStyle = f.c; g.globalAlpha = 1 - p; g.lineWidth = 2;
      g.beginPath(); g.arc(f.x, f.y, 6 + p * 16, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(f.x - 5, f.y); g.lineTo(f.x + 5, f.y); g.moveTo(f.x, f.y - 5); g.lineTo(f.x, f.y + 5); g.stroke();
      g.globalAlpha = 1;
      break;
    }
  }
}

// ---------- Einheiten von oben ----------
const SKIN = '#e2b68c';
function soldier(g, x, y, col, dark, era, weapon, bob) {
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 1.5, y + 2, 4.5, 3, 0, 0, TAU); g.fill();
  // Waffe
  g.strokeStyle = weapon.c; g.lineWidth = weapon.w;
  g.beginPath(); g.moveTo(x + weapon.x0, y + 2.4 + bob); g.lineTo(x + weapon.len, y + 2.4 + bob); g.stroke();
  if (weapon.tip) { g.fillStyle = '#d8d8d8'; g.beginPath(); g.moveTo(x + weapon.len + 3, y + 2.4 + bob); g.lineTo(x + weapon.len - 1, y + 0.8 + bob); g.lineTo(x + weapon.len - 1, y + 4 + bob); g.fill(); }
  if (weapon.bow) { g.strokeStyle = '#6b4a2b'; g.lineWidth = 1.3; g.beginPath(); g.arc(x + 2, y + bob, 5, -1.1, 1.1); g.stroke(); }
  // Körper
  g.fillStyle = col; g.strokeStyle = dark; g.lineWidth = 1;
  g.beginPath(); g.ellipse(x, y + bob, 3.4, 4.2, 0, 0, TAU); g.fill(); g.stroke();
  if (weapon.shield) { g.fillStyle = dark; g.beginPath(); g.arc(x + 1, y - 4 + bob, 2.6, 0, TAU); g.fill(); }
  // Kopf / Helm
  g.fillStyle = era >= 3 ? '#4d5a3a' : era === 2 ? '#2b2b2b' : era === 1 ? '#9aa0a6' : SKIN;
  g.beginPath(); g.arc(x + 0.8, y + bob, 2.3, 0, TAU); g.fill();
}

const WEAPONS = {
  infanterie: [
    { c: '#8a6a40', w: 1.3, x0: -4, len: 11, tip: true, shield: true },
    { c: '#c9ccd0', w: 1.6, x0: 1, len: 7, shield: true },
    { c: '#3b2c20', w: 1.6, x0: -2, len: 9, tip: true },
    { c: '#222', w: 1.8, x0: -1, len: 8 },
    { c: '#111', w: 1.8, x0: -1, len: 8 },
  ],
  fernkampf: [
    { c: 'rgba(0,0,0,0)', w: 1, x0: 0, len: 0, bow: true },
    { c: '#5c4128', w: 2.4, x0: 0, len: 6 },
    { c: '#3b2c20', w: 1.6, x0: -2, len: 8 },
    { c: '#1b1b1b', w: 2.6, x0: -1, len: 9 },
    { c: '#4a5540', w: 3.4, x0: -4, len: 8 },
  ],
};
const SQUAD = { 5: [[6, 0], [0, -7], [0, 7], [-6, -3.5], [-6, 3.5]], 4: [[4, -4], [4, 4], [-4, -4], [-4, 4]], 3: [[5, 0], [-4, -6], [-4, 6]] };

function horse(g, x, y, col, dark, lance, bob) {
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 2, y + 3, 10, 5, 0, 0, TAU); g.fill();
  g.fillStyle = '#6b4a2b'; g.beginPath(); g.ellipse(x, y + bob, 9, 4.2, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(x + 9, y + bob, 3.6, 2.2, 0, 0, TAU); g.fill();
  g.strokeStyle = '#3a2716'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 9, y + bob); g.lineTo(x - 12, y + bob + (bob > 0 ? 2 : -2)); g.stroke();
  if (lance) { g.strokeStyle = '#8a6a40'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 4, y + 3); g.lineTo(x + 17, y + 3); g.stroke(); }
  else { g.strokeStyle = '#c9ccd0'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + 1, y + 3.5); g.lineTo(x + 8, y + 6); g.stroke(); }
  g.fillStyle = col; g.strokeStyle = dark; g.lineWidth = 1; g.beginPath(); g.arc(x, y + bob, 3.6, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = lance ? '#9aa0a6' : '#2b2b2b'; g.beginPath(); g.arc(x + 0.8, y + bob, 2.1, 0, TAU); g.fill();
}

function tank(g, col, dark, era, aim) {
  const L = era >= 4 ? 30 : 26, W = era >= 4 ? 19 : 17;
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-L / 2 + 3, -W / 2 + 4, L, W);
  g.fillStyle = '#2a2a28'; g.fillRect(-L / 2, -W / 2, L, 4.5); g.fillRect(-L / 2, W / 2 - 4.5, L, 4.5);
  g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = -L / 2 + 1; x < L / 2; x += 3) { g.fillRect(x, -W / 2, 1, 4.5); g.fillRect(x, W / 2 - 4.5, 1, 4.5); }
  g.fillStyle = col; g.strokeStyle = dark; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(-L / 2 + 2, -W / 2 + 4); g.lineTo(L / 2 - (era >= 4 ? 5 : 2), -W / 2 + 4); g.lineTo(L / 2, 0); g.lineTo(L / 2 - (era >= 4 ? 5 : 2), W / 2 - 4); g.lineTo(-L / 2 + 2, W / 2 - 4); g.closePath(); g.fill(); g.stroke();
  g.save(); g.rotate(aim);
  g.strokeStyle = '#222'; g.lineWidth = era >= 4 ? 3.2 : 2.6; g.beginPath(); g.moveTo(2, 0); g.lineTo(era >= 4 ? 22 : 18, 0); g.stroke();
  g.fillStyle = dark; g.beginPath();
  if (era >= 4) { g.moveTo(-7, -6); g.lineTo(5, -5); g.lineTo(8, 0); g.lineTo(5, 5); g.lineTo(-7, 6); g.closePath(); } else g.arc(0, 0, 6.5, 0, TAU);
  g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(-1, 0, 2.6, 0, TAU); g.fill();
  g.restore();
}

function gun(g, col, dark, era, aim, t) {
  if (era <= 1) {
    // Katapult / Trebuchet
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(-9, -7, 22, 18);
    g.fillStyle = '#8a6a40'; g.fillRect(-10, -8, 20, 4); g.fillRect(-10, 4, 20, 4);
    g.fillStyle = '#6b4f30'; g.fillRect(-6, -6, 4, 12);
    const swing = Math.max(0, 1 - (t % 3) * 3);
    g.strokeStyle = '#5e472b'; g.lineWidth = era ? 3 : 2.4;
    g.beginPath(); g.moveTo(-4, 0); g.lineTo(-4 + Math.cos(-swing * 2) * (era ? 22 : 16), Math.sin(-swing * 2) * 4); g.stroke();
    if (era) { g.fillStyle = '#555'; g.fillRect(-12, -3, 6, 6); }
    g.fillStyle = col; g.beginPath(); g.arc(-12, -10, 3, 0, TAU); g.arc(-12, 10, 3, 0, TAU); g.fill();
    return;
  }
  if (era === 2) {
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(2, 3, 13, 8, 0, 0, TAU); g.fill();
    g.save(); g.rotate(aim);
    g.strokeStyle = '#1e1e1e'; g.lineWidth = 5; g.beginPath(); g.moveTo(-6, 0); g.lineTo(15, 0); g.stroke();
    g.restore();
    g.fillStyle = '#6b4a2b'; g.fillRect(-4, -9, 7, 3); g.fillRect(-4, 6, 7, 3);
    g.fillStyle = col; g.beginPath(); g.arc(-12, -6, 3, 0, TAU); g.arc(-12, 6, 3, 0, TAU); g.fill();
    return;
  }
  if (era === 3) {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-10, -6, 24, 15);
    g.strokeStyle = '#3a3a36'; g.lineWidth = 2; g.beginPath(); g.moveTo(-4, 0); g.lineTo(-16, -7); g.moveTo(-4, 0); g.lineTo(-16, 7); g.stroke();
    g.fillStyle = col; g.strokeStyle = dark; g.fillRect(-6, -6, 12, 12); g.strokeRect(-6, -6, 12, 12);
    g.save(); g.rotate(aim); g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(22, 0); g.stroke(); g.restore();
    return;
  }
  // Raketenwerfer-LKW
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-12, -6, 30, 16);
  g.fillStyle = '#2a2a28'; g.fillRect(-13, -9, 28, 3); g.fillRect(-13, 6, 28, 3);
  g.fillStyle = col; g.strokeStyle = dark; g.lineWidth = 1;
  g.fillRect(-14, -7, 20, 14); g.strokeRect(-14, -7, 20, 14);
  g.fillStyle = dark; g.fillRect(7, -6, 8, 12);
  g.fillStyle = '#9db4c0'; g.fillRect(12, -4, 2, 8);
  g.fillStyle = '#4b4f50'; g.fillRect(-12, -5, 15, 10);
  g.fillStyle = '#222'; for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(-9 + i * 5, -2.5 + k * 5, 1.4, 0, TAU); g.fill(); }
}

function flak(g, col, dark, era, aim, t) {
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-10, -7, 24, 17);
  g.fillStyle = '#2a2a28'; g.fillRect(-12, -10, 24, 3); g.fillRect(-12, 7, 24, 3);
  g.fillStyle = col; g.strokeStyle = dark; g.lineWidth = 1; g.fillRect(-12, -8, 24, 16); g.strokeRect(-12, -8, 24, 16);
  g.save(); g.rotate(aim);
  if (era >= 4) {
    g.fillStyle = '#d9d9d9'; for (let i = 0; i < 4; i++) g.fillRect(-2, -6 + i * 3.2, 12, 2.2);
  } else { g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -2.5); g.lineTo(15, -2.5); g.moveTo(0, 2.5); g.lineTo(15, 2.5); g.stroke(); }
  g.fillStyle = dark; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill();
  g.restore();
  if (era >= 4) { g.save(); g.translate(-7, 0); g.rotate(t * 3); g.strokeStyle = '#ddd'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 4, -1, 1); g.stroke(); g.restore(); }
}

function plane(g, col, dark, era, t) {
  if (era >= 4) {
    g.fillStyle = col; g.strokeStyle = dark; g.lineWidth = 1;
    g.beginPath(); g.moveTo(17, 0); g.lineTo(2, -4); g.lineTo(-6, -15); g.lineTo(-10, -15); g.lineTo(-6, -3); g.lineTo(-12, -3); g.lineTo(-15, -8); g.lineTo(-17, -8); g.lineTo(-15, 0);
    g.lineTo(-17, 8); g.lineTo(-15, 8); g.lineTo(-12, 3); g.lineTo(-6, 3); g.lineTo(-10, 15); g.lineTo(-6, 15); g.lineTo(2, 4); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9fd3ef'; g.beginPath(); g.ellipse(8, 0, 4, 1.6, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,170,60,.85)'; g.beginPath(); g.arc(-17, 0, 2 + Math.random() * 1.5, 0, TAU); g.fill();
  } else {
    g.fillStyle = col; g.strokeStyle = dark; g.lineWidth = 1;
    g.beginPath(); g.ellipse(0, 0, 14, 3.4, 0, 0, TAU); g.fill(); g.stroke();
    g.fillRect(-1, -16, 7, 32); g.strokeRect(-1, -16, 7, 32);
    g.fillRect(-14, -6, 4, 12);
    g.fillStyle = '#9fd3ef'; g.beginPath(); g.ellipse(4, 0, 3, 1.6, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(40,40,40,.55)'; g.lineWidth = 1.5; const a = t * 40;
    g.beginPath(); g.moveTo(15, Math.cos(a) * 6); g.lineTo(15, -Math.cos(a) * 6); g.stroke();
  }
}

function drone(g, col, dark, t) {
  g.strokeStyle = '#2b2f31'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-8, -8); g.lineTo(8, 8); g.moveTo(8, -8); g.lineTo(-8, 8); g.stroke();
  g.fillStyle = col; g.strokeStyle = dark; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, 5, 3.6, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(4, 0, 1.2, 0, TAU); g.fill();
  for (const [x, y] of [[-8, -8], [8, 8], [8, -8], [-8, 8]]) {
    g.fillStyle = 'rgba(200,210,215,.35)'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(40,40,40,.6)'; g.lineWidth = 1; const a = t * 50 + x;
    g.beginPath(); g.moveTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke();
  }
}

export function drawUnit(g, e, col, dark, t) {
  const moving = e.moving, bobT = t * 12 + e.id;
  g.save(); g.translate(e.x, e.y); g.scale(1.35, 1.35);
  if (e.air) {
    const alt = e.cls === 'drohne' ? 14 : 22;
    g.save(); g.translate(alt * 0.6, alt); g.rotate(e.ang); g.globalAlpha = 0.22; g.fillStyle = '#000';
    g.beginPath(); g.ellipse(0, 0, e.cls === 'drohne' ? 9 : 15, e.cls === 'drohne' ? 9 : 12, 0, 0, TAU); g.fill(); g.restore();
    g.translate(0, Math.sin(t * 2 + e.id) * 1.5);
    g.rotate(e.ang);
    if (e.cls === 'drohne') drone(g, col, dark, t); else plane(g, col, dark, e.era, t);
    g.restore();
    return;
  }
  g.rotate(e.ang);
  const aim = (e.aim ?? e.ang) - e.ang;
  if (e.cls === 'infanterie' || e.cls === 'fernkampf') {
    const n = e.cls === 'infanterie' ? 5 : 4, pos = SQUAD[n], alive = Math.max(1, Math.ceil(n * e.hp / e.max));
    const w = WEAPONS[e.cls][e.era];
    for (let i = 0; i < alive; i++) {
      const [x, y] = pos[i];
      soldier(g, x, y, col, dark, e.era, w, moving ? Math.sin(bobT + i * 1.7) * 0.9 : 0);
    }
    if (e.cls === 'fernkampf' && e.era === 3) { g.strokeStyle = '#1b1b1b'; g.lineWidth = 1; g.beginPath(); g.moveTo(8, -3); g.lineTo(13, -5); g.moveTo(8, -3); g.lineTo(13, -1); g.stroke(); }
  } else if (e.cls === 'schnell') {
    if (e.era >= 3) tank(g, col, dark, e.era, aim);
    else {
      const alive = Math.max(1, Math.ceil(3 * e.hp / e.max));
      for (let i = 0; i < alive; i++) { const [x, y] = SQUAD[3][i]; horse(g, x * 1.4, y * 1.3, col, dark, e.era === 1, moving ? Math.sin(bobT * 1.4 + i) * 0.8 : 0); }
    }
  } else if (e.cls === 'artillerie') gun(g, col, dark, e.era, aim, t + e.id);
  else if (e.cls === 'flak') flak(g, col, dark, e.era, aim, t);
  g.restore();
}
