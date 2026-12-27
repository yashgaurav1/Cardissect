'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PROVING_CIRCUIT } from '../../driving/trackModel';
import { ENV_COLORS } from '../../driving/trackMaterials';
import { buildTrackScenery } from '../../driving/trackScenery';

interface CircuitSceneryProps {
  countdownActive: boolean;
}

export function CircuitScenery({ countdownActive }: CircuitSceneryProps) {
  const scenery = useMemo(() => buildTrackScenery(PROVING_CIRCUIT), []);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const tyreRef = useRef<THREE.InstancedMesh>(null);
  const postRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (trunkRef.current) {
      scenery.treeTrunks.forEach((m, i) => trunkRef.current!.setMatrixAt(i, m));
      trunkRef.current.instanceMatrix.needsUpdate = true;
    }
    if (canopyRef.current) {
      scenery.treeCanopies.forEach((m, i) => canopyRef.current!.setMatrixAt(i, m));
      canopyRef.current.instanceMatrix.needsUpdate = true;
    }
    if (tyreRef.current) {
      scenery.tyreStacks.forEach((m, i) => tyreRef.current!.setMatrixAt(i, m));
      tyreRef.current.instanceMatrix.needsUpdate = true;
    }
    if (postRef.current) {
      scenery.lightPosts.forEach((m, i) => postRef.current!.setMatrixAt(i, m));
      postRef.current.instanceMatrix.needsUpdate = true;
    }
    return () => scenery.dispose();
  }, [scenery]);

  const sp0 = PROVING_CIRCUIT.samples[0];
  const gantryYaw = Math.atan2(sp0.tx, sp0.tz);

  return (
    <group>
      {/* Start / Finish Timing Gantry */}
      <group position={[sp0.x, 0, sp0.z]} rotation={[0, gantryYaw, 0]}>
        <mesh position={[-9.2, 3.4, 0]} castShadow>
          <boxGeometry args={[0.55, 6.8, 0.55]} />
          <meshStandardMaterial color={ENV_COLORS.gantrySteel} roughness={0.5} metalness={0.6} />
        </mesh>
        <mesh position={[9.2, 3.4, 0]} castShadow>
          <boxGeometry args={[0.55, 6.8, 0.55]} />
          <meshStandardMaterial color={ENV_COLORS.gantrySteel} roughness={0.5} metalness={0.6} />
        </mesh>
        <mesh position={[0, 6.4, 0]} castShadow>
          <boxGeometry args={[19.2, 1.35, 0.7]} />
          <meshStandardMaterial color={ENV_COLORS.gantrySteel} roughness={0.45} metalness={0.55} />
        </mesh>
        <mesh position={[0, 6.4, -0.37]}>
          <planeGeometry args={[12.5, 1.1]} />
          <meshStandardMaterial map={scenery.gantryBannerTex} roughness={0.4} />
        </mesh>
        <mesh position={[0, 6.4, 0.37]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[12.5, 1.1]} />
          <meshStandardMaterial map={scenery.gantryBannerTex} roughness={0.4} />
        </mesh>
        {/* Gantry start lights */}
        {[-2.4, -1.2, 0, 1.2, 2.4].map((lx) => (
          <mesh key={lx} position={[lx, 5.55, -0.36]}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial
              color={countdownActive ? ENV_COLORS.countdownRed : ENV_COLORS.raceGreen}
              emissive={countdownActive ? ENV_COLORS.countdownRed : ENV_COLORS.raceGreen}
              emissiveIntensity={2.2}
            />
          </mesh>
        ))}
      </group>

      {/* Pit Complex & Garages (left of main straight) */}
      <group position={[-20, 0, -20]}>
        <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.5, 6.4, 118]} />
          <meshStandardMaterial color={ENV_COLORS.pitBuilding} roughness={0.78} metalness={0.18} />
        </mesh>
        <mesh position={[5.8, 6.1, 0]} castShadow>
          <boxGeometry args={[4.2, 0.35, 120]} />
          <meshStandardMaterial color={ENV_COLORS.pitCanopy} roughness={0.45} metalness={0.55} />
        </mesh>
        {[-45, -30, -15, 0, 15, 30, 45].map((bz) => (
          <mesh key={bz} position={[4.78, 1.85, bz]}>
            <boxGeometry args={[0.12, 3.6, 8.2]} />
            <meshStandardMaterial color={ENV_COLORS.pitBay} roughness={0.9} />
          </mesh>
        ))}
        {/* Pit lane separator wall */}
        <mesh position={[9.2, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.45, 1.1, 126]} />
          <meshStandardMaterial color={ENV_COLORS.pitWall} roughness={0.72} />
        </mesh>
      </group>

      {/* Covered Spectator Grandstand with Steel Support Columns (right of main straight) */}
      <group position={[22, 0, -30]}>
        <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.5, 4.4, 72]} />
          <meshStandardMaterial color={ENV_COLORS.grandstandBase} roughness={0.82} />
        </mesh>
        <mesh position={[-1.4, 3.8, 0]} rotation={[0, 0, 0.28]} castShadow>
          <boxGeometry args={[7.2, 0.6, 70]} />
          <meshStandardMaterial color={ENV_COLORS.grandstandSeats} roughness={0.75} />
        </mesh>
        <mesh position={[-1.2, 7.6, 0]} rotation={[0, 0, -0.14]} castShadow>
          <boxGeometry args={[10.5, 0.32, 73]} />
          <meshStandardMaterial color={ENV_COLORS.pitCanopy} roughness={0.45} metalness={0.5} />
        </mesh>
        {[-32, -16, 0, 16, 32].map((cz) => (
          <mesh key={cz} position={[3.2, 4.0, cz]} castShadow>
            <boxGeometry args={[0.35, 8.0, 0.35]} />
            <meshStandardMaterial color={ENV_COLORS.gantrySteel} roughness={0.45} metalness={0.6} />
          </mesh>
        ))}
      </group>

      {/* Braking Distance Marker Boards */}
      {scenery.brakeBoards.map((b, idx) => (
        <group key={idx} position={b.pos} rotation={[0, b.yaw, 0]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.95, 0.95, 0.08]} />
            <meshStandardMaterial map={b.labelTex} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.75, 0]}>
            <boxGeometry args={[0.08, 0.9, 0.08]} />
            <meshStandardMaterial color={ENV_COLORS.gantrySteel} />
          </mesh>
        </group>
      ))}

      {/* Instanced Perimeter Trees (organic broadleaf icosahedron canopies) */}
      <instancedMesh ref={trunkRef} args={[undefined, undefined, scenery.treeTrunks.length]} castShadow>
        <cylinderGeometry args={[0.22, 0.38, 3.2, 7]} />
        <meshStandardMaterial color={ENV_COLORS.trunk} roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={canopyRef} args={[undefined, undefined, scenery.treeCanopies.length]} castShadow>
        <icosahedronGeometry args={[2.25, 1]} />
        <meshStandardMaterial color={ENV_COLORS.canopy} roughness={0.88} flatShading />
      </instancedMesh>

      {/* Instanced Corner Tyre Stacks */}
      <instancedMesh ref={tyreRef} args={[undefined, undefined, scenery.tyreStacks.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.68, 0.68, 0.85, 12]} />
        <meshStandardMaterial color={ENV_COLORS.tyreStack} roughness={0.9} />
      </instancedMesh>

      {/* Instanced Trackside Light Posts */}
      <instancedMesh ref={postRef} args={[undefined, undefined, scenery.lightPosts.length]} castShadow>
        <cylinderGeometry args={[0.09, 0.14, 6.4, 8]} />
        <meshStandardMaterial color={ENV_COLORS.lightPost} roughness={0.45} metalness={0.6} />
      </instancedMesh>
    </group>
  );
}
