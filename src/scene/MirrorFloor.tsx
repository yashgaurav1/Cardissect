'use client';

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { MeshReflectorMaterial } from '@react-three/drei';

/** Polished dark floor: a soft, fading mirror of the car, as in the studio pictures. */
export function MirrorFloor({ radius }: { radius: number }) {
  const fade = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.55, '#8a8a8a');
    g.addColorStop(1, '#000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => fade.dispose(), [fade]);
  return (
    <mesh position={[0, -0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-5} raycast={() => null} name="Studio_MirrorFloor">
      <planeGeometry args={[radius * 2, radius * 2]} />
      <MeshReflectorMaterial
        resolution={768} mirror={1} mixStrength={1.5} mixBlur={1} blur={[260, 90]} depthScale={0}
        color="#8f8a82" metalness={0} roughness={0.85} envMapIntensity={0} alphaMap={fade} transparent depthWrite={false}
      />
    </mesh>
  );
}
