/**
 * Ground art: seamless 16x16 material textures, and an autotile atlas that
 * gives every material soft, rounded edges against the grass beneath it.
 *
 * Autotiling works on quarter tiles (8x8). Each quarter looks at its two side
 * neighbors and the diagonal and picks one of five shapes:
 *   full, edgeX (open sideways), edgeY (open up/down), outer corner, inner corner.
 * Atlas layout per material: 4 variant rows of 8px; columns = shape * 4 + quarter.
 */
import { Terrain, type TerrainId } from '../world/terrain.ts';
import { makeCanvas, px, rand, rect } from './draw.ts';
import { P } from './palette.ts';

export const MATERIALS = [
  'grass',
  'meadow',
  'forest',
  'dirt',
  'cobble',
  'brick',
  'flag',
  'sand',
  'soil',
  'plank',
  'rail',
  'waterMask',
  'waterRim',
] as const;
export type Material = (typeof MATERIALS)[number];
export const GROUND_VARIANTS = 4;
export const SHAPES = ['full', 'edgeX', 'edgeY', 'outer', 'inner'] as const;
export type Shape = (typeof SHAPES)[number];

/** Which material each terrain draws on top of the grass base (null = grass only). */
export const TERRAIN_MATERIAL: Record<TerrainId, Material | null> = {
  [Terrain.GRASS]: null,
  [Terrain.MEADOW]: 'meadow',
  [Terrain.PARK]: null,
  [Terrain.FOREST]: 'forest',
  [Terrain.TREE]: null,
  [Terrain.WATER]: 'waterMask',
  [Terrain.ROAD]: 'cobble',
  [Terrain.SIDEWALK]: 'brick',
  [Terrain.PATH]: 'dirt',
  [Terrain.PAVEMENT]: 'flag',
  [Terrain.BRIDGE]: 'plank',
  [Terrain.RAIL]: 'rail',
  [Terrain.BUILDING]: null,
  // Untilled farmland is grass; tilled plots are drawn on top from the farm state.
  [Terrain.FARM]: null,
  [Terrain.SAND]: 'sand',
};

type Ctx = CanvasRenderingContext2D;

// ------------------------------------------------------------------ textures

function tuft(ctx: Ctx, x: number, y: number) {
  px(ctx, x, y, P.grassDarker);
  px(ctx, x - 1, y - 1, P.grassDark);
  px(ctx, x + 1, y - 1, P.grassDark);
  px(ctx, x, y - 1, P.grassDarker);
  px(ctx, x - 1, y - 2, P.grassLight);
}

function flower(ctx: Ctx, x: number, y: number, petal: string) {
  px(ctx, x, y - 1, petal);
  px(ctx, x - 1, y, petal);
  px(ctx, x + 1, y, petal);
  px(ctx, x, y + 1, petal);
  px(ctx, x, y, P.flowerCenter);
}

function grassTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(100 + v);
  rect(ctx, ox, oy, 16, 16, P.grass);
  for (let i = 0; i < 7; i++) px(ctx, ox + Math.floor(r() * 16), oy + Math.floor(r() * 16), i % 3 ? P.grassDark : P.grassLight);
  const spots: Array<[number, number]> = [[4, 6], [11, 12], [12, 4], [5, 13], [8, 9]];
  const tufts = [1, 3, 1, 2][v];
  for (let i = 0; i < tufts; i++) tuft(ctx, ox + spots[(i + v) % 5][0], oy + spots[(i + v) % 5][1]);
  if (v === 2) {
    flower(ctx, ox + 4, oy + 4, P.flowerWhite);
    flower(ctx, ox + 11, oy + 9, P.flowerYellow);
    flower(ctx, ox + 6, oy + 12, P.flowerWhite);
  }
  if (v === 3) {
    rect(ctx, ox + 9, oy + 11, 2, 1, P.stoneLight);
    rect(ctx, ox + 9, oy + 12, 2, 1, P.stoneDark);
    flower(ctx, ox + 4, oy + 5, P.flowerPink);
  }
}

function meadowTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(200 + v);
  rect(ctx, ox, oy, 16, 16, P.meadow);
  for (let i = 0; i < 9; i++) {
    const x = 1 + Math.floor(r() * 14);
    const y = 3 + Math.floor(r() * 12);
    px(ctx, x + ox, y + oy, P.meadowDark);
    px(ctx, x + ox, y + oy - 1, P.meadowDark);
    px(ctx, x + ox + (r() < 0.5 ? -1 : 1), y + oy - 2, P.meadowTip);
  }
  if (v === 2) flower(ctx, ox + 8, oy + 7, P.flowerBlue);
}

function forestTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(300 + v);
  rect(ctx, ox, oy, 16, 16, P.forest);
  for (let i = 0; i < 7; i++) {
    const x = Math.floor(r() * 15);
    const y = Math.floor(r() * 16);
    rect(ctx, ox + x, oy + y, 2, 1, i % 2 ? P.leafLitter : P.forestDark);
  }
  tuft(ctx, ox + 5 + v, oy + 10);
}

function dirtTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(400 + v);
  rect(ctx, ox, oy, 16, 16, P.dirt);
  for (let i = 0; i < 9; i++) px(ctx, ox + Math.floor(r() * 16), oy + Math.floor(r() * 16), i % 3 ? P.dirtDark : P.dirtLight);
  for (let i = 0; i < 2 + (v % 2); i++) {
    const x = 1 + Math.floor(r() * 13);
    const y = 1 + Math.floor(r() * 13);
    rect(ctx, ox + x, oy + y, 2, 1, P.pebble);
    rect(ctx, ox + x, oy + y + 1, 2, 1, P.dirtDarker);
  }
}

function cobbleTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(500 + v);
  rect(ctx, ox, oy, 16, 16, P.mortar);
  const rows = [[5, 6, 5], [6, 5, 5], [5, 5, 6], [4, 6, 6]];
  for (let row = 0; row < 4; row++) {
    const widths = rows[(row + v) % 4];
    let x = (row % 2) * 3;
    for (let k = 0; k < widths.length; k++) {
      const w = widths[k];
      const base = [P.cobble, P.cobbleDark, P.cobbleLight][Math.floor(r() * 3) % 3];
      for (let sx = 0; sx < w - 1; sx++) {
        const cx = (x + sx) % 16;
        for (let sy = 0; sy < 3; sy++) {
          const c = sy === 0 ? P.cobbleLight : sy === 2 || sx === w - 2 ? P.cobbleDark : base;
          px(ctx, ox + cx, oy + row * 4 + sy, c);
        }
      }
      x += w;
    }
  }
}

function brickTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(600 + v);
  rect(ctx, ox, oy, 16, 16, P.brickMortar);
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 4 : 0;
    for (let b = -1; b < 2; b++) {
      const x0 = b * 8 + off;
      const base = [P.brick, P.brick, P.brickDark, P.brickLight][Math.floor(r() * 4)];
      for (let sx = 0; sx < 7; sx++) {
        const cx = x0 + sx;
        if (cx < 0 || cx > 15) continue;
        for (let sy = 0; sy < 3; sy++) px(ctx, ox + cx, oy + row * 4 + sy, sy === 0 ? P.brickLight : base);
      }
    }
  }
}

function flagTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(700 + v);
  rect(ctx, ox, oy, 16, 16, P.flagJoint);
  for (let sy = 0; sy < 2; sy++)
    for (let sx = 0; sx < 2; sx++) {
      const c = [P.flag, P.flagDark, P.flagLight][Math.floor(r() * 3)];
      rect(ctx, ox + sx * 8, oy + sy * 8, 7, 7, c);
      rect(ctx, ox + sx * 8, oy + sy * 8, 7, 1, P.flagLight);
    }
  if (v === 3) px(ctx, ox + 3, oy + 11, P.flagJoint);
}

function sandTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(800 + v);
  rect(ctx, ox, oy, 16, 16, P.sand);
  for (let i = 0; i < 10; i++) px(ctx, ox + Math.floor(r() * 16), oy + Math.floor(r() * 16), i % 2 ? P.sandDark : P.sandLight);
}

function soilTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(900 + v);
  rect(ctx, ox, oy, 16, 16, P.soil);
  for (let i = 0; i < 10; i++) px(ctx, ox + Math.floor(r() * 16), oy + Math.floor(r() * 16), i % 3 ? P.soilDark : P.soilLight);
  for (let i = 0; i < 2; i++) {
    const x = 1 + Math.floor(r() * 12);
    const y = 1 + Math.floor(r() * 13);
    rect(ctx, ox + x, oy + y, 3, 1, P.soilLight);
    rect(ctx, ox + x, oy + y + 1, 3, 1, P.soilDarker);
  }
}

function plankTex(ctx: Ctx, ox: number, oy: number, v: number) {
  rect(ctx, ox, oy, 16, 16, P.plank);
  for (let y = 0; y < 16; y += 4) {
    rect(ctx, ox, oy + y, 16, 1, P.plankLight);
    rect(ctx, ox, oy + y + 3, 16, 1, P.plankDark);
    px(ctx, ox + ((y + v * 5) % 14) + 1, oy + y + 1, P.plankDark);
  }
}

function railTex(ctx: Ctx, ox: number, oy: number, v: number) {
  const r = rand(1000 + v);
  rect(ctx, ox, oy, 16, 16, P.ballast);
  for (let i = 0; i < 12; i++) px(ctx, ox + Math.floor(r() * 16), oy + Math.floor(r() * 16), i % 2 ? P.ballastDark : P.stoneLight);
  for (let y = 1; y < 16; y += 5) {
    rect(ctx, ox + 1, oy + y, 14, 3, P.tie);
    rect(ctx, ox + 1, oy + y, 14, 1, P.woodDark);
  }
  for (const x of [4, 11]) {
    rect(ctx, ox + x, oy, 1, 16, P.rail);
    rect(ctx, ox + x + 1, oy, 1, 16, P.ironLight);
  }
}

function solidTex(color: string) {
  return (ctx: Ctx, ox: number, oy: number) => rect(ctx, ox, oy, 16, 16, color);
}

const TEXTURES: Record<Material, (ctx: Ctx, ox: number, oy: number, v: number) => void> = {
  grass: grassTex,
  meadow: meadowTex,
  forest: forestTex,
  dirt: dirtTex,
  cobble: cobbleTex,
  brick: brickTex,
  flag: flagTex,
  sand: sandTex,
  soil: soilTex,
  plank: plankTex,
  rail: railTex,
  waterMask: solidTex('#ffffff'),
  // The rim has no fill of its own: only foam, bank shadow and mud edges.
  waterRim: () => {},
};

/** Full-tile textures: one row per material, GROUND_VARIANTS columns. */
export function generateGroundTextures(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(16 * GROUND_VARIANTS, 16 * MATERIALS.length);
  MATERIALS.forEach((m, row) => {
    for (let v = 0; v < GROUND_VARIANTS; v++) TEXTURES[m](ctx, v * 16, row * 16, v);
  });
  return canvas;
}

// ------------------------------------------------------------------ autotile

interface EdgeStyle {
  radius: number;
  inset: number;
  wobble: number;
  /** Fuzzy edge: skip checkerboard pixels within this distance of the edge. */
  dither?: number;
  /** Colors by distance inside the edge: [maxDistance, color]. */
  rim?: Array<[number, string]>;
  /** Colors by distance outside the edge (e < 0): [minDistance, color]. */
  outside?: Array<[number, string]>;
  /** Draw only the rim/outside bands, not the texture. */
  rimOnly?: boolean;
}

const EDGES: Record<Material, EdgeStyle> = {
  grass: { radius: 0, inset: 0, wobble: 0 },
  meadow: { radius: 5, inset: 0, wobble: 1, dither: 1.6 },
  forest: { radius: 6, inset: 0, wobble: 1, dither: 2 },
  dirt: { radius: 5, inset: 0, wobble: 1, rim: [[1, P.dirtDarker], [2, P.dirtDark]] },
  cobble: { radius: 4, inset: 0, wobble: 0, rim: [[1, P.curbDark], [3, P.curb]] },
  brick: { radius: 3, inset: 0, wobble: 0, rim: [[1, P.brickMortar]] },
  flag: { radius: 3, inset: 0, wobble: 0, rim: [[1, P.flagJoint], [2, P.flagLight]] },
  sand: { radius: 6, inset: 0, wobble: 1, rim: [[1, P.sandDark]] },
  soil: { radius: 3, inset: 0, wobble: 0, rim: [[1, P.soilDarker], [2, P.soilDark]] },
  plank: { radius: 0, inset: 0, wobble: 0, rim: [[1, P.plankDark]] },
  rail: { radius: 0, inset: 0, wobble: 0 },
  waterMask: { radius: 6, inset: 2, wobble: 1 },
  waterRim: {
    radius: 6,
    inset: 2,
    wobble: 1,
    rimOnly: true,
    rim: [[1, P.foam], [2.5, 'rgba(47, 95, 143, 0.45)'], [4, 'rgba(47, 95, 143, 0.18)']],
    outside: [[-1, '#6e5436'], [-2.5, P.mud]],
  },
};

/** Distance inside the material edge (negative = outside) for one pixel. */
export function edgeDistance(shape: Shape, u: number, v: number, along: number, st: EdgeStyle, variant: number): number {
  const wob = st.wobble ? Math.round((Math.sin((along + variant * 5) * 0.9) * 0.5 + 0.5) * st.wobble) : 0;
  const m = st.inset + wob;
  const U = u + 0.5;
  const V = v + 0.5;
  switch (shape) {
    case 'full':
      return 99;
    case 'edgeX':
      return U - m;
    case 'edgeY':
      return V - m;
    case 'outer': {
      const R = Math.max(st.radius, 0.001);
      if (U < R + m && V < R + m) return R - Math.hypot(R + m - U, R + m - V);
      return Math.min(U - m, V - m);
    }
    case 'inner':
      return m === 0 ? 99 : Math.hypot(U, V) - m;
  }
}

/** Autotile atlas: per material 4 variant rows x (5 shapes * 4 quarters) of 8px quarters. */
export function generateGroundAutotiles(textures: HTMLCanvasElement): HTMLCanvasElement {
  const W = SHAPES.length * 4 * 8;
  const { canvas, ctx } = makeCanvas(W, 8 * GROUND_VARIANTS * MATERIALS.length);
  const tex = textures.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, textures.width, textures.height).data;
  const texColor = (m: number, v: number, x: number, y: number) => {
    const i = ((m * 16 + y) * textures.width + v * 16 + x) * 4;
    return `rgba(${tex[i]},${tex[i + 1]},${tex[i + 2]},${tex[i + 3] / 255})`;
  };
  MATERIALS.forEach((mat, mi) => {
    const st = EDGES[mat];
    for (let variant = 0; variant < GROUND_VARIANTS; variant++) {
      SHAPES.forEach((shape, si) => {
        for (let q = 0; q < 4; q++) {
          const qx = q % 2;
          const qy = q >> 1;
          for (let ly = 0; ly < 8; ly++) {
            for (let lx = 0; lx < 8; lx++) {
              const tx = qx * 8 + lx;
              const ty = qy * 8 + ly;
              const u = qx === 0 ? tx : 15 - tx;
              const v = qy === 0 ? ty : 15 - ty;
              const along = shape === 'edgeX' ? ty : tx;
              const e = edgeDistance(shape, u, v, along, st, variant);
              let color: string | null = null;
              if (e < 0) {
                if (st.outside) for (const [min, c] of st.outside) if (e >= min) { color = c; break; }
              } else {
                if (st.rim) for (const [max, c] of st.rim) if (e < max) { color = c; break; }
                if (!color && !st.rimOnly) color = texColor(mi, variant, tx, ty);
                if (st.dither && e < st.dither && (tx + ty) % 2 === 0) color = null;
              }
              if (color) px(ctx, (si * 4 + q) * 8 + lx, (mi * GROUND_VARIANTS + variant) * 8 + ly, color);
            }
          }
        }
      });
    }
  });
  return canvas;
}

/** Seamless 32x32 water texture for the animated layer under the map. */
export function generateWater(): HTMLCanvasElement {
  const size = 32;
  const { canvas, ctx } = makeCanvas(size, size);
  rect(ctx, 0, 0, size, size, P.water);
  const r = rand(42);
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(r() * size);
    const y = Math.floor(r() * size);
    const len = 3 + Math.floor(r() * 4);
    for (let k = 0; k < len; k++) {
      px(ctx, (x + k) % size, y, P.waterLight);
      px(ctx, (x + k + 1) % size, (y + 1) % size, P.waterDark);
    }
  }
  for (let i = 0; i < 4; i++) px(ctx, Math.floor(r() * size), Math.floor(r() * size), P.sparkle);
  return canvas;
}
