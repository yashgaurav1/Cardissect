import { test } from 'node:test';
import assert from 'node:assert';
import {
  calculateCylinderIndicatorPV,
  calculateDualClutchTransmissionGears,
  calculateElectricPowertrainHV,
} from './powertrainDynamics';

// ==================== TEST SUITES ====================

test('Powertrain Metrology & Thermodynamics Model', async (t) => {
  await t.test('should calculate valid 4-stroke P-V cycle with peak pressure at ~12 deg ATDC', () => {
    const intake = calculateCylinderIndicatorPV(90, 6000);
    const compression = calculateCylinderIndicatorPV(300, 6000);
    const combustionPeak = calculateCylinderIndicatorPV(372, 6000);
    const exhaust = calculateCylinderIndicatorPV(600, 6000);

    assert.strictEqual(intake.thermodynamicState, 'Intake');
    assert.strictEqual(compression.thermodynamicState, 'Compression');
    assert.strictEqual(combustionPeak.thermodynamicState, 'Combustion & Expansion');
    assert.strictEqual(exhaust.thermodynamicState, 'Exhaust Blowdown');

    assert.ok(combustionPeak.cylinderPressureBar > compression.cylinderPressureBar, 'Combustion pressure must exceed compression');
    assert.ok(combustionPeak.cylinderPressureBar >= 140, 'Peak combustion pressure should reach ~142 bar');
    assert.ok(compression.cylinderPressureBar > intake.cylinderPressureBar, 'Compression pressure must exceed intake');
    assert.strictEqual(combustionPeak.imepBar, 15.4);
    assert.strictEqual(combustionPeak.bmepBar, 13.6);
  });

  await t.test('should calculate accurate high-speed piston kinematics at 9000 RPM redline', () => {
    const tdc = calculateCylinderIndicatorPV(0, 9000);
    const midStroke = calculateCylinderIndicatorPV(90, 9000);
    const bdc = calculateCylinderIndicatorPV(180, 9000);

    assert.strictEqual(tdc.pistonPositionMM, 0, 'Piston must be at 0mm at TDC');
    assert.ok(Math.abs(bdc.pistonPositionMM - 81.5) < 0.1, 'Piston must reach full stroke (81.5mm) at BDC');
    assert.strictEqual(tdc.pistonVelocityMPS, 0, 'Velocity must be 0 m/s at TDC');
    assert.ok(midStroke.pistonVelocityMPS > 20, 'Mid-stroke velocity at 9000 RPM must exceed 20 m/s');
    assert.ok(tdc.pistonAccelMPS2 > 25000, 'TDC acceleration at 9000 RPM must be extreme (>25,000 m/s2)');
  });

  await t.test('should calculate gear ratio progression and redline speeds for 7-speed PDK', () => {
    const firstGear = calculateDualClutchTransmissionGears(1, 9000);
    const thirdGear = calculateDualClutchTransmissionGears(3, 9000);
    const seventhGear = calculateDualClutchTransmissionGears(7, 9000);

    assert.strictEqual(firstGear.activeClutch, 'Clutch 1 (Odd: 1,3,5,7)');
    assert.strictEqual(firstGear.preselectedNextGear, 2);
    assert.ok(seventhGear.vehicleSpeedKMH > thirdGear.vehicleSpeedKMH);
    assert.ok(thirdGear.vehicleSpeedKMH > firstGear.vehicleSpeedKMH);
    assert.ok(seventhGear.vehicleSpeedKMH >= 290, '7th gear at 9000 RPM must reach near 296 km/h');
  });

  await t.test('should simulate 800V HV battery discharge voltage sag and regenerative braking', () => {
    const fullThrottle = calculateElectricPowertrainHV(100, 0, 90);
    const heavyRegen = calculateElectricPowertrainHV(0, 100, 90);

    assert.strictEqual(fullThrottle.operatingMode, 'Propulsion (Discharge)');
    assert.ok(fullThrottle.currentAmps > 400, 'Current must exceed 400A under 100% throttle');
    assert.ok(fullThrottle.terminalVoltageV < fullThrottle.openCircuitVoltageV, 'Terminal voltage must sag under load');

    assert.strictEqual(heavyRegen.operatingMode, 'Regenerative Braking');
    assert.ok(heavyRegen.regenRecoveredKW >= 200, 'Regen must recover >= 200 kW under 100% braking');
    assert.ok(heavyRegen.terminalVoltageV > heavyRegen.openCircuitVoltageV, 'Terminal voltage must rise during charge regen');
  });
});
