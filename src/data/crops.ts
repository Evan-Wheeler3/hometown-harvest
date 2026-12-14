/**
 * Crops. Each grows through four stages (stageDays) and is ripe when they are
 * done. A crop grows one day for each night it went to bed watered. `regrowDays`
 * crops stay planted after harvest and ripen again after that many days.
 * Seed and produce items are generated from this list in items.ts.
 */
import type { Season } from '../systems/clock.ts';

/** Plant shapes drawn by src/art/crops.ts. */
export type CropLook = 'root' | 'leafy' | 'vine' | 'stalk' | 'bush' | 'gourd';
/** Shape of the harvested item's icon. */
export type ProduceShape = 'root' | 'head' | 'pod' | 'round' | 'cob' | 'leaf' | 'pumpkin';

export interface CropDef {
  id: string;
  name: string;
  seedName: string;
  seasons: Season[];
  /** Days spent in each of the four growth stages. */
  stageDays: [number, number, number, number];
  regrowDays?: number;
  /** Produce per harvest. */
  yield: number;
  seedPrice: number;
  sellPrice: number;
  /** Energy restored by eating one. */
  energy: number;
  look: CropLook;
  produce: ProduceShape;
  colors: { leaf: string; fruit: string; seed: string };
  description: string;
}

export const CROPS = {
  radish: {
    id: 'radish', name: 'Radish', seedName: 'Radish Seeds',
    seasons: ['spring'], stageDays: [1, 1, 1, 1], yield: 1,
    seedPrice: 20, sellPrice: 40, energy: 12, look: 'root', produce: 'root',
    colors: { leaf: '#5fa64a', fruit: '#d9435a', seed: '#e9a3ae' },
    description: 'Crisp and peppery. Ready in four days.',
  },
  lettuce: {
    id: 'lettuce', name: 'Lettuce', seedName: 'Lettuce Seeds',
    seasons: ['spring'], stageDays: [1, 2, 2, 1], yield: 1,
    seedPrice: 30, sellPrice: 65, energy: 10, look: 'leafy', produce: 'head',
    colors: { leaf: '#7cc25a', fruit: '#a9dc72', seed: '#cfe8a6' },
    description: 'A ruffled head of spring greens.',
  },
  snap_pea: {
    id: 'snap_pea', name: 'Snap Peas', seedName: 'Snap Pea Seeds',
    seasons: ['spring'], stageDays: [2, 2, 2, 2], regrowDays: 3, yield: 2,
    seedPrice: 60, sellPrice: 30, energy: 8, look: 'vine', produce: 'pod',
    colors: { leaf: '#4f9a45', fruit: '#8fd067', seed: '#c4e29a' },
    description: 'Climbs a little trellis and keeps producing.',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', seedName: 'Tomato Seeds',
    seasons: ['summer'], stageDays: [2, 2, 3, 3], regrowDays: 4, yield: 1,
    seedPrice: 50, sellPrice: 55, energy: 14, look: 'vine', produce: 'round',
    colors: { leaf: '#4f9a45', fruit: '#e2463b', seed: '#f2a28c' },
    description: 'Sun-warm and juicy. Keeps fruiting all summer.',
  },
  sweet_corn: {
    id: 'sweet_corn', name: 'Sweet Corn', seedName: 'Sweet Corn Seeds',
    seasons: ['summer', 'fall'], stageDays: [2, 3, 3, 4], regrowDays: 4, yield: 1,
    seedPrice: 120, sellPrice: 60, energy: 16, look: 'stalk', produce: 'cob',
    colors: { leaf: '#6aaa44', fruit: '#f2cf4a', seed: '#f6e08e' },
    description: 'Tall stalks that last from summer into fall.',
  },
  okra: {
    id: 'okra', name: 'Okra', seedName: 'Okra Seeds',
    seasons: ['summer'], stageDays: [1, 2, 2, 2], yield: 2,
    seedPrice: 40, sellPrice: 32, energy: 8, look: 'bush', produce: 'pod',
    colors: { leaf: '#5c9c48', fruit: '#7dbb50', seed: '#b5d98b' },
    description: 'A Tennessee summer staple. Loves the heat.',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', seedName: 'Pumpkin Seeds',
    seasons: ['fall'], stageDays: [2, 3, 3, 4], yield: 1,
    seedPrice: 100, sellPrice: 300, energy: 30, look: 'gourd', produce: 'pumpkin',
    colors: { leaf: '#5c9c48', fruit: '#ec8a2e', seed: '#f2d6a0' },
    description: 'Slow to grow, worth the wait.',
  },
  collards: {
    id: 'collards', name: 'Collard Greens', seedName: 'Collard Seeds',
    seasons: ['fall'], stageDays: [1, 2, 2, 2], yield: 1,
    seedPrice: 35, sellPrice: 80, energy: 12, look: 'leafy', produce: 'leaf',
    colors: { leaf: '#3f8a4a', fruit: '#4f9e5a', seed: '#9ccc9f' },
    description: 'Broad, hearty leaves that like a cool night.',
  },
  sweet_potato: {
    id: 'sweet_potato', name: 'Sweet Potato', seedName: 'Sweet Potato Slips',
    seasons: ['fall'], stageDays: [2, 2, 2, 3], yield: 2,
    seedPrice: 45, sellPrice: 60, energy: 18, look: 'root', produce: 'root',
    colors: { leaf: '#6a9a3e', fruit: '#c96a4a', seed: '#e2b08f' },
    description: 'Dig up a couple of earthy, sweet roots.',
  },
} satisfies Record<string, CropDef>;

export type CropId = keyof typeof CROPS;

export function getCrop(id: string): CropDef | undefined {
  return (CROPS as Record<string, CropDef>)[id];
}

export function cropDays(c: CropDef): number {
  return c.stageDays.reduce((a, b) => a + b, 0);
}
