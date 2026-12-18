// Computergegner
import { UNITS, NATIONS } from './data.js';
import * as H from './hex.js';
import {
  S, NIDS, rel, nat, natName, hasTech, availableTechs, setResearch, availableBuildings, buyBuilding, recruit,
  reqUnit, unitCost, canPay, findPath, advance, armyPower, nationPower, cityDefense, cityAt, armyAt, canFoundAt,
  foundCity, declareWar, makePeace, startTrade, peaceLocked, buildNuke, launchNuke, hasRes, hireGeneral, log,
} from './state.js';

const PRIORITY = ['kaserne', 'markt', 'kornspeicher', 'bibliothek', 'schmiede', 'palisade', 'werkstatt', 'universitaet',
  'handelsposten', 'stall', 'burg', 'fabrik', 'bank', 'eisenbahn', 'artilleriewerk', 'labor', 'panzerwerk', 'flugfeld',
  'radar', 'boerse', 'cyberzentrum', 'drohnenbasis', 'raketensilo'];
const MIL_TECH = ['bogenbau', 'mathematik', 'reitkunst', 'ballistik', 'verbrennung', 'luftfahrt', 'ki', 'radar'];

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const enemiesOf = id => NIDS.filter(o => o !== id && S.nations[o].alive && rel(id, o) === 'krieg');

export function aiAcceptPeace(ai, other) {
  if (peaceLocked(ai, other)) return false;
  const my = nationPower(ai), th = nationPower(other);
  const since = S.turn - (S.nations[ai].warSince[other] || 0);
  return my < th * 1.2 || (since > 15 && Math.random() < 0.5);
}
export function aiAcceptTrade(ai, other) {
  if (rel(ai, other) !== 'frieden') return false;
  return nationPower(ai) < nationPower(other) * 1.5 && Math.random() < 0.75;
}

export async function runAI(id, hooks) {
  const n = nat(id);
  if (!n.alive) return;
  if (!n.research) {
    const av = availableTechs(id);
    if (av.length) {
      const war = enemiesOf(id).length > 0;
      av.sort((a, b) => (a.cost - (war && MIL_TECH.includes(a.id) ? 40 : 0)) - (b.cost - (war && MIL_TECH.includes(b.id) ? 40 : 0)));
      setResearch(id, av[0].id);
    }
  }
  await diplomacy(id, hooks);
  economy(id);
  await armies(id, hooks);
}

async function diplomacy(id, hooks) {
  const n = nat(id);
  for (const o of NIDS) {
    if (o === id || !S.nations[o].alive || !n.alive) continue;
    const r = rel(id, o), my = nationPower(id), th = nationPower(o);
    if (r !== 'krieg') {
      if ((n.lock[o] || 0) > S.turn) { declareWar(id, o); continue; }
      const ratio = my / Math.max(1, th);
      const early = S.nations[o].human ? 40 : 30;
      const p = S.turn < early ? 0 : ratio > 1.5 ? 0.1 : ratio > 1.15 ? 0.04 : S.turn > 50 ? 0.012 : 0;
      if (Math.random() < p) {
        declareWar(id, o);
        if (S.nations[o].human) hooks.toast(`${natName(id)} erklärt dir den Krieg!`, true);
      } else if (r === 'frieden' && hasTech(id, 'handel') && Math.random() < 0.08 && S.turn - (n.lastAsk[o] || -99) > 10) {
        n.lastAsk[o] = S.turn;
        if (S.nations[o].human) {
          const ans = await hooks.ask(`Angebot von ${natName(id)}`, `${natName(id)} bietet einen Handelsvertrag an. Beide Seiten bekommen jede Runde zusätzliches Geld.`,
            [{ id: 'yes', label: 'Annehmen', primary: true }, { id: 'no', label: 'Ablehnen' }]);
          if (ans === 'yes') startTrade(id, o);
        } else if (aiAcceptTrade(o, id)) startTrade(id, o);
      }
    } else {
      const since = S.turn - (n.warSince[o] || 0);
      if (since > 8 && my < th * 0.75 && !peaceLocked(id, o) && Math.random() < 0.3 && S.turn - (n.lastAsk[o] || -99) > 5) {
        n.lastAsk[o] = S.turn;
        if (S.nations[o].human) {
          const ans = await hooks.ask(`Friedensangebot`, `${natName(id)} bietet Frieden an.`,
            [{ id: 'yes', label: 'Frieden schließen', primary: true }, { id: 'no', label: 'Weiterkämpfen' }]);
          if (ans === 'yes') makePeace(id, o);
        } else if (aiAcceptPeace(o, id)) makePeace(id, o);
      }
      // Atomschlag als letztes Mittel
      if (n.nukes > 0 && (my < th * 0.8 || Math.random() < 0.15)) {
        const target = S.cities.filter(c => c.owner === o).sort((a, b) => b.pop - a.pop)[0];
        if (target && launchNuke(id, target).ok && S.nations[o].human) hooks.toast(`☢ ${natName(id)} hat ${target.name} mit einer Atomrakete getroffen!`, true);
      }
    }
  }
}

function pickUnitClass(id, city) {
  const enemyAir = enemiesOf(id).some(o => S.armies.some(a => a.owner === o && a.units.some(u => UNITS[u.cls].air)));
  const w = { infanterie: 3, fernkampf: 2, schnell: 3, artillerie: 1.5, flak: enemyAir ? 2 : 0.2, luft: 2.5, drohne: 3 };
  const cands = Object.keys(w).filter(c => !reqUnit(city, c) && canPay(id, unitCost(id, c, nat(id).era)));
  if (!cands.length) return null;
  let sum = cands.reduce((s, c) => s + w[c], 0), x = Math.random() * sum;
  for (const c of cands) { x -= w[c]; if (x <= 0) return c; }
  return cands[0];
}

function economy(id) {
  const n = nat(id);
  const cities = S.cities.filter(c => c.owner === id);
  const war = enemiesOf(id).length > 0;
  let units = S.armies.filter(a => a.owner === id).reduce((s, a) => s + a.units.filter(u => !UNITS[u.cls].civil).length, 0);
  const want = 3 + cities.length * 2 + n.era * 2 + (war ? 4 : 0) + Math.floor(Math.max(0, n.geld - 150) / 120);
  const settling = S.armies.some(a => a.owner === id && a.units.some(u => u.cls === 'siedler'));
  for (const c of shuffle([...cities])) {
    if (!c.bu && !settling && cities.length < 3 + n.era && S.turn < 150 && c.pop >= 3 && Math.random() < 0.5) recruit(c, 'siedler');
    if (!c.bu && units < want) { const cls = pickUnitClass(id, c); if (cls && recruit(c, cls).ok) units++; }
    if (!c.bb) {
      const av = availableBuildings(c).map(b => b.id);
      const reserve = war ? 0.3 : 0.1;
      for (const bid of PRIORITY) {
        if (!av.includes(bid)) continue;
        if (bid === 'raketensilo' && !hasRes(id, 'uran')) continue;
        const def = availableBuildings(c).find(b => b.id === bid);
        if (n.geld - def.g >= n.geld * reserve && n.roh >= def.r) buyBuilding(c, bid);
        break;
      }
    }
    if (c.b.includes('raketensilo') && n.nukes < 2 && !c.bu && war) buildNuke(c);
    if (c.capital && c.orig === id && Math.random() < 0.3) hireGeneral(c);
  }
}

function bestCitySpot(a) {
  let best = null, bs = -Infinity;
  for (let r = 0; r < S.H; r++) for (let c = 0; c < S.W; c++) {
    const d = H.dist(c, r, a.col, a.row);
    if (d > 9 || canFoundAt(a.owner, c, r)) continue;
    let land = 0, res = 0;
    for (const [nc, nr] of H.neighbors(c, r, S.W, S.H)) {
      const t = S.tiles[nr * S.W + nc];
      if (t.t !== 'wasser') land++;
      if (t.res) res++;
    }
    const s = land * 0.6 + res * 2 - d * 0.8 + (S.tiles[r * S.W + c].t === 'huegel' ? 1 : 0);
    if (s > bs) { bs = s; best = [c, r]; }
  }
  return best;
}

async function goTo(a, c, r, hooks, noAttack = false) {
  const p = findPath(a, c, r);
  if (!p) return null;
  a.path = p;
  const res = advance(a, { noAttack });
  if (res && res.battle) await hooks.fight(res.battle);
  return res;
}

async function armies(id, hooks) {
  const mine = S.armies.filter(a => a.owner === id);
  const foes = enemiesOf(id);
  for (const a of mine) {
    if (!S.armies.includes(a) || a.moves <= 0) continue;
    if (a.units.some(u => u.cls === 'siedler')) {
      if (!canFoundAt(id, a.col, a.row) && a.units.length === 1) { foundCity(a); continue; }
      const spot = bestCitySpot(a);
      if (spot) {
        if (spot[0] === a.col && spot[1] === a.row) foundCity(a);
        else { await goTo(a, spot[0], spot[1], hooks, true); if (S.armies.includes(a) && spot[0] === a.col && spot[1] === a.row && a.units.length) foundCity(a); }
      }
      continue;
    }
    const home = cityAt(a.col, a.row);
    const power = armyPower(a);
    if (!foes.length) {
      if (!home) {
        const own = S.cities.filter(c => c.owner === id).sort((x, y) => H.dist(x.col, x.row, a.col, a.row) - H.dist(y.col, y.row, a.col, a.row));
        const target = own.find(c => !armyAt(c.col, c.row) || armyAt(c.col, c.row).owner === id);
        if (target) await goTo(a, target.col, target.row, hooks, true);
      }
      continue;
    }
    // Krieg: Ziele bewerten
    const targets = [];
    for (const c of S.cities) if (foes.includes(c.owner)) targets.push({ c: c.col, r: c.row, def: cityDefense(c), city: true });
    for (const b of S.armies) if (foes.includes(b.owner) && !cityAt(b.col, b.row)) targets.push({ c: b.col, r: b.row, def: armyPower(b), city: false });
    let best = null, bs = Infinity;
    for (const t of targets) {
      const d = H.dist(t.c, t.r, a.col, a.row);
      if (t.def * (t.city ? 1.1 : 1.15) > power) continue;
      const s = d + t.def / Math.max(1, power) * 4 - (t.city ? 2 : 0);
      if (s < bs) { bs = s; best = t; }
    }
    const minStrike = 4 + Math.floor(nat(id).era / 2);
    const threat = home && S.armies.some(b => foes.includes(b.owner) && H.dist(b.col, b.row, a.col, a.row) <= 2 && armyPower(b) > power * 0.7);
    if (best && (a.units.length >= minStrike || H.dist(best.c, best.r, a.col, a.row) <= 1) && !threat) {
      await goTo(a, best.c, best.r, hooks);
    } else if (!home) {
      // sammeln: zur nächsten eigenen Stadt mit Armee
      const own = S.cities.filter(c => c.owner === id).sort((x, y) => H.dist(x.col, x.row, a.col, a.row) - H.dist(y.col, y.row, a.col, a.row));
      if (own[0]) await goTo(a, own[0].col, own[0].row, hooks, true);
    }
  }
}

export { log, NATIONS };
