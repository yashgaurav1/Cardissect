import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useUIStore } from '../../stores/uiStore';
import { inPartFrame, readBlenderBody, type BlenderBody } from './blenderBody';
import { mechanicsUrl } from './blenderBodies';
import { normalizeGeometryForBatch } from './fleetBatches';
import { buildShape } from './fleetGeometry';
import type { FleetMaterials } from './fleetMaterials';
import type { FleetPart } from './fleetTypes';

export interface BlenderMechanics {
  /** By generic part id, in the car's own frame, with each point's colour and surface written into it. */
  parts: Map<string, THREE.BufferGeometry>;
  ids: ReadonlySet<string>;
}

/** What the batch's shared material shows on a part that has no surface of its own. */
const PLAIN = { metalness: 0.54, roughness: 0.4 };

function paintPoints(g: THREE.BufferGeometry, from: number, to: number, colour: THREE.Color, metalness: number, roughness: number) {
  const c = g.getAttribute('color') as THREE.BufferAttribute;
  const s = g.getAttribute('surf') as THREE.BufferAttribute;
  for (let i = from; i < to; i++) {
    c.setXYZ(i, colour.r, colour.g, colour.b);
    s.setXY(i, metalness, roughness);
  }
}

function addSurface(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

/** Writes each material into the points that use it, so the whole car still draws in one batch. */
export function readMechanics(body: BlenderBody): BlenderMechanics {
  const parts = new Map<string, THREE.BufferGeometry>();
  body.parts.forEach(({ geometry, materials }, id) => {
    const g = addSurface(geometry);
    const index = g.index!.array;
    for (const group of g.groups) {
      const m = materials[group.materialIndex ?? 0] as THREE.MeshStandardMaterial;
      // Materials never share points: every mesh was appended whole
      let from = Infinity;
      let to = 0;
      for (let i = group.start; i < group.start + group.count; i++) {
        from = Math.min(from, index[i]);
        to = Math.max(to, index[i] + 1);
      }
      paintPoints(g, from, to, m.color, m.metalness, m.roughness);
    }
    g.clearGroups();
    parts.set(id, g);
  });
  return { parts, ids: new Set(parts.keys()) };
}

/** A car's own engine, gearbox, suspension and the rest; weak devices get the light copy. */
export function useBlenderMechanics(slug: string): BlenderMechanics {
  const low = useUIStore((s) => s.lowPolyModel);
  const { scene } = useGLTF(mechanicsUrl(slug, low), false, true);
  const made = useMemo(() => readMechanics(readBlenderBody(scene)), [scene]);
  useEffect(() => () => made.parts.forEach((g) => g.dispose()), [made]);
  return made;
}

/** The modelled shape of a part, or its generic one where there is none, ready for a shared batch. */
export function mechanicsInPartFrame(mechanics: BlenderMechanics, p: FleetPart): THREE.BufferGeometry {
  const made = mechanics.parts.get(p.genericId ?? p.id);
  if (made) return inPartFrame(made, p);
  const g = addSurface(normalizeGeometryForBatch(buildShape(p.shape)));
  paintPoints(g, 0, g.getAttribute('position').count, new THREE.Color(1, 1, 1), PLAIN.metalness, PLAIN.roughness);
  return g;
}

/** Lets the shared materials read the colour and surface written into each point. */
export function dressForMechanics(materials: FleetMaterials): void {
  materials.solid.vertexColors = true;
  materials.dim.vertexColors = true;
  if (materials.dim.color.getHex() !== 0xffffff) { // light backdrop: darker edges, or the casings vanish into it
    materials.dim.color.set('#3a3834');
    materials.dim.opacity = 0.42;
  }
  materials.solid.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 surf;\nvarying vec2 vSurf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSurf;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.x;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.y;');
  };
  // Cast parts have many walls one behind another: clear where they face you and drawn at the edges, or they pile up to white
  materials.dim.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a *= 0.1 + 1.7 * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.5);\n#include <opaque_fragment>'
    );
  };
  materials.dim.customProgramCacheKey = () => 'fleet-mechanics-dim';
  materials.solid.customProgramCacheKey = () => 'fleet-mechanics';
}
