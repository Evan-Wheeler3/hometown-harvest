/** Answers "where am I?" from the map's streets and named areas. */
import type { MapArea, MapStreet } from './mapTypes.ts';

const CELL = 32;

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  name: string;
}

function segDist2(px: number, py: number, s: Seg): number {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - s.ax) * dx + (py - s.ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const ex = s.ax + t * dx - px;
  const ey = s.ay + t * dy - py;
  return ex * ex + ey * ey;
}

export class Locator {
  private readonly buckets = new Map<string, Seg[]>();

  constructor(
    streets: MapStreet[],
    private readonly areas: MapArea[],
    private readonly fallback: string,
    private readonly streetRadius = 4,
  ) {
    for (const st of streets) {
      for (let i = 2; i < st.points.length; i += 2) {
        const seg: Seg = { ax: st.points[i - 2], ay: st.points[i - 1], bx: st.points[i], by: st.points[i + 1], name: st.name };
        const r = this.streetRadius;
        const x0 = Math.floor((Math.min(seg.ax, seg.bx) - r) / CELL);
        const x1 = Math.floor((Math.max(seg.ax, seg.bx) + r) / CELL);
        const y0 = Math.floor((Math.min(seg.ay, seg.by) - r) / CELL);
        const y1 = Math.floor((Math.max(seg.ay, seg.by) + r) / CELL);
        for (let cy = y0; cy <= y1; cy++)
          for (let cx = x0; cx <= x1; cx++) {
            const key = `${cx},${cy}`;
            let list = this.buckets.get(key);
            if (!list) this.buckets.set(key, (list = []));
            list.push(seg);
          }
      }
    }
  }

  nearestStreet(x: number, y: number): string | null {
    const list = this.buckets.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`);
    if (!list) return null;
    let best: string | null = null;
    let bestD = this.streetRadius * this.streetRadius;
    for (const s of list) {
      const d = segDist2(x, y, s);
      if (d <= bestD) {
        bestD = d;
        best = s.name;
      }
    }
    return best;
  }

  /** Smallest named farm/park/forage area containing the point. */
  areaAt(x: number, y: number): string | null {
    let best: MapArea | null = null;
    for (const a of this.areas) {
      if (!a.name || a.kind === 'fishing') continue;
      const b = a.bounds;
      if (x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h) continue;
      if (!best || b.w * b.h < best.bounds.w * best.bounds.h) best = a;
    }
    return best?.name ?? null;
  }

  describe(x: number, y: number): string {
    return this.nearestStreet(x, y) ?? this.areaAt(x, y) ?? this.fallback;
  }
}
