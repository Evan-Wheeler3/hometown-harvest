/**
 * Player sprite sheet: 16x32 frames. Rows = down, up, left, right; columns =
 * stand, step A, stand, step B. Drawn from pixel maps, then outlined.
 */
import { ellipse, makeCanvas, outline, pixelMap } from './draw.ts';
import { P } from './palette.ts';

export const PLAYER_FRAME_W = 16;
export const PLAYER_FRAME_H = 32;
export const PLAYER_DIRS = ['down', 'up', 'left', 'right'] as const;
export type Dir = (typeof PLAYER_DIRS)[number];
export const PLAYER_FRAMES_PER_DIR = 4;

const COLORS: Record<string, string> = {
  h: '#7a4a2a', // hair
  H: '#5a3420',
  L: '#9c653b',
  s: '#f2c8a0', // skin
  S: '#dca580',
  e: '#3b2a25',
  c: '#eda08f',
  t: '#f3ead2', // shirt
  T: '#d9cba8',
  b: '#4f8fa0', // overalls
  B: '#3d7080',
  k: '#e8c860',
  p: '#7a5236', // boots
  P: '#56382a',
};

// Upper bodies (head + torso), rows 6..25. Legs are added per frame.
const DOWN = [
  '......hhhh......',
  '....hhhLLhhh....',
  '...hhhhhLLhhh...',
  '...hhhhhhhhhh...',
  '...hhHhhhhHhh...',
  '...hHssssssHh...',
  '...hssssssssh...',
  '...hsessssesh...',
  '...hcssssssch...',
  '....SssSSssS....',
  '.....tSSSSt.....',
  '...tttttttttt...',
  '..ttbbttttbbtt..',
  '..tTbbbbbbbbTt..',
  '..tTbbbkkbbbTt..',
  '..sTbbbbbbbbTs..',
  '..s.bbbbbbbb.s..',
  '....bbbbbbbb....',
  '....bbbBBbbb....',
];

const UP = [
  '......hhhh......',
  '....hhhhhhhh....',
  '...hhhhhLLhhh...',
  '...hhhhhhhhhh...',
  '...hhhhhhhhhh...',
  '...hhhhhhhhhh...',
  '...hHhhhhhhHh...',
  '...hhHhhhhHhh...',
  '....hhHHHHhh....',
  '....SsssssSS....',
  '.....tssssT.....',
  '...tttttttttt...',
  '..ttbbttttbbtt..',
  '..tTtbbttbbtTt..',
  '..tTttbbbbttTt..',
  '..sTbbbbbbbbTs..',
  '..s.bbbbbbbb.s..',
  '....bbbbbbbb....',
  '....bbbBBbbb....',
];

const LEFT = [
  '.......hhhh.....',
  '.....hhhhLhh....',
  '....hhhhhhLhh...',
  '....hhhhhhhhh...',
  '....hHhhhhhhh...',
  '....sssHhhhhh...',
  '...ssssshhhhh...',
  '...sessshhhh....',
  '...scsssShhh....',
  '....SssssSh.....',
  '.....tSSSt......',
  '.....ttttttt....',
  '....tttbbbtt....',
  '....ttbbbbbt....',
  '....tbbtbbbb....',
  '....bbbsbbbb....',
  '....bbbbbbbb....',
  '.....bbbbbb.....',
  '.....bbbbbb.....',
];

const LEGS_FRONT: Record<string, string[]> = {
  stand: ['....bbb..bbb....', '....BBB..BBB....', '....ppp..ppp....', '....PPP..PPP....'],
  stepA: ['....bbb..bbb....', '....BBB..ppp....', '....ppp..PPP....', '....PPP.........'],
  stepB: ['....bbb..bbb....', '....ppp..BBB....', '....PPP..ppp....', '.........PPP....'],
};

const LEGS_SIDE: Record<string, string[]> = {
  stand: ['.....bbbbbb.....', '.....BBB.BB.....', '....ppp.ppp.....', '....PPP.PPP.....'],
  stepA: ['....bbb..bbb....', '...BBB....BBB...', '...ppp....ppp...', '...PPP....PPP...'],
  stepB: ['.....bbbbb......', '.....BBBBB......', '.....ppppp......', '.....PPPPP......'],
};

/** Body rows that bob up a pixel on step frames, and the arm swing. */
function frameRows(dir: Dir, frame: number): string[] {
  const body = dir === 'down' ? DOWN : dir === 'up' ? UP : LEFT;
  const step = frame === 1 ? 'stepA' : frame === 3 ? 'stepB' : 'stand';
  const legs = dir === 'left' || dir === 'right' ? LEGS_SIDE[step] : LEGS_FRONT[step];
  const bob = frame === 1 || frame === 3 ? 1 : 0;
  // 6 empty rows above the head; total 32 rows: 6 + 19 body + 4 legs + 3 spare.
  const rows = [...Array(6 - bob).fill('.'.repeat(16)), ...body, ...Array(bob).fill(body[body.length - 1]), ...legs];
  while (rows.length < 32) rows.push('.'.repeat(16));
  return rows;
}

export function generatePlayer(): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(PLAYER_FRAME_W * PLAYER_FRAMES_PER_DIR, PLAYER_FRAME_H * PLAYER_DIRS.length);
  PLAYER_DIRS.forEach((dir, row) => {
    for (let f = 0; f < PLAYER_FRAMES_PER_DIR; f++) {
      const { canvas: fc, ctx: f2 } = makeCanvas(PLAYER_FRAME_W, PLAYER_FRAME_H);
      pixelMap(f2, 0, 0, frameRows(dir === 'right' ? 'left' : dir, f), COLORS);
      outline(f2, P.outline);
      // Ground shadow under the feet (not outlined).
      f2.globalCompositeOperation = 'destination-over';
      ellipse(f2, 8, 29.5, 5, 1.6, P.shadow);
      f2.globalCompositeOperation = 'source-over';
      const ox = f * PLAYER_FRAME_W;
      const oy = row * PLAYER_FRAME_H;
      if (dir === 'right') {
        ctx.save();
        ctx.translate(ox + PLAYER_FRAME_W, oy);
        ctx.scale(-1, 1);
        ctx.drawImage(fc, 0, 0);
        ctx.restore();
      } else ctx.drawImage(fc, ox, oy);
    }
  });
  return canvas;
}

/** Feet position within a frame (for anchoring): bottom of the boots. */
export const PLAYER_FEET_Y = 29;
