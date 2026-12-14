/** HUD over the world: location, messages, touch controls, credits. */
import Phaser from 'phaser';
import { P } from '../art/palette.ts';
import { DPad, RoundButton } from '../ui/dpad.ts';
import { EVENTS, getIntents, SCENES } from './keys.ts';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

export class UIScene extends Phaser.Scene {
  private locationText!: Phaser.GameObjects.Text;
  private locationBg!: Phaser.GameObjects.Graphics;
  private toastText!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private credit!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private dpad!: DPad;
  private btnA!: RoundButton;
  private btnRun!: RoundButton;
  private touchMode = false;

  constructor() {
    super(SCENES.ui);
  }

  create(): void {
    const intents = getIntents(this);
    this.input.addPointer(2);

    this.locationBg = this.add.graphics();
    this.locationText = this.add.text(0, 0, '', { fontFamily: FONT, fontStyle: 'bold', color: P.uiText });
    this.toastText = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        color: P.uiText,
        backgroundColor: 'rgba(43, 35, 30, 0.88)',
        padding: { x: 10, y: 8 },
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setAlpha(0)
      .setDepth(20);
    this.credit = this.add
      .text(0, 0, '© OpenStreetMap contributors', { fontFamily: 'sans-serif', color: '#fff8e6', backgroundColor: 'rgba(0,0,0,0.35)', padding: { x: 3, y: 1 } })
      .setOrigin(1, 1)
      .setAlpha(0.8);
    this.hint = this.add
      .text(0, 0, 'WASD / arrows: walk   Shift: run   E / Space: look & use', {
        fontFamily: FONT,
        color: P.uiText,
        backgroundColor: 'rgba(43, 35, 30, 0.7)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 1);

    this.dpad = new DPad(this, (v) => (intents.touch = v));
    this.btnA = new RoundButton(this, 'Use', 0x5a8a4a, () => intents.pressAction());
    this.btnRun = new RoundButton(
      this,
      'Run',
      0x4f6fa8,
      () => (intents.touchRun = true),
      () => (intents.touchRun = false),
    );

    this.setTouchMode(this.sys.game.device.input.touch);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const ev = p.event as PointerEvent | TouchEvent | undefined;
      const isTouch = !!ev && ('touches' in ev || (ev as PointerEvent).pointerType === 'touch');
      if (isTouch && !this.touchMode) this.setTouchMode(true);
    });
    this.input.keyboard?.on('keydown', () => {
      if (this.touchMode && !this.sys.game.device.input.touch) this.setTouchMode(false);
    });

    const onLocation = (name: string) => this.setLocation(name);
    const onToast = (msg: string) => this.toast(msg);
    this.game.events.on(EVENTS.location, onLocation);
    this.game.events.on(EVENTS.toast, onToast);
    this.events.once('shutdown', () => {
      this.game.events.off(EVENTS.location, onLocation);
      this.game.events.off(EVENTS.toast, onToast);
    });
    this.scale.on('resize', this.layout, this);
    this.layout();
    this.time.delayedCall(9000, () => this.tweens.add({ targets: this.hint, alpha: 0, duration: 800 }));
  }

  private setTouchMode(on: boolean): void {
    this.touchMode = on;
    this.dpad.setVisible(on);
    this.btnA.setVisible(on);
    this.btnRun.setVisible(on);
    this.hint.setVisible(!on);
  }

  private uiScale(): number {
    const { width, height } = this.scale;
    return Math.max(0.8, Math.min(1.6, Math.min(width, height) / 420));
  }

  private layout(): void {
    const { width: w, height: h } = this.scale;
    const s = this.uiScale();
    const pad = 14 * s;
    this.locationText.setFontSize(Math.round(15 * s)).setPosition(pad + 10 * s, pad + 6 * s);
    this.drawLocationBg();
    this.toastText.setFontSize(Math.round(13 * s)).setWordWrapWidth(Math.min(w - 40, 440 * s));
    this.credit.setFontSize(Math.round(9 * s)).setPosition(w - 4, h - 2);
    this.hint.setFontSize(Math.round(12 * s)).setPosition(w / 2, h - 22 * s);
    const r = 54 * s;
    this.dpad.layout(pad + r + 6 * s, h - pad - r - 14 * s, r);
    const br = 30 * s;
    this.btnA.layout(w - pad - br - 6 * s, h - pad - br - 40 * s, br);
    this.btnRun.layout(w - pad - br * 3.2, h - pad - br - 4 * s, br * 0.8);
    this.toastText.setPosition(w / 2, this.touchMode ? h - pad - r * 2 - 40 * s : h - 56 * s);
  }

  private drawLocationBg(): void {
    const s = this.uiScale();
    const t = this.locationText;
    const g = this.locationBg;
    g.clear();
    if (!t.text) return;
    g.fillStyle(0x2b231e, 0.82).fillRoundedRect(t.x - 10 * s, t.y - 6 * s, t.width + 20 * s, t.height + 12 * s, 8 * s);
    g.lineStyle(2, 0xe7b75c, 0.8).strokeRoundedRect(t.x - 10 * s, t.y - 6 * s, t.width + 20 * s, t.height + 12 * s, 8 * s);
  }

  private setLocation(name: string): void {
    this.locationText.setText(name);
    this.drawLocationBg();
  }

  private toast(msg: string): void {
    this.toastText.setText(msg);
    this.layout();
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setAlpha(1);
    this.toastTimer?.remove();
    this.toastTimer = this.time.delayedCall(3500, () => this.tweens.add({ targets: this.toastText, alpha: 0, duration: 400 }));
  }
}
