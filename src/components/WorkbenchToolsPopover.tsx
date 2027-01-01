'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, Maximize2, Minimize2, Pause, Play, RotateCcw } from 'lucide-react';
import { useVehicleStore } from '../stores/vehicleStore';
import { useUIStore, type CameraPreset, type StudioBackdrop } from '../stores/uiStore';
import { useSimulationStore } from '../stores/simulationStore';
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

const VIEWS: { preset: CameraPreset; label: string }[] = [
  { preset: 'three_quarter', label: 'Corner' },
  { preset: 'front', label: 'Front' },
  { preset: 'rear', label: 'Rear' },
  { preset: 'left', label: 'Left' },
  { preset: 'right', label: 'Right' },
  { preset: 'top', label: 'Top' },
  { preset: 'underside', label: 'Low' },
  { preset: 'engine_bay', label: 'Engine' },
  { preset: 'wheel_brake', label: 'Wheel' },
];

const ROOMS: { env: StudioBackdrop; label: string }[] = [
  { env: 'white', label: 'White' },
  { env: 'neutral', label: 'Grey' },
  { env: 'dark', label: 'Dark' },
  { env: 'dramatic', label: 'Night' },
];

const choice = (on: boolean) => `min-h-[34px] px-2 text-[13px] transition-colors ${on ? 'bg-surface-elevated text-ivory' : 'text-ivory-muted hover:text-ivory'}`;

/** A group of tools that stays folded until it is wanted. */
function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-surface-border">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between text-[14px] text-ivory-muted hover:text-ivory group-open:text-ivory">
        {title}
        <ChevronDown size={15} aria-hidden className="transition-transform duration-300 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 pb-4">{children}</div>
    </details>
  );
}

function Switch({ label, on, onClick, aria }: { label: string; on: boolean; onClick: () => void; aria?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={aria ?? label} className="flex min-h-[36px] w-full items-center justify-between text-[13px] text-ivory-muted hover:text-ivory">
      <span className={on ? 'text-ivory' : ''}>{label}</span>
      <span aria-hidden className={`relative h-[16px] w-[28px] rounded-full border transition-colors ${on ? 'border-titanium bg-titanium' : 'border-ivory-muted'}`}>
        <span className={`absolute top-[2px] h-[10px] w-[10px] rounded-full transition-transform duration-300 ${on ? 'translate-x-[14px] bg-background' : 'translate-x-[2px] bg-ivory-muted'}`} style={{ left: 0 }} />
      </span>
    </button>
  );
}

function Running() {
  const speed = useSimulationStore((s) => s.telemetry.speedKMH);
  const rpm = useSimulationStore((s) => s.telemetry.engineRPM);
  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const togglePlay = useSimulationStore((s) => s.togglePlay);
  const t = useSimulationStore((s) => s.timelineT);
  const setT = useSimulationStore((s) => s.setTimelineT);
  return (
    <div className="flex items-center gap-3 text-[13px]">
      <button type="button" onClick={togglePlay} className="text-ivory-muted hover:text-ivory" aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause size={15} /> : <Play size={15} />}</button>
      <input type="range" min="0" max="1" step="0.005" value={t} onChange={(e) => setT(parseFloat(e.target.value))} className="min-w-0 flex-1" aria-label="Simulation timeline scrubber" />
      <span className="w-[112px] text-right tabular-nums text-ivory">{Math.round(speed || 0)} km/h, {Math.round(rpm || 0)} rpm</span>
    </div>
  );
}

/** What the bottom bar has no room for. The everyday controls are in the bar and are not repeated here. */
export function WorkbenchToolsPopover({ popoverRef, onReset, onToggleCluster, isClusterOpen = false }: WorkbenchToolsPopoverProps) {
  const level = useVehicleStore((s) => s.dissectionLevel);
  const setLevel = useVehicleStore((s) => s.setDissectionLevel);
  const hidden = useVehicleStore((s) => s.hiddenPartIds.length);
  const showAll = useVehicleStore((s) => s.showAllHiddenParts);
  const hasEngine = useVehicleStore((s) => !!(s.vehicleData as any)?.engine);
  const view = useUIStore((s) => s.cameraPreset);
  const setView = useUIStore((s) => s.setCameraPreset);
  const room = useUIStore((s) => s.studioBackdrop);
  const setRoom = useUIStore((s) => s.setStudioBackdrop);
  const turning = useUIStore((s) => s.turntableActive);
  const toggleTurning = useUIStore((s) => s.toggleTurntable);
  const overlays = useUIStore((s) => s.activeOverlays);
  const toggleOverlay = useUIStore((s) => s.toggleOverlay);
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const volume = useUIStore((s) => s.soundVolume);
  const setVolume = useUIStore((s) => s.setSoundVolume);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggleFull = () => void (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.())?.catch(() => {});

  const flows: { key: 'airflowParticles' | 'intakePath' | 'torquePath' | 'coolantCircuit' | 'exhaustPath' | 'brakingForces' | 'suspensionArrows'; label: string; aria?: string }[] = [
    { key: 'airflowParticles', label: 'Air over the car' },
    ...(hasEngine ? [{ key: 'intakePath' as const, label: 'Air into the engine' }] : []),
    { key: 'torquePath', label: 'Power to the wheels' },
    { key: 'coolantCircuit', label: 'Cooling' },
    ...(hasEngine ? [{ key: 'exhaustPath' as const, label: 'Exhaust' }] : []),
    { key: 'brakingForces', label: 'Braking forces', aria: 'Toggle braking force vectors' },
    { key: 'suspensionArrows', label: 'Suspension movement', aria: 'Toggle suspension movement arrows' },
  ];

  return (
    <div ref={popoverRef} className="absolute inset-x-0 bottom-full z-50 max-h-[46vh] animate-rise overflow-y-auto border border-surface-border bg-surface px-4 font-sans text-ivory sm:left-auto sm:right-3 sm:mb-3 sm:max-h-[62vh] sm:w-[330px] lg:right-0">
      <div className="flex min-h-[52px] items-center justify-between">
        <span className="font-serif text-[22px]">Tools</span>
        <div className="flex gap-4 text-[13px] text-ivory-muted">
          <button type="button" onClick={toggleFull} className="inline-flex items-center gap-1.5 hover:text-ivory" aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'}>
            {full ? <Minimize2 size={13} aria-hidden /> : <Maximize2 size={13} aria-hidden />} Full screen
          </button>
          <button type="button" onClick={onReset} className="inline-flex items-center gap-1.5 hover:text-ivory"><RotateCcw size={13} aria-hidden /> Reset</button>
        </div>
      </div>

      <div className="border-t border-surface-border py-3">
        <p className="mb-1.5 text-[13px] text-ivory-muted">Look from</p>
        <div className="grid grid-cols-5 gap-x-1">
          {VIEWS.map((v) => (
            <button key={v.preset} type="button" aria-pressed={view === v.preset} className={choice(view === v.preset)}
              onClick={() => { if (v.preset === 'engine_bay' && level === 0) setLevel(1); setView(v.preset); }}>
              {v.label === 'Engine' && !hasEngine ? 'Battery' : v.label}
            </button>
          ))}
        </div>
        <Switch label="Turn slowly" on={turning} onClick={toggleTurning} />
        <div className="mt-1 flex items-center justify-between text-[13px] text-ivory-muted">
          <span>Studio</span>
          <div className="flex">{ROOMS.map((r) => <button key={r.env} type="button" aria-pressed={room === r.env} onClick={() => setRoom(r.env)} className={choice(room === r.env)}>{r.label}</button>)}</div>
        </div>
        {hidden > 0 && <button type="button" onClick={showAll} className="mt-2 min-h-[36px] text-[13px] text-ivory underline underline-offset-4">Show {hidden} hidden {hidden === 1 ? 'part' : 'parts'}</button>}
      </div>

      <Fold title="Cut and see through">
        <CutawayControls />
        <ToolsXraySection />
        <EngineFocusStrip />
      </Fold>
      <Fold title="Flows and forces">
        <div>{flows.map((f) => <Switch key={f.key} label={f.label} aria={f.aria} on={!!overlays[f.key]} onClick={() => toggleOverlay(f.key)} />)}</div>
        <p className="text-[13px] leading-snug text-ivory-muted">Drawn to explain, not measured or simulated.</p>
      </Fold>
      <Fold title="Running and sound">
        <Running />
        <label className="flex items-center gap-3 text-[13px] text-ivory-muted">
          <span className="w-14">Volume</span>
          <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setVolume(parseFloat(e.target.value))} className="min-w-0 flex-1" aria-label="Engine sound volume" />
          <span className="w-12 text-right tabular-nums text-ivory">{soundEnabled ? `${Math.round(volume * 100)}%` : 'Muted'}</span>
        </label>
        {onToggleCluster && <Switch label="Driver gauges" on={isClusterOpen} onClick={onToggleCluster} />}
      </Fold>
      <Fold title="How this model was made"><DossierDrawerSection /></Fold>
    </div>
  );
}
