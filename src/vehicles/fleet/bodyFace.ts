import type { BodyStation, FleetPart, ShapeSpec, Side, Vec3 } from './fleetTypes';
import type { FleetContext } from './fleetContext';
import { createBodySurface, wingTop, type BodyLayout } from './bodySurface';
import { traitsOf } from './bodyTraits';

const SIDES: [number, Side, string][] = [[-1, 'L', 'left'], [1, 'R', 'right']];
const LIE_ALONG_Z: Vec3 = [Math.PI / 2, 0, 0];

/** Where the doors must end to leave room for a side intake. */
export const doorLimit = (c: FleetContext): number =>
  c.zR - c.tyreR.r - (c.enginePos === 'mid' && traitsOf(c.record).side === 'tall' ? 0.42 : 0.09);

/** What makes one car recognisable from the next: grille, lamps, side intakes, roof scoop and fin. */
export function addFace(c: FleetContext, body: { type?: string; stations: BodyStation[]; layout: BodyLayout }, sys: Vec3) {
  const { push, id, nose, tail, zF, zR, tyreF, tyreR } = c;
  const { stations, layout: b } = body;
  const look = traitsOf(c.record);
  const surf = createBodySurface(stations);
  const add = (sub: string, side: Side, label: string, name: string, assembly: string, shape: ShapeSpec, pos: Vec3, part: Vec3, finish?: FleetPart['finish'], rot?: Vec3) =>
    push({ id: id('15', sub, side, label), name, system: '15', assembly, side, finish, shape, pos, rot, sys, part });
  const box = (w: number, h: number, r = 0.02, d = 0.05): ShapeSpec => ({ kind: 'block', w, h, d, r: Math.min(r, w * 0.48, h * 0.48) });

  // ---------------------------------------------------------------- front
  const n0 = stations[0];
  const noseH = n0.top - n0.bottom;
  const nw = n0.halfWidth;
  const grille = look.grille ?? 'wide';
  const [gw, gh, gy, gr] = {
    wide: [1.15, 0.42, 0.4, 0.1], upright: [0.66, 0.84, 0.52, 0.06], arched: [0.44, 0.84, 0.48, 0.42],
    oval: [1.12, 0.54, 0.44, 0.27], mouth: [0.74, 0.3, 0.36, 0.15], split: [0.62, 0.2, 0.24, 0.05],
  }[grille];
  add('12', 'C', 'Front grille', 'Front radiator grille and intake assembly', 'Body', box(nw * gw, noseH * gh, noseH * gr, 0.032), [0, n0.bottom + noseH * gy, nose - 0.002], [0, 0.1, -0.35], 'trim');
  // Machined intake vanes: vertical strakes on upright luxury grilles, horizontal slats on performance grilles
  const gCenterY = n0.bottom + noseH * gy;
  if (grille === 'upright') {
    const strakeCount = 7;
    for (let i = 0; i < strakeCount; i++) {
      const fx = ((i / (strakeCount - 1)) - 0.5) * nw * gw * 0.84;
      add('12', 'C', `Grille vane ${i + 1}`, 'Front grille vertical vane', 'Body', { kind: 'tube', pts: [[fx, gCenterY - noseH * gh * 0.44, nose - 0.022], [fx, gCenterY + noseH * gh * 0.44, nose - 0.022]], r: 0.009 }, [0, 0, 0], [0, 0.1, -0.38], 'metal');
    }
  } else if (grille === 'wide' || grille === 'oval' || grille === 'mouth') {
    const slats: [number, string][] = [[-0.24, 'lower'], [0, 'centre'], [0.24, 'upper']];
    for (const [fy, tag] of slats) {
      const halfSpan = nw * gw * (grille === 'oval' && fy !== 0 ? 0.36 : 0.44);
      add('12', 'C', `Grille louver ${tag}`, 'Front intake horizontal louver', 'Body', { kind: 'tube', pts: [[-halfSpan, gCenterY + noseH * gh * fy, nose - 0.02], [halfSpan, gCenterY + noseH * gh * fy, nose - 0.02]], r: 0.008 }, [0, 0, 0], [0, 0.1, -0.38], 'metal');
    }
  }
  if (grille === 'split' || grille === 'arched') {
    if (grille === 'split') {
      for (const [fy, tag] of [[-0.22, 'lower'], [0.22, 'upper']] as const) {
        add('12', 'C', `Grille louver ${tag}`, 'Front intake horizontal louver', 'Body', { kind: 'tube', pts: [[-nw * gw * 0.43, gCenterY + noseH * gh * fy, nose - 0.02], [nw * gw * 0.43, gCenterY + noseH * gh * fy, nose - 0.02]], r: 0.0055 }, [0, 0, 0], [0, 0.1, -0.38], 'metal');
      }
      for (const sx of [-1, 1]) {
        const vx = sx * nw * gw * 0.22;
        add('12', sx < 0 ? 'L' : 'R', `Grille strake ${sx < 0 ? 'left' : 'right'}`, 'Front grille vertical vane', 'Body', { kind: 'tube', pts: [[vx, gCenterY - noseH * gh * 0.42, nose - 0.019], [vx, gCenterY + noseH * gh * 0.42, nose - 0.019]], r: 0.006 }, [0, 0, 0], [sx * 0.08, 0.1, -0.38], 'trim');
      }
    }
    for (const [sx, side, label] of SIDES) {
      const cx = sx * nw * 0.68;
      const cy = n0.bottom + noseH * 0.34;
      const cw = nw * 0.44;
      const ch = noseH * 0.36;
      add('13', side, `Front corner intake ${label}`, `Front corner intake (${label})`, 'Body', box(cw, ch, noseH * 0.06, 0.032), [cx, cy, nose - 0.001], [sx * 0.2, 0.1, -0.35], 'trim');
      // Crisp satin horizontal air-guide vane splitting each corner intake duct
      add('13', side, `Corner intake vane ${label}`, 'Front intake horizontal louver', 'Body', { kind: 'tube', pts: [[cx - cw * 0.42, cy, nose - 0.018], [cx + cw * 0.42, cy, nose - 0.018]], r: 0.006 }, [0, 0, 0], [sx * 0.2, 0.1, -0.38], 'metal');
    }
  }
  // Track-car bonnet aero extractor vents (S-duct / cofango): sleek louvered frames, never flat stickers
  if (c.enginePos === 'mid' && /(cofango|s-duct|hood vent|bonnet vent|extract|louver)/i.test((Array.isArray(c.record.partsTree) ? c.record.partsTree : []).map((p: any) => String(p.name ?? '')).join(' '))) {
    const vz0 = nose + Math.max(0.32, (b.cowlZ - nose) * 0.44);
    const vz1 = Math.min(b.cowlZ - 0.2, vz0 + 0.3);
    if (vz1 - vz0 > 0.12) {
      for (const [sx, side] of [[-1, 'L'], [1, 'R']] as [number, Side][]) {
        const xIn = sx * 0.095;
        const xOut = sx * 0.245;
        // Dark recessed duct backing (5x5 grid) clearing the curved hood cleanly below the louvered slats
        const backPts = [0, 0.25, 0.5, 0.75, 1].map((v) => [0, 0.25, 0.5, 0.75, 1].map((u): Vec3 => {
          const z = vz0 + (vz1 - vz0) * v;
          const x = xIn + (xOut - xIn) * u;
          return [x, surf.topY(surf.at(z), x) + 0.007, z];
        }));
        add('51', side, `Bonnet vent duct ${side}`, `Bonnet vent louver (${side === 'L' ? 'left' : 'right'})`, 'Trim', { kind: 'panel', pts: sx < 0 ? backPts.map((r) => [...r].reverse()) : backPts }, [0, 0, 0], [sx * 0.12, 0.45, -0.35], 'trim');
        // Thin sculpted outer surround frame rails
        for (const [tag, xf] of [['inner', xIn], ['outer', xOut]] as const) {
          const rPts = [0, 0.25, 0.5, 0.75, 1].map((t): Vec3 => {
            const z = vz0 + (vz1 - vz0) * t;
            return [xf, surf.topY(surf.at(z), xf) + 0.011, z];
          });
          add('51', side, `Bonnet vent rail ${side} ${tag}`, `Bonnet vent rail (${side === 'L' ? 'left' : 'right'})`, 'Trim', { kind: 'tube', pts: rPts, r: 0.0075 }, [0, 0, 0], [sx * 0.12, 0.46, -0.35], 'trim');
        }
        // Four curved satin/dark extractor slats per vent duct
        const slats = 4;
        for (let k = 0; k < slats; k++) {
          const vz = vz0 + ((vz1 - vz0) * k) / (slats - 1);
          const sV = surf.at(vz);
          const sPts = [0, 0.25, 0.5, 0.75, 1].map((u): Vec3 => {
            const x = xIn + (xOut - xIn) * u;
            return [x, surf.topY(sV, x) + 0.012, vz];
          });
          add('51', side, `Bonnet vent louver ${side} ${k + 1}`, `Bonnet vent louver (${side === 'L' ? 'left' : 'right'})`, 'Trim', { kind: 'tube', pts: sPts, r: k === 0 || k === slats - 1 ? 0.008 : 0.0065 }, [0, 0, 0], [sx * 0.12, 0.46, -0.35], k === 0 || k === 1 || k === 2 ? 'metal' : 'trim');
        }
      }
    }
  }

  const up = (k: number) => (s: BodyStation) => surf.shoulderOf(s) + (wingTop(s) - surf.shoulderOf(s)) * k;
  const lamp = look.lamp ?? 'strip';
  const room = zF - tyreF.r - nose; // bodywork ahead of the front tyre
  for (const [sx, side, label] of SIDES) {
    const put = (sub: string, n: string, shape: ShapeSpec, pos: Vec3 = [0, 0, 0], rot?: Vec3) =>
      add(sub, side, `Headlamp ${label}${n && ' ' + n}`, `Headlamp lens (${n ? `${label}, ${n}` : label})`, 'Lamps', shape, pos, [sx * 0.3, 0.1, -0.35], 'lamp', rot);
    const strip = (z0: number, z1: number, lo: number, hi: number, lift = 0.008): ShapeSpec => ({ kind: 'panel', pts: surf.sidePatch(nose + z0, nose + z1, sx, up(lo), up(hi), lift, 0.01) });
    const drlBlade = (z0: number, z1: number, frac: number, lift = 0.013): ShapeSpec => {
      const pts = [0, 0.33, 0.66, 1].map((t): Vec3 => {
        const z = nose + z0 + (z1 - z0) * t;
        const sD = surf.at(z);
        const y = up(frac)(sD);
        return [sx * (surf.sideX(sD, y) + lift), y, z];
      });
      return { kind: 'tube', pts, r: 0.0055 };
    };
    const spot = (z: number, u: number, rx: number, rz: number, lift = 0.013): ShapeSpec => ({ kind: 'panel', pts: surf.spotPatch(sx * surf.at(z).halfWidth * u, z, rx, rz, false, lift) });
    if (lamp === 'strip') {
      add('60', side, `Headlamp bezel ${label}`, `Headlamp housing bezel (${label})`, 'Lamps', strip(0.035, 0.375, 0.16, 0.66, 0.004), [0, 0, 0], [sx * 0.3, 0.1, -0.35], 'trim');
      put('60', '', strip(0.055, 0.355, 0.24, 0.56, 0.008));
      add('60', side, `Headlamp DRL ${label}`, `Headlamp projector optic (${label})`, 'Lamps', drlBlade(0.055, 0.35, 0.36, 0.013), [0, 0, 0], [sx * 0.3, 0.1, -0.35], 'metal');
    } else if (lamp === 'slit') {
      add('60', side, `Headlamp bezel ${label}`, `Headlamp housing bezel (${label})`, 'Lamps', strip(0.03, 0.435, 0.36, 0.62, 0.004), [0, 0, 0], [sx * 0.3, 0.1, -0.35], 'trim');
      put('60', '', strip(0.045, 0.415, 0.42, 0.56, 0.008));
      add('60', side, `Headlamp DRL ${label}`, `Headlamp projector optic (${label})`, 'Lamps', drlBlade(0.05, 0.41, 0.49, 0.012), [0, 0, 0], [sx * 0.3, 0.1, -0.35], 'metal');
    } else if (lamp === 'tall') {
      add('60', side, `Headlamp bezel ${label}`, `Headlamp housing bezel (${label})`, 'Lamps', strip(0.08, Math.min(0.8, room + 0.22), 0.58, 0.87, 0.004), [0, 0, 0], [sx * 0.3, 0.1, -0.35], 'trim');
      put('60', '', strip(0.105, Math.min(0.77, room + 0.19), 0.64, 0.82, 0.008));
      add('60', side, `Headlamp DRL ${label}`, `Headlamp projector optic (${label})`, 'Lamps', drlBlade(0.12, Math.min(0.74, room + 0.16), 0.72, 0.013), [0, 0, 0], [sx * 0.3, 0.1, -0.35], 'metal');
    } else if (lamp === 'oval') {
      add('60', side, `Headlamp bezel ${label}`, `Headlamp housing bezel (${label})`, 'Lamps', spot(nose + room * 0.6, 0.7, 0.112, Math.min(0.168, room * 0.35), 0.008), [0, 0, 0], [sx * 0.3, 0.1, -0.35], 'trim');
      put('60', '', spot(nose + room * 0.6, 0.7, 0.092, Math.min(0.145, room * 0.31), 0.013));
    } else if (lamp === 'twin') {
      put('60', '', spot(nose + room * 0.68, 0.74, 0.07, Math.min(0.09, room * 0.2)));
      put('61', 'inner', spot(nose + room * 0.36, 0.64, 0.055, Math.min(0.07, room * 0.16)));
    } else if (lamp === 'popup') {
      put('60', '', strip(0.02, 0.2, 0.05, 0.3));
      const z = nose + room * 0.7;
      add('61', side, `Pop-up headlamp cover ${label}`, `Pop-up headlamp cover (${label})`, 'Lamps', { kind: 'panel', pts: surf.spotPatch(sx * surf.at(z).halfWidth * 0.62, z, 0.13, Math.min(0.12, room * 0.28), true) }, [0, 0, 0], [sx * 0.3, 0.2, -0.3]);
    } else if (lamp === 'round-face') {
      const r = Math.min(0.095, noseH * 0.24);
      add('60', side, `Headlamp bezel ${label}`, `Headlamp housing bezel (${label})`, 'Lamps', { kind: 'shaft', r: r * 1.18, len: 0.044 }, [sx * nw * 0.6, n0.bottom + noseH * 0.66, nose + 0.002], [sx * 0.3, 0.1, -0.35], 'trim', LIE_ALONG_Z);
      put('60', '', { kind: 'shaft', r, len: 0.05 }, [sx * nw * 0.6, n0.bottom + noseH * 0.66, nose - 0.004], LIE_ALONG_Z);
      add('60', side, `Headlamp projector ${label}`, `Headlamp projector optic (${label})`, 'Lamps', { kind: 'pipe', r: r * 0.44, len: 0.022, wall: r * 0.1 }, [sx * nw * 0.6, n0.bottom + noseH * 0.66, nose - 0.022], [sx * 0.3, 0.1, -0.35], 'metal', [-Math.PI / 2, 0, 0]);
      put('61', 'outer', { kind: 'shaft', r: r * 0.68, len: 0.05 }, [sx * nw * 0.86, n0.bottom + noseH * 0.62, nose - 0.002], LIE_ALONG_Z);
    } else {
      const lw = nw * 0.42;
      const lh = noseH * 0.16;
      const lx = sx * nw * 0.68;
      const ly = n0.bottom + noseH * 0.72;
      add('60', side, `Headlamp bezel ${label}`, `Headlamp housing bezel (${label})`, 'Lamps', box(nw * 0.46, noseH * 0.2, 0.02), [lx, ly, nose + 0.001], [sx * 0.3, 0.1, -0.35], 'trim');
      put('60', '', box(lw, lh, 0.015), [lx, ly, nose - 0.006]);
      // Dual recessed projector optic barrels + slim satin divider bar for crisp jewel-like depth
      const pr = Math.min(0.032, lh * 0.38);
      for (const [k, ox] of [['inner', -lw * 0.24], ['outer', lw * 0.24]] as const) {
        add('60', side, `Headlamp projector ${label} ${k}`, `Headlamp projector optic (${label}, ${k})`, 'Lamps', { kind: 'pipe', r: pr, len: 0.026, wall: pr * 0.22 }, [lx + ox, ly, nose - 0.024], [sx * 0.3, 0.1, -0.35], 'metal', [-Math.PI / 2, 0, 0]);
      }
      add('60', side, `Headlamp optic bar ${label}`, `Headlamp projector optic (${label}, bar)`, 'Lamps', { kind: 'tube', pts: [[lx - lw * 0.44, ly + lh * 0.32, nose - 0.033], [lx + lw * 0.44, ly + lh * 0.32, nose - 0.033]], r: 0.006 }, [0, 0, 0], [sx * 0.3, 0.1, -0.35], 'metal');
    }
  }

  // ---------------------------------------------------------------- tail
  const t0 = stations[stations.length - 1];
  const tw = t0.halfWidth;
  const tailH = t0.top - t0.bottom;
  const rear = (y: number): number => t0.bottom + tailH * y;
  const zT = tail - 0.012;
  add('14', 'C', 'Rear valance', 'Rear bumper valance', 'Body', box(tw * 1.5, tailH * 0.24, tailH * 0.06, 0.056), [0, rear(0.17), zT], [0, 0.1, 0.35], 'trim');
  // Four crisp rear valance fins framed cleanly around twin/quad tailpipes + central F1 rain light on sports/GT/mid cars
  if (body.type !== 'suv' && body.type !== 'saloon') {
    const isQuad = c.engine && /^(W16|V16|V12|V10)$/i.test(c.arch);
    const pipeX = Math.min(0.32, c.W * 0.18);
    const outerClear = isQuad ? 0.155 : 0.125;
    const innerClear = isQuad ? 0.165 : 0.13;
    const finXs = c.engine
      ? (tw * 0.67 >= pipeX + (isQuad ? 0.11 : 0.085)
          ? [-(Math.min(tw * 0.67, Math.max(pipeX + outerClear, tw * 0.56))), -Math.min(0.15, Math.max(0.11, pipeX - innerClear)), Math.min(0.15, Math.max(0.11, pipeX - innerClear)), Math.min(tw * 0.67, Math.max(pipeX + outerClear, tw * 0.56))]
          : [-0.14, 0.14])
      : [-0.62, -0.22, 0.22, 0.62].map((f) => f * tw * 0.72);
    for (let i = 0; i < finXs.length; i++) {
      const fx = finXs[i];
      add('15', fx < 0 ? 'L' : 'R', `Valance fin ${i + 1}`, `Rear valance fin (${i + 1})`, 'Body', box(0.022, tailH * 0.22, 0.008, 0.048), [fx, rear(0.17), zT + 0.016], [fx < 0 ? -0.15 : 0.15, 0.1, 0.38]);
    }
    // Central vertical LED rain light tucked cleanly between the inner valance fins
    add('64', 'C', 'Rain light bezel', 'Rear valance rain light', 'Lamps', box(0.036, tailH * 0.16, 0.008, 0.024), [0, rear(0.17), zT + 0.018], [0, 0.1, 0.4], 'trim');
    add('64', 'C', 'Rain light lens', 'Rear valance rain light', 'Lamps', box(0.02, tailH * 0.12, 0.005, 0.014), [0, rear(0.17), zT + 0.025], [0, 0.1, 0.42], 'tail');
  }
  // Mid-engined rear decklid heat-extraction louver slats
  if (c.engine && c.enginePos === 'mid') {
    const lz0 = b.rearGlassEnd + 0.09;
    const lz1 = Math.min(tail - 0.18, lz0 + 0.36);
    if (lz1 - lz0 > 0.12) {
      const louverCount = 5;
      for (let i = 0; i < louverCount; i++) {
        const lz = lz0 + ((lz1 - lz0) * i) / (louverCount - 1);
        const sL = surf.at(lz);
        const span = Math.min(0.28, sL.halfWidth * 0.42);
        const pts: Vec3[] = [-1, -0.5, 0, 0.5, 1].map((u) => [u * span, surf.topY(sL, u * span) + 0.009, lz]);
        add('55', 'C', `Decklid louver ${i + 1}`, 'Decklid cooling louver', 'Trim', { kind: 'tube', pts, r: 0.007 }, [0, 0, 0], [0, 0.48, 0.35], 'trim');
      }
    }
  }
  // Subtle recessed rear plate plinth for finished tail read
  add('14', 'C', 'Rear plate recess', 'Rear registration plinth', 'Body', box(Math.min(0.52, tw * 0.65), Math.min(0.12, tailH * 0.26), 0.012, 0.016), [0, rear(0.42), zT + 0.008], [0, 0.1, 0.36], 'trim');
  const tl = look.tailLamp ?? 'block';
  if (tl === 'block' || tl === 'slim' || tl === 'bar') add('16', 'C', 'Rear lamp panel', 'Rear lamp panel', 'Body', box(tw * 1.72, Math.min(tl === 'block' ? 0.12 : 0.075, tailH * 0.27)), [0, rear(0.64), zT], [0, 0.1, 0.35], 'trim');
  for (const [sx, side, label] of SIDES) {
    const put = (sub: string, n: string, shape: ShapeSpec, x: number, y: number, rot?: Vec3) =>
      add(sub, side, `Tail lamp ${label}${n && ' ' + n}`, `Tail lamp lens (${n ? `${label}, ${n}` : label})`, 'Lamps', shape, [sx * tw * x, rear(y), zT + 0.004], [sx * 0.3, 0.1, 0.35], 'tail', rot);
    const round = (r: number): ShapeSpec => ({ kind: 'shaft', r: Math.min(r, tailH * 0.19), len: 0.05 });
    if (tl === 'block') put('62', '', box(tw * 0.62, Math.min(0.07, tailH * 0.16), 0.015), 0.52, 0.64);
    else if (tl === 'slim') put('62', '', box(tw * 0.46, 0.03, 0.01), 0.6, 0.64);
    else if (tl === 'bar') put('62', '', box(tw * 0.84, 0.028, 0.008), 0.42, 0.64);
    else if (tl === 'tall') put('62', '', box(0.08, tailH * 0.46, 0.02), 0.84, 0.6);
    else if (tl === 'round') put('62', '', round(0.075), 0.7, 0.64, LIE_ALONG_Z);
    else {
      put('62', '', round(0.062), 0.82, 0.64, LIE_ALONG_Z);
      put('63', 'inner', round(0.062), 0.54, 0.64, LIE_ALONG_Z);
    }
  }

  // ---------------------------------------------------------------- flanks: ahead of the rear wheel, or behind the front one
  const mid = c.enginePos === 'mid' || c.enginePos === 'rear';
  const sill = c.gc + 0.2;
  const z1 = mid ? zR - tyreR.r - 0.07 : zF + tyreF.r + 0.3;
  for (const [sx, side, label] of SIDES) {
    if (look.side === 'curve') {
      const zc = zR - tyreR.r - 0.48;
      const yc = (sill + b.beltY) / 2;
      const pts = Array.from({ length: 21 }, (_, i): Vec3 => {
        const a = Math.PI * (i / 20 - 0.5);
        const z = zc + Math.cos(a) * 0.3;
        const y = yc + Math.sin(a) * (b.beltY - sill) * 0.52;
        return [sx * (surf.sideX(surf.at(z), y) + 0.004), y, z];
      });
      add('80', side, `Side curve ${label}`, `Side trim line (${label})`, 'Trim', { kind: 'tube', pts, r: 0.015 }, [0, 0, 0], [sx * 0.4, 0, 0], 'metal');
    } else if (look.side) {
      const tall = look.side === 'tall';
      const z0 = z1 - (tall ? 0.3 : 0.24);
      const yc = tall ? (sill + b.beltY) / 2 + 0.03 : b.beltY - 0.13;
      const reach = tall ? (b.beltY - sill) * 0.4 : 0.045;
      const open = (s: BodyStation) => reach * (0.25 + 0.75 * Math.min(1, Math.max(0, (s.z - z0) / (z1 - z0)))); // widens toward the back
      add('80', side, `Side intake ${label}`, `Side air intake (${label})`, 'Trim', { kind: 'panel', pts: surf.sidePatch(z0, z1, sx, (s) => yc - open(s), (s) => yc + open(s), 0.008, 0.02) }, [0, 0, 0], [sx * 0.4, 0, 0], 'trim');
      // Crisp satin horizontal air-guide vanes inside side air intakes for sculptural flank depth
      const vaneFracs = tall ? [-0.42, 0, 0.42] : [0];
      for (let k = 0; k < vaneFracs.length; k++) {
        const f = vaneFracs[k];
        const vPts = [0.22, 0.58, 0.94].map((t): Vec3 => {
          const z = z0 + (z1 - z0) * t;
          const sV = surf.at(z);
          const y = yc + f * open(sV);
          return [sx * (surf.sideX(sV, y) + 0.014), y, z];
        });
        add('80', side, `Side intake vane ${label} ${k + 1}`, `Side air intake vane (${label})`, 'Trim', { kind: 'tube', pts: vPts, r: 0.0065 }, [0, 0, 0], [sx * 0.42, 0, 0], 'metal');
      }
    }
  }

  // ---------------------------------------------------------------- roof
  if (look.scoop) {
    const z0 = b.roofStart + 0.12;
    const len = Math.max(0.4, b.roofEnd - z0 + 0.15);
    const pts = Array.from({ length: 15 }, (_, r) => Array.from({ length: 13 }, (_, k): Vec3 => {
      const u = k / 6 - 1;
      const v = r / 14;
      const h = 0.075 * Math.sqrt(Math.max(0, 1 - u * u)) * Math.min(1, v * 8) * (1 - v * v);
      const z = z0 + v * len;
      const x = u * 0.15 * (1 - 0.35 * v);
      return [x, surf.topY(surf.at(z), x) + 0.008 + h, z];
    }));
    add('82', 'C', 'Roof intake scoop', 'Roof intake scoop', 'Trim', { kind: 'panel', pts }, [0, 0, 0], [0, 0.6, 0], 'trim');
  }
  if (look.fin) {
    const z0 = b.roofEnd + 0.02;
    const z2 = tail - 0.34;
    const pts = Array.from({ length: 17 }, (_, r) => Array.from({ length: 5 }, (_, k): Vec3 => {
      const v = r / 16;
      const z = z0 + v * (z2 - z0);
      const y = surf.at(z).top - 0.01;
      const crown = 0.012 + 0.17 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.62 + 0.02)), 1.2);
      return [0, y + crown * (k / 4), z];
    }));
    add('84', 'C', 'Dorsal fin', 'Dorsal fin', 'Trim', { kind: 'panel', pts }, [0, 0, 0], [0, 0.6, 0.2], 'trim');
  }
}
