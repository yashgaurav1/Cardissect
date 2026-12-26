import * as THREE from 'three';
import type CameraControlsImpl from 'camera-controls';
import { clearDirection } from './clearSightline';
import { getFleetModel } from '../vehicles/fleet/fleetModel';

/**
 * 'mesh': framed from the part's own meshes. 'estimate': framed from the anatomy index or the
 * procedural layout because the meshes are not in the scene yet (the stand-in GLB is still loading);
 * the caller keeps checking and re-frames once the meshes appear.
 */
export type FrameSource = 'mesh' | 'estimate' | null;

export function tryFramePart(
  focusId: string,
  settledExplode: number,
  scene: THREE.Scene,
  controls: CameraControlsImpl,
  animate: boolean,
  invalidate: () => void,
  vehicle: any,
  meshOnly = false
): FrameSource {
  let targetBox: THREE.Box3 | null = null;
  const liveBox = new THREE.Box3();
  let liveCount = 0;
  const isHelper = (o: any) => {
    const n = o.name || '';
    return n.includes('Ground') || n.includes('Grid') || n.includes('Floor') || n.includes('Shadow') || n.includes('Lightformer');
  };

  // Pass 1: exact part matches. Invisible meshes count too: the 911's batched systems keep an
  // invisible proxy per part that carries the part's real geometry and explode offset.
  const visibleHits: any[] = [];
  const hiddenHits: any[] = [];
  scene.traverse((o: any) => {
    if (o.isMesh && o.geometry && !isHelper(o)) {
      const pid = o.userData?.partId || o.name;
      const alias = o.userData?.aliasId;
      if ((pid && pid === focusId) || (alias && alias === focusId)) {
        let shown = true;
        for (let p: any = o; p; p = p.parent) if (p.visible === false) { shown = false; break; }
        (shown ? visibleHits : hiddenHits).push(o);
      }
    }
  });
  for (const o of visibleHits.length > 0 ? visibleHits : hiddenHits) {
    liveBox.expandByObject(o);
    liveCount++;
  }

  // Pass 2: prefix fallback if no exact mesh matched (pick single best mesh)
  if (liveCount === 0 && focusId.length >= 8) {
    const pfx = focusId.slice(0, 8);
    let bestMesh: any = null;
    scene.traverse((o: any) => {
      if (o.isMesh && (o.visible || o.parent?.name?.includes('Proxies')) && !isHelper(o)) {
        const pid = o.userData?.partId || o.name;
        if (typeof pid === 'string' && pid.length >= 8 && pid.slice(0, 8) === pfx) {
          if (!bestMesh) bestMesh = o;
        }
      }
    });
    if (bestMesh) {
      liveBox.expandByObject(bestMesh);
      liveCount = 1;
    }
  }

  if (liveCount > 0 && !liveBox.isEmpty()) {
    targetBox = liveBox;
  }
  const fromHits = !!targetBox;
  const source: FrameSource = visibleHits.length > 0 ? 'mesh' : 'estimate';
  if (source !== 'mesh' && meshOnly) return null;

  // Fallback 1: anatomy index
  if (!targetBox && typeof window !== 'undefined' && (window as any).__cardissect_anatomy_index) {
    const index = (window as any).__cardissect_anatomy_index;
    const prefix = focusId.slice(0, 8);
    const item = index[focusId] || Object.values(index).find((it: any) => it.id === focusId || (it.id && it.id.slice(0, 8) === prefix));
    if (item && item.bbox) {
      let pMinX = item.bbox.min[0];
      let pMaxX = item.bbox.max[0];
      const isLeft = /-(FL|RL|L)-/.test(item.id);
      if (isLeft && pMinX > 0 && pMaxX > 0) {
        const temp = pMinX;
        pMinX = -pMaxX;
        pMaxX = -temp;
      }
      const pBox = new THREE.Box3(new THREE.Vector3(pMinX, item.bbox.min[1], item.bbox.min[2]), new THREE.Vector3(pMaxX, item.bbox.max[1], item.bbox.max[2]));
      if (item.explode?.axis && item.explode?.distance && settledExplode > 0) {
        const axisX = isLeft && item.explode.axis[0] > 0 ? -item.explode.axis[0] : item.explode.axis[0];
        const dist = item.explode.distance * settledExplode * (1 + (item.explode.order ?? 0) * 0.4);
        pBox.translate(new THREE.Vector3(axisX, item.explode.axis[1], item.explode.axis[2]).multiplyScalar(dist));
      }
      targetBox = pBox;
    }
  }

  // Fallback 2: fleet model
  if (!targetBox && vehicle) {
    const model = getFleetModel(vehicle);
    const sysK = Math.min(1, settledExplode / 0.45);
    const partK = Math.max(0, (settledExplode - 0.45) / 0.55);
    const exactPart = model.parts.find((p) => p.id === focusId || p.recordId === focusId);
    if (exactPart) {
      const pos = new THREE.Vector3(
        exactPart.pos[0] + exactPart.sys[0] * sysK + exactPart.part[0] * partK,
        exactPart.pos[1] + exactPart.sys[1] * sysK + exactPart.part[1] * partK,
        exactPart.pos[2] + exactPart.sys[2] * sysK + exactPart.part[2] * partK
      );
      targetBox = new THREE.Box3(new THREE.Vector3(pos.x - 0.35, pos.y - 0.35, pos.z - 0.35), new THREE.Vector3(pos.x + 0.35, pos.y + 0.35, pos.z + 0.35));
    }
  }

  if (targetBox && !targetBox.isEmpty()) {
    const center = targetBox.getCenter(new THREE.Vector3());
    const sz = targetBox.getSize(new THREE.Vector3());
    const sideSign = center.x < -0.05 ? -1 : (center.x > 0.05 ? 1 : 0);
    const rearSign = center.z > 0.3 ? 1 : (center.z < -0.3 ? -1 : 0.7);
    const radius = Math.max(0.2, sz.length() / 2);
    const minDist = source === 'mesh' ? 0.95 : 1.85;
    const viewDist = Math.max(minDist, Math.min(14.0, controls.getDistanceToFitSphere(radius) * 1.4));
    let camDir = new THREE.Vector3(sideSign !== 0 ? sideSign * 2.4 : 1.4, 0.65, rearSign * 1.2).normalize();
    const asm = scene.getObjectByName('Vehicle_Assembly') ?? scene.getObjectByName('Fleet_Assembly');
    if (asm) {
      const asmCentre = new THREE.Box3().setFromObject(asm).getCenter(new THREE.Vector3());
      const outward = center.clone().sub(asmCentre).setY(0);
      if (outward.length() > 0.2) camDir = outward.normalize().add(new THREE.Vector3(0, 0.9, 0)).normalize();
      else camDir = new THREE.Vector3(camDir.x, 1.6, camDir.z).normalize();
    }
    if (fromHits) camDir = clearDirection(scene, center, radius, viewDist, camDir);
    const camPos = center.clone().addScaledVector(camDir, viewDist);
    controls.setLookAt(camPos.x, camPos.y, camPos.z, center.x, center.y, center.z, animate);
    invalidate();
    return source;
  }
  return null;
}
