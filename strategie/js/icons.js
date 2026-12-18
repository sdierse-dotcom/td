// Symbolkacheln für Bau- und Ausbildungsmenüs (auf Canvas gezeichnet, als Bild-URL zwischengespeichert)
import { UNITS } from './data.js';
import { drawUnit } from './art.js';

const cache = new Map();
const TAU = Math.PI * 2;

function tileBg(g, s) {
  const gr = g.createRadialGradient(s / 2, s * 0.45, 4, s / 2, s / 2, s * 0.75);
  gr.addColorStop(0, '#2b3a33'); gr.addColorStop(1, '#0d1512');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(120,200,150,.08)'; g.lineWidth = 1;
  for (let k = 8; k < s; k += 8) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, s); g.moveTo(0, k); g.lineTo(s, k); g.stroke(); }
}
function make(key, draw) {
  if (cache.has(key)) return cache.get(key);
  const s = 64, c = document.createElement('canvas');
  c.width = s; c.height = s;
  const g = c.getContext('2d');
  tileBg(g, s);
  g.lineJoin = 'round'; g.lineCap = 'round';
  draw(g, s);
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}

export function unitIcon(cls, era, color, dark) {
  return make(`u-${cls}-${era}-${color}`, g => {
    if (cls === 'siedler') { wagon(g, color, dark); return; }
    const U = UNITS[cls];
    const e = { cls, era, x: 32, y: 34, ang: -Math.PI / 4, aim: -Math.PI / 4, hp: 1, max: 1, id: 3, moving: false, air: !!U.air };
    g.save(); g.translate(32, 34); g.scale(1.25, 1.25); g.translate(-32, -34);
    drawUnit(g, e, color, dark, 0.3);
    g.restore();
  });
}

function wagon(g, col, dark) {
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(34, 46, 20, 5, 0, 0, TAU); g.fill();
  g.fillStyle = '#7a5a35'; g.fillRect(14, 34, 34, 8);
  g.fillStyle = '#efe6cf'; g.beginPath(); g.moveTo(16, 34); g.quadraticCurveTo(31, 12, 46, 34); g.fill();
  g.strokeStyle = '#b9ad90'; g.lineWidth = 1.5; for (const x of [24, 31, 38]) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 22); g.stroke(); }
  g.fillStyle = '#3a2716'; for (const x of [20, 42]) { g.beginPath(); g.arc(x, 44, 5, 0, TAU); g.fill(); }
  g.fillStyle = col; g.fillRect(14, 31, 34, 3);
}

// ---------- Gebäude ----------
const B = {
  kaserne(g, c, d) { house(g, 12, 28, 40, 16, c, d); g.fillStyle = '#333'; g.fillRect(28, 36, 8, 8); flag(g, 46, 12, c); },
  markt(g, c) {
    g.fillStyle = '#7a5a35'; g.fillRect(14, 30, 3, 18); g.fillRect(47, 30, 3, 18);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#f2efe6' : c; g.beginPath(); g.moveTo(12 + i * 6.7, 22); g.lineTo(18.7 + i * 6.7, 22); g.lineTo(18.7 + i * 6.7, 32); g.lineTo(12 + i * 6.7, 32); g.fill(); }
    g.fillStyle = '#d9a441'; g.beginPath(); g.arc(24, 42, 4, 0, TAU); g.arc(33, 43, 4, 0, TAU); g.fill(); g.fillStyle = '#7cb342'; g.beginPath(); g.arc(41, 42, 4, 0, TAU); g.fill();
  },
  kornspeicher(g, c) {
    g.fillStyle = '#c9a979'; g.fillRect(20, 24, 24, 24); g.fillStyle = '#a8895c'; g.fillRect(38, 24, 6, 24);
    g.fillStyle = c; g.beginPath(); g.arc(32, 24, 12, Math.PI, 0); g.fill();
    g.strokeStyle = '#e8c45a'; g.lineWidth = 2; for (const x of [12, 52]) { g.beginPath(); g.moveTo(x, 50); g.lineTo(x, 34); g.stroke(); g.beginPath(); g.ellipse(x, 32, 2, 4, 0, 0, TAU); g.stroke(); }
  },
  bibliothek(g, c) {
    g.fillStyle = '#efe6cf'; g.beginPath(); g.moveTo(32, 22); g.quadraticCurveTo(20, 16, 10, 20); g.lineTo(10, 46); g.quadraticCurveTo(20, 42, 32, 48); g.quadraticCurveTo(44, 42, 54, 46); g.lineTo(54, 20); g.quadraticCurveTo(44, 16, 32, 22); g.fill();
    g.strokeStyle = '#8b7d63'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(32, 22); g.lineTo(32, 48); g.stroke();
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(15, 26 + k * 5); g.lineTo(28, 27 + k * 5); g.moveTo(36, 27 + k * 5); g.lineTo(49, 26 + k * 5); g.stroke(); }
    g.fillStyle = c; g.fillRect(30, 46, 4, 8);
  },
  schmiede(g, c) {
    g.fillStyle = '#4a4f55'; g.beginPath(); g.moveTo(12, 34); g.lineTo(46, 34); g.quadraticCurveTo(54, 34, 54, 28); g.lineTo(40, 28); g.lineTo(38, 24); g.lineTo(16, 24); g.closePath(); g.fill();
    g.fillRect(22, 34, 14, 8); g.fillRect(16, 42, 26, 6);
    g.save(); g.translate(40, 18); g.rotate(-0.6); g.fillStyle = '#7a5a35'; g.fillRect(-2, 0, 4, 18); g.fillStyle = '#9aa0a6'; g.fillRect(-7, -4, 14, 7); g.restore();
    g.fillStyle = '#ffb347'; for (let i = 0; i < 4; i++) g.fillRect(30 + i * 5, 18 - (i % 2) * 4, 2, 2);
    g.fillStyle = c; g.fillRect(16, 46, 26, 2);
  },
  werkstatt(g, c) { gear(g, 32, 32, 16, '#9aa0a6'); g.fillStyle = c; g.beginPath(); g.arc(32, 32, 5, 0, TAU); g.fill(); },
  palisade(g) {
    for (let i = 0; i < 7; i++) { const x = 10 + i * 7; g.fillStyle = i % 2 ? '#7a5a35' : '#8e6a40'; g.beginPath(); g.moveTo(x, 50); g.lineTo(x, 22); g.lineTo(x + 3, 16); g.lineTo(x + 6, 22); g.lineTo(x + 6, 50); g.fill(); }
    g.fillStyle = '#5e472b'; g.fillRect(8, 30, 50, 3); g.fillRect(8, 42, 50, 3);
  },
  stall(g, c) {
    g.strokeStyle = '#b8bec4'; g.lineWidth = 7; g.beginPath(); g.arc(32, 30, 14, Math.PI * 0.85, Math.PI * 2.15); g.stroke();
    g.fillStyle = '#2b2b2b'; for (let k = 0; k < 6; k++) { const a = Math.PI * (0.95 + k * 0.22); g.beginPath(); g.arc(32 + Math.cos(a) * 14, 30 + Math.sin(a) * 14, 1.3, 0, TAU); g.fill(); }
    g.fillStyle = c; g.fillRect(14, 48, 36, 3);
  },
  burg(g, c, d) {
    g.fillStyle = '#9d968a'; g.fillRect(14, 26, 36, 24); g.fillRect(22, 14, 20, 14);
    g.fillStyle = '#7d776d'; for (let x = 14; x < 50; x += 8) g.fillRect(x, 22, 5, 4); for (let x = 22; x < 42; x += 7) g.fillRect(x, 10, 4, 4);
    g.fillStyle = '#3b3328'; g.beginPath(); g.moveTo(27, 50); g.lineTo(27, 40); g.arc(32, 40, 5, Math.PI, 0); g.lineTo(37, 50); g.fill();
    flag(g, 32, 2, c);
  },
  handelsposten(g, c) {
    g.strokeStyle = '#d6b45a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(32, 14); g.lineTo(32, 50); g.moveTo(16, 20); g.lineTo(48, 20); g.stroke();
    for (const x of [16, 48]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x - 7, 34); g.moveTo(x, 20); g.lineTo(x + 7, 34); g.stroke(); g.fillStyle = '#d6b45a'; g.beginPath(); g.ellipse(x, 35, 9, 3, 0, 0, Math.PI); g.fill(); }
    g.fillStyle = c; g.fillRect(24, 48, 16, 4);
  },
  universitaet(g, c) {
    g.fillStyle = '#d8cdb8'; g.beginPath(); g.moveTo(10, 24); g.lineTo(32, 12); g.lineTo(54, 24); g.fill(); g.fillRect(12, 24, 40, 4); g.fillRect(12, 46, 40, 4);
    g.fillStyle = '#c4b89f'; for (let x = 15; x < 52; x += 8) g.fillRect(x, 28, 4, 18);
    g.fillStyle = c; g.fillRect(28, 17, 8, 4);
  },
  fabrik(g, c, d) {
    g.fillStyle = '#a65f46'; g.fillRect(10, 30, 44, 20);
    g.fillStyle = '#7d4433'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(10 + i * 14, 30); g.lineTo(24 + i * 14, 22); g.lineTo(24 + i * 14, 30); g.fill(); }
    g.fillStyle = '#5b3b2e'; g.fillRect(46, 12, 5, 18);
    g.fillStyle = 'rgba(180,180,180,.6)'; g.beginPath(); g.arc(50, 9, 4, 0, TAU); g.arc(55, 5, 3, 0, TAU); g.fill();
    g.fillStyle = '#ffd884'; for (let x = 14; x < 50; x += 8) g.fillRect(x, 38, 4, 4);
    g.fillStyle = c; g.fillRect(10, 48, 44, 2);
  },
  eisenbahn(g, c, d) {
    g.strokeStyle = '#7a5a35'; g.lineWidth = 3; for (let x = 8; x < 58; x += 7) { g.beginPath(); g.moveTo(x, 44); g.lineTo(x + 3, 52); g.stroke(); }
    g.strokeStyle = '#9aa0a6'; g.lineWidth = 2; g.beginPath(); g.moveTo(6, 46); g.lineTo(58, 46); g.moveTo(6, 50); g.lineTo(58, 50); g.stroke();
    g.fillStyle = '#2b2b2b'; g.fillRect(14, 28, 26, 12); g.fillRect(36, 20, 12, 20); g.fillRect(18, 20, 5, 8);
    g.fillStyle = c; g.fillRect(36, 20, 12, 4);
    g.fillStyle = '#555'; for (const x of [20, 30, 42]) { g.beginPath(); g.arc(x, 42, 4, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(200,200,200,.6)'; g.beginPath(); g.arc(20, 15, 4, 0, TAU); g.arc(14, 11, 3, 0, TAU); g.fill();
  },
  bank(g, c) {
    g.fillStyle = '#e3dccb'; g.beginPath(); g.moveTo(8, 24); g.lineTo(32, 10); g.lineTo(56, 24); g.fill(); g.fillRect(10, 24, 44, 4); g.fillRect(8, 46, 48, 5);
    g.fillStyle = '#cfc6b2'; for (let x = 13; x < 54; x += 9) g.fillRect(x, 28, 5, 18);
    g.fillStyle = c; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('$', 32, 23);
  },
  artilleriewerk(g, c) {
    g.fillStyle = '#6b4a2b'; g.beginPath(); g.arc(22, 42, 9, 0, TAU); g.fill(); g.fillStyle = '#3a2716'; g.beginPath(); g.arc(22, 42, 3, 0, TAU); g.fill();
    g.save(); g.translate(24, 36); g.rotate(-0.45); g.fillStyle = '#2b2b2b'; g.fillRect(0, -4, 30, 8); g.restore();
    g.fillStyle = c; g.fillRect(36, 44, 16, 6); g.fillStyle = '#222'; g.beginPath(); g.arc(44, 40, 3, 0, TAU); g.arc(50, 40, 3, 0, TAU); g.fill();
  },
  panzerwerk(g, c, d) { gear(g, 46, 18, 9, '#7d848b'); g.save(); g.translate(28, 38); g.rotate(-0.3); g.fillStyle = '#2a2a28'; g.fillRect(-16, -11, 32, 5); g.fillRect(-16, 6, 32, 5); g.fillStyle = c; g.fillRect(-14, -7, 28, 14); g.fillStyle = d; g.beginPath(); g.arc(-2, 0, 6, 0, TAU); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.moveTo(2, 0); g.lineTo(20, 0); g.stroke(); g.restore(); },
  flugfeld(g, c, d) {
    g.save(); g.translate(32, 32); g.rotate(-0.6);
    g.fillStyle = '#4a4f55'; g.fillRect(-30, -9, 60, 18); g.fillStyle = '#e8e8e8'; for (let x = -26; x < 26; x += 10) g.fillRect(x, -1, 6, 2);
    g.restore();
    g.save(); g.translate(30, 26); g.rotate(-0.6); g.fillStyle = c; g.strokeStyle = d;
    g.beginPath(); g.moveTo(14, 0); g.lineTo(2, -3); g.lineTo(-4, -12); g.lineTo(-8, -12); g.lineTo(-5, -2); g.lineTo(-12, -2); g.lineTo(-14, 0); g.lineTo(-12, 2); g.lineTo(-5, 2); g.lineTo(-8, 12); g.lineTo(-4, 12); g.lineTo(2, 3); g.closePath(); g.fill(); g.stroke();
    g.restore();
  },
  radar(g, c) {
    g.fillStyle = '#5b636b'; g.fillRect(29, 34, 6, 16); g.fillRect(20, 48, 24, 4);
    g.fillStyle = '#d9dde0'; g.beginPath(); g.ellipse(32, 26, 16, 9, -0.4, 0, Math.PI); g.fill();
    g.strokeStyle = '#d9dde0'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 26); g.lineTo(40, 14); g.stroke();
    g.strokeStyle = 'rgba(120,255,160,.6)'; g.lineWidth = 1.5; for (const r of [6, 11, 16]) { g.beginPath(); g.arc(44, 12, r, -0.6, 0.6); g.stroke(); }
    g.fillStyle = c; g.fillRect(20, 52, 24, 2);
  },
  labor(g, c) {
    g.fillStyle = 'rgba(200,230,240,.25)'; g.strokeStyle = '#d9e6ea'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(26, 12); g.lineTo(26, 26); g.lineTo(14, 48); g.lineTo(50, 48); g.lineTo(38, 26); g.lineTo(38, 12); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#5be08a'; g.beginPath(); g.moveTo(20, 38); g.lineTo(44, 38); g.lineTo(50, 48); g.lineTo(14, 48); g.fill();
    g.fillStyle = '#c8ffd9'; g.beginPath(); g.arc(28, 42, 2, 0, TAU); g.arc(36, 34, 1.5, 0, TAU); g.fill();
    g.fillStyle = c; g.fillRect(24, 10, 16, 3);
  },
  boerse(g, c) {
    g.strokeStyle = '#3a4a42'; g.lineWidth = 1; for (let y = 16; y < 52; y += 9) { g.beginPath(); g.moveTo(10, y); g.lineTo(54, y); g.stroke(); }
    g.strokeStyle = '#5be08a'; g.lineWidth = 3; g.beginPath(); g.moveTo(10, 46); g.lineTo(20, 38); g.lineTo(28, 42); g.lineTo(38, 26); g.lineTo(46, 30); g.lineTo(54, 16); g.stroke();
    g.fillStyle = '#5be08a'; g.beginPath(); g.moveTo(56, 12); g.lineTo(48, 14); g.lineTo(55, 21); g.fill();
    g.fillStyle = c; g.fillRect(10, 50, 44, 3);
  },
  cyberzentrum(g, c) {
    g.fillStyle = '#26302c'; g.strokeStyle = '#5be08a'; g.lineWidth = 2; g.fillRect(18, 18, 28, 28); g.strokeRect(18, 18, 28, 28);
    for (let k = 0; k < 4; k++) { const p = 22 + k * 6.5; g.beginPath(); g.moveTo(p, 18); g.lineTo(p, 11); g.moveTo(p, 46); g.lineTo(p, 53); g.moveTo(18, p); g.lineTo(11, p); g.moveTo(46, p); g.lineTo(53, p); g.stroke(); }
    g.fillStyle = c; g.fillRect(25, 25, 14, 14);
  },
  drohnenbasis(g, c, d) {
    g.strokeStyle = '#e8e8e8'; g.lineWidth = 2; g.beginPath(); g.arc(32, 34, 20, 0, TAU); g.stroke();
    g.fillStyle = '#e8e8e8'; g.font = 'bold 16px sans-serif'; g.textAlign = 'center'; g.globalAlpha = 0.3; g.fillText('H', 32, 40); g.globalAlpha = 1;
    g.save(); g.translate(32, 32); g.strokeStyle = '#2b2f31'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-10, -10); g.lineTo(10, 10); g.moveTo(10, -10); g.lineTo(-10, 10); g.stroke();
    g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 6, 4.5, 0, 0, TAU); g.fill();
    for (const [x, y] of [[-10, -10], [10, 10], [10, -10], [-10, 10]]) { g.fillStyle = 'rgba(200,210,215,.5)'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
    g.restore();
  },
  raketensilo(g, c) {
    g.fillStyle = '#4a4f55'; g.fillRect(16, 44, 32, 8);
    g.fillStyle = '#e8e8e8'; g.beginPath(); g.moveTo(32, 8); g.quadraticCurveTo(40, 18, 38, 44); g.lineTo(26, 44); g.quadraticCurveTo(24, 18, 32, 8); g.fill();
    g.fillStyle = c; g.beginPath(); g.moveTo(26, 36); g.lineTo(20, 46); g.lineTo(26, 44); g.fill(); g.beginPath(); g.moveTo(38, 36); g.lineTo(44, 46); g.lineTo(38, 44); g.fill();
    g.fillStyle = '#c23b2a'; g.beginPath(); g.moveTo(32, 8); g.quadraticCurveTo(36, 12, 37, 18); g.lineTo(27, 18); g.quadraticCurveTo(28, 12, 32, 8); g.fill();
  },
};
function house(g, x, y, w, h, c, d) {
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 3, y + 3, w, h);
  g.fillStyle = '#c9bca2'; g.fillRect(x, y, w, h);
  g.fillStyle = c; g.beginPath(); g.moveTo(x - 3, y + 1); g.lineTo(x + 6, y - 9); g.lineTo(x + w - 6, y - 9); g.lineTo(x + w + 3, y + 1); g.fill();
  g.fillStyle = d; g.fillRect(x - 3, y, w + 6, 2);
}
function flag(g, x, y, c) {
  g.strokeStyle = '#ddd'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 18); g.stroke();
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 11, y + 3); g.lineTo(x, y + 7); g.fill();
}
function gear(g, x, y, r, col) {
  g.fillStyle = col; g.beginPath();
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16, rr = i % 2 ? r : r * 0.78; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.fill(); g.fillStyle = '#1a2420'; g.beginPath(); g.arc(x, y, r * 0.35, 0, TAU); g.fill();
}

export function buildingIcon(id, color, dark) {
  return make(`b-${id}-${color}`, g => (B[id] || B.kaserne)(g, color, dark));
}

export function specialIcon(kind, color) {
  return make(`s-${kind}-${color}`, g => {
    if (kind === 'general') {
      g.fillStyle = '#ffd34d'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 20; g.lineTo(32 + Math.cos(a) * r, 33 + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.strokeStyle = '#7a5a00'; g.lineWidth = 2; g.stroke();
    } else if (kind === 'nuke') {
      g.fillStyle = '#f4d23c'; g.beginPath(); g.arc(32, 32, 20, 0, TAU); g.fill(); g.fillStyle = '#1c1c10';
      for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * TAU / 3; g.beginPath(); g.moveTo(32, 32); g.arc(32, 32, 17, a - 0.5, a + 0.5); g.closePath(); g.fill(); }
      g.fillStyle = '#f4d23c'; g.beginPath(); g.arc(32, 32, 5, 0, TAU); g.fill(); g.fillStyle = '#1c1c10'; g.beginPath(); g.arc(32, 32, 3, 0, TAU); g.fill();
    }
  });
}
