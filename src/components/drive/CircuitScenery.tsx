'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PROVING_CIRCUIT } from '../../driving/trackModel';
import { buildScenery } from '../../driving/trackScenery';
import { seeded } from '../../driving/ground';
import { leafTexture, signTexture } from '../../driving/trackTextures';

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

type Box = [w: number, h: number, d: number, x: number, y: number, z: number, turn?: number];
const boxes = (list: Box[]) => mergeGeometries(list.map(([w, h, d, x, y, z, turn = 0]) => new THREE.BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z)));
const along = (n: number, gap: number) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap);

/** Pit building on one side of the straight, stands on the other. Built in the start line's frame: x to the left, z along the road. */
function paddock() {
  const bays = along(12, 9);
  const pit = {
    wall: boxes([[13, 0.5, 112, 0, 4.15, 0], [13, 0.35, 112, 0, 8.1, 0], [0.4, 8.2, 112, -6.3, 4.1, 0], ...bays.map((z): Box => [12.6, 4, 0.5, 0, 2, z - 4.5]), [12.6, 4, 0.5, 0, 2, 54], [0.35, 1.05, 108, 13, 0.52, 0]]),
    dark: boxes([...bays.map((z): Box => [0.2, 3.9, 8.5, -3, 1.95, z]), [4.5, 0.18, 112, 8.2, 4.35, 0], ...along(13, 9).map((z): Box => [0.12, 3.6, 0.12, 6.3, 6.1, z])]),
    glass: boxes([[0.12, 3.4, 111, 5.6, 6.15, 0]]),
    lit: boxes(bays.map((z): Box => [7, 0.08, 0.5, 1.5, 3.82, z])),
    floor: boxes([[9, 0.06, 108, 1.6, 0.03, 0], [7.4, 0.04, 112, 9.4, 0.02, 0]]),
  };
  const rows = Array.from({ length: 11 }, (_, i) => i);
  const stand = {
    step: boxes([...rows.map((i): Box => [0.95, 0.5 + i * 0.42, 74, i * 0.92, (1.6 + i * 0.84) / 2 + 0.2 - 0.25 + i * 0, 0]), [0.3, 1.5, 74, -0.6, 1.1, 0]]),
    steel: boxes([...along(7, 12).flatMap((z): Box[] => [[0.34, 10.4, 0.34, 9.9, 5.2, z], [11.5, 0.3, 0.22, 4.4, 10.15, z, 0.09]]), [0.2, 0.3, 74, -1.2, 9.7, 0]]),
    roof: boxes([[12.8, 0.14, 75, 4, 10.45, 0, 0.09]]),
  };
  // Spectators: a shoulder block and a head, in the muted colours of coats
  const rand = seeded(606);
  const body = mergeGeometries([new THREE.BoxGeometry(0.42, 0.62, 0.3).translate(0, 0.31, 0), new THREE.SphereGeometry(0.13, 7, 5).translate(0, 0.76, 0)]);
  const at: THREE.Matrix4[] = [];
  const tint: THREE.Color[] = [];
  const d = new THREE.Object3D();
  for (const i of rows) for (let z = -36; z < 36; z += 0.62) {
    if (rand() > 0.62) continue;
    d.position.set(i * 0.92 - 0.05, 0.72 + i * 0.63, z + rand() * 0.2);
    d.rotation.set(0, -Math.PI / 2 + (rand() - 0.5) * 0.7, 0);
    d.scale.setScalar(0.92 + rand() * 0.16);
    d.updateMatrix();
    at.push(d.matrix.clone());
    const v = 0.04 + rand() ** 2 * 0.42;
    tint.push(new THREE.Color().setRGB(v * (0.95 + rand() * 0.15), v * 0.95, v * (0.8 + rand() * 0.3)));
  }
  return { pit, stand, crowd: { body, at, tint } };
}

export function CircuitScenery({ countdownActive }: { countdownActive: boolean }) {
  const world = useMemo(() => buildScenery(PROVING_CIRCUIT), []);
  const yard = useMemo(() => paddock(), []);
  const geo = useMemo(() => ({
    post: new THREE.BoxGeometry(0.09, 1.2, 0.07),
    tyre: new THREE.TorusGeometry(0.24, 0.1, 8, 14).rotateX(Math.PI / 2),
    mesh: new THREE.PlaneGeometry(4.02, 3.1).rotateY(Math.PI / 2),
    fencePost: new THREE.BoxGeometry(0.07, 3.1, 0.07),
  }), []);
  const mat = useMemo(() => {
    const leaves = leafTexture();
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
      leaf: new THREE.MeshPhysicalMaterial({ specularIntensity: 0, map: leaves, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.95 }),
      bark: std('#3b3027', 0.95), steel: std('#77797b', 0.45, 0.7), tyre: std('#171615', 0.92), net: new THREE.MeshStandardMaterial({ map: net, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6, metalness: 0.5 }),
      wall: std('#8a857b', 0.85), dark: std('#242220', 0.7, 0.2), glass: std('#1b2024', 0.08, 0.6), pale: std('#8d8a83', 0.9), coat: std('#ffffff', 0.9),
      lit: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffe7c4', emissiveIntensity: 2.2 }),
      name: new THREE.MeshStandardMaterial({ map: signTexture('CarDissect Proving Circuit', '#171614', '#ece7db'), roughness: 0.6 }),
      go: new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffffff', emissiveIntensity: 1 }),
      leaves, netMap: net,
    };
  }, []);
  const signs = useMemo(() => Object.fromEntries(['150', '100', '50'].map((t) => [t, new THREE.MeshStandardMaterial({ map: signTexture(t, '#e6e0d2', '#171614', 128, 128, 84), roughness: 0.7 })])), []);
  useEffect(() => () => {
    world.dispose();
    Object.values(geo).forEach((g) => g.dispose());
    [...Object.values(yard.pit), ...Object.values(yard.stand), yard.crowd.body].forEach((g) => g.dispose());
    [...Object.values(mat), ...Object.values(signs)].forEach((m) => { if ('map' in m) (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); });
  }, [world, geo, yard, mat, signs]);
  useEffect(() => { mat.go.emissive.set(countdownActive ? '#ff2a16' : '#f4ecd8'); mat.go.emissiveIntensity = countdownActive ? 5 : 1.4; }, [countdownActive, mat]);

  const start = PROVING_CIRCUIT.samples[0];
  const yaw = Math.atan2(start.tx, start.tz);
  return (
    <group>
      {world.trees.map((t, i) => (
        <React.Fragment key={i}>
          <Many geometry={t.leaves} material={mat.leaf} at={t.at} tint={t.tint} cast />
          <Many geometry={t.trunk} material={mat.bark} at={t.at} cast />
        </React.Fragment>
      ))}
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

        {/* Garages to the right of the road, stands to the left */}
        <group position={[-29, -0.04, 4]}>
          <mesh geometry={yard.pit.wall} material={mat.wall} castShadow receiveShadow />
          <mesh geometry={yard.pit.dark} material={mat.dark} castShadow receiveShadow />
          <mesh geometry={yard.pit.glass} material={mat.glass} />
          <mesh geometry={yard.pit.lit} material={mat.lit} />
          <mesh geometry={yard.pit.floor} material={mat.pale} receiveShadow />
        </group>
        {[-58, 30].map((z) => (
          <group key={z} position={[16.5, -0.1, z]}>
            <mesh geometry={yard.stand.step} material={mat.wall} castShadow receiveShadow />
            <mesh geometry={yard.stand.steel} material={mat.steel} castShadow />
            <mesh geometry={yard.stand.roof} material={mat.dark} castShadow />
            <Many geometry={yard.crowd.body} material={mat.coat} at={yard.crowd.at} tint={yard.crowd.tint} />
          </group>
        ))}
      </group>
    </group>
  );
}
