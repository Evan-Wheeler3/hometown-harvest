/** On-screen 8-way D-pad and round buttons for touch play. */
import Phaser from 'phaser';
import { dpadDirection, type Vec } from '../input/intents.ts';

export class DPad {
  readonly gfx: Phaser.GameObjects.Graphics;
  private pointerId: number | null = null;
  private dir: Vec = { x: 0, y: 0 };
  x = 0;
  y = 0;
  r = 60;

  constructor(
    scene: Phaser.Scene,
    private readonly onChange: (v: Vec) => void,
  ) {
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(10);
    scene.input.on('pointerdown', this.down, this);
    scene.input.on('pointermove', this.move, this);
    scene.input.on('pointerup', this.up, this);
    scene.input.on('pointerupoutside', this.up, this);
  }

  layout(x: number, y: number, r: number): void {
    this.x = x;
    this.y = y;
    this.r = r;
    this.draw();
  }

  setVisible(v: boolean): void {
    this.gfx.setVisible(v);
    if (!v) this.release();
  }

  /** Touches inside this radius start steering. */
  private hit(p: Phaser.Input.Pointer): boolean {
    return Math.hypot(p.x - this.x, p.y - this.y) <= this.r * 1.35;
  }

  private down(p: Phaser.Input.Pointer) {
    if (!this.gfx.visible || this.pointerId !== null || !this.hit(p)) return;
    this.pointerId = p.id;
    this.steer(p);
  }

  private move(p: Phaser.Input.Pointer) {
    if (p.id === this.pointerId) this.steer(p);
  }

  private up(p: Phaser.Input.Pointer) {
    if (p.id === this.pointerId) this.release();
  }

  private release() {
    this.pointerId = null;
    this.set({ x: 0, y: 0 });
  }

  private steer(p: Phaser.Input.Pointer) {
    this.set(dpadDirection(p.x - this.x, p.y - this.y, this.r * 0.2));
  }

  private set(v: Vec) {
    if (v.x === this.dir.x && v.y === this.dir.y) return;
    this.dir = v;
    this.onChange(v);
    this.draw();
  }

  private draw() {
    const g = this.gfx;
    const { x, y, r } = this;
    g.clear();
    g.fillStyle(0x2b231e, 0.45).fillCircle(x, y, r);
    g.lineStyle(2, 0xf6ecd2, 0.35).strokeCircle(x, y, r);
    const arm = r * 0.34;
    const len = r * 0.82;
    // Cross.
    g.fillStyle(0xf6ecd2, 0.22);
    g.fillRoundedRect(x - arm / 2, y - len, arm, len * 2, 6);
    g.fillRoundedRect(x - len, y - arm / 2, len * 2, arm, 6);
    // Arrows, lit when active.
    const arrows: Array<[number, number]> = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    for (const [ax, ay] of arrows) {
      const active = (ax !== 0 && ax === this.dir.x) || (ay !== 0 && ay === this.dir.y);
      g.fillStyle(active ? 0xe7b75c : 0xf6ecd2, active ? 0.95 : 0.6);
      const cx = x + ax * len * 0.68;
      const cy = y + ay * len * 0.68;
      const s = arm * 0.42;
      if (ay !== 0) g.fillTriangle(cx - s, cy - ay * s * 0.6, cx + s, cy - ay * s * 0.6, cx, cy + ay * s * 0.9);
      else g.fillTriangle(cx - ax * s * 0.6, cy - s, cx - ax * s * 0.6, cy + s, cx + ax * s * 0.9, cy);
    }
  }
}

export class RoundButton {
  readonly gfx: Phaser.GameObjects.Graphics;
  readonly text: Phaser.GameObjects.Text;
  private pressed = false;
  private pointerId: number | null = null;
  x = 0;
  y = 0;
  r = 30;

  constructor(
    scene: Phaser.Scene,
    label: string,
    private readonly color: number,
    private readonly onDown: () => void,
    private readonly onUp: () => void = () => {},
  ) {
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(10);
    this.text = scene.add
      .text(0, 0, label, { fontFamily: '"Trebuchet MS", Verdana, sans-serif', fontStyle: 'bold', color: '#fff8e6' })
      .setOrigin(0.5)
      .setDepth(11);
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.gfx.visible || this.pointerId !== null) return;
      if (Math.hypot(p.x - this.x, p.y - this.y) > this.r * 1.15) return;
      this.pointerId = p.id;
      this.pressed = true;
      this.draw();
      this.onDown();
    });
    const up = (p: Phaser.Input.Pointer) => {
      if (p.id !== this.pointerId) return;
      this.pointerId = null;
      this.pressed = false;
      this.draw();
      this.onUp();
    };
    scene.input.on('pointerup', up);
    scene.input.on('pointerupoutside', up);
  }

  layout(x: number, y: number, r: number): void {
    this.x = x;
    this.y = y;
    this.r = r;
    this.text.setPosition(x, y).setFontSize(Math.round(r * 0.55));
    this.draw();
  }

  setVisible(v: boolean): void {
    this.gfx.setVisible(v);
    this.text.setVisible(v);
  }

  private draw() {
    const g = this.gfx;
    g.clear();
    g.fillStyle(0x000000, 0.25).fillCircle(this.x, this.y + 3, this.r);
    g.fillStyle(this.color, this.pressed ? 1 : 0.78).fillCircle(this.x, this.y + (this.pressed ? 2 : 0), this.r);
    g.lineStyle(2, 0xfff8e6, 0.5).strokeCircle(this.x, this.y + (this.pressed ? 2 : 0), this.r);
  }
}
