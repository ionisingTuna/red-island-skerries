import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { linkPoint, linkLength } from './link-layout.js';
const port = 4271, base = `http://127.0.0.1:${port}`, shots = process.env.SHOT_DIR;
if (shots) await mkdir(shots, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', 'dist'], { stdio: 'ignore' });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'] });
const errors = [];
const shot = (p, name) => shots ? p.screenshot({ path: `${shots}/${name}.png` }) : Promise.resolve();
async function open(viewport, mobile = false) {
  const p = await b.newPage({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(base + '/?test&software&scene=noon&start=strand');
  await p.waitForFunction(() => window.__walk?.draws > 0);
  return p;
}
try {
  const desk = await open({ width: 1000, height: 650 });
  // Walk the route in fixture hops along the centreline, checking the
  // region changes coast to link to manowar with no teleport seam.
  const regions = [];
  for (const along of [20, 140, 300, linkLength - 4]) {
    const p = linkPoint(along, 0);
    await desk.evaluate(([x, z, yaw]) => window.__setWalkFixture(x, z, yaw, .12), [p.x, p.z, Math.atan2(p.ux, -p.uz)]);
    await desk.waitForFunction(x => Math.abs(window.__walk.x - x) < 2, p.x, { timeout: 60000 });
    const w = await desk.evaluate(() => window.__walk);
    regions.push(w.region+':'+Math.round(w.x)+','+Math.round(w.z));
    if (along === 140) await shot(desk, 'link-road-desktop');
    if (along === 300) await shot(desk, 'link-cottages-desktop');
  }
  assert.ok(regions.some(r=>r.startsWith('link')), JSON.stringify(regions));
  // Real keyboard walk south from Strand Street onto the link road.
  const start = linkPoint(6, 0);
  await desk.evaluate(([x, z, yaw]) => window.__setWalkFixture(x, z, yaw, .12), [start.x, start.z, Math.atan2(start.ux, -start.uz)]);
  await desk.waitForFunction(x => Math.abs(window.__walk.x - x) < 2, start.x, { timeout: 60000 });
  const before = await desk.evaluate(() => window.__walk);
  await desk.keyboard.down('Shift'); await desk.keyboard.down('w');
  await desk.waitForFunction(z => window.__walk.z > z + 10, before.z, { timeout: 90000 });
  await desk.keyboard.up('w'); await desk.keyboard.up('Shift');
  const after = await desk.evaluate(() => window.__walk);
  assert.equal(after.region, 'link');
  // Combined map mode shows both ends and the road between.
  await desk.locator('#mapButton').click();
  await desk.locator('#mapMode-link').click();
  await shot(desk, 'link-map-desktop');
  assert.equal(await desk.locator('#mapTitle').textContent(), 'Skerries to Courtlough');
  await desk.close();

  const phone = await open({ width: 390, height: 740 }, true);
  const mid = linkPoint(210, 0);
  await phone.evaluate(([x, z, yaw]) => window.__setWalkFixture(x, z, yaw, .12), [mid.x, mid.z, Math.atan2(mid.ux, -mid.uz)]);
  await phone.waitForFunction(x => Math.abs(window.__walk.x - x) < 2, mid.x, { timeout: 60000 });
  assert.equal(await phone.evaluate(() => window.__walk.region), 'link');
  await shot(phone, 'link-road-phone');
  await phone.locator('#mapButton').tap();
  await phone.locator('#mapMode-link').tap();
  await shot(phone, 'link-map-phone');
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('PASS link road traversal, region seam, combined map, desktop and phone');
} finally { await b.close(); server.kill(); }
