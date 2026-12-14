/**
 * Screen-space layer over the world: HUD, hotbar, touch controls, menus,
 * night tint and rain. Talks to WorldScene only through game events and the
 * shared session; game rules come from src/systems.
 */
import Phaser from 'phaser';
import { getItem } from '../data/items.ts';
import { SHOPS, type ShopDef } from '../data/shops.ts';
import { browserStorage, downloadText, pickTextFile, Session } from '../game/session.ts';
import { darkness, formatDate } from '../systems/clock.ts';
import type { DayReport } from '../systems/gameState.ts';
import { selectedStack } from '../systems/inventory.ts';
import { parseSave } from '../systems/save.ts';
import { DPad, RoundButton } from '../ui/dpad.ts';
import { ClockPanel, Hotbar } from '../ui/hud.ts';
import { ConfirmDialog, InventoryPanel, MenuPanel, type Modal, ShopPanel } from '../ui/panels.ts';
import { Button, FONT, UI, uiScale } from '../ui/widgets.ts';
import { EVENTS, getIntents, getSession, SCENES, setSession } from './keys.ts';

export class UIScene extends Phaser.Scene {
  private session!: Session;
  private locationText!: Phaser.GameObjects.Text;
  private locationBg!: Phaser.GameObjects.Graphics;
  private toastText!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private credit!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private night!: Phaser.GameObjects.Rectangle;
  private rain!: Phaser.GameObjects.Particles.ParticleEmitter;
  private clock!: ClockPanel;
  private hotbar!: Hotbar;
  private bagBtn!: Button;
  private menuBtn!: Button;
  private dpad!: DPad;
  private btnA!: RoundButton;
  private btnRun!: RoundButton;
  private touchMode = false;
  private modal: Modal | null = null;

  constructor() {
    super(SCENES.ui);
  }

  create(): void {
    this.session = getSession(this)!;
    this.modal = null;
    const intents = getIntents(this);
    this.input.addPointer(2);

    this.night = this.add.rectangle(0, 0, 10, 10, 0x141a44, 0).setOrigin(0).setDepth(-10);
    this.rain = this.add.particles(0, 0, 'farm', {
      frame: 'raindrop',
      x: { min: -40, max: 2000 },
      y: -12,
      lifespan: 1100,
      speedY: { min: 520, max: 640 },
      speedX: { min: -70, max: -50 },
      scale: 2,
      alpha: { start: 0.85, end: 0.6 },
      quantity: 2,
      frequency: 16,
      emitting: false,
    });
    this.rain.setDepth(-9);

    this.locationBg = this.add.graphics();
    this.locationText = this.add.text(0, 0, '', { fontFamily: FONT, fontStyle: 'bold', color: UI.text });
    this.toastText = this.add
      .text(0, 0, '', { fontFamily: FONT, color: UI.text, backgroundColor: 'rgba(43, 35, 30, 0.9)', padding: { x: 10, y: 8 }, align: 'center' })
      .setOrigin(0.5, 1)
      .setAlpha(0)
      .setDepth(40);
    this.credit = this.add
      .text(0, 0, '© OpenStreetMap contributors', { fontFamily: 'sans-serif', color: '#fff8e6', backgroundColor: 'rgba(0,0,0,0.35)', padding: { x: 3, y: 1 } })
      .setOrigin(1, 1)
      .setAlpha(0.8);
    this.hint = this.add
      .text(0, 0, 'WASD: walk  ·  Shift: run  ·  E/Space: use  ·  1–8 / wheel: pick item  ·  I: backpack  ·  Esc: menu', {
        fontFamily: FONT,
        color: UI.text,
        backgroundColor: 'rgba(43, 35, 30, 0.75)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0, 0)
      .setDepth(4);

    this.clock = new ClockPanel(this);
    this.hotbar = new Hotbar(this, () => this.session.state, () => this.onState());

    this.dpad = new DPad(this, (v) => (intents.touch = v));
    this.btnA = new RoundButton(this, 'Use', 0x5a8a4a, () => intents.pressAction());
    this.btnRun = new RoundButton(this, 'Run', 0x4f6fa8, () => (intents.touchRun = true), () => (intents.touchRun = false));

    this.setTouchMode(this.sys.game.device.input.touch);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const ev = p.event as PointerEvent | TouchEvent | undefined;
      const isTouch = !!ev && ('touches' in ev || (ev as PointerEvent).pointerType === 'touch');
      if (isTouch && !this.touchMode) this.setTouchMode(true);
    });
    this.input.keyboard?.on('keydown', () => {
      if (this.touchMode && !this.sys.game.device.input.touch) this.setTouchMode(false);
    });

    const ev = this.game.events;
    const handlers: Array<[string, (...a: never[]) => void]> = [
      [EVENTS.location, (name: string) => this.setLocation(name)],
      [EVENTS.toast, (msg: string) => this.toast(msg)],
      [EVENTS.state, () => this.onState()],
      [EVENTS.openShop, (id: string) => this.openShop(id)],
      [EVENTS.askSleep, () => this.askSleep()],
      [EVENTS.dayStarted, (r: DayReport) => this.onDay(r)],
    ];
    for (const [name, fn] of handlers) ev.on(name, fn);
    this.events.once('shutdown', () => {
      for (const [name, fn] of handlers) ev.off(name, fn);
      this.scale.off('resize', this.layout, this);
      this.modal?.destroy();
      this.modal = null;
    });
    this.scale.on('resize', this.layout, this);
    this.layout();
    this.onState();
    this.time.delayedCall(12000, () => this.tweens.add({ targets: this.hint, alpha: 0, duration: 800 }));
    if (this.session.state.clock.day === 0 && this.session.state.clock.minute < 6 * 60 + 5)
      this.time.delayedCall(700, () => this.toast('Welcome to your farm! Till the soil with the hoe, plant radish seeds and water them. Riverbend Mercantile downtown sells more seeds.'));
  }

  update(): void {
    const intents = getIntents(this);
    if (intents.consumeMenu()) {
      if (this.modal) this.closeModal();
      else this.openMenu();
    }
    if (intents.consumeInventory()) {
      if (this.modal instanceof InventoryPanel) this.closeModal();
      else if (!this.modal) this.openInventory();
    }
  }

  // ------------------------------------------------------------------ layout
  private setTouchMode(on: boolean): void {
    this.touchMode = on;
    this.applyControlsVisibility();
    this.hint.setVisible(!on);
    this.layout();
  }

  private applyControlsVisibility(): void {
    const show = this.touchMode && !this.modal;
    this.dpad.setVisible(show);
    this.btnA.setVisible(show);
    this.btnRun.setVisible(show);
  }

  private layout(): void {
    const { width: w, height: h } = this.scale;
    const s = uiScale(this);
    const pad = 12 * s;
    this.night.setSize(w, h);
    this.rain.setPosition(0, 0);
    this.locationText.setFontSize(Math.round(14 * s)).setPosition(pad + 10 * s, pad + 6 * s);
    this.drawLocationBg();
    this.clock.layout(w - pad, pad, s);
    this.clock.update(this.session.state);
    this.toastText.setFontSize(Math.round(13 * s)).setWordWrapWidth(Math.min(w - 40, 460 * s));
    this.credit.setFontSize(Math.round(9 * s)).setPosition(w - 4, h - 2);
    this.hint.setFontSize(Math.round(11 * s)).setPosition(pad, pad + 44 * s).setWordWrapWidth(Math.max(160 * s, w - pad * 3 - 160 * s));

    // Bag and menu buttons under the clock.
    this.bagBtn?.container.destroy();
    this.menuBtn?.container.destroy();
    const bw = 70 * s;
    const bh = 28 * s;
    const by = pad + this.clock.height + 8 * s;
    this.bagBtn = new Button(this, 'Bag', () => !this.modal && this.openInventory(), { w: bw, h: bh, s, color: 0x7a5a3a, fontSize: 12 });
    this.menuBtn = new Button(this, 'Menu', () => (this.modal ? this.closeModal() : this.openMenu()), { w: bw, h: bh, s, color: 0x7a5a3a, fontSize: 12 });
    this.menuBtn.setPosition(w - pad - bw, by).container.setDepth(6);
    this.bagBtn.setPosition(w - pad - bw * 2 - 6 * s, by).container.setDepth(6);

    // Touch controls; the hotbar sits between them, or above them on narrow screens.
    const r = 50 * s;
    this.dpad.layout(pad + r + 6 * s, h - pad - r - 14 * s, r);
    const br = 30 * s;
    this.btnA.layout(w - pad - br - 6 * s, h - pad - br - 40 * s, br);
    this.btnRun.layout(w - pad - br * 3.2, h - pad - br - 4 * s, br * 0.8);
    const controlsW = (pad + r * 2 + 20 * s) * 2;
    let hotbarBottom = h - 14 * s;
    let maxW = w - 20;
    if (this.touchMode) {
      if (w - controlsW >= 300 * s) maxW = w - controlsW;
      else hotbarBottom = h - pad - r * 2 - 36 * s;
    }
    this.hotbar.layout(w / 2, hotbarBottom, s, maxW);
    this.hotbar.setVisible(!this.modal);
    const toastY = hotbarBottom - this.hotbar.height - 30 * s;
    this.toastText.setPosition(w / 2, toastY);
    this.modal?.build(s);
  }

  private drawLocationBg(): void {
    const s = uiScale(this);
    const t = this.locationText;
    const g = this.locationBg;
    g.clear();
    if (!t.text) return;
    g.fillStyle(0x2b231e, 0.82).fillRoundedRect(t.x - 10 * s, t.y - 6 * s, t.width + 20 * s, t.height + 12 * s, 8 * s);
    g.lineStyle(2, 0xe7b75c, 0.8).strokeRoundedRect(t.x - 10 * s, t.y - 6 * s, t.width + 20 * s, t.height + 12 * s, 8 * s);
  }

  // ------------------------------------------------------------------ state
  private onState(): void {
    const st = this.session.state;
    this.clock.update(st);
    this.hotbar.update();
    const sel = selectedStack(st.inventory);
    this.hotbar.setLabel(sel ? getItem(sel.id).name : '');
    const dark = darkness(st.clock.minute);
    this.night.setFillStyle(0x141a44, dark * 0.5 + (st.weather === 'rain' ? 0.12 : 0));
    const raining = st.weather === 'rain';
    if (raining !== this.rain.emitting) {
      if (raining) this.rain.start();
      else this.rain.stop();
    }
  }

  private setLocation(name: string): void {
    this.locationText.setText(name);
    this.drawLocationBg();
  }

  private toast(msg: string, ms = 3800): void {
    this.toastText.setText(msg);
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setAlpha(1);
    this.toastTimer?.remove();
    this.toastTimer = this.time.delayedCall(ms, () => this.tweens.add({ targets: this.toastText, alpha: 0, duration: 400 }));
  }

  private onDay(r: DayReport): void {
    const weather = r.weather === 'rain' ? 'Rain today, so the crops are watered.' : 'A sunny day.';
    const forecast = r.forecast === 'rain' ? ' Tomorrow looks rainy.' : '';
    const out = r.passedOut ? 'You stayed out too late and woke up at home, tired. ' : '';
    this.toast(`${out}${formatDate(r.newDay)}. ${weather}${forecast} Game saved.`, 5000);
  }

  // ------------------------------------------------------------------ modals
  private openModal(m: Modal): void {
    this.modal?.destroy();
    this.modal = m;
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setAlpha(0);
    m.build(uiScale(this));
    this.hotbar.setVisible(false);
    this.applyControlsVisibility();
    getIntents(this).touch = { x: 0, y: 0 };
    this.game.events.emit(EVENTS.modal, true);
  }

  private closeModal(): void {
    this.modal?.destroy();
    this.modal = null;
    this.hotbar.setVisible(true);
    this.applyControlsVisibility();
    this.onState();
    this.game.events.emit(EVENTS.modal, false);
  }

  private openInventory(): void {
    this.openModal(new InventoryPanel(this, this.session.state, () => this.closeModal(), () => this.onState()));
  }

  private openShop(id: string): void {
    const shop = (SHOPS as Record<string, ShopDef>)[id];
    if (shop) this.openModal(new ShopPanel(this, this.session.state, shop, () => this.closeModal(), () => this.onState()));
  }

  private askSleep(): void {
    const late = this.session.state.clock.minute < 18 * 60 ? ' It is still early.' : '';
    this.openModal(
      new ConfirmDialog(this, `Your farmhouse. Go to bed and end the day?${late}`, 'Sleep', 'Not yet', () => {
        this.closeModal();
        this.game.events.emit(EVENTS.sleep);
      }, () => this.closeModal()),
    );
  }

  private openMenu(): void {
    const storage = browserStorage();
    this.openModal(
      new MenuPanel(
        this,
        'Paused',
        [
          { label: 'Resume', onClick: () => this.closeModal() },
          { label: 'Backpack', onClick: () => this.openInventory() },
          { label: 'Save game', onClick: () => this.toast(this.session.save() ?? `Saved to slot ${this.session.slot + 1}.`) },
          { label: 'Export save file', color: UI.blue, onClick: () => this.exportSave() },
          { label: 'Import save file', color: UI.blue, onClick: () => void this.importSave() },
          {
            label: 'Save & quit to title',
            color: 0x7a5a3a,
            onClick: () => {
              const err = this.session.save();
              if (err) this.toast(err);
              this.closeModal();
              this.game.events.emit(EVENTS.quit);
            },
          },
        ],
        () => this.closeModal(),
        storage ? `Slot ${this.session.slot + 1}. The game also saves every time you sleep.` : 'Saving is blocked in this browser; use Export to keep progress.',
      ),
    );
  }

  private exportSave(): void {
    const st = this.session.state;
    downloadText(`hometown-harvest-slot${this.session.slot + 1}-day${st.clock.day + 1}.json`, this.session.exportJson());
    this.toast('Save file downloaded.');
  }

  private async importSave(): Promise<void> {
    const json = await pickTextFile();
    if (!json) return;
    const storage = browserStorage();
    try {
      const s = storage ? Session.importInto(storage, this.session.slot, json) : new Session(parseSave(json).state, this.session.slot, null);
      setSession(this, s);
      this.closeModal();
      this.scene.start(SCENES.world);
    } catch (e) {
      this.toast(`Import failed: ${(e as Error).message}`);
    }
  }
}
