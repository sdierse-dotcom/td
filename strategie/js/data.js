// Spieldaten: Zeitalter, Gelände, Forschung, Gebäude, Einheiten, Nationen

export const ERAS = ['Antike', 'Mittelalter', 'Industrie', 'Moderne', 'Gegenwart'];

export const TERRAIN = {
  ebene:  { name: 'Ebene',   move: 1,  def: 1,    info: 'Offenes Gelände, kein Vorteil.' },
  wald:   { name: 'Wald',    move: 2,  def: 0.9,  info: 'Tarnung: Armeen hier sieht der Feind nur aus nächster Nähe. Deckung gegen Fernkampf.' },
  huegel: { name: 'Hügel',   move: 2,  def: 0.85, info: 'Verteidiger erleiden 15 % weniger Schaden.' },
  berg:   { name: 'Gebirge', move: 3,  def: 0.7,  info: 'Verteidiger erleiden 30 % weniger Schaden. Keine Städte.' },
  wasser: { name: 'Wasser',  move: 99, def: 1,    info: 'Nicht begehbar.' },
};

export const RES = {
  oel:  { name: 'Ölfeld',        info: 'Ab der Moderne nötig für Panzer und Flugzeuge.' },
  uran: { name: 'Uranvorkommen', info: 'In der Gegenwart nötig für Atomraketen.' },
};

export const TECHS = [
  { id: 'schrift',     era: 0, name: 'Schrift',        cost: 20,  info: 'Bibliothek' },
  { id: 'bronze',      era: 0, name: 'Bronzeguss',     cost: 20,  info: 'Schmiede' },
  { id: 'bogenbau',    era: 0, name: 'Bogenbau',       cost: 18,  info: 'Fernkampf-Einheiten' },
  { id: 'mathematik',  era: 0, name: 'Mathematik',     cost: 25,  info: 'Werkstatt, Belagerungswaffen' },
  { id: 'mauerbau',    era: 0, name: 'Mauerbau',       cost: 22,  info: 'Palisade' },
  { id: 'reitkunst',   era: 1, name: 'Reitkunst',      cost: 55,  info: 'Stall, Ritter' },
  { id: 'feudalismus', era: 1, name: 'Feudalismus',    cost: 60,  info: 'Burg' },
  { id: 'handel',      era: 1, name: 'Handel',         cost: 55,  info: 'Handelsposten, Handelsverträge' },
  { id: 'scholastik',  era: 1, name: 'Scholastik',     cost: 65,  info: 'Universität' },
  { id: 'dampfkraft',  era: 2, name: 'Dampfkraft',     cost: 110, info: 'Fabrik, Eisenbahn' },
  { id: 'bankwesen',   era: 2, name: 'Bankwesen',      cost: 100, info: 'Bank' },
  { id: 'ballistik',   era: 2, name: 'Ballistik',      cost: 110, info: 'Artilleriewerk' },
  { id: 'logistik',    era: 2, name: 'Logistik',       cost: 100, info: 'Nachschub-Reichweite +2' },
  { id: 'verbrennung', era: 3, name: 'Verbrennungsmotor', cost: 180, info: 'Panzerwerk (braucht Öl)' },
  { id: 'luftfahrt',   era: 3, name: 'Luftfahrt',      cost: 190, info: 'Flugfeld, Flugzeuge (braucht Öl)' },
  { id: 'radar',       era: 3, name: 'Radar',          cost: 170, info: 'Radarstation, Flak' },
  { id: 'elektronik',  era: 3, name: 'Elektronik',     cost: 180, info: 'Forschungslabor' },
  { id: 'finanzmaerkte', era: 4, name: 'Finanzmärkte', cost: 260, info: 'Börse' },
  { id: 'raketen',     era: 4, name: 'Raketentechnik', cost: 300, info: 'Raketensilo, Atomraketen (braucht Uran)' },
  { id: 'satelliten',  era: 4, name: 'Satelliten',     cost: 280, info: 'Ganze Karte dauerhaft sichtbar' },
  { id: 'ki',          era: 4, name: 'Künstliche Intelligenz', cost: 320, info: 'Drohnenbasis, autonome KI-Drohnen, Cyberzentrum' },
  { id: 'stoersender', era: 4, name: 'Elektronische Kampfführung', cost: 260, info: 'Feindliche Drohnen richten 40 % weniger Schaden an' },
];

// Forschung wird je Zeitalter teurer, damit jede Epoche Zeit zum Spielen hat
const TECH_F = [1.4, 1.9, 2.2, 2.5, 2.7];
for (const t of TECHS) t.cost = Math.round(t.cost * TECH_F[t.era] / 5) * 5;

export const BUILDINGS = [
  { id: 'kaserne',      name: 'Kaserne',        tech: null,          g: 15,  r: 20,  info: 'Infanterie und Fernkämpfer ausbilden' },
  { id: 'markt',        name: 'Markt',          tech: null,          g: 10,  r: 25,  geld: 3, info: '+3 Geld' },
  { id: 'kornspeicher', name: 'Kornspeicher',   tech: null,          g: 10,  r: 20,  wachs: 1, info: 'Stadt wächst schneller' },
  { id: 'bibliothek',   name: 'Bibliothek',     tech: 'schrift',     g: 20,  r: 25,  forsch: 2, info: '+2 Forschung' },
  { id: 'schmiede',     name: 'Schmiede',       tech: 'bronze',      g: 20,  r: 30,  roh: 2, info: '+2 Rohstoffe' },
  { id: 'werkstatt',    name: 'Werkstatt',      tech: 'mathematik',  g: 25,  r: 35,  info: 'Katapulte und Trebuchets' },
  { id: 'palisade',     name: 'Palisade',       tech: 'mauerbau',    g: 15,  r: 30,  def: 0.7, info: 'Verteidiger −30 % Schaden' },
  { id: 'stall',        name: 'Stall',          tech: 'reitkunst',   g: 40,  r: 50,  info: 'Ritter und Kavallerie' },
  { id: 'burg',         name: 'Burg',           tech: 'feudalismus', g: 50,  r: 80,  def: 0.55, gar: 1, info: 'Verteidiger −45 % Schaden, größere Garnison' },
  { id: 'handelsposten', name: 'Handelsposten', tech: 'handel',      g: 40,  r: 50,  geld: 4, info: '+4 Geld' },
  { id: 'universitaet', name: 'Universität',    tech: 'scholastik',  g: 60,  r: 60,  forsch: 4, info: '+4 Forschung' },
  { id: 'fabrik',       name: 'Fabrik',         tech: 'dampfkraft',  g: 80,  r: 100, roh: 6, info: '+6 Rohstoffe' },
  { id: 'eisenbahn',    name: 'Eisenbahn',      tech: 'dampfkraft',  g: 90,  r: 110, supply: 2, info: 'Nachschub +2, Armeen im eigenen Land +1 Bewegung' },
  { id: 'bank',         name: 'Bank',           tech: 'bankwesen',   g: 90,  r: 80,  geld: 7, info: '+7 Geld' },
  { id: 'artilleriewerk', name: 'Artilleriewerk', tech: 'ballistik', g: 100, r: 130, info: 'Kanonen, Artillerie, Raketenwerfer' },
  { id: 'panzerwerk',   name: 'Panzerwerk',     tech: 'verbrennung', g: 150, r: 200, info: 'Panzer (braucht Öl)' },
  { id: 'flugfeld',     name: 'Flugfeld',       tech: 'luftfahrt',   g: 160, r: 180, supply: 3, info: 'Flugzeuge (braucht Öl), Nachschub +3' },
  { id: 'radar',        name: 'Radarstation',   tech: 'radar',       g: 110, r: 110, vision: 4, info: 'Sichtweite +4' },
  { id: 'labor',        name: 'Forschungslabor', tech: 'elektronik', g: 150, r: 150, forsch: 7, info: '+7 Forschung' },
  { id: 'boerse',       name: 'Börse',          tech: 'finanzmaerkte', g: 200, r: 150, info: 'Geld je nach Börsenkurs – kann auch Verlust bringen' },
  { id: 'cyberzentrum', name: 'Cyberzentrum',   tech: 'ki',          g: 220, r: 180, forsch: 10, info: '+10 Forschung' },
  { id: 'drohnenbasis', name: 'Drohnenbasis',   tech: 'ki',          g: 220, r: 220, info: 'Autonome KI-Drohnen' },
  { id: 'raketensilo',  name: 'Raketensilo',    tech: 'raketen',     g: 250, r: 300, info: 'Atomraketen bauen (braucht Uran)' },
];

// Einheitenklassen. Werte steigen mit dem Zeitalter, in dem die Einheit ausgebildet wurde.
export const UNITS = {
  infanterie: { names: ['Speerkämpfer', 'Schwertkämpfer', 'Musketiere', 'Infanterie', 'Spezialkräfte'],
    minEra: 0, hp: 100, atk: 9, range: 22, speed: 38, cd: 1.0, cost: { g: 12, r: 12 }, info: 'Stark gegen Reiterei/Panzer' },
  fernkampf: { names: ['Bogenschützen', 'Armbrustschützen', 'Grenadiere', 'MG-Trupp', 'Panzerabwehr'],
    minEra: 0, tech: 'bogenbau', hp: 70, atk: 11, range: 160, speed: 36, cd: 1.2, cost: { g: 14, r: 12 }, info: 'Schießt aus der Distanz, trifft auch Flugzeuge' },
  schnell: { names: [null, 'Ritter', 'Kavallerie', 'Panzer', 'Kampfpanzer'],
    minEra: 1, hp: 150, atk: 14, range: 24, speed: 70, cd: 1.1, cost: { g: 20, r: 20 }, info: 'Schnell und stark gegen Fernkampf und Artillerie' },
  artillerie: { names: ['Katapult', 'Trebuchet', 'Kanone', 'Artillerie', 'Raketenwerfer'],
    minEra: 0, hp: 65, atk: 30, range: 290, minRange: 70, splash: 50, speed: 24, cd: 3.0, cost: { g: 20, r: 25 }, info: 'Große Reichweite, Flächenschaden, schutzlos im Nahkampf' },
  flak: { names: [null, null, null, 'Flak', 'Luftabwehr'],
    minEra: 3, tech: 'radar', hp: 80, atk: 8, range: 200, speed: 34, cd: 0.8, cost: { g: 22, r: 25 }, info: 'Dreifacher Schaden gegen Luft und Drohnen' },
  luft: { names: [null, null, null, 'Jagdbomber', 'Kampfjet'],
    minEra: 3, air: true, hp: 90, atk: 14, range: 60, speed: 130, cd: 1.3, cost: { g: 55, r: 45 }, info: 'Fliegt über alles, nur Fernkampf und Flak treffen' },
  drohne: { names: [null, null, null, null, 'KI-Drohnen'],
    minEra: 4, tech: 'ki', air: true, auto: true, hp: 55, atk: 10, range: 90, speed: 115, cd: 0.9, cost: { g: 40, r: 35 }, info: 'Kämpft autonom, braucht keine Befehle' },
  siedler: { names: ['Siedler', 'Siedler', 'Siedler', 'Siedler', 'Siedler'],
    minEra: 0, civil: true, hp: 1, atk: 0, range: 0, speed: 0, cd: 1, cost: { g: 25, r: 20 }, info: 'Gründet eine neue Stadt (kostet 1 Einwohner)' },
};

export const ABILITIES = {
  sturm:   { names: ['Sturmangriff', 'Sturmangriff', 'Sturmangriff', 'Sturmangriff', 'Sturmangriff'], info: 'Eigene Truppen 8 s schneller und 40 % stärker' },
  salve:   { names: ['Pfeilhagel', 'Pfeilhagel', 'Kanonade', 'Luftschlag', 'Präzisionsschlag'], info: 'Flächenschaden an einem gewählten Punkt' },
  sammeln: { names: ['Sammeln', 'Sammeln', 'Sammeln', 'Sammeln', 'Sammeln'], info: 'Heilt alle eigenen Truppen' },
};

export const NATIONS = {
  usa: {
    name: 'USA', color: '#2f6fd6', dark: '#1d4a94',
    traits: ['Luftwaffe +25 % Angriff', 'Panzer +15 % Angriff', '+10 % Geld', 'Einheiten 15 % teurer'],
    cities: ['Washington', 'New York', 'Chicago', 'Boston', 'Philadelphia', 'Houston', 'Atlanta', 'Denver', 'Seattle', 'San Francisco', 'Detroit', 'Phoenix', 'Dallas', 'Miami'],
    generals: ['Gen. Carter', 'Gen. Hayes', 'Gen. Morgan', 'Gen. Bradford', 'Gen. Whitman', 'Gen. Doyle', 'Gen. Sutton', 'Gen. Rowe'],
  },
  rus: {
    name: 'Russland', color: '#c8322a', dark: '#8a1f19',
    traits: ['Artillerie +25 % Angriff', 'Panzer +20 % Lebenspunkte', 'Infanterie +10 % Lebenspunkte', 'Winter: im eigenen Land −15 % Schaden'],
    cities: ['Moskau', 'Sankt Petersburg', 'Nowosibirsk', 'Jekaterinburg', 'Kasan', 'Samara', 'Omsk', 'Rostow', 'Ufa', 'Wolgograd', 'Perm', 'Krasnojarsk', 'Woronesch', 'Murmansk'],
    generals: ['Gen. Wolkow', 'Gen. Sokolow', 'Gen. Orlow', 'Gen. Below', 'Gen. Morosow', 'Gen. Lebedew', 'Gen. Kusmin', 'Gen. Fjodorow'],
  },
  chn: {
    name: 'China', color: '#e3a516', dark: '#9c6f06',
    traits: ['Einheiten 25 % günstiger', '+15 % Rohstoffe', 'Schnelle Massenproduktion'],
    cities: ['Peking', 'Shanghai', 'Kanton', 'Xi’an', 'Chengdu', 'Wuhan', 'Nanjing', 'Tianjin', 'Chongqing', 'Hangzhou', 'Shenyang', 'Harbin', 'Kunming', 'Qingdao'],
    generals: ['Gen. Li', 'Gen. Zhao', 'Gen. Wang', 'Gen. Chen', 'Gen. Liu', 'Gen. Yang', 'Gen. Huang', 'Gen. Zhou'],
  },
};

export const NAT_MODS = {
  usa: { cost: 1.15, geld: 1.1, roh: 1, atk: { luft: 1.25, schnell: 1.15 }, hp: {}, homeDef: 1 },
  rus: { cost: 1, geld: 1, roh: 1, atk: { artillerie: 1.25 }, hp: { schnell: 1.2, infanterie: 1.1 }, homeDef: 0.85 },
  chn: { cost: 0.75, geld: 1, roh: 1.15, atk: {}, hp: {}, homeDef: 1 },
};

export const NUKE_COST = { g: 300, r: 300 };
export const MAX_UNITS = 10;
