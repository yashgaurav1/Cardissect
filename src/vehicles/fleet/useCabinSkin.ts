import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { FleetPart } from './fleetTypes';
import { paintedShell, type BlenderBody } from './blenderBody';
import { buildCabinSkin, createSkinMaterials } from './cabinSkin';

/** The body as seen from the driver's seat: trim on the inside, paint outside, windows left open. Null when not seated. */
export function useCabinSkin(seated: boolean, body: BlenderBody | undefined, envelope: THREE.BufferGeometry, parts: FleetPart[], paint: THREE.MeshPhysicalMaterial, trim?: string) {
  const skin = useMemo(
    () => (seated ? { geometry: body ? paintedShell(body, true) : buildCabinSkin(envelope, parts), ...createSkinMaterials(paint, trim) } : null),
    [seated, body, envelope, parts, paint, trim]
  );
  useEffect(() => () => { skin?.geometry?.dispose(); skin?.outside.dispose(); skin?.lining.dispose(); }, [skin]);
  return skin;
}
