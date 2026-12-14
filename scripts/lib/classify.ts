/** OSM tags -> terrain for areas and lines. Order of passes matters: see PASS. */
import { Terrain, type TerrainId } from '../../src/world/terrain.ts';
import type { Tags } from './osm.ts';

/** Rasterization passes, low to high; later passes paint over earlier ones. */
export const PASS = {
  LANDUSE: 0,
  PARK: 1,
  FOREST: 2,
  PAVEMENT: 3,
  WATER: 4,
  RAIL: 5,
  PATH: 6,
  ROAD: 7,
} as const;

export interface AreaClass {
  terrain: TerrainId;
  pass: number;
}

export function classifyArea(tags: Tags): AreaClass | null {
  const { landuse, leisure, natural, amenity, waterway, water, highway, place } = tags;
  if (
    natural === 'water' ||
    waterway === 'riverbank' ||
    water ||
    landuse === 'reservoir' ||
    landuse === 'basin' ||
    leisure === 'swimming_pool'
  )
    return { terrain: Terrain.WATER, pass: PASS.WATER };
  if (natural === 'wood' || landuse === 'forest' || natural === 'scrub') return { terrain: Terrain.FOREST, pass: PASS.FOREST };
  if (natural === 'beach' || natural === 'sand' || leisure === 'track' || (leisure === 'pitch' && tags.surface === 'sand'))
    return { terrain: Terrain.SAND, pass: PASS.PAVEMENT };
  if (amenity === 'parking' || highway === 'pedestrian' || place === 'square' || landuse === 'railway')
    return { terrain: Terrain.PAVEMENT, pass: PASS.PAVEMENT };
  if (
    leisure === 'park' ||
    leisure === 'garden' ||
    leisure === 'pitch' ||
    leisure === 'playground' ||
    leisure === 'dog_park' ||
    leisure === 'recreation_ground' ||
    leisure === 'golf_course' ||
    leisure === 'nature_reserve' ||
    landuse === 'cemetery' ||
    landuse === 'recreation_ground' ||
    landuse === 'village_green' ||
    amenity === 'grave_yard'
  )
    return { terrain: Terrain.PARK, pass: PASS.PARK };
  if (
    landuse === 'farmland' ||
    landuse === 'meadow' ||
    landuse === 'grass' ||
    landuse === 'farmyard' ||
    landuse === 'orchard' ||
    natural === 'grassland' ||
    natural === 'wetland'
  )
    return { terrain: Terrain.MEADOW, pass: PASS.LANDUSE };
  return null;
}

export interface LineClass {
  terrain: TerrainId;
  width: number;
  pass: number;
  /** Paint a 1-tile sidewalk along both edges. */
  sidewalks: boolean;
}

const ROAD_WIDTHS: Record<string, number> = {
  motorway: 4,
  trunk: 4,
  primary: 3,
  secondary: 3,
  tertiary: 2,
  motorway_link: 2,
  trunk_link: 2,
  primary_link: 2,
  secondary_link: 2,
  tertiary_link: 2,
  residential: 2,
  unclassified: 2,
  living_street: 2,
  road: 2,
  service: 1,
};

/** Sidewalks only along main streets: neighborhoods stay green. */
const SIDEWALK_ROADS = new Set(['primary', 'secondary', 'tertiary']);

const PATHS = new Set(['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'track', 'bridleway']);

export function classifyLine(tags: Tags): LineClass | null {
  const { highway, waterway, railway } = tags;
  if (tags.tunnel === 'yes' || tags.tunnel === 'culvert') return null;
  if (tags.area === 'yes') return null;
  if (highway) {
    if (tags.service === 'parking_aisle') return { terrain: Terrain.PAVEMENT, width: 1, pass: PASS.PAVEMENT, sidewalks: false };
    const w = ROAD_WIDTHS[highway];
    if (w !== undefined) return { terrain: Terrain.ROAD, width: w, pass: PASS.ROAD, sidewalks: SIDEWALK_ROADS.has(highway) };
    if (PATHS.has(highway)) {
      const t = tags.footway === 'sidewalk' || tags.footway === 'crossing' ? Terrain.SIDEWALK : Terrain.PATH;
      return { terrain: t, width: 1, pass: PASS.PATH, sidewalks: false };
    }
    return null;
  }
  if (waterway === 'river') return { terrain: Terrain.WATER, width: 6, pass: PASS.WATER, sidewalks: false };
  if (waterway === 'stream' || waterway === 'canal') return { terrain: Terrain.WATER, width: 2, pass: PASS.WATER, sidewalks: false };
  if (waterway === 'ditch' || waterway === 'drain') return { terrain: Terrain.WATER, width: 1, pass: PASS.WATER, sidewalks: false };
  if (railway === 'rail' || railway === 'light_rail' || railway === 'preserved')
    return { terrain: Terrain.RAIL, width: 1, pass: PASS.RAIL, sidewalks: false };
  return null;
}

export function isBuilding(tags: Tags | undefined): boolean {
  return !!tags && !!tags.building && tags.building !== 'no' && tags.layer !== '-1' && tags.location !== 'underground';
}

export function isBridge(tags: Tags): boolean {
  return tags.bridge !== undefined && tags.bridge !== 'no';
}

export const POI_KEYS = ['shop', 'amenity', 'craft', 'office', 'tourism', 'healthcare', 'historic'];

/** Point features that describe what the building around them does. */
export function isFunctionPoi(tags: Tags | undefined): boolean {
  if (!tags) return false;
  if (tags.amenity && ['parking', 'parking_space', 'bench', 'waste_basket', 'bicycle_parking', 'parking_entrance', 'vending_machine', 'fountain', 'toilets', 'drinking_water', 'post_box', 'atm', 'charging_station', 'shelter'].includes(tags.amenity))
    return false;
  return POI_KEYS.some((k) => tags[k] !== undefined);
}
