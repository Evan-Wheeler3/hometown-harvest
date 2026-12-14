/**
 * Draw map tiles onto a chunk canvas: a grass base everywhere, then each
 * tile's material autotiled from quarter tiles so edges are rounded.
 * Water is punched out of the canvas so the animated water layer beneath
 * shows through, with foam and a muddy bank drawn on top.
 */
import { hash2 } from '../art/draw.ts';
import { GROUND_VARIANTS, MATERIALS, SHAPES, TERRAIN_MATERIAL, type Material, type Shape } from '../art/ground.ts';
import { P } from '../art/palette.ts';
import type { GameMap } from './gameMap.ts';
import { Terrain, type TerrainId } from './terrain.ts';

const T = 16;
const STREET = new Set<number>([Terrain.ROAD, Terrain.SIDEWALK, Terrain.PAVEMENT, Terrain.BRIDGE, Terrain.PATH]);
const QUARTERS: Array<[number, number]> = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

export class TileDrawer {
  private readonly matRow = new Map<Material, number>(MATERIALS.map((m, i) => [m, i]));

  constructor(
    private readonly map: GameMap,
    private readonly textures: CanvasImageSource,
    private readonly autotiles: CanvasImageSource,
  ) {}

  /** Trees stand on forest floor inside woods, grass elsewhere. */
  private effective(x: number, y: number): number {
    const t = this.map.terrainAt(x, y);
    if (t !== Terrain.TREE) return t;
    let forest = 0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (this.map.terrainAt(x + dx, y + dy) === Terrain.FOREST) forest++;
    return forest >= 2 ? Terrain.FOREST : Terrain.GRASS;
  }

  private same(t: number, x: number, y: number): boolean {
    if (!this.map.inBounds(x, y)) return true;
    const n = this.effective(x, y);
    if (t === Terrain.WATER) return n === Terrain.WATER || n === Terrain.BRIDGE;
    if (STREET.has(t)) return STREET.has(n) || n === Terrain.BUILDING;
    return n === t;
  }

  private shape(t: number, x: number, y: number, sx: number, sy: number): Shape {
    const nx = this.same(t, x + sx, y);
    const ny = this.same(t, x, y + sy);
    if (!nx && !ny) return 'outer';
    if (!nx) return 'edgeX';
    if (!ny) return 'edgeY';
    return this.same(t, x + sx, y + sy) ? 'full' : 'inner';
  }

  private full(ctx: CanvasRenderingContext2D, mat: Material, v: number, dx: number, dy: number) {
    ctx.drawImage(this.textures, v * T, this.matRow.get(mat)! * T, T, T, dx, dy, T, T);
  }

  private quarters(ctx: CanvasRenderingContext2D, mat: Material, t: number, x: number, y: number, v: number, dx: number, dy: number) {
    const shapes = QUARTERS.map(([sx, sy]) => this.shape(t, x, y, sx, sy));
    if (shapes.every((s) => s === 'full')) {
      this.full(ctx, mat, v, dx, dy);
      return;
    }
    const row = (this.matRow.get(mat)! * GROUND_VARIANTS + v) * 8;
    shapes.forEach((s, q) => {
      const col = (SHAPES.indexOf(s) * 4 + q) * 8;
      ctx.drawImage(this.autotiles, col, row, 8, 8, dx + (q % 2) * 8, dy + (q >> 1) * 8, 8, 8);
    });
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number): void {
    const t = this.effective(x, y);
    const r = hash2(x, y, 3);
    // Grass base with variety: plain, tufts, flowers, pebbles.
    const park = t === Terrain.PARK;
    const gv = r < (park ? 0.45 : 0.58) ? 0 : r < 0.86 ? 1 : r < (park ? 0.97 : 0.93) ? 2 : 3;
    this.full(ctx, 'grass', gv, dx, dy);

    const mat = TERRAIN_MATERIAL[t as TerrainId];
    if (!mat) return;
    const v = Math.floor(hash2(x, y, 4) * GROUND_VARIANTS);
    if (t === Terrain.WATER) {
      ctx.globalCompositeOperation = 'destination-out';
      this.quarters(ctx, 'waterMask', t, x, y, v, dx, dy);
      ctx.globalCompositeOperation = 'source-over';
      this.quarters(ctx, 'waterRim', t, x, y, v, dx, dy);
      return;
    }
    this.quarters(ctx, mat, t, x, y, v, dx, dy);

    const m = this.map;
    if (t === Terrain.ROAD) {
      // Curbs where the street meets a sidewalk or plaza.
      const curb = (n: number) => n === Terrain.SIDEWALK || n === Terrain.PAVEMENT;
      ctx.fillStyle = P.curb;
      if (curb(m.terrainAt(x, y - 1))) ctx.fillRect(dx, dy, T, 2);
      if (curb(m.terrainAt(x, y + 1))) ctx.fillRect(dx, dy + T - 2, T, 2);
      if (curb(m.terrainAt(x - 1, y))) ctx.fillRect(dx, dy, 2, T);
      if (curb(m.terrainAt(x + 1, y))) ctx.fillRect(dx + T - 2, dy, 2, T);
      ctx.fillStyle = P.curbDark;
      if (curb(m.terrainAt(x, y + 1))) ctx.fillRect(dx, dy + T - 3, T, 1);
      if (curb(m.terrainAt(x, y - 1))) ctx.fillRect(dx, dy + 2, T, 1);
      if (curb(m.terrainAt(x - 1, y))) ctx.fillRect(dx + 2, dy, 1, T);
      if (curb(m.terrainAt(x + 1, y))) ctx.fillRect(dx + T - 3, dy, 1, T);
    } else if (t === Terrain.BRIDGE) {
      // Railings along the water sides.
      const water = (n: number) => n === Terrain.WATER;
      const rail = (rx: number, ry: number, w: number, h: number) => {
        ctx.fillStyle = P.railing;
        ctx.fillRect(rx, ry, w, h);
      };
      if (water(m.terrainAt(x, y - 1))) rail(dx, dy, T, 3);
      if (water(m.terrainAt(x, y + 1))) rail(dx, dy + T - 3, T, 3);
      if (water(m.terrainAt(x - 1, y))) rail(dx, dy, 3, T);
      if (water(m.terrainAt(x + 1, y))) rail(dx + T - 3, dy, 3, T);
    }
  }
}
