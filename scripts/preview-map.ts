/**
 * Render a processed map to a PNG (one pixel per tile) for quick inspection.
 *
 *   npm run map:preview -- <region>   -> data/preview/<region>.png
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import type { MapData } from '../src/world/mapTypes.ts';
import { rleDecodeInto } from '../src/world/rle.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COLORS: Record<number, [number, number, number]> = {
  0: [120, 170, 80], 1: [190, 200, 110], 2: [100, 185, 95], 3: [60, 120, 60], 4: [30, 80, 40],
  5: [60, 120, 200], 6: [80, 80, 90], 7: [190, 185, 170], 8: [200, 160, 110], 9: [140, 140, 140],
  10: [150, 110, 70], 11: [100, 70, 60], 12: [200, 80, 70], 13: [130, 90, 50], 14: [230, 210, 150],
};

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

const regionId = process.argv[2] ?? 'franklin';
const map = JSON.parse(readFileSync(join(ROOT, 'public', 'maps', `${regionId}.json`), 'utf8')) as MapData;
const t = rleDecodeInto(map.terrain, new Uint8Array(map.width * map.height));
const raw = Buffer.alloc((map.width * 3 + 1) * map.height);
for (let y = 0; y < map.height; y++) {
  raw[y * (map.width * 3 + 1)] = 0;
  for (let x = 0; x < map.width; x++) {
    const [r, g, b] = COLORS[t[y * map.width + x]] ?? [255, 0, 255];
    const o = y * (map.width * 3 + 1) + 1 + x * 3;
    raw[o] = r;
    raw[o + 1] = g;
    raw[o + 2] = b;
  }
}
for (const b of map.buildings) {
  if (!b.door) continue;
  const o = b.door.y * (map.width * 3 + 1) + 1 + b.door.x * 3;
  raw[o] = 255; raw[o + 1] = 230; raw[o + 2] = 0;
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(map.width, 0);
ihdr.writeUInt32BE(map.height, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
]);
mkdirSync(join(ROOT, 'data', 'preview'), { recursive: true });
const out = join(ROOT, 'data', 'preview', `${regionId}.png`);
writeFileSync(out, png);
console.log(`Wrote ${out}`);
