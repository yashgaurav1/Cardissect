'use client';

import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Sky } from '@react-three/drei';
import { PROVING_CIRCUIT } from '../../driving/trackModel';
import { buildTrackGeometryBundle } from '../../driving/trackMaterials';
import { ENVIRONMENT_PROFILES, type EnvironmentProfileId } from '../../driving/environmentProfiles';
import { resolveCarCollision, stepVehicleDynamics, type VehicleControlInput, type VehicleDynamicState } from '../../driving/vehicleDynamics';
import { computeAIControl, type AIDifficulty } from '../../driving/aiDriver';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import { DriveVehicleMesh } from './DriveVehicleMesh';
import { CircuitScenery } from './CircuitScenery';
import { TrackParticles } from './TrackParticles';

export type DriveCameraMode = 'chase' | 'cockpit' | 'close' | 'hood' | 'cinematic';
export type DriveQualityTier = 'high' | 'balanced' | 'performance';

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
  qualityTier?: DriveQualityTier;
  envProfile?: EnvironmentProfileId;
  speedUnit?: 'kmh' | 'mph';
  paused: boolean;
  countdownActive: boolean;
  totalLaps: number;
  difficulty: AIDifficulty;
  raceTimeRef: React.MutableRefObject<number>;
  isMultiplayer: boolean;
  onSyncHud: () => void;
  onFpsSample?: (fps: number) => void;
}

const MAX_SKIDS = 240;

function SkidMarks({ playerStateRef, color }: { playerStateRef: React.MutableRefObject<VehicleDynamicState>; color: string }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const idxRef = useRef(0);
  const lastPosRef = useRef<{ x: number; z: number } | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (!meshRef.current) return;
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    for (let i = 0; i < MAX_SKIDS; i++) meshRef.current.setMatrixAt(i, dummy.matrix);
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  useFrame(() => {
    const m = meshRef.current;
    if (!m) return;
    const s = playerStateRef.current;
    const slip = Math.abs(s.yawRate * s.speedMS) > 9.5 || (s.handbrake && s.speedMS > 6) || (s.brake > 0.78 && s.speedMS > 14);
    if (!slip) return;
    const lp = lastPosRef.current;
    if (lp && Math.hypot(s.x - lp.x, s.z - lp.z) < 0.75) return;
    lastPosRef.current = { x: s.x, z: s.z };

    const rightX = Math.cos(s.yaw);
    const rightZ = -Math.sin(s.yaw);
    for (const side of [-0.78, 0.78]) {
      const slot = idxRef.current % MAX_SKIDS;
      idxRef.current += 1;
      dummy.position.set(s.x + rightX * side, 0.084, s.z + rightZ * side);
      dummy.rotation.set(-Math.PI / 2, 0, -s.yaw);
      dummy.scale.set(0.26, 0.88, 1);
      dummy.updateMatrix();
      m.setMatrixAt(slot, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_SKIDS]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color={color} transparent opacity={0.42} depthWrite={false} />
    </instancedMesh>
  );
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
  const desiredPosRef = useRef(new THREE.Vector3());
  const desiredLookRef = useRef(new THREE.Vector3());
  const shakeRef = useRef(0);
  const initRef = useRef(false);

  useFrame((state, delta) => {
    const s = playerStateRef.current;
    const dt = Math.min(delta, 0.05);
    if (s.damage.lastImpactMS > 2.0) {
      shakeRef.current = Math.min(0.28, s.damage.lastImpactMS * 0.014);
    } else {
      shakeRef.current *= Math.exp(-9 * dt);
    }
    const fwdX = Math.sin(s.yaw);
    const fwdZ = Math.cos(s.yaw);
    const leftX = Math.cos(s.yaw);
    const leftZ = -Math.sin(s.yaw);

    const desiredPos = desiredPosRef.current;
    const desiredLook = desiredLookRef.current;
    let targetFov = 54;

    if (mode === 'cockpit') {
      const [ex, ey, ez] = cockpitEye;
      desiredPos.set(s.x + leftX * ex + fwdX * (-ez), ey, s.z + leftZ * ex + fwdZ * (-ez));
      desiredLook.set(s.x + leftX * (ex * 0.94) + fwdX * 22, ey - 0.11, s.z + leftZ * (ex * 0.94) + fwdZ * 22);
      targetFov = 58;
    } else if (mode === 'hood') {
      desiredPos.set(s.x + fwdX * 0.95, 1.06, s.z + fwdZ * 0.95);
      desiredLook.set(s.x + fwdX * 24, 0.72, s.z + fwdZ * 24);
      targetFov = 58;
    } else if (mode === 'close') {
      desiredPos.set(s.x - fwdX * 4.3, 1.58, s.z - fwdZ * 4.3);
      desiredLook.set(s.x + fwdX * 4.5, 0.76, s.z + fwdZ * 4.5);
      targetFov = 48;
    } else if (mode === 'cinematic') {
      const t = state.clock.getElapsedTime() * 0.32;
      desiredPos.set(s.x + Math.cos(t) * 6.5, 2.05, s.z + Math.sin(t) * 6.5);
      desiredLook.set(s.x + fwdX * 1.2, 0.78, s.z + fwdZ * 1.2);
      targetFov = 40;
    } else {
      const speedPull = Math.min(1.8, s.speedMS * 0.026);
      const steerLead = s.steerAngleRad * 0.85;
      desiredPos.set(
        s.x - fwdX * (5.9 + speedPull) - leftX * steerLead * 0.5,
        2.05,
        s.z - fwdZ * (5.9 + speedPull) - leftZ * steerLead * 0.5
      );
      desiredLook.set(s.x + fwdX * 6.8 + leftX * steerLead, 0.88, s.z + fwdZ * 6.8 + leftZ * steerLead);
      targetFov = 52 + Math.min(9, s.speedMS * 0.14);
    }

    if (!initRef.current || mode === 'cockpit' || mode === 'hood') {
      smoothPos.current.copy(desiredPos);
      smoothLook.current.copy(desiredLook);
      initRef.current = true;
    } else {
      const alpha = 1 - Math.exp(-10 * dt);
      smoothPos.current.lerp(desiredPos, alpha);
      smoothLook.current.lerp(desiredLook, alpha);
    }

    camera.position.copy(smoothPos.current);
    if (shakeRef.current > 0.002) {
      camera.position.x += Math.sin(state.clock.elapsedTime * 55) * shakeRef.current;
      camera.position.y += Math.cos(state.clock.elapsedTime * 47) * shakeRef.current * 0.65;
    }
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
  qualityTier = 'high',
  envProfile = 'proving-ground',
  speedUnit = 'kmh',
  paused,
  countdownActive,
  totalLaps,
  difficulty,
  raceTimeRef,
  isMultiplayer,
  onSyncHud,
  onFpsSample,
}: CircuitWorldProps) {
  const trackBundle = useMemo(() => buildTrackGeometryBundle(PROVING_CIRCUIT), []);
  useEffect(() => () => trackBundle.dispose(), [trackBundle]);

  const hudAccRef = useRef(0);
  const fpsFramesRef = useRef(0);
  const fpsTimeRef = useRef(0);
  useFrame((_, delta) => {
    fpsFramesRef.current += 1;
    fpsTimeRef.current += delta;
    if (fpsTimeRef.current >= 0.5) {
      onFpsSample?.(Math.round(fpsFramesRef.current / fpsTimeRef.current));
      fpsFramesRef.current = 0;
      fpsTimeRef.current = 0;
    }
    if (!paused && !countdownActive && !isMultiplayer) {
      const dt = Math.min(delta, 0.05);
      raceTimeRef.current += dt;
      playerStateRef.current = stepVehicleDynamics(
        playerStateRef.current,
        inputRef.current,
        playerCfg,
        PROVING_CIRCUIT,
        dt,
        raceTimeRef.current,
        totalLaps
      );
      for (const opp of opponents) {
        const aiCtrl = computeAIControl(
          opp.stateRef.current,
          opp.cfg,
          PROVING_CIRCUIT,
          difficulty,
          [playerStateRef.current],
          opp.laneOffsetM
        );
        opp.stateRef.current = stepVehicleDynamics(
          opp.stateRef.current,
          aiCtrl,
          opp.cfg,
          PROVING_CIRCUIT,
          dt,
          raceTimeRef.current,
          totalLaps
        );
        resolveCarCollision(playerStateRef.current, opp.stateRef.current, playerCfg.massKG, opp.cfg.massKG);
      }
    }

    hudAccRef.current += delta;
    if (hudAccRef.current >= 1 / 15) {
      hudAccRef.current = 0;
      onSyncHud();
    }
  });

  const env = ENVIRONMENT_PROFILES[envProfile] ?? ENVIRONMENT_PROFILES['proving-ground'];
  const { gl } = useThree();
  useEffect(() => {
    gl.toneMappingExposure = env.exposure;
    trackBundle.roadMat.roughness = env.roadRoughness;
  }, [env.exposure, env.roadRoughness, gl, trackBundle.roadMat]);

  const shadowSize = qualityTier === 'high' ? 2048 : 1024;
  const castShadows = qualityTier !== 'performance';

  return (
    <>
      <color attach="background" args={[env.skyBg]} />
      <fog attach="fog" args={[env.fogColor, env.fogNear, env.fogFar]} />
      {env.showSky && (
        <Sky sunPosition={env.sunPos} turbidity={env.turbidity} rayleigh={env.rayleigh} mieCoefficient={env.mieCoeff} mieDirectionalG={0.82} />
      )}

      <hemisphereLight args={[env.hemiSky, env.hemiGround, env.hemiIntensity]} />
      <directionalLight
        position={env.sunPos}
        intensity={env.sunIntensity}
        color={env.sunColor}
        castShadow={castShadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-180}
        shadow-camera-right={180}
        shadow-camera-top={180}
        shadow-camera-bottom={-180}
        shadow-camera-near={10}
        shadow-camera-far={420}
        shadow-bias={-0.0005}
      />

      <Environment key={envProfile} resolution={256} frames={1}>
        <Lightformer form="rect" intensity={env.envIntensity} color={env.envTopColor} position={[0, 22, 0]} scale={[32, 80, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={env.envIntensity * 0.55} color={env.envSideLColor} position={[-30, 9, 0]} scale={[12, 50, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={env.envIntensity * 0.55} color={env.envSideRColor} position={[30, 9, 0]} scale={[12, 50, 1]} rotation-y={-Math.PI / 2} />
      </Environment>

      {/* Rolling countryside terrain, runoff apron, asphalt, kerbs, edge lines & guardrails */}
      <mesh geometry={trackBundle.terrainGeo} material={trackBundle.terrainMat} receiveShadow={castShadows} visible={env.showScenery} />
      <mesh geometry={trackBundle.runoffGeo} material={trackBundle.runoffMat} receiveShadow={castShadows} />
      <mesh geometry={trackBundle.kerbGeo} material={trackBundle.kerbMat} receiveShadow={castShadows} visible={env.showScenery} />
      <mesh geometry={trackBundle.roadGeo} material={trackBundle.roadMat} receiveShadow={castShadows} />
      <mesh geometry={trackBundle.edgeLinesGeo} material={trackBundle.lineMat} />
      <mesh geometry={trackBundle.startLineGeo} material={trackBundle.startMat} visible={env.showScenery} />
      <mesh geometry={trackBundle.barrierLGeo} material={trackBundle.barrierMat} castShadow={castShadows} visible={env.showScenery} />
      <mesh geometry={trackBundle.barrierRGeo} material={trackBundle.barrierMat} castShadow={castShadows} visible={env.showScenery} />

      {env.showScenery && <CircuitScenery countdownActive={countdownActive} />}
      <SkidMarks playerStateRef={playerStateRef} color={env.dustColor} />
      <TrackParticles playerStateRef={playerStateRef} dustColor={env.dustColor} smokeColor={env.smokeColor} />

      <DriveVehicleMesh
        slug={playerSlug}
        cfg={playerCfg}
        record={playerRecord}
        stateRef={playerStateRef}
        cockpitActive={cameraMode === 'cockpit'}
        speedUnit={speedUnit}
      />
      {opponents.map((o) => (
        <DriveVehicleMesh key={o.id} slug={o.slug} cfg={o.cfg} record={o.record} stateRef={o.stateRef} />
      ))}

      <DriveCameraController mode={cameraMode} playerStateRef={playerStateRef} cockpitEye={playerCfg.cockpitEye} />
    </>
  );
}

export function CircuitCanvas(props: CircuitWorldProps) {
  const tier = props.qualityTier ?? 'high';
  const dpr: [number, number] = tier === 'high' ? [1, 1.75] : tier === 'balanced' ? [1, 1.25] : [0.85, 1];
  return (
    <div className="absolute inset-0 w-full h-full pointer-events-auto">
      <Canvas
        shadows={tier !== 'performance'}
        dpr={dpr}
        gl={{ antialias: tier !== 'performance', powerPreference: 'high-performance', toneMapping: THREE.AgXToneMapping, toneMappingExposure: 1.04 }}
        camera={{ fov: 54, near: 0.12, far: 850 }}
      >
        <Suspense fallback={null}>
          <CircuitWorld {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}
