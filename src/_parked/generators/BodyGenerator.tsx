import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MaterialLibrary } from '../scene/materials/MaterialLibrary';
import { useVehicleStore, DissectionLevel, DoorKinematicType } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';
import { detectDoorKinematicType } from '../utils/doorKinematics';
import { EngineAcousticSynthesizer } from '../simulation/EngineAcousticSynthesizer';
import {
  createPorsche911RoofGeometry,
  createPorsche911HoodGeometry,
  createPorsche911FrontFenderGeometry,
  createPorsche911RearHaunchGeometry,
  createPorsche911DoorGeometry,
  createPorsche911DecklidGeometry,
  createPorsche911FrontBumperGeometry,
  createPorsche911RearBumperGeometry,
  createSwanNeckPylonGeometry,
} from './Porsche911LoftedSurfaces';

interface BodyGeneratorProps {
  dissectionLevel: DissectionLevel;
  explodeAmount: number;
  ghostOpacity: number;
  selectedPartId: string | null;
  onSelectPart: (id: string) => void;
}

export function getDoorKinematics(
  d: number,
  isRight: boolean,
  doorType: DoorKinematicType
): { pivot: [number, number, number]; offset: [number, number, number]; rotation: [number, number, number] } {
  const sign = isRight ? 1 : -1;
  return {
    pivot: [sign * 0.84, 0.65, -0.75],
    offset: [0, 0, 0.55],
    rotation: [0, sign * d * 1.05, 0],
  };
}

export function BodyGenerator({
  dissectionLevel,
  explodeAmount,
  ghostOpacity,
  selectedPartId,
  onSelectPart,
}: BodyGeneratorProps) {
  const materials = useMemo(() => MaterialLibrary.getInstance(), []);
  const { telemetry } = useSimulationStore();
  const { closures, vehicleData } = useVehicleStore();

  const doorType = useMemo(
    () => detectDoorKinematicType(vehicleData),
    [vehicleData]
  );

  const hoodGroupRef = useRef<THREE.Group>(null);
  const leftDoorGroupRef = useRef<THREE.Group>(null);
  const rightDoorGroupRef = useRef<THREE.Group>(null);
  const decklidGroupRef = useRef<THREE.Group>(null);
  const wingFlapRef = useRef<THREE.Group>(null);
  const engineServiceBayRef = useRef<THREE.Group>(null);

  const smoothedBonnet = useRef(closures.bonnet || 0);
  const smoothedDoors = useRef(closures.doors || 0);
  const smoothedEngineCover = useRef(closures.engineCover || 0);
  const smoothedWingRad = useRef(0);

  const isGhost = dissectionLevel >= 1;
  const bodyMaterial = useMemo(() => {
    if (isGhost) {
      return materials.createGhostGlass(ghostOpacity);
    }
    // Porsche Guards Red (0xdc2626) with authentic multi-layer clearcoat and orange-peel normal
    return materials.createCarPaint(0xdc2626);
  }, [isGhost, ghostOpacity, materials]);

  const carbonMaterial = useMemo(() => {
    if (isGhost) return materials.createGhostGlass(ghostOpacity * 0.8);
    return materials.createCarbonFiber();
  }, [isGhost, ghostOpacity, materials]);

  const glassMaterial = useMemo(() => {
    return materials.createAutomotiveGlass();
  }, [materials]);

  const headlightMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xffffff),
      transmission: 0.92,
      opacity: 1.0,
      transparent: true,
      roughness: 0.05,
      ior: 1.5,
    });
  }, []);

  const ledLightMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xffffff),
      emissive: new THREE.Color(0xf0f4ff),
      emissiveIntensity: 2.5,
      roughness: 0.2,
    });
  }, []);

  const taillightMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xef4444),
      emissive: new THREE.Color(0xb91c1c),
      emissiveIntensity: 3.0,
      roughness: 0.2,
    });
  }, []);

  // Pre-generate smooth lofted geometries
  const roofGeom = useMemo(() => createPorsche911RoofGeometry(), []);
  const hoodGeom = useMemo(() => createPorsche911HoodGeometry(), []);
  const leftFenderGeom = useMemo(() => createPorsche911FrontFenderGeometry(false), []);
  const rightFenderGeom = useMemo(() => createPorsche911FrontFenderGeometry(true), []);
  const leftHaunchGeom = useMemo(() => createPorsche911RearHaunchGeometry(false), []);
  const rightHaunchGeom = useMemo(() => createPorsche911RearHaunchGeometry(true), []);
  const leftDoorGeom = useMemo(() => createPorsche911DoorGeometry(false), []);
  const rightDoorGeom = useMemo(() => createPorsche911DoorGeometry(true), []);
  const decklidGeom = useMemo(() => createPorsche911DecklidGeometry(), []);
  const frontBumperGeom = useMemo(() => createPorsche911FrontBumperGeometry(), []);
  const rearBumperGeom = useMemo(() => createPorsche911RearBumperGeometry(), []);
  const leftPylonGeom = useMemo(() => createSwanNeckPylonGeometry(false), []);
  const rightPylonGeom = useMemo(() => createSwanNeckPylonGeometry(true), []);

  const getExplodePos = (
    basePos: [number, number, number],
    vector: [number, number, number],
    distM: number
  ): [number, number, number] => {
    if (dissectionLevel < 2 || explodeAmount === 0) return basePos;
    const factor = explodeAmount * distM;
    return [
      basePos[0] + vector[0] * factor,
      basePos[1] + vector[1] * factor,
      basePos[2] + vector[2] * factor,
    ];
  };

  useFrame((state, delta) => {
    EngineAcousticSynthesizer.getInstance().setSpatialCameraPosition(
      state.camera.position.x,
      state.camera.position.y,
      state.camera.position.z
    );

    smoothedBonnet.current = THREE.MathUtils.damp(smoothedBonnet.current, closures.bonnet || 0, 6.0, delta);
    smoothedDoors.current = THREE.MathUtils.damp(smoothedDoors.current, closures.doors || 0, 6.5, delta);
    smoothedEngineCover.current = THREE.MathUtils.damp(smoothedEngineCover.current, closures.engineCover || 0, 6.0, delta);

    const targetWingDeg = (telemetry.activeAeroWingDeg && telemetry.activeAeroWingDeg > 0)
      ? telemetry.activeAeroWingDeg
      : (closures.activeWing ?? 0.35) * 34;
    const targetWingRad = (targetWingDeg * Math.PI) / 180;
    smoothedWingRad.current = THREE.MathUtils.damp(smoothedWingRad.current, targetWingRad, 12.0, delta);

    if (hoodGroupRef.current) {
      hoodGroupRef.current.rotation.x = -smoothedBonnet.current * 0.75;
    }

    const d = smoothedDoors.current;
    if (leftDoorGroupRef.current) {
      const leftTrans = getDoorKinematics(d, false, doorType);
      const lp = getExplodePos(leftTrans.pivot, [-1, 0, 0], 0.45);
      leftDoorGroupRef.current.position.set(lp[0], lp[1], lp[2]);
      leftDoorGroupRef.current.rotation.set(leftTrans.rotation[0], leftTrans.rotation[1], leftTrans.rotation[2]);
    }
    if (rightDoorGroupRef.current) {
      const rightTrans = getDoorKinematics(d, true, doorType);
      const rp = getExplodePos(rightTrans.pivot, [1, 0, 0], 0.45);
      rightDoorGroupRef.current.position.set(rp[0], rp[1], rp[2]);
      rightDoorGroupRef.current.rotation.set(rightTrans.rotation[0], rightTrans.rotation[1], rightTrans.rotation[2]);
    }

    if (decklidGroupRef.current) {
      decklidGroupRef.current.rotation.x = smoothedEngineCover.current * 0.75;
    }

    if (engineServiceBayRef.current) {
      engineServiceBayRef.current.visible = smoothedEngineCover.current > 0.04;
    }

    if (wingFlapRef.current) {
      wingFlapRef.current.rotation.x = -smoothedWingRad.current;
    }
  });

  const initialLeftTrans = getDoorKinematics(closures.doors || 0, false, doorType);
  const initialRightTrans = getDoorKinematics(closures.doors || 0, true, doorType);

  return (
    <group name="ADS_15_Exterior_Coachwork">
      {/* 1. FRONT HOOD with DUAL RADIATOR EXTRACTION NOSTRILS (ADS: 15-10) */}
      <group
        ref={hoodGroupRef}
        position={getExplodePos([0, 0.87, -0.85], [0, 0.7, -0.7], 0.42)}
        rotation={[-closures.bonnet * 0.75, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('15-10-C-carbon-front-hood');
        }}
      >
        <group position={[0, -0.87, 0.85]}>
          {/* Lofted Hood Surface */}
          <mesh castShadow receiveShadow geometry={hoodGeom} material={carbonMaterial} />

          {/* Dual Radiator Air Extraction Nostrils */}
          <group position={[-0.26, 0.72, -1.35]}>
            <mesh rotation={[-0.25, 0, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.02, 0.38]} />
            </mesh>
            {[-0.1, 0, 0.1].map((z, i) => (
              <mesh key={i} position={[0, 0.02, z]} rotation={[0.4, 0, 0]} material={carbonMaterial}>
                <boxGeometry args={[0.17, 0.008, 0.04]} />
              </mesh>
            ))}
          </group>

          <group position={[0.26, 0.72, -1.35]}>
            <mesh rotation={[-0.25, 0, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.02, 0.38]} />
            </mesh>
            {[-0.1, 0, 0.1].map((z, i) => (
              <mesh key={i} position={[0, 0.02, z]} rotation={[0.4, 0, 0]} material={carbonMaterial}>
                <boxGeometry args={[0.17, 0.008, 0.04]} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* 2. CARBON ROOF PANEL with AERODYNAMIC RECESS & FINS (ADS: 10-20) */}
      <group
        position={getExplodePos([0, 0, 0], [0, 1, 0], 0.38)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('10-20-C-carbon-composite-roof');
        }}
      >
        <mesh castShadow receiveShadow geometry={roofGeom} material={carbonMaterial} />

        {/* Longitudinal roof guide fins (vortex generators flanking roof depression) */}
        <mesh position={[-0.18, 1.325, 0.1]} material={carbonMaterial}>
          <boxGeometry args={[0.012, 0.02, 0.75]} />
        </mesh>
        <mesh position={[0.18, 1.325, 0.1]} material={carbonMaterial}>
          <boxGeometry args={[0.012, 0.02, 0.75]} />
        </mesh>
      </group>

      {/* 3. FRONT FENDERS with HEADLIGHT BLISTERS & LOUVRES (ADS: 10-30-FL / FR) */}
      {/* Front Left Fender */}
      <group
        position={getExplodePos([0, 0, 0], [-0.8, 0.2, 0.2], 0.35)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('10-30-FL-carbon-front-fender');
        }}
      >
        <mesh castShadow receiveShadow geometry={leftFenderGeom} material={bodyMaterial} />

        {/* 911 Iconic Round 4-Point Matrix LED Headlight */}
        <group position={[-0.64, 0.72, -1.86]} rotation={[0.35, -0.15, 0]}>
          <mesh material={headlightMaterial}>
            <cylinderGeometry args={[0.11, 0.11, 0.03, 32]} />
          </mesh>
          {/* 4-point daytime running LED daytime signature */}
          {[-0.04, 0.04].map((dx, ix) =>
            [-0.04, 0.04].map((dy, iy) => (
              <mesh key={`${ix}-${iy}`} position={[dx, 0.015, dy]} material={ledLightMaterial}>
                <boxGeometry args={[0.018, 0.01, 0.018]} />
              </mesh>
            ))
          )}
        </group>

        {/* Wheel-Arch Vent Louvres (CFRP Gills) */}
        <group position={[-0.82, 0.81, -1.22]}>
          {[-0.08, -0.03, 0.03, 0.08].map((zOffset, i) => (
            <mesh key={i} position={[0, 0, zOffset]} rotation={[0.35, 0, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.12, 0.008, 0.035]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Front Right Fender */}
      <group
        position={getExplodePos([0, 0, 0], [0.8, 0.2, 0.2], 0.35)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('10-30-FR-carbon-front-fender');
        }}
      >
        <mesh castShadow receiveShadow geometry={rightFenderGeom} material={bodyMaterial} />

        {/* 911 Iconic Round 4-Point Matrix LED Headlight */}
        <group position={[0.64, 0.72, -1.86]} rotation={[0.35, 0.15, 0]}>
          <mesh material={headlightMaterial}>
            <cylinderGeometry args={[0.11, 0.11, 0.03, 32]} />
          </mesh>
          {[-0.04, 0.04].map((dx, ix) =>
            [-0.04, 0.04].map((dy, iy) => (
              <mesh key={`${ix}-${iy}`} position={[dx, 0.015, dy]} material={ledLightMaterial}>
                <boxGeometry args={[0.018, 0.01, 0.018]} />
              </mesh>
            ))
          )}
        </group>

        {/* Wheel-Arch Vent Louvres (CFRP Gills) */}
        <group position={[0.82, 0.81, -1.22]}>
          {[-0.08, -0.03, 0.03, 0.08].map((zOffset, i) => (
            <mesh key={i} position={[0, 0, zOffset]} rotation={[0.35, 0, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.12, 0.008, 0.035]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 4. KINEMATIC DOORS with AERO SIDE MIRRORS (ADS: 10-40-L / R) */}
      {/* Left Door */}
      <group
        ref={leftDoorGroupRef}
        position={getExplodePos(initialLeftTrans.pivot, [-1, 0, 0], 0.45)}
        rotation={initialLeftTrans.rotation}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('10-40-L-carbon-door-shell');
        }}
      >
        <group position={[-initialLeftTrans.pivot[0], -initialLeftTrans.pivot[1], -initialLeftTrans.pivot[2]]}>
          <mesh castShadow receiveShadow geometry={leftDoorGeom} material={bodyMaterial} />

          {/* Aerodynamic Swan-Neck Side Mirror */}
          <group position={[-0.86, 0.92, -0.62]}>
            <mesh rotation={[0, -0.15, 0.2]} material={carbonMaterial}>
              <boxGeometry args={[0.14, 0.065, 0.18]} />
            </mesh>
            <mesh position={[0.06, -0.05, 0]} rotation={[0, 0, -0.5]} material={carbonMaterial}>
              <cylinderGeometry args={[0.01, 0.014, 0.12, 12]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Right Door */}
      <group
        ref={rightDoorGroupRef}
        position={getExplodePos(initialRightTrans.pivot, [1, 0, 0], 0.45)}
        rotation={initialRightTrans.rotation}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('10-40-R-carbon-door-shell');
        }}
      >
        <group position={[-initialRightTrans.pivot[0], -initialRightTrans.pivot[1], -initialRightTrans.pivot[2]]}>
          <mesh castShadow receiveShadow geometry={rightDoorGeom} material={bodyMaterial} />

          {/* Aerodynamic Swan-Neck Side Mirror */}
          <group position={[0.86, 0.92, -0.62]}>
            <mesh rotation={[0, 0.15, -0.2]} material={carbonMaterial}>
              <boxGeometry args={[0.14, 0.065, 0.18]} />
            </mesh>
            <mesh position={[-0.06, -0.05, 0]} rotation={[0, 0, 0.5]} material={carbonMaterial}>
              <cylinderGeometry args={[0.01, 0.014, 0.12, 12]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* 5. REAR HAUNCHES & COKE-BOTTLE WIDEBODY HIP (ADS: 10-30-RL / RR) */}
      <group
        position={getExplodePos([0, 0, 0], [-0.8, 0.1, 0.3], 0.35)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('10-30-FL-carbon-front-fender');
        }}
      >
        <mesh castShadow receiveShadow geometry={leftHaunchGeom} material={bodyMaterial} />
        {/* Haunch Side Combustion Air Scoop */}
        <mesh position={[-0.92, 0.72, 0.72]} rotation={[0, -0.25, 0]} material={carbonMaterial}>
          <boxGeometry args={[0.04, 0.16, 0.22]} />
        </mesh>
      </group>

      <group
        position={getExplodePos([0, 0, 0], [0.8, 0.1, 0.3], 0.35)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('10-30-FR-carbon-front-fender');
        }}
      >
        <mesh castShadow receiveShadow geometry={rightHaunchGeom} material={bodyMaterial} />
        {/* Haunch Side Combustion Air Scoop */}
        <mesh position={[0.92, 0.72, 0.72]} rotation={[0, 0.25, 0]} material={carbonMaterial}>
          <boxGeometry args={[0.04, 0.16, 0.22]} />
        </mesh>
      </group>

      {/* 6. REAR ENGINE DECKLID & DUCKTAIL LIP (ADS: 15-50) */}
      <group
        ref={decklidGroupRef}
        position={getExplodePos([0, 0.95, 1.35], [0, 0.8, 0.2], 0.4)}
        rotation={[closures.engineCover * 0.75, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('15-50-C-engine-decklid');
        }}
      >
        <group position={[0, -0.95, -1.35]}>
          <mesh castShadow receiveShadow geometry={decklidGeom} material={carbonMaterial} />

          {/* Engine Cooling Louvres */}
          {[-0.24, 0.24].map((x, idx) => (
            <group key={idx} position={[x, 0.94, 1.65]}>
              {[-0.12, -0.06, 0, 0.06, 0.12].map((z, i) => (
                <mesh key={i} position={[0, 0, z]} rotation={[0.3, 0, 0]} material={materials.createTitanium()}>
                  <boxGeometry args={[0.22, 0.006, 0.035]} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      </group>

      {/* 7. FRONT BUMPER FASCIA & FRONT SPLITTER (ADS: 15-20) */}
      <group
        position={getExplodePos([0, 0, 0], [0, 0, -1], 0.5)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('15-20-C-front-bumper-aero');
        }}
      >
        <mesh castShadow receiveShadow geometry={frontBumperGeom} material={bodyMaterial} />

        {/* Central Radiator Mouth Mesh */}
        <mesh position={[0, 0.25, -2.22]} material={carbonMaterial}>
          <boxGeometry args={[0.92, 0.18, 0.08]} />
        </mesh>

        {/* Front Splitter with Corner Aerodynamic Guide Blades */}
        <mesh position={[0, 0.12, -2.18]} material={carbonMaterial}>
          <boxGeometry args={[1.82, 0.03, 0.42]} />
        </mesh>
        <mesh position={[-0.92, 0.22, -2.14]} material={carbonMaterial}>
          <boxGeometry args={[0.025, 0.22, 0.28]} />
        </mesh>
        <mesh position={[0.92, 0.22, -2.14]} material={carbonMaterial}>
          <boxGeometry args={[0.025, 0.22, 0.28]} />
        </mesh>
      </group>

      {/* 8. REAR BUMPER, TAILLIGHT STRIP & DIFFUSER (ADS: 15-30) */}
      <group
        position={getExplodePos([0, 0, 0], [0, -0.3, 0.9], 0.48)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('15-30-C-rear-diffuser-tunnel');
        }}
      >
        <mesh castShadow receiveShadow geometry={rearBumperGeom} material={bodyMaterial} />

        {/* Seamless Full-Width 992 LED Taillight Strip */}
        <mesh position={[0, 0.84, 2.22]} material={taillightMaterial}>
          <boxGeometry args={[1.52, 0.022, 0.04]} />
        </mesh>

        {/* Central Twin Titanium Exhaust Tips */}
        <mesh position={[-0.065, 0.38, 2.30]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
          <cylinderGeometry args={[0.045, 0.045, 0.14, 24, 1, true]} />
        </mesh>
        <mesh position={[0.065, 0.38, 2.30]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
          <cylinderGeometry args={[0.045, 0.045, 0.14, 24, 1, true]} />
        </mesh>

        {/* Rear Underbody Venturi Diffuser & Vertical Strakes */}
        <mesh position={[0, 0.24, 2.20]} material={carbonMaterial}>
          <boxGeometry args={[1.55, 0.12, 0.35]} />
        </mesh>
        {[-0.52, -0.22, 0.22, 0.52].map((x, i) => (
          <mesh key={i} position={[x, 0.18, 2.22]} material={carbonMaterial}>
            <boxGeometry args={[0.015, 0.14, 0.32]} />
          </mesh>
        ))}
      </group>

      {/* 9. LIGHTWEIGHT GLAZING (Windshield & Windows) (ADS: 15-40) */}
      <group
        position={getExplodePos([0, 0, 0], [0, 0.6, 0], 0.3)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('15-40-C-lightweight-glazing');
        }}
      >
        {/* Raked Curved Windscreen */}
        <mesh position={[0, 1.08, -0.55]} rotation={[0.62, 0, 0]} material={glassMaterial}>
          <planeGeometry args={[1.22, 0.72]} />
        </mesh>
        {/* Fastback Rear Window */}
        <mesh position={[0, 1.10, 0.90]} rotation={[-0.56, 0, 0]} material={glassMaterial}>
          <planeGeometry args={[1.12, 0.88]} />
        </mesh>
        {/* Left Side Window */}
        <mesh position={[-0.64, 1.12, 0.0]} rotation={[0, Math.PI / 2, 0]} material={glassMaterial}>
          <planeGeometry args={[1.22, 0.34]} />
        </mesh>
        {/* Right Side Window */}
        <mesh position={[0.64, 1.12, 0.0]} rotation={[0, -Math.PI / 2, 0]} material={glassMaterial}>
          <planeGeometry args={[1.22, 0.34]} />
        </mesh>
      </group>

      {/* 10. SWAN-NECK DUAL-ELEMENT ACTIVE REAR WING (ADS: 65-10) */}
      <group
        position={getExplodePos([0, 0, 0], [0, 0.5, 0.6], 0.52)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart('65-10-C-active-rear-wing');
        }}
      >
        {/* Left & Right Carbon Swan-Neck Pylons */}
        <mesh geometry={leftPylonGeom} material={carbonMaterial} castShadow />
        <mesh geometry={rightPylonGeom} material={carbonMaterial} castShadow />

        {/* Main Stationary Wing Blade (Lower Element) */}
        <mesh position={[0, 1.40, 2.05]} rotation={[0.08, 0, 0]} material={carbonMaterial} castShadow>
          <boxGeometry args={[1.72, 0.035, 0.32]} />
        </mesh>

        {/* Active Articulated Upper Flap Element (DRS 0° to 34° airbrake) */}
        <group ref={wingFlapRef} position={[0, 1.44, 2.18]}>
          <mesh position={[0, 0, 0.08]} material={carbonMaterial} castShadow>
            <boxGeometry args={[1.68, 0.024, 0.18]} />
          </mesh>
        </group>

        {/* Aerodynamic Endplates */}
        <mesh position={[-0.87, 1.41, 2.12]} rotation={[0, 0, 0.04]} material={carbonMaterial} castShadow>
          <boxGeometry args={[0.018, 0.34, 0.52]} />
        </mesh>
        <mesh position={[0.87, 1.41, 2.12]} rotation={[0, 0, -0.04]} material={carbonMaterial} castShadow>
          <boxGeometry args={[0.018, 0.34, 0.52]} />
        </mesh>
      </group>
    </group>
  );
}
