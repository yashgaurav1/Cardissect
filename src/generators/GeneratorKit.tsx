'use client';

import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent } from '@react-three/fiber';
import { isLightStudio, useUIStore } from '../stores/uiStore';
import { selectedLook } from '../scene/selectedLook';
import { MaterialLibrary } from '../scene/materials/MaterialLibrary';

/**
 * Muted system palette for the technical-illustration view, defined once here.
 * Warm greys with a slight hue shift per system, so the car paint stays the only saturated colour.
 */
export const SYSTEM_TONES: Record<string, string> = {
  '10': '#6E6B66', // structure
  '15': '#3A3733', // aero and trim
  '20': '#B7B3AA', // engine
  '30': '#A7A49C', // transmission
  '35': '#A1968A', // exhaust
  '40': '#8A8781', // suspension
  '45': '#5C5C5B', // steering
  '50': '#8C8984', // brakes
  '55': '#A9A7A2', // wheels
  '60': '#4E4D4A', // cooling
  '70': '#4A4743', // fuel
  '75': '#3E4244', // electrical
  '80': '#332D27', // interior
  '85': '#565551', // HVAC
};

export interface GeneratorState {
  level: number;
  explode: number;
  selectedPartId: string | null;
  isolatedPartId: string | null;
  hoveredPartId: string | null;
  select: (id: string) => void;
  isolate: (id: string) => void;
  hover: (id: string | null) => void;
}

const Ctx = createContext<GeneratorState | null>(null);
export const GeneratorProvider = Ctx.Provider;
export function useGenerator() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useGenerator outside GeneratorProvider');
  return v;
}

export type PartSurfaceRole = 'carbon' | 'metal' | 'darkMetal';

const materialCache = new Map<string, THREE.Material>();
function systemMaterial(
  system: string,
  variant: 'base' | 'selected' | 'hover' | 'ghost',
  role?: PartSurfaceRole
): THREE.Material {
  const isWhite = isLightStudio(useUIStore.getState().studioBackdrop);
  const key = `${system}:${variant}:${role ?? 'default'}:${variant === 'selected' && isWhite}`;
  const hit = materialCache.get(key);
  if (hit) return hit;
  let m: THREE.Material;
  if (variant === 'ghost') {
    m = new THREE.MeshStandardMaterial({
      color: '#8C867B',
      roughness: 1,
      envMapIntensity: 0.3,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.FrontSide, // Front-face only to halve rasterization overdraw
    });
  } else if (variant === 'selected') {
    m = new THREE.MeshStandardMaterial(selectedLook(isWhite));
  } else if (role === 'carbon') {
    const tex = typeof document !== 'undefined' ? MaterialLibrary.getInstance().getCarbonTexture() : null;
    const c = new THREE.Color(variant === 'hover' ? '#4a4d52' : '#ffffff');
    m = new THREE.MeshPhysicalMaterial({
      color: c,
      map: tex,
      bumpMap: tex,
      bumpScale: 0.015,
      metalness: 0.08,
      roughness: 0.64,
      clearcoat: 0.16,
      clearcoatRoughness: 0.38,
      envMapIntensity: 0.42,
    });
  } else if (role === 'metal') {
    const c = new THREE.Color('#9A958B');
    if (variant === 'hover') c.lerp(new THREE.Color('#F2EDE4'), 0.25);
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.28, metalness: 0.86, envMapIntensity: 0.95 });
  } else if (role === 'darkMetal') {
    const c = new THREE.Color('#3B3935');
    if (variant === 'hover') c.lerp(new THREE.Color('#F2EDE4'), 0.25);
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.34, metalness: 0.82, envMapIntensity: 0.78 });
  } else {
    const c = new THREE.Color(SYSTEM_TONES[system] ?? '#7b7366');
    if (variant === 'hover') c.lerp(new THREE.Color('#F2EDE4'), 0.25);
    // aero is matte carbon: as metal its flat planes mirrored the ceiling lights and read as pale slabs
    m = new THREE.MeshStandardMaterial(system === '15' ? { color: c, roughness: 0.85, metalness: 0, envMapIntensity: 0.42 } : { color: c, roughness: 0.48, metalness: 0.46 });
  }
  materialCache.set(key, m);
  return m;
}

/** Frees GPU buffers for every BufferGeometry in a (nested) memoised geometry set when it is replaced or unmounted. */
export function useDisposeGeometries(set: unknown) {
  useEffect(() => {
    return () => {
      const seen = new Set<unknown>();
      const walk = (v: unknown) => {
        if (!v || typeof v !== 'object' || seen.has(v)) return;
        seen.add(v);
        if (v instanceof THREE.BufferGeometry) v.dispose();
        else if (Array.isArray(v)) v.forEach(walk);
        else Object.values(v as Record<string, unknown>).forEach(walk);
      };
      walk(set);
    };
  }, [set]);
}

export function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

/** Explode offset for a part, eased, staggered by order (0..4). */
export function explodeOffset(
  level: number,
  explode: number,
  dir: [number, number, number],
  dist: number,
  order = 0
): [number, number, number] {
  if (explode <= 0) return [0, 0, 0]; // below Systems the amount eases back to 0, so parts glide home
  const local = THREE.MathUtils.clamp(explode * 1.7 - order * 0.15, 0, 1);
  const f = easeOutCubic(local) * dist;
  return [dir[0] * f, dir[1] * f, dir[2] * f];
}

interface PartMeshProps {
  partId: string;
  system: string;
  role?: PartSurfaceRole;
  geometry: THREE.BufferGeometry;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  edges?: boolean;
  /** Force the see-through look (e.g. casings at level 3 so the mechanism shows). Still selectable. */
  ghost?: boolean;
  meshRef?: React.Ref<THREE.Mesh>;
}

/** One selectable mechanical part drawn in the system tone. Drei Edges dropped for performance. */
export function PartMesh({
  partId,
  system,
  role,
  geometry,
  position,
  rotation,
  scale,
  ghost = false,
  meshRef,
}: PartMeshProps) {
  const g = useGenerator();
  const variant =
    g.selectedPartId === partId
      ? 'selected'
      : g.selectedPartId
      ? 'ghost'
      : ghost
      ? 'ghost'
      : g.hoveredPartId === partId
      ? 'hover'
      : 'base';
  const material = useMemo(() => systemMaterial(system, variant, role), [system, variant, role]);

  if (g.isolatedPartId && g.isolatedPartId !== partId) {
    return null;
  }
  return (
    <mesh
      ref={meshRef}
      name={partId}
      userData={{ partId }}
      geometry={geometry}
      material={material}
      position={position}
      rotation={rotation}
      scale={scale}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        g.select(partId);
      }}
      onDoubleClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        g.isolate(partId);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        g.hover(partId);
      }}
      onPointerOut={() => g.hover(null)}
    />
  );
}

export interface InstanceDefinition {
  id: string;
  matrix: THREE.Matrix4;
  ghost?: boolean;
}

interface InstancedPartProps {
  system: string;
  geometry: THREE.BufferGeometry;
  instances: InstanceDefinition[];
}

/** Instanced rendering for repeated mechanical parts (valves, springs, pistons, rods, bolts, clips). */
export function InstancedPart({ system, geometry, instances }: InstancedPartProps) {
  const g = useGenerator();
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const baseColor = useMemo(() => new THREE.Color(SYSTEM_TONES[system] ?? '#7b7366'), [system]);
  const hoverColor = useMemo(
    () => new THREE.Color(SYSTEM_TONES[system] ?? '#7b7366').lerp(new THREE.Color('#F2EDE4'), 0.25),
    [system]
  );
  const selectedColor = useMemo(() => new THREE.Color('#B08D57'), []);
  const ghostColor = useMemo(() => new THREE.Color('#4A463F'), []);

  const material = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      roughness: 0.55,
      metalness: 0.35,
    });
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < instances.length; i++) {
      mesh.setMatrixAt(i, instances[i].matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instances]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      let c = baseColor;
      if (g.selectedPartId === inst.id) {
        c = selectedColor;
      } else if (g.selectedPartId || (g.isolatedPartId && g.isolatedPartId !== inst.id) || inst.ghost) {
        c = ghostColor;
      } else if (g.hoveredPartId === inst.id) {
        c = hoverColor;
      }
      mesh.setColorAt(i, c);
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [instances, g.selectedPartId, g.isolatedPartId, g.hoveredPartId, baseColor, hoverColor, selectedColor, ghostColor]);

  if (instances.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, instances.length]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.instanceId !== undefined && instances[e.instanceId]) {
          e.stopPropagation();
          g.select(instances[e.instanceId].id);
        }
      }}
      onDoubleClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.instanceId !== undefined && instances[e.instanceId]) {
          e.stopPropagation();
          g.isolate(instances[e.instanceId].id);
        }
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        if (e.instanceId !== undefined && instances[e.instanceId]) {
          e.stopPropagation();
          g.hover(instances[e.instanceId].id);
        }
      }}
      onPointerOut={() => g.hover(null)}
    />
  );
}
