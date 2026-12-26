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
import { GT3_RS_FINAL_DRIVE, GT3_RS_GEAR_RATIOS } from '../driveline/pdkRatios';
import {
  applyBatchedVisibilityAndStyle,
  buildDependencySet,
  computeExplodeOffset,
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

const BASE_COLOR_40 = new THREE.Color('#8A8781'); // Forged aluminium
const BASE_COLOR_45 = new THREE.Color('#5C5C5B'); // Steering cast alloy
const SELECTED_COLOR = new THREE.Color('#F2EDE4'); // Museum Ivory lighter tone highlight
const HOVER_COLOR = new THREE.Color('#D8D3CA'); // Subtle ivory hover

interface IndexEntry {
  id: string;
  name: string;
  systemCode: string;
  parentId: string | null;
  batchId?: number;
  bbox: { min: [number, number, number]; max: [number, number, number] };
  centroid: [number, number, number];
  explode: { axis: [number, number, number]; distance: number; order: number };
  isKinematic: boolean;
}

const GEAR_RATIOS = GT3_RS_GEAR_RATIOS;
const FINAL_DRIVE = GT3_RS_FINAL_DRIVE;

function useSystemBatchedMesh(
  glbPath: string,
  baseColor: THREE.Color,
  roughness = 0.50,
  metalness = 0.60
) {
  const gltf = useGLTF(glbPath, false, true);

  return useMemo(() => {
    const meshes: { id: string; mesh: THREE.Mesh }[] = [];
    gltf.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.name) {
        meshes.push({ id: o.name, mesh: o as THREE.Mesh });
      }
    });

    let maxVertices = 0;
    let maxIndices = 0;
    for (const m of meshes) {
      const geom = m.mesh.geometry;
      maxVertices += geom.attributes.position.count;
      maxIndices += geom.index ? geom.index.count : geom.attributes.position.count;
    }

    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xffffff),
      roughness,
      metalness,
      side: THREE.DoubleSide,
    });

    const bm = new THREE.BatchedMesh(
      Math.max(1, meshes.length),
      Math.max(1, maxVertices),
      Math.max(1, maxIndices),
      material
    );
    const toBatch: Record<string, number> = {};
    const fromBatch: Record<number, string> = {};

    const identity = new THREE.Matrix4();
    for (const m of meshes) {
      const geomId = bm.addGeometry(m.mesh.geometry);
      const instanceId = bm.addInstance(geomId);
      toBatch[m.id] = instanceId;
      fromBatch[instanceId] = m.id;
      bm.setMatrixAt(instanceId, identity);
      bm.setColorAt(instanceId, baseColor);
    }

    // Put back each part's real size and placement (dropped by quantize at build time).
    const proxies = restorePartBases(bm, gltf.scene, meshes, toBatch);
    return { batchedMesh: bm, idToBatchId: toBatch, batchIdToId: fromBatch, partMeshes: proxies };
  }, [gltf.scene, baseColor, roughness, metalness]);
}

function applySystemStyling(
  bm: THREE.BatchedMesh | null,
  toBatch: Record<string, number>,
  baseCol: THREE.Color,
  selectedPartId: string | null,
  hoveredPartId: string | null,
  isolatedPartId: string | null
) {
  if (!bm) return;
  const seeThrough = selectedPartId !== null && !isolatedPartId; // all but the selection turn see-through
  const mat = bm.material as THREE.MeshStandardMaterial;
  if (mat) {
    if (mat.transparent !== seeThrough || mat.opacity !== (seeThrough ? 0.15 : 1.0)) {
      mat.transparent = seeThrough;
      mat.opacity = seeThrough ? 0.15 : 1.0;
      mat.depthWrite = !seeThrough;
      mat.envMapIntensity = seeThrough ? 0.2 : 1; // no bright studio reflections on see-through parts
      mat.needsUpdate = true;
    }
  }

  for (const [id, batchId] of Object.entries(toBatch)) {
    if (selectedPartId === id) {
      bm.setColorAt(batchId, SELECTED_COLOR);
    } else if (hoveredPartId === id) {
      bm.setColorAt(batchId, HOVER_COLOR);
    } else {
      bm.setColorAt(batchId, baseCol);
    }

    const visible = (!isolatedPartId || isolatedPartId === id) && selectedPartId !== id; // the selection is drawn by SelectedPart
    bm.setVisibleAt(batchId, visible);
  }
  if ((bm as any).instanceColor) {
    (bm as any).instanceColor.needsUpdate = true;
  }
}

function applyExplodeTransforms(
  bm: THREE.BatchedMesh | null,
  toBatch: Record<string, number>,
  indexData: Record<string, IndexEntry> | null,
  explodeAmount: number,
  dissectionLevel: number,
  objectRefs: Map<string, THREE.Object3D>
) {
  if (!bm || !indexData || (dissectionLevel === 4 && explodeAmount <= 0)) return;
  const mat = new THREE.Matrix4();

  for (const [id, batchId] of Object.entries(toBatch)) {
    const entry = indexData[id];
    if (entry && entry.explode && explodeAmount > 0) {
      const offX = entry.explode.axis[0] * entry.explode.distance * explodeAmount;
      const offY = entry.explode.axis[1] * entry.explode.distance * explodeAmount;
      const offZ = entry.explode.axis[2] * entry.explode.distance * explodeAmount;
      mat.makeTranslation(offX, offY, offZ);
    } else {
      mat.identity();
    }
    bm.setMatrixAt(batchId, mat);

    const proxy = objectRefs.get(id);
    if (proxy) {
      proxy.position.set(mat.elements[12], mat.elements[13], mat.elements[14]);
      proxy.updateMatrixWorld(true);
    }
  }
}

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
      .then((data) => {
        if (data) setIndexData(data);
      })
      .catch(() => {});
  }, []);

  // System 40: Suspension & Rear-Axle Steer
  const susp = useSystemBatchedMesh(
    anatomyUrl('/models/porsche-911-gt3-rs-992/systems/40.glb'),
    BASE_COLOR_40,
    0.48,
    0.62
  );

  // System 45: Steering System
  const steer = useSystemBatchedMesh(
    anatomyUrl('/models/porsche-911-gt3-rs-992/systems/45.glb'),
    BASE_COLOR_45,
    0.44,
    0.68
  );

  const objectRefs = useRef<Map<string, THREE.Object3D>>(new Map());
  const wheelAngleRef = useRef(0);
  const steerTimeRef = useRef(0);
  const lastCtrlSigRef = useRef('');

  useEffect(() => () => {
    disposeBatchedMesh(susp.batchedMesh);
    disposeBatchedMesh(steer.batchedMesh);
  }, [susp.batchedMesh, steer.batchedMesh]);

  const allIds = useMemo(() => [...Object.keys(susp.idToBatchId), ...Object.keys(steer.idToBatchId)], [susp.idToBatchId, steer.idToBatchId]);
  const relatedSet = useMemo(() => buildDependencySet(selectedPartId, allIds, indexData), [selectedPartId, allIds, indexData]);

  useEffect(() => {
    applyBatchedVisibilityAndStyle({ bm: susp.batchedMesh, toBatch: susp.idToBatchId, colorOf: () => BASE_COLOR_40, selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
    applyBatchedVisibilityAndStyle({ bm: steer.batchedMesh, toBatch: steer.idToBatchId, colorOf: () => BASE_COLOR_45, selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
  }, [susp.batchedMesh, susp.idToBatchId, steer.batchedMesh, steer.idToBatchId, selectedPartId, g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, inspectionMode]);

  useEffect(() => {
    applyExplodeTransforms(susp.batchedMesh, susp.idToBatchId, indexData, explodeAmount, dissectionLevel, objectRefs.current);
    applyExplodeTransforms(steer.batchedMesh, steer.idToBatchId, indexData, explodeAmount, dissectionLevel, objectRefs.current);
  }, [susp.batchedMesh, susp.idToBatchId, steer.batchedMesh, steer.idToBatchId, indexData, explodeAmount, dissectionLevel]);

  // Level 4: Suspension & Steering Kinematics — reacts to real RPM, gear, steering angle, compression & brake
  useFrame((state, delta) => {
    if (dissectionLevel !== 4 || !susp.batchedMesh || !susp.idToBatchId) return;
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
    const activeGear = simState.manualGear ?? (simState.telemetry.activeGear || 1);
    const gear = Math.max(1, Math.min(GEAR_RATIOS.length, activeGear));
    const ratio = GEAR_RATIOS[gear - 1] ?? 1;

    const dt = Math.min(delta, 0.05) * spd;
    const brakeScale = Math.max(0.05, 1 - brake * 0.95);
    if (running) {
      wheelAngleRef.current += ((shaftRpm(rpm, ratio, FINAL_DRIVE) * brakeScale * 2 * Math.PI) / 60) * dt * DISPLAY_TIME_SCALE;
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

    for (const spId of ['40-19-FL-spring-helper-set', '40-19-FR-spring-helper-set', '40-36-RL-progressive-spring', '40-36-RR-progressive-spring']) {
      const bId = susp.idToBatchId[spId];
      if (bId !== undefined) {
        const [ox, oy, oz] = computeExplodeOffset(indexData?.[spId], spId, explodeAmount);
        scratch.compose(tmpPos.set(ox, oy + compM * 0.5, oz), tmpQuat.identity(), tmpScale.set(1, springScaleY, 1));
        susp.batchedMesh.setMatrixAt(bId, scratch);
      }
    }

    for (const upId of ['40-14-FL-wheel-upright-knuckle', '40-14-FR-wheel-upright-knuckle']) {
      const bId = susp.idToBatchId[upId];
      if (bId !== undefined) {
        const [ox, oy, oz] = computeExplodeOffset(indexData?.[upId], upId, explodeAmount);
        scratch.compose(tmpPos.set(ox, oy + compM, oz), tmpQuat.setFromAxisAngle(yAxis, steerRad), tmpScale.set(1, 1, 1));
        susp.batchedMesh.setMatrixAt(bId, scratch);
      }
    }

    for (const hId of ['40-16-FL-wheel-bearing-hub', '40-16-FR-wheel-bearing-hub', '40-32-RL-wheel-bearing-hub', '40-32-RR-wheel-bearing-hub']) {
      const bId = susp.idToBatchId[hId];
      if (bId !== undefined) {
        const [ox, oy, oz] = computeExplodeOffset(indexData?.[hId], hId, explodeAmount);
        const isFront = hId.includes('-F');
        tmpQuat.setFromAxisAngle(xAxis, wheelAngleRef.current);
        if (isFront) tmpQuat.premultiply(new THREE.Quaternion().setFromAxisAngle(yAxis, steerRad));
        scratch.compose(tmpPos.set(ox, oy + compM, oz), tmpQuat, tmpScale.set(1, 1, 1));
        susp.batchedMesh.setMatrixAt(bId, scratch);
      }
    }

    if (steer.batchedMesh && steer.idToBatchId) {
      const colId = '45-40-C-steering-column-intermediate';
      if (steer.idToBatchId[colId] !== undefined) {
        const [ox, oy, oz] = computeExplodeOffset(indexData?.[colId], colId, explodeAmount);
        steer.batchedMesh.setMatrixAt(steer.idToBatchId[colId], new THREE.Matrix4().makeRotationZ(steerRad * 3.2).setPosition(ox, oy, oz));
      }
      for (const tieId of ['45-30-L-tie-rod-inner-outer', '45-30-R-tie-rod-inner-outer']) {
        if (steer.idToBatchId[tieId] !== undefined) {
          const [ox, oy, oz] = computeExplodeOffset(indexData?.[tieId], tieId, explodeAmount);
          steer.batchedMesh.setMatrixAt(steer.idToBatchId[tieId], new THREE.Matrix4().makeTranslation(ox + steerRad * 0.045, oy + compM * 0.3, oz));
        }
      }
    }
    state.invalidate();
  });

  const handlePointerDown = (
    e: ThreeEvent<MouseEvent>,
    fromBatch: Record<number, string>
  ) => {
    e.stopPropagation();
    const batchId = (e as any).batchId;
    if (batchId !== undefined && fromBatch[batchId]) {
      selectPart(fromBatch[batchId]);
    }
  };

  const handlePointerOver = (
    e: ThreeEvent<PointerEvent>,
    fromBatch: Record<number, string>
  ) => {
    e.stopPropagation();
    const batchId = (e as any).batchId;
    if (batchId !== undefined && fromBatch[batchId]) {
      g.hover(fromBatch[batchId]);
    }
  };

  const show40 = activeSystemFilters.length === 0 || activeSystemFilters.includes('40');
  const show45 = activeSystemFilters.length === 0 || activeSystemFilters.includes('45');

  return (
    <group name="Suspension_Steering_Group">
      {/* 1. System 40: Suspension BatchedMesh */}
      {show40 && (
        <primitive
          object={susp.batchedMesh}
          onClick={(e: ThreeEvent<MouseEvent>) => handlePointerDown(e, susp.batchIdToId)}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => handlePointerOver(e, susp.batchIdToId)}
          onPointerOut={() => g.hover(null)}
        />
      )}

      {/* 2. System 45: Steering BatchedMesh */}
      {show45 && (
        <primitive
          object={steer.batchedMesh}
          onClick={(e: ThreeEvent<MouseEvent>) => handlePointerDown(e, steer.batchIdToId)}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => handlePointerOver(e, steer.batchIdToId)}
          onPointerOut={() => g.hover(null)}
        />
      )}

      {/* 3. Lightweight proxy objects for Three.js raycasting and Box3 projections */}
      {susp.partMeshes.concat(steer.partMeshes).map((m) => (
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
