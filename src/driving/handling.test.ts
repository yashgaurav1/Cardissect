import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { assist, cornerLimits, withHandling, type Handling } from './handling';
import { gridSpawnPose, projectOntoTrack, PROVING_CIRCUIT as TRACK } from './trackModel';
import { buildDrivingConfig } from './vehicleConfig';
import { createInitialVehicleState, stepVehicleDynamics } from './vehicleDynamics';

const CARS = Object.entries(VEHICLE_REGISTRY as Record<string, any>);
const FIELD = { ...TRACK, roadHalfM: 5000, samples: Array.from({ length: 3 }, (_, i) => ({ ...TRACK.samples[0], s: i / 3, x: 0, y: 0, z: i * 4000 - 3000, tx: 0, tz: 1, nx: -1, nz: 0, curvature: 0, slope: 0, barrierHalf: 6000 })) };
const moving = (cfg: ReturnType<typeof buildDrivingConfig>, kmh: number) => ({ ...createInitialVehicleState(0, 0, 0, cfg), vz: kmh / 3.6, speedMS: kmh / 3.6, gear: 3 });

test('In sport every car turns far harder than its real tyres allow, at every speed', () => {
  for (const [slug, record] of CARS) {
    const turned = (handling: Handling, kmh: number) => {
      const cfg = withHandling(buildDrivingConfig(record), handling);
      let s = moving(cfg, kmh);
      for (let i = 0; i < 60; i++) s = stepVehicleDynamics(s, { throttle: 0.5, brake: 0, steer: Math.min(1, i / 12), handbrake: false }, cfg, FIELD, 1 / 60, 0);
      return Math.atan2(s.vx, s.vz) * 57.3;
    };
    for (const [kmh, least] of [[100, 33], [160, 21]]) {
      const [sport, real] = [turned('sport', kmh), turned('real', kmh)];
      assert.ok(sport > least && sport > real * 1.35, `${slug} at ${kmh} km/h turns ${sport.toFixed(0)} degrees in a second, real ${real.toFixed(0)}`);
    }
  }
});

test('Braking and steering together still turns the car', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['ferrari-f40']);
  const after = (brake: number) => {
    let s = moving(cfg, 130);
    for (let i = 0; i < 48; i++) s = stepVehicleDynamics(s, { throttle: 0, brake, steer: Math.min(1, i / 12), handbrake: false }, cfg, FIELD, 1 / 60, 0);
    return Math.atan2(s.vx, s.vz);
  };
  assert.ok(after(1) > after(0) * 0.75, `${after(1).toFixed(2)} braking against ${after(0).toFixed(2)} rolling`);
});

test('A handbrake slide swings the tail out without spinning any car, and straightens again', () => {
  for (const [slug, record] of CARS) {
    const cfg = buildDrivingConfig(record);
    let s = moving(cfg, 90);
    let most = 0;
    const angle = () => Math.abs(Math.atan2(s.vx * Math.cos(s.yaw) - s.vz * Math.sin(s.yaw), s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw))) * 57.3;
    for (let i = 0; i < 130; i++) {
      const pull = i < 42;
      s = stepVehicleDynamics(s, { throttle: pull ? 0 : 0.6, brake: 0, steer: pull ? 1 : 0, handbrake: pull }, cfg, FIELD, 1 / 60, 0);
      most = Math.max(most, angle());
    }
    assert.ok(most > 25 && most < 85, `${slug} slides at ${most.toFixed(0)} degrees`);
    assert.ok(angle() < 10, `${slug} is straight again (${angle().toFixed(0)})`);
  }
});

/** A person on a keyboard: sees the road just ahead, acts a fifth of a second late, and every key is down or up. */
function keyboardLap(slug: string, handling: Handling): { hits: number; done: boolean } {
  const cfg = withHandling(buildDrivingConfig((VEHICLE_REGISTRY as Record<string, any>)[slug]), handling);
  const grid = gridSpawnPose(TRACK, 0);
  const n = TRACK.samples.length;
  const step = TRACK.lengthM / n;
  const late: number[][] = [];
  let s = createInitialVehicleState(grid.x, grid.z, grid.yaw, cfg);
  let [steer, hits, scraping, t] = [0, 0, false, 0];
  for (; t < 180 && !s.finished; t += 1 / 60) {
    const p = projectOntoTrack(TRACK, s.x, s.z);
    const ahead = TRACK.samples[(p.index + Math.round((10 + s.speedMS * 0.75) / step)) % n];
    const off = Math.atan2(ahead.x - s.x, ahead.z - s.z) - s.yaw;
    const want = Math.atan2(Math.sin(off), Math.cos(off)) - s.yawRate * 0.22;
    let sharp = 1e-4;
    for (let i = 0; i < (s.speedMS * 1.5) / step; i++) sharp = Math.max(sharp, Math.abs(TRACK.samples[(p.index + i) % n].curvature));
    const fast = s.speedMS > Math.sqrt(17 / sharp);
    late.push([want > 0.05 ? 1 : want < -0.05 ? -1 : 0, fast ? 0 : 1, fast && s.speedMS > 12 ? 1 : 0]);
    const [w, throttle, brake] = late.length > 12 ? late.shift()! : [0, 1, 0];
    const rate = 1 / 60 / (w === 0 || w * steer < 0 ? 0.1 : 0.2);
    steer = steer < w ? Math.min(w, steer + rate) : Math.max(w, steer - rate);
    const input = { throttle, brake, steer, handbrake: false };
    s = stepVehicleDynamics(s, handling === 'assisted' ? assist(s, input, cfg, TRACK) : input, cfg, TRACK, 1 / 60, t, 1);
    if (s.scrapeMS > 1 && !scraping) hits++;
    scraping = s.scrapeMS > 1;
  }
  return { hits, done: s.finished };
}

test('A person on a keyboard gets round without living on the barrier', () => {
  const some = ['porsche-911-gt3-rs-992', 'ferrari-f40', 'lamborghini-huracan-sto', 'rolls-royce-spectre', 'mclaren-f1', 'ford-gt40-mk2', 'porsche-917k', 'mercedes-benz-300-sl'];
  const total = (handling: Handling) => some.reduce((sum, slug) => {
    const lap = keyboardLap(slug, handling);
    assert.ok(lap.done, `${slug} finishes in ${handling}`);
    return sum + lap.hits;
  }, 0);
  assert.ok(total('sport') <= 6, 'sport: under one touch a lap');
  assert.ok(total('assisted') <= 1, 'assisted: hardly ever');
});

test('The guide asks for braking before a corner and never on the way out of it', () => {
  const cfg = buildDrivingConfig(VEHICLE_REGISTRY['porsche-911-gt3-rs-992']);
  const limits = cornerLimits(cfg, TRACK, 0, TRACK.samples.length);
  const tight = limits.indexOf(Math.min(...limits));
  assert.ok(limits[tight] > 15 && limits[tight] < 40, `slowest place ${(limits[tight] * 3.6).toFixed(0)} km/h`);
  assert.ok(limits[tight - 12] > limits[tight] && limits[tight - 12] < limits[tight] + 25, 'falls towards the corner');
});
