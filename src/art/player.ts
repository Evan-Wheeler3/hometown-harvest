/**
 * Procedural player sprite sheet: 16x24 frames, rows = down, up, left, right,
 * columns = stand, step A, stand, step B.
 */
import { makeCanvas, px, rect } from './draw.ts';
import { P } from './palette.ts';

export const PLAYER_FRAME_W = 16;
export const PLAYER_FRAME_H = 24;
export const PLAYER_DIRS = ['down', 'up', 'left', 'right'] as const;
export type Dir = (typeof PLAYER_DIRS)[number];
export const PLAYER_FRAMES_PER_DIR = 4;

type Ctx = CanvasRenderingContext2D;

function legs(ctx: Ctx, ox: number, oy: number, frame: number, side: boolean) {
  // Leg columns: front-facing has two legs; side view overlaps them.
  const l = side ? 6 : 5;
  const r = side ? 8 : 9;
  const lift = (f: number) => (f === 1 ? 1 : 0);
  const liftL = side ? (frame === 1 ? 1 : 0) : lift(frame);
  const liftR = side ? (frame === 3 ? 1 : 0) : frame === 3 ? 1 : 0;
  const drawLeg = (x: number, up: number, front: boolean) => {
    rect(ctx, ox + x, oy + 18, 2, 4 - up, front ? P.pants : P.pantsDark);
    rect(ctx, ox + x, oy + 22 - up, 2, 2, P.boots);
  };
  drawLeg(r, liftR, !side);
  drawLeg(l, liftL, true);
}

function body(ctx: Ctx, ox: number, oy: number, dir: string, frame: number) {
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  const y = oy - bob;
  const side = dir === 'left' || dir === 'right';
  // Shadow under feet.
  ctx.fillStyle = P.shadow;
  ctx.beginPath();
  ctx.ellipse(ox + 8, oy + 23, 5, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  legs(ctx, ox, oy, frame, side);

  // Torso.
  if (side) {
    rect(ctx, ox + 5, y + 12, 6, 6, P.jacket);
    rect(ctx, ox + 5, y + 17, 6, 1, P.jacketDark);
    // Swinging arm.
    const swing = frame === 1 ? -1 : frame === 3 ? 1 : 0;
    rect(ctx, ox + 7 + swing, y + 12, 2, 5, P.jacketDark);
    px(ctx, ox + 7 + swing, y + 17, P.skin);
  } else {
    rect(ctx, ox + 4, y + 12, 8, 6, P.jacket);
    rect(ctx, ox + 4, y + 17, 8, 1, P.jacketDark);
    if (dir === 'down') {
      rect(ctx, ox + 7, y + 12, 2, 5, P.jacketDark); // zip line
      px(ctx, ox + 7, y + 12, P.beanie); // scarf knot
      px(ctx, ox + 8, y + 12, P.beanie);
    }
    const swingL = frame === 1 ? 1 : 0;
    const swingR = frame === 3 ? 1 : 0;
    rect(ctx, ox + 3, y + 12 + swingL, 1, 5, P.jacketDark);
    rect(ctx, ox + 12, y + 12 + swingR, 1, 5, P.jacketDark);
    px(ctx, ox + 3, y + 17 + swingL, P.skin);
    px(ctx, ox + 12, y + 17 + swingR, P.skin);
  }

  // Head.
  if (dir === 'up') {
    rect(ctx, ox + 4, y + 6, 8, 6, P.hair);
    rect(ctx, ox + 5, y + 11, 6, 1, P.skinShade);
  } else if (side) {
    rect(ctx, ox + 5, y + 6, 6, 6, P.skin);
    rect(ctx, ox + 8, y + 6, 3, 4, P.hair);
    px(ctx, ox + 6, y + 8, P.eye);
    px(ctx, ox + 4, y + 9, P.skin); // nose
    rect(ctx, ox + 5, y + 11, 6, 1, P.skinShade);
  } else {
    rect(ctx, ox + 4, y + 6, 8, 6, P.skin);
    rect(ctx, ox + 4, y + 6, 1, 3, P.hair);
    rect(ctx, ox + 11, y + 6, 1, 3, P.hair);
    px(ctx, ox + 6, y + 8, P.eye);
    px(ctx, ox + 9, y + 8, P.eye);
    px(ctx, ox + 5, y + 10, P.skinShade);
    px(ctx, ox + 10, y + 10, P.skinShade);
    rect(ctx, ox + 7, y + 10, 2, 1, P.skinShade);
  }

  // Knit beanie with a pom.
  rect(ctx, ox + 4, y + 3, 8, 3, P.beanie);
  rect(ctx, ox + 3, y + 5, 10, 2, P.beanieDark);
  rect(ctx, ox + 5, y + 2, 6, 1, P.beanie);
  rect(ctx, ox + 7, y + 0, 2, 2, P.uiText);
  for (let x = 4; x < 12; x += 2) px(ctx, ox + x, y + 4, P.beanieDark);
}

export function generatePlayer(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(PLAYER_FRAME_W * PLAYER_FRAMES_PER_DIR, PLAYER_FRAME_H * PLAYER_DIRS.length);
  PLAYER_DIRS.forEach((dir, row) => {
    for (let f = 0; f < PLAYER_FRAMES_PER_DIR; f++) {
      const ox = f * PLAYER_FRAME_W;
      const oy = row * PLAYER_FRAME_H;
      if (dir === 'right') {
        // Mirror the left-facing frame.
        const { canvas: tmp, ctx: t } = makeCanvas(PLAYER_FRAME_W, PLAYER_FRAME_H);
        body(t, 0, 0, 'left', f);
        ctx.save();
        ctx.translate(ox + PLAYER_FRAME_W, oy);
        ctx.scale(-1, 1);
        ctx.drawImage(tmp, 0, 0);
        ctx.restore();
      } else body(ctx, ox, oy, dir, f);
    }
  });
  return canvas;
}
