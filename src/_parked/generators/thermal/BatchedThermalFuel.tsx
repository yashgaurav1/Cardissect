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
import { DISPLAY_TIME_SCALE } from '../engineKinematics';
import { anatomyUrl } from '../anatomyVersion';
import {
  applyBatchedVisibilityAndStyle,
  buildDependencySet,
  computeExplodeOffset,
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

const METAL_60 = new THREE.Color('#A8A49B');
const DUCT_60 = new THREE.Color('#1F1E1C');
const TANK_60 = new THREE.Color('#CFC8BC');
const FUEL_CELL = new THREE.Color('#1E1D1B');
const METAL_70 = new THREE.Color('#B0ABA2');
const SELECTED_COLOR = new THREE.Color('#F2EDE4');
const HOVER_COLOR = new THREE.Color('#D8D3CA');

interface BatchGroup {
  batchedMesh: THREE.BatchedMesh;
  idToBatchId: Record<string, number>;
  batchIdToId: Record<number, string>;
  partMeshes: { id: string; mesh: THREE.Mesh }[];
  colorOf: (id: string) => THREE.Color;
}

function makeBatch(
  root: THREE.Object3D,
  items: { id: string; mesh: THREE.Mesh }[],
  mat: THREE.Material,
  colorOf: (id: string) => THREE.Color
): BatchGroup {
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
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name) out.push({ id: o.name, mesh: o as THREE.Mesh });
  });
  return out;
}

function applyTransforms(
  grp: BatchGroup,
  indexData: Record<string, SystemIndexEntry> | null,
  explodeAmount: number,
  dissectionLevel: number,
  proxies: Map<string, THREE.Object3D>,
  kinMap?: Record<string, { angle: number; axis: [number, number, number] }>
) {
  const mat = new THREE.Matrix4();
  const rotMat = new THREE.Matrix4();
  for (const [id, bId] of Object.entries(grp.idToBatchId)) {
    mat.identity();
    const kin = kinMap?.[id];
    if (kin && dissectionLevel === 4) mat.multiply(rotMat.makeRotationAxis(new THREE.Vector3(...kin.axis), kin.angle));
    const [ox, oy, oz] = computeExplodeOffset(indexData?.[id], id, explodeAmount, true);
    mat.setPosition(mat.elements[12] + ox, mat.elements[13] + oy, mat.elements[14] + oz);
    grp.batchedMesh.setMatrixAt(bId, mat);
    const proxy = proxies.get(id);
    if (proxy) {
      proxy.position.setFromMatrixPosition(mat);
      proxy.updateMatrixWorld(true);
    }
  }
}

export function BatchedThermalFuel() {
  const g = useGenerator();
  const selectPart = useVehicleStore((s) => s.selectPart);
  const hiddenPartIds = useVehicleStore((s) => s.hiddenPartIds);
  const activeSystemFilters = useVehicleStore((s) => s.activeSystemFilters);
  const inspectionMode = useUIStore((s) => s.inspectionMode);
  const [indexData, setIndexData] = useState<Record<string, SystemIndexEntry> | null>(null);

  useEffect(() => {
    fetch(anatomyUrl('/models/porsche-911-gt3-rs-992/anatomy.index.json'))
      .then((res) => res.json())
      .then((data) => {
        setIndexData(data);
        if (typeof window !== 'undefined') (window as any).__cardissect_anatomy_index = data;
      })
      .catch((err) => console.error('[BatchedThermalFuel] failed to load index:', err));
  }, []);

  const gltf60 = useGLTF(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/60.glb'), false, true);
  const gltf70 = useGLTF(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/70.glb'), false, true);

  // Distinct cooling & fuel PBR batches: carbon ducts, translucent polymer expansion tank, brushed aluminium cores/pipes.
  const batches60 = useMemo(() => {
    const items = splitMeshes(gltf60.scene);
    const isDuct = (id: string) => id.includes('air-duct') || id.includes('hood-air-guide');
    const isTank = (id: string) => id.includes('expansion-tank');
    const ductMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.08, envMapIntensity: 0.38, side: THREE.DoubleSide });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.44, metalness: 0.02, transparent: true, opacity: 0.86, envMapIntensity: 0.55, side: THREE.DoubleSide });
    tankMat.userData.baseOpacity = 0.86;
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.84, envMapIntensity: 0.98, side: THREE.DoubleSide });
    return [
      makeBatch(gltf60.scene, items.filter((m) => isDuct(m.id)), ductMat, () => DUCT_60),
      makeBatch(gltf60.scene, items.filter((m) => isTank(m.id)), tankMat, () => TANK_60),
      makeBatch(gltf60.scene, items.filter((m) => !isDuct(m.id) && !isTank(m.id)), metalMat, () => METAL_60),
    ];
  }, [gltf60.scene]);

  const batches70 = useMemo(() => {
    const items = splitMeshes(gltf70.scene);
    const isMetal = (id: string) => id.includes('pump') || id.includes('filter') || id.includes('neck') || id.includes('rail');
    const compMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66, metalness: 0.06, envMapIntensity: 0.4, side: THREE.DoubleSide });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.84, envMapIntensity: 0.98, side: THREE.DoubleSide });
    return [
      makeBatch(gltf70.scene, items.filter((m) => !isMetal(m.id)), compMat, () => FUEL_CELL),
      makeBatch(gltf70.scene, items.filter((m) => isMetal(m.id)), metalMat, () => METAL_70),
    ];
  }, [gltf70.scene]);

  const proxyRefs = useRef<Map<string, THREE.Object3D>>(new Map());
  const fanAngleRef = useRef(0);
  const pumpAngleRef = useRef(0);

  useEffect(() => () => {
    batches60.forEach((b) => disposeBatchedMesh(b.batchedMesh));
    batches70.forEach((b) => disposeBatchedMesh(b.batchedMesh));
  }, [batches60, batches70]);

  const allIds = useMemo(() => [...batches60, ...batches70].flatMap((b) => Object.keys(b.idToBatchId)), [batches60, batches70]);
  const relatedSet = useMemo(() => buildDependencySet(g.selectedPartId, allIds, indexData), [g.selectedPartId, allIds, indexData]);

  useEffect(() => {
    // Hide roof-mounted hood-air-guide-fins in Body off (level 1, ghosted roof) and Moving (level 4, roof off) so they never float in mid-air.
    const autoHidden = (g.level === 1 || g.level === 4) && !g.isolatedPartId
      ? allIds.filter((id) => id.includes('hood-air-guide-fins') && id !== g.selectedPartId)
      : [];
    const mergedHidden = autoHidden.length ? [...hiddenPartIds, ...autoHidden] : hiddenPartIds;
    for (const b of batches60) {
      applyBatchedVisibilityAndStyle({ bm: b.batchedMesh, toBatch: b.idToBatchId, colorOf: b.colorOf, selectedPartId: g.selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId: g.isolatedPartId, hiddenPartIds: mergedHidden, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
    }
    for (const b of batches70) {
      applyBatchedVisibilityAndStyle({ bm: b.batchedMesh, toBatch: b.idToBatchId, colorOf: b.colorOf, selectedPartId: g.selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId: g.isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
    }
  }, [g.level, g.selectedPartId, g.hoveredPartId, g.isolatedPartId, hiddenPartIds, relatedSet, inspectionMode, batches60, batches70, allIds]);

  useEffect(() => {
    for (const b of [...batches60, ...batches70]) applyTransforms(b, indexData, g.explode, g.level, proxyRefs.current);
  }, [g.level, g.explode, indexData, batches60, batches70]);

  useFrame((state, delta) => {
    if (g.level !== 4) return;
    const sim = useSimulationStore.getState() as any;
    if (!sim.isPlaying && !sim.isDraggingRPM && sim.manualRPM === null) return;
    const rpm = sim.manualRPM ?? (sim.telemetry.engineRPM || 850);
    const spd = sim.playbackSpeed || 1;
    const dTheta = ((rpm * 2 * Math.PI) / 60) * Math.min(delta, 0.05) * DISPLAY_TIME_SCALE * 0.8 * spd;
    fanAngleRef.current = (fanAngleRef.current + dTheta) % (Math.PI * 2);
    pumpAngleRef.current = (pumpAngleRef.current + dTheta * 1.2) % (Math.PI * 2);
    const fanAxis: [number, number, number] = [0, Math.cos(-0.45 + Math.PI / 2), Math.sin(-0.45 + Math.PI / 2)];
    const kin = {
      '60-30-L-electric-cooling-fan': { angle: fanAngleRef.current, axis: fanAxis },
      '60-30-R-electric-cooling-fan': { angle: -fanAngleRef.current, axis: fanAxis },
      '60-60-C-water-pump-mechanical': { angle: pumpAngleRef.current, axis: [0, 0, 1] as [number, number, number] },
    };
    for (const b of batches60) applyTransforms(b, indexData, g.explode, g.level, proxyRefs.current, kin);
    state.invalidate();
  });

  const handleClick = (e: ThreeEvent<MouseEvent>, map: Record<number, string>) => {
    e.stopPropagation();
    if (e.batchId !== undefined && map[e.batchId]) selectPart(map[e.batchId]);
  };
  const handleHover = (e: ThreeEvent<PointerEvent>, map: Record<number, string>) => {
    e.stopPropagation();
    if (e.batchId !== undefined && map[e.batchId]) g.hover?.(map[e.batchId]);
  };

  const show60 = activeSystemFilters.length === 0 || activeSystemFilters.includes('60');
  const show70 = activeSystemFilters.length === 0 || activeSystemFilters.includes('70');

  return (
    <group name="Batched_Thermal_Fuel_Systems">
      {show60 && batches60.map((b, i) => (
        <primitive key={`b60-${i}`} object={b.batchedMesh} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, b.batchIdToId)} onPointerMove={(e: ThreeEvent<PointerEvent>) => handleHover(e, b.batchIdToId)} onPointerOut={() => g.hover?.(null)} />
      ))}
      {show70 && batches70.map((b, i) => (
        <primitive key={`b70-${i}`} object={b.batchedMesh} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, b.batchIdToId)} onPointerMove={(e: ThreeEvent<PointerEvent>) => handleHover(e, b.batchIdToId)} onPointerOut={() => g.hover?.(null)} />
      ))}
      {[...batches60, ...batches70].flatMap((b) => b.partMeshes).map((m) => (
        <mesh key={m.id} name={m.id} userData={{ partId: m.id }} geometry={m.mesh.geometry} visible={false} ref={(el) => { if (el) proxyRefs.current.set(m.id, el); else proxyRefs.current.delete(m.id); }} />
      ))}
    </group>
  );
}
