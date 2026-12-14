import { describe, expect, it } from 'vitest';
import { BUILDING_ROLES, BUILDING_RULES, getBuildingRole, resolveBuildingRole } from '../../src/data/buildingFunctions.ts';

describe('building functions', () => {
  const cases: Array<[Record<string, string>, string]> = [
    [{ shop: 'bakery' }, 'bakery'],
    [{ amenity: 'cafe' }, 'bakery'],
    [{ shop: 'hardware' }, 'hardware'],
    [{ shop: 'doityourself' }, 'hardware'],
    [{ shop: 'supermarket' }, 'general_store'],
    [{ shop: 'convenience' }, 'general_store'],
    [{ amenity: 'library' }, 'library'],
    [{ amenity: 'school' }, 'school'],
    [{ amenity: 'place_of_worship', building: 'church' }, 'chapel'],
    [{ amenity: 'townhall' }, 'town_hall'],
    [{ amenity: 'restaurant' }, 'restaurant'],
    [{ amenity: 'pub' }, 'restaurant'],
    [{ shop: 'florist' }, 'florist'],
    [{ shop: 'garden_centre' }, 'florist'],
    [{ building: 'house' }, 'home'],
    [{ building: 'residential' }, 'home'],
    [{ shop: 'antiques' }, 'boutique'],
    [{ building: 'church' }, 'chapel'],
    [{ building: 'garage' }, 'shed'],
  ];
  it.each(cases)('%o -> %s', (tags, role) => {
    expect(resolveBuildingRole(tags, 100)).toBe(role);
  });
  it('falls back on size for untagged buildings', () => {
    expect(resolveBuildingRole({ building: 'yes' }, 120)).toBe('home');
    expect(resolveBuildingRole({ building: 'yes' }, 900)).toBe('storefront');
  });
  it('lets function tags beat building type', () => {
    expect(resolveBuildingRole({ building: 'house', shop: 'bakery' }, 100)).toBe('bakery');
  });
  it('treats tag value "no" as absent', () => {
    expect(resolveBuildingRole({ building: 'yes', shop: 'no' }, 100)).toBe('home');
  });
  it('only references defined roles', () => {
    for (const rule of BUILDING_RULES) expect(BUILDING_ROLES[rule.role]).toBeDefined();
    expect(getBuildingRole('nonsense').id).toBe('storefront');
  });
});
