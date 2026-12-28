'use client';

import React from 'react';
import { Camera, Flame, Lightbulb, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { VehicleDynamicState } from '../../driving/vehicleDynamics';
import type { DrivingVehicleConfig } from '../../driving/vehicleConfig';
import type { DriveCameraMode, DriveQualityTier } from './CircuitCanvas';
import { ENVIRONMENT_PROFILES, type EnvironmentProfileId } from '../../driving/environmentProfiles';

interface DrivingHudProps {
  cfg: DrivingVehicleConfig;
  snap: VehicleDynamicState;
  cameraMode: DriveCameraMode;
  qualityTier?: DriveQualityTier;
  envProfile?: EnvironmentProfileId;
  speedUnit?: 'kmh' | 'mph';
  fps?: number | null;
  paused: boolean;
  soundOn: boolean;
  countdownSec: number | null;
  position: number;
  totalCars: number;
  totalLaps: number;
  isRace: boolean;
  raceTimeSec: number;
  onCycleCamera: () => void;
  onCycleQuality?: () => void;
  onCycleEnvironment?: () => void;
  onToggleUnit?: () => void;
  onTogglePause: () => void;
  onReset: () => void;
  onToggleIgnition: () => void;
  onToggleHeadlights: () => void;
  onToggleIndicator?: (dir: -1 | 1) => void;
  onToggleSound: () => void;
  onTouchInput: (patch: Partial<{ throttle: number; brake: number; steer: number; handbrake: boolean }>) => void;
}

const CAM_LABELS: Record<DriveCameraMode, string> = {
  chase: 'Chase',
  cockpit: 'Cockpit',
  close: 'Close',
  hood: 'Hood',
  cinematic: 'Cinema',
};

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

export function DrivingHud({
  cfg,
  snap,
  cameraMode,
  qualityTier = 'high',
  envProfile = 'proving-ground',
  speedUnit = 'kmh',
  fps = null,
  paused,
  soundOn,
  countdownSec,
  position,
  totalCars,
  totalLaps,
  isRace,
  raceTimeSec,
  onCycleCamera,
  onCycleQuality,
  onCycleEnvironment,
  onToggleUnit,
  onTogglePause,
  onReset,
  onToggleIgnition,
  onToggleHeadlights,
  onToggleIndicator,
  onToggleSound,
  onTouchInput,
}: DrivingHudProps) {
  const rpmPct = Math.min(100, Math.round((snap.rpm / Math.max(1, cfg.redlineRPM)) * 100));
  const gearLabel = snap.speedKMH > 1 && snap.throttle < 0.05 && snap.brake > 0.2 ? 'R' : String(snap.gear);
  const displaySpeed = speedUnit === 'mph' ? Math.round(snap.speedKMH * 0.621371) : Math.round(snap.speedKMH);
  const maxDmg = Math.max(snap.damage.front, snap.damage.rear, snap.damage.left, snap.damage.right, snap.damage.suspension);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6 font-sans text-ivory">
      {/* Top status bar: vehicle, race position, lap, timer, quick tools */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto border border-surface-border bg-surface px-3.5 py-2 space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="font-serif text-base text-ivory">{cfg.make} {cfg.model}</span>
            <span className="border border-surface-border px-1.5 py-0.5 font-mono text-[10px] text-stone">
              {cfg.powertrain} · {cfg.drivetrain}
            </span>
          </div>
          <p className="text-[10px] text-stone">
            {cfg.slug === 'porsche-911-gt3-rs-992' ? 'Stand-in body · Estimated handling physics' : 'Illustrative model · Estimated handling physics'}
          </p>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {isRace && (
            <div className="flex items-center gap-3 border border-surface-border bg-surface px-3 py-1.5 font-mono text-xs">
              <span>P{position}/{totalCars}</span>
              <span className="text-stone">Lap {Math.min(snap.lap, totalLaps)}/{totalLaps}</span>
              <span className="text-titanium">{fmtTime(raceTimeSec)}</span>
            </div>
          )}
          <button
            onClick={onCycleCamera}
            className="inline-flex items-center gap-1.5 border border-surface-border bg-surface px-2.5 py-1.5 text-xs hover:border-titanium transition-colors"
            title="Switch camera (C)"
          >
            <Camera size={13} aria-hidden />
            <span>{CAM_LABELS[cameraMode]} (C)</span>
          </button>
          {onCycleEnvironment && (
            <button
              onClick={onCycleEnvironment}
              className="hidden sm:inline-flex items-center gap-1 border border-surface-border bg-surface px-2.5 py-1.5 text-xs hover:border-titanium transition-colors"
              title="Cycle driving environment (Proving / Circuit / Scenic / Studio)"
            >
              <span>{ENVIRONMENT_PROFILES[envProfile]?.label ?? 'Proving'}</span>
            </button>
          )}
          {onCycleQuality && (
            <button
              onClick={onCycleQuality}
              className="hidden sm:inline-flex items-center gap-1.5 border border-surface-border bg-surface px-2.5 py-1.5 text-xs hover:border-titanium transition-colors"
              title="Cycle visual quality preset"
            >
              <span>{qualityTier === 'high' ? 'High' : qualityTier === 'balanced' ? 'Balanced' : 'Perf'}</span>
              {fps !== null && <span className="font-mono text-[10px] text-stone">{fps} fps</span>}
            </button>
          )}
          <button
            onClick={onToggleSound}
            className="inline-flex items-center gap-1 border border-surface-border bg-surface px-2.5 py-1.5 text-xs hover:border-titanium transition-colors"
            title="Toggle synthesized engine sound"
          >
            {soundOn ? <Volume2 size={13} aria-hidden /> : <VolumeX size={13} aria-hidden />}
            <span>{soundOn ? 'Sound' : 'Muted'}</span>
          </button>
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1 border border-surface-border bg-surface px-2.5 py-1.5 text-xs hover:border-titanium transition-colors"
            title="Reset to track (R)"
          >
            <RotateCcw size={13} aria-hidden />
            <span className="hidden sm:inline">Reset (R)</span>
          </button>
          <button
            onClick={onTogglePause}
            className="inline-flex items-center gap-1 border border-surface-border bg-surface px-2.5 py-1.5 text-xs hover:border-titanium transition-colors"
            title="Pause (Esc)"
          >
            {paused ? <Play size={13} aria-hidden /> : <Pause size={13} aria-hidden />}
            <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>
      </div>

      {/* Race start countdown */}
      {countdownSec !== null && countdownSec > 0 && (
        <div className="self-center border border-titanium bg-surface px-8 py-4 text-center">
          <div className="font-mono text-4xl text-ivory">{countdownSec}</div>
          <div className="text-[11px] text-stone uppercase tracking-widest mt-1">Starting grid</div>
        </div>
      )}

      {/* Bottom cluster: touch controls on narrow screens + precision instruments */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-3">
        {/* Touch controls (shown on touch / small screens) */}
        <div className="pointer-events-auto flex sm:hidden items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              onPointerDown={() => onTouchInput({ steer: 1 })}
              onPointerUp={() => onTouchInput({ steer: 0 })}
              onPointerLeave={() => onTouchInput({ steer: 0 })}
              className="border border-surface-border bg-surface px-4 py-3 font-mono text-sm"
            >
              Left
            </button>
            <button
              onPointerDown={() => onTouchInput({ steer: -1 })}
              onPointerUp={() => onTouchInput({ steer: 0 })}
              onPointerLeave={() => onTouchInput({ steer: 0 })}
              className="border border-surface-border bg-surface px-4 py-3 font-mono text-sm"
            >
              Right
            </button>
          </div>
          <div className="flex gap-1.5">
            <button
              onPointerDown={() => onTouchInput({ brake: 1 })}
              onPointerUp={() => onTouchInput({ brake: 0 })}
              onPointerLeave={() => onTouchInput({ brake: 0 })}
              className="border border-surface-border bg-surface px-3.5 py-3 font-mono text-sm"
            >
              Brake
            </button>
            <button
              onPointerDown={() => onTouchInput({ throttle: 1 })}
              onPointerUp={() => onTouchInput({ throttle: 0 })}
              onPointerLeave={() => onTouchInput({ throttle: 0 })}
              className="border border-titanium bg-surface-elevated px-4 py-3 font-mono text-sm"
            >
              Drive
            </button>
          </div>
        </div>

        {cameraMode !== 'cockpit' ? (
          <div className="hidden sm:block pointer-events-auto border border-surface-border/70 bg-surface/85 px-2.5 py-1 font-mono text-[10px] text-stone">
            WASD · Space · C · R · Esc
          </div>
        ) : (
          <div className="hidden sm:block" />
        )}

        {/* Driver Instruments Cluster */}
        <div className="pointer-events-auto border border-surface-border bg-surface px-4 py-3 w-full sm:w-80 space-y-2">
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-3xl text-ivory">{displaySpeed}</span>
              <button
                type="button"
                onClick={onToggleUnit}
                className="font-mono text-[11px] text-stone hover:text-ivory"
                title="Toggle km/h / mph (U)"
              >
                {speedUnit === 'mph' ? 'mph' : 'km/h'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="border border-titanium bg-surface-elevated px-2 py-0.5 font-mono text-sm text-ivory">
                {cfg.powertrain === 'EV' ? (snap.brake > 0.3 && snap.speedKMH < 2 ? 'R' : 'D') : `G${gearLabel}`}
              </span>
              <span className="font-mono text-xs text-stone">{Math.round(snap.rpm).toLocaleString()} rpm</span>
            </div>
          </div>

          <div className="h-1.5 w-full bg-surface-elevated border border-surface-border overflow-hidden">
            <div
              className={`h-full transition-all duration-75 ${rpmPct >= 88 ? 'bg-ivory' : 'bg-titanium'}`}
              style={{ width: `${rpmPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
            <button
              onClick={onToggleIgnition}
              className={`inline-flex items-center gap-1 border px-2 py-0.5 transition-colors ${
                snap.engineRunning ? 'border-titanium bg-surface-elevated text-ivory' : 'border-surface-border text-stone'
              }`}
            >
              <Flame size={11} aria-hidden />
              <span>{snap.engineRunning ? 'Ignition on' : 'Start engine'}</span>
            </button>
            <button
              onClick={onToggleHeadlights}
              className={`inline-flex items-center gap-1 border px-2 py-0.5 transition-colors ${
                snap.headlightsOn ? 'border-titanium bg-surface-elevated text-ivory' : 'border-surface-border text-stone'
              }`}
            >
              <Lightbulb size={11} aria-hidden />
              <span>Lights</span>
            </button>
            {onToggleIndicator && (
              <div className="inline-flex items-center gap-1">
                <button
                  onClick={() => onToggleIndicator(-1)}
                  title="Left indicator (Q)"
                  className={`border px-1.5 py-0.5 font-mono transition-colors ${
                    snap.indicators === -1 ? 'border-ivory bg-surface-elevated text-ivory' : 'border-surface-border text-stone'
                  }`}
                >
                  ◀
                </button>
                <button
                  onClick={() => onToggleIndicator(1)}
                  title="Right indicator (E)"
                  className={`border px-1.5 py-0.5 font-mono transition-colors ${
                    snap.indicators === 1 ? 'border-ivory bg-surface-elevated text-ivory' : 'border-surface-border text-stone'
                  }`}
                >
                  ▶
                </button>
              </div>
            )}
            <span className={`font-mono text-[10px] ${snap.handbrake ? 'text-ivory' : 'text-stone'}`}>
              {snap.handbrake ? 'PARK BRAKE' : snap.bestLapSec ? `Best ${fmtTime(snap.bestLapSec)}` : `${(snap.distanceM / 1000).toFixed(2)} km`}
            </span>
          </div>
          {maxDmg > 0.05 && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-surface-border font-mono text-[10px] text-stone">
              <span>DMG</span>
              <span>F:{Math.round(snap.damage.front * 100)}%</span>
              <span>R:{Math.round(snap.damage.rear * 100)}%</span>
              <span>S:{Math.round(snap.damage.suspension * 100)}%</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
