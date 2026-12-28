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
  computeExplodeOffset,
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

const STEEL_COLOR = new THREE.Color('#B5B2AC');
const CALIPER_COLOR = new THREE.Color('#C41E18');
const ROTOR_COLOR = new THREE.Color('#5A5752');
const TYRE_COLOR = new THREE.Color('#141416');
const RIM_COLOR = new THREE.Color('#B8B0A2');
const NUT_COLOR = new THREE.Color('#A61E18');
const SELECTED_COLOR = new THREE.Color('#F2EDE4');
const HOVER_COLOR = new THREE.Color('#D8D3CA');
const CALIPER_GLOW = new THREE.Color('#FF3B28');

/** Crisp procedural cross-drilled carbon-ceramic rotor texture for close-up inspection. */
function buildPccbRotorTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const mid = s / 2;
  ctx.fillStyle = '#4A4742';
  ctx.fillRect(0, 0, s, s);
  // Brushed concentric carbon-ceramic lathe grain
  for (let r = 80; r < 252; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(98,94,88,0.45)' : 'rgba(52,49,45,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mid, mid, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 12 curved radial rows × 4 sharp dark perforated cooling bores
  for (let i = 0; i < 12; i++) {
    const base = (i * Math.PI * 2) / 12;
    for (let j = 0; j < 4; j++) {
      const rr = 148 + j * 25;
      const a = base + j * 0.085;
      ctx.fillStyle = '#0D0C0B';
      ctx.beginPath();
      ctx.arc(mid + Math.cos(a) * rr, mid + Math.sin(a) * rr, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130,126,118,0.35)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const GEAR_RATIOS = GT3_RS_GEAR_RATIOS;
const FINAL_DRIVE = GT3_RS_FINAL_DRIVE;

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
  const partMeshes = restorePartBases(bm, root, items, toBatch);
  partMeshes.forEach((p) => {
    p.mesh.name = p.id;
    p.mesh.userData = {
      partId: p.id,
      systemCode: p.id.slice(0, 2),
      aliasId: p.id.replace('wheel-rim-forged', 'magnesium-wheel-tire'),
    };
  });
  return { batchedMesh: bm, idToBatchId: toBatch, batchIdToId: fromBatch, partMeshes, colorOf };
}

function splitMeshes(root: THREE.Object3D) {
  const out: { id: string; mesh: THREE.Mesh }[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name) out.push({ id: o.name, mesh: o as THREE.Mesh });
  });
  return out;
}

function matchesPart(id: string, targetId: string | null): boolean {
  if (!targetId) return false;
  if (id === targetId) return true;
  return id.split('-').slice(0, 3).join('-') === targetId.split('-').slice(0, 3).join('-');
}

interface KinPose {
  angle: number;
  axis: [number, number, number];
  steerRad?: number;
  offsetY?: number;
  offsetX?: number;
}

function applyBatchTransforms(
  grp: BatchGroup,
  indexData: Record<string, SystemIndexEntry> | null,
  explodeAmount: number,
  dissectionLevel: number,
  kinMap?: Record<string, KinPose>
) {
  const mat = new THREE.Matrix4();
  const rotMat = new THREE.Matrix4();
  const steerMat = new THREE.Matrix4();
  const proxyMap = new Map(grp.partMeshes.map((p) => [p.id, p.mesh]));
  for (const [id, bId] of Object.entries(grp.idToBatchId)) {
    mat.identity();
    const kin = kinMap?.[id];
    if (kin && dissectionLevel === 4) {
      if (kin.steerRad) mat.multiply(steerMat.makeRotationY(kin.steerRad));
      if (kin.angle) mat.multiply(rotMat.makeRotationAxis(new THREE.Vector3(...kin.axis), kin.angle));
    }
    const [ox, oy, oz] = computeExplodeOffset(indexData?.[id], id, explodeAmount, true);
    mat.setPosition(
      mat.elements[12] + ox + (kin && dissectionLevel === 4 ? kin.offsetX ?? 0 : 0),
      mat.elements[13] + oy + (kin && dissectionLevel === 4 ? kin.offsetY ?? 0 : 0),
      mat.elements[14] + oz
    );
    grp.batchedMesh.setMatrixAt(bId, mat);
    const pm = proxyMap.get(id);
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
        if (typeof window !== 'undefined') (window as any).__cardissect_anatomy_index = data;
      })
      .catch((err) => console.error('Failed to load anatomy index in BatchedBrakes:', err));
  }, []);

  const gltf50 = useGLTF(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/50.glb'), false, true);
  const gltf55 = useGLTF(anatomyUrl('/models/porsche-911-gt3-rs-992/systems/55.glb'), false, true);

  // Separate PBR material batches: perforated carbon-ceramic rotors, lacquered red calipers, steel hardware, jet-black tyres, forged rims & red center-lock nuts.
  const batches50 = useMemo(() => {
    const items = splitMeshes(gltf50.scene);
    const rotorTex = buildPccbRotorTexture();
    const rotorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: rotorTex ?? undefined, roughness: 0.56, metalness: 0.30, envMapIntensity: 0.55, side: THREE.DoubleSide });
    const caliperMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.20, metalness: 0.20, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.15, side: THREE.DoubleSide });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.78, envMapIntensity: 1.0, side: THREE.DoubleSide });
    return [
      makeBatch(gltf50.scene, items.filter((m) => m.id.startsWith('50-10-')), rotorMat, () => ROTOR_COLOR),
      makeBatch(gltf50.scene, items.filter((m) => m.id.startsWith('50-20-')), caliperMat, () => CALIPER_COLOR),
      makeBatch(gltf50.scene, items.filter((m) => !m.id.startsWith('50-10-') && !m.id.startsWith('50-20-')), steelMat, () => STEEL_COLOR),
    ];
  }, [gltf50.scene]);

  const batches55 = useMemo(() => {
    const items = splitMeshes(gltf55.scene);
    const tyreMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.24, side: THREE.DoubleSide });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.26, metalness: 0.85, envMapIntensity: 1.0, side: THREE.DoubleSide });
    const nutMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.84, envMapIntensity: 1.0, side: THREE.DoubleSide });
    const tyreBatch = makeBatch(gltf55.scene, items.filter((m) => m.id.startsWith('55-20-')), tyreMat, () => TYRE_COLOR);
    tyreBatch.batchedMesh.renderOrder = 2; // Keep jet-black rubber crisp inside Body off ghost shell
    return [
      tyreBatch,
      makeBatch(gltf55.scene, items.filter((m) => m.id.startsWith('55-10-')), rimMat, () => RIM_COLOR),
      makeBatch(gltf55.scene, items.filter((m) => !m.id.startsWith('55-20-') && !m.id.startsWith('55-10-')), nutMat, () => NUT_COLOR),
    ];
  }, [gltf55.scene]);

  useEffect(() => () => {
    batches50.forEach((b) => disposeBatchedMesh(b.batchedMesh));
    batches55.forEach((b) => disposeBatchedMesh(b.batchedMesh));
  }, [batches50, batches55]);

  const allIds = useMemo(
    () => [...batches50, ...batches55].flatMap((b) => Object.keys(b.idToBatchId)),
    [batches50, batches55]
  );
  const relatedSet = useMemo(() => buildDependencySet(g.selectedPartId, allIds, indexData), [g.selectedPartId, allIds, indexData]);

  useEffect(() => {
    const caliperBatch = batches50[1];
    for (const b of [...batches50, ...batches55]) {
      const isCaliperBatch = b === caliperBatch;
      applyBatchedVisibilityAndStyle({
        bm: b.batchedMesh, toBatch: b.idToBatchId, colorOf: b.colorOf,
        selectedPartId: g.selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId: g.isolatedPartId,
        hiddenPartIds, relatedSet,
        // Keep caliper Guards Red when selected; show selection with a warm emissive glow instead of tan/beige override!
        selectedColor: isCaliperBatch ? CALIPER_COLOR : SELECTED_COLOR,
        hoverColor: isCaliperBatch ? CALIPER_COLOR : HOVER_COLOR,
        wireframe: inspectionMode, matches: matchesPart,
      });
    }
    const calMat = caliperBatch.batchedMesh.material as THREE.MeshPhysicalMaterial;
    const calSelected = !!g.selectedPartId && g.selectedPartId.startsWith('50-20-');
    const calHovered = !!g.hoveredPartId && g.hoveredPartId.startsWith('50-20-');
    calMat.emissive.copy(CALIPER_GLOW);
    calMat.emissiveIntensity = calSelected ? 0.42 : calHovered ? 0.22 : 0;
  }, [batches50, batches55, g.selectedPartId, g.hoveredPartId, g.isolatedPartId, hiddenPartIds, relatedSet, inspectionMode]);

  useEffect(() => {
    for (const b of [...batches50, ...batches55]) applyBatchTransforms(b, indexData, g.explode, g.level);
  }, [batches50, batches55, indexData, g.explode, g.level]);

  const wheelAngle = useRef(0);
  const lastCtrlSigRef = useRef('');

  useFrame((state, delta) => {
    if (g.level !== 4) return;
    const sim = useSimulationStore.getState();
    const steerDeg = sim.steeringAngleDeg || 0;
    const compMM = sim.suspensionCompressionMM || 0;
    const brake = sim.brakeApplication || 0;
    const running = sim.isPlaying || sim.isDraggingRPM || sim.manualRPM !== null;
    const sig = `${steerDeg.toFixed(2)}|${compMM.toFixed(2)}|${brake.toFixed(2)}|${g.explode.toFixed(2)}`;
    if (!running && sig === lastCtrlSigRef.current) return;
    lastCtrlSigRef.current = sig;

    const rpm = sim.manualRPM ?? (sim.telemetry.engineRPM || 850);
    const spd = sim.playbackSpeed || 1;
    const activeGear = sim.manualGear ?? (sim.telemetry.activeGear || 1);
    const ratio = GEAR_RATIOS[Math.max(1, Math.min(GEAR_RATIOS.length, activeGear)) - 1] ?? 1;
    const brakeScale = Math.max(0.05, 1 - brake * 0.95);
    if (running) {
      const step = ((shaftRpm(rpm, ratio, FINAL_DRIVE) * brakeScale * 2 * Math.PI) / 60) * Math.min(delta, 0.05) * DISPLAY_TIME_SCALE * spd;
      wheelAngle.current = (wheelAngle.current + step) % (2 * Math.PI);
    }

    const steerRad = THREE.MathUtils.degToRad(steerDeg);
    const compM = compMM / 1000;
    const clampM = brake * 0.004;
    const kinMap: Record<string, KinPose> = {};
    for (const k of ['FL', 'FR', 'RL', 'RR']) {
      const s = k.endsWith('L') ? -1 : 1;
      const ySteer = k.startsWith('F') ? steerRad : 0;
      const spinAxis: [number, number, number] = [1, 0, 0];
      kinMap[`50-10-${k}-rotor-pccb`] = { angle: wheelAngle.current, axis: spinAxis, steerRad: ySteer, offsetY: compM };
      kinMap[`50-20-${k}-${k.startsWith('F') ? 'caliper-6piston-monobloc' : 'caliper-4piston-monobloc'}`] = { angle: 0, axis: spinAxis, steerRad: ySteer, offsetY: compM };
      kinMap[`50-25-${k}-pad-inner`] = { angle: 0, axis: spinAxis, steerRad: ySteer, offsetY: compM, offsetX: s * clampM };
      kinMap[`50-25-${k}-pad-outer`] = { angle: 0, axis: spinAxis, steerRad: ySteer, offsetY: compM, offsetX: -s * clampM };
      for (const id of [`55-10-${k}-wheel-rim-forged`, `55-20-${k}-tyre-cup2r`, `55-30-${k}-centrelock-nut-anodized`, `55-35-${k}-hub-drive-pins`]) {
        kinMap[id] = { angle: wheelAngle.current, axis: spinAxis, steerRad: ySteer, offsetY: compM };
      }
    }

    const rotorBatch = batches50[0];
    const warmRotor = ROTOR_COLOR.clone().lerp(new THREE.Color('#D46838'), running ? brake * 0.72 : brake * 0.28);
    for (const k of ['FL', 'FR', 'RL', 'RR']) {
      const bId = rotorBatch.idToBatchId[`50-10-${k}-rotor-pccb`];
      if (bId !== undefined && g.selectedPartId !== `50-10-${k}-rotor-pccb`) rotorBatch.batchedMesh.setColorAt(bId, warmRotor);
    }
    if ((rotorBatch.batchedMesh as any).instanceColor) (rotorBatch.batchedMesh as any).instanceColor.needsUpdate = true;

    for (const b of [...batches50, ...batches55]) applyBatchTransforms(b, indexData, g.explode, g.level, kinMap);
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

  const show50 = activeSystemFilters.length === 0 || activeSystemFilters.includes('50');
  const show55 = activeSystemFilters.length === 0 || activeSystemFilters.includes('55');

  return (
    <group name="BatchedBrakes_Assembly">
      {show50 && batches50.map((b, i) => (
        <primitive key={`b50-${i}`} object={b.batchedMesh} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, b.batchIdToId)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, b.batchIdToId)} onPointerOut={() => g.hover(null)} />
      ))}
      {show55 && batches55.map((b, i) => (
        <primitive key={`b55-${i}`} object={b.batchedMesh} onClick={(e: ThreeEvent<MouseEvent>) => handleClick(e, b.batchIdToId)} onPointerOver={(e: ThreeEvent<PointerEvent>) => handleHover(e, b.batchIdToId)} onPointerOut={() => g.hover(null)} />
      ))}
      <group name="BatchedBrakes_Proxies" visible={false}>
        {[...batches50, ...batches55].flatMap((b) => b.partMeshes).map((p) => (
          <primitive key={p.id} object={p.mesh} name={p.id} userData={{ partId: p.id, systemCode: p.id.slice(0, 2), aliasId: p.id.replace('wheel-rim-forged', 'magnesium-wheel-tire') }} />
        ))}
      </group>
    </group>
  );
}
