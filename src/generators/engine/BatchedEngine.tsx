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
  [/cam-cover|plenum|air-|timing-chain-cover|ignition-coil/, new THREE.Color('#272624')],
  [/piston-cyl/, new THREE.Color('#DFDBD2')],
  [/valve-cyl|spring-/, new THREE.Color('#C4C0B7')],
  [/crankshaft|flywheel|damper|rod-cyl/, new THREE.Color('#95989B')],
  [/chain|sprocket|bearing/, new THREE.Color('#6D6C69')],
  [/crankcase|cylinder-head|oil-tank|carrier/, new THREE.Color('#B9B4AA')],
];
const SELECTED_COLOR = new THREE.Color('#F2EDE4');
const HOVER_COLOR = new THREE.Color('#D8D3CA');
const STEEL = new THREE.Color('#989A9B');
const baseColor = (id: string) => TONES.find(([re]) => re.test(id))?.[1] ?? STEEL;

const CASING_RE = /crankcase|cylinder-head|cam-cover|timing-chain-cover|intake-plenum|air-cleaner|air-filter/;
const POLYMER_RE = /cam-cover|intake-plenum|air-cleaner|air-filter|ignition-coil/;

function createBatch(root: THREE.Object3D, items: { id: string; mesh: THREE.Mesh }[], mat: THREE.Material) {
  let maxVerts = 0;
  let maxIdx = 0;
  for (const m of items) {
    maxVerts += m.mesh.geometry.attributes.position.count;
    maxIdx += m.mesh.geometry.index ? m.mesh.geometry.index.count : m.mesh.geometry.attributes.position.count;
  }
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
  const manualCrankDeg = useSimulationStore((s) => s.manualCrankDeg);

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

  // Split into 3 authentic PBR finishes: forged steel/titanium internals, cast aluminium casings, satin carbon/polymer covers & plenum.
  const { internals, casings, polymers, allIds, proxies } = useMemo(() => {
    const intItems: { id: string; mesh: THREE.Mesh }[] = [];
    const casItems: { id: string; mesh: THREE.Mesh }[] = [];
    const polItems: { id: string; mesh: THREE.Mesh }[] = [];
    gltf.scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh || !o.name) return;
      const item = { id: o.name, mesh: o as THREE.Mesh };
      if (POLYMER_RE.test(o.name)) polItems.push(item);
      else if (CASING_RE.test(o.name)) casItems.push(item);
      else intItems.push(item);
    });
    const iB = createBatch(gltf.scene, intItems, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.88, envMapIntensity: 1.05, side: THREE.DoubleSide }));
    const cB = createBatch(gltf.scene, casItems, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.56, envMapIntensity: 0.85, side: THREE.DoubleSide }));
    const pB = createBatch(gltf.scene, polItems, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.64, metalness: 0.08, envMapIntensity: 0.42, side: THREE.DoubleSide }));
    return {
      internals: iB,
      casings: cB,
      polymers: pB,
      allIds: [...Object.keys(iB.toBatch), ...Object.keys(cB.toBatch), ...Object.keys(pB.toBatch)],
      proxies: [...iB.proxies, ...cB.proxies, ...pB.proxies],
    };
  }, [gltf.scene]);

  useEffect(() => () => {
    disposeBatchedMesh(internals.bm);
    disposeBatchedMesh(casings.bm);
    disposeBatchedMesh(polymers.bm);
  }, [internals.bm, casings.bm, polymers.bm]);

  const relatedSet = useMemo(() => buildDependencySet(selectedPartId, allIds, indexData), [selectedPartId, allIds, indexData]);

  useEffect(() => {
    const common = { colorOf: baseColor, selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode };
    applyBatchedVisibilityAndStyle({ bm: internals.bm, toBatch: internals.toBatch, ...common });
    applyBatchedVisibilityAndStyle({ bm: casings.bm, toBatch: casings.toBatch, ...common });
    applyBatchedVisibilityAndStyle({ bm: polymers.bm, toBatch: polymers.toBatch, ...common });
    const isMoving = dissectionLevel === 4 && !isolatedPartId && !selectedPartId;
    if (isMoving) {
      for (const bm of [casings.bm, polymers.bm]) {
        const m = bm.material as THREE.MeshStandardMaterial;
        m.transparent = true;
        m.opacity = 0.14;
        m.depthWrite = false;
        m.envMapIntensity = 0.18;
        m.needsUpdate = true;
      }
    }
  }, [internals, casings, polymers, selectedPartId, g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, inspectionMode, dissectionLevel]);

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
          // Anchor outer spring seat end flush on cylinder head while retainer end compresses inward with valve.
          const pose = evaluateFlat6Cylinder(cyl, crankDeg);
          const lift = id.includes('exhaust') ? pose.exhaustLiftM : pose.intakeLiftM;
          const bb = indexData?.[id]?.bbox;
          const halfLen = bb ? Math.max(0.014, (bb.max[0] - bb.min[0]) * 0.5) : 0.025;
          const sX = Math.max(0.65, 1 - lift / (2 * halfLen));
          scratchScale.set(sX, 1, 1);
          scratchPos.x += bankSign * (1 - sX) * halfLen;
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
    if (manualCrankDeg !== null) crankDegRef.current = manualCrankDeg;
    writePose(internals.bm, internals.toBatch, crankDegRef.current);
    writePose(casings.bm, casings.toBatch, crankDegRef.current);
    writePose(polymers.bm, polymers.toBatch, crankDegRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- writePose uses refs/latest props
  }, [internals, casings, polymers, indexData, explodeAmount, dissectionLevel, manualCrankDeg]);

  useFrame((state, delta) => {
    if (dissectionLevel !== 4) return;
    const sim = useSimulationStore.getState() as any;
    if (sim.manualCrankDeg !== null) return;
    if (!sim.isPlaying && !sim.isDraggingRPM && sim.manualRPM === null) return;
    const rpm = sim.manualRPM ?? (sim.telemetry?.engineRPM || 900);
    const spd = sim.playbackSpeed || 1;
    crankDegRef.current = advanceCrank(crankDegRef.current, rpm * spd, Math.min(delta, 0.05));
    writePose(internals.bm, internals.toBatch, crankDegRef.current);
    writePose(casings.bm, casings.toBatch, crankDegRef.current);
    writePose(polymers.bm, polymers.toBatch, crankDegRef.current);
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
      <primitive object={polymers.bm} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, polymers.fromBatch)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, polymers.fromBatch)} onPointerOut={() => g.hover(null)} />
      {proxies.map((m) => (
        <mesh key={m.id} name={m.id} userData={{ partId: m.id }} geometry={m.mesh.geometry} visible={false} ref={(el) => { if (el) objectRefs.current.set(m.id, el); else objectRefs.current.delete(m.id); }} />
      ))}
    </group>
  );
}
