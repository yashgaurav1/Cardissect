'use client';

import React, { useMemo } from 'react';
import {
  Scissors,
  FlipHorizontal2,
  Play,
  Pause,
  Grid,
  RotateCcw,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
} from 'lucide-react';
import { useVehicleStore, SectionAxis } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';

interface StationPreset {
  id: string;
  name: string;
  offset: number;
  labelMM: string;
}

export function SectionPlaneHUD() {
  const { sectionPlanes, setSectionPlanes } = useVehicleStore();
  const { themePalette } = useUIStore();

  const isEnabled = sectionPlanes.enabled;
  const axis = sectionPlanes.axis || 'y';
  const offset = sectionPlanes.offset ?? 0;
  const inverted = sectionPlanes.inverted || false;
  const autoScan = sectionPlanes.autoScan || false;
  const scanSpeed = sectionPlanes.scanSpeed || 1.0;
  const showPlaneMesh = sectionPlanes.showPlaneMesh ?? true;

  // Station Presets per axis
  const presets: StationPreset[] = useMemo(() => {
    if (axis === 'x') {
      return [
        { id: 'bl-center', name: 'Centerline', offset: 0.0, labelMM: 'BL 0 mm' },
        { id: 'bl-driver', name: 'Driver Tub', offset: -0.35, labelMM: 'BL -350 mm' },
        { id: 'bl-passenger', name: 'Passenger Tub', offset: 0.35, labelMM: 'BL +350 mm' },
        { id: 'bl-wishbones', name: 'Suspension', offset: -0.65, labelMM: 'BL -650 mm' },
        { id: 'bl-rim', name: 'Outer Rim', offset: 0.95, labelMM: 'BL +950 mm' },
      ];
    } else if (axis === 'z') {
      return [
        { id: 'sta-splitter', name: 'Front Splitter', offset: -2.0, labelMM: 'STA -2000 mm' },
        { id: 'sta-radiator', name: 'Radiator Core', offset: -1.3, labelMM: 'STA -1300 mm' },
        { id: 'sta-firewall', name: 'Firewall', offset: -0.4, labelMM: 'STA -400 mm' },
        { id: 'sta-engine', name: 'Powertrain', offset: 0.75, labelMM: 'STA +750 mm' },
        { id: 'sta-diffuser', name: 'Rear Diffuser', offset: 1.8, labelMM: 'STA +1800 mm' },
      ];
    } else {
      // Y axis
      return [
        { id: 'wl-roof', name: 'Roof Skin', offset: 0.4, labelMM: 'WL +1350 mm' },
        { id: 'wl-beltline', name: 'Beltline', offset: 0.0, labelMM: 'WL +950 mm' },
        { id: 'wl-cockpit', name: 'Cockpit / Seats', offset: -0.2, labelMM: 'WL +750 mm' },
        { id: 'wl-chassis', name: 'Chassis / Block', offset: -0.5, labelMM: 'WL +450 mm' },
        { id: 'wl-floor', name: 'Aero Floorpan', offset: -0.8, labelMM: 'WL +150 mm' },
      ];
    }
  }, [axis]);

  // Readout labels and slider bounds
  const { min, max, step, currentMM, readoutLabel, axisTitle } = useMemo(() => {
    if (axis === 'x') {
      const mm = Math.round(offset * 1000);
      return {
        min: -1.1,
        max: 1.1,
        step: 0.01,
        currentMM: mm,
        readoutLabel: `BL ${mm >= 0 ? '+' : ''}${mm} mm`,
        axisTitle: 'SAGITTAL LONGITUDINAL (CENTERLINE X)',
      };
    } else if (axis === 'z') {
      const mm = Math.round(offset * 1000);
      return {
        min: -2.2,
        max: 2.2,
        step: 0.02,
        currentMM: mm,
        readoutLabel: `STA ${mm >= 0 ? '+' : ''}${mm} mm`,
        axisTitle: 'TRANSVERSE STATION (FORE-AFT Z)',
      };
    } else {
      const mm = Math.round((0.95 + offset) * 1000);
      return {
        min: -0.8,
        max: 0.5,
        step: 0.01,
        currentMM: mm,
        readoutLabel: `WL +${mm} mm`,
        axisTitle: 'PLANFORM WATERLINE (ROOF-TO-FLOOR Y)',
      };
    }
  }, [axis, offset]);

  if (!isEnabled) return null;

  const handleNudge = (delta: number) => {
    const next = Math.max(min, Math.min(max, Number((offset + delta).toFixed(3))));
    setSectionPlanes({ offset: next, autoScan: false, stationPreset: null });
  };

  return (
    <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-40 w-[95vw] max-w-xl bg-surface/90 border border-surface-border rounded-xl p-3 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 select-none font-mono text-[11px] text-ivory">
      {/* Header Bar */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-surface-border">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded bg-cyan-950/60 border border-cyan-500/50 text-cyan-400">
            <Scissors size={13} />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider text-ivory-bright flex items-center gap-2">
              <span>CAD Section Slicing Metrology</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 font-mono">
                {readoutLabel}
              </span>
            </div>
            <div className="text-[8px] text-ivory-dim tracking-tight">
              {axisTitle}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* Close HUD */}
          <button
            onClick={() => setSectionPlanes({ enabled: false })}
            className="p-1 rounded text-ivory-dim hover:text-ivory hover:bg-surface-elevated transition-colors"
            title="Close Section HUD (X)"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Axis Selection Tabs */}
      <div className="grid grid-cols-3 gap-1.5 mb-2.5">
        <button
          onClick={() => setSectionPlanes({ axis: 'y', offset: 0, autoScan: false, stationPreset: null })}
          className={`flex flex-col items-center py-1.5 px-2 rounded border text-center transition-all ${
            axis === 'y'
              ? 'border-cyan-500 bg-cyan-950/50 text-cyan-300 font-bold shadow-[0_0_8px_rgba(6,182,212,0.25)]'
              : 'border-surface-border bg-surface-elevated/40 text-ivory-dim hover:text-ivory'
          }`}
        >
          <span className="text-[9px] uppercase font-bold tracking-wider">Y: Waterline</span>
          <span className="text-[7.5px] opacity-75">Roof-to-Chassis</span>
        </button>

        <button
          onClick={() => setSectionPlanes({ axis: 'x', offset: 0, autoScan: false, stationPreset: null })}
          className={`flex flex-col items-center py-1.5 px-2 rounded border text-center transition-all ${
            axis === 'x'
              ? 'border-cyan-500 bg-cyan-950/50 text-cyan-300 font-bold shadow-[0_0_8px_rgba(6,182,212,0.25)]'
              : 'border-surface-border bg-surface-elevated/40 text-ivory-dim hover:text-ivory'
          }`}
        >
          <span className="text-[9px] uppercase font-bold tracking-wider">X: Sagittal</span>
          <span className="text-[7.5px] opacity-75">50/50 Centerline</span>
        </button>

        <button
          onClick={() => setSectionPlanes({ axis: 'z', offset: 0, autoScan: false, stationPreset: null })}
          className={`flex flex-col items-center py-1.5 px-2 rounded border text-center transition-all ${
            axis === 'z'
              ? 'border-cyan-500 bg-cyan-950/50 text-cyan-300 font-bold shadow-[0_0_8px_rgba(6,182,212,0.25)]'
              : 'border-surface-border bg-surface-elevated/40 text-ivory-dim hover:text-ivory'
          }`}
        >
          <span className="text-[9px] uppercase font-bold tracking-wider">Z: Transverse</span>
          <span className="text-[7.5px] opacity-75">Fore-Aft Stations</span>
        </button>
      </div>

      {/* Automotive Metrology Station Presets */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 mb-2.5 scrollbar-none">
        <span className="text-[8px] uppercase tracking-wider text-ivory-dim shrink-0 mr-1">
          Stations:
        </span>
        {presets.map((p) => {
          const isActive = sectionPlanes.stationPreset === p.id || Math.abs(offset - p.offset) < 0.03;
          return (
            <button
              key={p.id}
              onClick={() => {
                setSectionPlanes({
                  offset: p.offset,
                  autoScan: false,
                  stationPreset: p.id,
                });
              }}
              className={`px-2 py-0.5 rounded text-[8.5px] uppercase border whitespace-nowrap transition-all ${
                isActive
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-bold'
                  : 'border-surface-border bg-surface-elevated/30 text-ivory-dim hover:text-ivory'
              }`}
            >
              {p.name}
            </button>
          );
        })}
      </div>

      {/* Continuous Scrubber Slider & Nudge Controls */}
      <div className="bg-surface-elevated/60 border border-surface-border rounded-lg p-2 mb-2.5">
        <div className="flex items-center justify-between text-[9px] mb-1 text-ivory-dim">
          <span>Coordinate Scrub</span>
          <span className="font-bold text-cyan-300">{readoutLabel}</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Nudge Minus */}
          <button
            onClick={() => handleNudge(-step * 2)}
            className="p-1 rounded border border-surface-border hover:bg-surface-elevated text-ivory-dim hover:text-ivory shrink-0"
            title="Step Backwards"
          >
            <ChevronLeft size={11} />
          </button>

          {/* Precision Range Slider */}
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={offset}
            onChange={(e) => {
              setSectionPlanes({
                offset: parseFloat(e.target.value),
                autoScan: false,
                stationPreset: null,
              });
            }}
            className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-surface-border rounded"
            title="Scrub Cut Coordinate"
          />

          {/* Nudge Plus */}
          <button
            onClick={() => handleNudge(step * 2)}
            className="p-1 rounded border border-surface-border hover:bg-surface-elevated text-ivory-dim hover:text-ivory shrink-0"
            title="Step Forwards"
          >
            <ChevronRight size={11} />
          </button>
        </div>
      </div>

      {/* Action Tools Row */}
      <div className="flex items-center justify-between pt-1 border-t border-surface-border text-[9px]">
        <div className="flex items-center gap-1.5">
          {/* Invert Normal Direction */}
          <button
            onClick={() => setSectionPlanes({ inverted: !inverted })}
            className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-all ${
              inverted
                ? 'border-cyan-400 bg-cyan-950/70 text-cyan-300 font-bold'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
            title="Invert Cut Half-Space (Reveal opposite side)"
          >
            <FlipHorizontal2 size={10} />
            <span>Invert Cut</span>
          </button>

          {/* Auto-Scan Tomography */}
          <button
            onClick={() => setSectionPlanes({ autoScan: !autoScan })}
            className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-all ${
              autoScan
                ? 'border-emerald-500 bg-emerald-950/60 text-emerald-300 font-bold shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                : 'border-surface-border text-ivory-dim hover:text-ivory'
            }`}
            title="Toggle Motorized Tomography Auto-Scan Sweep"
          >
            {autoScan ? <Pause size={10} /> : <Play size={10} />}
            <span>Auto-Scan</span>
          </button>

          {/* Scan Speed Selector (when autoScan is active) */}
          {autoScan && (
            <div className="flex items-center gap-0.5">
              {[0.5, 1.0, 2.0].map((s) => (
                <button
                  key={s}
                  onClick={() => setSectionPlanes({ scanSpeed: s })}
                  className={`px-1.5 py-0.2 rounded text-[7.5px] border ${
                    scanSpeed === s
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 font-bold'
                      : 'border-surface-border text-ivory-dim hover:text-ivory'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Show 3D Guide Plane */}
          <button
            onClick={() => setSectionPlanes({ showPlaneMesh: !showPlaneMesh })}
            className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-all ${
              showPlaneMesh
                ? 'border-surface-border text-ivory-bright font-bold'
                : 'border-surface-border text-ivory-dim opacity-50'
            }`}
            title="Toggle 3D Visualizer Plane Grid"
          >
            <Grid size={10} />
            <span>Guide Grid</span>
          </button>

          {/* Reset Datum to 0 */}
          <button
            onClick={() => setSectionPlanes({ offset: 0, autoScan: false, stationPreset: null })}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-surface-border text-ivory-dim hover:text-ivory hover:bg-surface-elevated transition-colors"
            title="Reset Datum to Zero"
          >
            <RotateCcw size={10} />
            <span>Datum 0</span>
          </button>
        </div>
      </div>
    </div>
  );
}
