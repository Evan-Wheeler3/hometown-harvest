/**
 * Slot-based inventory. The first HOTBAR_SIZE slots are the hotbar. Stacks
 * of the same item and quality merge up to the item's stack limit.
 */
import { getItem, type Quality } from '../data/items.ts';

export const INVENTORY_SIZE = 24;
export const HOTBAR_SIZE = 8;

export interface Stack {
  id: string;
  qty: number;
  quality?: Quality;
}

export interface Inventory {
  slots: Array<Stack | null>;
  /** Selected hotbar slot. */
  selected: number;
}

export function newInventory(size = INVENTORY_SIZE): Inventory {
  return { slots: Array.from({ length: size }, () => null), selected: 0 };
}

const q = (s: { quality?: Quality }) => s.quality ?? 0;
const sameKind = (a: Stack, id: string, quality: Quality) => a.id === id && q(a) === quality;

function makeStack(id: string, qty: number, quality: Quality): Stack {
  return quality ? { id, qty, quality } : { id, qty };
}

/** Add items; returns how many did not fit. */
export function addItem(inv: Inventory, id: string, qty: number, quality: Quality = 0): number {
  const max = getItem(id).stack;
  let left = qty;
  for (const s of inv.slots) {
    if (left <= 0) break;
    if (s && sameKind(s, id, quality) && s.qty < max) {
      const n = Math.min(max - s.qty, left);
      s.qty += n;
      left -= n;
    }
  }
  for (let i = 0; i < inv.slots.length && left > 0; i++) {
    if (inv.slots[i]) continue;
    const n = Math.min(max, left);
    inv.slots[i] = makeStack(id, n, quality);
    left -= n;
  }
  return left;
}

/** How many more of this item would fit. */
export function roomFor(inv: Inventory, id: string, quality: Quality = 0): number {
  const max = getItem(id).stack;
  let room = 0;
  for (const s of inv.slots) room += !s ? max : sameKind(s, id, quality) ? max - s.qty : 0;
  return room;
}

export function countItem(inv: Inventory, id: string, quality?: Quality): number {
  let n = 0;
  for (const s of inv.slots) if (s && s.id === id && (quality === undefined || q(s) === quality)) n += s.qty;
  return n;
}

/** Remove from one slot; returns how many were removed. */
export function removeFromSlot(inv: Inventory, slot: number, qty: number): number {
  const s = inv.slots[slot];
  if (!s) return 0;
  const n = Math.min(qty, s.qty);
  s.qty -= n;
  if (s.qty <= 0) inv.slots[slot] = null;
  return n;
}

/** Remove qty across stacks (any quality unless given). False and no change if not enough. */
export function removeItem(inv: Inventory, id: string, qty: number, quality?: Quality): boolean {
  if (countItem(inv, id, quality) < qty) return false;
  let left = qty;
  for (let i = 0; i < inv.slots.length && left > 0; i++) {
    const s = inv.slots[i];
    if (s && s.id === id && (quality === undefined || q(s) === quality)) left -= removeFromSlot(inv, i, left);
  }
  return true;
}

/** Move slot a onto slot b: merge matching stacks, otherwise swap. */
export function moveSlot(inv: Inventory, a: number, b: number): void {
  if (a === b) return;
  const sa = inv.slots[a];
  const sb = inv.slots[b];
  if (sa && sb && sameKind(sb, sa.id, q(sa))) {
    const max = getItem(sa.id).stack;
    const n = Math.min(max - sb.qty, sa.qty);
    sb.qty += n;
    sa.qty -= n;
    if (sa.qty <= 0) inv.slots[a] = null;
    return;
  }
  inv.slots[a] = sb;
  inv.slots[b] = sa;
}

export function selectedStack(inv: Inventory): Stack | null {
  return inv.slots[inv.selected] ?? null;
}

export function selectSlot(inv: Inventory, slot: number): void {
  inv.selected = ((slot % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
}
