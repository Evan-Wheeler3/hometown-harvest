/** Registry of procedural art generators, referenced by name from the asset manifest. */
import { generateFarmAtlas } from './farming.ts';
import { generateGroundAutotiles, generateGroundTextures, generateWater } from './ground.ts';
import { generateObjectAtlas, type AtlasFrame } from './objects.ts';
import { generatePlayer } from './player.ts';

export type GeneratedArt = HTMLCanvasElement | { canvas: HTMLCanvasElement; frames: Record<string, AtlasFrame> };

let groundTex: HTMLCanvasElement | null = null;
const ground = () => (groundTex ??= generateGroundTextures());

export const GENERATORS: Record<string, () => GeneratedArt> = {
  groundTextures: ground,
  groundAutotiles: () => generateGroundAutotiles(ground()),
  water: generateWater,
  objects: generateObjectAtlas,
  farm: generateFarmAtlas,
  player: generatePlayer,
};
