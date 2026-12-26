'use client';

import { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useVehicleStore } from '../stores/vehicleStore';

export function SectionController() {
  const sectionPlanes = useVehicleStore((s) => s.sectionPlanes);
  const { gl, scene } = useThree();
  const lastUpdateRef = useRef<number>(0);
  const planesRef = useRef<THREE.Plane[]>([]);

  // Clip only the car (local clipping on its materials), preserving floor and ground shadows
  useFrame(() => {
    const car = scene.getObjectByName('Vehicle_Assembly') || scene.getObjectByName('Porsche_911_GT3_RS_Assembly');
    if (!car) return;
    const planes = planesRef.current;
    car.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && m.clippingPlanes !== planes) {
          m.clippingPlanes = planes;
        }
      }
    });
  });

  // Motorized Tomography Auto-Scan Sweep
  useFrame((state) => {
    if (sectionPlanes.enabled && sectionPlanes.autoScan) {
      const now = state.clock.getElapsedTime();
      if (now - lastUpdateRef.current > 0.033) {
        lastUpdateRef.current = now;
        const t = now * (sectionPlanes.scanSpeed || 1.0) * 1.5;
        const sweep = Math.sin(t);
        let offset = 0;
        if (sectionPlanes.axis === 'x') {
          offset = Number((sweep * 0.95).toFixed(3));
        } else if (sectionPlanes.axis === 'z') {
          offset = Number((sweep * 1.85).toFixed(3));
        } else {
          offset = Number((sweep * 0.55).toFixed(3));
        }
        useVehicleStore.setState((s) => ({
          sectionPlanes: { ...s.sectionPlanes, offset },
        }));
      }
    }
  });

  useEffect(() => {
    gl.localClippingEnabled = true;
    if (sectionPlanes.enabled) {
      const axis = sectionPlanes.axis || 'y';
      const offset = sectionPlanes.offset ?? 0;
      const inverted = sectionPlanes.inverted || false;

      let plane: THREE.Plane;
      if (axis === 'x') {
        const coord = offset;
        const normal = inverted ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-1, 0, 0);
        const constant = inverted ? -coord : coord;
        plane = new THREE.Plane(normal, constant);
      } else if (axis === 'z') {
        const coord = offset;
        const normal = inverted ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 0, -1);
        const constant = inverted ? -coord : coord;
        plane = new THREE.Plane(normal, constant);
      } else {
        const coord = 0.95 + offset;
        const normal = inverted ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, -1, 0);
        const constant = inverted ? -coord : coord;
        plane = new THREE.Plane(normal, constant);
      }

      planesRef.current = [plane];
    } else {
      planesRef.current = [];
    }
    gl.clippingPlanes = [];
  }, [sectionPlanes.enabled, sectionPlanes.axis, sectionPlanes.offset, sectionPlanes.inverted, gl]);

  return null;
}
