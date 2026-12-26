import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDRSPermissibility,
  calculateActiveAeroActuator,
} from './activeAeroActuatorDynamics';

test('evaluateDRSPermissibility correctly gates DRS activation', () => {
  // Case 1: High speed, low lateral G, full throttle, no braking -> Allowed
  const allowed = evaluateDRSPermissibility(220, 0.05, 100, 0.0);
  assert.equal(allowed.permissible, true);
  assert.equal(allowed.reason, null);

  // Case 2: Below 100 km/h speed threshold -> Inhibited
  const lowSpeed = evaluateDRSPermissibility(75, 0.05, 100, 0.0);
  assert.equal(lowSpeed.permissible, false);
  assert.match(lowSpeed.reason || '', /Below 100 km\/h/);

  // Case 3: High lateral cornering load (> 0.25G) -> Inhibited for downforce stability
  const cornering = evaluateDRSPermissibility(190, 0.85, 100, 0.0);
  assert.equal(cornering.permissible, false);
  assert.match(cornering.reason || '', /0\.25G/);

  // Case 4: Braking active (< -0.15G) -> Inhibited immediately for airbrake
  const braking = evaluateDRSPermissibility(210, 0.0, 0, -0.6);
  assert.equal(braking.permissible, false);
  assert.match(braking.reason || '', /Braking Deceleration/);
});

test('calculateActiveAeroActuator converts flap angle to stroke and determines mode', () => {
  // DRS mode (0 deg)
  const drs = calculateActiveAeroActuator({ flapAngleDeg: 0, speedKMH: 250 });
  assert.equal(drs.aeroMode, 'DRS_LOW_DRAG');
  assert.equal(drs.strokeMm, 0);
  assert.equal(drs.strokePct, 0);

  // Track baseline mode (14 deg)
  const track = calculateActiveAeroActuator({ flapAngleDeg: 14, speedKMH: 200 });
  assert.equal(track.aeroMode, 'TRACK_BASELINE');
  assert.ok(track.strokeMm > 15 && track.strokeMm < 20);

  // Airbrake mode (34 deg)
  const airbrake = calculateActiveAeroActuator({ flapAngleDeg: 34, speedKMH: 260 });
  assert.equal(airbrake.aeroMode, 'AIRBRAKE_RETARD');
  assert.ok(airbrake.strokeMm > 40 && airbrake.strokeMm <= 48);
  assert.ok(airbrake.airbrakeDecelG > 0.1, 'Airbrake should provide substantial drag deceleration');
});

test('calculateActiveAeroActuator computes dynamic pressure, wing loads and hydraulic pressure', () => {
  // High-speed track run at 285 km/h with 22 deg flap
  const result = calculateActiveAeroActuator({
    speedKMH: 285,
    flapAngleDeg: 22,
    cylinderBoreMm: 22.0,
    bellcrankArmMm: 42.0,
  });

  // Dynamic pressure at 285 km/h (79.2 m/s): 0.5 * 1.225 * 79.2^2 ≈ 3840 Pa
  assert.ok(
    result.dynamicPressureQPa >= 3500 && result.dynamicPressureQPa <= 4200,
    `Dynamic pressure out of expected range: ${result.dynamicPressureQPa}`
  );

  // Downforce on active flap element should be substantial (> 1500 N)
  assert.ok(
    result.flapDownforceN >= 1500,
    `Flap downforce unexpectedly low: ${result.flapDownforceN} N`
  );

  // Hydraulic actuator pressure required should be within realistic 30 - 150 bar range
  assert.ok(
    result.hydraulicPressureBar >= 20 && result.hydraulicPressureBar <= 160,
    `Hydraulic pressure out of realistic range: ${result.hydraulicPressureBar} bar`
  );

  // High-speed slew rate response time must be under 250ms for 22 deg
  assert.ok(
    result.slewTimeMs <= 250,
    `Slew time too slow: ${result.slewTimeMs} ms`
  );

  // Front diffuser synchronization (0 - 12 deg)
  assert.ok(
    result.frontDiffuserAngleDeg >= 6 && result.frontDiffuserAngleDeg <= 8,
    `Front diffuser angle out of expected sync range: ${result.frontDiffuserAngleDeg}`
  );
});
