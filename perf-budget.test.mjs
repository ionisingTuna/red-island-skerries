import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PERF_BUDGETS, evaluatePerfBudget } from './perf-budget.js';

test('evaluatePerfBudget passes current Red Island baseline metrics', () => {
  // Grounded against Cloudflare build output reported in 20-idea brief:
  // dist/assets/index-*.js 1,078.74 kB raw / 321.48 kB gzip
  const result = evaluatePerfBudget({
    mainJsBytes: 1_078_740,
    mainJsGzipBytes: 321_480,
    singleAssetBytes: 883_292, // red-hiker.glb
    totalDistBytes: 3_900_000,
  });
  assert.equal(result.ok, true);
  assert.equal(result.failures.length, 0);
});

test('evaluatePerfBudget flags regressions above limit', () => {
  const result = evaluatePerfBudget(
    {
      mainJsBytes: DEFAULT_PERF_BUDGETS.mainJsBytes + 1024,
      mainJsGzipBytes: 320_000,
      singleAssetBytes: 900_000,
      totalDistBytes: 4_000_000,
    },
    DEFAULT_PERF_BUDGETS,
  );
  assert.equal(result.ok, false);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].name, 'mainJsBytes');
});
