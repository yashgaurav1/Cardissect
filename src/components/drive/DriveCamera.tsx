'use client';

import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PROVING_CIRCUIT, projectOntoTrack } from '../../driving/trackModel';
import type { VehicleDynamicState } from '../../driving/vehicleState';
import type { DriveCameraMode } from './CircuitCanvas';

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The follow cameras stay a fixed distance from the car and only swing round it late, so the car keeps its size
 * and a slide shows its side. Speed widens the lens and lowers the view; forces nudge it.
 */
export function DriveCamera({ mode, stateRef, eye, noseM, roofM }: {
  mode: DriveCameraMode;
  stateRef: React.MutableRefObject<VehicleDynamicState>;
  /** Driver's eye in the car's own frame: right, up, back. */
  eye: [number, number, number];
  /** Centre of the car to just ahead of its nose. */
  noseM: number;
  /** The car's height: the follow cameras look over the roof, so it never covers the road ahead. */
  roofM: number;
}) {
  const swing = useRef<number | null>(null);
  const lastMode = useRef(mode);
  const pull = useRef(0);
  const side = useRef(0);
  const jolt = useRef(0);
  const inner = useRef(1);
  const behind = useRef(0);
  const orbit = useRef<number | null>(null);
  const height = useRef<number | null>(null);
  const look = useRef(new THREE.Vector3());
  const calm = useRef(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useFrame(({ camera, clock, size }, delta) => {
    const s = stateRef.current;
    const dt = Math.min(delta, 0.05);
    const cam = camera as THREE.PerspectiveCamera;
    const u = s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw);
    const fast = Math.min(1, s.speedMS / 75);
    const t = clock.elapsedTime;
    jolt.current = Math.max(jolt.current * Math.exp(-6 * dt), Math.min(0.22, s.damage.lastImpactMS * 0.014));
    pull.current += (s.longG - pull.current) * Math.min(1, dt * 4);
    side.current += (s.latG - side.current) * Math.min(1, dt * 4);
    let fov = 50;

    if (mode === 'cockpit' || mode === 'hood') {
      const [x, y, z] = mode === 'cockpit' ? [eye[0] + side.current * 0.018, eye[1], eye[2] + pull.current * 0.025] : [0, THREE.MathUtils.clamp(roofM * 0.42, 0.5, 0.72), -noseM - 0.04];
      const [f0, f1] = [Math.sin(s.yaw), Math.cos(s.yaw)];
      // Model frame to the world: its right is the road's right, its back is behind the car
      cam.position.set(s.x - f1 * x - f0 * z, s.y + y - z * Math.sin(s.slopeRad), s.z + f0 * x - f1 * z);
      if (mode === 'hood') {
        // Nose first into the barrier: the view stops short of the tyres instead of ending up inside them
        const at = projectOntoTrack(PROVING_CIRCUIT, cam.position.x, cam.position.z);
        const over = Math.abs(at.lateral) - at.sample.barrierHalf + 1.5;
        if (over > 0) {
          cam.position.x -= at.sample.nx * Math.sign(at.lateral) * over;
          cam.position.z -= at.sample.nz * Math.sign(at.lateral) * over;
          cam.position.y += Math.min(0.5, over * 0.4);
        }
      }
      const turn = s.yaw + (mode === 'cockpit' ? s.steerAngleRad * 0.3 : 0);
      look.current.set(cam.position.x + Math.sin(turn) * 20, cam.position.y + Math.sin(s.slopeRad) * 20 - (mode === 'cockpit' ? 1.1 : 0.4), cam.position.z + Math.cos(turn) * 20);
      cam.up.set(0, 1, 0);
      fov = (mode === 'cockpit' ? 60 : 62) + fast * 12;
    } else if (mode === 'cinematic') {
      // Sways round the side of the car that faces the road, so the rail never comes between
      const { sample: sp, lateral } = projectOntoTrack(PROVING_CIRCUIT, s.x, s.z);
      if (Math.abs(lateral) > 2.5) inner.current = -Math.sign(lateral);
      const a = Math.atan2(sp.nx * inner.current, sp.nz * inner.current) + Math.sin(t * 0.17) * 1.3;
      orbit.current = orbit.current === null ? a : orbit.current + angle(a - orbit.current) * (1 - Math.exp(-(behind.current > 0.05 ? 4.5 : 1.4) * dt));
      const cx = s.x + Math.sin(orbit.current) * 6.2;
      const cz = s.z + Math.cos(orbit.current) * 6.2;
      // While it is still coming round a car against the rail, it looks over the top
      const at = projectOntoTrack(PROVING_CIRCUIT, cx, cz);
      const past = THREE.MathUtils.clamp(Math.abs(at.lateral) - at.sample.barrierHalf + 0.8, 0, 1);
      behind.current += (past - behind.current) * (1 - Math.exp(-7 * dt));
      cam.position.set(cx, s.y + 1.05 + 0.35 * Math.sin(t * 0.11) + behind.current * 1.9, cz);
      look.current.set(s.x, s.y + 0.55, s.z);
      fov = 38;
    } else {
      // Look where the car travels as much as where it points
      // and a little into the corner, as a driver's eyes do
      const into = THREE.MathUtils.clamp(s.yawRate * 0.16, -0.16, 0.16) * Math.min(1, s.speedMS / 15);
      const travel = s.speedMS > 5 && u > 0 ? angle(Math.atan2(s.vx, s.vz) - s.yaw) * 0.45 + into : 0;
      const target = s.yaw + travel;
      if (swing.current === null || lastMode.current !== mode) swing.current = target;
      swing.current += angle(target - swing.current) * (1 - Math.exp(-(3.4 + fast * 3.2) * dt));
      const close = mode === 'close';
      // Long or tall cars are seen from further off, so they fit the same space on screen
      const big = Math.max(0, noseM - 2.35) * 1.3 + Math.max(0, roofM - 1.3) * 2.2;
      const back = (close ? 4.5 : 5.7) + fast * 0.35 + pull.current * (close ? 0.18 : 0.32) + big;
      const up = roofM + (close ? 0.36 : 0.66) - fast * 0.1;
      const [f0, f1] = [Math.sin(swing.current), Math.cos(swing.current)];
      const drift = side.current * 0.16;
      const ground = s.y - Math.sin(s.slopeRad) * back;
      height.current = height.current === null ? ground : height.current + (ground - height.current) * Math.min(1, dt * 9);
      cam.position.set(s.x - f0 * back - f1 * drift, height.current + up, s.z - f1 * back + f0 * drift);
      look.current.set(s.x + f0 * 5, s.y + Math.sin(s.slopeRad) * 5 + 0.72, s.z + f1 * 5);
      fov = (close ? 48 : 50) + fast * 20;
    }
    lastMode.current = mode;

    if (mode !== 'cinematic' && !calm.current) {
      // Road buzz grows with speed; impacts jolt
      const rough = s.surface === 'asphalt' ? Math.max(0, fast - 0.35) * 0.012 : Math.min(1, s.speedMS / 20) * 0.022;
      const k = rough * (mode === 'cockpit' ? 0.4 : 1) + jolt.current;
      cam.position.y += (Math.sin(t * 71) * 0.6 + Math.sin(t * 43 + 1)) * k * 0.5;
      cam.position.x += Math.sin(t * 57 + 2) * k * 0.35;
    }
    cam.lookAt(look.current);
    if (mode !== 'cinematic' && !calm.current) cam.rotateZ(THREE.MathUtils.degToRad(side.current * (mode === 'cockpit' ? -1.1 : 0.7)));
    // A narrow window needs a taller lens to keep the same width in view
    const aspect = size.width / Math.max(1, size.height);
    const lens = aspect < 1.2 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * Math.min(1.75, 1.2 / aspect))) : fov;
    if (Math.abs(cam.fov - lens) > 0.02) {
      cam.fov += (lens - cam.fov) * Math.min(1, dt * 5);
      cam.updateProjectionMatrix();
    }
  }, 0);
  return null;
}
