/** Game-wide tuning. */
import { TILE } from './art/tilesetLayout.ts';

export const CONFIG = {
  tile: TILE,
  /** Walking speed in px/s (5 tiles per second). */
  walkSpeed: 80,
  runSpeed: 136,
  /** Player collision box (feet), relative to the sprite's bottom-center. */
  playerBox: { w: 10, h: 6 },
  /** Map chunks are rendered as CHUNK x CHUNK tile images. */
  chunkTiles: 32,
  /** Target tiles visible across the shorter screen side, for picking zoom. */
  targetTilesShortSide: 15,
  minZoom: 2,
  maxZoom: 6,
  defaultRegion: 'franklin' as const,
  debug: false,
};

export function zoomFor(width: number, height: number): number {
  const z = Math.round(Math.min(width, height) / (CONFIG.tile * CONFIG.targetTilesShortSide));
  return Math.max(CONFIG.minZoom, Math.min(CONFIG.maxZoom, z));
}
