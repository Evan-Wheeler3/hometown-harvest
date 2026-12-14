import { describe, expect, it } from 'vitest';
import { SHOPS } from '../../src/data/shops.ts';
import { addItem, countItem, newInventory } from '../../src/systems/inventory.ts';
import { buy, sellPrice, sellSlot, shopStock } from '../../src/systems/shop.ts';

const shop = SHOPS.general_store;
const wallet = (money: number, size = 24) => ({ money, inventory: newInventory(size) });

describe('shop', () => {
  it('stocks only in-season seeds', () => {
    expect(shopStock(shop, 'spring')).toContain('radish_seeds');
    expect(shopStock(shop, 'spring')).not.toContain('pumpkin_seeds');
    expect(shopStock(shop, 'fall')).toContain('sweet_corn_seeds');
    expect(shopStock(shop, 'winter')).toEqual([]);
  });
  it('charges price × qty and refuses without money or room', () => {
    const w = wallet(100, 1);
    expect(buy(w, shop, 'spring', 'radish_seeds', 3)).toEqual({ ok: true, cost: 60 });
    expect(w.money).toBe(40);
    expect(buy(w, shop, 'spring', 'radish_seeds', 3)).toEqual({ ok: false, reason: 'no_money' });
    expect(buy(w, shop, 'spring', 'pumpkin_seeds', 1)).toEqual({ ok: false, reason: 'not_sold' });
    w.money = 10_000;
    expect(buy(w, shop, 'spring', 'lettuce_seeds', 1)).toEqual({ ok: false, reason: 'no_room' });
  });
  it('pays more for better quality', () => {
    expect(sellPrice('pumpkin')).toBe(300);
    expect(sellPrice('pumpkin', 1)).toBe(375);
    expect(sellPrice('pumpkin', 2)).toBe(450);
  });
  it('sells from a slot and ignores tools', () => {
    const w = wallet(0);
    addItem(w.inventory, 'hoe', 1);
    addItem(w.inventory, 'radish', 5, 2);
    expect(sellSlot(w, shop, 0, 1)).toBe(0);
    expect(sellSlot(w, shop, 1, 3)).toBe(180);
    expect(w.money).toBe(180);
    expect(countItem(w.inventory, 'radish')).toBe(2);
  });
});
