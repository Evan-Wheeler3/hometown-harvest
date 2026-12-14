/**
 * One intent stream for keyboard and touch. Scenes write their source's
 * state here and read the combined result; nobody reads raw keys elsewhere.
 */
export interface Vec {
  x: number;
  y: number;
}

export class Intents {
  keyboard: Vec = { x: 0, y: 0 };
  touch: Vec = { x: 0, y: 0 };
  keyboardRun = false;
  touchRun = false;
  private actionQueued = false;
  private menuQueued = false;
  private inventoryQueued = false;

  /** Combined movement, normalized so diagonals are not faster. */
  get move(): Vec {
    let x = this.keyboard.x + this.touch.x;
    let y = this.keyboard.y + this.touch.y;
    x = Math.max(-1, Math.min(1, x));
    y = Math.max(-1, Math.min(1, y));
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  get run(): boolean {
    return this.keyboardRun || this.touchRun;
  }

  pressAction(): void {
    this.actionQueued = true;
  }

  pressMenu(): void {
    this.menuQueued = true;
  }

  pressInventory(): void {
    this.inventoryQueued = true;
  }

  consumeInventory(): boolean {
    const v = this.inventoryQueued;
    this.inventoryQueued = false;
    return v;
  }

  /** True once per press. */
  consumeAction(): boolean {
    const v = this.actionQueued;
    this.actionQueued = false;
    return v;
  }

  consumeMenu(): boolean {
    const v = this.menuQueued;
    this.menuQueued = false;
    return v;
  }
}

/** Quantize a stick vector to 8 D-pad directions with a dead zone. */
export function dpadDirection(dx: number, dy: number, deadZone: number): Vec {
  const len = Math.hypot(dx, dy);
  if (len < deadZone) return { x: 0, y: 0 };
  const angle = Math.atan2(dy, dx);
  const octant = Math.round(angle / (Math.PI / 4));
  const a = octant * (Math.PI / 4);
  const x = Math.round(Math.cos(a));
  const y = Math.round(Math.sin(a));
  return { x, y };
}
