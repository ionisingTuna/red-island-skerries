import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
const port = 4397, base = `http://127.0.0.1:${port}`, shots = process.env.SHOT_DIR;
if (shots) await mkdir(shots, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', process.env.GROUND_DIST ?? 'dist'], { stdio: 'ignore' });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'] });
const errors = [];
async function open(viewport, query, mobile = false) {
  const p = await b.newPage({ viewport, isMobile: mobile, hasTouch: mobile });
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(base + `/?test&software&${query}`);
  await p.waitForFunction(() => window.__walk?.draws > 0);
  return p;
}
try {
  const coast = await open({ width: 1000, height: 650 }, 'start=green&scene=noon');
  const counts = await coast.evaluate(() => window.__walk.groundDetail);
  assert.ok(counts.tufts > 200 && counts.flowers > 100 && counts.puddles > 20, JSON.stringify(counts));
  if (shots) await coast.screenshot({ path: `${shots}/coast-grass-noon.png` });
  await coast.close();
  const pub = await open({ width: 1000, height: 650 }, 'start=manowar&scene=noon');
  assert.equal(await pub.evaluate(() => window.__walk.region), 'manowar');
  if (shots) await pub.screenshot({ path: `${shots}/courtlough-fields-roads-noon.png` });
  await pub.evaluate(() => window.__setWalkFixture(-492, 742, -2.2, .34));
  await pub.waitForTimeout(900);
  if (shots) await pub.screenshot({ path: `${shots}/courtlough-field-parcels-noon.png` });
  await pub.close();
  const phone = await open({ width: 390, height: 740 }, 'start=manowar&scene=rain', true);
  assert.ok(await phone.evaluate(() => window.__walk.wetness) > .5);
  if (shots) await phone.screenshot({ path: `${shots}/courtlough-roads-rain-phone.png` });
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('PASS ground detail coast noon, Courtlough fields noon, phone rain');
} finally { await b.close(); server.kill(); }
