import { describe, expect, it } from 'vitest';
import { newGame } from '../../src/systems/gameState.ts';
import { addItem } from '../../src/systems/inventory.ts';
import { till } from '../../src/systems/farm.ts';
import {
  deleteSlot, listSlots, migrate, parseSave, readSlot, SAVE_VERSION, SaveError, serialize, writeSlot,
  type Migration, type StorageLike,
} from '../../src/systems/save.ts';

class MemStorage implements StorageLike {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

const state = () => {
  const s = newGame(5, 'franklin', { x: 10, y: 20, facing: 'up' });
  addItem(s.inventory, 'tomato', 3, 2);
  till(s.farm, 4, 4);
  s.money = 1234;
  return s;
};

describe('save', () => {
  it('round-trips through JSON', () => {
    const s = state();
    const loaded = parseSave(serialize(s, new Date('2026-01-02T03:04:05Z')));
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.savedAt).toBe('2026-01-02T03:04:05.000Z');
    expect(loaded.state).toEqual(s);
  });
  it('writes, lists and deletes slots', () => {
    const st = new MemStorage();
    writeSlot(st, 1, state());
    expect(st.m.has('hh:save:1')).toBe(true);
    const slots = listSlots(st);
    expect(slots.map((x) => x.empty)).toEqual([true, false, true]);
    expect(slots[1]).toMatchObject({ label: 'Year 1, Spring 1', money: 1234 });
    expect(readSlot(st, 1)!.state.money).toBe(1234);
    deleteSlot(st, 1);
    expect(readSlot(st, 1)).toBeNull();
  });
  it('reports broken slots instead of throwing', () => {
    const st = new MemStorage();
    st.setItem('hh:save:0', '{oops');
    expect(listSlots(st)[0]).toMatchObject({ empty: false, error: 'Save file is not valid JSON.' });
  });
  it('rejects files that are not saves', () => {
    expect(() => parseSave('{"hello":1}')).toThrow(SaveError);
    expect(() => parseSave('{"version":1}')).toThrow(/missing game data/);
    expect(() => parseSave(`{"version":${SAVE_VERSION + 1}}`)).toThrow(/newer version/);
  });
  it('runs migrations in order up to the target version', () => {
    const migrations: Record<number, Migration> = {
      1: (s) => ({ ...s, gold: 5 }),
      2: (s) => ({ ...s, money: s.gold, gold: undefined }),
    };
    const out = migrate({ version: 1 }, migrations, 3);
    expect(out).toMatchObject({ version: 3, money: 5 });
    expect(() => migrate({ version: 1 }, { 1: (s) => s }, 3)).toThrow(/No migration from save v2/);
  });
});
