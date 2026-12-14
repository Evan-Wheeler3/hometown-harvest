/** Always-on HUD: date/time/weather/money panel, energy bar and the hotbar. */
import Phaser from 'phaser';
import { formatDate, formatTime } from '../systems/clock.ts';
import type { GameState } from '../systems/gameState.ts';
import { HOTBAR_SIZE, selectSlot } from '../systems/inventory.ts';
import { drawPanel, iconScale, ItemSlotView, text, UI } from './widgets.ts';

export class ClockPanel {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly date: Phaser.GameObjects.Text;
  private readonly time: Phaser.GameObjects.Text;
  private readonly money: Phaser.GameObjects.Text;
  private readonly weather: Phaser.GameObjects.Image;
  private readonly coin: Phaser.GameObjects.Image;
  private readonly bolt: Phaser.GameObjects.Image;
  private readonly bar: Phaser.GameObjects.Graphics;
  private s = 1;
  private right = 0;
  private top = 0;
  width = 0;
  height = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(5);
    this.bar = scene.add.graphics().setDepth(6);
    this.date = text(scene, 1, 13, UI.text, true).setDepth(6);
    this.time = text(scene, 1, 13, UI.text, true).setDepth(6);
    this.money = text(scene, 1, 13, UI.accent, true).setDepth(6);
    this.weather = scene.add.image(0, 0, 'farm', 'hud_sun').setDepth(6).setOrigin(0, 0.5);
    this.coin = scene.add.image(0, 0, 'farm', 'hud_coin').setDepth(6).setOrigin(0, 0.5);
    this.bolt = scene.add.image(0, 0, 'farm', 'hud_energy').setDepth(6).setOrigin(0, 0.5);
  }

  layout(right: number, top: number, s: number): void {
    this.s = s;
    this.right = right;
    this.top = top;
    for (const t of [this.date, this.time, this.money]) t.setFontSize(Math.round(13 * s));
    const k = Math.max(2, Math.round(1.6 * s));
    this.weather.setScale(k);
    this.coin.setScale(k);
    this.bolt.setScale(k);
  }

  update(st: GameState): void {
    const s = this.s;
    const pad = 10 * s;
    const w = 150 * s;
    const x = this.right - w;
    const y = this.top;
    const line = 20 * s;
    this.width = w;
    this.height = pad * 2 + line * 3 + 8 * s;
    this.g.clear();
    drawPanel(this.g, x, y, w, this.height, s, 0.86);
    this.date.setText(formatDate(st.clock.day)).setPosition(x + pad, y + pad);
    this.weather.setFrame(st.weather === 'rain' ? 'hud_rain' : 'hud_sun').setPosition(x + pad, y + pad + line * 1.5);
    this.time.setText(formatTime(st.clock.minute)).setPosition(x + pad + 26 * s, y + pad + line);
    this.coin.setPosition(x + pad, y + pad + line * 2.5);
    this.money.setText(`${st.money.toLocaleString('en-US')}g`).setPosition(x + pad + 26 * s, y + pad + line * 2);
    // Energy bar along the bottom.
    const by = y + pad + line * 3 + 2 * s;
    this.bolt.setPosition(x + pad, by + 2 * s);
    const bx = x + pad + 22 * s;
    const bw = w - pad * 2 - 22 * s;
    const frac = st.energy / st.maxEnergy;
    this.bar.clear();
    this.bar.fillStyle(0x1b140f, 1).fillRoundedRect(bx, by - 3 * s, bw, 9 * s, 3 * s);
    this.bar.fillStyle(frac > 0.5 ? 0x7cc25a : frac > 0.2 ? 0xe7b75c : 0xd9534a, 1).fillRoundedRect(bx + s, by - 2 * s, Math.max(0, (bw - 2 * s) * frac), 7 * s, 2 * s);
  }

  setVisible(v: boolean): void {
    for (const o of [this.g, this.bar, this.date, this.time, this.money, this.weather, this.coin, this.bolt]) o.setVisible(v);
  }
}

export class Hotbar {
  private slots: ItemSlotView[] = [];
  private readonly label: Phaser.GameObjects.Text;
  private readonly bg: Phaser.GameObjects.Graphics;
  width = 0;
  height = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly getState: () => GameState,
    private readonly onSelect: () => void,
  ) {
    this.bg = scene.add.graphics().setDepth(5);
    this.label = text(scene, 1, 12, UI.text, true).setOrigin(0.5, 1).setDepth(6).setStroke('#2b231e', 4);
  }

  /** Lay out centered on cx with its bottom at `bottom`. */
  layout(cx: number, bottom: number, s: number, maxWidth: number): void {
    for (const v of this.slots) v.container.destroy();
    this.slots = [];
    // Shrink the slots until 8 fit across.
    let us = s;
    for (let tries = 0; tries < 6; tries++) {
      const size = 16 * iconScale(us) + 8 * us;
      if (HOTBAR_SIZE * (size + 3 * us) <= maxWidth) break;
      us *= 0.85;
    }
    const gap = 3 * us;
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const v = new ItemSlotView(this.scene, us);
      v.container.setDepth(6);
      v.zone.on('pointerup', () => {
        selectSlot(this.getState().inventory, i);
        this.onSelect();
      });
      this.slots.push(v);
    }
    const size = this.slots[0].size;
    this.width = HOTBAR_SIZE * (size + gap) - gap;
    this.height = size;
    const x0 = cx - this.width / 2;
    this.slots.forEach((v, i) => v.container.setPosition(x0 + i * (size + gap), bottom - size));
    this.bg.clear();
    this.bg.fillStyle(UI.panel, 0.6).fillRoundedRect(x0 - 5 * us, bottom - size - 5 * us, this.width + 10 * us, size + 10 * us, 8 * us);
    this.label.setFontSize(Math.round(12 * s)).setPosition(cx, bottom - size - 8 * us);
    this.update();
  }

  update(): void {
    const st = this.getState();
    const inv = st.inventory;
    this.slots.forEach((v, i) => {
      const stack = inv.slots[i];
      v.set(stack, inv.selected === i, { fill: stack?.id === 'watering_can' ? st.canWater / st.canCapacity : undefined });
    });
  }

  setLabel(t: string): void {
    this.label.setText(t);
  }

  setVisible(v: boolean): void {
    this.bg.setVisible(v);
    this.label.setVisible(v);
    for (const s of this.slots) s.container.setVisible(v);
  }
}
