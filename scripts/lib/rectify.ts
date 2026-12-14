/**
 * Turn a building's rasterized tiles into one clean rectangle, which is what
 * the front-on building art needs. Starts from the largest rectangle inside
 * the footprint, then grows it while each new row/column is mostly the
 * building's own tiles (or free ground) and never another building's.
 */
import type { TileRect } from '../../src/world/mapTypes.ts';

export interface RectifyGrid {
  width: number;
  height: number;
  /** Building number at each tile (0 = none). */
  owner: Uint16Array;
  /** Tiles a building may never occupy (roads, water...). */
  blocked: (i: number) => boolean;
}

/** Largest all-true rectangle in a w*h boolean grid (histogram method). */
export function maximalRectangle(mask: Uint8Array, w: number, h: number): TileRect | null {
  const heights = new Int32Array(w);
  let best: TileRect | null = null;
  let bestArea = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) heights[x] = mask[y * w + x] ? heights[x] + 1 : 0;
    const stack: number[] = [];
    for (let x = 0; x <= w; x++) {
      const cur = x < w ? heights[x] : 0;
      while (stack.length && heights[stack[stack.length - 1]] >= cur) {
        const top = stack.pop()!;
        const height = heights[top];
        const left = stack.length ? stack[stack.length - 1] + 1 : 0;
        const width = x - left;
        const area = width * height;
        // Prefer squarer rectangles on ties.
        if (height > 0 && (area > bestArea || (area === bestArea && best && Math.abs(width - height) < Math.abs(best.w - best.h)))) {
          bestArea = area;
          best = { x: left, y: y - height + 1, w: width, h: height };
        }
      }
      stack.push(x);
    }
  }
  return best;
}

export function rectifyBuilding(g: RectifyGrid, n: number, tiles: number[], minSize: number): number[] {
  if (!tiles.length) return [];
  const W = g.width;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const i of tiles) {
    const x = i % W;
    const y = (i - x) / W;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const mask = new Uint8Array(bw * bh);
  for (const i of tiles) {
    const x = i % W;
    const y = (i - x) / W;
    mask[(y - minY) * bw + (x - minX)] = 1;
  }
  const inner = maximalRectangle(mask, bw, bh) ?? { x: 0, y: 0, w: 1, h: 1 };
  const r = { x: inner.x + minX, y: inner.y + minY, w: inner.w, h: inner.h };

  const usable = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= W || y >= g.height) return false;
    const i = y * W + x;
    const o = g.owner[i];
    return (o === 0 || o === n) && !g.blocked(i);
  };
  const strip = (side: 'n' | 's' | 'e' | 'w') => {
    const pts: Array<[number, number]> = [];
    if (side === 'n' || side === 's') {
      const y = side === 'n' ? r.y - 1 : r.y + r.h;
      for (let x = r.x; x < r.x + r.w; x++) pts.push([x, y]);
    } else {
      const x = side === 'w' ? r.x - 1 : r.x + r.w;
      for (let y = r.y; y < r.y + r.h; y++) pts.push([x, y]);
    }
    return pts;
  };
  const tryGrow = (side: 'n' | 's' | 'e' | 'w', needOwn: number) => {
    const pts = strip(side);
    if (!pts.every(([x, y]) => usable(x, y))) return false;
    const own = pts.filter(([x, y]) => g.owner[y * W + x] === n).length;
    if (own / pts.length < needOwn) return false;
    if (side === 'n') (r.y--, r.h++);
    else if (side === 's') r.h++;
    else if (side === 'w') (r.x--, r.w++);
    else r.w++;
    return true;
  };
  // Grow toward the original footprint.
  for (let changed = true; changed; ) {
    changed = false;
    for (const s of ['s', 'e', 'w', 'n'] as const) if (tryGrow(s, 0.5)) changed = true;
  }
  // Reach the minimum size using free ground if needed.
  for (let guard = 0; guard < 8 && (r.w < minSize || r.h < minSize); guard++) {
    if (r.h < minSize && !tryGrow('s', 0) && !tryGrow('n', 0)) break;
    if (r.w < minSize && !tryGrow('e', 0) && !tryGrow('w', 0)) break;
  }
  if (r.w < 2 || r.h < 2) return [];
  const out: number[] = [];
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push(y * W + x);
  return out;
}
