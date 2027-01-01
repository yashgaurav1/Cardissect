'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import CameraControlsImpl from 'camera-controls';
import * as THREE from 'three';
import { useUIStore, CameraPreset } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { hasDedicatedModule } from '../vehicles';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { heldInSeat } from '../vehicles/fleet/cabinSkin';
import { resolveSmartFocus } from './focusTargets';
import { tryFramePart } from './framePart';
import { anatomyUrl } from '../generators/anatomyVersion';

interface CameraRigProps {
  controlsRef: React.RefObject<CameraControlsImpl>;
  framing: 'landing' | 'workbench';
  modelSlug?: string | null;
}

export function TurntableHandler({
  controlsRef,
  turntableActive,
}: {
  controlsRef: React.RefObject<CameraControlsImpl>;
  turntableActive: boolean;
}) {
  const { invalidate } = useThree();
  useFrame((_, delta) => {
    if (turntableActive && controlsRef.current) {
      controlsRef.current.azimuthAngle += 0.35 * delta;
      invalidate();
    }
  });
  return null;
}

/**
 * §4.3 Camera framing controller:
 * Fits visible content to 60-80% of viewport, accounts for open drawer/inspector panel margins,
 * and enforces a 2-second grace period after manual orbit or during explode slider drags.
 */
export function CameraRig({ controlsRef, framing, modelSlug }: CameraRigProps) {
  const cameraPreset = useUIStore((s) => s.cameraPreset);
  const leftDockOpen = useUIStore((s) => s.leftDockOpen);
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);
  const explodeAmount = useVehicleStore((s) => s.explodeAmount);
  const vehicle = useVehicleStore((s) => s.vehicleData);

  const picked = isolatedPartId ?? (framing === 'workbench' ? selectedPartId : null);
  // From the driver's seat a cabin part is looked at where it is
  const inSeat = cameraPreset === 'driver' && framing === 'workbench' && !!vehicle && !!modelSlug && !hasDedicatedModule(modelSlug) && heldInSeat(getFleetModel(vehicle).parts, picked);
  const focusId = inSeat ? null : picked;

  const { size, invalidate, scene } = useThree();
  const lastUserOrbitTime = useRef<number>(0);
  const framedKeyRef = useRef<string | null>(null);
  const estimatedKeyRef = useRef<string | null>(null);
  const askedRef = useRef('');
  const reframeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce explode changes
  const [settledExplode, setSettledExplode] = useState(explodeAmount);
  useEffect(() => {
    const t = setTimeout(() => setSettledExplode(explodeAmount), 350);
    return () => clearTimeout(t);
  }, [explodeAmount]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const handleUpdate = () => invalidate();
    const handleControl = () => {
      lastUserOrbitTime.current = Date.now();
      invalidate();
    };

    controls.addEventListener('update', handleUpdate);
    controls.addEventListener('control', handleControl);
    controls.addEventListener('wake', handleUpdate);
    return () => {
      controls.removeEventListener('update', handleUpdate);
      controls.removeEventListener('control', handleControl);
      controls.removeEventListener('wake', handleUpdate);
    };
  }, [controlsRef, invalidate]);

  useEffect(() => {
    if (!modelSlug || typeof window === 'undefined' || !hasDedicatedModule(modelSlug)) return;
    if (!(window as any).__cardissect_anatomy_index) {
      fetch(anatomyUrl(`/models/${modelSlug}/anatomy.index.json`))
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) (window as any).__cardissect_anatomy_index = data;
        })
        .catch(() => {});
    }
  }, [modelSlug]);

  const isQA = typeof window !== 'undefined' && ((window as any).__QA_MODE__ === true || (window as any).__cardissect_qa === true);
  const animate = !isQA && !(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Continuous frame check: as soon as part mesh mounts in scene, frame it immediately
  useFrame(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (!focusId) {
      framedKeyRef.current = null;
      estimatedKeyRef.current = null;
      return;
    }
    const key = `${focusId}_${settledExplode}`;
    if (framedKeyRef.current === key) return;
    const now = Date.now();
    if (now - lastUserOrbitTime.current < 2000) return;

    // Already framed from an estimate: only move again once the part's real meshes are in the scene.
    const estimated = estimatedKeyRef.current === key;
    const src = tryFramePart(focusId, settledExplode, scene, controls, animate, invalidate, vehicle, estimated);
    if (src === 'estimate') estimatedKeyRef.current = key;
    if (src === 'mesh') {
      framedKeyRef.current = key;
      // Parts may still be moving into their exploded positions (e.g. on a shared link): frame once more when settled.
      if (reframeTimer.current) clearTimeout(reframeTimer.current);
      reframeTimer.current = setTimeout(() => {
        if (framedKeyRef.current !== key || Date.now() - lastUserOrbitTime.current < 2000) return;
        tryFramePart(focusId, settledExplode, scene, controls, animate, invalidate, vehicle);
      }, 1500);
    }
  });

  useEffect(() => () => {
    if (reframeTimer.current) clearTimeout(reframeTimer.current);
  }, []);

  // Re-frame focused part once side-panel push transitions settle (canvas width changes)
  useEffect(() => {
    if (!focusId) return;
    const t = setTimeout(() => {
      if (!controlsRef.current || Date.now() - lastUserOrbitTime.current < 2000) return;
      tryFramePart(focusId, settledExplode, scene, controlsRef.current, animate, invalidate, vehicle);
    }, 340);
    return () => clearTimeout(t);
  }, [size.width, focusId, framing, settledExplode, scene, controlsRef, animate, invalidate, vehicle]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    // A view the visitor just asked for always applies; anything else waits out a drag in progress.
    const asked = `${cameraPreset}|${dissectionLevel}|${modelSlug}`;
    const isNew = askedRef.current !== asked;
    askedRef.current = asked;
    if (!isNew && Date.now() - lastUserOrbitTime.current < 2000) return;

    const aspect = size.width / Math.max(size.height, 1);
    const portraitPad = aspect < 0.75 ? (dissectionLevel === 0 && framing === 'workbench' ? 0.97 : 1.1) : aspect < 1 ? 1.08 : 1;
    const narrowPullback = aspect < 1.45 ? Math.min(4.2, (1.45 / aspect) * portraitPad) : 1.0;
    const landingWide = framing === 'landing' && size.width >= 1024;
    const landingNarrow = framing === 'landing' && size.width < 1024;
    const cam = controls.camera as THREE.PerspectiveCamera;

    if (landingWide) {
      cam.setViewOffset(size.width, size.height, 0, -size.height * 0.1, size.width, size.height);
    } else if (landingNarrow) {
      cam.setViewOffset(size.width, size.height, 0, size.height * 0.20, size.width, size.height);
    } else {
      cam.clearViewOffset();
    }

    if (focusId) {
      const src = tryFramePart(focusId, settledExplode, scene, controls, animate, invalidate, vehicle);
      if (src === 'mesh') framedKeyRef.current = `${focusId}_${settledExplode}`;
      if (src === 'estimate') estimatedKeyRef.current = `${focusId}_${settledExplode}`;
      if (src) return;
    }

    if (cameraPreset === 'driver' && framing === 'workbench') return; // InsideView has the camera

    // Smart system-aware focus presets (Engine / Flat-6 subsystems, Battery bay, Front-right wheel & brake assembly)
    const isSmartPreset =
      cameraPreset === 'engine_bay' ||
      cameraPreset === 'wheel_brake' ||
      cameraPreset === 'engine_crankshaft' ||
      cameraPreset === 'engine_pistons' ||
      cameraPreset === 'engine_head' ||
      cameraPreset === 'engine_valvetrain' ||
      cameraPreset === 'engine_intake';
    if (isSmartPreset && vehicle && modelSlug) {
      const smart = resolveSmartFocus(cameraPreset, getFleetModel(vehicle).parts, settledExplode, hasDedicatedModule(modelSlug));
      if (smart) {
        const d = Math.max(1, narrowPullback * 0.92);
        controls.setLookAt(
          smart.target[0] + (smart.pos[0] - smart.target[0]) * d,
          smart.target[1] + (smart.pos[1] - smart.target[1]) * d,
          smart.target[2] + (smart.pos[2] - smart.target[2]) * d,
          smart.target[0],
          smart.target[1],
          smart.target[2],
          animate
        );
        invalidate();
        return;
      }
    }

    // Moving: go to the engine (or the drive unit) so the mechanism fills the view.
    if (dissectionLevel === 4 && vehicle && modelSlug) {
      const all = getFleetModel(vehicle).parts;
      const core = all.find((p) => p.shape.kind === 'crank') ?? all.find((p) => /electric.*motor/i.test(p.baseName ?? p.name));
      if (core) {
        const [, y, z] = core.pos;
        // look from the end without the gearbox
        const box = all.find((p) => p.system === '30' && p.assembly === 'Gearbox' && p.shape.kind === 'block');
        const end = box && Math.abs(box.pos[2] - z) > 0.1 ? Math.sign(box.pos[2] - z) : z > 0 ? 1 : -1;
        const d = Math.max(1, narrowPullback) * (core.shape.kind === 'crank' ? 1 : 1.9);
        controls.setLookAt(2.0 * d, y + 1.05 * d, z - end * 1.35 * d, 0, y + 0.02, z + end * 0.12, animate);
        invalidate();
        return;
      }
    }

    // 4. Default framing: assembly comfortably occupies 60-78% of viewport
    const targets: Record<Exclude<CameraPreset, 'driver' | 'engine_bay' | 'wheel_brake' | 'engine_crankshaft' | 'engine_pistons' | 'engine_head' | 'engine_valvetrain' | 'engine_intake'>, [number, number, number]> = {
      iso: [4.8, 2.4, -5.4],
      three_quarter: [4.6, 1.45, -5.3],
      rear_three_quarter: [4.2, 2.1, 5.2],
      front: [0, 1.15, -6.5],
      rear: [0, 1.25, 6.5],
      top: [0, 10.6, 0.06],
      underside: [2.4, 0.24, 5.1],
      left: [-7.0, 1.2, 0],
      right: [7.0, 1.2, 0],
    };

    const targetPos = targets[cameraPreset as keyof typeof targets] || targets.three_quarter;
    const carLength = vehicle?.dimensions?.lengthMM?.value ? (vehicle.dimensions.lengthMM.value / 1000) : 4.6;
    const isExploded = settledExplode > 0.1;
    const lengthScale = isExploded ? Math.max(1.0, carLength / 5.2) : Math.max(1.0, carLength / 4.75);

    const isDedicated = modelSlug ? hasDedicatedModule(modelSlug) : false;
    const explodePullback = isDedicated
      ? (1 + 0.35 * Math.min(1, Math.max(0, settledExplode)))
      : (1 + 0.92 * Math.min(1, settledExplode / 0.45) + 0.15 * Math.max(0, (settledExplode - 0.45) / 0.55));
    // On a tablet the label columns need room beside the exploded car.
    const labelRoom = isExploded && size.width >= 640 && size.width < 1024 ? 1.2 : 1;
    // The landing car sits below the headline, as large as the window allows.
    const k = narrowPullback * lengthScale * explodePullback * (landingWide ? 1.3 : landingNarrow ? 0.76 : labelRoom);

    controls.setLookAt(
      targetPos[0] * k,
      targetPos[1] * (aspect < 1.0 ? Math.max(1.2, narrowPullback * 0.75) : 1.0) * (isDedicated ? explodePullback : Math.min(1.8, explodePullback)),
      targetPos[2] * k,
      0,
      0.55 + (isDedicated ? 0.25 : 0.65) * Math.min(1, Math.max(0, settledExplode)),
      0,
      animate
    );
    invalidate();
  }, [
    cameraPreset,
    focusId,
    dissectionLevel,
    settledExplode,
    leftDockOpen,
    modelSlug,
    vehicle,
    size.width,
    size.height,
    controlsRef,
    framing,
    invalidate,
    animate,
    scene,
  ]);

  return null;
}
