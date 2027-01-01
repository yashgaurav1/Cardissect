import type { FleetContext } from './fleetContext';
import { add, scale } from './fleetTypes';
import { addCornerParts, addValves, bankFrame, layoutTools } from './mechanicsLayout';

/**
 * The McLaren F1's own mechanical layout. What sits where follows McLaren's 1992 press release, republished by evo
 * (evo.co.uk/mclaren/f1/17794): chain-driven camshafts, a water pump for each bank, a 200 mm flywheel, a gearbox across the car
 * with its final drive beside the clutch, four catalysts, shoulder beams that hold the engine, and two fans under the tail.
 * Bore, stroke, bank angle, gear ratios, disc and tyre sizes are the record's. Exact places between them are drawn by eye.
 * The shapes come from blender/scripts/build_f1_mechanics.py, which reads these positions. It is not McLaren CAD.
 */

const GONE = /^(Water pump|Fuel feed line|Anti-roll bar \(rear\)|Catalytic converter.*)$/;

/** Gearbox shafts as (height, distance along the car): the clutch shaft meets the first one, and each pair of gears spans the two. */
const INPUT = { y: 0.26, z: 1.49 };
const OUTPUT = { y: 0.335, z: 1.523 };
/** Where each gear pair sits across the car, with the bevel gears between third and fourth. */
const GEAR_X = [-0.125, -0.087, -0.049, 0.064, 0.1, 0.136];

export function fitF1(c: FleetContext): void {
  const { banks, crankY, deckD, zE, engLen, bore, zR, tyreR } = c;
  const { made, edit, remove } = layoutTools(c);
  const front = zE - engLen / 2;
  const yAxle = tyreR.r;
  remove(GONE);

  // ---------------------------------------------------------------- engine
  let n = 0;
  banks.forEach((b, bi) => {
    const { side, label, s, dir, out, rot, zBank, at, zOf } = bankFrame(c, bi);
    for (let k = 0; k < b.cyl; k++) addValves(c, bi, ++n, zOf(k));
    made('20', '48', side, `Cam sprockets ${label}`, 'Timing drive', { kind: 'block', w: 0.12, h: 0.06, d: 0.02 }, at(deckD + 0.075, 0, front - 0.018), add(scale(dir, 0.3), [0, 0, -0.3]), { rot });
    made('20', '61', side, `Timing chain ${label}`, 'Timing drive', { kind: 'block', w: 0.1, h: 0.28, d: 0.02 }, at(deckD * 0.65, 0, front - 0.018), add(scale(dir, 0.12), [0, 0, -0.24]), { rot });
    made('20', '92', side, `Throttle bodies ${label}`, 'Induction', { kind: 'block', w: 0.07, h: 0.06, d: 0.54 }, [s * 0.078, 0.6, zBank], [s * 0.16, 0.72, 0]);
    made('20', '64', side, `Water pump ${label}`, 'Ancillaries', { kind: 'shaft', r: 0.045, len: 0.09 }, [s * 0.1, 0.345, front - 0.06], [s * 0.15, 0.1, -0.45], { rot: [Math.PI / 2, 0, 0] });
    made('20', '99', side, `Rear engine mount (${s < 0 ? 'left' : 'right'})`, 'Mounts', { kind: 'block', w: 0.16, h: 0.1, d: 0.04 }, [s * 0.27, 0.61, 1.205], [s * 0.45, 0.25, 0.2]);
    made('70', '44', side, `Fuel injectors ${label}`, 'Lines', { kind: 'block', w: 0.05, h: 0.05, d: 0.5 }, [s * 0.05, 0.58, zBank], [s * 0.05, 0.52, 0]);
    edit(new RegExp(`^Fuel rail \\(${s < 0 ? 'left' : 'right'}`), (p) => { p.pos = [s * 0.03, 0.606, zBank]; p.shape = { kind: 'tube', pts: [[0, 0, -0.27], [0, 0, 0.27]], r: 0.0085 }; p.part = [s * 0.05, 0.6, 0]; });
    edit(new RegExp(`^Exhaust manifold \\(${s < 0 ? 'left' : 'right'}`), (p) => { p.pos = [s * 0.25, 0.43, zE + 0.05]; p.shape = { kind: 'block', w: 0.14, h: 0.24, d: 0.6 }; p.part = add(scale(out, 0.4), [0, -0.08, 0]); });
  });
  edit(/^Flywheel$/, (p) => { p.shape = { kind: 'clutch', r: 0.1, t: 0.018 }; p.pos = [0, crankY, zE + engLen / 2 + 0.03]; });
  edit(/^Intake plenum$/, (p) => { p.name = 'Carbon airbox'; p.pos = [0, 0.74, zE]; p.rot = [0, 0, 0]; p.shape = { kind: 'block', w: 0.34, h: 0.2, d: 0.6 }; });
  edit(/^Intake runner/, (p) => { p.pos = [Math.sign(p.pos[0]) * 0.075, 0.56, p.pos[2]]; p.shape = { kind: 'block', w: 0.05, h: 0.08, d: 0.05 }; });
  edit(/^Alternator$/, (p) => { p.pos = [0.222, 0.205, front + 0.06]; });
  edit(/^Starter motor$/, (p) => { p.pos = [-0.185, 0.2, 1.09]; });
  edit(/^Serpentine accessory belt$/, (p) => { p.pos = [0.06, 0.28, front - 0.075]; p.shape = { kind: 'block', w: 0.4, h: 0.2, d: 0.02 }; });
  edit(/^Engine mount/, (p) => { const s = Math.sign(p.pos[0]); p.name = `Front engine mount (${s < 0 ? 'left' : 'right'})`; p.pos = [s * 0.22, 0.225, front - 0.12]; p.shape = { kind: 'block', w: 0.14, h: 0.08, d: 0.4 }; });
  made('20', '13', 'C', 'Main bearing caps', 'Block', { kind: 'block', w: 0.13, h: 0.05, d: 0.56 }, [0, crankY - 0.045, zE], [0, -0.2, 0]);
  made('20', '24', 'C', 'Crankshaft pulley', 'Crank train', { kind: 'disc', r: 0.055, t: 0.026 }, [0, crankY, front - 0.075], [0, -0.05, -0.34], { rot: [Math.PI / 2, 0, 0], motion: { role: 'crank' } });
  made('20', '14', 'L', 'Dry-sump oil pumps', 'Lubrication', { kind: 'block', w: 0.09, h: 0.09, d: 0.2 }, [-0.185, 0.2, front + 0.11], [-0.3, -0.35, 0]);
  made('20', '15', 'L', 'Oil tank', 'Lubrication', { kind: 'shaft', r: 0.07, len: 0.36 }, [-0.47, 0.4, 0.72], [-0.3, 0.1, 0]);
  for (const s of [-1, 1]) {
    made('20', '97', s < 0 ? 'L' : 'R', `Gold heat shield (${s < 0 ? 'left' : 'right'})`, 'Heat shielding', { kind: 'block', w: 0.02, h: 0.36, d: 0.49 }, [s * 0.33, 0.41, 0.885], [s * 0.75, 0.05, 0]);
  }

  // ---------------------------------------------------------------- gearbox across the car, final drive beside the clutch
  edit(/Transaxle & AP Carbon Clutch|^Manual gearbox/, (p) => { p.name = 'Gearbox casing'; p.pos = [0, 0.33, 1.44]; p.shape = { kind: 'block', w: 0.38, h: 0.32, d: 0.42 }; });
  edit(/^Clutch pack$/, (p) => { p.name = 'Carbon clutch'; p.pos = [0, crankY, zE + engLen / 2 + 0.06]; p.shape = { kind: 'clutch', r: 0.095, t: 0.045 }; });
  edit(/^Gear pair/, (p) => { const g = Number(/(\d)/.exec(p.name)![1]) - 1; p.pos = [GEAR_X[g], (INPUT.y + OUTPUT.y) / 2, (INPUT.z + OUTPUT.z) / 2]; p.part = [GEAR_X[g] * 2.6, 0.3, 0.16]; });
  made('30', '14', 'C', 'Gearbox input shaft', 'Gear set', { kind: 'shaft', r: 0.016, len: 0.2 }, [0, crankY, 1.37], [0, -0.16, -0.06], { rot: [Math.PI / 2, 0, 0] });
  made('30', '15', 'C', 'Transverse gear shaft', 'Gear set', { kind: 'shaft', r: 0.016, len: 0.34 }, [0, INPUT.y, INPUT.z], [0, -0.14, 0.12], { rot: [0, 0, Math.PI / 2] });
  made('30', '16', 'C', 'Output shaft and final pinion', 'Gear set', { kind: 'shaft', r: 0.018, len: 0.34 }, [0, OUTPUT.y, OUTPUT.z], [0, 0.12, 0.34], { rot: [0, 0, Math.PI / 2] });
  made('30', '18', 'C', 'Shift forks and rails', 'Gear set', { kind: 'block', w: 0.3, h: 0.1, d: 0.08 }, [0, 0.415, 1.54], [0, 0.5, 0.2]);
  edit(/^Rear differential$/, (p) => { p.pos = [-0.08, yAxle, zR]; p.shape = { kind: 'disc', r: 0.065, t: 0.12 }; });
  made('30', '42', 'C', 'Differential ring gear', 'Axles', { kind: 'disc', r: 0.117, t: 0.024 }, [-0.152, yAxle, zR], [-0.3, 0.2, 0]);
  made('30', '44', 'C', 'Limited-slip clutch plates', 'Axles', { kind: 'disc', r: 0.05, t: 0.04 }, [-0.045, yAxle, zR], [0.22, 0.25, 0]);

  // ---------------------------------------------------------------- exhaust: two catalysts a side, one box across the tail
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const word = s < 0 ? 'left' : 'right';
    for (const [sub, tag, y] of [['10', 'upper', 0.56], ['11', 'lower', 0.455]] as const) {
      made('35', sub, side, `Catalytic converter (${word}, ${tag})`, 'Catalysts', { kind: 'block', w: 0.1, h: 0.1, d: 0.25 }, [s * 0.268, y, 1.375], [s * 0.35, y > 0.5 ? 0.12 : -0.06, 0]);
    }
    edit(new RegExp(`^Exhaust pipe \\(${word}`), (p) => { p.pos = [s * 0.27, 0.51, 1.59]; p.shape = { kind: 'block', w: 0.08, h: 0.2, d: 0.2 }; });
    edit(new RegExp(`^Tailpipe \\(${word}`), (p) => { p.shape = { kind: 'pipe', r: 0.036, len: 0.2, wall: 0.003 }; });
    // Two fans pull slow air out of the underbody
    made('65', '40', side, `Underbody fan (${word})`, 'Underbody fans', { kind: 'block', w: 0.16, h: 0.16, d: 0.07 }, [s * 0.3, 0.27, 1.64], [s * 0.2, -0.2, 0.1], { rot: [0.5, 0, 0] });
    made('10', '52', side, `Rear suspension carrier (${word})`, 'Rear structure', { kind: 'block', w: 0.3, h: 0.3, d: 0.12 }, [s * 0.24, 0.6, 1.42], [s * 0.2, 0.35, 0.2]);
    edit(new RegExp(`^Headlight.*${word}`), (p) => { p.pos = [s * 0.66, 0.525, -1.66]; p.rot = undefined; p.shape = { kind: 'block', w: 0.16, h: 0.08, d: 0.1 }; });
    edit(new RegExp(`^Tail light.*${word}`), (p) => { p.pos = [s * 0.588, 0.62, 1.965]; p.rot = undefined; p.shape = { kind: 'block', w: 0.3, h: 0.13, d: 0.08 }; });
    edit(new RegExp(`^Rear rail \\(${word}`), (p) => { p.name = `Engine shoulder beam (${word})`; });
  }
  edit(/^Rear silencer$/, (p) => { p.pos = [0, 0.525, 1.83]; p.shape = { kind: 'block', w: 0.84, h: 0.22, d: 0.3 }; });

  // ---------------------------------------------------------------- fuel, cooling
  edit(/^Fuel tank$/, (p) => { p.pos = [0, 0.475, front - 0.205]; p.shape = { kind: 'block', w: 0.84, h: 0.4, d: 0.19 }; });
  edit(/^Fuel pump module$/, (p) => { p.pos = [0.2, 0.69, front - 0.205]; });
  edit(/^Filler neck$/, (p) => { p.pos = [0.55, 0.76, front - 0.205]; p.shape = { kind: 'block', w: 0.44, h: 0.16, d: 0.06 }; });
  for (const s of [-1, 1]) made('70', '40', s < 0 ? 'L' : 'R', `Fuel line (${s < 0 ? 'left' : 'right'})`, 'Lines', { kind: 'block', w: 0.1, h: 0.1, d: 0.2 }, [s * 0.15, 0.68, front - 0.05], [0, 0.3, 0]);
  // Each fan sits square behind its tilted radiator
  for (const r of c.parts.filter((p) => /^Radiator/.test(p.name))) {
    r.pos = [r.pos[0], 0.335, r.pos[2]]; // below the headlights
    const [ax, ay] = r.rot!;
    edit(new RegExp(`^Cooling fan ${r.name.slice(9).replace(/[()]/g, '\\$&')}`), (p) => {
      p.pos = add(r.pos, scale([Math.sin(ay), -Math.sin(ax) * Math.cos(ay), Math.cos(ax) * Math.cos(ay)], 0.048));
      p.rot = r.rot;
      p.shape = { kind: 'block', w: 0.26, h: 0.26, d: 0.035 };
    });
  }
  edit(/^Coolant expansion tank$/, (p) => { p.pos = [-0.34, 0.74, front - 0.1]; });

  // ---------------------------------------------------------------- corners, steering, structure
  addCornerParts(c);
  edit(/^Brake master cylinder and booster$/, (p) => { p.name = 'Brake master cylinders'; p.pos = [-0.13, 0.4, -1.03]; }); // no servo on this car
  edit(/^Side sill/, (p) => { p.pos = [p.pos[0], p.pos[1], -0.3]; p.shape = { kind: 'block', w: 0.15, h: 0.2, d: 1.3 }; });
  edit(/^12 V battery$|battery/i, (p) => { p.pos = [0, 0.3, -1.45]; });
  made('10', '42', 'C', 'Front subframe', 'Front structure', { kind: 'block', w: 0.8, h: 0.4, d: 0.5 }, [0, 0.34, -zR], [0, 0.3, 0]);
}

/** Checked by the tests: gear centres must add up, or the teeth would not meet. */
export const F1_SHAFTS: Record<'input' | 'output', { y: number; z: number }> = { input: INPUT, output: OUTPUT };
