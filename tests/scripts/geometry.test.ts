import { describe, expect, it } from 'vitest';
import { makeProjection } from '../../scripts/lib/project.ts';
import { fillPolygon, strokePolyline } from '../../scripts/lib/rasterize.ts';
import { assembleRings, closeOpenChains } from '../../scripts/lib/rings.ts';
import { polygonArea, simplify, type Pt } from '../../scripts/lib/simplify.ts';

describe('projection', () => {
  const bbox = { south: 35.9, west: -86.9, north: 35.91, east: -86.89 };
  const p = makeProjection(bbox, 5);
  it('maps the north-west corner to the origin', () => {
    const [x, y] = p.toTile(bbox.north, bbox.west);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(0);
  });
  it('sizes the grid from real distances', () => {
    // 0.01 deg lat ~ 1110 m -> 222 tiles; 0.01 deg lon at 35.9N ~ 902 m -> 181 tiles.
    expect(p.height).toBe(222);
    expect(p.width).toBe(181);
  });
  it('round-trips', () => {
    const [x, y] = p.toTile(35.905, -86.895);
    const [lat, lon] = p.toLatLon(x, y);
    expect(lat).toBeCloseTo(35.905, 9);
    expect(lon).toBeCloseTo(-86.895, 9);
  });
});

describe('simplify', () => {
  it('drops nearly collinear points', () => {
    const pts: Pt[] = [[0, 0], [1, 0.01], [2, -0.01], [3, 0], [3, 3]];
    expect(simplify(pts, 0.1)).toEqual([[0, 0], [3, 0], [3, 3]]);
  });
  it('computes polygon area', () => {
    expect(polygonArea([[0, 0], [4, 0], [4, 2], [0, 2], [0, 0]])).toBe(8);
  });
});

describe('rings', () => {
  it('joins chains into a closed ring', () => {
    const { closed, open } = assembleRings([[1, 2, 3], [5, 4, 3], [5, 6, 1]]);
    expect(open).toHaveLength(0);
    expect(closed).toHaveLength(1);
    expect(closed[0][0]).toBe(closed[0][closed[0].length - 1]);
  });
  it('closes open chains through their nearest ends', () => {
    // Two river banks whose connecting members are outside the map.
    const rings = closeOpenChains([
      [[-1, 0], [10, 0], [21, 0]],
      [[21, 5], [10, 5], [-1, 5]],
    ]);
    expect(rings).toHaveLength(1);
    expect(polygonArea(rings[0])).toBeCloseTo(110);
  });
});

describe('rasterize', () => {
  const grid = { width: 10, height: 10 };
  it('fills a polygon by tile centers', () => {
    const hits: string[] = [];
    fillPolygon(grid, [[[1, 1], [5, 1], [5, 5], [1, 5], [1, 1]]], (x, y) => hits.push(`${x},${y}`));
    expect(hits).toHaveLength(16);
    expect(hits).toContain('1,1');
    expect(hits).toContain('4,4');
  });
  it('respects holes', () => {
    let n = 0;
    fillPolygon(grid, [[[0, 0], [6, 0], [6, 6], [0, 6], [0, 0]], [[2, 2], [4, 2], [4, 4], [2, 4], [2, 2]]], () => n++);
    expect(n).toBe(36 - 4);
  });
  it('strokes a 1-wide horizontal line as a single row', () => {
    const ys = new Set<number>();
    strokePolyline(grid, [[0.5, 3.5], [8.5, 3.5]], 1, (_x, y) => ys.add(y));
    expect([...ys]).toEqual([3]);
  });
  it('keeps 1-wide diagonals 4-connected', () => {
    const set = new Set<string>();
    strokePolyline(grid, [[0.5, 0.5], [7.5, 7.5]], 1, (x, y) => set.add(`${x},${y}`));
    for (let i = 0; i < 7; i++) {
      // Every step to the next diagonal tile passes through a shared neighbor.
      expect(set.has(`${i + 1},${i}`) || set.has(`${i},${i + 1}`)).toBe(true);
    }
  });
});
