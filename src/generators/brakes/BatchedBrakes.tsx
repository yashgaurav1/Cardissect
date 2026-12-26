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
import { DISPLAY_TIME_SCALE, shaftRpm } from '../engineKinematics';
import { anatomyUrl } from '../anatomyVersion';
import { GT3_RS_FINAL_DRIVE, GT3_RS_GEAR_RATIOS } from '../driveline/pdkRatios';
import {
  applyBatchedVisibilityAndStyle,
  buildDependencySet,
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

const BASE_COLOR_50 = new THREE.Color('#8C8984'); // Machined steel
const CALIPER_COLOR = new THREE.Color('#48443F'); // Muted technical anthracite PCCB caliper
const ROTOR_COLOR = new THREE.Color('#2A2825'); // PCCB Carbon-Ceramic Graphite
const TYRE_COLOR = new THREE.Color('#121110'); // Near-black matte rubber
const RIM_COLOR = new THREE.Color('#8C867B'); // Forged Magnesium Satin
const NUT_COLOR = new THREE.Color('#77726B'); // Muted technical center-lock nut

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
      if (m.id.startsWith('50-20-')) col = CALIPER_COLOR;
      else if (m.id.startsWith('50-10-')) col = ROTOR_COLOR;
      else if (m.id.startsWith('55-20-')) col = TYRE_COLOR;
      else if (m.id.startsWith('55-10-')) col = RIM_COLOR;
      else if (m.id.startsWith('55-30-')) col = NUT_COLOR;

      bm.setColorAt(instanceId, col);
    }

    // Put back each part's real size and placement (dropped by quantize at build time).
    const proxies = restorePartBases(bm, gltf.scene, meshes, toBatch);
    proxies.forEach((p) => {
      p.mesh.name = p.id;
      p.mesh.userData = {
        partId: p.id,
        systemCode: p.id.slice(0, 2),
        aliasId: p.id.replace('wheel-rim-forged', 'magnesium-wheel-tire'),
      };
    });
    return { batchedMesh: bm, idToBatchId: toBatch, batchIdToId: fromBatch, partMeshes: proxies };
  }, [gltf.scene, defaultColor, roughness, metalness]);
}

function getPartBaseColor(id: string, sysDefault: THREE.Color): THREE.Color {
  if (id.startsWith('50-20-')) return CALIPER_COLOR;
  if (id.startsWith('50-10-')) return ROTOR_COLOR;
  if (id.startsWith('55-20-')) return TYRE_COLOR;
  if (id.startsWith('55-10-')) return RIM_COLOR;
  if (id.startsWith('55-30-')) return NUT_COLOR;
  return sysDefault;
}

function matchesPart(id: string, targetId: string | null): boolean {
  if (!targetId) return false;
  if (id === targetId) return true;
  const pA = id.split('-').slice(0, 3).join('-');
  const pB = targetId.split('-').slice(0, 3).join('-');
  return pA === pB;
}

function applyExplodeTransforms(
  bm: THREE.BatchedMesh | null,
  toBatch: Record<string, number>,
  indexData: Record<string, IndexEntry> | null,
  explodeAmount: number,
  dissectionLevel: number,
  kinematicRotations?: Record<string, { center: [number, number, number]; angle: number; axis: [number, number, number]; steerRad?: number; offsetY?: number; offsetX?: number }>,
  proxies?: { id: string; mesh: THREE.Mesh }[]
) {
  if (!bm) return;
  const mat = new THREE.Matrix4();
  const rotMat = new THREE.Matrix4();
  const steerMat = new THREE.Matrix4();
  const proxyMap = proxies ? new Map(proxies.map((p) => [p.id, p.mesh])) : null;

  for (const [id, batchId] of Object.entries(toBatch)) {
    mat.identity();

    // Check kinematic wheel/disc spin + front steering yaw + vertical jounce
    const kin = kinematicRotations?.[id];
    if (kin && dissectionLevel === 4) {
      if (kin.steerRad) {
        steerMat.makeRotationY(kin.steerRad);
        mat.multiply(steerMat);
      }
      if (kin.angle) {
        rotMat.makeRotationAxis(new THREE.Vector3(...kin.axis), kin.angle);
        mat.multiply(rotMat); // spins about the part centre (see batchedPartBases)
      }
    }

    // Apply explosion offset (left side parts explode outward to negative X)
    let px = mat.elements[12] + (kin && dissectionLevel === 4 ? kin.offsetX ?? 0 : 0);
    let py = mat.elements[13] + (kin && dissectionLevel === 4 ? kin.offsetY ?? 0 : 0);
    let pz = mat.elements[14];
    if (explodeAmount > 0 && indexData?.[id]) {
      const entry = indexData[id];
      const ex = entry.explode;
      const isLeft = /-(FL|RL|L)-/.test(id);
      const axisX = isLeft && ex.axis[0] > 0 ? -ex.axis[0] : ex.axis[0];
      const dist = ex.distance * explodeAmount * (1 + ex.order * 0.4);
      px += axisX * dist;
      py += ex.axis[1] * dist;
      pz += ex.axis[2] * dist;
    }
    mat.setPosition(px, py, pz);

    bm.setMatrixAt(batchId, mat);

    const pm = proxyMap?.get(id);
    if (pm) {
      pm.position.set(mat.elements[12], mat.elements[13], mat.elements[14]);
      pm.updateMatrixWorld(true);
    }
  }
}

export function BatchedBrakes() {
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
      .catch((err) => console.error('Failed to load anatomy index in BatchedBrakes:', err));
  }, []);

  const s50 = useSystemBatchedMesh(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/50.glb'), BASE_COLOR_50, 0.45, 0.65);
  const s55 = useSystemBatchedMesh(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/55.glb'), RIM_COLOR, 0.35, 0.75);

  useEffect(() => () => {
    disposeBatchedMesh(s50.batchedMesh);
    disposeBatchedMesh(s55.batchedMesh);
  }, [s50.batchedMesh, s55.batchedMesh]);

  const allIds = useMemo(() => [...Object.keys(s50.idToBatchId), ...Object.keys(s55.idToBatchId)], [s50.idToBatchId, s55.idToBatchId]);
  const relatedSet = useMemo(() => buildDependencySet(g.selectedPartId, allIds, indexData), [g.selectedPartId, allIds, indexData]);

  useEffect(() => {
    applyBatchedVisibilityAndStyle({ bm: s50.batchedMesh, toBatch: s50.idToBatchId, colorOf: (id) => getPartBaseColor(id, BASE_COLOR_50), selectedPartId: g.selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId: g.isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode, matches: matchesPart });
    applyBatchedVisibilityAndStyle({ bm: s55.batchedMesh, toBatch: s55.idToBatchId, colorOf: (id) => getPartBaseColor(id, RIM_COLOR), selectedPartId: g.selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId: g.isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode, matches: matchesPart });
  }, [s50, s55, g.selectedPartId, g.hoveredPartId, g.isolatedPartId, hiddenPartIds, relatedSet, inspectionMode]);

  useEffect(() => {
    applyExplodeTransforms(s50.batchedMesh, s50.idToBatchId, indexData, g.explode, g.level, undefined, s50.partMeshes);
    applyExplodeTransforms(s55.batchedMesh, s55.idToBatchId, indexData, g.explode, g.level, undefined, s55.partMeshes);
  }, [s50.batchedMesh, s50.idToBatchId, s50.partMeshes, s55.batchedMesh, s55.idToBatchId, s55.partMeshes, indexData, g.explode, g.level]);

  const wheelAngle = useRef(0);
  const lastCtrlSigRef = useRef('');

  useFrame((state, delta) => {
    if (g.level !== 4 || !s50.batchedMesh || !s55.batchedMesh) return;
    const simState = useSimulationStore.getState();
    const steerDeg = simState.steeringAngleDeg || 0;
    const compMM = simState.suspensionCompressionMM || 0;
    const brake = simState.brakeApplication || 0;
    const running = simState.isPlaying || simState.isDraggingRPM || simState.manualRPM !== null;
    const ctrlSig = `${steerDeg.toFixed(2)}|${compMM.toFixed(2)}|${brake.toFixed(2)}|${g.explode.toFixed(2)}`;
    if (!running && ctrlSig === lastCtrlSigRef.current) return;
    lastCtrlSigRef.current = ctrlSig;

    const rpm = simState.manualRPM ?? (simState.telemetry.engineRPM || 850);
    const spd = simState.playbackSpeed || 1;
    const activeGear = simState.manualGear ?? (simState.telemetry.activeGear || 1);
    const gear = Math.max(1, Math.min(GEAR_RATIOS.length, activeGear));
    const ratio = GEAR_RATIOS[gear - 1] ?? 1;
    const brakeScale = Math.max(0.05, 1 - brake * 0.95);

    if (running) {
      const step = ((shaftRpm(rpm, ratio, FINAL_DRIVE) * brakeScale * 2 * Math.PI) / 60) * Math.min(delta, 0.05) * DISPLAY_TIME_SCALE * spd;
      wheelAngle.current = (wheelAngle.current + step) % (2 * Math.PI);
    }

    const steerRad = THREE.MathUtils.degToRad(steerDeg);
    const compM = compMM / 1000;
    const clampM = brake * 0.004;

    const kinMap: Record<string, { center: [number, number, number]; angle: number; axis: [number, number, number]; steerRad?: number; offsetY?: number; offsetX?: number }> = {};
    const angle = wheelAngle.current;

    const corners: Record<string, [number, number, number]> = {
      FL: [-0.815, 0.33, -1.437],
      FR: [0.815, 0.33, -1.437],
      RL: [-0.791, 0.34, 1.02],
      RR: [0.791, 0.34, 1.02],
    };

    for (const [k, c] of Object.entries(corners)) {
      const isFront = k.startsWith('F');
      const isLeft = k.endsWith('L');
      const s = isLeft ? -1 : 1;
      const ySteer = isFront ? steerRad : 0;
      const spinAxis: [number, number, number] = [1, 0, 0];
      kinMap[`50-10-${k}-rotor-pccb`] = { center: c, angle, axis: spinAxis, steerRad: ySteer, offsetY: compM };
      kinMap[`50-20-${k}-${isFront ? 'caliper-6piston-monobloc' : 'caliper-4piston-monobloc'}`] = { center: c, angle: 0, axis: spinAxis, steerRad: ySteer, offsetY: compM };
      kinMap[`50-25-${k}-pad-inner`] = { center: c, angle: 0, axis: spinAxis, steerRad: ySteer, offsetY: compM, offsetX: s * clampM };
      kinMap[`50-25-${k}-pad-outer`] = { center: c, angle: 0, axis: spinAxis, steerRad: ySteer, offsetY: compM, offsetX: -s * clampM };
      kinMap[`55-10-${k}-wheel-rim-forged`] = { center: c, angle, axis: spinAxis, steerRad: ySteer, offsetY: compM };
      kinMap[`55-20-${k}-tyre-cup2r`] = { center: c, angle, axis: spinAxis, steerRad: ySteer, offsetY: compM };
      kinMap[`55-30-${k}-centrelock-nut-anodized`] = { center: c, angle, axis: spinAxis, steerRad: ySteer, offsetY: compM };
      kinMap[`55-35-${k}-hub-drive-pins`] = { center: c, angle, axis: spinAxis, steerRad: ySteer, offsetY: compM };
    }

    // Distinct warm thermal friction cue on PCCB rotors while braking
    const rotorHeat = running ? brake * 0.72 : brake * 0.28;
    const warmRotor = ROTOR_COLOR.clone().lerp(new THREE.Color('#D46838'), rotorHeat);
    for (const k of ['FL', 'FR', 'RL', 'RR']) {
      const bId = s50.idToBatchId[`50-10-${k}-rotor-pccb`];
      if (bId !== undefined && g.selectedPartId !== `50-10-${k}-rotor-pccb`) {
        s50.batchedMesh.setColorAt(bId, warmRotor);
      }
    }
    if ((s50.batchedMesh as any).instanceColor) (s50.batchedMesh as any).instanceColor.needsUpdate = true;

    applyExplodeTransforms(s50.batchedMesh, s50.idToBatchId, indexData, g.explode, g.level, kinMap, s50.partMeshes);
    applyExplodeTransforms(s55.batchedMesh, s55.idToBatchId, indexData, g.explode, g.level, kinMap, s55.partMeshes);
    state.invalidate();
  });

  const handleClick = (e: ThreeEvent<MouseEvent>, fromBatch: Record<number, string>) => {
    e.stopPropagation();
    const batchId = (e as any).batchId;
    if (batchId !== undefined && fromBatch[batchId]) {
      selectPart(fromBatch[batchId]);
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>, fromBatch: Record<number, string>) => {
    e.stopPropagation();
    const batchId = (e as any).batchId;
    if (batchId !== undefined && fromBatch[batchId]) {
      g.hover(fromBatch[batchId]);
    }
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    g.hover(null);
  };

  const show50 = activeSystemFilters.length === 0 || activeSystemFilters.includes('50');
  const show55 = activeSystemFilters.length === 0 || activeSystemFilters.includes('55');

  return (
    <group name="BatchedBrakes_Assembly">
      {show50 && (
        <primitive
          object={s50.batchedMesh}
          onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, s50.batchIdToId)}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => handlePointerOver(e, s50.batchIdToId)}
          onPointerOut={handlePointerOut}
        />
      )}
      {show55 && (
        <primitive
          object={s55.batchedMesh}
          onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, s55.batchIdToId)}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => handlePointerOver(e, s55.batchIdToId)}
          onPointerOut={handlePointerOut}
        />
      )}
      <group name="BatchedBrakes_Proxies" visible={false}>
        {s50.partMeshes.concat(s55.partMeshes).map((p) => (
          <primitive
            key={p.id}
            object={p.mesh}
            name={p.id}
            userData={{
              partId: p.id,
              systemCode: p.id.slice(0, 2),
              aliasId: p.id.replace('wheel-rim-forged', 'magnesium-wheel-tire'),
            }}
          />
        ))}
      </group>
    </group>
  );
}
