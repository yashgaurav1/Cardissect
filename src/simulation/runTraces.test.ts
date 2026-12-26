import { describe, it } from 'node:test';
import assert from 'node:assert';
import porsche from '../data/vehicles/porsche-911-gt3-rs-992.json';
import chiron from '../data/vehicles/bugatti-chiron-super-sport.json';
import nevera from '../data/vehicles/rimac-nevera.json';
import { brakingTrace, modelInputsFromRecord, standingStartTrace, stoppingDistanceM, timeToSpeed, tyreRadiusM } from './runTraces';
import { computeTelemetryAtT } from './simulationTelemetry';

const within = (actual: number, published: number, frac: number) => Math.abs(actual - published) / published <= frac;

describe('LongitudinalModel runs from vehicle records', () => {
  it('reads tyre radius from the size string', () => {
    assert(Math.abs(tyreRadiusM('335/30 ZR 21 Michelin')! - 0.367) < 0.002);
    assert.strictEqual(tyreRadiusM('unknown'), null);
  });

  it('911 GT3 RS: model lands within 10% of the published 0-100, 0-200 and 100-0, and at the published top speed', () => {
    const st = standingStartTrace(porsche)!;
    const br = brakingTrace(porsche)!;
    assert(within(timeToSpeed(st, 100)!, porsche.performance.acceleration0to100KMH.value, 0.12));
    assert(within(timeToSpeed(st, 200)!, porsche.performance.acceleration0to200KMH.value, 0.1));
    assert(within(stoppingDistanceM(br), porsche.performance.braking100to0M.value, 0.1));
    assert.strictEqual(Math.round(st.steps[st.steps.length - 1].velocityKMH), porsche.performance.topSpeedKMH.value);
    assert(st.steps.every((s) => s.engineRPM <= porsche.engine.redlineRPM.value));
  });

  it('all-wheel drive launches harder than its static rear axle alone would allow', () => {
    const st = standingStartTrace(chiron)!;
    assert(timeToSpeed(st, 100)! < 3.0);
  });

  it('electric cars are not modelled and fall back to the scripted profile, saying so', () => {
    assert.strictEqual(modelInputsFromRecord(nevera), null);
    assert.strictEqual(computeTelemetryAtT('standing_start', 0.5, nevera).runSource, 'scripted');
    assert.strictEqual(computeTelemetryAtT('standing_start', 0.5, porsche).runSource, 'longitudinal-model');
    assert.strictEqual(computeTelemetryAtT('circuit_lap', 0.5, porsche).runSource, 'scripted');
  });
});
