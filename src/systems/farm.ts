/**
 * Farm plots: till, plant, water, grow overnight, harvest. Plots are keyed by
 * "x,y" tile coordinates. Pure state; rendering reads it.
 */
import { cropDays, getCrop } from '../data/crops.ts';
import type { Quality } from '../data/items.ts';
import type { Season } from './clock.ts';
import { chance, nextFloat, type Rng } from './rng.ts';

export interface CropState {
  id: string;
  /** Days of growth so far (watered nights). */
  growth: number;
  /** Nights since planting. */
  age: number;
  /** Nights it went to bed watered. */
  wateredNights: number;
  /** Harvested at least once (regrowing crops). */
  harvested: boolean;
}

export interface Plot {
  watered: boolean;
  crop: CropState | null;
  /** Nights in a row the plot sat empty and dry. */
  idleNights: number;
}

export interface Farm {
  plots: Record<string, Plot>;
}

export const key = (x: number, y: number) => `${x},${y}`;

export function newFarm(): Farm {
  return { plots: {} };
}

export function plotAt(farm: Farm, x: number, y: number): Plot | undefined {
  return farm.plots[key(x, y)];
}

/** Turn ground into a tilled plot. False if already tilled. */
export function till(farm: Farm, x: number, y: number): boolean {
  if (farm.plots[key(x, y)]) return false;
  farm.plots[key(x, y)] = { watered: false, crop: null, idleNights: 0 };
  return true;
}

export function water(farm: Farm, x: number, y: number): boolean {
  const p = plotAt(farm, x, y);
  if (!p || p.watered) return false;
  p.watered = true;
  return true;
}

export type PlantResult = 'ok' | 'not_tilled' | 'occupied' | 'out_of_season' | 'unknown_crop';

export function plant(farm: Farm, x: number, y: number, cropId: string, season: Season): PlantResult {
  const def = getCrop(cropId);
  if (!def) return 'unknown_crop';
  const p = plotAt(farm, x, y);
  if (!p) return 'not_tilled';
  if (p.crop) return 'occupied';
  if (!def.seasons.includes(season)) return 'out_of_season';
  p.crop = { id: cropId, growth: 0, age: 0, wateredNights: 0, harvested: false };
  p.idleNights = 0;
  return 'ok';
}

/** 0 = just planted ... 3 = nearly grown, 4 = ripe. */
export function cropStage(c: CropState): number {
  const def = getCrop(c.id)!;
  if (c.growth >= cropDays(def)) return 4;
  let acc = 0;
  for (let s = 0; s < 4; s++) {
    acc += def.stageDays[s];
    if (c.growth < acc) return s;
  }
  return 4;
}

export function isRipe(c: CropState): boolean {
  return cropStage(c) === 4;
}

export interface Harvest {
  id: string;
  qty: number;
  quality: Quality;
}

/** Quality improves with how reliably the crop was watered. */
export function rollQuality(rng: Rng, c: CropState): Quality {
  const care = c.age > 0 ? Math.min(1, c.wateredNights / c.age) : 0;
  const r = nextFloat(rng);
  if (r < 0.04 + 0.16 * care) return 2;
  if (r < 0.15 + 0.35 * care) return 1;
  return 0;
}

export function harvest(farm: Farm, x: number, y: number, rng: Rng): Harvest | null {
  const p = plotAt(farm, x, y);
  if (!p?.crop || !isRipe(p.crop)) return null;
  const c = p.crop;
  const def = getCrop(c.id)!;
  const out = { id: c.id, qty: def.yield, quality: rollQuality(rng, c) };
  if (def.regrowDays) {
    c.growth = cropDays(def) - def.regrowDays;
    c.harvested = true;
  } else p.crop = null;
  return out;
}

/** Remove a crop without harvesting it (scythe). */
export function clearCrop(farm: Farm, x: number, y: number): boolean {
  const p = plotAt(farm, x, y);
  if (!p?.crop) return false;
  p.crop = null;
  return true;
}

export interface NightReport {
  grew: number;
  withered: number;
  reverted: number;
}

/**
 * Overnight update. Watered crops grow a day; plots dry out; crops that can't
 * live in tomorrow's season wither; empty dry plots slowly go back to grass.
 */
export function growOvernight(farm: Farm, tomorrow: Season, rng: Rng): NightReport {
  const report: NightReport = { grew: 0, withered: 0, reverted: 0 };
  for (const k of Object.keys(farm.plots).sort()) {
    const p = farm.plots[k];
    if (p.crop) {
      const def = getCrop(p.crop.id);
      p.crop.age += 1;
      if (p.watered) {
        p.crop.wateredNights += 1;
        if (!isRipe(p.crop)) {
          p.crop.growth += 1;
          report.grew += 1;
        }
      }
      if (!def || !def.seasons.includes(tomorrow)) {
        p.crop = null;
        report.withered += 1;
      }
    } else if (!p.watered) {
      p.idleNights += 1;
      if (p.idleNights >= 2 && chance(rng, 0.25)) {
        delete farm.plots[k];
        report.reverted += 1;
        continue;
      }
    }
    p.watered = false;
  }
  return report;
}

/** Rain waters every plot in the morning. */
export function rainOnFarm(farm: Farm): void {
  for (const p of Object.values(farm.plots)) p.watered = true;
}
