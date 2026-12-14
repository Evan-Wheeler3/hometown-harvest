/**
 * Build a playable map from cached OSM data.
 *
 *   npm run map:build -- <region>
 *
 * Reads data/raw/<region>.json (Overpass JSON) or data/raw/<region>.osm (XML)
 * and writes public/maps/<region>.json.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMap } from './lib/buildMap.ts';
import { parseRaw } from './lib/osm.ts';
import { getRegion } from './lib/regions.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function main() {
  const regionId = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'franklin';
  const region = getRegion(regionId);
  const jsonPath = join(ROOT, 'data', 'raw', `${region.id}.json`);
  const osmPath = join(ROOT, 'data', 'raw', `${region.id}.osm`);
  const rawPath = existsSync(jsonPath) ? jsonPath : existsSync(osmPath) ? osmPath : null;
  if (!rawPath) {
    console.error(`No raw data for ${region.id}. Run npm run map:fetch -- ${region.id} or add ${osmPath}.`);
    process.exit(1);
  }
  const text = readFileSync(rawPath, 'utf8');
  let meta: { generator?: string; fetchedAt?: string } = {};
  if (rawPath.endsWith('.json')) {
    const j = JSON.parse(text) as { generator?: string; fetchedAt?: string };
    meta = { generator: j.generator, fetchedAt: j.fetchedAt };
  } else meta = { generator: 'manual .osm export' };

  const t0 = Date.now();
  const osm = parseRaw(text);
  const warnings: string[] = [];
  const map = buildMap(osm, region, { ...meta, warn: (m) => warnings.push(m) });
  const outDir = join(ROOT, 'public', 'maps');
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, `${region.id}.json`);
  writeFileSync(outPath, JSON.stringify(map));

  const roles: Record<string, number> = {};
  for (const b of map.buildings) roles[b.role] = (roles[b.role] ?? 0) + 1;
  console.log(`Built ${region.name}: ${map.width}x${map.height} tiles, ${map.buildings.length} buildings, ` +
    `${map.labels.length} labels, ${map.areas.length} areas in ${Date.now() - t0} ms`);
  console.log('Roles:', roles);
  if (warnings.length) console.log(`${warnings.length} geometry warnings (first 5):\n  ` + warnings.slice(0, 5).join('\n  '));
  console.log(`Wrote ${outPath}`);
}

main();
