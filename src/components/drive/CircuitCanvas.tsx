'use client';

import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { PROVING_CIRCUIT } from '../../driving/trackModel';
import { buildTrack } from '../../driving/trackGeometry';
import { ENVIRONMENT_PROFILES, type EnvironmentProfile, type EnvironmentProfileId } from '../../driving/environmentProfiles';
import { resolveCarCollision, stepVehicleDynamics, type VehicleControlInput, type VehicleDynamicState } from '../../driving/vehicleDynamics';
import { computeAIControl, type AIDifficulty } from '../../driving/aiDriver';
import { assist } from '../../driving/handling';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import { driverEye } from '../../vehicles/fleet/driverEye';
import { DriveVehicleMesh } from './DriveVehicleMesh';
import { CircuitScenery } from './CircuitScenery';
import { DriveCamera } from './DriveCamera';
import { GuideLine } from './GuideLine';
import { Grass, Woods } from './Landscape';
import { MotionBlur } from './MotionBlur';
import { Sky } from './Sky';
import { TyreEffects } from './TyreEffects';

export type DriveCameraMode = 'chase' | 'close' | 'hood' | 'cockpit' | 'cinematic';
export type DriveQualityTier = 'high' | 'balanced' | 'performance';
type StateRef = React.MutableRefObject<VehicleDynamicState>;

export interface OpponentRuntime {
  id: string;
  slug: string;
  label: string;
  cfg: DrivingVehicleConfig;
  record?: any;
  stateRef: StateRef;
  laneOffsetM: number;
}

interface CircuitWorldProps {
  playerSlug: string;
  playerCfg: DrivingVehicleConfig;
  playerRecord?: any;
  playerStateRef: StateRef;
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
  /** Brakes for corners and leans the wheel towards the road. */
  assisted?: boolean;
  /** Arrows on the road ahead that turn to bars where the car should brake. */
  guide?: boolean;
  /** Runs at the start of each frame, before the cars move: read the controls here. */
  onFrame?: (dt: number) => void;
  onFpsSample?: (fps: number) => void;
}

/** Sunlight whose shadow map stays with the car, so shadows are sharp wherever it drives. */
function Sun({ profile, stateRef, tier }: { profile: EnvironmentProfile; stateRef: StateRef; tier: DriveQualityTier }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const dir = useMemo(() => new THREE.Vector3(...profile.sun).normalize(), [profile]);
  const reach = tier === 'high' ? 52 : 34;
  const size = tier === 'high' ? 4096 : 1024;
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    const s = stateRef.current;
    // Aim ahead of the car and move in whole steps, or the shadow edges would shimmer
    const step = 2;
    const at = (v: number) => Math.round(v / step) * step;
    l.target.position.set(at(s.x + Math.sin(s.yaw) * reach * 0.55), at(s.y), at(s.z + Math.cos(s.yaw) * reach * 0.55));
    l.position.copy(l.target.position).addScaledVector(dir, 130);
    l.target.updateMatrixWorld();
  });
  return (
    <directionalLight
      ref={light} color={profile.sunColour} intensity={profile.sunPower} castShadow={tier !== 'performance'}
      shadow-mapSize={[size, size]} shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach}
      shadow-camera-near={10} shadow-camera-far={300} shadow-bias={-0.0004} shadow-normalBias={0.03}
    />
  );
}

/** The player's headlamps, lit when the sky asks for them. */
function Headlamps({ stateRef, on }: { stateRef: StateRef; on: boolean }) {
  const lamp = useRef<THREE.SpotLight>(null);
  useFrame(() => {
    const l = lamp.current;
    if (!l) return;
    const s = stateRef.current;
    const [f0, f1] = [Math.sin(s.yaw), Math.cos(s.yaw)];
    l.position.set(s.x + f0 * 1.9, s.y + 0.75, s.z + f1 * 1.9);
    l.target.position.set(s.x + f0 * 24, s.y - 0.4, s.z + f1 * 24);
    l.target.updateMatrixWorld();
    l.intensity = s.headlightsOn ? 420 : 0;
  });
  return on ? <spotLight ref={lamp} color="#fff1da" angle={0.5} penumbra={0.9} distance={95} decay={1.7} /> : null;
}

function CircuitWorld(p: CircuitWorldProps) {
  const { playerCfg, playerRecord, playerSlug, playerStateRef, opponents, cameraMode, qualityTier = 'high', speedUnit = 'kmh', countdownActive } = p;
  const profile = ENVIRONMENT_PROFILES[p.envProfile ?? 'afternoon'];
  const track = useMemo(() => buildTrack(PROVING_CIRCUIT), []);
  useEffect(() => () => track.dispose(), [track]);

  const latest = useRef(p);
  latest.current = p;
  const fps = useRef({ frames: 0, time: 0 });
  useFrame((_, delta) => {
    const now = latest.current;
    const f = fps.current;
    f.frames++;
    f.time += delta;
    if (f.time >= 0.5) {
      now.onFpsSample?.(Math.round(f.frames / f.time));
      f.frames = f.time = 0;
    }
    const dt = Math.min(delta, 0.05);
    now.onFrame?.(dt);
    if (now.paused || now.countdownActive || now.isMultiplayer) return;
    now.raceTimeRef.current += dt;
    const time = now.raceTimeRef.current;
    const everyone = [now.playerStateRef, ...now.opponents.map((o) => o.stateRef)];
    // Once over the line for the last time, the car drives itself home
    const me = now.playerStateRef.current;
    const controls = me.finished ? computeAIControl(me, now.playerCfg, PROVING_CIRCUIT, 'beginner', []) : now.assisted ? assist(me, now.inputRef.current, now.playerCfg, PROVING_CIRCUIT) : now.inputRef.current;
    now.playerStateRef.current = stepVehicleDynamics(me, controls, now.playerCfg, PROVING_CIRCUIT, dt, time, now.totalLaps);
    const lengthM = PROVING_CIRCUIT.lengthM;
    for (const o of now.opponents) {
      // On the two easier levels a rival more than about four seconds ahead lifts a little, so the race stays a race
      const ahead = ((o.stateRef.current.progressScore - me.progressScore) * lengthM) / Math.max(20, me.speedMS);
      const effort = now.difficulty !== 'expert' && ahead > 4 ? 0.88 : 1;
      const others = everyone.filter((r) => r !== o.stateRef).map((r) => r.current);
      const ctrl = computeAIControl(o.stateRef.current, o.cfg, PROVING_CIRCUIT, o.stateRef.current.finished ? 'beginner' : now.difficulty, others, o.laneOffsetM, effort);
      o.stateRef.current = stepVehicleDynamics(o.stateRef.current, ctrl, o.cfg, PROVING_CIRCUIT, dt, time, now.totalLaps);
    }
    const mass = [now.playerCfg.massKG, ...now.opponents.map((o) => o.cfg.massKG)];
    for (let i = 0; i < everyone.length; i++) for (let j = i + 1; j < everyone.length; j++) resolveCarCollision(everyone[i].current, everyone[j].current, mass[i], mass[j]);
  }, -2);

  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMappingExposure = profile.exposure;
    track.roadMat.roughness = profile.roughness;
    track.wet.value = profile.wet;
  }, [profile, gl, track]);

  const eye = useMemo<[number, number, number]>(() => {
    if (playerRecord) return driverEye(playerRecord, playerSlug);
    const [x, y, z] = playerCfg.cockpitEye;
    return [-x, y, z];
  }, [playerRecord, playerSlug, playerCfg]);
  const roofM = (playerRecord?.dimensions?.heightMM?.value ?? 1250) / 1000;
  const shadows = qualityTier !== 'performance';
  const haze = useMemo(() => new THREE.Color().setRGB(...profile.horizon), [profile]);

  return (
    <>
      <fog key={profile.label} attach="fog" args={[haze, profile.fogFrom, profile.fogTo]} />
      <Sky profile={profile} />
      <Sun key={qualityTier} profile={profile} stateRef={playerStateRef} tier={qualityTier} />
      <hemisphereLight args={['#c3d0dc', '#6b6650', profile.fill * 1.25]} />
      <Headlamps stateRef={playerStateRef} on={profile.lampsNeeded} />
      <Environment key={`env-${profile.label}`} resolution={256} frames={1} environmentIntensity={profile.fill * 1.5}>
        <Sky profile={profile} disc={false} />
      </Environment>

      {track.parts.map((part) => <mesh key={part.geo.uuid} geometry={part.geo} material={part.mat} receiveShadow castShadow={shadows && !!part.cast} />)}
      <CircuitScenery countdownActive={countdownActive} tier={qualityTier} stateRef={playerStateRef} />
      <Woods tier={qualityTier} />
      <Grass tier={qualityTier} />
      {p.guide && cameraMode !== 'cinematic' && <GuideLine cfg={playerCfg} stateRef={playerStateRef} />}
      <TyreEffects stateRef={playerStateRef} cfg={playerCfg} />

      <DriveVehicleMesh slug={playerSlug} cfg={playerCfg} record={playerRecord} stateRef={playerStateRef} cockpitActive={cameraMode === 'cockpit'} speedUnit={speedUnit} />
      {opponents.map((o) => <DriveVehicleMesh key={o.id} slug={o.slug} cfg={o.cfg} record={o.record} stateRef={o.stateRef} />)}
      <DriveCamera mode={cameraMode} stateRef={playerStateRef} eye={eye} noseM={playerCfg.noseM} roofM={roofM} />
      {shadows && (
        <EffectComposer multisampling={qualityTier === 'high' ? 4 : 2}>
          <N8AO halfRes aoRadius={1.6} distanceFalloff={0.6} intensity={2.4} quality={qualityTier === 'high' ? 'medium' : 'performance'} />
          <MotionBlur cars={[playerStateRef, ...opponents.map((o) => o.stateRef)]} />
          <Bloom intensity={0.22} luminanceThreshold={1.25} luminanceSmoothing={0.3} mipmapBlur />
          <Vignette offset={0.28} darkness={0.34} />
          <ToneMapping mode={ToneMappingMode.AGX} />
          <HueSaturation saturation={0.16} />
          <BrightnessContrast contrast={0.13} />
        </EffectComposer>
      )}
    </>
  );
}

const DPR: Record<DriveQualityTier, [number, number]> = { high: [1, 1.5], balanced: [1, 1.5], performance: [0.8, 1] };

export function CircuitCanvas(props: CircuitWorldProps) {
  const tier = props.qualityTier ?? 'high';
  return (
    <div className="absolute inset-0 h-full w-full">
      <Canvas
        key={tier === 'performance' ? 'light' : 'full'}
        shadows={tier !== 'performance'}
        dpr={DPR[tier]}
        gl={{ antialias: tier === 'performance', powerPreference: 'high-performance', toneMapping: THREE.AgXToneMapping }}
        camera={{ fov: 50, near: 0.1, far: 2600 }}
      >
        <Suspense fallback={null}>
          <CircuitWorld {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}
