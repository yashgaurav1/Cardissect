import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { buildDrivingConfig } from './vehicleConfig';
import { PROVING_CIRCUIT, gridSpawnPose, projectOntoTrack } from './trackModel';
import { createInitialVehicleState, resolveCarCollision, stepVehicleDynamics } from './vehicleDynamics';
import { computeAIControl } from './aiDriver';
import { getFleetReadinessSummary, getVehicleReadiness } from './readinessRegistry';

test('buildDrivingConfig produces distinct vehicle-specific specs for 911 GT3 RS, Huracan STO, and Rimac Nevera', () => {
  const gt3 = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const sto = buildDrivingConfig(VEHICLE_REGISTRY['lamborghini-huracan-sto']);
  const nevera = buildDrivingConfig(VEHICLE_REGISTRY['rimac-nevera']);

  assert.equal(gt3.powertrain, 'ICE');
  assert.equal(sto.powertrain, 'ICE');
  assert.equal(nevera.powertrain, 'EV');

  assert.ok(gt3.redlineRPM >= 8500, '911 GT3 RS high-revving flat-6');
  assert.ok(gt3.massKG < sto.massKG || gt3.massKG !== nevera.massKG, 'Distinct vehicle curb weights');
  assert.ok(nevera.peakPowerKW > 1300, 'Rimac Nevera quad-motor power');
  assert.ok(nevera.gearRatios.length < gt3.gearRatios.length, 'EV single-speed vs 7-speed PDK');
  assert.notDeepEqual(gt3.cockpitEye, nevera.cockpitEye, 'Per-vehicle cockpit eye coordinates');
});

test('stepVehicleDynamics accelerates, brakes, reverses, steers, and clamps inside track barriers', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const spawn = gridSpawnPose(PROVING_CIRCUIT, 0);
  let state = createInitialVehicleState(spawn.x, spawn.z, spawn.yaw, cfg);

  // Straight-line acceleration for 3.0 seconds
  for (let i = 0; i < 180; i++) {
    state = stepVehicleDynamics(state, { throttle: 1, brake: 0, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, i / 60);
  }
  assert.ok(state.speedKMH > 100, `Expected >100 km/h after 3s, got ${state.speedKMH.toFixed(1)}`);
  assert.ok(state.rpm > cfg.idleRPM, 'RPM rises under throttle');
  assert.ok(state.wheelSpinRad > 0, 'Wheels rotate');

  // Speed-sensitive steering turns yaw
  const yawBefore = state.yaw;
  state = stepVehicleDynamics(state, { throttle: 0.4, brake: 0, steer: 1, handbrake: false }, cfg, PROVING_CIRCUIT, 0.25, 3.25);
  assert.notEqual(state.yaw, yawBefore, 'Steering rotates vehicle yaw');

  // Hard braking slows down and eventually reverses
  for (let i = 0; i < 360; i++) {
    state = stepVehicleDynamics(state, { throttle: 0, brake: 1, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, 3.25 + i / 60);
  }
  assert.equal(state.gear, 0, 'Holding brake from standstill engages reverse');
  const vLong = state.vx * Math.sin(state.yaw) + state.vz * Math.cos(state.yaw);
  assert.ok(vLong < -1, `Reverse yields negative forward velocity (vLong=${vLong.toFixed(2)})`);

  // Barrier collision clamping
  const offTrack = createInitialVehicleState(spawn.x + 50, spawn.z, spawn.yaw, cfg);
  const clamped = stepVehicleDynamics(offTrack, { throttle: 0, brake: 0, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, 0);
  const proj = projectOntoTrack(PROVING_CIRCUIT, clamped.x, clamped.z);
  assert.ok(Math.abs(proj.lateral) <= PROVING_CIRCUIT.barrierHalfM + 0.05, 'Vehicle clamped within barrier');
});

test('AI driver completes a full lap of PROVING_CIRCUIT with anti-skip checkpoint validation', () => {
  const stoCfg = buildDrivingConfig(VEHICLE_REGISTRY['lamborghini-huracan-sto']);
  const spawn = gridSpawnPose(PROVING_CIRCUIT, 1);
  let ai = createInitialVehicleState(spawn.x, spawn.z, spawn.yaw, stoCfg);

  const dt = 1 / 30;
  let t = 0;
  for (let step = 0; step < 30 * 95; step++) {
    const ctrl = computeAIControl(ai, stoCfg, PROVING_CIRCUIT, 'expert', []);
    ai = stepVehicleDynamics(ai, ctrl, stoCfg, PROVING_CIRCUIT, dt, t, 1);
    t += dt;
    if (ai.finished) break;
  }

  assert.equal(ai.finished, true, 'Expert AI completes 1-lap race cleanly');
  assert.ok(ai.finishTimeSec !== null && ai.finishTimeSec > 20 && ai.finishTimeSec < 95, `Plausible lap time: ${ai.finishTimeSec}`);
});

test('Readiness registry classifies all 60 vehicles honestly', () => {
  const summary = getFleetReadinessSummary();
  assert.equal(summary.total, 60, 'All 60 vehicles classified');
  assert.equal(summary.multiplayerReady, 3);
  assert.equal(getVehicleReadiness('porsche-911-gt3-rs-992').tier, 'Multiplayer Ready');
  assert.equal(getVehicleReadiness('lamborghini-huracan-sto').tier, 'Multiplayer Ready');
  assert.equal(getVehicleReadiness('rimac-nevera').tier, 'Multiplayer Ready');
  assert.equal(getVehicleReadiness('porsche-911-gt3-rs-992').exteriorKind, 'Stand-in + Procedural');
});

test('Crash & damage scenarios: low vs high-speed barrier impacts, alignment pull, and car-to-car collision', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const spawn = gridSpawnPose(PROVING_CIRCUIT, 0);

  // 1. Low-speed contact (~3 m/s) -> light scuff, zero suspension damage
  const low = createInitialVehicleState(spawn.x + PROVING_CIRCUIT.barrierHalfM + 0.1, spawn.z, spawn.yaw, cfg);
  low.vx = 3.0;
  const lowAfter = stepVehicleDynamics(low, { throttle: 0, brake: 0, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, 0);
  assert.equal(lowAfter.damage.suspension, 0, 'Light contact causes no suspension damage');

  // 2. High-speed barrier impact (~24 m/s) -> staged damage + suspension alignment pull
  const high = createInitialVehicleState(spawn.x + PROVING_CIRCUIT.barrierHalfM + 0.1, spawn.z, spawn.yaw, cfg);
  high.vx = 24.0;
  const highAfter = stepVehicleDynamics(high, { throttle: 0, brake: 0, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, 0);
  assert.ok(highAfter.damage.lastImpactMS > 12, 'High-speed impact recorded');
  assert.ok(highAfter.damage.suspension > 0, 'High-speed impact damages suspension');
  assert.notEqual(highAfter.damage.alignmentPullRad, 0, 'Suspension damage induces steering alignment pull');

  // 3. Car-to-car collision exchanges momentum and damages front/rear
  const carA = createInitialVehicleState(0, 0, 0, cfg);
  const carB = createInitialVehicleState(0, 1.5, 0, cfg);
  carA.vz = 18;
  carB.vz = 2;
  const impact = resolveCarCollision(carA, carB, cfg.massKG, cfg.massKG);
  assert.ok(impact > 10, 'Car-to-car relative impact detected');
  assert.ok(carA.vz < 18 && carB.vz > 2, 'Momentum exchanged');
  assert.ok(carA.damage.front > 0 && carB.damage.rear > 0, 'Front and rear damage assigned');
});

test('Simulated odometer distance, surface detection, and thermal progression update from physics', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const spawn = gridSpawnPose(PROVING_CIRCUIT, 0);
  let s = createInitialVehicleState(spawn.x, spawn.z, spawn.yaw, cfg);
  const temp0 = s.engineTempC;

  for (let i = 0; i < 120; i++) {
    s = stepVehicleDynamics(s, { throttle: 1, brake: 0, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, i / 60);
  }
  assert.equal(s.surface, 'asphalt');
  assert.ok(s.distanceM > 15, `Odometer integrates real distance (${s.distanceM.toFixed(1)} m)`);
  assert.ok(s.engineTempC > temp0, 'Engine coolant temperature rises under load');

  const grassCar = createInitialVehicleState(spawn.x + PROVING_CIRCUIT.roadHalfM + 2.0, spawn.z, spawn.yaw, cfg);
  const grassAfter = stepVehicleDynamics(grassCar, { throttle: 0.5, brake: 0, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, 0);
  assert.equal(grassAfter.surface, 'grass', 'Off-track surface detected as grass');
});
