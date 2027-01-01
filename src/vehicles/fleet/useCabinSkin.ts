import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { FleetPart } from './fleetTypes';
import { paintedShell, type BlenderBody } from './blenderBody';
import { buildCabinSkin, createSkinMaterials } from './cabinSkin';

/** The body as seen from the driver's seat: trim on the inside, paint outside, windows left open. Null when not seated. */
export function useCabinSkin(seated: boolean, body: BlenderBody | undefined, envelope: THREE.BufferGeometry, parts: FleetPart[], paint: THREE.MeshPhysicalMaterial) {
  const skin = useMemo(
    () => (seated ? { geometry: body ? paintedShell(body, true) : buildCabinSkin(envelope, parts), ...createSkinMaterials(paint) } : null),
    [seated, body, envelope, parts, paint]
  );
  useEffect(() => () => { skin?.geometry?.dispose(); skin?.outside.dispose(); skin?.lining.dispose(); }, [skin]);
  return skin;
}
