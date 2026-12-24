import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const port = 4181;
const url = `http://127.0.0.1:${port}`;
const server = spawn('./node_modules/.bin/vite', [ 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd: '/tmp/ri-four',
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('Preview server timed out');
}

const errors = [];
try {
  await waitForServer();
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));

  // Deep link right near the outer pier looking across the bollards (#16) in golden hour!
  await page.goto(`${url}/?test=1&graphics=fast&light=golden&x=-294&z=-174&yaw=2.2`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__walk, { timeout: 45000 });
  // Wait for lazy chunks to resolve
  await page.waitForFunction(() => window.__walk?.coastalExtras?.loaded === true && window.__walk?.harbourPropsLoaded === true, { timeout: 30000 });
  const startFrame = await page.evaluate(() => window.__walk.frames);
  await page.waitForFunction(n => window.__walk.frames >= n, startFrame + 4, { timeout: 45000 });

  const state = await page.evaluate(() => ({
    scene: window.__walk.scene,
    pos: window.__walk.pos,
    harbourPropsLoaded: window.__walk.harbourPropsLoaded,
    coastalExtras: window.__walk.coastalExtras,
  }));
  await page.screenshot({ path: '/downloads/ri-pier-lazy-desktop.png', timeout: 25000 });

  await ctx.close();
  // Mobile quick check
  const mctx = await browser.newContext({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true });
  const mp = await mctx.newPage();
  mp.on('console', m => { if (m.type() === 'error') errors.push(`mobile console: ${m.text()}`); });
  mp.on('pageerror', e => errors.push(`mobile pageerror: ${e.message}`));
  await mp.goto(`${url}/?test=1&graphics=fast&light=golden&x=-294&z=-174&yaw=2.2`, { waitUntil: 'domcontentloaded' });
  await mp.waitForFunction(() => window.__walk?.coastalExtras?.loaded === true && window.__walk?.harbourPropsLoaded === true, { timeout: 45000 });
  const mStart = await mp.evaluate(() => window.__walk.frames);
  await mp.waitForFunction(n => window.__walk.frames >= n, mStart + 3, { timeout: 45000 });
  const mobState = await mp.evaluate(() => ({
    scene: window.__walk.scene,
    harbourPropsLoaded: window.__walk.harbourPropsLoaded,
    coastalExtras: window.__walk.coastalExtras,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
  }));
  await mp.screenshot({ path: '/downloads/ri-pier-lazy-mobile.png', timeout: 25000 });

  await browser.close();
  console.log(JSON.stringify({ desktop: state, mobile: mobState, errors }, null, 2));
  if (errors.length) process.exitCode = 1;
  if (!state.coastalExtras?.pierClusters || state.coastalExtras.pierClusters < 1) process.exitCode = 1;
  if (!mobState.coastalExtras?.pierClusters || mobState.coastalExtras.pierClusters < 1) process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}
