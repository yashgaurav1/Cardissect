'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getFleetModel } from '../../vehicles/fleet/fleetModel';
import { buildShape } from '../../vehicles/fleet/fleetGeometry';
import { createFleetMaterials, inferPaintPreset } from '../../vehicles/fleet/fleetMaterials';
import { fleetPaint } from '../../vehicles/fleet/carStyle';
import { hasBlenderBody, isBodywork } from '../../vehicles/fleet/blenderBodies';
import { bodyMaterials, createClearGlass, inPartFrame, useBlenderBody, type BlenderBody } from '../../vehicles/fleet/blenderBody';
import { makeContactShadowTexture } from '../../driving/trackTextures';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';
import { FleetCabin } from './FleetCabin';
import { Porsche911DriveMesh } from './Porsche911DriveMesh';
import { poseCar } from '../../driving/carPose';
import { calmPaint } from '../../driving/calmPaint';

interface DriveVehicleMeshProps {
  slug: string;
  cfg?: DrivingVehicleConfig;
  record?: any;
  stateRef: React.MutableRefObject<VehicleDynamicState>;
  tintHex?: string;
  cockpitActive?: boolean;
  speedUnit?: 'kmh' | 'mph';
}

function ModelledFleetDriveMesh(props: DriveVehicleMeshProps) {
  return <FleetDriveMesh {...props} body={useBlenderBody(props.slug)} />;
}

function FleetDriveMesh({ slug, cfg, record, stateRef, tintHex, cockpitActive = false, speedUnit = 'kmh', body }: DriveVehicleMeshProps & { body?: BlenderBody }) {
  const effectiveRecord = useMemo(() => {
    if (record) return record;
    return {
      id: slug,
      make: cfg?.make ?? 'CarDissect',
      model: cfg?.model ?? slug,
      layout: cfg?.drivetrain === 'AWD' ? 'Mid-AWD' : cfg?.drivetrain === 'FWD' ? 'FF' : 'Mid-RWD',
      dimensions: {
        lengthMM: { value: 4550 },
        widthMM: { value: Math.round((cfg?.trackRearM ?? 1.64) * 1000 + 280) },
        heightMM: { value: 1260 },
        wheelbaseMM: { value: Math.round((cfg?.wheelbaseM ?? 2.6) * 1000) },
        trackFrontMM: { value: Math.round((cfg?.trackFrontM ?? 1.62) * 1000) },
        trackRearMM: { value: Math.round((cfg?.trackRearM ?? 1.64) * 1000) },
      },
      electricDrive: cfg?.powertrain === 'EV' ? { combinedOutputPowerKW: { value: cfg.peakPowerKW } } : undefined,
      engine: cfg?.powertrain !== 'EV' ? { peakPowerKW: { value: cfg?.peakPowerKW ?? 400 } } : undefined,
    };
  }, [slug, cfg, record]);
  const rootRef = useRef<THREE.Group>(null);
  const bodyTiltRef = useRef<THREE.Group>(null);
  const model = useMemo(() => getFleetModel(effectiveRecord), [effectiveRecord]);
  const paintColor = tintHex ?? fleetPaint(slug);
  const paintPreset = inferPaintPreset(effectiveRecord?.make, effectiveRecord?.model, effectiveRecord?.productionStart);
  const materials = useMemo(() => createFleetMaterials(paintColor, false, paintPreset), [paintColor, paintPreset]);
  const clearGlass = useMemo(() => createClearGlass(), []);
  const shadowTex = useMemo(() => makeContactShadowTexture(), []);

  const parts = useMemo(() => {
    const visible = model.parts.filter(
      (p) => p.system === '15' || (!!body && p.system === '65') || p.system === '55' || (p.system === '80' && (p.shape.kind === 'ring' || p.shape.kind === 'seat'))
    );
    return visible.map((p) => {
      const made = isBodywork(p) ? body?.parts.get(p.genericId ?? p.id) : undefined;
      if (!made) return { part: p, geo: buildShape(p.shape), look: null };
      // Each car needs its own lamps: they brighten when it brakes
      const look = bodyMaterials(made.materials, { paint: materials.paint, glass: clearGlass }).map((m) => (m.name === 'BodyLampRed' ? materials.tail : m.name === 'BodyLampWhite' ? materials.lamp : m));
      return { part: p, geo: inPartFrame(made.geometry, p), look };
    });
  }, [model, body, materials, clearGlass]);

  useEffect(() => () => {
    parts.forEach((p) => p.geo.dispose());
  }, [parts]);
  useEffect(() => () => {
    Object.values(materials).forEach((m) => m.dispose());
    clearGlass.dispose();
    shadowTex.dispose();
  }, [materials, clearGlass, shadowTex]);

  const wheelRefs = useRef<(THREE.Mesh | null)[]>([]);
  const steerRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ scene }) => {
    const s = stateRef.current;
    if (!rootRef.current) return;
    calmPaint(materials.paint, scene);
    poseCar(rootRef.current, bodyTiltRef.current, s);
    materials.tail.emissiveIntensity = s.brake > 0.1 || s.handbrake ? 3.5 : 0.9;
    materials.lamp.emissiveIntensity = s.headlightsOn ? 1.0 : 0.08;
    parts.forEach((item, idx) => {
      const m = wheelRefs.current[idx];
      if (m) {
        m.rotation.order = 'YXZ';
        m.rotation.y = item.part.side?.startsWith('F') ? s.steerAngleRad : 0;
        m.rotation.x = -s.wheelSpinRad;
      }
      const sw = steerRefs.current[idx];
      if (sw) sw.rotation.z = s.steerAngleRad * 3.0;
    });
  });

  return (
    <group ref={rootRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <planeGeometry args={[2.45, 5.0]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={bodyTiltRef}>
        {parts.map((item, idx) => {
          const p = item.part;
          if (cockpitActive && p.system !== '55') return null;
          const pid = p.id.toLowerCase();
          const mat =
            p.system === '55'
              ? p.shape.kind === 'tyre'
                ? materials.tyre
                : materials.metal
              : pid.includes('glass') || pid.includes('windshield') || pid.includes('window')
              ? materials.glass
              : pid.includes('tail') || pid.includes('rear-lamp') || pid.includes('rear-light') || pid.includes('brake-light')
              ? materials.tail
              : pid.includes('headlight') || pid.includes('lamp')
              ? materials.lamp
              : p.shape.kind === 'seat' || p.shape.kind === 'ring' || pid.includes('carbon') || pid.includes('splitter') || pid.includes('diffuser') || pid.includes('wing')
              ? materials.trim
              : materials.paint;
          const isWheel = p.system === '55';
          const isSteer = p.system === '80' && p.shape.kind === 'ring';
          return (
            <mesh
              key={p.id}
              geometry={item.geo}
              material={item.look ?? mat}
              castShadow={mat !== materials.glass}
              position={p.pos}
              rotation={p.rot ?? [0, 0, 0]}
              ref={(el) => {
                if (isWheel) wheelRefs.current[idx] = el;
                if (isSteer) steerRefs.current[idx] = el;
              }}
            />
          );
        })}
        {cockpitActive && cfg && <FleetCabin slug={slug} model={model} body={body} paint={materials.paint} cfg={cfg} stateRef={stateRef} unit={speedUnit} />}
      </group>
    </group>
  );
}

export function DriveVehicleMesh({ slug, cfg, record, stateRef, tintHex, cockpitActive = false, speedUnit = 'kmh' }: DriveVehicleMeshProps) {
  if (slug === 'porsche-911-gt3-rs-992') {
    return <Porsche911DriveMesh cfg={cfg} stateRef={stateRef} cockpitActive={cockpitActive} speedUnit={speedUnit} />;
  }
  if (hasBlenderBody(slug)) {
    return <ModelledFleetDriveMesh slug={slug} cfg={cfg} record={record} stateRef={stateRef} tintHex={tintHex} cockpitActive={cockpitActive} speedUnit={speedUnit} />;
  }
  return <FleetDriveMesh slug={slug} cfg={cfg} record={record} stateRef={stateRef} tintHex={tintHex} cockpitActive={cockpitActive} speedUnit={speedUnit} />;
}
