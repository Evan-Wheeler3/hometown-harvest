import { describe, expect, it } from 'vitest';
import { parseOverpassJson, parseRaw } from '../../scripts/lib/osm.ts';
import { FIXTURE, fixtureXml } from './fixture.ts';

describe('osm parsing', () => {
  it('reads Overpass JSON', () => {
    const d = parseOverpassJson(FIXTURE);
    expect(d.ways.size).toBe(8);
    expect([...d.nodes.values()].some((n) => n.tags?.shop === 'bakery')).toBe(true);
  });
  it('reads .osm XML into the same shape', () => {
    const a = parseOverpassJson(FIXTURE);
    const b = parseRaw(fixtureXml());
    expect(b.nodes.size).toBe(a.nodes.size);
    expect(b.ways.size).toBe(a.ways.size);
    for (const [id, w] of a.ways) expect(b.ways.get(id)).toEqual(w);
    for (const [id, n] of a.nodes) expect(b.nodes.get(id)).toEqual(n);
  });
  it('keeps tags when Overpass repeats a way as a skeleton', () => {
    const d = parseOverpassJson({
      elements: [
        { type: 'way', id: 1, nodes: [1, 2], tags: { highway: 'residential' } },
        { type: 'way', id: 1, nodes: [1, 2] },
      ],
    });
    expect(d.ways.get(1)?.tags).toEqual({ highway: 'residential' });
  });
});
