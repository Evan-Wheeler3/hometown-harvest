import { describe, expect, it } from 'vitest';
import {
  calendar, darkness, DAY_END, DAY_START, formatDate, formatTime, isPastBedtime, newClock,
  REAL_MS_PER_GAME_MINUTE, startNextDay, tickClock,
} from '../../src/systems/clock.ts';

describe('clock', () => {
  it('starts at 6:00 am on spring 1', () => {
    const c = newClock();
    expect(c.minute).toBe(DAY_START);
    expect(formatTime(c.minute)).toBe('6:00 am');
    expect(formatDate(c.day)).toBe('Mon, Spring 1');
  });
  it('turns real time into game minutes, carrying remainders', () => {
    const c = newClock();
    expect(tickClock(c, REAL_MS_PER_GAME_MINUTE * 2.5)).toBe(2);
    expect(tickClock(c, REAL_MS_PER_GAME_MINUTE * 0.5)).toBe(1);
    expect(c.minute).toBe(DAY_START + 3);
  });
  it('stops at 2:00 am', () => {
    const c = newClock();
    tickClock(c, REAL_MS_PER_GAME_MINUTE * 10_000);
    expect(c.minute).toBe(DAY_END);
    expect(isPastBedtime(c)).toBe(true);
    expect(formatTime(c.minute)).toBe('2:00 am');
    startNextDay(c);
    expect(c).toEqual({ day: 1, minute: DAY_START, carryMs: 0 });
  });
  it('formats noon, evening and midnight', () => {
    expect(formatTime(12 * 60)).toBe('12:00 pm');
    expect(formatTime(18 * 60 + 47)).toBe('6:40 pm');
    expect(formatTime(24 * 60 + 5)).toBe('12:00 am');
  });
  it('rolls seasons every 28 days and years every 112', () => {
    expect(calendar(27)).toMatchObject({ season: 'spring', dayOfSeason: 28, year: 1 });
    expect(calendar(28)).toMatchObject({ season: 'summer', dayOfSeason: 1 });
    expect(calendar(84)).toMatchObject({ season: 'winter', dayOfSeason: 1 });
    expect(calendar(112)).toMatchObject({ season: 'spring', dayOfSeason: 1, year: 2 });
    expect(calendar(7).weekday).toBe('Mon');
  });
  it('gets dark in the evening', () => {
    expect(darkness(12 * 60)).toBe(0);
    expect(darkness(19.5 * 60)).toBeCloseTo(0.5);
    expect(darkness(23 * 60)).toBe(1);
  });
});
