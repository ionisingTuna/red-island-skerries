export const DEFAULT_PERF_BUDGETS = Object.freeze({
  mainJsBytes: 1_250_000,
  mainJsGzipBytes: 380_000,
  singleAssetBytes: 1_500_000,
  totalDistBytes: 8_000_000,
});

/**
 * Evaluate built bundle & asset measurements against explicit performance budgets.
 * Pure helper so CI/release checks and unit tests share one contract.
 */
export function evaluatePerfBudget(metrics = {}, budgets = DEFAULT_PERF_BUDGETS) {
  const checks = [];

  const check = (name, actual, limit) => {
    const safeActual = Number.isFinite(actual) ? actual : 0;
    const passed = safeActual <= limit;
    checks.push({
      name,
      actual: safeActual,
      limit,
      ratio: limit > 0 ? Math.round((safeActual / limit) * 1000) / 1000 : 0,
      passed,
    });
  };

  check('mainJsBytes', metrics.mainJsBytes, budgets.mainJsBytes);
  check('mainJsGzipBytes', metrics.mainJsGzipBytes, budgets.mainJsGzipBytes);
  check('singleAssetBytes', metrics.singleAssetBytes, budgets.singleAssetBytes);
  check('totalDistBytes', metrics.totalDistBytes, budgets.totalDistBytes);

  const failures = checks.filter((c) => !c.passed);
  return {
    ok: failures.length === 0,
    checks,
    failures,
  };
}
