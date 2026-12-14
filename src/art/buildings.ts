/**
 * Front-on (3/4 view) building art, generated per building from its
 * footprint and role. The front wall sits on the footprint's south edge, and
 * the roof rises above the footprint so characters can walk behind it.
 */
import type { AwningColor, BuildingStyle, RoofColor, SignIcon } from '../data/buildingFunctions.ts';
import { makeCanvas, outline, pixelMap, px, rand, rect } from './draw.ts';
import { AWNINGS, FACADE_BRICK, P, ROOF_COLORS, SIDING } from './palette.ts';

type Ctx = CanvasRenderingContext2D;

export interface BuildingSpec {
  /** Footprint in tiles. */
  w: number;
  h: number;
  style: BuildingStyle;
  roof: RoofColor;
  awning?: AwningColor;
  sign?: SignIcon;
  /** Door column within the footprint (tiles from the left), when the door faces south. */
  doorCol: number | null;
  seed: number;
}

export interface BuildingArt {
  canvas: HTMLCanvasElement;
  /** Canvas top-left relative to the footprint's top-left, in px. */
  offsetX: number;
  offsetY: number;
}

const T = 16;
const PAD = 4; // side overhang room (3px roof + 1px outline)
const BOTTOM = 4; // door step + ground shadow below the footprint

const RISE: Record<BuildingStyle, number> = { house: 14, shop: 6, civic: 14, school: 12, chapel: 22, barn: 16, shed: 6 };
const STEEPLE = 34;

export const SIGN_ICONS: Record<SignIcon, string[]> = {
  bread: ['..xxxx..', '.xyyyyx.', 'xyxyxyyx', 'xyyyyyyx', '.xxxxxx.'],
  hammer: ['xxxxx...', 'xxxxx...', '..x.....', '..x.....', '..x.....'],
  basket: ['.r..g...', 'rrrggg..', 'xxxxxxx.', '.xyxyx..', '..xxx...'],
  book: ['xxxxxxx.', 'xyyxyyx.', 'xyyxyyx.', 'xyyxyyx.', 'xxxxxxx.'],
  apple: ['...g....', '..rrr...', '.rrrrr..', '.rrrrr..', '..rrr...'],
  bell: ['...x....', '..xyx...', '.xyyyx..', '.xyyyx..', 'xxxxxxx.'],
  fork: ['x.x.x.x.', 'x.x.x.x.', 'xxx.x.x.', '.x..xxx.', '.x...x..'],
  flower: ['.r.r....', 'rryrr...', '.r.r.g..', '...gg...', '...g....'],
  bag: ['..x.x...', '.x...x..', 'rrrrrrr.', 'rrrrrrr.', 'rrrrrrr.'],
  star: ['...y....', 'yyyyyyy.', '.yyyyy..', '.yy.yy..', 'y.....y.'],
  cross: ['..rr....', 'rrrrrr..', 'rrrrrr..', '..rr....', '..rr....'],
  letter: ['xxxxxxx.', 'xx...xx.', 'x.x.x.x.', 'x..x..x.', 'xxxxxxx.'],
  paper: ['.xxxxx..', '.xyyyx..', '.xxxxx..', '.xyyyx..', '.xxxxx..'],
  crate: ['xxxxxxx.', 'xyxyxyx.', 'xxxxxxx.', 'xyxyxyx.', 'xxxxxxx.'],
};

function sign(ctx: Ctx, cx: number, top: number, icon: SignIcon) {
  const x = Math.round(cx - 7);
  rect(ctx, x, top, 14, 10, P.woodDark);
  rect(ctx, x + 1, top + 1, 12, 8, P.trim);
  pixelMap(ctx, x + 3, top + 3, SIGN_ICONS[icon], { x: P.outline, y: P.flowerYellow, r: P.fruit, g: P.lily });
}

function window_(ctx: Ctx, x: number, y: number, w: number, h: number, shutter?: string, arched = false) {
  if (shutter) {
    rect(ctx, x - 3, y, 2, h, shutter);
    rect(ctx, x + w + 1, y, 2, h, shutter);
  }
  rect(ctx, x - 1, y - 1, w + 2, h + 2, P.trim);
  rect(ctx, x, y, w, h, P.glass);
  if (arched) {
    px(ctx, x, y, P.trim);
    px(ctx, x + w - 1, y, P.trim);
  }
  rect(ctx, x, y + h - 2, w, 2, P.glassDark);
  px(ctx, x + 1, y + 1, P.glassLight);
  px(ctx, x + 2, y + 1, P.glassLight);
  px(ctx, x + 1, y + 2, P.glassLight);
  rect(ctx, x + Math.floor(w / 2), y, 1, h, P.trim);
  if (h >= 8) rect(ctx, x, y + Math.floor(h / 2), w, 1, P.trim);
  rect(ctx, x - 1, y + h + 1, w + 2, 1, P.trimShade);
}

function door(ctx: Ctx, cx: number, bottom: number, color: string, w = 8, h = 15, glass = false) {
  const x = Math.round(cx - w / 2);
  const y = bottom - h;
  rect(ctx, x - 1, y - 1, w + 2, h + 1, P.trim);
  rect(ctx, x, y, w, h, color);
  rect(ctx, x, y, 1, h, 'rgba(255,255,255,0.18)');
  if (glass) rect(ctx, x + 1, y + 2, w - 2, h - 6, P.glass);
  else {
    rect(ctx, x + 2, y + 2, w - 4, 4, P.glass);
    rect(ctx, x + 2, y + 8, w - 4, 4, 'rgba(0,0,0,0.15)');
  }
  px(ctx, x + w - 2, y + Math.floor(h / 2) + 1, P.flowerYellow);
  // Step.
  rect(ctx, x - 2, bottom, w + 4, 2, P.stone);
  rect(ctx, x - 2, bottom + 1, w + 4, 1, P.stoneDark);
}

function flowerBox(ctx: Ctx, x: number, y: number, w: number, seed: number) {
  const r = rand(seed);
  rect(ctx, x, y, w, 3, P.terracotta);
  rect(ctx, x, y + 2, w, 1, P.terracottaDark);
  for (let i = 0; i < w; i += 2) {
    px(ctx, x + i, y - 1, P.lily);
    if (r() < 0.6) px(ctx, x + i + (r() < 0.5 ? 1 : 0), y - 2, [P.flowerPink, P.flowerYellow, P.flowerWhite][Math.floor(r() * 3)]);
  }
}

/** Pitched roof seen from the front: shingle rows, ridge cap, eave shadow. */
function pitchedRoof(ctx: Ctx, x: number, y: number, w: number, h: number, colors: readonly string[], seed: number, rowH = 4) {
  const [base, dark, light] = colors;
  rect(ctx, x, y, w, h, base);
  const r = rand(seed);
  for (let ry = y + 4; ry < y + h - 1; ry += rowH) {
    rect(ctx, x, ry, w, 1, dark);
    const off = ((ry - y) / rowH) % 2 ? 3 : 0;
    for (let sx = x + off; sx < x + w; sx += 6) px(ctx, sx, ry - 1, dark);
    if (r() < 0.5) px(ctx, x + Math.floor(r() * w), ry - 2, light);
  }
  rect(ctx, x, y, w, 3, light);
  rect(ctx, x, y + 3, w, 1, dark);
  if (h > 34) hipRoof(ctx, x, y, w, h, colors, rowH);
  rect(ctx, x, y + h - 2, w, 2, dark);
}

/**
 * Deep roofs read as a hip roof: a far slope above the ridge, the near slope
 * below it, and shaded triangular hips at both ends.
 */
function hipRoof(ctx: Ctx, x: number, y: number, w: number, h: number, colors: readonly string[], rowH: number) {
  const [base, dark, light] = colors;
  const ridge = y + Math.round(h * 0.34);
  const hip = Math.min(Math.floor(w / 3), Math.round(h * 0.6));
  const bottom = y + h - 2;
  for (let yy = y; yy < bottom; yy++) {
    const t = yy < ridge ? (ridge - yy) / (ridge - y) : (yy - ridge) / (bottom - ridge);
    const inset = Math.round(hip * (1 - t));
    const slope = yy < ridge ? light : base;
    const line = yy < ridge ? (ridge - yy) % rowH === 0 : (yy - ridge) % rowH === 0 && yy > ridge;
    rect(ctx, x, yy, inset, 1, dark);
    rect(ctx, x + w - inset, yy, inset, 1, light);
    rect(ctx, x + inset, yy, w - inset * 2, 1, line ? (yy < ridge ? base : dark) : slope);
    // hip seams
    if (inset > 0) {
      px(ctx, x + inset, yy, dark);
      px(ctx, x + w - inset - 1, yy, dark);
    }
  }
  rect(ctx, x + hip, ridge - 1, w - hip * 2, 1, dark);
  rect(ctx, x + hip, ridge, w - hip * 2, 2, light);
  rect(ctx, x + hip, ridge + 2, w - hip * 2, 1, dark);
}

/** Small white cupola with a dark cap, sitting on a ridge. */
function cupola(ctx: Ctx, cx: number, ridgeY: number) {
  rect(ctx, cx - 5, ridgeY - 10, 10, 11, P.trim);
  rect(ctx, cx - 5, ridgeY - 10, 1, 11, P.outline);
  rect(ctx, cx + 4, ridgeY - 10, 1, 11, P.outline);
  rect(ctx, cx - 3, ridgeY - 7, 2, 5, P.glassDark);
  rect(ctx, cx + 1, ridgeY - 7, 2, 5, P.glassDark);
  for (let i = 0; i < 6; i++) rect(ctx, cx - 6 + i, ridgeY - 11 - i, 12 - i * 2, 1, '#4f6a7a');
  px(ctx, cx, ridgeY - 18, P.outline);
  px(ctx, cx, ridgeY - 19, '#e8c25a');
}

function shadowUnder(ctx: Ctx, x: number, y: number, w: number) {
  rect(ctx, x, y, w, 2, 'rgba(40, 28, 22, 0.25)');
  rect(ctx, x, y + 2, w, 1, 'rgba(40, 28, 22, 0.12)');
}

function drawHouse(ctx: Ctx, s: BuildingSpec, W: number, base: number) {
  const r = rand(s.seed);
  const [siding, sidingShade] = SIDING[Math.floor(r() * SIDING.length)];
  const roof = ROOF_COLORS[s.roof];
  const wallH = Math.min(30, Math.max(20, s.h * T - 12));
  const wallTop = base - wallH;
  const x0 = PAD;
  // Siding with lap lines, corner trim and a stone foundation.
  rect(ctx, x0, wallTop, W, wallH, siding);
  for (let y = wallTop + 3; y < base - 3; y += 3) rect(ctx, x0, y, W, 1, sidingShade);
  rect(ctx, x0, wallTop, 2, wallH, P.trim);
  rect(ctx, x0 + W - 2, wallTop, 2, wallH, P.trim);
  rect(ctx, x0, base - 3, W, 3, P.stoneDark);
  rect(ctx, x0, base - 3, W, 1, P.stone);
  // Roof (with eave overhang) covers everything above the wall.
  pitchedRoof(ctx, x0 - 3, 1, W + 6, wallTop + 2, roof, s.seed);
  shadowUnder(ctx, x0, wallTop + 2, W);
  // Chimney.
  if (r() < 0.7 && W >= 48) {
    const cx = x0 + Math.floor(W * (r() < 0.5 ? 0.22 : 0.72));
    rect(ctx, cx, 0, 7, 11, P.brick);
    rect(ctx, cx, 0, 7, 2, P.brickDark);
    rect(ctx, cx + 5, 2, 2, 9, P.brickDark);
    rect(ctx, cx - 1, 0, 9, 1, P.stoneDark);
  }
  // Dormer window on bigger roofs.
  if (wallTop > 26 && W >= 48 && r() < 0.6) {
    const dx = x0 + Math.floor(W / 2) - 6;
    const dy = Math.max(6, wallTop - 18);
    rect(ctx, dx, dy + 4, 12, 11, siding);
    for (let i = 0; i < 7; i++) rect(ctx, dx - 1 + i, dy + 4 - i * 0.6, 14 - i * 2, 1, roof[1]);
    window_(ctx, dx + 3, dy + 7, 6, 6);
  }
  // Windows either side of the door.
  const doorX = s.doorCol !== null ? x0 + s.doorCol * T + 8 : null;
  const shutter = r() < 0.6 ? roof[1] : undefined;
  const slots = Math.max(1, Math.floor(W / 22));
  for (let i = 0; i < slots; i++) {
    const cx = x0 + Math.round(((i + 0.5) * W) / slots);
    if (doorX !== null && Math.abs(cx - doorX) < 12) continue;
    window_(ctx, cx - 4, wallTop + 7, 8, Math.min(9, wallH - 14), shutter);
    if (r() < 0.45) flowerBox(ctx, cx - 5, wallTop + 7 + Math.min(9, wallH - 14) + 2, 10, s.seed + i);
  }
  if (doorX !== null) door(ctx, doorX, base, roof[1]);
}

function drawShop(ctx: Ctx, s: BuildingSpec, W: number, base: number, total: number) {
  const r = rand(s.seed);
  const [brick, brickDark, mortar] = FACADE_BRICK[Math.floor(r() * FACADE_BRICK.length)];
  const wallH = Math.min(46, Math.max(28, total - 12));
  const wallTop = base - wallH;
  const x0 = PAD;
  if (r() < 0.5) {
    // Pitched roof behind a shopfront.
    const keys = Object.keys(ROOF_COLORS) as Array<keyof typeof ROOF_COLORS>;
    pitchedRoof(ctx, x0 - 3, 1, W + 6, wallTop + 1, ROOF_COLORS[keys[Math.floor(r() * keys.length)]], s.seed);
  } else {
    // Flat roof seen from above: membrane panels, parapet, a vent or skylight.
    rect(ctx, x0 - 1, 1, W + 2, wallTop, '#9a8c7c');
    for (let y = 6; y < wallTop; y += 8) rect(ctx, x0, y, W, 1, '#8a7c6d');
    for (let x = x0 + 10; x < x0 + W; x += 16) rect(ctx, x, 3, 1, wallTop - 3, '#8a7c6d');
    for (let i = 0; i < (W * wallTop) / 60; i++) px(ctx, x0 + Math.floor(r() * W), 2 + Math.floor(r() * (wallTop - 2)), '#a99b8b');
    rect(ctx, x0 - 1, 1, W + 2, 3, P.stoneLight);
    rect(ctx, x0 - 1, 3, W + 2, 1, P.stoneDark);
    rect(ctx, x0 - 1, 1, 3, wallTop, P.stoneLight);
    rect(ctx, x0 + W - 2, 1, 3, wallTop, P.stoneLight);
    if (W >= 48 && wallTop > 16) {
      const ax = x0 + Math.floor(r() * (W - 20)) + 5;
      const ay = 6 + Math.floor(r() * Math.max(1, wallTop - 18));
      if (r() < 0.5) {
        rect(ctx, ax, ay, 10, 7, P.stone);
        rect(ctx, ax, ay + 6, 10, 1, P.stoneDark);
        rect(ctx, ax + 2, ay + 1, 6, 3, P.stoneDark);
      } else {
        rect(ctx, ax, ay, 12, 8, P.trim);
        rect(ctx, ax + 1, ay + 1, 10, 6, P.glass);
        rect(ctx, ax + 1, ay + 1, 4, 2, P.glassLight);
      }
    }
  }
  // Brick facade.
  rect(ctx, x0, wallTop, W, wallH, brick);
  for (let y = wallTop + 2; y < base; y += 3) {
    rect(ctx, x0, y, W, 1, mortar);
    const off = ((y - wallTop) / 3) % 2 ? 3 : 0;
    for (let x = x0 + off; x < x0 + W; x += 6) px(ctx, x, y - 1, brickDark);
  }
  // Cornice.
  rect(ctx, x0 - 2, wallTop - 1, W + 4, 4, P.trim);
  rect(ctx, x0 - 2, wallTop + 3, W + 4, 1, P.trimShade);
  for (let x = x0; x < x0 + W; x += 3) px(ctx, x, wallTop + 2, P.stoneDark);
  shadowUnder(ctx, x0, wallTop + 4, W);
  // Upper floor windows.
  const storefrontH = 19;
  const upperTop = wallTop + 7;
  if (base - storefrontH - 9 - upperTop >= 10) {
    const n = Math.max(1, Math.floor(W / 13));
    for (let i = 0; i < n; i++) {
      const cx = x0 + Math.round(((i + 0.5) * W) / n);
      window_(ctx, cx - 3, upperTop, 6, Math.min(12, base - storefrontH - 12 - upperTop), undefined, true);
    }
  }
  // Ground floor storefront: display windows, door, awning, sign.
  const sfTop = base - storefrontH;
  rect(ctx, x0 + 2, sfTop, W - 4, storefrontH - 1, P.woodDark);
  const doorX = s.doorCol !== null ? x0 + s.doorCol * T + 8 : x0 + W / 2;
  for (const [a, b] of [[x0 + 4, doorX - 7], [doorX + 7, x0 + W - 4]]) {
    if (b - a < 4) continue;
    rect(ctx, a, sfTop + 3, b - a, 11, P.glass);
    rect(ctx, a, sfTop + 11, b - a, 3, P.glassDark);
    for (let gx = a + 2; gx < b - 2; gx += 5) px(ctx, gx, sfTop + 4, P.glassLight);
    rect(ctx, a, sfTop + 14, b - a, 3, P.wood);
  }
  if (s.doorCol !== null) door(ctx, doorX, base, P.woodDark, 8, 15, true);
  if (s.awning) {
    const [c1, c2] = AWNINGS[s.awning];
    const ay = sfTop - 4;
    for (let x = x0; x < x0 + W; x++) {
      const c = Math.floor((x - x0) / 4) % 2 ? c2 : c1;
      rect(ctx, x, ay, 1, 6, c);
      if ((x - x0) % 4 === 1 || (x - x0) % 4 === 2) px(ctx, x, ay + 6, c);
    }
    rect(ctx, x0, ay, W, 1, 'rgba(0,0,0,0.25)');
    rect(ctx, x0 + 1, ay + 7, W - 2, 2, 'rgba(40, 28, 22, 0.22)');
  }
  if (s.sign) sign(ctx, x0 + W / 2, Math.max(wallTop + 5, sfTop - 17), s.sign);
}

function drawCivic(ctx: Ctx, s: BuildingSpec, W: number, base: number) {
  const roof = ROOF_COLORS[s.roof];
  const wallH = Math.min(38, Math.max(24, s.h * T - 10));
  const wallTop = base - wallH;
  const x0 = PAD;
  rect(ctx, x0, wallTop, W, wallH, P.stoneLight);
  for (let y = wallTop + 4; y < base; y += 5) rect(ctx, x0, y, W, 1, P.stone);
  pitchedRoof(ctx, x0 - 3, 1, W + 6, wallTop + 2, roof, s.seed, 3);
  const ridgeY = 1 + Math.round((wallTop + 2) * 0.34);
  if (wallTop + 2 > 34 && ridgeY >= 20 && W >= 48) cupola(ctx, x0 + W / 2, ridgeY);
  shadowUnder(ctx, x0, wallTop + 2, W);
  // Pediment over the entrance.
  const doorX = s.doorCol !== null ? x0 + s.doorCol * T + 8 : x0 + W / 2;
  if (W >= 48) {
    const pw = Math.min(W - 8, 44);
    for (let i = 0; i < 9; i++) {
      const rw = Math.max(2, Math.round((pw * (i + 1)) / 9));
      rect(ctx, doorX - rw / 2, wallTop - 8 + i, rw, 1, i === 8 ? P.stoneDark : P.trim);
      if (i > 0) {
        px(ctx, doorX - rw / 2, wallTop - 8 + i, P.stoneDark);
        px(ctx, doorX + rw / 2 - 1, wallTop - 8 + i, P.stoneDark);
      }
    }
  }
  // Columns.
  for (let cx = x0 + 4; cx < x0 + W - 4; cx += 11) {
    if (Math.abs(cx + 2 - doorX) < 8) continue;
    rect(ctx, cx, wallTop + 4, 4, wallH - 7, P.trim);
    rect(ctx, cx + 3, wallTop + 4, 1, wallH - 7, P.trimShade);
    rect(ctx, cx - 1, wallTop + 3, 6, 2, P.trim);
    if (cx + 11 < x0 + W - 4 && Math.abs(cx + 8 - doorX) > 8) window_(ctx, cx + 6, wallTop + 8, 3, Math.min(14, wallH - 16));
  }
  if (s.sign && W >= 40) sign(ctx, doorX, wallTop - 1, s.sign);
  if (s.doorCol !== null) {
    door(ctx, doorX, base, P.woodDark, 12, 17);
    rect(ctx, doorX - 10, base, 20, 2, P.stoneLight);
  }
}

function drawSchool(ctx: Ctx, s: BuildingSpec, W: number, base: number) {
  const roof = ROOF_COLORS[s.roof];
  const wallH = Math.min(34, Math.max(22, s.h * T - 10));
  const wallTop = base - wallH;
  const x0 = PAD;
  rect(ctx, x0, wallTop, W, wallH, P.brick);
  for (let y = wallTop + 2; y < base; y += 3) rect(ctx, x0, y, W, 1, P.brickDark);
  rect(ctx, x0, base - 3, W, 3, P.stone);
  pitchedRoof(ctx, x0 - 3, 1, W + 6, wallTop + 2, roof, s.seed);
  shadowUnder(ctx, x0, wallTop + 2, W);
  // Bell cupola.
  const cx = x0 + Math.floor(W / 2);
  rect(ctx, cx - 5, 0, 10, 8, P.trim);
  rect(ctx, cx - 3, 2, 6, 4, P.woodDark);
  px(ctx, cx, 4, P.flowerYellow);
  const doorX = s.doorCol !== null ? x0 + s.doorCol * T + 8 : cx;
  for (let wx = x0 + 6; wx < x0 + W - 10; wx += 12) {
    if (Math.abs(wx + 4 - doorX) < 10) continue;
    window_(ctx, wx, wallTop + 7, 8, Math.min(10, wallH - 14));
  }
  if (s.doorCol !== null) door(ctx, doorX, base, '#3f6aa0', 10, 16);
}

function drawChapel(ctx: Ctx, s: BuildingSpec, W: number, base: number) {
  const roof = ROOF_COLORS[s.roof];
  const wallH = Math.min(32, Math.max(22, s.h * T - 12));
  const wallTop = base - wallH;
  const x0 = PAD;
  rect(ctx, x0, wallTop, W, wallH, '#f4f1e8');
  for (let y = wallTop + 3; y < base - 2; y += 3) rect(ctx, x0, y, W, 1, '#dcd7c8');
  pitchedRoof(ctx, x0 - 3, STEEPLE + 1, W + 6, wallTop - STEEPLE + 2, roof, s.seed, 3);
  shadowUnder(ctx, x0, wallTop + 2, W);
  // Steeple: tower, louvered belfry, spire.
  const cx = x0 + Math.floor(W / 2);
  rect(ctx, cx - 6, 18, 12, STEEPLE + 6, '#f4f1e8');
  rect(ctx, cx + 4, 18, 2, STEEPLE + 6, '#dcd7c8');
  rect(ctx, cx - 3, 24, 6, 8, P.woodDark);
  for (let y = 25; y < 32; y += 2) rect(ctx, cx - 3, y, 6, 1, P.wood);
  for (let i = 0; i < 16; i++) rect(ctx, cx - 7 + i * 0.44, 18 - i, 14 - i * 0.88, 1, i < 2 ? roof[1] : roof[0]);
  rect(ctx, cx, 0, 1, 4, P.iron);
  rect(ctx, cx - 1, 1, 3, 1, P.iron);
  const doorX = s.doorCol !== null ? x0 + s.doorCol * T + 8 : cx;
  for (let wx = x0 + 5; wx < x0 + W - 8; wx += 12) {
    if (Math.abs(wx + 3 - doorX) < 10) continue;
    window_(ctx, wx, wallTop + 6, 6, Math.min(13, wallH - 12), undefined, true);
  }
  if (s.doorCol !== null) door(ctx, doorX, base, '#8a3f3a', 12, 17);
}

function drawBarn(ctx: Ctx, s: BuildingSpec, W: number, base: number) {
  const wallH = Math.min(34, Math.max(24, s.h * T - 10));
  const wallTop = base - wallH;
  const x0 = PAD;
  rect(ctx, x0, wallTop, W, wallH, '#b8483a');
  for (let x = x0 + 3; x < x0 + W; x += 4) rect(ctx, x, wallTop, 1, wallH, '#9c3a2f');
  rect(ctx, x0, wallTop, W, 2, P.trim);
  rect(ctx, x0, wallTop, 2, wallH, P.trim);
  rect(ctx, x0 + W - 2, wallTop, 2, wallH, P.trim);
  pitchedRoof(ctx, x0 - 3, 1, W + 6, wallTop + 2, ['#6d5a52', '#574740', '#857069'], s.seed);
  shadowUnder(ctx, x0, wallTop + 2, W);
  const cx = s.doorCol !== null ? x0 + s.doorCol * T + 8 : x0 + W / 2;
  rect(ctx, cx - 10, base - 20, 20, 20, '#9c3a2f');
  rect(ctx, cx - 10, base - 20, 20, 2, P.trim);
  rect(ctx, cx - 10, base - 20, 2, 20, P.trim);
  rect(ctx, cx + 8, base - 20, 2, 20, P.trim);
  rect(ctx, cx - 1, base - 20, 2, 20, P.trim);
  for (let i = 0; i < 18; i++) {
    px(ctx, cx - 9 + i / 2, base - 19 + i, P.trim);
    px(ctx, cx + 8 - i / 2, base - 19 + i, P.trim);
  }
}

function drawShed(ctx: Ctx, s: BuildingSpec, W: number, base: number) {
  const wallH = Math.min(22, Math.max(16, s.h * T - 10));
  const wallTop = base - wallH;
  const x0 = PAD;
  rect(ctx, x0, wallTop, W, wallH, P.wood);
  for (let x = x0 + 3; x < x0 + W; x += 4) rect(ctx, x, wallTop, 1, wallH, P.woodDark);
  pitchedRoof(ctx, x0 - 3, 1, W + 6, wallTop + 2, ROOF_COLORS[s.roof], s.seed);
  shadowUnder(ctx, x0, wallTop + 2, W);
  if (s.doorCol !== null) {
    const cx = x0 + s.doorCol * T + 8;
    rect(ctx, cx - 5, base - 14, 10, 14, P.woodDark);
    rect(ctx, cx - 5, base - 14, 10, 1, P.woodLight);
  }
}

export function drawBuildingArt(spec: BuildingSpec): BuildingArt {
  const W = spec.w * T;
  const Hf = spec.h * T;
  const rise = RISE[spec.style] + (spec.style === 'chapel' ? STEEPLE : 0);
  const { canvas, ctx } = makeCanvas(W + PAD * 2, Hf + rise + BOTTOM);
  const base = rise + Hf; // footprint bottom edge in canvas coords
  switch (spec.style) {
    case 'house':
      drawHouse(ctx, spec, W, base);
      break;
    case 'shop':
      drawShop(ctx, spec, W, base, Hf + rise);
      break;
    case 'civic':
      drawCivic(ctx, spec, W, base);
      break;
    case 'school':
      drawSchool(ctx, spec, W, base);
      break;
    case 'chapel':
      drawChapel(ctx, spec, W, base);
      break;
    case 'barn':
      drawBarn(ctx, spec, W, base);
      break;
    case 'shed':
      drawShed(ctx, spec, W, base);
      break;
  }
  outline(ctx, P.outline, 0, 0, canvas.width, base);
  // Soft contact shadow on the ground in front.
  rect(ctx, PAD, base, W, 2, 'rgba(40, 28, 22, 0.18)');
  return { canvas, offsetX: -PAD, offsetY: -rise };
}
