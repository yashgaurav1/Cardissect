'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { isLightStudio, useUIStore } from '../stores/uiStore';
import { selectedLook } from '../scene/selectedLook';
import { isShown } from '../scene/visibleHits';

const prefix = (id: string) => id.split('-').slice(0, 3).join('-');

/**
 * Draws the selected part of a batched 911 system on its own, solid, while the batches turn see-through.
 * Batches keep only a hidden stand-in mesh per part, so this copies its shape and follows its position.
 */
export function SelectedPart({ partId, onClear }: { partId: string | null; onClear: () => void }) {
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const isWhite = isLightStudio(useUIStore((s) => s.studioBackdrop));
  const material = useMemo(() => new THREE.MeshStandardMaterial(selectedLook(isWhite)), [isWhite]);
  useEffect(() => () => material.dispose(), [material]);

  const [found, setFound] = useState<{ id: string; sources: THREE.Mesh[] } | null>(null);
  const sources = useMemo(() => (found && found.id === partId ? found.sources : []), [found, partId]);
  const geometries = useMemo(
    () => sources.map((s) => {
      const g = (s.geometry.index ? s.geometry.toNonIndexed() : s.geometry.clone()) as THREE.BufferGeometry;
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      return g;
    }),
    [sources]
  );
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
        else hits.push(m);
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
        <mesh key={geo.uuid} name={partId ?? undefined} userData={{ partId, id: i }} geometry={geo} material={material} matrixAutoUpdate={false} onClick={(e) => { e.stopPropagation(); onClear(); }} />
      ))}
    </group>
  );
}
