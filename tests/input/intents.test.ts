import { describe, expect, it } from 'vitest';
import { dpadDirection, Intents } from '../../src/input/intents.ts';
import { zoomFor } from '../../src/config.ts';

describe('Intents', () => {
  it('combines sources and normalizes diagonals', () => {
    const i = new Intents();
    i.keyboard = { x: 1, y: 0 };
    i.touch = { x: 0, y: 1 };
    expect(Math.hypot(i.move.x, i.move.y)).toBeCloseTo(1);
  });
  it('fires action once per press', () => {
    const i = new Intents();
    i.pressAction();
    expect(i.consumeAction()).toBe(true);
    expect(i.consumeAction()).toBe(false);
  });
});

describe('dpadDirection', () => {
  it('ignores the dead zone', () => {
    expect(dpadDirection(2, 1, 10)).toEqual({ x: 0, y: 0 });
  });
  it('quantizes to 8 directions', () => {
    expect(dpadDirection(30, 2, 10)).toEqual({ x: 1, y: 0 });
    expect(dpadDirection(-20, -21, 10)).toEqual({ x: -1, y: -1 });
    expect(dpadDirection(1, 30, 10)).toEqual({ x: 0, y: 1 });
  });
});

describe('zoomFor', () => {
  it('picks integer zoom within limits', () => {
    expect(zoomFor(390, 844)).toBe(2);
    expect(zoomFor(1920, 1080)).toBe(5);
    expect(zoomFor(8000, 8000)).toBe(6);
  });
});
