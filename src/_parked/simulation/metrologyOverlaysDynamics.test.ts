import { test } from 'node:test';
import assert from 'node:assert';
import {
  calculateTorqueFlowAnimation,
  calculateCoolantCircuitFlow,
  calculateBrakeThermalColorAndGlow,
  calculateActiveAeroWakeDeflection,
} from './metrologyOverlaysDynamics';

test('3D Metrology Overlays Kinetic & Physical Models', async (t) => {
  await t.test('should calculate torque flow speed, pulse phase, and AWD split', () => {
    const rwdFlow = calculateTorqueFlowAnimation(6000, 150, 3, false, 1.5);
    const awdFlow = calculateTorqueFlowAnimation(6000, 150, 3, true, 1.5);

    assert.strictEqual(rwdFlow.frontTorqueSplitPct, 0);
    assert.strictEqual(rwdFlow.rearTorqueSplitPct, 100);
    assert.strictEqual(awdFlow.frontTorqueSplitPct, 32);
    assert.strictEqual(awdFlow.rearTorqueSplitPct, 68);
    assert.ok(rwdFlow.drivelineSpeedMPS > 40, 'Driveline speed must match ~41.67 m/s at 150 km/h');
    assert.ok(rwdFlow.hubPulseScale >= 0.85 && rwdFlow.hubPulseScale <= 1.15);
  });

  await t.test('should scale water pump coolant flow rate with engine RPM', () => {
    const idleFlow = calculateCoolantCircuitFlow(900, 85, 22, 0);
    const redlineFlow = calculateCoolantCircuitFlow(9000, 95, 22, 250);

    assert.ok(redlineFlow.flowRateLMin > idleFlow.flowRateLMin);
    assert.ok(redlineFlow.flowVelocityMPS > idleFlow.flowVelocityMPS);
    assert.ok(redlineFlow.radiatorHeatRejectionKW > idleFlow.radiatorHeatRejectionKW);
    assert.strictEqual(redlineFlow.feedLineColor, '#06b6d4');
    assert.strictEqual(redlineFlow.returnLineColor, '#f97316');
  });

  await t.test('should model brake rotor blackbody radiation glow and caliper clamping', () => {
    const coldStop = calculateBrakeThermalColorAndGlow(120, 0);
    const glowingRotor = calculateBrakeThermalColorAndGlow(760, -1.2);
    const extremeHot = calculateBrakeThermalColorAndGlow(920, -1.5);

    assert.strictEqual(coldStop.isGlowing, false);
    assert.strictEqual(glowingRotor.isGlowing, true);
    assert.strictEqual(glowingRotor.glowColorHex, '#f97316'); // Bright orange
    assert.ok(glowingRotor.clampingForceKN > 40, 'Heavy braking must generate >40 kN clamping force');
    assert.strictEqual(extremeHot.glowColorHex, '#fef08a'); // Incandescent white-yellow
    assert.ok(extremeHot.haloRadiusScale > glowingRotor.haloRadiusScale);
  });

  await t.test('should calculate aerodynamic wake deflection across active wing modes', () => {
    const drsMode = calculateActiveAeroWakeDeflection(0, 280, 0);
    const trackMode = calculateActiveAeroWakeDeflection(12, 200, 0);
    const airbrakeMode = calculateActiveAeroWakeDeflection(34, 180, -2.5);

    assert.strictEqual(drsMode.aeroModeName, 'DRS Open (Low Drag)');
    assert.strictEqual(trackMode.aeroModeName, 'High-Speed Downforce');
    assert.strictEqual(airbrakeMode.aeroModeName, 'Airbrake Deployment');

    assert.ok(airbrakeMode.effectiveDeflectionDeg > trackMode.effectiveDeflectionDeg);
    assert.ok(airbrakeMode.wakeTurbulenceFactor > drsMode.wakeTurbulenceFactor);
    assert.ok(airbrakeMode.venturiThroatSpeedRatio > trackMode.venturiThroatSpeedRatio, 'Braking dive must accelerate Venturi throat speed');
  });
});
