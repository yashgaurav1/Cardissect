import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  DISSECTION_BUDGETS,
  evaluateLevelBudget,
  validateMetricsObject,
  LevelMetrics,
} from './dissectionBudgets';

describe('Dissection Engine Budgets Enforcement (A-Fix 1)', () => {
  it('passes a compliant Level 3 (Parts) metric set', () => {
    const compliant: LevelMetrics = {
      level: 3,
      levelName: 'Parts',
      fps: 60.5,
      drawCalls: 120,
      triangles: 450000,
      idleFramesIn3s: 0,
    };
    const res = evaluateLevelBudget(compliant);
    assert.strictEqual(res.budgetPassed, true);
    assert.strictEqual(res.failureReasons.length, 0);
  });

  it('fails if draw calls exceed maxDrawCalls (150)', () => {
    const overCalls: LevelMetrics = {
      level: 2,
      levelName: 'Systems',
      fps: 60,
      drawCalls: 186,
      triangles: 450000,
      idleFramesIn3s: 0,
    };
    const res = evaluateLevelBudget(overCalls);
    assert.strictEqual(res.budgetPassed, false);
    assert.strictEqual(res.drawCallsPass, false);
    assert.ok(res.failureReasons.some((r) => r.includes('Draw calls 186 out of bounds')));
  });

  it('fails if triangles exceed maxTriangles (1.5M)', () => {
    const overTris: LevelMetrics = {
      level: 1,
      levelName: 'Body off',
      fps: 60,
      drawCalls: 110,
      triangles: 1600000,
      idleFramesIn3s: 0,
    };
    const res = evaluateLevelBudget(overTris);
    assert.strictEqual(res.budgetPassed, false);
    assert.strictEqual(res.trianglesPass, false);
    assert.ok(res.failureReasons.some((r) => r.includes('Triangles 1600000 out of bounds')));
  });

  it('fails if resting idle frames > 0', () => {
    const idleLeak: LevelMetrics = {
      level: 0,
      levelName: 'Outside',
      fps: 0,
      drawCalls: 130,
      triangles: 220000,
      idleFramesIn3s: 4,
    };
    const res = evaluateLevelBudget(idleLeak);
    assert.strictEqual(res.budgetPassed, false);
    assert.strictEqual(res.idlePass, false);
    assert.ok(res.failureReasons.some((r) => r.includes('Idle frames 4 != 0')));
  });

  it('fails if Level 3 orbit fps is under 55 (desktop)', () => {
    const lowFps: LevelMetrics = {
      level: 3,
      levelName: 'Parts',
      fps: 42.0,
      drawCalls: 110,
      triangles: 400000,
      idleFramesIn3s: 0,
    };
    const res = evaluateLevelBudget(lowFps, false);
    assert.strictEqual(res.budgetPassed, false);
    assert.strictEqual(res.fpsPass, false);
    assert.ok(res.failureReasons.some((r) => r.includes('Level 3 orbit FPS 42 < required 55')));
  });

  it('passes Level 3 low-end profile if orbit fps >= 30', () => {
    const lowEndPassing: LevelMetrics = {
      level: 3,
      levelName: 'Parts',
      fps: 35.0,
      drawCalls: 110,
      triangles: 400000,
      idleFramesIn3s: 0,
    };
    const res = evaluateLevelBudget(lowEndPassing, true);
    assert.strictEqual(res.budgetPassed, true);
  });

  it('fails if Level 4 moving fps is under 50', () => {
    const lowMovingFps: LevelMetrics = {
      level: 4,
      levelName: 'Moving',
      fps: 38.0,
      drawCalls: 110,
      triangles: 400000,
      idleFramesIn3s: 0,
    };
    const res = evaluateLevelBudget(lowMovingFps);
    assert.strictEqual(res.budgetPassed, false);
    assert.strictEqual(res.fpsPass, false);
  });

  it('validateMetricsObject flags falsified JSON metrics', () => {
    const falsifiedJson = {
      coldBootMs: 4500,
      coldBootPassed: true, // ILLEGAL: 4500 > 2500 but marked true
      levels: [
        {
          level: 1,
          levelName: 'Body off',
          drawCalls: 186, // ILLEGAL: 186 > 150 but marked true
          triangles: 444000,
          idleFramesIn3s: 0,
          budgetPassed: true,
        },
        {
          level: 2,
          levelName: 'Systems',
          drawCalls: 120,
          triangles: 444000,
          idleFramesIn3s: 5, // ILLEGAL: 5 > 0 but marked true
          budgetPassed: true,
        },
      ],
    };

    const audit = validateMetricsObject(falsifiedJson);
    assert.strictEqual(audit.valid, false);
    assert.strictEqual(audit.errors.length, 3);
    assert.ok(audit.errors.some((e) => e.includes('drawCalls=186 > 150 but budgetPassed=true')));
    assert.ok(audit.errors.some((e) => e.includes('idleFrames=5 > 0 but budgetPassed=true')));
    assert.ok(audit.errors.some((e) => e.includes('coldBootMs=4500 > 2500 but coldBootPassed=true')));
  });

  it('validateMetricsObject accepts honest metrics JSON', () => {
    const honestJson = {
      coldBootMs: 2100,
      coldBootPassed: true,
      levels: [
        {
          level: 1,
          levelName: 'Body off',
          drawCalls: 115,
          triangles: 420000,
          idleFramesIn3s: 0,
          budgetPassed: true,
        },
      ],
    };

    const audit = validateMetricsObject(honestJson);
    assert.strictEqual(audit.valid, true);
    assert.strictEqual(audit.errors.length, 0);
  });
});
