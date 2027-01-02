'use client';

import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PROVING_CIRCUIT } from '../../driving/trackModel';
import { buildScenery } from '../../driving/trackScenery';
import { signTexture } from '../../driving/trackTextures';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';
import type { DriveQualityTier } from './CircuitCanvas';
import { Paddock } from './Paddock';

function Many({ geometry, material, at, tint, cast }: { geometry: THREE.BufferGeometry; material: THREE.Material; at: THREE.Matrix4[]; tint?: THREE.Color[]; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    at.forEach((x, i) => { m.setMatrixAt(i, x); if (tint) m.setColorAt(i, tint[i]); });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [at, tint]);
  return <instancedMesh ref={ref} args={[geometry, material, at.length]} castShadow={cast} receiveShadow frustumCulled={false} />;
}

export function CircuitScenery({ countdownActive, tier, stateRef }: { countdownActive: boolean; tier: DriveQualityTier; stateRef: React.MutableRefObject<VehicleDynamicState> }) {
  const world = useMemo(() => buildScenery(PROVING_CIRCUIT), []);
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const geo = useMemo(() => ({
    post: new THREE.BoxGeometry(0.09, 1.2, 0.07),
    tyre: new THREE.TorusGeometry(0.24, 0.1, 8, 14).rotateX(Math.PI / 2),
    mesh: new THREE.PlaneGeometry(4.02, 3.1).rotateY(Math.PI / 2),
    fencePost: new THREE.BoxGeometry(0.07, 3.1, 0.07),
  }), []);
  const mat = useMemo(() => {
    const wire = document.createElement('canvas');
    wire.width = wire.height = 64;
    const c = wire.getContext('2d')!;
    c.strokeStyle = 'rgba(150,150,148,0.75)';
    c.lineWidth = 2;
    c.strokeRect(0, 0, 64, 64);
    const net = new THREE.CanvasTexture(wire);
    net.wrapS = net.wrapT = THREE.RepeatWrapping;
    net.repeat.set(26, 20);
    const std = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    return {
      steel: std('#77797b', 0.45, 0.7), tyre: std('#171615', 0.92), net: new THREE.MeshStandardMaterial({ map: net, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6, metalness: 0.5 }),
      dark: std('#242220', 0.7, 0.2),
      name: new THREE.MeshStandardMaterial({ map: signTexture('CarDissect Proving Circuit', '#171614', '#ece7db'), roughness: 0.6 }),
      go: new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffffff', emissiveIntensity: 1 }),
      netMap: net,
    };
  }, []);
  const signs = useMemo(() => Object.fromEntries(['150', '100', '50'].map((t) => [t, new THREE.MeshStandardMaterial({ map: signTexture(t, '#e6e0d2', '#171614', 128, 128, 84), roughness: 0.7 })])), []);
  useEffect(() => () => {
    Object.values(geo).forEach((g) => g.dispose());
    [...Object.values(mat), ...Object.values(signs)].forEach((m) => { if ('map' in m) (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); });
  }, [geo, mat, signs]);
  useEffect(() => { mat.go.emissive.set(countdownActive ? '#ff2a16' : '#f4ecd8'); mat.go.emissiveIntensity = countdownActive ? 5 : 1.4; }, [countdownActive, mat]);

  const start = PROVING_CIRCUIT.samples[0];
  const yaw = Math.atan2(start.tx, start.tz);
  return (
    <group>
      <Many geometry={geo.post} material={mat.steel} at={world.posts} />
      <Many geometry={geo.tyre} material={mat.tyre} at={world.tyres} cast />
      <Many geometry={geo.mesh} material={mat.net} at={world.fence} />
      <Many geometry={geo.fencePost} material={mat.steel} at={world.fence} />
      {world.boards.map((b, i) => (
        <group key={i} matrix={b.at} matrixAutoUpdate={false}>
          <mesh material={signs[b.label]} rotation={[0, Math.PI, 0]} castShadow><boxGeometry args={[0.9, 0.9, 0.06]} /></mesh>
          <mesh material={mat.steel} position={[0, -0.75, 0]}><boxGeometry args={[0.07, 0.7, 0.05]} /></mesh>
        </group>
      ))}

      <group position={[start.x, start.y, start.z]} rotation={[0, yaw, 0]}>
        {/* Start gantry */}
        {[-1, 1].map((s) => <mesh key={s} material={mat.dark} position={[s * 12.4, 3.5, 0]} castShadow><boxGeometry args={[0.5, 7, 0.5]} /></mesh>)}
        <mesh material={mat.dark} position={[0, 6.6, 0]} castShadow><boxGeometry args={[25.3, 1.25, 0.6]} /></mesh>
        <mesh material={mat.name} position={[0, 6.6, -0.32]} rotation={[0, Math.PI, 0]}><planeGeometry args={[9.6, 1.2]} /></mesh>
        {[-1.6, -0.8, 0, 0.8, 1.6].map((x) => <mesh key={x} material={mat.go} position={[x, 5.72, -0.2]}><sphereGeometry args={[0.17, 14, 10]} /></mesh>)}

        <Suspense fallback={null}><Paddock tier={tier} stateRef={stateRef} still={still} /></Suspense>
      </group>
    </group>
  );
}
