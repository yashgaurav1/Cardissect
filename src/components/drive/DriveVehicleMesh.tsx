'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { getFleetModel } from '../../vehicles/fleet/fleetModel';
import { buildShape } from '../../vehicles/fleet/fleetGeometry';
import { createFleetMaterials, inferPaintPreset } from '../../vehicles/fleet/fleetMaterials';
import { fleetPaint } from '../../vehicles/fleet/fleetPaint';
import { hasBlenderBody, isBodywork } from '../../vehicles/fleet/blenderBodies';
import { bodyMaterials, createClearGlass, inPartFrame, useBlenderBody, type BlenderBody } from '../../vehicles/fleet/blenderBody';
import { makeContactShadowTexture } from '../../driving/trackMaterials';
import { getVehicleAssetManifest, getVersionedAssetUrl } from '../../data/vehicleAssetManifest';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';
import { CockpitAssembly } from './CockpitAssembly';
import { Porsche911DriveMesh } from './Porsche911DriveMesh';
import { publicUrl } from '../../utils/publicUrl';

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
  const paintColor = tintHex ?? fleetPaint(effectiveRecord?.make ?? '');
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

  useFrame(() => {
    const s = stateRef.current;
    if (!rootRef.current) return;
    const bumpY =
      s.speedMS > 3
        ? s.surface === 'kerb'
          ? Math.sin(s.distanceM * 18) * 0.012
          : s.surface === 'grass'
          ? Math.sin(s.distanceM * 9) * 0.018
          : 0
        : 0;
    rootRef.current.position.set(s.x, s.y + bumpY, s.z);
    // Fleet geometry faces -Z forward; offset yaw by PI so physics forward (+Z at yaw=0) aligns cleanly
    rootRef.current.rotation.set(0, s.yaw + Math.PI, 0);
    if (bodyTiltRef.current) {
      bodyTiltRef.current.rotation.x = THREE.MathUtils.degToRad(-s.pitchDeg);
      bodyTiltRef.current.rotation.z = THREE.MathUtils.degToRad(-s.rollDeg);
    }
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.085, 0]}>
        <planeGeometry args={[2.45, 5.0]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={bodyTiltRef}>
        {parts.map((item, idx) => {
          const p = item.part;
          if (cockpitActive && p.system === '80') return null;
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
              position={p.pos}
              rotation={p.rot ?? [0, 0, 0]}
              ref={(el) => {
                if (isWheel) wheelRefs.current[idx] = el;
                if (isSteer) steerRefs.current[idx] = el;
              }}
            />
          );
        })}
        {cockpitActive && cfg && <CockpitAssembly cfg={cfg} stateRef={stateRef} unit={speedUnit} />}
      </group>
    </group>
  );
}

function BentleyBlenderDriveMesh({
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
  const manifest = getVehicleAssetManifest('bentley-continental-gt-speed');
  const glbUrl = getVersionedAssetUrl(manifest.drivingModelPath, manifest.assetVersion) ?? publicUrl('/models/bentley-continental-gt-speed/model.glb?v=v3');
  const gltf = useGLTF(glbUrl, false, true);
  const rootRef = useRef<THREE.Group>(null);
  const bodyTiltRef = useRef<THREE.Group>(null);

  const { scene, wheelsF, wheelsR, tailMats, headMats, shadowTex, cockpitHide } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const shadowTex = makeContactShadowTexture();
    const wF: THREE.Object3D[] = [];
    const wR: THREE.Object3D[] = [];
    const tMats: THREE.MeshStandardMaterial[] = [];
    const hMats: THREE.MeshStandardMaterial[] = [];
    const cockpitHide: THREE.Object3D[] = [];

    clone.traverse((o) => {
      if (o.name === 'WheelFrontL' || o.name === 'WheelFrontR') {
        wF.push(o);
      } else if (o.name === 'WheelRearL' || o.name === 'WheelRearR') {
        wR.push(o);
      }
      if (manifest.cockpitHidePrefixes.some((pfx) => o.name.startsWith(pfx))) {
        cockpitHide.push(o);
      }
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        mesh.castShadow = !o.name.includes('Glass');
        mesh.receiveShadow = true;
        if (o.name.startsWith('Taillight') && !o.name.includes('Bezel')) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mat.emissive.setHex(0xc41e1a);
          mat.emissiveIntensity = 1.6;
          mesh.material = mat;
          tMats.push(mat);
        } else if (o.name.startsWith('Headlight') && !o.name.includes('Bezel')) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mat.emissive.setHex(0xf2f6ff);
          mat.emissiveIntensity = 0.2;
          mesh.material = mat;
          hMats.push(mat);
        }
      }
    });
    return { scene: clone, wheelsF: wF, wheelsR: wR, tailMats: tMats, headMats: hMats, shadowTex, cockpitHide };
  }, [gltf.scene, manifest.cockpitHidePrefixes]);

  useEffect(() => {
    for (const o of cockpitHide) o.visible = !cockpitActive;
  }, [cockpitActive, cockpitHide]);

  useEffect(() => () => {
    shadowTex.dispose();
    tailMats.forEach((m) => m.dispose());
    headMats.forEach((m) => m.dispose());
  }, [shadowTex, tailMats, headMats]);

  useFrame(() => {
    const s = stateRef.current;
    const g = rootRef.current;
    if (!g) return;
    const bumpY =
      s.speedMS > 3
        ? s.surface === 'kerb'
          ? Math.sin(s.distanceM * 18) * 0.012
          : s.surface === 'grass'
          ? Math.sin(s.distanceM * 9) * 0.018
          : 0
        : 0;
    g.position.set(s.x, s.y + bumpY, s.z);
    g.rotation.set(0, s.yaw + Math.PI, 0);
    if (bodyTiltRef.current) {
      bodyTiltRef.current.rotation.x = THREE.MathUtils.degToRad(-s.pitchDeg);
      bodyTiltRef.current.rotation.z = THREE.MathUtils.degToRad(-s.rollDeg);
    }
    for (const w of wheelsF) {
      w.rotation.order = 'YXZ';
      w.rotation.z = 0;
      w.rotation.y = s.steerAngleRad * 0.85;
      w.rotation.x = -s.wheelSpinRad;
    }
    for (const w of wheelsR) {
      w.rotation.order = 'YXZ';
      w.rotation.z = 0;
      w.rotation.x = -s.wheelSpinRad;
    }
    const tailPower = s.brake > 0.1 || s.handbrake ? 3.2 : 0.65;
    for (const m of tailMats) m.emissiveIntensity = tailPower;
    const headPower = s.headlightsOn ? 2.2 : 0.18;
    for (const m of headMats) m.emissiveIntensity = headPower;
  });

  return (
    <group ref={rootRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.085, 0]}>
        <planeGeometry args={manifest.shadowFootprintM} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={bodyTiltRef}>
        <group position={[0, manifest.groundLiftM, 0]}>
          <primitive object={scene} />
        </group>
        {cockpitActive && cfg && <CockpitAssembly cfg={cfg} stateRef={stateRef} unit={speedUnit} />}
      </group>
    </group>
  );
}

export function DriveVehicleMesh({ slug, cfg, record, stateRef, tintHex, cockpitActive = false, speedUnit = 'kmh' }: DriveVehicleMeshProps) {
  if (slug === 'porsche-911-gt3-rs-992') {
    return <Porsche911DriveMesh cfg={cfg} stateRef={stateRef} cockpitActive={cockpitActive} speedUnit={speedUnit} />;
  }
  if (slug === 'bentley-continental-gt-speed') {
    return <BentleyBlenderDriveMesh cfg={cfg} stateRef={stateRef} cockpitActive={cockpitActive} speedUnit={speedUnit} />;
  }
  if (hasBlenderBody(slug)) {
    return <ModelledFleetDriveMesh slug={slug} cfg={cfg} record={record} stateRef={stateRef} tintHex={tintHex} cockpitActive={cockpitActive} speedUnit={speedUnit} />;
  }
  return <FleetDriveMesh slug={slug} cfg={cfg} record={record} stateRef={stateRef} tintHex={tintHex} cockpitActive={cockpitActive} speedUnit={speedUnit} />;
}
