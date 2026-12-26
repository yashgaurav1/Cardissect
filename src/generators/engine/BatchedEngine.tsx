'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { restorePartBases } from '../batchedPartBases';
import { useVehicleStore } from '../../stores/vehicleStore';
import { useSimulationStore } from '../../stores/simulationStore';
import { useUIStore } from '../../stores/uiStore';
import { useGenerator } from '../GeneratorKit';
import { useExplodeTween } from '../explodeTween';
import { advanceCrank } from '../engineKinematics';
import { evaluateFlat6Cylinder, FLAT6_ROD_LEN, FLAT6_THROW_R } from './flat6Kinematics';
import { anatomyUrl } from '../anatomyVersion';
import {
  applyBatchedVisibilityAndStyle,
  buildDependencySet,
  computeExplodeOffset,
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

const TONES: [RegExp, THREE.Color][] = [
  [/cam-cover|plenum|air-|timing-chain-cover|ignition-coil/, new THREE.Color('#2A2927')],
  [/piston-cyl/, new THREE.Color('#D4D0C7')],
  [/valve-cyl|spring-/, new THREE.Color('#B5B1A8')],
  [/crankcase|cylinder-head|oil-tank|carrier/, new THREE.Color('#B7B3AA')],
];
const SELECTED_COLOR = new THREE.Color('#F2EDE4');
const HOVER_COLOR = new THREE.Color('#D8D3CA');
const STEEL = new THREE.Color('#8C8D8D');
const baseColor = (id: string) => TONES.find(([re]) => re.test(id))?.[1] ?? STEEL;

/** Outer static housings that become translucent at Level 4 Moving so the 24-valve valvetrain is visible. */
const CASING_RE = /crankcase|cylinder-head|cam-cover|timing-chain-cover|intake-plenum|air-cleaner|air-filter/;

function createBatch(
  root: THREE.Object3D,
  items: { id: string; mesh: THREE.Mesh }[],
  transparent: boolean
) {
  let maxVerts = 0;
  let maxIdx = 0;
  for (const m of items) {
    maxVerts += m.mesh.geometry.attributes.position.count;
    maxIdx += m.mesh.geometry.index ? m.mesh.geometry.index.count : m.mesh.geometry.attributes.position.count;
  }
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffffff),
    roughness: transparent ? 0.52 : 0.38,
    metalness: transparent ? 0.42 : 0.68,
    transparent,
    opacity: transparent ? 0.16 : 1.0,
    depthWrite: !transparent,
    side: THREE.DoubleSide,
  });
  const bm = new THREE.BatchedMesh(Math.max(1, items.length), Math.max(1, maxVerts), Math.max(1, maxIdx), mat);
  const toBatch: Record<string, number> = {};
  const fromBatch: Record<number, string> = {};
  const identity = new THREE.Matrix4();
  for (const m of items) {
    const gId = bm.addGeometry(m.mesh.geometry);
    const iId = bm.addInstance(gId);
    toBatch[m.id] = iId;
    fromBatch[iId] = m.id;
    bm.setMatrixAt(iId, identity);
    bm.setColorAt(iId, baseColor(m.id));
  }
  const proxies = restorePartBases(bm, root, items, toBatch);
  return { bm, toBatch, fromBatch, proxies };
}

export function BatchedEngine() {
  const g = useGenerator();
  const selectPart = useVehicleStore((s) => s.selectPart);
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const hiddenPartIds = useVehicleStore((s) => s.hiddenPartIds);
  const inspectionMode = useUIStore((s) => s.inspectionMode);
  const explodeAmount = useExplodeTween((s) => s.value);
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);

  const [indexData, setIndexData] = useState<Record<string, SystemIndexEntry> | null>(null);
  const crankDegRef = useRef(0);
  const objectRefs = useRef<Map<string, THREE.Object3D>>(new Map());

  useEffect(() => {
    fetch(anatomyUrl('/models/porsche-911-gt3-rs-992/anatomy.index.json'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data) setIndexData(data); })
      .catch(() => {});
  }, []);

  const gltf = useGLTF(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/20.glb'), false, true);

  const { internals, casings, allIds, proxies } = useMemo(() => {
    const intItems: { id: string; mesh: THREE.Mesh }[] = [];
    const casItems: { id: string; mesh: THREE.Mesh }[] = [];
    gltf.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.name) {
        (CASING_RE.test(o.name) ? casItems : intItems).push({ id: o.name, mesh: o as THREE.Mesh });
      }
    });
    const iB = createBatch(gltf.scene, intItems, false);
    const cB = createBatch(gltf.scene, casItems, false);
    return {
      internals: iB,
      casings: cB,
      allIds: [...Object.keys(iB.toBatch), ...Object.keys(cB.toBatch)],
      proxies: [...iB.proxies, ...cB.proxies],
    };
  }, [gltf.scene]);

  useEffect(() => () => {
    disposeBatchedMesh(internals.bm);
    disposeBatchedMesh(casings.bm);
  }, [internals.bm, casings.bm]);

  const relatedSet = useMemo(() => buildDependencySet(selectedPartId, allIds, indexData), [selectedPartId, allIds, indexData]);

  // Style internals & casings independently so casings turn translucent at Level 4 while moving internals remain crisp opaque metal.
  useEffect(() => {
    applyBatchedVisibilityAndStyle({
      bm: internals.bm,
      toBatch: internals.toBatch,
      colorOf: baseColor,
      selectedPartId,
      hoveredPartId: g.hoveredPartId,
      isolatedPartId,
      hiddenPartIds,
      relatedSet,
      selectedColor: SELECTED_COLOR,
      hoverColor: HOVER_COLOR,
      wireframe: inspectionMode,
    });
    const casMat = casings.bm.material as THREE.MeshStandardMaterial;
    const isMoving = dissectionLevel === 4 && !isolatedPartId && !selectedPartId;
    applyBatchedVisibilityAndStyle({
      bm: casings.bm,
      toBatch: casings.toBatch,
      colorOf: baseColor,
      selectedPartId,
      hoveredPartId: g.hoveredPartId,
      isolatedPartId,
      hiddenPartIds,
      relatedSet,
      selectedColor: SELECTED_COLOR,
      hoverColor: HOVER_COLOR,
      wireframe: inspectionMode,
    });
    if (isMoving && casMat) {
      casMat.transparent = true;
      casMat.opacity = 0.14;
      casMat.depthWrite = false;
      casMat.envMapIntensity = 0.2;
      casMat.needsUpdate = true;
    }
  }, [internals.bm, internals.toBatch, casings.bm, casings.toBatch, selectedPartId, g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, inspectionMode, dissectionLevel]);

  // Shared matrix updater so both static explode AND live Level 4 kinematics compose accurately.
  const scratchMat = useMemo(() => new THREE.Matrix4(), []);
  const scratchPos = useMemo(() => new THREE.Vector3(), []);
  const scratchQuat = useMemo(() => new THREE.Quaternion(), []);
  const scratchScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);

  const writePose = (bm: THREE.BatchedMesh, toBatch: Record<string, number>, crankDeg: number) => {
    const crankRad = (crankDeg * Math.PI) / 180;
    const camRad = crankRad * 0.5;
    const moving = dissectionLevel === 4;

    for (const [id, batchId] of Object.entries(toBatch)) {
      const [ox, oy, oz] = computeExplodeOffset(indexData?.[id], id, explodeAmount);
      scratchPos.set(ox, oy, oz);
      scratchQuat.identity();
      scratchScale.set(1, 1, 1);

      const rodMatch = /rod-cyl-(\d+)/.exec(id);
      const cylMatch = /cyl-(\d+)/.exec(id);
      const cyl = cylMatch ? parseInt(cylMatch[1], 10) : 0;
      const bankSign = cyl >= 1 && cyl <= 3 ? 1 : -1;

      if (rodMatch && cyl) {
        if (moving) {
          // Exact pivot-compensated rigid transform: v' = pinPos + R(dTheta)*(v - restPinPos)
          // Keeps the small end locked on the wrist pin AND the big end locked on the crankpin (zero drift).
          const pose = evaluateFlat6Cylinder(cyl, crankDeg);
          const restPinX = bankSign * (FLAT6_THROW_R + FLAT6_ROD_LEN);
          const curPinX = bankSign * pose.wristPinOutwardM;
          const dTheta = Math.atan2(pose.crankPinYM, bankSign * (pose.crankPinOutwardM - pose.wristPinOutwardM)) - (bankSign === 1 ? Math.PI : 0);
          scratchQuat.setFromAxisAngle(zAxis, dTheta);
          const cx = indexData?.[id]?.centroid?.[0] ?? (bankSign * (FLAT6_THROW_R + FLAT6_ROD_LEN * 0.5));
          const cy = indexData?.[id]?.centroid?.[1] ?? 0.45;
          const relX = restPinX - cx;
          const relY = 0.45 - cy;
          const cosT = Math.cos(dTheta);
          const sinT = Math.sin(dTheta);
          scratchPos.x += curPinX - cx - (relX * cosT - relY * sinT);
          scratchPos.y += 0.45 - cy - (relX * sinT + relY * cosT);
        }
      } else if (moving) {
        if (id === '20-20-C-crankshaft-flat6' || id === '20-24-C-flywheel-dual-mass' || id === '20-26-C-harmonic-damper-pulley' || id === '20-28-C-timing-chain-drive-sprocket') {
          scratchQuat.setFromAxisAngle(zAxis, -crankRad);
        } else if (id.includes('camshaft-')) {
          scratchQuat.setFromAxisAngle(zAxis, -camRad);
        } else if (cyl && (id.includes('piston-cyl-') || id.includes('pin-cyl-') || id.includes('rings-cyl-'))) {
          const pose = evaluateFlat6Cylinder(cyl, crankDeg);
          scratchPos.x += bankSign * pose.pistonTravelM;
        } else if (cyl && (id.includes('valve-cyl-') || id.includes('follower-'))) {
          const pose = evaluateFlat6Cylinder(cyl, crankDeg);
          const lift = id.includes('exhaust') ? pose.exhaustLiftM : pose.intakeLiftM;
          scratchPos.x -= bankSign * lift;
        } else if (cyl && id.includes('spring-')) {
          const pose = evaluateFlat6Cylinder(cyl, crankDeg);
          const lift = id.includes('exhaust') ? pose.exhaustLiftM : pose.intakeLiftM;
          scratchScale.set(Math.max(0.7, 1 - lift * 18), 1, 1);
        }
      }

      scratchMat.compose(scratchPos, scratchQuat, scratchScale);
      bm.setMatrixAt(batchId, scratchMat);

      const proxy = objectRefs.current.get(id);
      if (proxy) {
        proxy.position.copy(scratchPos);
        proxy.quaternion.copy(scratchQuat);
        proxy.updateMatrixWorld(true);
      }
    }
  };

  useEffect(() => {
    writePose(internals.bm, internals.toBatch, crankDegRef.current);
    writePose(casings.bm, casings.toBatch, crankDegRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- writePose uses refs/latest props
  }, [internals.bm, internals.toBatch, casings.bm, casings.toBatch, indexData, explodeAmount, dissectionLevel]);

  useFrame((state, delta) => {
    if (dissectionLevel !== 4) return;
    const sim = useSimulationStore.getState() as any;
    if (!sim.isPlaying && !sim.isDraggingRPM && sim.manualRPM === null) return;
    const rpm = sim.manualRPM ?? (sim.telemetry?.engineRPM || 900);
    const spd = sim.playbackSpeed || 1;
    crankDegRef.current = advanceCrank(crankDegRef.current, rpm * spd, Math.min(delta, 0.05));
    writePose(internals.bm, internals.toBatch, crankDegRef.current);
    writePose(casings.bm, casings.toBatch, crankDegRef.current);
    state.invalidate();
  });

  const handleClick = (e: ThreeEvent<MouseEvent>, map: Record<number, string>) => {
    e.stopPropagation();
    const bid = (e as any).batchId;
    if (bid !== undefined && map[bid]) selectPart(map[bid]);
  };
  const handleHover = (e: ThreeEvent<PointerEvent>, map: Record<number, string>) => {
    e.stopPropagation();
    const bid = (e as any).batchId;
    if (bid !== undefined && map[bid]) g.hover(map[bid]);
  };

  return (
    <group name="System_20_Engine_Group">
      <primitive object={internals.bm} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, internals.fromBatch)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, internals.fromBatch)} onPointerOut={() => g.hover(null)} />
      <primitive object={casings.bm} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, casings.fromBatch)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, casings.fromBatch)} onPointerOut={() => g.hover(null)} />
      {proxies.map((m) => (
        <mesh
          key={m.id}
          name={m.id}
          userData={{ partId: m.id }}
          geometry={m.mesh.geometry}
          visible={false}
          ref={(el) => {
            if (el) objectRefs.current.set(m.id, el);
            else objectRefs.current.delete(m.id);
          }}
        />
      ))}
    </group>
  );
}
