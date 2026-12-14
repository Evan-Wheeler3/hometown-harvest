/**
 * Modal panels: inventory, shop, pause menu and yes/no dialogs. Each builds
 * itself for the current screen size; the UI scene rebuilds it on resize.
 * Panels change state only through system functions.
 */
import Phaser from 'phaser';
import { getItem, QUALITY_NAMES } from '../data/items.ts';
import type { ShopDef } from '../data/shops.ts';
import { seasonOf } from '../systems/clock.ts';
import type { GameState } from '../systems/gameState.ts';
import { HOTBAR_SIZE, moveSlot } from '../systems/inventory.ts';
import { buy, buyPrice, sellPrice, sellSlot, shopBuysItem, shopStock } from '../systems/shop.ts';
import { Button, drawPanel, iconScale, ItemSlotView, text, UI } from './widgets.ts';

export abstract class Modal {
  readonly root: Phaser.GameObjects.Container;
  protected s = 1;

  constructor(
    protected readonly scene: Phaser.Scene,
    protected readonly onClose: () => void,
  ) {
    this.root = scene.add.container(0, 0).setDepth(50);
  }

  /** Rebuild for the screen size. */
  build(s: number): void {
    this.s = s;
    this.root.removeAll(true);
    const { width: w, height: h } = this.scene.scale;
    const back = this.scene.add.rectangle(0, 0, w, h, 0x0d0a08, 0.45).setOrigin(0).setInteractive();
    back.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.getDistance() < 10 && this.closeOnBackdrop) this.onClose();
    });
    this.root.add(back);
    this.draw(w, h);
  }

  protected closeOnBackdrop = true;
  protected abstract draw(w: number, h: number): void;

  private dead = false;

  /** Refresh after the game state changed (deferred: it may run inside a button's own handler). */
  refresh(): void {
    this.scene.time.delayedCall(0, () => !this.dead && this.build(this.s));
  }

  destroy(): void {
    this.dead = true;
    this.root.destroy(true);
  }

  protected panel(x: number, y: number, w: number, h: number): void {
    const g = this.scene.add.graphics();
    drawPanel(g, x, y, w, h, this.s);
    // Swallow clicks on the panel itself so they don't reach the backdrop.
    const z = this.scene.add.zone(x, y, w, h).setOrigin(0).setInteractive();
    this.root.add([g, z]);
  }

  protected closeButton(x: number, y: number): void {
    const s = this.s;
    const b = new Button(this.scene, '✕', this.onClose, { w: 30 * s, h: 28 * s, s, color: UI.red, fontSize: 14 });
    b.setPosition(x - 30 * s, y);
    this.root.add(b.container);
  }

  protected label(x: number, y: number, str: string, size: number, color = UI.text, bold = false): Phaser.GameObjects.Text {
    const t = text(this.scene, this.s, size, color, bold).setText(str).setPosition(x, y);
    this.root.add(t);
    return t;
  }
}

/** 8 x 3 grid of slots. Arrange mode: tap one slot then another to swap, or drag. Pick mode: tap to choose. */
class InventoryGrid {
  readonly slots: ItemSlotView[] = [];
  picked: number | null = null;
  private press: { slot: number; x: number; y: number } | null = null;
  private ghost: Phaser.GameObjects.Image | null = null;
  readonly width: number;
  readonly height: number;
  private readonly gap: number;

  constructor(
    private readonly scene: Phaser.Scene,
    root: Phaser.GameObjects.Container,
    private readonly state: GameState,
    x: number,
    y: number,
    s: number,
    private readonly mode: 'arrange' | 'pick',
    private readonly onChange: () => void,
    private readonly dim: (slot: number) => boolean = () => false,
  ) {
    this.gap = Math.round(4 * s);
    const inv = state.inventory;
    for (let i = 0; i < inv.slots.length; i++) {
      const v = new ItemSlotView(scene, s);
      const col = i % HOTBAR_SIZE;
      const row = Math.floor(i / HOTBAR_SIZE);
      // A little extra space between the hotbar row and the backpack.
      v.container.setPosition(x + col * (v.size + this.gap), y + row * (v.size + this.gap) + (row > 0 ? 6 * s : 0));
      v.zone.on('pointerdown', (p: Phaser.Input.Pointer) => (this.press = { slot: i, x: p.x, y: p.y }));
      root.add(v.container);
      this.slots.push(v);
    }
    const size = this.slots[0].size;
    this.width = HOTBAR_SIZE * (size + this.gap) - this.gap;
    this.height = Math.ceil(inv.slots.length / HOTBAR_SIZE) * (size + this.gap) + 6 * s;
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    this.paint();
  }

  private slotAt(px: number, py: number): number | null {
    for (let i = 0; i < this.slots.length; i++) {
      const c = this.slots[i].container;
      const m = c.getWorldTransformMatrix();
      const size = this.slots[i].size;
      if (px >= m.tx && px < m.tx + size && py >= m.ty && py < m.ty + size) return i;
    }
    return null;
  }

  private onMove(p: Phaser.Input.Pointer) {
    if (!this.press || this.mode !== 'arrange' || !p.isDown) return;
    const st = this.state.inventory.slots[this.press.slot];
    if (!st) return;
    if (!this.ghost && Math.hypot(p.x - this.press.x, p.y - this.press.y) > 8) {
      const k = iconScale(this.slots[0].size / 40);
      this.ghost = this.scene.add.image(p.x, p.y, 'farm', `icon_${st.id}`).setScale(k + 1).setDepth(60).setAlpha(0.9);
    }
    this.ghost?.setPosition(p.x, p.y);
  }

  private onUp(p: Phaser.Input.Pointer) {
    const press = this.press;
    this.press = null;
    if (!press) return;
    const inv = this.state.inventory;
    const target = this.slotAt(p.x, p.y);
    if (this.ghost) {
      this.ghost.destroy();
      this.ghost = null;
      if (target !== null && target !== press.slot) moveSlot(inv, press.slot, target);
      this.picked = null;
    } else if (target === press.slot) {
      if (this.mode === 'pick') this.picked = inv.slots[target] ? target : null;
      else if (this.picked === null) this.picked = inv.slots[target] ? target : null;
      else if (this.picked === target) this.picked = null;
      else {
        moveSlot(inv, this.picked, target);
        this.picked = null;
      }
    } else return;
    this.paint();
    this.onChange();
  }

  paint(): void {
    const inv = this.state.inventory;
    this.slots.forEach((v, i) => {
      const st = inv.slots[i];
      v.set(st, this.picked === i, {
        highlight: i < HOTBAR_SIZE,
        dim: this.dim(i),
        fill: st?.id === 'watering_can' ? this.state.canWater / this.state.canCapacity : undefined,
      });
    });
  }

  destroy(): void {
    this.scene.input.off('pointermove', this.onMove, this);
    this.scene.input.off('pointerup', this.onUp, this);
    this.ghost?.destroy();
  }
}

function describeStack(state: GameState, slot: number | null): { title: string; body: string } {
  const st = slot === null ? null : state.inventory.slots[slot];
  if (!st) return { title: '', body: '' };
  const def = getItem(st.id);
  const q = QUALITY_NAMES[st.quality ?? 0];
  const price = def.sell !== undefined ? `  ·  Sells for ${sellPrice(st.id, st.quality ?? 0)}g` : '';
  const energy = def.energy ? `  ·  Eat: +${def.energy} energy` : '';
  return { title: `${q ? q + ' ' : ''}${def.name}${st.qty > 1 ? ` ×${st.qty}` : ''}`, body: `${def.description}${price}${energy}` };
}

export class InventoryPanel extends Modal {
  private grid: InventoryGrid | null = null;
  private picked: number | null = null;

  constructor(
    scene: Phaser.Scene,
    private readonly state: GameState,
    onClose: () => void,
    private readonly onChanged: () => void,
  ) {
    super(scene, onClose);
  }

  protected draw(w: number, h: number): void {
    const s = this.s;
    this.grid?.destroy();
    const pad = 14 * s;
    const probe = new ItemSlotView(this.scene, s);
    const gridW = HOTBAR_SIZE * (probe.size + 4 * s) - 4 * s;
    probe.container.destroy();
    const pw = Math.min(w - 12, gridW + pad * 2);
    const ph = Math.min(h - 12, 3 * (probe.size + 4 * s) + 150 * s);
    const x = (w - pw) / 2;
    const y = (h - ph) / 2;
    this.panel(x, y, pw, ph);
    this.label(x + pad, y + pad, 'Backpack', 17, UI.accent, true);
    this.closeButton(x + pw - pad + 6 * s, y + pad - 4 * s);
    const hint = this.label(x + pad, y + pad + 24 * s, 'Top row is your hotbar. Tap an item, then tap another slot to move it (or drag).', 10.5, UI.dim);
    hint.setWordWrapWidth(pw - pad * 2);
    const gy = y + pad + 30 * s + hint.height;
    const info = this.label(x + pad, 0, '', 13, UI.text, true);
    const body = this.label(x + pad, 0, '', 11, UI.dim).setWordWrapWidth(pw - pad * 2);
    const show = () => {
      const d = describeStack(this.state, this.grid?.picked ?? null);
      info.setText(d.title || 'Tap an item to see it.');
      body.setText(d.body);
    };
    this.grid = new InventoryGrid(this.scene, this.root, this.state, x + (pw - gridW) / 2, gy, s, 'arrange', () => {
      this.picked = this.grid?.picked ?? null;
      show();
      this.onChanged();
    });
    this.grid.picked = this.picked;
    this.grid.paint();
    info.setY(gy + this.grid.height + 8 * s);
    body.setY(info.y + info.height + 3 * s);
    show();
  }

  destroy(): void {
    this.grid?.destroy();
    super.destroy();
  }
}

export class ShopPanel extends Modal {
  private tab: 'buy' | 'sell' = 'buy';
  private grid: InventoryGrid | null = null;
  private picked: number | null = null;
  private note = '';

  constructor(
    scene: Phaser.Scene,
    private readonly state: GameState,
    private readonly shop: ShopDef,
    onClose: () => void,
    private readonly onChanged: () => void,
  ) {
    super(scene, onClose);
  }

  protected draw(w: number, h: number): void {
    const s = this.s;
    this.grid?.destroy();
    this.grid = null;
    const pad = 14 * s;
    const probe = new ItemSlotView(this.scene, s);
    const size = probe.size;
    probe.container.destroy();
    const gridW = HOTBAR_SIZE * (size + 4 * s) - 4 * s;
    const pw = Math.min(w - 12, gridW + pad * 2);
    const ph = Math.min(h - 12, 3 * (size + 4 * s) + 200 * s);
    const x = (w - pw) / 2;
    const y = (h - ph) / 2;
    this.panel(x, y, pw, ph);
    this.label(x + pad, y + pad, this.shop.name, 17, UI.accent, true);
    this.closeButton(x + pw - pad + 6 * s, y + pad - 4 * s);
    this.label(x + pad, y + pad + 24 * s, `“${this.shop.greeting}”`, 10.5, UI.dim).setWordWrapWidth(pw - pad * 2 - 70 * s);
    const money = this.label(x + pw - pad, y + pad + 24 * s, `${this.state.money}g`, 15, UI.accent, true).setOrigin(1, 0);
    money.setY(y + pad + 26 * s);

    const tabY = y + pad + 52 * s;
    const tabW = 90 * s;
    for (const [i, t] of (['buy', 'sell'] as const).entries()) {
      const b = new Button(this.scene, t === 'buy' ? 'Buy' : 'Sell', () => {
        this.tab = t;
        this.picked = null;
        this.note = '';
        this.refresh();
      }, { w: tabW, h: 28 * s, s, color: this.tab === t ? UI.good : 0x5a5048 });
      b.setPosition(x + pad + i * (tabW + 8 * s), tabY);
      this.root.add(b.container);
    }
    const top = tabY + 40 * s;
    if (this.tab === 'buy') this.drawBuy(x, top, pw, pad, size);
    else this.drawSell(x, top, pw, pad, gridW);
    if (this.note) this.label(x + pad, y + ph - pad - 14 * s, this.note, 11.5, UI.accent);
  }

  private drawBuy(x: number, top: number, pw: number, pad: number, size: number): void {
    const s = this.s;
    const season = seasonOf(this.state.clock.day);
    const stock = shopStock(this.shop, season);
    if (!stock.length) {
      this.label(x + pad, top, 'Nothing grows this season. Come back in spring!', 12, UI.dim);
      return;
    }
    const rowH = size + 8 * s;
    stock.forEach((id, i) => {
      const def = getItem(id);
      const price = buyPrice(id) ?? 0;
      const ry = top + i * rowH;
      const slot = new ItemSlotView(this.scene, s);
      slot.set({ id, qty: 1 }, false);
      slot.container.setPosition(x + pad, ry);
      this.root.add(slot.container);
      this.label(x + pad + size + 10 * s, ry + 4 * s, def.name, 13, UI.text, true);
      this.label(x + pad + size + 10 * s, ry + 22 * s, `${price}g  ·  ${def.description}`, 10, UI.dim).setWordWrapWidth(pw - pad * 2 - size - 130 * s);
      const mk = (qty: number, bx: number) => {
        const b = new Button(this.scene, `×${qty}`, () => {
          const r = buy(this.state, this.shop, season, id, qty);
          this.note = r.ok ? `Bought ${qty} ${def.name} for ${r.cost}g.` : r.reason === 'no_money' ? "You can't afford that." : r.reason === 'no_room' ? 'Your backpack is full.' : '';
          this.onChanged();
          this.refresh();
        }, { w: 50 * s, h: 30 * s, s });
        b.setEnabled(this.state.money >= price * qty);
        b.setPosition(bx, ry + (size - 30 * s) / 2);
        this.root.add(b.container);
      };
      mk(1, x + pw - pad - 108 * s);
      mk(5, x + pw - pad - 52 * s);
    });
  }

  private drawSell(x: number, top: number, pw: number, pad: number, gridW: number): void {
    const s = this.s;
    const inv = this.state.inventory;
    const sellable = (i: number) => {
      const st = inv.slots[i];
      return !!st && shopBuysItem(this.shop, st.id);
    };
    const info = this.label(x + pad, 0, '', 12.5, UI.text, true);
    const actions: Button[] = [];
    const show = () => {
      for (const b of actions) b.container.destroy();
      actions.length = 0;
      const p = this.grid?.picked ?? null;
      const st = p === null ? null : inv.slots[p];
      if (!st) {
        info.setText('Tap something to sell.');
        return;
      }
      if (!sellable(p!)) {
        info.setText(`${getItem(st.id).name}: not something this shop buys.`);
        return;
      }
      const each = sellPrice(st.id, st.quality ?? 0);
      const q = QUALITY_NAMES[st.quality ?? 0];
      info.setText(`${q ? q + ' ' : ''}${getItem(st.id).name} — ${each}g each`);
      const sell = (qty: number) => () => {
        const got = sellSlot(this.state, this.shop, p!, qty);
        this.state.stats.totalEarned += got;
        this.note = `Sold for ${got}g.`;
        if (!inv.slots[p!]) this.picked = null;
        this.onChanged();
        this.refresh();
      };
      const by = info.y + info.height + 6 * s;
      const one = new Button(this.scene, `Sell 1 (${each}g)`, sell(1), { w: 120 * s, h: 30 * s, s, color: UI.blue });
      const all = new Button(this.scene, `Sell all (${each * st.qty}g)`, sell(st.qty), { w: 140 * s, h: 30 * s, s, color: UI.blue });
      one.setPosition(x + pad, by);
      all.setPosition(x + pad + 130 * s, by);
      this.root.add([one.container, all.container]);
      actions.push(one, all);
    };
    this.grid = new InventoryGrid(this.scene, this.root, this.state, x + (pw - gridW) / 2, top, s, 'pick', () => {
      this.picked = this.grid?.picked ?? null;
      show();
    }, (i) => !!inv.slots[i] && !sellable(i));
    this.grid.picked = this.picked;
    this.grid.paint();
    info.setY(top + this.grid.height + 6 * s);
    show();
  }

  destroy(): void {
    this.grid?.destroy();
    super.destroy();
  }
}

export interface MenuItem {
  label: string;
  onClick: () => void;
  color?: number;
}

export class MenuPanel extends Modal {
  constructor(
    scene: Phaser.Scene,
    private readonly title: string,
    private readonly items: MenuItem[],
    onClose: () => void,
    private readonly footer = '',
  ) {
    super(scene, onClose);
  }

  protected draw(w: number, h: number): void {
    const s = this.s;
    const pad = 16 * s;
    const bh = 34 * s;
    const gap = 8 * s;
    const pw = Math.min(w - 20, 280 * s);
    const ph = pad * 2 + 34 * s + this.items.length * (bh + gap) + (this.footer ? 30 * s : 0);
    const x = (w - pw) / 2;
    const y = Math.max(6, (h - ph) / 2);
    this.panel(x, y, pw, ph);
    this.label(x + pw / 2, y + pad, this.title, 17, UI.accent, true).setOrigin(0.5, 0);
    this.items.forEach((it, i) => {
      const b = new Button(this.scene, it.label, it.onClick, { w: pw - pad * 2, h: bh, s, color: it.color ?? UI.good, fontSize: 13 });
      b.setPosition(x + pad, y + pad + 34 * s + i * (bh + gap));
      this.root.add(b.container);
    });
    if (this.footer)
      this.label(x + pw / 2, y + ph - pad - 12 * s, this.footer, 10, UI.dim).setOrigin(0.5, 0.5).setAlign('center').setWordWrapWidth(pw - pad * 2);
  }
}

export class ConfirmDialog extends Modal {
  constructor(
    scene: Phaser.Scene,
    private readonly message: string,
    private readonly yes: string,
    private readonly no: string,
    private readonly onYes: () => void,
    onClose: () => void,
  ) {
    super(scene, onClose);
  }

  protected draw(w: number, h: number): void {
    const s = this.s;
    const pad = 16 * s;
    const pw = Math.min(w - 20, 320 * s);
    const t = text(this.scene, s, 14).setText(this.message).setWordWrapWidth(pw - pad * 2).setAlign('center');
    const ph = pad * 3 + t.height + 36 * s;
    const x = (w - pw) / 2;
    const y = (h - ph) / 2;
    this.panel(x, y, pw, ph);
    t.setPosition(x + pw / 2, y + pad).setOrigin(0.5, 0);
    this.root.add(t);
    const bw = (pw - pad * 3) / 2;
    const by = y + pad * 2 + t.height;
    const yes = new Button(this.scene, this.yes, this.onYes, { w: bw, h: 36 * s, s });
    const no = new Button(this.scene, this.no, this.onClose, { w: bw, h: 36 * s, s, color: 0x6a5a4e });
    yes.setPosition(x + pad, by);
    no.setPosition(x + pad * 2 + bw, by);
    this.root.add([yes.container, no.container]);
  }
}
