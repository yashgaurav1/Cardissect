'use client';

import React from 'react';
import * as THREE from 'three';
import { Html, Line } from '@react-three/drei';
import { useUIStore } from '../stores/uiStore';
import { X, Ruler } from 'lucide-react';

export function MeasurementOverlay() {
  const {
    measureMode,
    caliperPoints,
    setCaliperPoint,
    clearCaliperPoints,
    unitSystem,
    themePalette,
  } = useUIStore();

  if (!measureMode) return null;

  const { p1, p2 } = caliperPoints;

  // Midpoint calculation if both points exist
  let distMM = 0;
  let distIn = '0';
  let dxMM = 0;
  let dyMM = 0;
  let dzMM = 0;
  let midpoint: [number, number, number] = [0, 0, 0];

  if (p1 && p2) {
    const distM = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]);
    distMM = Math.round(distM * 1000);
    distIn = (distMM / 25.4).toFixed(1);
    dxMM = Math.round(Math.abs(p2[0] - p1[0]) * 1000);
    dyMM = Math.round(Math.abs(p2[1] - p1[1]) * 1000);
    dzMM = Math.round(Math.abs(p2[2] - p1[2]) * 1000);
    midpoint = [
      (p1[0] + p2[0]) / 2,
      (p1[1] + p2[1]) / 2 + 0.12,
      (p1[2] + p2[2]) / 2,
    ];
  }

  const laserColor = '#B08D57';

  return (
    <group>
      {/* Invisible broad Raycast Capture Box over the vehicle zone to ensure point clicks register anywhere on or near the chassis */}
      <mesh
        visible={false}
        position={[0, 0.7, 0]}
        scale={[1.6, 1.1, 3.1]}
        onPointerDown={(e) => {
          e.stopPropagation();
          setCaliperPoint([e.point.x, e.point.y, e.point.z]);
        }}
      >
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* Point A Marker */}
      {p1 && (
        <group position={p1}>
          <mesh>
            <sphereGeometry args={[0.025, 16, 16]} />
            <meshBasicMaterial color={laserColor} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.04, 0.05, 32]} />
            <meshBasicMaterial color={laserColor} transparent opacity={0.8} side={THREE.DoubleSide} />
          </mesh>
          {!p2 && (
            <Html position={[0, 0.08, 0]} center distanceFactor={8} zIndexRange={[100, 0]}>
              <div className="bg-surface border border-titanium-bright px-2 py-1 rounded font-mono text-[9px] uppercase tracking-wider text-ivory flex items-center gap-1.5 whitespace-nowrap pointer-events-none select-none">
                <span className="w-1.5 h-1.5 rounded-full bg-titanium-bright animate-ping" />
                <span>Point A Set · Click Point B</span>
              </div>
            </Html>
          )}
        </group>
      )}

      {/* Point B Marker */}
      {p2 && (
        <group position={p2}>
          <mesh>
            <sphereGeometry args={[0.025, 16, 16]} />
            <meshBasicMaterial color={laserColor} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.04, 0.05, 32]} />
            <meshBasicMaterial color={laserColor} transparent opacity={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Laser Dimension Line between P1 and P2 */}
      {p1 && p2 && (
        <>
          <Line
            points={[p1, p2]}
            color={laserColor}
            lineWidth={2.5}
            dashed={false}
          />

          {/* Floating Midpoint Metrology Badge */}
          <Html position={midpoint} center distanceFactor={8} zIndexRange={[110, 0]}>
            <div className="bg-surface border border-titanium-bright px-3 py-2 rounded font-mono text-[10px] text-ivory select-none flex flex-col gap-1 items-center min-w-[160px] pointer-events-auto">
              <div className="flex items-center justify-between w-full border-b border-surface-border pb-1">
                <span className="flex items-center gap-1 text-[8px] uppercase tracking-widest text-titanium-bright">
                  <Ruler size={10} /> Metrology Caliper
                </span>
                <button
                  onClick={clearCaliperPoints}
                  className="text-ivory-muted hover:text-ivory transition-colors"
                  title="Clear Measurement"
                >
                  <X size={11} />
                </button>
              </div>

              <div className="font-semibold text-xs tracking-tight text-ivory pt-0.5">
                {unitSystem === 'metric' ? (
                  <span>{distMM.toLocaleString()} <span className="text-titanium-bright font-normal">mm</span></span>
                ) : (
                  <span>{distIn} <span className="text-titanium-bright font-normal">in</span></span>
                )}
              </div>

              <div className="text-[8px] text-ivory-muted tracking-tight">
                ΔX: {dxMM}mm · ΔY: {dyMM}mm · ΔZ: {dzMM}mm
              </div>
            </div>
          </Html>
        </>
      )}
    </group>
  );
}
