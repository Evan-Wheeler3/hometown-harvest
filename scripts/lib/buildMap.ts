/**
 * Turn normalized OSM data into a game map. Pure and deterministic: the same
 * input always yields the same MapData.
 */
import {
  FUNCTION_TAG_KEYS,
  getBuildingRole,
  resolveAreaKind,
  resolveBuildingRole,
} from '../../src/data/buildingFunctions.ts';
import { MAP_FORMAT_VERSION, type MapArea, type MapBuilding, type MapData, type MapLabel, type MapStreet, type TileRect } from '../../src/world/mapTypes.ts';
import { rleEncode } from '../../src/world/rle.ts';
import { isStreetLike, isWalkable, Terrain, type TerrainId } from '../../src/world/terrain.ts';
import { classifyArea, classifyLine, isBridge, isBuilding, isFunctionPoi } from './classify.ts';
import type { OsmData, Tags } from './osm.ts';
import { makeProjection, type Projection } from './project.ts';
import { fillPolygon, strokePolyline, type Grid } from './rasterize.ts';
import type { RegionConfig } from './regions.ts';
import { rectifyBuilding } from './rectify.ts';
import { assembleRings, closeOpenChains } from './rings.ts';
import { bounds, pointAlong, polygonArea, polylineLength, simplify, type Pt } from './simplify.ts';

export interface BuildOptions {
  generator?: string;
  fetchedAt?: string;
  /** Receives warnings about skipped or repaired geometry. */
  warn?: (msg: string) => void;
}

interface AreaFeature {
  id: string;
  tags: Tags;
  rings: Pt[][];
  area: number; // tiles^2
}

const MIN_BUILDING_M2 = 20;
const MIN_BUILDING_TILES = 3; // grown to at least 3x3 where there is room
const STREET_LABEL_SPACING = 70;
const WATER_LABEL_SPACING = 110;

/** Deterministic 0..1 hash for tile coordinates. */
export function tileHash(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function buildMap(osm: OsmData, region: RegionConfig, opts: BuildOptions = {}): MapData {
  const warn = opts.warn ?? (() => {});
  const proj: Projection = makeProjection(region.bbox, region.metersPerTile);
  const { width: W, height: H } = proj;
  const grid: Grid = { width: W, height: H };
  const terrain = new Uint8Array(W * H).fill(Terrain.GRASS);
  const bLayer = new Uint16Array(W * H);
  const idx = (x: number, y: number) => y * W + x;
  const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;

  const nodePt = new Map<number, Pt>();
  const pt = (id: number): Pt | undefined => {
    let p = nodePt.get(id);
    if (!p) {
      const n = osm.nodes.get(id);
      if (!n) return undefined;
      p = proj.toTile(n.lat, n.lon);
      nodePt.set(id, p);
    }
    return p;
  };
  const wayPts = (nodes: number[]): Pt[] => nodes.map(pt).filter((p): p is Pt => !!p);

  // ---------------------------------------------------------------- polygons
  const ringsOf = (id: string, nodesList: number[][]): Pt[][] => {
    const { closed, open } = assembleRings(nodesList);
    const rings = closed.map(wayPts);
    if (open.length) {
      rings.push(...closeOpenChains(open.map(wayPts)));
      warn(`${id}: closed ${open.length} open chain(s) at the map edge`);
    }
    return rings.map((r) => simplify(r, 0.25)).filter((r) => r.length >= 4);
  };

  const areaFeatures: AreaFeature[] = [];
  const buildingFeatures: AreaFeature[] = [];
  const functionAreas: AreaFeature[] = [];

  const addPolygon = (id: string, tags: Tags, rings: Pt[][]) => {
    if (!rings.length) return;
    const area = rings.reduce((s, r) => s + polygonArea(r), 0);
    const f: AreaFeature = { id, tags, rings, area };
    if (isBuilding(tags)) buildingFeatures.push(f);
    else {
      if (classifyArea(tags) || resolveAreaKind(tags)) areaFeatures.push(f);
      if (isFunctionPoi(tags)) functionAreas.push(f);
    }
  };

  for (const way of osm.ways.values()) {
    const tags = way.tags;
    if (!tags || way.nodes.length < 4 || way.nodes[0] !== way.nodes[way.nodes.length - 1]) continue;
    if (tags.highway && tags.area !== 'yes') continue;
    if (tags.waterway && tags.waterway !== 'riverbank') continue;
    addPolygon(`w${way.id}`, tags, ringsOf(`w${way.id}`, [way.nodes]));
  }
  for (const rel of osm.relations.values()) {
    const tags = rel.tags;
    if (!tags || tags.type !== 'multipolygon') continue;
    const outers: number[][] = [];
    const inners: number[][] = [];
    for (const m of rel.members) {
      if (m.type !== 'way') continue;
      const w = osm.ways.get(m.ref);
      if (!w) continue;
      (m.role === 'inner' ? inners : outers).push(w.nodes);
    }
    if (!outers.length) continue;
    const rings = [...ringsOf(`r${rel.id}`, outers), ...ringsOf(`r${rel.id}:inner`, inners)];
    addPolygon(`r${rel.id}`, tags, rings);
  }

  // ------------------------------------------------------------ paint terrain
  type Op = { pass: number; order: number; run: () => void };
  const ops: Op[] = [];

  for (const f of areaFeatures) {
    const cls = classifyArea(f.tags);
    if (!cls) continue;
    // Within a pass, big areas first so smaller areas inside them win.
    ops.push({
      pass: cls.pass,
      order: -f.area,
      run: () => fillPolygon(grid, f.rings, (x, y) => (terrain[idx(x, y)] = cls.terrain)),
    });
  }

  const bridgeAware = (t: TerrainId, bridge: boolean) => (x: number, y: number) => {
    const i = idx(x, y);
    if (terrain[i] === Terrain.WATER || terrain[i] === Terrain.BRIDGE) {
      if (bridge) terrain[i] = Terrain.BRIDGE;
      else if (t !== Terrain.WATER && t !== Terrain.RAIL) return; // no wading through rivers
      return;
    }
    terrain[i] = t;
  };

  /** Tiles within a few tiles of a main (primary/secondary/tertiary) road: shops line these. */
  const mainStreet = new Uint8Array(W * H);
  const MAIN_ROADS = new Set(['primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link', 'tertiary_link']);
  const SIDEWALK_OVER = new Set<number>([Terrain.GRASS, Terrain.MEADOW, Terrain.PARK, Terrain.FOREST, Terrain.SAND, Terrain.PATH]);
  const lineWays: Array<{ tags: Tags; pts: Pt[] }> = [];
  for (const way of osm.ways.values()) {
    const tags = way.tags;
    if (!tags) continue;
    const cls = classifyLine(tags);
    if (!cls) continue;
    const pts = simplify(wayPts(way.nodes), 0.2);
    if (pts.length < 2) continue;
    lineWays.push({ tags, pts });
    if (tags.highway && MAIN_ROADS.has(tags.highway)) strokePolyline(grid, pts, cls.width + 6, (x, y) => (mainStreet[idx(x, y)] = 1));
    const bridge = isBridge(tags);
    if (cls.sidewalks && !bridge) {
      ops.push({
        pass: cls.pass,
        order: -1000 - cls.width,
        run: () =>
          strokePolyline(grid, pts, cls.width + 2, (x, y) => {
            if (SIDEWALK_OVER.has(terrain[idx(x, y)])) terrain[idx(x, y)] = Terrain.SIDEWALK;
          }),
      });
    }
    ops.push({
      pass: cls.pass,
      order: cls.width,
      run: () =>
        strokePolyline(
          grid,
          pts,
          cls.width,
          cls.terrain === Terrain.WATER ? (x, y) => (terrain[idx(x, y)] = Terrain.WATER) : bridgeAware(cls.terrain, bridge),
        ),
    });
  }
  ops.sort((a, b) => a.pass - b.pass || a.order - b.order);
  for (const op of ops) op.run();

  // --------------------------------------------------------------- buildings
  const NO_BUILD = new Set<number>([Terrain.ROAD, Terrain.BRIDGE, Terrain.WATER, Terrain.RAIL]);
  interface Proto {
    f: AreaFeature;
    tags: Tags;
    names: string[];
    tiles: number[];
  }
  const protos: Proto[] = [];
  const m2 = region.metersPerTile * region.metersPerTile;
  // Sort for determinism: by id.
  buildingFeatures.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const f of buildingFeatures) {
    if (f.area * m2 < MIN_BUILDING_M2 && !isFunctionPoi(f.tags)) continue;
    const b = bounds(f.rings[0]);
    if (b.maxX < 0 || b.maxY < 0 || b.minX >= W || b.minY >= H) continue;
    const proto: Proto = { f, tags: { ...f.tags }, names: f.tags.name ? [f.tags.name] : [], tiles: [] };
    const n = protos.length + 1;
    fillPolygon(grid, f.rings, (x, y) => {
      const i = idx(x, y);
      if (bLayer[i] || NO_BUILD.has(terrain[i])) return;
      bLayer[i] = n;
      proto.tiles.push(i);
    });
    protos.push(proto);
  }
  // Square each footprint into a clean rectangle (min 3x3 where there is room).
  const rgrid = { width: W, height: H, owner: bLayer, blocked: (i: number) => NO_BUILD.has(terrain[i]) };
  for (let p = 0; p < protos.length; p++) {
    const proto = protos[p];
    const n = p + 1;
    if (!proto.tiles.length) {
      // Footprint smaller than a tile: seed it at its center.
      const c = bounds(proto.f.rings[0]);
      const x = Math.floor((c.minX + c.maxX) / 2);
      const y = Math.floor((c.minY + c.maxY) / 2);
      if (inMap(x, y) && !bLayer[idx(x, y)] && !NO_BUILD.has(terrain[idx(x, y)])) {
        bLayer[idx(x, y)] = n;
        proto.tiles.push(idx(x, y));
      }
    }
    const rect = rectifyBuilding(rgrid, n, proto.tiles, MIN_BUILDING_TILES);
    for (const i of proto.tiles) bLayer[i] = 0;
    for (const i of rect) bLayer[i] = n;
    proto.tiles = rect;
  }

  // POI nodes and function areas give buildings their purpose.
  const hasFunction = (t: Tags) => isFunctionPoi(t);
  const pois = [...osm.nodes.values()].filter((n) => isFunctionPoi(n.tags)).sort((a, b) => a.id - b.id);
  for (const node of pois) {
    const [fx, fy] = proj.toTile(node.lat, node.lon);
    const x = Math.floor(fx);
    const y = Math.floor(fy);
    if (!inMap(x, y)) continue;
    let target = bLayer[idx(x, y)];
    if (!target) {
      // Nearest building without a function within 3 tiles.
      let bestD = Infinity;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (!inMap(x + dx, y + dy)) continue;
          const b = bLayer[idx(x + dx, y + dy)];
          if (!b || hasFunction(protos[b - 1].tags)) continue;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            target = b;
          }
        }
      }
    }
    if (!target) continue;
    const proto = protos[target - 1];
    const tags = node.tags!;
    if (!hasFunction(proto.tags)) {
      for (const k of FUNCTION_TAG_KEYS) if (tags[k] && k !== 'building') proto.tags[k] = tags[k];
      if (tags.name && !proto.tags.name) proto.tags.name = tags.name;
    }
    if (tags.name) proto.names.push(tags.name);
  }
  for (const fa of functionAreas) {
    const seen = new Set<number>();
    fillPolygon(grid, fa.rings, (x, y) => {
      const b = bLayer[idx(x, y)];
      if (b) seen.add(b);
    });
    for (const b of seen) {
      const proto = protos[b - 1];
      if (hasFunction(proto.tags)) continue;
      for (const k of FUNCTION_TAG_KEYS) if (fa.tags[k] && k !== 'building') proto.tags[k] = fa.tags[k];
      if (fa.tags.name && !proto.tags.name && seen.size === 1) proto.tags.name = fa.tags.name;
    }
  }

  // Drop buildings that ended up with no tiles; renumber densely.
  const kept = protos.map((p, i) => ({ p, oldN: i + 1 })).filter(({ p }) => p.tiles.length > 0);
  const remap = new Uint16Array(protos.length + 1);
  kept.forEach(({ oldN }, i) => (remap[oldN] = i + 1));
  for (let i = 0; i < bLayer.length; i++) {
    if (bLayer[i]) {
      bLayer[i] = remap[bLayer[i]];
      terrain[i] = Terrain.BUILDING;
    }
  }

  // ------------------------------------------------------------------- trees
  const TREE_ON = new Set<number>([Terrain.GRASS, Terrain.PARK, Terrain.MEADOW, Terrain.FOREST]);
  // Trees are big sprites: the trunk tile blocks, the canopy covers ~2x3 tiles
  // above it. Keep trunks off streets, apart from each other, and out of the
  // two rows in front of buildings so canopies never hide a facade.
  const treeOk = (x: number, y: number) => {
    for (let dy = -2; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!inMap(x + dx, y + dy)) continue;
        const t = terrain[idx(x + dx, y + dy)];
        if (dy <= 1 && (isStreetLike(t) || t === Terrain.RAIL || t === Terrain.WATER || t === Terrain.FARM)) return false;
        if (t === Terrain.TREE) return false;
        if (bLayer[idx(x + dx, y + dy)]) return false;
      }
    for (let dy = 1; dy <= 3; dy++) {
      // Building facades just south of the canopy would be hidden.
      if (inMap(x, y + dy) && bLayer[idx(x, y + dy)]) return false;
    }
    return true;
  };
  for (const node of [...osm.nodes.values()].sort((a, b) => a.id - b.id)) {
    if (node.tags?.natural !== 'tree') continue;
    const [fx, fy] = proj.toTile(node.lat, node.lon);
    const x = Math.floor(fx);
    const y = Math.floor(fy);
    if (inMap(x, y) && TREE_ON.has(terrain[idx(x, y)]) && !bLayer[idx(x, y)] && treeOk(x, y)) terrain[idx(x, y)] = Terrain.TREE;
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = terrain[idx(x, y)];
      if (bLayer[idx(x, y)]) continue;
      const chance = t === Terrain.FOREST ? 0.22 : t === Terrain.PARK ? 0.025 : t === Terrain.GRASS ? 0.009 : t === Terrain.MEADOW ? 0.003 : 0;
      if (chance && tileHash(x, y, 7) < chance && treeOk(x, y)) terrain[idx(x, y)] = Terrain.TREE;
    }
  }

  // --------------------------------------------------------------- farm plot
  const areas: MapArea[] = [];
  const farmSource =
    (region.farmAreaName &&
      areaFeatures
        .filter((f) => f.tags.name?.includes(region.farmAreaName!))
        .sort((a, b) => b.area - a.area)[0]) ||
    areaFeatures.filter((f) => classifyArea(f.tags)?.terrain === Terrain.MEADOW).sort((a, b) => b.area - a.area)[0];
  if (farmSource) {
    const plot = placeFarmPlot(grid, terrain, farmSource.rings, region.farmPlot.width, region.farmPlot.height);
    if (plot) {
      for (let y = plot.y; y < plot.y + plot.h; y++)
        for (let x = plot.x; x < plot.x + plot.w; x++) {
          const i = idx(x, y);
          if (FARMABLE.has(terrain[i])) terrain[i] = Terrain.FARM;
        }
      areas.push({ kind: 'farm', name: farmSource.tags.name, bounds: plot });
    } else warn(`No room for the farm plot in ${farmSource.tags.name ?? farmSource.id}`);
  } else warn('No farm area found');

  // ------------------------------------------------------------------- areas
  for (const f of [...areaFeatures].sort((a, b) => b.area - a.area)) {
    const kind = resolveAreaKind(f.tags);
    if (!kind || f.area < 20) continue;
    const b = clipRect(bounds(f.rings.flat()), W, H);
    if (!b) continue;
    areas.push({ kind, ...(f.tags.name ? { name: f.tags.name } : {}), bounds: b });
  }

  // ------------------------------------------------------------- buildings out
  const buildings: MapBuilding[] = kept.map(({ p }, i) => {
    const areaM2 = p.f.area * m2;
    const tbr = tileBounds(p.tiles, W)!;
    let nearMainStreet = false;
    for (let y = tbr.y - 1; y <= tbr.y + tbr.h && !nearMainStreet; y++)
      for (let x = tbr.x - 1; x <= tbr.x + tbr.w; x++)
        if (inMap(x, y) && mainStreet[idx(x, y)]) {
          nearMainStreet = true;
          break;
        }
    const role = resolveBuildingRole(p.tags, areaM2, { nearMainStreet });
    const def = getBuildingRole(role);
    const tags: Record<string, string> = {};
    for (const k of FUNCTION_TAG_KEYS) if (p.tags[k]) tags[k] = p.tags[k];
    if (p.tags.name) tags.name = p.tags.name;
    const tb = tileBounds(p.tiles, W)!;
    const door = placeDoor(p.tiles, i + 1, bLayer, terrain, W, H);
    return {
      index: i,
      osmId: p.f.id,
      ...(def.showRealName && p.tags.name ? { name: p.tags.name } : {}),
      role,
      tags,
      bounds: tb,
      door: door ? { x: door.x, y: door.y } : null,
      doorSide: door ? door.side : null,
    };
  });

  // --------------------------------------------------------------- farmhouse
  // The player's house sits just north of the farm plot with its door facing
  // the field, leaving a yard row and the fence row between them.
  let farmhouse: number | undefined;
  const plot = areas.find((a) => a.kind === 'farm')?.bounds;
  if (plot) {
    const fw = 6;
    const fh = 4;
    const ok = (hx: number, hy: number) => {
      for (let y = hy; y < hy + fh + 2; y++)
        for (let x = hx - 1; x <= hx + fw; x++) {
          if (!inMap(x, y)) return false;
          const i = idx(x, y);
          if (bLayer[i] || !FARMABLE.has(terrain[i])) return false;
        }
      return true;
    };
    const hy = plot.y - fh - 2;
    const mid = plot.x + Math.floor((plot.w - fw) / 2);
    let hx: number | null = null;
    for (let d = 0; d <= plot.w && hx === null; d++)
      for (const c of [mid - d, mid + d]) if (c >= plot.x && c + fw <= plot.x + plot.w && ok(c, hy)) {
        hx = c;
        break;
      }
    if (hx !== null) {
      const index = buildings.length;
      for (let y = hy; y < hy + fh; y++)
        for (let x = hx; x < hx + fw; x++) {
          terrain[idx(x, y)] = Terrain.BUILDING;
          bLayer[idx(x, y)] = index + 1;
        }
      // Clear trees from the yard.
      for (let y = hy + fh; y < hy + fh + 2; y++)
        for (let x = hx - 1; x <= hx + fw; x++) if (terrain[idx(x, y)] === Terrain.TREE) terrain[idx(x, y)] = Terrain.GRASS;
      buildings.push({
        index,
        osmId: 'generated/farmhouse',
        role: 'farmhouse',
        tags: {},
        bounds: { x: hx, y: hy, w: fw, h: fh },
        door: { x: hx + 2, y: hy + fh - 1 },
        doorSide: 's',
      });
      farmhouse = index;
    } else warn('No room for the farmhouse north of the farm plot');
  }

  // ------------------------------------------------------------------ labels
  const labels: MapLabel[] = [];
  const streets: MapStreet[] = [];
  const tooClose = (text: string, x: number, y: number, minD: number) =>
    labels.some((l) => l.text === text && Math.hypot(l.x - x, l.y - y) < minD);
  const placeAlong = (text: string, kind: MapLabel['kind'], pts: Pt[], spacing: number) => {
    const len = polylineLength(pts);
    if (len < 10) return;
    const count = Math.max(1, Math.floor(len / spacing));
    for (let k = 0; k < count; k++) {
      const [x, y] = pointAlong(pts, ((k + 0.5) * len) / count);
      if (x < 2 || y < 2 || x > W - 2 || y > H - 2) continue;
      if (tooClose(text, x, y, spacing * 0.7)) continue;
      labels.push({ text, x: round1(x), y: round1(y), kind });
    }
  };
  const sortedLines = [...lineWays].sort((a, b) => polylineLength(b.pts) - polylineLength(a.pts));
  for (const { tags, pts } of sortedLines) {
    const name = tags.name;
    if (!name) continue;
    if (tags.highway) {
      placeAlong(name, 'street', pts, STREET_LABEL_SPACING);
      streets.push({ name, highway: tags.highway, points: simplify(pts, 0.5).flatMap(([x, y]) => [round1(x), round1(y)]) });
    } else if (tags.waterway) placeAlong(name, 'water', pts, WATER_LABEL_SPACING);
  }
  for (const f of areaFeatures) {
    const name = f.tags.name;
    const kind = resolveAreaKind(f.tags);
    if (!name || kind !== 'park' || f.area < 40) continue;
    const b = clipRect(bounds(f.rings.flat()), W, H);
    if (!b) continue;
    const x = b.x + b.w / 2;
    const y = b.y + b.h / 2;
    if (!tooClose(name, x, y, 30)) labels.push({ text: name, x: round1(x), y: round1(y), kind: 'park' });
  }
  for (const b of buildings) {
    if (!b.name) continue;
    labels.push({ text: b.name, x: round1(b.bounds.x + b.bounds.w / 2), y: b.bounds.y, kind: 'landmark' });
  }

  // ------------------------------------------------------------------- spawn
  const [sx, sy] = proj.toTile(region.spawn.lat, region.spawn.lon);
  const spawn = findSpawn(terrain, W, H, Math.floor(sx), Math.floor(sy));

  return {
    formatVersion: MAP_FORMAT_VERSION,
    region: region.id,
    regionName: region.name,
    width: W,
    height: H,
    metersPerTile: region.metersPerTile,
    bbox: region.bbox,
    terrain: rleEncode(terrain),
    buildingLayer: rleEncode(bLayer),
    buildings,
    areas,
    labels,
    streets,
    spawn,
    ...(farmhouse !== undefined ? { farmhouse } : {}),
    attribution: '© OpenStreetMap contributors',
    source: { generator: opts.generator ?? 'unknown', ...(opts.fetchedAt ? { fetchedAt: opts.fetchedAt } : {}) },
  };
}

const FARMABLE = new Set<number>([Terrain.GRASS, Terrain.MEADOW, Terrain.PARK, Terrain.TREE, Terrain.FOREST]);

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function clipRect(b: { minX: number; minY: number; maxX: number; maxY: number }, W: number, H: number): TileRect | null {
  const x0 = Math.max(0, Math.floor(b.minX));
  const y0 = Math.max(0, Math.floor(b.minY));
  const x1 = Math.min(W, Math.ceil(b.maxX));
  const y1 = Math.min(H, Math.ceil(b.maxY));
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function tileBounds(tiles: number[], W: number): TileRect | null {
  if (!tiles.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const i of tiles) {
    const x = i % W;
    const y = (i - x) / W;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * Pick the door tile: an edge tile of the building next to walkable ground,
 * preferring street-facing and south-facing sides, near the middle of the side.
 */
export function placeDoor(
  tiles: number[],
  n: number,
  bLayer: Uint16Array,
  terrain: Uint8Array,
  W: number,
  H: number,
): { x: number; y: number; side: 'n' | 's' | 'e' | 'w' } | null {
  const tb = tileBounds(tiles, W);
  if (!tb) return null;
  const cx = tb.x + (tb.w - 1) / 2;
  const cy = tb.y + (tb.h - 1) / 2;
  const sides = [
    { side: 's' as const, dx: 0, dy: 1, bonus: 12 },
    { side: 'e' as const, dx: 1, dy: 0, bonus: 1 },
    { side: 'w' as const, dx: -1, dy: 0, bonus: 1 },
    { side: 'n' as const, dx: 0, dy: -1, bonus: 0 },
  ];
  let best: { x: number; y: number; side: 'n' | 's' | 'e' | 'w' } | null = null;
  let bestScore = -Infinity;
  for (const i of tiles) {
    const x = i % W;
    const y = (i - x) / W;
    for (const s of sides) {
      const nx = x + s.dx;
      const ny = y + s.dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (bLayer[ni] === n) continue;
      const t = terrain[ni];
      if (!isWalkable(t)) continue;
      // Two clear tiles in front of the door is better than one.
      const fx = nx + s.dx;
      const fy = ny + s.dy;
      const clearAhead = fx >= 0 && fy >= 0 && fx < W && fy < H && isWalkable(terrain[fy * W + fx]) ? 2 : 0;
      const centered = s.dx === 0 ? -Math.abs(x - cx) * 0.3 : -Math.abs(y - cy) * 0.3;
      const score = (isStreetLike(t) ? 6 : 0) + s.bonus + clearAhead + centered;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y, side: s.side };
      }
    }
  }
  return best;
}

/** Choose the farm plot rectangle with the most farmable tiles inside the area. */
function placeFarmPlot(grid: Grid, terrain: Uint8Array, rings: Pt[][], pw: number, ph: number): TileRect | null {
  const { width: W, height: H } = grid;
  const inside = new Uint8Array(W * H);
  fillPolygon(grid, rings, (x, y) => {
    if (FARMABLE.has(terrain[y * W + x])) inside[y * W + x] = 1;
  });
  // Summed-area table for O(1) rectangle sums.
  const S = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += inside[y * W + x];
      S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + row;
    }
  }
  const sum = (x: number, y: number) =>
    S[(y + ph) * (W + 1) + x + pw] - S[y * (W + 1) + x + pw] - S[(y + ph) * (W + 1) + x] + S[y * (W + 1) + x];
  const b = bounds(rings.flat());
  let best: TileRect | null = null;
  let bestScore = -1;
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  for (let y = Math.max(0, Math.floor(b.minY)); y + ph <= Math.min(H, Math.ceil(b.maxY)); y++) {
    for (let x = Math.max(0, Math.floor(b.minX)); x + pw <= Math.min(W, Math.ceil(b.maxX)); x++) {
      const score = sum(x, y) - Math.hypot(x + pw / 2 - cx, y + ph / 2 - cy) * 0.01;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y, w: pw, h: ph };
      }
    }
  }
  return best && bestScore > pw * ph * 0.6 ? best : null;
}

/** Nearest walkable tile to the target that sits in the largest walkable region. */
export function findSpawn(terrain: Uint8Array, W: number, H: number, tx: number, ty: number): { x: number; y: number } {
  const comp = new Int32Array(W * H).fill(-1);
  const sizes: number[] = [];
  const queue = new Int32Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (comp[s] !== -1 || !isWalkable(terrain[s])) continue;
    const c = sizes.length;
    let head = 0;
    let tail = 0;
    queue[tail++] = s;
    comp[s] = c;
    while (head < tail) {
      const i = queue[head++];
      const x = i % W;
      const y = (i - x) / W;
      const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
      for (const j of nb) {
        if (j < 0 || comp[j] !== -1 || !isWalkable(terrain[j])) continue;
        comp[j] = c;
        queue[tail++] = j;
      }
    }
    sizes.push(tail);
  }
  let main = 0;
  for (let c = 1; c < sizes.length; c++) if (sizes[c] > sizes[main]) main = c;
  let best = { x: Math.floor(W / 2), y: Math.floor(H / 2) };
  let bestD = Infinity;
  for (let i = 0; i < W * H; i++) {
    if (comp[i] !== main) continue;
    const x = i % W;
    const y = (i - x) / W;
    // Prefer standing on a street near the target.
    const d = Math.hypot(x - tx, y - ty) - (isStreetLike(terrain[i]) ? 1.5 : 0);
    if (d < bestD) {
      bestD = d;
      best = { x, y };
    }
  }
  return best;
}
