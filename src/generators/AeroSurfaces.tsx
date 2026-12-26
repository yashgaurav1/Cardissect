'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { PartMesh, explodeOffset, useDisposeGeometries, useGenerator } from './GeneratorKit';
import { buildAeroGeometries } from './aeroGeometries';
import type { ChassisLayout } from './chassisLayout';
import { useVehicleStore } from '../stores/vehicleStore';

interface Props {
  layout: ChassisLayout;
}

export function AeroSurfaces({ layout }: Props) {
  const g = useGenerator();
  const fz = layout.frontAxleZ;
  const rz = layout.rearAxleZ;

  const activeWing = useVehicleStore((s) => s.closures.activeWing ?? 0.35);
  const drsRotX = (activeWing - 0.35) * 0.4;

  const geo = useMemo(() => buildAeroGeometries(layout), [layout]);
  useDisposeGeometries(geo);

  const off = (axis: [number, number, number], dist: number, order = 1) =>
    explodeOffset(g.level, g.explode, axis, dist, order);

  return (
    <group name="Aero_Surfaces_System">
      {/* ===================================================================
          SYSTEM 15 / 65: ACTIVE REAR WING & DRS ASSEMBLY
          =================================================================== */}
      <group position={off([0, 1, 0.5], 0.6, 1)}>
        {/* Swan-Neck Aluminum Billet Pylons */}
        <PartMesh
          partId="15-80-L-wing-strut-swanneck"
          system="15"
          geometry={geo.swanneckPylon}
          position={[-0.34, 0.88, rz + 0.32]}
        />
        <PartMesh
          partId="15-80-R-wing-strut-swanneck"
          system="15"
          geometry={geo.swanneckPylon}
          position={[0.34, 0.88, rz + 0.32]}
        />

        {/* DRS Electro-Hydraulic Actuator Ram */}
        <PartMesh
          partId="15-80-C-drs-hydraulic-actuator"
          system="15"
          geometry={geo.drsActuator}
          position={[0, 1.38, rz + 0.44]}
          rotation={[0.3, 0, 0]}
        />

        {/* Carbon Swan-Neck Rear Wing Main Blade */}
        <PartMesh
          partId="65-30-C-rear-wing-drs-assembly"
          system="15"
          geometry={geo.wingMainBlade}
          position={[0, 1.44, rz + 0.46]}
          rotation={[-0.08, 0, 0]}
        />

        {/* Active DRS Upper Flap (Hydraulic Pivot) */}
        <group position={[0, 1.47, rz + 0.54]} rotation={[drsRotX, 0, 0]}>
          <PartMesh
            partId="15-80-C-rear-wing-flap-active"
            system="15"
            geometry={geo.wingDrsFlap}
            position={[0, 0, 0]}
            rotation={[-0.15, 0, 0]}
          />
        </group>
      </group>

      {/* ===================================================================
          SYSTEM 15: FRONT SPLITTER & ACTIVE UNDERFLOOR DIFFUSER FLAPS
          =================================================================== */}
      <group position={off([0, -0.4, -0.6], 0.45, 2)}>
        {/* Carbon Front Splitter Undertray */}
        <PartMesh
          partId="15-85-C-front-splitter-carbon"
          system="15"
          geometry={geo.frontSplitter}
          position={[0, 0.12, fz - 0.36]}
        />

        {/* Active Front Diffuser Flaps */}
        <PartMesh
          partId="15-85-L-active-front-diffuser-flap"
          system="15"
          geometry={geo.diffuserFlap}
          position={[-0.42, 0.14, fz - 0.38]}
          rotation={[0.2, 0, 0]}
        />
        <PartMesh
          partId="15-85-R-active-front-diffuser-flap"
          system="15"
          geometry={geo.diffuserFlap}
          position={[0.42, 0.14, fz - 0.38]}
          rotation={[0.2, 0, 0]}
        />
      </group>

      {/* ===================================================================
          SYSTEM 15: REAR DIFFUSER & FLAT UNDERFLOOR AERO TRAYS
          =================================================================== */}
      <group position={off([0, -0.5, 0], 0.35, 2)}>
        {/* Multi-Channel Carbon Rear Diffuser */}
        <PartMesh
          partId="15-90-C-rear-diffuser-carbon"
          system="15"
          geometry={geo.rearDiffuser}
          position={[0, 0.22, rz + 0.46]}
        />

        {/* Fully Enclosed Flat Underfloor Aero Trays */}
        <PartMesh
          partId="15-95-C-underbody-panelling-aero"
          system="15"
          geometry={geo.underbodyTrays}
          position={[0, 0.14, (fz + rz) / 2]}
        />
      </group>

      {/* ===================================================================
          SYSTEM 15: SIDE DYNAMIC INDUCTION AIR SCOOPS
          =================================================================== */}
      <group position={off([-1, 0, 0], 0.3, 2)}>
        <PartMesh
          partId="15-95-L-side-air-intake-scoop"
          system="15"
          geometry={geo.sideIntakeScoop}
          position={[-0.92, 0.65, rz - 0.6]}
          rotation={[0, 0.2, 0]}
        />
      </group>
    </group>
  );
}
