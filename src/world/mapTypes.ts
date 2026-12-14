/** The processed map format written by scripts/build-map.ts. */
export const MAP_FORMAT_VERSION = 1;

export interface TilePoint {
  x: number;
  y: number;
}

export interface TileRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MapBuilding {
  /** Index into MapData.buildings; the building layer stores index + 1. */
  index: number;
  osmId: string;
  /** Real landmark name (civic, worship, museum...) when OSM has one. */
  name?: string;
  role: string;
  /** Function-relevant OSM tags (building, shop, amenity, ...). */
  tags: Record<string, string>;
  bounds: TileRect;
  /** Building tile the player uses to enter; null if fully enclosed. */
  door: TilePoint | null;
  /** Which side of the building the door faces. */
  doorSide: 'n' | 's' | 'e' | 'w' | null;
}

export type AreaKind = 'forage' | 'farm' | 'fishing' | 'park';

export interface MapArea {
  kind: AreaKind;
  name?: string;
  bounds: TileRect;
}

export type LabelKind = 'street' | 'water' | 'park' | 'landmark';

export interface MapLabel {
  text: string;
  x: number;
  y: number;
  kind: LabelKind;
}

export interface MapStreet {
  name: string;
  highway: string;
  /** Flattened polyline in tile units: [x0, y0, x1, y1, ...]. */
  points: number[];
}

export interface MapData {
  formatVersion: number;
  region: string;
  regionName: string;
  width: number;
  height: number;
  metersPerTile: number;
  bbox: { south: number; west: number; north: number; east: number };
  /** RLE of terrain ids, row-major. */
  terrain: number[];
  /** RLE of building index + 1 (0 = no building), row-major. */
  buildingLayer: number[];
  buildings: MapBuilding[];
  areas: MapArea[];
  labels: MapLabel[];
  streets: MapStreet[];
  spawn: TilePoint;
  /** Index of the player's farmhouse in `buildings`, placed beside the farm plot. */
  farmhouse?: number;
  attribution: string;
  source: { generator: string; fetchedAt?: string };
}
