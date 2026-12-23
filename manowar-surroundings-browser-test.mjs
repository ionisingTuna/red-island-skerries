import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
const port = 4269, base = `http://127.0.0.1:${port}`, shots = process.env.SHOT_DIR;
if (shots) await mkdir(shots, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', process.env.MANOWAR_DIST ?? 'dist'], { stdio: 'ignore' });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'] });
const errors = [];
async function open(viewport, scene, mobile = false) {
  const p = await b.newPage({ viewport, isMobile: mobile, hasTouch: mobile });
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(base + `/?test&software&start=manowar&scene=${scene}`);
  await p.waitForFunction(() => window.__walk?.draws > 0);
  return p;
}
try {
  const desk = await open({ width: 1000, height: 650 }, 'noon');
  assert.equal(await desk.evaluate(() => window.__walk.region), 'manowar');
  if (shots) await desk.screenshot({ path: `${shots}/surroundings-desktop-noon.png` });
  await desk.locator('#mapButton').click();
  await desk.getByRole('button', { name: 'Pub garden', exact: true }).click();
  assert.equal(await desk.locator('#targetName').textContent(), 'Pub garden');
  await desk.close();
  const phone = await open({ width: 390, height: 740 }, 'night', true);
  assert.equal(await phone.evaluate(() => window.__walk.scene), 'night');
  if (shots) await phone.screenshot({ path: `${shots}/surroundings-phone-night.png` });
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('PASS Man O War surroundings desktop noon, phone night, Pub garden waypoint');
} finally { await b.close(); server.kill(); }
