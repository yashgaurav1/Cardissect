'use client';

import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleState';
import type { BlenderBody } from '../../vehicles/fleet/blenderBody';
import Cockpit from '../../vehicles/cockpit/Cockpit';
import { cockpitStyle } from '../../vehicles/cockpit/cockpitStyle';
import { inCabin } from '../../vehicles/fleet/cabinSkin';
import { buildShape } from '../../vehicles/fleet/fleetGeometry';
import type { getFleetModel } from '../../vehicles/fleet/fleetModel';
import { useCabinSkin } from '../../vehicles/fleet/useCabinSkin';

/** The car from its driver's seat: the dressed cabin, the structure around it and the body's own pillars and bonnet. */
export function FleetCabin({ slug, model, body, paint, cfg, stateRef, unit }: {
  slug: string;
  model: ReturnType<typeof getFleetModel>;
  body?: BlenderBody;
  paint: THREE.MeshPhysicalMaterial;
  cfg: DrivingVehicleConfig;
  stateRef: React.MutableRefObject<VehicleDynamicState>;
  unit: 'kmh' | 'mph';
}) {
  const parts = useMemo(() => {
    const wheelZ = model.parts.find((w) => w.system === '80' && w.shape.kind === 'ring')?.pos[2];
    return model.parts.filter((p) => p.system === '10' && inCabin(p)).map((p) => ({ p, geo: buildShape(p.shape) })).filter(({ p, geo }) => {
      // In a short cabin the driver's eye sits back against the bulkhead: leave out structure between it and the wheel
      if (wheelZ === undefined || p.system !== '10') return true;
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      const hides = p.pos[2] + box.min.z > wheelZ + 0.08 && p.pos[2] + box.min.z < wheelZ + 0.62 && p.pos[1] + box.max.y > 0.35;
      if (hides) geo.dispose();
      return !hides;
    });
  }, [model]);
  const envelope = useMemo(() => {
    const shell = model.parts.find((p) => p.shape.kind === 'body');
    return shell ? buildShape(shell.shape) : new THREE.BufferGeometry();
  }, [model]);
  const skin = useCabinSkin(true, body, envelope, model.parts, paint, cockpitStyle(slug).lining);
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: '#211f1d', roughness: 0.8 }), []);
  useEffect(() => () => { parts.forEach((x) => x.geo.dispose()); envelope.dispose(); }, [parts, envelope]);
  useEffect(() => () => frame.dispose(), [frame]);

  return (
    <group>
      <Cockpit slug={slug} parts={model.parts} cfg={cfg} stateRef={stateRef} unit={unit} paint={paint.color} hideDriverSeat />
      {parts.map(({ p, geo }) => <mesh key={p.id} geometry={geo} material={frame} position={p.pos} rotation={p.rot ?? [0, 0, 0]} receiveShadow />)}
      {skin?.geometry && [skin.lining, skin.outside].map((m) => <mesh key={m.uuid} geometry={skin.geometry!} material={m} />)}
    </group>
  );
}
