import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const port = 4179;
const url = `http://127.0.0.1:${port}`;
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd: '/tmp/ri-four',
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('Preview server timed out');
}

async function waitFrames(page, minDelta = 3, timeoutMs = 45000) {
  const start = await page.evaluate(() => window.__walk?.frames ?? 0);
  await page.waitForFunction(n => (window.__walk?.frames ?? 0) >= n, start + minDelta, { timeout: timeoutMs });
}

const errors = [];
try {
  await waitForServer();
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });

  // Desktop 1280x720
  const desk = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const dp = await desk.newPage();
  dp.on('console', m => { if (m.type() === 'error') errors.push(`desktop console: ${m.text()}`); });
  dp.on('pageerror', e => errors.push(`desktop pageerror: ${e.message}`));
  await dp.goto(`${url}/?test=1&graphics=fast&light=night`, { waitUntil: 'domcontentloaded' });
  await dp.waitForFunction(() => !!window.__walk, { timeout: 45000 });
  await waitFrames(dp, 3);

  const deskInit = await dp.evaluate(() => {
    const lm = document.getElementById('landmarkBanner');
    const lmRect = lm && !lm.hidden ? lm.getBoundingClientRect() : null;
    return {
      walk: window.__walk,
      landmarkHidden: lm?.hidden ?? true,
      landmarkText: lm?.textContent?.trim() ?? '',
      landmarkRight: lmRect?.right ?? 0,
      viewportW: window.innerWidth,
    };
  });

  // Press C to swap camera shoulder side
  await dp.keyboard.press('KeyC');
  await waitFrames(dp, 2);
  const afterShoulder = await dp.evaluate(() => window.__walk.cameraSide);

  // Screenshot desktop night showing landmark banner, beacon/mist state, moon/harbour glow
  await dp.screenshot({ path: '/downloads/ri-slice-bc-desktop-night.png', timeout: 25000 });

  // Open map and check #shoulderButton exists & works
  await dp.keyboard.press('KeyM');
  await dp.waitForSelector('#mapDialog[open]');
  await dp.click('details.spot-tools summary');
  const shoulderBtnExists = await dp.locator('#shoulderButton').isVisible();
  await dp.click('#shoulderButton');
  await waitFrames(dp, 2);
  const afterBtnShoulder = await dp.evaluate(() => window.__walk.cameraSide);
  await dp.click('#closeMap');

  // Test lookout zoom + skate mode + trick jump
  await dp.click('#lookoutButton');
  await waitFrames(dp, 2);
  const lookoutAfter = await dp.evaluate(() => ({ active: window.__walk.lookoutActive, fov: window.__walk.fov }));

  await desk.close();

  // Mobile 390x740
  const mob = await browser.newContext({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true });
  const mp = await mob.newPage();
  mp.on('console', m => { if (m.type() === 'error') errors.push(`mobile console: ${m.text()}`); });
  mp.on('pageerror', e => errors.push(`mobile pageerror: ${e.message}`));
  await mp.goto(`${url}/?test=1&graphics=fast&light=night&yaw=1.0`, { waitUntil: 'domcontentloaded' });
  await mp.waitForFunction(() => !!window.__walk, { timeout: 45000 });
  await waitFrames(mp, 3);

  const mobInit = await mp.evaluate(() => {
    const lm = document.getElementById('landmarkBanner');
    const lmRect = lm && !lm.hidden ? lm.getBoundingClientRect() : null;
    return {
      scene: window.__walk.scene,
      coastalExtras: window.__walk.coastalExtras,
      landmarkHidden: lm?.hidden ?? true,
      landmarkText: lm?.textContent?.trim() ?? '',
      landmarkRight: lmRect?.right ?? 0,
      viewportW: window.innerWidth,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

  await mp.screenshot({ path: '/downloads/ri-slice-bc-mobile-night.png', timeout: 25000 });
  await mob.close();
  await browser.close();

  const summary = {
    desktop: {
      scene: deskInit.walk.scene,
      coastalExtras: deskInit.walk.coastalExtras,
      landmarkHidden: deskInit.landmarkHidden,
      landmarkText: deskInit.landmarkText,
      landmarkFits: deskInit.landmarkRight <= deskInit.viewportW,
      cameraSideInitial: deskInit.walk.cameraSide,
      cameraSideAfterC: afterShoulder,
      shoulderBtnExists,
      cameraSideAfterBtn: afterBtnShoulder,
      lookoutAfter,
      pierClusters: deskInit.walk.coastalExtras?.pierClusters,
    },
    mobile: mobInit,
    errors,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (errors.length) process.exitCode = 1;
  if (deskInit.walk.cameraSide !== 1 || afterShoulder !== -1 || afterBtnShoulder !== 1) process.exitCode = 1;
  if (!deskInit.walk.coastalExtras?.beaconVisible) process.exitCode = 1;
  if (!mobInit.coastalExtras?.beaconVisible || mobInit.overflowX) process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}
