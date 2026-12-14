/** Procedural terrain tileset. Layout: see tilesetLayout.ts. */
import { Terrain } from '../world/terrain.ts';
import { makeCanvas, rand, rect, px } from './draw.ts';
import { P, ROOF_COLORS, ROOF_KEYS, WALL_STYLES } from './palette.ts';
import {
  doorFrame,
  GROUND_VARIANTS,
  groundFrame,
  roofFrame,
  TILE,
  TILESET_COLS,
  TILESET_ROWS,
  treeFrame,
  TREE_VARIANTS,
  wallFrame,
} from './tilesetLayout.ts';

type Ctx = CanvasRenderingContext2D;

function speckle(ctx: Ctx, ox: number, oy: number, seed: number, n: number, colors: string[], w = 1, h = 1) {
  const r = rand(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * (TILE - w + 1));
    const y = Math.floor(r() * (TILE - h + 1));
    rect(ctx, ox + x, oy + y, w, h, colors[Math.floor(r() * colors.length)]);
  }
}

function grassBlades(ctx: Ctx, ox: number, oy: number, seed: number, n: number, dark: string, light: string) {
  const r = rand(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * 15);
    const y = Math.floor(r() * 14) + 1;
    px(ctx, ox + x, oy + y, dark);
    px(ctx, ox + x, oy + y - 1, r() < 0.5 ? dark : light);
  }
}

function drawGround(ctx: Ctx, t: number, v: number, ox: number, oy: number) {
  const seed = t * 97 + v * 13 + 1;
  switch (t) {
    case Terrain.GRASS:
    case Terrain.TREE:
    case Terrain.BUILDING:
      rect(ctx, ox, oy, TILE, TILE, P.grass);
      grassBlades(ctx, ox, oy, seed, 7, P.grassDark, P.grassLight);
      if (v === 3) {
        px(ctx, ox + 4, oy + 5, P.flowerA);
        px(ctx, ox + 11, oy + 10, P.flowerB);
      }
      break;
    case Terrain.MEADOW:
      rect(ctx, ox, oy, TILE, TILE, P.meadow);
      grassBlades(ctx, ox, oy, seed, 10, P.meadowDark, P.meadowLight);
      if (v === 2) px(ctx, ox + 7, oy + 8, P.flowerA);
      break;
    case Terrain.PARK:
      rect(ctx, ox, oy, TILE, TILE, P.park);
      rect(ctx, ox, oy + 8, TILE, 8, P.parkStripe);
      grassBlades(ctx, ox, oy, seed, 4, P.grass, P.grassLight);
      if (v === 3) px(ctx, ox + 9, oy + 4, P.flowerB);
      break;
    case Terrain.FOREST:
      rect(ctx, ox, oy, TILE, TILE, P.forest);
      speckle(ctx, ox, oy, seed, 6, [P.forestDark, P.leafLitter], 2, 1);
      grassBlades(ctx, ox, oy, seed + 5, 3, P.forestDark, P.grassDark);
      break;
    case Terrain.WATER:
      rect(ctx, ox, oy, TILE, TILE, P.water);
      speckle(ctx, ox, oy, seed, 3, [P.waterLight, P.waterDark], 3, 1);
      break;
    case Terrain.ROAD:
      rect(ctx, ox, oy, TILE, TILE, P.road);
      speckle(ctx, ox, oy, seed, 8, [P.roadDark, P.roadLight]);
      if (v === 3) {
        px(ctx, ox + 5, oy + 6, P.roadDark);
        px(ctx, ox + 6, oy + 7, P.roadDark);
        px(ctx, ox + 6, oy + 8, P.roadDark);
      }
      break;
    case Terrain.SIDEWALK:
      rect(ctx, ox, oy, TILE, TILE, P.sidewalk);
      rect(ctx, ox, oy, TILE, 1, P.sidewalkJoint);
      rect(ctx, ox, oy, 1, TILE, P.sidewalkJoint);
      rect(ctx, ox, oy + 8, TILE, 1, P.sidewalkJoint);
      rect(ctx, ox + 8, oy + (v % 2 ? 0 : 8), 1, 8, P.sidewalkJoint);
      break;
    case Terrain.PATH:
      rect(ctx, ox, oy, TILE, TILE, P.path);
      speckle(ctx, ox, oy, seed, 6, [P.pathDark, P.pebble]);
      break;
    case Terrain.PAVEMENT:
      rect(ctx, ox, oy, TILE, TILE, P.pavement);
      speckle(ctx, ox, oy, seed, 6, [P.pavementDark]);
      if (v === 0) rect(ctx, ox, oy, 1, TILE, P.sidewalk);
      break;
    case Terrain.BRIDGE:
      rect(ctx, ox, oy, TILE, TILE, P.plank);
      for (let y = 3; y < TILE; y += 4) rect(ctx, ox, oy + y, TILE, 1, P.plankDark);
      px(ctx, ox + 3 + v * 3, oy + 1, P.plankDark);
      break;
    case Terrain.RAIL:
      rect(ctx, ox, oy, TILE, TILE, P.ballast);
      speckle(ctx, ox, oy, seed, 8, [P.pavementDark, P.sandDark]);
      for (let y = 1; y < TILE; y += 5) rect(ctx, ox + 1, oy + y, 14, 2, P.tie);
      rect(ctx, ox + 4, oy, 1, TILE, P.rail);
      rect(ctx, ox + 11, oy, 1, TILE, P.rail);
      break;
    case Terrain.FARM:
      rect(ctx, ox, oy, TILE, TILE, P.soil);
      for (let y = 2; y < TILE; y += 4) {
        rect(ctx, ox, oy + y, TILE, 1, P.soilDark);
        rect(ctx, ox, oy + y + 1, TILE, 1, P.soilLight);
      }
      speckle(ctx, ox, oy, seed, 3, [P.soilDark]);
      break;
    case Terrain.SAND:
      rect(ctx, ox, oy, TILE, TILE, P.sand);
      speckle(ctx, ox, oy, seed, 7, [P.sandDark]);
      break;
    default:
      rect(ctx, ox, oy, TILE, TILE, '#ff00ff');
  }
}

function drawRoof(ctx: Ctx, colors: readonly string[], ridge: boolean, ox: number, oy: number) {
  const [base, dark, light] = colors;
  rect(ctx, ox, oy, TILE, TILE, base);
  for (let y = 3; y < TILE; y += 4) {
    rect(ctx, ox, oy + y, TILE, 1, dark);
    const off = (y >> 2) % 2 ? 2 : 6;
    for (let x = off; x < TILE; x += 8) px(ctx, ox + x, oy + y - 1, dark);
  }
  if (ridge) {
    rect(ctx, ox, oy, TILE, 3, light);
    rect(ctx, ox, oy + 3, TILE, 1, dark);
  }
}

function drawWall(ctx: Ctx, color: string, ox: number, oy: number, variant: number, door: boolean) {
  rect(ctx, ox, oy, TILE, TILE, color);
  rect(ctx, ox, oy, TILE, 2, 'rgba(0,0,0,0.25)'); // eave shadow
  rect(ctx, ox, oy + 15, TILE, 1, 'rgba(0,0,0,0.3)');
  if (color === P.wallBrick) {
    for (let y = 4; y < 15; y += 3) rect(ctx, ox, oy + y, TILE, 1, 'rgba(0,0,0,0.12)');
  }
  if (color === P.wallWood) {
    for (let x = 3; x < TILE; x += 4) rect(ctx, ox + x, oy + 2, 1, 13, 'rgba(0,0,0,0.12)');
  }
  if (door) {
    rect(ctx, ox + 4, oy + 4, 8, 12, P.frame);
    rect(ctx, ox + 5, oy + 5, 6, 11, P.door);
    rect(ctx, ox + 5, oy + 5, 6, 1, P.doorDark);
    rect(ctx, ox + 7, oy + 7, 2, 3, P.window);
    px(ctx, ox + 9, oy + 11, P.knob);
    return;
  }
  if (variant === 0) {
    rect(ctx, ox + 4, oy + 5, 8, 7, P.frame);
    rect(ctx, ox + 5, oy + 6, 6, 5, P.window);
    rect(ctx, ox + 5, oy + 6, 2, 2, P.windowLight);
    rect(ctx, ox + 8, oy + 6, 1, 5, P.frame);
  } else {
    for (const wx of [2, 9]) {
      rect(ctx, ox + wx, oy + 5, 5, 6, P.frame);
      rect(ctx, ox + wx + 1, oy + 6, 3, 4, P.window);
      px(ctx, ox + wx + 1, oy + 6, P.windowLight);
    }
  }
}

function drawTree(ctx: Ctx, v: number, ox: number, oy: number) {
  // Soft ground shadow.
  ctx.fillStyle = P.shadow;
  ctx.beginPath();
  ctx.ellipse(ox + 8, oy + 14, 6, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  rect(ctx, ox + 7, oy + 10, 2, 4, P.trunk);
  const alt = v === 1;
  const base = alt ? P.canopyAlt : P.canopy;
  const dark = alt ? P.canopyAltDark : P.canopyDark;
  const small = v === 3;
  const rows = small
    ? ['....xxxxx...', '..xxxxxxxx..', '.xxxxxxxxxx.', '.xxxxxxxxxx.', '..xxxxxxxx..', '....xxxx....']
    : ['....xxxxxx....', '..xxxxxxxxxx..', '.xxxxxxxxxxxx.', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx', 'xxxxxxxxxxxxxx', '.xxxxxxxxxxxx.', '.xxxxxxxxxxxx.', '..xxxxxxxxxx..', '....xxxxxx....'];
  const w = rows[0].length;
  const x0 = ox + Math.floor((TILE - w) / 2);
  const y0 = oy + (small ? 5 : 1);
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      if (row[rx] !== 'x') continue;
      const shade = ry >= rows.length - 3 || rx >= row.length - 2 ? dark : ry <= 2 && rx <= row.length / 2 ? P.canopyLight : base;
      px(ctx, x0 + rx, y0 + ry, shade);
    }
  });
  if (v === 2) {
    for (const [fx, fy] of [[4, 4], [9, 3], [6, 7], [11, 6]]) px(ctx, ox + fx, oy + fy, P.fruit);
  }
}

export function generateTileset(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(TILESET_COLS * TILE, TILESET_ROWS * TILE);
  const at = (frame: number) => [(frame % TILESET_COLS) * TILE, Math.floor(frame / TILESET_COLS) * TILE] as const;
  for (let t = 0; t < 16; t++) {
    for (let v = 0; v < GROUND_VARIANTS; v++) {
      const [ox, oy] = at(groundFrame(t, v));
      drawGround(ctx, t, v, ox, oy);
    }
  }
  for (const key of ROOF_KEYS) {
    for (const ridge of [false, true]) {
      const [ox, oy] = at(roofFrame(key, ridge));
      drawRoof(ctx, ROOF_COLORS[key], ridge, ox, oy);
    }
  }
  WALL_STYLES.forEach((color, s) => {
    for (let v = 0; v < 2; v++) {
      const [ox, oy] = at(wallFrame(s, v));
      drawWall(ctx, color, ox, oy, v, false);
    }
    const [dx, dy] = at(doorFrame(s));
    drawWall(ctx, color, dx, dy, 0, true);
  });
  for (let v = 0; v < TREE_VARIANTS; v++) {
    const [ox, oy] = at(treeFrame(v));
    drawTree(ctx, v, ox, oy);
  }
  return canvas;
}

/** Seamless 32x32 water texture for the animated water layer. */
export function generateWater(): HTMLCanvasElement {
  const size = 32;
  const { canvas, ctx } = makeCanvas(size, size);
  rect(ctx, 0, 0, size, size, P.water);
  const r = rand(42);
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(r() * size);
    const y = Math.floor(r() * size);
    const len = 2 + Math.floor(r() * 4);
    for (let k = 0; k < len; k++) px(ctx, (x + k) % size, y, i % 3 === 0 ? P.waterLight : P.waterDark);
  }
  return canvas;
}
