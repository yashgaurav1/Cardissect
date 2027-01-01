'use client';

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { StudioBackdrop } from '../stores/uiStore';

/** Floor, the soft glow where it meets the wall, and the ceiling. */
const ROOMS: Record<StudioBackdrop, [string, string, string]> = {
  white: ['#E9E6DF', '#FBFAF8', '#F1EFEA'],
  neutral: ['#BFBCB4', '#DEDCD6', '#C6C3BB'],
  dark: ['#12110F', '#35302A', '#0E0D0B'],
  dramatic: ['#0A0A0B', '#201E1C', '#070708'],
};

const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The studio around the car: one seamless sweep from the floor into a wall that is lit low down, like a photographer's cove. */
export function StudioRoom({ backdrop, lifted = false }: { backdrop: StudioBackdrop; /** Lighter walls in the dark studio, so dark parts stand out when the car is open. */ lifted?: boolean }) {
  const geometry = useMemo(() => {
    const g = new THREE.SphereGeometry(40, 48, 96);
    const pos = g.getAttribute('position');
    const [floor, glow, ceiling] = ROOMS[backdrop].map((c) => new THREE.Color(c).multiplyScalar(lifted && (backdrop === 'dark' || backdrop === 'dramatic') ? 2.1 : 1));
    const colour = new Float32Array(pos.count * 3);
    const mix = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const up = pos.getY(i) / 40;
      if (up < 0) mix.copy(floor).lerp(glow, smooth(-0.34, 0, up));
      else mix.copy(glow).lerp(ceiling, smooth(0, 0.3, up));
      mix.toArray(colour, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    return g;
  }, [backdrop, lifted]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} renderOrder={-10} raycast={() => null} name="Studio_Room">
      <meshBasicMaterial vertexColors dithering side={THREE.BackSide} depthWrite={false} toneMapped={false} fog={false} />
    </mesh>
  );
}
