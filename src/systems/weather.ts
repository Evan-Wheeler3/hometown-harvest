import { calendar, type Season } from './clock.ts';
import { chance, type Rng } from './rng.ts';

export type Weather = 'sunny' | 'rain';

export const RAIN_CHANCE: Record<Season, number> = {
  spring: 0.25,
  summer: 0.15,
  fall: 0.22,
  winter: 0,
};

/** Weather for `day`. The first day of every season is always sunny. */
export function rollWeather(rng: Rng, day: number): Weather {
  const c = calendar(day);
  if (c.dayOfSeason === 1) return 'sunny';
  return chance(rng, RAIN_CHANCE[c.season]) ? 'rain' : 'sunny';
}
