/** Turning a hand, a phone or a stick into a steering wheel. Everything here returns -1..1, with +1 full left. */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const RAD = Math.PI / 180;

/** Ignores the first bit of travel and then starts gently, so small corrections stay small. */
export function shaped(v: number, rest: number, power: number): number {
  const a = Math.abs(v);
  return a <= rest ? 0 : Math.sign(v) * (Math.min(1, (a - rest) / (1 - rest)) ** power);
}

/** Degrees a phone is rolled like a steering wheel, clockwise positive, however far back it leans and whichever way up it is held. */
export function phoneRoll(betaDeg: number, gammaDeg: number, screenDeg: number): number {
  const [b, g, a] = [betaDeg * RAD, gammaDeg * RAD, screenDeg * RAD];
  // Which way is down, first in the phone's own frame, then along the edges of the picture
  const [x, y, z] = [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
  const right = x * Math.cos(a) - y * Math.sin(a);
  const down = -x * Math.sin(a) - y * Math.cos(a);
  return Math.atan2(right, Math.hypot(down, z)) / RAD;
}

/** Full lock at this much roll: comfortable in two hands without losing sight of the road. */
export const TILT_LOCK_DEG = 28;
export const tiltSteer = (rollDeg: number) => -shaped(clamp(rollDeg / TILT_LOCK_DEG, -1, 1), 0.06, 1.25) || 0;

/** Full lock of the wheel on screen. */
export const WHEEL_LOCK_DEG = 110;
export const wheelSteer = (turnDeg: number) => -shaped(clamp(turnDeg / WHEEL_LOCK_DEG, -1, 1), 0.02, 1.15) || 0;
/** Smallest way round from one finger angle to the next, in degrees. */
export const turnBetween = (from: number, to: number) => ((to - from + 540) % 360) - 180;

export interface PadReading { steer: number; throttle: number; brake: number; handbrake: boolean }

/** A game controller, or a desk wheel that the browser knows only as a list of axes. */
export function readPad(g: Pick<Gamepad, 'axes' | 'buttons' | 'mapping'>): PadReading {
  const on = (i: number) => !!g.buttons[i]?.pressed;
  const x = g.axes[0] ?? 0;
  const standard = g.mapping === 'standard';
  const cross = standard ? (on(14) ? 1 : 0) - (on(15) ? 1 : 0) : 0;
  return {
    // A stick is short, so it gets a softer start; a desk wheel is already exact
    steer: cross || (standard ? -shaped(x, 0.08, 1.6) : -shaped(clamp(x * 2, -1, 1), 0.01, 1)) || 0,
    throttle: Math.max(g.buttons[7]?.value ?? 0, standard && on(12) ? 1 : 0),
    brake: Math.max(g.buttons[6]?.value ?? 0, standard && on(13) ? 1 : 0),
    handbrake: on(0),
  };
}

/** The first controller that is really there; a browser keeps empty places for ones that were unplugged. */
export function findPad(): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  for (const g of navigator.getGamepads()) if (g?.connected && g.axes.length > 0) return g;
  return null;
}
