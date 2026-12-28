'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Flag, Trophy } from 'lucide-react';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import { gridSpawnPose, PROVING_CIRCUIT } from '../../driving/trackModel';
import { createInitialVehicleState, type VehicleControlInput, type VehicleDynamicState } from '../../driving/vehicleDynamics';
import type { AIDifficulty } from '../../driving/aiDriver';
import { EngineAudio, type VehicleAudioConfig } from '../../audio/EngineAudio';
import { DrivingFoleyEngine } from '../../audio/drivingFoley';
import { CircuitCanvas, type DriveCameraMode, type DriveQualityTier, type OpponentRuntime } from './CircuitCanvas';
import { DrivingHud } from './DrivingHud';
import { ENVIRONMENT_ORDER, type EnvironmentProfileId } from '../../driving/environmentProfiles';

const CAM_ORDER: DriveCameraMode[] = ['chase', 'cockpit', 'close', 'hood', 'cinematic'];
const QUALITY_ORDER: DriveQualityTier[] = ['high', 'balanced', 'performance'];

interface DriveClientProps {
  slug: string;
  playerCfg: DrivingVehicleConfig;
  playerRecord: any;
  audioCfg: VehicleAudioConfig;
  opponentConfigs: DrivingVehicleConfig[];
  opponentRecords: Record<string, any>;
  initialMode?: 'drive' | 'race';
  initialCockpit?: boolean;
}

export function DriveClient({
  slug,
  playerCfg,
  playerRecord,
  audioCfg,
  opponentConfigs,
  opponentRecords,
  initialMode = 'drive',
  initialCockpit = false,
}: DriveClientProps) {
  const [mode, setMode] = useState<'drive' | 'race'>(initialMode);
  const [opponentSlug, setOpponentSlug] = useState(
    opponentConfigs.find((c) => c.slug !== slug)?.slug ?? opponentConfigs[0]?.slug ?? 'lamborghini-huracan-sto'
  );
  const [difficulty, setDifficulty] = useState<AIDifficulty>('intermediate');
  const [totalLaps, setTotalLaps] = useState(2);
  const [cameraMode, setCameraMode] = useState<DriveCameraMode>(initialCockpit ? 'cockpit' : 'chase');
  const [qualityTier, setQualityTier] = useState<DriveQualityTier>('high');
  const [envProfile, setEnvProfile] = useState<EnvironmentProfileId>('proving-ground');
  const [speedUnit, setSpeedUnit] = useState<'kmh' | 'mph'>('kmh');
  const [fps, setFps] = useState<number | null>(null);
  const lastGearRef = useRef<number>(1);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(initialMode === 'race' ? 3 : null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'race') {
      setMode('race');
      setCountdownSec(3);
    }
    if (params.get('cockpit') === '1') {
      setCameraMode('cockpit');
    }
  }, []);

  const spawn0 = useMemo(() => gridSpawnPose(PROVING_CIRCUIT, 0), []);
  const playerStateRef = useRef<VehicleDynamicState>(createInitialVehicleState(spawn0.x, spawn0.z, spawn0.yaw, playerCfg));
  const inputRef = useRef<VehicleControlInput>({ throttle: 0, brake: 0, steer: 0, handbrake: false });
  const touchRef = useRef<Partial<VehicleControlInput>>({});
  const keysRef = useRef<Set<string>>(new Set());
  const raceTimeRef = useRef(0);

  const oppCfg = useMemo(
    () => opponentConfigs.find((c) => c.slug === opponentSlug) ?? opponentConfigs[0] ?? playerCfg,
    [opponentConfigs, opponentSlug, playerCfg]
  );
  const oppSpawn = useMemo(() => gridSpawnPose(PROVING_CIRCUIT, 1), []);
  const oppStateRef = useRef<VehicleDynamicState>(createInitialVehicleState(oppSpawn.x, oppSpawn.z, oppSpawn.yaw, oppCfg));

  const opponents: OpponentRuntime[] = useMemo(() => {
    if (mode !== 'race') return [];
    return [{ id: 'ai-1', slug: oppCfg.slug, label: `${oppCfg.make} ${oppCfg.model}`, cfg: oppCfg, record: opponentRecords[oppCfg.slug], stateRef: oppStateRef, laneOffsetM: 1.8 }];
  }, [mode, oppCfg, opponentRecords]);

  const [hudSnap, setHudSnap] = useState<VehicleDynamicState>(() => playerStateRef.current);
  const [raceClock, setRaceClock] = useState(0);

  const audioRef = useRef<EngineAudio | null>(null);
  const foleyRef = useRef<DrivingFoleyEngine | null>(null);

  useEffect(() => {
    const audio = new EngineAudio(audioCfg);
    const foley = new DrivingFoleyEngine();
    audioRef.current = audio;
    foleyRef.current = foley;
    return () => {
      audio.dispose();
      foley.dispose();
    };
  }, [audioCfg]);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      const a = audioRef.current;
      const f = foleyRef.current;
      if (next) {
        a?.start().catch(() => {});
        a?.setMuted(false);
        f?.start(0.55);
      } else {
        a?.setMuted(true);
        f?.update(0, 0, 0, true);
      }
      return next;
    });
  }, []);

  const resetSession = useCallback((nextMode: 'drive' | 'race' = mode) => {
    const p0 = gridSpawnPose(PROVING_CIRCUIT, 0);
    const p1 = gridSpawnPose(PROVING_CIRCUIT, 1);
    playerStateRef.current = createInitialVehicleState(p0.x, p0.z, p0.yaw, playerCfg);
    oppStateRef.current = createInitialVehicleState(p1.x, p1.z, p1.yaw, oppCfg);
    raceTimeRef.current = 0;
    setPaused(false);
    setCountdownSec(nextMode === 'race' ? 3 : null);
    setHudSnap(playerStateRef.current);
  }, [mode, playerCfg, oppCfg]);

  useEffect(() => {
    if (countdownSec === null || countdownSec <= 0) return;
    const t = setTimeout(() => setCountdownSec((c) => (c && c > 1 ? c - 1 : null)), 900);
    return () => clearTimeout(t);
  }, [countdownSec]);

  // Keyboard & Gamepad polling
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (k === 'c') setCameraMode((m) => CAM_ORDER[(CAM_ORDER.indexOf(m) + 1) % CAM_ORDER.length]);
      else if (k === 'q') {
        playerStateRef.current = { ...playerStateRef.current, indicators: playerStateRef.current.indicators === -1 ? 0 : -1 };
      } else if (k === 'e') {
        playerStateRef.current = { ...playerStateRef.current, indicators: playerStateRef.current.indicators === 1 ? 0 : 1 };
      } else if (k === 'u') {
        setSpeedUnit((u) => (u === 'kmh' ? 'mph' : 'kmh'));
      } else if (k === 'r') resetSession();
      else if (k === 'escape') setPaused((p) => !p);
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [resetSession]);

  const syncHud = useCallback(() => {
    const ks = keysRef.current;
    let throttle = ks.has('w') || ks.has('arrowup') ? 1 : 0;
    let brake = ks.has('s') || ks.has('arrowdown') ? 1 : 0;
    let steer = (ks.has('a') || ks.has('arrowleft') ? 1 : 0) - (ks.has('d') || ks.has('arrowright') ? 1 : 0);
    let handbrake = ks.has(' ');

    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[0];
    if (pad) {
      if (Math.abs(pad.axes[0] ?? 0) > 0.12) steer = -pad.axes[0];
      if ((pad.buttons[7]?.value ?? 0) > 0.08) throttle = pad.buttons[7].value;
      if ((pad.buttons[6]?.value ?? 0) > 0.08) brake = pad.buttons[6].value;
      if (pad.buttons[0]?.pressed) handbrake = true;
    }

    if (touchRef.current.throttle !== undefined) throttle = Math.max(throttle, touchRef.current.throttle);
    if (touchRef.current.brake !== undefined) brake = Math.max(brake, touchRef.current.brake);
    if (touchRef.current.steer !== undefined && touchRef.current.steer !== 0) steer = touchRef.current.steer;
    if (touchRef.current.handbrake) handbrake = true;

    inputRef.current = { throttle, brake, steer, handbrake };
    const snap = playerStateRef.current;
    setHudSnap(snap);
    setRaceClock(raceTimeRef.current);

    if (soundOn && audioRef.current) {
      const persp = cameraMode === 'cockpit' ? 'interior' : 'exterior';
      audioRef.current.update(snap.engineRunning ? snap.rpm : 0, snap.throttle, snap.speedKMH, persp);
      if (snap.gear !== lastGearRef.current) {
        foleyRef.current?.playGearShift(lastGearRef.current, snap.gear, playerCfg.powertrain === 'EV');
      }
      if (snap.damage.lastImpactMS > 1.8) {
        foleyRef.current?.playCollisionImpact(snap.damage.lastImpactMS);
      }
      foleyRef.current?.update(snap.speedKMH, Math.abs(snap.rollDeg) / 5, 0.55, false, snap.surface, cameraMode === 'cockpit');
    }
    lastGearRef.current = snap.gear;
  }, [soundOn, cameraMode, playerCfg.powertrain]);

  const position = useMemo(() => {
    if (opponents.length === 0) return 1;
    return oppStateRef.current.progressScore > hudSnap.progressScore ? 2 : 1;
  }, [opponents.length, hudSnap.progressScore]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-surface pointer-events-auto">
      <CircuitCanvas
        playerSlug={slug}
        playerCfg={playerCfg}
        playerRecord={playerRecord}
        playerStateRef={playerStateRef}
        inputRef={inputRef}
        opponents={opponents}
        cameraMode={cameraMode}
        qualityTier={qualityTier}
        envProfile={envProfile}
        speedUnit={speedUnit}
        paused={paused}
        countdownActive={countdownSec !== null && countdownSec > 0}
        totalLaps={totalLaps}
        difficulty={difficulty}
        raceTimeRef={raceTimeRef}
        isMultiplayer={false}
        onSyncHud={syncHud}
        onFpsSample={setFps}
      />

      <DrivingHud
        cfg={playerCfg}
        snap={hudSnap}
        cameraMode={cameraMode}
        qualityTier={qualityTier}
        envProfile={envProfile}
        speedUnit={speedUnit}
        fps={fps}
        paused={paused}
        soundOn={soundOn}
        countdownSec={countdownSec}
        position={position}
        totalCars={1 + opponents.length}
        totalLaps={totalLaps}
        isRace={mode === 'race'}
        raceTimeSec={raceClock}
        onCycleCamera={() => setCameraMode((m) => CAM_ORDER[(CAM_ORDER.indexOf(m) + 1) % CAM_ORDER.length])}
        onCycleQuality={() => setQualityTier((q) => QUALITY_ORDER[(QUALITY_ORDER.indexOf(q) + 1) % QUALITY_ORDER.length])}
        onCycleEnvironment={() => setEnvProfile((p) => ENVIRONMENT_ORDER[(ENVIRONMENT_ORDER.indexOf(p) + 1) % ENVIRONMENT_ORDER.length])}
        onToggleUnit={() => setSpeedUnit((u) => (u === 'kmh' ? 'mph' : 'kmh'))}
        onTogglePause={() => setPaused((p) => !p)}
        onReset={() => resetSession()}
        onToggleIgnition={() => {
          const next = !playerStateRef.current.engineRunning;
          playerStateRef.current = { ...playerStateRef.current, engineRunning: next, rpm: next ? Math.max(playerCfg.idleRPM, 900) : 0 };
          if (next && soundOn) foleyRef.current?.playIgnitionCrank(playerCfg.powertrain === 'EV');
          setHudSnap(playerStateRef.current);
        }}
        onToggleHeadlights={() => {
          playerStateRef.current = { ...playerStateRef.current, headlightsOn: !playerStateRef.current.headlightsOn };
          setHudSnap(playerStateRef.current);
        }}
        onToggleIndicator={(dir) => {
          const next = playerStateRef.current.indicators === dir ? 0 : dir;
          playerStateRef.current = { ...playerStateRef.current, indicators: next };
          setHudSnap(playerStateRef.current);
        }}
        onToggleSound={toggleSound}
        onTouchInput={(patch) => {
          touchRef.current = { ...touchRef.current, ...patch };
        }}
      />

      {/* Mode switcher & navigation strip — open sky below top card on mobile, bottom-left on desktop (zero collision) */}
      <div className="fixed top-44 sm:top-auto sm:bottom-14 left-4 sm:left-6 z-40 flex flex-wrap items-center gap-2 pointer-events-auto max-w-[calc(100vw-2rem)] sm:max-w-lg">
        <Link href={`/car/${slug}`} className="inline-flex items-center gap-1 border border-surface-border bg-surface px-2.5 py-1 text-xs text-ivory-muted hover:text-ivory">
          <ArrowLeft size={12} aria-hidden /> Dissect
        </Link>
        <button
          onClick={() => {
            setMode('drive');
            resetSession('drive');
          }}
          className={`border px-2.5 py-1 text-xs ${mode === 'drive' ? 'border-titanium bg-surface-elevated text-ivory' : 'border-surface-border bg-surface text-stone'}`}
        >
          Free Drive
        </button>
        <button
          onClick={() => {
            setMode('race');
            resetSession('race');
          }}
          className={`inline-flex items-center gap-1 border px-2.5 py-1 text-xs ${mode === 'race' ? 'border-titanium bg-surface-elevated text-ivory' : 'border-surface-border bg-surface text-stone'}`}
        >
          <Flag size={11} aria-hidden /> AI Race
        </button>
        {mode === 'race' && (
          <select
            value={opponentSlug}
            onChange={(e) => setOpponentSlug(e.target.value)}
            aria-label="AI Opponent Vehicle"
            className="border border-surface-border bg-surface px-2 py-1 text-xs text-ivory"
          >
            <option value="lamborghini-huracan-sto">vs Lamborghini Huracan STO</option>
            <option value="porsche-911-gt3-rs-992">vs Porsche 911 GT3 RS</option>
            <option value="rimac-nevera">vs Rimac Nevera</option>
            <option value="ferrari-sf90-stradale">vs Ferrari SF90 Stradale</option>
          </select>
        )}
        {mode === 'race' && (
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as AIDifficulty)}
            aria-label="AI Difficulty"
            className="border border-surface-border bg-surface px-2 py-1 text-xs text-ivory"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="expert">Expert</option>
          </select>
        )}
      </div>

      {/* Race finish results modal */}
      {mode === 'race' && hudSnap.finished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/80 p-4">
          <div className="border border-titanium bg-surface p-6 max-w-sm w-full space-y-4 text-center">
            <Trophy size={24} className="mx-auto text-titanium" aria-hidden />
            <h2 className="font-serif text-2xl text-ivory">Finish · P{position} / {1 + opponents.length}</h2>
            <p className="font-mono text-xs text-stone">
              Total {hudSnap.finishTimeSec?.toFixed(2)}s · Best lap {hudSnap.bestLapSec?.toFixed(2) ?? '—'}s
            </p>
            <div className="flex justify-center gap-2">
              <button onClick={() => resetSession('race')} className="border border-titanium bg-surface-elevated px-4 py-1.5 text-xs text-ivory">
                Rematch
              </button>
              <Link href={`/multiplayer?car=${slug}`} className="border border-surface-border px-4 py-1.5 text-xs text-stone hover:text-ivory">
                Multiplayer
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
