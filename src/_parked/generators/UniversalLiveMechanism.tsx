import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { VehicleRecord } from '../types/vehicle';
import { MaterialLibrary } from '../scene/materials/MaterialLibrary';
import { useSimulationStore } from '../stores/simulationStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { calculateCylinderFiringStates } from '../simulation/valvetrainKinematics';

interface UniversalLiveMechanismProps {
  vehicle: VehicleRecord;
  dissectionLevel: number;
  explodeAmount: number;
  isCompareGhost?: boolean;
}

export function UniversalLiveMechanism({
  vehicle,
  dissectionLevel,
  explodeAmount,
  isCompareGhost = false,
}: UniversalLiveMechanismProps) {
  const materials = useMemo(() => MaterialLibrary.getInstance(), []);
  const { telemetry } = useSimulationStore();
  const { ghostOpacity } = useVehicleStore();

  const aluminumMaterial = useMemo(() => materials.createBrushedAluminum(), [materials]);
  const steelMaterial = useMemo(() => materials.createForgedSteel(), [materials]);
  const titaniumMaterial = useMemo(() => materials.createTitanium(), [materials]);
  const carbonMaterial = useMemo(() => materials.createCarbonFiber(), [materials]);
  const chromeMaterial = useMemo(() => materials.createPolishedChrome(), [materials]);

  // In Level 3 (Live Mechanism), outer crankcase becomes see-through so reciprocating components shine
  const blockMaterial = useMemo(() => {
    if (isCompareGhost) {
      return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0x38bdf8),
        transparent: true,
        opacity: 0.25,
        wireframe: true,
      });
    }
    if (dissectionLevel >= 3) {
      return materials.createGhostGlass(0.22);
    }
    return aluminumMaterial;
  }, [isCompareGhost, dissectionLevel, materials, aluminumMaterial]);

  // Kinetic refs
  const crankRef = useRef<THREE.Group>(null);
  const pistonRefs = useRef<(THREE.Mesh | null)[]>([]);
  const rodRefs = useRef<(THREE.Group | null)[]>([]);
  const turboLRef = useRef<THREE.Mesh>(null);
  const turboRRef = useRef<THREE.Mesh>(null);
  const evRotorRef = useRef<THREE.Group>(null);
  const evGearRef = useRef<THREE.Group>(null);

  // Valvetrain Camshaft & Combustion Flares Refs
  const camIntakeLRef = useRef<THREE.Group>(null);
  const camExhaustLRef = useRef<THREE.Group>(null);
  const camIntakeRRef = useRef<THREE.Group>(null);
  const camExhaustRRef = useRef<THREE.Group>(null);
  const firingFlareRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Architecture parameters
  const isEV = !vehicle.engine && !!vehicle.electricDrive;
  const arch = vehicle.engine?.architecture || 'V8';

  const { cylinderCount, bankAngleRad, crankLength, boreM, strokeM } = useMemo(() => {
    let count = 8;
    let bankDeg = 90;
    let length = 0.65;
    let bore = 0.088;
    let stroke = 0.082;

    switch (arch) {
      case 'V16':
        count = 16;
        bankDeg = 90;
        length = 1.05;
        bore = 0.095;
        stroke = 0.088;
        break;
      case 'W16':
        count = 16;
        bankDeg = 90;
        length = 0.75;
        bore = 0.086;
        stroke = 0.086;
        break;
      case 'V12':
        count = 12;
        bankDeg = 60;
        length = 0.88;
        bore = 0.092;
        stroke = 0.075;
        break;
      case 'V10':
        count = 10;
        bankDeg = 68; // Carrera GT 68° V10
        length = 0.72;
        bore = 0.098;
        stroke = 0.076;
        break;
      case 'V8':
        count = 8;
        bankDeg = 90;
        length = 0.62;
        bore = 0.084;
        stroke = 0.088;
        break;
      case 'V6':
        count = 6;
        bankDeg = 120; // Ferrari 120° V6
        length = 0.54;
        bore = 0.088;
        stroke = 0.082;
        break;
      case 'Flat-6':
        count = 6;
        bankDeg = 180;
        length = 0.55;
        bore = 0.102;
        stroke = 0.0815;
        break;
      default:
        count = 8;
        bankDeg = 90;
        length = 0.65;
    }

    return {
      cylinderCount: count,
      bankAngleRad: (bankDeg * Math.PI) / 180,
      crankLength: length,
      boreM: bore,
      strokeM: stroke,
    };
  }, [arch]);

  const crankRadius = strokeM / 2;
  const rodLength = crankRadius * 3.3;

  // Cylinder positions & kinematics setup
  const cylinderLayout = useMemo(() => {
    const list: { bankSign: number; bankAngle: number; zOffset: number; phase: number }[] = [];
    const cylindersPerBank = cylinderCount / 2;
    const spacing = (crankLength * 0.75) / cylindersPerBank;

    for (let i = 0; i < cylindersPerBank; i++) {
      const z = -crankLength * 0.35 + (i + 0.5) * spacing;
      const phase = (i * (4 * Math.PI)) / cylindersPerBank;

      // Left Bank (-bankAngle / 2)
      list.push({
        bankSign: -1,
        bankAngle: -bankAngleRad / 2,
        zOffset: z,
        phase: phase,
      });

      // Right Bank (+bankAngle / 2)
      list.push({
        bankSign: 1,
        bankAngle: bankAngleRad / 2,
        zOffset: z + spacing * 0.15, // Staggered crankpins
        phase: phase + (arch === 'Flat-6' ? Math.PI : Math.PI / 2),
      });
    }

    return list;
  }, [cylinderCount, crankLength, bankAngleRad, arch]);

  // Frame animation for crankshaft, reciprocating pistons, valvetrain, and combustion firing
  useFrame((_, delta) => {
    const rpm = telemetry.engineRPM || 2400;
    const crankSpeed = (rpm * 2 * Math.PI) / 60;
    const camSpeed = crankSpeed * 0.5; // DOHC Camshaft 1:2 speed reduction

    // 1. ICE Crankshaft & Pistons Animation
    if (crankRef.current) {
      crankRef.current.rotation.z += crankSpeed * delta * 0.25;
      const theta = crankRef.current.rotation.z;

      cylinderLayout.forEach((cyl, idx) => {
        const piston = pistonRefs.current[idx];
        const rod = rodRefs.current[idx];
        if (!piston || !rod) return;

        const cylAngle = theta + cyl.phase;

        const sinA = Math.sin(cylAngle);
        const cosA = Math.cos(cylAngle);
        const dist = crankRadius * cosA + Math.sqrt(rodLength * rodLength - crankRadius * crankRadius * sinA * sinA);

        const bankAngle = cyl.bankAngle;
        const posX = Math.sin(bankAngle) * dist;
        const posY = Math.cos(bankAngle) * dist;

        piston.position.set(posX, posY, cyl.zOffset);

        rod.position.set(posX * 0.5, posY * 0.5, cyl.zOffset);
        rod.rotation.z = -bankAngle + Math.asin((crankRadius * sinA) / rodLength);
      });

      // 2. DOHC Camshaft Rotation
      if (camIntakeLRef.current) camIntakeLRef.current.rotation.z += camSpeed * delta * 0.25;
      if (camExhaustLRef.current) camExhaustLRef.current.rotation.z += camSpeed * delta * 0.25;
      if (camIntakeRRef.current) camIntakeRRef.current.rotation.z -= camSpeed * delta * 0.25;
      if (camExhaustRRef.current) camExhaustRRef.current.rotation.z -= camSpeed * delta * 0.25;

      // 3. Dynamic Ignition Combustion Flares (Real Firing Order)
      const currentCrankDeg = (((theta * (180 / Math.PI) * 4) % 720) + 720) % 720;
      const firingEvents = calculateCylinderFiringStates(currentCrankDeg, cylinderCount, arch);

      firingEvents.forEach((ev) => {
        const flare = firingFlareRefs.current[ev.cylinderIndex];
        if (!flare) return;

        if (ev.isFiring && ev.intensity > 0.05) {
          flare.visible = true;
          const s = 0.75 + ev.intensity * 0.85;
          flare.scale.set(s, s, s);
          const mat = flare.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.25 + ev.intensity * 0.75;
        } else {
          flare.visible = false;
        }
      });
    }

    // 4. Turbocharger Spooling Animation
    const boost = telemetry.boostBar || 0.2;
    const turboSpeed = 20 + boost * 120;
    if (turboLRef.current) turboLRef.current.rotation.z += turboSpeed * delta;
    if (turboRRef.current) turboRRef.current.rotation.z += turboSpeed * delta;

    // 5. EV Motor Rotor & Planetary Gear Rotation
    if (isEV) {
      const speedKMH = telemetry.speedKMH || 0;
      const motorSpeed = Math.max(10, (speedKMH / 100) * 80);
      if (evRotorRef.current) evRotorRef.current.rotation.z += motorSpeed * delta;
      if (evGearRef.current) evGearRef.current.rotation.z -= motorSpeed * 0.3 * delta;
    }
  });

  if (isEV) {
    // Electric Drive Unit (Rimac Nevera, Rolls-Royce Spectre)
    return (
      <group name="ElectricDrive_LiveMechanism">
        <mesh material={blockMaterial}>
          <cylinderGeometry args={[0.22, 0.22, 0.45, 24]} />
        </mesh>

        <mesh material={materials.createBrushedCopper()}>
          <cylinderGeometry args={[0.205, 0.205, 0.42, 24, 1, true]} />
        </mesh>

        <group ref={evRotorRef} rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={titaniumMaterial}>
            <cylinderGeometry args={[0.15, 0.15, 0.4, 16]} />
          </mesh>
          {[0, 1, 2, 3].map((pole) => (
            <mesh
              key={pole}
              position={[Math.cos((pole * Math.PI) / 2) * 0.152, Math.sin((pole * Math.PI) / 2) * 0.152, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[0.04, 0.02, 0.38]} />
            </mesh>
          ))}
        </group>

        <group ref={evGearRef} position={[0, 0, 0.28]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={steelMaterial}>
            <cylinderGeometry args={[0.06, 0.06, 0.05, 16]} />
          </mesh>
          {[0, 1, 2].map((p) => {
            const angle = (p * 2 * Math.PI) / 3;
            return (
              <mesh
                key={p}
                position={[Math.cos(angle) * 0.12, Math.sin(angle) * 0.12, 0]}
                material={titaniumMaterial}
              >
                <cylinderGeometry args={[0.045, 0.045, 0.048, 12]} />
              </mesh>
            );
          })}
        </group>

        <mesh position={[0.15, 0.18, 0]} material={materials.createBrushedCopper()}>
          <boxGeometry args={[0.02, 0.06, 0.36]} />
        </mesh>
        <mesh position={[-0.15, 0.18, 0]} material={materials.createBrushedCopper()}>
          <boxGeometry args={[0.02, 0.06, 0.36]} />
        </mesh>
      </group>
    );
  }

  // Internal Combustion Engine (V16, W16, V12, V10, V8, V6, Flat-6)
  const isFlat6 = arch === 'Flat-6';
  const camYOffset = isFlat6 ? 0.04 : 0.22;
  const camXOffset = isFlat6 ? crankLength * 0.42 : 0.18;

  return (
    <group name={`Engine_LiveMechanism_${arch}`}>
      {/* 1. CYLINDER BLOCK CRANKCASE CASING */}
      <mesh material={blockMaterial} castShadow receiveShadow>
        <boxGeometry args={[crankLength * 0.85, 0.42, crankLength]} />
      </mesh>

      {/* 2. CRANKSHAFT WITH COUNTERWEIGHTS */}
      <group ref={crankRef} position={[0, -0.06, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={steelMaterial}>
          <cylinderGeometry args={[0.028, 0.028, crankLength * 0.95, 16]} />
        </mesh>

        {cylinderLayout.map((cyl, idx) => {
          if (idx % 2 !== 0) return null;
          return (
            <mesh
              key={`cw-${idx}`}
              position={[0, crankRadius * 0.6, cyl.zOffset]}
              material={steelMaterial}
            >
              <boxGeometry args={[crankRadius * 1.8, crankRadius * 0.8, 0.025]} />
            </mesh>
          );
        })}
      </group>

      {/* 3. RECIPROCATING PISTONS, CONNECTING RODS & COMBUSTION FLARES */}
      {cylinderLayout.map((cyl, idx) => {
        // Combustion chamber roof coordinates (at TDC)
        const tdcDist = crankRadius + rodLength;
        const roofX = Math.sin(cyl.bankAngle) * (tdcDist + 0.02);
        const roofY = Math.cos(cyl.bankAngle) * (tdcDist + 0.02);

        return (
          <group key={`cyl-${idx}`}>
            {/* Piston Crown & Skirt */}
            <mesh
              ref={(el) => {
                pistonRefs.current[idx] = el;
              }}
              material={titaniumMaterial}
            >
              <cylinderGeometry args={[boreM * 0.46, boreM * 0.46, strokeM * 0.45, 16]} />
            </mesh>

            {/* Connecting Rod */}
            <group
              ref={(el) => {
                rodRefs.current[idx] = el;
              }}
            >
              <mesh material={steelMaterial}>
                <boxGeometry args={[0.016, rodLength * 0.85, 0.018]} />
              </mesh>
            </group>

            {/* Dynamic Combustion Spark Flame Flare (per-cylinder firing order) */}
            <mesh
              ref={(el) => {
                firingFlareRefs.current[idx] = el;
              }}
              position={[roofX, roofY, cyl.zOffset]}
              visible={false}
            >
              <sphereGeometry args={[boreM * 0.35, 16, 16]} />
              <meshBasicMaterial
                color="#f59e0b"
                transparent
                opacity={0.8}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          </group>
        );
      })}

      {/* 4. DOUBLE OVERHEAD CAMSHAFTS (DOHC) & VALVETRAIN */}
      {/* Left Bank Camshafts */}
      <group position={[-camXOffset, camYOffset, 0]}>
        {/* Intake Camshaft with Lobes */}
        <group ref={camIntakeLRef} position={[-0.04, 0.04, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={steelMaterial}>
            <cylinderGeometry args={[0.014, 0.014, crankLength * 0.88, 12]} />
          </mesh>
          {/* Cam Lobes along shaft */}
          {cylinderLayout.filter((c) => c.bankSign === -1).map((c, i) => (
            <mesh key={`cam-in-l-${i}`} position={[0.01, 0, c.zOffset]} material={chromeMaterial}>
              <boxGeometry args={[0.018, 0.026, 0.018]} />
            </mesh>
          ))}
        </group>

        {/* Exhaust Camshaft with Lobes */}
        <group ref={camExhaustLRef} position={[0.04, -0.04, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={steelMaterial}>
            <cylinderGeometry args={[0.014, 0.014, crankLength * 0.88, 12]} />
          </mesh>
          {cylinderLayout.filter((c) => c.bankSign === -1).map((c, i) => (
            <mesh key={`cam-ex-l-${i}`} position={[-0.01, 0, c.zOffset]} material={chromeMaterial}>
              <boxGeometry args={[0.018, 0.026, 0.018]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Right Bank Camshafts */}
      <group position={[camXOffset, camYOffset, 0]}>
        {/* Intake Camshaft with Lobes */}
        <group ref={camIntakeRRef} position={[0.04, 0.04, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={steelMaterial}>
            <cylinderGeometry args={[0.014, 0.014, crankLength * 0.88, 12]} />
          </mesh>
          {cylinderLayout.filter((c) => c.bankSign === 1).map((c, i) => (
            <mesh key={`cam-in-r-${i}`} position={[-0.01, 0, c.zOffset]} material={chromeMaterial}>
              <boxGeometry args={[0.018, 0.026, 0.018]} />
            </mesh>
          ))}
        </group>

        {/* Exhaust Camshaft with Lobes */}
        <group ref={camExhaustRRef} position={[-0.04, -0.04, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={steelMaterial}>
            <cylinderGeometry args={[0.014, 0.014, crankLength * 0.88, 12]} />
          </mesh>
          {cylinderLayout.filter((c) => c.bankSign === 1).map((c, i) => (
            <mesh key={`cam-ex-r-${i}`} position={[0.01, 0, c.zOffset]} material={chromeMaterial}>
              <boxGeometry args={[0.018, 0.026, 0.018]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 5. SPOOLING TWIN TURBOCHARGERS */}
      <group position={[0, 0.12, 0]}>
        {/* Left Turbocharger */}
        <group position={[-crankLength * 0.44, 0.08, crankLength * 0.2]}>
          <mesh material={titaniumMaterial}>
            <torusGeometry args={[0.09, 0.038, 12, 24]} />
          </mesh>
          <mesh ref={turboLRef} material={chromeMaterial}>
            <cylinderGeometry args={[0.065, 0.065, 0.03, 8]} />
          </mesh>
        </group>

        {/* Right Turbocharger */}
        <group position={[crankLength * 0.44, 0.08, crankLength * 0.2]}>
          <mesh material={titaniumMaterial}>
            <torusGeometry args={[0.09, 0.038, 12, 24]} />
          </mesh>
          <mesh ref={turboRRef} material={chromeMaterial}>
            <cylinderGeometry args={[0.065, 0.065, 0.03, 8]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
