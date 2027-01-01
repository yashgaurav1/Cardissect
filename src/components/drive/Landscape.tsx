'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader } from '@react-three/fiber';
import { PROVING_CIRCUIT } from '../../driving/trackModel';
import { fillGrass, grassGeometry, grassMaterial, grassPatches } from '../../driving/trackGrass';
import { plantWoods, woodsMaterials } from '../../driving/trackWoods';
import { publicUrl } from '../../utils/publicUrl';
import type { DriveQualityTier } from './CircuitCanvas';

const WOODS: Record<DriveQualityTier, number> = { high: 30000, balanced: 18000, performance: 8000 };
/** Blades in each patch, and how far from the viewer they stand, in metres. */
const GRASS: Record<DriveQualityTier, [number, number]> = { high: [900, 70], balanced: [480, 48], performance: [0, 0] };

export function Woods({ tier }: { tier: DriveQualityTier }) {
  const picture = useLoader(THREE.TextureLoader, publicUrl('/track/trees.webp'));
  const made = useMemo(() => {
    picture.colorSpace = THREE.SRGBColorSpace;
    picture.anisotropy = 4;
    return { geo: plantWoods(PROVING_CIRCUIT, WOODS[tier]), ...woodsMaterials(picture) };
  }, [picture, tier]);
  useEffect(() => () => { made.geo.dispose(); made.look.dispose(); made.depth.dispose(); }, [made]);
  return <mesh geometry={made.geo} material={made.look} customDepthMaterial={made.depth} castShadow={tier !== 'performance'} frustumCulled={false} />;
}

/** Blades of grass along the road, only ever drawn round the viewer. */
export function Grass({ tier }: { tier: DriveQualityTier }) {
  const [blades, reachM] = GRASS[tier];
  const made = useMemo(() => {
    if (!blades) return null;
    const reach = Math.ceil(reachM / 4);
    const all = grassPatches(PROVING_CIRCUIT);
    return { all, reach, geo: grassGeometry(blades, (reach * 2 + 1) * Math.max(...all.map((l) => l.length))), ...grassMaterial(reachM) };
  }, [blades, reachM]);
  const last = useRef(-1);
  useEffect(() => () => { made?.geo.dispose(); made?.mat.dispose(); last.current = -1; }, [made]);
  useFrame(({ camera, clock }) => {
    if (!made) return;
    made.time.value = clock.elapsedTime;
    const list = PROVING_CIRCUIT.samples;
    let [at, best] = [0, Infinity];
    list.forEach((s, i) => {
      const d = (camera.position.x - s.x) ** 2 + (camera.position.z - s.z) ** 2;
      if (d < best) [at, best] = [i, d];
    });
    if (at === last.current) return;
    last.current = at;
    fillGrass(made.geo, made.all, at, made.reach);
  }, 0.4);
  return made ? <mesh geometry={made.geo} material={made.mat} receiveShadow frustumCulled={false} /> : null;
}
