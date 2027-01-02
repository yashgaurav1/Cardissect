'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Camera, Pause, Volume2, VolumeX } from 'lucide-react';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import { gridSpawnPose, PROVING_CIRCUIT } from '../../driving/trackModel';
import { createInitialVehicleState, putOnTrack, type VehicleDynamicState } from '../../driving/vehicleDynamics';
import { withHandling } from '../../driving/handling';
import { LapTimer } from '../../driving/lapTimer';
import type { VehicleAudioConfig } from '../../audio/EngineAudio';
import { CircuitCanvas, type DriveCameraMode, type OpponentRuntime } from './CircuitCanvas';
import { DrivingHud } from './DrivingHud';
import { CAMERA_NAMES, FinishPanel, PausePanel, StartPanel, type DriveSettings } from './DrivePanels';
import { TouchControls } from './TouchControls';
import { askForTilt, useDriveInput } from './useDriveInput';
import { keepChoices, savedChoices, useControls } from './useControls';
import { useDriveSound } from './useDriveSound';

const CAMERAS: DriveCameraMode[] = ['chase', 'close', 'hood', 'cockpit', 'cinematic'];

interface DriveClientProps {
  slug: string;
  playerCfg: DrivingVehicleConfig;
  playerRecord: any;
  audioCfg: VehicleAudioConfig;
  rivals: { cfg: DrivingVehicleConfig; record: any }[];
}

const onGrid = (cfg: DrivingVehicleConfig, slot: number): VehicleDynamicState => {
  const g = gridSpawnPose(PROVING_CIRCUIT, slot);
  return { ...createInitialVehicleState(g.x, g.z, g.yaw, cfg), y: g.y };
};

export function DriveClient({ slug, playerCfg: record, playerRecord, audioCfg, rivals }: DriveClientProps) {
  const [stage, setStage] = useState<'ready' | 'count' | 'drive'>('ready');
  const [race, setRace] = useState(false);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [count, setCount] = useState(3);
  const [fps, setFps] = useState<number | null>(null);
  const [timer, setTimer] = useState<LapTimer | null>(null);
  const [settings, setSettings] = useState<DriveSettings>({ sound: true, light: 'afternoon', camera: 'chase', quality: 'high', unit: 'kmh', level: 'intermediate', laps: 2, handling: 'sport', steerWith: 'keys', guide: true });
  const change = useCallback((patch: Partial<DriveSettings>) => { keepChoices(patch); setSettings((s) => ({ ...s, ...patch })); }, []);
  const { touch, pad } = useControls();
  const playerCfg = useMemo(() => withHandling(record, settings.handling), [record, settings.handling]);

  const playerRef = useRef<VehicleDynamicState>(onGrid(playerCfg, 0));
  const timeRef = useRef(0);
  const field = useMemo<OpponentRuntime[]>(
    () => rivals.map((r, i) => ({ id: r.cfg.slug, slug: r.cfg.slug, label: `${r.cfg.make} ${r.cfg.model}`, cfg: withHandling(r.cfg, settings.handling), record: r.record, stateRef: { current: onGrid(r.cfg, i) }, laneOffsetM: i % 2 ? 2.2 : -2.2 })),
    [rivals, settings.handling]
  );
  const opponents = useMemo(() => (race ? field : []), [race, field]);

  useEffect(() => {
    // A lap on real tyres and one with help are different feats, so each keeps its own best
    setTimer(new LapTimer(`cardissect.best.${slug}${settings.handling === 'real' ? '' : `.${settings.handling}`}`));
  }, [slug, settings.handling]);
  // Handling changed on the move: the lap under way no longer compares
  const handling = useRef(settings.handling);
  useEffect(() => {
    if (handling.current === settings.handling) return;
    handling.current = settings.handling;
    playerRef.current = { ...playerRef.current, lapStarted: false, nextCheckpoint: 0, lapCounts: true };
  }, [settings.handling]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    setSettings((s) => ({ ...s, ...(coarse ? { steerWith: 'wheel', handling: 'assisted' } : {}), ...savedChoices(coarse) }));
    if (q.get('cockpit') === '1') change({ camera: 'cockpit' });
    const tier = q.get('tier');
    if (tier === 'low' || (!tier && coarse)) change({ quality: tier === 'low' ? 'performance' : 'balanced' });
  }, [change]);

  const sound = useDriveSound(audioCfg, settings.sound);
  const reset = useCallback((racing: boolean) => {
    playerRef.current = onGrid(playerCfg, racing ? field.length : 0); // the player starts at the back
    field.forEach((o, i) => { o.stateRef.current = onGrid(o.cfg, i); });
    timeRef.current = 0;
    timer?.drop();
    setFinished(false);
    setPaused(false);
  }, [playerCfg, field, timer]);

  const start = useCallback((racing: boolean) => {
    reset(racing);
    sound.begin();
    // An iPhone forgets its tilt permission between visits and only asks inside a tap
    if (settings.steerWith === 'tilt') void askForTilt().then((ok) => { if (!ok) setSettings((s) => ({ ...s, steerWith: 'wheel' })); });
    setRace(racing);
    setCount(3);
    setStage(racing ? 'count' : 'drive');
    (document.activeElement as HTMLElement | null)?.blur();
  }, [reset, sound, settings.steerWith]);

  useEffect(() => {
    if (stage !== 'count' || paused) return;
    const t = setTimeout(() => (count > 1 ? setCount(count - 1) : setStage('drive')), 950);
    return () => clearTimeout(t);
  }, [stage, count, paused]);

  const backOnTrack = useCallback(() => {
    playerRef.current = putOnTrack(playerRef.current, PROVING_CIRCUIT, race);
    if (!race) timer?.drop();
    setPaused(false);
  }, [race, timer]);

  const nextCamera = useCallback(() => setSettings((s) => ({ ...s, camera: CAMERAS[(CAMERAS.indexOf(s.camera) + 1) % CAMERAS.length] })), []);
  const controls = useDriveInput((k) => {
    if (stage === 'ready') {
      if ((k === 'menu' || (k === 'enter' && !(document.activeElement instanceof HTMLButtonElement))) && fps !== null) start(false);
      return;
    }
    if (k === 'escape' || k === 'p' || k === 'menu') setPaused((p) => !p);
    else if (paused || finished) return;
    else if (k === 'c') nextCamera();
    else if (k === 'r') backOnTrack();
    else if (k === 'm') change({ sound: !settings.sound });
    else if (k === 'u') change({ unit: settings.unit === 'kmh' ? 'mph' : 'kmh' });
  }, settings.steerWith);
  useEffect(() => {
    const hide = () => { if (document.hidden && stage === 'drive') setPaused(true); };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [stage]);

  const camera = stage === 'ready' ? 'cinematic' : settings.camera;
  const { input, read, onTouch, feel } = controls;
  const onFrame = useCallback((dt: number) => {
    read(dt);
    sound.update(playerRef.current, camera === 'cockpit', stage === 'ready' || paused);
    if (stage === 'drive' && !paused) feel(playerRef.current);
    if (playerRef.current.finished && race) setFinished(true);
  }, [read, feel, sound, camera, stage, paused, race]);

  const standings = finished
    ? [{ label: `${playerCfg.make} ${playerCfg.model}`, time: playerRef.current.finishTimeSec, score: playerRef.current.progressScore, me: true },
       ...field.map((o) => ({ label: o.label, time: o.stateRef.current.finishTimeSec, score: o.stateRef.current.progressScore, me: false }))]
        .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || b.score - a.score)
    : [];

  const icon = 'pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(14,13,11,0.45)] text-ivory transition-colors hover:bg-[rgba(14,13,11,0.80)]';
  return (
    <div className="pointer-events-auto relative h-[100dvh] w-full overflow-hidden bg-background" data-stage={stage}>
      <CircuitCanvas
        playerSlug={slug} playerCfg={playerCfg} playerRecord={playerRecord} playerStateRef={playerRef} inputRef={input}
        opponents={opponents} cameraMode={camera} qualityTier={settings.quality} envProfile={settings.light} speedUnit={settings.unit}
        paused={paused || stage === 'ready'} countdownActive={stage === 'count'} totalLaps={race ? settings.laps : 999} difficulty={settings.level}
        raceTimeRef={timeRef} isMultiplayer={false} assisted={settings.handling === 'assisted'} guide={settings.guide && stage !== 'ready'} onFrame={onFrame} onFpsSample={setFps}
      />

      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between p-4 sm:p-5">
        <Link href={`/car/${slug}`} aria-label={`Leave the track, back to the ${playerCfg.model}`} className="pointer-events-auto inline-flex h-11 items-center gap-2.5 rounded-full bg-[rgba(14,13,11,0.45)] px-3.5 font-serif text-lg text-ivory transition-colors hover:bg-[rgba(14,13,11,0.80)]">
          <ArrowLeft size={17} aria-hidden /><span className="hidden sm:inline">{playerCfg.model}</span>
        </Link>
        {stage !== 'ready' && (
          <div className="flex gap-2">
            <button type="button" className={icon} onClick={nextCamera} title={`Camera: ${CAMERA_NAMES[settings.camera]} (C)`} aria-label="Next camera"><Camera size={18} aria-hidden /></button>
            <button type="button" className={`${icon} hidden sm:inline-flex`} onClick={() => change({ sound: !settings.sound })} title="Sound (M)" aria-label={settings.sound ? 'Turn sound off' : 'Turn sound on'}>{settings.sound ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}</button>
            <button type="button" className={icon} onClick={() => setPaused(true)} title="Pause (Esc)" aria-label="Pause"><Pause size={18} aria-hidden /></button>
          </div>
        )}
      </div>

      {stage === 'ready'
        ? <StartPanel make={playerCfg.make} model={playerCfg.model} ready={fps !== null} best={timer?.best?.time ?? null} rivals={field.map((o) => o.label)} settings={settings} touch={touch} pad={pad} onChange={change} onStart={start} />
        : <DrivingHud cfg={playerCfg} stateRef={playerRef} timeRef={timeRef} rivals={opponents} race={race} totalLaps={settings.laps} unit={settings.unit} timer={race ? null : timer} ownDials={camera === 'cockpit'} />}
      {stage !== 'ready' && !paused && !finished && <TouchControls onTouch={onTouch} tilt={settings.steerWith === 'tilt'} />}
      {stage === 'count' && !paused && <p key={count} role="status" className="animate-fade pointer-events-none fixed inset-x-0 top-[30%] z-30 text-center font-serif text-[120px] leading-none text-ivory">{count}</p>}
      {paused && stage !== 'ready' && <PausePanel slug={slug} race={race} fps={fps} settings={settings} touch={touch} pad={pad} onChange={change} onResume={() => setPaused(false)} onTrack={backOnTrack} onRestart={() => start(race)} />}
      {finished && !paused && <FinishPanel slug={slug} place={standings.findIndex((r) => r.me) + 1} total={playerRef.current.finishTimeSec} best={playerRef.current.bestLapSec} rows={standings} onAgain={() => start(true)} onFree={() => start(false)} />}
    </div>
  );
}
