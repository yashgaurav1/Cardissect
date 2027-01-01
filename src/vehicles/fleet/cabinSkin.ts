import * as THREE from 'three';
import { createBodySurface } from './bodySurface';
import type { FleetPart, Vec3 } from './fleetTypes';

/** Systems in view from the driver's seat; the rest sits behind trim, bulkheads or the bonnet. */
const IN_CABIN = new Set(['10', '80']);
export const inCabin = (p: FleetPart): boolean =>
  (IN_CABIN.has(p.system) && !/rail \(|bumper|crash|harness|rear bulkhead|floor pan/i.test(p.name)) || p.assembly === 'Displays' || /steering column/i.test(p.name);

/** A part picked from the seat that you can see from there: the view stays inside. */
export const heldInSeat = (parts: FleetPart[], id: string | null): boolean => !!id && parts.some((p) => p.id === id && inCabin(p));

/**
 * How far each point of the body surface lies inside a window (metres, positive inside). It uses the
 * same edges as the glass itself, so what is cut away is exactly what the glass covers.
 */
function windowDepth(parts: FleetPart[]): ((x: number, y: number, z: number) => number) | null {
  const body = parts.find((p) => p.shape.kind === 'body');
  if (!body || body.shape.kind !== 'body') return null;
  const surf = createBodySurface(body.shape.stations);
  const spans = parts.flatMap((p) => {
    if (p.assembly !== 'Glazing' || p.shape.kind !== 'grid') return [];
    const pts: Vec3[] = p.shape.pts.flat();
    const zs = pts.map((v) => v[2]);
    return [{ flank: p.side !== 'C', side: p.side === 'L' ? -1 : 1, z0: Math.min(...zs), z1: Math.max(...zs), low: Math.min(...pts.map((v) => v[1])) }];
  });
  return (x, y, z) => {
    const s = surf.at(z);
    const shoulder = surf.shoulderOf(s);
    const rise = Math.max(0.05, s.top - shoulder);
    const up = (y - shoulder) / rise; // 0 at the shoulder, 1 on the centre line
    let depth = -1;
    for (const g of spans) {
      const along = Math.min(z - g.z0, g.z1 - z);
      const across = g.flank ? Math.min(y - g.low, (0.8 - up) * rise, x * g.side) : (up - 0.86) * rise;
      depth = Math.max(depth, Math.min(along, across));
    }
    return depth;
  };
}

/** The body envelope with a `aWindow` depth per vertex, for the skin materials to cut the windows from. */
export function buildCabinSkin(envelope: THREE.BufferGeometry, parts: FleetPart[]): THREE.BufferGeometry | null {
  const depthAt = windowDepth(parts);
  if (!depthAt) return null;
  const g = envelope.clone();
  const pos = g.getAttribute('position');
  const depth = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) depth[i] = depthAt(pos.getX(i), pos.getY(i), pos.getZ(i));
  g.setAttribute('aWindow', new THREE.BufferAttribute(depth, 1));
  return g;
}

function cutWindows<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aWindow;\nvarying float vWindow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWindow = aWindow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWindow;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vWindow > 0.0) discard;');
  };
  m.customProgramCacheKey = () => 'cabin-skin';
  return m;
}

/** Trim on the inside of the body, and the car's paint on the outside (the bonnet seen through the windscreen). */
export function createSkinMaterials(paint: THREE.MeshPhysicalMaterial, trim = '#4A433B') {
  const outside = cutWindows(paint.clone());
  outside.side = THREE.FrontSide;
  const lining = cutWindows(new THREE.MeshStandardMaterial({ color: trim, emissive: trim, emissiveIntensity: 0.25, roughness: 0.95, metalness: 0, envMapIntensity: 0.55, side: THREE.BackSide }));
  return { outside, lining };
}
