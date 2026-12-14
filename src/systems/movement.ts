/**
 * Axis-separated AABB movement against a tile grid. Pure: no Phaser.
 * Coordinates are world pixels; the box is the character's feet.
 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SolidFn = (tx: number, ty: number) => boolean;

function overlapsSolid(x: number, y: number, w: number, h: number, tile: number, solid: SolidFn): boolean {
  const x0 = Math.floor(x / tile);
  const y0 = Math.floor(y / tile);
  const x1 = Math.floor((x + w - 0.001) / tile);
  const y1 = Math.floor((y + h - 0.001) / tile);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solid(tx, ty)) return true;
  return false;
}

/** How far (px) a blocked move may nudge sideways to slip around a corner. */
const CORNER_SLIDE = 6;

function moveAxis(box: Box, d: number, axis: 'x' | 'y', tile: number, solid: SolidFn): boolean {
  if (d === 0) return false;
  const step = Math.sign(d) * Math.min(Math.abs(d), tile / 4);
  let remaining = d;
  let blocked = false;
  while (Math.abs(remaining) > 1e-6) {
    const s = Math.abs(remaining) < Math.abs(step) ? remaining : step;
    const nx = axis === 'x' ? box.x + s : box.x;
    const ny = axis === 'y' ? box.y + s : box.y;
    if (!overlapsSolid(nx, ny, box.w, box.h, tile, solid)) {
      box.x = nx;
      box.y = ny;
      remaining -= s;
      continue;
    }
    // Snap flush against the obstacle.
    if (axis === 'x') {
      box.x = s > 0 ? Math.floor((box.x + box.w + s) / tile) * tile - box.w : Math.ceil((box.x + s) / tile) * tile + 0;
      if (overlapsSolid(box.x, box.y, box.w, box.h, tile, solid)) box.x = nx - s;
    } else {
      box.y = s > 0 ? Math.floor((box.y + box.h + s) / tile) * tile - box.h : Math.ceil((box.y + s) / tile) * tile + 0;
      if (overlapsSolid(box.x, box.y, box.w, box.h, tile, solid)) box.y = ny - s;
    }
    blocked = true;
    break;
  }
  return blocked;
}

/** Try to slide perpendicular to a blocked move when only a corner is in the way. */
function cornerSlide(box: Box, dx: number, dy: number, tile: number, solid: SolidFn): void {
  const probe = Math.sign(dx || dy);
  for (let off = 1; off <= CORNER_SLIDE; off++) {
    for (const sgn of [-1, 1]) {
      const ox = dx !== 0 ? 0 : sgn * off;
      const oy = dy !== 0 ? 0 : sgn * off;
      const tx = box.x + ox + (dx !== 0 ? probe : 0);
      const ty = box.y + oy + (dy !== 0 ? probe : 0);
      if (!overlapsSolid(box.x + ox, box.y + oy, box.w, box.h, tile, solid) && !overlapsSolid(tx, ty, box.w, box.h, tile, solid)) {
        // Nudge one pixel toward the gap per frame for smoothness.
        box.x += Math.sign(ox);
        box.y += Math.sign(oy);
        return;
      }
    }
  }
}

export interface MoveResult {
  blockedX: boolean;
  blockedY: boolean;
}

export function moveBox(box: Box, dx: number, dy: number, tile: number, solid: SolidFn): MoveResult {
  const blockedX = moveAxis(box, dx, 'x', tile, solid);
  const blockedY = moveAxis(box, dy, 'y', tile, solid);
  if (blockedX && dy === 0) cornerSlide(box, dx, 0, tile, solid);
  if (blockedY && dx === 0) cornerSlide(box, 0, dy, tile, solid);
  return { blockedX, blockedY };
}
