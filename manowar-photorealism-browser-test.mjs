import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { manowarOffset as at } from './manowar-layout.js';
const port = 4271, base = `http://127.0.0.1:${port}`, shots = process.env.SHOT_DIR;
if (shots) await mkdir(shots, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', process.env.MANOWAR_DIST ?? 'dist'], { stdio: 'ignore' });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'] });
const errors = [];
async function open(viewport, scene, mobile = false) {
  const p = await b.newPage({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(base + `/?test&software&start=manowar&scene=${scene}`);
  await p.waitForFunction(() => window.__walk?.draws > 0);
  assert.equal(await p.evaluate(() => window.__walk.region), 'manowar');
  return p;
}
try {
  for (const [scene, name] of [['noon', 'pub-photo-noon'], ['night', 'pub-photo-night'], ['rain', 'pub-photo-rain']]) {
    const p = await open({ width: 1000, height: 650 }, scene);
    await p.evaluate(([x, z]) => window.__setWalkFixture(x + 26, z + 16, -1.05, 0.06), [at.x, at.z]);
    await p.waitForTimeout(600);
    if (shots) await p.screenshot({ path: `${shots}/${name}-desktop.png` });
    const state = await p.evaluate(() => window.__walk);
    assert.ok(state.draws > 0 && state.triangles > 0);
    await p.close();
  }
  const phone = await open({ width: 390, height: 740 }, 'night', true);
  await phone.evaluate(([x, z]) => window.__setWalkFixture(x + 24, z + 12, -1.15, 0.05), [at.x, at.z]);
  await phone.waitForTimeout(600);
  if (shots) await phone.screenshot({ path: `${shots}/pub-photo-night-phone.png` });
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('PASS Man O War photorealism noon, night, rain desktop and night phone, no page errors');
} finally { await b.close(); server.kill(); }
