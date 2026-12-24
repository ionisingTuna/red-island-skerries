import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST = path.resolve('dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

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
  // Desktop 1280x720
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') { console.log('CONSOLE_ERR:', m.text()); errors.push(m.text()); } });
    page.on('pageerror', (e) => { console.log('PAGE_ERR:', e); errors.push(String(e)); });

    await page.goto(`${baseUrl}/?test=1&graphics=fast&scene=night`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__walk), { timeout: 25000 });
    await page.waitForTimeout(600);

    // 1. Original-4: waypoint arrow + clear
    await page.click('#mapButton');
    await page.waitForSelector('#mapDialog[open]');
    const firstWp = page.locator('#mapActions button:visible').first(); console.log('WP:', await firstWp.textContent());
    await firstWp.click(); await page.waitForTimeout(250); console.log('TARGET:', await page.evaluate(() => ({ hidden: document.getElementById('target').hidden, text: document.getElementById('target').textContent, errors: [] })));
    await page.waitForFunction(() => !document.getElementById('target').hidden);
    if (await page.locator('#mapDialog[open]').count()) { await page.click('#closeMap'); }
    await page.waitForFunction(() => window.__walk.modal === false);
    const arrowTransform = await page.locator('#targetArrow').evaluate((el) => el.style.transform);
    assert.match(arrowTransform, /rotate\(/, 'targetArrow must rotate');

    // 2. Slice A #4: lookout zoom toggle (Z key + button aria-pressed)
    const fovBefore = await page.evaluate(() => window.__walk.fov);
    console.log("PRE_ZOOM:", await page.evaluate(() => ({ modal: window.__walk.modal, fov: window.__walk.fov, active: window.__walk.lookoutActive })));
    const f0 = await page.evaluate(() => window.__walk.frames);
    await page.click('#lookoutButton');
    await page.waitForFunction((n) => window.__walk.frames >= n + 3 && window.__walk.fov < 50, f0, { timeout: 20000 });
    console.log("NOTICE:", await page.textContent("#notice"), "PRESSED:", await page.getAttribute("#lookoutButton", "aria-pressed"), "POST_ZOOM:", await page.evaluate(() => ({ modal: window.__walk.modal, fov: window.__walk.fov, active: window.__walk.lookoutActive })));
    const afterZoom = await page.evaluate(() => ({
      active: window.__walk.lookoutActive,
      fov: window.__walk.fov,
      pressed: document.getElementById('lookoutButton').getAttribute('aria-pressed'),
    }));
    assert.equal(afterZoom.active, true, 'lookout zoom should activate');
    assert.equal(afterZoom.pressed, 'true', 'lookoutButton aria-pressed=true');
    assert.ok(afterZoom.fov < fovBefore - 5, `fov should narrow: ${fovBefore} -> ${afterZoom.fov}`);

    // Turn off zoom for clean screenshot
    const f1 = await page.evaluate(() => window.__walk.frames);
    await page.click('#lookoutButton');
    await page.waitForFunction((n) => window.__walk.frames >= n + 2 && !window.__walk.lookoutActive, f1, { timeout: 20000 });

    // 3. Slice A #2: mood cycle (night -> noon)
    const f2 = await page.evaluate(() => window.__walk.frames);
    await page.keyboard.press('t');
    await page.waitForFunction((n) => window.__walk.frames >= n + 1 && window.__walk.scene === 'noon', f2, { timeout: 20000 });
    const moodScene = await page.evaluate(() => window.__walk.scene);
    assert.equal(moodScene, 'noon', `expected night -> noon mood cycle, got ${moodScene}`);

    // 4. Slice A #19: save current favourite spot inside map dialog
    await page.click('#mapButton');
    await page.waitForSelector('#mapDialog[open]');
    await page.locator('.spot-tools summary').click();
    await page.click('#saveSpotButton');
    await page.waitForFunction(() => document.querySelectorAll('#favouriteList .favourite-item').length === 1);

    // 5. Slice A #1: shareable spot link format
    const spotLink = await page.evaluate(() => window.__walk.spotLink);
    assert.match(spotLink, /\?x=.*&z=.*light=noon/, `invalid spotLink: ${spotLink}`);

    await page.screenshot({ path: '/downloads/ri-slice-a-desktop-map.png' });
    await page.click('#closeMap');
    await page.click('#clearTarget');
    assert.equal(await page.locator('#target').isHidden(), true, 'clearTarget should hide #target');
    assert.equal(errors.length, 0, `desktop console/page errors: ${errors.join('; ')}`);

    await page.screenshot({ path: '/downloads/ri-slice-a-desktop-noon.png' });
    console.log('DESKTOP PASS:', { arrowTransform, fovBefore, afterZoom, moodScene, spotLink });
    await ctx.close();
  }

  // Mobile 390x740
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 740 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));

    // Open with a deep-linked golden hour viewpoint!
    await page.goto(`${baseUrl}/?test=1&graphics=fast&light=golden&yaw=0.6`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__walk), { timeout: 25000 });
    await page.waitForTimeout(600);

    const state = await page.evaluate(() => ({
      scene: window.__walk.scene,
      fov: window.__walk.fov,
      lookoutRect: document.getElementById('lookoutButton')?.getBoundingClientRect().toJSON(),
      vw: window.innerWidth,
      moveRect: document.getElementById('movementActions')?.getBoundingClientRect().toJSON(),
    }));
    assert.equal(state.scene, 'golden', 'deep link light=golden should apply');
    assert.ok(state.lookoutRect && state.lookoutRect.right <= state.vw + 1, 'lookoutButton fits viewport');

    // Toggle zoom button via tap
    const fm0 = await page.evaluate(() => window.__walk.frames);
    await page.tap('#lookoutButton');
    await page.waitForFunction((n) => window.__walk.frames >= n + 3 && window.__walk.lookoutActive, fm0, { timeout: 20000 });
    const zoomed = await page.evaluate(() => ({
      active: window.__walk.lookoutActive,
      fov: window.__walk.fov,
    }));
    assert.equal(zoomed.active, true, 'mobile lookout zoom activates');
    assert.ok(zoomed.fov < state.fov - 5, 'mobile fov narrows on zoom');

    await page.screenshot({ path: '/downloads/ri-slice-a-mobile-golden.png' });
    assert.equal(errors.length, 0, `mobile console/page errors: ${errors.join('; ')}`);
    console.log('MOBILE PASS:', { state, zoomed });
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
