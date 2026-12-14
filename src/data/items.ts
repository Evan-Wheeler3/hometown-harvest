/**
 * Every item the player can hold. Tools are listed by hand; seeds and produce
 * are generated from CROPS so a new crop needs only a crops.ts entry.
 */
import { CROPS, type CropDef } from './crops.ts';

export type ItemKind = 'tool' | 'seed' | 'crop';
export type ToolId = 'hoe' | 'watering_can' | 'scythe' | 'axe';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  description: string;
  /** Max per inventory slot. */
  stack: number;
  /** Shop price to buy, if any shop sells it. */
  buy?: number;
  /** Base price a shop pays (before quality). */
  sell?: number;
  tool?: ToolId;
  /** Seed: the crop it plants. Produce: the crop it came from. */
  crop?: string;
  /** Energy restored when eaten. */
  energy?: number;
}

const TOOLS: ItemDef[] = [
  { id: 'hoe', name: 'Hoe', kind: 'tool', tool: 'hoe', stack: 1, description: 'Turns farm ground into soil you can plant.' },
  { id: 'watering_can', name: 'Watering Can', kind: 'tool', tool: 'watering_can', stack: 1, description: 'Waters soil. Refill it at the river or a pond.' },
  { id: 'scythe', name: 'Scythe', kind: 'tool', tool: 'scythe', stack: 1, description: 'Clears away a crop you no longer want.' },
  { id: 'axe', name: 'Axe', kind: 'tool', tool: 'axe', stack: 1, description: 'For chopping. Needs sharpening at the hardware store.' },
];

function cropItems(c: CropDef): ItemDef[] {
  return [
    { id: `${c.id}_seeds`, name: c.seedName, kind: 'seed', crop: c.id, stack: 99, buy: c.seedPrice, sell: Math.floor(c.seedPrice / 2), description: c.description },
    { id: c.id, name: c.name, kind: 'crop', crop: c.id, stack: 99, sell: c.sellPrice, energy: c.energy, description: c.description },
  ];
}

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(
  [...TOOLS, ...Object.values(CROPS as Record<string, CropDef>).flatMap(cropItems)].map((i) => [i.id, i]),
);

export function getItem(id: string): ItemDef {
  const def = ITEMS[id];
  if (!def) throw new Error(`Unknown item: ${id}`);
  return def;
}

export function seedFor(cropId: string): string {
  return `${cropId}_seeds`;
}

/** Quality tiers and their sell-price multipliers. */
export type Quality = 0 | 1 | 2;
export const QUALITY_NAMES = ['', 'Silver', 'Gold'] as const;
export const QUALITY_PRICE = [1, 1.25, 1.5] as const;

/** What a new farmer starts with. */
export const STARTING_ITEMS: Array<{ id: string; qty: number }> = [
  { id: 'hoe', qty: 1 },
  { id: 'watering_can', qty: 1 },
  { id: 'scythe', qty: 1 },
  { id: 'axe', qty: 1 },
  { id: 'radish_seeds', qty: 15 },
];
export const STARTING_MONEY = 500;
