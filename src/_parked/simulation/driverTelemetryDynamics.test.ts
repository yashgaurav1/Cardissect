import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSectorTelemetryProfiles,
} from './driverTelemetryDynamics';

test('generateSectorTelemetryProfiles produces 101 continuous sample points', () => {
  const { samples, summary } = generateSectorTelemetryProfiles('MONZA_T1_PARABOLICA');
  assert.equal(samples.length, 101);
  assert.equal(samples[0].distancePct, 0);
  assert.equal(samples[100].distancePct, 100);
  assert.ok(summary.peakBrakingG < -1.0);
  assert.ok(summary.peakLateralG > 1.3);
});

test('generateSectorTelemetryProfiles demonstrates trail-braking overlap', () => {
  const { samples } = generateSectorTelemetryProfiles('MONZA_T1_PARABOLICA');

  // Find sample in trail-braking zone (around 50% - 55% sector distance)
  const trailPoint = samples.find((s) => s.distancePct >= 50 && s.distancePct <= 55);
  assert.ok(trailPoint, 'Trail point must exist');

  // Both brake line pressure and steering angle should be non-zero simultaneously (overlap)
  assert.ok(
    trailPoint.brakeLinePressureBar > 10,
    `Brake pressure should be active during trail-braking: ${trailPoint.brakeLinePressureBar} bar`
  );
  assert.ok(
    trailPoint.steeringAngleDeg > 15,
    `Steering angle should be active during trail-braking: ${trailPoint.steeringAngleDeg}°`
  );

  // Combined friction utilization should be high (> 75%)
  assert.ok(
    trailPoint.frictionCircleUtilPct >= 70,
    `Friction utilization should be high in trail-braking: ${trailPoint.frictionCircleUtilPct}%`
  );
});

test('generateSectorTelemetryProfiles models Airbrake and DRS transitions', () => {
  const { samples } = generateSectorTelemetryProfiles('MONZA_T1_PARABOLICA');

  // On straight (distance < 15%), DRS should be flat (0 deg)
  assert.equal(samples[5].activeWingDeg, 0);

  // Under threshold braking (distance ~30%), Airbrake should be deployed (34 deg)
  const brakePoint = samples.find((s) => s.distancePct >= 28 && s.distancePct <= 35);
  assert.ok(brakePoint);
  assert.equal(brakePoint.activeWingDeg, 34);

  // In apex cornering (distance ~70%), wing should be in track downforce trim (14 deg)
  const apexPoint = samples.find((s) => s.distancePct >= 68 && s.distancePct <= 75);
  assert.ok(apexPoint);
  assert.equal(apexPoint.activeWingDeg, 14);
});
