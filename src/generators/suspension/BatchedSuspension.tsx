'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { useSystemGltf } from '../useSystemGltf';
import { restorePartBases } from '../batchedPartBases';
import { useVehicleStore } from '../../stores/vehicleStore';
import { useSimulationStore } from '../../stores/simulationStore';
import { useUIStore } from '../../stores/uiStore';
import { useGenerator } from '../GeneratorKit';
import { useExplodeTween } from '../explodeTween';
import { DISPLAY_TIME_SCALE, shaftRpm } from '../engineKinematics';
import { anatomyUrl } from '../anatomyVersion';
import { GT3_RS_FINAL_DRIVE, GT3_RS_GEAR_RATIOS } from '../driveline/pdkRatios';
import {
  applyBatchedVisibilityAndStyle,
  buildDependencySet,
  computeExplodeOffset,
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

const ARMS_ALU_40 = new THREE.Color('#B8B3AA');
const SPRING_COAT_40 = new THREE.Color('#D4A418');
const DAMPER_40 = new THREE.Color('#3A3A3D');
const RUBBER_45 = new THREE.Color('#242220');
const STEER_45 = new THREE.Color('#787570');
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

/** The steering column climbs at 45 degrees towards the driver. */
const COLUMN_AXIS = new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2);

export function BatchedSuspension() {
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

  const gltf40 = useSystemGltf('40');
  const gltf45 = useSystemGltf('45');

  // Differentiate forged aluminium control arms/uprights vs powder-coated coilover springs & damper bodies.
  const batches40 = useMemo(() => {
    const items = splitMeshes(gltf40.scene);
    const isSpringOrDamper = (id: string) => /spring|damper|coil|bush|boot/.test(id);
    return [
      makeBatch(gltf40.scene, items.filter((m) => isSpringOrDamper(m.id)), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0.42, envMapIntensity: 0.72, side: THREE.DoubleSide }), (id) => (/spring/.test(id) ? SPRING_COAT_40 : DAMPER_40)),
      makeBatch(gltf40.scene, items.filter((m) => !isSpringOrDamper(m.id)), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.78, envMapIntensity: 0.95, side: THREE.DoubleSide }), () => ARMS_ALU_40),
    ];
  }, [gltf40.scene]);

  const steer = useMemo(() => {
    const items = splitMeshes(gltf45.scene);
    return makeBatch(gltf45.scene, items, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.68, envMapIntensity: 0.85, side: THREE.DoubleSide }), (id) => (/bellows|torque-sensor/.test(id) ? RUBBER_45 : STEER_45));
  }, [gltf45.scene]);

  const objectRefs = useRef<Map<string, THREE.Object3D>>(new Map());
  const wheelAngleRef = useRef(0);
  const steerTimeRef = useRef(0);
  const lastCtrlSigRef = useRef('');

  useEffect(() => () => {
    batches40.forEach((b) => disposeBatchedMesh(b.batchedMesh));
    disposeBatchedMesh(steer.batchedMesh);
  }, [batches40, steer.batchedMesh]);

  const allIds = useMemo(() => [...batches40, steer].flatMap((b) => Object.keys(b.idToBatchId)), [batches40, steer]);
  const relatedSet = useMemo(() => buildDependencySet(selectedPartId, allIds, indexData), [selectedPartId, allIds, indexData]);

  useEffect(() => {
    for (const b of [...batches40, steer]) {
      applyBatchedVisibilityAndStyle({ bm: b.batchedMesh, toBatch: b.idToBatchId, colorOf: b.colorOf, selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
    }
  }, [batches40, steer, selectedPartId, g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, inspectionMode]);

  useEffect(() => {
    for (const b of [...batches40, steer]) applyExplode(b, indexData, explodeAmount, objectRefs.current);
  }, [batches40, steer, indexData, explodeAmount, dissectionLevel]);

  useFrame((state, delta) => {
    if (dissectionLevel !== 4) return;
    const simState = useSimulationStore.getState();
    const steerDeg = simState.steeringAngleDeg || 0;
    const compMM = simState.suspensionCompressionMM || 0;
    const brake = simState.brakeApplication || 0;
    const ctrlSig = `${steerDeg.toFixed(2)}|${compMM.toFixed(2)}|${brake.toFixed(2)}|${explodeAmount.toFixed(2)}`;
    const running = simState.isPlaying || simState.isDraggingRPM || simState.manualRPM !== null;
    if (!running && ctrlSig === lastCtrlSigRef.current) return;
    lastCtrlSigRef.current = ctrlSig;

    const rpm = simState.manualRPM ?? (simState.telemetry.engineRPM || 850);
    const spd = simState.playbackSpeed || 1;
    const gear = Math.max(1, Math.min(GT3_RS_GEAR_RATIOS.length, simState.manualGear ?? (simState.telemetry.activeGear || 1)));
    const ratio = GT3_RS_GEAR_RATIOS[gear - 1] ?? 1;
    const dt = Math.min(delta, 0.05) * spd;
    const brakeScale = Math.max(0.05, 1 - brake * 0.95);
    if (running) {
      wheelAngleRef.current -= ((shaftRpm(rpm, ratio, GT3_RS_FINAL_DRIVE) * brakeScale * 2 * Math.PI) / 60) * dt * DISPLAY_TIME_SCALE;
      steerTimeRef.current += dt;
    }

    const compM = compMM / 1000;
    const springScaleY = Math.max(0.68, Math.min(1.22, 1 - compM * 3.8));
    const steerRad = THREE.MathUtils.degToRad(steerDeg !== 0 ? steerDeg : running ? Math.sin(steerTimeRef.current * 1.2) * 4.5 + (simState.telemetry.lateralG || 0) * 3 : 0);

    const scratch = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3(1, 1, 1);
    const yAxis = new THREE.Vector3(0, 1, 0);
    const xAxis = new THREE.Vector3(1, 0, 0);

    const set40 = (id: string, fn: (ox: number, oy: number, oz: number) => void) => {
      for (const b of batches40) {
        const bId = b.idToBatchId[id];
        if (bId === undefined) continue;
        const [ox, oy, oz] = computeExplodeOffset(indexData?.[id], id, explodeAmount, true);
        fn(ox, oy, oz);
        b.batchedMesh.setMatrixAt(bId, scratch);
      }
    };

    for (const spId of ['40-19-FL-spring-helper-set', '40-19-FR-spring-helper-set', '40-36-RL-progressive-spring', '40-36-RR-progressive-spring']) {
      set40(spId, (ox, oy, oz) => scratch.compose(tmpPos.set(ox, oy + compM * 0.5, oz), tmpQuat.identity(), tmpScale.set(1, springScaleY, 1)));
    }
    for (const upId of ['40-14-FL-wheel-upright-knuckle', '40-14-FR-wheel-upright-knuckle']) {
      set40(upId, (ox, oy, oz) => scratch.compose(tmpPos.set(ox, oy + compM, oz), tmpQuat.setFromAxisAngle(yAxis, steerRad), tmpScale.set(1, 1, 1)));
    }
    for (const hId of ['40-16-FL-wheel-bearing-hub', '40-16-FR-wheel-bearing-hub', '40-32-RL-wheel-bearing-hub', '40-32-RR-wheel-bearing-hub']) {
      set40(hId, (ox, oy, oz) => {
        tmpQuat.setFromAxisAngle(xAxis, wheelAngleRef.current);
        if (hId.includes('-F')) tmpQuat.premultiply(new THREE.Quaternion().setFromAxisAngle(yAxis, steerRad));
        scratch.compose(tmpPos.set(ox, oy + compM, oz), tmpQuat, tmpScale.set(1, 1, 1));
      });
    }

    const colId = '45-40-C-steering-column-intermediate';
    if (steer.idToBatchId[colId] !== undefined) {
      const [ox, oy, oz] = computeExplodeOffset(indexData?.[colId], colId, explodeAmount, true);
      steer.batchedMesh.setMatrixAt(steer.idToBatchId[colId], new THREE.Matrix4().makeRotationAxis(COLUMN_AXIS, steerRad * 3.2).setPosition(ox, oy, oz));
    }
    for (const tieId of ['45-30-L-tie-rod-inner-outer', '45-30-R-tie-rod-inner-outer']) {
      if (steer.idToBatchId[tieId] !== undefined) {
        const [ox, oy, oz] = computeExplodeOffset(indexData?.[tieId], tieId, explodeAmount, true);
        steer.batchedMesh.setMatrixAt(steer.idToBatchId[tieId], new THREE.Matrix4().makeTranslation(ox + steerRad * 0.053, oy + compM * 0.3, oz));
      }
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

  const show40 = activeSystemFilters.length === 0 || activeSystemFilters.includes('40');
  const show45 = activeSystemFilters.length === 0 || activeSystemFilters.includes('45');

  return (
    <group name="Suspension_Steering_Group">
      {show40 && batches40.map((b, i) => (
        <primitive key={`b40-${i}`} object={b.batchedMesh} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, b.batchIdToId)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, b.batchIdToId)} onPointerOut={() => g.hover(null)} />
      ))}
      {show45 && (
        <primitive object={steer.batchedMesh} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, steer.batchIdToId)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, steer.batchIdToId)} onPointerOut={() => g.hover(null)} />
      )}
      {[...batches40, steer].flatMap((b) => b.partMeshes).map((m) => (
        <mesh key={m.id} name={m.id} userData={{ partId: m.id }} geometry={m.mesh.geometry} visible={false} ref={(el) => { if (el) objectRefs.current.set(m.id, el); else objectRefs.current.delete(m.id); }} />
      ))}
    </group>
  );
}
