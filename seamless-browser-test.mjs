import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { linkLength, linkNearest, linkPoint } from './link-layout.js';

const port = 4283, base = `http://127.0.0.1:${port}`, shots = process.env.SHOT_DIR;
if (shots) await mkdir(shots, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', 'dist'], { stdio: 'ignore' });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage', '--no-sandbox'],
});
const errors = [];
const shot = (page, name) => shots ? page.screenshot({ path: `${shots}/${name}.png` }) : Promise.resolve();

async function open(viewport, mobile = false, query = 'scene=noon&start=harbour') {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`${base}/?test&software&${query}`);
  await page.waitForFunction(() => window.__walk?.draws > 0, null, { timeout: 60000 });
  return page;
}

async function fixture(page, x, z, yaw, pitch = .16) {
  await page.evaluate(([fx, fz, fyaw, fpitch]) => window.__setWalkFixture(fx, fz, fyaw, fpitch), [x, z, yaw, pitch]);
  await page.waitForFunction(([fx, fz]) => Math.abs(window.__walk.x - fx) < 2 && Math.abs(window.__walk.z - fz) < 2,
    [x, z], { timeout: 60000 });
}

async function hold(page, keys, predicate, arg = null, timeout = 120000) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    await page.waitForFunction(predicate, arg, { timeout });
  } finally {
    for (const key of [...keys].reverse()) await page.keyboard.up(key);
  }
}

try {
  const desk = await open({ width: 1000, height: 650 });
  await desk.waitForFunction(() => window.__walk.linkBuilt && window.__walk.pubBuilt, null, { timeout: 120000 });
  const harbourView = await desk.evaluate(() => window.__walk);
  assert.deepEqual([harbourView.coastVisible, harbourView.linkVisible, harbourView.pubVisible], [true, false, false]);

  // Every named place can be chosen from the harbour map. There is no
  // need to change map mode before setting a Strand or pub waypoint.
  await desk.locator('#mapButton').click();
  const labels = await desk.evaluate(() => [...document.querySelectorAll('#mapActions button')]
    .filter(button => getComputedStyle(button).display !== 'none')
    .map(button => button.textContent));
  for (const label of ['Skerries Harbour', 'The Monument', "Gerry's", 'Road to Courtlough', "Man O'War pub", 'North roadside house']) {
    assert.ok(labels.includes(label), `${label} missing from ${labels.join(', ')}`);
  }
  await desk.locator('#mapActions button', { hasText: "Man O'War pub" }).click();
  await desk.waitForFunction(() => !document.querySelector('#target').hidden);
  const harbourDistance = Number((await desk.locator('#targetDistance').textContent()).match(/\d+/)?.[0]);
  assert.ok(harbourDistance > 1000, `route distance from harbour was ${harbourDistance}`);
  assert.match(await desk.locator('#targetArrow').evaluate(element => element.style.transform), /rotate\(/);
  await shot(desk, 'seamless-harbour-waypoint-desktop');

  // Real keyboard travel down Strand Street, then a second real-input
  // leg past Gerry's onto the link road. Fixtures only choose the start
  // of each leg, which keeps software-rendered CI time bounded.
  await fixture(desk, -272, 342.67, Math.PI);
  const strandView = await desk.evaluate(() => window.__walk);
  assert.deepEqual([strandView.coastVisible, strandView.linkVisible], [true, true]);
  await shot(desk, 'seamless-strand-desktop');
  await hold(desk, ['Shift', 'w'], () => window.__walk.z > 390);
  await fixture(desk, -250, 466.5, Math.PI);
  await hold(desk, ['Shift', 'w'], () => window.__walk.region === 'link' && window.__walk.z > 492);
  const linkView = await desk.evaluate(() => window.__walk);
  assert.deepEqual([linkView.coastVisible, linkView.linkVisible, linkView.pubVisible], [true, true, true]);
  assert.equal(await desk.evaluate(() => document.querySelector('#target').hidden), false);
  await shot(desk, 'seamless-link-start-desktop');

  // A rendered field gate is a real opening in collision, crossed here
  // by keyboard from one field to the other.
  const gateStart = linkPoint(86, -11);
  const gateYaw = Math.atan2(gateStart.uz, gateStart.ux);
  await fixture(desk, gateStart.x, gateStart.z, gateYaw);
  await hold(desk, ['Shift', 'w'], () => {
    const dx = window.__walk.x + 273.36, dz = window.__walk.z - 549.45;
    return dx * .92 - dz * -.38 > 9;
  });
  const gateEnd = await desk.evaluate(() => window.__walk);
  assert.ok(linkNearest(gateEnd.x, gateEnd.z).side > 9, JSON.stringify(gateEnd));
  await shot(desk, 'seamless-field-gate-desktop');

  // Real keyboard travel across the Courtlough seam to the pub, then
  // back north toward the roadside house. Fixtures place the walker at
  // the start of each leg; the seam crossings are input, not teleports.
  const seamStart = linkPoint(linkLength - 36, 0);
  await fixture(desk, seamStart.x, seamStart.z, Math.atan2(seamStart.ux, -seamStart.uz));
  await hold(desk, ['Shift', 'w'], () => window.__walk.region === 'manowar' && window.__walk.z > 792);
  const pubView = await desk.evaluate(() => window.__walk);
  assert.deepEqual([pubView.linkVisible, pubView.pubVisible], [true, true]);
  await shot(desk, 'seamless-pub-desktop');

  await fixture(desk, -507, 793, 0);
  await hold(desk, ['Shift', 'w'], () => window.__walk.z < 758);
  const northView = await desk.evaluate(() => window.__walk);
  assert.equal(northView.region, 'manowar');
  await shot(desk, 'seamless-north-road-desktop');
  await desk.close();

  const phone = await open({ width: 390, height: 740 }, true, 'scene=noon&start=strand');
  await phone.waitForFunction(() => window.__walk.linkBuilt && window.__walk.pubBuilt, null, { timeout: 120000 });
  const mapBoxBefore = await phone.locator('#mapButton').boundingBox();
  await phone.locator('#mapButton').tap();
  const phoneLabels = await phone.evaluate(() => [...document.querySelectorAll('#mapActions button')]
    .filter(button => getComputedStyle(button).display !== 'none')
    .map(button => button.textContent));
  assert.ok(phoneLabels.includes('Skerries Harbour') && phoneLabels.includes("Man O'War pub"));
  await phone.locator('#mapActions button', { hasText: 'Skerries Harbour' }).tap();
  await phone.waitForFunction(() => !document.querySelector('#target').hidden);
  const mapBoxAfter = await phone.locator('#mapButton').boundingBox();
  assert.deepEqual(
    [Math.round(mapBoxAfter.x), Math.round(mapBoxAfter.y), Math.round(mapBoxAfter.width), Math.round(mapBoxAfter.height)],
    [Math.round(mapBoxBefore.x), Math.round(mapBoxBefore.y), Math.round(mapBoxBefore.width), Math.round(mapBoxBefore.height)],
  );
  const mid = linkPoint(224, 0);
  await fixture(phone, mid.x, mid.z, Math.atan2(mid.ux, -mid.uz));
  const phoneView = await phone.evaluate(() => window.__walk);
  assert.deepEqual([phoneView.coastVisible, phoneView.linkVisible, phoneView.pubVisible], [true, true, true]);
  await hold(phone, ['Shift', 'w'], z => window.__walk.z > z + 8, phoneView.z);
  await shot(phone, 'seamless-link-phone');
  await phone.close();

  assert.deepEqual(errors, []);
  console.log('PASS seamless waypoint, Strand to link, field gate, Courtlough seam, north road, desktop and phone');
} finally {
  await browser.close();
  server.kill();
}
