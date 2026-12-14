/**
 * Deterministic placement of trees and props from the map. Pure (no Phaser),
 * so the same map always dresses the same way. Blocking props are written
 * into GameMap.blockers.
 */
import { hash2 } from '../art/draw.ts';
import type { GameMap } from './gameMap.ts';
import { isStreetLike, Terrain } from './terrain.ts';

export interface Placement {
  /** Frame name in the objects atlas. */
  frame: string;
  /** Anchor in world px (bottom-center ground point). */
  x: number;
  y: number;
  /** Draw layer: 'water' sits under the map (lily pads), 'world' is depth-sorted. */
  layer: 'water' | 'world';
}

const T = 16;

export function placeProps(map: GameMap): Placement[] {
  const out: Placement[] = [];
  const W = map.width;
  const H = map.height;
  const t = (x: number, y: number) => map.terrainAt(x, y);
  const protectedTiles = new Uint8Array(W * H);
  for (const b of map.data.buildings) {
    if (!b.door) continue;
    const d = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[b.doorSide ?? 's'];
    for (let k = 1; k <= 2; k++)
      for (let side = -1; side <= 1; side++) {
        const x = b.door.x + d[0] * k + (d[0] === 0 ? side : 0);
        const y = b.door.y + d[1] * k + (d[1] === 0 ? side : 0);
        if (map.inBounds(x, y)) protectedTiles[y * W + x] = 1;
      }
  }
  protectedTiles[map.data.spawn.y * W + map.data.spawn.x] = 1;
  const taken = new Uint8Array(W * H);
  const free = (x: number, y: number) => map.inBounds(x, y) && !protectedTiles[y * W + x] && !taken[y * W + x];
  const put = (frame: string, x: number, y: number, block: boolean, layer: Placement['layer'] = 'world', dx = 0) => {
    out.push({ frame, x: x * T + 8 + dx, y: y * T + 14, layer });
    taken[y * W + x] = 1;
    if (block) map.blockers[y * W + x] = 1;
  };
  const near = (x: number, y: number, pred: (n: number) => boolean, diag = false) => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if ((dx === 0 && dy === 0) || (!diag && dx !== 0 && dy !== 0)) continue;
        if (pred(t(x + dx, y + dy))) return true;
      }
    return false;
  };

  // Farm fence around the plot, with a gate on the south side.
  for (const a of map.data.areas) {
    if (a.kind !== 'farm') continue;
    const { x: bx, y: by, w, h } = a.bounds;
    const gate = bx + Math.floor(w / 2);
    for (let x = bx - 1; x <= bx + w; x++) {
      for (const y of [by - 1, by + h]) {
        if (!free(x, y) || t(x, y) === Terrain.WATER || isStreetLike(t(x, y))) continue;
        if (y === by + h && (x === gate || x === gate - 1)) continue;
        const corner = x === bx - 1 || x === bx + w;
        const gapEnd = !!protectedTiles[y * W + x - 1] || !!protectedTiles[y * W + x + 1];
        put(corner || gapEnd || x === gate + 1 || x === gate - 2 ? 'fence_post' : 'fence_h', x, y, true);
      }
    }
    for (let y = by; y < by + h; y++) {
      for (const x of [bx - 1, bx + w]) if (free(x, y) && t(x, y) !== Terrain.WATER) put('fence_v', x, y, true);
    }
  }

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const here = t(x, y);
      const r = hash2(x, y, 21);
      if (here === Terrain.TREE) {
        const forest = near(x, y, (n) => n === Terrain.FOREST, true);
        const k = hash2(x, y, 22);
        const frame = forest
          ? k < 0.35 ? 'tree_pine' : k < 0.8 ? 'tree_oak' : 'tree_maple'
          : k < 0.5 ? 'tree_oak' : k < 0.85 ? 'tree_maple' : 'tree_fruit';
        put(frame, x, y, false, 'world', Math.round((hash2(x, y, 23) - 0.5) * 4));
        continue;
      }
      if (!free(x, y)) continue;
      // Street lamps along main-street sidewalks, every ~7 tiles.
      if (here === Terrain.SIDEWALK && near(x, y, (n) => n === Terrain.ROAD) && (x * 7 + y * 3) % 11 === 0 && r < 0.55) {
        put('lamp', x, y, true);
        continue;
      }
      // Planters in front of downtown shopfronts.
      if (here === Terrain.SIDEWALK && map.buildingIndexAt(x, y - 1) && !map.buildingIndexAt(x, y + 1) && r < 0.12) {
        put('planter', x, y, true);
        continue;
      }
      if (here === Terrain.WATER) {
        // Lily pads on calm water a little away from the bank.
        if (r < 0.035 && !near(x, y, (n) => n !== Terrain.WATER, true)) {
          let landNear = false;
          for (let d = 2; d <= 3 && !landNear; d++)
            for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (t(x + dx, y + dy) !== Terrain.WATER) landNear = true;
          if (landNear) put('lily', x, y, false, 'water');
        }
        continue;
      }
      const grassy = here === Terrain.GRASS || here === Terrain.PARK || here === Terrain.MEADOW;
      if (grassy && near(x, y, (n) => n === Terrain.WATER)) {
        if (r < 0.2) put('reeds', x, y, false);
        continue;
      }
      if (grassy && near(x, y, isStreetLike, true)) {
        // Benches beside park paths.
        if (here === Terrain.PARK && near(x, y, (n) => n === Terrain.PATH) && !near(x, y, (n) => n === Terrain.ROAD, true) && r < 0.05) {
          put('bench', x, y, true);
        }
        continue;
      }
      if (grassy) {
        const besideHome = [[-1, 0], [1, 0]].some(([dx, dy]) => {
          const b = map.buildingAt(x + dx, y + dy);
          return b?.role === 'home';
        });
        if (besideHome && r < 0.35) {
          put(hash2(x, y, 24) < 0.4 ? 'bush_flower' : 'bush', x, y, true);
          continue;
        }
        const flowerChance = here === Terrain.PARK ? 0.03 : 0.01;
        if (r < flowerChance) put('flowers', x, y, false);
        else if (r < flowerChance + 0.006) put(hash2(x, y, 25) < 0.5 ? 'bush' : 'rock', x, y, true);
        continue;
      }
      if (here === Terrain.FOREST) {
        if (r < 0.02) put('stump', x, y, true);
        else if (r < 0.04) put('rock', x, y, true);
        else if (r < 0.1) put('bush', x, y, true);
      }
    }
  }

  // Mailboxes beside home doors.
  for (const b of map.data.buildings) {
    if (b.role !== 'home' || !b.door || b.doorSide !== 's') continue;
    const x = b.door.x + (hash2(b.index, 0, 26) < 0.5 ? -1 : 1);
    const y = b.door.y + 2;
    if (map.inBounds(x, y) && !taken[y * W + x] && !map.isBlocked(x, y) && !isStreetLike(t(x, y))) put('mailbox', x, y, true);
  }
  return out;
}
