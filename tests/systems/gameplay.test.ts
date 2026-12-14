import { describe, expect, it } from 'vitest';
import { STARTING_MONEY } from '../../src/data/items.ts';
import { DAY_START } from '../../src/systems/clock.ts';
import { plotAt } from '../../src/systems/farm.ts';
import { endDay, newGame } from '../../src/systems/gameState.ts';
import { countItem, selectSlot } from '../../src/systems/inventory.ts';
import { useSelected, type UseContext } from '../../src/systems/tools.ts';

const ctx: UseContext = { tillable: (x) => x >= 0, isWater: (x) => x < 0 };
const home = { x: 0, y: 0, facing: 'down' as const };
const slotOf = (s: ReturnType<typeof newGame>, id: string) => s.inventory.slots.findIndex((x) => x?.id === id);

describe('a day on the farm', () => {
  it('starts with tools, seeds and money', () => {
    const s = newGame(7, 'franklin', home);
    expect(s.money).toBe(STARTING_MONEY);
    expect(countItem(s.inventory, 'radish_seeds')).toBe(15);
    expect(s.clock.minute).toBe(DAY_START);
  });
  it('tills, plants, waters, sleeps and harvests', () => {
    const s = newGame(7, 'franklin', home);
    selectSlot(s.inventory, slotOf(s, 'hoe'));
    expect(useSelected(s, 2, 2, ctx)).toMatchObject({ action: 'till', ok: true });
    expect(s.energy).toBe(98);
    selectSlot(s.inventory, slotOf(s, 'radish_seeds'));
    expect(useSelected(s, 2, 2, ctx).action).toBe('plant');
    expect(countItem(s.inventory, 'radish_seeds')).toBe(14);
    selectSlot(s.inventory, slotOf(s, 'watering_can'));
    expect(useSelected(s, 2, 2, ctx).action).toBe('water');
    expect(s.canWater).toBe(39);
    for (let d = 0; d < 4; d++) {
      useSelected(s, 2, 2, ctx);
      endDay(s, false, home);
    }
    expect(s.clock.day).toBe(4);
    expect(s.energy).toBe(s.maxEnergy);
    const r = useSelected(s, 2, 2, ctx);
    expect(r.action).toBe('harvest');
    expect(countItem(s.inventory, 'radish')).toBe(1);
    expect(plotAt(s.farm, 2, 2)!.crop).toBeNull();
  });
  it('refills the can at water and refuses when tired', () => {
    const s = newGame(1, 'franklin', home);
    s.canWater = 0;
    selectSlot(s.inventory, slotOf(s, 'watering_can'));
    expect(useSelected(s, -1, 0, ctx).action).toBe('refill');
    expect(s.canWater).toBe(s.canCapacity);
    s.energy = 1;
    selectSlot(s.inventory, slotOf(s, 'hoe'));
    expect(useSelected(s, 5, 5, ctx)).toMatchObject({ ok: false, action: 'none' });
  });
  it('wakes with half energy after passing out', () => {
    const s = newGame(1, 'franklin', home);
    s.energy = 3;
    const r = endDay(s, true, { x: 5, y: 6, facing: 'down' });
    expect(r.passedOut).toBe(true);
    expect(s.energy).toBe(50);
    expect(s.player).toEqual({ x: 5, y: 6, facing: 'down' });
  });
  it('is deterministic for a seed', () => {
    const run = () => {
      const s = newGame(123, 'franklin', home);
      const w: string[] = [];
      for (let d = 0; d < 30; d++) w.push(endDay(s, false, home).weather);
      return w;
    };
    expect(run()).toEqual(run());
    expect(run()[27]).toBe('sunny'); // summer 1 is always sunny
  });
});
