'use client';

import React, { useMemo } from 'react';
import { PartMesh, explodeOffset, useDisposeGeometries, useGenerator } from './GeneratorKit';
import { buildAeroGeometries } from './aeroGeometries';
import type { ChassisLayout } from './chassisLayout';
import { useVehicleStore } from '../stores/vehicleStore';

/** Brings the wing to the car's published 1,322 mm overall height. */
const STRUT_SCALE: [number, number, number] = [1, 0.77, 1];

interface Props {
  layout: ChassisLayout;
}

export function AeroSurfaces({ layout }: Props) {
  const g = useGenerator();

  const activeWing = useVehicleStore((s) => s.closures.activeWing ?? 0.35);
  const drsRotX = (activeWing - 0.35) * 0.4;

  const geo = useMemo(() => buildAeroGeometries(layout), [layout]);
  useDisposeGeometries(geo);

  const off = (axis: [number, number, number], dist: number, order = 1) =>
    explodeOffset(g.level, g.explode, axis, dist, order);

  return (
    <group name="Aero_Surfaces_System">
      {/* System 15 / 65: Swan-neck rear wing, forged pylons, endplates & integrated DRS actuator */}
      <group position={off([0, 1, 0.5], 0.55, 1)}>
        <PartMesh
          partId="15-80-L-wing-strut-swanneck"
          system="15"
          role="metal"
          geometry={geo.swanneckPylon}
          position={[-0.34, 0.89, 1.66]}
          scale={STRUT_SCALE}
        />
        <PartMesh
          partId="15-80-L-wing-strut-swanneck"
          system="15"
          role="darkMetal"
          geometry={geo.wingClevis}
          position={[-0.34, 0.89, 1.66]}
          scale={STRUT_SCALE}
        />
        <PartMesh
          partId="15-80-R-wing-strut-swanneck"
          system="15"
          role="metal"
          geometry={geo.swanneckPylon}
          position={[0.34, 0.89, 1.66]}
          scale={STRUT_SCALE}
        />
        <PartMesh
          partId="15-80-R-wing-strut-swanneck"
          system="15"
          role="darkMetal"
          geometry={geo.wingClevis}
          position={[0.34, 0.89, 1.66]}
          scale={STRUT_SCALE}
        />

        {/* Integrated DRS Electro-Hydraulic Actuator Pod bridging main blade to DRS flap */}
        <PartMesh
          partId="15-80-C-drs-hydraulic-actuator"
          system="15"
          role="metal"
          geometry={geo.drsActuator}
          position={[0, 1.262, 1.97]}
        />

        {/* Carbon Swan-Neck Rear Wing Main Blade + Sculpted Vertical Endplates */}
        <group position={[0, 1.235, 1.92]} rotation={[-0.07, 0, 0]}>
          <PartMesh
            partId="65-30-C-rear-wing-drs-assembly"
            system="15"
            role="carbon"
            geometry={geo.wingMainBlade}
          />
          <PartMesh
            partId="65-30-C-rear-wing-drs-assembly"
            system="15"
            role="carbon"
            geometry={geo.wingEndplates}
            scale={[1, 0.5, 1]}
          />
        </group>

        {/* Active DRS Upper Flap (Hydraulic Pivot) */}
        <group position={[0, 1.28, 1.995]} rotation={[drsRotX, 0, 0]}>
          <PartMesh
            partId="15-80-C-rear-wing-flap-active"
            system="15"
            role="carbon"
            geometry={geo.wingDrsFlap}
            rotation={[-0.14, 0, 0]}
          />
        </group>
      </group>

      {/* System 15: Tucked contoured carbon front splitter, endplates, tie-rods & recessed diffuser flaps */}
      <group position={off([0, -0.4, -0.6], 0.45, 2)}>
        <PartMesh
          partId="15-85-C-front-splitter-carbon"
          system="15"
          role="carbon"
          geometry={geo.frontSplitter}
          position={[0, 0.106, -2.272]}
        />
        <PartMesh
          partId="15-85-C-front-splitter-carbon"
          system="15"
          role="metal"
          geometry={geo.splitterTieRod}
          position={[-0.44, 0.135, -2.43]}
          rotation={[0.45, 0, 0.08]}
        />
        <PartMesh
          partId="15-85-C-front-splitter-carbon"
          system="15"
          role="metal"
          geometry={geo.splitterTieRod}
          position={[0.44, 0.135, -2.43]}
          rotation={[0.45, 0, -0.08]}
        />
        <PartMesh
          partId="15-85-L-active-front-diffuser-flap"
          system="15"
          role="carbon"
          geometry={geo.diffuserFlap}
          position={[-0.38, 0.100, -1.98]}
          rotation={[0.18, 0, 0]}
        />
        <PartMesh
          partId="15-85-R-active-front-diffuser-flap"
          system="15"
          role="carbon"
          geometry={geo.diffuserFlap}
          position={[0.38, 0.100, -1.98]}
          rotation={[0.18, 0, 0]}
        />
      </group>

      {/* System 15: Contoured Venturi rear diffuser (flush inside bumper z=2.144), twin titanium tips & enclosed floor */}
      <group position={off([0, -0.5, 0], 0.35, 2)}>
        <PartMesh
          partId="15-90-C-rear-diffuser-carbon"
          system="15"
          role="carbon"
          geometry={geo.rearDiffuser}
          position={[0, 0.10, 1.50]}
        />
        {g.level === 0 && (
          <PartMesh
            partId="35-40-C-titanium-exhaust-tips"
            system="35"
            role="metal"
            geometry={geo.rearExhaustTips}
            position={[0, 0.345, 2.035]}
          />
        )}
        <PartMesh
          partId="15-95-C-underbody-panelling-aero"
          system="15"
          role="carbon"
          geometry={geo.underbodyTrays}
          position={[0, 0.095, -0.14]}
        />
      </group>

      {/* System 15: Symmetric left + right dynamic induction side scoops */}
      <group position={off([-1, 0, 0], 0.3, 2)}>
        <PartMesh
          partId="15-95-L-side-air-intake-scoop"
          system="15"
          role="carbon"
          geometry={geo.sideIntakeScoopL}
          position={[-0.905, 0.75, 0.50]}
          scale={[1, 0.72, 0.42]}
          rotation={[0, 0.14, 0]}
        />
      </group>
      <group position={off([1, 0, 0], 0.3, 2)}>
        <PartMesh
          partId="15-95-R-side-air-intake-scoop"
          system="15"
          role="carbon"
          geometry={geo.sideIntakeScoopR}
          position={[0.905, 0.75, 0.50]}
          scale={[1, 0.72, 0.42]}
          rotation={[0, -0.14, 0]}
        />
      </group>
    </group>
  );
}
