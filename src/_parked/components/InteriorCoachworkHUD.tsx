'use client';

import React, { useState, useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import {
  calculateInteriorDynamics,
  InteriorCalculationResult,
  INTERIOR_PRESETS,
  INTERIOR_CONSTANTS,
} from '../simulation/interiorErgonomicsDynamics';
import { Shield, Eye, Activity, Wind, User, Layers, Gauge, Crosshair } from 'lucide-react';

export function InteriorCoachworkHUD() {
  const { telemetry } = useSimulationStore();

  const [interiorView, setInteriorView] = useState<'h_point_cad' | 'crash_dyno'>('h_point_cad');
  const [presetId, setPresetId] = useState<string>('threshold_braking');
  const [liveSync, setLiveSync] = useState<boolean>(true);
  const [manualHeightCm, setManualHeightCm] = useState<number>(180);
  const [manualWeightKg, setManualWeightKg] = useState<number>(75);
  const [manualPedalForceN, setManualPedalForceN] = useState<number>(850);
  const [manualDecelG, setManualDecelG] = useState<number>(1.65);
  const [manualSolarFlux, setManualSolarFlux] = useState<number>(650);
  const [hvacLevel, setHvacLevel] = useState<'OFF' | 'LOW' | 'MED' | 'MAX_TRACK'>('MAX_TRACK');

  // In live sync, map braking and deceleration to live physics
  const decelG = Math.min(2.5, Math.max(0, -(telemetry.accelG || 0)));
  const effectivePedalForce = liveSync
    ? (decelG > 0.05 ? Math.min(950, Math.max(0, decelG * 520)) : manualPedalForceN)
    : manualPedalForceN;
  const effectiveDecelG = liveSync
    ? (decelG > 0.05 ? decelG : manualDecelG)
    : manualDecelG;

  const interiorData: InteriorCalculationResult = useMemo(() => {
    return calculateInteriorDynamics({
      driverHeightCm: manualHeightCm,
      driverWeightKg: manualWeightKg,
      brakePedalForceN: effectivePedalForce,
      decelerationG: effectiveDecelG,
      ambientSolarFluxWm2: manualSolarFlux,
      cabinHVACLevel: hvacLevel,
    });
  }, [manualHeightCm, manualWeightKg, effectivePedalForce, effectiveDecelG, manualSolarFlux, hvacLevel]);

  return (
    <div className="w-full bg-surface-elevated/90 backdrop-blur-md border border-surface-border rounded p-4 font-mono select-none space-y-4">
      {/* Studio Header & Controls */}
      <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
          <div className="flex items-center gap-2">
            <User size={16} className="text-cyan-400" />
            <div>
              <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                INTERIOR ERGONOMICS & DECELERATION DISSIPATION STUDIO
              </span>
              <span className="text-[8px] text-ivory-dim">
                SAE J1100 H-Point Kinematics, Billet Pedal Box Leverage & FIA 8862-2009 60G Impact Safety (ADS-2026 Ch. 80)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* View Switcher */}
            <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8.5px]">
              <button
                onClick={() => setInteriorView('h_point_cad')}
                className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                  interiorView === 'h_point_cad'
                    ? 'bg-titanium text-background font-bold shadow'
                    : 'text-ivory-dim hover:text-ivory'
                }`}
              >
                CAD H-Point & Sightline Cutaway
              </button>
              <button
                onClick={() => setInteriorView('crash_dyno')}
                className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                  interiorView === 'crash_dyno'
                    ? 'bg-titanium text-background font-bold shadow'
                    : 'text-ivory-dim hover:text-ivory'
                }`}
              >
                Deceleration & 60G Impact Dyno
              </button>
            </div>

            {/* Live Sync Toggle */}
            <button
              onClick={() => setLiveSync(!liveSync)}
              className={`px-2 py-0.5 text-[8px] rounded border transition-all uppercase tracking-wider ${
                liveSync
                  ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 font-bold'
                  : 'bg-surface-elevated text-ivory-dim border-surface-border hover:text-ivory'
              }`}
            >
              {liveSync ? '● Live Telemetry Sync' : '○ Manual Test Rig'}
            </button>
          </div>
        </div>

        {/* 5 Curated Motorsport Presets */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[8px] text-ivory-dim uppercase tracking-wider mr-1">Load Presets:</span>
          {INTERIOR_PRESETS.map((p) => {
            const isSelected = presetId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setPresetId(p.id);
                  setLiveSync(false);
                  setManualHeightCm(p.state.driverHeightCm);
                  setManualWeightKg(p.state.driverWeightKg);
                  setManualPedalForceN(p.state.brakePedalForceN);
                  setManualDecelG(p.state.decelerationG);
                  setManualSolarFlux(p.state.ambientSolarFluxWm2 ?? 650);
                  setHvacLevel(p.state.cabinHVACLevel);
                }}
                className={`px-2 py-0.5 text-[8px] rounded border transition-all ${
                  isSelected
                    ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 font-bold shadow-sm'
                    : 'bg-surface-elevated text-ivory-dim border-surface-border hover:border-ivory-dim/40 hover:text-ivory'
                }`}
                title={p.description}
              >
                {p.name.split('(')[0].trim()}
              </button>
            );
          })}
        </div>

        {/* Manual Sliders */}
        {!liveSync && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-1 text-[8px] border-t border-surface-border/40">
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>Driver Stature:</span>
                <span className="text-cyan-400 font-mono font-bold">{manualHeightCm} cm</span>
              </div>
              <input
                type="range"
                min="155"
                max="200"
                step="1"
                value={manualHeightCm}
                onChange={(e) => setManualHeightCm(parseInt(e.target.value))}
                className="w-full accent-cyan-400 h-1 bg-surface-border rounded cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>Driver Weight:</span>
                <span className="text-amber-400 font-mono font-bold">{manualWeightKg} kg</span>
              </div>
              <input
                type="range"
                min="50"
                max="120"
                step="1"
                value={manualWeightKg}
                onChange={(e) => setManualWeightKg(parseInt(e.target.value))}
                className="w-full accent-amber-400 h-1 bg-surface-border rounded cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>Brake Pedal Force:</span>
                <span className="text-rose-400 font-mono font-bold">{manualPedalForceN} N</span>
              </div>
              <input
                type="range"
                min="0"
                max="1000"
                step="25"
                value={manualPedalForceN}
                onChange={(e) => setManualPedalForceN(parseInt(e.target.value))}
                className="w-full accent-rose-400 h-1 bg-surface-border rounded cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>Deceleration / Crash G:</span>
                <span className="text-emerald-400 font-mono font-bold">{manualDecelG.toFixed(1)} G</span>
              </div>
              <input
                type="range"
                min="0"
                max="65"
                step="1"
                value={manualDecelG}
                onChange={(e) => setManualDecelG(parseFloat(e.target.value))}
                className="w-full accent-emerald-400 h-1 bg-surface-border rounded cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-ivory-dim mb-0.5">
                <span>Cockpit HVAC Mode:</span>
                <span className="text-cyan-400 font-mono font-bold">{hvacLevel}</span>
              </div>
              <div className="grid grid-cols-4 gap-0.5">
                {(['OFF', 'LOW', 'MED', 'MAX_TRACK'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setHvacLevel(lvl)}
                    className={`py-0.5 text-[7px] uppercase rounded border ${hvacLevel === lvl ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400 font-bold' : 'bg-surface-elevated text-ivory-dim'}`}
                  >
                    {lvl === 'MAX_TRACK' ? 'MAX' : lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* View 1: CAD H-Point & Sightline Cutaway */}
      {interiorView === 'h_point_cad' && (
        <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
          <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
            <span className="text-titanium font-bold uppercase tracking-wider">
              2D CAD Cockpit Cross-Section, SAE J1100 H-Point & Apex Sightline
            </span>
            <span className="text-ivory-dim font-mono">
              H-Point: <span className="text-cyan-400 font-bold">X={interiorData.hPointCoordsMm.x} Z={interiorData.hPointCoordsMm.z}</span> • Sightline: <span className="text-amber-400 font-bold">{interiorData.apexSightlineOverBonnetDeg}°</span> • Roof Clearance: <span className="text-emerald-400 font-bold">{interiorData.helmetRoofClearanceMm} mm</span>
            </span>
          </div>

          <div className="relative w-full h-[320px] bg-background/80 rounded border border-surface-border/60 overflow-hidden flex items-center justify-center">
            <svg viewBox="0 0 800 320" className="w-full h-full">
              <defs>
                <pattern id="interiorGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="20" y2="0" stroke="#27272a" strokeWidth="0.5" />
                  <line x1="0" y1="0" x2="0" y2="20" stroke="#27272a" strokeWidth="0.5" />
                </pattern>
                <linearGradient id="seatShellGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#3f3f46" />
                  <stop offset="100%" stopColor="#18181b" />
                </linearGradient>
              </defs>

              <rect width="800" height="320" fill="url(#interiorGrid)" />

              {/* Roof & Windshield Outline */}
              <path
                d="M 120 230 L 260 210 Q 380 90 520 90 L 680 120"
                fill="none"
                stroke="#52525b"
                strokeWidth="2.5"
              />
              <text x="520" y="82" fill="#71717a" fontSize="7" textAnchor="middle">CARBON ROOF SKIN</text>

              {/* Floor Pan */}
              <line x1="120" y1="260" x2="720" y2="260" stroke="#3f3f46" strokeWidth="3" />
              <text x="400" y="275" fill="#52525b" fontSize="7" textAnchor="middle">CARBON MONOCOQUE FLOOR PAN</text>

              {/* Carbon Bucket Seat Shell (ST.2) */}
              <g transform="translate(480, 255)">
                {/* Seat Cushion base */}
                <path
                  d="M -60 -15 L 45 -12 Q 55 -40 50 -120 L 35 -145 L 20 -140 L 32 -115 L 25 -25 L -55 -28 Z"
                  fill="url(#seatShellGrad)"
                  stroke="#06b6d4"
                  strokeWidth="2"
                />
                {/* Lateral Torso Bolster */}
                <path d="M -20 -35 Q 25 -70 20 -105" fill="none" stroke="#22d3ee" strokeWidth="1.5" strokeDasharray="3 2" />
                <text x="35" y="-155" fill="#06b6d4" fontSize="6.5" textAnchor="middle" fontWeight="bold">FIA 8862 SEAT</text>
              </g>

              {/* Driver Mannequin (Simplified Motorsport Profile) */}
              <g transform="translate(480, 255)">
                {/* H-Point Pivot Marker */}
                <circle cx="0" cy="-35" r="7" fill="#f59e0b" stroke="#18181b" strokeWidth="1.5" />
                <circle cx="0" cy="-35" r="2.5" fill="#18181b" />
                <text x="-12" y="-32" fill="#fde68a" fontSize="6.5" textAnchor="end" fontWeight="bold">H-POINT</text>

                {/* Torso link */}
                <line x1="0" y1="-35" x2="22" y2="-125" stroke="#f5f5f4" strokeWidth="5" strokeLinecap="round" />
                {/* Thigh link */}
                <line x1="0" y1="-35" x2="-85" y2="-30" stroke="#f5f5f4" strokeWidth="5" strokeLinecap="round" />
                {/* Shin link down to pedal */}
                <line x1="-85" y1="-30" x2="-160" y2="-12" stroke="#f5f5f4" strokeWidth="4.5" strokeLinecap="round" />

                {/* Driver Head & Helmet (ST.1) */}
                <circle cx="28" cy="-148" r="16" fill="#18181b" stroke="#06b6d4" strokeWidth="2" />
                {/* Visor */}
                <path d="M 18 -152 Q 10 -146 16 -140" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
                
                {/* Helmet-to-Roof Clearance Dimension */}
                <line x1="28" y1="-164" x2="28" y2="-175" stroke="#10b981" strokeWidth="1" strokeDasharray="2 2" />
                <text x="38" y="-168" fill="#34d399" fontSize="6.5" fontWeight="bold">
                  {interiorData.helmetRoofClearanceMm} mm CLEARANCE
                </text>

                {/* Eyellipse Apex Sightline Vector */}
                <line x1="16" y1="-146" x2="-280" y2="-82" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="5 3" />
                <text x="-140" y="-120" fill="#f59e0b" fontSize="7" fontWeight="bold">
                  APEX SIGHTLINE: {interiorData.apexSightlineOverBonnetDeg}° DOWNWARD
                </text>
              </g>

              {/* Billet Pedal Box & Brake Pushrod (ST.4) */}
              <g transform="translate(260, 245)">
                {/* Pivot Box */}
                <rect x="-8" y="-8" width="16" height="16" rx="2" fill="#27272a" stroke="#71717a" strokeWidth="1" />
                {/* Brake Pedal Arm */}
                <line x1="0" y1="0" x2="45" y2="-35" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
                {/* Foot Pad */}
                <rect x="42" y="-48" width="8" height="26" rx="2" fill="#18181b" stroke="#ef4444" strokeWidth="1.5" />
                {/* Master Cylinder Pushrod */}
                <line x1="20" y1="-15" x2="-55" y2="-15" stroke="#71717a" strokeWidth="3" />
                <circle cx="-55" cy="-15" r="6" fill="#27272a" stroke="#ef4444" strokeWidth="1" />

                {/* Pedal Telemetry Badge */}
                <rect x="-35" y="-95" width="115" height="34" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                <text x="-28" y="-84" fill="#ef4444" fontSize="6.5" fontWeight="bold">ST.4 BILLET PEDAL BOX</text>
                <text x="-28" y="-74" fill="#a1a1aa" fontSize="6">Leverage: 5.4:1 • Travel: {interiorData.brakePedalTravelMm} mm</text>
                <text x="-28" y="-64" fill="#fde68a" fontSize="6">Pressure: {interiorData.masterCylinderPressureBar} bar</text>
              </g>

              {/* Steering Wheel Position */}
              <g transform="translate(390, 180)">
                <ellipse cx="0" cy="0" rx="4" ry="24" fill="#27272a" stroke="#06b6d4" strokeWidth="2.5" transform="rotate(-18)" />
                <text x="-12" y="32" fill="#a1a1aa" fontSize="6">Reach: {interiorData.steeringWheelReachDistanceMm} mm</text>
              </g>

              {/* Watermark Label */}
              <text x="785" y="305" fill="#3f3f46" fontSize="7" textAnchor="end">
                ADS-2026 CH. 80 · PORSCHE 992 GT3 RS COCKPIT PACKAGING SPECIFICATION
              </text>
            </svg>
          </div>
        </div>
      )}

      {/* View 2: Deceleration & 60G Impact Dyno */}
      {interiorView === 'crash_dyno' && (
        <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
          <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
            <span className="text-titanium font-bold uppercase tracking-wider">
              Deceleration Pulse (G) vs Harness Shoulder Tension & Chest Excursion Dyno
            </span>
            <span className="text-ivory-dim font-mono">
              FIA 8862 Status: <span className="text-emerald-400 font-bold">{interiorData.fiaPassStatus}</span> • Head Excursion: <span className="text-cyan-400 font-bold">{interiorData.hansHeadExcursionMm} mm</span> (limit &lt;50mm)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {/* Dyno SVG (3 Cols) */}
            <div className="md:col-span-3 relative h-[280px] bg-background/80 rounded border border-surface-border/60 overflow-hidden flex items-center justify-center">
              <svg viewBox="0 0 540 280" className="w-full h-full">
                <defs>
                  <pattern id="interiorDynoGrid" width="25" height="25" patternUnits="userSpaceOnUse">
                    <line x1="0" y1="0" x2="25" y2="0" stroke="#27272a" strokeWidth="0.5" />
                    <line x1="0" y1="0" x2="0" y2="25" stroke="#27272a" strokeWidth="0.5" />
                  </pattern>
                </defs>

                <rect width="540" height="280" fill="url(#interiorDynoGrid)" />

                {/* Axes */}
                <line x1="60" y1="240" x2="500" y2="240" stroke="#525252" strokeWidth="1.5" />
                <line x1="60" y1="240" x2="60" y2="30" stroke="#525252" strokeWidth="1.5" />

                {/* X-Axis Ticks (Deceleration 0 to 65 G) */}
                {[0, 15, 30, 45, 60].map((g) => {
                  const px = 60 + (g / 65) * 440;
                  return (
                    <g key={g}>
                      <line x1={px} y1="240" x2={px} y2="245" stroke="#737373" strokeWidth="1" />
                      <text x={px} y="255" fill="#737373" fontSize="7.5" textAnchor="middle">
                        {g}G
                      </text>
                    </g>
                  );
                })}
                <text x="280" y="270" fill="#737373" fontSize="8" textAnchor="middle">
                  IMPACT / BRAKING DECELERATION PULSE (G-LOAD)
                </text>

                {/* 1. Chest Deceleration G (Rose curve with load limiter plateau) */}
                <path
                  d={interiorData.dynoSweep.reduce((acc, pt, idx) => {
                    const px = 60 + (pt.impactDecelG / 65) * 440;
                    const py = 240 - (pt.chestDecelG / 65) * 190;
                    return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                  }, '')}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="2.5"
                />

                {/* 2. Harness Shoulder Tension kN (Amber curve) */}
                <path
                  d={interiorData.dynoSweep.reduce((acc, pt, idx) => {
                    const px = 60 + (pt.impactDecelG / 65) * 440;
                    const py = 240 - (pt.harnessTensionKN / 10.0) * 190;
                    return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                  }, '')}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />

                {/* 3. Head Excursion mm (Cyan curve) */}
                <path
                  d={interiorData.dynoSweep.reduce((acc, pt, idx) => {
                    const px = 60 + (pt.impactDecelG / 65) * 440;
                    const py = 240 - (pt.headExcursionMm / 60.0) * 190;
                    return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                  }, '')}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="1.5"
                />

                {/* Operating Point Crosshair */}
                {(() => {
                  const curDecel = Math.min(65, Math.max(0, interiorData.crashDecelerationG));
                  const curX = 60 + (curDecel / 65) * 440;
                  const curY = 240 - (interiorData.chestDecelerationG / 65) * 190;

                  return (
                    <g>
                      <line x1={curX} y1="35" x2={curX} y2="240" stroke="#06b6d4" strokeWidth="1" strokeDasharray="2 2" />
                      <circle cx={curX} cy={curY} r="5" fill="#f59e0b" stroke="#18181b" strokeWidth="1.5" />
                      
                      <g transform={`translate(${Math.min(360, Math.max(70, curX - 70))}, 40)`}>
                        <rect x="0" y="0" width="140" height="34" rx="3" fill="#18181b" stroke="#06b6d4" strokeWidth="1" opacity="0.95" />
                        <text x="8" y="12" fill="#fde68a" fontSize="7.5" fontWeight="bold">
                          {curDecel.toFixed(1)}G • Chest: {interiorData.chestDecelerationG}G
                        </text>
                        <text x="8" y="24" fill="#67e8f9" fontSize="7">
                          Tension: {interiorData.harnessShoulderTensionKN} kN • {interiorData.fiaPassStatus}
                        </text>
                      </g>
                    </g>
                  );
                })()}

                {/* Legend */}
                <g transform="translate(75, 45)">
                  <line x1="0" y1="0" x2="16" y2="0" stroke="#ef4444" strokeWidth="2.5" />
                  <text x="22" y="3" fill="#ef4444" fontSize="7">Chest Deceleration (G)</text>
                  
                  <line x1="0" y1="12" x2="16" y2="12" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 2" />
                  <text x="22" y="15" fill="#f59e0b" fontSize="7">Shoulder Tension (kN)</text>

                  <line x1="0" y1="24" x2="16" y2="24" stroke="#06b6d4" strokeWidth="1.5" />
                  <text x="22" y="27" fill="#06b6d4" fontSize="7">Head Excursion (mm)</text>
                </g>
              </svg>
            </div>

            {/* Side Status Panel */}
            <div className="space-y-2 text-[8.5px]">
              <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                Crash Safety Index
              </span>
              <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                <div className="flex justify-between">
                  <span className="text-ivory-dim">HANS Head Excursion:</span>
                  <span className="font-mono text-cyan-400 font-bold">{interiorData.hansHeadExcursionMm} mm</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ivory-dim">FIA Max Limit:</span>
                  <span className="font-mono text-ivory-dim">50.0 mm</span>
                </div>
                <div className="w-full h-1 bg-surface-border rounded overflow-hidden">
                  <div
                    className={`h-full ${interiorData.hansHeadExcursionMm > 48 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                    style={{ width: `${Math.min(100, (interiorData.hansHeadExcursionMm / 50) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                <div className="flex justify-between">
                  <span className="text-ivory-dim">Harness Tension:</span>
                  <span className="font-mono text-amber-400 font-bold">{interiorData.harnessShoulderTensionKN} kN</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ivory-dim">Webbing Elongation:</span>
                  <span className="font-mono text-ivory font-bold">{interiorData.harnessWebbingElongationPct}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ivory-dim">HIC-15 Criterion:</span>
                  <span className="font-mono text-emerald-400 font-bold">{interiorData.headInjuryCriterionHIC}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3 Analytical Metrology Telemetry Panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[8.5px]">
        {/* Panel 1: SAE J1100 Ergonomics & Sightlines */}
        <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
          <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
            SAE J1100 Cockpit Ergonomics
          </span>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">H-Point Location:</span>
            <span className="font-mono text-emerald-400 font-bold">X={interiorData.hPointCoordsMm.x} Z={interiorData.hPointCoordsMm.z} mm</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Torso Recline Angle:</span>
            <span className="font-mono text-titanium font-bold">{interiorData.torsoBackAngleDeg}° (Motorsport)</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Downward Apex Sightline:</span>
            <span className="font-mono text-amber-400 font-bold">{interiorData.apexSightlineOverBonnetDeg}° Downward</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Helmet-to-Roof Clearance:</span>
            <span className="font-mono text-cyan-400 font-bold">{interiorData.helmetRoofClearanceMm} mm</span>
          </div>
          <div className="flex justify-between py-0.5">
            <span className="text-ivory-dim">Steering Wheel Reach:</span>
            <span className="font-mono text-ivory font-bold">{interiorData.steeringWheelReachDistanceMm} mm</span>
          </div>
        </div>

        {/* Panel 2: Billet Pedal Box & Hydraulic Threshold Force */}
        <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
          <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
            Pedal Box & Threshold Hydraulics
          </span>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Brake Leverage Ratio:</span>
            <span className="font-mono text-cyan-400 font-bold">{interiorData.pedalLeverRatio}:1 Mechanical</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Pedal Travel Stroke:</span>
            <span className="font-mono text-emerald-400 font-bold">{interiorData.brakePedalTravelMm} mm (of 48mm)</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Hydraulic Line Pressure:</span>
            <span className="font-mono text-rose-400 font-bold">{interiorData.masterCylinderPressureBar} bar</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Master Cylinder Pushrod:</span>
            <span className="font-mono text-titanium font-bold">{interiorData.pushrodForceN} N</span>
          </div>
          <div className="flex justify-between py-0.5">
            <span className="text-ivory-dim">Pedal Effort Rating:</span>
            <span className="font-mono text-amber-400 font-bold">{interiorData.pedalEffortRating}</span>
          </div>
        </div>

        {/* Panel 3: Cockpit HVAC & Thermal Pull-Down */}
        <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
          <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
            Cockpit HVAC & Glazing Heat Flux
          </span>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Cabin Air Volume:</span>
            <span className="font-mono text-titanium font-bold">{interiorData.cockpitAirVolumeM3} m³</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Solar Heat Load (Glazing):</span>
            <span className="font-mono text-amber-400 font-bold">{interiorData.glazingSolarHeatLoadWatts} W</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">HVAC Cooling Capacity:</span>
            <span className="font-mono text-cyan-400 font-bold">{interiorData.hvacCoolingCapacityWatts} W</span>
          </div>
          <div className="flex justify-between py-0.5 border-b border-surface-border/40">
            <span className="text-ivory-dim">Cabin Air Temperature:</span>
            <span className="font-mono text-emerald-400 font-bold">{interiorData.cabinAirTempC}°C</span>
          </div>
          <div className="flex justify-between py-0.5">
            <span className="text-ivory-dim">Fresh Air Change Rate:</span>
            <span className="font-mono text-sky-400 font-bold">{interiorData.cockpitAirChangeRateM3PerH} m³/h</span>
          </div>
        </div>
      </div>
    </div>
  );
}
