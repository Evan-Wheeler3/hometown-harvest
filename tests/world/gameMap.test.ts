import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GameMap } from '../../src/world/gameMap.ts';
import type { MapData } from '../../src/world/mapTypes.ts';
import { isWalkable, Terrain } from '../../src/world/terrain.ts';

// The committed Franklin map must load and make sense.
const data = JSON.parse(readFileSync('public/maps/franklin.json', 'utf8')) as MapData;
const map = new GameMap(data);

describe('committed Franklin map', () => {
  it('decodes all layers', () => {
    expect(map.terrain.length).toBe(map.width * map.height);
    expect(map.width).toBeGreaterThan(300);
  });
  it('spawns on walkable ground', () => {
    expect(isWalkable(map.terrainAt(data.spawn.x, data.spawn.y))).toBe(true);
  });
  it('has the Harpeth River, Main Street and a farm', () => {
    expect(data.labels.some((l) => l.text === 'Harpeth River')).toBe(true);
    expect(data.streets.some((s) => s.name.includes('Main Street'))).toBe(true);
    expect(data.areas.some((a) => a.kind === 'farm')).toBe(true);
    expect([...map.terrain].includes(Terrain.FARM)).toBe(true);
  });
  it('indexes doors and buildings consistently', () => {
    for (const b of data.buildings.slice(0, 200)) {
      if (!b.door) continue;
      expect(map.doorAt(b.door.x, b.door.y)).toBe(b);
      expect(map.buildingAt(b.door.x, b.door.y)).toBe(b);
    }
  });
  it('treats out of bounds as blocked', () => {
    expect(map.isBlocked(-1, 0)).toBe(true);
    expect(map.isBlocked(map.width, 0)).toBe(true);
  });
});
