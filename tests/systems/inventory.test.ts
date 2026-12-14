import { describe, expect, it } from 'vitest';
import { addItem, countItem, moveSlot, newInventory, removeItem, roomFor, selectSlot } from '../../src/systems/inventory.ts';

describe('inventory', () => {
  it('stacks up to the item limit, then uses new slots', () => {
    const inv = newInventory(3);
    expect(addItem(inv, 'radish', 150)).toBe(0);
    expect(inv.slots[0]).toEqual({ id: 'radish', qty: 99 });
    expect(inv.slots[1]).toEqual({ id: 'radish', qty: 51 });
    expect(addItem(inv, 'hoe', 2)).toBe(1); // tools don't stack; one slot left
    expect(addItem(inv, 'radish', 100)).toBe(52);
  });
  it('keeps qualities in separate stacks', () => {
    const inv = newInventory(4);
    addItem(inv, 'tomato', 2);
    addItem(inv, 'tomato', 1, 2);
    expect(inv.slots[1]).toEqual({ id: 'tomato', qty: 1, quality: 2 });
    expect(countItem(inv, 'tomato')).toBe(3);
    expect(countItem(inv, 'tomato', 2)).toBe(1);
    expect(roomFor(inv, 'tomato', 1)).toBe(99 * 2);
  });
  it('removes across stacks only when there is enough', () => {
    const inv = newInventory(4);
    addItem(inv, 'radish', 5);
    addItem(inv, 'radish', 5, 1);
    expect(removeItem(inv, 'radish', 11)).toBe(false);
    expect(countItem(inv, 'radish')).toBe(10);
    expect(removeItem(inv, 'radish', 7)).toBe(true);
    expect(countItem(inv, 'radish')).toBe(3);
    expect(inv.slots[0]).toBeNull();
  });
  it('merges matching stacks and swaps different ones', () => {
    const inv = newInventory(4);
    inv.slots[0] = { id: 'radish', qty: 90 };
    inv.slots[1] = { id: 'radish', qty: 20 };
    inv.slots[2] = { id: 'hoe', qty: 1 };
    moveSlot(inv, 1, 0);
    expect(inv.slots[0]).toEqual({ id: 'radish', qty: 99 });
    expect(inv.slots[1]).toEqual({ id: 'radish', qty: 11 });
    moveSlot(inv, 2, 0);
    expect(inv.slots[0]?.id).toBe('hoe');
    expect(inv.slots[2]?.id).toBe('radish');
  });
  it('wraps hotbar selection', () => {
    const inv = newInventory();
    selectSlot(inv, -1);
    expect(inv.selected).toBe(7);
    selectSlot(inv, 8);
    expect(inv.selected).toBe(0);
  });
});
