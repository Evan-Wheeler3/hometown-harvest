/** A tiny synthetic town for pipeline tests. */
import type { OverpassElement, OverpassJson } from '../../scripts/lib/osm.ts';
import type { RegionConfig } from '../../scripts/lib/regions.ts';

// ~10 m per 0.0001 deg lat; bbox is about 200 m x 180 m.
export const REGION: RegionConfig = {
  id: 'testville',
  name: 'Testville',
  bbox: { south: 35.0, west: -86.0, north: 35.0018, east: -85.9978 },
  metersPerTile: 5,
  spawn: { lat: 35.0009, lon: -85.9989 },
  farmAreaName: 'Test Farm',
  farmPlot: { width: 4, height: 3 },
};

let nextId = 1;
const nodes: OverpassElement[] = [];
function node(lat: number, lon: number, tags?: Record<string, string>): number {
  const id = nextId++;
  nodes.push({ type: 'node', id, lat, lon, ...(tags ? { tags } : {}) });
  return id;
}
function rect(s: number, w: number, n: number, e: number): number[] {
  const a = node(s, w);
  return [a, node(s, e), node(n, e), node(n, w), a];
}

const ways: OverpassElement[] = [];
function way(ids: number[], tags: Record<string, string>): number {
  const id = 1000 + ways.length;
  ways.push({ type: 'way', id, nodes: ids, tags });
  return id;
}

// Main Street runs east-west through the middle.
way([node(35.0009, -86.0001), node(35.0009, -85.9977)], { highway: 'residential', name: 'Main Street' });
// A river along the south edge, with a bridge road crossing it.
way([node(35.0002, -86.0001), node(35.0002, -85.9977)], { waterway: 'river', name: 'Test River' });
way([node(35.0009, -85.9985), node(34.9999, -85.9985)], { highway: 'residential', name: 'Bridge Street', bridge: 'yes' });
// A bakery just north of Main Street (building polygon + POI node inside).
way(rect(35.00105, -85.9998, 35.00135, -85.9993), { building: 'yes' });
node(35.0012, -85.99955, { shop: 'bakery', name: 'Real Bakery Name' });
// A library with a name (landmark).
way(rect(35.00105, -85.9990, 35.00135, -85.9986), { building: 'yes', amenity: 'library', name: 'Testville Library' });
// A small house.
way(rect(35.0005, -85.9997, 35.0007, -85.9995), { building: 'house' });
// The farm (a meadow) in the north-west corner, and a wood in the north-east.
way(rect(35.0014, -86.0, 35.0018, -85.9992), { landuse: 'meadow', name: 'Test Farm' });
way(rect(35.0014, -85.9986, 35.0018, -85.9978), { natural: 'wood', name: 'Test Woods' });

export const FIXTURE: OverpassJson = { elements: [...nodes, ...ways] };

/** The same data as OSM XML. */
export function fixtureXml(): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const tagXml = (t?: Record<string, string>) =>
    Object.entries(t ?? {}).map(([k, v]) => `<tag k="${esc(k)}" v="${esc(v)}"/>`).join('');
  const parts = ['<?xml version="1.0" encoding="UTF-8"?>', '<osm version="0.6">'];
  for (const el of FIXTURE.elements) {
    if (el.type === 'node') parts.push(`<node id="${el.id}" lat="${el.lat}" lon="${el.lon}">${tagXml(el.tags)}</node>`);
    else if (el.type === 'way')
      parts.push(`<way id="${el.id}">${el.nodes.map((n) => `<nd ref="${n}"/>`).join('')}${tagXml(el.tags)}</way>`);
  }
  parts.push('</osm>');
  return parts.join('\n');
}
