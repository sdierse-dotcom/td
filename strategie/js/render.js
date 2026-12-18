// Zeichnen der Strategiekarte
import * as H from './hex.js';
import { NATIONS, UNITS } from './data.js';
import { S, VIS, armyVisible, unitPower } from './state.js';
import { drawSymbol, rrect } from './symbols.js';

export const HS = 30;
const PAD = 24;
export const cam = { x: 0, y: 0, z: 1 };
let base = null;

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

const COL = { ebene: '#a9c46f', wald: '#6f9a52', huegel: '#c4b27a', berg: '#a19b90', wasser: '#3f7fa0' };

function hexPath(cx, x, y, s = HS) {
  const p = H.corners(x, y, s);
  cx.beginPath(); cx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < 6; i++) cx.lineTo(p[i][0], p[i][1]);
  cx.closePath();
}

function hash(i, k) { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }

export function buildBase() {
  const k = 2;
  base = document.createElement('canvas');
  base.width = Math.ceil(mapW() * k); base.height = Math.ceil(mapH() * k);
  const cx = base.getContext('2d');
  cx.scale(k, k);
  cx.fillStyle = '#12181c'; cx.fillRect(0, 0, mapW(), mapH());
  for (let r = 0; r < S.H; r++) for (let c = 0; c < S.W; c++) {
    const i = r * S.W + c, t = S.tiles[i].t, [x, y] = pos(c, r);
    hexPath(cx, x, y, HS + 0.6);
    const v = (hash(i, 1) - 0.5) * 14;
    cx.fillStyle = shade(COL[t], v); cx.fill();
    if (t === 'wasser') {
      cx.strokeStyle = 'rgba(255,255,255,.13)'; cx.lineWidth = 1.2;
      for (let w = 0; w < 2; w++) {
        const wx = x - 10 + hash(i, w + 2) * 12, wy = y - 8 + w * 12;
        cx.beginPath(); cx.moveTo(wx, wy); cx.quadraticCurveTo(wx + 4, wy - 3, wx + 8, wy); cx.quadraticCurveTo(wx + 12, wy + 3, wx + 16, wy); cx.stroke();
      }
    } else if (t === 'wald') {
      for (let k2 = 0; k2 < 4; k2++) {
        const tx = x + (hash(i, k2 + 5) - 0.5) * 30, ty = y + (hash(i, k2 + 9) - 0.5) * 26;
        cx.fillStyle = 'rgba(0,0,0,.18)'; cx.beginPath(); cx.ellipse(tx + 2, ty + 6, 6, 3, 0, 0, 7); cx.fill();
        cx.fillStyle = '#3f6e38'; cx.beginPath(); cx.moveTo(tx, ty - 9); cx.lineTo(tx + 6, ty + 4); cx.lineTo(tx - 6, ty + 4); cx.fill();
        cx.fillStyle = '#4f8443'; cx.beginPath(); cx.moveTo(tx, ty - 6); cx.lineTo(tx + 4, ty + 1); cx.lineTo(tx - 4, ty + 1); cx.fill();
      }
    } else if (t === 'huegel') {
      cx.strokeStyle = 'rgba(90,70,30,.45)'; cx.lineWidth = 2;
      for (let k2 = 0; k2 < 2; k2++) { const hx = x - 8 + k2 * 14, hy = y + 4 - k2 * 6; cx.beginPath(); cx.arc(hx, hy + 6, 9, Math.PI * 1.15, Math.PI * 1.85); cx.stroke(); }
    } else if (t === 'berg') {
      for (let k2 = 0; k2 < 2; k2++) {
        const mx = x - 8 + k2 * 15, my = y + 8 - k2 * 3, h = 18 - k2 * 3;
        cx.fillStyle = '#7d776c'; cx.beginPath(); cx.moveTo(mx - 10, my); cx.lineTo(mx, my - h); cx.lineTo(mx + 10, my); cx.fill();
        cx.fillStyle = '#6a645a'; cx.beginPath(); cx.moveTo(mx, my - h); cx.lineTo(mx + 10, my); cx.lineTo(mx + 2, my); cx.fill();
        cx.fillStyle = '#f2f2ee'; cx.beginPath(); cx.moveTo(mx - 3.5, my - h + 6); cx.lineTo(mx, my - h); cx.lineTo(mx + 3.5, my - h + 6); cx.fill();
      }
    } else {
      cx.strokeStyle = 'rgba(60,90,30,.25)'; cx.lineWidth = 1;
      for (let k2 = 0; k2 < 3; k2++) { const gx = x + (hash(i, k2 + 20) - 0.5) * 30, gy = y + (hash(i, k2 + 30) - 0.5) * 26; cx.beginPath(); cx.moveTo(gx, gy); cx.lineTo(gx - 2, gy - 4); cx.moveTo(gx, gy); cx.lineTo(gx + 2, gy - 4); cx.stroke(); }
    }
  }
  // Küstenlinie
  cx.strokeStyle = 'rgba(240,225,170,.55)'; cx.lineWidth = 2;
  for (let r = 0; r < S.H; r++) for (let c = 0; c < S.W; c++) {
    if (S.tiles[r * S.W + c].t === 'wasser') continue;
    const [x, y] = pos(c, r), p = H.corners(x, y, HS);
    H.DIRS[r & 1].forEach(([dc, dr], d) => {
      const nc = c + dc, nr = r + dr;
      const water = nc < 0 || nr < 0 || nc >= S.W || nr >= S.H || S.tiles[nr * S.W + nc].t === 'wasser';
      if (!water) return;
      const [a, b] = H.EDGE[d];
      cx.beginPath(); cx.moveTo(p[a][0], p[a][1]); cx.lineTo(p[b][0], p[b][1]); cx.stroke();
    });
  }
}

function shade(hex, v) {
  const n = parseInt(hex.slice(1), 16);
  const f = x => Math.max(0, Math.min(255, Math.round(x + v)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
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

export function draw(cx, cw, ch, ui) {
  if (!base) buildBase();
  cx.fillStyle = '#12181c'; cx.fillRect(0, 0, cw, ch);
  cx.save();
  cx.translate(cam.x, cam.y); cx.scale(cam.z, cam.z);
  cx.drawImage(base, 0, 0, mapW(), mapH());

  // Gebiete
  for (let r = 0; r < S.H; r++) for (let c = 0; c < S.W; c++) {
    const t = S.tiles[r * S.W + c];
    if (!t.owner || !t.seen) continue;
    const [x, y] = pos(c, r), col = NATIONS[t.owner].color;
    hexPath(cx, x, y); cx.fillStyle = col + '30'; cx.fill();
    const p = H.corners(x, y, HS - 1.5);
    cx.strokeStyle = col; cx.lineWidth = 3;
    H.DIRS[r & 1].forEach(([dc, dr], d) => {
      const nc = c + dc, nr = r + dr;
      const o = nc < 0 || nr < 0 || nc >= S.W || nr >= S.H ? null : S.tiles[nr * S.W + nc].owner;
      if (o === t.owner) return;
      const [a, b] = H.EDGE[d];
      cx.beginPath(); cx.moveTo(p[a][0], p[a][1]); cx.lineTo(p[b][0], p[b][1]); cx.stroke();
    });
  }
  // Rohstoffe
  for (let i = 0; i < S.tiles.length; i++) {
    const t = S.tiles[i];
    if (!t.res || !t.seen) continue;
    const c = i % S.W, r = (i - c) / S.W, [x, y] = pos(c, r);
    const rx = x + 12, ry = y - 12;
    cx.fillStyle = 'rgba(255,255,255,.92)'; cx.beginPath(); cx.arc(rx, ry, 8, 0, 7); cx.fill();
    if (t.res === 'oel') {
      cx.fillStyle = '#16120e'; cx.beginPath(); cx.moveTo(rx, ry - 6); cx.quadraticCurveTo(rx + 5, ry + 1, rx, ry + 5); cx.quadraticCurveTo(rx - 5, ry + 1, rx, ry - 6); cx.fill();
    } else {
      cx.fillStyle = '#1c1c10'; cx.beginPath(); cx.arc(rx, ry, 1.6, 0, 7); cx.fill();
      for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2.094; cx.beginPath(); cx.moveTo(rx, ry); cx.arc(rx, ry, 6.5, a - 0.45, a + 0.45); cx.closePath(); cx.fillStyle = '#d9b400'; cx.fill(); }
      cx.fillStyle = '#1c1c10'; cx.beginPath(); cx.arc(rx, ry, 1.8, 0, 7); cx.fill();
    }
  }
  // Städte
  for (const city of S.cities) {
    if (!S.tiles[city.row * S.W + city.col].seen) continue;
    const [x, y] = pos(city.col, city.row), col = NATIONS[city.owner].color, dk = NATIONS[city.owner].dark;
    const n = Math.min(5, 2 + Math.floor(city.pop / 2));
    for (let k = 0; k < n; k++) {
      const bx = x - 14 + (k % 3) * 10 + (k >= 3 ? 5 : 0), by = y + 6 - (k >= 3 ? 9 : 0), bh = 10 + ((k * 7 + city.id) % 3) * 4;
      cx.fillStyle = dk; cx.fillRect(bx - 4, by - bh, 9, bh);
      cx.fillStyle = col; cx.fillRect(bx - 4, by - bh, 6, bh);
      cx.fillStyle = 'rgba(255,255,255,.7)'; cx.fillRect(bx - 2, by - bh + 3, 2, 2);
    }
    cx.fillStyle = dk; cx.fillRect(x - 19, y + 6, 38, 3);
  }
  // Nebel
  for (let i = 0; i < S.tiles.length; i++) {
    const t = S.tiles[i];
    if (VIS[i]) continue;
    const c = i % S.W, r = (i - c) / S.W, [x, y] = pos(c, r);
    hexPath(cx, x, y, HS + 0.8);
    cx.fillStyle = t.seen ? 'rgba(14,20,24,.5)' : '#12181c'; cx.fill();
  }
  // Reichweite und Weg
  if (ui.reach) {
    for (const i of ui.reach) {
      const c = i % S.W, r = (i - c) / S.W, [x, y] = pos(c, r);
      hexPath(cx, x, y, HS - 3);
      const foe = ui.reachFoe && ui.reachFoe.has(i);
      cx.fillStyle = foe ? 'rgba(255,60,40,.25)' : 'rgba(255,255,255,.16)'; cx.fill();
      if (foe) { cx.strokeStyle = 'rgba(255,60,40,.8)'; cx.lineWidth = 2; cx.stroke(); }
    }
  }
  if (ui.path && ui.path.length) {
    cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 3; cx.setLineDash([7, 6]);
    cx.beginPath();
    const [sx, sy] = pos(ui.pathFrom[0], ui.pathFrom[1]); cx.moveTo(sx, sy);
    for (const [c, r] of ui.path) { const [x, y] = pos(c, r); cx.lineTo(x, y); }
    cx.stroke(); cx.setLineDash([]);
    const [lc, lr] = ui.path[ui.path.length - 1], [lx, ly] = pos(lc, lr);
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(lx, ly, 5, 0, 7); cx.fill();
  }
  // Auswahl & Hover
  if (ui.hover) { const [x, y] = pos(ui.hover[0], ui.hover[1]); hexPath(cx, x, y, HS - 1); cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 2; cx.stroke(); }
  if (ui.selHex) { const [x, y] = pos(ui.selHex[0], ui.selHex[1]); hexPath(cx, x, y, HS - 1); cx.strokeStyle = '#fff'; cx.lineWidth = 3.5; cx.stroke(); }

  // Armeen
  for (const a of S.armies) {
    if (!armyVisible(a)) continue;
    const [x, y] = pos(a.col, a.row), inCity = S.cities.some(c => c.col === a.col && c.row === a.row);
    const ax = x + (inCity ? 12 : 0), ay = y + (inCity ? -12 : -2);
    let top = a.units[0];
    for (const u of a.units) if (unitPower(u) > unitPower(top)) top = u;
    const done = a.owner === S.player && a.moves <= 0;
    cx.globalAlpha = done ? 0.7 : 1;
    cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(ax + 2, ay + 12, 15, 4, 0, 0, 7); cx.fill();
    drawSymbol(cx, top.cls, top.era, ax, ay, 30, 20, NATIONS[a.owner].color);
    cx.globalAlpha = 1;
    // Anzahl
    cx.fillStyle = '#10161a'; cx.beginPath(); cx.arc(ax + 15, ay + 9, 7, 0, 7); cx.fill();
    cx.fillStyle = '#fff'; cx.font = '700 10px Saira, system-ui, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(String(a.units.length), ax + 15, ay + 9.5);
    // Lebensbalken
    const hp = a.units.reduce((s, u) => s + u.hp, 0) / a.units.length;
    cx.fillStyle = 'rgba(0,0,0,.5)'; cx.fillRect(ax - 15, ay - 15, 30, 3.5);
    cx.fillStyle = hp > 0.6 ? '#3ddc84' : hp > 0.3 ? '#ffc23d' : '#ff4d3d'; cx.fillRect(ax - 15, ay - 15, 30 * hp, 3.5);
    if (a.general) {
      cx.fillStyle = '#ffd34d'; star(cx, ax - 15, ay - 9, 6);
      cx.strokeStyle = '#3a2c00'; cx.lineWidth = 1; cx.stroke();
    }
    if (a.owner === S.player && a.path && a.path.length) { cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(ax + 15, ay - 9, 3, 0, 7); cx.fill(); }
  }
  // Stadtnamen
  cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const city of S.cities) {
    if (!S.tiles[city.row * S.W + city.col].seen) continue;
    const [x, y] = pos(city.col, city.row);
    cx.font = '700 11px Saira, system-ui, sans-serif';
    const label = city.name, w = cx.measureText(label).width + 26;
    rrect(cx, x - w / 2, y + 12, w, 16, 8);
    cx.fillStyle = 'rgba(16,22,26,.85)'; cx.fill();
    cx.fillStyle = NATIONS[city.owner].color; cx.beginPath(); cx.arc(x - w / 2 + 8, y + 20, 6, 0, 7); cx.fill();
    cx.fillStyle = '#fff'; cx.font = '700 9px Saira, system-ui, sans-serif'; cx.fillText(String(city.pop), x - w / 2 + 8, y + 20.5);
    cx.font = '700 11px Saira, system-ui, sans-serif'; cx.fillText(label, x + 6, y + 20.5);
    if (city.capital && city.orig === city.owner) { cx.fillStyle = '#ffd34d'; star(cx, x + w / 2 - 2, y + 13, 5); }
  }
  cx.restore();
}

function star(cx, x, y, r) {
  cx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  cx.closePath(); cx.fill();
}

export function resetBase() { base = null; }
export { UNITS };
