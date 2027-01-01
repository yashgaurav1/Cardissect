import type { FleetContext } from './fleetContext';
import { add, scale, type FleetPart, type ShapeSpec, type Side, type Vec3 } from './fleetTypes';

/** What the cars with their own mechanical layout share: adding and moving parts, valve gear and corner details. */

const DEG = Math.PI / 180;
const CYCLE = 4 * Math.PI;
/** Crank angle from a cylinder's firing point to its valves' greatest lift. */
const PEAK = { intake: 470 * DEG, exhaust: 250 * DEG };
export const VALVE_LIFT = 0.0085;

/** Crank angle at which cylinder `n` fires: the record's order, evenly spaced over two turns, with cylinder 1 first. */
export function firingAngle(order: string, n: number, first: number): number {
  const seq = order.split('-').map(Number);
  return first + (seq.indexOf(n) * CYCLE) / seq.length;
}

export function layoutTools(c: FleetContext) {
  const sys: Vec3 = [0, 0, 0]; // set for every system by separateSystems
  const made = (code: string, sub: string, side: Side, name: string, assembly: string, shape: ShapeSpec, pos: Vec3, part: Vec3, more: Partial<FleetPart> = {}) =>
    c.push({ id: c.id(code, sub, side, name), name, system: code, assembly, side, shape, pos, sys, part, ...more });
  const edit = (name: RegExp, fn: (p: FleetPart) => void) => c.parts.filter((p) => name.test(p.name)).forEach(fn);
  const remove = (name: RegExp) => void c.parts.splice(0, c.parts.length, ...c.parts.filter((p) => !name.test(p.name)));
  return { made, edit, remove };
}

/** One bank's own frame, and the height of every cylinder along the crank. */
export function bankFrame(c: FleetContext, bi: number) {
  const b = c.banks[bi];
  const s = b.a < 0 ? -1 : 1;
  const dir: Vec3 = [Math.sin(b.a), Math.cos(b.a), 0];
  const out: Vec3 = [Math.cos(b.a) * s, -Math.sin(b.a) * s, 0];
  const zBank = c.zE + (c.arch === 'Flat-6' ? (bi - 0.5) * c.pitch * 0.5 : (bi % 2) * 0.022); // a boxer's pistons each have their own crank pin
  const at = (dist: number, lat: number, z: number): Vec3 => [dir[0] * dist + out[0] * lat, c.crankY + dir[1] * dist + out[1] * lat, z];
  return { s, dir, out, zBank, at, rot: [0, 0, -b.a] as Vec3, side: (s < 0 ? 'L' : 'R') as Side, label: s < 0 ? '(left bank)' : '(right bank)', zOf: (k: number) => zBank - c.engLen / 2 + c.endGap + c.pitch * (k + 0.5) };
}

/** Valves and springs of one cylinder. The valves lean a little, from the chamber roof out to the camshaft above them. */
export function addValves(c: FleetContext, bi: number, n: number, z: number): void {
  const { made } = layoutTools(c);
  const { at, dir, out, rot, side } = bankFrame(c, bi);
  const fires = firingAngle(String(c.record.engine.firingOrder), n, c.banks[0].a);
  for (const [sub, kind, lat] of [['41', 'intake', -1], ['42', 'exhaust', 1]] as const) {
    const foot = at(c.deckD - 0.001, lat * 0.019, z);
    const top = at(c.deckD + 0.0605, lat * c.bore * 0.32, z);
    const down = scale(add(foot, scale(top, -1)), 1 / Math.hypot(...add(foot, scale(top, -1))));
    const mid = scale(add(foot, top), 0.5);
    const spread = add(scale(dir, 0.52), scale(out, lat * 0.07));
    const Kind = kind === 'intake' ? 'Intake' : 'Exhaust';
    made('20', sub, side, `${Kind} valves, cylinder ${n}`, 'Valvetrain', { kind: 'block', w: 0.032, h: 0.066, d: 0.068 }, mid, spread, { rot, motion: { role: 'valve', dir: down, phase: (fires + PEAK[kind]) % CYCLE, lift: VALVE_LIFT } });
    made('20', sub, side, `${Kind} valve springs, cylinder ${n}`, 'Valvetrain', { kind: 'block', w: 0.026, h: 0.04, d: 0.062 }, add(mid, scale(down, -0.008)), add(spread, scale(dir, 0.05)), { rot });
  }
}

/** Pads, hub and centre-lock nut at every wheel. */
export function addCornerParts(c: FleetContext): void {
  const { made } = layoutTools(c);
  for (const p of c.parts.filter((q) => q.system === '50' && q.shape.kind === 'disc')) {
    const front = p.pos[2] < 0;
    const s = Math.sign(p.pos[0]);
    const where = `(${front ? 'front' : 'rear'} ${s < 0 ? 'left' : 'right'})`;
    made('50', '22', p.side, `Brake pads ${where}`, p.assembly, { kind: 'block', w: 0.06, h: 0.08, d: 0.12 }, p.pos, [s * 0.12, 0.2, 0], { rot: [front ? 0.5 : -0.5, 0, 0] });
    made('40', '12', p.side, `Wheel hub and bearing ${where}`, p.assembly, { kind: 'disc', r: 0.07, t: 0.09 }, [p.pos[0] - s * 0.01, p.pos[1], p.pos[2]], [s * 0.1, 0, 0], { motion: { role: 'wheel' } });
    made('55', '30', p.side, `Centre-lock nut ${where}`, p.assembly, { kind: 'disc', r: 0.035, t: 0.05 }, [s * (Math.abs(p.pos[0]) + 0.17), p.pos[1], p.pos[2]], [s * 0.5, 0, 0], { motion: { role: 'wheel' } });
  }
}
