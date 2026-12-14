import { describe, expect, it } from 'vitest';
import { moveBox, type Box } from '../../src/systems/movement.ts';

const T = 16;
// A wall at tile column 5, all rows; plus a single block at (2, 8).
const solid = (tx: number, ty: number) => tx === 5 || (tx === 2 && ty === 8) || tx < 0 || ty < 0;

describe('moveBox', () => {
  it('moves freely in open space', () => {
    const b: Box = { x: 16, y: 16, w: 10, h: 6 };
    const r = moveBox(b, 5, 3, T, solid);
    expect(b).toMatchObject({ x: 21, y: 19 });
    expect(r).toEqual({ blockedX: false, blockedY: false });
  });

  it('stops flush against a wall', () => {
    const b: Box = { x: 60, y: 16, w: 10, h: 6 };
    const r = moveBox(b, 30, 0, T, solid);
    expect(r.blockedX).toBe(true);
    expect(b.x + b.w).toBe(80); // wall starts at 5 * 16
  });

  it('does not tunnel through walls on big steps', () => {
    const b: Box = { x: 40, y: 16, w: 10, h: 6 };
    moveBox(b, 200, 0, T, solid);
    expect(b.x + b.w).toBeLessThanOrEqual(80);
  });

  it('slides along a wall when moving diagonally', () => {
    const b: Box = { x: 70, y: 16, w: 10, h: 6 };
    moveBox(b, 10, 10, T, solid);
    expect(b.x + b.w).toBe(80);
    expect(b.y).toBe(26);
  });

  it('nudges around a corner that only clips the box', () => {
    // Block at tile (2, 8) spans x 32..48, y 128..144. Box overlaps it by 2px horizontally.
    const b: Box = { x: 46, y: 118, w: 10, h: 6 };
    moveBox(b, 0, 8, T, solid);
    const before = b.x;
    for (let i = 0; i < 4; i++) moveBox(b, 0, 2, T, solid);
    expect(b.x).toBeGreaterThan(before - 1);
    expect(b.x).toBeGreaterThanOrEqual(46);
  });

  it('stops at map edges marked solid', () => {
    const b: Box = { x: 3, y: 3, w: 10, h: 6 };
    moveBox(b, -10, -10, T, solid);
    expect(b).toMatchObject({ x: 0, y: 0 });
  });
});
