'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useVehicleStore, SectionAxis } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';

export function SectionCutPlaneVisualizer() {
  const { sectionPlanes } = useVehicleStore();
  const { themePalette } = useUIStore();

  const isEnabled = sectionPlanes.enabled && sectionPlanes.showPlaneMesh;
  const axis = sectionPlanes.axis || 'y';
  const offset = sectionPlanes.offset ?? 0;
  const inverted = sectionPlanes.inverted || false;

  const accentColor = '#B08D57';
  const gridColor = '#8C867B';
  const planeFill = '#24211D';

  // Compute station coordinates & labels
  const { position, rotation, width, height, datumCode, stationLabel } = useMemo(() => {
    if (axis === 'x') {
      const coordMM = Math.round(offset * 1000);
      return {
        position: [offset, 0.75, 0] as [number, number, number],
        rotation: [0, Math.PI / 2, 0] as [number, number, number],
        width: 5.6,
        height: 1.9,
        datumCode: 'BL',
        stationLabel: 'Section · lengthwise', // no mm: stand-in geometry does not support real measurements
      };
    } else if (axis === 'z') {
      const coordMM = Math.round(offset * 1000);
      return {
        position: [0, 0.75, offset] as [number, number, number],
        rotation: [0, 0, 0] as [number, number, number],
        width: 2.6,
        height: 1.9,
        datumCode: 'STA',
        stationLabel: 'Section · across the car',
      };
    } else {
      // Y axis - Horizontal planform waterline
      const heightMM = Math.round((0.95 + offset) * 1000);
      return {
        position: [0, 0.95 + offset, 0] as [number, number, number],
        rotation: [-Math.PI / 2, 0, 0] as [number, number, number],
        width: 2.6,
        height: 5.6,
        datumCode: 'WL',
        stationLabel: 'Section · horizontal',
      };
    }
  }, [axis, offset]);

  // Perimeter wireframe line geometry
  const perimeterGeo = useMemo(() => {
    const hw = width / 2;
    const hh = height / 2;
    const points = [
      new THREE.Vector3(-hw, -hh, 0),
      new THREE.Vector3(hw, -hh, 0),
      new THREE.Vector3(hw, hh, 0),
      new THREE.Vector3(-hw, hh, 0),
      new THREE.Vector3(-hw, -hh, 0),
    ];
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [width, height]);

  // Internal CAD cross-hatching grid lines
  const gridLinesGeo = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const hw = width / 2;
    const hh = height / 2;
    const step = 0.4; // 400 mm CAD grid spacing

    // Vertical grid lines
    for (let x = -hw + step; x < hw; x += step) {
      points.push(new THREE.Vector3(x, -hh, 0));
      points.push(new THREE.Vector3(x, hh, 0));
    }
    // Horizontal grid lines
    for (let y = -hh + step; y < hh; y += step) {
      points.push(new THREE.Vector3(-hw, y, 0));
      points.push(new THREE.Vector3(hw, y, 0));
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [width, height]);

  if (!isEnabled) return null;

  return (
    <group position={position} rotation={rotation}>
      {/* Translucent Slicing Datum Plane Surface */}
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          color={planeFill}
          transparent
          opacity={0.12}
          side={THREE.DoubleSide}
          depthWrite={false}
          clippingPlanes={[]}
        />
      </mesh>

      {/* CAD Grid Hatching Lines */}
      <lineSegments geometry={gridLinesGeo}>
        <lineBasicMaterial
          color={gridColor}
          transparent
          opacity={0.35}
          depthWrite={false}
          clippingPlanes={[]}
        />
      </lineSegments>

      {/* Luminous High-Contrast Perimeter Frame */}
      <lineLoop geometry={perimeterGeo}>
        <lineBasicMaterial
          color={accentColor}
          transparent
          opacity={0.85}
          linewidth={2}
          depthWrite={false}
          clippingPlanes={[]}
        />
      </lineLoop>

      {/* 3D Floating Datum Station Badge */}
      <Html
        position={[width / 2 - 0.2, height / 2 - 0.15, 0.02]}
        center
        distanceFactor={7.5}
        style={{ pointerEvents: 'none' }}
      >
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-xs bg-surface border border-surface-border text-ivory text-[10px] font-mono tracking-wider select-none whitespace-nowrap">
          <span className="text-ivory">{stationLabel}</span>
          <span className="text-[10px] text-ivory-muted uppercase tracking-widest">
            [{inverted ? 'INVERT' : 'NORMAL'}]
          </span>
        </div>
      </Html>
    </group>
  );
}
