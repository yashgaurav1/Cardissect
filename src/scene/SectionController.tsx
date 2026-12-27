'use client';

import { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useVehicleStore } from '../stores/vehicleStore';

export function SectionController() {
  const sectionPlanes = useVehicleStore((s) => s.sectionPlanes);
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);
  const { gl, scene, invalidate } = useThree();
  const lastUpdateRef = useRef<number>(0);

  // Build clipping plane AND assign to car meshes in a single effect so plane state is never 1 render behind.
  useEffect(() => {
    gl.localClippingEnabled = true;
    gl.clippingPlanes = [];

    let planes: THREE.Plane[] = [];
    if (sectionPlanes.enabled) {
      const axis = sectionPlanes.axis || 'y';
      const offset = sectionPlanes.offset ?? 0;
      const inverted = sectionPlanes.inverted || false;

      let plane: THREE.Plane;
      if (axis === 'x') {
        const normal = inverted ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-1, 0, 0);
        plane = new THREE.Plane(normal, inverted ? -offset : offset);
      } else if (axis === 'z') {
        const normal = inverted ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 0, -1);
        plane = new THREE.Plane(normal, inverted ? -offset : offset);
      } else {
        const coord = 0.95 + offset;
        const normal = inverted ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, -1, 0);
        plane = new THREE.Plane(normal, inverted ? -coord : coord);
      }
      planes = [plane];
    }

    const car = scene.getObjectByName('Vehicle_Assembly') || scene.getObjectByName('Porsche_911_GT3_RS_Assembly');
    if (car) {
      car.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m) m.clippingPlanes = planes;
        }
      });
    }
    invalidate();
  }, [sectionPlanes.enabled, sectionPlanes.axis, sectionPlanes.offset, sectionPlanes.inverted, dissectionLevel, gl, scene, invalidate]);

  // Motorized Tomography Auto-Scan Sweep
  useFrame((state) => {
    if (sectionPlanes.enabled && sectionPlanes.autoScan) {
      const now = state.clock.getElapsedTime();
      if (now - lastUpdateRef.current > 0.033) {
        lastUpdateRef.current = now;
        const t = now * (sectionPlanes.scanSpeed || 1.0) * 1.5;
        const sweep = Math.sin(t);
        const offset =
          sectionPlanes.axis === 'x'
            ? Number((sweep * 0.95).toFixed(3))
            : sectionPlanes.axis === 'z'
            ? Number((sweep * 1.85).toFixed(3))
            : Number((sweep * 0.55).toFixed(3));
        useVehicleStore.setState((s) => ({
          sectionPlanes: { ...s.sectionPlanes, offset },
        }));
      }
    }
  });

  return null;
}
