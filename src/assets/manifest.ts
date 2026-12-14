/**
 * The single list of art and audio. To swap placeholder art for real assets,
 * put the file in public/assets/ and change the entry from `generated` to
 * `file`, keeping the same layout:
 *  - groundTextures: 16x16 tiles, one row per material (src/art/ground.ts MATERIALS), 4 variants
 *  - groundAutotiles: 8x8 quarter tiles, see the layout note in src/art/ground.ts
 *  - objects: an atlas; file entries need a JSON atlas (Phaser format) with the same frame names
 *  - farm: atlas of soil, crop stages (crop_<id>_<0..4>), item icons (icon_<id>), HUD icons
 *  - player: 16x32 frames, rows down/up/left/right, 4 frames each
 * Buildings are composed per building by src/art/buildings.ts.
 */
import { PLAYER_FRAME_H, PLAYER_FRAME_W } from '../art/player.ts';

export type TextureEntry =
  | { kind: 'generated'; generator: string; frameWidth?: number; frameHeight?: number }
  | { kind: 'file'; url: string; atlasUrl?: string; frameWidth?: number; frameHeight?: number };

export type AudioEntry = { kind: 'file'; url: string } | { kind: 'none' };

export const TEXTURES = {
  groundTextures: { kind: 'generated', generator: 'groundTextures' },
  groundAutotiles: { kind: 'generated', generator: 'groundAutotiles' },
  water: { kind: 'generated', generator: 'water' },
  objects: { kind: 'generated', generator: 'objects' },
  farm: { kind: 'generated', generator: 'farm' },
  player: { kind: 'generated', generator: 'player', frameWidth: PLAYER_FRAME_W, frameHeight: PLAYER_FRAME_H },
} satisfies Record<string, TextureEntry>;

export type TextureKey = keyof typeof TEXTURES;

/** Audio hooks: placeholders until Milestone 4. */
export const AUDIO = {
  footstep: { kind: 'none' },
  door: { kind: 'none' },
  music_town: { kind: 'none' },
} satisfies Record<string, AudioEntry>;

export const MAPS = {
  franklin: 'maps/franklin.json',
} as const;

export type RegionKey = keyof typeof MAPS;
