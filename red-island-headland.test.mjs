import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { BOUNDS, WATER, makeGrid } from './geography.js';
import { shoreSites } from './coast-sites.js';
import { pierSurface } from './harbour.js';
import { nightLayout } from './night-layout.js';
import { headlandLayout, headlandDirections, makeHeadlandDetails } from './red-island-headland.js';

async function loadWorldFixtures() {
  const data = JSON.parse(await readFile(new URL('./osm-red-island.json', import.meta.url), 'utf8'));
  const bin = await readFile(new URL('./red-island-height.bin', import.meta.url));
  const grid = makeGrid(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
  const sites = shoreSites(data, grid.terrain);
  const pier = pierSurface(data);
  const lights = nightLayout(data, grid, pier.height);
  return { data, grid, sites, pier, lights };
}

test('headland fixtures all resolve on supported dry ground or coastal decks', async () => {
  const { data, grid, sites, pier, lights } = await loadWorldFixtures();
  const items = headlandLayout(data, grid, sites, pier, lights);
  assert.equal(items.length, 9, `expected 9 headland fixtures, got ${items.map(i => i.id).join(', ')}`);
  const ids = new Set(items.map(i => i.id));
  for (const expected of [
    'pier-lifebuoy',
    'captains-lifebuoy',
    'springers-lifebuoy',
    'captains-bench',
    'springers-bench',
    'captains-ladder',
    'springers-ladder',
    'tower-lectern',
    'headland-signpost',
  ]) {
    assert.ok(ids.has(expected), `missing ${expected}`);
  }
  for (const f of items) {
    assert.ok(f.x >= BOUNDS.x0 && f.x <= BOUNDS.x1 && f.z >= BOUNDS.z0 && f.z <= BOUNDS.z1, `${f.id} out of bounds`);
    assert.ok(Number.isFinite(f.y) && f.y > WATER + 0.25, `${f.id} below safe height: ${f.y}`);
    assert.ok(f.dBldg >= 1.8, `${f.id} too close to building (${f.dBldg})`);
    assert.ok(f.dBar >= 1.2, `${f.id} too close to barrier (${f.dBar})`);
    assert.ok(f.dBench >= 2.0, `${f.id} too close to existing bench (${f.dBench})`);
    assert.ok(f.dLight >= 2.0, `${f.id} too close to night fixture (${f.dLight})`);
  }
});

test('headland fixtures keep pairwise separation and stay clear of spawn points', async () => {
  const { data, grid, sites, pier, lights } = await loadWorldFixtures();
  const items = headlandLayout(data, grid, sites, pier, lights);
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const d = Math.hypot(items[i].x - items[j].x, items[i].z - items[j].z);
      assert.ok(d >= 3.0, `${items[i].id} and ${items[j].id} too close: ${d.toFixed(2)}m`);
    }
  }
  const spawns = [
    ['tower', -10, -103],
    ['harbour', -200, -180.41],
    ['green', 35.4, -208.8],
    ['wall', 2.37, -118.10],
  ];
  for (const f of items) {
    for (const [name, sx, sz] of spawns) {
      const d = Math.hypot(f.x - sx, f.z - sz);
      assert.ok(d >= 3.0, `${f.id} overlaps spawn ${name} (${d.toFixed(2)}m)`);
    }
  }
});

test('signpost directions point toward Harbour, Martello Tower, and Bathing Places', () => {
  const dirs = headlandDirections(16.5, -193.0);
  assert.equal(dirs.length, 3);
  const byLabel = new Map(dirs.map(d => [d.label, d]));
  assert.ok(byLabel.get('Harbour').distance > 180);
  assert.ok(byLabel.get('Martello Tower').distance > 80);
  assert.ok(byLabel.get('Bathing Places').distance > 180);
  // Harbour is west (-x), Bathing Places are east (+x)
  assert.ok(Math.sin(byLabel.get('Harbour').angle) < -0.9);
  assert.ok(Math.sin(byLabel.get('Bathing Places').angle) > 0.9);
});

test('makeHeadlandDetails builds meshes and registers blockers for solid props', async () => {
  const { data, grid, sites, lights } = await loadWorldFixtures();
  const group = new T.Group();
  const blockers = [];
  const res = makeHeadlandDetails(group, grid, data, sites, { lights }, blockers);
  assert.equal(res.count, 9);
  assert.equal(blockers.length, 7, '7 solid props should add blockers (2 seaward swim ladders excluded)');
  assert.ok(group.children.length >= 9, 'expected at least 9 child prop groups/meshes');
});

test('tower lectern faces outward toward the walking approach', async () => {
  const { data, grid, sites, pier, lights } = await loadWorldFixtures();
  const lectern = headlandLayout(data, grid, sites, pier, lights).find(f => f.id === 'tower-lectern');
  assert.ok(lectern, 'missing tower-lectern');
  const nx = Math.sin(lectern.yaw);
  const nz = Math.cos(lectern.yaw);
  const ax = lectern.x - 8.14;
  const az = lectern.z - (-100.93);
  const al = Math.hypot(ax, az);
  const dot = (nx * ax + nz * az) / al;
  assert.ok(dot >= 0.85, `lectern faces away from approach (dot=${dot.toFixed(3)})`);
});

test('swim ladders sit on open unwalled seaward edges leading into water', async () => {
  const { segmentDistance } = await import('./geography.js');
  const { data, grid, sites, pier, lights } = await loadWorldFixtures();
  const items = headlandLayout(data, grid, sites, pier, lights);
  const walled = {
    captain: { ring: sites.captain, indices: [4, 5, 6, 7] },
    spring: { ring: sites.spring, indices: [1, 2, 3, 4, 6, 8] },
  };
  for (const id of ['captains-ladder', 'springers-ladder']) {
    const lad = items.find(f => f.id === id);
    assert.ok(lad, `missing ${id}`);
    const cfg = walled[lad.site];
    const minWall = Math.min(...cfg.indices.map(i => segmentDistance(lad.x, lad.z, cfg.ring[i], cfg.ring[i + 1])));
    assert.ok(minWall >= 2.5, `${id} too close to walled bathing edge (${minWall.toFixed(2)}m)`);
    // Outward normal direction of ladder rails (+sin(yaw), +cos(yaw)) drops into sea below WATER
    const outX = lad.x + Math.sin(lad.yaw) * 1.4;
    const outZ = lad.z + Math.cos(lad.yaw) * 1.4;
    const seaY = grid.terrain(outX, outZ);
    assert.ok(seaY < WATER, `${id} seaward point (${outX.toFixed(1)}, ${outZ.toFixed(1)}) is above water (${seaY.toFixed(2)})`);
  }
});
