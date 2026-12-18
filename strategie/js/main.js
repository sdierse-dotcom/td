// Start, Eingabe, Rundenablauf
import { NATIONS, TERRAIN } from './data.js';
import {
  S, setS, NIDS, newGame, tile, cityAt, armyAt, cityById, armyById, armyVisible, isCivil, natName, rel, log,
  findPath, advance, reachable, updateVisibility, recomputeTerritory, revealAll, maxMoves, processNation, updateMarket,
  checkEnd, applyBattle, removeArmy, armyPower, cityDefense, buyBuilding, recruit, hireGeneral, buildNuke, launchNuke,
  setResearch, declareWar, makePeace, startTrade, endTrade, foundCity, splitUnit, modernize,
} from './state.js';
import * as R from './render.js';
import * as UI from './ui.js';
import { autoResolve, playBattle, previewOdds } from './battle.js';
import { runAI, aiAcceptPeace, aiAcceptTrade } from './ai.js';
import { unitIcon } from './icons.js';

const SAVE = 'zeitenfront-save-v1';
const $ = UI.$;
let tab = 'auswahl', sel = null, busy = false;
const ui = { reach: null, reachFoe: null, path: null, pathFrom: null, hover: null, selHex: null };
const cv = $('#map'), cx = cv.getContext('2d');
let cw = 0, ch = 0, dpr = 1;

// ---------- Zeichnen ----------
function resize() {
  const r = cv.parentElement.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1; cw = r.width; ch = r.height;
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  if (S) R.clampCam(cw, ch);
}
const mapRO = new ResizeObserver(resize);
mapRO.observe(cv.parentElement);
function loop() {
  if (S) { cx.setTransform(dpr, 0, 0, dpr, 0, 0); R.draw(cx, cw, ch, ui); drawRadar(performance.now()); }
  requestAnimationFrame(loop);
}

function centerOn(c, r) {
  const [x, y] = R.pos(c, r);
  R.cam.x = cw / 2 - x * R.cam.z; R.cam.y = ch / 2 - y * R.cam.z;
  R.clampCam(cw, ch);
}

// ---------- Oberfläche ----------
function updateSelUI() {
  ui.reach = ui.reachFoe = null; ui.selHex = null;
  if (!sel) return;
  if (sel.kind === 'army') {
    const a = armyById(sel.id);
    if (!a) { sel = null; return; }
    ui.selHex = [a.col, a.row];
    if (a.owner === S.player && a.moves > 0) {
      ui.reach = reachable(a);
      ui.reachFoe = new Set([...ui.reach].filter(i => {
        const c = i % S.W, r = (i - c) / S.W, o = armyAt(c, r), ci = cityAt(c, r);
        return (o && o.owner !== S.player && armyVisible(o)) || (ci && ci.owner !== S.player);
      }));
    }
  } else if (sel.kind === 'city') {
    const c = cityById(sel.id); if (c) ui.selHex = [c.col, c.row];
  } else if (sel.kind === 'tile') ui.selHex = [sel.c, sel.r];
}
function refresh() {
  if (!S || S.preview) return;
  updateSelUI();
  UI.renderTop();
  UI.renderPanel(tab, sel);
  document.documentElement.style.setProperty('--nat', NATIONS[S.player].color);
  document.documentElement.style.setProperty('--natInk', S.player === 'chn' ? '#1d1600' : '#fff');
}
function select(s) { sel = s; tab = 'auswahl'; ui.path = null; refresh(); }

// ---------- Eingabe Karte ----------
const ptrs = new Map();
let down = null, pinch = null, lastHover = '';
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (ptrs.size === 1) down = { x: e.offsetX, y: e.offsetY, cx: R.cam.x, cy: R.cam.y, moved: false, right: e.button === 2 };
  else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: R.cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: R.cam.x, cy: R.cam.y };
    if (down) down.moved = true;
  }
});
cv.addEventListener('pointermove', e => {
  if (!S) return;
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (pinch && ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    const z = Math.max(0.4, Math.min(2.2, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
    const wx = (pinch.mx - pinch.cx) / pinch.z, wy = (pinch.my - pinch.cy) / pinch.z;
    R.cam.z = z; R.cam.x = (a.x + b.x) / 2 - wx * z; R.cam.y = (a.y + b.y) / 2 - wy * z;
    R.clampCam(cw, ch);
    return;
  }
  if (down && ptrs.size === 1) {
    const dx = e.offsetX - down.x, dy = e.offsetY - down.y;
    if (!down.moved && Math.hypot(dx, dy) > 7) down.moved = true;
    if (down.moved) { R.cam.x = down.cx + dx; R.cam.y = down.cy + dy; R.clampCam(cw, ch); }
  }
  const hex = R.screenToHex(e.offsetX, e.offsetY);
  const key = hex ? hex.join(',') : '';
  if (key !== lastHover) {
    lastHover = key; ui.hover = hex; UI.hoverInfo(hex);
    const a = sel && sel.kind === 'army' ? armyById(sel.id) : null;
    if (a && a.owner === S.player && hex && e.pointerType === 'mouse' && !(hex[0] === a.col && hex[1] === a.row)) {
      ui.path = findPath(a, hex[0], hex[1]); ui.pathFrom = [a.col, a.row];
    } else ui.path = null;
  }
});
function endPtr(e) {
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (down && !down.moved && ptrs.size === 0) tap(R.screenToHex(e.offsetX, e.offsetY), down.right);
  if (ptrs.size === 0) down = null;
}
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; down = null; });
cv.addEventListener('wheel', e => {
  e.preventDefault();
  zoomAt(e.offsetX, e.offsetY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
}, { passive: false });
function zoomAt(x, y, f) {
  const z = Math.max(0.4, Math.min(2.2, R.cam.z * f));
  const wx = (x - R.cam.x) / R.cam.z, wy = (y - R.cam.y) / R.cam.z;
  R.cam.z = z; R.cam.x = x - wx * z; R.cam.y = y - wy * z;
  R.clampCam(cw, ch);
}
document.querySelector('.zoom').addEventListener('click', e => {
  const b = e.target.closest('button'); if (b) zoomAt(cw / 2, ch / 2, +b.dataset.z);
});

async function tap(hex, right) {
  if (!S || S.preview || busy || !hex) return;
  const [c, r] = hex, t = tile(c, r);
  const city = t.seen ? cityAt(c, r) : null, army0 = armyAt(c, r), army = army0 && armyVisible(army0) ? army0 : null;
  const selA = sel && sel.kind === 'army' ? armyById(sel.id) : null;
  const mine = selA && selA.owner === S.player ? selA : null;
  if (mine && !(c === mine.col && r === mine.row)) {
    if (!right && army && army.owner === S.player) return select({ kind: 'army', id: army.id });
    if (!right && !army && city && city.owner === S.player && mine.moves <= 0) return select({ kind: 'city', id: city.id });
    return orderMove(mine, c, r);
  }
  if (army && city && army.owner === city.owner) {
    if (sel && sel.kind === 'army' && sel.id === army.id) return select({ kind: 'city', id: city.id });
    return select({ kind: 'army', id: army.id });
  }
  if (army) return select({ kind: 'army', id: army.id });
  if (city) return select({ kind: 'city', id: city.id });
  select({ kind: 'tile', c, r });
}

async function orderMove(a, c, r) {
  const p = findPath(a, c, r);
  if (!p) { UI.toast('Kein Weg dorthin.'); return; }
  a.path = p;
  if (a.moves <= 0) { UI.toast('Marschbefehl gespeichert – die Armee zieht nächste Runde los.'); refresh(); return; }
  await handleMove(a, advance(a));
}

async function handleMove(a, res) {
  if (res && res.peace) {
    const foe = res.peace;
    const ans = await UI.ask('Kein Krieg', `Mit ${natName(foe)} herrscht ${rel(S.player, foe) === 'handel' ? 'ein Handelsvertrag' : 'Frieden'}. Willst du den Krieg erklären und angreifen?`,
      [{ id: 'war', label: 'Krieg erklären', primary: true }, { id: 'no', label: 'Abbrechen' }]);
    if (ans === 'war') {
      declareWar(S.player, foe);
      const last = ui.lastTarget;
      if (last) { a.path = findPath(a, last[0], last[1]) || []; res = advance(a); }
    } else res = null;
  }
  if (res && res.msg && !res.peace) UI.toast(res.msg);
  if (res && res.battle) await fight(res.battle);
  if (res && res.merged) sel = { kind: 'army', id: res.merged.id };
  updateVisibility(); refresh(); save();
}

// ---------- Schlachten ----------
async function fight(ctx) {
  let d = ctx.defArmy;
  const defN = d ? d.owner : ctx.city.owner, attN = ctx.att.owner;
  const meInvolved = attN === S.player || defN === S.player;
  if (d && isCivil(d) && !ctx.city) {
    removeArmy(d); ctx.att.col = ctx.c; ctx.att.row = ctx.r;
    log(`${natName(attN)} überrennt Siedler von ${natName(defN)}.`, meInvolved);
    return;
  }
  if (d && isCivil(d)) { ctx = { ...ctx, defArmy: null }; d = null; }
  const hs = attN === S.player ? 0 : defN === S.player ? 1 : -1;
  let res;
  if (hs >= 0) {
    if (hs === 1) centerOn(ctx.c, ctx.r);
    const odds = previewOdds(ctx), mine = hs === 0 ? odds : 1 - odds;
    const attStr = Math.round(armyPower(ctx.att)), defStr = Math.round(ctx.city ? cityDefense(ctx.city) : armyPower(d));
    const place = ctx.city ? ctx.city.name : TERRAIN[tile(ctx.c, ctx.r).t].name;
    const title = hs === 0 ? `Angriff: ${place}` : `${natName(attN)} greift ${place} an!`;
    const text = `<b>${UI.esc(natName(attN))}</b> (Stärke ${attStr}) gegen <b>${UI.esc(natName(defN))}</b> (Stärke ${defStr}${ctx.city ? ', mit Stadtgarnison' : ''}).<br>
      Deine Siegchance laut Schnellrechnung: <b>${Math.round(mine * 100)} %</b>. Selbst gesteuert kannst du das Ergebnis verbessern.`;
    const btns = [{ id: 'play', label: 'Selbst kämpfen', primary: true }, { id: 'auto', label: 'Automatisch berechnen' }];
    if (hs === 0) btns.push({ id: 'cancel', label: 'Abbrechen' });
    const choice = await UI.ask(title, text, btns);
    if (choice === 'cancel') { ctx.att.moves = ctx.moves || 0; return; }
    res = choice === 'play' ? await playBattle(ctx, hs) : autoResolve(ctx);
    if (choice === 'auto') UI.toast(res.winner === hs ? 'Sieg in der Schlacht!' : 'Die Schlacht ging verloren.', true);
  } else res = autoResolve(ctx);
  applyBattle(ctx, res);
  updateVisibility();
  refresh();
  if (S.over) showEnd();
}

// ---------- Runde ----------
async function endTurn() {
  if (!S || S.preview || busy || S.over) return;
  busy = true;
  const btn = $('#endTurn');
  btn.disabled = true; btn.textContent = 'Gegner ziehen …';
  sel = null; ui.path = null; refresh();
  const hooks = { fight, ask: UI.ask, toast: UI.toast };
  try {
    for (const id of NIDS) {
      if (id === S.player || !S.nations[id].alive) continue;
      await runAI(id, hooks);
      if (S.over) break;
    }
    if (!S.over) {
      for (const id of NIDS) if (S.nations[id].alive) processNation(id);
      updateMarket();
      S.turn++;
      for (const c of S.cities) { c.bb = false; c.bu = false; }
      recomputeTerritory();
      for (const a of S.armies) a.moves = maxMoves(a);
      for (const a of S.armies.filter(x => x.owner === S.player && x.path && x.path.length)) {
        const res = advance(a, { noAttack: true });
        if (res && res.merged) continue;
      }
      updateVisibility();
      checkEnd();
    }
  } catch (err) {
    console.error(err);
    UI.toast('Fehler im Rundenablauf: ' + err.message, true);
  }
  busy = false;
  btn.disabled = false; btn.textContent = 'Runde beenden';
  refresh(); save();
  if (S.over) return showEnd();
  if (!S.nations[S.player].research && S.nations[S.player].techs.length < 22) UI.toast('Tipp: Wähle eine Forschung (Tab „Forschung“).');
}

// ---------- Aktionen in der Seitenleiste ----------
$('#panelBody').addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b || busy || !S || S.preview) return;
  if (b.classList.contains('off')) { UI.toast(b.dataset.why); return; }
  const act = b.dataset.act, id = b.dataset.id;
  const city = sel && sel.kind === 'city' ? cityById(sel.id) : null;
  const army = sel && sel.kind === 'army' ? armyById(sel.id) : null;
  let r = null;
  switch (act) {
    case 'build': r = buyBuilding(city, id); break;
    case 'recruit': r = recruit(city, id); if (r.ok) updateVisibility(); break;
    case 'general': r = hireGeneral(city); break;
    case 'buildnuke': r = buildNuke(city); break;
    case 'nuke': {
      const target = cityById(+id);
      const ans = await UI.ask('Atomschlag', `Wirklich eine Atomrakete auf ${UI.esc(target.name)} abfeuern? Die Stadt wird verwüstet, Armeen in der Nähe schwer getroffen – und alle anderen Nationen verbünden sich gegen dich.`,
        [{ id: 'yes', label: 'Abfeuern' }, { id: 'no', label: 'Abbrechen', primary: true }]);
      if (ans === 'yes') { r = launchNuke(S.player, target); if (r.ok) UI.toast(`☢ ${target.name} getroffen.`, true); }
      break;
    }
    case 'research': setResearch(S.player, id); break;
    case 'war': {
      const ans = await UI.ask('Krieg erklären', `Willst du ${UI.esc(natName(id))} wirklich den Krieg erklären?`, [{ id: 'yes', label: 'Krieg erklären' }, { id: 'no', label: 'Abbrechen', primary: true }]);
      if (ans === 'yes') declareWar(S.player, id);
      break;
    }
    case 'peace':
      if (aiAcceptPeace(id, S.player)) { makePeace(S.player, id); UI.toast(`${natName(id)} nimmt den Frieden an.`, true); }
      else UI.toast(`${natName(id)} lehnt ab.`);
      S.nations[id].lastAsk[S.player] = S.turn;
      break;
    case 'trade':
      if (aiAcceptTrade(id, S.player)) { startTrade(S.player, id); UI.toast(`Handelsvertrag mit ${natName(id)}!`, true); }
      else UI.toast(`${natName(id)} lehnt den Handel ab.`);
      break;
    case 'endtrade': endTrade(S.player, id); break;
    case 'found': r = foundCity(army); if (r.ok) { sel = { kind: 'city', id: r.city.id }; updateVisibility(); } break;
    case 'split': r = splitUnit(army, +id); break;
    case 'modernize': r = modernize(army); break;
    case 'stop': if (army) army.path = []; break;
    case 'deselect': sel = null; break;
    case 'goto-city': { const c = cityById(+id); if (c) { centerOn(c.col, c.row); sel = { kind: 'city', id: c.id }; } break; }
    case 'goto-army': { const a = armyById(+id); if (a) { centerOn(a.col, a.row); sel = { kind: 'army', id: a.id }; } break; }
    case 'next-army': nextArmy(); return;
  }
  if (r && r.msg) UI.toast(r.msg);
  refresh(); save();
});
document.querySelector('.tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  tab = b.dataset.tab; refresh();
});
$('#endTurn').addEventListener('click', endTurn);
$('#menuBtn').addEventListener('click', async () => {
  if (busy) return;
  const ans = await UI.ask('Menü', 'Der Spielstand wird nach jeder Runde automatisch in diesem Browser gespeichert.',
    [{ id: 'back', label: 'Weiterspielen', primary: true }, { id: 'new', label: 'Neues Spiel' }]);
  if (ans === 'new') showStart();
});

function nextArmy() {
  const list = S.armies.filter(a => a.owner === S.player && a.moves > 0 && !(a.path && a.path.length));
  if (!list.length) { UI.toast('Alle Armeen haben gezogen.'); return; }
  const cur = sel && sel.kind === 'army' ? list.findIndex(a => a.id === sel.id) : -1;
  const a = list[(cur + 1) % list.length];
  centerOn(a.col, a.row); select({ kind: 'army', id: a.id });
}

window.addEventListener('keydown', e => {
  if (!S || S.preview || busy || !$('#dialog').hidden || document.querySelector('.battle')) return;
  if (e.target.closest('input,textarea')) return;
  if (e.key === 'Enter') { e.preventDefault(); endTurn(); }
  else if (e.key === 'Escape') { sel = null; ui.path = null; refresh(); }
  else if (e.key === ' ') { e.preventDefault(); nextArmy(); }
  else if (['1', '2', '3', '4'].includes(e.key)) { tab = ['auswahl', 'forschung', 'diplomatie', 'chronik'][+e.key - 1]; refresh(); }
});

// ---------- Start, Ende, Speichern ----------
function save() {
  if (!S || S.preview) return;
  try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) { /* ignorieren */ }
}
function loadSaved() {
  try { const t = localStorage.getItem(SAVE); return t ? JSON.parse(t) : null; } catch (e) { return null; }
}
function begin(state) {
  setS(state);
  delete S.preview;
  R.resetBase();
  recomputeTerritory();
  updateVisibility();
  $('#start').hidden = true; $('#end').hidden = true;
  sel = null; tab = 'auswahl';
  resize();
  R.cam.z = Math.max(0.7, Math.min(1.25, cw / 900));
  const cap = S.cities.find(c => c.owner === S.player);
  if (cap) centerOn(cap.col, cap.row);
  refresh(); save();
}

function showStart() {
  const saved = loadSaved();
  setS(newGame('usa'));
  S.preview = true;
  revealAll(); R.resetBase(); resize();
  R.cam.z = Math.max(0.5, Math.min(1.1, Math.max(cw / R.mapW(), ch / R.mapH())));
  R.cam.x = (cw - R.mapW() * R.cam.z) / 2; R.cam.y = (ch - R.mapH() * R.cam.z) / 2;
  const el = $('#start');
  el.hidden = false;
  el.querySelector('.cards').innerHTML = Object.entries(NATIONS).map(([id, n]) => `
    <button class="ncard" data-nation="${id}" style="--c:${n.color}">
      <span class="emblem screen-in"><img src="${unitIcon(...EMBLEM[id], n.color, n.dark)}" alt=""></span><b>${n.name}</b>
      <ul>${n.traits.map(t => `<li>${t}</li>`).join('')}</ul>
      <span class="go">Als ${n.name} spielen</span>
    </button>`).join('');
  menu('main');
  const cont = el.querySelector('#continue');
  cont.hidden = !(saved && !saved.over);
  if (saved && !saved.over) cont.textContent = `Weiterspielen: ${NATIONS[saved.player].name}, Runde ${saved.turn}`;
  cont.onclick = () => begin(saved);
}
const EMBLEM = { usa: ['luft', 4], rus: ['artillerie', 3], chn: ['infanterie', 2] };
function menu(which) {
  $('#mainMenu').hidden = which !== 'main';
  $('#pickNation').hidden = which !== 'new';
  $('#howTo').hidden = which !== 'how';
}
$('#start').addEventListener('click', e => {
  const b = e.target.closest('[data-nation]');
  if (b) return begin(newGame(b.dataset.nation));
  const m = e.target.closest('[data-menu]');
  if (m) menu(m.dataset.menu === 'back' ? 'main' : m.dataset.menu);
});

// Radar
const rc = $('#radar'), rcx = rc.getContext('2d');
let rw = 0, rh = 0, lastRadar = 0;
const radarRO = new ResizeObserver(() => {
  const r = rc.parentElement.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  rw = Math.floor(r.width); rh = Math.floor(r.height);
  rc.width = rw * d; rc.height = rh * d; rc.style.width = rw + 'px'; rc.style.height = rh + 'px';
  rcx.setTransform(d, 0, 0, d, 0, 0); R.resetRadar();
});
radarRO.observe(rc.parentElement);
function drawRadar(now) {
  if (!S || !rw || now - lastRadar < 90) return;
  lastRadar = now;
  R.drawRadar(rcx, rw, rh, cw, ch);
}
function radarJump(e) {
  if (!S || S.preview) return;
  const r = rc.getBoundingClientRect(), [wx, wy] = R.radarToWorld(e.clientX - r.left, e.clientY - r.top, rw, rh);
  R.cam.x = cw / 2 - wx * R.cam.z; R.cam.y = ch / 2 - wy * R.cam.z; R.clampCam(cw, ch);
}
let radarDown = false;
rc.addEventListener('pointerdown', e => { radarDown = true; rc.setPointerCapture(e.pointerId); radarJump(e); });
rc.addEventListener('pointermove', e => { if (radarDown) radarJump(e); });
rc.addEventListener('pointerup', () => { radarDown = false; });
$('#panelBody').addEventListener('pointerover', e => {
  const t = e.target.closest('.tile'), info = $('#tinfo');
  if (t && info) info.textContent = t.dataset.info + (t.dataset.why ? ` (${t.dataset.why})` : '');
});

function showEnd() {
  const el = $('#end'), win = S.over === 'win';
  el.hidden = false;
  el.innerHTML = `<div class="dbox big"><h2>${win ? 'Sieg!' : 'Niederlage'}</h2>
    <p>${win ? `${UI.esc(natName(S.player))} beherrscht die Welt nach ${S.turn} Runden.` : `${UI.esc(natName(S.player))} hat seine letzte Stadt verloren.`}</p>
    <div class="row"><button class="primary" id="again">Neues Spiel</button><button id="look">Karte ansehen</button></div></div>`;
  el.querySelector('#again').onclick = () => { try { localStorage.removeItem(SAVE); } catch (e) { /* */ } showStart(); };
  el.querySelector('#look').onclick = () => { el.hidden = true; };
}

// Zielspeicher: letztes angetipptes Feld für die Kriegserklärung
cv.addEventListener('pointerup', e => { const h = R.screenToHex(e.offsetX, e.offsetY); if (h) ui.lastTarget = h; }, true);

// Zugriff für Tests in der Konsole
window.zeitenfront = { get S() { return S; }, fight, refresh, R };

function start(data) {
  resize();
  if (data && data.s && data.s.v) begin(data.s);
  else showStart();
  requestAnimationFrame(loop);
}
const hot = window.claude && window.claude.hot;
if (hot) hot.snapshot(() => (S && !S.preview ? { s: S } : {}));
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});

