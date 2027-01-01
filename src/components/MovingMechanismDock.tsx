'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Play, Pause, RotateCcw, Route } from 'lucide-react';
import { useSimulationStore } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { EngineFocusStrip } from './EngineFocusStrip';
import { computeWheelSpeed, GT3_RS_GEAR_RATIOS } from '../generators/driveline/pdkRatios';
import { firingPhases, parseFiringOrder } from '../generators/engineKinematics';

function strokeAt(crankDeg: number, firingTdcDeg: number): 'PWR' | 'EXH' | 'INT' | 'CMP' {
  const rel = ((crankDeg - firingTdcDeg) % 720 + 720) % 720;
  if (rel < 180) return 'PWR';
  if (rel < 360) return 'EXH';
  if (rel < 540) return 'INT';
  return 'CMP';
}

interface MovingMechanismDockProps {
  redlineRPM?: number;
}

export function MovingMechanismDock({ redlineRPM = 9000 }: MovingMechanismDockProps) {
  const [tab, setTab] = useState<'run' | 'controls'>('run');
  const [collapsed, setCollapsed] = useState(false);

  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const togglePlay = useSimulationStore((s) => s.togglePlay);
  const setPlaying = useSimulationStore((s) => s.setPlaying);
  const playbackSpeed = useSimulationStore((s) => s.playbackSpeed);
  const setPlaybackSpeed = useSimulationStore((s) => s.setPlaybackSpeed);
  const timelineT = useSimulationStore((s) => s.timelineT);
  const setTimelineT = useSimulationStore((s) => s.setTimelineT);
  const manualRPM = useSimulationStore((s) => s.manualRPM);
  const setManualRPM = useSimulationStore((s) => s.setManualRPM);
  const manualCrankDeg = useSimulationStore((s) => s.manualCrankDeg);
  const setManualCrankDeg = useSimulationStore((s) => s.setManualCrankDeg);
  const activeVehicleData = useSimulationStore((s) => s.activeVehicleData);
  const setIsDraggingRPM = useSimulationStore((s) => s.setIsDraggingRPM);
  const manualGear = useSimulationStore((s) => s.manualGear);
  const setManualGear = useSimulationStore((s) => s.setManualGear);
  const steeringAngleDeg = useSimulationStore((s) => s.steeringAngleDeg);
  const setSteeringAngleDeg = useSimulationStore((s) => s.setSteeringAngleDeg);
  const suspensionCompressionMM = useSimulationStore((s) => s.suspensionCompressionMM);
  const setSuspensionCompressionMM = useSimulationStore((s) => s.setSuspensionCompressionMM);
  const brakeApplication = useSimulationStore((s) => s.brakeApplication);
  const setBrakeApplication = useSimulationStore((s) => s.setBrakeApplication);
  const resetMechanicalControls = useSimulationStore((s) => s.resetMechanicalControls);

  const speedKMH = useSimulationStore((s) => s.telemetry.speedKMH);
  const engineRPM = useSimulationStore((s) => s.telemetry.engineRPM);
  const activeGear = useSimulationStore((s) => s.telemetry.activeGear);
  const runSource = useSimulationStore((s) => s.telemetry.runSource);
  const setGuidedTour = useUIStore((s) => s.setGuidedTour);
  const guidedTourId = useUIStore((s) => s.guidedTourId);
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const tourOpen = !!guidedTourId;

  const isManual = manualRPM !== null || manualGear !== null || manualCrankDeg !== null;
  const currentRPM = manualRPM ?? engineRPM ?? 850;
  const eng = activeVehicleData?.engine;
  const hasEngine = !!eng;
  const firingList = parseFiringOrder(eng?.firingOrder?.value) ?? Array.from({ length: eng?.cylinders?.value || 6 }, (_, i) => i + 1);
  const phases = firingPhases(firingList);
  const activeCrank = manualCrankDeg ?? 0;
  const displayGear = manualGear ?? Math.max(1, activeGear || 1);
  const kin = computeWheelSpeed(currentRPM, displayGear);
  const displaySpeed = manualRPM !== null || manualGear !== null
    ? kin.roadKMH * Math.max(0.05, 1 - brakeApplication * 0.95)
    : speedKMH;

  const handleResumeRun = () => {
    resetMechanicalControls();
    setPlaying(true);
  };

  // Collapse cleanly whenever the user toggles Hide OR while a floating Power Flow / Guided Tour dock is open
  const isCompact = collapsed || tourOpen;

  return (
    <div
      data-testid="moving-mechanism-dock"
      className={`pointer-events-auto animate-fade bg-surface border border-surface-border shadow-none z-30 font-sans text-xs text-ivory ${
        tourOpen
          ? `absolute bottom-full mb-3 p-2 w-auto max-w-[calc(100%-24px)] hidden lg:block ${selectedPartId ? 'right-[332px]' : 'right-3'}`
          : 'absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-[94%] max-w-xl p-3'
      }`}
    >
      {/* Primary readout + compact Run / Controls / Power Flow switcher */}
      <div className={`flex flex-wrap items-center justify-between gap-2 ${isCompact ? '' : 'border-b border-surface-border pb-2'}`}>
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[13px] uppercase px-1.5 py-0.5 border border-surface-border bg-surface-elevated text-titanium font-semibold">
            {displayGear > 0 ? `Gear ${displayGear}` : 'Neutral'}
          </span>
          <span className="font-mono text-sm text-ivory font-medium">
            {Math.round(currentRPM).toLocaleString()} <span className="text-[13px] text-stone">RPM</span>
          </span>
          <span className="font-mono text-sm text-stone">
            {Math.round(displaySpeed)} <span className="text-[13px]">km/h</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!isCompact && (
            <div className="grid grid-cols-2 border border-surface-border bg-surface-elevated text-[13px]" role="tablist" aria-label="Moving mode panel">
              <button
                role="tab"
                aria-selected={tab === 'run'}
                onClick={() => setTab('run')}
                className={`px-2 py-0.5 transition-colors ${tab === 'run' ? 'bg-surface text-ivory border border-titanium' : 'text-stone hover:text-ivory'}`}
              >
                Run
              </button>
              <button
                role="tab"
                aria-selected={tab === 'controls'}
                onClick={() => setTab('controls')}
                className={`px-2 py-0.5 transition-colors ${tab === 'controls' ? 'bg-surface text-ivory border border-titanium' : 'text-stone hover:text-ivory'}`}
              >
                Controls
              </button>
            </div>
          )}
          {!tourOpen && (
            <button
              onClick={() => setGuidedTour('power', 0)}
              className="inline-flex items-center gap-1 border border-titanium bg-surface-elevated px-2 py-0.5 text-[13px] text-ivory hover:bg-surface transition-colors"
              title="Walk step-by-step from combustion to wheels"
            >
              <Route size={10} aria-hidden />
              <span>Power flow</span>
            </button>
          )}
          {!tourOpen && (
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="p-1 border border-surface-border text-stone hover:text-ivory transition-colors"
              aria-label={collapsed ? 'Expand moving controls' : 'Collapse moving controls'}
              title={collapsed ? 'Expand controls' : 'Minimize controls'}
            >
              {collapsed ? <ChevronUp size={12} aria-hidden /> : <ChevronDown size={12} aria-hidden />}
            </button>
          )}
        </div>
      </div>

      {!isCompact && (tab === 'run' ? (
        <>
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[13px] text-stone">
                <span>Acceleration run</span>
                <span className="font-mono text-ivory">{Math.round(timelineT * 100)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => (manualRPM !== null ? handleResumeRun() : togglePlay())}
                  className="p-1.5 border border-surface-border text-ivory bg-surface-elevated hover:border-surface-active transition-colors"
                  aria-label={isPlaying ? 'Pause Run' : 'Play Run'}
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
                  aria-label="Run progress scrubber"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[13px] text-stone">
                <span>Engine speed</span>
                <span className="font-mono text-[13px] text-stone">
                  {isManual ? 'Manual setting' : runSource === 'longitudinal-model' ? 'Calculated run' : 'Scripted run'}
                </span>
              </div>
              <input
                type="range"
                min="800"
                max={redlineRPM}
                step="50"
                value={currentRPM}
                onMouseDown={() => setIsDraggingRPM(true)}
                onTouchStart={() => setIsDraggingRPM(true)}
                onChange={(e) => setManualRPM(parseInt(e.target.value, 10))}
                onMouseUp={() => setIsDraggingRPM(false)}
                onTouchEnd={() => setIsDraggingRPM(false)}
                className="w-full"
                aria-label="Manual engine speed slider"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[13px] text-stone">
            <div className="flex items-center gap-1" role="group" aria-label="Animation speed">
              <span className="mr-1">Speed</span>
              {[0.25, 0.5, 1, 2].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setPlaybackSpeed(spd)}
                  aria-pressed={playbackSpeed === spd}
                  className={`border px-1.5 py-0.5 font-mono text-[13px] transition-colors ${
                    playbackSpeed === spd
                      ? 'border-titanium bg-surface-elevated text-ivory'
                      : 'border-surface-border text-stone hover:text-ivory'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setPlaying(false);
                setTimelineT(0);
                resetMechanicalControls();
              }}
              className="inline-flex items-center gap-1 border border-surface-border px-2 py-0.5 text-[13px] text-ivory-muted hover:text-ivory transition-colors"
            >
              <RotateCcw size={9} aria-hidden />
              <span>Reset</span>
            </button>
          </div>
        </>
      ) : (
        <div className="pt-2 space-y-2">
          {/* Derived mechanical speed readouts */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-mono text-stone border-b border-surface-border pb-1.5">
            <span>Crank: <strong className="text-ivory">{kin.crankRadPerSec.toFixed(0)} rad/s</strong></span>
            <span>Wheel: <strong className="text-ivory">{Math.round(kin.wheelRPM * Math.max(0.05, 1 - brakeApplication * 0.95))} RPM</strong></span>
            <span>Ratio: <strong className="text-ivory">{GT3_RS_GEAR_RATIOS[displayGear - 1].toFixed(2)}:1</strong></span>
          </div>

          {/* Gear selection */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] text-stone shrink-0">Gear</span>
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => setManualGear(null)}
                aria-pressed={manualGear === null}
                className={`border px-1.5 py-0.5 text-[13px] ${manualGear === null ? 'border-titanium bg-surface-elevated text-ivory' : 'border-surface-border text-stone hover:text-ivory'}`}
              >
                Auto
              </button>
              {[1, 2, 3, 4, 5, 6, 7].map((g) => (
                <button
                  key={g}
                  onClick={() => setManualGear(g)}
                  aria-pressed={manualGear === g}
                  className={`border px-1.5 py-0.5 font-mono text-[13px] ${manualGear === g ? 'border-titanium bg-surface-elevated text-ivory' : 'border-surface-border text-stone hover:text-ivory'}`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-0.5">
              <span className="flex justify-between text-[13px] text-stone">
                <span>Steering</span>
                <span className="font-mono text-ivory">{steeringAngleDeg}°</span>
              </span>
              <input
                type="range"
                min="-30"
                max="30"
                step="1"
                value={steeringAngleDeg}
                onChange={(e) => setSteeringAngleDeg(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Steering angle degrees"
              />
            </label>

            <label className="space-y-0.5">
              <span className="flex justify-between text-[13px] text-stone">
                <span>Suspension</span>
                <span className="font-mono text-ivory">{suspensionCompressionMM > 0 ? `+${suspensionCompressionMM}` : suspensionCompressionMM} mm</span>
              </span>
              <input
                type="range"
                min="-35"
                max="45"
                step="1"
                value={suspensionCompressionMM}
                onChange={(e) => setSuspensionCompressionMM(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Suspension compression millimetres"
              />
            </label>

            <label className="space-y-0.5">
              <span className="flex justify-between text-[13px] text-stone">
                <span>Brake</span>
                <span className="font-mono text-ivory">{Math.round(brakeApplication * 100)}%</span>
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={brakeApplication}
                onChange={(e) => setBrakeApplication(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Brake application percentage"
              />
            </label>
          </div>
          {hasEngine && (
            <div className="pt-1.5 border-t border-surface-border space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="text-stone">Crank angle (4-stroke cycle)</span>
                <span className="font-mono text-ivory">{Math.round(activeCrank)}° / 720°</span>
              </div>
              <input
                type="range"
                min="0"
                max="720"
                step="2"
                value={activeCrank}
                onChange={(e) => setManualCrankDeg(parseFloat(e.target.value))}
                className="w-full"
                aria-label="Crankshaft angle degrees"
              />
              <div className="flex flex-wrap gap-1">
                {firingList.slice(0, 12).map((cyl) => {
                  const st = strokeAt(activeCrank, phases[cyl] ?? 0);
                  return (
                    <span
                      key={cyl}
                      className={`px-1 py-0.5 font-mono text-[13px] border ${
                        st === 'PWR'
                          ? 'border-titanium bg-surface-elevated text-ivory'
                          : 'border-surface-border text-stone'
                      }`}
                    >
                      C{cyl}:{st}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
          <p className="text-[13px] text-stone">Illustrative kinematic model — not manufacturer dynamic FEA.</p>
        </div>
      ))}

      {!isCompact && <EngineFocusStrip compact />}
    </div>
  );
}
