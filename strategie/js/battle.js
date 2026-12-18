// Echtzeit-Schlachten: Simulation, Auto-Berechnung und spielbare Ansicht
import { UNITS, ABILITIES, NATIONS, TERRAIN, ERAS } from './data.js';
import { S, tile, natMods, natName, garrisonUnits, cityDefMult, supplyMult, hasTech, unitName } from './state.js';
import { drawSymbol } from './symbols.js';

const FW = 1200, FH = 700, WALL_X = FW - 330;

function mkEnt(B, side, u, src, i, x, y) {
  const U = UNITS[u.cls], m = natMods(B.side[side].nid), ef = 1 + 0.5 * u.era;
  const max = U.hp * ef * (m.hp[u.cls] || 1);
  return { id: B.nextId++, side, cls: u.cls, era: u.era, x, y, hp: max * u.hp, max,
    atk: U.atk * ef * (m.atk[u.cls] || 1), range: U.range, minR: U.minRange || 0, splash: U.splash || 0,
    speed: U.speed, cdMax: U.cd, cd: Math.random() * U.cd, air: !!U.air, auto: !!U.auto,
    src, i, order: null, tgt: null, think: 0, buff: 0, sel: false, name: unitName(u) };
}

function genState(g, nid) {
  return g ? { name: g.name, ab: g.ab, lvl: g.lvl, cd: 6, era: S.nations[nid].era } : null;
}

const ROLE = { infanterie: 0, schnell: 0, fernkampf: 1, flak: 1, artillerie: 2, luft: 3, drohne: 3 };
const ROLE_X = [390, 290, 170, 240];

function spawn(B, side, units, src, xShift = 0) {
  const groups = [[], [], [], []];
  units.forEach((u, i) => { if (!UNITS[u.cls].civil) groups[ROLE[u.cls]].push([u, i]); });
  groups.forEach((g, role) => {
    g.forEach(([u, i], k) => {
      const y = FH / 2 + (k - (g.length - 1) / 2) * 62 + (role === 3 ? -20 : 0);
      const x0 = ROLE_X[role] + xShift;
      const x = side === 0 ? x0 : FW - x0;
      const e = mkEnt(B, side, u, src, i, x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 10);
      B.ents.push(e); B.all.push(e);
    });
  });
}

export function buildBattle(ctx) {
  const a = ctx.att, d = ctx.defArmy, city = ctx.city, t = tile(ctx.c, ctx.r);
  const attN = a.owner, defN = d ? d.owner : city.owner;
  const B = { t: 0, ents: [], all: [], fx: [], patches: [], terrain: t.t, city: city ? city.name : null,
    walls: city ? (city.b.includes('burg') ? 2 : city.b.includes('palisade') ? 1 : 0) : 0,
    side: [{ nid: attN, gen: genState(a.general, attN) }, { nid: defN, gen: genState(d && d.general, defN) }],
    engaged: false, done: false, winner: null, nextId: 1, aggr: [false, false], headless: false };
  let dm = TERRAIN[t.t].def;
  if (t.owner === defN) dm *= natMods(defN).homeDef;
  B.dm = [1, dm];
  B.wallM = city ? cityDefMult(city) : 1;
  B.am = [supplyMult(a), d ? supplyMult(d) : 1];
  B.gm = B.side.map(s => (s.gen ? 1 + 0.05 * s.gen.lvl : 1));
  B.jam = [hasTech(defN, 'stoersender'), hasTech(attN, 'stoersender')];
  spawn(B, 0, a.units, 'a');
  if (d) spawn(B, 1, d.units, 'd');
  if (city) spawn(B, 1, garrisonUnits(city), 'g', city && B.walls ? -60 : 0);
  // Geländeflecken
  const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
  const add = (k, n, r0, r1) => { for (let i = 0; i < n; i++) B.patches.push({ k, x: rnd(260, FW - 260), y: rnd(80, FH - 80), r: rnd(r0, r1) }); };
  if (t.t === 'wald') add('wald', 8, 45, 80);
  else if (t.t === 'huegel') { add('fels', 4, 45, 75); add('wald', 2, 35, 55); }
  else if (t.t === 'berg') add('fels', 7, 50, 85);
  else add('wald', 2, 30, 50);
  return B;
}

const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const canHit = (a, b) => (b.air ? ['fernkampf', 'flak', 'luft', 'drohne'].includes(a.cls) : true);
function vsMult(a, b) {
  if (b.air) return a.cls === 'flak' ? 3 : a.cls === 'fernkampf' ? 0.8 : 1;
  if (a.cls === 'flak') return 0.5;
  if (a.cls === 'schnell' && (b.cls === 'fernkampf' || b.cls === 'artillerie')) return 1.5;
  if (a.cls === 'infanterie' && b.cls === 'schnell') return 1.3;
  if (a.cls === 'fernkampf' && b.cls === 'schnell' && a.era >= 4) return 1.3;
  return 1;
}
const patchAt = (B, e) => B.patches.find(p => (p.x - e.x) ** 2 + (p.y - e.y) ** 2 < p.r * p.r);

function nearestTarget(B, e) {
  let best = null, bs = Infinity;
  for (const o of B.ents) {
    if (o.side === e.side || !canHit(e, o)) continue;
    let s = Math.sqrt(d2(e, o));
    if (e.minR && s < e.minR) s += 400;
    if (s < bs) { bs = s; best = o; }
  }
  return best;
}

function damage(B, e, t, base) {
  let dmg = base;
  if (t.side === 1) dmg *= B.dm[1] * (e.cls === 'artillerie' ? (1 + B.wallM) / 2 : B.wallM);
  const p = !t.air && patchAt(B, t);
  if (p) { if (p.k === 'wald' && e.range > 60) dmg *= 0.7; if (p.k === 'fels') dmg *= 0.8; }
  if (B.walls && t.side === 1 && !t.air && t.x > WALL_X && e.x < WALL_X) dmg *= 0.85;
  t.hp -= dmg;
}

function fire(B, e, t) {
  let dmg = e.atk * B.am[e.side] * B.gm[e.side] * (e.buff > 0 ? 1.4 : 1) * vsMult(e, t) * (0.85 + Math.random() * 0.3);
  if (e.cls === 'drohne' && B.jam[e.side]) dmg *= 0.6;
  damage(B, e, t, dmg);
  if (e.splash) for (const o of B.ents) if (o !== t && o.side === t.side && !o.air && d2(o, t) < e.splash ** 2) damage(B, e, o, dmg * 0.5);
  if (B.headless) return;
  if (e.range > 60) B.fx.push({ k: 'shot', x1: e.x, y1: e.y, x2: t.x, y2: t.y, t: 0, dur: e.splash ? 0.5 : 0.18, art: !!e.splash, c: NATIONS[B.side[e.side].nid].color });
  else B.fx.push({ k: 'hit', x: (e.x + t.x) / 2, y: (e.y + t.y) / 2, t: 0, dur: 0.18 });
  if (e.splash) B.fx.push({ k: 'boom', x: t.x, y: t.y, t: -0.5, dur: 0.45, r: e.splash });
}

export function useAbility(B, side, x, y) {
  const g = B.side[side].gen;
  if (!g || g.cd > 0) return false;
  if (g.ab === 'sturm') for (const e of B.ents) { if (e.side === side) e.buff = 8; }
  else if (g.ab === 'salve') {
    const R = 100, dmg = 35 * (1 + 0.5 * g.era) * (1 + 0.2 * (g.lvl - 1));
    for (const e of B.ents) if (e.side !== side && (e.x - x) ** 2 + (e.y - y) ** 2 < R * R) e.hp -= dmg * (e.side === 1 ? B.dm[1] * B.wallM : 1);
    if (!B.headless) for (let i = 0; i < 6; i++) B.fx.push({ k: 'boom', x: x + (Math.random() - 0.5) * 120, y: y + (Math.random() - 0.5) * 120, t: -i * 0.08, dur: 0.5, r: 55 });
  } else if (g.ab === 'sammeln') {
    for (const e of B.ents) if (e.side === side) e.hp = Math.min(e.max, e.hp + e.max * (0.2 + 0.05 * g.lvl));
    if (!B.headless) for (const e of B.ents) if (e.side === side) B.fx.push({ k: 'heal', x: e.x, y: e.y, t: 0, dur: 0.8 });
  }
  g.cd = 25;
  return true;
}

function aiAbility(B, side) {
  const g = B.side[side].gen;
  if (!g || g.cd > 0 || B.t < 4) return;
  const own = B.ents.filter(e => e.side === side), foe = B.ents.filter(e => e.side !== side);
  if (!own.length || !foe.length) return;
  if (g.ab === 'sammeln') {
    if (own.reduce((s, e) => s + e.hp / e.max, 0) / own.length < 0.6) useAbility(B, side);
  } else if (g.ab === 'sturm') {
    if (own.some(e => foe.some(f => d2(e, f) < 250 * 250))) useAbility(B, side);
  } else {
    let best = null, bn = 0;
    for (const f of foe) { const n = foe.filter(o => d2(o, f) < 100 * 100).length; if (n > bn) { bn = n; best = f; } }
    if (best && (bn >= 2 || B.t > 20)) useAbility(B, side, best.x, best.y);
  }
}

// hs = Seite des Menschen (0/1) oder -1 = beide KI
export function stepBattle(B, dt, hs) {
  if (B.done) return;
  B.t += dt;
  if (!B.engaged) {
    if (B.t > 14 || hs === 1) B.engaged = true;
    else outer: for (const e of B.ents) if (e.side === 0) for (const f of B.ents) if (f.side === 1 && d2(e, f) < 380 * 380) { B.engaged = true; break outer; }
  }
  B.side.forEach((s, i) => { if (s.gen) s.gen.cd -= dt; if (i !== hs) aiAbility(B, i); });

  for (const e of B.ents) {
    e.cd -= dt; if (e.buff > 0) e.buff -= dt;
    const ai = hs !== e.side || e.auto;
    let tx = null, ty = null;
    if (ai) {
      if (e.side === 1 && !B.engaged) e.tgt = null;
      else { e.think -= dt; if (e.think <= 0 || !e.tgt || e.tgt.hp <= 0) { e.tgt = nearestTarget(B, e); e.think = 0.6; } }
    } else {
      if (e.order && e.order.type === 'attack') {
        const t = B.ents.find(o => o.id === e.order.id);
        if (t && canHit(e, t)) e.tgt = t; else { e.order = null; e.tgt = null; }
      } else if (e.order && e.order.type === 'move') {
        e.tgt = null; tx = e.order.x; ty = e.order.y;
        if ((tx - e.x) ** 2 + (ty - e.y) ** 2 < 36) { e.order = null; tx = null; }
      }
      if (!e.order) {
        e.think -= dt;
        if (!e.tgt || e.tgt.hp <= 0 || e.think <= 0) {
          const n = nearestTarget(B, e);
          e.tgt = n && (B.aggr[e.side] || Math.sqrt(d2(e, n)) <= e.range + 90) ? n : null;
          e.think = 0.5;
        }
      }
    }
    const t = e.tgt;
    if (t && t.hp > 0 && !(e.order && e.order.type === 'move')) {
      const dd = Math.sqrt(d2(e, t)), rr = e.range + 16;
      if (dd > rr) { tx = t.x; ty = t.y; }
      else if (e.minR && dd < e.minR) { tx = e.x - (t.x - e.x); ty = e.y - (t.y - e.y); }
      else if (e.cd <= 0) { fire(B, e, t); e.cd = e.cdMax; }
    }
    if (tx !== null) {
      const dx = tx - e.x, dy = ty - e.y, dl = Math.hypot(dx, dy) || 1;
      let sp = e.speed * (e.buff > 0 ? 1.5 : 1);
      const p = !e.air && patchAt(B, e);
      if (p) sp *= p.k === 'wald' ? 0.6 : 0.5;
      if (B.walls && !e.air && e.side === 0 && Math.abs(e.x - WALL_X) < 14) sp *= 0.35;
      const step = Math.min(dl, sp * dt);
      e.x += dx / dl * step; e.y += dy / dl * step;
    }
  }
  // Abstand halten
  const es = B.ents;
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const a = es[i], b = es[j];
    if (a.air !== b.air) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy, min = a.air ? 24 : 30;
    if (dd < min * min && dd > 0.01) {
      const dl = Math.sqrt(dd), push = (min - dl) / 2;
      a.x -= dx / dl * push; a.y -= dy / dl * push; b.x += dx / dl * push; b.y += dy / dl * push;
    }
  }
  for (const e of es) { e.x = Math.max(20, Math.min(FW - 20, e.x)); e.y = Math.max(20, Math.min(FH - 20, e.y)); }
  const dead = B.ents.filter(e => e.hp <= 0);
  if (dead.length) {
    if (!B.headless) for (const e of dead) B.fx.push({ k: 'die', x: e.x, y: e.y, t: 0, dur: 0.6, c: NATIONS[B.side[e.side].nid].color });
    B.ents = B.ents.filter(e => e.hp > 0);
  }
  if (!B.headless) { for (const f of B.fx) f.t += dt; B.fx = B.fx.filter(f => f.t < f.dur); }
  const s0 = B.ents.some(e => e.side === 0), s1 = B.ents.some(e => e.side === 1);
  if (!s0 || !s1) { B.done = true; B.winner = s0 ? 0 : 1; }
}

function result(B, ctx, retreat = false) {
  const winner = retreat ? 1 : B.done ? B.winner : 1;
  const hpOf = (src, i) => { const e = B.all.find(x => x.src === src && x.i === i); return e ? Math.max(0, e.hp / e.max) : 0; };
  const side = (units, src, sideIdx) => {
    const fighters = units.map((u, i) => (UNITS[u.cls].civil ? null : hpOf(src, i)));
    const anyAlive = fighters.some(v => v !== null && v > 0.04);
    return units.map((u, i) => {
      if (UNITS[u.cls].civil) return anyAlive || (winner === sideIdx && !fighters.some(v => v !== null)) ? u.hp : 0;
      return fighters[i] * (retreat && sideIdx === 0 ? 0.85 : 1);
    });
  };
  return { winner, retreat, att: side(ctx.att.units, 'a', 0), def: ctx.defArmy ? side(ctx.defArmy.units, 'd', 1) : [] };
}

export function autoResolve(ctx) {
  const B = buildBattle(ctx);
  B.headless = true; B.aggr = [true, true];
  while (!B.done && B.t < 240) stepBattle(B, 0.1, -1);
  return result(B, ctx);
}

export function previewOdds(ctx) {
  let w = 0;
  const runs = 5;
  for (let i = 0; i < runs; i++) if (autoResolve(ctx).winner === 0) w++;
  return w / runs;
}

// ---------- Spielbare Schlacht ----------
export function playBattle(ctx, hs) {
  return new Promise(resolve => {
    const B = buildBattle(ctx);
    const me = B.side[hs], foe = B.side[1 - hs];
    const root = document.createElement('div');
    root.className = 'battle';
    const myG = me.gen, abName = myG ? ABILITIES[myG.ab].names[myG.era] : null;
    root.innerHTML = `
      <header class="bhead">
        <span class="bn" style="--c:${NATIONS[B.side[0].nid].color}">${natName(B.side[0].nid)}</span>
        <div class="bbar"><i id="bA"></i><i id="bD"></i></div>
        <span class="bn" style="--c:${NATIONS[B.side[1].nid].color}">${natName(B.side[1].nid)}</span>
      </header>
      <p class="bsub">${B.city ? 'Belagerung von ' + B.city : 'Gefecht im Gelände: ' + TERRAIN[B.terrain].name}
        · Du führst ${natName(me.nid)} (${hs === 0 ? 'Angreifer' : 'Verteidiger'})</p>
      <div class="bfield"><canvas></canvas><div class="bmsg" hidden></div></div>
      <footer class="bctl">
        <button data-a="all">Alle wählen</button>
        <button data-a="aggr">Angriff!</button>
        ${myG ? `<button data-a="ab" class="ab">${abName}</button>` : ''}
        <button data-a="pause">Pause</button>
        <button data-a="speed">Tempo 1×</button>
        <button data-a="auto">Automatisch beenden</button>
        ${hs === 0 ? '<button data-a="retreat" class="warn">Rückzug</button>' : ''}
      </footer>
      <p class="bhelp">Eigene Einheiten antippen oder einen Rahmen ziehen, dann auf ein Ziel tippen.
        ${myG ? `General ${myG.name} (Stufe ${myG.lvl}): ${ABILITIES[myG.ab].info}.` : ''}</p>`;
    document.body.appendChild(root);
    const cv = root.querySelector('canvas'), cx = cv.getContext('2d');
    const msg = root.querySelector('.bmsg'), abBtn = root.querySelector('[data-a=ab]');
    let paused = false, speed = 1, aiming = false, ended = false, last = performance.now(), raf = 0;
    let scale = 1, ox = 0, oy = 0, drag = null;

    function size() {
      const r = cv.parentElement.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
      scale = Math.min(r.width / FW, r.height / FH);
      ox = (r.width - FW * scale) / 2; oy = (r.height - FH * scale) / 2;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const ro = new ResizeObserver(size); ro.observe(cv.parentElement);
    size();

    const toField = ev => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left - ox) / scale, (ev.clientY - r.top - oy) / scale]; };
    const pick = (x, y, side) => B.ents.filter(e => side === undefined || e.side === side).find(e => (e.x - x) ** 2 + (e.y - y) ** 2 < 24 * 24);
    const mine = () => B.ents.filter(e => e.side === hs && !e.auto);

    cv.addEventListener('pointerdown', ev => {
      const [x, y] = toField(ev);
      drag = { x0: x, y0: y, x, y, moved: false, id: ev.pointerId };
      cv.setPointerCapture(ev.pointerId);
    });
    cv.addEventListener('pointermove', ev => {
      if (!drag) return;
      const [x, y] = toField(ev);
      drag.x = x; drag.y = y;
      if (Math.hypot(x - drag.x0, y - drag.y0) > 10) drag.moved = true;
    });
    cv.addEventListener('pointerup', ev => {
      if (!drag) return;
      const { x0, y0, x, y, moved } = drag;
      drag = null;
      if (ended) return;
      if (aiming) { if (useAbility(B, hs, x, y)) aiming = false; return; }
      if (moved) {
        const [ax, bx] = [Math.min(x0, x), Math.max(x0, x)], [ay, by] = [Math.min(y0, y), Math.max(y0, y)];
        const inBox = mine().filter(e => e.x >= ax && e.x <= bx && e.y >= ay && e.y <= by);
        if (inBox.length) { B.ents.forEach(e => (e.sel = false)); inBox.forEach(e => (e.sel = true)); }
        return;
      }
      const own = pick(x, y, hs);
      if (own && !own.auto) {
        if (!ev.shiftKey) B.ents.forEach(e => (e.sel = false));
        own.sel = !own.sel || !ev.shiftKey;
        return;
      }
      const sel = mine().filter(e => e.sel);
      if (!sel.length) return;
      const enemy = pick(x, y, 1 - hs);
      if (enemy) { sel.forEach(e => { if (canHit(e, enemy)) e.order = { type: 'attack', id: enemy.id }; }); B.fx.push({ k: 'ping', x: enemy.x, y: enemy.y, t: 0, dur: 0.4, c: '#ff4d3d' }); return; }
      const mx = sel.reduce((s, e) => s + e.x, 0) / sel.length, my = sel.reduce((s, e) => s + e.y, 0) / sel.length;
      sel.forEach(e => { e.order = { type: 'move', x: x + (e.x - mx) * 0.7, y: y + (e.y - my) * 0.7 }; e.tgt = null; });
      B.fx.push({ k: 'ping', x, y, t: 0, dur: 0.4, c: '#ffffff' });
    });

    root.querySelector('.bctl').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || ended) return;
      const a = b.dataset.a;
      if (a === 'all') mine().forEach(e => (e.sel = true));
      else if (a === 'aggr') { B.aggr[hs] = true; mine().forEach(e => { e.order = null; }); b.classList.add('on'); }
      else if (a === 'ab') {
        if (!myG || myG.cd > 0) return;
        if (myG.ab === 'salve') { aiming = !aiming; } else useAbility(B, hs);
      } else if (a === 'pause') { paused = !paused; b.textContent = paused ? 'Weiter' : 'Pause'; }
      else if (a === 'speed') { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; b.textContent = `Tempo ${speed}×`; }
      else if (a === 'auto') {
        B.headless = true; B.aggr = [true, true];
        while (!B.done && B.t < 400) stepBattle(B, 0.1, -1);
        B.headless = false; finish(false);
      } else if (a === 'retreat') finish(true);
    });

    function onKey(ev) {
      if (ended) return;
      if (ev.key === 'a' || ev.key === 'A') mine().forEach(e => (e.sel = true));
      if (ev.key === ' ') { paused = !paused; ev.preventDefault(); }
      if (ev.key === 'Escape') { aiming = false; B.ents.forEach(e => (e.sel = false)); }
    }
    window.addEventListener('keydown', onKey);

    function finish(retreat) {
      if (ended) return;
      ended = true;
      const res = result(B, ctx, retreat);
      const won = res.winner === hs;
      msg.hidden = false;
      msg.innerHTML = `<h2>${won ? 'Sieg!' : retreat ? 'Rückzug' : 'Niederlage'}</h2>
        <p>${won ? 'Das Schlachtfeld gehört dir.' : retreat ? 'Deine Truppen ziehen sich geordnet zurück.' : 'Deine Truppen wurden geschlagen.'}</p>
        <button class="primary">Zur Karte</button>`;
      msg.querySelector('button').onclick = () => {
        cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey);
        root.remove(); resolve(res);
      };
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!paused && !ended) {
        for (let i = 0; i < speed; i++) stepBattle(B, dt, hs);
        if (B.done) finish(false);
        else if (B.t > 400) { B.done = true; B.winner = 1; finish(false); }
      }
      draw();
      raf = requestAnimationFrame(frame);
    }

    function hpSum(side) { return B.ents.filter(e => e.side === side).reduce((s, e) => s + e.hp, 0); }
    const hp0 = [hpSum(0) || 1, hpSum(1) || 1];

    function draw() {
      const r = cv.parentElement.getBoundingClientRect();
      cx.clearRect(0, 0, r.width, r.height);
      cx.save(); cx.translate(ox, oy); cx.scale(scale, scale);
      const ground = { ebene: '#9fbf6a', wald: '#7fa45a', huegel: '#b7a872', berg: '#a39c8c', wasser: '#9fbf6a' }[B.terrain];
      cx.fillStyle = ground; cx.fillRect(0, 0, FW, FH);
      cx.strokeStyle = 'rgba(0,0,0,.05)'; cx.lineWidth = 1;
      for (let x = 0; x <= FW; x += 50) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, FH); cx.stroke(); }
      for (let y = 0; y <= FH; y += 50) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(FW, y); cx.stroke(); }
      for (const p of B.patches) {
        cx.fillStyle = p.k === 'wald' ? 'rgba(40,85,45,.55)' : 'rgba(110,104,96,.6)';
        cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill();
        if (p.k === 'wald') {
          cx.fillStyle = '#2b5a31';
          for (let k = 0; k < 6; k++) { const a = k * 1.05 + p.x, rr = p.r * 0.55; cx.beginPath(); cx.arc(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr, 9, 0, 7); cx.fill(); }
        } else {
          cx.fillStyle = '#7d776d';
          for (let k = 0; k < 4; k++) { const a = k * 1.6 + p.y, rr = p.r * 0.45; cx.beginPath(); cx.moveTo(p.x + Math.cos(a) * rr - 12, p.y + Math.sin(a) * rr + 8); cx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr - 12); cx.lineTo(p.x + Math.cos(a) * rr + 12, p.y + Math.sin(a) * rr + 8); cx.fill(); }
        }
      }
      if (B.walls) {
        cx.strokeStyle = B.walls === 2 ? '#5d564c' : '#7a5a35'; cx.lineWidth = B.walls === 2 ? 14 : 9;
        for (let y = 30; y < FH - 30; y += 90) { cx.beginPath(); cx.moveTo(WALL_X, y); cx.lineTo(WALL_X, y + 62); cx.stroke(); }
      }
      if (B.city) {
        cx.fillStyle = 'rgba(60,60,60,.25)';
        for (let i = 0; i < 9; i++) cx.fillRect(FW - 200 + (i % 3) * 55, 180 + Math.floor(i / 3) * 120, 40, 40 + (i * 13) % 30);
      }
      // Einheiten (Boden zuerst)
      for (const air of [false, true]) for (const e of B.ents) {
        if (e.air !== air) continue;
        const col = NATIONS[B.side[e.side].nid].color;
        if (e.sel) { cx.strokeStyle = '#fff'; cx.lineWidth = 3; cx.beginPath(); cx.arc(e.x, e.y, 22, 0, 7); cx.stroke(); }
        if (e.buff > 0) { cx.strokeStyle = 'rgba(255,220,90,.8)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(e.x, e.y, 25, 0, 7); cx.stroke(); }
        if (air) { cx.fillStyle = 'rgba(0,0,0,.18)'; cx.beginPath(); cx.ellipse(e.x + 8, e.y + 16, 14, 5, 0, 0, 7); cx.fill(); }
        drawSymbol(cx, e.cls, e.era, e.x, e.y, 34, 24, col, e.side === hs ? '#fff' : '#fff');
        const w = 30, f = Math.max(0, e.hp / e.max);
        cx.fillStyle = 'rgba(0,0,0,.45)'; cx.fillRect(e.x - w / 2, e.y - 21, w, 4);
        cx.fillStyle = f > 0.5 ? '#3ddc84' : f > 0.25 ? '#ffc23d' : '#ff4d3d'; cx.fillRect(e.x - w / 2, e.y - 21, w * f, 4);
        if (e.order && e.order.type === 'move' && e.side === hs) {
          cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.setLineDash([5, 5]); cx.lineWidth = 1.5;
          cx.beginPath(); cx.moveTo(e.x, e.y); cx.lineTo(e.order.x, e.order.y); cx.stroke(); cx.setLineDash([]);
        }
      }
      for (const f of B.fx) {
        if (f.t < 0) continue;
        const p = f.t / f.dur;
        if (f.k === 'shot') {
          if (f.art) {
            const x = f.x1 + (f.x2 - f.x1) * p, y = f.y1 + (f.y2 - f.y1) * p - Math.sin(p * Math.PI) * 80;
            cx.fillStyle = '#222'; cx.beginPath(); cx.arc(x, y, 4, 0, 7); cx.fill();
          } else {
            cx.strokeStyle = 'rgba(255,245,200,' + (1 - p) + ')'; cx.lineWidth = 2;
            const x = f.x1 + (f.x2 - f.x1) * p, y = f.y1 + (f.y2 - f.y1) * p;
            cx.beginPath(); cx.moveTo(x - (f.x2 - f.x1) * 0.12, y - (f.y2 - f.y1) * 0.12); cx.lineTo(x, y); cx.stroke();
          }
        } else if (f.k === 'hit') {
          cx.strokeStyle = 'rgba(255,255,255,' + (1 - p) + ')'; cx.lineWidth = 2;
          cx.beginPath(); cx.arc(f.x, f.y, 6 + p * 8, 0, 7); cx.stroke();
        } else if (f.k === 'boom') {
          cx.fillStyle = `rgba(255,${150 - p * 100},40,${0.7 * (1 - p)})`;
          cx.beginPath(); cx.arc(f.x, f.y, f.r * (0.4 + p * 0.8), 0, 7); cx.fill();
        } else if (f.k === 'die') {
          cx.fillStyle = `rgba(40,30,20,${0.5 * (1 - p)})`; cx.beginPath(); cx.arc(f.x, f.y, 10 + p * 18, 0, 7); cx.fill();
        } else if (f.k === 'heal') {
          cx.strokeStyle = `rgba(80,255,150,${1 - p})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(f.x, f.y, 10 + p * 20, 0, 7); cx.stroke();
        } else if (f.k === 'ping') {
          cx.strokeStyle = f.c; cx.globalAlpha = 1 - p; cx.lineWidth = 2; cx.beginPath(); cx.arc(f.x, f.y, 6 + p * 16, 0, 7); cx.stroke(); cx.globalAlpha = 1;
        }
      }
      if (drag && drag.moved && !aiming) {
        cx.strokeStyle = '#fff'; cx.lineWidth = 1.5; cx.setLineDash([6, 4]);
        cx.strokeRect(drag.x0, drag.y0, drag.x - drag.x0, drag.y - drag.y0); cx.setLineDash([]);
      }
      if (aiming) { cx.fillStyle = 'rgba(255,80,40,.12)'; cx.fillRect(0, 0, FW, FH); }
      cx.restore();
      root.querySelector('#bA').style.width = (50 * hpSum(0) / hp0[0]) + '%';
      root.querySelector('#bD').style.width = (50 * hpSum(1) / hp0[1]) + '%';
      if (abBtn && myG) {
        abBtn.disabled = myG.cd > 0;
        abBtn.textContent = myG.cd > 0 ? `${abName} (${Math.ceil(myG.cd)} s)` : aiming ? 'Ziel wählen …' : abName;
      }
    }
    raf = requestAnimationFrame(frame);
  });
}

export { ERAS };
