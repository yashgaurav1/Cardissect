import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { buildDrivingConfig } from './vehicleConfig';
import { PROVING_CIRCUIT, gridSpawnPose, projectOntoTrack } from './trackModel';
import { createInitialVehicleState, putOnTrack, resolveCarCollision, stepVehicleDynamics } from './vehicleDynamics';
import { formatLap, LapTimer } from './lapTimer';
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
  // This car's record is 3.2 s to 100 km/h, so after 3.0 s it must be close to, but not past, 100
  assert.ok(state.speedKMH > 92 && state.speedKMH < 102, `Expected just under 100 km/h after 3s, got ${state.speedKMH.toFixed(1)}`);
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
  assert.equal(getVehicleReadiness('porsche-911-gt3-rs-992').exteriorKind, 'Detailed model');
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

/** A level, endless straight, so a launch is measured without corners or hills. */
const STRAIGHT = {
  ...PROVING_CIRCUIT,
  samples: Array.from({ length: 3 }, (_, i) => ({ ...PROVING_CIRCUIT.samples[0], s: i / 3, x: 0, y: 0, z: i * 4000 - 3000, tx: 0, tz: 1, nx: -1, nz: 0, curvature: 0, slope: 0, barrierHalf: 12 })),
};
const coast = { throttle: 0, brake: 0, steer: 0, handbrake: false };

test('Every car reaches 100 km/h in its recorded time', () => {
  for (const [slug, record] of Object.entries(VEHICLE_REGISTRY as Record<string, any>)) {
    const recorded = record.performance?.acceleration0to100KMH?.value;
    if (!recorded) continue;
    const cfg = buildDrivingConfig(record);
    let s = createInitialVehicleState(0, 0, 0, cfg);
    let t = 0;
    while (s.speedKMH < 100 && t < 20) {
      s = stepVehicleDynamics(s, { ...coast, throttle: 1 }, cfg, STRAIGHT, 1 / 60, t);
      t += 1 / 60;
    }
    assert.ok(Math.abs(t - recorded) < 0.25, `${slug}: recorded ${recorded} s, drives ${t.toFixed(2)} s`);
  }
});

test('Throttle while rolling backwards stops the car and drives it forward', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  let s = { ...createInitialVehicleState(0, 0, 0, cfg), vz: -4, speedMS: 4, gear: 0 };
  for (let i = 0; i < 120; i++) s = stepVehicleDynamics(s, { ...coast, throttle: 1 }, cfg, STRAIGHT, 1 / 60, i / 60);
  assert.ok(s.vz > 2 && s.gear > 0, `moving forward after 2 s (v=${s.vz.toFixed(1)}, gear ${s.gear})`);
});

test('Full steering lock at speed turns the car without spinning it', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  let s = { ...createInitialVehicleState(0, 0, 0, cfg), vz: 30, speedMS: 30, gear: 3 };
  for (let i = 0; i < 20; i++) s = stepVehicleDynamics(s, { ...coast, throttle: 0.5, steer: 1 }, cfg, STRAIGHT, 1 / 60, i / 60);
  const heading = Math.atan2(s.vx, s.vz);
  assert.ok(Math.abs(s.yaw) > 0.03, 'it turns');
  assert.ok(Math.abs(s.yaw - heading) < 0.2, `nose stays near the direction of travel (${(s.yaw - heading).toFixed(2)} rad)`);
});

test('Back on track puts the car at rest on the road, facing forward', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const at = PROVING_CIRCUIT.samples[200];
  const lost = { ...createInitialVehicleState(at.x + at.nx * 11, at.z + at.nz * 11, 2, cfg), vx: 9, speedMS: 9, trackS: at.s };
  const s = putOnTrack(lost, PROVING_CIRCUIT, true);
  const p = projectOntoTrack(PROVING_CIRCUIT, s.x, s.z);
  assert.ok(Math.abs(p.lateral) < PROVING_CIRCUIT.roadHalfM - 1, 'on the road');
  assert.equal(s.speedMS, 0);
  assert.ok(Math.sin(s.yaw) * at.tx + Math.cos(s.yaw) * at.tz > 0.95, 'facing along the track');
});

test('Lap timer keeps the best lap and reports the gap to it', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const clock = new LapTimer('test');
  const car = { ...createInitialVehicleState(0, 0, 0, cfg), lapStarted: true, lapStartSec: 0 };
  const lap = (from: number, secs: number) => {
    let gap: number | null = null;
    for (let i = 0; i < 600; i++) gap = clock.update({ ...car, lapStartSec: from, trackS: i / 600 }, from + (i / 600) * secs) ?? gap;
    return gap;
  };
  lap(0, 90);
  clock.update({ ...car, lapStartSec: 90, lastLapSec: 90, trackS: 0 }, 90);
  assert.equal(clock.best?.time, 90);
  const gap = lap(90, 80);
  assert.ok(gap !== null && gap < -8 && gap > -11, `ahead by about ten seconds at the end (${gap})`);
  assert.equal(formatLap(83.456), '1:23.46');
  assert.equal(formatLap(null), '–');
});

test('A lap put back on the track starts again only at the line', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['ferrari-f40']);
  const at = PROVING_CIRCUIT.samples[Math.floor(PROVING_CIRCUIT.samples.length * 0.06)];
  let s = putOnTrack({ ...createInitialVehicleState(at.x, at.z, 0, cfg), lapStarted: true, nextCheckpoint: 1, trackS: 0.06 }, PROVING_CIRCUIT, false);
  let t = 20;
  for (let i = 0; i < 60; i++, t += 1 / 60) s = stepVehicleDynamics(s, { throttle: 0.5, brake: 0, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, t, 99);
  assert.equal(s.lapStarted, false, 'No lap begins part way round');
  for (let i = 0; i < 60 * 180 && !s.lapStarted; i++, t += 1 / 60) s = stepVehicleDynamics(s, computeAIControl(s, cfg, PROVING_CIRCUIT, 'expert', []), cfg, PROVING_CIRCUIT, 1 / 60, t, 99);
  assert.ok(s.lapStarted && s.trackS < 0.02, `The lap begins at the line (${s.trackS.toFixed(3)})`);
});

test('A lap with all four wheels off the road is timed but never becomes the best', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const spawn = gridSpawnPose(PROVING_CIRCUIT, 0);
  let s = createInitialVehicleState(spawn.x, spawn.z, spawn.yaw, cfg);
  let t = 0;
  let cut = false;
  for (let i = 0; i < 60 * 260 && s.lap < 3; i++, t += 1 / 60) {
    s = stepVehicleDynamics(s, computeAIControl(s, cfg, PROVING_CIRCUIT, 'expert', []), cfg, PROVING_CIRCUIT, 1 / 60, t, 99);
    if (!cut && s.lap === 2 && s.trackS > 0.3) { // one trip across the grass in the second lap
      cut = true;
      const p = PROVING_CIRCUIT.samples[Math.floor(s.trackS * PROVING_CIRCUIT.samples.length)];
      const out = PROVING_CIRCUIT.roadHalfM + 2.5;
      const off = stepVehicleDynamics({ ...s, x: p.x + p.nx * out, z: p.z + p.nz * out }, { throttle: 0, brake: 0, steer: 0, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, t, 99);
      assert.equal(off.lapCounts, false);
      s = { ...s, lapCounts: off.lapCounts };
    }
    if (s.lap === 2 && !cut) assert.ok(s.bestLapSec !== null, 'The clean first lap is kept');
  }
  assert.ok(cut && s.lap === 3, 'Two laps driven');
  assert.equal(s.lastLapCounts, false);
  assert.ok(s.bestLapSec !== null && s.bestLapSec !== s.lastLapSec, 'The best is still the clean lap');
});

test('Leaning on the barrier costs real speed', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const p = PROVING_CIRCUIT.samples[10];
  const side = p.barrierHalf - 1;
  const v = 87 / 3.6;
  let s = { ...createInitialVehicleState(p.x - p.nx * side, p.z - p.nz * side, Math.atan2(p.tx, p.tz), cfg), vx: p.tx * v, vz: p.tz * v, speedMS: v };
  for (let i = 0; i < 150; i++) s = stepVehicleDynamics(s, { throttle: 1, brake: 0, steer: 1, handbrake: false }, cfg, PROVING_CIRCUIT, 1 / 60, 0);
  assert.ok(s.speedKMH < 62, `87 km/h falls well away in 2.5 s of scraping (${s.speedKMH.toFixed(0)})`);
  assert.ok(s.scrapeMS > 1, 'The scrape is reported for sparks and sound');
});
