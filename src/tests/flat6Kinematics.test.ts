import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  camLobeLift,
  evaluateFlat6Cylinder,
  FLAT6_FIRING_ORDER,
  FLAT6_PHASES_DEG,
  FLAT6_STROKE_M,
  FLAT6_VALVE_MAX_LIFT_M,
} from '../generators/engine/flat6Kinematics';

describe('911 GT3 RS Flat-6 4-stroke valvetrain & slider-crank kinematics', () => {
  it('uses the published 1-6-2-4-3-5 firing order evenly spaced across 720 degrees', () => {
    assert.deepStrictEqual(FLAT6_FIRING_ORDER, [1, 6, 2, 4, 3, 5]);
    assert.strictEqual(FLAT6_PHASES_DEG[1], 0);
    assert.strictEqual(FLAT6_PHASES_DEG[6], 120);
    assert.strictEqual(FLAT6_PHASES_DEG[2], 240);
    assert.strictEqual(FLAT6_PHASES_DEG[4], 360);
    assert.strictEqual(FLAT6_PHASES_DEG[3], 480);
    assert.strictEqual(FLAT6_PHASES_DEG[5], 600);
  });

  it('bounds piston travel cleanly to stroke across the entire 720-degree cycle', () => {
    let minP = Infinity;
    let maxP = -Infinity;
    for (let deg = 0; deg < 720; deg += 5) {
      const pose = evaluateFlat6Cylinder(1, deg);
      minP = Math.min(minP, pose.pistonTravelM);
      maxP = Math.max(maxP, pose.pistonTravelM);
      assert.ok(Number.isFinite(pose.rodSwingRad));
    }
    const totalStroke = maxP - minP;
    assert.ok(Math.abs(totalStroke - FLAT6_STROKE_M) < 0.002, `Expected ~${FLAT6_STROKE_M}m, got ${totalStroke.toFixed(4)}m`);
  });

  it('opens exhaust before TDC overlap and intake after, keeping valves seated on compression/power', () => {
    assert.strictEqual(camLobeLift(60, 345, 575), 0); // seated during power stroke
    assert.ok(camLobeLift(460, 345, 575) > FLAT6_VALVE_MAX_LIFT_M * 0.9); // near peak intake lift
    assert.ok(camLobeLift(270, 155, 385) > FLAT6_VALVE_MAX_LIFT_M * 0.9); // near peak exhaust lift
    assert.ok(camLobeLift(360, 345, 575) > 0 && camLobeLift(360, 155, 385) > 0, 'Overlap near TDC');
  });
});
