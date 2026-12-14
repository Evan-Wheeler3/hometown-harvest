/**
 * Draw map tiles onto a 2D canvas from the tileset, with edge details
 * (curbs, shorelines, building outlines). Used by the chunk renderer.
 */
import { getBuildingRole } from '../data/buildingFunctions.ts';
import { P, type RoofKey } from '../art/palette.ts';
import { doorFrame, groundFrame, roofFrame, TILE, TILESET_COLS, treeFrame, TREE_VARIANTS, wallFrame } from '../art/tilesetLayout.ts';
import type { GameMap } from './gameMap.ts';
import { Terrain } from './terrain.ts';

export function hash2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function variant(x: number, y: number): number {
  const r = hash2(x, y, 3);
  return r < 0.62 ? 0 : r < 0.82 ? 1 : r < 0.95 ? 2 : 3;
}

export class TileDrawer {
  constructor(
    private readonly map: GameMap,
    private readonly tileset: CanvasImageSource,
  ) {}

  private blit(ctx: CanvasRenderingContext2D, frame: number, dx: number, dy: number) {
    const sx = (frame % TILESET_COLS) * TILE;
    const sy = Math.floor(frame / TILESET_COLS) * TILE;
    ctx.drawImage(this.tileset, sx, sy, TILE, TILE, dx, dy, TILE, TILE);
  }

  /** Ground under a tree: match the neighborhood. */
  private treeGround(x: number, y: number): number {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const t = this.map.terrainAt(x + dx, y + dy);
      if (t === Terrain.FOREST || t === Terrain.PARK || t === Terrain.MEADOW) return t;
    }
    return Terrain.GRASS;
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number): void {
    const m = this.map;
    const t = m.terrainAt(x, y);
    const v = variant(x, y);
    switch (t) {
      case Terrain.WATER:
        // Water itself is the animated layer underneath; draw only the shore.
        this.drawShore(ctx, x, y, dx, dy);
        return;
      case Terrain.TREE:
        this.blit(ctx, groundFrame(this.treeGround(x, y), v), dx, dy);
        this.blit(ctx, treeFrame(Math.floor(hash2(x, y, 9) * TREE_VARIANTS)), dx, dy);
        return;
      case Terrain.BUILDING:
        this.drawBuilding(ctx, x, y, dx, dy);
        return;
      default:
        this.blit(ctx, groundFrame(t, v), dx, dy);
    }
    if (t === Terrain.ROAD) this.drawEdges(ctx, x, y, dx, dy, (n) => n !== Terrain.ROAD && n !== Terrain.BRIDGE, P.curb, 1);
    else if (t === Terrain.BRIDGE) this.drawEdges(ctx, x, y, dx, dy, (n) => n === Terrain.WATER, P.railing, 2);
    else if (t === Terrain.FARM) this.drawEdges(ctx, x, y, dx, dy, (n) => n !== Terrain.FARM, P.soilDark, 1);
    else if (t === Terrain.PATH) this.drawEdges(ctx, x, y, dx, dy, (n) => n === Terrain.GRASS || n === Terrain.PARK, P.pathDark, 1);
  }

  private drawEdges(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    dx: number,
    dy: number,
    isEdge: (n: number) => boolean,
    color: string,
    size: number,
  ) {
    const m = this.map;
    ctx.fillStyle = color;
    if (isEdge(m.terrainAt(x, y - 1))) ctx.fillRect(dx, dy, TILE, size);
    if (isEdge(m.terrainAt(x, y + 1))) ctx.fillRect(dx, dy + TILE - size, TILE, size);
    if (isEdge(m.terrainAt(x - 1, y))) ctx.fillRect(dx, dy, size, TILE);
    if (isEdge(m.terrainAt(x + 1, y))) ctx.fillRect(dx + TILE - size, dy, size, TILE);
  }

  private drawShore(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number) {
    const m = this.map;
    const land = (n: number) => n !== Terrain.WATER && n !== Terrain.BRIDGE;
    ctx.fillStyle = 'rgba(211, 235, 246, 0.75)';
    if (land(m.terrainAt(x, y - 1))) ctx.fillRect(dx, dy, TILE, 2);
    if (land(m.terrainAt(x, y + 1))) ctx.fillRect(dx, dy + TILE - 1, TILE, 1);
    if (land(m.terrainAt(x - 1, y))) ctx.fillRect(dx, dy, 1, TILE);
    if (land(m.terrainAt(x + 1, y))) ctx.fillRect(dx + TILE - 1, dy, 1, TILE);
    ctx.fillStyle = 'rgba(30, 60, 110, 0.25)';
    if (land(m.terrainAt(x, y - 1))) ctx.fillRect(dx, dy + 2, TILE, 2);
  }

  private drawBuilding(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number) {
    const m = this.map;
    const n = m.buildingIndexAt(x, y);
    const b = m.data.buildings[n - 1];
    const role = getBuildingRole(b?.role ?? 'storefront');
    const roof = role.roof as RoofKey;
    const style = Math.floor(hash2(n, 0, 5) * 3);
    const same = (ax: number, ay: number) => m.buildingIndexAt(ax, ay) === n;
    const isDoor = !!b?.door && b.door.x === x && b.door.y === y;
    const front = !same(x, y + 1);
    if (front) {
      this.blit(ctx, isDoor ? doorFrame(style) : wallFrame(style, hash2(x, y, 11) < 0.5 ? 0 : 1), dx, dy);
    } else {
      this.blit(ctx, roofFrame(roof, !same(x, y - 1)), dx, dy);
      if (isDoor) {
        // Doors on the north/east/west sides: a small doormat marker on the roof edge.
        ctx.fillStyle = P.door;
        const side = b.doorSide;
        if (side === 'n') ctx.fillRect(dx + 5, dy, 6, 3);
        else if (side === 'e') ctx.fillRect(dx + TILE - 3, dy + 4, 3, 8);
        else if (side === 'w') ctx.fillRect(dx, dy + 4, 3, 8);
      }
    }
    // Outline against other buildings and the ground.
    ctx.fillStyle = 'rgba(42, 35, 33, 0.55)';
    if (!same(x - 1, y)) ctx.fillRect(dx, dy, 1, TILE);
    if (!same(x + 1, y)) ctx.fillRect(dx + TILE - 1, dy, 1, TILE);
    if (!same(x, y - 1)) ctx.fillRect(dx, dy, TILE, 1);
  }
}
