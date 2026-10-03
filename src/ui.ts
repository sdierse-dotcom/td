import Phaser from 'phaser';
import { TOWERS, TowerType, SELL_RATIO } from './data';
import type { GameScene } from './GameScene';

const $ = (id: string) => document.getElementById(id)!;

export function setupUI(game: Phaser.Game) {
  const scene = () => game.scene.getScene('game') as GameScene;

  const shop = $('shop');
  for (const [type, d] of Object.entries(TOWERS)) {
    const b = document.createElement('button');
    b.dataset.type = type;
    b.innerHTML = `<b>[${d.key}] ${d.name}</b> – ${d.cost}💰<br><small>${d.desc}</small>`;
    b.addEventListener('click', () => scene().selectPlacing(type as TowerType));
    shop.appendChild(b);
  }

  $('start').addEventListener('click', () => scene().startWave());
  $('speed').addEventListener('click', () => scene().cycleSpeed());
  $('pause').addEventListener('click', () => scene().togglePause());
  $('restart').addEventListener('click', () => {
    $('overlay').classList.add('hidden');
    scene().scene.restart();
  });

  document.addEventListener('keydown', ev => {
    const s = scene();
    if (ev.code === 'Space') { ev.preventDefault(); s.startWave(); }
    else if (ev.key === 'Escape') s.deselect();
    else if (ev.key === 'p') s.togglePause();
    else if (ev.key === 'u') s.upgrade();
    else {
      const type = (Object.keys(TOWERS) as TowerType[]).find(k => TOWERS[k].key === ev.key);
      if (type) s.selectPlacing(type);
    }
  });

  game.events.on('gameover', (wave: number) => {
    $('overlay-text').textContent = `Du hast Welle ${wave} erreicht.`;
    $('overlay').classList.remove('hidden');
  });

  let lastKey = '';
  game.events.on('change', (s: GameScene) => {
    const t = s.selected;
    const key = [s.gold, s.lives, s.wave, s.waveActive, s.over, s.placing, s.speed, s.paused,
      t ? s.towers.indexOf(t) + ':' + t.level : ''].join('|');
    if (key === lastKey) return;
    lastKey = key;

    $('gold').textContent = String(s.gold);
    $('lives').textContent = String(s.lives);
    $('wave').textContent = String(s.wave);
    ($('start') as HTMLButtonElement).disabled = s.waveActive || s.over;
    $('speed').textContent = `Tempo: ${s.speed}x`;
    $('pause').textContent = s.paused ? 'Weiter' : 'Pause';
    for (const b of Array.from(shop.children) as HTMLButtonElement[]) {
      const type = b.dataset.type as TowerType;
      b.classList.toggle('active', s.placing === type);
      b.disabled = s.gold < TOWERS[type].cost;
    }

    const info = $('info');
    if (!t) { info.innerHTML = ''; return; }
    const d = TOWERS[t.type], L = d.levels[t.level], next = d.levels[t.level + 1];
    info.innerHTML = `<b>${d.name}</b> – Stufe ${t.level + 1}<br>
      Schaden ${L.dmg} · Reichweite ${L.range} · ${(1 / L.rate).toFixed(1)}/s
      ${L.splash ? `<br>Fläche ${L.splash}` : ''}${L.slow ? `<br>Verlangsamung ${Math.round((1 - L.slow) * 100)}%` : ''}
      <div class="row">
        <button id="upg" ${!next || s.gold < next.cost! ? 'disabled' : ''}>${next ? `Upgrade ${next.cost}💰` : 'Max'}</button>
        <button id="sell">Verkauf ${Math.floor(t.spent * SELL_RATIO)}💰</button>
      </div>`;
    $('upg').addEventListener('click', () => scene().upgrade());
    $('sell').addEventListener('click', () => scene().sell());
  });
}
