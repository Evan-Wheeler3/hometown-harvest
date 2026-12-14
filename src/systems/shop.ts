/** Buying and selling. Prices come from item data; quality raises sell price. */
import { CROPS, type CropDef } from '../data/crops.ts';
import { getItem, QUALITY_PRICE, seedFor, type Quality } from '../data/items.ts';
import type { ShopDef } from '../data/shops.ts';
import type { Season } from './clock.ts';
import { addItem, removeFromSlot, roomFor, type Inventory } from './inventory.ts';

export interface Wallet {
  money: number;
  inventory: Inventory;
}

/** Item ids on sale today. */
export function shopStock(shop: ShopDef, season: Season): string[] {
  const out = [...shop.stock];
  if (shop.sellsSeedsInSeason)
    for (const c of Object.values(CROPS as Record<string, CropDef>)) if (c.seasons.includes(season)) out.push(seedFor(c.id));
  return out;
}

export function buyPrice(itemId: string): number | null {
  return getItem(itemId).buy ?? null;
}

export function sellPrice(itemId: string, quality: Quality = 0): number {
  return Math.floor((getItem(itemId).sell ?? 0) * QUALITY_PRICE[quality]);
}

export function shopBuysItem(shop: ShopDef, itemId: string): boolean {
  const def = getItem(itemId);
  return def.sell !== undefined && shop.buys.includes(def.kind);
}

export type BuyResult = { ok: true; cost: number } | { ok: false; reason: 'not_sold' | 'no_money' | 'no_room' };

export function buy(w: Wallet, shop: ShopDef, season: Season, itemId: string, qty: number): BuyResult {
  const price = buyPrice(itemId);
  if (price === null || !shopStock(shop, season).includes(itemId)) return { ok: false, reason: 'not_sold' };
  const cost = price * qty;
  if (w.money < cost) return { ok: false, reason: 'no_money' };
  if (roomFor(w.inventory, itemId) < qty) return { ok: false, reason: 'no_room' };
  w.money -= cost;
  addItem(w.inventory, itemId, qty);
  return { ok: true, cost };
}

/** Sell qty from one slot; returns gold earned (0 if the shop won't buy it). */
export function sellSlot(w: Wallet, shop: ShopDef, slot: number, qty: number): number {
  const s = w.inventory.slots[slot];
  if (!s || !shopBuysItem(shop, s.id)) return 0;
  const price = sellPrice(s.id, s.quality ?? 0);
  const n = removeFromSlot(w.inventory, slot, qty);
  w.money += price * n;
  return price * n;
}
