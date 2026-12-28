'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';

const MAX_PARTICLES = 96;

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
}

interface TrackParticlesProps {
  playerStateRef: React.MutableRefObject<VehicleDynamicState>;
  dustColor: string;
  smokeColor: string;
}

/** Lightweight instanced dust & tyre-smoke pool driven by actual slip and surface state. */
export function TrackParticles({ playerStateRef, dustColor, smokeColor }: TrackParticlesProps) {
  const dustMeshRef = useRef<THREE.InstancedMesh>(null);
  const smokeMeshRef = useRef<THREE.InstancedMesh>(null);
  const dustPool = useRef<Particle[]>([]);
  const smokePool = useRef<Particle[]>([]);
  const emitAccRef = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const initPool = () =>
      Array.from({ length: MAX_PARTICLES }, () => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 1, size: 0 }));
    dustPool.current = initPool();
    smokePool.current = initPool();
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = playerStateRef.current;
    emitAccRef.current += dt;

    const isGrass = s.surface === 'grass' && s.speedMS > 5;
    const isSmoke = s.speedMS > 7 && (s.handbrake || Math.abs(s.yawRate * s.speedMS) > 10.5);

    if (emitAccRef.current >= 0.045 && (isGrass || isSmoke)) {
      emitAccRef.current = 0;
      const fwdX = Math.sin(s.yaw);
      const fwdZ = Math.cos(s.yaw);
      const leftX = Math.cos(s.yaw);
      const leftZ = -Math.sin(s.yaw);
      const pool = isGrass ? dustPool.current : smokePool.current;
      for (const side of [-0.82, 0.82]) {
        const p = pool.find((item) => item.age >= item.life);
        if (!p) continue;
        p.x = s.x - fwdX * 1.35 + leftX * side;
        p.y = 0.22;
        p.z = s.z - fwdZ * 1.35 + leftZ * side;
        p.vx = (Math.random() - 0.5) * 1.2 - fwdX * 0.8;
        p.vy = 0.7 + Math.random() * 0.8;
        p.vz = (Math.random() - 0.5) * 1.2 - fwdZ * 0.8;
        p.age = 0;
        p.life = isGrass ? 0.65 : 0.85;
        p.size = isGrass ? 0.42 : 0.52;
      }
    }

    const updateMesh = (mesh: THREE.InstancedMesh | null, pool: Particle[]) => {
      if (!mesh) return;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = pool[i];
        if (!p || p.age >= p.life) {
          dummy.scale.set(0, 0, 0);
          dummy.position.set(0, -50, 0);
        } else {
          p.age += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const k = p.age / p.life;
          const sc = p.size * (0.6 + k * 1.9) * (1 - k * 0.45);
          dummy.position.set(p.x, p.y, p.z);
          dummy.scale.set(sc, sc * 0.65, sc);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    updateMesh(dustMeshRef.current, dustPool.current);
    updateMesh(smokeMeshRef.current, smokePool.current);
  });

  return (
    <>
      <instancedMesh ref={dustMeshRef} args={[undefined, undefined, MAX_PARTICLES]}>
        <icosahedronGeometry args={[0.5, 0]} />
        <meshBasicMaterial color={dustColor} transparent opacity={0.34} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={smokeMeshRef} args={[undefined, undefined, MAX_PARTICLES]}>
        <icosahedronGeometry args={[0.5, 0]} />
        <meshBasicMaterial color={smokeColor} transparent opacity={0.28} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
