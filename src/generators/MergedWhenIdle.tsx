'use client';

import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGenerator } from './GeneratorKit';
import { isShown } from '../scene/visibleHits';

/** Layer for meshes that are picked (raycast) but not drawn; the canvas raycaster enables it. */
export const PICK_ONLY_LAYER = 5;

/**
 * Draws a group of small static part meshes as one mesh per material while nothing in the scene is
 * selected, hovered or isolated, at Outside and Body off (below Systems nothing explodes, so the
 * layout is static). The part meshes stay in the scene on a pick-only layer, so clicks and hover
 * still reach each part; the moment anything is hovered or selected the parts draw individually
 * again for highlighting. Cuts the 911's Body off frame (and its contact-shadow bake) by ~45 draws.
 */
export function MergedWhenIdle({ children }: { children: React.ReactNode }) {
  const g = useGenerator();
  const invalidate = useThree((s) => s.invalidate);
  const ref = useRef<THREE.Group>(null);
  const active = g.level <= 1 && g.explode === 0 && !g.selectedPartId && !g.isolatedPartId && !g.hoveredPartId;

  useLayoutEffect(() => {
    const root = ref.current;
    if (!active || !root) return;
    root.updateMatrixWorld(true);
    const toLocal = root.matrixWorld.clone().invert();
    const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const parts: THREE.Mesh[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.userData?.partId || !isShown(m) || Array.isArray(m.material)) return;
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', src.getAttribute('position'));
      if (src.getAttribute('normal')) geo.setAttribute('normal', src.getAttribute('normal'));
      else geo.computeVertexNormals();
      geo.applyMatrix4(toLocal.clone().multiply(m.matrixWorld));
      if (!byMaterial.has(m.material)) byMaterial.set(m.material, []);
      byMaterial.get(m.material)!.push(geo);
      parts.push(m);
    });
    if (parts.length < 2) return;

    const merged: THREE.Mesh[] = [];
    byMaterial.forEach((geos, mat) => {
      const geo = mergeGeometries(geos);
      geos.forEach((x) => x.dispose());
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'MergedWhenIdle';
      mesh.raycast = () => {}; // picking goes to the part meshes on the pick-only layer
      merged.push(mesh);
      root.add(mesh);
    });
    parts.forEach((m) => m.layers.set(PICK_ONLY_LAYER));
    invalidate();

    return () => {
      parts.forEach((m) => m.layers.set(0));
      merged.forEach((mesh) => {
        root.remove(mesh);
        mesh.geometry.dispose();
      });
      invalidate();
    };
  }, [active, invalidate]);

  return <group ref={ref}>{children}</group>;
}
