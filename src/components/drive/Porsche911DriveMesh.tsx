'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useSystemGltf } from '../../generators/useSystemGltf';
import manifest from '../../../public/models/porsche-911-gt3-rs-992/manifest.json';
import { MaterialLibrary } from '../../scene/materials/MaterialLibrary';
import { makeContactShadowTexture } from '../../driving/trackMaterials';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';
import { createInstrumentClusterCanvas } from '../../driving/instrumentCluster';
import { publicUrl } from '../../utils/publicUrl';

const BASE = publicUrl('/models/porsche-911-gt3-rs-992');
const CORNERS = ['FL', 'FR', 'RL', 'RR'] as const;
/** The tyres touch the ground 20 mm below the model's origin; the road surface is 75 mm above the track's. */
const RIDE_Y = 0.095;
/** From the driver's seat a live display replaces the printed dials, and the glass would only add haze. */
const COCKPIT_HIDDEN = /^(InteriorInstrument(Rings|Marks)|BodyWindshield)$/;
const TURNS_WITH_WHEEL = /^InteriorSteering(Wheel0\d|Mark)$/;
/** Steering wheel centre and column direction, from blender/scripts/body_cabin.py. */
const WHEEL_CENTRE = new THREE.Vector3(-0.375, 0.79, -0.465);
const COLUMN = new THREE.Vector3(0, 0.38, 0.925).normalize();

interface Corner { steer: THREE.Group; spin: THREE.Group; front: boolean }

export function Porsche911DriveMesh({
  cfg,
  stateRef,
  cockpitActive = false,
  speedUnit = 'kmh',
}: {
  cfg?: DrivingVehicleConfig;
  stateRef: React.MutableRefObject<VehicleDynamicState>;
  cockpitActive?: boolean;
  speedUnit?: 'kmh' | 'mph';
}) {
  const body = useGLTF(`${BASE}/model.glb?v=${manifest.version}`, false, true);
  const brakes = useSystemGltf('50');
  const wheels = useSystemGltf('55');
  const rootRef = useRef<THREE.Group>(null);
  const tiltRef = useRef<THREE.Group>(null);

  const { car, corners, tail, head, owned, cockpitHide, steering } = useMemo(() => {
    const lib = MaterialLibrary.getInstance();
    const head = lib.createHeadlightEmissive(0xf2f6ff, 1.8);
    const tail = lib.createTaillightEmissive(2.4);
    const owned: Record<string, THREE.Material> = {
      BodyPaint: lib.createCarPaint(new THREE.Color(manifest.paint.hex).getHex(), 'metallic'),
      BodyCarbon: lib.createCarbonFiber(),
      BodyGlass: lib.createAutomotiveGlass(),
      BodyLampWhite: head,
      BodyLampRed: tail,
    };
    const car = new THREE.Group();
    const shell = body.scene.clone(true);
    const cockpitHide: THREE.Object3D[] = [];
    shell.traverse((o) => {
      if (COCKPIT_HIDDEN.test(o.name)) cockpitHide.push(o);
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const name = (mesh.material as THREE.Material).name;
      if (owned[name]) mesh.material = owned[name];
    });
    car.add(shell);

    const steering = new THREE.Group();
    steering.position.copy(WHEEL_CENTRE);
    shell.updateMatrixWorld(true);
    const rim: THREE.Object3D[] = [];
    shell.traverse((o) => { if (TURNS_WITH_WHEEL.test(o.name)) rim.push(o); });
    shell.add(steering);
    steering.updateMatrixWorld(true);
    rim.forEach((o) => steering.attach(o));

    // Group each corner around its hub: everything steers, all but the caliper and pads spins.
    const hubs = manifest.hardpoints;
    const at = { FL: hubs.wheelFrontLeft, FR: hubs.wheelFrontRight, RL: hubs.wheelRearLeft, RR: hubs.wheelRearRight };
    const corners: Corner[] = CORNERS.map((key) => {
      const hub = new THREE.Vector3(at[key][0], at[key][1], at[key][2]);
      const steer = new THREE.Group();
      const spin = new THREE.Group();
      steer.position.copy(hub);
      steer.rotation.order = 'YXZ';
      steer.add(spin);
      for (const source of [brakes.scene, wheels.scene]) {
        source.updateMatrixWorld(true);
        source.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh || !new RegExp(`^5[05]-(10|20|25|30|35)-${key}-`).test(o.name)) return;
          const copy = new THREE.Mesh(mesh.geometry, mesh.material);
          copy.applyMatrix4(mesh.matrixWorld);
          copy.position.sub(hub);
          copy.castShadow = true;
          (/^50-2/.test(o.name) ? steer : spin).add(copy);
        });
      }
      car.add(steer);
      return { steer, spin, front: key[0] === 'F' };
    });
    return { car, corners, tail, head, owned, cockpitHide, steering };
  }, [body.scene, brakes.scene, wheels.scene]);
  useEffect(() => () => Object.values(owned).forEach((m) => m.dispose()), [owned]);

  const cluster = useMemo(() => createInstrumentClusterCanvas(), []);
  useEffect(() => () => cluster.dispose(), [cluster]);
  const sinceDraw = useRef(1);

  const shadow = useMemo(() => makeContactShadowTexture(), []);
  useEffect(() => () => shadow.dispose(), [shadow]);

  useEffect(() => {
    for (const o of cockpitHide) o.visible = !cockpitActive;
  }, [cockpitActive, cockpitHide]);

  useFrame((_, delta) => {
    const s = stateRef.current;
    const root = rootRef.current;
    if (!root) return;
    root.position.set(s.x, s.y, s.z);
    // The model faces -Z; physics forward is +Z at yaw 0.
    root.rotation.set(0, s.yaw + Math.PI, 0);
    if (tiltRef.current) {
      tiltRef.current.rotation.x = THREE.MathUtils.degToRad(-s.pitchDeg);
      tiltRef.current.rotation.z = THREE.MathUtils.degToRad(-s.rollDeg);
    }
    // Turning left is anticlockwise as the driver sees it.
    steering.quaternion.setFromAxisAngle(COLUMN, s.steerAngleRad * 2.8);
    sinceDraw.current += delta;
    if (cockpitActive && cfg && sinceDraw.current > 1 / 18) {
      sinceDraw.current = 0;
      const km = s.distanceM / 1000;
      cluster.draw(s, cfg, speedUnit, 142 + km, km);
    }
    for (const c of corners) {
      c.steer.rotation.y = c.front ? s.steerAngleRad * 0.85 : 0;
      c.spin.rotation.x = -s.wheelSpinRad;
    }
    tail.emissiveIntensity = s.brake > 0.1 || s.handbrake ? 4.2 : 1.4;
    head.emissiveIntensity = s.headlightsOn ? 2.0 : 0.15;
  });

  return (
    <group ref={rootRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.085, 0]}>
        <planeGeometry args={[2.3, 4.9]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
      <group ref={tiltRef}>
        <primitive object={car} position={[0, RIDE_Y, 0]} />
        {cockpitActive && (
          <mesh position={[-0.375, 0.93 + RIDE_Y + 0.004, -0.493]} rotation={[-0.302, 0, 0]}>
            <planeGeometry args={[0.232, 0.087]} />
            <meshBasicMaterial map={cluster.texture} toneMapped={false} />
          </mesh>
        )}
      </group>
    </group>
  );
}
