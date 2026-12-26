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

const BASE_COLOR_30 = new THREE.Color('#A7A49C'); // Cast aluminium
const BASE_COLOR_35 = new THREE.Color('#A1968A'); // Titanium exhaust tone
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
  roughness = 0.45,
  metalness = 0.65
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

  // Lazy load anatomy.index.json
  useEffect(() => {
    fetch(anatomyUrl('/models/porsche-911-gt3-rs-992/anatomy.index.json'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setIndexData(data);
      })
      .catch(() => {});
  }, []);

  // System 30: Transmission (PDK 7-Speed + PTV Differential)
  const trans = useSystemBatchedMesh(
    anatomyUrl('/models/porsche-911-gt3-rs-992/systems/30.glb'),
    BASE_COLOR_30,
    0.45,
    0.65
  );

  // System 35: Exhaust (Headers, Pre-Cats, GPFs, Titanium Muffler, Tailpipes)
  const exhaust = useSystemBatchedMesh(
    anatomyUrl('/models/porsche-911-gt3-rs-992/systems/35.glb'),
    BASE_COLOR_35,
    0.35,
    0.85
  );

  // Object references for DOM raycasting and Box3 projection queries
  const objectRefs = useRef<Map<string, THREE.Object3D>>(new Map());

  // Kinematic rotation angles for Level 4
  const anglesRef = useRef({ input: 0, out: 0, wheel: 0 });

  useEffect(() => () => {
    disposeBatchedMesh(trans.batchedMesh);
    disposeBatchedMesh(exhaust.batchedMesh);
  }, [trans.batchedMesh, exhaust.batchedMesh]);

  const allIds = useMemo(() => [...Object.keys(trans.idToBatchId), ...Object.keys(exhaust.idToBatchId)], [trans.idToBatchId, exhaust.idToBatchId]);
  const relatedSet = useMemo(() => buildDependencySet(selectedPartId, allIds, indexData), [selectedPartId, allIds, indexData]);

  useEffect(() => {
    applyBatchedVisibilityAndStyle({ bm: trans.batchedMesh, toBatch: trans.idToBatchId, colorOf: () => BASE_COLOR_30, selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
    applyBatchedVisibilityAndStyle({ bm: exhaust.batchedMesh, toBatch: exhaust.idToBatchId, colorOf: () => BASE_COLOR_35, selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
  }, [trans.batchedMesh, trans.idToBatchId, exhaust.batchedMesh, exhaust.idToBatchId, selectedPartId, g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, inspectionMode]);

  useEffect(() => {
    applyExplodeTransforms(trans.batchedMesh, trans.idToBatchId, indexData, explodeAmount, dissectionLevel, objectRefs.current);
    applyExplodeTransforms(exhaust.batchedMesh, exhaust.idToBatchId, indexData, explodeAmount, dissectionLevel, objectRefs.current);
  }, [trans.batchedMesh, trans.idToBatchId, exhaust.batchedMesh, exhaust.idToBatchId, indexData, explodeAmount, dissectionLevel]);

  // Level 4: Driveline Kinematics (Shafts, Gears, Ring Gear, Axles) — honors playbackSpeed & preserves explode offset
  useFrame((state, delta) => {
    if (dissectionLevel !== 4 || !trans.batchedMesh || !trans.idToBatchId) return;
    const simState = useSimulationStore.getState() as any;
    if (!simState.isPlaying && !simState.isDraggingRPM && simState.manualRPM === null) return;

    const rpm = simState.manualRPM ?? (simState.telemetry.engineRPM || 850);
    const spd = simState.playbackSpeed || 1;
    const brake = simState.brakeApplication || 0;
    const activeGear = simState.manualGear ?? (simState.telemetry.activeGear || 1);
    const gear = Math.max(1, Math.min(GEAR_RATIOS.length, activeGear));
    const ratio = GEAR_RATIOS[gear - 1] ?? 1;

    const wheelBrakeScale = Math.max(0.05, 1 - brake * 0.95);
    const step = (r: number) => ((r * 2 * Math.PI) / 60) * Math.min(delta, 0.05) * DISPLAY_TIME_SCALE * spd;
    anglesRef.current.input += step(rpm);
    anglesRef.current.out += step(shaftRpm(rpm, ratio) * wheelBrakeScale);
    anglesRef.current.wheel += step(shaftRpm(rpm, ratio, FINAL_DRIVE) * wheelBrakeScale);

    const bm = trans.batchedMesh;
    const ids = trans.idToBatchId;
    const setPart = (id: string, axis: 'z' | 'x', angle: number) => {
      const bId = ids[id];
      if (bId === undefined) return;
      const [ox, oy, oz] = computeExplodeOffset(indexData?.[id], id, explodeAmount);
      const m = axis === 'z' ? new THREE.Matrix4().makeRotationZ(angle) : new THREE.Matrix4().makeRotationX(angle);
      m.setPosition(ox, oy, oz);
      bm.setMatrixAt(bId, m);
    };

    setPart('30-15-C-dual-clutch-wet-pack', 'z', anglesRef.current.input);
    setPart('30-20-C-inner-solid-input-shaft', 'z', anglesRef.current.input);
    setPart('30-22-C-outer-hollow-input-shaft', 'z', anglesRef.current.input);
    setPart('30-25-C-pinion-output-shaft', 'z', -anglesRef.current.out);

    for (let gNum = 1; gNum <= 7; gNum++) {
      const gId = `30-3${gNum}-C-gear-set-${gNum}${gNum === 1 ? 'st' : gNum === 2 ? 'nd' : gNum === 3 ? 'rd' : 'th'}`;
      setPart(gId, 'z', gNum === gear ? anglesRef.current.input : -anglesRef.current.out);
    }
    setPart('30-38-C-gear-set-reverse', 'z', -anglesRef.current.out);
    setPart('30-20-C-ptv-differential-lock', 'x', anglesRef.current.wheel);
    setPart('30-52-C-final-drive-ring-gear', 'x', anglesRef.current.wheel);
    for (const hId of ['30-54-L-halfshaft-high-strength', '30-54-R-halfshaft-high-strength', '30-56-L-inner-cv-joint', '30-56-R-inner-cv-joint', '30-58-L-outer-cv-joint', '30-58-R-outer-cv-joint']) {
      setPart(hId, 'x', anglesRef.current.wheel);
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

  const show30 = activeSystemFilters.length === 0 || activeSystemFilters.includes('30');
  const show35 = activeSystemFilters.length === 0 || activeSystemFilters.includes('35');

  return (
    <group name="Driveline_Group">
      {/* 1. System 30: Transmission BatchedMesh */}
      {show30 && (
        <primitive
          object={trans.batchedMesh}
          onClick={(e: ThreeEvent<MouseEvent>) => handlePointerDown(e, trans.batchIdToId)}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => handlePointerOver(e, trans.batchIdToId)}
          onPointerOut={() => g.hover(null)}
        />
      )}

      {/* 2. System 35: Exhaust BatchedMesh */}
      {show35 && (
        <primitive
          object={exhaust.batchedMesh}
          onClick={(e: ThreeEvent<MouseEvent>) => handlePointerDown(e, exhaust.batchIdToId)}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => handlePointerOver(e, exhaust.batchIdToId)}
          onPointerOut={() => g.hover(null)}
        />
      )}

      {/* 3. Lightweight proxy objects for Three.js raycasting and Box3 projections */}
      {trans.partMeshes.concat(exhaust.partMeshes).map((m) => (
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
