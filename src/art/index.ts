/** Registry of procedural art generators, referenced by name from the asset manifest. */
import { generatePlayer } from './player.ts';
import { generateTileset, generateWater } from './tileset.ts';

export const GENERATORS: Record<string, () => HTMLCanvasElement> = {
  tileset: generateTileset,
  water: generateWater,
  player: generatePlayer,
};
