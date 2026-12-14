/**
 * Farming art: tilled soil, crop growth stages, item icons and small HUD
 * icons, packed into one atlas. Frame names:
 *   soil, soil_wet                 16x16 ground overlays
 *   crop_<id>_<0..4>               16x24, anchored at the bottom center (4 = ripe)
 *   icon_<itemId>                  16x16 inventory icons
 *   hud_sun, hud_rain, hud_coin, hud_energy, star_1, star_2, raindrop, splash
 */
import { CROPS, type CropDef } from '../data/crops.ts';
import { ITEMS } from '../data/items.ts';
import { disc, ellipse, outline, pixelMap, px, rand, rect } from './draw.ts';
import { packAtlas, type ObjectAtlas } from './objects.ts';
import { P } from './palette.ts';

type Ctx = CanvasRenderingContext2D;
type Art = { w: number; h: number; draw: (ctx: Ctx) => void };

export const CROP_FRAME_W = 16;
export const CROP_FRAME_H = 24;
/** Ground line inside a crop frame (px from top). */
export const CROP_GROUND_Y = 21;

/** Lighten (amt > 0) or darken (amt < 0) a hex color. */
export function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const out = c.map((v) => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt)))));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// ------------------------------------------------------------------ soil
function soil(ctx: Ctx, wet: boolean) {
  const base = wet ? '#5e3b25' : P.soil;
  const dark = wet ? '#4a2c1b' : P.soilDark;
  const light = wet ? '#6f4a30' : P.soilLight;
  rect(ctx, 1, 1, 14, 14, base);
  rect(ctx, 2, 0, 12, 1, base);
  rect(ctx, 2, 15, 12, 1, dark);
  rect(ctx, 0, 2, 1, 12, base);
  rect(ctx, 15, 2, 1, 12, dark);
  // Furrows.
  for (const y of [4, 8, 12]) {
    rect(ctx, 2, y, 12, 1, dark);
    rect(ctx, 2, y - 1, 12, 1, light);
  }
  const r = rand(wet ? 11 : 7);
  for (let i = 0; i < 6; i++) px(ctx, 2 + Math.floor(r() * 12), 2 + Math.floor(r() * 12), i % 2 ? dark : light);
  if (wet) for (let i = 0; i < 3; i++) px(ctx, 3 + Math.floor(r() * 10), 3 + Math.floor(r() * 10), '#7a6a8a');
}

// ------------------------------------------------------------------ crops
const G = CROP_GROUND_Y;

function mound(ctx: Ctx, c: CropDef) {
  ellipse(ctx, 8, G, 5, 2, P.soilDarker);
  rect(ctx, 4, G - 1, 8, 1, P.soilDark);
  px(ctx, 6, G - 1, c.colors.seed);
  px(ctx, 9, G - 1, c.colors.seed);
  px(ctx, 8, G, c.colors.seed);
}

function sprout(ctx: Ctx, c: CropDef) {
  ellipse(ctx, 8, G, 4, 1.5, P.soilDarker);
  rect(ctx, 8, G - 4, 1, 4, shade(c.colors.leaf, -0.2));
  pixelMap(ctx, 5, G - 7, ['..xx..xx.', '.xLx..xLx', '..xx..xx.'], { x: c.colors.leaf, L: shade(c.colors.leaf, 0.3) });
}

function leaf(ctx: Ctx, x: number, y: number, dir: -1 | 1, color: string, len = 3) {
  for (let i = 0; i < len; i++) {
    px(ctx, x + dir * i, y - Math.floor(i / 2), color);
    px(ctx, x + dir * i, y - Math.floor(i / 2) - 1, shade(color, 0.25));
  }
}

function drawCropStage(ctx: Ctx, c: CropDef, stage: number) {
  if (stage === 0) return mound(ctx, c);
  if (stage === 1) return sprout(ctx, c);
  const leafC = c.colors.leaf;
  const leafD = shade(leafC, -0.25);
  const leafL = shade(leafC, 0.3);
  const fruit = c.colors.fruit;
  const fruitD = shade(fruit, -0.25);
  const fruitL = shade(fruit, 0.35);
  const grown = stage >= 3;
  const ripe = stage === 4;
  ellipse(ctx, 8, G, 5, 1.5, 'rgba(40,28,22,0.3)');
  switch (c.look) {
    case 'root': {
      const h = grown ? 9 : 6;
      for (const [dx, lean] of [[-2, -1], [0, 0], [2, 1]] as const) {
        for (let i = 0; i < h - Math.abs(dx); i++) px(ctx, 8 + dx + Math.round((lean * i) / 4), G - 1 - i, i % 3 ? leafC : leafD);
        disc(ctx, 8 + dx + lean * 2, G - h + Math.abs(dx), 1.8, leafC);
        px(ctx, 8 + dx + lean * 2 - 1, G - h + Math.abs(dx) - 1, leafL);
      }
      if (ripe) {
        ellipse(ctx, 8, G - 1, 3, 2, fruit);
        rect(ctx, 6, G - 2, 2, 1, fruitL);
        px(ctx, 10, G, fruitD);
      }
      break;
    }
    case 'leafy': {
      const r = grown ? (ripe ? 6 : 5) : 3.5;
      disc(ctx, 8, G - r, r, leafD);
      disc(ctx, 7.5, G - r - 0.5, r - 1, leafC);
      if (ripe) {
        disc(ctx, 8, G - r - 1, r - 2.5, fruit);
        disc(ctx, 7, G - r - 2, 1.5, fruitL);
      }
      for (let i = 0; i < 4; i++) leaf(ctx, 8 + (i % 2 ? 3 : -3), G - 1 - i * 2, i % 2 ? 1 : -1, leafL, 2);
      break;
    }
    case 'vine': {
      const top = grown ? G - 19 : G - 12;
      rect(ctx, 8, top, 1, G - top, P.woodDark);
      rect(ctx, 7, top, 3, 1, P.wood);
      for (let y = G - 2; y > top + 1; y -= 3) {
        leaf(ctx, 7, y, -1, y % 2 ? leafC : leafD, 4);
        leaf(ctx, 9, y - 1, 1, y % 2 ? leafD : leafC, 4);
      }
      if (ripe)
        for (const [x, y] of [[5, G - 6], [11, G - 9], [6, G - 13], [10, G - 15]]) {
          if (c.produce === 'pod') {
            rect(ctx, x, y, 1, 3, fruit);
            px(ctx, x, y, fruitL);
          } else {
            disc(ctx, x + 0.5, y + 0.5, 1.8, fruit);
            px(ctx, x, y, fruitL);
          }
        }
      break;
    }
    case 'stalk': {
      const h = grown ? 20 : 12;
      for (const dx of [-2, 2]) {
        rect(ctx, 8 + dx, G - h + Math.abs(dx), 1, h - Math.abs(dx), leafD);
        for (let y = G - 3; y > G - h + 3; y -= 4) leaf(ctx, 8 + dx + (dx > 0 ? 1 : -1), y, dx > 0 ? 1 : -1, leafC, 4);
      }
      rect(ctx, 8, G - h - 2, 1, h + 2, leafC);
      px(ctx, 8, G - h - 3, P.flowerYellow);
      if (ripe)
        for (const [x, y] of [[5, G - 11], [11, G - 13]]) {
          rect(ctx, x, y, 2, 4, fruit);
          px(ctx, x, y, fruitL);
          rect(ctx, x + (x < 8 ? 2 : -1), y + 1, 1, 3, leafL);
        }
      break;
    }
    case 'bush': {
      const r = grown ? 5 : 3.5;
      disc(ctx, 8, G - r - 1, r, leafD);
      disc(ctx, 7, G - r - 2, r - 1, leafC);
      disc(ctx, 6, G - r - 3, Math.max(1, r - 3.5), leafL);
      if (grown) px(ctx, 10, G - r * 2, P.flowerWhite);
      if (ripe)
        for (const [x, y] of [[4, G - 6], [11, G - 7], [8, G - 10]]) {
          rect(ctx, x, y, 1, 3, fruit);
          px(ctx, x, y - 1, fruitL);
        }
      break;
    }
    case 'gourd': {
      const spread = grown ? 6 : 4;
      for (const dx of [-spread, 0, spread]) {
        disc(ctx, 8 + dx * 0.8, G - 3 - (dx === 0 ? 2 : 0), 2.5, leafD);
        disc(ctx, 7.5 + dx * 0.8, G - 3.5 - (dx === 0 ? 2 : 0), 1.5, leafC);
      }
      rect(ctx, 3, G - 1, 10, 1, leafD);
      if (ripe) {
        ellipse(ctx, 8, G - 4, 5.5, 4, fruitD);
        ellipse(ctx, 8, G - 4.5, 4.5, 3.4, fruit);
        rect(ctx, 6, G - 7, 1, 6, fruitD);
        rect(ctx, 10, G - 7, 1, 6, fruitD);
        rect(ctx, 5, G - 7, 2, 1, fruitL);
        rect(ctx, 8, G - 10, 1, 3, P.trunk);
      }
      break;
    }
  }
}

// ------------------------------------------------------------------ icons
function produceIcon(ctx: Ctx, c: CropDef) {
  const f = c.colors.fruit;
  const fd = shade(f, -0.25);
  const fl = shade(f, 0.4);
  const leafC = c.colors.leaf;
  switch (c.produce) {
    case 'root':
      ellipse(ctx, 8, 10, 4, 4, f);
      for (let i = 0; i < 3; i++) px(ctx, 8, 14 + i, fd);
      rect(ctx, 6, 8, 2, 2, fl);
      pixelMap(ctx, 5, 1, ['x..x..x', '.x.x.x.', '..xxx..'], { x: leafC });
      break;
    case 'head':
      disc(ctx, 8, 9, 6, shade(leafC, -0.2));
      disc(ctx, 7.5, 8.5, 4.5, leafC);
      disc(ctx, 7, 8, 2.5, f);
      px(ctx, 6, 7, fl);
      break;
    case 'pod':
      for (let i = 0; i < 9; i++) rect(ctx, 4 + i, 11 - Math.round(Math.sin((i / 8) * Math.PI) * 3) - Math.floor(i / 3), 2, 3, i % 2 ? f : fd);
      for (let i = 0; i < 3; i++) px(ctx, 6 + i * 2, 8 - i, fl);
      rect(ctx, 13, 4, 1, 3, leafC);
      break;
    case 'round':
      disc(ctx, 8, 9, 5.5, fd);
      disc(ctx, 7.5, 8.5, 4.5, f);
      rect(ctx, 5, 6, 2, 2, fl);
      pixelMap(ctx, 6, 2, ['x.x.x', '.xxx.', '..x..'], { x: leafC });
      break;
    case 'cob':
      ellipse(ctx, 8, 8, 3, 6, f);
      for (let y = 3; y < 14; y += 2) for (let x = 6; x < 11; x += 2) px(ctx, x, y, fd);
      px(ctx, 7, 4, fl);
      for (let i = 0; i < 6; i++) {
        px(ctx, 4 + Math.floor(i / 2), 14 - i, leafC);
        px(ctx, 12 - Math.floor(i / 2), 14 - i, leafC);
      }
      break;
    case 'leaf':
      ellipse(ctx, 8, 7, 5, 6, f);
      ellipse(ctx, 8, 7, 3.5, 4.5, shade(f, 0.15));
      rect(ctx, 8, 2, 1, 13, fl);
      for (let i = 0; i < 4; i++) {
        px(ctx, 7 - (i % 2), 4 + i * 2, fl);
        px(ctx, 9 + (i % 2), 4 + i * 2, fl);
      }
      break;
    case 'pumpkin':
      ellipse(ctx, 8, 10, 7, 5, fd);
      ellipse(ctx, 8, 9.5, 6, 4.3, f);
      rect(ctx, 5, 6, 1, 8, fd);
      rect(ctx, 11, 6, 1, 8, fd);
      rect(ctx, 3, 8, 2, 1, fl);
      rect(ctx, 7, 2, 2, 4, P.trunk);
      break;
  }
}

function seedIcon(ctx: Ctx, c: CropDef) {
  // A little paper seed packet with the crop's color on it.
  rect(ctx, 3, 2, 10, 13, '#ead9b4');
  rect(ctx, 3, 2, 10, 2, '#d8c294');
  rect(ctx, 12, 4, 1, 11, '#cdb588');
  for (let x = 3; x < 13; x += 2) px(ctx, x, 1, '#ead9b4');
  disc(ctx, 8, 9.5, 3, c.colors.fruit);
  px(ctx, 7, 8, shade(c.colors.fruit, 0.4));
  rect(ctx, 8, 5, 1, 2, c.colors.leaf);
  px(ctx, 9, 5, c.colors.leaf);
  for (let i = 0; i < 3; i++) px(ctx, 5 + i * 3, 13, c.colors.seed);
}

const TOOL_ICONS: Record<string, (ctx: Ctx) => void> = {
  hoe: (ctx) => {
    for (let i = 0; i < 11; i++) rect(ctx, 3 + i, 14 - i, 1, 1, i % 4 ? P.wood : P.woodDark);
    for (let i = 0; i < 11; i++) px(ctx, 4 + i, 14 - i, P.woodDark);
    rect(ctx, 10, 1, 5, 3, '#8d99a3');
    rect(ctx, 10, 1, 5, 1, '#c3ccd2');
    rect(ctx, 14, 1, 1, 5, '#6b7680');
  },
  watering_can: (ctx) => {
    rect(ctx, 3, 6, 8, 8, '#5f9aa6');
    rect(ctx, 3, 6, 8, 1, '#8cc4ce');
    rect(ctx, 3, 13, 8, 1, '#457480');
    rect(ctx, 4, 3, 6, 1, '#457480');
    rect(ctx, 4, 3, 1, 4, '#457480');
    rect(ctx, 9, 3, 1, 4, '#457480');
    for (let i = 0; i < 4; i++) px(ctx, 11 + i, 9 - i, '#5f9aa6');
    rect(ctx, 14, 4, 2, 2, '#8cc4ce');
    rect(ctx, 5, 9, 3, 2, '#8cc4ce');
  },
  scythe: (ctx) => {
    for (let i = 0; i < 12; i++) px(ctx, 5 + Math.floor(i / 3), 15 - i, P.wood);
    for (let i = 0; i < 12; i++) px(ctx, 6 + Math.floor(i / 3), 15 - i, P.woodDark);
    pixelMap(ctx, 1, 1, ['..xxxxxx..', '.x.....xxx', 'x........x'], { x: '#b8c2c9' });
    rect(ctx, 3, 1, 6, 1, '#e1e7eb');
  },
  axe: (ctx) => {
    for (let i = 0; i < 12; i++) rect(ctx, 4 + Math.floor(i / 2), 15 - i, 2, 1, i % 3 ? P.wood : P.woodDark);
    rect(ctx, 8, 2, 6, 6, '#8d99a3');
    rect(ctx, 13, 1, 2, 8, '#c3ccd2');
    rect(ctx, 8, 2, 6, 1, '#b2bcc4');
  },
};

const HUD: Record<string, Art> = {
  hud_sun: { w: 12, h: 12, draw: (ctx) => {
    disc(ctx, 6, 6, 3.5, '#f6c445');
    disc(ctx, 5.5, 5.5, 2, '#fde58c');
    for (const [x, y] of [[6, 0], [6, 11], [0, 6], [11, 6], [2, 2], [9, 2], [2, 9], [9, 9]]) px(ctx, x, y, '#f6c445');
  } },
  hud_rain: { w: 12, h: 12, draw: (ctx) => {
    disc(ctx, 4, 5, 3, '#a6b4c2');
    disc(ctx, 7.5, 4, 3.5, '#c3cfd9');
    rect(ctx, 2, 5, 9, 3, '#a6b4c2');
    for (const x of [3, 6, 9]) rect(ctx, x, 9, 1, 2, '#5d97bd');
  } },
  hud_coin: { w: 10, h: 10, draw: (ctx) => {
    disc(ctx, 5, 5, 4.5, '#c98d26');
    disc(ctx, 5, 5, 3.5, '#f2c14e');
    rect(ctx, 4, 3, 2, 4, '#c98d26');
    px(ctx, 3, 3, '#fde58c');
  } },
  hud_energy: { w: 10, h: 12, draw: (ctx) => {
    pixelMap(ctx, 1, 0, ['....xx', '...xx.', '..xx..', '.xxxxx', '...xx.', '..xx..', '.xx...', 'xx....'], { x: '#f2c14e' });
  } },
  star_1: { w: 6, h: 6, draw: (ctx) => pixelMap(ctx, 0, 0, ['..x...', '.xxx..', 'xxxxx.', '.xxx..', '.x.x..'], { x: '#d5dde3' }) },
  star_2: { w: 6, h: 6, draw: (ctx) => pixelMap(ctx, 0, 0, ['..x...', '.xxx..', 'xxxxx.', '.xxx..', '.x.x..'], { x: '#f6c445' }) },
  raindrop: { w: 2, h: 7, draw: (ctx) => {
    rect(ctx, 1, 0, 1, 5, 'rgba(190,220,245,0.75)');
    rect(ctx, 0, 5, 1, 2, 'rgba(220,240,255,0.9)');
  } },
  splash: { w: 6, h: 3, draw: (ctx) => pixelMap(ctx, 0, 0, ['x....x', '.x..x.', '..xx..'], { x: 'rgba(220,240,255,0.8)' }) },
};

function withOutline(draw: (ctx: Ctx) => void): (ctx: Ctx) => void {
  return (ctx) => {
    draw(ctx);
    outline(ctx, P.outline);
  };
}

export function farmArt(): Record<string, Art> {
  const art: Record<string, Art> = {
    soil: { w: 16, h: 16, draw: (ctx) => soil(ctx, false) },
    soil_wet: { w: 16, h: 16, draw: (ctx) => soil(ctx, true) },
    ...HUD,
  };
  for (const c of Object.values(CROPS as Record<string, CropDef>))
    for (let s = 0; s <= 4; s++)
      art[`crop_${c.id}_${s}`] = { w: CROP_FRAME_W, h: CROP_FRAME_H, draw: s < 2 ? (ctx) => drawCropStage(ctx, c, s) : withOutline((ctx) => drawCropStage(ctx, c, s)) };
  for (const item of Object.values(ITEMS)) {
    const crop = item.crop ? (CROPS as Record<string, CropDef>)[item.crop] : undefined;
    const draw =
      item.kind === 'tool' ? TOOL_ICONS[item.id] : item.kind === 'seed' && crop ? (ctx: Ctx) => seedIcon(ctx, crop) : crop ? (ctx: Ctx) => produceIcon(ctx, crop) : undefined;
    // Icons are drawn in a 14x14 box and outlined into 16x16.
    if (draw) art[`icon_${item.id}`] = { w: 16, h: 16, draw: withOutline(draw) };
  }
  return art;
}

export function generateFarmAtlas(): ObjectAtlas {
  return packAtlas(farmArt(), 256);
}
