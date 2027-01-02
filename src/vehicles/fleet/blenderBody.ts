import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGLTF } from '@react-three/drei';
import { useUIStore } from '../../stores/uiStore';
import { blenderBodyUrl } from './blenderBodies';
import type { FleetPart } from './fleetTypes';

export interface BlenderBody {
  /** By generic part id, in the car's own frame. One group per material. */
  parts: Map<string, { geometry: THREE.BufferGeometry; materials: THREE.Material[] }>;
}

/** Plain float copy of a compressed mesh, moved into the car's frame. */
function unpacked(mesh: THREE.Mesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const src = mesh.geometry;
  const pos = src.getAttribute('position');
  const nor = src.getAttribute('normal');
  const p = new Float32Array(pos.count * 3);
  const n = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const turn = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).toArray(p, i * 3);
    v.fromBufferAttribute(nor, i).applyMatrix3(turn).normalize().toArray(n, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index!.array), 1));
  return g;
}

export function readBlenderBody(scene: THREE.Object3D): BlenderBody {
  scene.updateMatrixWorld(true);
  const parts: BlenderBody['parts'] = new Map();
  for (const node of scene.children) {
    const geos: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    node.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      geos.push(unpacked(mesh));
      materials.push(mesh.material as THREE.Material);
    });
    if (!geos.length) continue;
    parts.set(node.name, { geometry: mergeGeometries(geos, true), materials });
    geos.forEach((g) => g.dispose());
  }
  return { parts };
}

/** The Blender-built bodywork of a car; weak devices get the light copy. */
export function useBlenderBody(slug: string): BlenderBody {
  const low = useUIStore((s) => s.lowPolyModel);
  const { scene } = useGLTF(blenderBodyUrl(slug, low), false, true);
  const body = useMemo(() => readBlenderBody(scene), [scene]);
  useEffect(() => () => body.parts.forEach((p) => p.geometry.dispose()), [body]);
  return body;
}

/** Part geometry is drawn at the part's own position, so move the modelled shape into that frame. */
export function inPartFrame(geometry: THREE.BufferGeometry, p: FleetPart): THREE.BufferGeometry {
  const at = new THREE.Matrix4().compose(
    new THREE.Vector3(...p.pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))),
    new THREE.Vector3(1, 1, 1)
  );
  return geometry.clone().applyMatrix4(at.invert());
}

export interface BodyLook {
  paint: THREE.Material;
  glass: THREE.Material;
}

/** Paint and glass come from the app, so the colour follows the car; the rest keeps its Blender material. */
export function bodyMaterials(materials: THREE.Material[], look: BodyLook): THREE.Material[] {
  return materials.map((m) => (m.name === 'BodyPaint' ? look.paint : m.name === 'BodyGlass' ? look.glass : m));
}

/** Clear enough to see the seats, dark enough to still read as glass. */
export function createClearGlass(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color: '#0b0f12', roughness: 0.22, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 0.8, transparent: true, opacity: 0.5, depthWrite: false });
}

/** In place of paint while the x-ray shell shows the same panel. */
export const UNSEEN = new THREE.MeshBasicMaterial({ visible: false });

const SEE_THROUGH = /Glass|Screen|Lens|Dark|Trim|Lamp|Reflector|Steel/;

/** All painted panels as one shape: the x-ray shell and, with the wall ahead of the footwell, the cabin seen from the driver's seat. */
export function paintedShell(body: BlenderBody, seated = false): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  body.parts.forEach(({ geometry, materials }, id) => {
    if (seated && /roof-intake|snorkel/.test(id)) return; // it reaches down into the headroom, and no one inside would see it
    geometry.groups.forEach((g) => {
      const name = materials[g.materialIndex ?? 0].name;
      // A painted wing turns to glass with the body; a bare one stays solid, drawn on its own
      if (!seated && id.startsWith('65-') && name !== 'BodyPaint') return;
      if (SEE_THROUGH.test(name) || (name === 'BodyBulkhead' && !seated)) return;
      const one = geometry.clone();
      one.clearGroups();
      one.setIndex(Array.from(geometry.index!.array.slice(g.start, g.start + g.count)));
      geos.push(one);
    });
  });
  const shell = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  shell.setAttribute('aWindow', new THREE.BufferAttribute(new Float32Array(shell.getAttribute('position').count).fill(-1), 1));
  return shell;
}
