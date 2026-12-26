import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateChassisTorsion,
  DEFAULT_992_GT3_RS_ROLL_CAGE,
  DEFAULT_BASE_MONOCOQUE_KNM_DEG,
  CHASSIS_TORSION_PRESETS,
} from './chassisTorsionDynamics';

describe('Body-in-White Torsional Rigidity & Load Paths (ADS-2026 Ch. 10)', () => {
  it('should sum base monocoque rigidity and roll cage triangulation bonus', () => {
    const withCage = calculateChassisTorsion({
      lateralAccelG: 1.0,
      rollCageSpec: DEFAULT_992_GT3_RS_ROLL_CAGE,
    });
    assert.strictEqual(withCage.baseMonocoqueStiffnessKNmDeg, DEFAULT_BASE_MONOCOQUE_KNM_DEG);
    assert.strictEqual(withCage.rollCageStiffnessBonusKNmDeg, 10.0);
    assert.strictEqual(withCage.totalTorsionalStiffnessKNmDeg, 38.5);
    assert.strictEqual(withCage.rollCageStiffnessGainPct, 35.1);

    const withoutCage = calculateChassisTorsion({
      lateralAccelG: 1.0,
      rollCageSpec: {
        enabled: false,
        material: 'WELDED_STEEL_CDS',
        addedStiffnessKNmDeg: 0,
        massKg: 0,
        triangulationNodes: 0,
      },
    });
    assert.strictEqual(withoutCage.totalTorsionalStiffnessKNmDeg, 28.5);
  });

  it('should calculate exact angular twist under static 10 kNm laboratory test rig', () => {
    const rigResult = calculateChassisTorsion({
      lateralAccelG: 0,
      externalTestTorqueKNm: 10.0,
      rollCageSpec: DEFAULT_992_GT3_RS_ROLL_CAGE,
    });

    // theta = 10 / 38.5 = 0.2597 deg ≈ 15.58 arcmin
    assert.strictEqual(rigResult.totalAppliedTorsionKNm, 10.0);
    assert.ok(Math.abs(rigResult.chassisTwistAngleDeg - 0.2597) < 0.001);
    assert.ok(Math.abs(rigResult.chassisTwistAngleArcmin - 15.58) < 0.05);
  });

  it('should calculate asymmetric single-wheel vertical curb strike torque', () => {
    const curbStrike = calculateChassisTorsion({
      lateralAccelG: 1.0,
      verticalCurbImpulseN: 9000,
      singleWheelAsymmetricLoad: true,
      trackFrontM: 1.63,
    });

    // Curb torque = 9000 * (1.63 / 2) / 1000 = 7.335 kNm ≈ 7.34 kNm
    assert.ok(curbStrike.curbStrikeTorqueKNm > 7.3 && curbStrike.curbStrikeTorqueKNm < 7.4);
    assert.ok(curbStrike.totalAppliedTorsionKNm > 7.3);
  });

  it('should demonstrate series compliance coupling with high suspension transfer efficiency', () => {
    const stiffChassis = calculateChassisTorsion({
      lateralAccelG: 1.2,
      baseMonocoqueStiffnessKNmDeg: 28.5,
      rollCageSpec: DEFAULT_992_GT3_RS_ROLL_CAGE, // 38.5 kNm/deg
    });

    // A rigid chassis must deliver > 95% suspension efficiency
    assert.ok(stiffChassis.suspensionTransferEfficiencyPct > 95.0);
    assert.ok(stiffChassis.effectiveChassisSpringRateNPerMM > 1500.0);

    const softChassis = calculateChassisTorsion({
      lateralAccelG: 1.2,
      baseMonocoqueStiffnessKNmDeg: 18.0,
      rollCageSpec: { enabled: false, material: 'WELDED_STEEL_CDS', addedStiffnessKNmDeg: 0, massKg: 0, triangulationNodes: 0 },
    });

    // Softer chassis should have lower transfer efficiency
    assert.ok(softChassis.suspensionTransferEfficiencyPct < stiffChassis.suspensionTransferEfficiencyPct);
    assert.ok(softChassis.chassisComplianceLossPct > stiffChassis.chassisComplianceLossPct);
  });

  it('should calculate finite element structural nodes with zero twist at center CG', () => {
    const result = calculateChassisTorsion({
      lateralAccelG: 1.2,
      externalTestTorqueKNm: 8.0,
    });

    assert.strictEqual(result.nodes.length, 5);

    // Center tub node at x = 0 should have zero twist
    const centerNode = result.nodes.find((n) => n.xPositionM === 0);
    assert.ok(centerNode);
    assert.strictEqual(centerNode.twistAngleDeg, 0);
    assert.strictEqual(centerNode.deflectionMM, 0);

    // Front subframe node should have positive twist; rear should have negative twist
    const frontNode = result.nodes.find((n) => n.xPositionM > 1.0);
    const rearNode = result.nodes.find((n) => n.xPositionM < -1.0);
    assert.ok(frontNode && frontNode.twistAngleDeg > 0);
    assert.ok(rearNode && rearNode.twistAngleDeg < 0);
  });

  it('should maintain Von Mises stress within yield safety limits for track driving', () => {
    const result = calculateChassisTorsion({
      lateralAccelG: 1.5,
      verticalCurbImpulseN: 8500,
      singleWheelAsymmetricLoad: true,
    });

    assert.ok(result.peakVonMisesStressMPa > 50.0);
    // Safety factor against 480 MPa yield must be greater than 1.5
    assert.ok(result.yieldSafetyFactor > 1.5);
  });

  it('should execute all 5 curated motorsport circuit presets without error', () => {
    for (const preset of CHASSIS_TORSION_PRESETS) {
      const result = calculateChassisTorsion(preset);

      assert.ok(result.totalTorsionalStiffnessKNmDeg > 20.0);
      assert.ok(result.nodes.length === 5);
      assert.ok(result.stiffnessComparison.length === 5);
      assert.ok(result.torqueTwistCurve.length === 7);
      assert.ok(result.suspensionTransferEfficiencyPct > 90.0);
    }
  });
});
