// Spielzustand und Regeln der Strategiekarte
import { ERAS, TERRAIN, TECHS, BUILDINGS, UNITS, NATIONS, NAT_MODS, NUKE_COST, MAX_UNITS } from './data.js';
import * as H from './hex.js';

export let S = null;
export function setS(s) { S = s; }
export const NIDS = ['usa', 'rus', 'chn'];
export const BMAP = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));
export const TMAP = Object.fromEntries(TECHS.map(t => [t.id, t]));
export const bEra = b => (b.tech ? TMAP[b.tech].era : 0);

// ---------- Hilfen ----------
export const idx = (c, r) => r * S.W + c;
export const tile = (c, r) => S.tiles[r * S.W + c];
export const cityAt = (c, r) => S.cities.find(x => x.col === c && x.row === r) || null;
export const armyAt = (c, r) => S.armies.find(x => x.col === c && x.row === r) || null;
export const cityById = id => S.cities.find(x => x.id === id) || null;
export const armyById = id => S.armies.find(x => x.id === id) || null;
export const nat = id => S.nations[id];
export const natName = id => NATIONS[id].name;
export const natMods = id => NAT_MODS[id];
export const hasTech = (id, t) => S.nations[id].techs.includes(t);
export const unitName = u => UNITS[u.cls].names[u.era] || UNITS[u.cls].names.find(Boolean);
export const isCivil = a => a.units.every(u => UNITS[u.cls].civil);
export function log(text, imp = false) {
  S.log.unshift({ turn: S.turn, text, imp });
  if (S.log.length > 200) S.log.length = 200;
}
export function rel(a, b) { return a === b ? 'selbst' : S.nations[a].rel[b]; }
function setRel(a, b, v) { S.nations[a].rel[b] = v; S.nations[b].rel[a] = v; }

// ---------- Kartengenerator ----------
function mulberry(a) {
  return () => { let t = a += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function noiseFn(rand, cell) {
  const g = new Map();
  const val = (i, j) => { const k = i * 1000 + j; if (!g.has(k)) g.set(k, rand()); return g.get(k); };
  const sm = t => t * t * (3 - 2 * t);
  return (x, y) => {
    x /= cell; y /= cell;
    const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = val(i, j), b = val(i + 1, j), c = val(i, j + 1), d = val(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

export function newGame(player, seed = Math.floor(Math.random() * 1e9)) {
  const W = 30, Hh = 20, rand = mulberry(seed);
  const e1 = noiseFn(rand, 8), e2 = noiseFn(rand, 4), e3 = noiseFn(rand, 2), m1 = noiseFn(rand, 5), m2 = noiseFn(rand, 2.5);
  const raw = [], moist = [];
  for (let r = 0; r < Hh; r++) for (let c = 0; c < W; c++) {
    const x = c + 0.5 * (r & 1), y = r * 0.87;
    const dx = (x / W - 0.5) * 2, dy = (y / (Hh * 0.87) - 0.5) * 2;
    const d = Math.sqrt(dx * dx * 0.85 + dy * dy);
    raw.push(e1(x, y) * 0.55 + e2(x, y) * 0.3 + e3(x, y) * 0.15 - d * d * 0.45);
    moist.push(m1(x, y) * 0.7 + m2(x, y) * 0.3);
  }
  const sorted = [...raw].sort((a, b) => a - b), q = p => sorted[Math.floor(p * (sorted.length - 1))];
  const tWater = q(0.36), tHill = q(0.86), tMount = q(0.94), tForest = [...moist].sort((a, b) => a - b)[Math.floor(moist.length * 0.62)];
  const tiles = raw.map((e, i) => {
    let t = 'ebene';
    if (e < tWater) t = 'wasser';
    else if (e > tMount) t = 'berg';
    else if (e > tHill) t = 'huegel';
    else if (moist[i] > tForest) t = 'wald';
    return { t, res: null, owner: null, city: null, seen: false };
  });

  // größte zusammenhängende Landmasse
  const comp = new Int32Array(W * Hh).fill(-1);
  let best = -1, bestSize = 0, ci = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i].t === 'wasser' || comp[i] >= 0) continue;
    const st = [i]; comp[i] = ci; let size = 0;
    while (st.length) {
      const cur = st.pop(); size++;
      const cc = cur % W, cr = (cur - cc) / W;
      for (const [nc, nr] of H.neighbors(cc, cr, W, Hh)) {
        const ni = nr * W + nc;
        if (tiles[ni].t !== 'wasser' && comp[ni] < 0) { comp[ni] = ci; st.push(ni); }
      }
    }
    if (size > bestSize) { bestSize = size; best = ci; }
    ci++;
  }
  // Inselchen fluten, damit alles erreichbar bleibt
  tiles.forEach((t, i) => { if (t.t !== 'wasser' && comp[i] !== best) t.t = 'wasser'; });

  // Startplätze: möglichst weit auseinander
  const cand = [];
  tiles.forEach((t, i) => {
    const c = i % W, r = (i - c) / W;
    if (t.t !== 'wasser' && t.t !== 'berg' && c > 1 && r > 1 && c < W - 2 && r < Hh - 2) cand.push([c, r]);
  });
  let starts = null, bestMin = -1;
  for (let k = 0; k < 600; k++) {
    const p = [0, 1, 2].map(() => cand[Math.floor(rand() * cand.length)]);
    const m = Math.min(H.dist(...p[0], ...p[1]), H.dist(...p[0], ...p[2]), H.dist(...p[1], ...p[2]));
    if (m > bestMin) { bestMin = m; starts = p; }
  }
  for (const [c, r] of starts) {
    tiles[r * W + c].t = 'ebene';
    for (const [nc, nr] of H.neighbors(c, r, W, Hh)) {
      const t = tiles[nr * W + nc];
      if (t.t === 'berg') t.t = 'huegel';
    }
  }
  // Rohstoffe
  const place = (res, n) => {
    let tries = 0;
    while (n > 0 && tries++ < 3000) {
      const [c, r] = cand[Math.floor(rand() * cand.length)];
      const t = tiles[r * W + c];
      if (t.res || t.t === 'berg' || starts.some(s => H.dist(c, r, ...s) < 3)) continue;
      t.res = res; n--;
    }
  };
  place('oel', 6); place('uran', 3);

  const nations = {};
  NIDS.forEach(id => {
    nations[id] = { id, human: id === player, alive: true, era: 0, techs: [], research: null, rp: 0,
      geld: 60, roh: 50, nukes: 0, rel: {}, warSince: {}, lock: {}, genN: 0, cityN: 0, lastAsk: {} };
  });
  NIDS.forEach(a => NIDS.forEach(b => { if (a !== b) nations[a].rel[b] = 'frieden'; }));

  S = { v: 1, seed, turn: 1, W, H: Hh, tiles, nations, cities: [], armies: [], nextId: 1,
    market: 1, marketHist: [1], log: [], player, over: null };

  NIDS.forEach((id, i) => {
    const [c, r] = starts[i];
    const city = addCity(id, c, r, true);
    city.pop = 2;
    addArmy(id, c, r, [{ cls: 'infanterie', era: 0, hp: 1 }, { cls: 'infanterie', era: 0, hp: 1 }]);
    const free = H.neighbors(c, r, W, Hh).find(([nc, nr]) => tiles[nr * W + nc].t !== 'wasser' && tiles[nr * W + nc].t !== 'berg');
    if (free) addArmy(id, free[0], free[1], [{ cls: 'siedler', era: 0, hp: 1 }]);
  });
  S.armies.forEach(a => { a.moves = maxMoves(a); });
  recomputeTerritory();
  updateVisibility();
  log(`Runde 1: Dein Volk (${natName(player)}) beginnt in der Antike.`, true);
  return S;
}

function addCity(owner, c, r, capital = false) {
  const n = S.nations[owner], list = NATIONS[owner].cities;
  const k = n.cityN++;
  const name = list[k % list.length] + (k >= list.length ? ' ' + (Math.floor(k / list.length) + 1) : '');
  const city = { id: S.nextId++, name, owner, orig: owner, col: c, row: r, pop: 1, growth: 0, b: [], capital, bb: false, bu: false };
  S.cities.push(city);
  return city;
}

export function addArmy(owner, c, r, units, general = null) {
  const a = { id: S.nextId++, owner, col: c, row: r, units, general, moves: 0, path: [] };
  S.armies.push(a);
  return a;
}
export function removeArmy(a) { S.armies = S.armies.filter(x => x !== a); }

// ---------- Gebiet, Sicht ----------
export const cityRadius = city => Math.min(4, 1 + Math.floor(city.pop / 3));

export function recomputeTerritory() {
  const best = new Array(S.tiles.length).fill(Infinity);
  for (const t of S.tiles) { t.owner = null; t.city = null; }
  for (const city of S.cities) {
    const rad = cityRadius(city);
    for (let r = Math.max(0, city.row - rad); r <= Math.min(S.H - 1, city.row + rad); r++)
      for (let c = Math.max(0, city.col - rad - 1); c <= Math.min(S.W - 1, city.col + rad + 1); c++) {
        const d = H.dist(c, r, city.col, city.row);
        if (d > rad) continue;
        const i = r * S.W + c;
        if (d < best[i]) { best[i] = d; S.tiles[i].owner = city.owner; S.tiles[i].city = city.id; }
      }
  }
}

export let VIS = new Uint8Array(0);
export function updateVisibility() {
  const p = S.player;
  VIS = new Uint8Array(S.W * S.H);
  if (hasTech(p, 'satelliten')) { VIS.fill(1); S.tiles.forEach(t => (t.seen = true)); return; }
  const mark = (c0, r0, rad) => {
    for (let r = Math.max(0, r0 - rad); r <= Math.min(S.H - 1, r0 + rad); r++)
      for (let c = Math.max(0, c0 - rad - 1); c <= Math.min(S.W - 1, c0 + rad + 1); c++)
        if (H.dist(c, r, c0, r0) <= rad) { VIS[r * S.W + c] = 1; S.tiles[r * S.W + c].seen = true; }
  };
  for (const c of S.cities) if (c.owner === p) mark(c.col, c.row, cityRadius(c) + 1 + (c.b.includes('radar') ? 4 : 0));
  for (const a of S.armies) if (a.owner === p) {
    const t = tile(a.col, a.row).t;
    mark(a.col, a.row, 2 + (t === 'huegel' || t === 'berg' ? 1 : 0));
  }
}

export function revealAll() { VIS = new Uint8Array(S.W * S.H).fill(1); S.tiles.forEach(t => (t.seen = true)); }

export function armyVisible(a) {
  if (a.owner === S.player) return true;
  if (!VIS[idx(a.col, a.row)]) return false;
  if (tile(a.col, a.row).t === 'wald' && !hasTech(S.player, 'satelliten')) {
    const near = o => o.owner === S.player && H.dist(o.col, o.row, a.col, a.row) <= 1;
    return S.armies.some(near) || S.cities.some(near);
  }
  return true;
}

// ---------- Wirtschaft ----------
export const hasRes = (id, res) => S.tiles.some(t => t.res === res && t.owner === id);
export const hasBuildingAnywhere = (id, b) => S.cities.some(c => c.owner === id && c.b.includes(b));
export const boerseIncome = () => Math.round(20 * (S.market - 0.75));

export function cityYield(city) {
  const m = natMods(city.owner);
  let geld = 2 + city.pop + (city.capital && city.orig === city.owner ? 3 : 0);
  let roh = 2 + city.pop, forsch = 1 + Math.floor(city.pop / 2) + (city.capital ? 1 : 0), wachs = 1;
  for (const b of city.b) {
    const B = BMAP[b];
    geld += B.geld || 0; roh += B.roh || 0; forsch += B.forsch || 0; wachs += B.wachs || 0;
  }
  if (city.b.includes('boerse')) geld += boerseIncome();
  return { geld: Math.round(geld * m.geld), roh: Math.round(roh * m.roh), forsch, wachs };
}
export const growthNeed = city => 3 + city.pop * 2;

export function upkeep(id) {
  let u = 0;
  for (const a of S.armies) if (a.owner === id) for (const x of a.units) if (!UNITS[x.cls].civil) u += 1 + Math.floor(x.era * 0.8);
  return u;
}
export const tradeValue = id => 3 + 2 * S.nations[id].era;
export function income(id) {
  const t = { geld: 0, roh: 0, forsch: 0, up: upkeep(id), trade: 0 };
  for (const c of S.cities) if (c.owner === id) { const y = cityYield(c); t.geld += y.geld; t.roh += y.roh; t.forsch += y.forsch; }
  for (const o of NIDS) if (o !== id && S.nations[o].alive && rel(id, o) === 'handel') t.trade += tradeValue(id);
  t.net = t.geld + t.trade - t.up;
  return t;
}

export function unitCost(id, cls, era) {
  const U = UNITS[cls], f = cls === 'siedler' ? 1 + 0.3 * era : 1 + 0.6 * era, m = natMods(id).cost;
  return { g: Math.round(U.cost.g * f * m), r: Math.round(U.cost.r * f * m) };
}
export const canPay = (id, c) => S.nations[id].geld >= c.g && S.nations[id].roh >= c.r;
function pay(id, c) { S.nations[id].geld -= c.g; S.nations[id].roh -= c.r; }

export function availableBuildings(city) {
  const n = S.nations[city.owner];
  return BUILDINGS.filter(b => !city.b.includes(b.id) && (!b.tech || n.techs.includes(b.tech)));
}

export function buyBuilding(city, bid) {
  const B = BMAP[bid], id = city.owner;
  if (city.b.includes(bid)) return { msg: 'Schon gebaut.' };
  if (B.tech && !hasTech(id, B.tech)) return { msg: 'Forschung fehlt.' };
  if (city.bb) return { msg: 'Diese Runde wurde hier schon gebaut.' };
  const c = { g: B.g, r: B.r };
  if (!canPay(id, c)) return { msg: 'Nicht genug Geld oder Rohstoffe.' };
  pay(id, c); city.b.push(bid); city.bb = true;
  if (id === S.player) log(`${city.name}: ${B.name} gebaut.`);
  return { ok: true };
}

export function reqUnit(city, cls) {
  const n = S.nations[city.owner], e = n.era, U = UNITS[cls], has = b => city.b.includes(b);
  if (U.minEra > e) return `ab ${ERAS[U.minEra]}`;
  if (U.tech && !n.techs.includes(U.tech)) return `Forschung: ${TMAP[U.tech].name}`;
  switch (cls) {
    case 'infanterie': case 'fernkampf': case 'flak': return has('kaserne') ? null : 'braucht Kaserne';
    case 'schnell':
      if (e <= 2) return has('stall') ? null : 'braucht Stall';
      if (!has('panzerwerk')) return 'braucht Panzerwerk';
      return hasRes(city.owner, 'oel') ? null : 'braucht Öl im Gebiet';
    case 'artillerie':
      if (e <= 1) return has('werkstatt') ? null : 'braucht Werkstatt';
      return has('artilleriewerk') ? null : 'braucht Artilleriewerk';
    case 'luft':
      if (!has('flugfeld')) return 'braucht Flugfeld';
      return hasRes(city.owner, 'oel') ? null : 'braucht Öl im Gebiet';
    case 'drohne': return has('drohnenbasis') ? null : 'braucht Drohnenbasis';
    case 'siedler': return city.pop >= 2 ? null : 'Stadt braucht 2 Einwohner';
  }
  return null;
}

export function recruit(city, cls) {
  const id = city.owner, n = S.nations[id];
  const why = reqUnit(city, cls);
  if (why) return { msg: why };
  if (city.bu) return { msg: 'Diese Runde wurde hier schon ausgebildet.' };
  const cost = unitCost(id, cls, n.era);
  if (!canPay(id, cost)) return { msg: 'Nicht genug Geld oder Rohstoffe.' };
  let a = armyAt(city.col, city.row);
  if (a && a.owner !== id) return { msg: 'Feind in der Stadt.' };
  if (a && a.units.length >= MAX_UNITS) return { msg: 'Armee in der Stadt ist voll (max. 10).' };
  pay(id, cost); city.bu = true;
  const u = { cls, era: n.era, hp: 1 };
  if (a) a.units.push(u); else { a = addArmy(id, city.col, city.row, [u]); a.moves = 0; }
  if (cls === 'siedler') { city.pop--; recomputeTerritory(); }
  return { ok: true, army: a };
}

export function modernizeCost(a) {
  let g = 0, r = 0;
  const e = S.nations[a.owner].era;
  for (const u of a.units) if (!UNITS[u.cls].civil && u.era < e && UNITS[u.cls].names[e]) {
    const c = unitCost(a.owner, u.cls, e); g += Math.round(c.g * 0.5); r += Math.round(c.r * 0.5);
  }
  return { g, r };
}
export function modernize(a) {
  const city = cityAt(a.col, a.row);
  if (!city || city.owner !== a.owner) return { msg: 'Nur in einer eigenen Stadt.' };
  const c = modernizeCost(a);
  if (!c.g) return { msg: 'Alle Einheiten sind aktuell.' };
  if (!canPay(a.owner, c)) return { msg: 'Nicht genug Geld oder Rohstoffe.' };
  pay(a.owner, c);
  const e = S.nations[a.owner].era;
  for (const u of a.units) if (!UNITS[u.cls].civil && u.era < e && UNITS[u.cls].names[e]) u.era = e;
  return { ok: true };
}

export function generalCost(id) { return 60 + 40 * S.nations[id].era; }
export function hireGeneral(city) {
  const id = city.owner, n = S.nations[id];
  if (!city.capital || city.orig !== id) return { msg: 'Nur in der Hauptstadt.' };
  const a = armyAt(city.col, city.row);
  if (!a || a.owner !== id || isCivil(a)) return { msg: 'Es braucht eine Armee in der Hauptstadt.' };
  if (a.general) return { msg: 'Diese Armee hat schon einen General.' };
  const active = S.armies.filter(x => x.owner === id && x.general).length;
  if (active >= 1 + n.era) return { msg: `Höchstens ${1 + n.era} Generäle in diesem Zeitalter.` };
  const cost = { g: generalCost(id), r: 0 };
  if (!canPay(id, cost)) return { msg: 'Nicht genug Geld.' };
  pay(id, cost);
  const names = NATIONS[id].generals;
  a.general = { name: names[n.genN++ % names.length], ab: ['sturm', 'salve', 'sammeln'][Math.floor(Math.random() * 3)], xp: 0, lvl: 1 };
  if (id === S.player) log(`${a.general.name} übernimmt das Kommando.`);
  return { ok: true };
}
export function addXp(g, n) {
  g.xp += n;
  const lvl = Math.min(5, 1 + Math.floor(g.xp / 3));
  const up = lvl > g.lvl; g.lvl = lvl;
  return up;
}

// ---------- Forschung ----------
export function availableTechs(id) {
  const n = S.nations[id];
  return TECHS.filter(t => t.era <= n.era && !n.techs.includes(t.id));
}
export function setResearch(id, tid) { S.nations[id].research = tid; }
function checkEra(id) {
  const n = S.nations[id];
  while (n.era < 4 && TECHS.filter(t => t.era === n.era).every(t => n.techs.includes(t.id))) {
    n.era++;
    log(`${natName(id)} erreicht das Zeitalter ${ERAS[n.era]}.`, true);
  }
}

// ---------- Bewegung ----------
const FAST = ['schnell', 'luft', 'drohne'];
export function maxMoves(a) {
  let m = a.units.every(u => FAST.includes(u.cls)) ? 3 : 2;
  const t = tile(a.col, a.row);
  if (t.owner === a.owner && hasBuildingAnywhere(a.owner, 'eisenbahn')) m += 1;
  return m;
}

function blocked(a, c, r, goalI) {
  const i = r * S.W + c, t = S.tiles[i];
  if (t.t === 'wasser') return true;
  if (i === goalI) return false;
  const o = armyAt(c, r); if (o && o.owner !== a.owner) return true;
  const ci = cityAt(c, r); if (ci && ci.owner !== a.owner) return true;
  return false;
}

export function findPath(a, tc, tr) {
  const W = S.W, N = W * S.H, cost = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
  const start = a.row * W + a.col, goal = tr * W + tc;
  if (S.tiles[goal].t === 'wasser') return null;
  cost[start] = 0;
  const open = [start];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
    const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (cur === goal) break;
    const cc = cur % W, cr = (cur - cc) / W;
    for (const [nc, nr] of H.neighbors(cc, cr, W, S.H)) {
      if (blocked(a, nc, nr, goal)) continue;
      const ni = nr * W + nc, nc2 = cost[cur] + TERRAIN[S.tiles[ni].t].move;
      if (nc2 < cost[ni]) { cost[ni] = nc2; prev[ni] = cur; open.push(ni); }
    }
  }
  if (goal === start || prev[goal] === -1) return null;
  const path = [];
  for (let cur = goal; cur !== start; cur = prev[cur]) path.unshift([cur % W, Math.floor(cur / W)]);
  return path;
}

export function reachable(a) {
  const W = S.W, N = W * S.H, cost = new Float64Array(N).fill(Infinity), out = new Set();
  const start = a.row * W + a.col; cost[start] = 0;
  const open = [start];
  while (open.length) {
    const cur = open.pop();
    if (cost[cur] >= a.moves) continue;
    const cc = cur % W, cr = (cur - cc) / W;
    for (const [nc, nr] of H.neighbors(cc, cr, W, S.H)) {
      const ni = nr * W + nc, t = S.tiles[ni];
      if (t.t === 'wasser') continue;
      const o = armyAt(nc, nr), ci = cityAt(nc, nr);
      if ((o && o.owner !== a.owner) || (ci && ci.owner !== a.owner)) { out.add(ni); continue; }
      const nc2 = cost[cur] + TERRAIN[t.t].move;
      if (nc2 < cost[ni]) { cost[ni] = nc2; out.add(ni); open.push(ni); }
    }
  }
  return out;
}

// Zieht die Armee entlang a.path. Liefert {battle}, {msg} oder {merged}
export function advance(a, opts = {}) {
  while (a.moves > 0 && a.path && a.path.length) {
    const [nc, nr] = a.path[0];
    const t = tile(nc, nr), other = armyAt(nc, nr), ocity = cityAt(nc, nr);
    const foeArmy = other && other.owner !== a.owner ? other : null;
    const foeCity = ocity && ocity.owner !== a.owner ? ocity : null;
    if (foeArmy || foeCity) {
      a.path = [];
      if (opts.noAttack) return { msg: 'Weg blockiert.' };
      const foe = (foeArmy || foeCity).owner;
      if (isCivil(a)) return { msg: 'Zivile Einheiten können nicht angreifen.' };
      if (rel(a.owner, foe) !== 'krieg') return { msg: `Kein Krieg mit ${natName(foe)}. Krieg erklären unter „Diplomatie“.`, peace: foe };
      const moves = a.moves;
      a.moves = 0;
      return { battle: { att: a, defArmy: foeArmy, city: foeCity, c: nc, r: nr, moves } };
    }
    const mc = TERRAIN[t.t].move;
    if (other && other !== a) {
      if (a.path.length === 1 || a.moves <= mc) {
        if (other.units.length + a.units.length > MAX_UNITS) { a.path = []; return { msg: 'Zusammenlegen nicht möglich: max. 10 Einheiten.' }; }
        if (other.general && a.general) { a.path = []; return { msg: 'Zwei Generäle können keine Armee teilen.' }; }
        other.units.push(...a.units);
        if (!other.general) other.general = a.general;
        other.moves = Math.min(other.moves, Math.max(0, a.moves - mc));
        removeArmy(a);
        return { merged: other };
      }
    }
    a.moves = Math.max(0, a.moves - mc);
    a.col = nc; a.row = nr; a.path.shift();
  }
  return null;
}

export function splitUnit(a, i) {
  if (a.units.length < 2) return { msg: 'Nur eine Einheit.' };
  const spot = H.neighbors(a.col, a.row, S.W, S.H).find(([c, r]) => tile(c, r).t !== 'wasser' && !armyAt(c, r) && !(cityAt(c, r) && cityAt(c, r).owner !== a.owner));
  if (!spot) return { msg: 'Kein freies Nachbarfeld.' };
  const [u] = a.units.splice(i, 1);
  const b = addArmy(a.owner, spot[0], spot[1], [u]);
  b.moves = 0;
  return { ok: true, army: b };
}

// ---------- Städte gründen ----------
export function canFoundAt(owner, c, r) {
  const t = tile(c, r);
  if (t.t === 'wasser' || t.t === 'berg') return 'Hier kann keine Stadt stehen.';
  if (S.cities.some(x => H.dist(x.col, x.row, c, r) <= 3)) return 'Zu nah an einer anderen Stadt (min. 4 Felder).';
  if (t.owner && t.owner !== owner) return 'Fremdes Gebiet.';
  return null;
}
export function foundCity(a) {
  const i = a.units.findIndex(u => u.cls === 'siedler');
  if (i < 0) return { msg: 'Kein Siedler.' };
  const why = canFoundAt(a.owner, a.col, a.row);
  if (why) return { msg: why };
  a.units.splice(i, 1);
  const city = addCity(a.owner, a.col, a.row, false);
  if (!a.units.length) removeArmy(a);
  recomputeTerritory();
  log(`${natName(a.owner)} gründet ${city.name}.`, a.owner === S.player);
  return { ok: true, city };
}

// ---------- Kampf-Hilfen ----------
export function garrisonUnits(city) {
  const n = S.nations[city.owner];
  const k = 1 + Math.floor(city.pop / 2) + (city.b.includes('burg') ? 1 : 0) + ((city.held || 0) > S.turn ? 2 : 0);
  const out = [];
  for (let i = 0; i < k; i++) out.push({ cls: i % 2 && n.techs.includes('bogenbau') ? 'fernkampf' : 'infanterie', era: n.era, hp: 1 });
  return out;
}
export function cityDefMult(city) {
  let m = 0.85; // Häuserkampf: Verteidiger in Städten sind immer etwas geschützt
  for (const b of city.b) if (BMAP[b].def) m = Math.min(m, BMAP[b].def);
  return m;
}
export function supplyRange(id) {
  let r = 2 + (hasTech(id, 'logistik') ? 2 : 0);
  if (hasBuildingAnywhere(id, 'eisenbahn')) r += 2;
  if (hasBuildingAnywhere(id, 'flugfeld')) r += 3;
  return r;
}
export function supplyDist(a) {
  let best = Infinity;
  for (let i = 0; i < S.tiles.length; i++) {
    if (S.tiles[i].owner !== a.owner) continue;
    const c = i % S.W, r = (i - c) / S.W, d = H.dist(c, r, a.col, a.row);
    if (d < best) best = d;
    if (!best) break;
  }
  return best;
}
export function supplyMult(a) {
  const d = supplyDist(a), rng = supplyRange(a.owner);
  return d <= rng ? 1 : Math.max(0.4, 1 - 0.15 * (d - rng));
}

export function unitPower(u) {
  const U = UNITS[u.cls];
  if (U.civil) return 0;
  return Math.sqrt(U.hp * U.atk / U.cd) * (1 + 0.5 * u.era) * u.hp;
}
export const armyPower = a => a.units.reduce((s, u) => s + unitPower(u), 0) * (a.general ? 1 + 0.05 * a.general.lvl : 1);
export const nationPower = id => S.armies.filter(a => a.owner === id).reduce((s, a) => s + armyPower(a), 0);
export function cityDefense(city) {
  const a = armyAt(city.col, city.row);
  const g = garrisonUnits(city).reduce((s, u) => s + unitPower(u), 0);
  return (g + (a && a.owner === city.owner ? armyPower(a) : 0)) / cityDefMult(city);
}

// Ergebnis einer Schlacht übernehmen. res.att / res.def = Lebensanteil je Einheit
export function applyBattle(ctx, res) {
  const a = ctx.att, d = ctx.defArmy, attN = a.owner, defN = d ? d.owner : ctx.city.owner;
  a.units.forEach((u, i) => (u.hp = res.att[i] ?? 0));
  a.units = a.units.filter(u => u.hp > 0.04);
  if (d) { d.units.forEach((u, i) => (u.hp = res.def[i] ?? 0)); d.units = d.units.filter(u => u.hp > 0.04); }
  if (a.general) addXp(a.general, res.winner === 0 ? 2 : 1);
  if (d && d.general) addXp(d.general, res.winner === 1 ? 2 : 1);
  const place = ctx.city ? ctx.city.name : `${TERRAIN[tile(ctx.c, ctx.r).t].name} (${ctx.c},${ctx.r})`;
  const involved = attN === S.player || defN === S.player;
  if (!a.units.length) removeArmy(a);
  if (d && !d.units.length) removeArmy(d);
  if (res.winner === 0) {
    log(`Schlacht bei ${place}: ${natName(attN)} siegt gegen ${natName(defN)}.`, involved);
    if (S.armies.includes(a) && !(d && S.armies.includes(d))) {
      if (ctx.city) captureCity(ctx.city, attN);
      a.col = ctx.c; a.row = ctx.r; a.path = [];
    }
  } else {
    log(`Schlacht bei ${place}: ${natName(defN)} hält stand gegen ${natName(attN)}${res.retreat ? ' (Rückzug)' : ''}.`, involved);
  }
}

export function captureCity(city, nid) {
  const old = city.owner;
  const civ = armyAt(city.col, city.row);
  if (civ && civ.owner === old) removeArmy(civ);
  city.owner = nid; city.pop = Math.max(1, city.pop - 1); city.growth = 0; city.bb = city.bu = true;
  city.held = S.turn + 6; // Besatzungstruppen sichern die Stadt einige Runden
  if (city.b.length) city.b.splice(Math.floor(Math.random() * city.b.length), 1);
  recomputeTerritory();
  log(`${city.name} wurde von ${natName(nid)} erobert!`, true);
  if (!S.cities.some(c => c.owner === old)) eliminate(old);
}

function eliminate(id) {
  S.nations[id].alive = false;
  S.armies = S.armies.filter(a => a.owner !== id);
  log(`${natName(id)} wurde besiegt.`, true);
  checkEnd();
}
export function checkEnd() {
  if (S.over) return;
  if (!S.nations[S.player].alive || !S.cities.some(c => c.owner === S.player)) S.over = 'lose';
  else if (NIDS.every(id => id === S.player || !S.nations[id].alive)) S.over = 'win';
}

// ---------- Diplomatie ----------
export function declareWar(a, b) {
  if (rel(a, b) === 'krieg') return;
  setRel(a, b, 'krieg');
  S.nations[a].warSince[b] = S.nations[b].warSince[a] = S.turn;
  log(`${natName(a)} erklärt ${natName(b)} den Krieg!`, true);
}
export function peaceLocked(a, b) { return (S.nations[a].lock[b] || 0) > S.turn || (S.nations[b].lock[a] || 0) > S.turn; }
export function makePeace(a, b) {
  if (peaceLocked(a, b)) return false;
  setRel(a, b, 'frieden');
  log(`${natName(a)} und ${natName(b)} schließen Frieden.`, true);
  return true;
}
export function startTrade(a, b) {
  setRel(a, b, 'handel');
  log(`${natName(a)} und ${natName(b)} schließen einen Handelsvertrag.`, a === S.player || b === S.player);
}
export function endTrade(a, b) { setRel(a, b, 'frieden'); log(`Handelsvertrag zwischen ${natName(a)} und ${natName(b)} beendet.`); }

// ---------- Atomwaffen ----------
export function buildNuke(city) {
  const id = city.owner;
  if (!city.b.includes('raketensilo')) return { msg: 'Braucht Raketensilo.' };
  if (!hasRes(id, 'uran')) return { msg: 'Braucht Uran im Gebiet.' };
  if (city.bu) return { msg: 'Diese Runde wurde hier schon produziert.' };
  if (!canPay(id, NUKE_COST)) return { msg: 'Nicht genug Geld oder Rohstoffe.' };
  pay(id, NUKE_COST); city.bu = true; S.nations[id].nukes++;
  if (id === S.player) log(`${city.name}: Atomrakete fertiggestellt.`);
  return { ok: true };
}
export function launchNuke(id, city) {
  const n = S.nations[id];
  if (n.nukes < 1) return { msg: 'Keine Atomrakete.' };
  if (rel(id, city.owner) !== 'krieg') return { msg: 'Nur gegen Kriegsgegner.' };
  n.nukes--;
  city.pop = Math.max(1, Math.ceil(city.pop / 3));
  city.b = city.b.filter(() => Math.random() < 0.5);
  for (const a of [...S.armies]) if (H.dist(a.col, a.row, city.col, city.row) <= 1) {
    a.units.forEach(u => (u.hp *= 0.3));
    a.units = a.units.filter(u => u.hp > 0.08);
    if (!a.units.length) removeArmy(a);
  }
  S.market = Math.max(0.4, S.market * 0.6);
  log(`☢ ${natName(id)} setzt eine Atomrakete gegen ${city.name} ein!`, true);
  for (const o of NIDS) {
    if (o === id || !S.nations[o].alive) continue;
    declareWar(o, id);
    S.nations[o].lock[id] = S.turn + 20;
    for (const p of NIDS) if (p !== o && p !== id && S.nations[p].alive && rel(o, p) === 'krieg') setRel(o, p, 'frieden');
  }
  log(`Die Welt verbündet sich gegen ${natName(id)} (20 Runden kein Frieden möglich).`, true);
  recomputeTerritory();
  return { ok: true };
}

// ---------- Rundenende ----------
export function processNation(id) {
  const n = S.nations[id];
  const inc = income(id);
  n.geld += inc.net; n.roh += inc.roh; n.rp += inc.forsch;
  if (!n.research) {
    // Forschungspunkte werden gesammelt, bis etwas gewählt ist
  } else {
    const t = TMAP[n.research];
    if (n.rp >= t.cost) {
      n.rp -= t.cost; n.techs.push(t.id); n.research = null;
      if (id === S.player) log(`Forschung abgeschlossen: ${t.name}.`, true);
      checkEra(id);
    }
  }
  for (const c of S.cities) if (c.owner === id) {
    c.growth += cityYield(c).wachs;
    if (c.growth >= growthNeed(c)) { c.growth = 0; c.pop++; if (id === S.player) log(`${c.name} wächst auf ${c.pop} Einwohner.`); }
  }
  for (const a of S.armies) if (a.owner === id) {
    const t = tile(a.col, a.row), inCity = cityAt(a.col, a.row);
    const heal = inCity && inCity.owner === id ? 0.25 : t.owner === id ? 0.15 : supplyMult(a) >= 1 ? 0.05 : 0;
    a.units.forEach(u => (u.hp = Math.min(1, u.hp + heal)));
  }
  if (n.geld < 0) {
    const armies = S.armies.filter(a => a.owner === id && !isCivil(a));
    if (armies.length) {
      const a = armies[Math.floor(Math.random() * armies.length)];
      const i = a.units.findIndex(u => !UNITS[u.cls].civil);
      if (i >= 0) { a.units.splice(i, 1); if (!a.units.length) removeArmy(a); }
      if (id === S.player) log('Kein Geld für Sold: Eine Einheit desertiert!', true);
    }
    n.geld = Math.max(n.geld, -50);
  }
}

export function updateMarket() {
  const wars = NIDS.reduce((s, a) => s + NIDS.filter(b => b > a && S.nations[a].alive && S.nations[b].alive && rel(a, b) === 'krieg').length, 0);
  S.market += (Math.random() - 0.5) * 0.16 + (1.0 - S.market) * 0.06 - wars * 0.015;
  S.market = Math.min(1.7, Math.max(0.4, S.market));
  S.marketHist.push(S.market);
  if (S.marketHist.length > 30) S.marketHist.shift();
}
