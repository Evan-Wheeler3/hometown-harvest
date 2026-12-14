/** Title screen: name, start prompt and the OpenStreetMap credit. */
import Phaser from 'phaser';
import { P } from '../art/palette.ts';
import { SCENES } from './keys.ts';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super(SCENES.title);
  }

  create(): void {
    const draw = () => {
      this.children.removeAll(true);
      const { width: w, height: h } = this.scale;
      const s = Math.max(1, Math.min(w, h) / 420);
      this.add.rectangle(0, 0, w, h, 0x2b3a2a).setOrigin(0);
      // A simple field of furrows as a backdrop.
      const g = this.add.graphics();
      for (let y = h * 0.62; y < h; y += 10 * s) {
        g.fillStyle(0x6d4526, 1).fillRect(0, y, w, 4 * s);
        g.fillStyle(0x8a5a33, 1).fillRect(0, y + 4 * s, w, 6 * s);
      }
      g.fillStyle(0x6ea84e, 1).fillRect(0, h * 0.58, w, h * 0.05);
      this.add
        .text(w / 2, h * 0.3, 'Hometown Harvest', {
          fontFamily: '"Trebuchet MS", Verdana, sans-serif',
          fontSize: `${Math.round(34 * s)}px`,
          fontStyle: 'bold',
          color: P.uiText,
          stroke: '#1d2419',
          strokeThickness: 6 * s,
        })
        .setOrigin(0.5);
      this.add
        .text(w / 2, h * 0.3 + 34 * s, 'Franklin, Tennessee', {
          fontFamily: '"Trebuchet MS", Verdana, sans-serif',
          fontSize: `${Math.round(15 * s)}px`,
          color: P.uiAccent,
        })
        .setOrigin(0.5);
      const prompt = this.add
        .text(w / 2, h * 0.48, this.sys.game.device.input.touch ? 'Tap to begin' : 'Press Enter or click to begin', {
          fontFamily: '"Trebuchet MS", Verdana, sans-serif',
          fontSize: `${Math.round(16 * s)}px`,
          color: P.uiText,
        })
        .setOrigin(0.5);
      this.tweens.add({ targets: prompt, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
      this.add
        .text(w / 2, h - 10 * s, 'Map data © OpenStreetMap contributors', {
          fontFamily: 'sans-serif',
          fontSize: `${Math.round(10 * s)}px`,
          color: '#f6ecd2',
          backgroundColor: 'rgba(0,0,0,0.35)',
          padding: { x: 4, y: 2 },
        })
        .setOrigin(0.5, 1);
    };
    draw();
    this.scale.on('resize', draw);
    const start = () => {
      this.scale.off('resize', draw);
      this.scene.start(SCENES.world);
    };
    this.input.once('pointerdown', start);
    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.keyboard?.once('keydown-SPACE', start);
  }
}
