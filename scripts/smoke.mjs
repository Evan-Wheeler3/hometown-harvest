// Headless smoke test: boots the game, starts it, walks, and fails on console errors.
//   node scripts/smoke.mjs [url] [outDir]
// Needs Playwright with Chromium (not a project dependency).
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

// Use a local Playwright if installed, else a global one.
const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require(require.resolve('playwright', { paths: [execSync('npm root -g').toString().trim()] }));
}
const { chromium, devices } = playwright;

const url = process.argv[2] ?? 'http://localhost:5173/';
const outDir = process.argv[3] ?? 'data/preview';
mkdirSync(outDir, { recursive: true });
const errors = [];
const browser = await chromium.launch();

async function run(name, contextOpts, walk) {
  const ctx = await browser.newContext(contextOpts);
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${name}] ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  await page.goto(url);
  await page.waitForFunction(() => window.__game?.scene?.isActive('title'), null, { timeout: 15000 });
  await page.screenshot({ path: `${outDir}/${name}-title.png` });
  await walk.start(page);
  await page.waitForFunction(() => window.__game.scene.isActive('world') && window.__game.scene.isActive('ui'), null, { timeout: 15000 });
  await page.waitForTimeout(800);
  const pos = () =>
    page.evaluate(() => {
      const w = window.__game.scene.getScene('world');
      return { x: Math.round(w.player.x), y: Math.round(w.player.y), chunks: w.chunks.activeChunkCount };
    });
  const before = await pos();
  await page.screenshot({ path: `${outDir}/${name}-start.png` });
  await walk.move(page);
  const after = await pos();
  await page.screenshot({ path: `${outDir}/${name}-walked.png` });
  console.log(`${name}: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
  if (before.x === after.x && before.y === after.y) errors.push(`[${name}] player did not move`);
  await ctx.close();
}

await run(
  'desktop',
  { viewport: { width: 1280, height: 800 } },
  {
    start: (p) => p.keyboard.press('Enter'),
    move: async (p) => {
      await p.keyboard.down('d');
      await p.waitForTimeout(1200);
      await p.keyboard.up('d');
      await p.keyboard.down('s');
      await p.waitForTimeout(800);
      await p.keyboard.up('s');
      await p.keyboard.press('e');
      await p.waitForTimeout(300);
    },
  },
);

await run('phone', { ...devices['iPhone 13'] }, {
  start: async (p) => {
    const c = await p.evaluate(() => window.__game.scene.getScene('title').slotCenters[1]);
    await p.touchscreen.tap(c.x, c.y);
  },
  move: async (p) => {
    // Hold the D-pad's down arrow (toward the field) with a real touch via CDP.
    const cdp = await p.context().newCDPSession(p);
    const pad = await p.evaluate(() => {
      const ui = window.__game.scene.getScene('ui');
      return { x: ui.dpad.x, y: ui.dpad.y, r: ui.dpad.r };
    });
    const pt = { x: pad.x, y: pad.y + pad.r * 0.7 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
    await p.waitForTimeout(1200);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(200);
  },
});

await browser.close();
if (errors.length) {
  console.error('Smoke test failed:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('Smoke test passed.');
