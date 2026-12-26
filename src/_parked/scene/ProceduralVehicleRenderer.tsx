import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { VehicleRecord } from '../types/vehicle';
import { MaterialLibrary } from './materials/MaterialLibrary';
import { useVehicleStore, DissectionLevel } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { useSimulationStore } from '../stores/simulationStore';
import { Porsche911GT3RS } from './Porsche911GT3RS';
import { UniversalLiveMechanism } from '../generators/UniversalLiveMechanism';
import { EngineAcousticSynthesizer } from '../simulation/EngineAcousticSynthesizer';

interface ProceduralVehicleRendererProps {
  vehicle: VehicleRecord;
  isCompareGhost?: boolean;
}

export function ProceduralVehicleRenderer({
  vehicle,
  isCompareGhost = false,
}: ProceduralVehicleRendererProps) {
  const {
    dissectionLevel,
    explodeAmount,
    ghostOpacity,
    selectedPartId,
    selectPart,
    sectionPlanes,
    isolatedPartId,
    closures,
  } = useVehicleStore();

  const { edgeDisplay, bodyOpacity } = useUIStore();
  const { telemetry } = useSimulationStore();
  const materials = useMemo(() => MaterialLibrary.getInstance(), []);

  // For the benchmark Porsche 911 GT3 RS (when not in ghost comparison), use the dedicated ultra-high-fidelity assembly
  if (vehicle.id === 'porsche-911-gt3-rs-992' && !isCompareGhost) {
    return <Porsche911GT3RS />;
  }

  // Generalized Parametric Synthesizer for Fleet Vehicles
  // Dimensions in meters:
  const lengthM = (vehicle.dimensions.lengthMM.value ?? 4500) / 1000;
  const widthM = (vehicle.dimensions.widthMM.value ?? 1900) / 1000;
  const heightM = (vehicle.dimensions.heightMM.value ?? 1300) / 1000;
  const wheelbaseM = (vehicle.dimensions.wheelbaseMM.value ?? 2700) / 1000;
  const trackFrontM = (vehicle.dimensions.trackFrontMM.value ?? 1600) / 1000;
  const trackRearM = (vehicle.dimensions.trackRearMM.value ?? 1600) / 1000;
  const groundClearanceM = (vehicle.dimensions.groundClearanceMM?.value ?? 100) / 1000;

  // Front and rear axle positions along Z axis (origin at center of wheelbase)
  const frontAxleZ = -wheelbaseM / 2;
  const rearAxleZ = wheelbaseM / 2;

  // Color selection based on vehicle identity
  const carPaintColor = useMemo(() => {
    switch (vehicle.id) {
      case 'porsche-911-gt3-rs-992':
        return 0xdc2626; // Guards Red
      case 'bugatti-chiron-super-sport':
        return 0x0f172a; // Deep French Atlantic Blue / Black Carbon
      case 'rimac-nevera':
        return 0x0284c7; // Electric Riviera Blue
      case 'rolls-royce-phantom-viii':
        return 0x1e293b; // Midnight Sapphire Anthracite
      case 'koenigsegg-jesko':
        return 0xd1d5db; // Satin White Pearl
      case 'ferrari-sf90-stradale':
        return 0xb91c1c; // Rosso Corsa
      case 'lamborghini-revuelto':
        return 0xea580c; // Arancio Apodis Orange
      case 'mclaren-750s':
        return 0xf59e0b; // McLaren Papaya Orange
      case 'pagani-utopia':
        return 0x94a3b8; // Liquid Titanium Silver
      case 'rolls-royce-spectre':
        return 0x0891b2; // Morganite Chartreuse
      case 'bentley-continental-gt-speed':
        return 0x064e3b; // British Racing Green Metallic
      case 'mercedes-maybach-s-680':
        return 0x451a03; // Rubellite Red / Two-Tone
      case 'bugatti-tourbillon':
        return 0x082f49; // Deep Tourbillon Blue
      case 'ferrari-f80':
        return 0xc4151c; // Rosso Supercar F80
      case 'mclaren-w1':
        return 0xff5f00; // Sunburst Papaya Orange
      case 'porsche-918-spyder':
        return 0x94a3b8; // Liquid Metal Silver
      case 'mclaren-f1':
        return 0xd1d5db; // XP Historic Silver / Magnesium
      case 'ferrari-f40':
        return 0xb91c1c; // Rosso Corsa F40
      case 'porsche-carrera-gt':
        return 0x94a3b8; // GT Silver Metallic
      case 'bugatti-veyron-16-4':
        return 0x0369a1; // Two-Tone Atlantic Blue / Obsidian
      case 'ferrari-laferrari':
        return 0xdc2626; // Rosso Corsa F150
      case 'mclaren-p1':
        return 0xf97316; // Volcano Orange Metallic
      case 'aston-martin-valkyrie':
        return 0x059669; // AMR Stirling Green
      case 'lexus-lfa':
        return 0xf8fafc; // Whitest White / Pearl
      case 'mercedes-amg-one':
        return 0xa1a1aa; // Petronas High-Tech Silver
      case 'gordon-murray-t50':
        return 0xe2e8f0; // Magnesium Platinum Silver
      case 'ford-gt-2017':
        return 0x1d4ed8; // Liquid Blue
      case 'chevrolet-corvette-zr1-c8':
        return 0xeab308; // Competition Yellow
      case 'mercedes-benz-300-sl':
        return 0xd4d4d8; // Silberpfeil Silver
      case 'ferrari-288-gto':
        return 0xb91c1c; // Rosso Corsa GTO
      case 'lamborghini-miura-p400sv':
        return 0xf59e0b; // Giallo Miura
      case 'porsche-959':
        return 0xf8fafc; // Grand Prix White
      case 'jaguar-xj220':
        return 0x1e3a2b; // British Racing Green / Spa Silver
      case 'bugatti-eb110-super-sport':
        return 0x2563eb; // Bugatti French Racing Blue
      case 'pagani-zonda-cinque':
        return 0xf1f5f9; // Bianco Benny Pearl with Carbon Stripe
      case 'aston-martin-one-77':
        return 0x64748b; // Villa d'Este Liquid Silver
      case 'ferrari-296-gtb':
        return 0xdc2626; // Rosso Corsa F163
      case 'ferrari-12cilindri':
        return 0x991b1b; // Rosso Imola Deep Red
      case 'mclaren-artura':
        return 0x06b6d4; // Flux Cyan / Green Metallic
      case 'maserati-mc20':
        return 0xf1f5f9; // Bianco Audace Matte White
      case 'ferrari-458-speciale':
        return 0xdc2626; // Rosso Corsa with NART Blu/Bianco Center Stripe
      case 'lamborghini-huracan-sto':
        return 0x0284c7; // Blu Laufey with Arancio California accents
      case 'porsche-911-gt3-rs-4-0-997':
        return 0xf8fafc; // Carrara White with Silver/Red Decals
      case 'mclaren-675lt':
        return 0x475569; // Chicane Grey with Gloss Carbon
      case 'porsche-taycan-turbo-gt':
        return 0x4f46e5; // Purple Sky Metallic / GT Indigo
      case 'pagani-huayra-bc':
        return 0xd1d5db; // Grigio Montecarlo with Exposed Carbon
      case 'aston-martin-vanquish-2025':
        return 0x991b1b; // Hyper Red / Scintilla Silver
      case 'ferrari-purosangue':
        return 0x7f1d1d; // Deep Rubino Micalizzato / Nero
      case 'aston-martin-dbx707':
        return 0x0f766e; // AMR Podium Green Metallic
      case 'lamborghini-urus-performante':
        return 0xeab308; // Giallo Inti Competition Yellow
      case 'bentley-flying-spur-speed':
        return 0x1e3a8a; // Sequin Blue Metallic
      case 'mercedes-amg-sl-63-e-perf':
        return 0x475569; // MANUFAKTUR Monza Grey Magno / High-Tech Silver
      case 'ford-gt40-mk2':
        return 0x1e3a8a; // Shelby American Guardsman Blue
      case 'porsche-917k':
        return 0xb91c1c; // Salzburg Red with White Arrows
      case 'sauber-mercedes-c9':
        return 0x94a3b8; // Silver Arrows Titanium Silver
      case 'mclaren-f1-gtr':
        return 0x1e1b4b; // Kokusai Kaihatsu Midnight Charcoal / Blue
      case 'porsche-911-gt1-strassenversion':
        return 0xf8fafc; // Grand Prix White / Artic Silver
      case 'mercedes-benz-clk-gtr':
        return 0xd4d4d8; // Brilliant Silver Metallic / Silver Arrows
      case 'nissan-r390-gt1':
        return 0x1e3a8a; // Calsonic Sonic Blue Metallic
      case 'toyota-gt-one-ts020':
        return 0xdc2626; // Marlboro / TMG Racing Red & White
      default:
        return 0xdc2626;
    }
  }, [vehicle.id]);

  // Primary Material Selection (Ghost vs Solid vs Wireframe Comparison)
  const bodyMaterial = useMemo(() => {
    if (isCompareGhost) {
      // Comparison Ghost: Blueprint Cyan wireframe / translucent glass
      return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0x38bdf8),
        transparent: true,
        opacity: ghostOpacity ?? 0.35,
        wireframe: true,
        depthWrite: false,
      });
    }
    if (edgeDisplay) {
      // Technical Metrology Wireframe CAD mode
      return new THREE.MeshStandardMaterial({
        color: carPaintColor,
        wireframe: true,
        roughness: 0.4,
        metalness: 0.8,
      });
    }
    if (isolatedPartId) {
      const isBody = isolatedPartId.includes('body') || isolatedPartId.includes('15') || isolatedPartId.includes('wing') || isolatedPartId.includes('65');
      if (!isBody) return materials.createGhostGlass(0.03);
    }
    if (dissectionLevel >= 1 || bodyOpacity < 1.0) {
      const effOpacity = dissectionLevel >= 1 ? ghostOpacity : bodyOpacity;
      return materials.createGhostGlass(effOpacity);
    }
    return materials.createCarPaint(carPaintColor);
  }, [isCompareGhost, edgeDisplay, dissectionLevel, ghostOpacity, bodyOpacity, carPaintColor, materials, isolatedPartId]);

  const carbonMaterial = useMemo(() => materials.createCarbonFiber(), [materials]);
  const aluminumMaterial = useMemo(() => materials.createBrushedAluminum(), [materials]);
  const steelMaterial = useMemo(() => materials.createForgedSteel(), [materials]);
  const tireMaterial = useMemo(() => materials.createTyreRubber(), [materials]);
  const glassMaterial = useMemo(() => materials.createAutomotiveGlass(), [materials]);

  // Explode vector helper
  const getExplodePos = (
    basePos: [number, number, number],
    vector: [number, number, number],
    distM: number
  ): [number, number, number] => {
    if (dissectionLevel < 2 || explodeAmount === 0 || isCompareGhost) return basePos;
    const factor = explodeAmount * distM;
    return [
      basePos[0] + vector[0] * factor,
      basePos[1] + vector[1] * factor,
      basePos[2] + vector[2] * factor,
    ];
  };

  // Wheel animation refs
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  // Front steering lock refs
  const frontSteerRefs = useRef<(THREE.Group | null)[]>([]);
  // Wheel corner elevation refs for ground anchoring
  const fleetCornerRefs = useRef<(THREE.Group | null)[]>([]);
  // Root group reference for physical vehicle chassis motion (pitch under braking, squat under launch)
  const chassisRef = useRef<THREE.Group>(null);
  const smoothedRideHeightY = useRef(0);
  const smoothedSteer = useRef(0);

  useFrame((state, delta) => {
    // Track 3D orbit camera position for fleet spatial acoustic synthesis
    EngineAcousticSynthesizer.getInstance().setSpatialCameraPosition(
      state.camera.position.x,
      state.camera.position.y,
      state.camera.position.z
    );

    const speedMS = (telemetry.speedKMH || 0) / 3.6;
    const wheelRotSpeed = speedMS / 0.35;
    wheelRefs.current.forEach((wheel) => {
      if (wheel) wheel.rotation.x += wheelRotSpeed * delta;
    });

    // Dynamic vs Manual Steering Angle Lock with physical rack damping
    const dynamicSteer = (telemetry.steeringAngleDeg || 0) * (Math.PI / 180);
    const manualSteer = (closures.steeringLock || 0) * (Math.PI / 180);
    const targetSteer = Math.abs(dynamicSteer) > 0.001 ? dynamicSteer : manualSteer;
    smoothedSteer.current = THREE.MathUtils.damp(smoothedSteer.current, targetSteer, 14.0, delta);
    frontSteerRefs.current.forEach((steerGroup) => {
      if (steerGroup) steerGroup.rotation.y = smoothedSteer.current;
    });

    if (chassisRef.current) {
      // Dynamic pitch and roll from longitudinal/lateral simulation
      const pitchRad = ((telemetry.pitchDeg || 0) * Math.PI) / 180;
      const rollRad = (((telemetry.lateralG || 0) * 1.5) * Math.PI) / 180;
      chassisRef.current.rotation.x = -pitchRad;
      chassisRef.current.rotation.z = -rollRad;

      // Kinematic Hydraulic Suspension Ride Height Offset (m) with hydraulic pump damping
      const targetRideHeightY = (closures.rideHeightOffsetMM || 0) / 1000;
      smoothedRideHeightY.current = THREE.MathUtils.damp(smoothedRideHeightY.current, targetRideHeightY, 6.0, delta);
      chassisRef.current.position.y = smoothedRideHeightY.current;

      // Compensate wheel hub vertical positions so tires remain planted on ground plane
      const dy = smoothedRideHeightY.current;
      fleetCornerRefs.current.forEach((cornerGroup, idx) => {
        if (cornerGroup) {
          const isFront = idx < 2;
          const wheelRadius = isFront ? 0.35 : 0.37;
          cornerGroup.position.y = (groundClearanceM + wheelRadius) - dy;
        }
      });
    }
  });

  return (
    <group ref={chassisRef} name={`Vehicle_${vehicle.id}`} position={[0, 0, 0]}>
      {/* 1. AERODYNAMIC MAIN MONOCOQUE & BODY COACHWORK */}
      <group position={getExplodePos([0, heightM / 2 + groundClearanceM, 0], [0, 0.4, 0], 0.3)}>
        {/* Main Body Shell Loft */}
        <mesh castShadow receiveShadow material={bodyMaterial}>
          <boxGeometry args={[widthM * 0.92, heightM * 0.45, lengthM * 0.88]} />
        </mesh>

        {/* Greenhouse / Cabin Roofline */}
        <mesh
          position={[0, heightM * 0.32, -lengthM * 0.04]}
          material={bodyMaterial}
          castShadow
        >
          <boxGeometry args={[widthM * 0.72, heightM * 0.38, lengthM * 0.44]} />
        </mesh>

        {/* Glazing */}
        <mesh
          position={[0, heightM * 0.28, -lengthM * 0.28]}
          rotation={[0.65, 0, 0]}
          material={glassMaterial}
        >
          <planeGeometry args={[widthM * 0.68, heightM * 0.48]} />
        </mesh>
        <mesh
          position={[0, heightM * 0.28, lengthM * 0.2]}
          rotation={[-0.55, 0, 0]}
          material={glassMaterial}
        >
          <planeGeometry args={[widthM * 0.65, heightM * 0.45]} />
        </mesh>

        {/* Vehicle Characteristic Features */}
        {vehicle.id === 'bugatti-chiron-super-sport' && (
          /* Signature Bugatti Horseshoe Grille & C-Line */
          <group>
            <mesh position={[0, -heightM * 0.12, -lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={aluminumMaterial}>
              <cylinderGeometry args={[0.22, 0.22, 0.15, 24]} />
            </mesh>
            <mesh position={[0, -heightM * 0.08, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.08, 0.35]} />
            </mesh>
          </group>
        )}

        {vehicle.id === 'rolls-royce-phantom-viii' && (
          /* Massive Upright Pantheon Grille */
          <mesh position={[0, heightM * 0.05, -lengthM * 0.45]} material={aluminumMaterial}>
            <boxGeometry args={[widthM * 0.45, heightM * 0.55, 0.12]} />
          </mesh>
        )}

        {vehicle.id === 'koenigsegg-jesko' && (
          /* Boomerang Top-Mounted Rear Wing */
          <mesh position={[0, heightM * 0.52, lengthM * 0.38]} material={carbonMaterial}>
            <boxGeometry args={[widthM * 0.95, 0.04, 0.38]} />
          </mesh>
        )}

        {/* Lamborghini Revuelto: Dual Y-aero nostrils and high hexagonal rear exhaust */}
        {vehicle.id === 'lamborghini-revuelto' && (
          <group>
            <mesh position={[-widthM * 0.28, -heightM * 0.12, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.22, 0.08, 0.32]} />
            </mesh>
            <mesh position={[widthM * 0.28, -heightM * 0.12, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.22, 0.08, 0.32]} />
            </mesh>
            <mesh position={[0, heightM * 0.12, lengthM * 0.43]} material={aluminumMaterial}>
              <cylinderGeometry args={[0.08, 0.08, 0.12, 6]} />
            </mesh>
          </group>
        )}

        {/* McLaren 750S: Active Airbrake Rear Wing */}
        {vehicle.id === 'mclaren-750s' && (
          <mesh position={[0, heightM * 0.28, lengthM * 0.42]} material={carbonMaterial}>
            <boxGeometry args={[widthM * 0.85, 0.04, 0.34]} />
          </mesh>
        )}

        {/* Pagani Utopia: Signature Quad Exhaust Cluster */}
        {vehicle.id === 'pagani-utopia' && (
          <mesh position={[0, heightM * 0.14, lengthM * 0.42]} rotation={[Math.PI / 2, 0, 0]} material={materials.createPolishedChrome()}>
            <cylinderGeometry args={[0.09, 0.09, 0.14, 16]} />
          </mesh>
        )}

        {/* Rolls-Royce Spectre: Illuminated Streamlined Pantheon Grille */}
        {vehicle.id === 'rolls-royce-spectre' && (
          <mesh position={[0, heightM * 0.08, -lengthM * 0.46]} material={aluminumMaterial}>
            <boxGeometry args={[widthM * 0.48, heightM * 0.52, 0.14]} />
          </mesh>
        )}

        {/* Bentley Continental GT Speed: Broad Matrix Grille */}
        {vehicle.id === 'bentley-continental-gt-speed' && (
          <mesh position={[0, -heightM * 0.05, -lengthM * 0.45]} material={materials.createPolishedChrome()}>
            <boxGeometry args={[widthM * 0.58, heightM * 0.38, 0.12]} />
          </mesh>
        )}

        {/* Mercedes-Maybach S 680: Pinstripe Waterfall Chrome Grille */}
        {vehicle.id === 'mercedes-maybach-s-680' && (
          <mesh position={[0, heightM * 0.02, -lengthM * 0.46]} material={materials.createPolishedChrome()}>
            <boxGeometry args={[widthM * 0.52, heightM * 0.48, 0.12]} />
          </mesh>
        )}

        {/* Bugatti Tourbillon: Center spine dorsal crease & horseshoe grille */}
        {vehicle.id === 'bugatti-tourbillon' && (
          <group>
            {/* Center Dorsal Spine Fin */}
            <mesh position={[0, heightM * 0.42, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.04, 0.08, lengthM * 0.72]} />
            </mesh>
            {/* Horseshoe Grille */}
            <mesh position={[0, -heightM * 0.12, -lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={aluminumMaterial}>
              <cylinderGeometry args={[0.26, 0.26, 0.14, 24]} />
            </mesh>
            {/* Rear Center Diffuser Flutes */}
            <mesh position={[0, -heightM * 0.1, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.09, 0.38]} />
            </mesh>
          </group>
        )}

        {/* Ferrari F80: S-Duct Aero Bonnet & Active Aero Bridge Wing */}
        {vehicle.id === 'ferrari-f80' && (
          <group>
            {/* S-Duct Bonnet Scoop */}
            <mesh position={[0, heightM * 0.05, -lengthM * 0.28]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.38, 0.06, 0.48]} />
            </mesh>
            {/* Active Aero Rear Bridge Wing */}
            <mesh position={[0, heightM * 0.32, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.94, 0.04, 0.42]} />
            </mesh>
          </group>
        )}

        {/* McLaren W1: High-Mount Anhedral Winglets & Extendable Long Tail */}
        {vehicle.id === 'mclaren-w1' && (
          <group>
            {/* Active Extendable Long Tail Rear Wing */}
            <mesh position={[0, heightM * 0.34, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.92, 0.035, 0.44]} />
            </mesh>
            {/* Front Anhedral Aero Splitter */}
            <mesh position={[0, -heightM * 0.14, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.04, 0.32]} />
            </mesh>
          </group>
        )}

        {/* Porsche 918 Spyder: Top-Pipe Exhaust Outlets & Open Targa Roof Profile */}
        {vehicle.id === 'porsche-918-spyder' && (
          <group>
            {/* Top-Pipe Hot-V Exhaust Outlets on Decklid */}
            <mesh position={[-0.15, heightM * 0.22, lengthM * 0.15]} rotation={[-0.2, 0, 0]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.045, 0.045, 0.08, 16]} />
            </mesh>
            <mesh position={[0.15, heightM * 0.22, lengthM * 0.15]} rotation={[-0.2, 0, 0]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.045, 0.045, 0.08, 16]} />
            </mesh>
            {/* Active Rear Wing in Flush Stowed Position */}
            <mesh position={[0, heightM * 0.22, lengthM * 0.41]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.78, 0.03, 0.32]} />
            </mesh>
          </group>
        )}

        {/* McLaren F1: Center Roof Induction Scoop & Rear Diffuser */}
        {vehicle.id === 'mclaren-f1' && (
          <group>
            {/* Center Roof Air Induction Snorkel Scoop */}
            <mesh position={[0, heightM * 0.44, -lengthM * 0.05]} material={carbonMaterial}>
              <boxGeometry args={[0.08, 0.05, 0.38]} />
            </mesh>
            {/* Rear Airbrake Aerofoil */}
            <mesh position={[0, heightM * 0.22, lengthM * 0.38]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.03, 0.28]} />
            </mesh>
          </group>
        )}

        {/* Ferrari F40: Integrated High-Pedestal Rear Wing & NACA Bonnet Ducts */}
        {vehicle.id === 'ferrari-f40' && (
          <group>
            {/* Massive Integrated High-Pedestal Rear Wing */}
            <mesh position={[0, heightM * 0.48, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.96, 0.04, 0.42]} />
            </mesh>
            {/* Wing Endplates */}
            <mesh position={[-widthM * 0.46, heightM * 0.32, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[0.03, heightM * 0.36, 0.42]} />
            </mesh>
            <mesh position={[widthM * 0.46, heightM * 0.32, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[0.03, heightM * 0.36, 0.42]} />
            </mesh>
            {/* Twin NACA Bonnet Inlets */}
            <mesh position={[-widthM * 0.22, -heightM * 0.02, -lengthM * 0.3]} material={carbonMaterial}>
              <boxGeometry args={[0.08, 0.03, 0.18]} />
            </mesh>
            <mesh position={[widthM * 0.22, -heightM * 0.02, -lengthM * 0.3]} material={carbonMaterial}>
              <boxGeometry args={[0.08, 0.03, 0.18]} />
            </mesh>
          </group>
        )}

        {/* Porsche Carrera GT: Twin Double-Bubble Decklid Fairing Cowls */}
        {vehicle.id === 'porsche-carrera-gt' && (
          <group>
            {/* Left and Right Aerodynamic Fairing Streamliners behind headrests */}
            <mesh position={[-widthM * 0.22, heightM * 0.24, lengthM * 0.08]} material={bodyMaterial}>
              <boxGeometry args={[0.18, 0.08, 0.48]} />
            </mesh>
            <mesh position={[widthM * 0.22, heightM * 0.24, lengthM * 0.08]} material={bodyMaterial}>
              <boxGeometry args={[0.18, 0.08, 0.48]} />
            </mesh>
            {/* Retractable Rear Aerofoil Wing */}
            <mesh position={[0, heightM * 0.24, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.03, 0.32]} />
            </mesh>
          </group>
        )}

        {/* Bugatti Veyron 16.4: Horseshoe Grille & Twin Cylindrical Roof Air Induction Cowls */}
        {vehicle.id === 'bugatti-veyron-16-4' && (
          <group>
            {/* Signature Horseshoe Radiator Grille */}
            <mesh position={[0, -heightM * 0.12, -lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={aluminumMaterial}>
              <cylinderGeometry args={[0.24, 0.24, 0.14, 24]} />
            </mesh>
            {/* Twin Chrome Roof Air Scoops for W16 Induction */}
            <mesh position={[-0.22, heightM * 0.38, 0]} rotation={[0.2, 0, 0]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.065, 0.065, 0.32, 16]} />
            </mesh>
            <mesh position={[0.22, heightM * 0.38, 0]} rotation={[0.2, 0, 0]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.065, 0.065, 0.32, 16]} />
            </mesh>
            {/* Deployable Dual-Stage Airbrake Wing */}
            <mesh position={[0, heightM * 0.26, lengthM * 0.38]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.85, 0.04, 0.34]} />
            </mesh>
          </group>
        )}

        {/* Ferrari LaFerrari: F1 Nose Bridge, Active Diffuser & Deployable Aero Flaps */}
        {vehicle.id === 'ferrari-laferrari' && (
          <group>
            {/* F1-Derived Central Front Nose Cone Divider */}
            <mesh position={[0, -heightM * 0.08, -lengthM * 0.46]} material={carbonMaterial}>
              <boxGeometry args={[0.12, 0.16, 0.36]} />
            </mesh>
            {/* Active Rear Spoiler / Airbrake */}
            <mesh position={[0, heightM * 0.22, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.035, 0.32]} />
            </mesh>
            {/* Twin Deep Side Aerodynamic Air Channels */}
            <mesh position={[-widthM * 0.42, 0, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.08, heightM * 0.28, lengthM * 0.42]} />
            </mesh>
            <mesh position={[widthM * 0.42, 0, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.08, heightM * 0.28, lengthM * 0.42]} />
            </mesh>
          </group>
        )}

        {/* McLaren P1: Roof Snorkel Induction Scoop & Active Hydraulic Aerofoil */}
        {vehicle.id === 'mclaren-p1' && (
          <group>
            {/* Roof Air Snorkel Induction Channel */}
            <mesh position={[0, heightM * 0.42, -lengthM * 0.06]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.12, 0.45]} />
            </mesh>
            {/* Active 300mm Hydraulic Rear Aerofoil */}
            <mesh position={[0, heightM * 0.36, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.94, 0.035, 0.38]} />
            </mesh>
            {/* Wing Hydraulic Struts */}
            <mesh position={[-0.28, heightM * 0.24, lengthM * 0.42]} material={aluminumMaterial}>
              <cylinderGeometry args={[0.015, 0.015, 0.22, 12]} />
            </mesh>
            <mesh position={[0.28, heightM * 0.24, lengthM * 0.42]} material={aluminumMaterial}>
              <cylinderGeometry args={[0.015, 0.015, 0.22, 12]} />
            </mesh>
          </group>
        )}

        {/* Aston Martin Valkyrie: Radical Venturi Ground Effect Tunnels & Teardrop Cockpit */}
        {vehicle.id === 'aston-martin-valkyrie' && (
          <group>
            {/* Twin Monster Full-Length Underfloor Venturi Tunnels (Negative Pressure) */}
            <mesh position={[-widthM * 0.28, -heightM * 0.18, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.34, 0.22, lengthM * 0.92]} />
            </mesh>
            <mesh position={[widthM * 0.28, -heightM * 0.18, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.34, 0.22, lengthM * 0.92]} />
            </mesh>
            {/* Open High-Downforce Contoured Rear Aerofoil */}
            <mesh position={[0, heightM * 0.42, lengthM * 0.46]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.98, 0.025, 0.42]} />
            </mesh>
            {/* Central Shark Fin Stabilizer */}
            <mesh position={[0, heightM * 0.34, lengthM * 0.16]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.24, 0.65]} />
            </mesh>
          </group>
        )}

        {/* Lexus LFA: Triple Inverted Triangular Titanium Exhaust & Hood Air Slit */}
        {vehicle.id === 'lexus-lfa' && (
          <group>
            {/* Signature Triple Inverted-Triangular Exhaust Outlet Cluster */}
            <mesh position={[-0.065, -heightM * 0.08, lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={materials.createBrushedTitanium()}>
              <cylinderGeometry args={[0.038, 0.038, 0.12, 16]} />
            </mesh>
            <mesh position={[0.065, -heightM * 0.08, lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={materials.createBrushedTitanium()}>
              <cylinderGeometry args={[0.038, 0.038, 0.12, 16]} />
            </mesh>
            <mesh position={[0, -heightM * 0.16, lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={materials.createBrushedTitanium()}>
              <cylinderGeometry args={[0.038, 0.038, 0.12, 16]} />
            </mesh>
            {/* Front Bonnet Slit Air Induction Port */}
            <mesh position={[0, heightM * 0.04, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.52, 0.025, 0.08]} />
            </mesh>
            {/* Speed-Activated Retractable Rear Aerofoil */}
            <mesh position={[0, heightM * 0.22, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.03, 0.28]} />
            </mesh>
          </group>
        )}

        {/* Mercedes-AMG ONE: Formula 1 Roof Airbox, Shark Fin, Active Wheel Arch Louvres */}
        {vehicle.id === 'mercedes-amg-one' && (
          <group>
            {/* F1 Roof Airbox Induction Scoop */}
            <mesh position={[0, heightM * 0.44, -lengthM * 0.05]} material={carbonMaterial}>
              <boxGeometry args={[0.22, 0.14, 0.48]} />
            </mesh>
            {/* Full-Length Dorsal Shark Fin */}
            <mesh position={[0, heightM * 0.36, lengthM * 0.18]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.26, 0.72]} />
            </mesh>
            {/* Active Front Fender Louvres (Left and Right) */}
            <mesh position={[-widthM * 0.44, heightM * 0.12, -lengthM * 0.32]} material={carbonMaterial}>
              <boxGeometry args={[0.08, 0.03, 0.26]} />
            </mesh>
            <mesh position={[widthM * 0.44, heightM * 0.12, -lengthM * 0.32]} material={carbonMaterial}>
              <boxGeometry args={[0.08, 0.03, 0.26]} />
            </mesh>
            {/* Two-Stage Active Rear Wing with DRS Flap */}
            <mesh position={[0, heightM * 0.40, lengthM * 0.46]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.94, 0.03, 0.36]} />
            </mesh>
          </group>
        )}

        {/* Gordon Murray T.50: 400mm Rear Downforce Fan & Twin Dynamic Spoilers */}
        {vehicle.id === 'gordon-murray-t50' && (
          <group>
            {/* Signature 400mm Ground-Effect Rear Aerodynamic Fan Shroud */}
            <mesh position={[0, heightM * 0.12, lengthM * 0.47]} rotation={[Math.PI / 2, 0, 0]} material={carbonMaterial}>
              <cylinderGeometry args={[0.20, 0.20, 0.12, 32]} />
            </mesh>
            {/* Internal Impeller Spinner */}
            <mesh position={[0, heightM * 0.12, lengthM * 0.475]} rotation={[Math.PI / 2, 0, 0]} material={materials.createBrushedTitanium()}>
              <cylinderGeometry args={[0.06, 0.06, 0.14, 16]} />
            </mesh>
            {/* Twin Active Dynamic Rear Spoilers (Left and Right) */}
            <mesh position={[-widthM * 0.28, heightM * 0.26, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.32, 0.025, 0.24]} />
            </mesh>
            <mesh position={[widthM * 0.28, heightM * 0.26, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.32, 0.025, 0.24]} />
            </mesh>
            {/* Roof Cold-Air Ram Induction Scoop */}
            <mesh position={[0, heightM * 0.38, -lengthM * 0.06]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.08, 0.34]} />
            </mesh>
          </group>
        )}

        {/* Ford GT: Hollow Aerodynamic Flying Buttresses & Twin Central Cannon Exhausts */}
        {vehicle.id === 'ford-gt-2017' && (
          <group>
            {/* Left Flying Buttress (Roof to Rear Fender) */}
            <mesh position={[-widthM * 0.36, heightM * 0.24, lengthM * 0.20]} rotation={[0.2, -0.1, -0.3]} material={bodyMaterial}>
              <boxGeometry args={[0.08, 0.06, 0.65]} />
            </mesh>
            {/* Right Flying Buttress */}
            <mesh position={[widthM * 0.36, heightM * 0.24, lengthM * 0.20]} rotation={[0.2, 0.1, 0.3]} material={bodyMaterial}>
              <boxGeometry args={[0.08, 0.06, 0.65]} />
            </mesh>
            {/* High-Mounted Twin Cannon Exhaust Outlets */}
            <mesh position={[-0.08, heightM * 0.14, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createBrushedTitanium()}>
              <cylinderGeometry args={[0.05, 0.05, 0.14, 16]} />
            </mesh>
            <mesh position={[0.08, heightM * 0.14, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createBrushedTitanium()}>
              <cylinderGeometry args={[0.05, 0.05, 0.14, 16]} />
            </mesh>
            {/* Active Cambered Aerofoil Rear Wing */}
            <mesh position={[0, heightM * 0.28, lengthM * 0.45]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.035, 0.32]} />
            </mesh>
          </group>
        )}

        {/* Chevrolet Corvette ZR1: Flow-Through Hood Extractor & ZTK High Wing */}
        {vehicle.id === 'chevrolet-corvette-zr1-c8' && (
          <group>
            {/* Large Flow-Through Hood Extractor Duct */}
            <mesh position={[0, heightM * 0.12, -lengthM * 0.28]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.44, 0.05, 0.36]} />
            </mesh>
            {/* Dual Decklid Induction Snorkel Scoops */}
            <mesh position={[-0.24, heightM * 0.32, lengthM * 0.12]} material={carbonMaterial}>
              <boxGeometry args={[0.10, 0.08, 0.28]} />
            </mesh>
            <mesh position={[0.24, heightM * 0.32, lengthM * 0.12]} material={carbonMaterial}>
              <boxGeometry args={[0.10, 0.08, 0.28]} />
            </mesh>
            {/* ZTK High Stanchion Carbon Rear Wing */}
            <mesh position={[0, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.96, 0.035, 0.42]} />
            </mesh>
            {/* Stanchion Pylons */}
            <mesh position={[-0.32, heightM * 0.32, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[0.03, 0.28, 0.18]} />
            </mesh>
            <mesh position={[0.32, heightM * 0.32, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[0.03, 0.28, 0.18]} />
            </mesh>
            {/* Quad Center Stainless Exhaust Outlets */}
            {[-0.105, -0.035, 0.035, 0.105].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.10, lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={materials.createPolishedChrome()}>
                <cylinderGeometry args={[0.032, 0.032, 0.12, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Mercedes-Benz 300 SL Gullwing: Eyebrow Wheel Arches & Radiator Bar */}
        {vehicle.id === 'mercedes-benz-300-sl' && (
          <group>
            {/* Front Left and Right Aerodynamic Eyebrows over Wheel Arches */}
            <mesh position={[-widthM * 0.46, heightM * 0.08, -lengthM * 0.28]} material={bodyMaterial}>
              <boxGeometry args={[0.06, 0.04, 0.45]} />
            </mesh>
            <mesh position={[widthM * 0.46, heightM * 0.08, -lengthM * 0.28]} material={bodyMaterial}>
              <boxGeometry args={[0.06, 0.04, 0.45]} />
            </mesh>
            {/* Rear Left and Right Eyebrows */}
            <mesh position={[-widthM * 0.46, heightM * 0.10, lengthM * 0.26]} material={bodyMaterial}>
              <boxGeometry args={[0.06, 0.04, 0.45]} />
            </mesh>
            <mesh position={[widthM * 0.46, heightM * 0.10, lengthM * 0.26]} material={bodyMaterial}>
              <boxGeometry args={[0.06, 0.04, 0.45]} />
            </mesh>
            {/* Classic Oval Radiator Grille Crossbar */}
            <mesh position={[0, -heightM * 0.08, -lengthM * 0.45]} material={materials.createPolishedChrome()}>
              <boxGeometry args={[widthM * 0.48, 0.02, 0.08]} />
            </mesh>
            {/* Roof Gullwing Hinges */}
            <mesh position={[-0.15, heightM * 0.38, 0]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.02, 0.02, 0.06, 12]} />
            </mesh>
            <mesh position={[0.15, heightM * 0.38, 0]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.02, 0.02, 0.06, 12]} />
            </mesh>
          </group>
        )}

        {/* Ferrari 288 GTO: Triple Fender Cooling Louvres & Ducktail Rear Spoiler */}
        {vehicle.id === 'ferrari-288-gto' && (
          <group>
            {/* Triple Rear Fender Cooling Louvres (Left and Right) */}
            {[-0.08, 0, 0.08].map((zOffset, idx) => (
              <React.Fragment key={idx}>
                <mesh position={[-widthM * 0.47, heightM * 0.16, lengthM * 0.30 + zOffset]} material={carbonMaterial}>
                  <boxGeometry args={[0.04, 0.02, 0.06]} />
                </mesh>
                <mesh position={[widthM * 0.47, heightM * 0.16, lengthM * 0.30 + zOffset]} material={carbonMaterial}>
                  <boxGeometry args={[0.04, 0.02, 0.06]} />
                </mesh>
              </React.Fragment>
            ))}
            {/* Integrated Ducktail Rear Aerofoil Spoiler */}
            <mesh position={[0, heightM * 0.26, lengthM * 0.44]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.045, 0.24]} />
            </mesh>
            {/* Quad Driving Lamps in Front Grille */}
            {[-0.22, -0.10, 0.10, 0.22].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.12, -lengthM * 0.44]} material={glassMaterial}>
                <cylinderGeometry args={[0.04, 0.04, 0.06, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Lamborghini Miura P400SV: Black Engine Bay Louvres & SV Wide Hips */}
        {vehicle.id === 'lamborghini-miura-p400sv' && (
          <group>
            {/* Matte-Black Slatted Engine Louvres over Transverse V12 */}
            {[-0.24, -0.12, 0, 0.12, 0.24].map((zOffset, idx) => (
              <mesh key={idx} position={[0, heightM * 0.28, lengthM * 0.15 + zOffset]} material={carbonMaterial}>
                <boxGeometry args={[widthM * 0.62, 0.015, 0.08]} />
              </mesh>
            ))}
            {/* Pop-Up Headlamp Pods (SV Eyelash-Free) */}
            <mesh position={[-widthM * 0.28, heightM * 0.14, -lengthM * 0.40]} material={bodyMaterial}>
              <cylinderGeometry args={[0.08, 0.08, 0.06, 20]} />
            </mesh>
            <mesh position={[widthM * 0.28, heightM * 0.14, -lengthM * 0.40]} material={bodyMaterial}>
              <cylinderGeometry args={[0.08, 0.08, 0.06, 20]} />
            </mesh>
            {/* Dual Twin Exhaust Outlets */}
            <mesh position={[-0.32, -heightM * 0.12, lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.035, 0.035, 0.12, 16]} />
            </mesh>
            <mesh position={[0.32, -heightM * 0.12, lengthM * 0.45]} rotation={[Math.PI / 2, 0, 0]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.035, 0.035, 0.12, 16]} />
            </mesh>
          </group>
        )}

        {/* Porsche 959: Wrap-Around Integrated Rear Aerofoil Wing & Front Venturi */}
        {vehicle.id === 'porsche-959' && (
          <group>
            {/* Signature Wrap-Around Seamless Integrated Rear Aerofoil */}
            <mesh position={[0, heightM * 0.32, lengthM * 0.44]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.94, 0.04, 0.36]} />
            </mesh>
            {/* Wing Side Supports merging into rear fenders */}
            <mesh position={[-widthM * 0.44, heightM * 0.22, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[0.06, heightM * 0.22, 0.32]} />
            </mesh>
            <mesh position={[widthM * 0.44, heightM * 0.22, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[0.06, heightM * 0.22, 0.32]} />
            </mesh>
            {/* Side Intercooler Air Inlets in front of rear wheels */}
            <mesh position={[-widthM * 0.45, -heightM * 0.04, lengthM * 0.12]} material={carbonMaterial}>
              <boxGeometry args={[0.06, 0.08, 0.22]} />
            </mesh>
            <mesh position={[widthM * 0.45, -heightM * 0.04, lengthM * 0.12]} material={carbonMaterial}>
              <boxGeometry args={[0.06, 0.08, 0.22]} />
            </mesh>
          </group>
        )}

        {/* Jaguar XJ220: Sculpted Longtail Aero & Oval Side Inlets */}
        {vehicle.id === 'jaguar-xj220' && (
          <group>
            {/* Extended Longtail Rear Deck */}
            <mesh position={[0, heightM * 0.16, lengthM * 0.42]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.04, lengthM * 0.22]} />
            </mesh>
            {/* Integrated Rear Aerofoil Lip */}
            <mesh position={[0, heightM * 0.22, lengthM * 0.48]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.03, 0.08]} />
            </mesh>
            {/* Low-Profile Oval Side Radiator Inlets */}
            <mesh position={[-widthM * 0.48, -heightM * 0.02, lengthM * 0.08]} material={carbonMaterial}>
              <boxGeometry args={[0.05, 0.12, 0.36]} />
            </mesh>
            <mesh position={[widthM * 0.48, -heightM * 0.02, lengthM * 0.08]} material={carbonMaterial}>
              <boxGeometry args={[0.05, 0.12, 0.36]} />
            </mesh>
          </group>
        )}

        {/* Bugatti EB110 Super Sport: Micro Horseshoe, 5-Hole B-Pillars & Fixed Carbon Wing */}
        {vehicle.id === 'bugatti-eb110-super-sport' && (
          <group>
            {/* Micro Horseshoe Grille */}
            <mesh position={[0, -heightM * 0.10, -lengthM * 0.48]} material={materials.createPolishedChrome()}>
              <cylinderGeometry args={[0.06, 0.06, 0.05, 16]} />
            </mesh>
            {/* Signature 5 Circular Cooling Holes per B-Pillar Side */}
            {[-0.08, -0.04, 0, 0.04, 0.08].map((yOffset, idx) => (
              <React.Fragment key={idx}>
                <mesh position={[-widthM * 0.42, heightM * 0.12 + yOffset, lengthM * 0.08]} rotation={[0, 0, Math.PI / 2]} material={carbonMaterial}>
                  <cylinderGeometry args={[0.018, 0.018, 0.04, 12]} />
                </mesh>
                <mesh position={[widthM * 0.42, heightM * 0.12 + yOffset, lengthM * 0.08]} rotation={[0, 0, Math.PI / 2]} material={carbonMaterial}>
                  <cylinderGeometry args={[0.018, 0.018, 0.04, 12]} />
                </mesh>
              </React.Fragment>
            ))}
            {/* High-Mounted Fixed Carbon-Fibre Aerofoil Wing */}
            <mesh position={[0, heightM * 0.36, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.025, 0.28]} />
            </mesh>
            {/* Wing Twin Endplates */}
            <mesh position={[-widthM * 0.44, heightM * 0.34, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.14, 0.30]} />
            </mesh>
            <mesh position={[widthM * 0.44, heightM * 0.34, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.14, 0.30]} />
            </mesh>
          </group>
        )}

        {/* Pagani Zonda Cinque: Roof Ram-Air Snorkel, Front Canards & Quad Exhaust */}
        {vehicle.id === 'pagani-zonda-cinque' && (
          <group>
            {/* Overhead Ram-Air Induction Snorkel */}
            <mesh position={[0, heightM * 0.46, -0.08]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.12, 0.42]} />
            </mesh>
            {/* Front Bumper Carbon Dive Planes / Canards */}
            <mesh position={[-widthM * 0.44, -heightM * 0.08, -lengthM * 0.42]} rotation={[0, 0.2, 0.3]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.015, 0.12]} />
            </mesh>
            <mesh position={[widthM * 0.44, -heightM * 0.08, -lengthM * 0.42]} rotation={[0, -0.2, -0.3]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.015, 0.12]} />
            </mesh>
            {/* High-Downforce Rear Wing with Central Stabilizing Spine */}
            <mesh position={[0, heightM * 0.42, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.96, 0.025, 0.32]} />
            </mesh>
            <mesh position={[0, heightM * 0.32, lengthM * 0.38]} material={carbonMaterial}>
              <boxGeometry args={[0.02, heightM * 0.22, 0.38]} />
            </mesh>
            {/* Signature Quad-Barrel Central Inconel Exhaust */}
            <mesh position={[0, heightM * 0.08, lengthM * 0.48]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.055, 0.055, 0.10, 16]} />
            </mesh>
          </group>
        )}

        {/* Aston Martin One-77: Sculpted Front Grille & Door Intake Strakes */}
        {vehicle.id === 'aston-martin-one-77' && (
          <group>
            {/* Characteristic Aston Martin Aluminum Grille */}
            <mesh position={[0, -heightM * 0.08, -lengthM * 0.47]} material={materials.createPolishedChrome()}>
              <boxGeometry args={[widthM * 0.44, 0.14, 0.04]} />
            </mesh>
            {/* Deep Front-Fender Aero Strakes cutting into doors */}
            <mesh position={[-widthM * 0.46, 0, -lengthM * 0.14]} material={carbonMaterial}>
              <boxGeometry args={[0.04, 0.16, 0.48]} />
            </mesh>
            <mesh position={[widthM * 0.46, 0, -lengthM * 0.14]} material={carbonMaterial}>
              <boxGeometry args={[0.04, 0.16, 0.48]} />
            </mesh>
            {/* Integrated Rear Ducktail Aerofoil Curve */}
            <mesh position={[0, heightM * 0.24, lengthM * 0.46]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.04, 0.14]} />
            </mesh>
          </group>
        )}

        {/* Ferrari 296 GTB: Active Kamm Tail Aerofoil, Hot-V B-Pillar Scoops & Central Exhaust */}
        {vehicle.id === 'ferrari-296-gtb' && (
          <group>
            {/* Active Kamm Tail Aerofoil Winglet */}
            <mesh
              position={[
                0,
                heightM * 0.26 + (telemetry.speedKMH > 100 ? 0.04 : 0),
                lengthM * 0.44,
              ]}
              rotation={[telemetry.speedKMH > 100 ? -0.15 : 0, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[widthM * 0.62, 0.03, 0.18]} />
            </mesh>
            {/* B-Pillar Air Scoops feeding 120° Hot-V Turbochargers */}
            <mesh position={[-widthM * 0.46, heightM * 0.08, lengthM * 0.08]} material={carbonMaterial}>
              <boxGeometry args={[0.05, 0.14, 0.32]} />
            </mesh>
            <mesh position={[widthM * 0.46, heightM * 0.08, lengthM * 0.08]} material={carbonMaterial}>
              <boxGeometry args={[0.05, 0.14, 0.32]} />
            </mesh>
            {/* High-Mounted Center Single Exhaust Outlet */}
            <mesh position={[0, heightM * 0.08, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.065, 0.065, 0.12, 20]} />
            </mesh>
          </group>
        )}

        {/* Ferrari 12Cilindri: Front Black Daytona Visor & Active Twin Rear Delta Flaps */}
        {vehicle.id === 'ferrari-12cilindri' && (
          <group>
            {/* Iconic 365 GTB/4 Daytona-Inspired Gloss Black Visor Band */}
            <mesh position={[0, heightM * 0.14, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.08, 0.12]} />
            </mesh>
            {/* Active Left Delta Flap */}
            <mesh
              position={[
                -widthM * 0.35,
                heightM * 0.26,
                lengthM * 0.42,
              ]}
              rotation={[telemetry.speedKMH > 80 ? -0.22 : 0, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[widthM * 0.26, 0.025, 0.22]} />
            </mesh>
            {/* Active Right Delta Flap */}
            <mesh
              position={[
                widthM * 0.35,
                heightM * 0.26,
                lengthM * 0.42,
              ]}
              rotation={[telemetry.speedKMH > 80 ? -0.22 : 0, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[widthM * 0.26, 0.025, 0.22]} />
            </mesh>
            {/* Quad Trapezoidal Inconel Exhaust Outlets */}
            {[-0.32, -0.24, 0.24, 0.32].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.08, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
                <cylinderGeometry args={[0.032, 0.032, 0.10, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* McLaren Artura: Decklid Chimney Heat Extractor & Flying Buttresses */}
        {vehicle.id === 'mclaren-artura' && (
          <group>
            {/* Central Decklid Chimney Expelling 120° Hot-V Heat */}
            <mesh position={[0, heightM * 0.32, lengthM * 0.22]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.06, 0.26]} />
            </mesh>
            {/* Left Flying Buttress */}
            <mesh position={[-widthM * 0.38, heightM * 0.24, lengthM * 0.18]} rotation={[-0.3, 0, -0.1]} material={bodyMaterial}>
              <boxGeometry args={[0.04, 0.05, 0.42]} />
            </mesh>
            {/* Right Flying Buttress */}
            <mesh position={[widthM * 0.38, heightM * 0.24, lengthM * 0.18]} rotation={[-0.3, 0, 0.1]} material={bodyMaterial}>
              <boxGeometry args={[0.04, 0.05, 0.42]} />
            </mesh>
            {/* High-Level Twin Stainless Steel Laser-Cut Exhaust Pipes */}
            <mesh position={[-0.12, heightM * 0.12, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.042, 0.042, 0.10, 16]} />
            </mesh>
            <mesh position={[0.12, heightM * 0.12, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.042, 0.042, 0.10, 16]} />
            </mesh>
          </group>
        )}

        {/* Maserati MC20: Trident Rear Engine Louvres & Butterfly Cutouts */}
        {vehicle.id === 'maserati-mc20' && (
          <group>
            {/* Rear Polycarbonate Screen with Trident Louvres */}
            {[-0.10, 0, 0.10].map((zOffset, idx) => (
              <mesh key={idx} position={[0, heightM * 0.28, lengthM * 0.20 + zOffset]} material={carbonMaterial}>
                <boxGeometry args={[widthM * 0.48, 0.015, 0.06]} />
              </mesh>
            ))}
            {/* High Dual Central Exhaust Outlets */}
            <mesh position={[-0.10, heightM * 0.06, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.045, 0.045, 0.12, 16]} />
            </mesh>
            <mesh position={[0.10, heightM * 0.06, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.045, 0.045, 0.12, 16]} />
            </mesh>
            {/* Front Low-Slung Shark Nose Splitter */}
            <mesh position={[0, -heightM * 0.14, -lengthM * 0.46]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.86, 0.03, 0.16]} />
            </mesh>
          </group>
        )}

        {/* Ferrari 458 Speciale: NART Livery Stripe, Active Front Flaps, Side Sill Fins & Dual Exhaust */}
        {vehicle.id === 'ferrari-458-speciale' && (
          <group>
            {/* Signature NART Livery: White Center Band */}
            <mesh position={[0, heightM * 0.28, 0]} material={materials.createBrushedAluminum()}>
              <boxGeometry args={[widthM * 0.14, heightM * 0.62, lengthM * 0.96]} />
            </mesh>
            {/* Signature NART Livery: Blue Outer Accent Stripes */}
            <mesh position={[-widthM * 0.08, heightM * 0.28, 0]} material={materials.createCarbonFiber()}>
              <boxGeometry args={[0.02, heightM * 0.622, lengthM * 0.96]} />
            </mesh>
            <mesh position={[widthM * 0.08, heightM * 0.28, 0]} material={materials.createCarbonFiber()}>
              <boxGeometry args={[0.02, heightM * 0.622, lengthM * 0.96]} />
            </mesh>
            {/* Active Dynamic Front Aerodynamic Flaps (Opens at high speed >170 km/h) */}
            <mesh
              position={[0, -heightM * 0.10, -lengthM * 0.46]}
              rotation={[telemetry.speedKMH > 170 ? -0.35 : 0, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[widthM * 0.32, 0.02, 0.12]} />
            </mesh>
            {/* Aerodynamic Side Sill Turning Fins in Front of Rear Wheel Arches */}
            <mesh position={[-widthM * 0.48, -heightM * 0.10, lengthM * 0.15]} material={carbonMaterial}>
              <boxGeometry args={[0.03, 0.14, 0.22]} />
            </mesh>
            <mesh position={[widthM * 0.48, -heightM * 0.10, lengthM * 0.15]} material={carbonMaterial}>
              <boxGeometry args={[0.03, 0.14, 0.22]} />
            </mesh>
            {/* Dual Central High-Flow Exhaust Outlets (Speciale Configuration) */}
            <mesh position={[-0.14, -heightM * 0.04, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.045, 0.045, 0.12, 18]} />
            </mesh>
            <mesh position={[0.14, -heightM * 0.04, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.045, 0.045, 0.12, 18]} />
            </mesh>
            {/* Rear Dynamic Diffuser Flaps */}
            <mesh
              position={[0, -heightM * 0.16, lengthM * 0.42]}
              rotation={[telemetry.speedKMH > 170 ? -0.25 : 0, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[widthM * 0.68, 0.025, 0.24]} />
            </mesh>
          </group>
        )}

        {/* Lamborghini Huracán STO: Cofango Louvres, Roof Snorkel, Shark Fin & Swan-Neck Wing */}
        {vehicle.id === 'lamborghini-huracan-sto' && (
          <group>
            {/* One-Piece Cofango Hood Air Ducts and Louvres */}
            <mesh position={[-widthM * 0.22, heightM * 0.14, -lengthM * 0.32]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.02, 0.38]} />
            </mesh>
            <mesh position={[widthM * 0.22, heightM * 0.14, -lengthM * 0.32]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.02, 0.38]} />
            </mesh>
            {/* Roof-Mounted Ram-Air Engine Induction Snorkel */}
            <mesh position={[0, heightM * 0.45, -lengthM * 0.02]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.12, 0.44]} />
            </mesh>
            {/* Central Dorsal Aerodynamic Shark Fin */}
            <mesh position={[0, heightM * 0.38, lengthM * 0.18]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.28, 0.68]} />
            </mesh>
            {/* High-Downforce Swan-Neck Wing (Main Foil) */}
            <mesh position={[0, heightM * 0.48, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.95, 0.035, 0.35]} />
            </mesh>
            {/* Twin Swan-Neck Upright Pylons */}
            <mesh position={[-widthM * 0.24, heightM * 0.36, lengthM * 0.38]} rotation={[-0.2, 0, 0]} material={aluminumMaterial}>
              <boxGeometry args={[0.025, 0.28, 0.06]} />
            </mesh>
            <mesh position={[widthM * 0.24, heightM * 0.36, lengthM * 0.38]} rotation={[-0.2, 0, 0]} material={aluminumMaterial}>
              <boxGeometry args={[0.025, 0.28, 0.06]} />
            </mesh>
            {/* Wing Vertical Endplates */}
            <mesh position={[-widthM * 0.48, heightM * 0.46, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.18, 0.38]} />
            </mesh>
            <mesh position={[widthM * 0.48, heightM * 0.46, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.18, 0.38]} />
            </mesh>
            {/* High-Mounted Dual Round Titanium Exhaust Pipes */}
            <mesh position={[-0.15, heightM * 0.08, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.05, 0.05, 0.12, 18]} />
            </mesh>
            <mesh position={[0.15, heightM * 0.08, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.05, 0.05, 0.12, 18]} />
            </mesh>
          </group>
        )}

        {/* Porsche 911 GT3 RS 4.0 (Type 997.2): Carbon Dive Planes, 4.0 Wing & Central Exhausts */}
        {vehicle.id === 'porsche-911-gt3-rs-4-0-997' && (
          <group>
            {/* Front Bumper Carbon Dive Planes / Canards (Pioneered on 4.0) */}
            <mesh position={[-widthM * 0.46, -heightM * 0.06, -lengthM * 0.42]} rotation={[0.1, 0.25, 0.3]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.015, 0.10]} />
            </mesh>
            <mesh position={[widthM * 0.46, -heightM * 0.06, -lengthM * 0.42]} rotation={[0.1, -0.25, -0.3]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.015, 0.10]} />
            </mesh>
            {/* Front Bonnet Air Outlet Vent */}
            <mesh position={[0, heightM * 0.14, -lengthM * 0.40]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.42, 0.02, 0.08]} />
            </mesh>
            {/* Iconic 4.0 High Carbon-Fibre Rear Wing on Forged Aluminum Uprights */}
            <mesh position={[0, heightM * 0.46, lengthM * 0.40]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.90, 0.035, 0.32]} />
            </mesh>
            {/* Twin Upright Supports */}
            <mesh position={[-widthM * 0.28, heightM * 0.32, lengthM * 0.38]} material={aluminumMaterial}>
              <boxGeometry args={[0.03, 0.26, 0.06]} />
            </mesh>
            <mesh position={[widthM * 0.28, heightM * 0.32, lengthM * 0.38]} material={aluminumMaterial}>
              <boxGeometry args={[0.03, 0.26, 0.06]} />
            </mesh>
            {/* Wing Endplates */}
            <mesh position={[-widthM * 0.46, heightM * 0.45, lengthM * 0.40]} material={carbonMaterial}>
              <boxGeometry args={[0.018, 0.16, 0.34]} />
            </mesh>
            <mesh position={[widthM * 0.46, heightM * 0.45, lengthM * 0.40]} material={carbonMaterial}>
              <boxGeometry args={[0.018, 0.16, 0.34]} />
            </mesh>
            {/* Dual Center Round Titanium Sports Exhausts */}
            <mesh position={[-0.07, -heightM * 0.12, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.045, 0.045, 0.12, 18]} />
            </mesh>
            <mesh position={[0.07, -heightM * 0.12, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.045, 0.045, 0.12, 18]} />
            </mesh>
          </group>
        )}

        {/* McLaren 675LT: Enlarged Active Longtail Airbrake & High Dual Titanium Exhausts */}
        {vehicle.id === 'mclaren-675lt' && (
          <group>
            {/* 50% Enlarged Active Longtail Carbon-Fibre Airbrake (Deploys under braking/speed) */}
            <mesh
              position={[
                0,
                heightM * 0.28 + (telemetry.accelG < -0.3 || telemetry.activeAeroWingDeg > 20 ? 0.12 : 0),
                lengthM * 0.44 - (telemetry.accelG < -0.3 || telemetry.activeAeroWingDeg > 20 ? 0.04 : 0),
              ]}
              rotation={[telemetry.accelG < -0.3 || telemetry.activeAeroWingDeg > 20 ? -0.75 : -0.10, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[widthM * 0.88, 0.035, 0.38]} />
            </mesh>
            {/* Extended Carbon-Fibre Front Splitter with Endplate Dive Planes */}
            <mesh position={[0, -heightM * 0.15, -lengthM * 0.48]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.92, 0.03, 0.22]} />
            </mesh>
            <mesh position={[-widthM * 0.46, -heightM * 0.08, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.03, 0.12, 0.16]} />
            </mesh>
            <mesh position={[widthM * 0.46, -heightM * 0.08, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.03, 0.12, 0.16]} />
            </mesh>
            {/* High-Mounted Dual Round Titanium Exhaust Outlets */}
            <mesh position={[-0.14, heightM * 0.12, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.048, 0.048, 0.12, 18]} />
            </mesh>
            <mesh position={[0.14, heightM * 0.12, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.048, 0.048, 0.12, 18]} />
            </mesh>
            {/* Prominent Rear Carbon Diffuser */}
            <mesh position={[0, -heightM * 0.14, lengthM * 0.46]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.08, 0.20]} />
            </mesh>
          </group>
        )}

        {/* Porsche Taycan Turbo GT: Weissach Fixed Carbon Wing, Aeroblades & Rear Diffuser */}
        {vehicle.id === 'porsche-taycan-turbo-gt' && (
          <group>
            {/* Weissach Package Fixed High-Downforce Carbon Wing */}
            <mesh position={[0, heightM * 0.36, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.03, 0.28]} />
            </mesh>
            {/* Wing Gurney Flap on Trailing Edge */}
            <mesh position={[0, heightM * 0.38, lengthM * 0.46]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.86, 0.02, 0.02]} />
            </mesh>
            {/* Wing Pylon Mounts */}
            <mesh position={[-widthM * 0.26, heightM * 0.26, lengthM * 0.42]} material={aluminumMaterial}>
              <boxGeometry args={[0.025, 0.20, 0.06]} />
            </mesh>
            <mesh position={[widthM * 0.26, heightM * 0.26, lengthM * 0.42]} material={aluminumMaterial}>
              <boxGeometry args={[0.025, 0.20, 0.06]} />
            </mesh>
            {/* Front Bumper Aeroblade Turning Fins */}
            <mesh position={[-widthM * 0.46, -heightM * 0.08, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.04, 0.14, 0.20]} />
            </mesh>
            <mesh position={[widthM * 0.46, -heightM * 0.08, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.04, 0.14, 0.20]} />
            </mesh>
            {/* Aggressive Rear Underbody Diffuser Fins */}
            {[-0.28, -0.10, 0.10, 0.28].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.16, lengthM * 0.46]} material={carbonMaterial}>
                <boxGeometry args={[0.02, 0.08, 0.24]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Pagani Huayra BC: Quad Active Flaps, Roof Snorkel, Wing & Central Quad Exhaust */}
        {vehicle.id === 'pagani-huayra-bc' && (
          <group>
            {/* Active Front Left Bonnet Flap */}
            <mesh
              position={[-widthM * 0.22, heightM * 0.12, -lengthM * 0.32]}
              rotation={[telemetry.speedKMH > 100 || telemetry.steeringAngleDeg < -5 ? -0.25 : 0, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[0.18, 0.02, 0.24]} />
            </mesh>
            {/* Active Front Right Bonnet Flap */}
            <mesh
              position={[widthM * 0.22, heightM * 0.12, -lengthM * 0.32]}
              rotation={[telemetry.speedKMH > 100 || telemetry.steeringAngleDeg > 5 ? -0.25 : 0, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[0.18, 0.02, 0.24]} />
            </mesh>
            {/* Active Rear Left Deck Flap */}
            <mesh
              position={[-widthM * 0.26, heightM * 0.26, lengthM * 0.38]}
              rotation={[telemetry.accelG < -0.3 || telemetry.steeringAngleDeg < -5 ? -0.45 : -0.10, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[0.22, 0.02, 0.26]} />
            </mesh>
            {/* Active Rear Right Deck Flap */}
            <mesh
              position={[widthM * 0.26, heightM * 0.26, lengthM * 0.38]}
              rotation={[telemetry.accelG < -0.3 || telemetry.steeringAngleDeg > 5 ? -0.45 : -0.10, 0, 0]}
              material={carbonMaterial}
            >
              <boxGeometry args={[0.22, 0.02, 0.26]} />
            </mesh>
            {/* Roof Cold-Air Ram-Air Induction Scoop */}
            <mesh position={[0, heightM * 0.42, -lengthM * 0.04]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.10, 0.40]} />
            </mesh>
            {/* Fixed High-Downforce Carbon Rear Aerofoil */}
            <mesh position={[0, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.94, 0.03, 0.34]} />
            </mesh>
            {/* Aerofoil Twin Sculpted Pylons */}
            <mesh position={[-widthM * 0.24, heightM * 0.34, lengthM * 0.40]} material={aluminumMaterial}>
              <boxGeometry args={[0.02, 0.24, 0.08]} />
            </mesh>
            <mesh position={[widthM * 0.24, heightM * 0.34, lengthM * 0.40]} material={aluminumMaterial}>
              <boxGeometry args={[0.02, 0.24, 0.08]} />
            </mesh>
            {/* Signature Central Quad-Barrel Titanium Exhaust Cluster */}
            <mesh position={[0, heightM * 0.14, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.07, 0.07, 0.12, 24]} />
            </mesh>
          </group>
        )}

        {/* Aston Martin Vanquish (2025): Front Grille Vanes, Carbon Bonnet Vents & Shield Kamm Tail */}
        {vehicle.id === 'aston-martin-vanquish-2025' && (
          <group>
            {/* Signature Broad Aston Martin Front Aluminum Grille */}
            <mesh position={[0, -heightM * 0.08, -lengthM * 0.48]} material={materials.createPolishedChrome()}>
              <boxGeometry args={[widthM * 0.58, 0.18, 0.04]} />
            </mesh>
            {/* Carbon-Fibre Bonnet Heat Extraction Louvres */}
            <mesh position={[-0.22, heightM * 0.14, -lengthM * 0.25]} material={carbonMaterial}>
              <boxGeometry args={[0.14, 0.02, 0.38]} />
            </mesh>
            <mesh position={[0.22, heightM * 0.14, -lengthM * 0.25]} material={carbonMaterial}>
              <boxGeometry args={[0.14, 0.02, 0.38]} />
            </mesh>
            {/* Aerodynamic Shield Kamm Tail with Carbon Floating Badge Plate */}
            <mesh position={[0, heightM * 0.22, lengthM * 0.48]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.72, 0.14, 0.05]} />
            </mesh>
            {/* Integrated Rear Spoiler Lip */}
            <mesh position={[0, heightM * 0.28, lengthM * 0.47]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.84, 0.03, 0.10]} />
            </mesh>
            {/* Quad Stainless Steel Active Exhaust Outlets */}
            {[-0.34, -0.26, 0.26, 0.34].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.10, lengthM * 0.47]} rotation={[Math.PI / 2, 0, 0]} material={materials.createBrushedTitanium()}>
                <cylinderGeometry args={[0.038, 0.038, 0.12, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Ferrari Purosangue: Front Aerobridge, Suicide Welcome Doors & High Shooting Brake Roof */}
        {vehicle.id === 'ferrari-purosangue' && (
          <group>
            {/* Front Bonnet Aerobridge Channels */}
            <mesh position={[-widthM * 0.32, heightM * 0.12, -lengthM * 0.30]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.03, 0.42]} />
            </mesh>
            <mesh position={[widthM * 0.32, heightM * 0.12, -lengthM * 0.30]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.03, 0.42]} />
            </mesh>
            {/* Full Carbon-Fibre Roof Panel */}
            <mesh position={[0, heightM * 0.48, 0]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.76, 0.02, lengthM * 0.62]} />
            </mesh>
            {/* Rear Suspended Roof Aerofoil Winglet */}
            <mesh position={[0, heightM * 0.47, lengthM * 0.36]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.03, 0.18]} />
            </mesh>
            {/* Multimatic 48V Active Suspension Reservoir Covers */}
            <mesh position={[-widthM * 0.42, 0, lengthM * 0.20]} material={materials.createBrushedAluminum()}>
              <cylinderGeometry args={[0.035, 0.035, 0.14, 16]} />
            </mesh>
            <mesh position={[widthM * 0.42, 0, lengthM * 0.20]} material={materials.createBrushedAluminum()}>
              <cylinderGeometry args={[0.035, 0.035, 0.14, 16]} />
            </mesh>
            {/* Quad Rear Exhaust Cannon Outlets */}
            {[-0.32, -0.22, 0.22, 0.32].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.12, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
                <cylinderGeometry args={[0.044, 0.044, 0.12, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Aston Martin DBX707: AMR Massive Grille, Carbon Bonnet Louvres, Wing & Diffuser */}
        {vehicle.id === 'aston-martin-dbx707' && (
          <group>
            {/* Enlarged Front 6-Vane Radiator Grille */}
            <mesh position={[0, -heightM * 0.05, -lengthM * 0.48]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.58, heightM * 0.28, 0.08]} />
            </mesh>
            {/* Carbon-Fibre Hood Heat Extraction Louvres */}
            <mesh position={[-widthM * 0.22, heightM * 0.16, -lengthM * 0.28]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.02, 0.36]} />
            </mesh>
            <mesh position={[widthM * 0.22, heightM * 0.16, -lengthM * 0.28]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.02, 0.36]} />
            </mesh>
            {/* Carbon Roof Spoiler with Twin Aerofoil Lip */}
            <mesh position={[0, heightM * 0.49, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.85, 0.03, 0.24]} />
            </mesh>
            {/* Quad Dark Satin Exhaust Outlets */}
            {[-0.34, -0.24, 0.24, 0.34].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.18, lengthM * 0.47]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
                <cylinderGeometry args={[0.046, 0.046, 0.14, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Lamborghini Urus Performante: Carbon Bonnet Extractors, Lowered Stance & Pikes Peak Aerowings */}
        {vehicle.id === 'lamborghini-urus-performante' && (
          <group>
            {/* Carbon-Fibre Vented Bonnet Extraction Slat */}
            <mesh position={[0, heightM * 0.17, -lengthM * 0.26]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.44, 0.025, 0.28]} />
            </mesh>
            {/* Full Carbon-Fibre Lightweight Roof */}
            <mesh position={[0, heightM * 0.48, 0]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.74, 0.02, lengthM * 0.58]} />
            </mesh>
            {/* Carbon-Fibre Aerodynamic Rear Roof Wing with Endplate Fins */}
            <mesh position={[0, heightM * 0.48, lengthM * 0.40]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.03, 0.22]} />
            </mesh>
            <mesh position={[-widthM * 0.43, heightM * 0.51, lengthM * 0.40]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.08, 0.20]} />
            </mesh>
            <mesh position={[widthM * 0.43, heightM * 0.51, lengthM * 0.40]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.08, 0.20]} />
            </mesh>
            {/* Akrapovic Titanium Quad Pipes */}
            {[-0.30, -0.20, 0.20, 0.30].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.16, lengthM * 0.47]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
                <cylinderGeometry args={[0.045, 0.045, 0.13, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Bentley Flying Spur Speed: Matrix Grille, Speed Carbon Blades & Rear Hybrid Battery Housing */}
        {vehicle.id === 'bentley-flying-spur-speed' && (
          <group>
            {/* Dark Tint Speed Matrix Grille */}
            <mesh position={[0, heightM * 0.02, -lengthM * 0.48]} material={materials.createBrushedAluminum()}>
              <boxGeometry args={[widthM * 0.52, heightM * 0.32, 0.06]} />
            </mesh>
            {/* Extended Speed Styling Carbon Side Blades */}
            <mesh position={[-widthM * 0.48, -heightM * 0.16, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.04, 0.04, wheelbaseM * 1.1]} />
            </mesh>
            <mesh position={[widthM * 0.48, -heightM * 0.16, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.04, 0.04, wheelbaseM * 1.1]} />
            </mesh>
            {/* Twin Dark Tint Oval Dual-Exhaust Finishers */}
            <mesh position={[-widthM * 0.32, -heightM * 0.14, lengthM * 0.48]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.05, 0.07, 0.10, 16]} />
            </mesh>
            <mesh position={[widthM * 0.32, -heightM * 0.14, lengthM * 0.48]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.05, 0.07, 0.10, 16]} />
            </mesh>
          </group>
        )}

        {/* Mercedes-AMG SL 63 S E Performance: Underbody Venturi Profile & Rear P3 Hybrid EDU */}
        {vehicle.id === 'mercedes-amg-sl-63-e-perf' && (
          <group>
            {/* Active Underbody Carbon Profile (Venturi Effect) */}
            <mesh position={[0, -heightM * 0.22, -lengthM * 0.22]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.62, 0.03, 0.38]} />
            </mesh>
            {/* 5-Stage Active Rear Boot Spoiler Profile */}
            <mesh position={[0, heightM * 0.26, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.72, 0.03, 0.18]} />
            </mesh>
            {/* Rear P3 Electric Drive Unit (EDU) Inverter Housing */}
            <mesh position={[0, -heightM * 0.06, rearAxleZ]} material={materials.createBrushedAluminum()}>
              <boxGeometry args={[0.34, 0.22, 0.36]} />
            </mesh>
            {/* AMG Trapezoidal Quad Exhaust Pipes */}
            {[-0.32, -0.22, 0.22, 0.32].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.14, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
                <boxGeometry args={[0.08, 0.05, 0.12]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Ford GT40 Mk II: 40-Inch Ultra-Low Roof, Front Clamshell Extractors & Rear Ducktail */}
        {vehicle.id === 'ford-gt40-mk2' && (
          <group>
            {/* Front Bonnet Radiator Air Extraction Chutes */}
            <mesh position={[-0.22, heightM * 0.14, -lengthM * 0.32]} material={carbonMaterial}>
              <boxGeometry args={[0.22, 0.04, 0.36]} />
            </mesh>
            <mesh position={[0.22, heightM * 0.14, -lengthM * 0.32]} material={carbonMaterial}>
              <boxGeometry args={[0.22, 0.04, 0.36]} />
            </mesh>
            {/* Rear Aluminum Ducktail Aerodynamic Spoiler Lip */}
            <mesh position={[0, heightM * 0.32, lengthM * 0.44]} rotation={[-Math.PI / 8, 0, 0]} material={materials.createBrushedAluminum()}>
              <boxGeometry args={[widthM * 0.78, 0.08, 0.03]} />
            </mesh>
            {/* Central Twin 'Bundle of Snakes' Exhaust Cannons */}
            {[-0.08, 0.08].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.04, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
                <cylinderGeometry args={[0.048, 0.048, 0.16, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Porsche 917K: Kurzheck Upswept Tail, Twin Gurney Flaps & Flat-12 Cooling Fan */}
        {vehicle.id === 'porsche-917k' && (
          <group>
            {/* Kurzheck Upswept Rear Decklid */}
            <mesh position={[0, heightM * 0.28, lengthM * 0.36]} rotation={[-Math.PI / 10, 0, 0]} material={bodyMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.04, 0.42]} />
            </mesh>
            {/* Twin Rear Vertical Aerofoil Fins with Gurney Flaps */}
            <mesh position={[-widthM * 0.38, heightM * 0.34, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.12, 0.24]} />
            </mesh>
            <mesh position={[widthM * 0.38, heightM * 0.34, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.12, 0.24]} />
            </mesh>
            {/* Horizontal Flat-12 Fiberglass Engine Cooling Fan */}
            <mesh position={[0, heightM * 0.20, lengthM * 0.08]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
              <cylinderGeometry args={[0.18, 0.18, 0.04, 24]} />
            </mesh>
          </group>
        )}

        {/* Sauber-Mercedes C9: Low-Drag Le Mans High-Speed Aerofoil & Full Venturi Skirts */}
        {vehicle.id === 'sauber-mercedes-c9' && (
          <group>
            {/* High-Speed Low-Drag Rear Wing Assembly */}
            <mesh position={[0, heightM * 0.44, lengthM * 0.42]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.04, 0.28]} />
            </mesh>
            {/* Wing Pylon Mounts */}
            <mesh position={[-widthM * 0.26, heightM * 0.26, lengthM * 0.40]} material={materials.createBrushedAluminum()}>
              <boxGeometry args={[0.02, 0.32, 0.16]} />
            </mesh>
            <mesh position={[widthM * 0.26, heightM * 0.26, lengthM * 0.40]} material={materials.createBrushedAluminum()}>
              <boxGeometry args={[0.02, 0.32, 0.16]} />
            </mesh>
            {/* Underbody Ground Effect Venturi Skirt Runners */}
            <mesh position={[-widthM * 0.48, -heightM * 0.24, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.03, 0.05, lengthM * 0.75]} />
            </mesh>
            <mesh position={[widthM * 0.48, -heightM * 0.24, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.03, 0.05, lengthM * 0.75]} />
            </mesh>
          </group>
        )}

        {/* McLaren F1 GTR: Roof Air Snorkel, Fixed Competition Wing & Front Dive Planes */}
        {vehicle.id === 'mclaren-f1-gtr' && (
          <group>
            {/* Dynamic Roof Air Induction Snorkel */}
            <mesh position={[0, heightM * 0.54, -lengthM * 0.04]} rotation={[Math.PI / 12, 0, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.22, 0.10, 0.34]} />
            </mesh>
            {/* Fixed Competition High-Downforce Carbon Rear Wing */}
            <mesh position={[0, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.86, 0.035, 0.26]} />
            </mesh>
            {/* Carbon Endplates */}
            <mesh position={[-widthM * 0.43, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.16, 0.32]} />
            </mesh>
            <mesh position={[widthM * 0.43, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.16, 0.32]} />
            </mesh>
            {/* Front Bumper Carbon Dive Planes */}
            <mesh position={[-widthM * 0.44, -heightM * 0.12, -lengthM * 0.42]} rotation={[0, 0, -Math.PI / 10]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.02, 0.14]} />
            </mesh>
            <mesh position={[widthM * 0.44, -heightM * 0.12, -lengthM * 0.42]} rotation={[0, 0, Math.PI / 10]} material={carbonMaterial}>
              <boxGeometry args={[0.16, 0.02, 0.14]} />
            </mesh>
          </group>
        )}

        {/* Porsche 911 GT1 Strassenversion: 996 Headlamp Nose, Roof Scoop & Giant GT1 Rear Aerofoil */}
        {vehicle.id === 'porsche-911-gt1-strassenversion' && (
          <group>
            {/* Dynamic Roof Air Induction Scoop */}
            <mesh position={[0, heightM * 0.52, -lengthM * 0.05]} rotation={[Math.PI / 12, 0, 0]} material={bodyMaterial}>
              <boxGeometry args={[0.26, 0.09, 0.32]} />
            </mesh>
            {/* Front Splitter Carbon Canards */}
            <mesh position={[-widthM * 0.42, -heightM * 0.14, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.02, 0.16]} />
            </mesh>
            <mesh position={[widthM * 0.42, -heightM * 0.14, -lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.18, 0.02, 0.16]} />
            </mesh>
            {/* Full-Width Carbon GT1 Competition Rear Wing */}
            <mesh position={[0, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.88, 0.035, 0.28]} />
            </mesh>
            <mesh position={[-widthM * 0.44, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.16, 0.34]} />
            </mesh>
            <mesh position={[widthM * 0.44, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.16, 0.34]} />
            </mesh>
            {/* Dual Twin Centered Stainless Exhausts */}
            {[-0.10, 0.10].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.06, lengthM * 0.47]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
                <cylinderGeometry args={[0.045, 0.045, 0.14, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Mercedes-Benz CLK GTR Strassenversion: Deep Front Air Dam, Roof Scoop & Curved GT1 Wing */}
        {vehicle.id === 'mercedes-benz-clk-gtr' && (
          <group>
            {/* Roof Air Intake Scoop */}
            <mesh position={[0, heightM * 0.52, -lengthM * 0.02]} rotation={[Math.PI / 14, 0, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.24, 0.08, 0.30]} />
            </mesh>
            {/* Deep Front Bumper Air Dam & Carbon Splitter */}
            <mesh position={[0, -heightM * 0.18, -lengthM * 0.46]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.84, 0.03, 0.22]} />
            </mesh>
            {/* High-Downforce Curved Rear Aerofoil */}
            <mesh position={[0, heightM * 0.44, lengthM * 0.43]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.86, 0.035, 0.26]} />
            </mesh>
            <mesh position={[-widthM * 0.43, heightM * 0.44, lengthM * 0.43]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.15, 0.32]} />
            </mesh>
            <mesh position={[widthM * 0.43, heightM * 0.44, lengthM * 0.43]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.15, 0.32]} />
            </mesh>
            {/* Side-Exit Exhaust Heat Shield Guards */}
            <mesh position={[-widthM * 0.48, -heightM * 0.14, lengthM * 0.15]} material={materials.createBrushedAluminum()}>
              <boxGeometry args={[0.03, 0.08, 0.22]} />
            </mesh>
            <mesh position={[widthM * 0.48, -heightM * 0.14, lengthM * 0.15]} material={materials.createBrushedAluminum()}>
              <boxGeometry args={[0.03, 0.08, 0.22]} />
            </mesh>
          </group>
        )}

        {/* Nissan R390 GT1: Ian Callum Longtail Aero, Double Bubble Roof & Integrated Spoiler */}
        {vehicle.id === 'nissan-r390-gt1' && (
          <group>
            {/* Double-Bubble Roofline Highlights */}
            <mesh position={[-0.22, heightM * 0.48, -lengthM * 0.04]} material={bodyMaterial}>
              <boxGeometry args={[0.26, 0.03, 0.42]} />
            </mesh>
            <mesh position={[0.22, heightM * 0.48, -lengthM * 0.04]} material={bodyMaterial}>
              <boxGeometry args={[0.26, 0.03, 0.42]} />
            </mesh>
            {/* Front Bonnet Radiator Exhaust Inlets */}
            <mesh position={[0, heightM * 0.14, -lengthM * 0.30]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.48, 0.02, 0.24]} />
            </mesh>
            {/* Extended Longtail Aerofoil Wing & Diffuser */}
            <mesh position={[0, heightM * 0.40, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.82, 0.03, 0.24]} />
            </mesh>
            {/* Twin Titanium Tailpipes */}
            {[-0.14, 0.14].map((x, idx) => (
              <mesh key={idx} position={[x, -heightM * 0.08, lengthM * 0.46]} rotation={[Math.PI / 2, 0, 0]} material={materials.createTitanium()}>
                <cylinderGeometry args={[0.046, 0.046, 0.12, 16]} />
              </mesh>
            ))}
          </group>
        )}

        {/* Toyota GT-One TS020: Sculpted Hollow Sidepods, Needle Nose & Giant Le Mans Aerofoil */}
        {vehicle.id === 'toyota-gt-one-ts020' && (
          <group>
            {/* Andre de Cortanze Hollow Sidepod Venturi Tunnels */}
            <mesh position={[-widthM * 0.42, -heightM * 0.10, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.08, heightM * 0.26, lengthM * 0.65]} />
            </mesh>
            <mesh position={[widthM * 0.42, -heightM * 0.10, 0]} material={carbonMaterial}>
              <boxGeometry args={[0.08, heightM * 0.26, lengthM * 0.65]} />
            </mesh>
            {/* Needle Nose High-Downforce Front Carbon Splitter */}
            <mesh position={[0, -heightM * 0.18, -lengthM * 0.46]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.86, 0.03, 0.26]} />
            </mesh>
            {/* Giant Full-Width Le Mans Competition Rear Wing */}
            <mesh position={[0, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[widthM * 0.90, 0.035, 0.30]} />
            </mesh>
            <mesh position={[-widthM * 0.45, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.22, 0.38]} />
            </mesh>
            <mesh position={[widthM * 0.45, heightM * 0.46, lengthM * 0.44]} material={carbonMaterial}>
              <boxGeometry args={[0.02, 0.22, 0.38]} />
            </mesh>
          </group>
        )}
      </group>

      {/* 2. CHASSIS / STRUCTURAL CORE */}
      <group position={[0, groundClearanceM + 0.12, 0]}>
        <mesh castShadow receiveShadow material={aluminumMaterial}>
          <boxGeometry args={[widthM * 0.78, 0.14, wheelbaseM * 1.05]} />
        </mesh>

        {/* Electric / Hybrid Underfloor Battery Pack */}
        {vehicle.electricDrive && (
          <mesh position={[0, -0.04, 0]} material={carbonMaterial} castShadow>
            <boxGeometry args={[widthM * 0.72, 0.18, wheelbaseM * 0.85]} />
          </mesh>
        )}
      </group>

      {/* 3. POWERTRAIN UNIT (Engine / Motors) */}
      <group
        position={getExplodePos(
          [0, groundClearanceM + 0.35, vehicle.layout.startsWith('F') ? frontAxleZ - 0.2 : rearAxleZ + 0.1],
          [0, -0.2, vehicle.layout.startsWith('F') ? -0.8 : 0.8],
          0.4
        )}
      >
        <UniversalLiveMechanism
          vehicle={vehicle}
          dissectionLevel={dissectionLevel}
          explodeAmount={explodeAmount}
          isCompareGhost={isCompareGhost}
        />
      </group>

      {/* 4. FOUR WHEEL & BRAKE CORNERS */}
      {[
        { x: -trackFrontM / 2, z: frontAxleZ, isFront: true, isLeft: true },
        { x: trackFrontM / 2, z: frontAxleZ, isFront: true, isLeft: false },
        { x: -trackRearM / 2, z: rearAxleZ, isFront: false, isLeft: true },
        { x: trackRearM / 2, z: rearAxleZ, isFront: false, isLeft: false },
      ].map((corner, idx) => {
        const wheelRadius = corner.isFront ? 0.35 : 0.37;
        const wheelWidth = corner.isFront ? 0.27 : 0.34;
        const explodeDir = corner.x < 0 ? -1 : 1;

        return (
          <group
            key={idx}
            ref={(el) => {
              fleetCornerRefs.current[idx] = el;
            }}
            position={getExplodePos(
              [corner.x, groundClearanceM + wheelRadius, corner.z],
              [explodeDir, 0, 0],
              0.55
            )}
          >
            {/* Steered Corner Group for Front Wheels */}
            <group
              ref={(el) => {
                if (corner.isFront) {
                  frontSteerRefs.current[idx] = el;
                }
              }}
            >
              {/* Brake Rotor */}
              <mesh
                position={[corner.x < 0 ? 0.05 : -0.05, 0, 0]}
                rotation={[0, 0, Math.PI / 2]}
                material={materials.createCarbonCeramicRotor()}
              >
                <cylinderGeometry args={[0.2, 0.2, 0.032, 24]} />
              </mesh>

              {/* Rotating Wheel Group */}
              <group
                ref={(el) => {
                  wheelRefs.current[idx] = el;
                }}
              >
                <mesh rotation={[0, 0, Math.PI / 2]} material={tireMaterial} castShadow>
                  <torusGeometry args={[wheelRadius * 0.82, wheelRadius * 0.22, 16, 32]} />
                </mesh>
                <mesh rotation={[0, 0, Math.PI / 2]} material={aluminumMaterial}>
                  <cylinderGeometry
                    args={[wheelRadius * 0.72, wheelRadius * 0.72, wheelWidth, 24, 1, true]}
                  />
                </mesh>
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}
