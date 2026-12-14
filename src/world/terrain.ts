/**
 * Terrain ids shared by the map pipeline and the runtime. The numeric values
 * are stored in map files: append new ids, never renumber.
 */
export const Terrain = {
  GRASS: 0,
  MEADOW: 1,
  PARK: 2,
  FOREST: 3,
  TREE: 4,
  WATER: 5,
  ROAD: 6,
  SIDEWALK: 7,
  PATH: 8,
  PAVEMENT: 9,
  BRIDGE: 10,
  RAIL: 11,
  BUILDING: 12,
  FARM: 13,
  SAND: 14,
} as const;

export type TerrainId = (typeof Terrain)[keyof typeof Terrain];

export const TERRAIN_NAMES: Record<TerrainId, string> = {
  0: 'grass',
  1: 'meadow',
  2: 'park',
  3: 'forest',
  4: 'tree',
  5: 'water',
  6: 'road',
  7: 'sidewalk',
  8: 'path',
  9: 'pavement',
  10: 'bridge',
  11: 'rail',
  12: 'building',
  13: 'farm',
  14: 'sand',
};

const BLOCKING = new Set<number>([Terrain.TREE, Terrain.WATER, Terrain.BUILDING]);

export function isWalkable(t: number): boolean {
  return !BLOCKING.has(t);
}

/** Terrain the player arrives on by road or path: used for door placement. */
export function isStreetLike(t: number): boolean {
  return (
    t === Terrain.ROAD ||
    t === Terrain.SIDEWALK ||
    t === Terrain.PATH ||
    t === Terrain.PAVEMENT ||
    t === Terrain.BRIDGE
  );
}
