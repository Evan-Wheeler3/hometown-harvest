import { describe, expect, it } from 'vitest';
import { CROPS, cropDays } from '../../src/data/crops.ts';
import { cropStage, growOvernight, harvest, isRipe, newFarm, plant, plotAt, rainOnFarm, rollQuality, till, water } from '../../src/systems/farm.ts';
import { makeRng } from '../../src/systems/rng.ts';

const grow = (farm: ReturnType<typeof newFarm>, nights: number, wet = true) => {
  const rng = makeRng(1);
  for (let n = 0; n < nights; n++) {
    if (wet) rainOnFarm(farm);
    growOvernight(farm, 'spring', rng);
  }
};

describe('farm', () => {
  it('needs tilled soil and the right season to plant', () => {
    const f = newFarm();
    expect(plant(f, 0, 0, 'radish', 'spring')).toBe('not_tilled');
    expect(till(f, 0, 0)).toBe(true);
    expect(till(f, 0, 0)).toBe(false);
    expect(plant(f, 0, 0, 'pumpkin', 'spring')).toBe('out_of_season');
    expect(plant(f, 0, 0, 'radish', 'spring')).toBe('ok');
    expect(plant(f, 0, 0, 'radish', 'spring')).toBe('occupied');
  });
  it('grows only on watered nights and ripens after its total days', () => {
    const f = newFarm();
    till(f, 1, 1);
    plant(f, 1, 1, 'radish', 'spring');
    const crop = plotAt(f, 1, 1)!.crop!;
    grow(f, 2, false);
    expect(crop.growth).toBe(0);
    expect(crop.age).toBe(2);
    expect(cropStage(crop)).toBe(0);
    grow(f, cropDays(CROPS.radish) - 1);
    expect(cropStage(crop)).toBe(3);
    expect(isRipe(crop)).toBe(false);
    grow(f, 1);
    expect(isRipe(crop)).toBe(true);
  });
  it('dries out overnight', () => {
    const f = newFarm();
    till(f, 0, 0);
    expect(water(f, 0, 0)).toBe(true);
    expect(water(f, 0, 0)).toBe(false);
    growOvernight(f, 'spring', makeRng(3));
    expect(plotAt(f, 0, 0)!.watered).toBe(false);
  });
  it('harvests single crops and regrows the others', () => {
    const f = newFarm();
    till(f, 0, 0);
    till(f, 1, 0);
    plant(f, 0, 0, 'radish', 'spring');
    plant(f, 1, 0, 'snap_pea', 'spring');
    const rng = makeRng(9);
    expect(harvest(f, 0, 0, rng)).toBeNull();
    grow(f, cropDays(CROPS.snap_pea));
    expect(harvest(f, 0, 0, rng)).toMatchObject({ id: 'radish', qty: 1 });
    expect(plotAt(f, 0, 0)!.crop).toBeNull();
    expect(harvest(f, 1, 0, rng)).toMatchObject({ id: 'snap_pea', qty: 2 });
    const peas = plotAt(f, 1, 0)!.crop!;
    expect(isRipe(peas)).toBe(false);
    grow(f, CROPS.snap_pea.regrowDays);
    expect(isRipe(peas)).toBe(true);
  });
  it('withers crops when the season changes', () => {
    const f = newFarm();
    till(f, 0, 0);
    plant(f, 0, 0, 'radish', 'spring');
    const r = growOvernight(f, 'summer', makeRng(1));
    expect(r.withered).toBe(1);
    expect(plotAt(f, 0, 0)!.crop).toBeNull();
  });
  it('lets neglected empty soil go back to grass', () => {
    const f = newFarm();
    for (let x = 0; x < 40; x++) till(f, x, 0);
    const rng = makeRng(5);
    for (let n = 0; n < 12; n++) growOvernight(f, 'spring', rng);
    expect(Object.keys(f.plots).length).toBeLessThan(10);
  });
  it('gives better quality to well-watered crops', () => {
    const avg = (care: number) => {
      const rng = makeRng(42);
      let sum = 0;
      for (let i = 0; i < 2000; i++) sum += rollQuality(rng, { id: 'radish', growth: 4, age: 10, wateredNights: care, harvested: false });
      return sum / 2000;
    };
    expect(avg(10)).toBeGreaterThan(avg(2) + 0.2);
  });
});
