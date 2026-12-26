'use client';

import React, { useEffect, useState } from 'react';
import { useSimulationStore, RunMode } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import {
  EngineAcousticSynthesizer,
  EngineAcousticProfile,
  AcousticListeningMode,
  DopplerState,
  ENGINE_PROFILES_META,
} from '../simulation/EngineAcousticSynthesizer';
import { TelemetryGraphHUD } from './TelemetryGraphHUD';
import { SuspensionMetrologyHUD } from './SuspensionMetrologyHUD';
import { ThermalDynamicsHUD } from './ThermalDynamicsHUD';
import { AeroDynamicsHUD } from './AeroDynamicsHUD';
import { AdaptiveInstrumentCluster } from './AdaptiveInstrumentCluster';
import {
  Gauge,
  Activity,
  Flame,
  Wind,
  Disc,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Radio,
  Zap,
  ChevronDown,
  ChevronUp,
  Sliders,
  DoorOpen,
  DoorClosed,
  ArrowUpDown,
  Shield,
  Layers,
} from 'lucide-react';

// Real-Time Acoustic Harmonics Spectrum Visualizer (FFT Bars) with Stereo Balance
function AcousticSpectrumHUD({
  audioEnabled,
  flybyState,
  listeningMode,
}: {
  audioEnabled: boolean;
  flybyState: DopplerState | null;
  listeningMode: AcousticListeningMode;
}) {
  const [frequencies, setFrequencies] = useState<number[]>(new Array(16).fill(0));

  useEffect(() => {
    if (!audioEnabled) {
      setFrequencies(new Array(16).fill(0));
      return;
    }
    const synth = EngineAcousticSynthesizer.getInstance();
    const dataArray = new Uint8Array(32);
    let animId: number;

    const tick = () => {
      synth.getByteFrequencyData(dataArray);
      const bins = [];
      for (let i = 0; i < 16; i++) {
        bins.push(dataArray[i] || 0);
      }
      setFrequencies(bins);
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [audioEnabled]);

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-end gap-0.5 h-4 px-1 py-0.5">
        {frequencies.map((val, idx) => {
          const heightPct = Math.max(12, (val / 255) * 100);
          return (
            <div
              key={idx}
              className={`w-1 rounded-t-xs transition-all duration-75 ${
                idx > 12 ? 'bg-amber-400' : idx > 8 ? 'bg-sky-400' : 'bg-cyan-400'
              }`}
              style={{ height: `${heightPct}%` }}
            />
          );
        })}
      </div>
      {listeningMode === 'trackside' && flybyState && (
        <span
          className={`text-[8px] font-bold px-1 rounded transition-all ${
            flybyState.pitchShiftPct > 0
              ? 'text-sky-400 bg-sky-950/80 border border-sky-500/40'
              : 'text-amber-400 bg-amber-950/80 border border-amber-500/40'
          }`}
        >
          {flybyState.pitchShiftPct > 0
            ? `+${flybyState.pitchShiftPct.toFixed(0)}%`
            : `${flybyState.pitchShiftPct.toFixed(0)}%`}
        </span>
      )}
    </div>
  );
}

export function DriversSeat() {
  const {
    runMode,
    setRunMode,
    timelineT,
    setTimelineT,
    isPlaying,
    togglePlay,
    audioEnabled,
    toggleAudio,
    telemetry,
  } = useSimulationStore();

  const { unitSystem } = useUIStore();

  // Speed conversion
  const displaySpeed =
    unitSystem === 'us'
      ? Math.round(telemetry.speedKMH * 0.621371)
      : telemetry.speedKMH;
  const speedUnit = unitSystem === 'us' ? 'MPH' : 'KM/H';

  const { vehicleData } = useVehicleStore();

  const [soundboardOpen, setSoundboardOpen] = useState(false);
  const [activeProfile, setActiveProfile] = useState<EngineAcousticProfile | null>(null);
  const [isFreeRevving, setIsFreeRevving] = useState(false);
  const [revRPM, setRevRPM] = useState<number | null>(null);
  const [listeningMode, setListeningMode] = useState<AcousticListeningMode>('cockpit');
  const [flybyActive, setFlybyActive] = useState(false);
  const [flybyState, setFlybyState] = useState<DopplerState | null>(null);

  const handleToggleListeningMode = (mode: AcousticListeningMode) => {
    setListeningMode(mode);
    const s = EngineAcousticSynthesizer.getInstance();
    s.setListeningMode(mode);
    if (mode === 'cockpit') {
      setFlybyActive(false);
      setFlybyState(null);
    }
  };

  const handleTriggerFlyby = () => {
    if (!audioEnabled) toggleAudio();
    setListeningMode('trackside');
    setFlybyActive(true);
    const s = EngineAcousticSynthesizer.getInstance();
    const speed = vehicleData?.performance?.topSpeedKMH?.value
      ? Math.min(330, Math.max(240, vehicleData.performance.topSpeedKMH.value * 0.9))
      : 295;

    s.triggerFlyby(
      speed,
      vehicleData,
      (state) => {
        setFlybyState({ ...state });
      },
      () => {
        setFlybyActive(false);
        setFlybyState(null);
      }
    );
  };

  const synth = EngineAcousticSynthesizer.getInstance();
  const detectedProfile = synth.detectProfile(vehicleData);
  const effectiveProfile = activeProfile || detectedProfile;

  // Free revving dynamic acceleration & deceleration loop
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const dt = Math.min(0.05, (currentTime - lastTime) / 1000);
      lastTime = currentTime;

      setRevRPM((prev) => {
        const baseline = telemetry.engineRPM;
        if (isFreeRevving) {
          const current = prev !== null ? prev : baseline;
          const target = 8900;
          const next = Math.min(target, current + dt * 13500);
          return next;
        } else if (prev !== null) {
          const next = prev - dt * 8000;
          if (next <= baseline) {
            return null;
          }
          return next;
        }
        return null;
      });

      if (isFreeRevving || revRPM !== null) {
        animId = requestAnimationFrame(loop);
      }
    };

    if (isFreeRevving || revRPM !== null) {
      animId = requestAnimationFrame(loop);
    }
    return () => cancelAnimationFrame(animId);
  }, [isFreeRevving, revRPM, telemetry.engineRPM]);

  const displayRPM = revRPM !== null ? Math.round(revRPM) : telemetry.engineRPM;

  // Universal Web Audio Procedural Engine Acoustic Synthesizer
  useEffect(() => {
    const s = EngineAcousticSynthesizer.getInstance();
    if (audioEnabled) {
      s.start(vehicleData);
      if (activeProfile) s.reconfigureProfile(activeProfile);
    } else {
      s.stop();
    }
  }, [audioEnabled, vehicleData, activeProfile]);

  // Modulate engine pitch, boost, throttle and filter from simulation telemetry or free-rev
  useEffect(() => {
    if (audioEnabled) {
      const s = EngineAcousticSynthesizer.getInstance();
      const accelG = isFreeRevving ? 0.85 : telemetry.accelG;
      const boost = isFreeRevving ? Math.min(1.8, ((displayRPM - 1000) / 8000) * 1.5) : telemetry.boostBar;
      s.update(
        displayRPM,
        isFreeRevving ? 0 : telemetry.speedKMH,
        boost,
        accelG,
        vehicleData
      );
    }
  }, [audioEnabled, displayRPM, isFreeRevving, telemetry.speedKMH, telemetry.boostBar, telemetry.accelG, vehicleData]);

  // Keyboard shortcut R for revving
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'r' && !e.repeat) {
        if (!audioEnabled) toggleAudio();
        setIsFreeRevving(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') {
        setIsFreeRevving(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [audioEnabled, toggleAudio]);

  const startRev = () => {
    if (!audioEnabled) toggleAudio();
    setIsFreeRevving(true);
  };

  const stopRev = () => {
    setIsFreeRevving(false);
  };

  const handleBurstRev = () => {
    if (!audioEnabled) toggleAudio();
    setIsFreeRevving(true);
    setTimeout(() => {
      setIsFreeRevving(false);
    }, 1500);
  };

  const handleSelectProfile = (p: EngineAcousticProfile | null) => {
    setActiveProfile(p);
    synth.setProfileOverride(p);
  };

  // Tachometer needle angle calculation:
  // 0 RPM -> -135 deg; 10,000 RPM -> +135 deg (270 deg total sweep)
  const rpmRatio = Math.min(1.0, displayRPM / 10000);
  const needleAngleDeg = -135 + rpmRatio * 270;

  // G-G Plot positions: clamped -2G to +2G inside 120px box
  const ggCenterX = 60;
  const ggCenterY = 60;
  const ggScale = 24; // 24px per G
  const ballX = Math.max(10, Math.min(110, ggCenterX + telemetry.lateralG * ggScale));
  const ballY = Math.max(10, Math.min(110, ggCenterY - telemetry.accelG * ggScale));

  // G-G Friction Trail History (14 points trace for dynamic friction circle analysis)
  const [ggTrail, setGgTrail] = useState<{ x: number; y: number }[]>([]);

  useEffect(() => {
    setGgTrail((prev) => {
      const next = [...prev, { x: ballX, y: ballY }];
      return next.length > 14 ? next.slice(next.length - 14) : next;
    });
  }, [ballX, ballY]);

  const ALL_PROFILES: { id: EngineAcousticProfile; label: string }[] = [
    { id: 'boxer6', label: 'Flat-6' },
    { id: 'v12', label: 'V12 65°' },
    { id: 'v10', label: 'V10 Screamer' },
    { id: 'v8', label: 'V8 Flat-Plane' },
    { id: 'w16', label: 'W16 Quad-Turbo' },
    { id: 'v16', label: 'V16 Cosworth' },
    { id: 'i6', label: 'Inline-6' },
    { id: 'v6', label: 'V6 Hybrid' },
    { id: 'ev', label: 'EV Inverter' },
  ];

  return (
    <div className="w-full h-full flex flex-col justify-between p-4 lg:p-8 bg-background/95 backdrop-blur-md font-mono select-none overflow-y-auto">
      {/* 1. TOP RUN MODE SELECTOR & STATUS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-4">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-ivory-dim">
            TELEMETRY RUN:
          </span>
          <div className="flex items-center gap-1 bg-surface-elevated p-1 rounded border border-surface-border">
            {[
              { id: 'standing_start' as RunMode, label: '0–Vmax (Launch)' },
              { id: 'braking_100_0' as RunMode, label: '100–0 Emergency Stop' },
              { id: 'circuit_lap' as RunMode, label: 'Circuit Handling Lap' },
            ].map((mode) => (
              <button
                key={mode.id}
                onClick={() => setRunMode(mode.id)}
                className={`px-3 py-1 text-[10px] uppercase tracking-wider rounded transition-all ${
                  runMode === mode.id
                    ? 'bg-titanium text-background font-semibold shadow-sm'
                    : 'text-ivory-muted hover:text-ivory'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* DRS & Audio Controls */}
        <div className="flex items-center gap-3">
          <div
            className={`px-2.5 py-1 text-[10px] uppercase font-bold rounded border tracking-wider flex items-center gap-1.5 ${
              telemetry.drsActive
                ? 'bg-emerald-950/80 border-emerald-500 text-emerald-400'
                : 'bg-surface-elevated border-surface-border text-ivory-dim'
            }`}
          >
            <Wind size={12} />
            {telemetry.drsActive ? 'DRS ACTIVE (0° LOW DRAG)' : `WING: ${telemetry.activeAeroWingDeg}°`}
          </div>

          {/* Soundboard Selector Toggle */}
          <button
            onClick={() => setSoundboardOpen(!soundboardOpen)}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-[10px] uppercase tracking-wider rounded border transition-all ${
              soundboardOpen
                ? 'bg-titanium text-background font-bold shadow-sm'
                : 'bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory'
            }`}
            title="Acoustic Dyno & Firing-Order Soundboard"
          >
            <Radio size={12} />
            <span>SOUNDBOARD</span>
            {soundboardOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>

          {/* Acoustic Harmonics Spectrum Visualizer */}
          {audioEnabled && (
            <div className="flex items-center gap-1.5 px-2 py-1 bg-surface-elevated/90 rounded border border-surface-border shadow-inner">
              <span className="text-[8px] text-ivory-dim uppercase tracking-wider">FFT:</span>
              <AcousticSpectrumHUD
                audioEnabled={audioEnabled}
                flybyState={flybyState}
                listeningMode={listeningMode}
              />
            </div>
          )}

          <button
            onClick={toggleAudio}
            className={`p-2 rounded border transition-all ${
              audioEnabled
                ? 'border-titanium bg-surface-elevated text-titanium-bright'
                : 'border-surface-border text-ivory-muted hover:text-ivory'
            }`}
            title="Engine Sound Synthesizer"
          >
            {audioEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </div>

      {/* 1.5 EXPANDABLE POWERTRAIN HARMONICS SOUNDBOARD */}
      {soundboardOpen && (
        <div className="mt-3 p-3.5 bg-surface/90 border border-titanium/40 rounded-lg space-y-3 shadow-2xl transition-all">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/60 pb-2">
            <div className="flex items-center gap-2">
              <Radio size={13} className="text-titanium-bright" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-ivory">
                POWERTRAIN ACOUSTIC BENCH & HARMONICS SYNTHESIZER
              </span>
              <span className="text-[9px] text-ivory-dim">
                (Real-time additive multi-oscillator firing order harmonics)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleBurstRev}
                className="flex items-center gap-1 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded bg-amber-500/20 border border-amber-400 text-amber-300 hover:bg-amber-500/30 transition-all shadow-sm"
              >
                <Zap size={11} />
                <span>BURST REV TO REDLINE</span>
              </button>
            </div>
          </div>

          {/* Architecture Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => handleSelectProfile(null)}
              className={`px-2.5 py-1 text-[9px] uppercase tracking-wider rounded border transition-all ${
                activeProfile === null
                  ? 'bg-titanium text-background font-bold border-titanium shadow-sm'
                  : 'bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory'
              }`}
            >
              AUTO ({detectedProfile.toUpperCase()})
            </button>
            {ALL_PROFILES.map((p) => {
              const isSelected = activeProfile === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => handleSelectProfile(p.id)}
                  className={`px-2.5 py-1 text-[9px] uppercase tracking-wider rounded border transition-all ${
                    isSelected
                      ? 'bg-titanium text-background font-bold border-titanium shadow-sm'
                      : 'bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Acoustic Perspective Tabs (Cockpit vs Trackside Doppler) */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-elevated/70 p-1.5 rounded border border-surface-border">
            <div className="flex items-center gap-1">
              <span className="text-[9px] uppercase tracking-wider text-ivory-dim mr-1">
                ACOUSTIC PERSPECTIVE:
              </span>
              <button
                onClick={() => handleToggleListeningMode('cockpit')}
                className={`px-2.5 py-1 text-[9px] uppercase tracking-wider rounded transition-all ${
                  listeningMode === 'cockpit'
                    ? 'bg-titanium text-background font-bold shadow-sm'
                    : 'text-ivory-muted hover:text-ivory'
                }`}
              >
                Cockpit Onboard
              </button>
              <button
                onClick={() => handleToggleListeningMode('trackside')}
                className={`px-2.5 py-1 text-[9px] uppercase tracking-wider rounded transition-all ${
                  listeningMode === 'trackside'
                    ? 'bg-titanium text-background font-bold shadow-sm'
                    : 'text-ivory-muted hover:text-ivory'
                }`}
              >
                Trackside Flyby (Doppler)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleTriggerFlyby}
                disabled={flybyActive}
                className={`flex items-center gap-1 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider rounded border transition-all ${
                  flybyActive
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                    : 'bg-amber-500/20 border border-amber-400 text-amber-300 hover:bg-amber-500/30'
                }`}
              >
                <Zap size={11} />
                <span>{flybyActive ? 'FLYBY PASS IN PROGRESS...' : 'TRIGGER 295 KM/H FLYBY'}</span>
              </button>
            </div>
          </div>

          {/* Dynamic Trackside Doppler Flyby Telemetry Panel */}
          {listeningMode === 'trackside' && (
            <div className="p-3 bg-surface-elevated/90 border border-titanium/50 rounded-lg space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/60 pb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase text-titanium-bright tracking-wider">
                    TRACKSIDE ACOUSTIC METROLOGY & DOPPLER FREQUENCY SHIFT
                  </span>
                  <span
                    className={`text-[8px] px-1.5 py-0.5 rounded font-bold uppercase ${
                      flybyActive
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                        : 'bg-surface text-ivory-dim border border-surface-border'
                    }`}
                  >
                    {flybyActive ? 'RUNNING FLYBY' : 'STANDBY'}
                  </span>
                </div>
                <span className="text-[8px] text-ivory-dim">
                  Acoustic baseline: 6.0m lateral offset • Speed of sound c = 343.2 m/s
                </span>
              </div>

              {/* Real-Time Doppler Telemetry Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[9px]">
                <div className="bg-surface/80 p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim uppercase block">LONGITUDINAL POS</span>
                  <span className="text-ivory font-bold text-[11px]">
                    {flybyState
                      ? `${flybyState.distanceX > 0 ? '+' : ''}${flybyState.distanceX.toFixed(1)} m`
                      : '±0.0 m'}
                  </span>
                  <span className="text-[8px] text-ivory-dim block">
                    {flybyState
                      ? flybyState.distanceX < -5
                        ? 'APPROACHING'
                        : flybyState.distanceX > 5
                        ? 'RECEDING'
                        : 'AT CPA (0m)'
                      : 'AT CENTERLINE'}
                  </span>
                </div>

                <div className="bg-surface/80 p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim uppercase block">DOPPLER PITCH SHIFT</span>
                  <span
                    className={`font-bold text-[11px] ${
                      flybyState && flybyState.pitchShiftPct > 5
                        ? 'text-sky-400'
                        : flybyState && flybyState.pitchShiftPct < -5
                        ? 'text-amber-400'
                        : 'text-ivory'
                    }`}
                  >
                    {flybyState
                      ? `${flybyState.pitchShiftPct > 0 ? '+' : ''}${flybyState.pitchShiftPct.toFixed(1)}%`
                      : '0.0%'}
                  </span>
                  <span className="text-[8px] text-ivory-dim block">
                    {flybyState
                      ? `${flybyState.dopplerMultiplier.toFixed(3)}x FREQ`
                      : '1.000x FREQ'}
                  </span>
                </div>

                <div className="bg-surface/80 p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim uppercase block">SPATIAL STEREO PAN</span>
                  <span className="text-ivory font-bold text-[11px]">
                    {flybyState
                      ? flybyState.stereoPan < -0.1
                        ? `LEFT (${Math.abs(Math.round(flybyState.stereoPan * 100))}%)`
                        : flybyState.stereoPan > 0.1
                        ? `RIGHT (${Math.round(flybyState.stereoPan * 100)}%)`
                        : 'CENTER'
                      : 'CENTER (0%)'}
                  </span>
                  <div className="w-full bg-surface-border h-1.5 rounded-full overflow-hidden mt-1 relative">
                    <div
                      className="absolute top-0 bottom-0 w-2 bg-titanium-bright rounded-full transition-all duration-75"
                      style={{
                        left: `${(((flybyState?.stereoPan ?? 0) + 1) / 2) * 100}%`,
                        transform: 'translateX(-50%)',
                      }}
                    />
                  </div>
                </div>

                <div className="bg-surface/80 p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim uppercase block">DISTANCE ATTENUATION</span>
                  <span className="text-titanium-bright font-bold text-[11px]">
                    {flybyState
                      ? `${Math.round(flybyState.attenuationGain * 100)}%`
                      : '100%'}
                  </span>
                  <span className="text-[8px] text-ivory-dim block">
                    {flybyState
                      ? `${flybyState.distanceTotal.toFixed(1)} m TOTAL`
                      : '6.0 m BASELINE'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Active Profile Metadata Card */}
          <div className="bg-surface-elevated/80 border border-surface-border p-2.5 rounded flex flex-wrap items-center justify-between gap-3 text-[10px]">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-bold text-titanium-bright uppercase">
                  {ENGINE_PROFILES_META[effectiveProfile]?.name || effectiveProfile}
                </span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-surface border border-surface-border text-ivory-dim">
                  {ENGINE_PROFILES_META[effectiveProfile]?.cylinders}
                </span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-950/60 border border-red-500/40 text-red-400">
                  REDLINE: {ENGINE_PROFILES_META[effectiveProfile]?.redline}
                </span>
              </div>
              <p className="text-[9px] text-ivory-muted">
                {ENGINE_PROFILES_META[effectiveProfile]?.desc}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[9px] text-ivory-dim">
                HOLD <kbd className="px-1 py-0.5 rounded bg-surface border border-surface-border text-ivory">R</kbd> OR USE BUTTON BELOW TO REV
              </span>
            </div>
          </div>

          {/* Mechanical & Kinematic Closures Acoustics Soundboard */}
          <div className="bg-surface-elevated/70 border border-amber-500/30 p-2.5 rounded space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/60 pb-1.5">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                  <Sliders size={10} />
                </span>
                <span className="text-[10px] font-bold uppercase text-amber-300 tracking-wider">
                  MECHANICAL & KINEMATIC CLOSURES ACOUSTICS
                </span>
                <span className="text-[8px] text-ivory-dim">
                  (Pure procedural Web Audio oscillator sweeps & noise bursts)
                </span>
              </div>
              <span className="text-[8px] text-amber-400/80 font-bold uppercase">
                {audioEnabled ? 'ACOUSTICS ACTIVE' : 'PRESS TO AUDITION'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5 text-[9px]">
              <button
                onClick={() => {
                  if (!audioEnabled) toggleAudio();
                  synth.playDoorLatchSound(false);
                }}
                className="p-1.5 rounded bg-surface hover:bg-surface-elevated border border-surface-border hover:border-amber-500/50 text-left transition-all group"
              >
                <div className="flex items-center gap-1 text-amber-400 group-hover:text-amber-300 font-bold mb-0.5">
                  <DoorClosed size={11} /> Door Latch Close
                </div>
                <div className="text-[8px] text-ivory-dim leading-tight">
                  Coachbuilt vault heavy thunk (52Hz sub)
                </div>
              </button>

              <button
                onClick={() => {
                  if (!audioEnabled) toggleAudio();
                  synth.playDoorLatchSound(true);
                }}
                className="p-1.5 rounded bg-surface hover:bg-surface-elevated border border-surface-border hover:border-amber-500/50 text-left transition-all group"
              >
                <div className="flex items-center gap-1 text-amber-400 group-hover:text-amber-300 font-bold mb-0.5">
                  <DoorOpen size={11} /> Door Unlatch
                </div>
                <div className="text-[8px] text-ivory-dim leading-tight">
                  Striker release pin ping + carbon friction
                </div>
              </button>

              <button
                onClick={() => {
                  if (!audioEnabled) toggleAudio();
                  synth.playBonnetReleaseSound(true);
                }}
                className="p-1.5 rounded bg-surface hover:bg-surface-elevated border border-surface-border hover:border-cyan-500/50 text-left transition-all group"
              >
                <div className="flex items-center gap-1 text-cyan-400 group-hover:text-cyan-300 font-bold mb-0.5">
                  <Shield size={11} /> Frunk Release
                </div>
                <div className="text-[8px] text-ivory-dim leading-tight">
                  Metallic pop & pneumatic gas strut hiss
                </div>
              </button>

              <button
                onClick={() => {
                  if (!audioEnabled) toggleAudio();
                  synth.playEngineDecklidSound(false);
                }}
                className="p-1.5 rounded bg-surface hover:bg-surface-elevated border border-surface-border hover:border-emerald-500/50 text-left transition-all group"
              >
                <div className="flex items-center gap-1 text-emerald-400 group-hover:text-emerald-300 font-bold mb-0.5">
                  <Layers size={11} /> Decklid Clasp
                </div>
                <div className="text-[8px] text-ivory-dim leading-tight">
                  Dual rotary latch snap & carbon lock
                </div>
              </button>

              <button
                onClick={() => {
                  if (!audioEnabled) toggleAudio();
                  synth.playWingServoSound();
                }}
                className="p-1.5 rounded bg-surface hover:bg-surface-elevated border border-surface-border hover:border-sky-500/50 text-left transition-all group"
              >
                <div className="flex items-center gap-1 text-sky-400 group-hover:text-sky-300 font-bold mb-0.5">
                  <Wind size={11} /> Wing Stepper
                </div>
                <div className="text-[8px] text-ivory-dim leading-tight">
                  High-rev stepper whine & locking detent
                </div>
              </button>

              <button
                onClick={() => {
                  if (!audioEnabled) toggleAudio();
                  synth.playHydraulicLiftSound('lift');
                }}
                className="p-1.5 rounded bg-surface hover:bg-surface-elevated border border-surface-border hover:border-emerald-500/50 text-left transition-all group"
              >
                <div className="flex items-center gap-1 text-emerald-400 group-hover:text-emerald-300 font-bold mb-0.5">
                  <ArrowUpDown size={11} /> Hydraulic Lift
                </div>
                <div className="text-[8px] text-ivory-dim leading-tight">
                  12V pump motor buzz + relief hiss
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. ADAPTIVE VEHICLE CHARACTER INSTRUMENT COCKPIT CLUSTER */}
      <AdaptiveInstrumentCluster
        currentVehicle={vehicleData}
        telemetry={telemetry}
        displaySpeed={displaySpeed}
        speedUnit={speedUnit}
        displayRPM={displayRPM}
        needleAngleDeg={needleAngleDeg}
        isFreeRevving={isFreeRevving}
        startRev={startRev}
        stopRev={stopRev}
        ggTrail={ggTrail}
        ballX={ballX}
        ballY={ballY}
      />

      {/* 2.5 INTERACTIVE DYNO, RUN, AERO, SUSPENSION & THERMAL TELEMETRY */}
      <div className="pt-2 space-y-4">
        <TelemetryGraphHUD />
        <SuspensionMetrologyHUD />
        <ThermalDynamicsHUD />
        <AeroDynamicsHUD />
      </div>

      {/* 3. BOTTOM SCRUBBABLE TIMELINE WITH TRANSPORT CONTROLS */}
      <div className="border-t border-surface-border pt-4 flex items-center gap-4">
        <button
          onClick={togglePlay}
          className="w-9 h-9 rounded-full border border-surface-border bg-surface-elevated flex items-center justify-center text-ivory hover:border-titanium transition-all shrink-0"
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} className="ml-0.5" />}
        </button>

        <button
          onClick={() => setTimelineT(0)}
          className="p-2 rounded border border-surface-border text-ivory-muted hover:text-ivory shrink-0"
          title="Restart Run"
        >
          <RotateCcw size={13} />
        </button>

        <div className="flex-1 flex flex-col gap-1">
          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={timelineT}
            onChange={(e) => setTimelineT(parseFloat(e.target.value))}
            className="w-full accent-titanium-bright cursor-pointer h-2 bg-surface-elevated rounded"
          />
          <div className="flex justify-between text-[9px] text-ivory-dim uppercase">
            <span>T+0.0s (Launch)</span>
            <span>Progress: {(timelineT * 100).toFixed(0)}%</span>
            <span>T+32.4s (Vmax)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
