import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneRoll, readPad, tiltSteer, turnBetween, wheelSteer } from './steering';

const near = (a: number, b: number, by = 0.6) => assert.ok(Math.abs(a - b) < by, `${a.toFixed(2)} should be near ${b}`);

test('A phone held level steers straight, upright or leaning back, in both orientations', () => {
  for (const beta of [90, 60, 30]) near(phoneRoll(beta, 0, 0), 0);
  for (const gamma of [-90, -60, -30]) near(phoneRoll(0, gamma, 90), 0); // landscape, turned anticlockwise
  for (const gamma of [89, 60, 30]) near(phoneRoll(0, gamma, 270), 0); // landscape, turned clockwise
  assert.equal(tiltSteer(1), 0);
});

test('Rolling a landscape phone clockwise steers right, anticlockwise left', () => {
  // Turned anticlockwise, the picture's right edge is the phone's lower end: lifting the top end (beta above zero) dips it
  assert.ok(phoneRoll(20, -60, 90) > 10 && phoneRoll(-20, -60, 90) < -10);
  assert.ok(phoneRoll(-20, 60, 270) > 10 && phoneRoll(20, 60, 270) < -10);
  assert.ok(tiltSteer(phoneRoll(20, -60, 90)) < -0.2, 'clockwise is right');
  assert.equal(tiltSteer(60), -1);
  assert.equal(tiltSteer(-60), 1);
});

test('The wheel on screen follows the finger round and stops at full lock', () => {
  assert.equal(turnBetween(170, -170), 20);
  assert.equal(turnBetween(-170, 170), -20);
  assert.equal(wheelSteer(0), 0);
  assert.equal(wheelSteer(400), -1);
  assert.ok(wheelSteer(-30) > 0.1 && wheelSteer(-30) < 0.35, 'small turns give small answers');
});

test('A controller steers by stick and by cross, and a stick at rest does nothing', () => {
  const pad = (axes: number[], down: number[] = [], mapping = 'standard') => ({ axes, mapping, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), touched: false, value: down.includes(i) ? 1 : 0 })) }) as unknown as Gamepad;
  assert.equal(readPad(pad([0.05])).steer, 0);
  assert.equal(readPad(pad([1])).steer, -1);
  assert.equal(readPad(pad([0], [14])).steer, 1);
  assert.deepEqual(readPad(pad([0], [0, 7])), { steer: 0, throttle: 1, brake: 0, handbrake: true });
  assert.ok(Math.abs(readPad(pad([0.25], [], '')).steer) > 0.45, 'a desk wheel needs less than half a turn');
});
