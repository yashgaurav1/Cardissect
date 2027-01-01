import type { FleetContext } from './fleetContext';
import { add, scale, type Vec3 } from './fleetTypes';
import { addCornerParts, addValves, bankFrame, layoutTools } from './mechanicsLayout';

/**
 * The Porsche 959's own mechanical layout. Motorsport.com's cutaway feature, evo, AutoZine and Wikipedia describe air-cooled barrels
 * under water-cooled heads, one turbo hanging from each bank, a wet multi-plate clutch by the front differential that shares the drive,
 * two dampers at every wheel and hollow magnesium wheels. Bore, stroke, firing order, gear ratios, disc and tyre sizes are the record's.
 * None of them says how the camshafts are driven or where the pumps, tanks, radiators and intercoolers sit: those are drawn by eye.
 * The shapes come from blender/scripts/build_959_mechanics.py, which reads these positions. It is not Porsche CAD.
 */

/** The differential lies inside the gearbox casing, between the clutch and the gears, and the input shaft passes over it. */
const INPUT_Y = 0.365; // the crankshaft's height
const PINION_Y = 0.285;
/** Where each gear pair sits along the shafts, first gear nearest the differential. */
const GEAR_Z = [0.955, 0.895, 0.835, 0.775, 0.715, 0.655];

export function fit959(c: FleetContext): void {
  const { banks, crankY, deckD, zE, engLen, bore, zF, zR } = c;
  const { made, edit, remove } = layoutTools(c);
  const front = zE - engLen / 2;
  const back = zE + engLen / 2;
  const turned: Vec3 = [Math.PI / 2, 0, 0];
  remove(/^Front exhaust pipe/);

  // ---------------------------------------------------------------- engine
  let n = 0;
  banks.forEach((b, bi) => {
    const { side, label, s, dir, rot, zBank, at, zOf } = bankFrame(c, bi);
    const word = s < 0 ? 'left' : 'right';
    for (let k = 0; k < b.cyl; k++) {
      n++;
      made('20', '32', side, `Cylinder liner, cylinder ${n}`, 'Block', { kind: 'pipe', r: bore / 2 + 0.004, len: deckD - 0.07, wall: 0.004 }, at((deckD + 0.07) / 2, 0, zOf(k)), scale(dir, 0.22), { rot });
      addValves(c, bi, n, zOf(k));
    }
    const chainZ = back + (s < 0 ? 0.009 : 0.022);
    made('20', '48', side, `Cam sprockets ${label}`, 'Timing drive', { kind: 'block', w: 0.12, h: 0.06, d: 0.01 }, at(deckD + 0.075, 0, chainZ), add(scale(dir, 0.3), [0, 0, 0.3]), { rot });
    made('20', '61', side, `Timing chain ${label}`, 'Timing drive', { kind: 'block', w: 0.1, h: 0.28, d: 0.01 }, at(deckD * 0.65, 0, chainZ), add(scale(dir, 0.12), [0, 0, 0.24]), { rot });
    made('20', '34', side, `Cylinder cooling duct ${label}`, 'Air cooling', { kind: 'block', w: 0.12, h: 0.02, d: 0.38 }, [s * 0.125, crankY + 0.078, zBank], [s * 0.1, 0.5, 0]);
    made('70', '44', side, `Fuel injectors ${label}`, 'Lines', { kind: 'block', w: 0.05, h: 0.05, d: 0.3 }, [s * 0.245, 0.475, zBank], [s * 0.1, 0.1, 0]);
    edit(new RegExp(`^Fuel rail \\(${word}`), (p) => { p.pos = [s * 0.262, 0.505, zBank]; p.shape = { kind: 'tube', pts: [[0, 0, -0.17], [0, 0, 0.17]], r: 0.0095 }; });
    edit(new RegExp(`^Exhaust manifold \\(${word}`), (p) => { p.pos = [s * 0.31, 0.26, zE]; p.shape = { kind: 'block', w: 0.2, h: 0.1, d: 0.34 }; p.part = [s * 0.3, -0.3, 0]; });

    // One turbo hangs beside each bank, its shaft along the car and its turbine towards the tail
    const turbo: Vec3 = [s * 0.43, 0.275, 1.6];
    edit(new RegExp(`^Turbocharger ${bi + 1}$`), (p) => { p.pos = turbo; p.rot = [0, 0, 0]; p.shape = { kind: 'block', w: 0.18, h: 0.18, d: 0.22 }; });
    made('20', '94', side, `Turbocharger rotor ${bi + 1}`, 'Induction', { kind: 'block', w: 0.08, h: 0.08, d: 0.18 }, turbo, [s * 0.85, 0.1, 0]);
    edit(new RegExp(`^Turbocharger wastegate actuator \\(${bi + 1}\\)$`), (p) => { p.pos = [s * 0.455, 0.395, 1.575]; p.rot = [0, 0, 0]; });
    edit(new RegExp(`^Intercooler charge pipe \\(${bi + 1}\\)$`), (p) => { p.pos = [s * 0.35, 0.6, 1.5]; p.shape = { kind: 'block', w: 0.6, h: 0.5, d: 0.3 }; p.part = [s * 0.25, 0.75, 0]; });
    made('20', '93', side, `Charge-air intercooler (${word})`, 'Intercoolers', { kind: 'block', w: 0.11, h: 0.26, d: 0.3 }, [s * 0.66, 0.635, 1.66], [s * 0.45, 0.35, 0]);
    made('20', '89', side, `Intercooler air duct (${word})`, 'Intercoolers', { kind: 'block', w: 0.18, h: 0.16, d: 0.85 }, [s * 0.74, 0.7, 1.15], [s * 0.7, 0.5, 0]); // from the body's side intake, over the tyre
    edit(new RegExp(`^Engine mount \\(${word}`), (p) => { p.pos = [s * 0.27, 0.45, back + 0.03]; p.part = [s * 0.35, 0.1, 0.35]; });
    edit(new RegExp(`^Exhaust pipe \\(${word}`), (p) => { p.pos = [s * 0.43, 0.28, 1.82]; p.shape = { kind: 'block', w: 0.09, h: 0.09, d: 0.26 }; });
    edit(new RegExp(`^Tailpipe \\(${word}`), (p) => { p.pos = [s * 0.536, 0.25, 2.0]; p.shape = { kind: 'pipe', r: 0.031, len: 0.11, wall: 0.003 }; });
  });
  edit(/^Flywheel$/, (p) => { p.pos = [0, crankY, front - 0.02]; p.shape = { kind: 'clutch', r: 0.12, t: 0.024 }; });
  edit(/^Oil sump$/, (p) => { p.name = 'Dry-sump pan'; p.pos = [0, crankY - 0.123, zE]; });
  edit(/^Timing cover$/, (p) => { p.name = 'Chain cover'; p.pos = [0, crankY, back + 0.036]; p.shape = { kind: 'block', w: 0.6, h: 0.13, d: 0.02 }; });
  edit(/^Intake plenum$/, (p) => { p.pos = [0, 0.625, zE - 0.02]; p.rot = [0, 0, 0]; p.shape = { kind: 'block', w: 0.15, h: 0.11, d: 0.38 }; });
  edit(/^Alternator$/, (p) => { p.pos = [0, 0.552, back - 0.025]; p.shape = { kind: 'shaft', r: 0.05, len: 0.08 }; p.part = [0, 0.3, 0.55]; });
  edit(/^Water pump$/, (p) => { p.pos = [-0.165, 0.248, back + 0.01]; p.part = [-0.2, -0.3, 0.35]; });
  edit(/^Starter motor$/, (p) => { p.pos = [-0.128, 0.412, 1.24]; });
  edit(/^Serpentine accessory belt$/, (p) => { p.pos = [-0.03, 0.42, back + 0.06]; p.shape = { kind: 'block', w: 0.2, h: 0.36, d: 0.02 }; });
  edit(/^Oil filler cap$/, (p) => { p.pos = [0.742, 0.46, 1.7]; p.rot = [0, 0, -0.9]; p.side = 'R'; });
  made('20', '24', 'C', 'Crankshaft pulley', 'Crank train', { kind: 'disc', r: 0.055, t: 0.026 }, [0, crankY, back + 0.06], [0, -0.05, 0.34], { rot: turned, motion: { role: 'crank' } });
  made('20', '36', 'C', 'Engine cooling fan', 'Air cooling', { kind: 'disc', r: 0.105, t: 0.03 }, [0, 0.552, back + 0.03], [0, 0.35, 0.75], { rot: turned, motion: { role: 'crank' } });
  made('20', '37', 'C', 'Cooling fan housing', 'Air cooling', { kind: 'block', w: 0.24, h: 0.24, d: 0.07 }, [0, 0.552, back + 0.015], [0, 0.35, 0.4]);
  made('20', '14', 'C', 'Dry-sump oil pumps', 'Lubrication', { kind: 'block', w: 0.09, h: 0.05, d: 0.2 }, [0, crankY - 0.092, zE + 0.08], [0, -0.42, 0]);
  made('20', '15', 'R', 'Oil tank', 'Lubrication', { kind: 'shaft', r: 0.075, len: 0.24 }, [0.68, 0.365, 1.7], [0.35, 0, 0]);
  made('20', '92', 'C', 'Throttle body', 'Induction', { kind: 'block', w: 0.1, h: 0.1, d: 0.07 }, [0, 0.625, zE - 0.24], [0, 0.95, -0.3]);
  made('20', '82', 'C', 'Exhaust crossover pipe', 'Exhaust manifolds', { kind: 'block', w: 0.7, h: 0.05, d: 0.05 }, [0, 0.205, 1.7], [0, -0.5, 0]);

  // ---------------------------------------------------------------- gearbox ahead of the engine, with the differential inside it
  edit(/^Manual gearbox|Kupplung/, (p) => { p.name = 'Gearbox casing'; p.pos = [0, 0.325, 0.92]; p.shape = { kind: 'block', w: 0.27, h: 0.28, d: 0.84 }; });
  edit(/^Clutch pack$/, (p) => { p.pos = [0, crankY, front - 0.058]; p.shape = { kind: 'clutch', r: 0.115, t: 0.05 }; });
  edit(/^Gear pair/, (p) => { const g = Number(/(\d)/.exec(p.name)![1]) - 1; p.pos = [0, (INPUT_Y + PINION_Y) / 2, GEAR_Z[g]]; p.part = [g % 2 ? 0.22 : -0.22, 0.25, 0]; });
  made('30', '14', 'C', 'Gearbox input shaft', 'Gear set', { kind: 'shaft', r: 0.013, len: 0.66 }, [0, INPUT_Y, 0.96], [0, 0.2, 0], { rot: turned });
  made('30', '16', 'C', 'Pinion shaft', 'Gear set', { kind: 'shaft', r: 0.014, len: 0.48 }, [0, PINION_Y, 0.79], [0, -0.22, 0], { rot: turned });
  made('30', '18', 'C', 'Shift forks and rails', 'Gear set', { kind: 'block', w: 0.1, h: 0.1, d: 0.42 }, [0, 0.425, 0.8], [0, 0.5, 0]);
  edit(/^Rear differential$/, (p) => { p.pos = [0, PINION_Y, zR]; p.shape = { kind: 'disc', r: 0.06, t: 0.12 }; });
  made('30', '42', 'C', 'Differential ring gear', 'Axles', { kind: 'disc', r: 0.1, t: 0.03 }, [-0.024, PINION_Y, zR], [-0.3, 0.1, 0]);
  made('30', '44', 'C', 'Rear differential lock plates', 'Axles', { kind: 'disc', r: 0.05, t: 0.04 }, [0.058, PINION_Y, zR], [0.3, 0.1, 0]);

  // ---------------------------------------------------------------- drive to the front wheels
  const frontY = c.tyreF.r - 0.012;
  edit(/^Front differential$/, (p) => { p.pos = [0, frontY, zF]; p.shape = { kind: 'disc', r: 0.06, t: 0.12 }; });
  made('30', '41', 'C', 'Front differential casing', 'Front drive', { kind: 'block', w: 0.24, h: 0.22, d: 0.24 }, [0, frontY, zF + 0.02], [0, -0.35, 0]);
  made('30', '43', 'C', 'Front ring gear and pinion', 'Front drive', { kind: 'disc', r: 0.085, t: 0.03 }, [-0.022, frontY, zF], [-0.25, 0.2, 0]);
  made('30', '36', 'C', 'PSK clutch casing', 'Front drive', { kind: 'shaft', r: 0.085, len: 0.14 }, [0, frontY, zF + 0.2], [0, -0.3, 0.1], { rot: turned });
  made('30', '37', 'C', 'PSK clutch plates', 'Front drive', { kind: 'clutch', r: 0.07, t: 0.08 }, [0, frontY, zF + 0.2], [0, 0.3, 0.15], { rot: turned });
  edit(/^Propeller shaft/, (p) => { p.pos = [0, 0.3, -0.2]; p.shape = { kind: 'block', w: 0.03, h: 0.03, d: 1.4 }; });
  made('30', '33', 'C', 'Propeller shaft tube', 'Front drive', { kind: 'block', w: 0.08, h: 0.08, d: 1.3 }, [0, 0.3, -0.2], [0, -0.3, 0]);

  // ---------------------------------------------------------------- exhaust
  edit(/^Rear silencer$/, (p) => { p.pos = [0, 0.285, 1.985]; p.shape = { kind: 'block', w: 0.78, h: 0.14, d: 0.13 }; });

  // ---------------------------------------------------------------- cooling for the cylinder heads, in the nose
  for (const r of c.parts.filter((p) => /^Radiator/.test(p.name))) {
    r.pos = [Math.sign(r.pos[0]) * 0.51, 0.385, -1.735]; // below the headlights
    const [ax, ay] = r.rot!;
    edit(new RegExp(`^Cooling fan ${r.name.slice(9).replace(/[()]/g, '\\$&')}`), (p) => {
      p.pos = add(r.pos, scale([Math.sin(ay), -Math.sin(ax) * Math.cos(ay), Math.cos(ax) * Math.cos(ay)], 0.048));
      p.rot = r.rot;
      p.shape = { kind: 'block', w: 0.26, h: 0.26, d: 0.035 };
    });
  }
  edit(/^Coolant expansion tank$/, (p) => { p.pos = [-0.38, 0.6, -1.5]; });
  edit(/^Air-conditioning compressor$/, (p) => { p.pos = [0.19, 0.24, back - 0.02]; });

  // ---------------------------------------------------------------- fuel, above the front drive
  const tank: Vec3 = [0, 0.545, zF + 0.145];
  edit(/^Fuel tank$/, (p) => { p.pos = tank; p.shape = { kind: 'block', w: 0.58, h: 0.2, d: 0.66 }; });
  edit(/^Fuel pump module$/, (p) => { p.pos = [0.14, tank[1] + 0.1, tank[2] + 0.18]; });
  edit(/^Filler neck$/, (p) => { p.pos = [-0.31, 0.7, -0.95]; p.shape = { kind: 'block', w: 0.18, h: 0.12, d: 0.06 }; });
  edit(/^Fuel feed line$/, (p) => { p.pos = [0.1, 0.4, 0.3]; p.shape = { kind: 'block', w: 0.1, h: 0.3, d: 2.4 }; });

  // ---------------------------------------------------------------- corners: a second spring and damper at every wheel
  addCornerParts(c);
  for (const p of c.parts.filter((q) => /^Damper \(/.test(q.name))) {
    const where = p.name.slice(7);
    const z = (p.pos[2] < 0 ? zF : zR) * 2 - p.pos[2]; // as far to the other side of the axle
    const s = Math.sign(p.pos[0]);
    made('40', '36', p.side, `Ride-height damper ${where}`, p.assembly, p.shape, [p.pos[0], p.pos[1], z], [s * -0.2, 0.28, -0.12], { rot: p.rot });
    made('40', '38', p.side, `Ride-height damper spring ${where}`, p.assembly, { kind: 'spring', r: 0.05, h: 0.26, turns: 6, wire: 0.007 }, [p.pos[0], p.pos[1], z], [s * -0.12, 0.28, -0.12], { rot: p.rot });
  }
  edit(/^Anti-roll bar/, (p) => { p.pos = [0, 0.198, p.pos[2]]; });
  // The steering rack lies ahead of the front differential
  const rack: Vec3 = [0, 0.335, zF - 0.128];
  edit(/^Steering rack$|^Tie rod/, (p) => { p.pos = [p.pos[0], rack[1], rack[2]]; });
  edit(/^Steering column$/, (p) => {
    if (p.shape.kind === 'tube') p.shape.pts = [[-0.16, 0.415, rack[2]], [-0.25, 0.42, -0.62], p.shape.pts[2]];
  });
  edit(/^Brake master cylinder and booster$/, (p) => { p.name = 'Brake master cylinder'; p.pos = [-0.4, 0.66, -0.67]; }); // none of the sources mentions a booster

  // ---------------------------------------------------------------- steel shell, electrics, cabin
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const word = s < 0 ? 'left' : 'right';
    made('10', '44', side, `Front suspension tower (${word})`, 'Front structure', { kind: 'block', w: 0.3, h: 0.35, d: 0.5 }, [s * 0.42, 0.58, zF], [s * 0.3, 0.3, 0]);
    edit(new RegExp(`^Side sill \\(${word}`), (p) => { p.pos = [s * 0.735, p.pos[1] + 0.012, p.pos[2]]; });
    made('10', '54', side, `Rear suspension tower (${word})`, 'Rear structure', { kind: 'block', w: 0.3, h: 0.3, d: 0.5 }, [s * 0.42, 0.58, zR], [s * 0.3, 0.3, 0]);
    edit(new RegExp(`^Headlight.*${word}`), (p) => { p.pos = [s * 0.64, 0.6, -1.7]; p.rot = undefined; p.shape = { kind: 'block', w: 0.13, h: 0.13, d: 0.12 }; });
    edit(new RegExp(`^Tail light.*${word}`), (p) => { p.pos = [s * 0.56, 0.605, 1.97]; p.rot = undefined; p.shape = { kind: 'block', w: 0.4, h: 0.07, d: 0.12 }; });
  }
  edit(/^12 V battery$/, (p) => { p.pos = [-0.13, 0.49, -1.52]; });
  edit(/^ABS unit$/, (p) => { p.pos = [0.13, 0.49, -1.5]; });
  edit(/^Fuse and relay box$/, (p) => { p.pos = [0.13, 0.63, -1.5]; });
  edit(/^Engine control unit$/, (p) => { p.pos = [0.3, 0.52, 0.87]; });
  edit(/^Main wiring harness$/, (p) => { if (p.shape.kind === 'tube') p.shape.pts = [[-0.25, 0.47, -1.43], [-0.33, 0.48, -0.9], [-0.3, 0.3, -0.5], [-0.22, 0.2, 0], [-0.2, 0.26, 0.9], [-0.2, 0.52, 1.3]]; });
  edit(/^Centre console$/, (p) => { p.pos = [0, 0.43, p.pos[2]]; p.shape = { kind: 'block', w: 0.2, h: 0.07, d: 0.82, r: 0.03 }; });
  edit(/^Gear selector lever$/, (p) => { p.pos = [0, 0.51, p.pos[2]]; });
}

/** Checked by the tests: the input shaft has to pass over the differential, and the gears must not overlap. */
export const P959_SHAFTS = { input: INPUT_Y, pinion: PINION_Y };
