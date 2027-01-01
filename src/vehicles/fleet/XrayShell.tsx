'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface XrayShellProps {
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  level: number;
  reducedMotion: boolean;
  /** Out of the way while seated inside, or while one part is being looked at. */
  hidden: boolean;
}

/** The see-through body. It fades rather than snapping: it dissolves in for Body off and lifts away for Systems. */
export function XrayShell({ geometry, material, level, reducedMotion, hidden }: XrayShellProps) {
  const [on, setOn] = useState(level === 1);
  const mesh = useRef<THREE.Mesh | null>(null);
  const alpha = useRef(level === 1 ? 1 : 0);
  useEffect(() => { if (level === 1) setOn(true); }, [level]);
  useFrame((state, delta) => {
    const want = level === 1 ? 1 : 0;
    const next = reducedMotion ? want : THREE.MathUtils.damp(alpha.current, want, 5, Math.min(delta, 0.05));
    alpha.current = Math.abs(next - want) < 0.01 ? want : next;
    material.uniforms.uOpacity.value = 0.5 * alpha.current;
    if (mesh.current) mesh.current.position.y = level >= 2 ? (1 - alpha.current) * 0.7 : 0;
    if (alpha.current !== want) state.invalidate();
    else if (want === 0 && on) setOn(false);
  });
  if (hidden || !(on || level === 1)) return null;
  return <mesh ref={mesh} name="Xray_Shell" geometry={geometry} material={material} raycast={() => null} />;
}
