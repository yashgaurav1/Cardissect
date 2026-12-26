'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useVehicleStore } from '../../stores/vehicleStore';
import { useSimulationStore } from '../../stores/simulationStore';
import { useUIStore } from '../../stores/uiStore';
import porscheData from '../../data/vehicles/porsche-911-gt3-rs-992.json';
import { VehicleModel } from '../../scene/VehicleModel';
import { ModelManifest, ModelManifestSchema } from '../../types/modelManifest';
import rawManifest from '../../../public/models/porsche-911-gt3-rs-992/manifest.json';
import { GeneratorProvider, GeneratorState } from '../../generators/GeneratorKit';
import { engineSpecFromRecord, layoutFromManifest } from '../../generators/chassisLayout';
import { parseFiringOrder } from '../../generators/engineKinematics';
import { BatchedEngine } from '../../generators/engine/BatchedEngine';
import { BatchedDriveline } from '../../generators/driveline/BatchedDriveline';
import { BatchedSuspension } from '../../generators/suspension/BatchedSuspension';
import { BatchedBrakes } from '../../generators/brakes/BatchedBrakes';
import { BatchedThermalFuel } from '../../generators/thermal/BatchedThermalFuel';
import { Chassis } from '../../generators/Chassis';
import { ElectronicsHVAC } from '../../generators/ElectronicsHVAC';
import { AeroSurfaces } from '../../generators/AeroSurfaces';
import { useDriveExplodeTween, useExplodeTween } from '../../generators/explodeTween';
import { SelectedPart } from '../../generators/SelectedPart';
import { MergedWhenIdle } from '../../generators/MergedWhenIdle';
import { anatomyUrl } from '../../generators/anatomyVersion';

const SLUG = 'porsche-911-gt3-rs-992';
export const manifest: ModelManifest = ModelManifestSchema.parse(rawManifest);

// Parts-tree ids in src/data/vehicles/porsche-911-gt3-rs-992.json.
const IDS = {
  engine: {
    crankcase: '20-10-C-boxer6-crankcase',
    crankshaft: '20-20-C-crankshaft-flat6',
    rods: '20-20-FL-connecting-rod-ti',
    pistons: '20-25-C-piston-assembly-forged',
    heads: '20-30-C-cylinder-heads-dohc',
    intake: '20-40-C-carbon-intake-plenum',
  },
  chassis: {
    structure: '10-10-C-aluminum-hybrid-spaceframe',
    suspension: {
      FL: '40-10-FL-aero-double-wishbone-lower',
      FR: '40-10-FR-aero-double-wishbone-lower',
      rear: '40-20-C-rear-multilink-suspension',
    },
    steering: '45-10-C-steering-rack',
    brakes: {
      FL: '50-10-FL-rotor-pccb',
      FR: '50-10-FR-rotor-pccb',
      RL: '50-10-RL-rotor-pccb',
      RR: '50-10-RR-rotor-pccb',
    },
    radiator: '60-10-C-central-racing-radiator',
  },
};

/**
 * 911 GT3 RS generative assembly: stand-in model with procedural mechanical systems
 * anchored to manifest hardpoints and vehicle data.
 */
const SYSTEM_GLBS = ['20', '30', '35', '40', '45', '50', '55', '60', '70'].map((c) => anatomyUrl(`/models/porsche-911-gt3-rs-992/systems/${c}.glb`));

export function PorscheGenerators() {
  const level = useVehicleStore((s) => s.dissectionLevel);

  // Warm the system GLBs while the visitor looks at the outside, so Body off opens without a wait.
  useEffect(() => {
    const idle = (window as any).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1500));
    idle(() => SYSTEM_GLBS.forEach((p) => useGLTF.preload(p, false, true)));
  }, []);
  useDriveExplodeTween();
  const explode = useExplodeTween((s) => s.value);
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const activeSystemFilters = useVehicleStore((s) => s.activeSystemFilters);
  const selectPart = useVehicleStore((s) => s.selectPart);
  const isolatePart = useVehicleStore((s) => s.isolatePart);
  const [hoveredPartId, setHovered] = useState<string | null>(null);
  const lowPoly = useUIStore((s) => s.lowPolyModel);
  const tierResolved = useUIStore((s) => s.qualityTierResolved);

  const record = porscheData as any;
  const layout = useMemo(() => layoutFromManifest(manifest), []);
  const engineSpec = useMemo(() => engineSpecFromRecord(record, parseFiringOrder), [record]);

  const gen: GeneratorState = useMemo(
    () => ({
      level,
      explode,
      selectedPartId,
      isolatedPartId,
      hoveredPartId,
      select: (id) => selectPart(id),
      isolate: (id) => isolatePart(id),
      hover: (id) => {
        setHovered(id);
        document.body.style.cursor = id ? 'pointer' : '';
      },
    }),
    [level, explode, selectedPartId, isolatedPartId, hoveredPartId, selectPart, isolatePart]
  );

  const chassisRef = useRef<THREE.Group>(null);
  const rideY = useRef(0);
  useFrame((_, delta) => {
    const g = chassisRef.current;
    if (!g) return;
    const sim = useSimulationStore.getState();
    const t = sim.telemetry;
    const brakePitch = (sim.brakeApplication || 0) * 2.2;
    g.rotation.x = -THREE.MathUtils.degToRad((t.pitchDeg || 0) + brakePitch);
    g.rotation.z = -THREE.MathUtils.degToRad((t.lateralG || 0) * 1.5);
    const compY = -((sim.suspensionCompressionMM || 0) / 1000);
    const target = ((useVehicleStore.getState().closures.rideHeightOffsetMM || 0) / 1000) + compY;
    rideY.current = THREE.MathUtils.damp(rideY.current, target, 8, delta);
    g.position.y = rideY.current;
  });

  const isolatedSys = isolatedPartId ? isolatedPartId.slice(0, 2) : null;
  const hasFilter = activeSystemFilters.length > 0;
  const sysOn = (codes: string[]) => {
    if (isolatedSys) return codes.includes(isolatedSys);
    if (hasFilter) return codes.some((c) => activeSystemFilters.includes(c));
    return true;
  };
  const showChassis = sysOn(['10']);
  const showEngine = sysOn(['20']);
  const showDriveline = sysOn(['30', '35']);
  const showSuspension = sysOn(['40', '45']);
  const showBrakes = sysOn(['50', '55']);
  const showThermalFuel = sysOn(['60', '70']);
  const showElectronics = sysOn(['75', '80', '85']);
  const showAero = !hasFilter && sysOn(['15']);
  const showVehicleModel = isolatedSys ? ['10', '15', '00'].includes(isolatedSys) : level < 4;

  return (
    <group ref={chassisRef} name="Porsche_911_GT3_RS_Assembly">
      {tierResolved && showVehicleModel && <VehicleModel slug={SLUG} manifest={manifest} lowTier={lowPoly} />}
      <SelectedPart partId={selectedPartId} onClear={() => selectPart(null)} />
      <GeneratorProvider value={gen}>
        {showAero && (
          <MergedWhenIdle>
            <AeroSurfaces layout={layout} />
          </MergedWhenIdle>
        )}
        {/* Own loading boundary: the system GLBs load on the first switch to Body off, and must not
            suspend (blank) the whole scene and remount the lighting while they do. */}
        {level >= 1 && (
          <Suspense fallback={null}>
            {showChassis && (
              <MergedWhenIdle>
                <Chassis layout={layout} ids={IDS.chassis} discRadius={[0.205, 0.195]} />
              </MergedWhenIdle>
            )}
            {showEngine && <BatchedEngine />}
            {showDriveline && <BatchedDriveline />}
            {showSuspension && <BatchedSuspension />}
            {showBrakes && <BatchedBrakes />}
            {showThermalFuel && <BatchedThermalFuel />}
            {showElectronics && (
              <MergedWhenIdle>
                <ElectronicsHVAC layout={layout} />
              </MergedWhenIdle>
            )}
          </Suspense>
        )}
      </GeneratorProvider>
    </group>
  );
}
