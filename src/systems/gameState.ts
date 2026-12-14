/**
 * The whole saveable game: time, weather, money, energy, inventory, farm and
 * where the player stands. Plain data so it serializes straight to JSON.
 */
import { STARTING_ITEMS, STARTING_MONEY } from '../data/items.ts';
import { newClock, seasonOf, startNextDay, type Clock } from './clock.ts';
import { growOvernight, newFarm, rainOnFarm, type Farm, type NightReport } from './farm.ts';
import { addItem, newInventory, type Inventory } from './inventory.ts';
import { makeRng, type Rng } from './rng.ts';
import { rollWeather, type Weather } from './weather.ts';

export type Facing = 'down' | 'up' | 'left' | 'right';

export interface PlayerState {
  /** Feet position in world px. */
  x: number;
  y: number;
  facing: Facing;
}

export interface GameState {
  region: string;
  seed: number;
  rng: Rng;
  clock: Clock;
  weather: Weather;
  forecast: Weather;
  money: number;
  energy: number;
  maxEnergy: number;
  /** Water left in the can. */
  canWater: number;
  canCapacity: number;
  inventory: Inventory;
  farm: Farm;
  player: PlayerState;
  stats: { totalEarned: number; cropsHarvested: number };
}

export const MAX_ENERGY = 100;
export const CAN_CAPACITY = 40;

export function newGame(seed: number, region: string, player: PlayerState): GameState {
  const rng = makeRng(seed);
  const inventory = newInventory();
  for (const it of STARTING_ITEMS) addItem(inventory, it.id, it.qty);
  return {
    region,
    seed,
    rng,
    clock: newClock(),
    weather: 'sunny',
    forecast: rollWeather(rng, 1),
    money: STARTING_MONEY,
    energy: MAX_ENERGY,
    maxEnergy: MAX_ENERGY,
    canWater: CAN_CAPACITY,
    canCapacity: CAN_CAPACITY,
    inventory,
    farm: newFarm(),
    player: { ...player },
    stats: { totalEarned: 0, cropsHarvested: 0 },
  };
}

export interface DayReport {
  endedDay: number;
  newDay: number;
  weather: Weather;
  forecast: Weather;
  night: NightReport;
  passedOut: boolean;
}

/**
 * Sleep: crops grow, the calendar turns, tomorrow's weather arrives (rain
 * waters the farm) and energy refills (only halfway after passing out).
 */
export function endDay(s: GameState, passedOut: boolean, wakeAt: PlayerState): DayReport {
  const endedDay = s.clock.day;
  const night = growOvernight(s.farm, seasonOf(endedDay + 1), s.rng);
  startNextDay(s.clock);
  s.weather = s.forecast;
  s.forecast = rollWeather(s.rng, s.clock.day + 1);
  if (s.weather === 'rain') rainOnFarm(s.farm);
  s.energy = passedOut ? Math.ceil(s.maxEnergy / 2) : s.maxEnergy;
  s.player = { ...wakeAt };
  return { endedDay, newDay: s.clock.day, weather: s.weather, forecast: s.forecast, night, passedOut };
}
