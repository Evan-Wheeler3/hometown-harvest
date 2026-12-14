/** Builds every texture in the asset manifest and loads the region map. */
import Phaser from 'phaser';
import { GENERATORS } from '../art/index.ts';
import { MAPS, TEXTURES, type TextureEntry } from '../assets/manifest.ts';
import { CONFIG } from '../config.ts';
import { SCENES } from './keys.ts';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.boot);
  }

  preload(): void {
    const { width, height } = this.scale;
    const label = this.add
      .text(width / 2, height / 2, 'Loading Franklin…', { fontFamily: 'monospace', fontSize: '16px', color: '#f6ecd2' })
      .setOrigin(0.5);
    this.load.on('progress', (p: number) => label.setText(`Loading Franklin… ${Math.round(p * 100)}%`));

    for (const [key, entry] of Object.entries(TEXTURES) as Array<[string, TextureEntry]>) {
      if (entry.kind !== 'file') continue;
      if (entry.atlasUrl) this.load.atlas(key, entry.url, entry.atlasUrl);
      else if (entry.frameWidth) this.load.spritesheet(key, entry.url, { frameWidth: entry.frameWidth, frameHeight: entry.frameHeight ?? entry.frameWidth });
      else this.load.image(key, entry.url);
    }
    this.load.json(`map:${CONFIG.defaultRegion}`, MAPS[CONFIG.defaultRegion]);
  }

  create(): void {
    for (const [key, entry] of Object.entries(TEXTURES) as Array<[string, TextureEntry]>) {
      if (entry.kind !== 'generated') continue;
      const gen = GENERATORS[entry.generator];
      if (!gen) throw new Error(`No art generator "${entry.generator}" for texture "${key}"`);
      const art = gen();
      const canvas = art instanceof HTMLCanvasElement ? art : art.canvas;
      const tex = this.textures.addCanvas(key, canvas)!;
      if (!(art instanceof HTMLCanvasElement)) {
        for (const [name, f] of Object.entries(art.frames)) tex.add(name, 0, f.x, f.y, f.w, f.h);
      } else if (entry.frameWidth) {
        const fw = entry.frameWidth;
        const fh = entry.frameHeight ?? fw;
        const cols = Math.floor(canvas.width / fw);
        const rows = Math.floor(canvas.height / fh);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) tex.add(r * cols + c, 0, c * fw, r * fh, fw, fh);
      }
    }
    this.scene.start(SCENES.title);
  }
}
