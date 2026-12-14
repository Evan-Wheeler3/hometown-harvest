/**
 * Game time. A day runs from 6:00 am to 2:00 am (minute 360 to 1560); each
 * game minute takes REAL_MS_PER_GAME_MINUTE of real time. Days are counted
 * from 0; four 28-day seasons make a year.
 */
export const DAY_START = 6 * 60;
/** 2:00 am the next morning; staying up this late makes you pass out. */
export const DAY_END = 26 * 60;
export const REAL_MS_PER_GAME_MINUTE = 700;
export const DAYS_PER_SEASON = 28;
export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface Clock {
  /** Absolute day, 0 = spring 1 of year 1. */
  day: number;
  /** Minutes since midnight of `day` (can pass 1440 after midnight). */
  minute: number;
  /** Real milliseconds not yet turned into a game minute. */
  carryMs: number;
}

export interface CalendarDate {
  season: Season;
  seasonIndex: number;
  /** 1..28 */
  dayOfSeason: number;
  /** 1.. */
  year: number;
  weekday: (typeof WEEKDAYS)[number];
}

export function newClock(): Clock {
  return { day: 0, minute: DAY_START, carryMs: 0 };
}

/** Advance by real elapsed ms; returns how many game minutes passed. Stops at DAY_END. */
export function tickClock(clock: Clock, realMs: number): number {
  if (clock.minute >= DAY_END) return 0;
  clock.carryMs += realMs;
  let passed = Math.floor(clock.carryMs / REAL_MS_PER_GAME_MINUTE);
  clock.carryMs -= passed * REAL_MS_PER_GAME_MINUTE;
  passed = Math.min(passed, DAY_END - clock.minute);
  clock.minute += passed;
  return passed;
}

export function isPastBedtime(clock: Clock): boolean {
  return clock.minute >= DAY_END;
}

export function startNextDay(clock: Clock): void {
  clock.day += 1;
  clock.minute = DAY_START;
  clock.carryMs = 0;
}

export function calendar(day: number): CalendarDate {
  const seasonIndex = Math.floor(day / DAYS_PER_SEASON) % SEASONS.length;
  return {
    season: SEASONS[seasonIndex],
    seasonIndex,
    dayOfSeason: (day % DAYS_PER_SEASON) + 1,
    year: Math.floor(day / (DAYS_PER_SEASON * SEASONS.length)) + 1,
    weekday: WEEKDAYS[day % WEEKDAYS.length],
  };
}

export function seasonOf(day: number): Season {
  return calendar(day).season;
}

/** "6:40 am", shown in 10-minute steps like a wall clock. */
export function formatTime(minute: number): string {
  const m = Math.floor(minute / 10) * 10;
  const h24 = Math.floor(m / 60) % 24;
  const mm = String(m % 60).padStart(2, '0');
  const ampm = h24 < 12 ? 'am' : 'pm';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${ampm}`;
}

export function formatDate(day: number): string {
  const c = calendar(day);
  const season = c.season[0].toUpperCase() + c.season.slice(1);
  return `${c.weekday}, ${season} ${c.dayOfSeason}`;
}

/** Night darkness 0..1: clear by day, dusk from 6 pm, full night by 9 pm. */
export function darkness(minute: number): number {
  const dusk = 18 * 60;
  const night = 21 * 60;
  if (minute <= dusk) return 0;
  if (minute >= night) return 1;
  return (minute - dusk) / (night - dusk);
}
