import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateRearAxleSteeringKinematics,
  OEM_GT3RS_WHEELBASE_M,
  OEM_GT3RS_MAX_RAS_DEG,
  MAX_ACTUATOR_STROKE_MM,
} from './rearAxleSteeringKinematics';

describe('Active Rear-Axle Steering (RAS / 4WS) Kinematics (ADS-2026 Ch. 60/65)', () => {
  it('should track on-center with zero rear steer and zero stroke when front steer is 0 deg', () => {
    const result = calculateRearAxleSteeringKinematics({
      scenario: 'MANUAL',
      frontSteerAngleDeg: 0.0,
      vehicleSpeedKMH: 100,
    });

    assert.strictEqual(result.frontSteerAngleDeg, 0.0);
    assert.strictEqual(result.rearSteerAngleDeg, 0.0);
    assert.strictEqual(result.steeringRegime, 'ON_CENTER_STRAIGHT');
    assert.strictEqual(result.phaseRelation, 'Neutral Tracking');
    assert.strictEqual(result.actuatorStrokeMM, 0.0);
    assert.strictEqual(result.wheelbaseDeltaMM, 0);
    assert.strictEqual(result.virtualWheelbaseM, OEM_GT3RS_WHEELBASE_M);
  });

  it('should steer counter-phase at low speed (<50 km/h) to shorten virtual wheelbase in HAIRPIN_AGILITY', () => {
    const result = calculateRearAxleSteeringKinematics({
      scenario: 'HAIRPIN_AGILITY',
      vehicleSpeedKMH: 25,
      frontSteerAngleDeg: 20.0,
    });

    assert.strictEqual(result.scenario, 'HAIRPIN_AGILITY');
    assert.strictEqual(result.steeringRegime, 'COUNTER_PHASE_AGILITY');
    assert.strictEqual(result.phaseRelation, 'Counter-Phase');
    // Rear steers in opposite direction to front (negative for positive front)
    assert.ok(result.rearSteerAngleDeg < 0, 'Rear steer should be negative in right turn');
    assert.ok(Math.abs(result.rearSteerAngleDeg) <= OEM_GT3RS_MAX_RAS_DEG);
    // Actuator stroke should be negative linear travel
    assert.ok(result.actuatorStrokeMM < 0 && Math.abs(result.actuatorStrokeMM) <= MAX_ACTUATOR_STROKE_MM);
    // Virtual wheelbase should be shorter than physical (negative delta)
    assert.ok(result.wheelbaseDeltaMM < 0, 'Wheelbase delta should be negative');
    assert.ok(result.virtualWheelbaseM < OEM_GT3RS_WHEELBASE_M);
    // Turning radius should be contracted (reduction > 0)
    assert.ok(result.turningRadiusReductionPct > 0, 'Turning radius should be reduced');
    assert.ok(result.effective4WSTurningRadiusM < result.standardTurningRadiusM);
  });

  it('should transition smoothly through zero in NEUTRAL_TRANSITION window (50-80 km/h)', () => {
    const result = calculateRearAxleSteeringKinematics({
      scenario: 'SLALOM_TRANSITION',
      vehicleSpeedKMH: 65,
      frontSteerAngleDeg: 12.0,
    });

    assert.strictEqual(result.scenario, 'SLALOM_TRANSITION');
    assert.strictEqual(result.steeringRegime, 'NEUTRAL_TRANSITION');
    // Rear steer angle should be very small near transition neutral point
    assert.ok(Math.abs(result.rearSteerAngleDeg) < 1.0);
    assert.ok(Math.abs(result.actuatorStrokeMM) < 3.0);
  });

  it('should steer in-phase at high speed (>80 km/h) to extend virtual wheelbase in HIGH_SPEED_LANE_CHANGE', () => {
    const result = calculateRearAxleSteeringKinematics({
      scenario: 'HIGH_SPEED_LANE_CHANGE',
      vehicleSpeedKMH: 140,
      frontSteerAngleDeg: 5.0,
    });

    assert.strictEqual(result.scenario, 'HIGH_SPEED_LANE_CHANGE');
    assert.strictEqual(result.steeringRegime, 'IN_PHASE_STABILITY');
    assert.strictEqual(result.phaseRelation, 'Same-Phase');
    // Rear steers in same direction as front (positive for positive front)
    assert.ok(result.rearSteerAngleDeg > 0, 'Rear steer should be positive in right turn');
    // Virtual wheelbase should be longer than physical (positive delta)
    assert.ok(result.wheelbaseDeltaMM > 0, 'Wheelbase delta should be positive');
    assert.ok(result.virtualWheelbaseM > OEM_GT3RS_WHEELBASE_M);
    // Lateral response lag should be significantly suppressed
    assert.ok(result.lateralResponseLagMs < 80, 'Response lag should be under 80ms');
  });

  it('should provide high-speed stability and side-slip suppression in TRACK_ATTACK_SCHWEDENKREUZ', () => {
    const result = calculateRearAxleSteeringKinematics({
      scenario: 'TRACK_ATTACK_SCHWEDENKREUZ',
      vehicleSpeedKMH: 240,
      frontSteerAngleDeg: 3.5,
    });

    assert.strictEqual(result.scenario, 'TRACK_ATTACK_SCHWEDENKREUZ');
    assert.strictEqual(result.steeringRegime, 'IN_PHASE_STABILITY');
    assert.ok(result.rearSteerAngleDeg > 0);
    assert.ok(result.chassisSideSlipBetaDeg < 2.0, 'Side-slip beta angle should be suppressed');
    assert.ok(result.virtualWheelbaseM > 2.7, 'Virtual wheelbase should extend beyond 2.7m');
  });

  it('should clamp actuator stroke within physical mechanical limits (±6.5 mm)', () => {
    const result = calculateRearAxleSteeringKinematics({
      scenario: 'MANUAL',
      frontSteerAngleDeg: 25.0,
      vehicleSpeedKMH: 10,
      maxRasAngleDeg: 2.0,
    });

    assert.ok(Math.abs(result.actuatorStrokeMM) <= MAX_ACTUATOR_STROKE_MM);
    assert.ok(Math.abs(result.actuatorStrokePct) <= 100.0);
    assert.ok(result.actuatorElectricalPowerW > 0 && result.actuatorElectricalPowerW <= 850);
  });
});
