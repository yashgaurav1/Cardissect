import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePadFrictionMu,
  calculateCaliperPistonAreaCm2,
  calculateBrakeHydraulicClamping,
} from './brakeHydraulicsDynamics';

test('calculatePadFrictionMu evaluates temperature friction curve', () => {
  // Cold pad under 120°C
  const coldMu = calculatePadFrictionMu(50);
  assert.ok(coldMu >= 0.36 && coldMu <= 0.42, `Cold pad mu out of bounds: ${coldMu}`);

  // Optimal track operating range (200 - 600°C)
  const trackMu = calculatePadFrictionMu(450);
  assert.ok(trackMu >= 0.45 && trackMu <= 0.55, `Track pad mu out of bounds: ${trackMu}`);

  // High-temperature fade (> 700°C)
  const fadeMu = calculatePadFrictionMu(820);
  assert.ok(fadeMu < trackMu, `Fade mu ${fadeMu} should be less than track mu ${trackMu}`);
  assert.ok(fadeMu >= 0.24, `Fade mu ${fadeMu} should not drop below absolute floor 0.24`);
});

test('calculateCaliperPistonAreaCm2 calculates monobloc piston area', () => {
  // 6-piston front caliper with 30, 34, 38 mm pistons (3 per side, opposed)
  // Single side: pi/4 * (30^2 + 34^2 + 38^2) = pi/4 * (900 + 1156 + 1444) = pi/4 * 3500 ≈ 2748.89 mm2
  // Total opposed (both sides) = 2 * 2748.89 = 5497.78 mm2 ≈ 54.98 cm2
  const frontArea = calculateCaliperPistonAreaCm2([30, 34, 38]);
  assert.ok(Math.abs(frontArea - 54.98) < 0.2, `Expected front area ~54.98 cm2, got ${frontArea}`);

  // 4-piston rear caliper with 30, 32 mm pistons (2 per side, opposed)
  // Single side: pi/4 * (30^2 + 32^2) = pi/4 * (900 + 1024) = pi/4 * 1924 ≈ 1511.1 mm2
  // Total opposed = 2 * 1511.1 = 3022.2 mm2 ≈ 30.22 cm2
  const rearArea = calculateCaliperPistonAreaCm2([30, 32]);
  assert.ok(Math.abs(rearArea - 30.22) < 0.2, `Expected rear area ~30.22 cm2, got ${rearArea}`);
});

test('calculateBrakeHydraulicClamping simulates threshold braking hydraulic pressure and clamping', () => {
  // Threshold track braking: 500 N pedal effort on Porsche GT3 RS PCCB
  const result = calculateBrakeHydraulicClamping({
    pedalForceN: 500,
    pedalRatio: 4.8,
    boosterRatio: 4.2,
    masterCylinderDiamMm: 25.4,
    frontPistons: [30, 34, 38],
    rearPistons: [30, 32],
    frontRotorDiamMm: 408,
    rearRotorDiamMm: 380,
    brakeBiasFrontRatio: 0.62,
    rotorTempC: 450,
    fluidTempC: 160,
    dryBoilingPointC: 310,
  });

  // Master line pressure should reach 120 - 220 bar under hard 500 N boosted pedal effort
  assert.ok(
    result.masterLinePressureBar >= 100 && result.masterLinePressureBar <= 250,
    `Master line pressure out of range: ${result.masterLinePressureBar} bar`
  );

  // Front caliper clamping force should be substantial (30 - 70 kN)
  assert.ok(
    result.frontClampingForceKN >= 30 && result.frontClampingForceKN <= 75,
    `Front clamping force out of range: ${result.frontClampingForceKN} kN`
  );

  // Rear caliper clamping force should be lower than front due to 4-piston and bias
  assert.ok(
    result.rearClampingForceKN < result.frontClampingForceKN,
    `Rear clamping force ${result.rearClampingForceKN} should be less than front ${result.frontClampingForceKN}`
  );

  // Total braking torque should be massive (> 8000 Nm)
  assert.ok(
    result.totalBrakingTorqueNm > 8000,
    `Total braking torque unexpectedly low: ${result.totalBrakingTorqueNm} Nm`
  );

  // Fluid boiling margin (310 - 160 = 150°C) is safe
  assert.equal(result.fluidStatus, 'Optimal Safety Margin');
  assert.ok(result.fluidBoilingMarginC >= 140);
  assert.equal(result.padStatus, 'Optimal Track Operating Window');
});

test('calculateBrakeHydraulicClamping flags fluid thermal stress at high temperatures', () => {
  const result = calculateBrakeHydraulicClamping({
    pedalForceN: 400,
    rotorTempC: 720,
    fluidTempC: 285, // only 25°C below 310°C boiling point
    dryBoilingPointC: 310,
  });

  assert.equal(result.fluidStatus, 'Vapor Lock Risk');
  assert.ok(result.fluidBoilingMarginC <= 30);
  assert.equal(result.padStatus, 'Thermal Fade Inception');
});
