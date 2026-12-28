'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { ModelManifest } from '../types/modelManifest';
import { useVehicleStore } from '../stores/vehicleStore';
import { isLightStudio, useUIStore } from '../stores/uiStore';
import { MaterialLibrary } from './materials/MaterialLibrary';
import { selectedLook } from './selectedLook';
import { createFresnelGhostMaterial, ghostColours } from './ghostMaterial';
import { usePrefersReducedMotion } from '../utils/environment';

interface VehicleModelProps {
  slug: string;
  manifest: ModelManifest;
  lowTier?: boolean;
}

type PartEntry = ModelManifest['parts'][number];

interface NodeRecord {
  node: THREE.Object3D;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

// Roles that turn see-through when the body is ghosted (level 1 and up).
const GHOSTED_ROLES = new Set([
  'paint', 'glass', 'carbon', 'trim', 'badge', 'lightLens',
  'lightEmissive', 'headlightEmissive', 'taillightEmissive', 'signalLens', 'underbody',
]);

// Stand-in wheels, brakes & interior replaced by Blender/procedural systems when level >= 1 (true 992 2,457 mm wheelbase).
// Kept visible on Outside (level 0) because the temporary CarConcept stand-in body has a 2,939 mm wheelbase.
const STANDIN_REPLACED_NODES = new Set([
  'WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR', 'WheelFrontLRim', 'WheelFrontRRim', 'WheelRearLRim', 'WheelRearRRim',
  'WheelFrontLBrakeDisc', 'WheelFrontRBrakeDisc', 'WheelRearLBrakeDisc', 'WheelRearRBrakeDisc',
  'WheelFrontLBrakePad', 'WheelFrontRBrakePad', 'WheelRearLBrakePad', 'WheelRearRBrakePad',
  'Axles', 'InteriorCage', 'InteriorSeatsColor1', 'InteriorSeatsColor2', 'InteriorSeatsFrame1', 'InteriorSeatsFrame2',
  'InteriorDashMid', 'InteriorDashSides', 'InteriorFloor', 'InteriorFloormats', 'InteriorMid',
  'InteriorPedalAccel', 'InteriorPedalAccelArm', 'InteriorPedalBrake', 'InteriorPedalBrakeArm',
  'InteriorPillar', 'InteriorSteeringBase', 'InteriorSteeringEmblem',
  'InteriorSteeringWheel01', 'InteriorSteeringWheel02', 'InteriorSteeringWheel03', 'InteriorSteeringWheel04',
  'InteriorSteeringDash', 'InteriorSteeringDashColumn', 'InteriorSteeringHandleL', 'InteriorSteeringHandleR',
  'InteriorRearHatch', 'InteriorRearPanels',
  'InteriorDoorR01', 'InteriorDoorR02', 'InteriorDoorR03', 'InteriorDoorR04', 'InteriorDoorR05', 'InteriorDoorR06',
  'InteriorDoorL01', 'InteriorDoorL02', 'InteriorDoorL03', 'InteriorDoorL04', 'InteriorDoorL05', 'InteriorDoorL06',
]);
function hasAncestorName(obj: THREE.Object3D, set: Set<string>, rx?: RegExp): boolean {
  for (let cur: THREE.Object3D | null = obj; cur; cur = cur.parent) {
    if (cur.name && (set.has(cur.name) || rx?.test(cur.name))) return true;
  }
  return false;
}
const isReplacedStandIn = (obj: THREE.Object3D) => hasAncestorName(obj, STANDIN_REPLACED_NODES, /^InteriorSeats(Color|Frame)[12](_|$)/);

function isHiddenByManifest(obj: THREE.Object3D, hideSet: Set<string>): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.name && (hideSet.has(cur.name) || hideSet.has(cur.name.replace(/_/g, ' ')))) return true;
    cur = cur.parent;
  }
  const mesh = obj as THREE.Mesh;
  if (mesh.isMesh) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some((m) => m?.name && hideSet.has(m.name))) return true;
  }
  return false;
}

const STAGGER = 0.18;

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * The manifest addresses authored nodes. A mesh belongs to its nearest authored ancestor (or itself),
 * skipping unnamed and exporter-generated "mesh_N" wrappers. It does not inherit from further up:
 * in CarConcept every node is a child of BodyUnderside, which has its own role.
 */
function isLoaderWrapper(o: THREE.Object3D): boolean {
  if (!o.name || /^mesh_\d/.test(o.name)) return true;
  // GLTFLoader names extra primitives of node X as "X_1", "X_2" under a group named X.
  const p = o.parent;
  return !!p && /_\d+$/.test(o.name) && o.name.startsWith(`${p.name}_`);
}

function findOwner<T>(obj: THREE.Object3D, lookup: Map<string, T>): T | null {
  let o: THREE.Object3D | null = obj;
  while (o && isLoaderWrapper(o)) o = o.parent;
  return o ? lookup.get(o.name) ?? null : null;
}

export function VehicleModel({ slug, manifest, lowTier = false }: VehicleModelProps) {
  const modelUrl = `/models/${slug}/${lowTier ? 'model.low.glb' : 'model.glb'}`;
  // drei enables three-stdlib's Meshopt decoder when the third argument is true.
  const gltf = useGLTF(modelUrl, false, true);

  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);
  const ghostOpacity = useVehicleStore((s) => s.ghostOpacity);
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const cameraPreset = useUIStore((s) => s.cameraPreset);
  const selectPart = useVehicleStore((s) => s.selectPart);
  const isolatePart = useVehicleStore((s) => s.isolatePart);
  const setDissectionLevel = useVehicleStore((s) => s.setDissectionLevel);
  const [hoveredPartId, setHoveredPartId] = useState<string | null>(null);

  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

  const lib = MaterialLibrary.getInstance();
  const roleMaterials = useMemo<Record<string, THREE.Material>>(() => {
    const paint = manifest.paint ?? { hex: '#8b231e', type: 'metallic' as const };
    return {
      paint: lib.createCarPaint(new THREE.Color(paint.hex).getHex(), paint.type),
      glass: lib.createAutomotiveGlass(),
      carbon: lib.createCarbonFiber(),
      trim: lib.createBrushedAluminum(),
      rubber: lib.createTyreRubber(),
      brakeDisc: lib.createCarbonCeramicRotor(),
      caliper: lib.createBrakeCaliper(0x4a453e),
      rimAlloy: lib.createForgedRim(0x8e887f),
      rimDark: lib.createForgedRim(0x282623),
      lightLens: lib.createAutomotiveGlass(0x202226),
      lightEmissive: lib.createHeadlightEmissive(0xf2f6ff, 1.8),
      headlightEmissive: lib.createHeadlightEmissive(0xf2f6ff, 1.8),
      taillightEmissive: lib.createTaillightEmissive(2.2),
      signalLens: lib.createAutomotiveGlass(0x3a2512),
      interior: lib.createAlcantara(0x1e1913),
      underbody: lib.createCarbonFiber(),
      badge: lib.createPolishedChrome(),
    };
  }, [lib, manifest.paint]);

  // A selected part sits inside the body: thin the ghost further so the highlight reads clearly.
  const isWhite = useUIStore((s) => isLightStudio(s.studioBackdrop));
  const ghostMat = useMemo(() => {
    const m = createFresnelGhostMaterial((selectedPartId ? ghostOpacity * 0.35 : ghostOpacity) * (isWhite ? 1.6 : 1), ...ghostColours(isWhite, manifest.paint?.hex));
    m.userData.passThrough = true; // clicks reach the parts inside (see visibleHits)
    return m;
  }, [ghostOpacity, selectedPartId, isWhite, manifest.paint?.hex]);
  useEffect(() => () => ghostMat.dispose(), [ghostMat]);
  const selectedMat = useMemo(() => new THREE.MeshStandardMaterial(selectedLook(isWhite)), [isWhite]);
  useEffect(() => () => selectedMat.dispose(), [selectedMat]);
  const hoverMat = useMemo(() => {
    const m = lib.createSelected();
    m.emissiveIntensity = 0.15;
    m.color.set('#8C867B');
    return m;
  }, [lib]);

  // Index: node records, per-mesh base material, role and owning part.
  const index = useMemo(() => {
    const roleByNode = new Map<string, string>();
    for (const [role, names] of Object.entries(manifest.roles || {})) {
      for (const n of names ?? []) roleByNode.set(n, role);
    }
    const partByNode = new Map<string, PartEntry>();
    for (const p of manifest.parts) for (const n of p.nodeNames) partByNode.set(n, p);

    // Pose corrections first, so the corrected pose becomes the rest pose for explode and closures.
    // Pose corrections first, so the corrected pose becomes the rest pose for explode and closures.
    // Guarded so a re-run of this memo (React strict mode) does not apply them twice to the same clone.
    if (!scene.userData.poseCorrected) {
      scene.userData.poseCorrected = true;
      scene.updateMatrixWorld(true);
      for (const pc of manifest.poseCorrections ?? []) {
        const listed = pc.nodeNames.map((n) => scene.getObjectByName(n)).filter((o): o is THREE.Object3D => !!o);
        // Only move top-most nodes; listed children follow their parent.
        const targets = listed.filter((t) => !listed.some((o) => o !== t && o.getObjectById(t.id)));
        const box = new THREE.Box3();
        listed.forEach((t) => box.expandByObject(t));
        const pivotWorld = box.getCenter(new THREE.Vector3());
        for (const t of targets) {
          if (!t.parent) continue;
          const pivot = pivotWorld.clone().applyMatrix4(t.parent.matrixWorld.clone().invert());
          const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...pc.axis).normalize(), THREE.MathUtils.degToRad(pc.angleDeg));
          t.position.sub(pivot).applyQuaternion(q).add(pivot);
          t.quaternion.premultiply(q);
        }
      }
      scene.updateMatrixWorld(true);
    }

    const hideSet = new Set(manifest.hide || []);
    const nodes = new Map<string, NodeRecord>();
    const meshes: {
      mesh: THREE.Mesh;
      base: THREE.Material | THREE.Material[];
      role: string | null;
      part: PartEntry | null;
      isReplaced: boolean;
      isHidden: boolean;
    }[] = [];
    scene.traverse((o) => {
      if (o.name && !nodes.has(o.name)) {
        nodes.set(o.name, { node: o, pos: o.position.clone(), quat: o.quaternion.clone() });
      }
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        const origName = Array.isArray(mesh.material) ? mesh.material[0]?.name : mesh.material?.name;
        const role = (origName && manifest.materialRoles?.[origName]) || findOwner(mesh, roleByNode);
        const base = role && roleMaterials[role] ? roleMaterials[role] : mesh.material;
        const ownerPart = findOwner(mesh, partByNode);
        if (ownerPart?.partId) mesh.userData.partId = ownerPart.partId;
        meshes.push({
          mesh,
          base,
          role,
          part: ownerPart,
          isReplaced: isReplacedStandIn(mesh),
          isHidden: isHiddenByManifest(mesh, hideSet),
        });
      }
    });
    for (const name of manifest.hide || []) {
      const rec = nodes.get(name) ?? nodes.get(name.replace(/\s+/g, '_'));
      if (rec) rec.node.visible = false;
    }
    return { nodes, meshes };
  }, [scene, manifest, roleMaterials]);

  // Material and visibility state: base, ghost (level 1), isolation, selection and hover.
  // Replaced stand-in nodes are hidden at level >= 1. Body shell is hidden at level >= 2.
  // Layout effect: applied before the next frame renders, so the switch never draws the full stand-in
  // and the newly mounted procedural systems together (that frame spiked to 300+ draw calls).
  useLayoutEffect(() => {
    const isLevel1OrHigher = dissectionLevel >= 1;
    const isLevel2OrHigher = dissectionLevel >= 2;

    for (const { mesh, base, role, part, isReplaced, isHidden } of index.meshes) {
      if (isHidden) {
        mesh.visible = false;
        continue;
      }

      // Hide windshield wipers in Sit Inside / driver cockpit view so forward sightline is unobstructed
      if (cameraPreset === 'driver' && mesh.name.toLowerCase().includes('wiper')) {
        mesh.visible = false;
        continue;
      }

      const pid = part?.partId ?? null;
      const isSelected = !!pid && pid === selectedPartId;
      const isIsolated = !!pid && pid === isolatedPartId;

      // Stand-in wheels, brakes & interior are replaced by Blender 50.glb / 55.glb & procedural systems at level >= 1
      if (isLevel1OrHigher && isReplaced && !isSelected && !isIsolated) {
        mesh.visible = false;
        continue;
      }

      // Hide light units from Body off upwards (level >= 1) to eliminate glare blobs floating above chassis
      if (isLevel1OrHigher && (role === 'lightEmissive' || role === 'headlightEmissive' || role === 'taillightEmissive' || role === 'signalLens' || role === 'lightLens')) {
        mesh.visible = false;
        continue;
      }

      // At level >= 2 (Systems, Parts, Moving), body shell is hidden unless explicitly selected/isolated
      if (isLevel2OrHigher && (!role || GHOSTED_ROLES.has(role))) {
        if (!isSelected && !isIsolated) {
          mesh.visible = false;
          continue;
        }
      }

      mesh.visible = true;
      let mat: THREE.Material | THREE.Material[] = base;
      if (isolatedPartId) {
        mat = isIsolated ? base : ghostMat;
      } else if (isLevel1OrHigher && (!role || GHOSTED_ROLES.has(role))) {
        // At level 1, outer body shell turns transparent ghost
        mat = ghostMat;
      }

      if (isSelected) mat = selectedMat;
      else if (pid && pid === hoveredPartId) mat = hoverMat;
      mesh.material = mat;
    }
  }, [index, dissectionLevel, isolatedPartId, selectedPartId, hoveredPartId, ghostMat, selectedMat, hoverMat, cameraPreset]);

  // Restore the GLB's original materials when the component unmounts.
  useEffect(() => {
    const originals = index.meshes.map(({ mesh }) => [mesh, mesh.material] as const);
    return () => originals.forEach(([mesh, mat]) => (mesh.material = mat));
  }, [index]);

  // Explode (staggered by order, eased) and closures (rotation about manifest hinges).
  const maxOrder = useMemo(() => Math.max(1, ...manifest.parts.map((p) => p.explode.order)), [manifest]);
  const progress = useRef(new Map<string, number>());
  const tmpPivot = useMemo(() => new THREE.Vector3(), []);
  const tmpAxis = useMemo(() => new THREE.Vector3(), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);

  const reduceMotion = usePrefersReducedMotion();
  useFrame((_, delta) => {
    const { explodeAmount, closures, dissectionLevel: level } = useVehicleStore.getState();
    const target = level >= 2 ? explodeAmount : 0;
    for (const part of manifest.parts) {
      const local = THREE.MathUtils.clamp(target * (1 + STAGGER * maxOrder) - STAGGER * part.explode.order, 0, 1);
      const prev = progress.current.get(part.partId) ?? 0;
      const cur = reduceMotion ? local : THREE.MathUtils.damp(prev, local, 6, delta);
      progress.current.set(part.partId, cur);
      const dist = easeOutCubic(cur) * part.explode.distance;
      const [ax, ay, az] = part.explode.axis;

      let angle = 0;
      const c = part.closure;
      if (c) {
        const open =
          c.type === 'door_left' || c.type === 'door_right' ? closures.doors
          : c.type === 'bonnet' ? closures.bonnet
          : c.type === 'engine_cover' ? closures.engineCover
          : c.type === 'wing' ? closures.activeWing
          : 0;
        // Weighted, non-bouncing motion toward the target (soft-close feel).
        const key = `closure:${part.partId}`;
        const eased = reduceMotion ? open || 0 : THREE.MathUtils.damp(progress.current.get(key) ?? 0, open || 0, 3.5, delta);
        progress.current.set(key, eased);
        angle = THREE.MathUtils.degToRad(c.minAngleDeg + (c.maxAngleDeg - c.minAngleDeg) * eased);
      }

      for (const name of part.nodeNames) {
        const rec = index.nodes.get(name);
        if (!rec) continue;
        const { node, pos, quat } = rec;
        node.position.copy(pos);
        node.quaternion.copy(quat);
        if (c && angle !== 0) {
          // Hinge pivot and axis are in the model's native space (the GLB root frame).
          tmpPivot.set(...c.hingePivot);
          tmpAxis.set(...c.hingeAxis).normalize();
          tmpQuat.setFromAxisAngle(tmpAxis, angle);
          node.position.sub(tmpPivot).applyQuaternion(tmpQuat).add(tmpPivot);
          node.quaternion.premultiply(tmpQuat);
        }
        // Explode axes, like hinges, are in the model's native space.
        node.position.x += ax * dist;
        node.position.y += ay * dist;
        node.position.z += az * dist;
      }
    }
  });

  const partOf = (e: ThreeEvent<PointerEvent | MouseEvent>) =>
    index.meshes.find((m) => m.mesh === e.object)?.part?.partId ?? null;

  const { rotation, scale, offset } = manifest.transform;

  return (
    <group
      position={offset}
      rotation={rotation}
      scale={scale}
      onClick={(e) => {
        const pid = partOf(e);
        if (!pid) return;
        e.stopPropagation();
        selectPart(pid);
      }}
      onDoubleClick={(e) => {
        const pid = partOf(e);
        if (!pid) return;
        e.stopPropagation();
        isolatePart(pid);
      }}
      onPointerOver={(e) => {
        const pid = partOf(e);
        if (!pid) return;
        e.stopPropagation();
        setHoveredPartId(pid);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHoveredPartId(null);
        document.body.style.cursor = '';
      }}
    >
      <primitive object={scene} />
    </group>
  );
}
