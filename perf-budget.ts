/** Byte budgets the built game must stay under. */
export interface PerfBudgets {
  mainJsBytes: number;
  mainJsGzipBytes: number;
  singleAssetBytes: number;
  totalDistBytes: number;
}

/** Measurements of one build, in bytes. Missing values count as zero. */
export type PerfMetrics = Partial<Record<keyof PerfBudgets, number>>;

export interface PerfCheck {
  name: keyof PerfBudgets;
  actual: number;
  limit: number;
  ratio: number;
  passed: boolean;
}

export interface PerfReport {
  ok: boolean;
  checks: PerfCheck[];
  failures: PerfCheck[];
}

export const DEFAULT_PERF_BUDGETS: Readonly<PerfBudgets> = Object.freeze({
  mainJsBytes: 1_250_000,
  mainJsGzipBytes: 380_000,
  singleAssetBytes: 1_500_000,
  totalDistBytes: 8_000_000,
});

/**
 * Evaluate built bundle & asset measurements against explicit performance budgets.
 * Pure helper so CI/release checks and unit tests share one contract.
 */
export function evaluatePerfBudget(metrics: PerfMetrics = {}, budgets: Readonly<PerfBudgets> = DEFAULT_PERF_BUDGETS): PerfReport {
  const checks: PerfCheck[] = [];

  const check = (name: keyof PerfBudgets, actual: number | undefined, limit: number): void => {
    const safeActual = Number.isFinite(actual) ? (actual as number) : 0;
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
