/**
 * The single list of art and audio. To swap placeholder art for real assets,
 * put the file in public/assets/ and change the entry from `generated` to
 * `file`; keep the same frame layout (see src/art/tilesetLayout.ts and
 * src/art/player.ts).
 */
import { PLAYER_FRAME_H, PLAYER_FRAME_W } from '../art/player.ts';
import { TILE } from '../art/tilesetLayout.ts';

export type TextureEntry =
  | { kind: 'generated'; generator: string; frameWidth?: number; frameHeight?: number }
  | { kind: 'file'; url: string; frameWidth?: number; frameHeight?: number };

export type AudioEntry = { kind: 'file'; url: string } | { kind: 'none' };

export const TEXTURES = {
  tileset: { kind: 'generated', generator: 'tileset', frameWidth: TILE, frameHeight: TILE },
  water: { kind: 'generated', generator: 'water' },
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
