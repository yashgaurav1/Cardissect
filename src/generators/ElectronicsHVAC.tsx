'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { PartMesh, explodeOffset, useDisposeGeometries, useGenerator } from './GeneratorKit';
import { buildElectronicsHVACGeometries } from './electronicsHVACGeometries';
import type { ChassisLayout } from './chassisLayout';

interface Props {
  layout: ChassisLayout;
}

export function ElectronicsHVAC({ layout }: Props) {
  const g = useGenerator();
  const fz = layout.frontAxleZ;
  const rz = layout.rearAxleZ;
  const eng = layout.engineOrigin;
  const radZ = fz - 0.42;

  const geo = useMemo(() => buildElectronicsHVACGeometries(layout), [layout]);
  useDisposeGeometries(geo);

  const off = (axis: [number, number, number], dist: number, order = 1) =>
    explodeOffset(g.level, g.explode, axis, dist, order);

  return (
    <group name="Electronics_HVAC_System">
      {/* ===================================================================
          SYSTEM 75: ELECTRICAL & ELECTRONICS
          =================================================================== */}
      <group position={off([0, 1, 0], 0.35, 1)}>
        {/* 12V LiFePO4 Racing Starter Battery (scuttle area) */}
        <PartMesh
          partId="75-10-C-lithium-starter-battery-12v"
          system="75"
          geometry={geo.battery12v}
          position={[0.26, 0.55, fz + 0.35]}
        />

        {/* Engine Control Unit */}
        <PartMesh
          partId="75-20-C-engine-control-unit"
          system="75"
          geometry={geo.ecuBox}
          position={[-0.32, 0.48, rz - 0.28]}
          rotation={[0, 0, 0.2]}
        />

        {/* PDK Dedicated TCU */}
        <PartMesh
          partId="75-22-C-transmission-control-unit"
          system="75"
          geometry={geo.tcuBox}
          position={[0.32, 0.48, rz - 0.28]}
          rotation={[0, 0, -0.2]}
        />

        {/* Central Body Control Module (BCM) */}
        <PartMesh
          partId="75-24-C-body-control-module"
          system="75"
          geometry={geo.bcmBox}
          position={[-0.24, 0.52, fz + 0.52]}
        />

        {/* Vehicle Dynamics Controller (PASM/PTV/DRS) */}
        <PartMesh
          partId="75-26-C-chassis-dynamics-controller"
          system="75"
          geometry={geo.dynamicsController}
          position={[0.24, 0.52, fz + 0.52]}
        />

        {/* Power Distribution Fusebox */}
        <PartMesh
          partId="75-30-C-power-distribution-fusebox"
          system="75"
          geometry={geo.fuseBox}
          position={[0.34, 0.62, fz + 0.32]}
        />

        {/* Cockpit Raychem Tunnel Wiring Loom */}
        <PartMesh
          partId="75-40-C-main-tunnel-wiring-harness"
          system="75"
          geometry={geo.tunnelHarness}
        />

        {/* Engine Bay Sub-Harness Loom */}
        <PartMesh
          partId="75-42-C-engine-sub-harness-loom"
          system="75"
          geometry={geo.engineHarness}
        />

        {/* Matrix LED Headlight Modules */}
        <group position={off([0, 0, -1], 0.4, 2)}>
          <PartMesh
            partId="75-50-FL-matrix-led-headlight-unit"
            system="75"
            geometry={geo.headlightModule}
            position={[-0.64, 0.58, fz - 0.42]}
            rotation={[0.15, -0.25, 0]}
          />
          <PartMesh
            partId="75-50-FR-matrix-led-headlight-unit"
            system="75"
            geometry={geo.headlightModule}
            position={[0.64, 0.58, fz - 0.42]}
            rotation={[0.15, 0.25, 0]}
          />
        </group>

        {/* Rear OLED Lightbar Taillight Unit */}
        <group position={off([0, 0, 1], 0.4, 2)}>
          <PartMesh
            partId="75-55-C-oled-taillight-lightbar"
            system="75"
            geometry={geo.taillightBar}
            position={[0, 0.76, rz + 0.55]}
          />
        </group>

        {/* Dual TFT Instrument Cluster */}
        <PartMesh
          partId="75-60-C-instrument-cluster-displays"
          system="75"
          geometry={geo.clusterDisplay}
          position={[-0.32, 0.72, fz + 0.88]}
          rotation={[-0.2, 0, 0]}
        />

        {/* Central 10.9-inch PCM Screen */}
        <PartMesh
          partId="75-62-C-pcm-central-touchscreen-10in"
          system="75"
          geometry={geo.pcmDisplay}
          position={[0, 0.68, fz + 0.82]}
          rotation={[-0.25, 0, 0]}
        />

        {/* Steering Wheel Rotary Dials */}
        {[-0.04, 0.04].map((xOffset, i) =>
          [-0.03, 0.03].map((yOffset, j) => (
            <PartMesh
              key={`${i}-${j}`}
              partId="75-70-C-steering-wheel-switches"
              system="75"
              geometry={geo.rotaryDials}
              position={[-0.32 + xOffset, 0.62 + yOffset, fz + 0.78]}
              rotation={[Math.PI / 2, 0, 0]}
            />
          ))
        )}

        {/* Wideband Lambda Sensors */}
        <PartMesh
          partId="75-80-FL-lambda-oxygen-sensor-wideband"
          system="75"
          geometry={geo.lambdaSensor}
          position={[-0.22, eng[1] - 0.08, eng[2] - 0.35]}
          rotation={[0.4, 0, 0.3]}
        />
        <PartMesh
          partId="75-80-FR-lambda-oxygen-sensor-wideband"
          system="75"
          geometry={geo.lambdaSensor}
          position={[0.22, eng[1] - 0.08, eng[2] - 0.35]}
          rotation={[0.4, 0, -0.3]}
        />

        {/* Crankshaft Position Sensor */}
        <PartMesh
          partId="75-85-C-crankshaft-position-sensor"
          system="75"
          geometry={geo.crankSensor}
          position={[0, eng[1] + 0.12, eng[2] + 0.38]}
          rotation={[Math.PI / 2, 0, 0]}
        />

        {/* 6-Axis IMU Acceleration Sensor */}
        <PartMesh
          partId="75-90-C-inertial-measurement-unit-6axis"
          system="75"
          geometry={geo.imuSensor}
          position={[0, 0.28, 0]}
        />
      </group>

      {/* ===================================================================
          SYSTEM 85: HVAC & CLIMATE
          =================================================================== */}
      <group position={off([0, 0.8, -0.2], 0.3, 2)}>
        {/* Ultra-Thin A/C Condenser (in front of central radiator) */}
        <group position={[0, 0.44, radZ - 0.04]} rotation={[-0.45, 0, 0]}>
          <PartMesh
            partId="85-10-C-lightweight-ac-condenser"
            system="85"
            geometry={geo.acCondenserFrame}
          />
          <PartMesh
            partId="85-10-C-lightweight-ac-condenser"
            system="85"
            geometry={geo.acCondenserCore}
          />
        </group>

        {/* Centrifugal Blower Fan */}
        <PartMesh
          partId="85-20-C-cabin-hvac-blower-fan"
          system="85"
          geometry={geo.blowerFan}
          position={[0.18, 0.58, fz + 0.65]}
          rotation={[0, 0, Math.PI / 2]}
        />

        {/* Micro-Channel Evaporator Core */}
        <PartMesh
          partId="85-30-C-evaporator-core-microchannel"
          system="85"
          geometry={geo.evaporatorCore}
          position={[-0.05, 0.56, fz + 0.65]}
        />

        {/* Pollen Filter Housing */}
        <PartMesh
          partId="85-40-C-cabin-air-pollen-filter-housing"
          system="85"
          geometry={geo.filterHousing}
          position={[0.15, 0.68, fz + 0.55]}
        />

        {/* Cockpit Air Distribution Ducts */}
        <PartMesh
          partId="85-50-C-cockpit-air-duct-distribution"
          system="85"
          geometry={geo.airDucts}
        />
      </group>
    </group>
  );
}
