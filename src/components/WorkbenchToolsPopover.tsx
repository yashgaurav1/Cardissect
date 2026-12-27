'use client';

import React, { useEffect, useState } from 'react';
import { useVehicleStore } from '../stores/vehicleStore';
import { useUIStore, CameraPreset, type StudioBackdrop } from '../stores/uiStore';
import { useSimulationStore } from '../stores/simulationStore';
import {
  Camera,
  Eye,
  Gauge,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sun,
  Volume2,
  Wind,
} from 'lucide-react';
import { CutawayControls } from './CutawayControls';
import { DossierDrawerSection } from './DossierDrawerSection';
import { EngineFocusStrip } from './EngineFocusStrip';
import { ToolsXraySection } from './ToolsXraySection';

interface WorkbenchToolsPopoverProps {
  popoverRef: React.RefObject<HTMLDivElement>;
  onReset: () => void;
  onToggleCluster?: () => void;
  isClusterOpen?: boolean;
}

function ToolsSpeedRPM() {
  const speedKMH = useSimulationStore((s) => s.telemetry.speedKMH);
  const engineRPM = useSimulationStore((s) => s.telemetry.engineRPM);
  return (
    <span className="font-mono text-ivory">
      {Math.round(speedKMH || 0)} km/h · {Math.round(engineRPM || 0)} rpm
    </span>
  );
}

const CAMERA_OPTIONS: { preset: CameraPreset; label: string }[] = [
  { preset: 'three_quarter', label: '3/4' },
  { preset: 'front', label: 'Front' },
  { preset: 'rear', label: 'Rear' },
  { preset: 'left', label: 'Left' },
  { preset: 'right', label: 'Right' },
  { preset: 'top', label: 'Top' },
  { preset: 'underside', label: 'Low' },
  { preset: 'driver', label: 'Inside' },
  { preset: 'engine_bay', label: 'Engine' },
  { preset: 'wheel_brake', label: 'Wheel' },
];

const STUDIO_OPTIONS: { env: StudioBackdrop; label: string }[] = [
  { env: 'white', label: 'Lab' },
  { env: 'neutral', label: 'Photo' },
  { env: 'dark', label: 'Atelier' },
  { env: 'dramatic', label: 'Rim' },
];

export function WorkbenchToolsPopover({
  popoverRef,
  onReset,
  onToggleCluster,
  isClusterOpen = false,
}: WorkbenchToolsPopoverProps) {
  const explodeAmount = useVehicleStore((s) => s.explodeAmount);
  const setExplodeAmount = useVehicleStore((s) => s.setExplodeAmount);
  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);
  const setDissectionLevel = useVehicleStore((s) => s.setDissectionLevel);
  const hiddenPartIds = useVehicleStore((s) => s.hiddenPartIds);
  const showAllHiddenParts = useVehicleStore((s) => s.showAllHiddenParts);
  const vehicleData = useVehicleStore((s) => s.vehicleData);
  const hasEngine = !!(vehicleData as any)?.engine;

  const cameraPreset = useUIStore((s) => s.cameraPreset);
  const setCameraPreset = useUIStore((s) => s.setCameraPreset);
  const studioBackdrop = useUIStore((s) => s.studioBackdrop);
  const setStudioBackdrop = useUIStore((s) => s.setStudioBackdrop);
  const turntableActive = useUIStore((s) => s.turntableActive);
  const toggleTurntable = useUIStore((s) => s.toggleTurntable);
  const activeOverlays = useUIStore((s) => s.activeOverlays);
  const toggleOverlay = useUIStore((s) => s.toggleOverlay);
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const soundVolume = useUIStore((s) => s.soundVolume);
  const setSoundVolume = useUIStore((s) => s.setSoundVolume);

  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const togglePlay = useSimulationStore((s) => s.togglePlay);
  const timelineT = useSimulationStore((s) => s.timelineT);
  const setTimelineT = useSimulationStore((s) => s.setTimelineT);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const handleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const flowOverlays: { key: 'airflowParticles' | 'intakePath' | 'torquePath' | 'coolantCircuit' | 'exhaustPath' | 'brakingForces' | 'suspensionArrows'; label: string; aria?: string }[] = [
    { key: 'airflowParticles', label: 'Aero flow' },
    ...(hasEngine ? [{ key: 'intakePath' as const, label: 'Intake air' }] : []),
    { key: 'torquePath', label: 'Power path' },
    { key: 'coolantCircuit', label: 'Cooling' },
    ...(hasEngine ? [{ key: 'exhaustPath' as const, label: 'Exhaust' }] : []),
    { key: 'brakingForces', label: 'Brake force', aria: 'Toggle braking force vectors' },
    { key: 'suspensionArrows', label: 'Susp. arrows', aria: 'Toggle suspension movement arrows' },
  ];

  return (
    <div
      ref={popoverRef}
      className="absolute inset-x-3 bottom-full mb-3 max-h-[75vh] overflow-y-auto animate-rise sm:left-auto sm:w-80 lg:right-0 bg-surface border border-surface-border p-4 shadow-none z-50 space-y-3.5 font-sans text-xs text-ivory"
    >
      <div className="flex items-center justify-between border-b border-surface-border pb-2">
        <span className="font-serif text-lg text-ivory">Tools</span>
        <div className="flex items-center gap-3">
          <button
            onClick={handleFullscreen}
            className="inline-flex items-center gap-1 text-[12px] text-ivory-muted hover:text-ivory transition-colors"
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={11} aria-hidden /> : <Maximize2 size={11} aria-hidden />}
            <span>{isFullscreen ? 'Exit' : 'Full'}</span>
          </button>
          <button
            onClick={onReset}
            className="inline-flex items-center gap-1 text-[12px] text-ivory-muted hover:text-ivory transition-colors"
            title="Reset assembly and camera"
          >
            <RotateCcw size={11} aria-hidden />
            <span>Reset all</span>
          </button>
        </div>
      </div>

      {/* Camera Presets + Auto-Rotate */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-ivory-muted flex items-center gap-1.5">
            <Camera size={12} aria-hidden /> Camera
          </span>
          <button
            onClick={toggleTurntable}
            aria-pressed={turntableActive}
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] border transition-colors ${
              turntableActive
                ? 'bg-surface-elevated border-titanium text-ivory'
                : 'border-surface-border text-ivory-muted hover:text-ivory'
            }`}
          >
            <RefreshCw size={10} className={turntableActive ? 'animate-spin' : ''} aria-hidden />
            <span>Auto-rotate</span>
          </button>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {CAMERA_OPTIONS.map((opt) => {
            const isActive = cameraPreset === opt.preset;
            return (
              <button
                key={opt.preset}
                onClick={() => {
                  if (opt.preset === 'engine_bay' && dissectionLevel === 0) setDissectionLevel(1);
                  setCameraPreset(opt.preset);
                }}
                className={`py-1 text-[11px] border text-center transition-colors ${
                  isActive
                    ? 'bg-surface-elevated border-surface-active text-ivory font-medium'
                    : 'border-surface-border text-ivory-muted hover:text-ivory'
                }`}
              >
                {opt.label === 'Engine' && !hasEngine ? 'Battery' : opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Studio Lighting Environment Selector */}
      <div className="space-y-1.5 pt-1 border-t border-surface-border">
        <span className="text-[12px] text-ivory-muted flex items-center gap-1.5">
          <Sun size={12} aria-hidden /> Studio lighting
        </span>
        <div className="grid grid-cols-4 gap-1">
          {STUDIO_OPTIONS.map((opt) => {
            const active = studioBackdrop === opt.env;
            return (
              <button
                key={opt.env}
                onClick={() => setStudioBackdrop(opt.env)}
                aria-pressed={active}
                className={`py-1 text-[11px] border text-center transition-colors ${
                  active
                    ? 'bg-surface-elevated border-titanium text-ivory font-medium'
                    : 'border-surface-border text-ivory-muted hover:text-ivory'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Explode Assembly Slider + Quick Actions */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-center text-[12px]">
          <span className="text-ivory-muted flex items-center gap-1.5">
            <Sliders size={12} aria-hidden /> Explode
          </span>
          <span className="font-mono text-ivory">{Math.round(explodeAmount * 100)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={explodeAmount}
          onChange={(e) => setExplodeAmount(parseFloat(e.target.value))}
          className="w-full"
          aria-label="Explode assembly"
        />
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <button
            onClick={() => {
              if (dissectionLevel < 2) setDissectionLevel(2);
              setExplodeAmount(1);
            }}
            className="border border-surface-border py-1 text-[11px] text-ivory hover:border-ivory transition-colors"
          >
            Explode all
          </button>
          <button
            onClick={() => {
              setExplodeAmount(0);
              setDissectionLevel(0);
            }}
            className="border border-surface-border py-1 text-[11px] text-ivory-muted hover:text-ivory transition-colors"
          >
            Assemble all
          </button>
        </div>
      </div>

      {/* Schematic Flow Overlays */}
      <div className="space-y-1.5 pt-1 border-t border-surface-border">
        <span className="text-[12px] text-ivory-muted flex items-center gap-1.5">
          <Wind size={12} aria-hidden /> Schematic paths
        </span>
        <div className="grid grid-cols-2 gap-1">
          {flowOverlays.map((ov) => {
            const on = !!activeOverlays[ov.key];
            return (
              <button
                key={ov.key}
                onClick={() => toggleOverlay(ov.key)}
                aria-pressed={on}
                aria-label={ov.aria ?? ov.label}
                className={`py-1 px-2 text-[11px] border text-center transition-colors ${
                  on
                    ? 'bg-surface-elevated border-titanium text-ivory font-medium'
                    : 'border-surface-border text-ivory-muted hover:text-ivory'
                }`}
              >
                {ov.label}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] leading-snug text-stone">
          Educational schematic visualizations only — not CFD, flow-bench, or physically validated FEA.
        </p>
      </div>

      {/* Restore Hidden Parts */}
      {hiddenPartIds.length > 0 && (
        <div className="flex items-center justify-between pt-1 border-t border-surface-border">
          <span className="text-[12px] text-ivory-muted flex items-center gap-1.5">
            <Eye size={12} aria-hidden /> {hiddenPartIds.length} hidden
          </span>
          <button
            onClick={showAllHiddenParts}
            className="px-2.5 py-1 text-[11px] border border-titanium text-ivory hover:bg-surface-elevated transition-colors"
          >
            Show all
          </button>
        </div>
      )}

      {/* Flat-6 Deep Focus Views (911 reference vehicle) */}
      <EngineFocusStrip />

      {/* Selective X-Ray, Guided Tours, Engineering Inspection & Cutaway */}
      <ToolsXraySection />
      <CutawayControls />
      <DossierDrawerSection />

      {/* Kinematic Simulation Scrubber */}
      <div className="space-y-2 pt-1 border-t border-surface-border">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-ivory-muted flex items-center gap-1.5">
            <Play size={12} aria-hidden /> Run
          </span>
          <ToolsSpeedRPM />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={togglePlay}
            className="p-1 border border-surface-border text-ivory hover:border-ivory transition-colors"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={timelineT}
            onChange={(e) => setTimelineT(parseFloat(e.target.value))}
            className="min-w-0 flex-1"
            aria-label="Simulation timeline scrubber"
          />
        </div>
      </div>

      {/* Audio Volume Slider */}
      <div className="space-y-1.5 pt-1 border-t border-surface-border">
        <div className="flex justify-between items-center text-[12px] text-ivory-muted">
          <span className="flex items-center gap-1.5">
            <Volume2 size={12} aria-hidden /> Engine volume
          </span>
          <span className="font-mono text-ivory">{soundEnabled ? `${Math.round(soundVolume * 100)}%` : 'Muted'}</span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={soundVolume}
          onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
          className="w-full"
          aria-label="Engine sound volume"
        />
      </div>

      {/* Cockpit / Driver Cluster Toggle */}
      {onToggleCluster && (
        <div className="flex items-center justify-between pt-1 border-t border-surface-border">
          <span className="text-[12px] text-ivory-muted flex items-center gap-1.5">
            <Gauge size={12} aria-hidden /> Driver gauges
          </span>
          <button
            onClick={onToggleCluster}
            className={`px-2.5 py-1 text-[12px] border transition-colors ${
              isClusterOpen
                ? 'bg-surface-elevated border-surface-active text-ivory font-medium'
                : 'border-surface-border text-ivory-muted hover:text-ivory'
            }`}
          >
            {isClusterOpen ? 'On' : 'Off'}
          </button>
        </div>
      )}
    </div>
  );
}
