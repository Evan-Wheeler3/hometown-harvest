import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.ts';
import { TitleScene } from './scenes/TitleScene.ts';
import { UIScene } from './scenes/UIScene.ts';
import { WorldScene } from './scenes/WorldScene.ts';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1d2419',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  input: { activePointers: 3 },
  scene: [BootScene, TitleScene, WorldScene, UIScene],
});

// Handy for debugging and automated smoke tests.
(window as unknown as { __game: Phaser.Game }).__game = game;
