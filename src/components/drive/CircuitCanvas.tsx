'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { PROVING_CIRCUIT } from '../../driving/trackModel';
import { buildTrackGeometryBundle } from '../../driving/trackMaterials';
import { stepVehicleDynamics, type VehicleControlInput, type VehicleDynamicState } from '../../driving/vehicleDynamics';
import { computeAIControl, type AIDifficulty } from '../../driving/aiDriver';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import { DriveVehicleMesh } from './DriveVehicleMesh';

export type DriveCameraMode = 'chase' | 'cockpit' | 'close' | 'hood' | 'cinematic';

export interface OpponentRuntime {
  id: string;
  slug: string;
  label: string;
  cfg: DrivingVehicleConfig;
  record?: any;
  stateRef: React.MutableRefObject<VehicleDynamicState>;
  laneOffsetM: number;
}

interface CircuitWorldProps {
  playerSlug: string;
  playerCfg: DrivingVehicleConfig;
  playerRecord?: any;
  playerStateRef: React.MutableRefObject<VehicleDynamicState>;
  inputRef: React.MutableRefObject<VehicleControlInput>;
  opponents: OpponentRuntime[];
  cameraMode: DriveCameraMode;
  paused: boolean;
  countdownActive: boolean;
  totalLaps: number;
  difficulty: AIDifficulty;
  raceTimeRef: React.MutableRefObject<number>;
  isMultiplayer: boolean;
  onSyncHud: () => void;
}

function DriveCameraController({
  mode,
  playerStateRef,
  cockpitEye,
}: {
  mode: DriveCameraMode;
  playerStateRef: React.MutableRefObject<VehicleDynamicState>;
  cockpitEye: [number, number, number];
}) {
  const { camera } = useThree();
  const smoothPos = useRef(new THREE.Vector3());
  const smoothLook = useRef(new THREE.Vector3());
  const initRef = useRef(false);

  useFrame((state, delta) => {
    const s = playerStateRef.current;
    const dt = Math.min(delta, 0.05);
    const fwdX = Math.sin(s.yaw);
    const fwdZ = Math.cos(s.yaw);
    const rightX = Math.cos(s.yaw);
    const rightZ = -Math.sin(s.yaw);

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    let targetFov = 54;

    if (mode === 'cockpit') {
      const [ex, ey, ez] = cockpitEye;
      desiredPos.set(s.x + rightX * ex + fwdX * (-ez), ey, s.z + rightZ * ex + fwdZ * (-ez));
      desiredLook.set(s.x + fwdX * 18, ey - 0.15, s.z + fwdZ * 18);
      targetFov = 68;
    } else if (mode === 'hood') {
      desiredPos.set(s.x + fwdX * 0.9, 1.05, s.z + fwdZ * 0.9);
      desiredLook.set(s.x + fwdX * 22, 0.68, s.z + fwdZ * 22);
      targetFov = 60;
    } else if (mode === 'close') {
      desiredPos.set(s.x - fwdX * 4.4, 1.65, s.z - fwdZ * 4.4);
      desiredLook.set(s.x + fwdX * 4, 0.72, s.z + fwdZ * 4);
      targetFov = 50;
    } else if (mode === 'cinematic') {
      const t = state.clock.getElapsedTime() * 0.35;
      desiredPos.set(s.x + Math.cos(t) * 6.8, 2.2, s.z + Math.sin(t) * 6.8);
      desiredLook.set(s.x, 0.75, s.z);
      targetFov = 42;
    } else {
      const speedPull = Math.min(1.6, s.speedMS * 0.025);
      desiredPos.set(s.x - fwdX * (6.2 + speedPull), 2.15, s.z - fwdZ * (6.2 + speedPull));
      desiredLook.set(s.x + fwdX * 6.0, 0.85, s.z + fwdZ * 6.0);
      targetFov = 54 + Math.min(8, s.speedMS * 0.12);
    }

    if (!initRef.current || mode === 'cockpit' || mode === 'hood') {
      smoothPos.current.copy(desiredPos);
      smoothLook.current.copy(desiredLook);
      initRef.current = true;
    } else {
      const alpha = 1 - Math.exp(-9 * dt);
      smoothPos.current.lerp(desiredPos, alpha);
      smoothLook.current.lerp(desiredLook, alpha);
    }

    camera.position.copy(smoothPos.current);
    camera.lookAt(smoothLook.current);
    const pCam = camera as THREE.PerspectiveCamera;
    if (pCam.isPerspectiveCamera && Math.abs(pCam.fov - targetFov) > 0.1) {
      pCam.fov += (targetFov - pCam.fov) * Math.min(1, dt * 8);
      pCam.updateProjectionMatrix();
    }
  });

  return null;
}

function CircuitWorld({
  playerSlug,
  playerCfg,
  playerRecord,
  playerStateRef,
  inputRef,
  opponents,
  cameraMode,
  paused,
  countdownActive,
  totalLaps,
  difficulty,
  raceTimeRef,
  isMultiplayer,
  onSyncHud,
}: CircuitWorldProps) {
  const track = PROVING_CIRCUIT;
  const trackBundle = useMemo(() => buildTrackGeometryBundle(track), [track]);
  const hudTimer = useRef(0);

  useEffect(() => () => {
    trackBundle.roadGeo.dispose();
    trackBundle.kerbGeo.dispose();
    trackBundle.barrierLGeo.dispose();
    trackBundle.barrierRGeo.dispose();
    trackBundle.startLineGeo.dispose();
    trackBundle.roadMat.dispose();
    trackBundle.kerbMat.dispose();
    trackBundle.barrierMat.dispose();
    trackBundle.startMat.dispose();
    trackBundle.groundMat.dispose();
  }, [trackBundle]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!paused && !countdownActive) {
      raceTimeRef.current += dt;
      if (!isMultiplayer) {
        playerStateRef.current = stepVehicleDynamics(
          playerStateRef.current,
          inputRef.current,
          playerCfg,
          track,
          dt,
          raceTimeRef.current,
          totalLaps
        );
        const allStates = [playerStateRef.current, ...opponents.map((o) => o.stateRef.current)];
        for (const opp of opponents) {
          const aiInput = computeAIControl(opp.stateRef.current, opp.cfg, track, difficulty, allStates, opp.laneOffsetM);
          opp.stateRef.current = stepVehicleDynamics(
            opp.stateRef.current,
            aiInput,
            opp.cfg,
            track,
            dt,
            raceTimeRef.current,
            totalLaps
          );
        }
      }
    }
    hudTimer.current += dt;
    if (hudTimer.current >= 0.05) {
      hudTimer.current = 0;
      onSyncHud();
    }
  });

  return (
    <>
      <color attach="background" args={['#141517']} />
      <fog attach="fog" args={['#141517', 120, 440]} />
      <ambientLight intensity={0.42} />
      <directionalLight position={[80, 120, 60]} intensity={1.85} color="#fff6ea" />
      <directionalLight position={[-60, 45, -80]} intensity={0.55} color="#c8daf0" />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[0, 18, 0]} scale={[20, 60, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} color="#dbe8f8" position={[-25, 8, 0]} scale={[8, 40, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} color="#ffeede" position={[25, 8, 0]} scale={[8, 40, 1]} rotation-y={-Math.PI / 2} />
      </Environment>

      {/* Track surface, kerbs, barriers & start stripe */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} material={trackBundle.groundMat}>
        <planeGeometry args={[1200, 1200]} />
      </mesh>
      <mesh geometry={trackBundle.kerbGeo} material={trackBundle.kerbMat} />
      <mesh geometry={trackBundle.roadGeo} material={trackBundle.roadMat} />
      <mesh geometry={trackBundle.startLineGeo} material={trackBundle.startMat} />
      <mesh geometry={trackBundle.barrierLGeo} material={trackBundle.barrierMat} />
      <mesh geometry={trackBundle.barrierRGeo} material={trackBundle.barrierMat} />

      <DriveVehicleMesh slug={playerSlug} cfg={playerCfg} record={playerRecord} stateRef={playerStateRef} />
      {opponents.map((o) => (
        <DriveVehicleMesh key={o.id} slug={o.slug} cfg={o.cfg} record={o.record} stateRef={o.stateRef} />
      ))}

      <DriveCameraController mode={cameraMode} playerStateRef={playerStateRef} cockpitEye={playerCfg.cockpitEye} />
    </>
  );
}

export function CircuitCanvas(props: CircuitWorldProps) {
  return (
    <div className="absolute inset-0 w-full h-full pointer-events-auto">
      <Canvas
        dpr={[1, 1.75]}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.AgXToneMapping }}
        camera={{ fov: 54, near: 0.15, far: 650 }}
      >
        <CircuitWorld {...props} />
      </Canvas>
    </div>
  );
}
