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
import { systemUrl } from '../useSystemGltf';
import {
  applyBatchedVisibilityAndStyle,
  buildDependencySet,
  computeExplodeOffset,
  disposeBatchedMesh,
  type SystemIndexEntry,
} from '../batchedSystemUtils';

/** Body structure, cooling, fuel, electronics and climate, from blender/scripts/build_992_services.py. */
export const SERVICE_SYSTEMS = ['10', '60', '70', '75', '85'] as const;

/** One batch per material, whichever system the part belongs to. Names match the Blender materials. */
const LOOK: Record<string, { color: string; roughness: number; metalness: number; env: number; opacity?: number }> = {
  Steel: { color: '#A39E95', roughness: 0.34, metalness: 0.86, env: 0.95 },
  Cast: { color: '#9A958B', roughness: 0.52, metalness: 0.6, env: 0.8 },
  Alu: { color: '#ACA79E', roughness: 0.38, metalness: 0.82, env: 0.95 },
  Coat: { color: '#5C5953', roughness: 0.5, metalness: 0.45, env: 0.7 },
  Polymer: { color: '#242220', roughness: 0.62, metalness: 0.05, env: 0.45 },
  Carbon: { color: '#1F1E1C', roughness: 0.48, metalness: 0.1, env: 0.5 },
  Bottle: { color: '#CFC8BC', roughness: 0.44, metalness: 0.02, env: 0.55, opacity: 0.86 },
  Lens: { color: '#4A4B4B', roughness: 0.16, metalness: 0.3, env: 1 },
  Lamp: { color: '#4A1512', roughness: 0.3, metalness: 0, env: 0.7 },
};
const SELECTED_COLOR = new THREE.Color('#F2EDE4');
const HOVER_COLOR = new THREE.Color('#D8D3CA');

/** The fans' axis: square to the radiator, which leans 25.8 degrees forward. */
const FAN_AXIS = new THREE.Vector3(0, Math.sin((25.8 * Math.PI) / 180), Math.cos((25.8 * Math.PI) / 180));
const SPIN: Record<string, { axis: THREE.Vector3; rate: number }> = {
  '60-30-L-electric-cooling-fan': { axis: FAN_AXIS, rate: 1 },
  '60-30-R-electric-cooling-fan': { axis: FAN_AXIS, rate: -1 },
  '60-60-C-water-pump-mechanical': { axis: new THREE.Vector3(0, 0, 1), rate: -1.2 },
};

interface Batch {
  mesh: THREE.BatchedMesh;
  toBatch: Record<string, number>;
  fromBatch: Record<number, string>;
  proxies: { id: string; mesh: THREE.Mesh }[];
  colorOf: () => THREE.Color;
}

function makeBatch(name: string, items: { id: string; mesh: THREE.Mesh }[]): Batch {
  const look = LOOK[name] ?? LOOK.Alu;
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: look.roughness,
    metalness: look.metalness,
    envMapIntensity: look.env,
    side: THREE.DoubleSide,
    transparent: look.opacity !== undefined,
    opacity: look.opacity ?? 1,
  });
  if (look.opacity !== undefined) material.userData.baseOpacity = look.opacity;
  const count = (f: (g: THREE.BufferGeometry) => number) => items.reduce((n, m) => n + f(m.mesh.geometry), 0);
  const mesh = new THREE.BatchedMesh(items.length, count((g) => g.attributes.position.count), count((g) => g.index!.count), material);
  const color = new THREE.Color(look.color);
  const toBatch: Record<string, number> = {};
  const fromBatch: Record<number, string> = {};
  for (const { id, mesh: m } of items) {
    const instance = mesh.addInstance(mesh.addGeometry(m.geometry));
    toBatch[id] = instance;
    fromBatch[instance] = id;
    mesh.setColorAt(instance, color);
  }
  return { mesh, toBatch, fromBatch, proxies: restorePartBases(mesh, new THREE.Object3D(), items, toBatch), colorOf: () => color };
}

export function BatchedServices() {
  const g = useGenerator();
  const selectPart = useVehicleStore((s) => s.selectPart);
  const hiddenPartIds = useVehicleStore((s) => s.hiddenPartIds);
  const filters = useVehicleStore((s) => s.activeSystemFilters);
  const wireframe = useUIStore((s) => s.inspectionMode);
  const [index, setIndex] = useState<Record<string, SystemIndexEntry> | null>(null);

  useEffect(() => {
    fetch(anatomyUrl('/models/porsche-911-gt3-rs-992/anatomy.index.json'))
      .then((res) => res.json())
      .then((data) => {
        setIndex(data);
        (window as any).__cardissect_anatomy_index = data;
      })
      .catch((err) => console.error('[BatchedServices] failed to load index:', err));
  }, []);

  const low = useUIStore((s) => s.lowPolyModel);
  const gltfs = useGLTF(useMemo(() => SERVICE_SYSTEMS.map((c) => systemUrl(c, low)), [low]), false, true);
  const scenes = gltfs.map((x) => x.scene);
  const batches = useMemo(() => {
    const byMaterial = new Map<string, { id: string; mesh: THREE.Mesh }[]>();
    for (const scene of scenes) {
      scene.updateMatrixWorld(true);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || !mesh.name) return;
        const name = (mesh.material as THREE.Material).name;
        byMaterial.set(name, [...(byMaterial.get(name) ?? []), { id: mesh.name, mesh }]);
      });
    }
    return Array.from(byMaterial, ([name, items]) => makeBatch(name, items));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, scenes);
  useEffect(() => () => batches.forEach((b) => disposeBatchedMesh(b.mesh)), [batches]);

  const proxies = useRef(new Map<string, THREE.Object3D>());
  const angle = useRef(0);
  const allIds = useMemo(() => batches.flatMap((b) => Object.keys(b.toBatch)), [batches]);
  const relatedSet = useMemo(() => buildDependencySet(g.selectedPartId, allIds, index), [g.selectedPartId, allIds, index]);

  useEffect(() => {
    const filteredOut = filters.length ? allIds.filter((id) => !filters.includes(id.slice(0, 2))) : [];
    for (const b of batches) {
      applyBatchedVisibilityAndStyle({
        bm: b.mesh, toBatch: b.toBatch, colorOf: b.colorOf, selectedPartId: g.selectedPartId, hoveredPartId: g.hoveredPartId,
        isolatedPartId: g.isolatedPartId, hiddenPartIds: filteredOut.length ? [...hiddenPartIds, ...filteredOut] : hiddenPartIds,
        relatedSet, selectedColor: SELECTED_COLOR, hoverColor: HOVER_COLOR, wireframe,
      });
    }
  }, [batches, allIds, filters, g.selectedPartId, g.hoveredPartId, g.isolatedPartId, hiddenPartIds, relatedSet, wireframe]);

  const scratch = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), one: new THREE.Vector3(1, 1, 1), v: new THREE.Vector3() }), []);
  const pose = (id: string, instance: number, b: Batch) => {
    const { m, q, p, one, v } = scratch;
    const spin = g.level === 4 ? SPIN[id] : undefined;
    if (spin) q.setFromAxisAngle(spin.axis, angle.current * spin.rate); else q.identity();
    p.set(...computeExplodeOffset(index?.[id], id, g.explode, true));
    b.mesh.setMatrixAt(instance, m.compose(p, q, one));
    const proxy = proxies.current.get(id) as THREE.Mesh | undefined;
    if (!proxy) return;
    // Proxies hold car-space geometry, so turn them about the part's own pivot.
    proxy.quaternion.copy(q);
    proxy.position.copy(p);
    const pivot = proxy.geometry.userData.pivot as THREE.Vector3 | undefined;
    if (pivot) proxy.position.add(pivot).sub(v.copy(pivot).applyQuaternion(q));
    proxy.updateMatrixWorld(true);
  };

  useEffect(() => {
    for (const b of batches) for (const [id, instance] of Object.entries(b.toBatch)) pose(id, instance, b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batches, index, g.level, g.explode]);

  useFrame((state, delta) => {
    if (g.level !== 4) return;
    const sim = useSimulationStore.getState() as any;
    if (!sim.isPlaying && !sim.isDraggingRPM && sim.manualRPM === null) return;
    const rpm = sim.manualRPM ?? (sim.telemetry.engineRPM || 850);
    angle.current = (angle.current + ((rpm * 2 * Math.PI) / 60) * Math.min(delta, 0.05) * DISPLAY_TIME_SCALE * 0.8 * (sim.playbackSpeed || 1)) % (Math.PI * 10);
    for (const b of batches) for (const id of Object.keys(SPIN)) if (b.toBatch[id] !== undefined) pose(id, b.toBatch[id], b);
    state.invalidate();
  });

  const pick = (e: ThreeEvent<MouseEvent>, b: Batch) => {
    e.stopPropagation();
    if (e.batchId !== undefined && b.fromBatch[e.batchId]) selectPart(b.fromBatch[e.batchId]);
  };
  const hover = (e: ThreeEvent<PointerEvent>, b: Batch) => {
    e.stopPropagation();
    if (e.batchId !== undefined && b.fromBatch[e.batchId]) g.hover?.(b.fromBatch[e.batchId]);
  };

  return (
    <group name="Batched_Services">
      {batches.map((b, i) => (
        <primitive key={i} object={b.mesh} onClick={(e: ThreeEvent<MouseEvent>) => pick(e, b)} onPointerMove={(e: ThreeEvent<PointerEvent>) => hover(e, b)} onPointerOut={() => g.hover?.(null)} />
      ))}
      {batches.flatMap((b) => b.proxies).map((m) => (
        <mesh key={m.id} name={m.id} userData={{ partId: m.id }} geometry={m.mesh.geometry} visible={false} ref={(el) => { if (el) proxies.current.set(m.id, el); else proxies.current.delete(m.id); }} />
      ))}
    </group>
  );
}
