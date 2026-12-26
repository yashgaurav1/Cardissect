'use client';

import React, { useState } from 'react';
import { useVehicleStore } from '../stores/vehicleStore';
import { VEHICLE_REGISTRY, getVehicleData, STEP1_SINGLE_CAR_MODE } from '../data/vehicleRegistry';
import { VehicleRecord } from '../types/vehicle';
import {
  X,
  ArrowRightLeft,
  Layers,
  ShieldCheck,
  Scale,
  Gauge,
  Zap,
  ChevronDown,
  ChevronUp,
  Activity,
  Wind,
  Radar,
} from 'lucide-react';

// 6-Axis Comparative Hexagonal Radar Spider Chart
function ComparativeRadarChart({ v1, v2 }: { v1: VehicleRecord; v2: VehicleRecord }) {
  const v1Power = v1.engine?.peakPowerHP.value ?? (v1.electricDrive?.combinedOutputPowerKW.value ? v1.electricDrive.combinedOutputPowerKW.value * 1.36 : 400);
  const v2Power = v2.engine?.peakPowerHP.value ?? (v2.electricDrive?.combinedOutputPowerKW.value ? v2.electricDrive.combinedOutputPowerKW.value * 1.36 : 400);

  const v1Speed = v1.performance.topSpeedKMH.value ?? 300;
  const v2Speed = v2.performance.topSpeedKMH.value ?? 300;

  const v1Torque = v1.engine?.peakTorqueNM.value ?? (v1.electricDrive?.combinedOutputTorqueNM.value ? v1.electricDrive.combinedOutputTorqueNM.value : 500);
  const v2Torque = v2.engine?.peakTorqueNM.value ?? (v2.electricDrive?.combinedOutputTorqueNM.value ? v2.electricDrive.combinedOutputTorqueNM.value : 500);

  const v1Downforce = v1.aerodynamics?.downforceMaxKG?.value ?? 150;
  const v2Downforce = v2.aerodynamics?.downforceMaxKG?.value ?? 150;

  const v1Weight = v1.mass.curbWeightDIN_KG.value ?? 1500;
  const v2Weight = v2.mass.curbWeightDIN_KG.value ?? 1500;

  const v1Accel = v1.performance.acceleration0to100KMH?.value ?? 3.5;
  const v2Accel = v2.performance.acceleration0to100KMH?.value ?? 3.5;

  const norm = (val: number, min: number, max: number) => Math.max(0.12, Math.min(1.0, (val - min) / (max - min)));

  const axes = [
    { label: 'PWR', v1: norm(v1Power, 300, 1900), v2: norm(v2Power, 300, 1900) },
    { label: 'SPD', v1: norm(v1Speed, 250, 480), v2: norm(v2Speed, 250, 480) },
    { label: 'TRQ', v1: norm(v1Torque, 350, 2000), v2: norm(v2Torque, 350, 2000) },
    { label: 'AERO', v1: norm(v1Downforce, 50, 1000), v2: norm(v2Downforce, 50, 1000) },
    { label: 'AGIL', v1: norm(2400 - v1Weight, 400, 1500), v2: norm(2400 - v2Weight, 400, 1500) },
    { label: 'ACC', v1: norm(5.0 - v1Accel, 0, 3.2), v2: norm(5.0 - v2Accel, 0, 3.2) },
  ];

  const size = 160;
  const cx = 80;
  const cy = 80;
  const r = 52;

  const getPoint = (idx: number, ratio: number) => {
    const angle = (Math.PI * 2 / 6) * idx - Math.PI / 2;
    return {
      x: cx + r * ratio * Math.cos(angle),
      y: cy + r * ratio * Math.sin(angle),
    };
  };

  const poly1 = axes.map((a, i) => {
    const p = getPoint(i, a.v1);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');

  const poly2 = axes.map((a, i) => {
    const p = getPoint(i, a.v2);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="flex flex-col items-center justify-center p-2 mb-3 bg-surface-elevated/40 rounded border border-surface-border/60">
      <div className="flex items-center justify-between w-full px-2 pb-1 text-[8px] uppercase tracking-wider text-ivory-dim">
        <span className="flex items-center gap-1 font-bold text-red-400"><span className="w-1.5 h-1.5 rounded-xs bg-red-500 inline-block" /> {v1.model}</span>
        <span className="text-titanium">6-AXIS RADAR</span>
        <span className="flex items-center gap-1 font-bold text-sky-400"><span className="w-1.5 h-1.5 rounded-xs bg-sky-400 inline-block" /> {v2.model}</span>
      </div>
      <svg width={size} height={size} className="overflow-visible">
        {/* Concentric Grid Rings */}
        {[0.25, 0.5, 0.75, 1.0].map((ring, idx) => {
          const ringPoints = [0, 1, 2, 3, 4, 5].map((i) => {
            const p = getPoint(i, ring);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={idx}
              points={ringPoints}
              fill="none"
              stroke="#334155"
              strokeWidth={idx === 3 ? "1.2" : "0.7"}
              strokeDasharray={idx < 3 ? "2 2" : undefined}
            />
          );
        })}

        {/* Axis Spokes & Labels */}
        {axes.map((a, i) => {
          const outer = getPoint(i, 1.0);
          const labelPt = getPoint(i, 1.25);
          return (
            <g key={i}>
              <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#334155" strokeWidth="0.8" />
              <text
                x={labelPt.x}
                y={labelPt.y}
                fill="#94a3b8"
                fontSize="7"
                fontFamily="monospace"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {a.label}
              </text>
            </g>
          );
        })}

        {/* V1 Polygon (Red / Crimson) */}
        <polygon
          points={poly1}
          fill="rgba(239, 68, 68, 0.25)"
          stroke="#ef4444"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* V2 Polygon (Cyan / Sky) */}
        <polygon
          points={poly2}
          fill="rgba(56, 189, 248, 0.25)"
          stroke="#38bdf8"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function CompareOverlayHUD() {
  const {
    activeVehicleId,
    vehicleData,
    compareVehicleId,
    compareVehicleData,
    compareMode,
    setCompareMode,
    setCompareVehicle,
    setActiveVehicle,
    ghostOpacity,
    setGhostOpacity,
  } = useVehicleStore();

  const [expandedHeadToHead, setExpandedHeadToHead] = useState(true);
  const [showRadar, setShowRadar] = useState(true);

  const v1 = vehicleData || getVehicleData(activeVehicleId);
  const v2 = compareVehicleData;

  // In single-car focus mode, comparison HUD is disabled
  if (STEP1_SINGLE_CAR_MODE) {
    return null;
  }

  // When comparison mode is inactive, render a sleek floating "VS COMPARE" pill in the viewport
  if (compareMode === 'none' || !v2) {
    return (
      <div className="absolute top-14 right-4 z-30 font-mono text-[10px]">
        <button
          onClick={() => {
            // Default to Bugatti Chiron or Porsche 911 depending on current car
            const defaultCompareId =
              activeVehicleId === 'bugatti-chiron-super-sport'
                ? 'koenigsegg-jesko'
                : 'bugatti-chiron-super-sport';
            const compareData = getVehicleData(defaultCompareId);
            setCompareVehicle(defaultCompareId, compareData);
            setCompareMode('ghost_overlay');
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-surface/90 hover:bg-surface-elevated border border-surface-border hover:border-titanium text-ivory-muted hover:text-ivory rounded-md shadow-lg backdrop-blur-md transition-all group"
          title="Initiate 3D Vehicle Comparison Overlay"
        >
          <Layers size={13} className="text-titanium-bright group-hover:rotate-12 transition-transform" />
          <span className="uppercase font-semibold tracking-wider">Compare VS</span>
        </button>
      </div>
    );
  }

  // Calculate Comprehensive Deltas
  const deltaLength = (v2.dimensions.lengthMM.value ?? 0) - (v1.dimensions.lengthMM.value ?? 0);
  const deltaWheelbase = (v2.dimensions.wheelbaseMM.value ?? 0) - (v1.dimensions.wheelbaseMM.value ?? 0);
  const deltaWeight = (v2.mass.curbWeightDIN_KG.value ?? 0) - (v1.mass.curbWeightDIN_KG.value ?? 0);

  const v1Power =
    v1.engine?.peakPowerHP.value ??
    (v1.electricDrive?.combinedOutputPowerKW.value
      ? Math.round(v1.electricDrive.combinedOutputPowerKW.value * 1.35962)
      : 0);
  const v2Power =
    v2.engine?.peakPowerHP.value ??
    (v2.electricDrive?.combinedOutputPowerKW.value
      ? Math.round(v2.electricDrive.combinedOutputPowerKW.value * 1.35962)
      : 0);
  const deltaPower = v2Power - v1Power;

  const deltaVmax = (v2.performance.topSpeedKMH.value ?? 0) - (v1.performance.topSpeedKMH.value ?? 0);

  // Power to weight ratios (PS / tonne)
  const v1PtoW =
    v1.mass.curbWeightDIN_KG.value && v1Power
      ? Math.round((v1Power / (v1.mass.curbWeightDIN_KG.value / 1000)))
      : null;
  const v2PtoW =
    v2.mass.curbWeightDIN_KG.value && v2Power
      ? Math.round((v2Power / (v2.mass.curbWeightDIN_KG.value / 1000)))
      : null;
  const deltaPtoW = v1PtoW && v2PtoW ? v2PtoW - v1PtoW : null;

  // Downforce at reference speed
  const v1Downforce = v1.aerodynamics?.downforceMaxKG?.value ?? null;
  const v2Downforce = v2.aerodynamics?.downforceMaxKG?.value ?? null;
  const deltaDownforce = v1Downforce && v2Downforce ? v2Downforce - v1Downforce : null;

  // 0-100 km/h acceleration
  const v1Accel = v1.performance.acceleration0to100KMH?.value ?? null;
  const v2Accel = v2.performance.acceleration0to100KMH?.value ?? null;
  const deltaAccel = v1Accel && v2Accel ? +(v2Accel - v1Accel).toFixed(2) : null;

  // Swap Primary and Secondary Vehicles
  const handleSwapVehicles = () => {
    const currentPrimaryId = activeVehicleId;
    const currentPrimaryData = v1;
    const currentSecondaryId = compareVehicleId!;
    const currentSecondaryData = v2;

    setActiveVehicle(currentSecondaryId, currentSecondaryData);
    setCompareVehicle(currentPrimaryId, currentPrimaryData);
  };

  // Change secondary vehicle directly
  const handleSelectSecondary = (newId: string) => {
    if (newId === activeVehicleId) return;
    const data = getVehicleData(newId);
    setCompareVehicle(newId, data);
  };

  const allVehicles = Object.entries(VEHICLE_REGISTRY).map(([id, rec]) => ({
    id,
    make: rec.make,
    model: rec.model,
    category: rec.category,
  }));

  return (
    <div className="absolute top-14 right-4 z-40 w-84 sm:w-92 bg-surface/95 border border-titanium/60 backdrop-blur-md rounded-lg shadow-2xl p-4 font-mono text-[11px] select-none animate-in fade-in slide-in-from-right-4 max-h-[85vh] overflow-y-auto">
      {/* Header */}
      <div className="flex justify-between items-center border-b border-surface-border pb-2.5 mb-2.5">
        <div className="flex items-center gap-2">
          <Layers size={13} className="text-titanium-bright" />
          <span className="text-[10px] text-titanium uppercase tracking-wider font-bold">
            VEHICLE COMPARISON HUD
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSwapVehicles}
            className="text-ivory-dim hover:text-titanium-bright transition-colors p-1 rounded hover:bg-surface-elevated"
            title="Swap Primary & Secondary Vehicles"
          >
            <ArrowRightLeft size={13} />
          </button>
          <button
            onClick={() => {
              setCompareMode('none');
              setCompareVehicle(null, null);
            }}
            className="text-ivory-dim hover:text-ivory transition-colors p-1 rounded hover:bg-surface-elevated"
            title="Close Comparison"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Mode Selector: Ghost Overlay vs Split View */}
      <div className="flex bg-surface-elevated border border-surface-border rounded p-0.5 mb-2">
        <button
          onClick={() => setCompareMode('ghost_overlay')}
          className={`flex-1 py-1 text-[9px] uppercase tracking-wider rounded font-mono transition-colors ${
            compareMode === 'ghost_overlay'
              ? 'bg-titanium/20 text-titanium-bright font-bold border border-titanium/40'
              : 'text-ivory-dim hover:text-ivory'
          }`}
        >
          Ghost Overlay
        </button>
        <button
          onClick={() => setCompareMode('split_view')}
          className={`flex-1 py-1 text-[9px] uppercase tracking-wider rounded font-mono transition-colors ${
            compareMode === 'split_view'
              ? 'bg-titanium/20 text-titanium-bright font-bold border border-titanium/40'
              : 'text-ivory-dim hover:text-ivory'
          }`}
        >
          Split View
        </button>
      </div>

      {/* Ghost Opacity Slider (when Ghost Overlay active) */}
      {compareMode === 'ghost_overlay' && (
        <div className="flex items-center justify-between gap-2 px-1 mb-2.5 text-[9px] font-mono bg-surface-elevated/40 p-1.5 rounded border border-surface-border/40">
          <span className="text-ivory-dim uppercase tracking-wider">Ghost Opacity:</span>
          <div className="flex items-center gap-2 flex-1 max-w-[140px]">
            <input
              type="range"
              min="0.1"
              max="0.85"
              step="0.05"
              value={ghostOpacity ?? 0.35}
              onChange={(e) => setGhostOpacity(parseFloat(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer h-1.5 bg-surface-elevated rounded"
            />
            <span className="text-sky-400 font-bold font-mono w-7 text-right">
              {Math.round((ghostOpacity ?? 0.35) * 100)}%
            </span>
          </div>
        </div>
      )}

      {/* Vehicle Titles & Secondary Selector Dropdown */}
      <div className="space-y-2 mb-3 bg-surface-elevated/70 p-2.5 rounded border border-surface-border/60">
        {/* Primary Car */}
        <div className="flex items-center justify-between text-[10px]">
          <div className="flex items-center gap-2 truncate pr-2">
            <div className="w-2.5 h-2.5 rounded-xs bg-red-500 shrink-0" />
            <span className="text-ivory font-bold truncate">
              {v1.make} {v1.model}
            </span>
          </div>
          <span className="text-[8px] uppercase tracking-wider text-ivory-dim bg-background px-1.5 py-0.5 rounded shrink-0">
            PRIMARY
          </span>
        </div>

        {/* Secondary Car Selector */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <div className="flex items-center gap-2 truncate pr-2">
              <div className="w-2.5 h-2.5 rounded-xs bg-sky-400 shrink-0" />
              <span className="text-sky-300 font-bold truncate">
                {v2.make} {v2.model}
              </span>
            </div>
            <span className="text-[8px] uppercase tracking-wider text-sky-400 bg-sky-950/60 px-1.5 py-0.5 rounded border border-sky-800 shrink-0">
              {compareMode === 'split_view' ? 'SPLIT' : 'GHOST'}
            </span>
          </div>

          <div className="relative pt-1">
            <select
              value={compareVehicleId || ''}
              onChange={(e) => handleSelectSecondary(e.target.value)}
              className="w-full bg-background border border-surface-border rounded px-2 py-1 text-[10px] text-ivory focus:outline-none focus:border-titanium cursor-pointer"
            >
              {allVehicles.map((c) => (
                <option key={c.id} value={c.id} disabled={c.id === activeVehicleId}>
                  {c.make} {c.model} ({c.category.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 6-Axis Comparative Radar Spider Chart */}
      <div className="mb-2.5">
        <div className="flex justify-between items-center text-[9px] uppercase tracking-wider text-ivory-dim mb-1 px-1">
          <span className="flex items-center gap-1 font-semibold text-titanium">
            <Radar size={11} /> 6-AXIS RADAR METROLOGY
          </span>
          <button
            onClick={() => setShowRadar(!showRadar)}
            className="text-titanium-bright hover:text-ivory underline text-[8px]"
          >
            {showRadar ? 'HIDE' : 'SHOW'}
          </button>
        </div>
        {showRadar && <ComparativeRadarChart v1={v1} v2={v2} />}
      </div>

      {/* Head-to-Head Performance Benchmark Toggle */}
      <div className="border-t border-surface-border/60 pt-2 mb-2">
        <button
          onClick={() => setExpandedHeadToHead(!expandedHeadToHead)}
          className="w-full flex items-center justify-between text-[9px] uppercase tracking-wider text-titanium hover:text-titanium-bright py-1"
        >
          <span className="flex items-center gap-1.5 font-bold">
            <Zap size={11} /> HEAD-TO-HEAD BENCHMARK
          </span>
          {expandedHeadToHead ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>

        {expandedHeadToHead && (
          <div className="mt-2 space-y-2 bg-background/60 p-2.5 rounded border border-surface-border/50 text-[10px]">
            {/* Power Delta & Advantage */}
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-ivory-muted">Power Output:</span>
                <span className="text-ivory font-bold">{v1Power} vs {v2Power} hp</span>
              </div>
              <div className="flex items-center gap-1.5 text-[9px]">
                <div className="flex-1 h-1.5 bg-surface-elevated rounded overflow-hidden flex">
                  <div
                    className="h-full bg-red-500/80"
                    style={{ width: `${(v1Power / (v1Power + v2Power)) * 100}%` }}
                    title={`${v1.model}: ${v1Power} hp`}
                  />
                  <div
                    className="h-full bg-sky-400/80"
                    style={{ width: `${(v2Power / (v1Power + v2Power)) * 100}%` }}
                    title={`${v2.model}: ${v2Power} hp`}
                  />
                </div>
                <span className={`font-bold shrink-0 ${deltaPower >= 0 ? 'text-sky-400' : 'text-red-400'}`}>
                  {deltaPower >= 0 ? `+${deltaPower} hp (V2)` : `+${Math.abs(deltaPower)} hp (V1)`}
                </span>
              </div>
            </div>

            {/* Power-to-Weight Ratio */}
            {v1PtoW && v2PtoW && (
              <div className="space-y-1 border-t border-surface-border/30 pt-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-ivory-muted">Power-to-Weight:</span>
                  <span className="text-ivory font-bold">{v1PtoW} vs {v2PtoW} PS/t</span>
                </div>
                <div className="flex items-center gap-1.5 text-[9px]">
                  <div className="flex-1 h-1.5 bg-surface-elevated rounded overflow-hidden flex">
                    <div
                      className="h-full bg-red-500/80"
                      style={{ width: `${(v1PtoW / (v1PtoW + v2PtoW)) * 100}%` }}
                    />
                    <div
                      className="h-full bg-sky-400/80"
                      style={{ width: `${(v2PtoW / (v1PtoW + v2PtoW)) * 100}%` }}
                    />
                  </div>
                  <span className={`font-bold shrink-0 ${deltaPtoW! >= 0 ? 'text-sky-400' : 'text-red-400'}`}>
                    {deltaPtoW! >= 0 ? `+${deltaPtoW} PS/t` : `${deltaPtoW} PS/t`}
                  </span>
                </div>
              </div>
            )}

            {/* Vmax Delta */}
            <div className="flex justify-between items-center border-t border-surface-border/30 pt-1.5">
              <span className="text-ivory-muted">Top Speed (Vmax):</span>
              <div className="flex items-center gap-2">
                <span className="text-ivory">{v1.performance.topSpeedKMH.value} vs {v2.performance.topSpeedKMH.value} km/h</span>
                <span className={`font-bold ${deltaVmax >= 0 ? 'text-sky-400' : 'text-red-400'}`}>
                  {deltaVmax >= 0 ? `+${deltaVmax}` : deltaVmax}
                </span>
              </div>
            </div>

            {/* 0-100 km/h Delta */}
            {v1Accel && v2Accel && (
              <div className="flex justify-between items-center border-t border-surface-border/30 pt-1.5">
                <span className="text-ivory-muted">0–100 km/h:</span>
                <div className="flex items-center gap-2">
                  <span className="text-ivory">{v1Accel}s vs {v2Accel}s</span>
                  <span className={`font-bold ${deltaAccel! < 0 ? 'text-sky-400' : 'text-red-400'}`}>
                    {deltaAccel! < 0 ? `${deltaAccel}s (Faster)` : `+${deltaAccel}s`}
                  </span>
                </div>
              </div>
            )}

            {/* Downforce Delta */}
            {v1Downforce && v2Downforce && (
              <div className="flex justify-between items-center border-t border-surface-border/30 pt-1.5">
                <span className="text-ivory-muted">Max Downforce:</span>
                <div className="flex items-center gap-2">
                  <span className="text-ivory">{v1Downforce} vs {v2Downforce} kg</span>
                  <span className={`font-bold ${deltaDownforce! >= 0 ? 'text-sky-400' : 'text-red-400'}`}>
                    {deltaDownforce! >= 0 ? `+${deltaDownforce} kg` : `${deltaDownforce} kg`}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Comparative Dimensional Deltas */}
      <div className="space-y-2 border-t border-surface-border/60 pt-2.5 text-[10px]">
        <div className="text-[9px] uppercase tracking-wider text-ivory-dim font-semibold mb-1">
          CHASSIS & MASS METROLOGY
        </div>

        {/* Length Delta */}
        <div className="flex justify-between items-center">
          <span className="text-ivory-muted">Overall Length</span>
          <div className="flex items-center gap-2">
            <span className="text-ivory">{v2.dimensions.lengthMM.value} mm</span>
            <span className={`font-bold ${deltaLength >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {deltaLength >= 0 ? `+${deltaLength}` : deltaLength} mm
            </span>
          </div>
        </div>

        {/* Wheelbase Delta */}
        <div className="flex justify-between items-center">
          <span className="text-ivory-muted">Wheelbase</span>
          <div className="flex items-center gap-2">
            <span className="text-ivory">{v2.dimensions.wheelbaseMM.value} mm</span>
            <span className={`font-bold ${deltaWheelbase >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {deltaWheelbase >= 0 ? `+${deltaWheelbase}` : deltaWheelbase} mm
            </span>
          </div>
        </div>

        {/* Weight Delta */}
        <div className="flex justify-between items-center">
          <span className="text-ivory-muted">DIN Curb Weight</span>
          <div className="flex items-center gap-2">
            <span className="text-ivory">{v2.mass.curbWeightDIN_KG.value} kg</span>
            <span className={`font-bold ${deltaWeight >= 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {deltaWeight >= 0 ? `+${deltaWeight}` : deltaWeight} kg
            </span>
          </div>
        </div>
      </div>

      {/* Alignment Note */}
      <div className="mt-3 pt-2 border-t border-surface-border/40 text-[8px] text-ivory-dim text-center uppercase tracking-wider">
        MODELS ARE WHEELBASE-CENTERED TO GROUND AT (0,0,0)
      </div>
    </div>
  );
}
