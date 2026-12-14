/**
 * What pressing "use" does with the selected item on the tile in front of the
 * player. Returns a result for the scene to animate and the HUD to show.
 */
import { getCrop } from '../data/crops.ts';
import { getItem, QUALITY_NAMES, type ToolId } from '../data/items.ts';
import { seasonOf } from './clock.ts';
import { clearCrop, harvest, isRipe, plant, plotAt, till, water } from './farm.ts';
import type { GameState } from './gameState.ts';
import { addItem, removeFromSlot, roomFor, selectedStack } from './inventory.ts';

export const TOOL_ENERGY: Record<ToolId, number> = { hoe: 2, watering_can: 2, scythe: 1, axe: 2 };

export interface UseContext {
  /** The tile is farmland that may be tilled. */
  tillable(x: number, y: number): boolean;
  /** The tile is water the can can be filled from. */
  isWater(x: number, y: number): boolean;
}

export type UseAction = 'till' | 'water' | 'refill' | 'plant' | 'harvest' | 'clear' | 'swing' | 'eat' | 'none';

export interface UseResult {
  action: UseAction;
  ok: boolean;
  message?: string;
  /** Item id to show (tool swung, produce picked up). */
  item?: string;
}

const tired = (): UseResult => ({ action: 'none', ok: false, message: "You're worn out. Time to head to bed." });

function spend(s: GameState, tool: ToolId): boolean {
  const cost = TOOL_ENERGY[tool];
  if (s.energy < cost) return false;
  s.energy -= cost;
  return true;
}

export function useSelected(s: GameState, tx: number, ty: number, ctx: UseContext): UseResult {
  const plot = plotAt(s.farm, tx, ty);
  // Ripe crops are picked by hand whatever is selected.
  if (plot?.crop && isRipe(plot.crop)) {
    const def = getCrop(plot.crop.id)!;
    if (Math.min(roomFor(s.inventory, def.id, 0), roomFor(s.inventory, def.id, 1), roomFor(s.inventory, def.id, 2)) < def.yield)
      return { action: 'none', ok: false, message: 'Your bag is full.' };
    const h = harvest(s.farm, tx, ty, s.rng)!;
    addItem(s.inventory, h.id, h.qty, h.quality);
    s.stats.cropsHarvested += h.qty;
    const q = QUALITY_NAMES[h.quality];
    return { action: 'harvest', ok: true, item: h.id, message: `${q ? q + ' ' : ''}${def.name}${h.qty > 1 ? ` ×${h.qty}` : ''}` };
  }

  const stack = selectedStack(s.inventory);
  if (!stack) return { action: 'none', ok: false };
  const def = getItem(stack.id);

  if (def.kind === 'seed') {
    const r = plant(s.farm, tx, ty, def.crop!, seasonOf(s.clock.day));
    if (r === 'ok') {
      removeFromSlot(s.inventory, s.inventory.selected, 1);
      return { action: 'plant', ok: true };
    }
    const msg = { not_tilled: 'Till the soil first.', occupied: 'Something is already growing here.', out_of_season: "These won't grow this season.", unknown_crop: '' }[r];
    return { action: 'none', ok: false, message: msg || undefined };
  }

  if (def.kind === 'crop') {
    if (s.energy >= s.maxEnergy) return { action: 'none', ok: false, message: "You're not hungry." };
    removeFromSlot(s.inventory, s.inventory.selected, 1);
    s.energy = Math.min(s.maxEnergy, s.energy + (def.energy ?? 0));
    return { action: 'eat', ok: true, item: def.id, message: `Ate a ${def.name.toLowerCase()}. +${def.energy} energy` };
  }

  switch (def.tool) {
    case 'hoe': {
      if (plot || !ctx.tillable(tx, ty)) return { action: 'swing', ok: false, item: def.id };
      if (!spend(s, 'hoe')) return tired();
      till(s.farm, tx, ty);
      return { action: 'till', ok: true, item: def.id };
    }
    case 'watering_can': {
      if (ctx.isWater(tx, ty)) {
        s.canWater = s.canCapacity;
        return { action: 'refill', ok: true, item: def.id, message: 'Watering can filled.' };
      }
      if (!plot || plot.watered) return { action: 'swing', ok: false, item: def.id };
      if (s.canWater <= 0) return { action: 'none', ok: false, message: 'The can is empty. Fill it at the water.' };
      if (!spend(s, 'watering_can')) return tired();
      water(s.farm, tx, ty);
      s.canWater -= 1;
      return { action: 'water', ok: true, item: def.id };
    }
    case 'scythe': {
      if (!plot?.crop) return { action: 'swing', ok: false, item: def.id };
      if (!spend(s, 'scythe')) return tired();
      clearCrop(s.farm, tx, ty);
      return { action: 'clear', ok: true, item: def.id };
    }
    case 'axe':
      return { action: 'swing', ok: false, item: def.id, message: 'The axe is too dull to chop. Maybe the hardware store can help, someday.' };
    default:
      return { action: 'none', ok: false };
  }
}
