'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';
import {
  calculateTorqueFlowAnimation,
  calculateCoolantCircuitFlow,
  calculateBrakeThermalColorAndGlow,
  calculateActiveAeroWakeDeflection,
} from '../simulation/metrologyOverlaysDynamics';
import { calculateBrakeHydraulicClamping } from '../simulation/brakeHydraulicsDynamics';

// 1. High-Density Aerodynamic CFD Streamline Particle System
function AirflowParticles() {
  const count = 640;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { telemetry } = useSimulationStore();
  const { closures } = useVehicleStore();

  // Create stream particle paths based on automotive CFD profiles
  const particles = useMemo(() => {
    const data = [];
    for (let i = 0; i < count; i++) {
      // 4 Aerodynamic Zones: 0: Roof & Greenhouse, 1: Flanks & Sidepods, 2: Underbody Venturi, 3: Rear Wake Eddy
      const zoneType = i % 4;
      let laneX = (Math.random() - 0.5) * 1.8;
      let baseY = 0.2 + Math.random() * 0.9;
      let baseSpeed = 0.08 + Math.random() * 0.06;

      if (zoneType === 1) {
        // Flank: outer X
        laneX = (Math.random() > 0.5 ? 1 : -1) * (0.85 + Math.random() * 0.45);
        baseY = 0.15 + Math.random() * 0.45;
        baseSpeed = 0.09 + Math.random() * 0.05;
      } else if (zoneType === 2) {
        // Underbody Venturi: low Y, tight X
        laneX = (Math.random() - 0.5) * 1.4;
        baseY = 0.04 + Math.random() * 0.12;
        baseSpeed = 0.12 + Math.random() * 0.08; // High speed ground-effect
      } else if (zoneType === 3) {
        // Rear wake: Z concentrated at rear
        laneX = (Math.random() - 0.5) * 1.6;
        baseY = 0.3 + Math.random() * 0.7;
        baseSpeed = 0.05 + Math.random() * 0.04;
      }

      const initialZ = -3.5 + Math.random() * 7.0;
      data.push({
        x: laneX,
        y: baseY,
        z: initialZ,
        speed: baseSpeed,
        baseY,
        zoneType,
        eddyPhase: Math.random() * Math.PI * 2,
      });
    }
    return data;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const speedKMH = telemetry?.speedKMH || 80;
    const speedMultiplier = Math.max(0.25, speedKMH / 90);
    const time = state.clock.getElapsedTime();

    const wingAngleDeg = Math.round((closures?.activeWing ?? 0.35) * 34);
    const aeroWake = calculateActiveAeroWakeDeflection(wingAngleDeg, speedKMH, (telemetry?.pitchDeg || 0));

    particles.forEach((p, i) => {
      // Flow from front (-Z) to rear (+Z)
      p.z += p.speed * speedMultiplier * (delta * 60);
      if (p.z > 3.6) {
        p.z = -3.5;
        if (p.zoneType === 1) {
          p.x = (Math.random() > 0.5 ? 1 : -1) * (0.85 + Math.random() * 0.45);
        } else {
          p.x = (Math.random() - 0.5) * 1.8;
        }
      }

      // Contour Y over vehicle roofline and aerodynamic surfaces
      let profileY = p.baseY;
      let localSpeedFactor = 1.0;
      let isHighDragRegion = false;

      // Active Aero Wing Modulation (Airbrake vs DRS vs Cruise)
      const isAirbrakeActive = wingAngleDeg >= 28;
      const isDoorsOpen = (closures?.doors || 0) > 0.1;
      const isBonnetOpen = (closures?.bonnet || 0) > 0.1;
      const rideHeightOffsetM = (closures?.rideHeightOffsetMM || 0) / 1000;

      if (p.zoneType === 0) {
        // Greenhouse roofline profile
        if (p.z > -2.2 && p.z < -0.9) {
          // Front splitter & bonnet ramp
          profileY += 0.28 * (p.z + 2.2);
          if (isBonnetOpen) {
            profileY += (closures.bonnet || 0) * 0.35;
            isHighDragRegion = true;
          }
          localSpeedFactor = 1.1;
        } else if (p.z >= -0.9 && p.z <= 0.7) {
          // Windshield & roof boundary layer compression
          profileY += 0.58 + 0.18 * Math.cos(p.z * 1.4);
          localSpeedFactor = 1.35;
        } else if (p.z > 0.7 && p.z < 2.2) {
          // Rear decklid downwash & active rear wing stagnation
          if (isAirbrakeActive && p.z > 1.2) {
            // Airbrake upward flow detachment & recirculating stagnation
            profileY += 0.58 + (aeroWake.effectiveDeflectionDeg / 34) * 0.42 * (p.z - 1.2);
            p.x += 0.05 * Math.sin(time * 12 + p.eddyPhase);
            localSpeedFactor = 0.65;
            isHighDragRegion = true;
          } else {
            profileY += 0.58 - 0.32 * (p.z - 0.7);
            localSpeedFactor = 1.15;
          }
        }
      } else if (p.zoneType === 1) {
        // Side flank waist curvature
        if (p.z > -1.2 && p.z < 1.2) {
          if (isDoorsOpen && p.z > -0.6 && p.z < 0.6) {
            p.x += Math.sign(p.x) * (closures.doors || 0) * 0.32;
            profileY += 0.05 * Math.sin(time * 8 + p.eddyPhase);
            isHighDragRegion = true;
            localSpeedFactor = 0.75;
          } else {
            localSpeedFactor = 1.2;
          }
        }
      } else if (p.zoneType === 2) {
        // Ground effect Venturi underfloor suction: speed acceleration beneath floor
        profileY += rideHeightOffsetM;
        if (p.z > -1.5 && p.z < 1.0) {
          profileY = 0.05 + rideHeightOffsetM + 0.03 * Math.sin(p.z * 2);
          localSpeedFactor = aeroWake.venturiThroatSpeedRatio;
        } else if (p.z >= 1.0) {
          // Diffuser expansion ramp upward
          profileY = 0.05 + rideHeightOffsetM + 0.28 * (p.z - 1.0);
        }
      } else if (p.zoneType === 3 && p.z > 1.8) {
        // Turbulent wake vortex shedding behind rear wing/diffuser
        const wakeAgitation = isAirbrakeActive ? 0.18 : 0.08 * aeroWake.wakeTurbulenceFactor;
        profileY += wakeAgitation * Math.sin(time * 10 + p.eddyPhase);
        p.x += (wakeAgitation * 0.7) * Math.cos(time * 8 + p.eddyPhase);
        localSpeedFactor = isAirbrakeActive ? 0.5 : 0.8;
      }

      dummy.position.set(p.x, profileY, p.z);
      const streakLength = Math.min(0.65, 0.12 * localSpeedFactor * (1 + speedKMH / 120));
      dummy.scale.set(0.012, 0.012, streakLength);
      dummy.updateMatrix();
      meshRef.current?.setMatrixAt(i, dummy.matrix);

      // Color mapping: Cyan (free stream) -> Amber (accelerated) -> Crimson (high-drag) -> Violet (wake)
      if (isHighDragRegion || (isAirbrakeActive && p.z > 1.3)) {
        tempColor.set('#f43f5e'); // High-drag aerodynamic stagnation crimson
      } else if (p.zoneType === 3 && p.z > 1.8) {
        tempColor.set('#a855f7'); // Low-pressure wake violet
      } else if (localSpeedFactor > 1.25) {
        tempColor.set('#fbbf24'); // Accelerated flow amber
      } else if (p.zoneType === 2) {
        tempColor.set('#06b6d4'); // Venturi tunnel cyan
      } else {
        tempColor.set('#38bdf8'); // Free stream electric cyan
      }
      meshRef.current?.setColorAt(i, tempColor);
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial
        transparent
        opacity={0.75}
        blending={THREE.AdditiveBlending}
      />
    </instancedMesh>
  );
}

// 2. Kinetic Torque Vector Delivery Flow Path Overlay
function TorquePathOverlay() {
  const { vehicleData } = useVehicleStore();
  const { telemetry, timelineT } = useSimulationStore();
  const v = vehicleData;

  const isMidOrRear = v?.layout?.includes('Mid') || v?.layout?.includes('Rear');
  const engineZ = isMidOrRear ? 0.7 : -1.2;
  const transZ = isMidOrRear ? 1.4 : -0.2;

  const crankPos: [number, number, number] = [0, 0.45, engineZ];
  const transPos: [number, number, number] = [0, 0.42, transZ];
  const rearDiffPos: [number, number, number] = [0, 0.38, 1.45];
  const frontDiffPos: [number, number, number] = [0, 0.35, -1.35];

  const flWheel: [number, number, number] = [-0.85, 0.35, -1.35];
  const frWheel: [number, number, number] = [0.85, 0.35, -1.35];
  const rlWheel: [number, number, number] = [-0.88, 0.36, 1.45];
  const rrWheel: [number, number, number] = [0.88, 0.36, 1.45];

  const hasAWD = !!v?.layout?.includes('AWD');

  const torqueMetrics = useMemo(() => {
    return calculateTorqueFlowAnimation(
      telemetry?.engineRPM || 6000,
      telemetry?.speedKMH || 120,
      3,
      hasAWD,
      timelineT
    );
  }, [telemetry?.engineRPM, telemetry?.speedKMH, hasAWD, timelineT]);

  // Animated moving pulse positions along rear half-shafts
  const pulseLeftRear: [number, number, number] = [
    rearDiffPos[0] + (rlWheel[0] - rearDiffPos[0]) * torqueMetrics.pulsePhase,
    rearDiffPos[1] + (rlWheel[1] - rearDiffPos[1]) * torqueMetrics.pulsePhase,
    rearDiffPos[2] + (rlWheel[2] - rearDiffPos[2]) * torqueMetrics.pulsePhase,
  ];

  const pulseRightRear: [number, number, number] = [
    rearDiffPos[0] + (rrWheel[0] - rearDiffPos[0]) * torqueMetrics.pulsePhase,
    rearDiffPos[1] + (rrWheel[1] - rearDiffPos[1]) * torqueMetrics.pulsePhase,
    rearDiffPos[2] + (rrWheel[2] - rearDiffPos[2]) * torqueMetrics.pulsePhase,
  ];

  return (
    <group>
      {/* Crankshaft to Transmission */}
      <Line points={[crankPos, transPos]} color={torqueMetrics.activeLineColor} lineWidth={4} />

      {/* Rear Half-shafts */}
      <Line points={[rearDiffPos, rlWheel]} color={torqueMetrics.activeLineColor} lineWidth={3.5} />
      <Line points={[rearDiffPos, rrWheel]} color={torqueMetrics.activeLineColor} lineWidth={3.5} />

      {/* Center Prop-Shaft & Front Axle (if AWD) */}
      {hasAWD && (
        <>
          <Line points={[transPos, frontDiffPos]} color="#f59e0b" lineWidth={3} dashed={true} dashScale={10} />
          <Line points={[frontDiffPos, flWheel]} color="#f59e0b" lineWidth={2.5} />
          <Line points={[frontDiffPos, frWheel]} color="#f59e0b" lineWidth={2.5} />
        </>
      )}

      {/* Moving kinetic torque energy pulses */}
      <mesh position={pulseLeftRear}>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.9} />
      </mesh>
      <mesh position={pulseRightRear}>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.9} />
      </mesh>

      {/* Hub Torque Concentric Glow Spheres */}
      {[flWheel, frWheel, rlWheel, rrWheel].map((pos, idx) => {
        const isRear = idx >= 2;
        const scale = isRear ? torqueMetrics.hubPulseScale : (hasAWD ? torqueMetrics.hubPulseScale * 0.75 : 0.6);
        return (
          <group key={idx} position={pos}>
            <mesh scale={[scale, scale, scale]}>
              <sphereGeometry args={[0.045, 16, 16]} />
              <meshBasicMaterial color="#fbbf24" transparent opacity={0.85} />
            </mesh>
            <mesh scale={[scale * 1.5, scale * 1.5, scale * 1.5]}>
              <sphereGeometry args={[0.045, 16, 16]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.3} wireframe />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// 3. Coolant & Thermal Management Loop Circuit Overlay
function CoolantCircuitOverlay() {
  const { telemetry, timelineT } = useSimulationStore();
  const radiatorLeft: [number, number, number] = [-0.65, 0.32, -2.1];
  const radiatorRight: [number, number, number] = [0.65, 0.32, -2.1];
  const radiatorCenter: [number, number, number] = [0, 0.35, -2.15];
  const engineBlock: [number, number, number] = [0, 0.45, 0.6];
  const expansionTank: [number, number, number] = [-0.45, 0.65, 0.4];

  const coolantMetrics = useMemo(() => {
    return calculateCoolantCircuitFlow(
      telemetry?.engineRPM || 6000,
      telemetry?.coolantTempC || 92,
      22.0,
      telemetry?.speedKMH || 150,
      timelineT
    );
  }, [telemetry?.engineRPM, telemetry?.coolantTempC, telemetry?.speedKMH, timelineT]);

  // Moving fluid pulses along coolant lines
  const feedPulsePos: [number, number, number] = [
    0,
    0.22,
    -1.5 + coolantMetrics.pulsePhase * 2.0,
  ];

  return (
    <group>
      {/* Feed line from front radiator to engine block */}
      <Line
        points={[radiatorCenter, [0, 0.22, -0.8], [0, 0.22, 0.2], engineBlock]}
        color={coolantMetrics.feedLineColor}
        lineWidth={3.5}
      />
      {/* Return line from engine block to radiator */}
      <Line
        points={[engineBlock, [0.35, 0.38, 0.2], [0.35, 0.38, -1.2], radiatorRight]}
        color={coolantMetrics.returnLineColor}
        lineWidth={3.0}
      />
      {/* Radiator cross link */}
      <Line points={[radiatorLeft, radiatorRight]} color="#06b6d4" lineWidth={3} />
      {/* Expansion Tank Line */}
      <Line points={[expansionTank, engineBlock]} color="#38bdf8" lineWidth={2} />

      {/* Moving fluid pulse packet */}
      <mesh position={feedPulsePos}>
        <sphereGeometry args={[0.03, 12, 12]} />
        <meshBasicMaterial color="#a5f3fc" transparent opacity={0.9} />
      </mesh>

      {/* Radiator Heat Exchanger Nodes with pulse dissipation */}
      {[radiatorLeft, radiatorRight, radiatorCenter].map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <boxGeometry args={[0.2, 0.15, 0.08]} />
          <meshBasicMaterial color="#06b6d4" transparent opacity={0.75} />
        </mesh>
      ))}
    </group>
  );
}

// 4. Thermal False-Color High Temperature Map Overlay
function ThermalMapOverlay() {
  const { telemetry } = useSimulationStore();
  const rotorTemp = telemetry?.brakeDiscTempC || 450;
  const accelG = telemetry?.accelG || 0.0;

  const brakeMetrics = useMemo(() => {
    return calculateBrakeThermalColorAndGlow(rotorTemp, accelG);
  }, [rotorTemp, accelG]);

  const hydraulics = useMemo(() => {
    return calculateBrakeHydraulicClamping({
      decelG: accelG,
      rotorTempC: rotorTemp,
    });
  }, [accelG, rotorTemp]);

  // Brake rotor positions
  const brakePositions: [number, number, number][] = [
    [-0.82, 0.35, -1.35],
    [0.82, 0.35, -1.35],
    [-0.84, 0.36, 1.45],
    [0.84, 0.36, 1.45],
  ];

  // Exhaust and Turbo Hotspot zone
  const exhaustPos: [number, number, number] = [0, 0.42, 2.1];
  const turboPos: [number, number, number] = [0, 0.52, 0.7];

  return (
    <group>
      {/* Glowing Brake Rotors with Dynamic Blackbody Radiation & Halos */}
      {brakePositions.map((pos, idx) => {
        const isFront = idx < 2;
        const clampForceKN = isFront ? hydraulics.frontClampingForceKN : hydraulics.rearClampingForceKN;
        const linePressureBar = isFront ? hydraulics.frontLinePressureBar : hydraulics.rearLinePressureBar;
        const clampScale = Math.min(2.0, 1.0 + clampForceKN / 50);

        return (
          <group key={idx} position={pos}>
            {/* Main Rotor Disc */}
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.22, 0.22, 0.06, 24]} />
              <meshBasicMaterial
                color={brakeMetrics.glowColorHex}
                transparent
                opacity={brakeMetrics.glowOpacity}
                blending={THREE.AdditiveBlending}
              />
            </mesh>

            {/* Incandescent Thermal Radiation Halo (under hard braking / high heat) */}
            {brakeMetrics.isGlowing && (
              <mesh rotation={[0, 0, Math.PI / 2]} scale={[brakeMetrics.haloRadiusScale, 1.0, brakeMetrics.haloRadiusScale]}>
                <cylinderGeometry args={[0.25, 0.25, 0.08, 24]} />
                <meshBasicMaterial
                  color={brakeMetrics.glowColorHex}
                  transparent
                  opacity={0.35}
                  blending={THREE.AdditiveBlending}
                  wireframe
                />
              </mesh>
            )}

            {/* Caliper Hydraulic Clamping Block & Piston Indicator */}
            {clampForceKN > 3 && (
              <group position={[0, 0.16, 0]} scale={[clampScale, clampScale, 1.0]}>
                <mesh>
                  <boxGeometry args={[0.08, 0.045, 0.065]} />
                  <meshBasicMaterial color={linePressureBar > 100 ? '#ef4444' : '#f97316'} />
                </mesh>
                {/* Dynamic Hydraulic Pressure Halo */}
                <mesh scale={[1.2, 1.2, 1.2]}>
                  <boxGeometry args={[0.085, 0.05, 0.07]} />
                  <meshBasicMaterial
                    color="#f59e0b"
                    transparent
                    opacity={0.4}
                    blending={THREE.AdditiveBlending}
                    wireframe
                  />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* Hot Exhaust Gas Cloud */}
      <mesh position={exhaustPos}>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshBasicMaterial
          color="#dc2626"
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* High-Temperature Turbocharger Manifold */}
      <mesh position={turboPos}>
        <sphereGeometry args={[0.24, 16, 16]} />
        <meshBasicMaterial
          color="#f43f5e"
          transparent
          opacity={0.65}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

// Master Overlays Orchestrator
export function MetrologyOverlays() {
  const { activeOverlays } = useUIStore();

  return (
    <group>
      {activeOverlays.airflowParticles && <AirflowParticles />}
      {activeOverlays.torquePath && <TorquePathOverlay />}
      {activeOverlays.coolantCircuit && <CoolantCircuitOverlay />}
      {activeOverlays.thermalMap && <ThermalMapOverlay />}
    </group>
  );
}
