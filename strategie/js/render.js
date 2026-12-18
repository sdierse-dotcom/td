// Zeichnen der Strategiekarte
import * as H from './hex.js';
import { NATIONS, UNITS } from './data.js';
import { S, VIS, armyVisible, unitPower } from './state.js';
import { drawSymbol, rrect } from './symbols.js';

export const HS = 30;
const PAD = 24, TAU = Math.PI * 2;
export const cam = { x: 0, y: 0, z: 1 };
let base = null, fog = null, fogVis = null;
const disp = new Map(); // geglättete Armee-Positionen
let lastT = 0;

export const mapW = () => PAD * 2 + HS * H.SQ3 * (S.W + 0.5);
export const mapH = () => PAD * 2 + HS * 2 + HS * 1.5 * (S.H - 1);
export function pos(c, r) {
  const [x, y] = H.center(c, r, HS);
  return [x + PAD + HS * H.SQ3 / 2, y + PAD + HS];
}
export function screenToHex(sx, sy) {
  const wx = (sx - cam.x) / cam.z - PAD - HS * H.SQ3 / 2, wy = (sy - cam.y) / cam.z - PAD - HS;
  const [c, r] = H.fromPixel(wx, wy, HS);
  return c >= 0 && r >= 0 && c < S.W && r < S.H ? [c, r] : null;
}

function hexPath(cx, x, y, s = HS) {
  const p = H.corners(x, y, s);
  cx.beginPath(); cx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < 6; i++) cx.lineTo(p[i][0], p[i][1]);
  cx.closePath();
}
function hash(i, k) { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
function smooth(x, y) { // weiches Rauschen für Farbverläufe
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, h = (a, b) => hash(a * 57 + b * 131, 9);
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function mix(c1, c2, t) {
  const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const ch = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

const LAND = {
  ebene: ['#a7c26a', '#bccb78'], wald: ['#78a256', '#8aae5e'], huegel: ['#c2b07a', '#d0bf88'], berg: ['#a59e92', '#b6afa3'],
};

// ---------- statischer Untergrund ----------
export function buildBase() {
  const k = 2, W = S.W, Hh = S.H;
  base = document.createElement('canvas');
  base.width = Math.ceil(mapW() * k); base.height = Math.ceil(mapH() * k);
  const cx = base.getContext('2d');
  cx.scale(k, k);
  cx.fillStyle = '#12181c'; cx.fillRect(0, 0, mapW(), mapH());

  // Wassertiefe: Abstand zur Küste
  const depth = new Int16Array(W * Hh).fill(-1), q = [];
  S.tiles.forEach((t, i) => { if (t.t !== 'wasser') { depth[i] = 0; q.push(i); } });
  for (let h = 0; h < q.length; h++) {
    const i = q[h], c = i % W, r = (i - c) / W;
    for (const [nc, nr] of H.neighbors(c, r, W, Hh)) { const ni = nr * W + nc; if (depth[ni] < 0) { depth[ni] = depth[i] + 1; q.push(ni); } }
  }
  const WATER = ['#5fb0c9', '#4694b3', '#337a9a', '#2a6584'];

  for (let r = 0; r < Hh; r++) for (let c = 0; c < W; c++) {
    const i = r * W + c, t = S.tiles[i].t, [x, y] = pos(c, r);
    hexPath(cx, x, y, HS + 0.7);
    if (t === 'wasser') cx.fillStyle = WATER[Math.min(3, Math.max(0, depth[i] - 1))];
    else { const [a, b] = LAND[t]; cx.fillStyle = mix(a, b, smooth(x / 90, y / 90) * 0.9 + hash(i, 1) * 0.1); }
    cx.fill();
  }
  // Licht und Kanten je Feld
  for (let r = 0; r < Hh; r++) for (let c = 0; c < W; c++) {
    const i = r * W + c, t = S.tiles[i].t, [x, y] = pos(c, r);
    if (t === 'wasser') continue;
    const gr = cx.createRadialGradient(x - 8, y - 10, 2, x, y, HS * 1.05);
    gr.addColorStop(0, 'rgba(255,255,230,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.08)');
    hexPath(cx, x, y, HS); cx.fillStyle = gr; cx.fill();
    cx.strokeStyle = 'rgba(40,50,20,.10)'; cx.lineWidth = 1; cx.stroke();
  }
  // Wellen
  for (let i = 0; i < S.tiles.length; i++) {
    if (S.tiles[i].t !== 'wasser') continue;
    const c = i % W, r = (i - c) / W, [x, y] = pos(c, r);
    cx.strokeStyle = `rgba(255,255,255,${depth[i] <= 1 ? 0.22 : 0.1})`; cx.lineWidth = 1.2;
    for (let w = 0; w < 2; w++) {
      const wx = x - 12 + hash(i, w + 2) * 14, wy = y - 9 + w * 13 + hash(i, w + 4) * 4;
      cx.beginPath(); cx.moveTo(wx, wy); cx.quadraticCurveTo(wx + 4, wy - 3, wx + 8, wy); cx.quadraticCurveTo(wx + 12, wy + 3, wx + 16, wy); cx.stroke();
    }
  }
  // Küsten: Sand und Gischt
  for (let r = 0; r < Hh; r++) for (let c = 0; c < W; c++) {
    if (S.tiles[r * W + c].t === 'wasser') continue;
    const [x, y] = pos(c, r), inner = H.corners(x, y, HS - 2.5), outer = H.corners(x, y, HS + 3);
    H.DIRS[r & 1].forEach(([dc, dr], d) => {
      const nc = c + dc, nr = r + dr;
      if (!(nc < 0 || nr < 0 || nc >= W || nr >= Hh || S.tiles[nr * W + nc].t === 'wasser')) return;
      const [a, b] = H.EDGE[d];
      cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 2; cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(outer[a][0], outer[a][1]); cx.lineTo(outer[b][0], outer[b][1]); cx.stroke();
      cx.strokeStyle = '#e6d49a'; cx.lineWidth = 5;
      cx.beginPath(); cx.moveTo(inner[a][0], inner[a][1]); cx.lineTo(inner[b][0], inner[b][1]); cx.stroke();
    });
  }
  // Gelände-Details, reihenweise für Überlappung
  for (let r = 0; r < Hh; r++) for (let c = 0; c < W; c++) {
    const i = r * W + c, t = S.tiles[i].t, [x, y] = pos(c, r);
    if (t === 'wald') forest(cx, x, y, i);
    else if (t === 'huegel') hills(cx, x, y, i);
    else if (t === 'berg') mountains(cx, x, y, i);
    else if (t === 'ebene') plains(cx, x, y, i);
  }
  // Kartenrand weich ausblenden
  const fade = 46, MW = mapW(), MH = mapH();
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, fade, 0, 0, 0, fade, MH], [MW, 0, MW - fade, 0, MW - fade, 0, fade, MH], [0, 0, 0, fade, 0, 0, MW, fade], [0, MH, 0, MH - fade, 0, MH - fade, MW, fade]]) {
    const gr = cx.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(18,24,28,1)'); gr.addColorStop(1, 'rgba(18,24,28,0)');
    cx.fillStyle = gr; cx.fillRect(rx, ry, rw, rh);
  }
  // Papierkorn
  for (let n = 0; n < 5000; n++) {
    cx.fillStyle = n % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.035)';
    cx.fillRect(hash(n, 31) * mapW(), hash(n, 37) * mapH(), 1.2, 1.2);
  }
}

function plains(cx, x, y, i) {
  cx.strokeStyle = 'rgba(70,100,35,.35)'; cx.lineWidth = 1;
  for (let k = 0; k < 5; k++) {
    const gx = x + (hash(i, k + 20) - 0.5) * 34, gy = y + (hash(i, k + 30) - 0.5) * 30;
    cx.beginPath(); cx.moveTo(gx, gy); cx.lineTo(gx - 2, gy - 4); cx.moveTo(gx, gy); cx.lineTo(gx + 0.5, gy - 5); cx.moveTo(gx, gy); cx.lineTo(gx + 2.5, gy - 3.5); cx.stroke();
  }
  if (hash(i, 50) < 0.35) {
    const bx = x + (hash(i, 51) - 0.5) * 24, by = y + (hash(i, 52) - 0.5) * 20;
    cx.fillStyle = 'rgba(30,50,20,.25)'; cx.beginPath(); cx.ellipse(bx + 2, by + 3, 6, 3, 0, 0, TAU); cx.fill();
    cx.fillStyle = '#6f9a4a'; cx.beginPath(); cx.arc(bx, by, 4, 0, TAU); cx.arc(bx + 4, by + 1, 3, 0, TAU); cx.fill();
  }
  if (hash(i, 60) < 0.3) for (let k = 0; k < 4; k++) {
    cx.fillStyle = ['#f4e36b', '#fff', '#e98fb0'][k % 3];
    cx.beginPath(); cx.arc(x + (hash(i, 61 + k) - 0.5) * 30, y + (hash(i, 71 + k) - 0.5) * 26, 1.1, 0, TAU); cx.fill();
  }
}

function forest(cx, x, y, i) {
  const trees = [];
  for (let k = 0; k < 8; k++) {
    const a = hash(i, k + 5) * TAU, d = Math.sqrt(hash(i, k + 9)) * HS * 0.72;
    trees.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, 5 + hash(i, k + 13) * 3.5, hash(i, k + 17) < 0.45]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  for (const [tx, ty, s] of trees) { cx.fillStyle = 'rgba(20,40,15,.3)'; cx.beginPath(); cx.ellipse(tx + s * 0.6, ty + s * 0.8, s * 1.05, s * 0.55, 0, 0, TAU); cx.fill(); }
  for (const [tx, ty, s, pine] of trees) {
    if (pine) {
      cx.fillStyle = '#2f5b31'; cx.beginPath(); cx.moveTo(tx, ty - s * 1.8); cx.lineTo(tx + s, ty + s * 0.5); cx.lineTo(tx - s, ty + s * 0.5); cx.fill();
      cx.fillStyle = '#3e7440'; cx.beginPath(); cx.moveTo(tx, ty - s * 1.8); cx.lineTo(tx - s, ty + s * 0.5); cx.lineTo(tx - s * 0.1, ty + s * 0.5); cx.fill();
    } else {
      const gr = cx.createRadialGradient(tx - s * 0.4, ty - s * 0.5, s * 0.1, tx, ty, s * 1.1);
      gr.addColorStop(0, '#7db35a'); gr.addColorStop(1, '#3d6e35');
      cx.fillStyle = gr; cx.beginPath(); cx.arc(tx, ty - s * 0.3, s, 0, TAU); cx.fill();
    }
  }
}

function hills(cx, x, y, i) {
  for (let k = 0; k < 3; k++) {
    const hx = x + (k - 1) * 13 + (hash(i, k) - 0.5) * 5, hy = y + 6 - (k === 1 ? 8 : 0) + (hash(i, k + 3) - 0.5) * 4, w = 11 + hash(i, k + 6) * 4;
    cx.fillStyle = 'rgba(70,55,25,.25)'; cx.beginPath(); cx.ellipse(hx + 4, hy + 2, w, w * 0.45, 0, 0, TAU); cx.fill();
    const gr = cx.createLinearGradient(hx - w, hy - w * 0.6, hx + w, hy + w * 0.3);
    gr.addColorStop(0, '#e0cf98'); gr.addColorStop(0.55, '#bfa66c'); gr.addColorStop(1, '#94804f');
    cx.fillStyle = gr; cx.beginPath(); cx.ellipse(hx, hy, w, w * 0.62, 0, Math.PI, 0); cx.lineTo(hx + w, hy); cx.closePath(); cx.fill();
    cx.strokeStyle = 'rgba(80,90,30,.35)'; cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(hx - 3, hy - w * 0.3); cx.lineTo(hx - 4, hy - w * 0.3 - 3); cx.stroke();
  }
}

function mountains(cx, x, y, i) {
  const peaks = [[-11, 9, 18], [10, 10, 16], [0, 4, 24]].map(([dx, dy, h], k) => [x + dx + (hash(i, k) - 0.5) * 4, y + dy, h * (0.85 + hash(i, k + 4) * 0.3)]);
  peaks.sort((a, b) => a[1] - b[1]);
  for (const [mx, my, h] of peaks) {
    const w = h * 0.75;
    cx.fillStyle = 'rgba(40,35,30,.3)'; cx.beginPath(); cx.ellipse(mx + 5, my + 1, w * 1.1, 4, 0, 0, TAU); cx.fill();
    cx.fillStyle = '#8f887c'; cx.beginPath(); cx.moveTo(mx - w, my); cx.lineTo(mx, my - h); cx.lineTo(mx + w, my); cx.fill();
    cx.fillStyle = '#6d675d'; cx.beginPath(); cx.moveTo(mx, my - h); cx.lineTo(mx + w, my); cx.lineTo(mx + w * 0.15, my); cx.fill();
    cx.fillStyle = '#f5f5f1'; cx.beginPath(); cx.moveTo(mx - w * 0.33, my - h * 0.66); cx.lineTo(mx, my - h); cx.lineTo(mx + w * 0.33, my - h * 0.66); cx.lineTo(mx + w * 0.12, my - h * 0.6); cx.lineTo(mx - w * 0.08, my - h * 0.7); cx.closePath(); cx.fill();
    cx.fillStyle = '#d5d6d6'; cx.beginPath(); cx.moveTo(mx, my - h); cx.lineTo(mx + w * 0.33, my - h * 0.66); cx.lineTo(mx + w * 0.12, my - h * 0.6); cx.fill();
  }
}

// ---------- Nebel: weich durch Hochskalieren eines kleinen Bildes ----------
function buildFog() {
  const f = 0.22;
  fog = document.createElement('canvas');
  fog.width = Math.ceil(mapW() * f); fog.height = Math.ceil(mapH() * f);
  const cx = fog.getContext('2d');
  cx.scale(f, f);
  cx.fillStyle = '#12181c'; cx.fillRect(0, 0, mapW(), mapH());
  for (let i = 0; i < S.tiles.length; i++) {
    const c = i % S.W, r = (i - c) / S.W, [x, y] = pos(c, r);
    if (!S.tiles[i].seen) continue;
    cx.globalCompositeOperation = 'destination-out';
    hexPath(cx, x, y, HS + 1); cx.fillStyle = VIS[i] ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,.5)'; cx.fill();
  }
  cx.globalCompositeOperation = 'source-over';
  fogVis = VIS;
}

export function fitCamera(cw, ch, focus) {
  cam.z = Math.max(0.55, Math.min(1.4, Math.min(cw / mapW(), ch / mapH()) * 1.9));
  if (focus) { const [x, y] = pos(focus.col, focus.row); cam.x = cw / 2 - x * cam.z; cam.y = ch / 2 - y * cam.z; }
  clampCam(cw, ch);
}
export function clampCam(cw, ch) {
  const w = mapW() * cam.z, h = mapH() * cam.z, m = 120;
  cam.x = w < cw ? (cw - w) / 2 : Math.min(m, Math.max(cw - w - m, cam.x));
  cam.y = h < ch ? (ch - h) / 2 : Math.min(m, Math.max(ch - h - m, cam.y));
}

// ---------- Städte ----------
const SPOTS = [[0, -2], [-12, 4], [11, 5], [-6, -12], [8, -11], [-15, -5], [15, -4], [1, 9], [-9, 12], [10, 13]];
function box(cx, x, y, w, d, h, roof, wall, side) {
  cx.fillStyle = 'rgba(0,0,0,.28)'; cx.fillRect(x - w / 2 + 3, y - d / 2 + 3, w, d);
  cx.fillStyle = wall; cx.fillRect(x - w / 2, y + d / 2 - h, w, h);
  cx.fillStyle = side; cx.fillRect(x + w / 2 - 2, y + d / 2 - h, 2, h);
  cx.fillStyle = roof; cx.fillRect(x - w / 2, y - d / 2 - h, w, d);
}
function hut(cx, x, y, col, dark) {
  cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(x + 2, y + 3, 6, 3, 0, 0, TAU); cx.fill();
  cx.fillStyle = '#c9a979'; cx.fillRect(x - 4.5, y - 3, 9, 6);
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - 6, y - 2); cx.lineTo(x, y - 8); cx.lineTo(x + 6, y - 2); cx.fill();
  cx.fillStyle = dark; cx.beginPath(); cx.moveTo(x, y - 8); cx.lineTo(x + 6, y - 2); cx.lineTo(x + 2, y - 2); cx.fill();
}
function drawCity(cx, city, t) {
  const [x, y] = pos(city.col, city.row), n = NATIONS[city.owner], era = S.nations[city.owner].era;
  const count = Math.min(SPOTS.length, 3 + Math.floor(city.pop / 1.5));
  const spots = SPOTS.slice(0, count).map(([dx, dy], k) => [x + dx, y + dy, k]).sort((a, b) => a[1] - b[1]);
  // Grundfläche
  cx.fillStyle = era >= 2 ? 'rgba(90,90,85,.35)' : 'rgba(140,110,70,.3)';
  cx.beginPath(); cx.ellipse(x, y + 1, 21, 17, 0, 0, TAU); cx.fill();
  if (city.b.includes('palisade') && !city.b.includes('burg')) {
    cx.strokeStyle = '#7a5a35'; cx.lineWidth = 2.5; cx.setLineDash([2.5, 1.5]);
    cx.beginPath(); cx.ellipse(x, y + 1, 23, 19, 0, 0, TAU); cx.stroke(); cx.setLineDash([]);
  }
  if (city.b.includes('burg')) {
    cx.strokeStyle = '#8c857a'; cx.lineWidth = 3.5; cx.beginPath(); cx.ellipse(x, y + 1, 24, 20, 0, 0, TAU); cx.stroke();
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6; cx.fillStyle = '#9d968a'; cx.beginPath(); cx.arc(x + Math.cos(a) * 24, y + 1 + Math.sin(a) * 20, 3.2, 0, TAU); cx.fill(); }
  }
  for (const [bx, by, k] of spots) {
    const v = hash(city.id * 13 + k, 3);
    if (era === 0) hut(cx, bx, by, n.color, n.dark);
    else if (era === 1) box(cx, bx, by, 9, 6, 5 + v * 3, n.color, '#d8cdb8', '#a99f8a');
    else if (era === 2) box(cx, bx, by, 9, 7, 6 + v * 4, n.color, '#a65f46', '#7d4433');
    else box(cx, bx, by, 8 + v * 3, 7, 7 + v * (era === 4 ? 16 : 9) + (k === 0 ? 6 : 0), k % 3 ? '#9fb0ba' : n.color, k % 2 ? '#c9d6dd' : '#8f9ea7', '#6b7880');
    if (era >= 3) { cx.fillStyle = 'rgba(220,240,255,.7)'; for (let w = 0; w < 3; w++) cx.fillRect(bx - 3 + w * 2.5, by + 1.5, 1.2, 1.2); }
  }
  if (era === 1 && city.capital) box(cx, x, y - 4, 7, 7, 14, n.dark, '#cfc6b5', '#a99f8a');
  // Schornstein mit Rauch
  if (city.b.includes('fabrik')) {
    const fx = x + 16, fy = y - 2;
    cx.fillStyle = '#5b3b2e'; cx.fillRect(fx - 2, fy - 14, 4, 14);
    for (let k = 0; k < 3; k++) {
      const p = ((t * 0.5 + k / 3) % 1);
      cx.fillStyle = `rgba(110,110,110,${0.45 * (1 - p)})`; cx.beginPath(); cx.arc(fx + p * 8, fy - 16 - p * 14, 2.5 + p * 4, 0, TAU); cx.fill();
    }
  }
  // Flagge der Hauptstadt
  if (city.capital) {
    const fx = x - 18, fy = y - 12;
    cx.strokeStyle = '#3a3a3a'; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(fx, fy + 12); cx.lineTo(fx, fy - 10); cx.stroke();
    cx.fillStyle = n.color; cx.beginPath(); cx.moveTo(fx, fy - 10);
    for (let k = 0; k <= 10; k++) cx.lineTo(fx + k, fy - 10 + Math.sin(t * 5 + k * 0.6) * 1.2);
    for (let k = 10; k >= 0; k--) cx.lineTo(fx + k, fy - 4 + Math.sin(t * 5 + k * 0.6) * 1.2);
    cx.fill();
  }
}

// ---------- Hauptzeichnung ----------
export function draw(cx, cw, ch, ui) {
  if (!base) buildBase();
  if (!fog || fogVis !== VIS) buildFog();
  const t = performance.now() / 1000, dt = Math.min(0.1, t - lastT); lastT = t;
  cx.fillStyle = '#12181c'; cx.fillRect(0, 0, cw, ch);
  cx.save();
  cx.translate(cam.x, cam.y); cx.scale(cam.z, cam.z);
  cx.drawImage(base, 0, 0, mapW(), mapH());

  // Felder rund um Städte
  for (const city of S.cities) {
    for (const [c, r] of H.neighbors(city.col, city.row, S.W, S.H)) {
      const tl = S.tiles[r * S.W + c];
      if (tl.t !== 'ebene' || tl.owner !== city.owner || !tl.seen) continue;
      const [x, y] = pos(c, r);
      cx.save(); hexPath(cx, x, y, HS - 6); cx.clip();
      cx.fillStyle = hash(c * 7 + r, 5) < 0.5 ? 'rgba(220,190,90,.35)' : 'rgba(150,170,70,.35)'; cx.fillRect(x - HS, y - HS, HS * 2, HS * 2);
      cx.strokeStyle = 'rgba(120,90,40,.25)'; cx.lineWidth = 1.5;
      const ang = hash(c, r) < 0.5;
      for (let k = -HS; k < HS; k += 5) { cx.beginPath(); if (ang) { cx.moveTo(x + k, y - HS); cx.lineTo(x + k + 12, y + HS); } else { cx.moveTo(x - HS, y + k); cx.lineTo(x + HS, y + k + 8); } cx.stroke(); }
      cx.restore();
    }
  }
  // Gebiete
  for (let r = 0; r < S.H; r++) for (let c = 0; c < S.W; c++) {
    const tl = S.tiles[r * S.W + c];
    if (!tl.owner || !tl.seen) continue;
    const [x, y] = pos(c, r), col = NATIONS[tl.owner].color;
    hexPath(cx, x, y); cx.fillStyle = col + '24'; cx.fill();
    const p = H.corners(x, y, HS - 3);
    H.DIRS[r & 1].forEach(([dc, dr], d) => {
      const nc = c + dc, nr = r + dr;
      const o = nc < 0 || nr < 0 || nc >= S.W || nr >= S.H ? null : S.tiles[nr * S.W + nc].owner;
      if (o === tl.owner) return;
      const [a, b] = H.EDGE[d];
      cx.lineCap = 'round';
      cx.strokeStyle = col + '55'; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(p[a][0], p[a][1]); cx.lineTo(p[b][0], p[b][1]); cx.stroke();
      cx.strokeStyle = col; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(p[a][0], p[a][1]); cx.lineTo(p[b][0], p[b][1]); cx.stroke();
    });
  }
  // Rohstoffe
  for (let i = 0; i < S.tiles.length; i++) {
    const tl = S.tiles[i];
    if (!tl.res || !tl.seen) continue;
    const c = i % S.W, r = (i - c) / S.W, [x, y] = pos(c, r), rx = x + 12, ry = y - 13;
    if (tl.res === 'oel') {
      cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(rx + 2, ry + 9, 7, 2.5, 0, 0, TAU); cx.fill();
      cx.strokeStyle = '#2b2b2b'; cx.lineWidth = 1.5;
      cx.beginPath(); cx.moveTo(rx - 5, ry + 8); cx.lineTo(rx, ry - 6); cx.lineTo(rx + 5, ry + 8); cx.moveTo(rx - 3, ry + 3); cx.lineTo(rx + 3, ry + 3); cx.stroke();
      const nod = Math.sin(t * 2 + i) * 0.35;
      cx.save(); cx.translate(rx, ry - 6); cx.rotate(nod); cx.fillStyle = '#c23b2a'; cx.fillRect(-7, -1.5, 14, 3); cx.restore();
      cx.fillStyle = '#16120e'; cx.beginPath(); cx.arc(rx - 7, ry + 6, 2.5, 0, TAU); cx.fill();
    } else {
      cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(rx + 2, ry + 7, 7, 2.5, 0, 0, TAU); cx.fill();
      cx.fillStyle = '#f4d23c'; cx.beginPath(); cx.arc(rx, ry, 7, 0, TAU); cx.fill();
      cx.fillStyle = '#1c1c10';
      for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * TAU / 3; cx.beginPath(); cx.moveTo(rx, ry); cx.arc(rx, ry, 5.8, a - 0.5, a + 0.5); cx.closePath(); cx.fill(); }
      cx.fillStyle = '#f4d23c'; cx.beginPath(); cx.arc(rx, ry, 1.8, 0, TAU); cx.fill();
      cx.fillStyle = '#1c1c10'; cx.beginPath(); cx.arc(rx, ry, 1.1, 0, TAU); cx.fill();
    }
  }
  // Städte
  for (const city of S.cities) if (S.tiles[city.row * S.W + city.col].seen) drawCity(cx, city, t);

  // Nebel
  cx.imageSmoothingEnabled = true;
  cx.drawImage(fog, 0, 0, mapW(), mapH());

  // Reichweite und Weg
  if (ui.reach) {
    for (const i of ui.reach) {
      const c = i % S.W, r = (i - c) / S.W, [x, y] = pos(c, r);
      hexPath(cx, x, y, HS - 4);
      const foe = ui.reachFoe && ui.reachFoe.has(i);
      cx.fillStyle = foe ? 'rgba(255,70,50,.22)' : 'rgba(255,255,255,.13)'; cx.fill();
      cx.strokeStyle = foe ? 'rgba(255,70,50,.85)' : 'rgba(255,255,255,.35)'; cx.lineWidth = foe ? 2 : 1; cx.stroke();
    }
  }
  if (ui.path && ui.path.length) {
    const pts = [pos(ui.pathFrom[0], ui.pathFrom[1]), ...ui.path.map(([c, r]) => pos(c, r))];
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = 6; cx.beginPath(); pts.forEach(([x, y], k) => (k ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.stroke();
    cx.strokeStyle = '#fff'; cx.lineWidth = 3; cx.setLineDash([2, 8]); cx.lineDashOffset = -t * 20;
    cx.beginPath(); pts.forEach(([x, y], k) => (k ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.stroke(); cx.setLineDash([]);
    const [lx, ly] = pts[pts.length - 1];
    cx.strokeStyle = '#fff'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(lx, ly, 7, 0, TAU); cx.stroke();
  }
  if (ui.hover) { const [x, y] = pos(ui.hover[0], ui.hover[1]); hexPath(cx, x, y, HS - 1.5); cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 2; cx.stroke(); }
  if (ui.selHex) {
    const [x, y] = pos(ui.selHex[0], ui.selHex[1]);
    hexPath(cx, x, y, HS - 1.5); cx.strokeStyle = `rgba(255,255,255,${0.75 + Math.sin(t * 5) * 0.25})`; cx.lineWidth = 3.5; cx.stroke();
  }

  // Armeen
  const seen = new Set();
  for (const a of S.armies) {
    if (!armyVisible(a)) continue;
    seen.add(a.id);
    const [tx0, ty0] = pos(a.col, a.row), inCity = S.cities.some(c => c.col === a.col && c.row === a.row);
    const tx = tx0 + (inCity ? 17 : 0), ty = ty0 + (inCity ? -16 : -3);
    let d = disp.get(a.id);
    if (!d) { d = { x: tx, y: ty }; disp.set(a.id, d); }
    const dist = Math.hypot(tx - d.x, ty - d.y);
    if (dist > HS * 12) { d.x = tx; d.y = ty; }
    const k = Math.min(1, dt * 7); d.x += (tx - d.x) * k; d.y += (ty - d.y) * k;
    const moving = dist > 1.5, ax = d.x, ay = d.y - (moving ? Math.abs(Math.sin(t * 14)) * 2.5 : 0);
    let top = a.units[0];
    for (const u of a.units) if (unitPower(u) > unitPower(top)) top = u;
    const done = a.owner === S.player && a.moves <= 0;
    const nat = NATIONS[a.owner];
    // Sockel
    cx.fillStyle = 'rgba(0,0,0,.32)'; cx.beginPath(); cx.ellipse(d.x + 2, d.y + 13, 16, 5, 0, 0, TAU); cx.fill();
    cx.fillStyle = nat.dark; cx.beginPath(); cx.ellipse(ax, ay + 11, 14, 4.5, 0, 0, TAU); cx.fill();
    cx.fillStyle = '#20282e'; cx.fillRect(ax - 1.5, ay + 4, 3, 7);
    cx.globalAlpha = done ? 0.72 : 1;
    drawSymbol(cx, top.cls, top.era, ax, ay - 2, 32, 21, nat.color);
    cx.globalAlpha = 1;
    // Glanz
    cx.fillStyle = 'rgba(255,255,255,.18)'; cx.fillRect(ax - 14, ay - 11, 28, 4);
    // Anzahl
    cx.fillStyle = '#10161a'; cx.beginPath(); cx.arc(ax + 16, ay + 7, 7.5, 0, TAU); cx.fill();
    cx.strokeStyle = nat.color; cx.lineWidth = 1.5; cx.stroke();
    cx.fillStyle = '#fff'; cx.font = '600 11px "Pixelify Sans", system-ui, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(String(a.units.length), ax + 16, ay + 7.5);
    const hp = a.units.reduce((s, u) => s + u.hp, 0) / a.units.length;
    if (hp < 0.99) {
      cx.fillStyle = 'rgba(0,0,0,.55)'; cx.fillRect(ax - 15, ay - 18, 30, 4);
      cx.fillStyle = hp > 0.6 ? '#49d68a' : hp > 0.3 ? '#ffc23d' : '#ff5a4a'; cx.fillRect(ax - 15, ay - 18, 30 * hp, 4);
    }
    if (a.general) { cx.fillStyle = '#ffd34d'; star(cx, ax - 16, ay - 11, 6.5); cx.strokeStyle = '#3a2c00'; cx.lineWidth = 1; cx.stroke(); }
    if (a.owner === S.player && a.path && a.path.length) {
      cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(ax + 13, ay - 14); cx.lineTo(ax + 19, ay - 11); cx.lineTo(ax + 13, ay - 8); cx.fill();
    }
    if (a.owner === S.player && a.moves > 0 && !(a.path && a.path.length)) {
      cx.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 4 + a.id) * 0.4})`; cx.beginPath(); cx.arc(ax + 16, ay - 12, 2.5, 0, TAU); cx.fill();
    }
  }
  for (const id of disp.keys()) if (!seen.has(id)) disp.delete(id);

  // Stadtnamen
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const city of S.cities) {
    if (!S.tiles[city.row * S.W + city.col].seen) continue;
    const [x, y] = pos(city.col, city.row), nat = NATIONS[city.owner];
    cx.font = '600 12px "Pixelify Sans", system-ui, sans-serif';
    const label = city.name, w = cx.measureText(label).width + 28;
    cx.fillStyle = 'rgba(0,0,0,.35)'; rrect(cx, x - w / 2 + 1, y + 15, w, 17, 8.5); cx.fill();
    rrect(cx, x - w / 2, y + 13, w, 17, 8.5);
    cx.fillStyle = 'rgba(16,22,26,.9)'; cx.fill();
    cx.strokeStyle = nat.color; cx.lineWidth = 1.2; cx.stroke();
    cx.fillStyle = nat.color; cx.beginPath(); cx.arc(x - w / 2 + 9, y + 21.5, 6.5, 0, TAU); cx.fill();
    cx.fillStyle = city.owner === 'chn' ? '#1d1600' : '#fff'; cx.font = '600 10px "Pixelify Sans", system-ui, sans-serif'; cx.fillText(String(city.pop), x - w / 2 + 9, y + 22);
    cx.fillStyle = '#fff'; cx.font = '600 12px "Pixelify Sans", system-ui, sans-serif'; cx.fillText(label, x + 7, y + 22);
    if (city.capital && city.orig === city.owner) { cx.fillStyle = '#ffd34d'; star(cx, x + w / 2 - 1, y + 13, 5); }
  }
  cx.restore();
}

function star(cx, x, y, r) {
  cx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  cx.closePath(); cx.fill();
}

export function resetBase() { base = null; fog = null; disp.clear(); radarBase = null; }
export { UNITS };

// ---------- Radar (Minikarte) ----------
let radarBase = null;
const RCOL = { ebene: '#7f9c4e', wald: '#4d7a3a', huegel: '#9c8a56', berg: '#8a857c', wasser: '#24506a' };
export function radarToWorld(x, y, w, h) {
  const s = Math.min(w / mapW(), h / mapH()), ox = (w - mapW() * s) / 2, oy = (h - mapH() * s) / 2;
  return [(x - ox) / s, (y - oy) / s];
}
export function drawRadar(cx, w, h, cw, ch) {
  const s = Math.min(w / mapW(), h / mapH()), ox = (w - mapW() * s) / 2, oy = (h - mapH() * s) / 2;
  if (!radarBase || radarBase.w !== w) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#06100b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < S.tiles.length; i++) {
      const col = i % S.W, row = (i - col) / S.W, [x, y] = pos(col, row);
      g.fillStyle = RCOL[S.tiles[i].t];
      hexPath(g, ox + x * s, oy + y * s, HS * s + 0.6); g.fill();
    }
    radarBase = { c, w };
  }
  cx.drawImage(radarBase.c, 0, 0);
  for (let i = 0; i < S.tiles.length; i++) {
    const tl = S.tiles[i], col = i % S.W, row = (i - col) / S.W, [x, y] = pos(col, row);
    const px = ox + x * s, py = oy + y * s;
    if (!tl.seen) { cx.fillStyle = '#06100b'; hexPath(cx, px, py, HS * s + 0.8); cx.fill(); continue; }
    if (tl.owner) { cx.fillStyle = NATIONS[tl.owner].color + '88'; hexPath(cx, px, py, HS * s); cx.fill(); }
    if (!VIS[i]) { cx.fillStyle = 'rgba(6,16,11,.45)'; hexPath(cx, px, py, HS * s + 0.8); cx.fill(); }
  }
  for (const city of S.cities) {
    if (!S.tiles[city.row * S.W + city.col].seen) continue;
    const [x, y] = pos(city.col, city.row);
    cx.fillStyle = '#fff'; cx.fillRect(ox + x * s - 3, oy + y * s - 3, 6, 6);
    cx.fillStyle = NATIONS[city.owner].color; cx.fillRect(ox + x * s - 2, oy + y * s - 2, 4, 4);
  }
  const blink = Math.sin(performance.now() / 180) > -0.3;
  for (const a of S.armies) {
    if (!armyVisible(a)) continue;
    const [x, y] = pos(a.col, a.row);
    if (a.owner !== S.player && !blink) continue;
    cx.fillStyle = NATIONS[a.owner].color; cx.beginPath(); cx.arc(ox + x * s, oy + y * s, 2.6, 0, TAU); cx.fill();
    cx.strokeStyle = '#000'; cx.lineWidth = 0.8; cx.stroke();
  }
  // Sichtfenster
  const vx = ox + (-cam.x / cam.z) * s, vy = oy + (-cam.y / cam.z) * s, vw = cw / cam.z * s, vh = ch / cam.z * s;
  cx.strokeStyle = '#e8f6ec'; cx.lineWidth = 1.5; cx.strokeRect(vx, vy, vw, vh);
  // Scanlinien
  cx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 3) cx.fillRect(0, y, w, 1);
}
export function resetRadar() { radarBase = null; }
