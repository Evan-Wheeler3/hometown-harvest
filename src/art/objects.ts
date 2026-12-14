/**
 * World objects: trees, bushes, lamps, benches, fences and other props. All
 * are packed into one atlas with named frames. Each frame's ground anchor is
 * its bottom-center (minus `baseInset` px for the drop shadow).
 */
import { disc, ellipse, makeCanvas, outline, pixelMap, px, rand, rect } from './draw.ts';
import { P } from './palette.ts';

type Ctx = CanvasRenderingContext2D;

export interface ObjectArt {
  w: number;
  h: number;
  /** Pixels between the anchor (feet/trunk base) and the frame bottom. */
  baseInset: number;
  draw: (ctx: Ctx) => void;
}

function shadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number) {
  ellipse(ctx, cx, cy, rx, ry, P.shadow);
}

function canopy(ctx: Ctx, blobs: Array<[number, number, number]>, seed: number, colors: { dark: string; mid: string; light: string; hi: string }) {
  for (const [x, y, r] of blobs) disc(ctx, x, y, r, colors.dark);
  for (const [x, y, r] of blobs) disc(ctx, x - 1, y - 2, r - 2, colors.mid);
  const lit = blobs.filter(([, y]) => y < blobs[0][1] + 2).slice(0, 4);
  for (const [x, y, r] of lit) disc(ctx, x - 2, y - 3, Math.max(2, r - 5), colors.light);
  const rr = rand(seed);
  // Leaf texture: tiny clumps of shade and light.
  for (let i = 0; i < 26; i++) {
    const [bx, by, br] = blobs[Math.floor(rr() * blobs.length)];
    const a = rr() * Math.PI * 2;
    const d = rr() * (br - 2);
    const x = Math.round(bx + Math.cos(a) * d);
    const y = Math.round(by + Math.sin(a) * d);
    const data = ctx.getImageData(x, y, 1, 1).data;
    if (data[3] < 200) continue;
    px(ctx, x, y, i % 3 === 0 ? colors.hi : colors.dark);
    if (i % 3 !== 0) px(ctx, x + 1, y, colors.dark);
  }
}

function trunk(ctx: Ctx, cx: number, top: number, bottom: number, w = 6) {
  const x0 = cx - w / 2;
  rect(ctx, x0, top, w, bottom - top, P.trunk);
  rect(ctx, x0, top, 1, bottom - top, P.trunkLight);
  rect(ctx, x0 + w - 2, top, 2, bottom - top, P.trunkDark);
  px(ctx, x0 - 1, bottom - 1, P.trunk);
  px(ctx, x0 + w, bottom - 1, P.trunkDark);
  px(ctx, x0 + 2, top + 4, P.trunkDark);
}

const LEAVES = { dark: P.canopyDark, mid: P.canopy, light: P.canopyLight, hi: P.canopyHighlight };
const LEAVES_LIGHT = { dark: P.canopy, mid: P.canopyMid, light: P.canopyHighlight, hi: '#b4e08a' };

export const OBJECT_ART: Record<string, ObjectArt> = {
  tree_oak: {
    w: 34,
    h: 46,
    baseInset: 3,
    draw: (ctx) => {
      trunk(ctx, 17, 26, 43);
      canopy(ctx, [[17, 14, 12], [9, 20, 8], [25, 20, 8], [13, 8, 7], [21, 8, 7], [17, 23, 8]], 1, LEAVES);
      outline(ctx, P.canopyOutline);
      shadow(ctx, 17, 43, 11, 3);
    },
  },
  tree_maple: {
    w: 34,
    h: 44,
    baseInset: 3,
    draw: (ctx) => {
      trunk(ctx, 17, 26, 41);
      canopy(ctx, [[17, 15, 11], [10, 18, 7], [24, 18, 7], [17, 8, 8], [17, 22, 7]], 2, LEAVES_LIGHT);
      outline(ctx, P.canopyOutline);
      shadow(ctx, 17, 41, 10, 3);
    },
  },
  tree_fruit: {
    w: 30,
    h: 38,
    baseInset: 3,
    draw: (ctx) => {
      trunk(ctx, 15, 22, 35, 4);
      canopy(ctx, [[15, 13, 10], [8, 16, 6], [22, 16, 6], [15, 7, 6]], 3, LEAVES);
      for (const [x, y] of [[9, 14], [19, 10], [14, 18], [22, 17], [12, 8], [17, 15]]) {
        px(ctx, x, y, P.fruit);
        px(ctx, x + 1, y, P.fruit);
        px(ctx, x, y - 1, P.fruitLight);
      }
      outline(ctx, P.canopyOutline);
      shadow(ctx, 15, 35, 9, 2.5);
    },
  },
  tree_pine: {
    w: 26,
    h: 46,
    baseInset: 3,
    draw: (ctx) => {
      trunk(ctx, 13, 36, 43, 4);
      const tiers: Array<[number, number, number]> = [[4, 12, 6], [12, 22, 9], [20, 32, 11], [28, 38, 12]];
      for (let t = tiers.length - 1; t >= 0; t--) {
        const [top, bottom, half] = tiers[t];
        for (let y = top; y <= bottom; y++) {
          const k = (y - top) / (bottom - top);
          const hw = Math.round(2 + k * (half - 2));
          for (let x = 13 - hw; x <= 13 + hw; x++) {
            const c = y >= bottom - 1 ? P.pineDark : x < 13 - hw / 3 ? P.pineLight : x > 13 + hw / 2 ? P.pineDark : P.pine;
            px(ctx, x, y, c);
          }
        }
      }
      px(ctx, 13, 3, P.pineLight);
      outline(ctx, P.canopyOutline);
      shadow(ctx, 13, 43, 8, 2.5);
    },
  },
  bush: {
    w: 20,
    h: 16,
    baseInset: 2,
    draw: (ctx) => {
      canopy(ctx, [[10, 9, 6], [5, 10, 4], [15, 10, 4]], 4, LEAVES);
      outline(ctx, P.canopyOutline);
      shadow(ctx, 10, 14, 8, 2);
    },
  },
  bush_flower: {
    w: 20,
    h: 16,
    baseInset: 2,
    draw: (ctx) => {
      canopy(ctx, [[10, 9, 6], [5, 10, 4], [15, 10, 4]], 5, LEAVES_LIGHT);
      for (const [x, y] of [[6, 8], [11, 6], [14, 10], [9, 11], [4, 11]]) {
        px(ctx, x, y, P.flowerPink);
        px(ctx, x + 1, y, P.flowerPink);
        px(ctx, x, y - 1, P.flowerWhite);
      }
      outline(ctx, P.canopyOutline);
      shadow(ctx, 10, 14, 8, 2);
    },
  },
  rock: {
    w: 16,
    h: 12,
    baseInset: 2,
    draw: (ctx) => {
      ellipse(ctx, 8, 6, 6, 4.5, P.stoneDark);
      ellipse(ctx, 7, 5, 5, 3.5, P.stone);
      ellipse(ctx, 6, 4, 2.5, 1.5, P.stoneLight);
      px(ctx, 10, 7, P.stoneDark);
      outline(ctx, P.outline);
      shadow(ctx, 8, 10, 6, 1.5);
    },
  },
  stump: {
    w: 16,
    h: 13,
    baseInset: 2,
    draw: (ctx) => {
      rect(ctx, 3, 5, 10, 6, P.trunk);
      rect(ctx, 3, 5, 1, 6, P.trunkLight);
      rect(ctx, 11, 5, 2, 6, P.trunkDark);
      ellipse(ctx, 8, 5, 5, 2, P.woodLight);
      ellipse(ctx, 8, 5, 2.5, 1, P.wood);
      outline(ctx, P.outline);
      shadow(ctx, 8, 11, 7, 1.5);
    },
  },
  lamp: {
    w: 12,
    h: 32,
    baseInset: 2,
    draw: (ctx) => {
      rect(ctx, 5, 9, 2, 19, P.iron);
      rect(ctx, 5, 9, 1, 19, P.ironLight);
      rect(ctx, 3, 27, 6, 2, P.iron);
      rect(ctx, 2, 29, 8, 1, P.iron);
      // Lantern.
      rect(ctx, 3, 3, 6, 6, P.iron);
      rect(ctx, 4, 4, 4, 4, P.lampGlow);
      px(ctx, 4, 4, '#fff6cf');
      rect(ctx, 2, 2, 8, 1, P.iron);
      rect(ctx, 4, 1, 4, 1, P.iron);
      px(ctx, 5, 0, P.iron);
      outline(ctx, P.outline);
      shadow(ctx, 6, 30, 4, 1.5);
    },
  },
  bench: {
    w: 28,
    h: 18,
    baseInset: 2,
    draw: (ctx) => {
      for (const y of [2, 5]) {
        rect(ctx, 2, y, 24, 2, P.wood);
        rect(ctx, 2, y, 24, 1, P.woodLight);
      }
      rect(ctx, 2, 9, 24, 3, P.wood);
      rect(ctx, 2, 9, 24, 1, P.woodLight);
      rect(ctx, 2, 11, 24, 1, P.woodDark);
      for (const x of [3, 23]) {
        rect(ctx, x, 1, 2, 15, P.iron);
      }
      outline(ctx, P.outline);
      shadow(ctx, 14, 15, 12, 2);
    },
  },
  planter: {
    w: 18,
    h: 16,
    baseInset: 2,
    draw: (ctx) => {
      rect(ctx, 2, 8, 14, 6, P.terracotta);
      rect(ctx, 2, 8, 14, 1, '#dc845a');
      rect(ctx, 2, 13, 14, 1, P.terracottaDark);
      canopy(ctx, [[6, 6, 4], [12, 6, 4], [9, 4, 3]], 6, LEAVES);
      for (const [x, y, c] of [[5, 4, P.flowerYellow], [9, 2, P.flowerPink], [12, 5, P.flowerWhite], [7, 7, P.flowerPink], [13, 3, P.flowerYellow]] as const) {
        px(ctx, x, y, c);
        px(ctx, x + 1, y, c);
      }
      outline(ctx, P.outline);
      shadow(ctx, 9, 14, 7, 1.5);
    },
  },
  mailbox: {
    w: 10,
    h: 18,
    baseInset: 2,
    draw: (ctx) => {
      rect(ctx, 4, 7, 2, 9, P.wood);
      rect(ctx, 1, 2, 8, 6, '#4a6aa0');
      rect(ctx, 1, 2, 8, 1, '#6d8cc0');
      rect(ctx, 1, 7, 8, 1, '#38507c');
      rect(ctx, 7, 0, 1, 4, P.fruit);
      rect(ctx, 7, 0, 2, 1, P.fruit);
      outline(ctx, P.outline);
      shadow(ctx, 5, 16, 3, 1);
    },
  },
  fence_h: {
    w: 16,
    h: 16,
    baseInset: 2,
    draw: (ctx) => {
      // Rails run the full width so pieces join; a post on the left.
      for (const y of [5, 9]) {
        rect(ctx, 0, y, 16, 2, P.wood);
        rect(ctx, 0, y, 16, 1, P.woodLight);
      }
      rect(ctx, 1, 2, 3, 12, P.wood);
      rect(ctx, 1, 2, 1, 12, P.woodLight);
      rect(ctx, 3, 2, 1, 12, P.woodDark);
      outline(ctx, P.outline, 0, 0, 16, 15);
      rect(ctx, 0, 14, 16, 1, P.shadowSoft);
    },
  },
  fence_v: {
    w: 8,
    h: 20,
    baseInset: 2,
    draw: (ctx) => {
      rect(ctx, 3, 0, 2, 18, P.woodDark);
      rect(ctx, 3, 0, 1, 18, P.wood);
      rect(ctx, 2, 4, 4, 12, P.wood);
      rect(ctx, 2, 4, 1, 12, P.woodLight);
      outline(ctx, P.outline);
    },
  },
  fence_post: {
    w: 8,
    h: 16,
    baseInset: 2,
    draw: (ctx) => {
      rect(ctx, 2, 2, 4, 12, P.wood);
      rect(ctx, 2, 2, 1, 12, P.woodLight);
      rect(ctx, 5, 2, 1, 12, P.woodDark);
      outline(ctx, P.outline);
    },
  },
  lily: {
    w: 12,
    h: 8,
    baseInset: 0,
    draw: (ctx) => {
      ellipse(ctx, 6, 4, 5, 3, P.lily);
      ellipse(ctx, 5, 3, 3, 1.5, '#7cbf5f');
      rect(ctx, 6, 3, 4, 1, P.lilyDark);
      px(ctx, 4, 2, P.flowerPink);
      px(ctx, 5, 2, P.flowerWhite);
      outline(ctx, P.lilyDark);
    },
  },
  reeds: {
    w: 12,
    h: 16,
    baseInset: 1,
    draw: (ctx) => {
      for (const [x, h] of [[2, 10], [4, 13], [6, 9], [8, 12], [10, 8]]) {
        rect(ctx, x, 15 - h, 1, h, P.meadowDark);
        px(ctx, x, 15 - h, P.meadowTip);
      }
      rect(ctx, 4, 3, 1, 3, P.trunk);
      rect(ctx, 8, 5, 1, 3, P.trunk);
    },
  },
  flowers: {
    w: 14,
    h: 10,
    baseInset: 1,
    draw: (ctx) => {
      pixelMap(ctx, 0, 0, [
        '..p.....y.....',
        '.pcp...ycy..w.',
        '..p.g...y..wcw',
        '...g.g..g...w.',
        '.w..g.g.g...g.',
        'wcw..p..g..g..',
        '.w..pcp.g.g...',
        '..g..p..gg....',
        '...g.g..g.....',
        '..............',
      ], { p: P.flowerPink, y: P.flowerYellow, w: P.flowerWhite, c: P.flowerCenter, g: P.grassDarker });
    },
  },
};

export interface AtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ObjectAtlas {
  canvas: HTMLCanvasElement;
  frames: Record<string, AtlasFrame>;
}

/** Shelf-pack drawings into one atlas canvas with named frames. */
export function packAtlas(art: Record<string, { w: number; h: number; draw: (ctx: Ctx) => void }>, width = 256): ObjectAtlas {
  const entries = Object.entries(art).sort((a, b) => b[1].h - a[1].h || a[0].localeCompare(b[0]));
  const frames: Record<string, AtlasFrame> = {};
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const [name, a] of entries) {
    if (x + a.w > width) {
      x = 0;
      y += rowH + 1;
      rowH = 0;
    }
    frames[name] = { x, y, w: a.w, h: a.h };
    x += a.w + 1;
    rowH = Math.max(rowH, a.h);
  }
  const { canvas, ctx } = makeCanvas(width, y + rowH);
  for (const [name, a] of entries) {
    const f = frames[name];
    const { canvas: c, ctx: cctx } = makeCanvas(a.w, a.h);
    a.draw(cctx);
    ctx.drawImage(c, f.x, f.y);
  }
  return { canvas, frames };
}

/** Shelf-pack every object into one canvas. */
export function generateObjectAtlas(): ObjectAtlas {
  return packAtlas(OBJECT_ART);
}
