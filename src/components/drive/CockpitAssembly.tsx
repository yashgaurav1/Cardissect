'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import { COCKPIT_COLORS, createInstrumentClusterCanvas } from '../../driving/instrumentCluster';

interface CockpitAssemblyProps {
  cfg: DrivingVehicleConfig;
  stateRef: React.MutableRefObject<VehicleDynamicState>;
  unit?: 'kmh' | 'mph';
  baseOdoKM?: number;
}

/**
 * Physical 3D Driver Cockpit + Steering Wheel + Live TFT Instrument Cluster.
 * Anchored in world-aligned car local frame where +Z is forward and +X is driver-left.
 */
export function CockpitAssembly({ cfg, stateRef, unit = 'kmh', baseOdoKM = 142.0 }: CockpitAssemblyProps) {
  const wheelGroupRef = useRef<THREE.Group>(null);
  const cluster = useMemo(() => createInstrumentClusterCanvas(), []);
  const accRef = useRef(0);

  useEffect(() => () => cluster.dispose(), [cluster]);

  useFrame((_, delta) => {
    const s = stateRef.current;
    if (wheelGroupRef.current) {
      // Negative Z rotation turns wheel counter-clockwise (left) for +steerAngleRad
      wheelGroupRef.current.rotation.z = -s.steerAngleRad * 2.8;
    }
    accRef.current += delta;
    if (accRef.current >= 1 / 18) {
      accRef.current = 0;
      const tripKM = s.distanceM / 1000;
      cluster.draw(s, cfg, unit, baseOdoKM + tripKM, tripKM);
    }
  });

  // Driver centerline at X = +0.36 (driver-left), eye at [0.36, 1.09, -0.66 -> +0.66 fwd]; rotation Y=PI aligns local +Z to world +Z
  return (
    <group rotation={[0, Math.PI, 0]}>
      <group position={[0.36, 0, 0.96]}>
      {/* Main Alcantara Dashboard Deck & Binnacle Hood */}
      <mesh position={[-0.18, 0.71, 0.24]} castShadow>
        <boxGeometry args={[1.56, 0.11, 0.48]} />
        <meshStandardMaterial color={COCKPIT_COLORS.dashAlcantara} roughness={0.92} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.995, 0.22]} rotation={[0.10, 0, 0]}>
        <boxGeometry args={[0.39, 0.03, 0.26]} />
        <meshStandardMaterial color={COCKPIT_COLORS.carbonTrim} roughness={0.45} metalness={0.2} />
      </mesh>

      {/* Recessed TFT Instrument Cluster Screen + Physical Bezel (unobstructed above wheel rim) */}
      <mesh position={[0, 0.925, 0.16]} rotation={[-0.08, 0, 0]}>
        <boxGeometry args={[0.35, 0.142, 0.025]} />
        <meshStandardMaterial color={COCKPIT_COLORS.glassBezel} roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.925, 0.146]} rotation={[-0.08, Math.PI, 0]}>
        <planeGeometry args={[0.32, 0.12]} />
        <meshBasicMaterial map={cluster.texture} toneMapped={false} />
      </mesh>

      {/* Center Console & Air Vent Trim */}
      <mesh position={[-0.36, 0.62, 0.12]}>
        <boxGeometry args={[0.24, 0.28, 0.62]} />
        <meshStandardMaterial color={COCKPIT_COLORS.dashTrim} roughness={0.75} metalness={0.1} />
      </mesh>
      <mesh position={[-0.36, 0.80, 0.14]}>
        <boxGeometry args={[0.16, 0.04, 0.04]} />
        <meshStandardMaterial color={COCKPIT_COLORS.aluSpoke} roughness={0.35} metalness={0.75} />
      </mesh>

      {/* Steering Column */}
      <mesh position={[0, 0.71, 0.09]} rotation={[Math.PI / 2 - 0.16, 0, 0]}>
        <cylinderGeometry args={[0.034, 0.042, 0.18, 16]} />
        <meshStandardMaterial color={COCKPIT_COLORS.dashTrim} roughness={0.6} metalness={0.3} />
      </mesh>

      {/* Animated GT3 RS Alcantara Sport Steering Wheel */}
      <group ref={wheelGroupRef} position={[0, 0.72, 0.0]} rotation={[0.16, 0, 0]}>
        <mesh>
          <torusGeometry args={[0.162, 0.017, 14, 48]} />
          <meshStandardMaterial color={COCKPIT_COLORS.wheelRim} roughness={0.88} metalness={0.06} />
        </mesh>
        {/* 12 o'clock motorsport center stripe */}
        <mesh position={[0, 0.162, 0]}>
          <boxGeometry args={[0.018, 0.036, 0.038]} />
          <meshStandardMaterial color={COCKPIT_COLORS.topStripe} roughness={0.45} />
        </mesh>
        {/* Center horn pad */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.052, 0.052, 0.032, 24]} />
          <meshStandardMaterial color={COCKPIT_COLORS.dashAlcantara} roughness={0.8} />
        </mesh>
        {/* 3 Brushed Aluminum Spokes */}
        <mesh position={[-0.092, -0.01, 0]} rotation={[0, 0, 0.12]}>
          <boxGeometry args={[0.115, 0.026, 0.014]} />
          <meshStandardMaterial color={COCKPIT_COLORS.aluSpoke} roughness={0.32} metalness={0.82} />
        </mesh>
        <mesh position={[0.092, -0.01, 0]} rotation={[0, 0, -0.12]}>
          <boxGeometry args={[0.115, 0.026, 0.014]} />
          <meshStandardMaterial color={COCKPIT_COLORS.aluSpoke} roughness={0.32} metalness={0.82} />
        </mesh>
        <mesh position={[0, -0.095, 0]}>
          <boxGeometry args={[0.028, 0.115, 0.014]} />
          <meshStandardMaterial color={COCKPIT_COLORS.aluSpoke} roughness={0.32} metalness={0.82} />
        </mesh>
        {/* Left & Right Shift Paddles */}
        <mesh position={[-0.088, 0.022, 0.022]}>
          <boxGeometry args={[0.022, 0.078, 0.008]} />
          <meshStandardMaterial color={COCKPIT_COLORS.aluSpoke} roughness={0.3} metalness={0.85} />
        </mesh>
        <mesh position={[0.088, 0.022, 0.022]}>
          <boxGeometry args={[0.022, 0.078, 0.008]} />
          <meshStandardMaterial color={COCKPIT_COLORS.aluSpoke} roughness={0.3} metalness={0.85} />
        </mesh>
      </group>
      </group>
    </group>
  );
}
