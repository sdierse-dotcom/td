// Oberfläche: Kopfzeile, Seitenleiste, Dialoge
import { ERAS, TERRAIN, RES, TECHS, UNITS, NATIONS, ABILITIES, NUKE_COST } from './data.js';
import {
  S, NIDS, nat, natName, rel, income, cityYield, growthNeed, availableBuildings, bEra, reqUnit, unitCost, canPay,
  unitName, TMAP, availableTechs, hasRes, generalCost, armyPower, nationPower, supplyMult, supplyDist, supplyRange,
  canFoundAt, modernizeCost, isCivil, cityById, armyById, cityAt, armyAt, tile, cityDefense, VIS, armyVisible, peaceLocked,
  boerseIncome, tradeValue, cityRadius, BMAP,
} from './state.js';
import { unitIcon, buildingIcon, specialIcon } from './icons.js';

export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cost = c => `<span class="cost">${c.g ? `<b class="g">${c.g}</b>` : ''}${c.r ? `<b class="r">${c.r}</b>` : ''}</span>`;
const bar = (f, cls = '') => `<span class="pbar ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></span>`;
const dot = id => `<span class="ndot" style="--c:${NATIONS[id].color}"></span>`;
const uIcon = (cls, era, id) => unitIcon(cls, era, NATIONS[id].color, NATIONS[id].dark);
const bIcon = (bid, id) => buildingIcon(bid, NATIONS[id].color, NATIONS[id].dark);
function tileBtn({ act, id, img, name, c, why, info, on }) {
  return `<button class="tile${why ? ' off' : ''}${on ? ' on' : ''}" data-act="${act}" data-id="${id}"${why ? ` data-why="${esc(why)}"` : ''} data-info="${esc(name + ' – ' + info)}" title="${esc(name + ': ' + info)}">
    <img src="${img}" alt=""><span class="tn">${esc(name)}</span>${c ? cost(c) : ''}${why ? `<span class="tw">${esc(why)}</span>` : ''}</button>`;
}
const portrait = (img, title, meta) => `<div class="portrait"><img src="${img}" alt=""><div><h2>${title}</h2><p class="meta">${meta}</p></div></div>`;

export function renderTop() {
  const p = S.player, n = nat(p), inc = income(p);
  const t = n.research ? TMAP[n.research] : null;
  $('#tNation').innerHTML = `${dot(p)}${esc(natName(p))}`;
  $('#tEra').textContent = ERAS[n.era];
  $('#tTurn').textContent = S.turn;
  $('#tGeld').innerHTML = `${Math.floor(n.geld)} <small class="${inc.net < 0 ? 'neg' : ''}">${inc.net >= 0 ? '+' : ''}${inc.net}</small>`;
  $('#tRoh').innerHTML = `${Math.floor(n.roh)} <small>+${inc.roh}</small>`;
  $('#tFor').innerHTML = t ? `${esc(t.name)} <small>${Math.floor(n.rp)}/${t.cost} · +${inc.forsch}</small>` : `<em>wählen!</em> <small>+${inc.forsch}</small>`;
  $('#tFor').parentElement.classList.toggle('alert', !t && availableTechs(p).length > 0);
  const extras = [];
  if (hasRes(p, 'oel')) extras.push('<span class="chip">Öl</span>');
  if (hasRes(p, 'uran')) extras.push('<span class="chip">Uran</span>');
  if (n.nukes) extras.push(`<span class="chip warn">☢ ${n.nukes}</span>`);
  $('#tExtra').innerHTML = extras.join('');
}

export function renderPanel(tab, sel) {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  let html = '';
  if (tab === 'auswahl') html = selectionPanel(sel);
  else if (tab === 'forschung') html = researchPanel();
  else if (tab === 'diplomatie') html = diplomacyPanel();
  else html = logPanel();
  $('#panelBody').innerHTML = html;
}

function selectionPanel(sel) {
  if (sel && sel.kind === 'army') { const a = armyById(sel.id); if (a) return armyPanel(a); }
  if (sel && sel.kind === 'city') { const c = cityById(sel.id); if (c) return cityPanel(c); }
  if (sel && sel.kind === 'tile') return tilePanel(sel.c, sel.r);
  return overviewPanel();
}

function overviewPanel() {
  const p = S.player, inc = income(p);
  const cities = S.cities.filter(c => c.owner === p);
  const armies = S.armies.filter(a => a.owner === p);
  const idle = armies.filter(a => a.moves > 0 && !(a.path && a.path.length));
  return `<h2>Lage</h2>
  <p class="lead">Tippe auf eine Stadt oder Armee. Mit ausgewählter Armee tippst du auf ein Ziel, um dorthin zu ziehen oder anzugreifen.</p>
  <dl class="stats">
    <div><dt>Geld/Runde</dt><dd>${inc.geld} Städte ${inc.trade ? `+ ${inc.trade} Handel ` : ''}− ${inc.up} Sold = <b>${inc.net}</b></dd></div>
    <div><dt>Rohstoffe/Runde</dt><dd>${inc.roh}</dd></div>
    <div><dt>Forschung/Runde</dt><dd>${inc.forsch}</dd></div>
    <div><dt>Militärstärke</dt><dd>${Math.round(nationPower(p))}</dd></div>
  </dl>
  <h3>Städte</h3>
  <ul class="list">${cities.map(c => `<li><button class="link" data-act="goto-city" data-id="${c.id}">${esc(c.name)}</button><span>${c.pop} Einw. · ${c.b.length} Gebäude${!c.bb ? ' · <em>kann bauen</em>' : ''}</span></li>`).join('')}</ul>
  <h3>Armeen</h3>
  <ul class="list">${armies.map(a => `<li><button class="link" data-act="goto-army" data-id="${a.id}">${a.general ? '★ ' + esc(a.general.name) : 'Armee'} (${a.units.length})</button><span>${a.moves > 0 ? a.moves + ' Bewegung' : 'fertig'}</span></li>`).join('') || '<li>Keine</li>'}</ul>
  ${idle.length ? `<button class="wide" data-act="next-army">Nächste Armee mit Bewegung (Leertaste)</button>` : ''}`;
}

function tilePanel(c, r) {
  const t = tile(c, r);
  if (!t.seen) return `<h2>Unerforscht</h2><p class="lead">Dieses Gebiet hat noch niemand erkundet.</p>`;
  const T = TERRAIN[t.t];
  return `<h2>${T.name}</h2><p class="lead">${T.info}</p>
    <dl class="stats"><div><dt>Bewegungskosten</dt><dd>${T.move > 9 ? '–' : T.move}</dd></div>
    <div><dt>Besitzer</dt><dd>${t.owner ? dot(t.owner) + esc(natName(t.owner)) : 'niemand'}</dd></div></dl>
    ${t.res ? `<h3>${RES[t.res].name}</h3><p>${RES[t.res].info} Gehört dem, in dessen Gebiet es liegt.</p>` : ''}`;
}

function cityPanel(city) {
  const own = city.owner === S.player, n = nat(city.owner);
  const head = portrait(bIcon(city.b.includes('burg') ? 'burg' : 'kaserne', city.owner), `${esc(city.name)}${city.capital && city.orig === city.owner ? ' <span class="chip">Hauptstadt</span>' : ''}`,
    `${dot(city.owner)}${esc(natName(city.owner))} · ${city.pop} Einwohner · Gebiet ${cityRadius(city)} Felder`) + `
    ${(city.held || 0) > S.turn ? `<p class="note">Frisch erobert: Besatzungstruppen verstärken die Garnison noch ${city.held - S.turn} Runden.</p>` : ''}`;
  if (!own) {
    const me = nat(S.player);
    const vis = VIS[city.row * S.W + city.col];
    return head + `<p class="lead">${vis ? `Geschätzte Verteidigung: <b>${Math.round(cityDefense(city))}</b>.` : 'Nicht in Sichtweite.'} ${city.b.length} Gebäude.</p>
      ${rel(S.player, city.owner) === 'krieg' ? '<p>Wählt eine Armee aus und tippt auf die Stadt, um sie anzugreifen.</p>' : `<p>Ihr seid nicht im Krieg mit ${esc(natName(city.owner))}.</p>`}
      ${me.nukes > 0 && rel(S.player, city.owner) === 'krieg' ? `<button class="wide danger" data-act="nuke" data-id="${city.id}">☢ Atomrakete abfeuern</button><p class="note">Alle anderen Nationen verbünden sich danach gegen dich.</p>` : ''}`;
  }
  const y = cityYield(city);
  const av = availableBuildings(city).sort((a, b) => bEra(a) - bEra(b));
  const army = armyAt(city.col, city.row);
  const classes = Object.keys(UNITS);
  return head + `
    <div class="yields"><span class="g">+${y.geld}</span><span class="r">+${y.roh}</span><span class="f">+${y.forsch}</span></div>
    <p class="meta">Wachstum ${city.growth}/${growthNeed(city)} ${bar(city.growth / growthNeed(city))}</p>
    ${city.b.length ? `<div class="chips">${city.b.map(b => `<span class="chip">${esc(availableBName(b))}</span>`).join('')}</div>` : ''}
    <h3>Bauen ${city.bb ? '<small>– diese Runde erledigt</small>' : ''}</h3>
    <div class="grid">${av.map(b => tileBtn({ act: 'build', id: b.id, img: bIcon(b.id, city.owner), name: b.name, c: b,
      why: city.bb ? 'Runde erledigt' : !canPay(S.player, b) ? 'Zu teuer' : null,
      info: b.info + (b.id === 'boerse' ? ` (aktuell ${boerseIncome() >= 0 ? '+' : ''}${boerseIncome()})` : '') })).join('') || '<p class="empty">Alles gebaut, was dein Zeitalter erlaubt.</p>'}</div>
    <h3>Ausbilden ${city.bu ? '<small>– diese Runde erledigt</small>' : ''}</h3>
    <div class="grid">${classes.map(cls => {
      const U = UNITS[cls];
      if (U.minEra > n.era + 1) return '';
      const req = reqUnit(city, cls), c = unitCost(S.player, cls, n.era);
      const e = U.names[n.era] ? n.era : U.minEra;
      return tileBtn({ act: 'recruit', id: cls, img: uIcon(cls, e, city.owner), name: U.names[e], c, info: U.info,
        why: req || (city.bu ? 'Runde erledigt' : !canPay(S.player, c) ? 'Zu teuer' : null) });
    }).join('')}</div>
    <p class="tinfo" id="tinfo">Antippen zum Kaufen. Halte die Maus über ein Feld für Details.</p>
    ${city.capital && city.orig === city.owner ? `<h3>Generäle</h3><p class="note">Ein General führt die Armee in der Hauptstadt, bringt +5 % Kampfkraft je Stufe und eine Spezialfähigkeit in der Schlacht. Er sammelt Erfahrung.</p>
      <div class="grid">${tileBtn({ act: 'general', id: 'g', img: specialIcon('general'), name: 'General', c: { g: generalCost(S.player), r: 0 }, info: 'Führt die Armee in der Hauptstadt',
        why: !(army && army.owner === S.player && !isCivil(army)) ? 'Armee fehlt' : army.general ? 'Hat General' : !canPay(S.player, { g: generalCost(S.player), r: 0 }) ? 'Zu teuer' : null })}</div>` : ''}
    ${city.b.includes('raketensilo') ? `<h3>Atomrakete</h3><p class="note">${hasRes(S.player, 'uran') ? 'Uran vorhanden.' : 'Braucht Uran im eigenen Gebiet.'}</p>
      <div class="grid">${tileBtn({ act: 'buildnuke', id: 'n', img: specialIcon('nuke'), name: 'Atomrakete', c: NUKE_COST, info: 'Verwüstet eine feindliche Stadt',
        why: !hasRes(S.player, 'uran') ? 'Uran fehlt' : city.bu ? 'Runde erledigt' : !canPay(S.player, NUKE_COST) ? 'Zu teuer' : null })}</div>` : ''}`;
}
const availableBName = id => BMAP[id].name;

function armyPanel(a) {
  const own = a.owner === S.player;
  if (!own && !armyVisible(a)) return overviewPanel();
  const sm = supplyMult(a), sd = supplyDist(a), sr = supplyRange(a.owner);
  const g = a.general, era = nat(a.owner).era;
  const units = a.units.map((u, i) => `<li><img src="${uIcon(u.cls, u.era, a.owner)}" alt=""><div><b>${esc(unitName(u))}</b> <small>${ERAS[u.era]}</small>${bar(u.hp, u.hp < 0.35 ? 'low' : '')}</div>
      ${own && a.units.length > 1 ? `<button class="small" data-act="split" data-id="${i}" title="Auf ein Nachbarfeld abspalten">Abspalten</button>` : ''}</li>`).join('');
  let top = a.units[0];
  for (const u of a.units) if (armyPower({ units: [u] }) > armyPower({ units: [top] })) top = u;
  let html = portrait(uIcon(top.cls, top.era, a.owner), g ? '★ ' + esc(g.name) : 'Armee',
    `${dot(a.owner)}${esc(natName(a.owner))} · ${a.units.length}/10 Einheiten · Stärke ${Math.round(armyPower(a))}`);
  if (own) {
    html += `<dl class="stats"><div><dt>Bewegung</dt><dd>${a.moves}</dd></div>
      <div><dt>Nachschub</dt><dd>${sm >= 1 ? 'voll' : Math.round(sm * 100) + ' %'} <small>(${sd} von ${sr} Feldern)</small></dd></div></dl>`;
    if (sm < 1) html += `<p class="note warn">Zu weit vom eigenen Gebiet: Die Armee kämpft schwächer und heilt nicht.</p>`;
  }
  if (g) html += `<p class="gen">Stufe ${g.lvl} · ${g.xp} EP · Fähigkeit: <b>${esc(ABILITIES[g.ab].names[era])}</b> – ${esc(ABILITIES[g.ab].info)}</p>`;
  html += `<ul class="units">${units}</ul>`;
  if (own) {
    const btns = [];
    if (a.units.some(u => u.cls === 'siedler')) {
      const why = canFoundAt(a.owner, a.col, a.row);
      btns.push(`<button class="wide primary" data-act="found" ${why ? 'disabled' : ''}>Stadt gründen</button>${why ? `<p class="note">${esc(why)}</p>` : ''}`);
    }
    const city = cityAt(a.col, a.row);
    if (city && city.owner === a.owner) {
      const mc = modernizeCost(a);
      if (mc.g) btns.push(`<button class="wide" data-act="modernize" ${canPay(S.player, mc) ? '' : 'disabled'}>Auf ${ERAS[era]} modernisieren ${cost(mc)}</button>`);
      btns.push(`<button class="wide" data-act="goto-city" data-id="${city.id}">Stadt ${esc(city.name)} öffnen</button>`);
    }
    if (a.path && a.path.length) btns.push(`<button class="wide" data-act="stop">Marschbefehl löschen</button>`);
    btns.push(`<button class="wide ghost" data-act="deselect">Abwählen (Esc)</button>`);
    html += btns.join('');
  }
  return html;
}

function researchPanel() {
  const p = S.player, n = nat(p), av = availableTechs(p);
  const inc = income(p);
  const cur = n.research ? TMAP[n.research] : null;
  const eraTechs = TECHS.filter(t => t.era === n.era), done = eraTechs.filter(t => n.techs.includes(t.id)).length;
  return `<h2>Forschung</h2>
    <p class="meta">Zeitalter <b>${ERAS[n.era]}</b> ${n.era < 4 ? `· ${done}/${eraTechs.length} erforscht, dann folgt ${ERAS[n.era + 1]}` : '· letztes Zeitalter'}</p>
    ${bar(done / eraTechs.length)}
    ${cur ? `<div class="current"><b>${esc(cur.name)}</b> ${bar(n.rp / cur.cost)}<small>${Math.floor(n.rp)}/${cur.cost} · noch ca. ${Math.max(1, Math.ceil((cur.cost - n.rp) / Math.max(1, inc.forsch)))} Runden</small></div>` : `<p class="note warn">Wähle eine Forschung. Punkte werden gesammelt (${Math.floor(n.rp)}).</p>`}
    <ul class="buy">${av.map(t => `<li class="${n.research === t.id ? 'on' : ''}"><div><b>${esc(t.name)}</b> <small>${ERAS[t.era]}</small><p>${esc(t.info)}</p></div>
      <button data-act="research" data-id="${t.id}">${n.research === t.id ? 'läuft' : t.cost}</button></li>`).join('') || '<li class="empty">Alles erforscht.</li>'}</ul>
    <h3>Erforscht</h3><div class="chips">${n.techs.map(id => `<span class="chip">${esc(TMAP[id].name)}</span>`).join('') || '–'}</div>`;
}

function diplomacyPanel() {
  const p = S.player, my = nationPower(p);
  const rows = NIDS.filter(o => o !== p).map(o => {
    const on = nat(o);
    if (!on.alive) return `<li class="nat dead">${dot(o)}<b>${esc(natName(o))}</b><span>besiegt</span></li>`;
    const r = rel(p, o), th = nationPower(o), lock = peaceLocked(p, o);
    const label = { krieg: 'Krieg', frieden: 'Frieden', handel: 'Handelsvertrag' }[r];
    const btns = [];
    if (r !== 'krieg') btns.push(`<button class="danger" data-act="war" data-id="${o}">Krieg erklären</button>`);
    if (r === 'krieg') btns.push(`<button data-act="peace" data-id="${o}" ${lock ? 'disabled' : ''}>Frieden anbieten</button>`);
    if (r === 'frieden') btns.push(`<button data-act="trade" data-id="${o}" ${nat(p).techs.includes('handel') ? '' : 'disabled title="Braucht Forschung Handel"'}>Handel anbieten</button>`);
    if (r === 'handel') btns.push(`<button data-act="endtrade" data-id="${o}">Handel beenden</button>`);
    return `<li class="nat ${r}"><div class="nh">${dot(o)}<b>${esc(natName(o))}</b><span class="rel">${label}</span></div>
      <p class="meta">${ERAS[on.era]} · ${S.cities.filter(c => c.owner === o).length} Städte · Stärke ${Math.round(th)} (du: ${Math.round(my)})</p>
      <div class="vs"><i style="width:${Math.round(100 * my / Math.max(1, my + th))}%;background:${NATIONS[p].color}"></i><i style="background:${NATIONS[o].color}"></i></div>
      ${lock ? '<p class="note warn">Nach dem Atomschlag: vorerst kein Frieden möglich.</p>' : ''}
      ${r === 'handel' ? `<p class="note">+${tradeValue(p)} Geld je Runde.</p>` : ''}
      <div class="row">${btns.join('')}</div></li>`;
  }).join('');
  const hist = S.marketHist, w = 260, h = 50, mn = 0.4, mx = 1.7;
  const pts = hist.map((v, i) => `${(i / Math.max(1, hist.length - 1)) * w},${h - (v - mn) / (mx - mn) * h}`).join(' ');
  const up = hist.length > 1 && hist[hist.length - 1] >= hist[hist.length - 2];
  return `<h2>Diplomatie</h2><ul class="nats">${rows}</ul>
    <h3>Weltbörse</h3>
    <p class="meta">Kurs ${S.market.toFixed(2)} ${up ? '▲' : '▼'} · eine Börse bringt gerade ${boerseIncome() >= 0 ? '+' : ''}${boerseIncome()} Geld. Kriege drücken den Kurs.</p>
    <svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><line x1="0" x2="${w}" y1="${h - (0.75 - mn) / (mx - mn) * h}" y2="${h - (0.75 - mn) / (mx - mn) * h}" class="zero"/><polyline points="${pts}"/></svg>`;
}

function logPanel() {
  return `<h2>Chronik</h2><ol class="log">${S.log.slice(0, 80).map(l => `<li class="${l.imp ? 'imp' : ''}"><span>R${l.turn}</span>${esc(l.text)}</li>`).join('')}</ol>`;
}

// ---------- Dialoge & Meldungen ----------
export function ask(title, text, buttons) {
  return new Promise(resolve => {
    const d = $('#dialog');
    d.innerHTML = `<div class="dbox"><h2>${esc(title)}</h2><p>${text}</p><div class="row">${buttons.map(b => `<button data-id="${b.id}" class="${b.primary ? 'primary' : ''}">${esc(b.label)}</button>`).join('')}</div></div>`;
    d.hidden = false;
    d.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => { d.hidden = true; d.innerHTML = ''; resolve(btn.dataset.id); }));
    d.querySelector('button.primary, button')?.focus();
  });
}

export function toast(text, imp = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (imp ? ' imp' : '');
  t.textContent = text;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), imp ? 4200 : 2600);
  setTimeout(() => t.remove(), imp ? 4800 : 3200);
}

export function hoverInfo(hex) {
  const el = $('#hoverInfo');
  if (!hex) { el.textContent = ''; return; }
  const [c, r] = hex, t = tile(c, r);
  if (!t.seen) { el.textContent = 'Unerforscht'; return; }
  const parts = [TERRAIN[t.t].name];
  if (t.res) parts.push(RES[t.res].name);
  if (t.owner) parts.push('Gebiet ' + natName(t.owner));
  const city = cityAt(c, r); if (city) parts.push(`${city.name} (${city.pop})`);
  const a = armyAt(c, r); if (a && armyVisible(a)) parts.push(`Armee ${natName(a.owner)}: ${a.units.length} Einheiten, Stärke ${Math.round(armyPower(a))}`);
  el.textContent = parts.join(' · ');
}
