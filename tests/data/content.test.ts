import { describe, expect, it } from 'vitest';
import { CROPS, type CropDef } from '../../src/data/crops.ts';
import { ITEMS, STARTING_ITEMS } from '../../src/data/items.ts';
import { getBuildingRole } from '../../src/data/buildingFunctions.ts';
import { SHOPS } from '../../src/data/shops.ts';

describe('content data', () => {
  it('has a seed and produce item for every crop', () => {
    for (const c of Object.values(CROPS as Record<string, CropDef>)) {
      expect(ITEMS[`${c.id}_seeds`]?.kind).toBe('seed');
      expect(ITEMS[c.id]?.kind).toBe('crop');
      expect(c.seasons.length).toBeGreaterThan(0);
      if (c.regrowDays) expect(c.regrowDays).toBeLessThan(c.stageDays.reduce((a, b) => a + b));
    }
  });
  it('starts the player with real items', () => {
    for (const it of STARTING_ITEMS) expect(ITEMS[it.id]).toBeDefined();
  });
  it('opens shops only in roles that exist', () => {
    for (const s of Object.values(SHOPS)) for (const r of s.roles) expect(getBuildingRole(r).id).toBe(r);
  });
});
