'use client';

import { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';

/**
 * DemandRenderController:
 * Governs on-demand WebGL frame invalidation for Three.js.
 * - While idle at rest: zero frames rendered (idle CPU near zero).
 * - During turntable, simulation playback, or moving mechanism (Level 4): invalidates continuously.
 * - On camera movement, store changes, and selection/explode transitions: invalidates until settled.
 */
export function DemandRenderController() {
  const { invalidate, gl, scene, camera } = useThree();
  const turntableActive = useUIStore((s) => s.turntableActive);
  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const isDraggingRPM = useSimulationStore((s) => s.isDraggingRPM);

  // Track settling after interactive events
  const pendingFramesRef = useRef(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      gl.info.autoReset = false;
      const controls = (window as any).__cardissect_controls;
      (window as any).__r3f = { gl, scene, camera, invalidate, controls };
      (window as any).__cardissect_r3f = { gl, scene, camera, invalidate, controls };
      (window as any).__cardissect_sim = useSimulationStore;
      (window as any).__cardissect_vehicle = useVehicleStore;
      (window as any).__cardissectStores = {
        vehicle: useVehicleStore,
        ui: useUIStore,
        sim: useSimulationStore,
      };
    }
  }, [gl, scene, camera, invalidate]);

  useFrame(() => {
    // Expose render metrics for QA scripts and performance gates (Slice 0 requirement)
    if (typeof window !== 'undefined') {
      const calls = gl.info.render.calls;
      const triangles = gl.info.render.triangles;
      const points = gl.info.render.points;
      const lines = gl.info.render.lines;
      const frame = gl.info.render.frame;

      (window as any).__cardissect_render_info = {
        calls,
        triangles,
        points,
        lines,
        frame,
      };
      const prevR3f = (window as any).__r3f;
      if (!prevR3f || prevR3f.controls !== (window as any).__cardissect_controls) {
        (window as any).__r3f = { gl, scene, camera, invalidate, controls: (window as any).__cardissect_controls };
      }

      // Manual per-frame reset for autoReset = false
      gl.info.reset();
    }

    // Continuous animation conditions:
    // 1. Turntable orbiting
    // 2. Longitudinal physics simulation running (isPlaying)
    // 3. User actively dragging manual RPM slider (isDraggingRPM)
    // When paused (isPlaying=false and !isDraggingRPM), Level 4 settles to 0 idle frames.
    if (turntableActive || isPlaying || isDraggingRPM) {
      invalidate();
      return;
    }

    // Settle animation buffer (smooth dampening)
    if (pendingFramesRef.current > 0) {
      pendingFramesRef.current--;
      invalidate();
    }
  });

  // Subscribe to store mutations to trigger redraws on demand
  useEffect(() => {
    const triggerRedraw = () => {
      pendingFramesRef.current = 15; // 15 frames buffer for smooth transitions
      invalidate();
    };

    const unsubVehicle = useVehicleStore.subscribe(triggerRedraw);
    const unsubUI = useUIStore.subscribe((s, prev) => {
      if (
        s.studioBackdrop !== prev.studioBackdrop ||
        s.cameraPreset !== prev.cameraPreset ||
        s.orthographic !== prev.orthographic ||
        s.measureMode !== prev.measureMode ||
        s.edgeDisplay !== prev.edgeDisplay ||
        s.qualityTier !== prev.qualityTier ||
        s.bodyOpacity !== prev.bodyOpacity ||
        s.turntableActive !== prev.turntableActive ||
        s.caliperPoints !== prev.caliperPoints ||
        s.activeOverlays !== prev.activeOverlays ||
        s.leftDockOpen !== prev.leftDockOpen
      ) {
        triggerRedraw();
      }
    });
    const unsubSim = useSimulationStore.subscribe((s, prev) => {
      if (s.isPlaying !== prev.isPlaying || s.telemetry !== prev.telemetry) {
        triggerRedraw();
      }
    });

    // Initial render burst to ensure scene is loaded
    triggerRedraw();

    return () => {
      unsubVehicle();
      unsubUI();
      unsubSim();
    };
  }, [invalidate]);

  return null;
}
