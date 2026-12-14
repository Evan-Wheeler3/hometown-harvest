import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OBJECT_ART } from '../../src/art/objects.ts';
import { GameMap } from '../../src/world/gameMap.ts';
import type { MapData } from '../../src/world/mapTypes.ts';
import { placeProps } from '../../src/world/props.ts';
import { Terrain } from '../../src/world/terrain.ts';

const data = JSON.parse(readFileSync('public/maps/franklin.json', 'utf8')) as MapData;

describe('placeProps on the Franklin map', () => {
  const map = new GameMap(data);
  const props = placeProps(map);

  it('is deterministic', () => {
    expect(placeProps(new GameMap(data))).toEqual(props);
  });
  it('only uses frames that exist in the objects atlas', () => {
    for (const p of props) expect(OBJECT_ART).toHaveProperty(p.frame);
  });
  it('places trees, lamps and the farm fence', () => {
    const frames = new Set(props.map((p) => p.frame));
    expect([...frames].some((f) => f.startsWith('tree_'))).toBe(true);
    expect(frames.has('lamp')).toBe(true);
    expect(frames.has('fence_h')).toBe(true);
  });
  it('keeps door fronts and the spawn walkable', () => {
    expect(map.isBlocked(data.spawn.x, data.spawn.y)).toBe(false);
    for (const b of data.buildings) {
      if (!b.door || b.doorSide !== 's') continue;
      const y = b.door.y + 1;
      if (map.terrainAt(b.door.x, y) === Terrain.WATER) continue;
      expect(map.blockers[y * map.width + b.door.x]).toBe(0);
    }
  });
  it('puts lily pads only on water', () => {
    for (const p of props.filter((q) => q.frame === 'lily'))
      expect(map.terrainAt(Math.floor(p.x / 16), Math.floor((p.y - 1) / 16))).toBe(Terrain.WATER);
  });
});
