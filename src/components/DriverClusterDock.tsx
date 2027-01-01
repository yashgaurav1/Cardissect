'use client';

import { RunSourceNote } from './RunSourceNote';
import React from 'react';
import { useSimulationStore, RunMode } from '../stores/simulationStore';
import { Play, Pause, RotateCcw, X, Gauge, Wind } from 'lucide-react';

interface DriverClusterDockProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DriverClusterDock({ isOpen, onClose }: DriverClusterDockProps) {
  const simStore = useSimulationStore();
  const {
    runMode,
    setRunMode,
    timelineT,
    setTimelineT,
    isPlaying,
    togglePlay,
  } = simStore;
  const runMetrics = simStore.telemetry;

  if (!isOpen) return null;

  const rpm = Math.round(runMetrics?.engineRPM || 850);
  const speed = Math.round(runMetrics?.speedKMH || 0);
  const gear = runMetrics?.activeGear || 1;
  const accelG = runMetrics?.accelG || 0;
  const pitchDeg = runMetrics?.pitchDeg || 0;
  const drsActive = runMetrics?.drsActive || false;
  const wingDeg = Math.round(runMetrics?.activeAeroWingDeg || 12);

  const rpmRatio = Math.min(1, Math.max(0, (rpm - 0) / 9000));
  const needleRotation = -120 + rpmRatio * 240;

  const modes: { id: RunMode; label: string; desc: string }[] = [
    { id: 'standing_start', label: 'Standing Start', desc: '0 to 296 km/h top speed run' },
    { id: 'braking_100_0', label: '100 to 0', desc: 'PCCB threshold deceleration' },
    { id: 'circuit_lap', label: 'Generic Lap', desc: 'Dynamic circuit lap profile' },
  ];

  return (
    <div
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-full max-w-2xl px-4 pointer-events-auto select-none"
      aria-label="Driver cockpit instrumentation"
    >
      <div className="bg-surface border border-surface-border rounded-xs p-4 sm:p-5 font-mono text-xs space-y-4">
        {/* Header: Mode Selector & Close */}
        <div className="flex items-center justify-between border-b border-surface-border pb-3">
          <div className="flex items-center gap-2">
            <Gauge size={13} className="text-titanium" />
            <span className="font-mono text-xs uppercase tracking-wider text-ivory font-semibold">
              Driver&apos;s Seat · 911 GT3 RS
            </span>
          </div>
          <RunSourceNote className="mt-1" />

          <div className="flex items-center gap-1.5">
            {/* Run Mode Selector */}
            <div className="flex items-center bg-surface-elevated border border-surface-border rounded-xs p-0.5">
              {modes.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setRunMode(m.id)}
                  className={`px-2.5 py-1 text-[12px] rounded-xs transition-colors ${
                    runMode === m.id
                      ? 'bg-surface border border-surface-active text-titanium font-semibold'
                      : 'text-ivory-muted hover:text-ivory'
                  }`}
                  title={m.desc}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              onClick={onClose}
              className="text-ivory-muted hover:text-ivory p-1 rounded-xs transition-colors ml-1"
              aria-label="Close cluster"
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* Primary Gauges */}
        <div className="grid grid-cols-3 gap-3 items-center py-1">
          {/* Left: Speed & Pitch */}
          <div className="text-center space-y-1 bg-surface-elevated border border-surface-border rounded-xs p-3">
            <span className="text-[12px] uppercase text-ivory-muted tracking-wider block">Vehicle Speed</span>
            <div className="text-3xl font-serif text-ivory tabular-nums leading-none">
              {speed}
            </div>
            <span className="text-[12px] text-ivory-muted block">km/h</span>
            <div className="text-[12px] text-ivory-muted pt-1 border-t border-surface-border">
              Pitch: {pitchDeg >= 0 ? `+${pitchDeg.toFixed(1)}` : pitchDeg.toFixed(1)}°
            </div>
          </div>

          {/* Center: Analog Radial Tachometer */}
          <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
            {/* Dial Background */}
            <div className="absolute inset-0 rounded-full border border-surface-border bg-surface-elevated" />

            {/* Radial Ticks */}
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((tick) => {
              const rot = -120 + (tick / 9) * 240;
              return (
                <div
                  key={tick}
                  className="absolute w-full h-full flex items-start justify-center pt-1.5 pointer-events-none"
                  style={{ transform: `rotate(${rot}deg)` }}
                >
                  <div className={`w-0.5 h-2 ${tick >= 8 ? 'bg-titanium-bright' : 'bg-ivory-dim'}`} />
                </div>
              );
            })}

            {/* Center Gear Display */}
            <div className="w-14 h-14 rounded-full border border-surface-border bg-surface z-10 flex flex-col items-center justify-center text-center">
              <span className="text-[12px] text-ivory-muted uppercase tracking-wider">Gear</span>
              <span className="text-base font-serif text-titanium-bright font-bold leading-none">{gear}</span>
            </div>

            {/* Needle */}
            <div
              className="absolute w-full h-full flex items-center justify-center transition-transform duration-75 pointer-events-none"
              style={{ transform: `rotate(${needleRotation}deg)` }}
            >
              <div className="w-0.5 h-14 bg-titanium absolute top-3 rounded-xs shadow-xs" />
            </div>
          </div>

          {/* Right: Engine RPM & Aerodynamics */}
          <div className="text-center space-y-1 bg-surface-elevated border border-surface-border rounded-xs p-3">
            <span className="text-[12px] uppercase text-ivory-muted tracking-wider block">Engine Speed</span>
            <div className="text-3xl font-serif text-titanium tabular-nums leading-none">
              {rpm}
            </div>
            <span className="text-[12px] text-ivory-muted block">1/min (RPM)</span>
            <div className="text-[12px] text-ivory-muted pt-1 border-t border-surface-border flex items-center justify-center gap-1">
              <Wind size={10} className="text-titanium" />
              <span>Wing: {wingDeg}° {drsActive ? '(DRS)' : ''}</span>
            </div>
          </div>
        </div>

        {/* Shift Light Strip */}
        <div className="w-full h-1.5 bg-surface-elevated rounded-xs overflow-hidden flex gap-0.5">
          {Array.from({ length: 20 }).map((_, i) => {
            const threshold = (i + 1) / 20;
            const isLit = rpmRatio >= threshold;
            return (
              <div
                key={i}
                className={`flex-1 transition-colors duration-75 ${
                  isLit
                    ? i >= 17
                      ? 'bg-titanium-bright'
                      : 'bg-titanium'
                    : 'bg-surface-border'
                }`}
              />
            );
          })}
        </div>

        {/* Timeline Playback Controls */}
        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={togglePlay}
            className="p-1.5 border border-surface-border bg-surface-elevated hover:bg-surface text-ivory rounded-xs transition-colors shrink-0"
            aria-label={isPlaying ? 'Pause simulation run' : 'Play simulation run'}
          >
            {isPlaying ? <Pause size={12} className="text-titanium" /> : <Play size={12} className="text-titanium" />}
          </button>

          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={timelineT}
            onChange={(e) => setTimelineT(parseFloat(e.target.value))}
            className="flex-1 h-1 bg-surface-elevated rounded-xs appearance-none cursor-pointer accent-titanium"
            aria-label="Simulation run timeline"
          />

          <span className="text-[12px] text-ivory-muted tabular-nums w-10 text-right shrink-0">
            {Math.round(timelineT * 100)}%
          </span>

          <button
            onClick={() => setTimelineT(0)}
            className="p-1.5 border border-surface-border bg-surface-elevated hover:bg-surface text-ivory-muted hover:text-ivory rounded-xs transition-colors shrink-0"
            title="Reset timeline"
            aria-label="Reset run timeline"
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
