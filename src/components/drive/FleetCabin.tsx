'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createInstrumentClusterCanvas } from '../../driving/instrumentCluster';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleState';
import type { BlenderBody } from '../../vehicles/fleet/blenderBody';
import { inCabin } from '../../vehicles/fleet/cabinSkin';
import { buildShape } from '../../vehicles/fleet/fleetGeometry';
import type { getFleetModel } from '../../vehicles/fleet/fleetModel';
import { useCabinSkin } from '../../vehicles/fleet/useCabinSkin';

/** The car from its driver's seat: the same cabin as "Sit inside", with a wheel that turns and dials that read. */
export function FleetCabin({ model, body, paint, cfg, stateRef, unit }: {
  model: ReturnType<typeof getFleetModel>;
  body?: BlenderBody;
  paint: THREE.MeshPhysicalMaterial;
  cfg: DrivingVehicleConfig;
  stateRef: React.MutableRefObject<VehicleDynamicState>;
  unit: 'kmh' | 'mph';
}) {
  const wheel = useRef<THREE.Group>(null);
  const parts = useMemo(() => model.parts.filter((p) => inCabin(p) && p.assembly !== 'Displays' && p.assembly !== 'Trim' || (p.system === '80' && /door card/i.test(p.name))).map((p) => ({ p, geo: buildShape(p.shape) })).filter(({ p, geo }) => {
    // In a short cabin the driver's eye sits back against the bulkhead: leave out structure between it and the wheel
    const rimPart = model.parts.find((w) => w.system === '80' && w.shape.kind === 'ring');
    if (!rimPart) return true;
    const wheelZ = rimPart.pos[2];
    // ... and there the driver's own seat back would be in front of the eye
    if (p.shape.kind === 'seat' && Math.abs(p.pos[0] - rimPart.pos[0]) < 0.05 && wheelZ + 0.52 - p.pos[2] > 0.25) { geo.dispose(); return false; }
    if (p.system !== '10') return true;
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const hides = p.pos[2] + box.min.z > wheelZ + 0.08 && p.pos[2] + box.min.z < wheelZ + 0.62 && p.pos[1] + box.max.y > 0.35;
    if (hides) geo.dispose();
    return !hides;
  }), [model]);
  const envelope = useMemo(() => {
    const shell = model.parts.find((p) => p.shape.kind === 'body');
    return shell ? buildShape(shell.shape) : new THREE.BufferGeometry();
  }, [model]);
  const skin = useCabinSkin(true, body, envelope, model.parts, paint);
  const mats = useMemo(() => ({
    hide: new THREE.MeshStandardMaterial({ color: '#4a4036', roughness: 0.78, emissive: '#2a231c', emissiveIntensity: 0.5 }),
    soft: new THREE.MeshStandardMaterial({ color: '#35302b', roughness: 0.86, emissive: '#2b2722', emissiveIntensity: 0.6 }),
    metal: new THREE.MeshStandardMaterial({ color: '#8b8a86', roughness: 0.35, metalness: 0.9 }),
  }), []);
  const dash = model.parts.find((p) => p.shape.kind === 'dash');
  const cluster = useMemo(() => createInstrumentClusterCanvas(), []);
  useEffect(() => () => { parts.forEach((x) => x.geo.dispose()); envelope.dispose(); }, [parts, envelope]);
  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); cluster.dispose(); }, [mats, cluster]);

  const due = useRef(0);
  useFrame((_, dt) => {
    const s = stateRef.current;
    if (wheel.current) wheel.current.rotation.z = s.steerAngleRad * 3.4;
    due.current -= dt;
    if (due.current > 0) return;
    due.current = 1 / 20;
    cluster.draw(s, cfg, unit, s.distanceM / 1000, s.distanceM / 1000);
  });

  const rim = parts.find((x) => x.p.shape.kind === 'ring');
  return (
    <group>
      {parts.map(({ p, geo }) => {
        const mat = p.shape.kind === 'seat' ? mats.hide : p.shape.kind === 'shaft' ? mats.metal : mats.soft;
        if (p !== rim?.p) return <mesh key={p.id} geometry={geo} material={mat} position={p.pos} rotation={p.rot ?? [0, 0, 0]} receiveShadow />;
        return (
          <group key={p.id} position={p.pos} rotation={p.rot ?? [0, 0, 0]}>
            <group ref={wheel}><mesh geometry={geo} material={mats.soft} /></group>
          </group>
        );
      })}
      {dash?.shape.kind === 'dash' && (
        <mesh position={[dash.pos[0] + dash.shape.cowlX, dash.pos[1] + dash.shape.h * 0.74, dash.pos[2] + dash.shape.d * 0.49]}>
          <planeGeometry args={[0.29, 0.109]} /><meshBasicMaterial map={cluster.texture} toneMapped={false} />
        </mesh>
      )}
      {skin?.geometry && [skin.lining, skin.outside].map((m) => <mesh key={m.uuid} geometry={skin.geometry!} material={m} />)}
    </group>
  );
}
