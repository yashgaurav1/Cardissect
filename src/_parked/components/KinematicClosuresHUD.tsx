import React, { useMemo } from 'react';
import {
  X,
  Sliders,
  DoorOpen,
  DoorClosed,
  RotateCcw,
  Compass,
  Wind,
  Shield,
  Layers,
  ChevronRight,
  ArrowUpDown,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useVehicleStore, DoorKinematicType } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';
import { detectDoorKinematicType } from '../utils/doorKinematics';
import { EngineAcousticSynthesizer } from '../simulation/EngineAcousticSynthesizer';

const DOOR_TYPE_CONFIG: Record<
  DoorKinematicType,
  { label: string; badgeClass: string; desc: string }
> = {
  conventional: {
    label: 'Conventional Outward',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    desc: 'Front-hinged outward swing (~60°)',
  },
  dihedral: {
    label: 'Dihedral Synchro-Helix',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
    desc: 'Upward & outward 90° rotation',
  },
  gullwing: {
    label: 'Roof Gullwing',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    desc: 'Top roof-hinged vertical arc',
  },
  coach: {
    label: 'Coach / Rear-Hinged',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
    desc: 'Rear-pillar suicide opening',
  },
  scissor: {
    label: 'Vertical Scissor',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    desc: 'Front-hinged vertical blade lift',
  },
};

export function KinematicClosuresHUD() {
  const {
    closures,
    setClosure,
    toggleDoors,
    toggleBonnet,
    toggleEngineCover,
    toggleActiveWing,
    toggleClosuresHUD,
    resetClosures,
    toggleAllClosures,
    setRideHeightMode,
    setRideHeightOffset,
    vehicleData,
  } = useVehicleStore();

  const synth = useMemo(() => EngineAcousticSynthesizer.getInstance(), []);
  const { audioEnabled, toggleAudio } = useSimulationStore();

  const doorType = useMemo(
    () => detectDoorKinematicType(vehicleData),
    [vehicleData]
  );
  const typeInfo = DOOR_TYPE_CONFIG[doorType];

  if (!closures.hudOpen) return null;

  const doorsOpen = closures.doors > 0.05;
  const bonnetOpen = closures.bonnet > 0.05;
  const engineCoverOpen = closures.engineCover > 0.05;
  const activeWingDeg = Math.round(closures.activeWing * 34);
  const steerDeg = Math.round(closures.steeringLock);

  const handleToggleDoors = () => {
    if (audioEnabled) synth.playDoorLatchSound(!doorsOpen);
    toggleDoors();
  };

  const handleToggleBonnet = () => {
    if (audioEnabled) synth.playBonnetReleaseSound(!bonnetOpen);
    toggleBonnet();
  };

  const handleToggleEngineCover = () => {
    if (audioEnabled) synth.playEngineDecklidSound(!engineCoverOpen);
    toggleEngineCover();
  };

  const handleActiveWingPreset = (val: number) => {
    if (audioEnabled) synth.playWingServoSound();
    setClosure('activeWing', val);
  };

  const handleRideHeightMode = (mode: 'track' | 'normal' | 'lift') => {
    if (audioEnabled) synth.playHydraulicLiftSound(mode);
    setRideHeightMode(mode);
  };

  const handleToggleAll = () => {
    const anyOpen = doorsOpen || bonnetOpen || engineCoverOpen;
    if (audioEnabled) synth.playDoorLatchSound(anyOpen);
    toggleAllClosures();
  };

  return (
    <div
      role="dialog"
      aria-label="Kinematic Closures and Aero Controls HUD"
      className="fixed bottom-16 right-6 z-40 w-84 max-w-[calc(100vw-2rem)] bg-surface-elevated/95 backdrop-blur-md border border-amber-500/40 rounded shadow-2xl p-3.5 flex flex-col gap-3 font-mono text-ivory text-xs select-none animate-in fade-in slide-in-from-bottom-2"
    >
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-surface-border pb-2">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-amber-500/20 border border-amber-500/50 flex items-center justify-center text-amber-400">
            <Sliders size={12} />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-bold tracking-wider text-[11px] uppercase text-ivory">
              Kinematics & Closures
              <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                [K]
              </span>
            </div>
            <div className="text-[9px] text-ivory-dim tracking-tight">
              ADS-2026 Level 0 Real Motion Controls
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleAudio}
            className={`p-1 rounded border transition-colors flex items-center gap-1 ${
              audioEnabled
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-surface/50 text-ivory-dim border-surface-border hover:text-ivory'
            }`}
            title={audioEnabled ? 'Mechanical Sound Effects Enabled (U)' : 'Mechanical Sound Effects Muted (U)'}
            aria-label={audioEnabled ? 'Mute Mechanical Audio' : 'Enable Mechanical Audio'}
          >
            {audioEnabled ? <Volume2 size={12} className="text-amber-400" /> : <VolumeX size={12} />}
            <span className="text-[8px] uppercase tracking-wider">{audioEnabled ? 'SFX ON' : 'MUTED'}</span>
          </button>

          <button
            onClick={toggleClosuresHUD}
            className="p-1 rounded hover:bg-surface-border/50 text-ivory-dim hover:text-ivory transition-colors"
            title="Close Kinematics HUD (K)"
            aria-label="Close Kinematics HUD"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Detected Door Hinge Kinematics Badge */}
      <div className="flex flex-col gap-1 p-2 rounded bg-surface/60 border border-surface-border/80">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-ivory-dim uppercase tracking-wider flex items-center gap-1">
            <Layers size={10} className="text-amber-400" /> Door Kinematic Type
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${typeInfo.badgeClass}`}
          >
            {typeInfo.label}
          </span>
        </div>
        <div className="text-[9px] text-ivory-dim italic pl-3.5">
          {typeInfo.desc}
        </div>
      </div>

      {/* 1. Doors Control */}
      <div className="flex flex-col gap-1.5 p-2 rounded bg-surface/40 border border-surface-border/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {doorsOpen ? (
              <DoorOpen size={12} className="text-amber-400" />
            ) : (
              <DoorClosed size={12} className="text-ivory-dim" />
            )}
            <span className="font-semibold uppercase tracking-wider text-[10px]">
              Passenger Doors
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-amber-300 tabular-nums">
              {Math.round(closures.doors * 100)}%
            </span>
            <button
              onClick={handleToggleDoors}
              className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold border transition-all ${
                doorsOpen
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-surface-border/40 text-ivory-dim border-surface-border hover:text-ivory'
              }`}
            >
              {doorsOpen ? 'Close' : 'Open'}
            </button>
          </div>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={closures.doors}
          onChange={(e) => setClosure('doors', parseFloat(e.target.value))}
          className="w-full accent-amber-400 h-1 bg-surface-border rounded cursor-pointer"
          aria-label="Doors opening angle slider"
        />
      </div>

      {/* 2. Front Bonnet / Frunk Control */}
      <div className="flex flex-col gap-1.5 p-2 rounded bg-surface/40 border border-surface-border/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Shield size={12} className={bonnetOpen ? 'text-cyan-400' : 'text-ivory-dim'} />
            <span className="font-semibold uppercase tracking-wider text-[10px]">
              Front Bonnet / Frunk
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-cyan-300 tabular-nums">
              {Math.round(closures.bonnet * 100)}%
            </span>
            <button
              onClick={handleToggleBonnet}
              className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold border transition-all ${
                bonnetOpen
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                  : 'bg-surface-border/40 text-ivory-dim border-surface-border hover:text-ivory'
              }`}
            >
              {bonnetOpen ? 'Close' : 'Open'}
            </button>
          </div>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={closures.bonnet}
          onChange={(e) => setClosure('bonnet', parseFloat(e.target.value))}
          className="w-full accent-cyan-400 h-1 bg-surface-border rounded cursor-pointer"
          aria-label="Bonnet opening angle slider"
        />
      </div>

      {/* 3. Engine Decklid / Rear Cover */}
      <div className="flex flex-col gap-1.5 p-2 rounded bg-surface/40 border border-surface-border/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Layers size={12} className={engineCoverOpen ? 'text-emerald-400' : 'text-ivory-dim'} />
            <span className="font-semibold uppercase tracking-wider text-[10px]">
              Engine Bay Cover
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-emerald-300 tabular-nums">
              {Math.round(closures.engineCover * 100)}%
            </span>
            <button
              onClick={handleToggleEngineCover}
              className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold border transition-all ${
                engineCoverOpen
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-surface-border/40 text-ivory-dim border-surface-border hover:text-ivory'
              }`}
            >
              {engineCoverOpen ? 'Close' : 'Open'}
            </button>
          </div>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={closures.engineCover}
          onChange={(e) => setClosure('engineCover', parseFloat(e.target.value))}
          className="w-full accent-emerald-400 h-1 bg-surface-border rounded cursor-pointer"
          aria-label="Engine cover opening angle slider"
        />
      </div>

      {/* 4. Active Rear Aero Wing (DRS / Cruise / Airbrake) */}
      <div className="flex flex-col gap-1.5 p-2 rounded bg-surface/40 border border-surface-border/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Wind size={12} className="text-sky-400" />
            <span className="font-semibold uppercase tracking-wider text-[10px]">
              Active Aero Wing
            </span>
          </div>
          <span className="text-[10px] text-sky-300 font-bold tabular-nums">
            {activeWingDeg}°
          </span>
        </div>

        {/* 3 Quick Presets */}
        <div className="grid grid-cols-3 gap-1">
          <button
            onClick={() => handleActiveWingPreset(0.0)}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              closures.activeWing < 0.1
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/50 font-bold shadow-sm'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            DRS (0°)
          </button>
          <button
            onClick={() => handleActiveWingPreset(0.35)}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              closures.activeWing >= 0.25 && closures.activeWing <= 0.45
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/50 font-bold shadow-sm'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            Cruise (12°)
          </button>
          <button
            onClick={() => handleActiveWingPreset(1.0)}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              closures.activeWing > 0.85
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 font-bold shadow-sm'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            Airbrake (34°)
          </button>
        </div>

        <input
          type="range"
          min="0"
          max="1"
          step="0.02"
          value={closures.activeWing}
          onChange={(e) => setClosure('activeWing', parseFloat(e.target.value))}
          className="w-full accent-sky-400 h-1 bg-surface-border rounded cursor-pointer"
          aria-label="Active aero wing flap angle slider"
        />
      </div>

      {/* 5. Steering Lock & Kinematic Wheel Angle */}
      <div className="flex flex-col gap-1.5 p-2 rounded bg-surface/40 border border-surface-border/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Compass size={12} className="text-yellow-400" />
            <span className="font-semibold uppercase tracking-wider text-[10px]">
              Steering Angle Lock
            </span>
          </div>
          <span className="text-[10px] text-yellow-300 font-bold tabular-nums">
            {steerDeg > 0 ? `+${steerDeg}° R` : steerDeg < 0 ? `${steerDeg}° L` : '0° C'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          <button
            onClick={() => setClosure('steeringLock', -35)}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              closures.steeringLock <= -30
                ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50 font-bold'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            -35° Full L
          </button>
          <button
            onClick={() => setClosure('steeringLock', 0)}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              Math.abs(closures.steeringLock) < 1
                ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50 font-bold'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            0° Center
          </button>
          <button
            onClick={() => setClosure('steeringLock', 35)}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              closures.steeringLock >= 30
                ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50 font-bold'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            +35° Full R
          </button>
        </div>

        <input
          type="range"
          min="-35"
          max="35"
          step="1"
          value={closures.steeringLock}
          onChange={(e) => setClosure('steeringLock', parseFloat(e.target.value))}
          className="w-full accent-yellow-400 h-1 bg-surface-border rounded cursor-pointer"
          aria-label="Front steering angle slider"
        />
      </div>

      {/* 6. Hydraulic Suspension Ride Height & Nose Lift */}
      <div className="flex flex-col gap-1.5 p-2 rounded bg-surface/40 border border-surface-border/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ArrowUpDown size={12} className="text-emerald-400" />
            <span className="font-semibold uppercase tracking-wider text-[10px]">
              Hydraulic Ride Height
            </span>
          </div>
          <span className="text-[10px] text-emerald-300 font-bold tabular-nums">
            {closures.rideHeightOffsetMM > 0 ? `+${closures.rideHeightOffsetMM}` : closures.rideHeightOffsetMM} mm ({closures.rideHeightMode.toUpperCase()})
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          <button
            onClick={() => handleRideHeightMode('track')}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              closures.rideHeightMode === 'track'
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 font-bold'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            Track (-10)
          </button>
          <button
            onClick={() => handleRideHeightMode('normal')}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              closures.rideHeightMode === 'normal'
                ? 'bg-surface-elevated text-ivory font-bold border-surface-border'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            Normal (0)
          </button>
          <button
            onClick={() => handleRideHeightMode('lift')}
            className={`py-0.5 px-1 rounded text-[9px] uppercase font-medium border text-center transition-all ${
              closures.rideHeightMode === 'lift'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-bold'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
          >
            Lift (+30)
          </button>
        </div>

        <input
          type="range"
          min="-20"
          max="40"
          step="1"
          value={closures.rideHeightOffsetMM}
          onChange={(e) => setRideHeightOffset(parseFloat(e.target.value))}
          className="w-full accent-emerald-400 h-1 bg-surface-border rounded cursor-pointer"
          aria-label="Hydraulic suspension ride height slider"
        />
      </div>

      {/* Master Action Buttons */}
      <div className="flex items-center gap-2 pt-1 border-t border-surface-border">
        <button
          onClick={handleToggleAll}
          className="flex-1 py-1 px-2 rounded bg-surface hover:bg-surface-elevated border border-surface-border hover:border-amber-500/50 text-[10px] uppercase font-bold tracking-wider text-ivory transition-all flex items-center justify-center gap-1"
        >
          {doorsOpen || bonnetOpen || engineCoverOpen ? 'Close All' : 'Open All'}
        </button>
        <button
          onClick={resetClosures}
          className="py-1 px-2 rounded bg-surface hover:bg-surface-elevated border border-surface-border hover:border-ivory-dim text-[10px] uppercase font-medium text-ivory-dim hover:text-ivory transition-all flex items-center gap-1"
          title="Reset All Kinematics to Factory Neutral Zero"
        >
          <RotateCcw size={10} /> Reset
        </button>
      </div>
    </div>
  );
}
