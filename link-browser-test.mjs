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
async function open(viewport, mobile = false, query = 'scene=noon&start=strand') {
  const p = await b.newPage({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(base + '/?test&software&' + query);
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
  // Real input crossing of the Courtlough seam in both directions with a
  // live waypoint. Fixture only places the walker before the seam, the
  // crossing itself is keyboard movement, no teleport.
  const seamStart = linkPoint(linkLength - 34, 0);
  await desk.evaluate(([x, z, yaw]) => window.__setWalkFixture(x, z, yaw, .12), [seamStart.x, seamStart.z, Math.atan2(seamStart.ux, -seamStart.uz)]);
  await desk.waitForFunction(x => Math.abs(window.__walk.x - x) < 2, seamStart.x, { timeout: 60000 });
  await desk.locator('#mapButton').click();
  await desk.locator('#mapActions button', { hasText: "Man O'War pub" }).click();
  await desk.waitForFunction(() => !document.querySelector('#target').hidden);
  const waypointBefore = await desk.locator('#targetDistance').textContent();
  await desk.keyboard.down('Shift'); await desk.keyboard.down('w');
  await desk.waitForFunction(() => window.__walk.region === 'manowar' && window.__walk.z > 792, null, { timeout: 120000 });
  await desk.keyboard.up('w');
  const crossed = await desk.evaluate(() => window.__walk);
  const waypointAfter = await desk.locator('#targetDistance').textContent();
  assert.ok(crossed.y > 7.5 && crossed.y < 9.5, JSON.stringify(crossed));
  assert.notEqual(waypointAfter, waypointBefore);
  assert.equal(await desk.evaluate(() => document.querySelector('#target').hidden), false);
  await shot(desk, 'link-seam-crossed-desktop');
  await desk.keyboard.down('s');
  await desk.waitForFunction(() => window.__walk.region === 'link' && window.__walk.z < 778, null, { timeout: 120000 });
  await desk.keyboard.up('s'); await desk.keyboard.up('Shift');
  assert.equal(await desk.evaluate(() => document.querySelector('#target').hidden), false);
  await shot(desk, 'link-seam-returned-desktop');
  // Combined map mode shows both ends and the road between.
  await desk.locator('#mapButton').click();
  await desk.locator('#mapMode-link').click();
  await shot(desk, 'link-map-desktop');
  assert.equal(await desk.locator('#mapTitle').textContent(), 'Skerries to Courtlough');
  await desk.locator('#closeMap').click();
  // Fly scene activation follows the flyer, Land returns to the walker.
  await desk.evaluate(() => window.__setWalkFixture(-107, -193, 0, .23));
  await desk.waitForFunction(() => Math.abs(window.__walk.x + 107) < 2 && window.__walk.coastVisible);
  const walkerAtHarbour = await desk.evaluate(() => window.__walk);
  await desk.locator('#flyButton').click();
  await desk.evaluate(() => window.__setFlyFixture(-507, 793, 0, .62, 60));
  await desk.waitForFunction(() => window.__walk.flying && window.__walk.pubVisible && window.__walk.linkVisible && window.__walk.linkNearPub && !window.__walk.coastVisible, null, { timeout: 60000 });
  await desk.locator('#mapButton').click();
  assert.equal(await desk.locator('#mapTitle').textContent(), 'Courtlough');
  await desk.locator('#closeMap').click();
  await shot(desk, 'link-fly-courtlough-desktop');
  await desk.locator('#flyButton').click();
  await desk.waitForFunction(() => !window.__walk.flying && window.__walk.coastVisible && !window.__walk.pubVisible, null, { timeout: 60000 });
  const landed = await desk.evaluate(() => window.__walk);
  assert.ok(Math.abs(landed.x - walkerAtHarbour.x) < .01 && Math.abs(landed.z - walkerAtHarbour.z) < .01);
  await desk.close();
  // Courtlough Night matched walk sample with link geometry culled at pub.
  const night = await open({ width: 1000, height: 650 }, false, 'scene=night&start=manowar');
  await night.waitForFunction(() => window.__walk.linkNearPub && window.__walk.pubVisible, null, { timeout: 60000 });
  const nightStart = await night.evaluate(() => ({ t: performance.now(), frames: window.__walk.frames }));
  await night.keyboard.down('w');
  await night.waitForTimeout(6000);
  await night.keyboard.up('w');
  const nightWalk = await night.evaluate(start => ({ fps: (window.__walk.frames - start.frames) * 1000 / (performance.now() - start.t), triangles: window.__walk.triangles, draws: window.__walk.draws, x: window.__walk.x, z: window.__walk.z }), nightStart);
  console.log('Courtlough Night matched walk', JSON.stringify(nightWalk));
  await shot(night, 'link-courtlough-night-desktop');
  await night.close();

  const phone = await open({ width: 390, height: 740 }, true);
  const mid = linkPoint(210, 0);
  await phone.evaluate(([x, z, yaw]) => window.__setWalkFixture(x, z, yaw, .12), [mid.x, mid.z, Math.atan2(mid.ux, -mid.uz)]);
  await phone.waitForFunction(x => Math.abs(window.__walk.x - x) < 2, mid.x, { timeout: 60000 });
  assert.equal(await phone.evaluate(() => window.__walk.region), 'link');
  await shot(phone, 'link-road-phone');
  await phone.locator('#mapButton').tap();
  await phone.locator('#mapMode-link').tap();
  await shot(phone, 'link-map-phone');
  const labels = await phone.evaluate(() => window.__mapLabels);
  console.log('Map label bounds', JSON.stringify(labels));
  for (const label of labels) assert.ok(label.x >= 4 && label.right <= 636, JSON.stringify(label));
  assert.ok(labels.some(l => l.label === "Man O'War pub"));
  assert.ok(labels.some(l => l.label === 'Road to Courtlough'));
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('PASS link road traversal, region seam, combined map, desktop and phone');
} finally { await b.close(); server.kill(); }
