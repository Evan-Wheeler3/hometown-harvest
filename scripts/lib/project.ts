/** Local equirectangular projection from lat/lon to tile coordinates. */
import type { BBox } from './regions.ts';

const METERS_PER_DEG_LAT = 110_950;
const METERS_PER_DEG_LON_EQUATOR = 111_320;

export interface Projection {
  width: number;
  height: number;
  metersPerTile: number;
  /** lat/lon -> fractional tile coords (x east, y south). */
  toTile(lat: number, lon: number): [number, number];
  /** fractional tile coords -> lat/lon. */
  toLatLon(x: number, y: number): [number, number];
}

export function makeProjection(bbox: BBox, metersPerTile: number): Projection {
  const lat0 = ((bbox.south + bbox.north) / 2) * (Math.PI / 180);
  const mLon = METERS_PER_DEG_LON_EQUATOR * Math.cos(lat0);
  const tilesPerDegLon = mLon / metersPerTile;
  const tilesPerDegLat = METERS_PER_DEG_LAT / metersPerTile;
  const width = Math.ceil((bbox.east - bbox.west) * tilesPerDegLon);
  const height = Math.ceil((bbox.north - bbox.south) * tilesPerDegLat);
  return {
    width,
    height,
    metersPerTile,
    toTile(lat, lon) {
      return [(lon - bbox.west) * tilesPerDegLon, (bbox.north - lat) * tilesPerDegLat];
    },
    toLatLon(x, y) {
      return [bbox.north - y / tilesPerDegLat, bbox.west + x / tilesPerDegLon];
    },
  };
}
