import type { Rec, Side, Vec3 } from './fleetTypes';
import type { FleetContext } from './fleetContext';
import { createBodySurface, type BodyLayout } from './bodySurface';
import { doorLimit } from './bodyFace';

const WING_NAME = /\bwing\b|aerofoil|airfoil|airbrake|spoiler|gurney|\bdrs\b|ducktail|kurzheck|rear aero (system|flaps)/;

export type WingStyle = 'none' | 'fixed' | 'deployable' | 'lip' | 'roof';

/** What kind of rear aero a record describes. "Gullwing" doors and "calipers" must not count as wings or lips. */
export function wingStyle(partNames: string[]): WingStyle {
  const text = partNames.map((n) => n.toLowerCase()).filter((n) => WING_NAME.test(n)).join(' | ');
  if (!text) return 'none';
  if (/roof (wing|spoiler)/.test(text)) return 'roof';
  if (/ducktail|kurzheck|gurney rear aero|integrated (spoiler|polyurethane)/.test(text)) return 'lip';
  if (/active|deployable|extending|pop-up|hydraulic/.test(text)) return 'deployable';
  return 'fixed';
}

/**
 * Closures (doors, roof, bonnet, decklid) for every car, and aerodynamic parts (rear wing, diffuser,
 * front splitter) only where the car's own record names them. Panels lie on the body surface.
 */
export function addAeroAndClosures(c: FleetContext, b: BodyLayout) {
  const { parts, push, id, record, gc, nose, tail, W, zF, zR, tyreF, tyreR, cabinRear } = c;
  const body = parts.find((p) => p.shape.kind === 'body');
  if (!body || body.shape.kind !== 'body') return;
  const surf = createBodySurface(body.shape.stations);
  const partNames: string[] = (Array.isArray(record.partsTree) ? record.partsTree : []).map((p: Rec) => String(p.name ?? ''));
  const names = partNames.join(' | ').toLowerCase();
  const bodySys: Vec3 = [0, 1.8, 0];
  const closure = (sub: string, side: Side, label: string, name: string, pts: Vec3[][], part: Vec3) =>
    push({ id: id('15', sub, side, label), name, system: '15', assembly: 'Closures', side, shape: { kind: 'panel', pts }, pos: [0, 0, 0], sys: bodySys, part });

  // ------------------------------------------------------------ doors: between the wheel arches, sill to belt line
  const fourDoors = b.fourDoors || /rear door|coach door|suicide door|rear-hinged|four-door|4-door/.test(names);
  const zone0 = Math.max(zF + tyreF.r + 0.1, b.cowlZ - 0.05);
  const zone1 = Math.min(doorLimit(c), b.roofEnd + 0.25);
  const split = fourDoors ? zone0 + (zone1 - zone0) * 0.52 : Math.min(zone1, zone0 + 1.35);
  const low = () => gc + 0.15;
  const high = () => b.beltY;
  for (const [sx, s, label] of [[-1, 'L', 'left'], [1, 'R', 'right']] as const) {
    closure('40', s, `Door ${label}`, `${fourDoors ? 'Front door' : 'Door'} (${label})`, surf.sidePatch(zone0, split, sx, low, high), [sx * 0.6, 0.15, 0]);
    if (fourDoors) closure('42', s === 'L' ? 'RL' : 'RR', `Rear door ${label}`, `Rear door (${label})`, surf.sidePatch(split + 0.004, zone1, sx, low, high), [sx * 0.6, 0.15, 0.2]);
  }

  // ------------------------------------------------------------ top panels: bonnet, roof, decklid
  closure('50', 'C', 'Bonnet', 'Bonnet / front clamshell', surf.topPatch(nose + 0.16, b.cowlZ - 0.02, 0.8), [0, 0.45, -0.35]);
  closure('52', 'C', 'Roof panel', 'Roof panel', surf.topPatch(b.roofStart, b.roofEnd, 0.86), [0, 0.6, 0]);
  closure('54', 'C', 'Decklid', 'Decklid / engine cover', surf.topPatch(b.rearGlassEnd + 0.04, tail - 0.05, 0.8), [0, 0.45, 0.35]);

  // ------------------------------------------------------------ aerodynamics (only when the record names it)
  const aeroSys: Vec3 = [0, 1.2, 0.9];
  const style = wingStyle(partNames);
  if (style !== 'none') {
    const chord = style === 'fixed' ? 0.28 : style === 'lip' ? 0.14 : 0.24;
    const zW = style === 'roof' ? b.roofEnd + 0.02 : style === 'fixed' ? tail - 0.2 : tail - 0.24;
    const s = surf.at(zW);
    const rise = style === 'fixed' ? 0.22 : style === 'deployable' ? 0.1 : style === 'roof' ? 0.006 : 0.02;
    const span = style === 'fixed' ? W * 0.86 : style === 'deployable' ? W * 0.7 : surf.sideX(s, surf.shoulderOf(s) + (s.top - surf.shoulderOf(s)) * 0.86) * 2;
    const yW = s.top + rise;
    push({ id: id('65', '10', 'C', 'Rear wing'), name: 'Rear wing', system: '65', assembly: 'Rear aero', side: 'C', finish: 'trim', shape: { kind: 'airfoil', chord, span, t: 0.035 }, pos: [0, yW, zW], sys: aeroSys, part: [0, 0.35, 0.2] });
    for (const [sx, sd, label] of [[-1, 'L', 'left'], [1, 'R', 'right']] as const) {
      if (style === 'fixed') push({ id: id('65', '12', sd, `Wing endplate ${sd}`), name: `Wing endplate (${label})`, system: '65', assembly: 'Rear aero', side: sd, finish: 'trim', shape: { kind: 'block', w: 0.012, h: 0.11, d: chord + 0.02, r: 0.004 }, pos: [sx * span / 2, yW - 0.015, zW], sys: aeroSys, part: [sx * 0.25, 0.35, 0.2] });
      if (rise > 0.05) {
        const x = sx * W * 0.2;
        const y0 = surf.topY(s, x) - 0.01;
        push({ id: id('65', '14', sd, `Wing stanchion ${sd}`), name: `Wing stanchion (${label})`, system: '65', assembly: 'Rear aero', side: sd, finish: 'trim', shape: { kind: 'tube', pts: [[0, 0, 0], [0, yW - y0, 0.02]], r: 0.022 }, pos: [x, y0, zW], sys: aeroSys, part: [sx * 0.15, 0.2, 0.2] });
        // Satin machined mounting foot plate anchoring the stanchion into the decklid
        push({ id: id('65', '15', sd, `Wing base plate ${sd}`), name: `Wing mounting bracket (${label})`, system: '65', assembly: 'Rear aero', side: sd, finish: 'metal', shape: { kind: 'block', w: 0.072, h: 0.016, d: 0.11, r: 0.005 }, pos: [x, y0 + 0.012, zW], sys: aeroSys, part: [sx * 0.15, 0.18, 0.2] });
      }
    }
  }
  if (/diffuser|venturi|underbody|ground.effect|tunnel/.test(names)) {
    const z0 = Math.max(cabinRear - 0.2, tail - 1.1, zR - 0.1);
    const rows = 10;
    const grid: Vec3[][] = [];
    for (let r = 0; r < rows; r++) {
      const u = r / (rows - 1);
      const z = z0 + (tail - 0.02 - z0) * u;
      const hw = Math.min(surf.at(z).halfWidth * 0.85, W / 2 - tyreR.w - 0.06);
      grid.push(Array.from({ length: 21 }, (_, k): Vec3 => {
        const v = (k / 20) * 2 - 1;
        const tunnel = Math.max(0, Math.cos(v * Math.PI * 2)) * 0.06 * u; // two venturi tunnels rising to the tail
        return [v * hw, gc + 0.01 + u * u * 0.12 + tunnel, z];
      }));
    }
    push({ id: id('65', '20', 'C', 'Diffuser'), name: 'Rear diffuser and underbody tunnels', system: '65', assembly: 'Underbody aero', side: 'C', finish: 'trim', shape: { kind: 'panel', pts: grid }, pos: [0, 0, 0], sys: [0, -0.6, 0.9], part: [0, -0.3, 0.3] });
    // Sculpted vertical aero strakes in carbon finish for clean definition against underbody valance
    const hwStrake = Math.min(surf.at(tail - 0.04).halfWidth * 0.72, W / 2 - tyreR.w - 0.08);
    const fracs = [-0.82, -0.32, 0.32, 0.82] as const;
    for (let i = 0; i < fracs.length; i++) {
      const frac = fracs[i];
      const fx = frac * hwStrake;
      const sd: Side = frac < 0 ? 'L' : 'R';
      const finLen = Math.min(0.75, tail - z0);
      push({ id: id('65', '22', sd, `Diffuser strake ${i + 1}`), name: `Rear diffuser strake (${i + 1})`, system: '65', assembly: 'Underbody aero', side: sd, finish: 'trim', shape: { kind: 'block', w: 0.022, h: 0.16, d: finLen, r: 0.006 }, pos: [fx, gc + 0.12, tail - finLen / 2 + 0.032], sys: [0, -0.6, 0.9], part: [frac * 0.2, -0.3, 0.34] });
    }
  }
  if (/splitter|dive plane|front flap|canard|front aero|cofango/.test(names)) {
    const splitterSpan = surf.at(nose + 0.12).halfWidth * 1.78;
    const splitterY = surf.at(nose + 0.12).bottom - 0.008;
    const splitterZ = nose + 0.045;
    // Flat horizontal beveled carbon splitter blade (matches vertical endplates without sloped airfoil ramp reflecting the front rim light)
    push({ id: id('65', '30', 'C', 'Front splitter'), name: 'Front splitter', system: '65', assembly: 'Front aero', side: 'C', finish: 'trim', shape: { kind: 'block', w: splitterSpan, h: 0.016, d: 0.24, r: 0.006 }, pos: [0, splitterY, splitterZ], sys: [0, 0.4, -1.1], part: [0, -0.2, -0.3] });
    for (const [sx, sd, label] of [[-1, 'L', 'left'], [1, 'R', 'right']] as const) {
      push({ id: id('65', '32', sd, `Splitter endplate ${label}`), name: `Front splitter endplate (${label})`, system: '65', assembly: 'Front aero', side: sd, finish: 'trim', shape: { kind: 'block', w: 0.014, h: 0.068, d: 0.25, r: 0.005 }, pos: [sx * splitterSpan / 2, splitterY + 0.028, splitterZ], sys: [0, 0.4, -1.1], part: [sx * 0.22, -0.2, -0.3] });
      // Satin metallic diagonal splitter support tie-rods anchoring the outer deck into the lower bumper fascia
      const rodX = sx * splitterSpan * 0.34;
      push({ id: id('65', '34', sd, `Splitter tie rod ${label}`), name: `Splitter tie rod (${label})`, system: '65', assembly: 'Front aero', side: sd, finish: 'metal', shape: { kind: 'tube', pts: [[rodX, splitterY + 0.006, splitterZ - 0.08], [rodX * 0.94, surf.at(nose + 0.12).bottom + 0.095, nose + 0.065]], r: 0.005 }, pos: [0, 0, 0], sys: [0, 0.4, -1.1], part: [sx * 0.15, -0.15, -0.35] });
      // Front bumper dive-plane canard where the car's own record names canards/dive planes
      if (/canard|dive plane|front flap/.test(names)) {
        const sC = surf.at(nose + 0.22);
        const cy = sC.bottom + (sC.top - sC.bottom) * 0.36;
        const cx = sx * (sC.halfWidth * 0.98 + 0.03);
        push({ id: id('65', '36', sd, `Front canard ${label}`), name: `Front aero canard (${label})`, system: '65', assembly: 'Front aero', side: sd, finish: 'trim', shape: { kind: 'block', w: 0.09, h: 0.012, d: 0.18, r: 0.004 }, rot: [0.16, sx * -0.22, sx * 0.14], pos: [cx, cy, nose + 0.22], sys: [0, 0.4, -1.1], part: [sx * 0.35, -0.05, -0.28] });
      }
    }
  }
}
