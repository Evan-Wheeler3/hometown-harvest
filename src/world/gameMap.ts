/** Runtime view of a processed map. No Phaser: usable from systems and tests. */
import type { MapBuilding, MapData } from './mapTypes.ts';
import { MAP_FORMAT_VERSION } from './mapTypes.ts';
import { rleDecodeInto } from './rle.ts';
import { isWalkable, Terrain } from './terrain.ts';

export class GameMap {
  readonly width: number;
  readonly height: number;
  readonly terrain: Uint8Array;
  readonly buildingLayer: Uint16Array;
  /** Tiles blocked by props (lamps, fences...), on top of terrain. */
  readonly blockers: Uint8Array;
  /** Door tile index -> building. */
  private readonly doors = new Map<number, MapBuilding>();

  constructor(readonly data: MapData) {
    if (data.formatVersion !== MAP_FORMAT_VERSION) {
      throw new Error(`Map format ${data.formatVersion} not supported (expected ${MAP_FORMAT_VERSION}). Rebuild with npm run map:build.`);
    }
    this.width = data.width;
    this.height = data.height;
    this.terrain = rleDecodeInto(data.terrain, new Uint8Array(data.width * data.height));
    this.buildingLayer = rleDecodeInto(data.buildingLayer, new Uint16Array(data.width * data.height));
    this.blockers = new Uint8Array(data.width * data.height);
    for (const b of data.buildings) if (b.door) this.doors.set(b.door.y * this.width + b.door.x, b);
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  /** Terrain at a tile; outside the map counts as water (blocked). */
  terrainAt(x: number, y: number): number {
    return this.inBounds(x, y) ? this.terrain[y * this.width + x] : Terrain.WATER;
  }

  isBlocked(x: number, y: number): boolean {
    if (!isWalkable(this.terrainAt(x, y))) return true;
    return this.blockers[y * this.width + x] === 1;
  }

  buildingAt(x: number, y: number): MapBuilding | undefined {
    if (!this.inBounds(x, y)) return undefined;
    const n = this.buildingLayer[y * this.width + x];
    return n ? this.data.buildings[n - 1] : undefined;
  }

  buildingIndexAt(x: number, y: number): number {
    return this.inBounds(x, y) ? this.buildingLayer[y * this.width + x] : 0;
  }

  doorAt(x: number, y: number): MapBuilding | undefined {
    return this.inBounds(x, y) ? this.doors.get(y * this.width + x) : undefined;
  }
}
