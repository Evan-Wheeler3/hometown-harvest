import { describe, expect, it } from 'vitest';
import { maximalRectangle, rectifyBuilding, type RectifyGrid } from '../../scripts/lib/rectify.ts';

function grid(w: number, h: number, blocked: number[] = []): RectifyGrid {
  const b = new Set(blocked);
  return { width: w, height: h, owner: new Uint16Array(w * h), blocked: (i) => b.has(i) };
}
const bounds = (tiles: number[], w: number) => {
  const xs = tiles.map((i) => i % w);
  const ys = tiles.map((i) => Math.floor(i / w));
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
};

describe('maximalRectangle', () => {
  it('finds the largest filled rectangle', () => {
    // 4x3 mask with an L shape: the 3x2 block on the right is the biggest.
    const m = Uint8Array.from([1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(maximalRectangle(m, 4, 3)).toEqual({ x: 0, y: 1, w: 4, h: 2 });
  });
  it('returns null for an empty mask', () => {
    expect(maximalRectangle(new Uint8Array(6), 3, 2)).toBeNull();
  });
});

describe('rectifyBuilding', () => {
  it('turns a ragged footprint into a solid rectangle', () => {
    const g = grid(10, 10);
    // 4x4 square at (2,2) with one corner missing and a 1-tile bump.
    const tiles: number[] = [];
    for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) if (!(x === 5 && y === 2)) tiles.push(y * 10 + x);
    tiles.push(6 * 10 + 3);
    for (const i of tiles) g.owner[i] = 1;
    const out = rectifyBuilding(g, 1, tiles, 3);
    const b = bounds(out, 10);
    expect(out.length).toBe(b.w * b.h);
    expect(b).toEqual({ x: 2, y: 2, w: 4, h: 4 });
  });
  it('grows tiny buildings to the minimum size without crossing blocked tiles', () => {
    const g = grid(8, 8, [3 * 8 + 5]);
    g.owner[3 * 8 + 3] = 1;
    const out = rectifyBuilding(g, 1, [3 * 8 + 3], 3);
    const b = bounds(out, 8);
    expect(b.w).toBeGreaterThanOrEqual(3);
    expect(b.h).toBeGreaterThanOrEqual(3);
    expect(out).not.toContain(3 * 8 + 5);
  });
  it('never takes another building’s tiles', () => {
    const g = grid(8, 4);
    const a = [0, 1, 2, 8, 9, 10, 16, 17, 18];
    for (const i of a) g.owner[i] = 1;
    for (const i of [3, 11, 19]) g.owner[i] = 2;
    const out = rectifyBuilding(g, 1, a, 3);
    expect(out.every((i) => g.owner[i] !== 2)).toBe(true);
  });
});
