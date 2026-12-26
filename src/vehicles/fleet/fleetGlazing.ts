import type { BodyStation, Side } from './fleetTypes';
import type { FleetContext } from './fleetContext';
import { createBodySurface, type BodyLayout } from './bodySurface';

const GLASS_LIFT = 0.004;

/** Windscreen, side glass and rear window, laid on the body surface. */
export function addGlazing(c: FleetContext, stations: BodyStation[], b: BodyLayout, isRoadster: boolean) {
  const { push, id } = c;
  const surf = createBodySurface(stations);
  const sys: [number, number, number] = [0, 1.8, 0];

  push({ id: id('15', '20', 'C', 'Windscreen'), name: 'Laminated safety glass windscreen', system: '15', assembly: 'Glazing', side: 'C', shape: { kind: 'grid', pts: surf.topPatch(b.cowlZ + 0.05, b.roofStart - 0.03, 0.86, GLASS_LIFT) }, pos: [0, 0, 0], sys, part: [0, 0.5, -0.2] });
  if (isRoadster) return;

  // Side glass runs from the belt line to just under the roof rail, wherever the cabin is tall enough.
  const yLow = () => b.beltY + 0.012;
  const yHigh = (s: BodyStation) => surf.shoulderOf(s) + (s.top - surf.shoulderOf(s)) * 0.8;
  let z0 = b.cowlZ;
  let z1 = b.rearGlassEnd;
  while (z0 < z1 && yHigh(surf.at(z0)) - yLow() < 0.02) z0 += 0.02;
  while (z1 > z0 && yHigh(surf.at(z1)) - yLow() < 0.02) z1 -= 0.02;
  if (z1 - z0 > 0.2) {
    for (const [sx, side, label] of [[-1, 'L', 'left'], [1, 'R', 'right']] as [number, Side, string][]) {
      push({ id: id('15', sx < 0 ? '22' : '24', side, `Side windows ${label}`), name: `Tempered side window glazing (${label})`, system: '15', assembly: 'Glazing', side, shape: { kind: 'grid', pts: surf.sidePatch(z0, z1, sx, yLow, yHigh, GLASS_LIFT) }, pos: [0, 0, 0], sys, part: [sx * 0.4, 0.4, 0] });
    }
  }
  push({ id: id('15', '26', 'C', 'Rear window'), name: 'Heated rear windscreen glass', system: '15', assembly: 'Glazing', side: 'C', shape: { kind: 'grid', pts: surf.topPatch(b.roofEnd + 0.04, b.rearGlassEnd, 0.86, GLASS_LIFT) }, pos: [0, 0, 0], sys, part: [0, 0.5, 0.2] });

  // Twin curved windscreen wiper blades seated clearly on the lower windscreen glass
  const wz0 = b.cowlZ + 0.135;
  const wz1 = b.cowlZ + 0.205;
  for (const [side, label, x0, x1] of [['L', 'left', -0.46, -0.02], ['R', 'right', 0.04, 0.46]] as [Side, string, number, number][]) {
    const pts = [0, 0.35, 0.7, 1].map((t): [number, number, number] => {
      const x = x0 + (x1 - x0) * t;
      const z = wz0 + (wz1 - wz0) * t;
      return [x, surf.topY(surf.at(z), x) + 0.014, z];
    });
    push({ id: id('15', '76', side, `Windscreen wiper ${label}`), name: `Windscreen wiper blade (${label})`, system: '15', assembly: 'Trim', side, finish: 'trim', shape: { kind: 'tube', pts, r: 0.009 }, pos: [0, 0, 0], sys, part: [side === 'L' ? -0.15 : 0.15, 0.45, -0.1] });
  }
  // Crisp dark A-pillar windscreen edge trim framing the left & right glass edges
  for (const [sx, side, label] of [[-1, 'L', 'left'], [1, 'R', 'right']] as [number, Side, string][]) {
    const pPts = [0, 0.33, 0.66, 1].map((t): [number, number, number] => {
      const z = b.cowlZ + 0.04 + (b.roofStart - b.cowlZ - 0.06) * t;
      const s = surf.at(z);
      const x = sx * s.halfWidth * 0.86 * (1 - 0.08 * t);
      return [x, surf.topY(s, x) + 0.008, z];
    });
    push({ id: id('15', '78', side, `A-pillar trim ${label}`), name: `A-pillar windscreen trim (${label})`, system: '15', assembly: 'Trim', side, finish: 'trim', shape: { kind: 'tube', pts: pPts, r: 0.011 }, pos: [0, 0, 0], sys, part: [sx * 0.35, 0.45, -0.1] });
  }
}
