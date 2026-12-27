'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { restorePartBases } from '../batchedPartBases';
import { useVehicleStore } from '../../stores/vehicleStore';
import { useSimulationStore } from '../../stores/simulationStore';
import { useUIStore } from '../../stores/uiStore';
import { useGenerator } from '../GeneratorKit';
import { useExplodeTween } from '../explodeTween';
import { DISPLAY_TIME_SCALE, shaftRpm } from '../engineKinematics';
import { anatomyUrl } from '../anatomyVersion';
import { GT3_RS_FINAL_DRIVE, GT3_RS_GEAR_RATIOS } from './pdkRatios';
import {
  applyBatchedVisibilityAndStyle,
  buildDependencySet,
  computeExplodeOffset,
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

const CAST_ALU_30 = new THREE.Color('#ABA79E');
const GEAR_STEEL_30 = new THREE.Color('#929598');
const TITANIUM_35 = new THREE.Color('#B5A592');
const HEAT_SHIELD_35 = new THREE.Color('#6C6862');
const SELECTED_COLOR = new THREE.Color('#F2EDE4');
const HOVER_COLOR = new THREE.Color('#D8D3CA');

interface BatchGroup {
  batchedMesh: THREE.BatchedMesh;
  idToBatchId: Record<string, number>;
  batchIdToId: Record<number, string>;
  partMeshes: { id: string; mesh: THREE.Mesh }[];
  colorOf: (id: string) => THREE.Color;
}

function makeBatch(root: THREE.Object3D, items: { id: string; mesh: THREE.Mesh }[], mat: THREE.Material, colorOf: (id: string) => THREE.Color): BatchGroup {
  let maxV = 0;
  let maxI = 0;
  for (const m of items) {
    maxV += m.mesh.geometry.attributes.position.count;
    maxI += m.mesh.geometry.index ? m.mesh.geometry.index.count : m.mesh.geometry.attributes.position.count;
  }
  const bm = new THREE.BatchedMesh(Math.max(1, items.length), Math.max(1, maxV), Math.max(1, maxI), mat);
  const toBatch: Record<string, number> = {};
  const fromBatch: Record<number, string> = {};
  const idMat = new THREE.Matrix4();
  for (const m of items) {
    const gId = bm.addGeometry(m.mesh.geometry);
    const iId = bm.addInstance(gId);
    toBatch[m.id] = iId;
    fromBatch[iId] = m.id;
    bm.setMatrixAt(iId, idMat);
    bm.setColorAt(iId, colorOf(m.id));
  }
  return { batchedMesh: bm, idToBatchId: toBatch, batchIdToId: fromBatch, partMeshes: restorePartBases(bm, root, items, toBatch), colorOf };
}

function splitMeshes(root: THREE.Object3D) {
  const out: { id: string; mesh: THREE.Mesh }[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name) out.push({ id: o.name, mesh: o as THREE.Mesh }); });
  return out;
}

function applyExplode(grp: BatchGroup, indexData: Record<string, SystemIndexEntry> | null, explodeAmount: number, objectRefs: Map<string, THREE.Object3D>) {
  const mat = new THREE.Matrix4();
  for (const [id, bId] of Object.entries(grp.idToBatchId)) {
    const [ox, oy, oz] = computeExplodeOffset(indexData?.[id], id, explodeAmount, true);
    mat.makeTranslation(ox, oy, oz);
    grp.batchedMesh.setMatrixAt(bId, mat);
    const proxy = objectRefs.get(id);
    if (proxy) { proxy.position.set(ox, oy, oz); proxy.updateMatrixWorld(true); }
  }
}

export function BatchedDriveline() {
  const g = useGenerator();
  const selectPart = useVehicleStore((s) => s.selectPart);
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const hiddenPartIds = useVehicleStore((s) => s.hiddenPartIds);
  const activeSystemFilters = useVehicleStore((s) => s.activeSystemFilters);
  const inspectionMode = useUIStore((s) => s.inspectionMode);
  const explodeAmount = useExplodeTween((s) => s.value);
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);

  const [indexData, setIndexData] = useState<Record<string, SystemIndexEntry> | null>(null);
  useEffect(() => {
    fetch(anatomyUrl('/models/porsche-911-gt3-rs-992/anatomy.index.json'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data) setIndexData(data); })
      .catch(() => {});
  }, []);

  const gltf30 = useGLTF(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/30.glb'), false, true);
  const gltf35 = useGLTF(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/35.glb'), false, true);

  // Differentiate cast aluminium PDK case vs steel gears/shafts, and brushed titanium exhaust vs dark heat shields.
  const batches30 = useMemo(() => {
    const items = splitMeshes(gltf30.scene);
    const isCase = (id: string) => /housing|casing|cover|pan|mount/.test(id);
    return [
      makeBatch(gltf30.scene, items.filter((m) => isCase(m.id)), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.56, envMapIntensity: 0.85, side: THREE.DoubleSide }), () => CAST_ALU_30),
      makeBatch(gltf30.scene, items.filter((m) => !isCase(m.id)), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.86, envMapIntensity: 1.0, side: THREE.DoubleSide }), () => GEAR_STEEL_30),
    ];
  }, [gltf30.scene]);

  const batches35 = useMemo(() => {
    const items = splitMeshes(gltf35.scene);
    const isShield = (id: string) => /heat-shield|shield/.test(id);
    return [
      makeBatch(gltf35.scene, items.filter((m) => isShield(m.id)), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58, metalness: 0.55, envMapIntensity: 0.65, side: THREE.DoubleSide }), () => HEAT_SHIELD_35),
      makeBatch(gltf35.scene, items.filter((m) => !isShield(m.id)), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.27, metalness: 0.9, envMapIntensity: 1.08, side: THREE.DoubleSide }), () => TITANIUM_35),
    ];
  }, [gltf35.scene]);

  const objectRefs = useRef<Map<string, THREE.Object3D>>(new Map());
  const anglesRef = useRef({ input: 0, out: 0, wheel: 0 });

  useEffect(() => () => {
    batches30.forEach((b) => disposeBatchedMesh(b.batchedMesh));
    batches35.forEach((b) => disposeBatchedMesh(b.batchedMesh));
  }, [batches30, batches35]);

  const allIds = useMemo(() => [...batches30, ...batches35].flatMap((b) => Object.keys(b.idToBatchId)), [batches30, batches35]);
  const relatedSet = useMemo(() => buildDependencySet(selectedPartId, allIds, indexData), [selectedPartId, allIds, indexData]);

  useEffect(() => {
    for (const b of [...batches30, ...batches35]) {
      applyBatchedVisibilityAndStyle({ bm: b.batchedMesh, toBatch: b.idToBatchId, colorOf: b.colorOf, selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
    }
  }, [batches30, batches35, selectedPartId, g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, inspectionMode]);

  useEffect(() => {
    for (const b of [...batches30, ...batches35]) applyExplode(b, indexData, explodeAmount, objectRefs.current);
  }, [batches30, batches35, indexData, explodeAmount, dissectionLevel]);

  useFrame((state, delta) => {
    if (dissectionLevel !== 4) return;
    const simState = useSimulationStore.getState() as any;
    if (!simState.isPlaying && !simState.isDraggingRPM && simState.manualRPM === null) return;
    const rpm = simState.manualRPM ?? (simState.telemetry.engineRPM || 850);
    const spd = simState.playbackSpeed || 1;
    const brake = simState.brakeApplication || 0;
    const gear = Math.max(1, Math.min(GT3_RS_GEAR_RATIOS.length, simState.manualGear ?? (simState.telemetry.activeGear || 1)));
    const ratio = GT3_RS_GEAR_RATIOS[gear - 1] ?? 1;
    const wheelBrakeScale = Math.max(0.05, 1 - brake * 0.95);
    const step = (r: number) => ((r * 2 * Math.PI) / 60) * Math.min(delta, 0.05) * DISPLAY_TIME_SCALE * spd;
    anglesRef.current.input += step(rpm);
    anglesRef.current.out += step(shaftRpm(rpm, ratio) * wheelBrakeScale);
    anglesRef.current.wheel += step(shaftRpm(rpm, ratio, GT3_RS_FINAL_DRIVE) * wheelBrakeScale);

    const setPart = (id: string, axis: 'z' | 'x', angle: number) => {
      for (const b of batches30) {
        const bId = b.idToBatchId[id];
        if (bId === undefined) continue;
        const [ox, oy, oz] = computeExplodeOffset(indexData?.[id], id, explodeAmount, true);
        const m = axis === 'z' ? new THREE.Matrix4().makeRotationZ(angle) : new THREE.Matrix4().makeRotationX(angle);
        m.setPosition(ox, oy, oz);
        b.batchedMesh.setMatrixAt(bId, m);
      }
    };
    setPart('30-15-C-dual-clutch-wet-pack', 'z', anglesRef.current.input);
    setPart('30-20-C-inner-solid-input-shaft', 'z', anglesRef.current.input);
    setPart('30-22-C-outer-hollow-input-shaft', 'z', anglesRef.current.input);
    setPart('30-25-C-pinion-output-shaft', 'z', -anglesRef.current.out);
    for (let gNum = 1; gNum <= 7; gNum++) {
      setPart(`30-3${gNum}-C-gear-set-${gNum}${gNum === 1 ? 'st' : gNum === 2 ? 'nd' : gNum === 3 ? 'rd' : 'th'}`, 'z', gNum === gear ? anglesRef.current.input : -anglesRef.current.out);
    }
    setPart('30-38-C-gear-set-reverse', 'z', -anglesRef.current.out);
    setPart('30-20-C-ptv-differential-lock', 'x', anglesRef.current.wheel);
    setPart('30-52-C-final-drive-ring-gear', 'x', anglesRef.current.wheel);
    for (const hId of ['30-54-L-halfshaft-high-strength', '30-54-R-halfshaft-high-strength', '30-56-L-inner-cv-joint', '30-56-R-inner-cv-joint', '30-58-L-outer-cv-joint', '30-58-R-outer-cv-joint']) {
      setPart(hId, 'x', anglesRef.current.wheel);
    }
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

  const show30 = activeSystemFilters.length === 0 || activeSystemFilters.includes('30');
  const show35 = activeSystemFilters.length === 0 || activeSystemFilters.includes('35');

  return (
    <group name="Driveline_Group">
      {show30 && batches30.map((b, i) => (
        <primitive key={`b30-${i}`} object={b.batchedMesh} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, b.batchIdToId)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, b.batchIdToId)} onPointerOut={() => g.hover(null)} />
      ))}
      {show35 && batches35.map((b, i) => (
        <primitive key={`b35-${i}`} object={b.batchedMesh} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, b.batchIdToId)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, b.batchIdToId)} onPointerOut={() => g.hover(null)} />
      ))}
      {[...batches30, ...batches35].flatMap((b) => b.partMeshes).map((m) => (
        <mesh key={m.id} name={m.id} userData={{ partId: m.id }} geometry={m.mesh.geometry} visible={false} ref={(el) => { if (el) objectRefs.current.set(m.id, el); else objectRefs.current.delete(m.id); }} />
      ))}
    </group>
  );
}
