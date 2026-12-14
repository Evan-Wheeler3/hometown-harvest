/**
 * Frame layout of the terrain tileset. A replacement PNG must follow the same
 * layout: 16 columns of 16x16 tiles.
 */
import { ROOF_KEYS, type RoofKey } from './palette.ts';

export const TILE = 16;
export const TILESET_COLS = 16;
export const GROUND_VARIANTS = 4;

/** Ground tile for a terrain id (0..15) and variant (0..3): rows 0-3. */
export const groundFrame = (terrain: number, variant: number) => terrain * GROUND_VARIANTS + variant;
/** Roof tile: row 4. ridge = top edge of the roof. */
export const roofFrame = (roof: RoofKey, ridge: boolean) => 64 + ROOF_KEYS.indexOf(roof) * 2 + (ridge ? 1 : 0);
/** Front wall with windows: row 5, style 0..2, variant 0..1. */
export const wallFrame = (style: number, variant: number) => 80 + style * 2 + variant;
/** Front wall with a door: row 5, after the walls. */
export const doorFrame = (style: number) => 88 + style;
/** Tree canopies on transparent background: row 6. */
export const treeFrame = (variant: number) => 96 + variant;
export const TREE_VARIANTS = 4;

export const TILESET_ROWS = 7;
