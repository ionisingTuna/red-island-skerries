import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const distDir = '/tmp/ri-four/dist';
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(distDir) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/?test=1&graphics=fast`;

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
  ],
});

try {
  // --- DESKTOP 1280x720 ---
  const dCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const dPage = await dCtx.newPage();
  const dErrors = [];
  dPage.on('pageerror', (e) => dErrors.push(e.message));
  dPage.on('console', (m) => { if (m.type() === 'error') dErrors.push(m.text()); });

  await dPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await dPage.waitForFunction(() => Boolean(window.__walk), { timeout: 30000 });
  await dPage.waitForTimeout(1200);

  // Open map, set waypoint, verify arrow + clear button
  await dPage.click('#mapButton');
  await dPage.waitForSelector('#mapActions button', { timeout: 5000 });
  await dPage.click('#mapActions button >> nth=1');
  await dPage.waitForSelector('#target:not([hidden])', { timeout: 5000 });
  const targetArrowVisible = await dPage.isVisible('#targetArrow');
  const clearTargetVisible = await dPage.isVisible('#clearTarget');
  assert.equal(targetArrowVisible, true, 'targetArrow should be visible when waypoint set');
  assert.equal(clearTargetVisible, true, 'clearTarget should be visible when waypoint set');
  const arrowBefore = await dPage.getAttribute('#targetArrow', 'style');
  const skateCueHidden = await dPage.evaluate(() => document.querySelector('#skateCue')?.hidden === true);
  assert.equal(skateCueHidden, true, 'skateCue must stay hidden while walking');

  await dPage.screenshot({ path: '/downloads/ri-four-desktop-night.png' });

  // Quick clear button hides #target
  await dPage.click('#clearTarget');
  await dPage.waitForFunction(() => document.querySelector('#target')?.hidden === true, { timeout: 3000 });

  assert.deepEqual(dErrors, [], `Desktop errors: ${dErrors.join('; ')}`);
  console.log('PASS desktop 1280x720', { arrowBefore, targetArrowVisible, clearTargetVisible, skateCueHidden });
  await dCtx.close();

  // --- MOBILE 390x740 ---
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true });
  const mPage = await mCtx.newPage();
  const mErrors = [];
  mPage.on('pageerror', (e) => mErrors.push(e.message));
  mPage.on('console', (m) => { if (m.type() === 'error') mErrors.push(m.text()); });

  await mPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await mPage.waitForFunction(() => Boolean(window.__walk), { timeout: 30000 });
  await mPage.waitForTimeout(1200);

  await mPage.click('#mapButton');
  await mPage.waitForSelector('#mapActions button', { timeout: 5000 });
  await mPage.click('#mapActions button >> nth=1');
  await mPage.waitForSelector('#target:not([hidden])', { timeout: 5000 });

  const bounds = await mPage.evaluate(() => {
    const r = document.querySelector('#target').getBoundingClientRect();
    return { left: r.left, right: r.right, width: r.width, vw: window.innerWidth };
  });
  assert.ok(bounds.left >= 0 && bounds.right <= bounds.vw, `Mobile #target overflow: ${JSON.stringify(bounds)}`);
  await mPage.screenshot({ path: '/downloads/ri-four-mobile-night.png' });

  await mPage.click('#clearTarget');
  await mPage.waitForFunction(() => document.querySelector('#target')?.hidden === true, { timeout: 3000 });

  assert.deepEqual(mErrors, [], `Mobile errors: ${mErrors.join('; ')}`);
  console.log('PASS mobile 390x740', bounds);
  await mCtx.close();
} finally {
  await browser.close();
  server.close();
}
