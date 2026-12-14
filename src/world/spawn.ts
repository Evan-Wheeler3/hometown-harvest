/** Where the player stands when a game starts or a day begins. */
import { CONFIG } from '../config.ts';
import type { PlayerState } from '../systems/gameState.ts';
import type { MapData } from './mapTypes.ts';

/** Just outside the farmhouse door, or the map spawn if there is no farmhouse. */
export function wakePoint(map: MapData): PlayerState {
  const T = CONFIG.tile;
  const house = map.farmhouse !== undefined ? map.buildings[map.farmhouse] : undefined;
  const tile = house?.door ? { x: house.door.x, y: house.door.y + 1 } : map.spawn;
  return { x: (tile.x + 0.5) * T, y: (tile.y + 1) * T - 4, facing: 'down' };
}
