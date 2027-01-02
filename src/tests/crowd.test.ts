import assert from 'node:assert/strict';
import test from 'node:test';
import { fillPits, fillStand, STAND } from '../driving/crowd';

test('every spectator has a seat of their own inside the stand', () => {
  const places = Object.values(fillStand(606)).flatMap((p) => p.at.map((m) => [m.elements[12], m.elements[13], m.elements[14]]));
  assert.ok(places.length > 800, `only ${places.length} people`);
  const half = (STAND.bays * STAND.bayM) / 2;
  const taken = new Set<string>();
  for (const [, y, z] of places) {
    assert.ok(Math.abs(z) < half);
    const row = Math.round((y - STAND.floor) / STAND.rise);
    assert.ok(row >= 0 && row < STAND.rows && Math.abs(y - STAND.floor - row * STAND.rise) < 1e-5);
    const seat = `${row}/${Math.round((z + half) / 0.557 * 2)}`;
    assert.ok(!taken.has(seat), `two people at ${seat}`);
    taken.add(seat);
  }
});

test('the crowd is the same on every visit, and each person has every colour', () => {
  assert.deepEqual(fillStand(7), fillStand(7));
  for (const p of [...Object.values(fillStand(7)), ...Object.values(fillPits([0, 9], [0], 13))]) for (const k of ['coat', 'legs', 'skin', 'hair', 'phase'] as const) assert.equal(p[k].length, p.at.length);
});
