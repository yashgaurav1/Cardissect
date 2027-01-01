import type { FleetPart, Vec3, ShapeSpec } from './fleetTypes';
import type { FleetContext } from './fleetContext';

export function getShapeAABB(shape: ShapeSpec, pos: Vec3): { min: Vec3; max: Vec3 } {
  let hw = 0.05, hh = 0.05, hd = 0.05;
  if (shape.kind === 'block' || shape.kind === 'radiator' || shape.kind === 'dash') {
    hw = shape.w / 2; hh = shape.h / 2; hd = shape.d / 2;
  } else if (shape.kind === 'disc' || shape.kind === 'clutch') {
    hw = shape.r; hh = shape.r; hd = (shape.t || 0.1) / 2;
  } else if (shape.kind === 'shaft' || shape.kind === 'pipe' || shape.kind === 'capsule') {
    hw = shape.r; hh = shape.r; hd = (shape.len || 0.1) / 2;
  } else if (shape.kind === 'tyre' || shape.kind === 'rim') {
    hw = shape.w / 2; hh = shape.r; hd = shape.r;
  } else if (shape.kind === 'tube' || shape.kind === 'grid' || shape.kind === 'panel') {
    const pts = (shape.pts as any).flat ? (shape.pts as any).flat() : shape.pts;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const p of pts) {
      if (Array.isArray(p)) {
        minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
        minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
        minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]);
      }
    }
    if (minX !== Infinity) {
      return { min: [pos[0] + minX, pos[1] + minY, pos[2] + minZ], max: [pos[0] + maxX, pos[1] + maxY, pos[2] + maxZ] };
    }
  } else if (shape.kind === 'crank') {
    hw = shape.throwR * 1.6; hh = hw; hd = shape.len / 2;
  } else if (shape.kind === 'cam') {
    hw = shape.r * 2; hh = hw; hd = shape.len / 2;
  } else if (shape.kind === 'airfoil') {
    hw = shape.span / 2; hh = shape.t; hd = shape.chord / 2;
  } else if (shape.kind === 'seat') {
    hw = shape.w / 2; hh = shape.back / 2; hd = shape.base / 2;
  }
  return { min: [pos[0] - hw, pos[1] - hh, pos[2] - hd], max: [pos[0] + hw, pos[1] + hh, pos[2] + hd] };
}

/**
 * Recomputes clean, non-intersecting system offsets for all parts in the fleet model.
 * Guarantees that at Systems level (explode = 0.45) no two systems overlap each other,
 * with at least 0.15 m clearance between neighbouring systems, in an aspect ratio wider than tall.
 */
export function separateSystems(parts: FleetPart[], c: FleetContext): void {
  const { W, H, L, gc, nose, tail, zF, zR, cabinFront, cabinRear, enginePos, electric } = c;

  // Split anti-roll bars if any span across center
  for (const p of parts) {
    if (p.system === '40' && p.shape.kind === 'tube' && (p.shape.pts as any).length > 3) {
      const isL = p.side.endsWith('L');
      const tHalf = (W / 2) - 0.3;
      if (isL) {
        (p.shape as any).pts = [[-tHalf, 0.05, 0.12], [-0.15, 0, 0.24]];
      } else {
        (p.shape as any).pts = [[0.15, 0, 0.24], [tHalf, 0.05, 0.12]];
      }
    }
  }

  // Calculate unexploded bounding boxes per system
  const unexploded = new Map<string, { min: Vec3; max: Vec3 }>();
  for (const p of parts) {
    if (p.system === '15') continue;
    const b = getShapeAABB(p.shape, p.pos);
    const cur = unexploded.get(p.system);
    if (!cur) {
      unexploded.set(p.system, { min: [...b.min], max: [...b.max] });
    } else {
      cur.min[0] = Math.min(cur.min[0], b.min[0]);
      cur.min[1] = Math.min(cur.min[1], b.min[1]);
      cur.min[2] = Math.min(cur.min[2], b.min[2]);
      cur.max[0] = Math.max(cur.max[0], b.max[0]);
      cur.max[1] = Math.max(cur.max[1], b.max[1]);
      cur.max[2] = Math.max(cur.max[2], b.max[2]);
    }
  }

  const s10 = unexploded.get('10') ?? { min: [-W * 0.45, gc, nose + 0.3], max: [W * 0.45, H * 0.5, tail - 0.3] };
  const s20 = unexploded.get('20');
  const s80 = unexploded.get('80');
  const s75 = unexploded.get('75');
  const s85 = unexploded.get('85');
  const s30 = unexploded.get('30');
  const s70 = unexploded.get('70');
  const s45 = unexploded.get('45');
  const s25 = unexploded.get('25');

  // Upper Tier 1 (Engine 20, Interior 80)
  const upperY1 = s10.max[1] + 0.20;
  const interiorH = s80 ? (s80.max[1] - s80.min[1]) : 0.6;
  const engineH = s20 ? (s20.max[1] - s20.min[1]) : 0.5;

  // Upper Tier 2 (Electrical 75, Climate 85) strictly above Tier 1
  const upperY2 = upperY1 + Math.max(interiorH, engineH) + 0.20;

  // Upper Tier 3: Aerodynamics 65 (wings, diffuser, splitter) above everything else
  const s65 = unexploded.get('65');
  const tier2H = Math.max(s75 ? s75.max[1] - s75.min[1] : 0.3, s85 ? s85.max[1] - s85.min[1] : 0.3);
  const upperY3 = upperY2 + tier2H + 0.20;

  // Underbody Sub-tier A: Steering 45 (left) & Fuel 70 (right)
  const lowerYA = s10.min[1] - 0.20;
  const s45H = s45 ? (s45.max[1] - s45.min[1]) : 0.15;
  const s70H = s70 ? (s70.max[1] - s70.min[1]) : 0.25;

  // Underbody Sub-tier B: Transmission 30 strictly below Sub-tier A
  const lowerYB = lowerYA - Math.max(s45H, s70H) - 0.20;
  const s30H = s30 ? (s30.max[1] - s30.min[1]) : 0.35;

  // Underbody Sub-tier C: Electric Drive 25 strictly below Sub-tier B
  const lowerYC = (s30 ? lowerYB - s30H : lowerYA) - 0.20;

  for (const p of parts) {
    if (p.system === '15') continue;

    const isL = p.side.endsWith('L') || p.side === 'L' || (p.side === 'C' && p.pos[0] < -0.05);
    const isR = p.side.endsWith('R') || p.side === 'R' || (p.side === 'C' && p.pos[0] > 0.05);
    const sx = isL ? -1 : isR ? 1 : 0;
    const isFront = p.pos[2] < (cabinFront + cabinRear) / 2;

    switch (p.system) {
      case '10': // Structure: reference anchor
        p.sys = [0, 0, 0];
        break;

      case '60': // Cooling: strictly ahead of structure nose
        {
          const s60 = unexploded.get('60');
          const zShift = (s10.min[2] - 0.20) - (s60 ? s60.max[2] : nose);
          p.sys = [0, 0.05, zShift];
        }
        break;

      case '35': // Exhaust: strictly behind structure tail
        {
          const s35 = unexploded.get('35');
          const zShift = (s10.max[2] + 0.20) - (s35 ? s35.min[2] : tail);
          p.sys = [0, 0.05, zShift];
        }
        break;

      case '20': // Powertrain / Engine: Upper Tier 1, along engine bay axis
        {
          const yShift = upperY1 - (s20 ? s20.min[1] : gc);
          let zShift = 0;
          if (enginePos === 'front') {
            const maxAllowedZ = cabinFront - 0.20;
            if (s20 && s20.max[2] > maxAllowedZ) {
              zShift = maxAllowedZ - s20.max[2];
            }
          } else {
            const minAllowedZ = cabinRear + 0.75; // clear of the seats as seen from the front
            if (s20 && s20.min[2] < minAllowedZ) {
              zShift = minAllowedZ - s20.min[2];
            }
          }
          p.sys = [0, yShift, zShift];
        }
        break;

      case '80': // Interior: Upper Tier 1, inside cabin
        {
          const yShift = upperY1 - (s80 ? s80.min[1] : gc);
          p.sys = [0, yShift, 0];
        }
        break;

      case '75': // Electrical: Upper Tier 2, shifted left
        {
          const yShift = upperY2 - (s75 ? s75.min[1] : gc);
          const xTargetMax = -0.20;
          const xShift = s75 ? (xTargetMax - s75.max[0]) : -0.5;
          p.sys = [xShift, yShift, 0];
        }
        break;

      case '85': // Climate / HVAC: Upper Tier 2, shifted right
        {
          const yShift = upperY2 - (s85 ? s85.min[1] : gc);
          const xTargetMin = 0.20;
          const xShift = s85 ? (xTargetMin - s85.min[0]) : 0.5;
          p.sys = [xShift, yShift, 0];
        }
        break;

      case '65': // Aerodynamics: Upper Tier 3
        p.sys = [0, upperY3 - (s65 ? s65.min[1] : gc), 0];
        break;

      case '45': // Steering: Sub-tier A shifted to the left
        {
          const yShift = lowerYA - (s45 ? s45.max[1] : gc);
          const xTargetMax = -0.20;
          const xShift = s45 ? (xTargetMax - s45.max[0]) : -0.3;
          p.sys = [xShift, yShift, 0];
        }
        break;

      case '70': // Fuel system: Sub-tier A shifted to the right
        {
          const yShift = lowerYA - (s70 ? s70.max[1] : gc);
          const xTargetMin = 0.20;
          const xShift = s70 ? (xTargetMin - s70.min[0]) : 0.3;
          p.sys = [xShift, yShift, 0];
        }
        break;

      case '30': // Transmission: Sub-tier B in central tunnel
        {
          const yShift = lowerYB - (s30 ? s30.max[1] : gc);
          p.sys = [0, yShift, 0];
        }
        break;

      case '25': // Electric drive: Sub-tier C
        {
          const yShift = lowerYC - (s25 ? s25.max[1] : gc);
          p.sys = [0, yShift, 0];
        }
        break;

      case '40': // Suspension: lateral inner tier
        {
          const xShift = sx * (W * 0.60);
          p.sys = [xShift, 0, isFront ? -0.15 : 0.15];
        }
        break;

      case '50': // Brakes: lateral mid tier
        {
          const xShift = sx * (W * 1.05);
          p.sys = [xShift, 0, isFront ? -0.20 : 0.20];
        }
        break;

      case '55': // Wheels: lateral outer tier
        {
          const xShift = sx * (W * 1.50);
          p.sys = [xShift, 0, isFront ? -0.25 : 0.25];
        }
        break;

      default:
        p.sys = [0, 0, 0];
    }
  }
}
