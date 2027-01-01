import { add, deg, fig, scale, type Side, type Vec3 } from './fleetTypes';
import type { FleetContext } from './fleetContext';
import { crankThrows, rodAngle, wristDistance, yawEuler } from './engineMotion';
import { addEngineDetails, addEvPackDetails } from './fleetEngineDetails';

/** Engine (by architecture), electric drive, transmission, axles and exhaust. */
export function addPowertrain(c: FleetContext) {
  const { defaults, W, WB, tF, tR, gc, zF, zR, tail, tyreF, tyreR, layout, engine, ev, electric, hybrid, awd, enginePos, push, id, arch, nCyl, bore, stroke, bankAngle, banks, pitch, engLen, endGap, rodLen, deckD, crankY, gearSide, zE, tr, speeds, gLen, zG, engineSys, tailward, isTransverseEngine, isRearTransaxle, override } = c;
  // ---------------------------------------------------------------- 20 engine
  if (engine) {
    const ccW = Math.max(0.3, stroke * 2 + 0.16);
    const ccH = stroke * 2 + 0.12;
    const trans = false; // built lengthwise; transverse engines are turned as a whole below
    const throws = crankThrows(Math.max(...banks.map((b) => b.cyl)), c.record);
    const opposed = arch === 'Flat-6'; // a boxer gives each piston its own throw; other engines share pins across the V
    const cylZ = (k: number) => -engLen / 2 + endGap + pitch * (k + 0.5);
    const pinOf = (k: number, bi: number) => throws[k] + (opposed && bi === 1 ? Math.PI : 0);
    push({ id: id('20', '10', 'C', 'Crankcase'), name: 'Crankcase', system: '20', assembly: 'Block', side: 'C', shape: { kind: 'block', w: trans ? engLen : ccW, h: ccH, d: trans ? ccW : engLen, r: 0.04 }, pos: [0, crankY, zE], sys: engineSys, part: [0, -0.32, 0] });
    push({ id: id('20', '12', 'C', 'Oil sump'), name: 'Oil sump', system: '20', assembly: 'Block', side: 'C', shape: { kind: 'block', w: (trans ? engLen : ccW) * 0.82, h: 0.08, d: (trans ? ccW : engLen) * 0.8, r: 0.02 }, pos: [0, crankY - ccH / 2 - 0.045, zE], sys: engineSys, part: [0, -0.6, 0] });
    push({ id: id('20', '20', 'C', 'Crankshaft'), name: 'Crankshaft', system: '20', assembly: 'Crank train', side: 'C', shape: { kind: 'crank', len: engLen + 0.08, throwR: stroke / 2, pitch: opposed ? pitch / 2 : pitch, pins: banks.flatMap((_, bi) => (bi === 0 || opposed ? throws.map((_t, k) => ({ z: cylZ(k) + (opposed ? (bi - 0.5) * pitch * 0.5 : (banks.length > 1 ? 0.011 : 0)), angle: pinOf(k, bi) })) : [])) }, pos: [0, crankY, zE], sys: engineSys, part: [0, -0.15, 0], motion: { role: 'crank' } });
    const flyZ = trans ? zE : zE + gearSide * (engLen / 2 + 0.03);
    const flyX = trans ? engLen / 2 + 0.03 : 0;
    push({ id: id('20', '22', 'C', 'Flywheel'), name: 'Flywheel', system: '20', assembly: 'Crank train', side: 'C', shape: { kind: 'clutch', r: 0.15, t: 0.03 }, rot: trans ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], pos: [flyX, crankY, flyZ], sys: engineSys, part: [trans ? 0.35 : 0, -0.1, trans ? 0 : gearSide * 0.35], motion: { role: 'crank' } });
    push({ id: id('20', '60', 'C', 'Timing cover'), name: 'Timing cover', system: '20', assembly: 'Block', side: 'C', shape: { kind: 'block', w: trans ? 0.045 : ccW * 0.9, h: ccH * 0.9 + 0.1, d: trans ? ccW * 0.9 : 0.045, r: 0.03 }, pos: [trans ? -engLen / 2 - 0.03 : 0, crankY + 0.05, trans ? zE : zE - gearSide * (engLen / 2 + 0.03)], sys: engineSys, part: [trans ? -0.4 : 0, 0, trans ? 0 : -gearSide * 0.4] });

    let cylIndex = 0;
    banks.forEach((b, bi) => {
      const dir: Vec3 = [Math.sin(b.a), Math.cos(b.a), 0];
      const perp: Vec3 = [Math.cos(b.a), -Math.sin(b.a), 0];
      const out: Vec3 = b.a >= 0 ? perp : scale(perp, -1);
      const bankName = banks.length === 1 ? '' : banks.length === 2 ? (b.a < 0 ? ' (left bank)' : ' (right bank)') : ` (bank ${bi + 1})`;
      const bankSide: Side = banks.length === 1 ? 'C' : b.a < 0 ? 'L' : 'R';
      const zOff = opposed ? (bi - 0.5) * pitch * 0.5 : (bi % 2) * 0.022;
      const at = (dist: number, lateral = 0, z = zE + zOff): Vec3 => [dir[0] * dist + out[0] * lateral, crankY + dir[1] * dist + out[1] * lateral, z];
      const rot: Vec3 = [0, 0, -b.a];
      const r0 = stroke / 2 + 0.03;
      const sub = String(30 + bi).padStart(2, '0');

      push({ id: id('20', sub, bankSide, `Cylinder bank${bankName}`), name: `Cylinder bank${bankName}`, system: '20', assembly: 'Block', side: bankSide, shape: { kind: 'block', w: bore * 1.4, h: deckD - r0, d: engLen - 0.06, r: 0.025 }, rot, pos: at((r0 + deckD) / 2), sys: engineSys, part: scale(dir, 0.12) });
      push({ id: id('20', '40', bankSide, `Cylinder head${bankName}`), name: `Cylinder head${bankName}`, system: '20', assembly: 'Cylinder heads', side: bankSide, shape: { kind: 'block', w: bore * 1.6, h: 0.1, d: engLen - 0.04, r: 0.025 }, rot, pos: at(deckD + 0.05), sys: engineSys, part: scale(dir, 0.45) });
      push({ id: id('20', '45', bankSide, `Cam cover${bankName}`), name: `Cam cover${bankName}`, system: '20', assembly: 'Cylinder heads', side: bankSide, shape: { kind: 'block', w: bore * 1.5, h: 0.035, d: engLen - 0.07, r: 0.015 }, rot, pos: at(deckD + 0.12), sys: engineSys, part: scale(dir, 0.8) });
      for (const [k, lat] of [[1, -bore * 0.32], [2, bore * 0.32]] as const) {
        const camName = `${k === 1 ? 'Intake' : 'Exhaust'} camshaft${bankName}`;
        push({ id: id('20', `4${k + 5}`, bankSide, camName), name: camName, system: '20', assembly: 'Valvetrain', side: bankSide, shape: { kind: 'cam', r: 0.015, len: engLen - 0.05, lobes: throws.flatMap((_t, i) => [-1, 1].map((q) => ({ z: cylZ(i) + q * bore * 0.22, angle: -(pinOf(i, bi) - b.a) / 2 + k * 0.9 }))) }, pos: at(deckD + 0.075, lat), sys: engineSys, part: add(scale(dir, 0.62), scale(out, lat * 2.2)), motion: { role: 'cam' } });
      }
      const exPts: Vec3[] = [];
      for (let c = 0; c < b.cyl; c++) {
        const z = zE + zOff - engLen / 2 + endGap + pitch * (c + 0.5);
        const n = cylIndex + 1;
        const phase = pinOf(c, bi) - b.a;
        cylIndex++;
        const pd = wristDistance(phase, stroke / 2, rodLen); // wrist pin at rest, on its crank pin
        push({ id: id('20', '50', bankSide, `Piston ${n}`), name: `Piston, cylinder ${n}`, system: '20', assembly: 'Pistons and rods', side: bankSide, shape: { kind: 'piston', r: bore / 2, h: bore * 0.62 }, rot, pos: at(pd, 0, z), sys: engineSys, part: scale(dir, 0.3), motion: { role: 'piston', dir, phase, throw: stroke / 2, rodLen, bank: b.a } });
        push({ id: id('20', '52', bankSide, `Connecting rod ${n}`), name: `Connecting rod, cylinder ${n}`, system: '20', assembly: 'Pistons and rods', side: bankSide, shape: { kind: 'rod', len: rodLen, big: stroke * 0.36, small: bore * 0.13, t: 0.022 }, rot: [0, 0, rodAngle(0, phase, b.a, stroke / 2, rodLen)], pos: at(pd, 0, z), sys: engineSys, part: scale(dir, 0.18), motion: { role: 'rod', dir, phase, throw: stroke / 2, rodLen, bank: b.a } });
        push({ id: id('20', '70', bankSide, `Ignition coil ${n}`), name: `Ignition coil, cylinder ${n}`, system: '20', assembly: 'Ignition', side: bankSide, shape: { kind: 'capsule', r: 0.014, len: 0.09 }, rot, pos: at(deckD + 0.17, 0, z), sys: engineSys, part: scale(dir, 1.0) });
        exPts.push(at(deckD * 0.72, bore * 0.95, z));
      }
      const endZ = zE + gearSide * (engLen / 2 + 0.05);
      const last = exPts[gearSide > 0 ? exPts.length - 1 : 0];
      const ordered = gearSide > 0 ? exPts : [...exPts].reverse();
      const manifold = [...ordered, [last[0] + out[0] * 0.05, crankY - 0.12, endZ] as Vec3];
      push({ id: id('20', '80', bankSide, `Exhaust manifold${bankName}`), name: `Exhaust manifold${bankName}`, system: '20', assembly: 'Exhaust manifolds', side: bankSide, shape: { kind: 'tube', pts: manifold.map((p) => [p[0], p[1] - crankY, p[2] - zE] as Vec3), r: 0.026 }, pos: [0, crankY, zE], sys: engineSys, part: add(scale(out, 0.35), [0, -0.1, 0]) });
    });

    // Intake and ancillaries
    const flat = Math.abs(bankAngle) > deg(150);
    const intakeY = flat ? crankY + ccH / 2 + 0.16 : arch === 'I6' ? crankY + deckD * 0.75 : crankY + deckD * 0.98;
    const intakeX = arch === 'I6' ? -bore * 1.6 : 0;
    push({ id: id('20', '90', 'C', 'Intake plenum'), name: 'Intake plenum', system: '20', assembly: 'Induction', side: 'C', shape: { kind: 'capsule', r: bore * 0.85, len: engLen * 0.82 }, rot: [Math.PI / 2, 0, 0], pos: [intakeX, intakeY, zE], sys: engineSys, part: [0, 0.9, 0] });
    const aspiration = String(engine.aspiration ?? '');
    const turbos = /quad/i.test(aspiration) ? 4 : /twin|bi/i.test(aspiration) ? 2 : /turbo/i.test(aspiration) ? 1 : 0;
    for (let t = 0; t < turbos; t++) {
      const sx = turbos === 1 ? 0 : t % 2 === 0 ? -1 : 1;
      const zt = zE + gearSide * (engLen / 2 - 0.05 - Math.floor(t / 2) * 0.24);
      push({ id: id('20', '95', turbos === 1 ? 'C' : sx < 0 ? 'L' : 'R', `Turbocharger ${t + 1}`), name: `Turbocharger ${t + 1}`, system: '20', assembly: 'Induction', side: turbos === 1 ? 'C' : sx < 0 ? 'L' : 'R', shape: { kind: 'clutch', r: 0.085, t: 0.07 }, rot: [0, 0, Math.PI / 2], pos: [sx * (ccW / 2 + 0.2), crankY + 0.02, zt], sys: engineSys, part: [sx * 0.55, 0.1, 0] });
    }
    const frontZ = zE - gearSide * (engLen / 2 + 0.09);
    push({ id: id('20', '62', 'R', 'Alternator'), name: 'Alternator', system: '20', assembly: 'Ancillaries', side: 'R', shape: { kind: 'shaft', r: 0.065, len: 0.14 }, rot: [Math.PI / 2, 0, 0], pos: [ccW / 2 + 0.03, crankY + ccH / 2 + 0.02, frontZ], sys: engineSys, part: [0.35, 0.1, -gearSide * 0.4] });
    push({ id: id('20', '64', 'C', 'Water pump'), name: 'Water pump', system: '20', assembly: 'Ancillaries', side: 'C', shape: { kind: 'shaft', r: 0.055, len: 0.08 }, rot: [Math.PI / 2, 0, 0], pos: [0, crankY + 0.1, frontZ], sys: engineSys, part: [0, 0.2, -gearSide * 0.6] });
    push({ id: id('20', '66', 'L', 'Starter motor'), name: 'Starter motor', system: '20', assembly: 'Ancillaries', side: 'L', shape: { kind: 'shaft', r: 0.045, len: 0.2 }, rot: [Math.PI / 2, 0, 0], pos: [-ccW / 2 - 0.02, crankY - 0.08, flyZ - gearSide * 0.12], sys: engineSys, part: [-0.45, -0.1, 0] });
    for (const sx of [-1, 1]) {
      push({ id: id('20', '98', sx < 0 ? 'L' : 'R', 'Engine mount'), name: `Engine mount (${sx < 0 ? 'left' : 'right'})`, system: '20', assembly: 'Mounts', side: sx < 0 ? 'L' : 'R', shape: { kind: 'block', w: 0.08, h: 0.07, d: 0.1, r: 0.015 }, pos: [sx * (ccW / 2 + 0.05), crankY - 0.06, zE], sys: engineSys, part: [sx * 0.5, -0.3, 0] });
    }
    addEngineDetails(c, { ccW, ccH, opposed, cylZ, intakeX, intakeY, turbos, frontZ });
  }

  // A transverse engine is the same engine turned a quarter turn about the vertical through its centre.
  if (engine && isTransverseEngine) {
    const yaw = Math.PI / 2;
    const turn = ([x, y, z]: Vec3): Vec3 => [z, y, -x];
    for (const p of c.parts) {
      if (p.system !== '20') continue;
      const t = turn([p.pos[0], p.pos[1], p.pos[2] - zE]);
      p.pos = [t[0], t[1], t[2] + zE];
      if (!Number.isNaN(p.part[0])) p.part = turn(p.part);
      p.rot = yawEuler(p.rot ?? [0, 0, 0], yaw);
      if (p.motion) p.motion = { ...p.motion, dir: p.motion.dir && turn(p.motion.dir), yaw };
    }
  }

  // ---------------------------------------------------------------- 25 electric drive
  const motorSys: Vec3 = [0, 0.75, 0];
  if (electric) {
    const kwh = fig(ev.batteryGrossKWH) ?? fig(ev.batteryNetKWH);
    if (kwh === null) defaults.push('Battery capacity');
    const packW = Math.min(tF, tR) * 0.92;
    const packD = WB * 0.72;
    const packY = gc + 0.09;
    const batSys: Vec3 = [1.9, 0.2, 0];
    push({ id: id('25', '10', 'C', 'Battery tray'), name: 'Battery pack tray', system: '25', assembly: 'Battery pack', side: 'C', shape: { kind: 'block', w: packW, h: 0.05, d: packD, r: 0.03 }, pos: [0, packY - 0.05, 0], sys: batSys, part: [0, -0.25, 0] });
    const rows = 2;
    const cols = Math.max(4, Math.min(8, Math.round((kwh ?? 90) / 14)));
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const n = r * cols + c + 1;
        push({ id: id('25', '12', r === 0 ? 'L' : 'R', `Battery module ${n}`), name: `Battery module ${n}`, system: '25', assembly: 'Battery pack', side: r === 0 ? 'L' : 'R', shape: { kind: 'block', w: packW / 2 - 0.04, h: 0.1, d: packD / cols - 0.03, r: 0.01 }, pos: [(r - 0.5) * (packW / 2), packY + 0.03, -packD / 2 + (c + 0.5) * (packD / cols)], sys: batSys, part: [(r - 0.5) * 0.25, 0.28, (c - (cols - 1) / 2) * 0.05] });
      }
    push({ id: id('25', '14', 'C', 'Battery lid'), name: 'Battery pack lid', system: '25', assembly: 'Battery pack', side: 'C', shape: { kind: 'block', w: packW, h: 0.02, d: packD, r: 0.02 }, pos: [0, packY + 0.095, 0], sys: batSys, part: [0, 0.62, 0] });
    push({ id: id('25', '16', 'C', 'Battery management unit'), name: 'Battery management unit', system: '25', assembly: 'Battery pack', side: 'C', shape: { kind: 'block', w: 0.22, h: 0.05, d: 0.16, r: 0.01 }, pos: [0, packY + 0.06, packD / 2 + 0.1], sys: batSys, part: [0, 0.4, 0.3] });
    addEvPackDetails(c, packW, packD, packY);
    const motorCount = fig(ev.motorCount) ?? (layout.startsWith('Quad') ? 4 : awd ? 2 : 1);
    const axles: { z: number; side: 'F' | 'R'; t: number; n: number }[] = [];
    const rearN = motorCount >= 4 ? 2 : motorCount === 3 ? 2 : 1;
    const frontN = motorCount >= 4 ? 2 : motorCount >= 2 ? 1 : 0;
    if (frontN) axles.push({ z: zF, side: 'F', t: tF, n: frontN });
    axles.push({ z: zR, side: 'R', t: tR, n: rearN });
    for (const ax of axles) {
      for (let m = 0; m < ax.n; m++) {
        const sx = ax.n === 1 ? 0 : m === 0 ? -1 : 1;
        const side: Side = ax.n === 1 ? (ax.side === 'F' ? 'FL' : 'RL') : (`${ax.side}${sx < 0 ? 'L' : 'R'}` as Side);
        const label = `${ax.side === 'F' ? 'Front' : 'Rear'} ${ax.n === 1 ? '' : sx < 0 ? 'left ' : 'right '}`;
        const mx = sx * 0.2;
        const my = (ax.side === 'F' ? tyreF.r : tyreR.r) + 0.02;
        const outward = ax.side === 'F' ? -1 : 1;
        push({ id: id('25', '20', side, `${label}motor`), name: `${label}electric motor`.replace(/\s+/g, ' ').trim(), system: '25', assembly: 'Motors and inverters', side, shape: { kind: 'shaft', r: 0.13, len: ax.n === 1 ? 0.34 : 0.26 }, rot: [0, 0, Math.PI / 2], pos: [mx, my, ax.z + outward * 0.05], sys: [0, 0.6, outward * 0.6], part: [sx * 0.3, 0.1, outward * 0.2] });
        push({ id: id('25', '22', side, `${label}inverter`), name: `${label}inverter`.replace(/\s+/g, ' ').trim(), system: '25', assembly: 'Motors and inverters', side, shape: { kind: 'block', w: 0.28, h: 0.07, d: 0.2, r: 0.015 }, pos: [mx, my + 0.19, ax.z + outward * 0.05], sys: [0, 0.6, outward * 0.6], part: [sx * 0.3, 0.45, outward * 0.1] });
        push({ id: id('25', '24', side, `${label}reduction gearbox`), name: `${label}reduction gearbox`.replace(/\s+/g, ' ').trim(), system: '25', assembly: 'Motors and inverters', side, shape: { kind: 'block', w: 0.16, h: 0.26, d: 0.24, r: 0.04 }, pos: [mx + (sx || 1) * 0.27, my - 0.02, ax.z + outward * 0.05], sys: [0, 0.6, outward * 0.6], part: [(sx || 1) * 0.5, 0, outward * 0.15] });
      }
    }
    push({ id: id('25', '30', 'C', 'Onboard charger'), name: 'Onboard charger', system: '25', assembly: 'Charging and conversion', side: 'C', shape: { kind: 'block', w: 0.3, h: 0.09, d: 0.24, r: 0.015 }, pos: [0, gc + 0.38, zR + 0.45], sys: motorSys, part: [0, 0.3, 0.3] });
    push({ id: id('25', '32', 'C', 'DC-DC converter'), name: 'DC-DC converter (high voltage to 12 V)', system: '25', assembly: 'Charging and conversion', side: 'C', shape: { kind: 'block', w: 0.22, h: 0.07, d: 0.18, r: 0.015 }, pos: [0, gc + 0.4, zF - 0.32], sys: motorSys, part: [0, 0.3, -0.3] });
    push({ id: id('25', '34', 'R', 'Charging inlet'), name: 'Charging inlet', system: '25', assembly: 'Charging and conversion', side: 'R', shape: { kind: 'disc', r: 0.05, t: 0.04 }, pos: [W / 2 - 0.08, gc + 0.62, zR + 0.15], sys: motorSys, part: [0.4, 0, 0] });
    push({ id: id('25', '36', 'C', 'High-voltage harness'), name: 'High-voltage harness', system: '25', assembly: 'Charging and conversion', side: 'C', shape: { kind: 'tube', pts: [[0.12, 0, -packD / 2 - 0.25], [0.15, 0.02, -packD / 2], [0.15, 0.02, packD / 2], [0.12, 0, packD / 2 + 0.3]], r: 0.016 }, pos: [0, packY + 0.12, 0], sys: motorSys, part: [0, 0.4, 0] });
  }

  if (hybrid && ev) {
    const packW = 0.38;
    const packH = 0.26;
    const packD = 0.62;
    const packZ = enginePos === 'mid' ? c.cabinRear - 0.18 : 0.0;
    const batSys: Vec3 = [1.2, 0.4, 0];

    push({ id: id('25', '10', 'C', 'Hybrid battery pack'), name: 'High-voltage hybrid battery pack', system: '25', assembly: 'Hybrid battery', side: 'C', shape: { kind: 'block', w: packW, h: packH, d: packD, r: 0.03 }, pos: [0, gc + 0.22, packZ], sys: batSys, part: [0, 0.35, 0] });
    push({ id: id('25', '16', 'C', 'Battery management unit'), name: 'Battery management unit', system: '25', assembly: 'Hybrid battery', side: 'C', shape: { kind: 'block', w: 0.18, h: 0.04, d: 0.14, r: 0.01 }, pos: [0, gc + 0.22 + packH / 2 + 0.03, packZ], sys: batSys, part: [0, 0.5, 0] });

    const motorPos = override?.hybridMotorPositions?.value ?? (awd ? ['front-axle', 'p2-transmission'] : ['p2-transmission']);

    if (motorPos.includes('p2-transmission')) {
      const p2Z = zE + gearSide * (engLen / 2 + 0.08);
      push({ id: id('25', '20', 'C', 'P2 electric motor'), name: 'P2 hybrid electric motor (transmission-mounted)', system: '25', assembly: 'Motors and inverters', side: 'C', shape: { kind: 'clutch', r: 0.16, t: 0.09 }, rot: [Math.PI / 2, 0, 0], pos: [0, crankY, p2Z], sys: [0, 0.6, gearSide * 0.4], part: [0, 0.25, gearSide * 0.2] });
    }

    if (motorPos.includes('front-axle')) {
      for (const sx of [-1, 1]) {
        const side: Side = sx < 0 ? 'FL' : 'FR';
        const label = sx < 0 ? 'Front left' : 'Front right';
        push({ id: id('25', '21', side, `${label} electric motor`), name: `${label} electric traction motor`, system: '25', assembly: 'Front electric axle', side, shape: { kind: 'shaft', r: 0.11, len: 0.22 }, rot: [0, 0, Math.PI / 2], pos: [sx * 0.18, tyreF.r + 0.02, zF], sys: [0, 0.6, -0.6], part: [sx * 0.25, 0.1, -0.2] });
      }
    }

    push({ id: id('25', '22', 'C', 'Hybrid power inverter'), name: 'High-voltage hybrid power inverter', system: '25', assembly: 'Power electronics', side: 'C', shape: { kind: 'block', w: 0.32, h: 0.12, d: 0.22, r: 0.02 }, pos: [0.22, crankY + 0.28, zE], sys: [0, 0.8, 0], part: [0.35, 0.35, 0] });
    push({ id: id('25', '36', 'C', 'High-voltage orange harness'), name: 'High-voltage orange power wiring harness', system: '25', assembly: 'Power electronics', side: 'C', shape: { kind: 'tube', pts: [[0, 0, packZ], [0.12, 0.05, (packZ + zE) / 2], [0.18, 0.1, zE]], r: 0.016 }, pos: [0, gc + 0.26, 0], sys: [0, 0.6, 0], part: [0, 0.3, 0] });
  }

  // ---------------------------------------------------------------- 30 transmission and driveline
  const gearSys: Vec3 = [0, 0.35, gearSide * 1.0];
  const driven: ('F' | 'R')[] = awd ? ['F', 'R'] : ['R'];
  const axleY = (a: 'F' | 'R') => (a === 'F' ? tyreF.r : tyreR.r);
  if (engine) {
    const gType = String(tr.type ?? '');
    const gName = gType === 'TorqueConverterAuto' ? 'Automatic gearbox' : gType === 'DCT' ? 'Dual-clutch gearbox' : gType === 'Manual' ? 'Manual gearbox' : gType === 'Sequential' ? 'Sequential gearbox' : 'Gearbox';
    if (isTransverseEngine) {
      push({ id: id('30', '10', 'C', 'Transverse in-sump gearbox'), name: 'Transverse in-sump 5-speed gearbox casing', system: '30', assembly: 'Gearbox', side: 'C', shape: { kind: 'block', w: engLen * 0.85, h: 0.24, d: Math.max(0.3, stroke * 2 + 0.16) * 0.9, r: 0.05 }, pos: [0, crankY - (stroke * 2 + 0.12) / 2 - 0.14, zE], sys: gearSys, part: [0, -0.4, 0] });
    } else {
      push({ id: id('30', '10', 'C', gName), name: `${gName}${speeds ? ` (${speeds}-speed)` : ''} casing`, system: '30', assembly: 'Gearbox', side: 'C', shape: { kind: 'block', w: 0.34, h: 0.36, d: gLen, r: 0.07 }, pos: [0, crankY + 0.02, zG], sys: gearSys, part: [0, 0.2, gearSide * 0.35] });
    }
    const cName = gType === 'TorqueConverterAuto' ? 'Torque converter' : 'Clutch pack';
    push({ id: id('30', '12', 'C', cName), name: cName, system: '30', assembly: 'Gearbox', side: 'C', shape: { kind: 'clutch', r: 0.14, t: 0.06 }, rot: [Math.PI / 2, 0, 0], pos: [0, crankY, zG - gearSide * (gLen / 2 + 0.04)], sys: gearSys, part: [0, 0.15, -gearSide * 0.3] });
    for (let g = 0; g < Math.min(speeds, 9); g++) {
      const gz = zG - gearSide * gLen * 0.38 + gearSide * ((g + 0.5) * (gLen * 0.76)) / Math.min(speeds, 9);
      push({ id: id('30', '20', 'C', `Gear pair ${g + 1}`), name: `Gear pair, ${g + 1}${g === 0 ? 'st' : g === 1 ? 'nd' : g === 2 ? 'rd' : 'th'} gear`, system: '30', assembly: 'Gear set', side: 'C', shape: { kind: 'disc', r: 0.05 + 0.04 * (1 - g / Math.max(1, speeds - 1)), t: 0.022 }, rot: [0, Math.PI / 2, 0], pos: [0.06, crankY + 0.02, gz], sys: gearSys, part: [0.4, 0.15 + 0.07 * g, 0] });
    }
  }
  for (const a of driven) {
    const z = a === 'F' ? zF : zR;
    const t = a === 'F' ? tF : tR;
    const y = axleY(a);
    const aSide: Side = a === 'F' ? 'FL' : 'RL';
    const label = a === 'F' ? 'Front' : 'Rear';
    if (!electric) push({ id: id('30', '40', aSide, `${label} differential`), name: `${label} differential`, system: '30', assembly: 'Axles', side: aSide, shape: { kind: 'disc', r: 0.12, t: 0.16 }, pos: [0, y, z], sys: [0, 0.25, a === 'F' ? -0.7 : 0.7], part: [0, 0.25, 0] });
    for (const sx of [-1, 1]) {
      const side = `${a}${sx < 0 ? 'L' : 'R'}` as Side;
      push({ id: id('30', '45', side, `${label} drive shaft ${sx < 0 ? 'left' : 'right'}`), name: `${label} drive shaft (${sx < 0 ? 'left' : 'right'})`, system: '30', assembly: 'Axles', side, shape: { kind: 'tube', pts: [[sx * 0.12, 0, 0], [sx * (t / 2 - 0.14), 0, 0]], r: 0.022 }, pos: [0, y, z], sys: [sx * 0.45, 0.25, a === 'F' ? -0.7 : 0.7], part: [sx * 0.25, 0, 0], motion: { role: 'wheel' } });
    }
  }
  if (engine) {
    // Prop shafts: from gearbox to an axle at the other end of the car.
    const gEnd = zG + gearSide * (gLen / 2);
    const propY = gc + 0.2;
    const needRear = (enginePos === 'front' || enginePos === 'front-mid') && driven.includes('R');
    const needFront = (enginePos === 'mid' || enginePos === 'rear') && driven.includes('F');
    if (needRear) {
      if (isRearTransaxle) {
        push({ id: id('30', '30', 'C', 'Torque tube and propeller shaft'), name: 'Rigid torque tube and propeller shaft', system: '30', assembly: 'Propeller shafts', side: 'C', shape: { kind: 'tube', pts: [[0, crankY - propY, zE + engLen / 2 + 0.05], [0, 0, (zE + zG) / 2], [0, crankY - propY, zG - gLen / 2]], r: 0.045 }, pos: [0, propY, 0], sys: [0, -0.05, 0.4], part: [0, -0.35, 0], motion: { role: 'none' } });
      } else {
        push({ id: id('30', '30', 'C', 'Propeller shaft'), name: 'Propeller shaft (to rear axle)', system: '30', assembly: 'Propeller shafts', side: 'C', shape: { kind: 'tube', pts: [[0, crankY - 0.06 - propY, gEnd + 0.03], [0, 0, (gEnd + zR) / 2], [0, axleY('R') - propY, zR - 0.15]], r: 0.035 }, pos: [0, propY, 0], sys: [0, -0.05, 0.4], part: [0, -0.35, 0], motion: { role: 'none' } });
      }
    }
    if ((enginePos === 'front' || enginePos === 'front-mid') && driven.includes('F')) push({ id: id('30', '32', 'C', 'Front output shaft'), name: 'Front output shaft (to front axle)', system: '30', assembly: 'Propeller shafts', side: 'C', shape: { kind: 'tube', pts: [[0.16, crankY - 0.1 - propY, zG], [0.16, 0, zE], [0.12, axleY('F') - propY, zF + 0.12]], r: 0.03 }, pos: [0, propY, 0], sys: [0, -0.05, -0.4], part: [0.35, -0.2, 0] });
    if (needFront) push({ id: id('30', '32', 'C', 'Front propeller shaft'), name: 'Propeller shaft (to front axle)', system: '30', assembly: 'Propeller shafts', side: 'C', shape: { kind: 'tube', pts: [[0, crankY - propY, zE - gearSide * (engLen / 2)], [0, 0, 0], [0, axleY('F') - propY, zF + 0.15]], r: 0.03 }, pos: [0, propY, 0], sys: [0, -0.05, -0.4], part: [0, -0.35, 0] });
  }

  // ---------------------------------------------------------------- 35 exhaust
  if (engine) {
    const exY = gc + 0.16;
    const catZ = enginePos === 'front' || enginePos === 'front-mid' ? zE + engLen / 2 + 0.45 : zE + gearSide * (engLen / 2) + 0.05;
    for (const sx of [-1, 1]) {
      const side: Side = sx < 0 ? 'L' : 'R';
      push({ id: id('35', '10', side, `Catalytic converter ${sx < 0 ? 'left' : 'right'}`), name: `Catalytic converter (${sx < 0 ? 'left' : 'right'})`, system: '35', assembly: 'Catalysts', side, shape: { kind: 'silencer', rx: 0.07, ry: 0.06, len: 0.3 }, pos: [sx * 0.28, exY + 0.06, catZ], sys: tailward, part: [sx * 0.35, 0, 0] });
    }
    const silZ = tail - 0.42;
    push({ id: id('35', '20', 'C', 'Rear silencer'), name: 'Rear silencer', system: '35', assembly: 'Silencer and tailpipes', side: 'C', shape: { kind: 'silencer', rx: Math.min(0.32, W * 0.18), ry: 0.1, len: 0.34 }, pos: [0, exY + 0.08, silZ], sys: tailward, part: [0, 0.25, 0.3] });
    for (const sx of [-1, 1]) {
      const side: Side = sx < 0 ? 'L' : 'R';
      const baseX = sx * Math.min(0.32, W * 0.18);
      push({ id: id('35', '30', side, `Exhaust pipe ${sx < 0 ? 'left' : 'right'}`), name: `Exhaust pipe (${sx < 0 ? 'left' : 'right'})`, system: '35', assembly: 'Pipework', side, shape: { kind: 'tube', pts: [[sx * 0.28, 0.06, catZ + 0.16], [sx * 0.3, 0.02, (catZ + silZ) / 2], [sx * 0.22, 0.06, silZ - 0.18]], r: 0.03 }, pos: [0, exY, 0], sys: tailward, part: [sx * 0.2, -0.15, 0] });
      const isQuad = /^(W16|V16|V12|V10)$/i.test(arch);
      if (isQuad) {
        for (const [tag, dx] of [['outer', sx * 0.044], ['inner', -sx * 0.044]] as const) {
          push({ id: id('35', '40', side, `Tailpipe ${sx < 0 ? 'left' : 'right'} ${tag}`), name: `Tailpipe (${sx < 0 ? 'left' : 'right'}, ${tag})`, system: '35', assembly: 'Silencer and tailpipes', side, shape: { kind: 'pipe', r: 0.036, len: 0.22, wall: 0.0055 }, rot: [Math.PI / 2, 0, 0], pos: [baseX + dx, exY + 0.08, tail - 0.06], sys: tailward, part: [sx * 0.32, 0, 0.45] });
        }
      } else {
        push({ id: id('35', '40', side, `Tailpipe ${sx < 0 ? 'left' : 'right'}`), name: `Tailpipe (${sx < 0 ? 'left' : 'right'})`, system: '35', assembly: 'Silencer and tailpipes', side, shape: { kind: 'pipe', r: 0.048, len: 0.22, wall: 0.007 }, rot: [Math.PI / 2, 0, 0], pos: [baseX, exY + 0.08, tail - 0.06], sys: tailward, part: [sx * 0.3, 0, 0.45] });
      }
    }
  }

}
