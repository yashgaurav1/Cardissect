import { add, scale, type Side, type Vec3 } from './fleetTypes';
import type { FleetContext } from './fleetContext';

export interface EngineDetailSpec {
  ccW: number;
  ccH: number;
  opposed: boolean;
  cylZ: (k: number) => number;
  intakeX: number;
  intakeY: number;
  turbos: number;
  frontZ: number;
}

const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/**
 * Adds fine mechanical richness visible inside Body off, Systems, Parts, and Moving:
 * intake runners/velocity stacks, fuel rails, oil filler cap, serpentine accessory belt,
 * turbo charge pipes, wastegate actuators, and EV cooling busbars.
 * All tubes are anchored at their true component midpoint so separation and camera focus stay exact.
 */
export function addEngineDetails(c: FleetContext, spec: EngineDetailSpec) {
  const { banks, bore, deckD, crankY, zE, engLen, gearSide, engineSys, push, id, arch } = c;
  const { ccW, ccH, opposed, cylZ, intakeX, intakeY, turbos, frontZ } = spec;

  banks.forEach((b, bi) => {
    const dir: Vec3 = [Math.sin(b.a), Math.cos(b.a), 0];
    const perp: Vec3 = [Math.cos(b.a), -Math.sin(b.a), 0];
    const inSide: Vec3 = b.a >= 0 ? scale(perp, -1) : perp;
    const bankName = banks.length === 1 ? '' : banks.length === 2 ? (b.a < 0 ? ' (left bank)' : ' (right bank)') : ` (bank ${bi + 1})`;
    const bankSide: Side = banks.length === 1 ? 'C' : b.a < 0 ? 'L' : 'R';
    const zOff = opposed ? (bi - 0.5) * (engLen / Math.max(2, b.cyl)) * 0.25 : (bi % 2) * 0.022;
    const at = (dist: number, lateral = 0, z = zE + zOff): Vec3 => [
      dir[0] * dist + inSide[0] * lateral,
      crankY + dir[1] * dist + inSide[1] * lateral,
      z,
    ];

    for (let k = 0; k < b.cyl; k++) {
      const z = zE + zOff + cylZ(k);
      const port = at(deckD + 0.075, bore * 0.55, z);
      const plenumEntry: Vec3 = [intakeX, intakeY - bore * 0.3, zE + cylZ(k) * 0.88];
      const midPt: Vec3 = [(port[0] + plenumEntry[0]) * 0.5, Math.max(port[1], plenumEntry[1]) + 0.035, (port[2] + plenumEntry[2]) * 0.5];
      push({
        id: id('20', '91', bankSide, `Intake runner ${bi + 1}-${k + 1}`),
        name: `Intake runner${bankName}`,
        system: '20',
        assembly: 'Induction',
        side: bankSide,
        shape: { kind: 'tube', pts: [sub3(port, midPt), [0, 0, 0], sub3(plenumEntry, midPt)], r: Math.max(0.015, bore * 0.22) },
        pos: midPt,
        sys: engineSys,
        part: add(scale(dir, 0.55), [0, 0.35, 0]),
      });
    }

    const r0 = at(deckD + 0.115, bore * 0.62, zE + zOff - engLen * 0.38);
    const r1 = at(deckD + 0.115, bore * 0.62, zE + zOff + engLen * 0.38);
    const rMid: Vec3 = [(r0[0] + r1[0]) * 0.5, (r0[1] + r1[1]) * 0.5, (r0[2] + r1[2]) * 0.5];
    push({
      id: id('70', '42', bankSide, `Fuel rail${bankName}`),
      name: `Fuel rail${bankName}`,
      system: '70',
      assembly: 'Lines',
      side: bankSide,
      shape: { kind: 'tube', pts: [sub3(r0, rMid), sub3(r1, rMid)], r: 0.011 },
      pos: rMid,
      sys: engineSys,
      part: add(scale(dir, 0.65), [0, 0.22, 0]),
    });

    if (bi === 0) {
      const capPos = at(deckD + 0.15, 0, zE - gearSide * engLen * 0.26);
      push({
        id: id('20', '49', bankSide, 'Oil filler cap'),
        name: 'Oil filler cap',
        system: '20',
        assembly: 'Cylinder heads',
        side: bankSide,
        shape: { kind: 'shaft', r: 0.026, len: 0.032 },
        rot: [0, 0, -b.a],
        pos: capPos,
        sys: engineSys,
        part: scale(dir, 0.92),
      });
    }
  });

  const altPos: Vec3 = [ccW / 2 + 0.03, crankY + ccH / 2 + 0.02, frontZ];
  const wpPos: Vec3 = [0, crankY + 0.1, frontZ];
  const crkPos: Vec3 = [0, crankY, frontZ];
  const beltAnchor: Vec3 = [ccW * 0.18, crankY + ccH * 0.25, frontZ];
  const beltPts: Vec3[] = [
    [crkPos[0] - 0.04, crkPos[1] - 0.025, frontZ],
    [wpPos[0] - 0.045, wpPos[1] + 0.035, frontZ],
    [altPos[0] + 0.045, altPos[1] + 0.035, frontZ],
    [altPos[0] + 0.045, altPos[1] - 0.035, frontZ],
    [crkPos[0] + 0.04, crkPos[1] - 0.035, frontZ],
    [crkPos[0] - 0.04, crkPos[1] - 0.025, frontZ],
  ];
  push({
    id: id('20', '68', 'C', 'Serpentine belt'),
    name: 'Serpentine accessory belt',
    system: '20',
    assembly: 'Ancillaries',
    side: 'C',
    shape: { kind: 'tube', pts: beltPts.map((p) => sub3(p, beltAnchor)), r: 0.0085 },
    pos: beltAnchor,
    sys: engineSys,
    part: [0, 0.05, -gearSide * 0.55],
  });

  for (let t = 0; t < turbos; t++) {
    const sx = turbos === 1 ? 0 : t % 2 === 0 ? -1 : 1;
    const zt = zE + gearSide * (engLen / 2 - 0.05 - Math.floor(t / 2) * 0.24);
    const tx = sx * (ccW / 2 + 0.2);
    const side: Side = turbos === 1 ? 'C' : sx < 0 ? 'L' : 'R';
    const p0: Vec3 = [tx, crankY + 0.09, zt];
    const p1: Vec3 = [tx * 0.85, (crankY + intakeY) * 0.55, zt - gearSide * 0.08];
    const p2: Vec3 = [intakeX + sx * 0.06, intakeY, zE + (arch === 'I6' ? 0 : gearSide * engLen * 0.28)];
    push({
      id: id('20', '96', side, `Charge pipe ${t + 1}`),
      name: `Intercooler charge pipe (${t + 1})`,
      system: '20',
      assembly: 'Induction',
      side,
      shape: { kind: 'tube', pts: [sub3(p0, p1), [0, 0, 0], sub3(p2, p1)], r: 0.026 },
      pos: p1,
      sys: engineSys,
      part: [sx * 0.48, 0.3, 0],
    });
    push({
      id: id('20', '97', side, `Wastegate actuator ${t + 1}`),
      name: `Turbocharger wastegate actuator (${t + 1})`,
      system: '20',
      assembly: 'Induction',
      side,
      shape: { kind: 'capsule', r: 0.024, len: 0.06 },
      rot: [Math.PI / 2, 0, 0],
      pos: [tx + sx * 0.08, crankY + 0.08, zt],
      sys: engineSys,
      part: [sx * 0.65, 0.22, 0],
    });
  }
}

/** High-voltage cooling manifold busbars across the floor battery pack on pure EVs. */
export function addEvPackDetails(c: FleetContext, packW: number, packD: number, packY: number) {
  const { push, id } = c;
  const batSys: Vec3 = [1.9, 0.2, 0];
  for (const sx of [-1, 1]) {
    const side: Side = sx < 0 ? 'L' : 'R';
    const anchor: Vec3 = [sx * (packW * 0.24), packY + 0.09, 0];
    push({
      id: id('25', '18', side, `Battery busbar ${sx < 0 ? 'left' : 'right'}`),
      name: `Battery cooling busbar (${sx < 0 ? 'left' : 'right'})`,
      system: '25',
      assembly: 'Battery pack',
      side,
      shape: { kind: 'tube', pts: [[0, 0, -packD * 0.44], [0, 0, packD * 0.44]], r: 0.012 },
      pos: anchor,
      sys: batSys,
      part: [sx * 0.18, 0.44, 0],
    });
  }
}
