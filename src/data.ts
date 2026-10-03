export const TILE = 40, COLS = 20, ROWS = 14;
export const WIDTH = TILE * COLS, HEIGHT = TILE * ROWS;

// ---- Karte ----
const WAYPOINTS: [number, number][] = [[-1, 2], [4, 2], [4, 10], [9, 10], [9, 4], [14, 4], [14, 11], [17, 11], [17, 6], [20, 6]];
export const PATH = WAYPOINTS.map(([c, r]) => ({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 }));
export const PATH_TILES = new Set<string>();
for (let i = 0; i < WAYPOINTS.length - 1; i++) {
  let [c, r] = WAYPOINTS[i];
  const [c2, r2] = WAYPOINTS[i + 1];
  const dc = Math.sign(c2 - c), dr = Math.sign(r2 - r);
  while (true) {
    PATH_TILES.add(c + ',' + r);
    if (c === c2 && r === r2) break;
    c += dc; r += dr;
  }
}

// ---- Türme ----
export interface TowerLevel {
  dmg: number; range: number; rate: number; cost?: number;
  splash?: number; slow?: number; slowDur?: number;
}
export type TowerType = 'arrow' | 'cannon' | 'frost';
export interface TowerDef { name: string; key: string; color: number; cost: number; desc: string; levels: TowerLevel[] }

export const TOWERS: Record<TowerType, TowerDef> = {
  arrow: {
    name: 'Pfeilturm', key: '1', color: 0x66bb6a, cost: 50, desc: 'Schnell, Einzelziel',
    levels: [
      { dmg: 8, range: 110, rate: 0.5 },
      { dmg: 15, range: 125, rate: 0.4, cost: 60 },
      { dmg: 26, range: 140, rate: 0.3, cost: 110 },
    ],
  },
  cannon: {
    name: 'Kanone', key: '2', color: 0xef6c00, cost: 100, desc: 'Langsam, Flächenschaden',
    levels: [
      { dmg: 22, range: 100, rate: 1.4, splash: 45 },
      { dmg: 40, range: 110, rate: 1.2, splash: 55, cost: 110 },
      { dmg: 70, range: 120, rate: 1.0, splash: 65, cost: 180 },
    ],
  },
  frost: {
    name: 'Frostturm', key: '3', color: 0x4fc3f7, cost: 75, desc: 'Verlangsamt Gegner',
    levels: [
      { dmg: 3, range: 90, rate: 0.8, slow: 0.5, slowDur: 1.5 },
      { dmg: 6, range: 100, rate: 0.7, slow: 0.4, slowDur: 2.0, cost: 80 },
      { dmg: 10, range: 115, rate: 0.6, slow: 0.3, slowDur: 2.5, cost: 130 },
    ],
  },
};

// ---- Gegner ----
export type EnemyType = 'normal' | 'fast' | 'tank' | 'boss';
export const ENEMIES: Record<EnemyType, { hp: number; speed: number; reward: number; color: number; r: number }> = {
  normal: { hp: 40, speed: 60, reward: 5, color: 0xe57373, r: 10 },
  fast:   { hp: 24, speed: 110, reward: 6, color: 0xfff176, r: 8 },
  tank:   { hp: 160, speed: 38, reward: 12, color: 0x9575cd, r: 14 },
  boss:   { hp: 900, speed: 32, reward: 80, color: 0xd32f2f, r: 18 },
};

export const START_GOLD = 150, START_LIVES = 20, SELL_RATIO = 0.7;

export function buildWave(n: number): { type: EnemyType; delay: number }[] {
  const q: { type: EnemyType; delay: number }[] = [];
  const count = 8 + n * 2;
  const interval = Math.max(0.3, 0.8 - n * 0.02);
  for (let i = 0; i < count; i++) {
    let type: EnemyType = 'normal';
    const roll = Math.random();
    if (n >= 5 && roll < 0.2) type = 'tank';
    else if (n >= 3 && roll < 0.45) type = 'fast';
    q.push({ type, delay: interval });
  }
  if (n % 10 === 0) q.push({ type: 'boss', delay: 2 });
  return q;
}

export const enemyHp = (type: EnemyType, wave: number) => Math.round(ENEMIES[type].hp * Math.pow(1.14, wave - 1));
export const waveBonus = (wave: number) => 20 + wave * 5;
