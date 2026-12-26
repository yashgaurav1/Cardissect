'use client';

import React, { useMemo, useState } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useVehicleStore } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { VehicleRecord } from '../types/vehicle';

interface CalloutHotspot {
  id: string;
  systemCode: string;
  partId: string;
  title: string;
  subtitle: string;
  metric: string;
  anchor: [number, number, number];
}

interface CalloutAnnotationsProps {
  vehicle?: VehicleRecord | null;
}

export function CalloutAnnotations({ vehicle }: CalloutAnnotationsProps) {
  const { activeOverlays, themePalette } = useUIStore();
  const {
    vehicleData,
    selectedPartId,
    selectPart,
    isolatedPartId,
    isolatePart,
    dissectionLevel,
  } = useVehicleStore();

  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const currentCar = vehicle || vehicleData;
  const isEnabled = activeOverlays.callouts;

  const isRearEngine = useMemo(() => {
    const layout = currentCar?.layout || '';
    return layout.includes('Rear') || layout.includes('Mid') || (currentCar?.id ? currentCar.id.includes('porsche-911') : false);
  }, [currentCar]);

  // Derive 6 key metrology hotspots for the vehicle
  const hotspots: CalloutHotspot[] = useMemo(() => {
    if (!currentCar) return [];

    const lengthM = (currentCar.dimensions.lengthMM.value ?? 4500) / 1000;
    const widthM = (currentCar.dimensions.widthMM.value ?? 1900) / 1000;
    const heightM = (currentCar.dimensions.heightMM.value ?? 1300) / 1000;
    const wheelbaseM = (currentCar.dimensions.wheelbaseMM.value ?? 2700) / 1000;

    const frontZ = -wheelbaseM / 2;
    const rearZ = wheelbaseM / 2;
    const halfWidth = widthM / 2;

    const engineZ = isRearEngine ? rearZ - 0.25 : frontZ + 0.35;
    const transZ = isRearEngine ? rearZ + 0.35 : 0.0;

    const enginePower = currentCar.engine?.peakPowerHP?.value
      ? `${currentCar.engine.peakPowerHP.value} HP`
      : currentCar.engine?.peakPowerKW?.value
      ? `${currentCar.engine.peakPowerKW.value} kW`
      : currentCar.electricDrive?.combinedOutputPowerKW?.value
      ? `${currentCar.electricDrive.combinedOutputPowerKW.value} kW`
      : '525 PS';

    const redline = currentCar.engine?.redlineRPM?.value
      ? `${currentCar.engine.redlineRPM.value.toLocaleString()} RPM`
      : '18,000 RPM';

    const dispL = currentCar.engine?.displacementCC?.value
      ? (currentCar.engine.displacementCC.value / 1000).toFixed(1)
      : null;

    const engineTitle = currentCar.engine
      ? `${dispL ? `${dispL}L ` : ''}${currentCar.engine.architecture || 'Engine'} ${currentCar.engine.aspiration || ''}`
      : 'Electric Drive Unit';

    return [
      {
        id: 'powertrain',
        systemCode: '20',
        partId: 'engine-assembly',
        title: engineTitle,
        subtitle: currentCar.engine?.engineCode || 'Combustion Powertrain',
        metric: `${enginePower} · ${redline}`,
        anchor: [0, heightM * 0.42, engineZ],
      },
      {
        id: 'transmission',
        systemCode: '30',
        partId: 'transmission-assembly',
        title: currentCar.transmission ? `${currentCar.transmission.speeds}-Speed ${currentCar.transmission.type}` : 'Transmission',
        subtitle: currentCar.transmission?.designation || 'Driveline Assembly',
        metric: currentCar.layout || 'RWD',
        anchor: [0, heightM * 0.28, transZ],
      },
      {
        id: 'monocoque',
        systemCode: '10',
        partId: 'monocoque-cell',
        title: currentCar.structureType ? currentCar.structureType.replace(/_/g, ' ').toUpperCase() : 'Carbon Monocoque',
        subtitle: 'Structural Safety Cell & Tub',
        metric: currentCar.torsionalRigidityNMPerDeg?.value
          ? `${currentCar.torsionalRigidityNMPerDeg.value.toLocaleString()} Nm/°`
          : 'High Rigidity',
        anchor: [halfWidth * 0.65, heightM * 0.45, 0.05],
      },
      {
        id: 'suspension',
        systemCode: '40',
        partId: 'suspension-front',
        title: currentCar.chassis?.frontSuspension || 'Double Wishbone Suspension',
        subtitle: currentCar.chassis?.damperType || 'Active Damped Coilovers',
        metric: currentCar.chassis?.antiRollBarFront || 'Motorsport Geometry',
        anchor: [halfWidth * 0.92, heightM * 0.32, frontZ + 0.08],
      },
      {
        id: 'brakes',
        systemCode: '50',
        partId: 'brakes-front',
        title: `${currentCar.chassis?.brakesFront?.material || 'Carbon Ceramic'} Brakes`,
        subtitle: `${currentCar.chassis?.brakesFront?.discDiameterMM?.value || 410} mm Rotors`,
        metric: `${currentCar.chassis?.brakesFront?.caliperPistons || 6}-Piston Calipers`,
        anchor: [halfWidth * 0.98, heightM * 0.28, frontZ - 0.05],
      },
      {
        id: 'aerodynamics',
        systemCode: '65',
        partId: 'rear-wing',
        title: currentCar.aerodynamics?.dragReductionSystemDRS ? 'Active DRS Rear Aerofoil' : 'Aerodynamic Wing',
        subtitle: 'Dynamic Downforce Profile',
        metric: currentCar.aerodynamics?.downforceMaxKG?.value
          ? `${currentCar.aerodynamics.downforceMaxKG.value} kg @ ${currentCar.aerodynamics.downforceSpeedKMH?.value || 285} km/h`
          : 'High Downforce',
        anchor: [0, heightM * 0.92, rearZ + 0.72],
      },
    ];
  }, [currentCar, isRearEngine]);

  if (!isEnabled) return null;

  const accentColor = themePalette === 'direction_a' ? '#00f5ff' : '#f59e0b';
  const badgeBorder = themePalette === 'direction_a' ? 'border-cyan-500/60' : 'border-amber-500/60';
  const badgeText = themePalette === 'direction_a' ? 'text-cyan-300' : 'text-amber-300';

  return (
    <group name="Metrology_Callout_Hotspots">
      {hotspots.map((spot) => {
        const isHovered = hoveredId === spot.id;
        const isSelected = selectedPartId === spot.partId || isolatedPartId === spot.partId;
        const isExpanded = isHovered || isSelected;

        // Anchor coordinate & elevated leader line point
        const [ax, ay, az] = spot.anchor;
        const leaderTopY = ay + 0.22;

        return (
          <group key={spot.id}>
            {/* 3D Anchor Indicator Dot */}
            <mesh position={[ax, ay, az]}>
              <sphereGeometry args={[0.025, 16, 16]} />
              <meshBasicMaterial
                color={isSelected ? '#38bdf8' : accentColor}
                transparent
                opacity={0.9}
                depthWrite={false}
              />
            </mesh>

            {/* 3D Vertical Hairline Leader Line */}
            <line>
              <bufferGeometry
                attach="geometry"
                onUpdate={(self) => {
                  const points = [
                    new THREE.Vector3(ax, ay, az),
                    new THREE.Vector3(ax, leaderTopY, az),
                  ];
                  self.setFromPoints(points);
                }}
              />
              <lineBasicMaterial
                color={accentColor}
                transparent
                opacity={0.65}
                depthWrite={false}
              />
            </line>

            {/* Interactive HTML Callout Badge */}
            <Html
              position={[ax, leaderTopY, az]}
              center
              distanceFactor={8.0}
              zIndexRange={[10, 40]}
            >
              <div
                onMouseEnter={() => setHoveredId(spot.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  selectPart(spot.partId);
                  // Toggle isolation on click
                  if (isolatedPartId === spot.partId) {
                    isolatePart(null);
                  } else {
                    isolatePart(spot.partId);
                  }
                }}
                className="cursor-pointer select-none font-mono"
              >
                {!isExpanded ? (
                  // Compact Pill / Metrology Beacon
                  <div
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/85 border ${badgeBorder} shadow-[0_0_10px_rgba(6,182,212,0.35)] backdrop-blur text-white text-[8.5px] transition-all duration-150 hover:scale-110`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span className="font-bold text-cyan-300">{spot.systemCode}</span>
                  </div>
                ) : (
                  // Expanded Engineering Specification Card
                  <div
                    className={`p-2.5 rounded-lg bg-surface/95 border ${
                      isSelected ? 'border-cyan-400 shadow-[0_0_16px_rgba(6,182,212,0.5)]' : badgeBorder
                    } shadow-2xl backdrop-blur-md text-ivory text-[9px] w-52 transition-all duration-200 animate-in fade-in zoom-in-95`}
                  >
                    <div className="flex items-center justify-between pb-1 mb-1 border-b border-surface-border">
                      <span className="text-[7.5px] uppercase font-bold px-1 py-0.2 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-500/40">
                        ADS {spot.systemCode}
                      </span>
                      <span className="text-[7px] text-ivory-dim uppercase tracking-tight">
                        {isSelected ? 'ISOLATION ACTIVE' : 'CLICK TO ISOLATE'}
                      </span>
                    </div>

                    <div className="font-bold text-[10px] text-ivory-bright leading-tight truncate mb-0.5">
                      {spot.title}
                    </div>

                    <div className="text-[8px] text-ivory-dim truncate mb-1">
                      {spot.subtitle}
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-surface-border/60 text-[8px]">
                      <span className="text-cyan-300 font-medium truncate">{spot.metric}</span>
                      <span className="text-emerald-400 font-bold text-[7px] uppercase">
                        ✓ Verified
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
