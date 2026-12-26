'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { isLightStudio, useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { getFlowPalette } from '../data/flowPalette';

interface FlowPath {
  curve: THREE.CatmullRomCurve3;
  color: string;
  speed: number;
  beads: number;
}

function FlowStream({ curve, color, speed, beads }: FlowPath) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { invalidate } = useThree();
  const phase = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pt = useMemo(() => new THREE.Vector3(), []);

  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 36, 0.014, 8, false), [curve]);
  const beadGeo = useMemo(() => new THREE.SphereGeometry(0.032, 10, 10), []);
  const tubeMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false }),
    [color]
  );
  const beadMat = useMemo(() => new THREE.MeshBasicMaterial({ color }), [color]);

  useEffect(() => () => {
    tubeGeo.dispose();
    beadGeo.dispose();
    tubeMat.dispose();
    beadMat.dispose();
  }, [tubeGeo, beadGeo, tubeMat, beadMat]);

  useFrame((_, delta) => {
    const inst = meshRef.current;
    if (!inst) return;
    phase.current = (phase.current + Math.min(delta, 0.05) * speed) % 1;
    for (let i = 0; i < beads; i++) {
      const t = (phase.current + i / beads) % 1;
      curve.getPointAt(t, pt);
      dummy.position.copy(pt);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    invalidate();
  });

  return (
    <group>
      <mesh geometry={tubeGeo} material={tubeMat} renderOrder={2} raycast={() => null} />
      <instancedMesh ref={meshRef} args={[beadGeo, beadMat, beads]} renderOrder={3} raycast={() => null} />
    </group>
  );
}

/**
 * Schematic educational overlays (airflow, power path, cooling loop, exhaust path).
 * Rendered strictly on demand when toggled in Tools — zero draw calls when disabled.
 * Paths derive from the active car's actual dimensions and drivetrain layout.
 */
export function EngineeringFlows() {
  const airflow = useUIStore((s) => s.activeOverlays.airflowParticles);
  const intake = useUIStore((s) => s.activeOverlays.intakePath);
  const torque = useUIStore((s) => s.activeOverlays.torquePath);
  const coolant = useUIStore((s) => s.activeOverlays.coolantCircuit);
  const exhaust = useUIStore((s) => s.activeOverlays.exhaustPath);
  const braking = useUIStore((s) => s.activeOverlays.brakingForces);
  const suspArrows = useUIStore((s) => s.activeOverlays.suspensionArrows);
  const brakeApp = useSimulationStore((s) => s.brakeApplication);
  const suspCompMM = useSimulationStore((s) => s.suspensionCompressionMM);
  const vehicle = useVehicleStore((s) => s.vehicleData);
  const isWhite = useUIStore((s) => isLightStudio(s.studioBackdrop));

  const anyOn = airflow || intake || torque || coolant || exhaust || braking || suspArrows;

  const flows = useMemo<FlowPath[]>(() => {
    if (!anyOn || !vehicle) return [];
    const model = getFleetModel(vehicle);
    const L = model.lengthM || 4.6;
    const nose = -L / 2;
    const tail = L / 2;
    const dims = (vehicle as any)?.dimensions;
    const H = typeof dims?.heightMM?.value === 'number' ? dims.heightMM.value / 1000 : 1.28;
    const WB = typeof dims?.wheelbaseMM?.value === 'number' ? dims.wheelbaseMM.value / 1000 : 2.5;
    const tR = typeof dims?.trackRearMM?.value === 'number' ? dims.trackRearMM.value / 1000 : 1.6;
    const zF = -WB / 2;
    const zR = WB / 2;
    const layout = String((vehicle as any)?.layout ?? '');
    const isAWD = /AWD/i.test(layout);
    const isMid = /mid/i.test(layout);
    const isRear = /^R(ear)?-/i.test(layout) && !isMid;
    const hasEngine = !!(vehicle as any)?.engine;

    const pal = getFlowPalette(isWhite);
    const airColor = pal.air;
    const powerColor = pal.power;
    const coolColor = pal.cool;
    const exColor = pal.exhaust;

    const list: FlowPath[] = [];

    if (airflow) {
      for (const x of [-0.46, 0, 0.46]) {
        const yPeak = H + (x === 0 ? 0.14 : 0.09);
        list.push({
          curve: new THREE.CatmullRomCurve3([
            new THREE.Vector3(x, 0.48, nose - 0.55),
            new THREE.Vector3(x, H * 0.68, nose + 0.55),
            new THREE.Vector3(x, yPeak, 0.1),
            new THREE.Vector3(x, H * 0.88, tail - 0.35),
            new THREE.Vector3(x, H * 0.72, tail + 0.65),
          ]),
          color: airColor,
          speed: 0.42,
          beads: 6,
        });
      }
      // Underbody venturi exit stream
      list.push({
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.14, nose - 0.45),
          new THREE.Vector3(0, 0.08, 0),
          new THREE.Vector3(0, 0.12, tail - 0.5),
          new THREE.Vector3(0, 0.34, tail + 0.65),
        ]),
        color: airColor,
        speed: 0.52,
        beads: 6,
      });
    }

    if (torque) {
      const zSource = !hasEngine ? 0 : isMid ? zR - 0.55 : isRear ? zR + 0.25 : zF + 0.2;
      const ySource = !hasEngine ? 0.24 : 0.44;
      // Spine from engine/gearbox (or floor battery pack on pure EVs) to rear axle
      list.push({
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, ySource, zSource),
          new THREE.Vector3(0, 0.34, (zSource + zR) / 2),
          new THREE.Vector3(0, 0.36, zR),
        ]),
        color: powerColor,
        speed: 0.55,
        beads: 5,
      });
      // Rear half-shafts to wheels
      for (const sx of [-1, 1]) {
        list.push({
          curve: new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0.36, zR),
            new THREE.Vector3(sx * tR * 0.28, 0.36, zR),
            new THREE.Vector3(sx * tR * 0.5, 0.36, zR),
          ]),
          color: powerColor,
          speed: 0.62,
          beads: 3,
        });
      }
      if (isAWD) {
        list.push({
          curve: new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, ySource, zSource),
            new THREE.Vector3(0, 0.34, (zSource + zF) / 2),
            new THREE.Vector3(0, 0.34, zF),
          ]),
          color: powerColor,
          speed: 0.52,
          beads: 5,
        });
        for (const sx of [-1, 1]) {
          list.push({
            curve: new THREE.CatmullRomCurve3([
              new THREE.Vector3(0, 0.34, zF),
              new THREE.Vector3(sx * tR * 0.48, 0.34, zF),
            ]),
            color: powerColor,
            speed: 0.62,
            beads: 3,
          });
        }
      }
    }

    if (coolant) {
      const zCore = !hasEngine ? 0 : isMid || isRear ? zR - 0.35 : zF + 0.1;
      const yCore = !hasEngine ? 0.24 : 0.42;
      for (const sx of [-1, 1]) {
        list.push({
          curve: new THREE.CatmullRomCurve3([
            new THREE.Vector3(sx * 0.42, 0.34, nose + 0.32),
            new THREE.Vector3(sx * 0.48, 0.26, 0),
            new THREE.Vector3(sx * 0.26, yCore, zCore),
          ]),
          color: coolColor,
          speed: 0.34,
          beads: 5,
        });
      }
    }

    if (exhaust && hasEngine) {
      const zStart = isMid ? zR - 0.45 : isRear ? zR + 0.15 : zF + 0.35;
      for (const sx of [-1, 1]) {
        list.push({
          curve: new THREE.CatmullRomCurve3([
            new THREE.Vector3(sx * 0.26, 0.44, zStart),
            new THREE.Vector3(sx * 0.3, 0.26, (zStart + tail) / 2),
            new THREE.Vector3(sx * 0.3, 0.28, tail - 0.12),
            new THREE.Vector3(sx * 0.3, 0.31, tail + 0.48),
          ]),
          color: exColor,
          speed: 0.48,
          beads: 5,
        });
      }
    }

    if (intake && hasEngine) {
      const zIn = isMid ? zR - 0.35 : isRear ? zR + 0.12 : zF + 0.15;
      for (const sx of [-0.52, 0.52]) {
        list.push({
          curve: new THREE.CatmullRomCurve3([
            new THREE.Vector3(sx, 0.68, isRear ? zR - 0.55 : nose + 0.35),
            new THREE.Vector3(sx * 0.45, 0.80, zIn),
            new THREE.Vector3(sx * 0.25, 0.62, zIn),
            new THREE.Vector3(sx * 0.42, 0.48, zIn),
          ]),
          color: pal.intake,
          speed: 0.48,
          beads: 4,
        });
      }
    }

    if (braking) {
      const bScale = 0.28 + Math.max(0, brakeApp) * 0.65;
      const bColor = pal.brake;
      for (const zAx of [zF, zR]) {
        for (const sx of [-1, 1]) {
          list.push({
            curve: new THREE.CatmullRomCurve3([
              new THREE.Vector3(sx * tR * 0.5, 0.16, zAx - 0.08),
              new THREE.Vector3(sx * tR * 0.5, 0.16, zAx - 0.08 - bScale),
            ]),
            color: bColor,
            speed: 0.35 + brakeApp * 0.65,
            beads: Math.max(2, Math.round(2 + brakeApp * 3)),
          });
        }
      }
    }

    if (suspArrows) {
      const sColor = pal.susp;
      const dir = suspCompMM >= 0 ? 1 : -1;
      const mag = 0.18 + Math.min(0.45, Math.abs(suspCompMM) / 85);
      for (const zAx of [zF, zR]) {
        for (const sx of [-1, 1]) {
          const baseX = sx * tR * 0.38;
          const y0 = dir > 0 ? 0.24 : 0.66;
          list.push({
            curve: new THREE.CatmullRomCurve3([
              new THREE.Vector3(baseX, y0, zAx),
              new THREE.Vector3(baseX, y0 + dir * mag, zAx),
            ]),
            color: sColor,
            speed: 0.38,
            beads: 3,
          });
        }
      }
    }

    return list;
  }, [anyOn, airflow, intake, torque, coolant, exhaust, braking, suspArrows, brakeApp, suspCompMM, vehicle, isWhite]);

  if (!anyOn || flows.length === 0) return null;

  return (
    <group name="Engineering_Flows">
      {flows.map((f, i) => (
        <FlowStream key={`${i}-${f.color}`} {...f} />
      ))}
    </group>
  );
}
