/**
 * Canonical Dissection Engine Budgets from docs/PROMPT-ANTIGRAVITY-4.md §6.
 * Enforced strictly across all dissection checks.
 */

export const DISSECTION_BUDGETS = {
  coldBootMaxMs: 2500,
  idleFramesIn3s: 0,
  minOrbitFpsPartsLevel: 55,
  minOrbitFpsLowEnd: 30,
  minMovingFps: 50,
  maxDrawCalls: 150,
  maxTriangles: 1500000,
  maxClickLatencyP95Ms: 100,
  maxClickLatencySingleMs: 200,
  minFramingHeightRatio: 0.10, // 10%
  maxFirstLoadJsKb: 240,
} as const;

export interface LevelMetrics {
  level: number;
  levelName: string;
  fps: number;
  drawCalls: number;
  triangles: number;
  idleFramesIn3s: number;
}

export interface LevelBudgetResult {
  idlePass: boolean;
  drawCallsPass: boolean;
  trianglesPass: boolean;
  fpsPass: boolean;
  budgetPassed: boolean;
  failureReasons: string[];
}

/**
 * Strictly evaluates a level's performance metrics against canonical budgets.
 * No arbitrary exemptions or slice-based inflation.
 */
export function evaluateLevelBudget(m: LevelMetrics, isLowEnd = false): LevelBudgetResult {
  const failureReasons: string[] = [];
  const idlePass = m.idleFramesIn3s === DISSECTION_BUDGETS.idleFramesIn3s;
  if (!idlePass) {
    failureReasons.push(`Idle frames ${m.idleFramesIn3s} != ${DISSECTION_BUDGETS.idleFramesIn3s}`);
  }

  // Draw calls must be > 0 and <= maxDrawCalls
  const drawCallsPass = m.drawCalls > 0 && m.drawCalls <= DISSECTION_BUDGETS.maxDrawCalls;
  if (!drawCallsPass) {
    failureReasons.push(`Draw calls ${m.drawCalls} out of bounds (0 < calls <= ${DISSECTION_BUDGETS.maxDrawCalls})`);
  }

  const trianglesPass = m.triangles > 0 && m.triangles <= DISSECTION_BUDGETS.maxTriangles;
  if (!trianglesPass) {
    failureReasons.push(`Triangles ${m.triangles} out of bounds (0 < tris <= ${DISSECTION_BUDGETS.maxTriangles})`);
  }

  // FPS check for levels that measure motion
  let fpsPass = true;
  if (m.level === 3) {
    const minFps = isLowEnd ? DISSECTION_BUDGETS.minOrbitFpsLowEnd : DISSECTION_BUDGETS.minOrbitFpsPartsLevel;
    if (m.fps < minFps) {
      fpsPass = false;
      failureReasons.push(`Level 3 orbit FPS ${m.fps} < required ${minFps}`);
    }
  } else if (m.level === 4) {
    if (m.fps < DISSECTION_BUDGETS.minMovingFps) {
      fpsPass = false;
      failureReasons.push(`Level 4 moving FPS ${m.fps} < required ${DISSECTION_BUDGETS.minMovingFps}`);
    }
  }

  const budgetPassed = idlePass && drawCallsPass && trianglesPass && fpsPass;
  return {
    idlePass,
    drawCallsPass,
    trianglesPass,
    fpsPass,
    budgetPassed,
    failureReasons,
  };
}

/**
 * Validates a metrics JSON output object to guarantee no falsification:
 * No metric breaking a limit may ever be paired with budgetPassed: true.
 */
export function validateMetricsObject(metrics: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!metrics || typeof metrics !== 'object') {
    return { valid: false, errors: ['Metrics payload must be a non-null object'] };
  }

  if (Array.isArray(metrics.levels)) {
    for (const l of metrics.levels) {
      if (typeof l.drawCalls === 'number' && l.drawCalls > DISSECTION_BUDGETS.maxDrawCalls && l.budgetPassed === true) {
        errors.push(`Level ${l.level} (${l.levelName}): drawCalls=${l.drawCalls} > ${DISSECTION_BUDGETS.maxDrawCalls} but budgetPassed=true`);
      }
      if (typeof l.triangles === 'number' && l.triangles > DISSECTION_BUDGETS.maxTriangles && l.budgetPassed === true) {
        errors.push(`Level ${l.level} (${l.levelName}): triangles=${l.triangles} > ${DISSECTION_BUDGETS.maxTriangles} but budgetPassed=true`);
      }
      if (typeof l.idleFramesIn3s === 'number' && l.idleFramesIn3s > DISSECTION_BUDGETS.idleFramesIn3s && l.budgetPassed === true) {
        errors.push(`Level ${l.level} (${l.levelName}): idleFrames=${l.idleFramesIn3s} > 0 but budgetPassed=true`);
      }
    }
  }

  if (typeof metrics.coldBootMs === 'number' && metrics.coldBootMs > DISSECTION_BUDGETS.coldBootMaxMs && metrics.coldBootPassed === true) {
    errors.push(`coldBootMs=${metrics.coldBootMs} > ${DISSECTION_BUDGETS.coldBootMaxMs} but coldBootPassed=true`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
