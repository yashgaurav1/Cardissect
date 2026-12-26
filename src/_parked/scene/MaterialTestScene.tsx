'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MaterialLibrary } from './materials/MaterialLibrary';
import { useVehicleStore } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';

export function MaterialTestScene() {
  const { themePalette } = useUIStore();
  const { explodeAmount, ghostOpacity, dissectionLevel } = useVehicleStore();
  const rotatingRef = useRef<THREE.Group>(null);

  const matLib = useMemo(() => MaterialLibrary.getInstance(), []);

  // Materials
  const paintColor = themePalette === 'direction_a' ? 0xe0241b : 0x0c6fc4;
  const carPaintMat = useMemo(() => matLib.createCarPaint(paintColor), [matLib, paintColor]);
  const glassMat = useMemo(() => matLib.createAutomotiveGlass(), [matLib]);
  const carbonMat = useMemo(() => matLib.createCarbonFiber(), [matLib]);
  const aluminumMat = useMemo(() => matLib.createBrushedAluminum(), [matLib]);
  const steelMat = useMemo(() => matLib.createForgedSteel(), [matLib]);
  const titaniumMat = useMemo(() => matLib.createTitanium(), [matLib]);
  const ccmRotorMat = useMemo(() => matLib.createCarbonCeramicRotor(), [matLib]);
  const tyreMat = useMemo(() => matLib.createTyreRubber(), [matLib]);
  const ghostMat = useMemo(() => matLib.createGhostGlass(ghostOpacity), [matLib, ghostOpacity]);

  // Subtle studio turntable rotation for inspection
  useFrame((_, delta) => {
    if (rotatingRef.current) {
      rotatingRef.current.rotation.y += delta * 0.12;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* 1. Central Aerodynamic Design Study Vehicle Silhouette */}
      <group position={[0, 0.45, 0]}>
        {/* Main Body Loft / Shell */}
        <mesh
          castShadow
          receiveShadow
          material={dissectionLevel === 1 ? ghostMat : carPaintMat}
        >
          <capsuleGeometry args={[0.55, 2.4, 32, 64]} />
          {/* Flatten and scale into sports car proportions */}
          <group scale={[1.4, 0.55, 1.8]} />
        </mesh>

        {/* Cabin Glass Canopy */}
        <mesh
          position={[0, 0.38, -0.1]}
          scale={[1.1, 0.45, 1.2]}
          material={glassMat}
          castShadow
        >
          <sphereGeometry args={[0.45, 32, 32]} />
        </mesh>

        {/* Swan-Neck Carbon Fiber Rear Wing Blade */}
        <group position={[0, 0.65 + explodeAmount * 0.4, 1.35 + explodeAmount * 0.2]}>
          <mesh castShadow material={carbonMat}>
            <boxGeometry args={[1.7, 0.04, 0.28]} />
          </mesh>
          {/* Pylons */}
          <mesh position={[-0.45, -0.2, 0]} material={carbonMat}>
            <cylinderGeometry args={[0.02, 0.02, 0.4, 16]} />
          </mesh>
          <mesh position={[0.45, -0.2, 0]} material={carbonMat}>
            <cylinderGeometry args={[0.02, 0.02, 0.4, 16]} />
          </mesh>
        </group>

        {/* Front Splitter Carbon Fiber */}
        <mesh
          position={[0, -0.22, -1.6 - explodeAmount * 0.3]}
          material={carbonMat}
          castShadow
        >
          <boxGeometry args={[1.6, 0.03, 0.35]} />
        </mesh>

        {/* Powertrain / Boxer Crankcase (Dropping along Level 2 assembly vector) */}
        <mesh
          position={[0, -0.05 - explodeAmount * 0.5, 0.8 + explodeAmount * 0.4]}
          material={steelMat}
          castShadow
        >
          <boxGeometry args={[0.65, 0.4, 0.7]} />
        </mesh>

        {/* Titanium Exhaust Outlets */}
        <group position={[0, -0.1, 1.6 + explodeAmount * 0.3]}>
          <mesh position={[-0.08, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={titaniumMat}>
            <cylinderGeometry args={[0.04, 0.04, 0.15, 32]} />
          </mesh>
          <mesh position={[0.08, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={titaniumMat}>
            <cylinderGeometry args={[0.04, 0.04, 0.15, 32]} />
          </mesh>
        </group>

        {/* 4 Suspension Corners & Wheels (Translating Outward along axle centerline) */}
        {/* Front-Left Wheel */}
        <group position={[-0.85 - explodeAmount * 0.4, -0.15, -1.1]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={tyreMat} castShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.26, 32]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={aluminumMat}>
            <cylinderGeometry args={[0.26, 0.26, 0.27, 24]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={ccmRotorMat}>
            <cylinderGeometry args={[0.19, 0.19, 0.03, 32]} />
          </mesh>
        </group>

        {/* Front-Right Wheel */}
        <group position={[0.85 + explodeAmount * 0.4, -0.15, -1.1]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={tyreMat} castShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.26, 32]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={aluminumMat}>
            <cylinderGeometry args={[0.26, 0.26, 0.27, 24]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={ccmRotorMat}>
            <cylinderGeometry args={[0.19, 0.19, 0.03, 32]} />
          </mesh>
        </group>

        {/* Rear-Left Wheel */}
        <group position={[-0.88 - explodeAmount * 0.4, -0.15, 1.1]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={tyreMat} castShadow>
            <cylinderGeometry args={[0.36, 0.36, 0.32, 32]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={aluminumMat}>
            <cylinderGeometry args={[0.28, 0.28, 0.33, 24]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={ccmRotorMat}>
            <cylinderGeometry args={[0.18, 0.18, 0.03, 32]} />
          </mesh>
        </group>

        {/* Rear-Right Wheel */}
        <group position={[0.88 + explodeAmount * 0.4, -0.15, 1.1]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={tyreMat} castShadow>
            <cylinderGeometry args={[0.36, 0.36, 0.32, 32]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={aluminumMat}>
            <cylinderGeometry args={[0.28, 0.28, 0.33, 24]} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={ccmRotorMat}>
            <cylinderGeometry args={[0.18, 0.18, 0.03, 32]} />
          </mesh>
        </group>
      </group>

      {/* 2. Calibration Carousel: 8 Material Calibration Spheres */}
      <group position={[0, 0.25, -2.6]} ref={rotatingRef}>
        {[
          { name: 'Metallic Car Paint', mat: carPaintMat, angle: 0 },
          { name: 'Automotive Glass', mat: glassMat, angle: (Math.PI / 4) * 1 },
          { name: 'Carbon Composite', mat: carbonMat, angle: (Math.PI / 4) * 2 },
          { name: 'Brushed Aluminum', mat: aluminumMat, angle: (Math.PI / 4) * 3 },
          { name: 'Forged Nitrided Steel', mat: steelMat, angle: (Math.PI / 4) * 4 },
          { name: 'Aerospace Titanium', mat: titaniumMat, angle: (Math.PI / 4) * 5 },
          { name: 'Carbon-Ceramic Matrix', mat: ccmRotorMat, angle: (Math.PI / 4) * 6 },
          { name: 'Semi-Slick Tyre Rubber', mat: tyreMat, angle: (Math.PI / 4) * 7 },
        ].map((item, idx) => {
          const radius = 1.35;
          const x = Math.sin(item.angle) * radius;
          const z = Math.cos(item.angle) * radius;
          return (
            <group key={idx} position={[x, 0, z]}>
              <mesh castShadow receiveShadow material={item.mat}>
                <sphereGeometry args={[0.12, 32, 32]} />
              </mesh>
              {/* Stand Collar */}
              <mesh position={[0, -0.15, 0]} material={aluminumMat}>
                <cylinderGeometry args={[0.04, 0.06, 0.12, 16]} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}
