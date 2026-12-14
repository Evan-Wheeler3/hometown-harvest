import { describe, expect, it } from 'vitest';
import { classifyArea, classifyLine, isFunctionPoi } from '../../scripts/lib/classify.ts';
import { Terrain } from '../../src/world/terrain.ts';

describe('classify', () => {
  it('maps areas to terrain', () => {
    expect(classifyArea({ natural: 'water' })?.terrain).toBe(Terrain.WATER);
    expect(classifyArea({ leisure: 'park' })?.terrain).toBe(Terrain.PARK);
    expect(classifyArea({ natural: 'wood' })?.terrain).toBe(Terrain.FOREST);
    expect(classifyArea({ landuse: 'farmland' })?.terrain).toBe(Terrain.MEADOW);
    expect(classifyArea({ amenity: 'parking' })?.terrain).toBe(Terrain.PAVEMENT);
    expect(classifyArea({ building: 'yes' })).toBeNull();
  });
  it('maps lines to terrain and widths', () => {
    expect(classifyLine({ highway: 'primary' })).toMatchObject({ terrain: Terrain.ROAD, width: 4, sidewalks: true });
    expect(classifyLine({ highway: 'service' })).toMatchObject({ terrain: Terrain.ROAD, width: 1, sidewalks: false });
    expect(classifyLine({ highway: 'footway' })).toMatchObject({ terrain: Terrain.PATH, width: 1 });
    expect(classifyLine({ highway: 'footway', footway: 'sidewalk' })?.terrain).toBe(Terrain.SIDEWALK);
    expect(classifyLine({ waterway: 'river' })?.terrain).toBe(Terrain.WATER);
    expect(classifyLine({ highway: 'primary', tunnel: 'yes' })).toBeNull();
    expect(classifyLine({ highway: 'bus_stop' })).toBeNull();
  });
  it('ignores street furniture as building functions', () => {
    expect(isFunctionPoi({ shop: 'bakery' })).toBe(true);
    expect(isFunctionPoi({ amenity: 'bench' })).toBe(false);
    expect(isFunctionPoi({ amenity: 'cafe' })).toBe(true);
  });
});
