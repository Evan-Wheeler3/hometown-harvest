/** Small reusable UI pieces: panels, buttons and item slots. Screen-space only. */
import Phaser from 'phaser';
import { getItem } from '../data/items.ts';
import type { Stack } from '../systems/inventory.ts';

export const FONT = '"Trebuchet MS", Verdana, sans-serif';
export const UI = {
  panel: 0x2b231e,
  panelLight: 0x3e322a,
  border: 0xe7b75c,
  text: '#f6ecd2',
  dim: '#bfae8e',
  accent: '#e7b75c',
  good: 0x5a8a4a,
  blue: 0x4f6fa8,
  red: 0xa2493d,
  slot: 0x5a4636,
  slotLight: 0x6e5743,
};

/** UI scale from the screen's short side; 1 on a ~420 px wide phone. */
export function uiScale(scene: Phaser.Scene): number {
  const { width, height } = scene.scale;
  return Math.max(0.8, Math.min(1.6, Math.min(width, height) / 420));
}

/** Integer pixel-art scale for 16 px icons at this UI scale. */
export function iconScale(s: number): number {
  return Math.max(2, Math.round(2 * s));
}

export function drawPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, s: number, alpha = 0.94): void {
  const r = 10 * s;
  g.fillStyle(0x000000, 0.3).fillRoundedRect(x + 3 * s, y + 4 * s, w, h, r);
  g.fillStyle(UI.panel, alpha).fillRoundedRect(x, y, w, h, r);
  g.lineStyle(Math.max(2, 3 * s), UI.border, 0.9).strokeRoundedRect(x, y, w, h, r);
  g.lineStyle(1, 0x000000, 0.4).strokeRoundedRect(x + 4 * s, y + 4 * s, w - 8 * s, h - 8 * s, r * 0.7);
}

export function text(scene: Phaser.Scene, s: number, size: number, color = UI.text, bold = false): Phaser.GameObjects.Text {
  return scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${Math.round(size * s)}px`, color, fontStyle: bold ? 'bold' : 'normal' });
}

export class Button {
  readonly container: Phaser.GameObjects.Container;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly zone: Phaser.GameObjects.Zone;
  private enabled = true;
  private down = false;
  w: number;
  h: number;

  constructor(
    scene: Phaser.Scene,
    label: string,
    private readonly onClick: () => void,
    private readonly opts: { w: number; h: number; s: number; color?: number; fontSize?: number },
  ) {
    this.w = opts.w;
    this.h = opts.h;
    this.g = scene.add.graphics();
    this.label = scene.add
      .text(opts.w / 2, opts.h / 2, label, { fontFamily: FONT, fontStyle: 'bold', fontSize: `${Math.round((opts.fontSize ?? 13) * opts.s)}px`, color: UI.text })
      .setOrigin(0.5);
    this.zone = scene.add.zone(0, 0, opts.w, opts.h).setOrigin(0).setInteractive({ useHandCursor: true });
    this.zone.on('pointerdown', () => {
      if (!this.enabled) return;
      this.down = true;
      this.draw();
    });
    this.zone.on('pointerout', () => {
      this.down = false;
      this.draw();
    });
    this.zone.on('pointerup', () => {
      if (!this.enabled || !this.down) return;
      this.down = false;
      this.draw();
      this.onClick();
    });
    this.container = scene.add.container(0, 0, [this.g, this.label, this.zone]);
    this.draw();
  }

  setLabel(t: string): this {
    this.label.setText(t);
    return this;
  }

  setEnabled(on: boolean): this {
    this.enabled = on;
    this.label.setAlpha(on ? 1 : 0.45);
    this.draw();
    return this;
  }

  setPosition(x: number, y: number): this {
    this.container.setPosition(x, y);
    return this;
  }

  private draw() {
    const { w, h, s } = this.opts;
    const c = this.opts.color ?? UI.good;
    const g = this.g;
    const dy = this.down ? 2 * s : 0;
    g.clear();
    g.fillStyle(0x000000, 0.3).fillRoundedRect(0, 3 * s, w, h, 7 * s);
    g.fillStyle(this.enabled ? c : 0x5a5048, 1).fillRoundedRect(0, dy, w, h, 7 * s);
    g.lineStyle(2, 0xfff8e6, 0.45).strokeRoundedRect(0, dy, w, h, 7 * s);
    this.label.setY(h / 2 + dy);
  }
}

/** One inventory slot: frame, icon, count and quality star. */
export class ItemSlotView {
  readonly container: Phaser.GameObjects.Container;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly qty: Phaser.GameObjects.Text;
  private readonly star: Phaser.GameObjects.Image;
  private readonly bar: Phaser.GameObjects.Graphics;
  readonly zone: Phaser.GameObjects.Zone;
  size: number;

  constructor(
    scene: Phaser.Scene,
    private s: number,
  ) {
    const k = iconScale(s);
    this.size = 16 * k + 8 * s;
    this.g = scene.add.graphics();
    this.icon = scene.add.image(this.size / 2, this.size / 2, 'farm', 'icon_hoe').setScale(k).setVisible(false);
    this.qty = scene.add
      .text(this.size - 3 * s, this.size - 1 * s, '', { fontFamily: FONT, fontStyle: 'bold', fontSize: `${Math.round(11 * s)}px`, color: '#fff8e6', stroke: '#2b231e', strokeThickness: 3 })
      .setOrigin(1, 1);
    this.star = scene.add.image(4 * s, this.size - 4 * s, 'farm', 'star_1').setOrigin(0, 1).setScale(Math.max(2, k - 1)).setVisible(false);
    this.bar = scene.add.graphics();
    this.zone = scene.add.zone(0, 0, this.size, this.size).setOrigin(0).setInteractive({ useHandCursor: true });
    this.container = scene.add.container(0, 0, [this.g, this.icon, this.star, this.qty, this.bar, this.zone]);
  }

  /** `fill` (0..1) draws a small level bar, used for the watering can. */
  set(stack: Stack | null, selected: boolean, opts: { highlight?: boolean; dim?: boolean; fill?: number } = {}): void {
    const { size, s } = this;
    const g = this.g;
    g.clear();
    g.fillStyle(opts.highlight ? UI.slotLight : UI.slot, 0.95).fillRoundedRect(0, 0, size, size, 6 * s);
    g.lineStyle(selected ? Math.max(2, 3 * s) : 1.5, selected ? 0xf6d27a : 0x2b1f18, 1).strokeRoundedRect(0, 0, size, size, 6 * s);
    g.fillStyle(0x000000, 0.18).fillRoundedRect(3 * s, size * 0.55, size - 6 * s, size * 0.38, 4 * s);
    this.bar.clear();
    if (!stack) {
      this.icon.setVisible(false);
      this.qty.setText('');
      this.star.setVisible(false);
      return;
    }
    this.icon.setFrame(`icon_${stack.id}`).setVisible(true).setAlpha(opts.dim ? 0.4 : 1);
    this.qty.setText(getItem(stack.id).stack > 1 && stack.qty > 1 ? String(stack.qty) : '');
    this.star.setVisible(!!stack.quality).setFrame(`star_${stack.quality ?? 1}`);
    if (opts.fill !== undefined) {
      const bw = size - 10 * s;
      this.bar.fillStyle(0x1b2a3a, 0.9).fillRect(5 * s, size - 6 * s, bw, 3 * s);
      this.bar.fillStyle(0x6fb6e8, 1).fillRect(5 * s, size - 6 * s, bw * Math.max(0, Math.min(1, opts.fill)), 3 * s);
    }
  }
}
