import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import type { VehicleRecord } from '../types/vehicle';
import { carAnswers, carSummary, contemporaries, headlineFigures, proven } from './carFacts';
import { specsSchema } from '../seo/schema';

const cars = Object.values(VEHICLE_REGISTRY) as unknown as VehicleRecord[];

test('an estimate, or a figure not found on its page, is never quoted', () => {
  const f = { value: 5, unit: 's', source: 'https://a.test/x', confidence: 'published', figureFound: true } as never as Parameters<typeof proven>[0];
  assert.ok(proven(f));
  assert.equal(proven({ ...f!, confidence: 'estimated' }), null);
  assert.equal(proven({ ...f!, figureFound: 'unchecked' }), null);
  assert.equal(proven({ ...f!, value: null } as never), null);
});

test('a car whose figures are all unproven has no answers, titles or schema numbers', () => {
  const f40 = VEHICLE_REGISTRY['ferrari-f40'];
  const bare = JSON.parse(JSON.stringify(f40).replace(/"figureFound":true/g, '"figureFound":"unchecked"')) as VehicleRecord;
  assert.equal(carAnswers(bare).length, 0);
  assert.equal(headlineFigures(bare).length, 0);
  assert.ok(!JSON.stringify(specsSchema(bare, [])).includes('QuantitativeValue'));
});

test('every car reads cleanly, and every answer names its page', () => {
  for (const v of cars) {
    const text = [carSummary(v), ...carAnswers(v).map((a) => a.answer)];
    for (const t of text) assert.doesNotMatch(t, /undefined|null|NaN| {2}|\.\./, `${v.id}: ${t}`);
    for (const a of carAnswers(v)) assert.ok(a.sources.length > 0 && a.sources.every((s) => s.url.startsWith('http')));
    const near = contemporaries(v, cars);
    assert.equal(new Set([v.make, ...near.map((c) => c.make)]).size, 4);
  }
});
