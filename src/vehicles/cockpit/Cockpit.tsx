'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleState';
import type { FleetPart } from '../fleet/fleetTypes';
import { buildCockpit } from './buildCockpit';
import { createCabinMaterials } from './cabinMaterials';
import { cockpitStyle } from './cockpitStyle';
import type { LivePanel } from './dashboard';
import { createLivePicture, PARKED } from './livePicture';

/** A flat or round panel showing its corner of the live picture. */
function panelGeometry({ w, h, uv: [u, v, du, dv], round }: LivePanel): THREE.BufferGeometry {
  const g = round ? new THREE.CircleGeometry(w / 2, 40) : new THREE.PlaneGeometry(w, h);
  const at = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) at.setXY(i, u + at.getX(i) * du, 1 - v - (1 - at.getY(i)) * dv);
  return g;
}

/**
 * The cabin of a fleet car. With stateRef the wheel turns and the dials read; without it the car is parked.
 * Used from the driver's seat on the track and for "Sit inside" on the car page.
 */
export default function Cockpit({ slug, parts, cfg, stateRef, unit = 'kmh', paint, hideDriverSeat = false, onPick, picked = null }: {
  slug: string;
  parts: FleetPart[];
  cfg: DrivingVehicleConfig;
  stateRef?: React.MutableRefObject<VehicleDynamicState>;
  unit?: 'kmh' | 'mph';
  paint: THREE.Color;
  hideDriverSeat?: boolean;
  onPick?: (partId: string) => void;
  picked?: string | null;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const style = useMemo(() => cockpitStyle(slug), [slug]);
  const parked = !!onPick;
  const cabin = useMemo(() => buildCockpit(parts, style, { together: !parked, hideDriverSeat, manual: cfg.manual, year: cfg.year }), [parts, style, hideDriverSeat, parked, cfg.manual, cfg.year]);
  const mats = useMemo(() => createCabinMaterials(style, paint, parked ? 0.1 : 0.3), [style, paint, parked]);
  const picture = useMemo(() => createLivePicture(style.dials, style.screen, cfg), [style, cfg]);
  const panels = useMemo(() => cabin.panels.map((p) => ({ ...p, geometry: panelGeometry(p) })), [cabin]);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ map: picture.texture, toneMapped: false }), [picture]);
  const turning = useRef<THREE.Group>(null);
  const due = useRef(0);
  const sky = useRef<THREE.Texture | null>(null);

  useEffect(() => () => { [...cabin.pieces, ...(cabin.wheel?.pieces ?? [])].forEach((p) => p.geometry.dispose()); panels.forEach((p) => p.geometry.dispose()); }, [cabin, panels]);
  useEffect(() => { sky.current = null; return () => mats.dispose(); }, [mats]);
  useEffect(() => () => { picture.dispose(); glow.dispose(); }, [picture, glow]);
  useEffect(() => {
    let live = true;
    const show = () => { if (!live) return; picture.draw(stateRef?.current ?? PARKED, unit); invalidate(); };
    show();
    void document.fonts?.ready.then(show);
    return () => { live = false; };
  }, [picture, unit, stateRef, invalidate]);

  useFrame(({ scene }, dt) => {
    // Held by the material itself, the sky's light can be turned down: a cabin sees little of it
    if (sky.current !== scene.environment) {
      sky.current = scene.environment;
      for (const m of Object.values(mats.by) as THREE.MeshStandardMaterial[]) { m.envMap = scene.environment; m.envMapIntensity = m.metalness > 0.5 ? 0.8 : 0.4; m.needsUpdate = true; }
    }
    const s = stateRef?.current;
    if (!s) return;
    if (turning.current) turning.current.rotation.z = s.steerAngleRad * 3.4;
    due.current -= dt;
    if (due.current > 0) return;
    due.current = 1 / 20;
    picture.draw(s, unit);
  });

  const pick = (part: string) => onPick && ((ev: any) => { ev.stopPropagation(); onPick(part); });
  return (
    <group name="Cockpit">
      {cabin.pieces.map((p) => <mesh key={`${p.part}-${p.finish}`} geometry={p.geometry} material={p.part === picked ? mats.lit(p.finish) : mats.by[p.finish]} receiveShadow onClick={pick(p.part)} />)}
      {panels.map((p, i) => <mesh key={i} geometry={p.geometry} material={glow} position={p.at} rotation={p.rot} onClick={pick(p.part)} />)}
      {cabin.wheel && (
        <group position={cabin.wheel.at} rotation={cabin.wheel.rot}>
          <group ref={turning}>
            {cabin.wheel.pieces.map((p) => <mesh key={p.finish} geometry={p.geometry} material={cabin.wheel!.part === picked ? mats.lit(p.finish) : mats.by[p.finish]} onClick={pick(cabin.wheel!.part)} />)}
          </group>
        </group>
      )}
    </group>
  );
}
