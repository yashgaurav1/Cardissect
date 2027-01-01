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
import { GEARBOX_OUTPUT_Y, GEAR_TEETH, GT3_RS_FINAL_DRIVE, GT3_RS_GEAR_RATIOS, pairSplitY } from './pdkRatios';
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
  // Clicks, colours and selection all use the real part name.
  return { batchedMesh: bm, idToBatchId: toBatch, batchIdToId: fromBatch, partMeshes: restorePartBases(bm, root, items, toBatch), colorOf };
}

function splitMeshes(root: THREE.Object3D) {
  const out: { id: string; mesh: THREE.Mesh }[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name) out.push({ id: o.name, mesh: o as THREE.Mesh }); });
  return out;
}

const GEAR_SET = /^30-3(\d)-C-gear-set-/;
/** Suffix for the output-shaft wheel of a gear pair, which turns on its own axis. */
const OUTPUT_WHEEL = '#output';
const partIdOf = (id: string) => id.replace(OUTPUT_WHEEL, '');

/** A gear pair is one part to the visitor but two wheels on two shafts: give each its own mesh and pivot. */
function splitGearPair(item: { id: string; mesh: THREE.Mesh }): { id: string; mesh: THREE.Mesh }[] {
  const pair = GEAR_SET.exec(item.id);
  const index = item.mesh.geometry.index;
  if (!pair || !index) return [item];
  const splitY = pairSplitY(Number(pair[1]) - 1);
  const pivotY = item.mesh.getWorldPosition(new THREE.Vector3()).y;
  const pos = item.mesh.geometry.attributes.position;
  // Whole wheels, not triangles: a tooth that reaches past the pitch line must stay with its own wheel.
  const parent = Array.from({ length: pos.count }, (_, i) => i);
  const find = (i: number) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const seen = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
    const first = seen.get(key);
    if (first === undefined) seen.set(key, i); else parent[find(i)] = find(first);
  }
  for (let i = 0; i < index.count; i += 3) {
    parent[find(index.getX(i))] = find(index.getX(i + 1));
    parent[find(index.getX(i + 1))] = find(index.getX(i + 2));
  }
  const range = new Map<number, [number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) + pivotY;
    const r = range.get(find(i));
    if (!r) range.set(find(i), [y, y]); else { r[0] = Math.min(r[0], y); r[1] = Math.max(r[1], y); }
  }
  const sides: number[][] = [[], []];
  for (let i = 0; i < index.count; i += 3) {
    const [lo, hi] = range.get(find(index.getX(i)))!;
    sides[(lo + hi) / 2 > splitY ? 0 : 1].push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  }
  return sides.map((tris, k) => {
    // Move each wheel onto its own axis, then put the node where that axis is.
    const geometry = item.mesh.geometry.clone();
    geometry.setIndex(tris);
    const dy = k === 0 ? 0 : pivotY - GEARBOX_OUTPUT_Y;
    geometry.translate(0, dy, 0);
    const mesh = new THREE.Mesh(geometry);
    item.mesh.getWorldPosition(mesh.position);
    mesh.position.y -= dy;
    mesh.updateMatrixWorld(true);
    return { id: k === 0 ? item.id : item.id + OUTPUT_WHEEL, mesh };
  });
}

function applyExplode(grp: BatchGroup, indexData: Record<string, SystemIndexEntry> | null, explodeAmount: number, objectRefs: Map<string, THREE.Object3D>) {
  const mat = new THREE.Matrix4();
  for (const [id, bId] of Object.entries(grp.idToBatchId)) {
    const [ox, oy, oz] = computeExplodeOffset(indexData?.[partIdOf(id)], id, explodeAmount, true);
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

  const gltf30 = useSystemGltf('30');
  const gltf35 = useSystemGltf('35');

  // Differentiate cast aluminium PDK case vs steel gears/shafts, and brushed titanium exhaust vs dark heat shields.
  const batches30 = useMemo(() => {
    const items = splitMeshes(gltf30.scene).flatMap(splitGearPair);
    const isCase = (id: string) => /pdk-transmission|housing|casing|cover|pan|mount/.test(id);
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

  const gearSetIds = useMemo(() => batches30.flatMap((b) => Object.keys(b.idToBatchId)).filter((id) => GEAR_SET.test(id) && !id.endsWith(OUTPUT_WHEEL)), [batches30]);
  const allIds = useMemo(() => [...batches30, ...batches35].flatMap((b) => Object.keys(b.idToBatchId)).filter((id) => !id.endsWith(OUTPUT_WHEEL)), [batches30, batches35]);
  const relatedSet = useMemo(() => {
    const set = buildDependencySet(selectedPartId, allIds, indexData);
    set.forEach((id) => GEAR_SET.test(id) && set.add(id + OUTPUT_WHEEL));
    return set;
  }, [selectedPartId, allIds, indexData]);

  useEffect(() => {
    for (const b of [...batches30, ...batches35]) {
      applyBatchedVisibilityAndStyle({ bm: b.batchedMesh, toBatch: b.idToBatchId, colorOf: b.colorOf, selectedPartId, hoveredPartId: g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe: inspectionMode, matches: (id, target) => !!target && partIdOf(id) === target });
    }
    // In Moving, the gearbox case turns to glass like the engine's, so the gears can be seen working.
    const see = dissectionLevel === 4 && !selectedPartId && !isolatedPartId;
    const caseMat = batches30[0].batchedMesh.material as THREE.MeshStandardMaterial;
    if (see) Object.assign(caseMat, { transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 0.18 });
    else if (!selectedPartId) Object.assign(caseMat, { transparent: false, opacity: 1, depthWrite: true, envMapIntensity: 0.85 });
    caseMat.needsUpdate = true;
  }, [batches30, batches35, selectedPartId, g.hoveredPartId, isolatedPartId, hiddenPartIds, relatedSet, inspectionMode, dissectionLevel]);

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
        const [ox, oy, oz] = computeExplodeOffset(indexData?.[partIdOf(id)], id, explodeAmount, true);
        const m = axis === 'z' ? new THREE.Matrix4().makeRotationZ(angle) : new THREE.Matrix4().makeRotationX(angle);
        m.setPosition(ox, oy, oz);
        b.batchedMesh.setMatrixAt(bId, m);
      }
    };
    // Input shafts turn with the crank. Every pair stays in mesh, so each output wheel turns at its own
    // speed on the shaft; the selected one is locked to it and carries the drive.
    const { input, out, wheel } = anglesRef.current;
    for (const id of ['30-15-C-dual-clutch-wet-pack', '30-20-C-inner-solid-input-shaft', '30-22-C-outer-hollow-input-shaft']) setPart(id, 'z', -input);
    setPart('30-25-C-pinion-output-shaft', 'z', out);
    for (const id of gearSetIds) {
      const [a, b] = GEAR_TEETH[Number(GEAR_SET.exec(id)![1]) - 1];
      setPart(id, 'z', -input);
      setPart(id + OUTPUT_WHEEL, 'z', (input * a) / b);
    }
    setPart('30-20-C-ptv-differential-lock', 'x', -wheel);
    setPart('30-52-C-final-drive-ring-gear', 'x', -wheel);
    for (const hId of ['30-54-L-halfshaft-high-strength', '30-54-R-halfshaft-high-strength', '30-56-L-inner-cv-joint', '30-56-R-inner-cv-joint', '30-58-L-outer-cv-joint', '30-58-R-outer-cv-joint']) {
      setPart(hId, 'x', -wheel);
    }
    state.invalidate();
  });

  const handleClick = (e: ThreeEvent<MouseEvent>, map: Record<number, string>) => {
    e.stopPropagation();
    const bid = (e as any).batchId;
    if (bid !== undefined && map[bid]) selectPart(partIdOf(map[bid]));
  };
  const handleHover = (e: ThreeEvent<PointerEvent>, map: Record<number, string>) => {
    e.stopPropagation();
    const bid = (e as any).batchId;
    if (bid !== undefined && map[bid]) g.hover(partIdOf(map[bid]));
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
        <mesh key={m.id} name={partIdOf(m.id)} userData={{ partId: partIdOf(m.id) }} geometry={m.mesh.geometry} visible={false} ref={(el) => { if (el) objectRefs.current.set(m.id, el); else objectRefs.current.delete(m.id); }} />
      ))}
    </group>
  );
}
