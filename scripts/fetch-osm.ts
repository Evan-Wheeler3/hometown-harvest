/**
 * Fetch raw OpenStreetMap data for a region and cache it in data/raw/.
 *
 *   npm run map:fetch -- <region> [--force] [--source=overpass|osmapi]
 *
 * Tries the Overpass API first. If that fails, falls back to the official OSM
 * API (/api/0.6/map) in small tiles. If both fail, export the area by hand from
 * openstreetmap.org and save it as data/raw/<region>.osm.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addElement, emptyOsm, osmXmlToElements, toOverpassJson, type OverpassJson, type OsmData } from './lib/osm.ts';
import { getRegion, type BBox } from './lib/regions.ts';

// Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY is set; re-run
// ourselves with it when a proxy is configured.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const res = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
  });
  process.exit(res.status ?? 1);
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = join(ROOT, 'data', 'raw');
const USER_AGENT = 'HometownHarvest-map-pipeline/0.1 (game map builder)';
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const OSM_API_URL = 'https://api.openstreetmap.org/api/0.6/map';

export function overpassQuery(b: BBox): string {
  const bbox = `${b.south},${b.west},${b.north},${b.east}`;
  return `[out:json][timeout:180][bbox:${bbox}];
(
  way[highway]; way[building]; way[waterway]; way[natural]; way[landuse];
  way[leisure]; way[amenity]; way[railway]; way[man_made]; way[place];
  relation[type=multipolygon];
  node[shop]; node[amenity]; node[craft]; node[office]; node[tourism];
  node[leisure]; node[historic]; node[natural=tree];
);
out body;
>;
out skel qt;`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchOverpass(b: BBox): Promise<OverpassJson> {
  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(overpassQuery(b)),
    signal: AbortSignal.timeout(240_000),
  });
  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
  return (await res.json()) as OverpassJson;
}

async function fetchOsmApiTile(b: BBox, data: OsmData, depth = 0): Promise<void> {
  const url = `${OSM_API_URL}?bbox=${b.west},${b.south},${b.east},${b.north}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(120_000) });
    } catch (err) {
      if (attempt === 3) throw err;
      await sleep(2000 * (attempt + 1));
      continue;
    }
    if (res.status === 400 && depth < 4) {
      // Too many nodes in this tile: split into quadrants.
      const midLat = (b.south + b.north) / 2;
      const midLon = (b.west + b.east) / 2;
      for (const q of [
        { south: b.south, west: b.west, north: midLat, east: midLon },
        { south: b.south, west: midLon, north: midLat, east: b.east },
        { south: midLat, west: b.west, north: b.north, east: midLon },
        { south: midLat, west: midLon, north: b.north, east: b.east },
      ]) {
        await fetchOsmApiTile(q, data, depth + 1);
      }
      return;
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(5000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`OSM API HTTP ${res.status} for ${url}`);
    for (const el of osmXmlToElements(await res.text())) addElement(data, el);
    return;
  }
  throw new Error(`OSM API kept failing for ${url}`);
}

async function fetchOsmApi(b: BBox, step = 0.01): Promise<OverpassJson> {
  const data = emptyOsm();
  const tiles: BBox[] = [];
  for (let s = b.south; s < b.north - 1e-9; s += step) {
    for (let w = b.west; w < b.east - 1e-9; w += step) {
      tiles.push({ south: s, west: w, north: Math.min(s + step, b.north), east: Math.min(w + step, b.east) });
    }
  }
  let i = 0;
  for (const t of tiles) {
    i++;
    process.stdout.write(`  tile ${i}/${tiles.length}\r`);
    await fetchOsmApiTile(t, data);
    await sleep(500); // be polite to the shared API
  }
  process.stdout.write('\n');
  return toOverpassJson(data, { generator: 'osm-api-0.6 tiles' });
}

async function main() {
  const args = process.argv.slice(2);
  const regionId = args.find((a) => !a.startsWith('--')) ?? 'franklin';
  const force = args.includes('--force');
  const source = args.find((a) => a.startsWith('--source='))?.split('=')[1];
  const region = getRegion(regionId);

  mkdirSync(RAW_DIR, { recursive: true });
  const jsonPath = join(RAW_DIR, `${region.id}.json`);
  const osmPath = join(RAW_DIR, `${region.id}.osm`);
  if (!force && (existsSync(jsonPath) || existsSync(osmPath))) {
    console.log(`Cached raw data for ${region.id} exists; skipping fetch (use --force to refetch).`);
    return;
  }

  const meta = {
    region: region.id,
    bbox: region.bbox,
    fetchedAt: new Date().toISOString(),
    attribution: '© OpenStreetMap contributors, ODbL',
  };

  let result: OverpassJson | undefined;
  if (source !== 'osmapi') {
    try {
      console.log(`Querying Overpass for ${region.name}...`);
      result = await fetchOverpass(region.bbox);
    } catch (err) {
      console.warn(`Overpass failed: ${(err as Error).message}`);
    }
  }
  if (!result && source !== 'overpass') {
    try {
      console.log('Falling back to the OSM API (tiled)...');
      result = await fetchOsmApi(region.bbox);
    } catch (err) {
      console.warn(`OSM API failed: ${(err as Error).message}`);
    }
  }
  if (!result) {
    console.error(
      `Could not download map data. Export the area manually from https://www.openstreetmap.org/export ` +
        `(bbox ${JSON.stringify(region.bbox)}) and save it as ${osmPath}, then run npm run map:build -- ${region.id}.`,
    );
    process.exit(1);
  }
  writeFileSync(jsonPath, JSON.stringify({ ...meta, ...result, elements: result.elements }));
  console.log(`Wrote ${result.elements.length} elements to ${jsonPath}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
