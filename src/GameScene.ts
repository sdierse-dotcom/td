import Phaser from 'phaser';
import {
  TILE, COLS, ROWS, PATH, PATH_TILES, TOWERS, ENEMIES, TowerType, EnemyType, TowerLevel,
  START_GOLD, START_LIVES, SELL_RATIO, buildWave, enemyHp, waveBonus,
} from './data';

export interface Enemy {
  type: EnemyType; sprite: Phaser.GameObjects.Image;
  x: number; y: number; wp: number; dist: number;
  hp: number; maxHp: number; speed: number; reward: number; r: number;
  slowFactor: number; slowTime: number; dead: boolean;
}

export interface Tower {
  type: TowerType; c: number; r: number; x: number; y: number;
  level: number; cooldown: number; spent: number;
  base: Phaser.GameObjects.Image; turret: Phaser.GameObjects.Image;
}

interface Shot {
  sprite: Phaser.GameObjects.Image; target: Enemy; tx: number; ty: number;
  speed: number; dmg: number; splash: number; done: boolean;
}

interface Beam { x1: number; y1: number; x2: number; y2: number; t: number }

export class GameScene extends Phaser.Scene {
  gold = START_GOLD;
  lives = START_LIVES;
  wave = 0;
  waveActive = false;
  speed = 1;
  paused = false;
  over = false;
  placing: TowerType | null = null;
  selected: Tower | null = null;
  enemies: Enemy[] = [];
  towers: Tower[] = [];

  private queue: { type: EnemyType; delay: number }[] = [];
  private spawnTimer = 0;
  private shots: Shot[] = [];
  private beams: Beam[] = [];
  private hover: { c: number; r: number } | null = null;
  private overlay!: Phaser.GameObjects.Graphics;
  private ghost!: Phaser.GameObjects.Image;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private pauseText!: Phaser.GameObjects.Text;

  constructor() { super('game'); }

  // Läuft auch bei scene.restart(), setzt den Spielstand zurück
  init() {
    Object.assign(this, {
      gold: START_GOLD, lives: START_LIVES, wave: 0, waveActive: false, speed: 1,
      paused: false, over: false, placing: null, selected: null,
      enemies: [], towers: [], queue: [], spawnTimer: 0, shots: [], beams: [], hover: null,
    });
  }

  create() {
    this.makeTextures();
    this.drawMap();

    this.ghost = this.add.image(0, 0, 'turret_arrow').setAlpha(0.6).setVisible(false).setDepth(5);
    this.overlay = this.add.graphics().setDepth(10);
    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 40, max: 140 }, lifespan: 300, scale: { start: 1, end: 0 },
      emitting: false,
    }).setDepth(8);
    this.pauseText = this.add.text(this.scale.width / 2, this.scale.height / 2, 'PAUSE', {
      fontFamily: 'system-ui', fontSize: '40px', fontStyle: 'bold', color: '#fff',
      backgroundColor: 'rgba(0,0,0,0.5)', padding: { x: 20, y: 10 },
    }).setOrigin(0.5).setDepth(20).setVisible(false);

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { this.hover = this.tileAt(p); });
    this.input.on('gameout', () => { this.hover = null; });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onClick(p));

    this.emitChange();
  }

  // ---- Grafiken (prozedural, keine Asset-Dateien nötig) ----
  private makeTextures() {
    const g = this.make.graphics({}, false);
    const tex = (key: string, w: number, h: number, draw: () => void) => {
      if (this.textures.exists(key)) return;
      g.clear(); draw(); g.generateTexture(key, w, h);
    };
    tex('base', 32, 32, () => {
      g.fillStyle(0x37474f).fillRoundedRect(0, 0, 32, 32, 6);
      g.lineStyle(2, 0x263238).strokeRoundedRect(1, 1, 30, 30, 6);
    });
    for (const [type, d] of Object.entries(TOWERS)) {
      tex('turret_' + type, 40, 28, () => {
        g.fillStyle(0x263238);
        if (type === 'cannon') g.fillRect(14, 10, 24, 8);
        else if (type === 'arrow') g.fillRect(14, 12, 22, 4);
        else g.fillTriangle(14, 9, 14, 19, 36, 14);
        g.fillStyle(d.color).fillCircle(14, 14, 12);
        g.lineStyle(2, 0x000000, 0.3).strokeCircle(14, 14, 12);
      });
    }
    tex('enemy', 40, 40, () => {
      g.fillStyle(0xffffff).fillCircle(20, 20, 20);
      g.fillStyle(0x000000, 0.25).fillCircle(20, 26, 12);
      g.fillStyle(0x000000).fillCircle(13, 15, 4).fillCircle(27, 15, 4);
    });
    tex('arrow', 12, 4, () => { g.fillStyle(0xfff59d).fillRect(0, 0, 12, 4); });
    tex('ball', 10, 10, () => { g.fillStyle(0x212121).fillCircle(5, 5, 5); });
    tex('spark', 6, 6, () => { g.fillStyle(0xffffff).fillCircle(3, 3, 3); });
    tex('boom', 64, 64, () => {
      g.fillStyle(0xff9800, 0.6).fillCircle(32, 32, 32);
      g.fillStyle(0xffeb3b, 0.8).fillCircle(32, 32, 16);
    });
    g.destroy();
  }

  private drawMap() {
    const g = this.add.graphics();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const onPath = PATH_TILES.has(c + ',' + r);
        g.fillStyle(onPath ? 0xa1887f : (c + r) % 2 ? 0x558b2f : 0x5d9732);
        g.fillRect(c * TILE, r * TILE, TILE, TILE);
        if (!onPath && Math.random() < 0.15) {
          g.fillStyle(0x33691e, 0.6).fillCircle(c * TILE + 8 + Math.random() * 24, r * TILE + 8 + Math.random() * 24, 2 + Math.random() * 3);
        }
      }
    }
  }

  // ---- Spiellogik ----
  update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    this.tweens.timeScale = this.speed;
    if (!this.paused && !this.over) {
      for (let i = 0; i < this.speed; i++) this.step(dt);
    }
    this.render();
  }

  private step(dt: number) {
    if (this.waveActive && this.queue.length) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawn(this.queue.shift()!.type);
        this.spawnTimer = this.queue.length ? this.queue[0].delay : 0;
      }
    }

    for (const e of this.enemies) {
      if (e.slowTime > 0) { e.slowTime -= dt; if (e.slowTime <= 0) e.slowFactor = 1; }
      let move = e.speed * e.slowFactor * dt;
      while (move > 0 && e.wp < PATH.length) {
        const t = PATH[e.wp];
        const dx = t.x - e.x, dy = t.y - e.y, len = Math.hypot(dx, dy);
        if (len <= move) { e.x = t.x; e.y = t.y; e.wp++; move -= len; e.dist += len; }
        else { e.x += dx / len * move; e.y += dy / len * move; e.dist += move; move = 0; }
      }
      if (e.wp >= PATH.length) {
        e.dead = true;
        this.lives -= e.type === 'boss' ? 5 : 1;
        this.cameras.main.shake(120, 0.004);
      }
    }

    for (const t of this.towers) {
      const L = TOWERS[t.type].levels[t.level];
      t.cooldown -= dt;
      let target: Enemy | null = null;
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - t.x, e.y - t.y) <= L.range && (!target || e.dist > target.dist)) target = e;
      }
      if (target) {
        t.turret.rotation = Math.atan2(target.y - t.y, target.x - t.x);
        if (t.cooldown <= 0) { t.cooldown = L.rate; this.fire(t, L, target); }
      }
    }

    for (const s of this.shots) {
      if (!s.target.dead) { s.tx = s.target.x; s.ty = s.target.y; }
      const dx = s.tx - s.sprite.x, dy = s.ty - s.sprite.y, len = Math.hypot(dx, dy);
      const stepLen = s.speed * dt;
      s.sprite.rotation = Math.atan2(dy, dx);
      if (len <= stepLen) { s.sprite.setPosition(s.tx, s.ty); s.done = true; this.hit(s); }
      else s.sprite.setPosition(s.sprite.x + dx / len * stepLen, s.sprite.y + dy / len * stepLen);
    }

    for (const b of this.beams) b.t -= dt;

    for (const e of this.enemies) {
      if (!e.dead && e.hp <= 0) {
        e.dead = true;
        this.gold += e.reward;
        this.sparks.setParticleTint(ENEMIES[e.type].color);
        this.sparks.explode(10, e.x, e.y);
      }
    }
    this.enemies = this.enemies.filter(e => { if (e.dead) e.sprite.destroy(); return !e.dead; });
    this.shots = this.shots.filter(s => { if (s.done) s.sprite.destroy(); return !s.done; });
    this.beams = this.beams.filter(b => b.t > 0);

    if (this.lives <= 0) {
      this.lives = 0;
      this.over = true;
      this.game.events.emit('gameover', this.wave);
    } else if (this.waveActive && !this.queue.length && !this.enemies.length) {
      this.waveActive = false;
      this.gold += waveBonus(this.wave);
    }
    this.emitChange();
  }

  private spawn(type: EnemyType) {
    const d = ENEMIES[type];
    const hp = enemyHp(type, this.wave);
    const sprite = this.add.image(PATH[0].x, PATH[0].y, 'enemy').setTint(d.color).setDisplaySize(d.r * 2, d.r * 2).setDepth(3);
    this.enemies.push({
      type, sprite, x: PATH[0].x, y: PATH[0].y, wp: 1, dist: 0, hp, maxHp: hp,
      speed: d.speed, reward: d.reward + Math.floor(this.wave / 4), r: d.r,
      slowFactor: 1, slowTime: 0, dead: false,
    });
  }

  private fire(t: Tower, L: TowerLevel, target: Enemy) {
    if (t.type === 'frost') {
      this.beams.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, t: 0.12 });
      target.hp -= L.dmg;
      target.slowFactor = Math.min(target.slowFactor, L.slow!);
      target.slowTime = Math.max(target.slowTime, L.slowDur!);
      return;
    }
    const cannon = t.type === 'cannon';
    this.shots.push({
      sprite: this.add.image(t.x, t.y, cannon ? 'ball' : 'arrow').setDepth(6),
      target, tx: target.x, ty: target.y, speed: cannon ? 260 : 450,
      dmg: L.dmg, splash: L.splash ?? 0, done: false,
    });
  }

  private hit(s: Shot) {
    if (s.splash) {
      const boom = this.add.image(s.tx, s.ty, 'boom').setDepth(7).setDisplaySize(s.splash * 1.2, s.splash * 1.2);
      this.tweens.add({ targets: boom, displayWidth: s.splash * 2.4, displayHeight: s.splash * 2.4, alpha: 0, duration: 250, onComplete: () => boom.destroy() });
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - s.tx, e.y - s.ty) <= s.splash + e.r) e.hp -= s.dmg;
      }
    } else if (!s.target.dead) {
      s.target.hp -= s.dmg;
    }
  }

  // ---- Darstellung pro Frame ----
  private render() {
    const g = this.overlay;
    g.clear();

    for (const e of this.enemies) {
      e.sprite.setPosition(e.x, e.y);
      if (e.slowFactor < 1) g.lineStyle(3, 0x81d4fa).strokeCircle(e.x, e.y, e.r + 2);
      const w = e.r * 2.4;
      g.fillStyle(0x000000).fillRect(e.x - w / 2, e.y - e.r - 8, w, 4);
      g.fillStyle(0x76ff03).fillRect(e.x - w / 2, e.y - e.r - 8, w * Math.max(0, e.hp / e.maxHp), 4);
    }

    for (const b of this.beams) {
      g.lineStyle(3, 0x81d4fa, b.t / 0.12).lineBetween(b.x1, b.y1, b.x2, b.y2);
    }

    for (const t of this.towers) {
      for (let i = 0; i <= t.level; i++) g.fillStyle(0xffd54f).fillRect(t.x - 14 + i * 7, t.y + 11, 5, 4);
    }

    if (this.selected) {
      this.drawRange(this.selected.x, this.selected.y, TOWERS[this.selected.type].levels[this.selected.level].range, true);
    }

    const showGhost = !!(this.placing && this.hover);
    this.ghost.setVisible(showGhost);
    if (showGhost) {
      const { c, r } = this.hover!;
      const ok = this.canPlace(c, r) && this.gold >= TOWERS[this.placing!].cost;
      const x = c * TILE + TILE / 2, y = r * TILE + TILE / 2;
      this.drawRange(x, y, TOWERS[this.placing!].levels[0].range, ok);
      g.fillStyle(ok ? 0xffffff : 0xff0000, ok ? 0.25 : 0.4).fillRect(c * TILE, r * TILE, TILE, TILE);
      this.ghost.setTexture('turret_' + this.placing).setPosition(x, y);
    }

    this.pauseText.setVisible(this.paused && !this.over);
  }

  private drawRange(x: number, y: number, range: number, ok: boolean) {
    const col = ok ? 0xffffff : 0xff0000;
    this.overlay.fillStyle(col, ok ? 0.12 : 0.15).fillCircle(x, y, range);
    this.overlay.lineStyle(1, col, 0.5).strokeCircle(x, y, range);
  }

  // ---- Eingabe & Aktionen (von UI aufgerufen) ----
  private tileAt(p: Phaser.Input.Pointer) {
    return { c: Math.floor(p.worldX / TILE), r: Math.floor(p.worldY / TILE) };
  }

  canPlace(c: number, r: number) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    if (PATH_TILES.has(c + ',' + r)) return false;
    return !this.towers.some(t => t.c === c && t.r === r);
  }

  private onClick(p: Phaser.Input.Pointer) {
    if (this.over) return;
    const { c, r } = this.tileAt(p);
    this.hover = { c, r };
    const existing = this.towers.find(t => t.c === c && t.r === r);
    if (existing) { this.selected = existing; this.placing = null; }
    else if (this.placing) {
      if (this.placeTower(this.placing, c, r) && !(p.event as MouseEvent).shiftKey) this.placing = null;
    } else this.selected = null;
    this.emitChange();
  }

  placeTower(type: TowerType, c: number, r: number) {
    const d = TOWERS[type];
    if (!this.canPlace(c, r) || this.gold < d.cost) return false;
    this.gold -= d.cost;
    const x = c * TILE + TILE / 2, y = r * TILE + TILE / 2;
    const base = this.add.image(x, y, 'base').setDepth(1);
    const turret = this.add.image(x, y, 'turret_' + type).setOrigin(14 / 40, 0.5).setDepth(2);
    this.tweens.add({ targets: [base, turret], scale: { from: 0.4, to: 1 }, duration: 150, ease: 'Back.out' });
    this.towers.push({ type, c, r, x, y, level: 0, cooldown: 0, spent: d.cost, base, turret });
    return true;
  }

  selectPlacing(type: TowerType | null) {
    this.placing = this.placing === type ? null : type;
    this.selected = null;
    this.emitChange();
  }

  startWave() {
    if (this.waveActive || this.over) return;
    this.wave++;
    this.queue = buildWave(this.wave);
    this.spawnTimer = 0;
    this.waveActive = true;
    this.emitChange();
  }

  upgrade() {
    const t = this.selected; if (!t) return;
    const next = TOWERS[t.type].levels[t.level + 1];
    if (!next || this.gold < next.cost!) return;
    this.gold -= next.cost!; t.spent += next.cost!; t.level++;
    this.tweens.add({ targets: t.turret, scale: { from: 1.3, to: 1 }, duration: 200 });
    this.emitChange();
  }

  sell() {
    const t = this.selected; if (!t) return;
    this.gold += Math.floor(t.spent * SELL_RATIO);
    t.base.destroy(); t.turret.destroy();
    this.towers = this.towers.filter(x => x !== t);
    this.selected = null;
    this.emitChange();
  }

  deselect() { this.placing = null; this.selected = null; this.emitChange(); }
  togglePause() { if (!this.over) { this.paused = !this.paused; this.emitChange(); } }
  cycleSpeed() { this.speed = this.speed === 3 ? 1 : this.speed + 1; this.emitChange(); }

  private emitChange() { this.game.events.emit('change', this); }
}
