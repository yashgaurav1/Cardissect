'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';

function readMM(x: unknown): number | null {
  if (typeof x === 'number' && Number.isFinite(x)) return x / 1000;
  if (x && typeof x === 'object' && 'value' in (x as Record<string, unknown>)) {
    const v = (x as { value?: unknown }).value;
    if (typeof v === 'number' && Number.isFinite(v)) return v / 1000;
  }
  return null;
}

/**
 * CAD-style Engineering Inspection Overlay (0 draw calls when off):
 * draws origin datum axes, a true-to-spec L x W x H bounding envelope cage
 * (using line segments, no BoxGeometry), and published overall dimension tags.
 */
export function InspectionOverlay() {
  const inspectionMode = useUIStore((s) => s.inspectionMode);
  const vehicle = useVehicleStore((s) => s.vehicleData);
  const dims = (vehicle as any)?.dimensions;

  const length = readMM(dims?.lengthMM);
  const width = readMM(dims?.widthMM);
  const height = readMM(dims?.heightMM);
  const wb = readMM(dims?.wheelbaseMM);

  const L = length ?? 4.6;
  const W = width ?? 1.95;
  const H = height ?? 1.25;

  const { cageGeo, xAxisGeo, yAxisGeo, zAxisGeo } = useMemo(() => {
    const hx = W / 2;
    const hz = L / 2;
    const corners: [number, number, number][] = [
      [-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz],
      [-hx, H, -hz], [hx, H, -hz], [hx, H, hz], [-hx, H, hz],
    ];
    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    const cagePts: THREE.Vector3[] = [];
    for (const [a, b] of edges) {
      cagePts.push(new THREE.Vector3(...corners[a]), new THREE.Vector3(...corners[b]));
    }
    return {
      cageGeo: new THREE.BufferGeometry().setFromPoints(cagePts),
      xAxisGeo: new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-hx - 0.5, 0.005, 0), new THREE.Vector3(hx + 0.5, 0.005, 0)]),
      yAxisGeo: new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, H + 0.45, 0)]),
      zAxisGeo: new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.005, -hz - 0.5), new THREE.Vector3(0, 0.005, hz + 0.5)]),
    };
  }, [L, W, H]);

  if (!inspectionMode) return null;

  return (
    <group name="Inspection_Overlay">
      {/* L x W x H Envelope Wireframe */}
      <lineSegments geometry={cageGeo}>
        <lineBasicMaterial color="#B08D57" transparent opacity={0.62} depthWrite={false} />
      </lineSegments>

      {/* Subtle Monochrome/Bronze Origin Datum Axes */}
      <lineSegments geometry={xAxisGeo}>
        <lineBasicMaterial color="#8C867B" transparent opacity={0.75} depthWrite={false} />
      </lineSegments>
      <lineSegments geometry={yAxisGeo}>
        <lineBasicMaterial color="#B08D57" transparent opacity={0.85} depthWrite={false} />
      </lineSegments>
      <lineSegments geometry={zAxisGeo}>
        <lineBasicMaterial color="#8C867B" transparent opacity={0.75} depthWrite={false} />
      </lineSegments>

      {/* Published dimension annotations (dashes if absent, never invented) */}
      <Html position={[W / 2 + 0.14, H / 2, -L / 2]} center style={{ pointerEvents: 'none' }}>
        <div className="bg-surface border border-surface-border px-1.5 py-0.5 font-mono text-[10px] text-ivory whitespace-nowrap">
          H {height ? `${Math.round(height * 1000)} mm` : '—'}
        </div>
      </Html>
      <Html position={[0, 0.08, -L / 2 - 0.25]} center style={{ pointerEvents: 'none' }}>
        <div className="bg-surface border border-surface-border px-1.5 py-0.5 font-mono text-[10px] text-ivory whitespace-nowrap">
          W {width ? `${Math.round(width * 1000)} mm` : '—'}
        </div>
      </Html>
      <Html position={[W / 2 + 0.35, 0.08, 0]} center style={{ pointerEvents: 'none' }}>
        <div className="bg-surface border border-surface-border px-1.5 py-0.5 font-mono text-[10px] text-ivory whitespace-nowrap">
          L {length ? `${Math.round(length * 1000)} mm` : '—'}{wb ? ` · WB ${Math.round(wb * 1000)} mm` : ''}
        </div>
      </Html>
    </group>
  );
}
