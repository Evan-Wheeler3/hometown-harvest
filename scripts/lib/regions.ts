/**
 * Region configs for the map pipeline. Each region is a real-world bounding
 * box that becomes one walkable game map.
 */
export interface BBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface RegionConfig {
  id: string;
  name: string;
  bbox: BBox;
  /** Real-world meters represented by one tile. Larger = more compressed. */
  metersPerTile: number;
  /** Where the player starts (snapped to the nearest walkable tile). */
  spawn: { lat: number; lon: number };
  /** Substring of the OSM area name that becomes the player's farm, if present. */
  farmAreaName?: string;
  /** Size of the tillable farm plot in tiles. */
  farmPlot: { width: number; height: number };
}

export const REGIONS: Record<string, RegionConfig> = {
  franklin: {
    id: 'franklin',
    name: 'Franklin',
    // Downtown Main Street, the Harpeth River, Pinkerton Park (east) and
    // Harlinsdale Farm (north).
    bbox: { south: 35.915, west: -86.885, north: 35.95, east: -86.85 },
    metersPerTile: 5,
    // Franklin's Public Square, at the east end of Main Street.
    spawn: { lat: 35.92515, lon: -86.86895 },
    farmAreaName: 'Harlinsdale',
    farmPlot: { width: 36, height: 24 },
  },
};

export function getRegion(id: string): RegionConfig {
  const region = REGIONS[id];
  if (!region) {
    throw new Error(`Unknown region "${id}". Known: ${Object.keys(REGIONS).join(', ')}`);
  }
  return region;
}
