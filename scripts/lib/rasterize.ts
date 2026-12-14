/** Rasterize polygons and thick polylines onto a tile grid. */
import type { Pt } from './simplify.ts';

export interface Grid {
  width: number;
  height: number;
}

/**
 * Even-odd scanline fill of one or more rings (outer + holes). Calls `plot` for
 * every tile whose center lies inside.
 */
export function fillPolygon(grid: Grid, rings: Pt[][], plot: (x: number, y: number) => void): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const [, y] of ring) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(grid.height - 1, Math.ceil(maxY));
  const xs: number[] = [];
  for (let ty = y0; ty <= y1; ty++) {
    const cy = ty + 0.5;
    xs.length = 0;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > cy !== yj > cy) xs.push(xi + ((cy - yi) / (yj - yi)) * (xj - xi));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.ceil(xs[k] - 0.5));
      const xb = Math.min(grid.width - 1, Math.floor(xs[k + 1] - 0.5));
      for (let tx = xa; tx <= xb; tx++) plot(tx, ty);
    }
  }
}

/**
 * Stamp a polyline of the given width (in tiles). A tile is covered when its
 * center is within width/2 (+ a small margin so 1-wide diagonals stay
 * 4-connected) of a segment.
 */
export function strokePolyline(grid: Grid, points: Pt[], width: number, plot: (x: number, y: number) => void): void {
  const r = width / 2 + 0.22;
  const r2 = r * r;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r));
    const x1 = Math.min(grid.width - 1, Math.ceil(Math.max(ax, bx) + r));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r));
    const y1 = Math.min(grid.height - 1, Math.ceil(Math.max(ay, by) + r));
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const px = tx + 0.5;
        const py = ty + 0.5;
        let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const ex = ax + t * dx - px;
        const ey = ay + t * dy - py;
        if (ex * ex + ey * ey <= r2) plot(tx, ty);
      }
    }
  }
}
