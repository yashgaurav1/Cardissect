import type { BodyStation, Rec, Side, Vec3 } from './fleetTypes';
import type { FleetContext } from './fleetContext';
import { BODY_P_UPPER, BODY_SHOULDER, createBodySurface, type BodyLayout } from './bodySurface';
import { traitsOf, type Profile } from './bodyTraits';
import { addFace, doorLimit } from './bodyFace';

export type BodyType = 'mid' | 'gt' | 'rear' | 'saloon' | 'suv' | 'roadster';

/** Body type from the record: height, layout, category and what the parts list says about the roof. */
export function bodyTypeOf(c: Pick<FleetContext, 'record' | 'H' | 'isSuv' | 'isLimo' | 'enginePos' | 'layout'>): BodyType {
  const model = String(c.record.model ?? '').toLowerCase();
  const names = (Array.isArray(c.record.partsTree) ? c.record.partsTree : []).map((p: Rec) => String(p.name ?? '')).join(' ').toLowerCase();
  const coupe = /spectre|continental gt|coup[eé]/.test(model); // two-door cars filed under luxury or electric
  if (coupe) return 'gt';
  if (c.isSuv || (c.H > 1.55 && !c.isLimo)) return 'suv';
  if (c.isLimo) return 'saloon';
  if (/taycan/.test(model)) return 'saloon';
  if (/spyder|roadster|speedster|barchetta|monza|aperta/.test(model) && !/roof|targa/.test(names)) return 'roadster';
  if (/^Rear-/.test(c.layout) && !/^Rear-Mid/.test(c.layout)) return 'rear';
  return c.layout.startsWith('F') ? 'gt' : 'mid';
}

const PROFILES: Record<BodyType, Profile> = {
  mid: { nose: [0.36, 0.43], fender: 0.6, cowl: [0.27, 0.66], roofFront: 0.17, roofRear: [0.4, 0.96], haunch: 0.8, deck: [0.07, 0.71], tail: 0.66, rearGlass: 0.5 },
  gt: { nose: [0.42, 0.52], fender: 0.65, cowl: [0.41, 0.69], roofFront: 0.14, roofRear: [0.27, 0.95], haunch: null, deck: [0.07, 0.71], tail: 0.66, rearGlass: 0.82 },
  rear: { nose: [0.38, 0.47], fender: 0.63, cowl: [0.3, 0.69], roofFront: 0.15, roofRear: [0.36, 0.96], haunch: null, deck: [0.08, 0.64], tail: 0.56, rearGlass: 0.55 },
  saloon: { nose: [0.5, 0.58], fender: 0.68, cowl: [0.33, 0.71], roofFront: 0.14, roofRear: [0.26, 0.95], haunch: null, deck: [0.13, 0.72], tail: 0.66, rearGlass: 0.95 },
  suv: { nose: [0.54, 0.61], fender: 0.68, cowl: [0.28, 0.73], roofFront: 0.12, roofRear: [0.12, 0.94], haunch: null, deck: [0.02, 0.68], tail: 0.62, rearGlass: 0.7 },
  roadster: { nose: [0.36, 0.44], fender: 0.6, cowl: [0.33, 0.64], roofFront: 0.1, roofRear: [0.5, 0.76], haunch: 0.68, deck: [0.07, 0.66], tail: 0.62, rearGlass: 0.4 },
};

/** Where the windscreen begins, as a share of the car's length. */
export const cowlShare = (c: Parameters<typeof bodyTypeOf>[0]): number => (traitsOf(c.record).cowl ?? PROFILES[bodyTypeOf(c)].cowl)[0];

/** Monotone cubic through the points (Fritsch-Carlson): smooth curves with no overshoot or flat steps. */
export function monotoneCurve(points: [number, number][]) {
  const p = [...points].sort((a, b) => a[0] - b[0]).filter((q, i, all) => i === 0 || q[0] - all[i - 1][0] > 0.02);
  const n = p.length;
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x: number) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let k = 0;
    while (x > p[k + 1][0]) k++;
    const h = p[k + 1][0] - p[k][0];
    const t = (x - p[k][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[k][1] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * p[k + 1][1] + (t3 - t2) * h * m[k + 1];
  };
}

const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

/** The body type and its outline with the car's own traits filled in. */
export const bodyShape = (c: Parameters<typeof bodyTypeOf>[0]) => ({ type: bodyTypeOf(c), traits: { ...PROFILES[bodyTypeOf(c)], ...traitsOf(c.record) } });

/** Body envelope stations and the key points that glass, doors and aero are placed from. */
export function bodyProfile(c: FleetContext): { type: BodyType; stations: BodyStation[]; layout: BodyLayout } {
  const { W, H, gc, zF, zR, nose, tail, tF, tR, tyreF, tyreR } = c;
  const type = bodyTypeOf(c);
  const look = traitsOf(c.record);
  const f: Profile = { ...PROFILES[type], ...look };
  const [wingF, wingR] = look.wings ?? [0, 0];
  const [planNose, planWaist, planTail] = look.plan ?? [0.42, 0.965, 0.43];
  const [cornerF, cornerR] = look.corner ?? [0.2, 0.2];
  const L = tail - nose;
  const h = (share: number) => gc + (H - gc) * share;
  const cowlZ = nose + L * f.cowl[0];
  const roofStart = cowlZ + L * f.roofFront;
  const roofEnd = Math.max(roofStart + 0.3, tail - L * f.roofRear[0]);
  const deckZ = Math.max(roofEnd + 0.12, tail - Math.max(0.06, L * f.deck[0]));
  const over = (y: number, r: number, gap: number) => Math.max(y, r * 2 + gap); // bodywork must clear the tyre
  const topAt = monotoneCurve([
    [nose, h(f.nose[0])],
    [nose + 0.12, h(f.nose[1])],
    [zF, over(h(f.fender), tyreF.r, 0.09 - wingF)],
    [cowlZ, h(f.cowl[1])],
    [roofStart, type === 'roadster' ? h(0.8) : H * 0.985],
    [(roofStart + roofEnd) / 2, type === 'roadster' ? h(0.8) : H],
    [roofEnd, h(f.roofRear[1])],
    ...(f.haunch !== null && zR > roofEnd + 0.3 && zR < deckZ - 0.1 ? [[zR, over(h(f.haunch), tyreR.r, 0.09 - wingR)] as [number, number]] : []),
    [deckZ, h(f.deck[1])],
    [tail, h(f.tail)],
  ]);
  const flareF = Math.max(W * 0.46, tF / 2 + tyreF.w / 2 + 0.008);
  const flareR = Math.max(W * 0.48, tR / 2 + tyreR.w / 2 + 0.01);
  const halfAt = monotoneCurve([[nose, W * planNose], [zF, flareF], [(zF + zR) / 2, Math.min(flareF, flareR) * planWaist], [zR, flareR], [tail, W * planTail]]);

  const archF = tyreF.r + 0.024;
  const archR = tyreR.r + 0.024;
  const archAt = (z: number) => {
    const a = Math.abs(z - zF);
    if (a < archF) return tyreF.r + Math.sqrt(archF * archF - a * a);
    const b = Math.abs(z - zR);
    return b < archR ? tyreR.r + Math.sqrt(archR * archR - b * b) : undefined;
  };

  // Even stations, plus extra ones where the nose and tail round off.
  /** 1 over the wheel, fading out just beyond the arch. */
  const wing = (dz: number, r: number) => 1 - smooth((Math.abs(dz) - r * 0.7) / (r * 0.95));
  const zs: number[] = [];
  for (let i = 0; i <= 96; i++) zs.push(nose + (L * i) / 96);
  for (const d of [0.006, 0.016, 0.03, 0.075]) zs.push(nose + d, tail - d);
  zs.sort((a, b) => a - b);
  const rearGlassEnd = roofEnd + (deckZ - roofEnd) * f.rearGlass;
  const stations: BodyStation[] = zs.map((z) => {
    const front = z < (nose + tail) / 2;
    const corner = front ? cornerF : cornerR;
    const e = Math.min(1, Math.min(z - nose, tail - z) / (0.3 + Math.max(0, corner - 0.2) * 1.4));
    const round = Math.sqrt(Math.max(0, 1 - (1 - e) * (1 - e)));
    const y1 = topAt(z);
    const y0 = gc + 0.04;
    const mid = y0 + (y1 - y0) * 0.45;
    const top = mid + (y1 - mid) * (0.66 + 0.34 * round);
    const arch = archAt(z);
    const nearF = Math.abs(z - zF) < archF;
    const nearR = Math.abs(z - zR) < archR;
    const cabin = smooth((z - cowlZ) / 0.4) * (1 - smooth((z - rearGlassEnd + 0.3) / 0.45));
    const overF = wing(z - zF, tyreF.r);
    const overR = type === 'suv' || type === 'saloon' ? 0 : wing(z - zR, tyreR.r) * (z < rearGlassEnd - 0.1 ? 0.35 : 1);
    // Wings run out toward the lamps in front and stay clear of the windscreen and roof
    const swell = (dz: number, r: number) => 1 - smooth((Math.abs(dz) - r * 0.5) / (r * 2));
    const crest = wingF * swell(z - zF, tyreF.r) * (1 - smooth((z - cowlZ + 0.3) / 0.32)) + wingR * swell(z - zR, tyreR.r) * smooth((z - roofEnd + 0.05) / 0.4);
    const share = BODY_SHOULDER + (0.8 - BODY_SHOULDER) * Math.max(overF, overR);
    const edge = look.edge ?? BODY_P_UPPER;
    return {
      z,
      halfWidth: halfAt(z) * (1 - corner + corner * round),
      top,
      bottom: mid - (mid - y0) * (0.72 + 0.28 * round),
      archCutout: arch !== undefined ? Math.min(top + crest - 0.05, arch) : undefined,
      archZ: nearF ? zF : nearR ? zR : undefined,
      archR: nearF ? archF : nearR ? archR : undefined,
      archCenterY: nearF ? tyreF.r : nearR ? tyreR.r : undefined,
      tumble: 0.2 + ((look.tumble ?? 0.4) - 0.2) * cabin,
      power: edge + Math.max(0, 4 - edge) * Math.max(overF, overR),
      crest,
      shoulder: Math.min(0.94, (share * (top + crest - y0) ) / Math.max(0.05, top - y0)),
    };
  });
  const layout: BodyLayout = { cowlZ, roofStart, roofEnd, rearGlassEnd, beltY: h(Math.max(0.64, f.cowl[1] - 0.02)), fourDoors: type === 'saloon' || type === 'suv' };
  return { type, stations, layout };
}

/** Body envelope, grille, lamps, mirrors and trim. */
export function addBody(c: FleetContext): { type: BodyType; stations: BodyStation[]; layout: BodyLayout } {
  const { push, id, gc, nose, tail, zF, zR, tyreF, tyreR } = c;
  const body = bodyProfile(c);
  const { stations, layout: b } = body;
  const surf = createBodySurface(stations);
  const sys: Vec3 = [0, 1.8, 0];
  push({ id: id('15', '10', 'C', 'Body envelope'), name: 'Body envelope (illustrative, from published dimensions)', system: '15', assembly: 'Body', side: 'C', shape: { kind: 'body', stations }, pos: [0, 0, 0], sys, part: [0, 0.4, 0] });

  addFace(c, body, sys);

  const arc = (z0: number, r: number, sx: number): Vec3[] => {
    const pts: Vec3[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (0.06 + (0.88 * i) / 16);
      const z = z0 + Math.cos(a) * (r + 0.03);
      const y = r + Math.sin(a) * (r + 0.03);
      pts.push([sx * (surf.sideX(surf.at(z), y) + 0.002), y, z]);
    }
    return pts;
  };
  for (const [sx, side, label] of [[-1, 'L', 'left'], [1, 'R', 'right']] as [number, Side, string][]) {
    const mz = b.cowlZ + 0.3;
    const sM = surf.at(mz);
    // Clamp sample height below the sloping cowl/windscreen and anchor on the outer door shoulder
    const doorY = Math.min(b.beltY, Math.max(sM.bottom + 0.2, sM.top - 0.05));
    const doorX = Math.max(surf.sideX(sM, doorY), sM.halfWidth * 0.86);
    const mirrorX = sx * (doorX + 0.085);
    const mirrorY = doorY + 0.055;
    // Aerodynamic mirror housing + reflective mirror glass lens + sculpted mounting stalk
    push({ id: id('15', '64', side, `Exterior mirror ${label}`), name: `Exterior mirror (${label})`, system: '15', assembly: 'Mirrors', side, shape: { kind: 'block', w: 0.16, h: 0.08, d: 0.072, r: 0.032 }, pos: [mirrorX, mirrorY, mz], sys, part: [sx * 0.45, 0.1, 0] });
    push({ id: id('15', '64', side, `Mirror glass ${label}`), name: `Exterior mirror glass (${label})`, system: '15', assembly: 'Mirrors', side, finish: 'metal', shape: { kind: 'block', w: 0.132, h: 0.056, d: 0.012, r: 0.022 }, pos: [mirrorX, mirrorY, mz + 0.033], sys, part: [sx * 0.45, 0.1, 0.05] });
    push({ id: id('15', '65', side, `Mirror stalk ${label}`), name: `Mirror mounting stalk (${label})`, system: '15', assembly: 'Mirrors', side, finish: 'trim', shape: { kind: 'tube', pts: [[sx * (doorX - 0.015), doorY - 0.025, mz - 0.02], [sx * (doorX + 0.045), doorY + 0.025, mz - 0.005], [mirrorX - sx * 0.03, mirrorY - 0.015, mz]], r: 0.012 }, pos: [0, 0, 0], sys, part: [sx * 0.45, 0.1, 0] });
    // Flush sculpted door handles (satin brightwork on luxury upright-grille cars, dark trim on sports cars)
    const handleFinish = traitsOf(c.record).grille === 'upright' ? 'metal' : 'trim';
    const hzF = Math.min(doorLimit(c) - 0.22, b.cowlZ + (b.fourDoors ? 0.88 : 1.02));
    const hy = b.beltY - 0.13;
    push({ id: id('15', '70', side, `Door handle ${label}`), name: `Flush door handle (${label})`, system: '15', assembly: 'Trim', side, finish: handleFinish, shape: { kind: 'block', w: 0.016, h: 0.026, d: 0.14, r: 0.01 }, pos: [sx * (surf.sideX(surf.at(hzF), hy) + 0.008), hy, hzF], sys, part: [sx * 0.45, 0.05, 0] });
    if (b.fourDoors) {
      const hzR = Math.min(doorLimit(c) - 0.16, hzF + 0.92);
      push({ id: id('15', '71', sx < 0 ? 'RL' : 'RR', `Rear door handle ${label}`), name: `Rear door handle (${label})`, system: '15', assembly: 'Trim', side: sx < 0 ? 'RL' : 'RR', finish: handleFinish, shape: { kind: 'block', w: 0.016, h: 0.026, d: 0.14, r: 0.01 }, pos: [sx * (surf.sideX(surf.at(hzR), hy) + 0.008), hy, hzR], sys, part: [sx * 0.45, 0.05, 0.15] });
    }
    push({ id: id('15', '66', side, `Side skirt ${label}`), name: `Side skirt (${label})`, system: '15', assembly: 'Trim', side, finish: 'trim', shape: { kind: 'panel', pts: surf.sidePatch(zF + tyreF.r + 0.07, zR - tyreR.r - 0.07, sx, () => gc + 0.045, () => gc + 0.12, 0.005) }, pos: [0, 0, 0], sys, part: [sx * 0.4, -0.05, 0] });
    push({ id: id('15', '68', sx < 0 ? 'FL' : 'FR', 'Front arch trim'), name: `Front wheel-arch trim (${label})`, system: '15', assembly: 'Trim', side: sx < 0 ? 'FL' : 'FR', finish: 'trim', shape: { kind: 'tube', pts: arc(zF, tyreF.r, sx), r: 0.017 }, pos: [0, 0, 0], sys, part: [sx * 0.4, 0, 0] });
    push({ id: id('15', '69', sx < 0 ? 'RL' : 'RR', 'Rear arch trim'), name: `Rear wheel-arch trim (${label})`, system: '15', assembly: 'Trim', side: sx < 0 ? 'RL' : 'RR', finish: 'trim', shape: { kind: 'tube', pts: arc(zR, tyreR.r, sx), r: 0.017 }, pos: [0, 0, 0], sys, part: [sx * 0.4, 0, 0] });
  }
  // Subtle flush fuel filler / charge port cap door on the right rear quarter matching the internal filler neck
  const capZ = Math.min(tail - 0.32, zR + tyreR.r * 0.42);
  const capY = Math.min(b.beltY - 0.08, surf.at(capZ).top - 0.09);
  const capX = surf.sideX(surf.at(capZ), capY) - 0.002;
  if (capX > 0.4 && capY > gc + 0.35) {
    const capName = c.electric ? 'Charging port flap' : 'Fuel filler flap';
    push({ id: id('15', '73', 'R', capName), name: capName, system: '15', assembly: 'Trim', side: 'R', finish: 'trim', shape: { kind: 'disc', r: 0.056, t: 0.012 }, pos: [capX, capY, capZ], sys, part: [0.45, 0.05, 0.2] });
  }
  return body;
}
