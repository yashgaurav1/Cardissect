import { rimTone, spokeStyle } from './carStyle';
import { type Side, type Vec3 } from './fleetTypes';
import { traitsOf } from './bodyTraits';
import type { FleetContext } from './fleetContext';
import { createBodySurface, type BodyLayout } from './bodySurface';
import { addGlazing } from './fleetGlazing';
import { addBody } from './fleetBody';

/** Structure, body envelope, corners (suspension, steering, brakes, wheels), cooling, fuel, electrics, interior and HVAC. */
export function addChassis(c: FleetContext): BodyLayout {
  const { isSuv, isLimo, W, H, WB, tF, tR, gc, zF, zR, nose, tail, tyreF, tyreR, discF, discR, discTF, discTR, engine, electric, enginePos, push, id, stroke, engLen, deckD, crankY, gearSide, zE, zG, cabinFront, cabinRear, fourSeats, isCentreDriver, soloSeat, driverPosition } = c;
  const driverX = isCentreDriver ? 0 : driverPosition === 'right' ? 0.36 : -0.36;
  // ---------------------------------------------------------------- 10 structure
  const structSys: Vec3 = [0, 0, 0];
  const floorY = gc + 0.03;
  const beltY = gc + (H - gc) * 0.5;
  push({ id: id('10', '10', 'C', 'Floor pan'), name: 'Floor pan and tub', system: '10', assembly: 'Passenger cell', side: 'C', shape: { kind: 'block', w: W * 0.76, h: 0.05, d: Math.max(1.2, cabinRear - cabinFront + 0.2), r: 0.03 }, pos: [0, floorY, (cabinFront + cabinRear) / 2], sys: structSys, part: [0, -0.35, 0] });
  for (const sx of [-1, 1]) {
    const side: Side = sx < 0 ? 'L' : 'R';
    const sideName = sx < 0 ? 'left' : 'right';
    push({ id: id('10', '20', side, `Sill ${sideName}`), name: `Side sill (${sideName})`, system: '10', assembly: 'Passenger cell', side, shape: { kind: 'block', w: 0.15, h: 0.2, d: Math.max(1.1, WB * 0.62), r: 0.04 }, pos: [sx * (W / 2 - 0.1), gc + 0.12, (zF + zR) / 2 + 0.05], sys: structSys, part: [sx * 0.55, 0, 0] });
    push({ id: id('10', '30', side, `A-pillar ${sideName}`), name: `A-pillar and roof rail (${sideName})`, system: '10', assembly: 'Upper structure', side, shape: { kind: 'tube', pts: [[sx * (W * 0.44), 0, 0], [sx * (W * 0.38), H - 0.08 - beltY, 0.55], [sx * (W * 0.35), H - 0.07 - beltY, Math.max(0.9, (cabinRear - cabinFront) * 0.7)], [sx * (W * 0.42), 0, Math.max(1.2, cabinRear - cabinFront)]], r: 0.03 }, pos: [0, beltY, cabinFront], sys: [0, 0.9, 0], part: [sx * 0.5, 0.2, 0] });
    push({ id: id('10', '40', side, `Front rail ${sideName}`), name: `Front crash rail (${sideName})`, system: '10', assembly: 'Front structure', side, shape: { kind: 'tube', pts: [[0, 0, 0], [0, 0.02, -(cabinFront - nose) + 0.15]], r: 0.045 }, pos: [sx * Math.min(0.45, tF / 2 - 0.3), gc + 0.28, cabinFront - 0.05], sys: [0, 0.1, -0.5], part: [sx * 0.35, 0, 0] });
    push({ id: id('10', '50', side, `Rear rail ${sideName}`), name: `Rear rail (${sideName})`, system: '10', assembly: 'Rear structure', side, shape: { kind: 'tube', pts: [[0, 0, 0], [0, 0.04, tail - cabinRear - 0.15]], r: 0.045 }, pos: [sx * Math.min(0.48, tR / 2 - 0.3), gc + 0.3, cabinRear + 0.05], sys: [0, 0.1, 0.5], part: [sx * 0.35, 0, 0] });
  }
  push({ id: id('10', '60', 'C', 'Front bulkhead'), name: 'Front bulkhead (firewall)', system: '10', assembly: 'Passenger cell', side: 'C', shape: { kind: 'block', w: W * 0.8, h: beltY - floorY, d: 0.03, r: 0.02 }, pos: [0, (beltY + floorY) / 2, cabinFront], sys: structSys, part: [0, 0, -0.4] });
  push({ id: id('10', '62', 'C', 'Rear bulkhead'), name: 'Rear bulkhead', system: '10', assembly: 'Passenger cell', side: 'C', shape: { kind: 'block', w: W * 0.8, h: beltY - floorY, d: 0.03, r: 0.02 }, pos: [0, (beltY + floorY) / 2, cabinRear], sys: structSys, part: [0, 0, 0.4] });
  push({ id: id('10', '70', 'C', 'Front bumper beam'), name: 'Front bumper beam', system: '10', assembly: 'Front structure', side: 'C', shape: { kind: 'tube', pts: [[-W * 0.4, 0, 0.08], [0, 0, -0.02], [W * 0.4, 0, 0.08]], r: 0.04 }, pos: [0, gc + 0.3, nose + 0.12], sys: [0, 0.1, -0.5], part: [0, 0, -0.35] });
  push({ id: id('10', '72', 'C', 'Rear bumper beam'), name: 'Rear bumper beam', system: '10', assembly: 'Rear structure', side: 'C', shape: { kind: 'tube', pts: [[-W * 0.4, 0, -0.08], [0, 0, 0.02], [W * 0.4, 0, -0.08]], r: 0.04 }, pos: [0, gc + 0.32, tail - 0.1], sys: [0, 0.1, 0.5], part: [0, 0, 0.35] });

  // ---------------------------------------------------------------- 15 body envelope, glass and trim
  const { type: bodyType, stations, layout } = addBody(c);
  addGlazing(c, stations, layout, bodyType === 'roadster');

  // ---------------------------------------------------------------- 40 suspension, 45 steering, 50 brakes, 55 wheels
  for (const a of ['F', 'R'] as const) {
    const z = a === 'F' ? zF : zR;
    const t = a === 'F' ? tF : tR;
    const ty = a === 'F' ? tyreF : tyreR;
    const dr = a === 'F' ? discF : discR;
    const dt = a === 'F' ? discTF : discTR;
    const label = a === 'F' ? 'front' : 'rear';
    for (const sx of [-1, 1]) {
      const side = `${a}${sx < 0 ? 'L' : 'R'}` as Side;
      const corner = `${a === 'F' ? 'Front' : 'Rear'} ${sx < 0 ? 'left' : 'right'}`;
      const wx = sx * (t / 2);
      const y = ty.r;
      const asm = `${corner} corner`;
      push({ id: id('55', '10', side, `Tyre ${corner}`), name: `Tyre (${corner.toLowerCase()})`, system: '55', assembly: asm, side, shape: { kind: 'tyre', r: ty.r, w: ty.w, rim: ty.rim }, pos: [wx, y, z], sys: [sx * 1.45, 0, 0], part: [sx * 0.45, 0, 0], motion: { role: 'wheel' } });
      push({ id: id('55', '20', side, `Wheel rim ${corner}`), name: `Wheel rim (${corner.toLowerCase()})`, system: '55', assembly: asm, side, shape: { kind: 'rim', r: ty.rim, w: ty.w * 0.95, side: sx < 0 ? 'L' : 'R', spokes: traitsOf(c.record).spokes, style: spokeStyle(c.record.id) }, tone: rimTone(c.record.id), rot: [0, 0, 0], pos: [wx, y, z], sys: [sx * 1.45, 0, 0], part: [sx * 0.2, 0, 0], motion: { role: 'wheel' } });
      push({ id: id('50', '10', side, `Brake disc ${corner}`), name: `Brake disc (${corner.toLowerCase()})`, system: '50', assembly: asm, side, shape: { kind: 'disc', r: dr, t: dt, hole: dr * 0.45 }, pos: [wx - sx * 0.12, y, z], sys: [sx * 0.95, 0, 0], part: [sx * 0.15, 0, 0], motion: { role: 'wheel' } });
      push({ id: id('50', '20', side, `Brake caliper ${corner}`), name: `Brake caliper (${corner.toLowerCase()})`, system: '50', assembly: asm, side, shape: { kind: 'caliper', discR: dr, w: Math.max(0.06, dt * 2.1) }, rot: [a === 'F' ? 0.5 : -0.5, 0, 0], pos: [wx - sx * 0.12, y, z], sys: [sx * 0.95, 0, 0], part: [sx * 0.05, 0.25, 0] });
      push({ id: id('40', '10', side, `Upright ${corner}`), name: `Upright and hub (${corner.toLowerCase()})`, system: '40', assembly: asm, side, shape: { kind: 'upright', h: 0.3, w: 0.17, t: 0.05 }, pos: [wx - sx * 0.2, y, z], sys: [sx * 0.55, 0, 0], part: [sx * 0.12, 0, 0] });
      const inner = sx * Math.max(0.28, t / 2 - 0.5);
      const outer = wx - sx * 0.2;
      push({ id: id('40', '20', side, `Lower wishbone ${corner}`), name: `Lower wishbone (${corner.toLowerCase()})`, system: '40', assembly: asm, side, shape: { kind: 'tube', pts: [[inner, 0, -0.2], [outer, 0, 0], [inner, 0, 0.2]], r: 0.018 }, pos: [0, y - 0.13, z], sys: [sx * 0.55, 0, 0], part: [-sx * 0.05, -0.25, 0] });
      push({ id: id('40', '22', side, `Upper wishbone ${corner}`), name: `Upper wishbone (${corner.toLowerCase()})`, system: '40', assembly: asm, side, shape: { kind: 'tube', pts: [[inner + sx * 0.08, 0, -0.15], [outer - sx * 0.02, 0, 0], [inner + sx * 0.08, 0, 0.15]], r: 0.016 }, pos: [0, y + 0.14, z], sys: [sx * 0.55, 0, 0], part: [-sx * 0.05, 0.3, 0] });
      push({ id: id('40', '30', side, `Spring ${corner}`), name: `Coil spring (${corner.toLowerCase()})`, system: '40', assembly: asm, side, shape: { kind: 'spring', r: 0.05, h: 0.26, turns: 6, wire: 0.007 }, rot: [0, 0, sx * 0.3], pos: [outer - sx * 0.12, y + 0.2, z + 0.06], sys: [sx * 0.55, 0, 0], part: [-sx * 0.1, 0.45, 0] });
      push({ id: id('40', '32', side, `Damper ${corner}`), name: `Damper (${corner.toLowerCase()})`, system: '40', assembly: asm, side, shape: { kind: 'shaft', r: 0.022, len: 0.36 }, rot: [0, 0, sx * 0.3], pos: [outer - sx * 0.12, y + 0.2, z + 0.06], sys: [sx * 0.55, 0, 0], part: [-sx * 0.25, 0.45, 0] });
      // Sculpted upper strut top-mount plate & braided flexible brake line
      push({ id: id('40', '34', side, `Strut top mount ${corner}`), name: `Suspension top mount (${corner.toLowerCase()})`, system: '40', assembly: asm, side, shape: { kind: 'clutch', r: 0.058, t: 0.022 }, rot: [0, 0, sx * 0.3], pos: [outer - sx * 0.17, y + 0.36, z + 0.06], sys: [sx * 0.55, 0, 0], part: [-sx * 0.2, 0.58, 0] });
      push({ id: id('50', '24', side, `Brake hose ${corner}`), name: `Flexible brake hose (${corner.toLowerCase()})`, system: '50', assembly: asm, side, shape: { kind: 'tube', pts: [[0, 0.07, -0.05], [-sx * 0.04, 0.11, -0.12], [-sx * 0.08, 0.13, -0.16]], r: 0.007 }, pos: [outer + sx * 0.08, y, z], sys: [sx * 0.95, 0, 0], part: [sx * 0.02, 0.18, -0.05] });
    }
    const yL = (a === 'F' ? tyreF.r : tyreR.r) - 0.08;
    push({ id: id('40', '40', a === 'F' ? 'FL' : 'RL', `Anti-roll bar ${label}`), name: `Anti-roll bar (${label})`, system: '40', assembly: `${a === 'F' ? 'Front' : 'Rear'} axle`, side: a === 'F' ? 'FL' : 'RL', shape: { kind: 'tube', pts: [[-(t / 2 - 0.3), 0.05, 0.12], [-0.32, 0, 0.24], [0.32, 0, 0.24], [t / 2 - 0.3, 0.05, 0.12]], r: 0.014 }, pos: [0, yL, z], sys: [0, -0.15, a === 'F' ? -0.6 : 0.6], part: [0, -0.25, 0] });
  }
  const rackY = tyreF.r - 0.02;
  push({ id: id('45', '10', 'C', 'Steering rack'), name: 'Steering rack', system: '45', assembly: 'Steering', side: 'C', shape: { kind: 'shaft', r: 0.026, len: tF * 0.55 }, rot: [0, 0, Math.PI / 2], pos: [0, rackY, zF + 0.13], sys: [0, 0.35, -0.9], part: [0, 0, -0.2] });
  for (const sx of [-1, 1]) {
    const side: Side = sx < 0 ? 'L' : 'R';
    push({ id: id('45', '20', side, `Tie rod ${sx < 0 ? 'left' : 'right'}`), name: `Tie rod (${sx < 0 ? 'left' : 'right'})`, system: '45', assembly: 'Steering', side, shape: { kind: 'tube', pts: [[sx * tF * 0.27, 0, 0], [sx * (tF / 2 - 0.2), 0.02, 0.02]], r: 0.012 }, pos: [0, rackY, zF + 0.13], sys: [0, 0.35, -0.9], part: [sx * 0.3, 0, 0] });
  }
  // Tall cars seat people higher: the dashboard meets the foot of the windscreen, and the seats rise with it
  const plainDashY = gc + (H - gc) * 0.48;
  const frontSeatZ = Math.min(cabinRear - 0.45, cabinFront + 1.05);
  const skin = createBodySurface(stations);
  const headroom = skin.at(frontSeatZ + 0.38).top - (floorY + 0.05 + 0.82) - 0.09; // above the headrest
  const raised = Math.min(0.2, Math.max(0, Math.min(headroom, skin.at(cabinFront + 0.05).top - 0.16 - plainDashY)));
  const dashY = plainDashY + raised;
  const wheelPos: Vec3 = [driverX, dashY + 0.05, cabinFront + 0.43];
  push({ id: id('45', '30', 'C', 'Steering column'), name: 'Steering column', system: '45', assembly: 'Steering', side: 'C', shape: { kind: 'tube', pts: [[driverX * 0.4, rackY, zF + 0.13], [driverX, (rackY + dashY) / 2, cabinFront - 0.05], wheelPos], r: 0.018 }, pos: [0, 0, 0], sys: [0, 0.35, -0.9], part: [0, 0.3, 0] });

  // Brake hydraulics
  push({ id: id('50', '30', 'L', 'Master cylinder'), name: 'Brake master cylinder and booster', system: '50', assembly: 'Hydraulics', side: 'L', shape: { kind: 'capsule', r: 0.07, len: 0.24 }, rot: [Math.PI / 2, 0, 0], pos: [isCentreDriver ? -0.36 : driverX, dashY - 0.05, cabinFront - 0.15], sys: [0, 0.5, -0.6], part: [0, 0.2, -0.2] });
  push({ id: id('50', '32', 'R', 'ABS unit'), name: 'ABS and stability control unit', system: '50', assembly: 'Hydraulics', side: 'R', shape: { kind: 'block', w: 0.15, h: 0.12, d: 0.13, r: 0.015 }, pos: [0.42, gc + 0.42, zF - 0.25], sys: [0, 0.5, -0.6], part: [0.25, 0.2, 0] });

  // ---------------------------------------------------------------- 60 cooling
  const coolSys: Vec3 = [0, 0.35, -1.55];
  const frontEngine = enginePos === 'front' || enginePos === 'front-mid';
  const aspStr = String(engine?.aspiration ?? '');
  const turboCount = /quad/i.test(aspStr) ? 4 : /twin|bi/i.test(aspStr) ? 2 : /turbo/i.test(aspStr) ? 1 : 0;
  const radY = gc + 0.3;
  if (frontEngine) {
    push({ id: id('60', '10', 'C', 'Radiator'), name: 'Radiator', system: '60', assembly: 'Radiators', side: 'C', shape: { kind: 'radiator', w: W * 0.55, h: 0.42, d: 0.06 }, rot: [-0.15, 0, 0], pos: [0, radY + 0.06, nose + 0.32], sys: coolSys, part: [0, 0.1, -0.25] });
    push({ id: id('60', '20', 'C', 'Cooling fan'), name: 'Cooling fan', system: '60', assembly: 'Radiators', side: 'C', shape: { kind: 'disc', r: 0.17, t: 0.04, hole: 0.05 }, rot: [0, Math.PI / 2, 0], pos: [0, radY + 0.06, nose + 0.42], sys: coolSys, part: [0, 0, 0.2] });
  } else {
    for (const sx of [-1, 1]) {
      const side: Side = sx < 0 ? 'L' : 'R';
      push({ id: id('60', '10', side, `Radiator ${sx < 0 ? 'left' : 'right'}`), name: `Radiator (${sx < 0 ? 'left' : 'right'})`, system: '60', assembly: 'Radiators', side, shape: { kind: 'radiator', w: 0.42, h: 0.32, d: 0.05 }, rot: [-0.3, sx * 0.35, 0], pos: [sx * W * 0.32, radY, nose + 0.36], sys: coolSys, part: [sx * 0.3, 0.1, -0.15] });
      push({ id: id('60', '20', side, `Cooling fan ${sx < 0 ? 'left' : 'right'}`), name: `Cooling fan (${sx < 0 ? 'left' : 'right'})`, system: '60', assembly: 'Radiators', side, shape: { kind: 'disc', r: 0.13, t: 0.035, hole: 0.04 }, rot: [0, Math.PI / 2 + sx * 0.35, 0], pos: [sx * W * 0.3, radY, nose + 0.45], sys: coolSys, part: [sx * 0.3, 0, 0.2] });
    }
    // Mid-engine multi-turbo cars carry side-pod charge-air intercoolers behind the door apertures
    if (enginePos === 'mid' && turboCount >= 2) {
      for (const sx of [-1, 1]) {
        const side: Side = sx < 0 ? 'L' : 'R';
        push({ id: id('60', '14', side, `Charge-air intercooler ${sx < 0 ? 'left' : 'right'}`), name: `Side-pod charge-air intercooler (${sx < 0 ? 'left' : 'right'})`, system: '60', assembly: 'Radiators', side, shape: { kind: 'radiator', w: 0.34, h: 0.26, d: 0.05 }, rot: [0, sx * 1.15, 0], pos: [sx * (W * 0.36), gc + 0.42, zE - 0.18], sys: coolSys, part: [sx * 0.35, 0.18, 0.1] });
      }
    }
    // Quad-turbo W16 architecture adds central low-temp circuit core and rear gearbox oil cooler
    if (c.arch === 'W16') {
      push({ id: id('60', '12', 'C', 'Low-temp centre radiator'), name: 'Low-temperature central radiator', system: '60', assembly: 'Radiators', side: 'C', shape: { kind: 'radiator', w: 0.46, h: 0.26, d: 0.05 }, rot: [-0.22, 0, 0], pos: [0, radY - 0.02, nose + 0.3], sys: coolSys, part: [0, 0.05, -0.32] });
      push({ id: id('60', '16', 'C', 'Gearbox oil cooler'), name: 'Transmission oil cooler', system: '60', assembly: 'Radiators', side: 'C', shape: { kind: 'radiator', w: 0.32, h: 0.14, d: 0.04 }, rot: [0.25, 0, 0], pos: [0, gc + 0.34, zG + 0.42], sys: coolSys, part: [0, 0.12, 0.35] });
    }
  }
  const heatZ = electric ? 0 : zE;
  for (const sx of [-1, 1]) {
    const side: Side = sx < 0 ? 'L' : 'R';
    const startX = frontEngine ? sx * 0.15 : sx * W * 0.3;
    push({ id: id('60', '30', side, `Coolant pipe ${sx < 0 ? 'left' : 'right'}`), name: `Coolant pipe (${sx < 0 ? 'left' : 'right'})`, system: '60', assembly: 'Pipework', side, shape: { kind: 'tube', pts: [[startX, radY, nose + 0.5], [sx * 0.22, gc + 0.16, (nose + heatZ) / 2], [sx * 0.2, crankY - 0.05, heatZ - gearSide * engLen * 0.4]], r: 0.017 }, pos: [0, 0, 0], sys: [0, 0.2, 0], part: [sx * 0.25, -0.1, 0] });
  }
  push({ id: id('60', '40', 'C', 'Expansion tank'), name: 'Coolant expansion tank', system: '60', assembly: 'Pipework', side: 'C', shape: { kind: 'capsule', r: 0.06, len: 0.18 }, pos: [0.3, gc + 0.5, electric ? zF - 0.15 : zE - gearSide * (engLen / 2 + 0.1)], sys: [0, 0.6, 0], part: [0, 0.25, 0] });
  if (electric) push({ id: id('60', '50', 'C', 'Battery chiller'), name: 'Battery chiller and heat pump', system: '60', assembly: 'Thermal management', side: 'C', shape: { kind: 'block', w: 0.3, h: 0.14, d: 0.2, r: 0.02 }, pos: [-0.25, gc + 0.42, zF - 0.1], sys: coolSys, part: [-0.3, 0.2, 0] });

  // ---------------------------------------------------------------- 70 fuel
  if (engine) {
    const fuelSys: Vec3 = [-1.7, 0.2, 0];
    const tank =
      enginePos === 'mid'
        ? { pos: [0, gc + 0.3, (cabinRear + zE - engLen / 2) / 2] as Vec3, w: W * 0.55, h: 0.3, d: 0.22 }
        : enginePos === 'rear'
          ? { pos: [0, gc + 0.28, zF + 0.05] as Vec3, w: W * 0.5, h: 0.22, d: 0.4 }
          : { pos: [0, gc + 0.22, zR - 0.45] as Vec3, w: W * 0.6, h: 0.22, d: 0.45 };
    push({ id: id('70', '10', 'C', 'Fuel tank'), name: 'Fuel tank', system: '70', assembly: 'Fuel tank', side: 'C', shape: { kind: 'block', w: tank.w, h: tank.h, d: tank.d, r: 0.06 }, pos: tank.pos, sys: fuelSys, part: [0, -0.2, 0] });
    push({ id: id('70', '20', 'C', 'Fuel pump'), name: 'Fuel pump module', system: '70', assembly: 'Fuel tank', side: 'C', shape: { kind: 'shaft', r: 0.05, len: 0.14 }, pos: [tank.pos[0] + 0.12, tank.pos[1] + tank.h / 2 + 0.05, tank.pos[2]], sys: fuelSys, part: [0, 0.35, 0] });
    push({ id: id('70', '30', 'R', 'Filler neck'), name: 'Filler neck', system: '70', assembly: 'Fuel tank', side: 'R', shape: { kind: 'tube', pts: [[tank.w / 2 - 0.05, tank.h / 2, 0], [W / 2 - 0.15, tank.h / 2 + 0.25, 0.05], [W / 2 - 0.06, tank.h / 2 + 0.3, 0.05]], r: 0.022 }, pos: tank.pos, sys: fuelSys, part: [0.3, 0.2, 0] });
    push({ id: id('70', '40', 'C', 'Fuel line'), name: 'Fuel feed line', system: '70', assembly: 'Lines', side: 'C', shape: { kind: 'tube', pts: [[tank.pos[0] + 0.12, tank.pos[1] + tank.h / 2, tank.pos[2]], [0.1, gc + 0.12, (tank.pos[2] + zE) / 2], [0.05, crankY + deckD * 0.8, zE]], r: 0.008 }, pos: [0, 0, 0], sys: fuelSys, part: [0, 0.15, 0] });
  }

  // ---------------------------------------------------------------- 75 electrical
  const elecSys: Vec3 = [0, 1.55, 0];
  const lvBatZ = enginePos === 'mid' || enginePos === 'rear' || electric ? zF - 0.25 : tail - 0.55;
  push({ id: id('75', '10', 'C', '12 V battery'), name: '12 V battery', system: '75', assembly: 'Power supply', side: 'C', shape: { kind: 'block', w: 0.25, h: 0.18, d: 0.17, r: 0.015 }, pos: [-0.3, gc + 0.3, lvBatZ], sys: elecSys, part: [-0.2, 0.2, 0] });
  push({ id: id('75', '20', 'C', electric ? 'Vehicle control unit' : 'Engine control unit'), name: electric ? 'Vehicle control unit' : 'Engine control unit', system: '75', assembly: 'Control units', side: 'C', shape: { kind: 'block', w: 0.2, h: 0.04, d: 0.15, r: 0.01 }, pos: [0.35, gc + 0.55, electric ? zF - 0.05 : zE - gearSide * (engLen / 2 - 0.1)], sys: elecSys, part: [0.3, 0.25, 0] });
  if (!electric) push({ id: id('75', '22', 'C', 'Transmission control unit'), name: 'Transmission control unit', system: '75', assembly: 'Control units', side: 'C', shape: { kind: 'block', w: 0.16, h: 0.035, d: 0.12, r: 0.01 }, pos: [-0.3, crankY + 0.25, zG], sys: elecSys, part: [-0.3, 0.25, 0] });
  push({ id: id('75', '24', 'C', 'Body control module'), name: 'Body control module', system: '75', assembly: 'Control units', side: 'C', shape: { kind: 'block', w: 0.2, h: 0.05, d: 0.14, r: 0.01 }, pos: [0.3, dashY - 0.1, cabinFront + 0.2], sys: elecSys, part: [0.3, 0.3, 0] });
  push({ id: id('75', '26', 'C', 'Fuse and relay box'), name: 'Fuse and relay box', system: '75', assembly: 'Power supply', side: 'C', shape: { kind: 'block', w: 0.18, h: 0.08, d: 0.12, r: 0.01 }, pos: [-0.1, gc + 0.4, lvBatZ + 0.05], sys: elecSys, part: [0.1, 0.35, 0] });
  push({ id: id('75', '30', 'C', 'Main wiring harness'), name: 'Main wiring harness', system: '75', assembly: 'Harnesses', side: 'C', shape: { kind: 'tube', pts: [[-0.25, gc + 0.35, lvBatZ + 0.1], [-0.05, gc + 0.16, cabinFront], [-0.05, gc + 0.16, cabinRear], [0.2, gc + 0.4, electric ? zR + 0.3 : zE]], r: 0.014 }, pos: [0, 0, 0], sys: elecSys, part: [0, -0.15, 0] });
  for (const sx of [-1, 1]) {
    const side: Side = sx < 0 ? 'L' : 'R';
    const s = sx < 0 ? 'left' : 'right';
    push({ id: id('75', '40', side, `Headlight ${s}`), name: `Headlight unit (${s})`, system: '75', assembly: 'Lighting', side, shape: { kind: 'block', w: 0.32, h: 0.09, d: 0.18, r: 0.03 }, rot: [0, sx * 0.25, 0], pos: [sx * (W / 2 - 0.36), stations[0].top - 0.07, nose + 0.24], sys: elecSys, part: [sx * 0.3, 0, -0.3] });
    push({ id: id('75', '42', side, `Tail light ${s}`), name: `Tail light unit (${s})`, system: '75', assembly: 'Lighting', side, shape: { kind: 'block', w: 0.34, h: 0.07, d: 0.08, r: 0.025 }, pos: [sx * (W / 2 - 0.42), stations[stations.length - 1].top - 0.14, tail - 0.1], sys: elecSys, part: [sx * 0.3, 0, 0.3] });
  }
  push({ id: id('75', '50', isCentreDriver ? 'C' : 'L', 'Instrument cluster'), name: 'Instrument cluster display', system: '75', assembly: 'Displays', side: isCentreDriver ? 'C' : 'L', shape: { kind: 'block', w: 0.3, h: 0.12, d: 0.03, r: 0.01 }, rot: [-0.25, 0, 0], pos: [driverX, dashY + 0.13, cabinFront + 0.32], sys: elecSys, part: [0, 0.25, 0] });
  push({ id: id('75', '52', 'C', 'Central display'), name: 'Central display', system: '75', assembly: 'Displays', side: 'C', shape: { kind: 'block', w: 0.26, h: 0.15, d: 0.025, r: 0.01 }, rot: [-0.2, 0, 0], pos: [0, dashY + 0.06, cabinFront + 0.38], sys: elecSys, part: [0, 0.35, 0] });

  // ---------------------------------------------------------------- 80 interior, 85 HVAC
  const intSys: Vec3 = [0, 0.95, 0];
  const seatY = floorY + 0.05 + raised * 0.9;
  /** Seat backs stop short of the roof in the lowest cars. */
  const backAt = (z: number, y: number, back: number) => Math.max(0.38, Math.min(back, skin.at(z + 0.38).top - y - 0.25));
  const rearSeatZ = Math.min(cabinRear - 0.25, frontSeatZ + 0.85);
  if (isCentreDriver) {
    push({ id: id('80', '10', 'C', 'Driver seat (centre)'), name: 'Driver seat (centre)', system: '80', assembly: 'Seats', side: 'C', shape: { kind: 'seat', w: 0.48, base: 0.5, back: backAt(frontSeatZ, seatY, 0.62) }, pos: [0, seatY, frontSeatZ], sys: intSys, part: [0, 0.2, -0.1] });
    for (const sx of soloSeat ? [] : [-1, 1]) {
      push({ id: id('80', '12', sx < 0 ? 'L' : 'R', `Passenger seat ${sx < 0 ? 'left' : 'right'}`), name: `Passenger seat (${sx < 0 ? 'left' : 'right'})`, system: '80', assembly: 'Seats', side: sx < 0 ? 'L' : 'R', shape: { kind: 'seat', w: 0.46, base: 0.48, back: backAt(frontSeatZ + 0.25, seatY, 0.58) }, pos: [sx * 0.42, seatY, frontSeatZ + 0.25], sys: intSys, part: [sx * 0.35, 0.2, 0.2] });
    }
  } else {
    for (const sx of [-1, 1]) {
      push({ id: id('80', '10', sx < 0 ? 'L' : 'R', `Front seat ${sx < 0 ? 'left' : 'right'}`), name: `${sx < 0 ? 'Driver' : 'Passenger'} seat`, system: '80', assembly: 'Seats', side: sx < 0 ? 'L' : 'R', shape: { kind: 'seat', w: 0.5, base: 0.5, back: backAt(frontSeatZ, seatY, 0.62) }, pos: [sx * 0.36, seatY, frontSeatZ], sys: intSys, part: [sx * 0.3, 0.2, 0] });
      if (fourSeats) push({ id: id('80', '12', sx < 0 ? 'L' : 'R', `Rear seat ${sx < 0 ? 'left' : 'right'}`), name: `Rear seat (${sx < 0 ? 'left' : 'right'})`, system: '80', assembly: 'Seats', side: sx < 0 ? 'L' : 'R', shape: { kind: 'seat', w: 0.48, base: 0.45, back: backAt(rearSeatZ, seatY + 0.04, 0.55) }, pos: [sx * 0.36, seatY + 0.04, rearSeatZ], sys: intSys, part: [sx * 0.3, 0.2, 0.35] });
    }
  }
  push({ id: id('80', '20', 'C', 'Dashboard'), name: 'Dashboard', system: '80', assembly: 'Cockpit', side: 'C', shape: { kind: 'dash', w: W * 0.74, h: 0.16, d: 0.34, cowlX: driverX }, pos: [0, dashY, cabinFront + 0.2], sys: intSys, part: [0, 0.35, -0.15] });
  const cardLen = Math.min(1.0, cabinRear - cabinFront - 0.2);
  for (const sx of [-1, 1]) push({ id: id('80', '30', sx < 0 ? 'L' : 'R', `Door card ${sx < 0 ? 'left' : 'right'}`), name: `Door card (${sx < 0 ? 'left' : 'right'})`, system: '80', assembly: 'Trim', side: sx < 0 ? 'L' : 'R', shape: { kind: 'block', w: 0.045, h: 0.42, d: cardLen, r: 0.02 }, pos: [sx * (W / 2 - 0.13), floorY + 0.34, cabinFront + 0.1 + cardLen / 2], sys: intSys, part: [sx * 0.5, 0.1, 0] });
  push({ id: id('80', '22', 'C', 'Centre console'), name: 'Centre console', system: '80', assembly: 'Cockpit', side: 'C', shape: { kind: 'block', w: 0.2, h: 0.16, d: Math.max(0.5, frontSeatZ - cabinFront - 0.2), r: 0.04 }, pos: [0, floorY + 0.12 + raised * 0.7, (cabinFront + 0.3 + frontSeatZ) / 2], sys: intSys, part: [0, 0.15, 0] });
  if (!electric) push({ id: id('80', '23', 'C', 'Gear selector'), name: 'Gear selector lever', system: '80', assembly: 'Cockpit', side: 'C', shape: { kind: 'shaft', r: 0.016, len: 0.11 }, rot: [0.18, 0, 0], pos: [0, floorY + 0.24 + raised * 0.7, (cabinFront + 0.3 + frontSeatZ) / 2 - 0.06], sys: intSys, part: [0, 0.22, -0.05] });
  push({ id: id('80', '24', isCentreDriver ? 'C' : 'L', 'Steering wheel'), name: 'Steering wheel', system: '80', assembly: 'Cockpit', side: isCentreDriver ? 'C' : 'L', shape: { kind: 'ring', r: 0.18, tube: 0.016 }, rot: [-0.35, 0, 0], pos: wheelPos, sys: intSys, part: [0, 0.3, 0.15] });
  push({ id: id('80', '26', isCentreDriver ? 'C' : 'L', 'Pedal box'), name: 'Pedal box', system: '80', assembly: 'Cockpit', side: isCentreDriver ? 'C' : 'L', shape: { kind: 'block', w: 0.3, h: 0.18, d: 0.08, r: 0.015 }, pos: [driverX, floorY + 0.15, cabinFront + 0.12], sys: intSys, part: [0, 0.1, -0.2] });
  push({ id: id('85', '10', 'C', 'HVAC unit'), name: 'Heater and air-conditioning unit', system: '85', assembly: 'Climate', side: 'C', shape: { kind: 'block', w: 0.42, h: 0.2, d: 0.2, r: 0.03 }, pos: [0.1, dashY - 0.08, cabinFront + 0.08], sys: [0.9, 1.25, 0], part: [0.2, 0.2, 0] });
  for (const sx of [-1, 1]) push({ id: id('85', '20', sx < 0 ? 'L' : 'R', `Air duct ${sx < 0 ? 'left' : 'right'}`), name: `Air duct (${sx < 0 ? 'left' : 'right'})`, system: '85', assembly: 'Climate', side: sx < 0 ? 'L' : 'R', shape: { kind: 'tube', pts: [[0.1, 0, 0.08], [sx * 0.3, 0.06, 0.12], [sx * (W * 0.36), 0.08, 0.22]], r: 0.03 }, pos: [0, dashY - 0.04, cabinFront], sys: [0.9, 1.25, 0], part: [sx * 0.25, 0.1, 0] });
  if (!electric) push({ id: id('85', '30', 'R', 'AC compressor'), name: 'Air-conditioning compressor', system: '85', assembly: 'Climate', side: 'R', shape: { kind: 'shaft', r: 0.06, len: 0.16 }, rot: [Math.PI / 2, 0, 0], pos: [Math.max(0.3, stroke * 2 + 0.16) / 2 + 0.05, crankY - 0.05, zE - gearSide * (engLen / 2 + 0.06)], sys: [0.9, 1.25, 0], part: [0.3, 0, 0] });

  return layout;
}
