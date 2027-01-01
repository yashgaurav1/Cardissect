import type { FleetContext } from './fleetContext';
import { add, scale, type FleetPart, type ShapeSpec, type Side, type Vec3 } from './fleetTypes';

/**
 * The F40's own mechanical layout: what it adds to, moves in or takes out of the generic drawing.
 * The shapes come from blender/scripts/build_f40_mechanics.py, which reads these positions, so a part
 * is placed once, here. Bore, stroke, bank angle, disc and tyre sizes are the record's; where things sit
 * between them is drawn by eye. It is not Ferrari CAD.
 */

const DEG = Math.PI / 180;
const CYCLE = 4 * Math.PI;
/** Crank angle from a cylinder's firing point to its valves' greatest lift. */
const PEAK = { intake: 470 * DEG, exhaust: 250 * DEG };
export const VALVE_LIFT = 0.0085;

/** Crank angle at which cylinder `n` fires: the record's order, 90 degrees apart, with cylinder 1 first. */
export function firingAngle(order: string, n: number, first: number): number {
  return first + order.split('-').map(Number).indexOf(n) * 90 * DEG;
}

const GONE = /^(Fuel tank|Fuel pump module|Fuel feed line|Radiator \(right\)|Cooling fan \(right\))$/;

export function fitF40(c: FleetContext): void {
  const { parts, banks, crankY, deckD, zE, engLen, pitch, bore, zF, zR } = c;
  const order = String(c.record.engine.firingOrder);
  const sys: Vec3 = [0, 0, 0]; // set for every system by separateSystems

  const made = (code: string, sub: string, side: Side, name: string, assembly: string, shape: ShapeSpec, pos: Vec3, part: Vec3, more: Partial<FleetPart> = {}) =>
    c.push({ id: c.id(code, sub, side, name), name, system: code, assembly, side, shape, pos, sys, part, ...more });
  const edit = (name: RegExp, fn: (p: FleetPart) => void) => parts.filter((p) => name.test(p.name)).forEach(fn);

  parts.splice(0, parts.length, ...parts.filter((p) => !GONE.test(p.name)));

  // ---------------------------------------------------------------- engine, one cylinder at a time
  let n = 0;
  banks.forEach((b, bi) => {
    const side: Side = b.a < 0 ? 'L' : 'R';
    const label = b.a < 0 ? '(left bank)' : '(right bank)';
    const s = b.a < 0 ? -1 : 1;
    const dir: Vec3 = [Math.sin(b.a), Math.cos(b.a), 0];
    const out: Vec3 = [Math.cos(b.a) * s, -Math.sin(b.a) * s, 0];
    const zBank = zE + (bi % 2) * 0.022;
    const at = (dist: number, lat: number, z: number): Vec3 => [dir[0] * dist + out[0] * lat, crankY + dir[1] * dist + out[1] * lat, z];
    const rot: Vec3 = [0, 0, -b.a];
    for (let k = 0; k < b.cyl; k++) {
      n++;
      const z = zBank - engLen / 2 + 0.08 + pitch * (k + 0.5);
      const fires = firingAngle(order, n, banks[0].a);
      made('20', '32', side, `Cylinder liner, cylinder ${n}`, 'Block', { kind: 'pipe', r: bore / 2 + 0.004, len: deckD - 0.07, wall: 0.004 }, at((deckD + 0.07) / 2, 0, z), scale(dir, 0.22), { rot });
      for (const [sub, kind, lat] of [['41', 'intake', -1], ['42', 'exhaust', 1]] as const) {
        // The valves lean a little, from the chamber roof out to the camshaft above them
        const foot = at(deckD - 0.001, lat * 0.019, z);
        const top = at(deckD + 0.0605, lat * bore * 0.32, z);
        const down = scale(add(foot, scale(top, -1)), 1 / Math.hypot(...add(foot, scale(top, -1))));
        const mid = scale(add(foot, top), 0.5);
        const spread = add(scale(dir, 0.52), scale(out, lat * 0.07));
        const Kind = kind === 'intake' ? 'Intake' : 'Exhaust';
        made('20', sub, side, `${Kind} valves, cylinder ${n}`, 'Valvetrain', { kind: 'block', w: 0.032, h: 0.066, d: 0.068 }, mid, spread, { rot, motion: { role: 'valve', dir: down, phase: (fires + PEAK[kind]) % CYCLE, lift: VALVE_LIFT } });
        made('20', sub, side, `${Kind} valve springs, cylinder ${n}`, 'Valvetrain', { kind: 'block', w: 0.026, h: 0.04, d: 0.062 }, add(mid, scale(down, -0.008)), add(spread, scale(dir, 0.05)), { rot });
      }
    }
    made('20', '48', side, `Cam pulleys ${label}`, 'Timing drive', { kind: 'block', w: 0.12, h: 0.06, d: 0.02 }, at(deckD + 0.075, 0, zE - engLen / 2 - 0.012), add(scale(dir, 0.3), [0, 0, -0.34]), { rot });
    made('20', '61', side, `Timing belt ${label}`, 'Timing drive', { kind: 'block', w: 0.1, h: 0.28, d: 0.02 }, at(deckD * 0.65, 0, zE - engLen / 2 - 0.012), add(scale(dir, 0.12), [0, 0, -0.26]), { rot });
    made('70', '44', side, `Fuel injectors ${label}`, 'Lines', { kind: 'block', w: 0.05, h: 0.05, d: 0.34 }, at(deckD + 0.055, -0.088, zBank), [s * 0.1, 0.1, 0], { rot });
    // Turbos: shaft along the car, turbine at the back so the exhaust runs straight out of it
    edit(new RegExp(`^Turbocharger ${bi + 1}$`), (p) => { p.pos = [s * 0.35, 0.345, 1.02]; p.rot = [0, 0, 0]; p.shape = { kind: 'block', w: 0.18, h: 0.18, d: 0.22 }; });
    made('20', '94', side, `Turbocharger rotor ${bi + 1}`, 'Induction', { kind: 'block', w: 0.08, h: 0.08, d: 0.18 }, [s * 0.35, 0.345, 1.02], [s * 0.85, 0.1, 0]);
    edit(new RegExp(`^Turbocharger wastegate actuator \\(${bi + 1}\\)$`), (p) => { p.pos = [s * 0.4, 0.47, 1.0]; p.rot = [0, 0, 0]; });
    edit(new RegExp(`^Intercooler charge pipe \\(${bi + 1}\\)$`), (p) => { p.pos = [s * 0.3, 0.6, 0.86]; p.shape = { kind: 'block', w: 0.34, h: 0.5, d: 0.3 }; });
    edit(new RegExp(`^Side-pod charge-air intercooler \\(${side === 'L' ? 'left' : 'right'}\\)$`), (p) => { p.name = p.name.replace('Side-pod charge-air', 'Charge-air'); p.pos = [s * 0.43, 0.7, 0.84]; p.rot = [0, 0, s * -0.3]; p.shape = { kind: 'block', w: 0.24, h: 0.08, d: 0.4 }; });
  });

  made('20', '13', 'C', 'Main bearing caps', 'Block', { kind: 'block', w: 0.13, h: 0.05, d: 0.48 }, [0, crankY - 0.045, zE], [0, -0.2, 0]);
  made('20', '24', 'C', 'Crankshaft pulley', 'Crank train', { kind: 'disc', r: 0.065, t: 0.03 }, [0, crankY, zE - engLen / 2 - 0.072], [0, -0.05, -0.3], { rot: [Math.PI / 2, 0, 0], motion: { role: 'crank' } });
  made('20', '14', 'L', 'Dry-sump oil pumps', 'Lubrication', { kind: 'block', w: 0.1, h: 0.1, d: 0.16 }, [-0.2, 0.2, 0.6], [-0.3, -0.35, 0]);
  made('20', '15', 'L', 'Oil tank', 'Lubrication', { kind: 'shaft', r: 0.075, len: 0.34 }, [-0.27, 0.67, 1.45], [-0.4, 0.2, 0.25]);
  made('20', '92', 'C', 'Throttle bodies', 'Induction', { kind: 'block', w: 0.24, h: 0.09, d: 0.07 }, [0, 0.665, zE - 0.27], [0, 0.95, -0.3]);
  edit(/^Alternator$/, (p) => { p.pos = [0.23, 0.29, 0.57]; });
  edit(/^Water pump$/, (p) => { p.pos = [0, 0.47, 0.46]; });
  edit(/^Serpentine accessory belt$/, (p) => { p.pos = [0.1, 0.37, zE - engLen / 2 - 0.072]; p.shape = { kind: 'block', w: 0.34, h: 0.28, d: 0.02 }; });
  edit(/^Intake plenum$/, (p) => { p.pos = [0, 0.665, zE]; p.rot = [0, 0, 0]; p.shape = { kind: 'block', w: 0.26, h: 0.1, d: 0.46 }; });

  // ---------------------------------------------------------------- gearbox
  const yBox = 0.345;
  made('30', '14', 'C', 'Gearbox input shaft', 'Gear set', { kind: 'shaft', r: 0.016, len: 0.48 }, [-0.045, yBox, 1.45], [-0.25, 0.1, 0], { rot: [Math.PI / 2, 0, 0] });
  made('30', '16', 'C', 'Pinion shaft', 'Gear set', { kind: 'shaft', r: 0.018, len: 0.48 }, [0.035, yBox, 1.45], [0.25, -0.1, 0], { rot: [Math.PI / 2, 0, 0] });
  made('30', '18', 'C', 'Shift forks and rails', 'Gear set', { kind: 'block', w: 0.2, h: 0.1, d: 0.42 }, [0.03, yBox + 0.1, 1.45], [0, 0.45, 0]);
  made('30', '42', 'C', 'Differential ring gear', 'Axles', { kind: 'disc', r: 0.11, t: 0.03 }, [-0.06, 0.333, zR], [-0.3, 0.2, 0]);
  made('30', '44', 'C', 'Limited-slip clutch plates', 'Axles', { kind: 'disc', r: 0.06, t: 0.05 }, [0.05, 0.333, zR], [0.3, 0.2, 0]);

  // ---------------------------------------------------------------- exhaust: under the bumper, three tips in the middle
  edit(/^Rear silencer$/, (p) => { p.pos = [0, 0.345, 1.87]; p.shape = { kind: 'block', w: 0.86, h: 0.2, d: 0.2 }; });
  edit(/^Front exhaust pipe/, (p) => { const s = Math.sign(p.pos[0]); p.pos = [s * 0.33, 0.42, 1.2]; p.shape = { kind: 'block', w: 0.08, h: 0.2, d: 0.2 }; });
  edit(/^Exhaust pipe/, (p) => { const s = p.side === 'L' ? -1 : 1; p.pos = [s * 0.3, 0.41, 1.53]; p.shape = { kind: 'block', w: 0.08, h: 0.2, d: 0.46 }; });
  edit(/^Tailpipe/, (p) => { const s = p.side === 'L' ? -1 : 1; p.pos = [s * 0.092, 0.286, 2.03]; p.shape = { kind: 'pipe', r: 0.03, len: 0.17, wall: 0.003 }; });
  made('35', '40', 'C', 'Tailpipe, centre', 'Silencer and tailpipes', { kind: 'pipe', r: 0.034, len: 0.17, wall: 0.003 }, [0, 0.262, 2.03], [0, -0.1, 0.45], { rot: [Math.PI / 2, 0, 0] });

  // ---------------------------------------------------------------- cooling, fuel, lamps
  edit(/^Radiator/, (p) => { p.id = p.id.replace(/-L-.*/, '-C-radiator'); p.name = 'Radiator'; p.side = 'C'; p.pos = [0, 0.33, -1.88]; p.rot = [0.72, 0, 0]; p.shape = { kind: 'block', w: 0.7, h: 0.34, d: 0.05 }; });
  edit(/^Cooling fan/, (p) => { p.id = p.id.replace(/-L-.*/, '-C-cooling-fans'); p.name = 'Cooling fans'; p.side = 'C'; p.pos = [0, 0.35, -1.815]; p.rot = [0.72, 0, 0]; p.shape = { kind: 'block', w: 0.6, h: 0.28, d: 0.05 }; });
  made('60', '12', 'R', 'Oil cooler', 'Radiators', { kind: 'block', w: 0.2, h: 0.2, d: 0.05 }, [0.5, 0.31, -1.84], [0.35, 0, 0], { rot: [0.72, 0, 0] });
  for (const [side, s] of [['L', -1], ['R', 1]] as const) {
    const word = s < 0 ? 'left' : 'right';
    made('70', '10', side, `Fuel tank (${word})`, 'Fuel tank', { kind: 'block', w: 0.26, h: 0.4, d: 0.3 }, [s * 0.61, 0.4, 0.57], [s * 0.35, 0, 0]);
    made('70', '20', side, `Fuel pump (${word})`, 'Fuel tank', { kind: 'shaft', r: 0.028, len: 0.13 }, [s * 0.43, 0.24, 0.6], [s * 0.1, -0.25, 0], { rot: [Math.PI / 2, 0, 0] });
    made('70', '40', side, `Fuel line (${word})`, 'Lines', { kind: 'block', w: 0.3, h: 0.4, d: 0.2 }, [s * 0.32, 0.42, 0.68], [0, 0.3, 0]);
    edit(new RegExp(`^Headlight.*${word}`, 'i'), (p) => { p.pos = [s * 0.675, 0.47, -1.87]; });
    edit(new RegExp(`^Tail light.*${word}`, 'i'), (p) => { p.pos = [s * 0.66, 0.64, 2.03]; });
  }

  // ---------------------------------------------------------------- corners
  for (const p of parts.filter((q) => q.system === '50' && /^Brake disc/.test(q.name))) {
    const where = p.name.replace('Brake disc ', '');
    const s = Math.sign(p.pos[0]);
    made('50', '22', p.side, `Brake pads ${where}`, p.assembly, { kind: 'block', w: 0.06, h: 0.08, d: 0.12 }, p.pos, [s * 0.12, 0.2, 0], { rot: [p.pos[2] < 0 ? 0.5 : -0.5, 0, 0] });
    made('40', '12', p.side, `Wheel hub and bearing ${where}`, p.assembly, { kind: 'disc', r: 0.07, t: 0.09 }, [p.pos[0] - s * 0.01, p.pos[1], p.pos[2]], [s * 0.1, 0, 0], { motion: { role: 'wheel' } });
    made('55', '30', p.side, `Centre-lock nut ${where}`, p.assembly, { kind: 'disc', r: 0.035, t: 0.05 }, [s * (Math.abs(p.pos[0]) + 0.17), p.pos[1], p.pos[2]], [s * 0.5, 0, 0], { motion: { role: 'wheel' } });
  }
  edit(/^Brake master cylinder and booster$/, (p) => { p.name = 'Brake master cylinder'; }); // drawn without a booster
  made('10', '42', 'C', 'Front subframe', 'Front structure', { kind: 'block', w: 0.8, h: 0.5, d: 0.5 }, [0, 0.4, zF], [0, 0.3, 0]);
  made('10', '52', 'C', 'Engine bay cross-tubes', 'Rear structure', { kind: 'block', w: 0.84, h: 0.4, d: 1.1 }, [0, 0.45, 1.1], [0, 0.35, 0]);
}
