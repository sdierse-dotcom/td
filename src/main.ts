import Phaser from 'phaser';
import { WIDTH, HEIGHT } from './data';
import { GameScene } from './GameScene';
import { setupUI } from './ui';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'board',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#1b1f24',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
  scene: [GameScene],
});

setupUI(game);

// Für Debugging/Tests in der Konsole
(window as unknown as { game: Phaser.Game }).game = game;
