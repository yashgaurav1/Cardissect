'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { isLightStudio, useUIStore } from '../stores/uiStore';
import { isShown } from '../scene/visibleHits';

const prefix = (id: string) => id.split('-').slice(0, 3).join('-');

/** Systems drawn from systems/*.glb. Their hidden stand-in lookalikes must never be used as the selection. */
const BATCHED_SYSTEM = /^(20|30|35|40|45|50|55|60|70)-/;

/** Grows the outline along the surface normals. Scaling would move it, as vertices are in car coordinates. */
function outlineShell(material: THREE.MeshBasicMaterial, width: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineWidth = width;
    shader.vertexShader = `uniform float uOutlineWidth;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      'vec3 transformed = position + normal * uOutlineWidth;'
    );
  };
  return material;
}

/** The outline marks the selection, so the glow stays faint: more than this tints dark parts tan.
 * Real material palette per part prefix so EVERY selected part keeps its authentic appearance under its halo outline. */
function nativeLookForPart(id: string | null): THREE.MeshStandardMaterialParameters {
  if (!id) return { color: '#9C9890', roughness: 0.4, metalness: 0.5 };
  if (id.startsWith('50-20-')) return { color: '#C41E18', roughness: 0.22, metalness: 0.20, emissive: '#FF3B28', emissiveIntensity: 0.32 };
  if (id.startsWith('50-10-')) return { color: '#5A5752', roughness: 0.54, metalness: 0.32, emissive: '#B08D57', emissiveIntensity: 0.02 };
  if (id.startsWith('55-10-')) return { color: '#B8B0A2', roughness: 0.26, metalness: 0.85, emissive: '#B08D57', emissiveIntensity: 0.02 };
  if (id.startsWith('55-20-')) return { color: '#18191B', roughness: 0.90, metalness: 0.0, emissive: '#B08D57', emissiveIntensity: 0.02 };
  if (id.startsWith('55-30-')) return { color: '#A61E18', roughness: 0.22, metalness: 0.84, emissive: '#FF3B28', emissiveIntensity: 0.25 };
  if (id.startsWith('35-')) return { color: '#A89B8C', roughness: 0.32, metalness: 0.82, emissive: '#B08D57', emissiveIntensity: 0.02 };
  if (id.startsWith('20-')) return { color: '#9E9A94', roughness: 0.42, metalness: 0.72, emissive: '#B08D57', emissiveIntensity: 0.02 };
  if (/^40-.*spring/.test(id)) return { color: '#D4A418', roughness: 0.34, metalness: 0.42, emissive: '#B08D57', emissiveIntensity: 0.02 };
  if (/^40-.*damper/.test(id)) return { color: '#3A3A3D', roughness: 0.34, metalness: 0.6, emissive: '#B08D57', emissiveIntensity: 0.02 };
  if (id.startsWith('40-')) return { color: '#8E8A84', roughness: 0.36, metalness: 0.78, emissive: '#B08D57', emissiveIntensity: 0.02 };
  return { color: '#A6A096', roughness: 0.38, metalness: 0.55, emissive: '#B08D57', emissiveIntensity: 0.02 };
}

/**
 * Draws the selected part of a batched 911 system on its own, preserving its real material
 * and adding a subtle glowing halo outline (same mechanism for every part, not just calipers).
 */
export function SelectedPart({ partId, onClear }: { partId: string | null; onClear: () => void }) {
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const isWhite = isLightStudio(useUIStore((s) => s.studioBackdrop));
  const isCaliper = !!partId && partId.startsWith('50-20-');
  const material = useMemo(() => new THREE.MeshStandardMaterial(nativeLookForPart(partId)), [partId]);
  const outlineWidth = useRef({ value: 0.002 });
  const outlineMaterial = useMemo(
    () =>
      outlineShell(new THREE.MeshBasicMaterial({
        color: isCaliper ? '#FF5A40' : isWhite ? '#B08D57' : '#D4B785',
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }), outlineWidth.current),
    [isCaliper, isWhite]
  );
  useEffect(() => () => {
    material.dispose();
    outlineMaterial.dispose();
  }, [material, outlineMaterial]);

  const [found, setFound] = useState<{ id: string; sources: THREE.Mesh[] } | null>(null);
  const sources = useMemo(() => (found && found.id === partId ? found.sources : []), [found, partId]);
  const geometries = useMemo(
    () => sources.map((s) => {
      const g = s.geometry.clone();
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      return g;
    }),
    [sources]
  );
  useEffect(() => {
    let radius = 0;
    for (const g of geometries) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      radius = Math.max(radius, g.boundingSphere?.radius ?? 0);
    }
    outlineWidth.current.value = THREE.MathUtils.clamp(radius * 0.014, 0.0006, 0.004);
  }, [geometries]);
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);
  useEffect(() => { invalidate(); }, [partId, isWhite, invalidate]);

  useFrame(() => {
    const g = group.current;
    if (!g?.parent || !partId) return;
    // System files load on demand: keep looking until the part exists.
    if (!sources.length) {
      const hits: THREE.Mesh[] = [];
      let drawn = false;
      g.parent.traverse((o) => {
        const m = o as THREE.Mesh;
        const id = m.userData?.partId as string | undefined;
        if (!m.isMesh || !id || g.children.includes(m)) return;
        const match = id === partId || m.userData.aliasId === partId || (/^5[05]-/.test(id) && prefix(id) === prefix(partId));
        if (!match) return;
        if (isShown(m)) drawn = true;
        else if (m.geometry.userData.batchProxy || !BATCHED_SYSTEM.test(partId)) hits.push(m);
      });
      if (hits.length && !drawn) setFound({ id: partId, sources: hits });
      return;
    }
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    g.children.forEach((c, i) => {
      if (!sources[i]) return;
      sources[i].updateWorldMatrix(true, false);
      c.matrix.multiplyMatrices(inv, sources[i].matrixWorld);
      c.updateMatrixWorld(true);
    });
  });

  return (
    <group ref={group} name="Selected_Part">
      {geometries.map((geo, i) => (
        <mesh key={geo.uuid} name={partId ?? undefined} userData={{ partId, id: i }} geometry={geo} material={material} matrixAutoUpdate={false} onClick={(e) => { e.stopPropagation(); onClear(); }}>
          <mesh geometry={geo} material={outlineMaterial} raycast={() => null} />
        </mesh>
      ))}
    </group>
  );
}
