import { describe, expect, it } from 'vitest';
import { Locator } from '../../src/world/locator.ts';

const loc = new Locator(
  [
    { name: 'Main Street', highway: 'residential', points: [0, 10, 100, 10] },
    { name: 'Third Avenue', highway: 'residential', points: [50, 0, 50, 100] },
  ],
  [
    { kind: 'park', name: 'Big Park', bounds: { x: 0, y: 40, w: 40, h: 40 } },
    { kind: 'farm', name: 'Little Farm', bounds: { x: 10, y: 50, w: 10, h: 10 } },
    { kind: 'fishing', name: 'Lake', bounds: { x: 0, y: 0, w: 100, h: 100 } },
  ],
  'Testville',
);

describe('Locator', () => {
  it('names the nearest street within range', () => {
    expect(loc.describe(20, 11)).toBe('Main Street');
    expect(loc.describe(52, 30)).toBe('Third Avenue');
  });
  it('prefers the closer street near intersections', () => {
    expect(loc.describe(45, 11)).toBe('Main Street');
    expect(loc.describe(51, 13.5)).toBe('Third Avenue');
  });
  it('falls back to the smallest named area, then the region', () => {
    expect(loc.describe(15, 55)).toBe('Little Farm');
    expect(loc.describe(5, 70)).toBe('Big Park');
    expect(loc.describe(80, 80)).toBe('Testville');
  });
});
