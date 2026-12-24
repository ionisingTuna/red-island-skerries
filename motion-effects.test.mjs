import test from 'node:test';
import assert from 'node:assert/strict';
import { attachMotionEffects, createMotionEffectsPool } from './motion-effects.js';

test('swimmer wake pool emits bounded ripples, expands, and decays cleanly', () => {
  const pool = createMotionEffectsPool({ maxRipples: 6, maxDust: 6 });

  const first = pool.step(0.1, { swimming: true, speed: 2.0, x: 5, z: -10 });
  assert.equal(first.activeRipples, 1);
  assert.equal(first.activeDust, 0);

  // Immediately stepping again obeys cooldown (no spam).
  const second = pool.step(0.05, { swimming: true, speed: 2.0, x: 5.1, z: -10 });
  assert.equal(second.activeRipples, 1);

  // After cooldown passes, another ripple spawns.
  const third = pool.step(0.25, { swimming: true, speed: 2.0, x: 5.5, z: -10 });
  assert.equal(third.activeRipples, 2);

  // Leaving water lets existing ripples expire to zero.
  for (let i = 0; i < 16; i++) {
    pool.step(0.2, { swimming: false });
  }
  assert.deepEqual(pool.counts(), { ripples: 0, dust: 0 });
});

test('skate-landing dust respects lite mode and disables under reduced motion', () => {
  const full = createMotionEffectsPool({ maxRipples: 20, maxDust: 24 });
  const spawnedFull = full.emitLandingDust(0, 1, 0, 'concrete', 1, { lite: false, reduced: false });
  assert.ok(spawnedFull > 4 && spawnedFull <= 24);

  const lite = createMotionEffectsPool({ maxRipples: 20, maxDust: 24 });
  const spawnedLite = lite.emitLandingDust(0, 1, 0, 'gravel', 1, { lite: true, reduced: false });
  assert.ok(spawnedLite > 0 && spawnedLite < spawnedFull);

  const reduced = createMotionEffectsPool({ maxRipples: 20, maxDust: 24 });
  const spawnedReduced = reduced.emitLandingDust(0, 1, 0, 'grass', 1, { lite: false, reduced: true });
  assert.equal(spawnedReduced, 0);
  assert.equal(reduced.counts().dust, 0);
});

test('reduced motion caps active ripples', () => {
  const pool = createMotionEffectsPool({ maxRipples: 20, maxDust: 24 });
  for (let i = 0; i < 20; i++) {
    pool.step(0.25, { swimming: true, speed: 2.5, x: i, z: 0, reduced: true });
  }
  assert.ok(pool.counts().ripples <= 4);
});

test('attachMotionEffects keeps idle meshes hidden and updates/clears InstancedMeshes', () => {
  const added = [];
  const fakeScene = { add: (m) => added.push(m) };
  class FakeVec3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
  class FakeQuat {}
  class FakeMat4 { compose(p, q, s) { this.p = { ...p }; this.s = { ...s }; return this; } }
  class FakeColor { setHex(h) { this.h = h; return this; } }
  class FakeGeo { rotateX() { return this; } }
  class FakeMat { constructor(o) { Object.assign(this, o); } }
  class FakeInstancedMesh {
    constructor(g, m, cap) {
      this.g = g; this.m = m; this.cap = cap; this.count = 0; this.visible = true;
      this.instanceMatrix = { needsUpdate: false, setUsage() {} };
      this.instanceColor = { needsUpdate: false };
      this.matrices = []; this.colors = [];
    }
    setMatrixAt(i, mat) { this.matrices[i] = { p: mat.p, s: mat.s }; }
    setColorAt(i, col) { this.colors[i] = col.h; }
  }
  const THREE = {
    RingGeometry: FakeGeo,
    IcosahedronGeometry: FakeGeo,
    MeshBasicMaterial: FakeMat,
    InstancedMesh: FakeInstancedMesh,
    DoubleSide: 2,
    DynamicDrawUsage: 35048,
    Matrix4: FakeMat4,
    Vector3: FakeVec3,
    Quaternion: FakeQuat,
    Color: FakeColor,
  };

  const fx = attachMotionEffects(THREE, fakeScene, { maxRipples: 6, maxDust: 8 });
  assert.equal(added.length, 2);
  assert.equal(fx.rippleMesh.visible, false);
  assert.equal(fx.dustMesh.visible, false);

  const r1 = fx.update(0.1, { swimming: true, speed: 2.0, x: 3, z: -4 });
  assert.equal(r1.activeRipples, 1);
  assert.equal(fx.rippleMesh.visible, true);
  assert.equal(fx.rippleMesh.count, 1);
  assert.equal(fx.dustMesh.visible, false);

  const spawned = fx.emitLandingDust(1, 2, 3, 'rock', 1, { lite: false, reduced: false });
  assert.ok(spawned > 0);
  fx.update(0.05, { swimming: false });
  assert.equal(fx.dustMesh.visible, true);
  assert.equal(fx.dustMesh.count, spawned);
  assert.equal(fx.dustMesh.colors[0], 0xc2beb2);

  fx.clear();
  fx.update(0.05, { swimming: false });
  assert.equal(fx.rippleMesh.visible, false);
  assert.equal(fx.rippleMesh.count, 0);
  assert.equal(fx.dustMesh.visible, false);
  assert.equal(fx.dustMesh.count, 0);
});
