/** Draws the farm state: tilled soil under everything, crops depth-sorted with the player. */
import Phaser from 'phaser';
import { CROP_FRAME_H, CROP_GROUND_Y } from '../art/farming.ts';
import { CONFIG } from '../config.ts';
import { cropStage, type Farm } from '../systems/farm.ts';

interface PlotSprites {
  soil: Phaser.GameObjects.Image;
  crop: Phaser.GameObjects.Image | null;
}

export class FarmView {
  private sprites = new Map<string, PlotSprites>();

  constructor(
    private readonly scene: Phaser.Scene,
    private farm: Farm,
  ) {}

  setFarm(farm: Farm): void {
    this.farm = farm;
    this.sync();
  }

  /** Bring sprites in line with the farm state. Cheap enough to call after every change. */
  sync(): void {
    const T = CONFIG.tile;
    const seen = new Set<string>();
    for (const [k, plot] of Object.entries(this.farm.plots)) {
      seen.add(k);
      const [x, y] = k.split(',').map(Number);
      let s = this.sprites.get(k);
      if (!s) {
        s = { soil: this.scene.add.image(x * T, y * T, 'farm', 'soil').setOrigin(0).setDepth(-9), crop: null };
        this.sprites.set(k, s);
      }
      s.soil.setFrame(plot.watered ? 'soil_wet' : 'soil');
      if (plot.crop) {
        const frame = `crop_${plot.crop.id}_${cropStage(plot.crop)}`;
        if (!s.crop)
          s.crop = this.scene.add
            .image((x + 0.5) * T, (y + 1) * T - 2, 'farm', frame)
            .setOrigin(0.5, CROP_GROUND_Y / CROP_FRAME_H)
            .setDepth((y + 1) * T - 2);
        else s.crop.setFrame(frame);
      } else if (s.crop) {
        s.crop.destroy();
        s.crop = null;
      }
    }
    for (const [k, s] of this.sprites) {
      if (seen.has(k)) continue;
      s.soil.destroy();
      s.crop?.destroy();
      this.sprites.delete(k);
    }
  }

  destroy(): void {
    for (const s of this.sprites.values()) {
      s.soil.destroy();
      s.crop?.destroy();
    }
    this.sprites.clear();
  }
}
