import { describe, expect, it } from 'vitest';
import { buildMap } from '../../scripts/lib/buildMap.ts';
import { parseOverpassJson, parseRaw } from '../../scripts/lib/osm.ts';
import { rleDecodeInto } from '../../src/world/rle.ts';
import { isWalkable, Terrain } from '../../src/world/terrain.ts';
import { FIXTURE, fixtureXml, REGION } from './fixture.ts';

const map = buildMap(parseOverpassJson(FIXTURE), REGION);
const terrain = rleDecodeInto(map.terrain, new Uint8Array(map.width * map.height));
const bLayer = rleDecodeInto(map.buildingLayer, new Uint16Array(map.width * map.height));
const at = (x: number, y: number) => terrain[y * map.width + x];

describe('buildMap', () => {
  it('produces a grid matching the bbox at 5 m per tile', () => {
    expect(map.width).toBeGreaterThan(35);
    expect(map.height).toBe(40);
    expect(terrain.length).toBe(map.width * map.height);
  });

  it('paints Main Street as road with sidewalks', () => {
    const counts = new Map<number, number>();
    for (let y = 0; y < map.height; y++) counts.set(at(5, y), (counts.get(at(5, y)) ?? 0) + 1);
    expect(counts.get(Terrain.ROAD)).toBe(2);
    expect(counts.get(Terrain.SIDEWALK)).toBeGreaterThanOrEqual(2);
  });

  it('paints the river and a bridge over it', () => {
    const tiles = [...terrain];
    expect(tiles.includes(Terrain.WATER)).toBe(true);
    expect(tiles.includes(Terrain.BRIDGE)).toBe(true);
  });

  it('gives the bakery its role from the POI node, without its real name', () => {
    const bakery = map.buildings.find((b) => b.role === 'bakery');
    expect(bakery).toBeDefined();
    expect(bakery!.name).toBeUndefined();
    expect(bakery!.tags.shop).toBe('bakery');
  });

  it('keeps real names for landmarks and labels them', () => {
    const lib = map.buildings.find((b) => b.role === 'library');
    expect(lib?.name).toBe('Testville Library');
    expect(map.labels.some((l) => l.kind === 'landmark' && l.text === 'Testville Library')).toBe(true);
    expect(map.labels.some((l) => l.kind === 'street' && l.text === 'Main Street')).toBe(true);
  });

  it('places doors on the building edge facing walkable ground, preferring the street', () => {
    for (const b of map.buildings) {
      expect(b.door).not.toBeNull();
      const { x, y } = b.door!;
      expect(bLayer[y * map.width + x]).toBe(b.index + 1);
    }
    // The bakery and library sit north of Main Street: doors face south.
    expect(map.buildings.find((b) => b.role === 'bakery')!.doorSide).toBe('s');
  });

  it('grows tiny buildings to a minimum size', () => {
    const house = map.buildings.find((b) => b.role === 'home')!;
    expect(house.bounds.w).toBeGreaterThanOrEqual(3);
    expect(house.bounds.h).toBeGreaterThanOrEqual(3);
  });

  it('places the farm plot inside the named farm area', () => {
    const farm = map.areas.find((a) => a.kind === 'farm');
    expect(farm?.name).toBe('Test Farm');
    expect(farm!.bounds).toMatchObject({ w: 4, h: 3 });
    expect(at(farm!.bounds.x + 1, farm!.bounds.y + 1)).toBe(Terrain.FARM);
    expect(map.areas.some((a) => a.kind === 'forage' && a.name === 'Test Woods')).toBe(true);
  });

  it('spawns on a walkable tile', () => {
    expect(isWalkable(at(map.spawn.x, map.spawn.y))).toBe(true);
  });

  it('is deterministic and format-agnostic', () => {
    const again = buildMap(parseRaw(fixtureXml()), REGION);
    expect(JSON.stringify(again)).toBe(JSON.stringify(map));
  });
});
