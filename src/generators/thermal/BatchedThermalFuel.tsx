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
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

const BASE_COLOR_60 = new THREE.Color('#5A5956'); // Coated core and hoses
const DUCT_COLOR = new THREE.Color('#1C1A17'); // CFRP Carbon weave
const TANK_COLOR = new THREE.Color('#C8C2B8'); // Composite translucent coolant tank
const FUEL_CELL_COLOR = new THREE.Color('#1C1A17'); // Composite fuel tank black
const EVAP_COLOR = new THREE.Color('#141312'); // Matte carbon canister
const METAL_COLOR = new THREE.Color('#8C867B'); // Titanium/aluminum fittings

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

function useSystemBatchedMesh(
  glbPath: string,
  defaultColor: THREE.Color,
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

      // Determine part base color
      let col = defaultColor;
      if (m.id.includes('air-duct') || m.id.includes('hood-air-guide')) col = DUCT_COLOR;
      else if (m.id.includes('expansion-tank')) col = TANK_COLOR;
      else if (m.id.includes('fuel-tank')) col = FUEL_CELL_COLOR;
      else if (m.id.includes('evap-canister')) col = EVAP_COLOR;
      else if (m.id.includes('pump') || m.id.includes('filter') || m.id.includes('neck')) col = METAL_COLOR;

      bm.setColorAt(instanceId, col);
    }

    // Put back each part's real size and placement (dropped by quantize at build time).
    const proxies = restorePartBases(bm, gltf.scene, meshes, toBatch);
    return { batchedMesh: bm, idToBatchId: toBatch, batchIdToId: fromBatch, partMeshes: proxies };
  }, [gltf.scene, defaultColor, roughness, metalness]);
}

function getPartBaseColor(id: string, sysDefault: THREE.Color): THREE.Color {
  if (id.includes('air-duct') || id.includes('hood-air-guide')) return DUCT_COLOR;
  if (id.includes('expansion-tank')) return TANK_COLOR;
  if (id.includes('fuel-tank')) return FUEL_CELL_COLOR;
  if (id.includes('evap-canister')) return EVAP_COLOR;
  if (id.includes('pump') || id.includes('filter') || id.includes('neck')) return METAL_COLOR;
  return sysDefault;
}

function applySystemStyling(
  bm: THREE.BatchedMesh | null,
  toBatch: Record<string, number>,
  defaultCol: THREE.Color,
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
    const baseCol = getPartBaseColor(id, defaultCol);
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
  proxies: Map<string, THREE.Object3D>,
  kinematicRotations?: Record<string, { center: [number, number, number]; angle: number; axis: [number, number, number] }>
) {
  if (!bm) return;
  const mat = new THREE.Matrix4();
  const rotMat = new THREE.Matrix4();

  for (const [id, batchId] of Object.entries(toBatch)) {
    mat.identity();

    // Check kinematic fan / water pump spin
    const kin = kinematicRotations?.[id];
    if (kin && dissectionLevel === 4) {
      rotMat.makeRotationAxis(new THREE.Vector3(...kin.axis), kin.angle);
      mat.multiply(rotMat); // spins about the part centre (see batchedPartBases)
    }

    // Apply explosion offset
    if (explodeAmount > 0 && indexData?.[id]) {
      const entry = indexData[id];
      const ex = entry.explode;
      const dist = ex.distance * explodeAmount * (1 + ex.order * 0.4);
      mat.setPosition(
        mat.elements[12] + ex.axis[0] * dist,
        mat.elements[13] + ex.axis[1] * dist,
        mat.elements[14] + ex.axis[2] * dist
      );
    }

    bm.setMatrixAt(batchId, mat);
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
        if (typeof window !== 'undefined') {
          (window as any).__cardissect_anatomy_index = data;
        }
      })
      .catch((err) => console.error('[BatchedThermalFuel] failed to load index:', err));
  }, []);

  const cooling = useSystemBatchedMesh(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/60.glb'), BASE_COLOR_60, 0.45, 0.70);
  const fuel = useSystemBatchedMesh(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/70.glb'), FUEL_CELL_COLOR, 0.55, 0.45);

  const proxyRefs = useRef<Map<string, THREE.Object3D>>(new Map());
  const fanAngleRef = useRef(0);
  const pumpAngleRef = useRef(0);

  useEffect(() => () => {
    disposeBatchedMesh(cooling.batchedMesh);
    disposeBatchedMesh(fuel.batchedMesh);
  }, [cooling.batchedMesh, fuel.batchedMesh]);

  const allIds = useMemo(() => [...Object.keys(cooling.idToBatchId), ...Object.keys(fuel.idToBatchId)], [cooling.idToBatchId, fuel.idToBatchId]);
  const relatedSet = useMemo(() => buildDependencySet(g.selectedPartId, allIds, indexData), [g.selectedPartId, allIds, indexData]);

  // Apply styling whenever selection, hover, isolation, hide, or wireframe changes
  useEffect(() => {
    // In Moving (level 4), the body roof is hidden so roof-mounted air-guide fins should hide unless selected/isolated
    const autoHidden = g.level === 4 && !g.isolatedPartId
      ? Object.keys(cooling.idToBatchId).filter((id) => id.includes('hood-air-guide-fins') && id !== g.selectedPartId)
      : [];
    const mergedHidden = autoHidden.length ? [...hiddenPartIds, ...autoHidden] : hiddenPartIds;
    applyBatchedVisibilityAndStyle({ bm: cooling.batchedMesh, toBatch: cooling.idToBatchId, colorOf: (id) => getPartBaseColor(id, BASE_COLOR_60), selectedPartId: g.selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId: g.isolatedPartId, hiddenPartIds: mergedHidden, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
    applyBatchedVisibilityAndStyle({ bm: fuel.batchedMesh, toBatch: fuel.idToBatchId, colorOf: (id) => getPartBaseColor(id, FUEL_CELL_COLOR), selectedPartId: g.selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId: g.isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode });
  }, [g.level, g.selectedPartId, g.hoveredPartId, g.isolatedPartId, hiddenPartIds, relatedSet, inspectionMode, cooling, fuel]);

  // Apply explode transforms whenever level or explodeAmount changes
  useEffect(() => {
    if (g.level !== 4) {
      applyExplodeTransforms(cooling.batchedMesh, cooling.idToBatchId, indexData, g.explode, g.level, proxyRefs.current);
      applyExplodeTransforms(fuel.batchedMesh, fuel.idToBatchId, indexData, g.explode, g.level, proxyRefs.current);
    }
  }, [g.level, g.explode, indexData, cooling, fuel]);

  // Kinematic animation in Level 4 (Moving Level) — honors playbackSpeed
  useFrame((state, delta) => {
    if (g.level !== 4) return;
    const sim = useSimulationStore.getState() as any;
    if (!sim.isPlaying && !sim.isDraggingRPM && sim.manualRPM === null) return;
    const rpm = sim.manualRPM ?? (sim.telemetry.engineRPM || 850);
    const spd = sim.playbackSpeed || 1;
    const dTheta = ((rpm * 2 * Math.PI) / 60) * Math.min(delta, 0.05) * DISPLAY_TIME_SCALE * 0.8 * spd;

    fanAngleRef.current = (fanAngleRef.current + dTheta) % (Math.PI * 2);
    pumpAngleRef.current = (pumpAngleRef.current + dTheta * 1.2) % (Math.PI * 2);

    // Fan axis: angled forward/upwards with radiator rake
    const fanAxis: [number, number, number] = [0, Math.cos(-0.45 + Math.PI / 2), Math.sin(-0.45 + Math.PI / 2)];

    const kinematicRotations: Record<string, { center: [number, number, number]; angle: number; axis: [number, number, number] }> = {
      '60-30-L-electric-cooling-fan': {
        center: indexData?.['60-30-L-electric-cooling-fan']?.centroid ?? [-0.16, 0.44, -1.63],
        angle: fanAngleRef.current,
        axis: fanAxis,
      },
      '60-30-R-electric-cooling-fan': {
        center: indexData?.['60-30-R-electric-cooling-fan']?.centroid ?? [0.16, 0.44, -1.63],
        angle: -fanAngleRef.current,
        axis: fanAxis,
      },
      '60-60-C-water-pump-mechanical': {
        center: indexData?.['60-60-C-water-pump-mechanical']?.centroid ?? [0, 0.40, 1.71],
        angle: pumpAngleRef.current,
        axis: [0, 0, 1],
      },
    };

    applyExplodeTransforms(cooling.batchedMesh, cooling.idToBatchId, indexData, g.explode, g.level, proxyRefs.current, kinematicRotations);
    state.invalidate();
  });

  const handleClick = (e: ThreeEvent<MouseEvent>, system: '60' | '70') => {
    e.stopPropagation();
    const batchId = e.batchId;
    if (batchId === undefined) return;
    const toId = system === '60' ? cooling.batchIdToId : fuel.batchIdToId;
    const partId = toId[batchId];
    if (partId) selectPart(partId);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>, system: '60' | '70') => {
    e.stopPropagation();
    const batchId = e.batchId;
    if (batchId === undefined) return;
    const toId = system === '60' ? cooling.batchIdToId : fuel.batchIdToId;
    const partId = toId[batchId];
    if (partId && g.hover) g.hover(partId);
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (g.hover) g.hover(null);
  };

  const show60 = activeSystemFilters.length === 0 || activeSystemFilters.includes('60');
  const show70 = activeSystemFilters.length === 0 || activeSystemFilters.includes('70');

  return (
    <group name="Batched_Thermal_Fuel_Systems">
      {show60 && cooling.batchedMesh && (
        <primitive
          object={cooling.batchedMesh}
          onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, '60')}
          onPointerMove={(e: ThreeEvent<PointerEvent>) => handlePointerMove(e, '60')}
          onPointerOut={handlePointerOut}
        />
      )}
      {show70 && fuel.batchedMesh && (
        <primitive
          object={fuel.batchedMesh}
          onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, '70')}
          onPointerMove={(e: ThreeEvent<PointerEvent>) => handlePointerMove(e, '70')}
          onPointerOut={handlePointerOut}
        />
      )}
      {/* Hidden stand-ins: the highlight, framing and labels take each part's shape and place from these */}
      {cooling.partMeshes.concat(fuel.partMeshes).map((m) => (
        <mesh
          key={m.id}
          name={m.id}
          userData={{ partId: m.id }}
          geometry={m.mesh.geometry}
          visible={false}
          ref={(el) => { if (el) proxyRefs.current.set(m.id, el); else proxyRefs.current.delete(m.id); }}
        />
      ))}
    </group>
  );
}
