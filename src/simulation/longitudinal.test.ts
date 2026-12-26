import { describe, it } from 'node:test';
import assert from 'node:assert';
import { LongitudinalModel, VehiclePhysicalParameters } from './LongitudinalModel';

describe('Longitudinal Vehicle Dynamics Physics Model', () => {
  const porscheParams: VehiclePhysicalParameters = {
    curbWeightKG: 1450,
    dragCoefficientCd: 0.39,
    frontalAreaM2: 2.08,
    wheelRadiusM: 0.345, // approx 21-inch 335/30 R21
    gearRatios: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84],
    finalDriveRatio: 4.19,
    drivelineEfficiency: 0.92,
    cgHeightM: 0.44,
    wheelbaseM: 2.457,
    pitchStiffnessNMPerRad: 120000,
  };

  const model = new LongitudinalModel(porscheParams);

  it('should calculate aerodynamic drag in accordance with quadratic law', () => {
    const dragAt50 = model.calculateAeroDrag(50); // ~180 km/h
    const dragAt100 = model.calculateAeroDrag(100); // ~360 km/h

    // Quadratic relationship: doubling speed should quadruple aerodynamic drag
    const ratio = dragAt100 / dragAt50;
    assert(Math.abs(ratio - 4.0) < 0.05, `Drag ratio ${ratio} must be approximately 4.0`);
  });

  it('should simulate standing start acceleration within realistic GT3 RS bounds', () => {
    const trajectory = model.simulateStandingStart(15.0, 0.05);
    assert(trajectory.length > 0, 'Trajectory must contain simulation steps');

    // Find 0-100 km/h time
    const step100 = trajectory.find((s) => s.velocityKMH >= 100);
    assert(step100, 'Vehicle must reach 100 km/h');

    // Expected ~3.0 to ~3.6s for 911 GT3 RS
    const stepIndex = trajectory.indexOf(step100);
    const timeTo100 = stepIndex * 0.05;
    assert(
      timeTo100 >= 2.8 && timeTo100 <= 3.8,
      `0-100 km/h time ${timeTo100}s must be within realistic bounds (2.8 - 3.8s)`
    );
  });

  it('should calculate realistic body pitch angles under launch acceleration', () => {
    const pitchAt1G = model.calculatePitchAngleDeg(9.81);
    // For a stiff track suspension (~120k Nm/rad), pitch angle under 1G should be ~3.0° to 4.5°
    assert(
      pitchAt1G >= 2.5 && pitchAt1G <= 5.0,
      `Pitch angle ${pitchAt1G.toFixed(2)}° must be within realistic suspension compliance`
    );
  });
});
