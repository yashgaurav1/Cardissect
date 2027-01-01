'use client';

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { VehicleDynamicState } from '../../driving/vehicleState';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';

const MARKS = 1400;
const PUFFS = 150;
type StateRef = React.MutableRefObject<VehicleDynamicState>;
type Cfg = Pick<DrivingVehicleConfig, 'wheelbaseM' | 'frontWeightPct' | 'trackFrontM' | 'trackRearM'>;

/** Where a wheel meets the road. `k`: front left, front right, rear left, rear right. */
function wheelSpot(s: VehicleDynamicState, cfg: Cfg, k: number): [number, number, number] {
  const front = k < 2;
  const along = front ? cfg.wheelbaseM * (1 - cfg.frontWeightPct / 100) : (-cfg.wheelbaseM * cfg.frontWeightPct) / 100;
  const left = ((front ? cfg.trackFrontM : cfg.trackRearM) / 2) * (k % 2 ? -1 : 1);
  const [f0, f1] = [Math.sin(s.yaw), Math.cos(s.yaw)];
  return [s.x + f0 * along + f1 * left, s.y + Math.sin(s.slopeRad) * along, s.z + f1 * along - f0 * left];
}

/** How dark a mark each wheel leaves, 0..1. */
const mark = (s: VehicleDynamicState, k: number): number => {
  if (s.speedMS < 2.5) return 0;
  const slip = k < 2 ? s.slipFront : s.slipRear;
  const slide = Math.max(0, slip - 1.05) * 0.8 + (s.handbrake && k > 1 ? 0.8 : 0) + (s.absActive ? 0.3 : 0) + (s.tcActive && k > 1 && s.speedMS < 16 ? 0.35 : 0);
  return s.surface === 'grass' ? 0 : Math.min(1, slide);
};

/** Rubber left on the road by sliding wheels, and the smoke or dust they throw up. */
export function TyreEffects({ stateRef, cfg }: { stateRef: StateRef; cfg: Cfg }) {
  const marks = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MARKS * 12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MARKS * 16), 4).setUsage(THREE.DynamicDrawUsage));
    const idx = new Uint32Array(MARKS * 6);
    for (let i = 0; i < MARKS; i++) idx.set([0, 1, 2, 1, 3, 2].map((v) => v + i * 4), i * 6);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return { g, next: 0, last: [null, null, null, null] as ({ l: THREE.Vector3; r: THREE.Vector3; c: THREE.Vector3; a: number } | null)[] };
  }, []);
  const puffs = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFFS * 3).fill(-999), 3));
    g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3)); // size, alpha, dust
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { tall: { value: 900 } },
      vertexShader: 'attribute vec3 look; varying vec3 vLook; uniform float tall; void main(){ vLook = look; vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(520.0, look.x * tall * projectionMatrix[1][1] * 0.5 / max(0.5, -p.z)); }',
      fragmentShader: 'varying vec3 vLook; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = vLook.y * smoothstep(1.0, 0.0, d); if (a < 0.004) discard; gl_FragColor = vec4(mix(vec3(0.62,0.61,0.59), vec3(0.34,0.28,0.19), min(vLook.z, 1.0)), a); if (vLook.z > 1.5) gl_FragColor = vec4(6.0, 2.6, 0.7, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    return { g, m, list: Array.from({ length: PUFFS }, () => ({ v: new THREE.Vector3(), age: 9, life: 1, size: 0, power: 0, ground: 0, spark: false })), next: 0, due: 0 };
  }, []);
  useEffect(() => () => { marks.g.dispose(); puffs.g.dispose(); puffs.m.dispose(); }, [marks, puffs]);

  useFrame(({ size, viewport }, delta) => {
    const s = stateRef.current;
    const dt = Math.min(delta, 0.05);
    const pos = marks.g.getAttribute('position') as THREE.BufferAttribute;
    const col = marks.g.getAttribute('color') as THREE.BufferAttribute;
    let drawn = false;
    for (let k = 0; k < 4; k++) {
      const a = mark(s, k);
      const last = marks.last[k];
      if (!a) { marks.last[k] = null; continue; }
      const c = new THREE.Vector3(...wheelSpot(s, cfg, k));
      if (last && last.c.distanceTo(c) < 0.25) continue;
      const far = !last || last.c.distanceTo(c) > 6;
      const way = far ? new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw)) : c.clone().sub(last!.c).normalize();
      const half = new THREE.Vector3(way.z, 0, -way.x).multiplyScalar(k < 2 ? 0.11 : 0.14);
      const now = { c, l: c.clone().add(half).setY(c.y + 0.03), r: c.clone().sub(half).setY(c.y + 0.03), a };
      marks.last[k] = now;
      if (far) continue;
      const i = marks.next++ % MARKS;
      [last!.l, last!.r, now.l, now.r].forEach((p, j) => pos.setXYZ(i * 4 + j, p.x, p.y, p.z));
      [last!.a, last!.a, a, a].forEach((v, j) => col.setXYZW(i * 4 + j, 0.012, 0.011, 0.011, v * 0.72));
      drawn = true;
    }
    if (drawn) pos.needsUpdate = col.needsUpdate = true;

    // Smoke from the harder slides, dust from the grass
    puffs.due -= dt;
    const dusty = s.surface === 'grass' && s.speedMS > 5;
    const slide = Math.max(mark(s, 2), mark(s, 0) * 0.5);
    const at = puffs.g.getAttribute('position') as THREE.BufferAttribute;
    const look = puffs.g.getAttribute('look') as THREE.BufferAttribute;
    if (puffs.due <= 0 && (dusty || slide > 0.45)) {
      puffs.due = 0.022;
      for (const k of [2, 3]) {
        const i = puffs.next++ % PUFFS;
        const p = puffs.list[i];
        const [x, y, z] = wheelSpot(s, cfg, k);
        at.setXYZ(i, x, y + 0.15, z);
        p.v.set(s.vx * 0.22 + Math.random() - 0.5, 0.5 + Math.random() * 0.7, s.vz * 0.22 + Math.random() - 0.5);
        Object.assign(p, { age: 0, life: dusty ? 1.3 : 1.7, size: dusty ? 0.9 : 0.7, power: dusty ? 0.3 : 0.34 * slide, ground: y, spark: false });
        look.setZ(i, dusty ? 1 : 0);
      }
    }
    if (s.scrapeMS > 6) for (let n = 0; n < 2; n++) {
      const i = puffs.next++ % PUFFS;
      const p = puffs.list[i];
      at.setXYZ(i, s.scrapeX, s.y + 0.35 + Math.random() * 0.25, s.scrapeZ);
      p.v.set(s.vx * (0.35 + Math.random() * 0.4) + Math.random() * 3 - 1.5, 1 + Math.random() * 2.4, s.vz * (0.35 + Math.random() * 0.4) + Math.random() * 3 - 1.5);
      Object.assign(p, { age: 0, life: 0.25 + Math.random() * 0.3, size: 0.05, power: 1, ground: s.y, spark: true });
      look.setZ(i, 2);
    }
    for (let i = 0; i < PUFFS; i++) {
      const p = puffs.list[i];
      if (p.age > p.life) { look.setY(i, 0); continue; }
      p.age += dt;
      p.v.multiplyScalar(1 - dt * 1.4);
      const f = p.age / p.life;
      const wide = p.spark ? p.size : p.size * (1 + f * 3.4);
      if (p.spark) p.v.y -= 9.8 * dt;
      // A puff that grows into the road would be cut off in a straight line, so it rises as it spreads
      at.setXYZ(i, at.getX(i) + p.v.x * dt, Math.max(p.ground + wide * 0.42, at.getY(i) + p.v.y * dt), at.getZ(i) + p.v.z * dt);
      look.setX(i, wide);
      look.setY(i, p.power * Math.min(1, f * 8) * (1 - f) ** 1.5);
    }
    at.needsUpdate = look.needsUpdate = true;
    puffs.m.uniforms.tall.value = size.height * viewport.dpr;
  });

  return (
    <>
      <mesh geometry={marks.g} frustumCulled={false} renderOrder={1}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} side={THREE.DoubleSide} />
      </mesh>
      <points geometry={puffs.g} material={puffs.m} frustumCulled={false} renderOrder={4} />
    </>
  );
}
