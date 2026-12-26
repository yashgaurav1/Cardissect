'use client';

import React, { useState, useMemo } from 'react';
import { TelemetrySnapshot } from '../stores/simulationStore';
import { Zap, Activity, Wind, Gauge, Compass, Disc, ShieldCheck } from 'lucide-react';

export type ClusterStyleMode = 'auto' | 'racing_tach' | 'power_reserve' | 'electric_digital' | 'chronometer';

interface AdaptiveInstrumentClusterProps {
  currentVehicle: any;
  telemetry: TelemetrySnapshot;
  displaySpeed: number;
  speedUnit: string;
  displayRPM: number;
  needleAngleDeg: number;
  isFreeRevving: boolean;
  startRev: () => void;
  stopRev: () => void;
  ggTrail: { x: number; y: number }[];
  ballX: number;
  ballY: number;
}

export function AdaptiveInstrumentCluster({
  currentVehicle,
  telemetry,
  displaySpeed,
  speedUnit,
  displayRPM,
  needleAngleDeg,
  isFreeRevving,
  startRev,
  stopRev,
  ggTrail,
  ballX,
  ballY,
}: AdaptiveInstrumentClusterProps) {
  const [selectedStyle, setSelectedStyle] = useState<ClusterStyleMode>('auto');

  // Detect vehicle character
  const isEV = !!(currentVehicle.electricDrive && !currentVehicle.engine);
  const isRollsOrBentley =
    currentVehicle.make === 'Rolls-Royce' ||
    currentVehicle.make === 'Bentley' ||
    currentVehicle.category === 'ultra-luxury';
  const isBugatti = currentVehicle.make === 'Bugatti';

  // Effective style
  const effectiveStyle: 'racing_tach' | 'power_reserve' | 'electric_digital' | 'chronometer' = useMemo(() => {
    if (selectedStyle !== 'auto') return selectedStyle;
    if (isRollsOrBentley) return 'power_reserve';
    if (isEV) return 'electric_digital';
    if (isBugatti) return 'chronometer';
    return 'racing_tach';
  }, [selectedStyle, isRollsOrBentley, isEV, isBugatti]);

  // Vehicle power & redline figures (schema: peakPowerHP/KW, electricDrive.combinedOutputPowerKW/totalPowerKW)
  const totalPowerPS =
    currentVehicle.engine?.peakPowerHP?.value
      ? Math.round(currentVehicle.engine.peakPowerHP.value * 1.01387)
      : currentVehicle.engine?.peakPowerKW?.value
      ? Math.round(currentVehicle.engine.peakPowerKW.value * 1.35962)
      : currentVehicle.electricDrive?.combinedOutputPowerKW?.value
      ? Math.round(currentVehicle.electricDrive.combinedOutputPowerKW.value * 1.35962)
      : currentVehicle.electricDrive?.totalPowerKW?.value
      ? Math.round(currentVehicle.electricDrive.totalPowerKW.value * 1.35962)
      : currentVehicle.powertrain?.totalPowerPS?.value ?? 525;
  const effectiveRedline = currentVehicle.engine?.redlineRPM?.value ?? (isEV ? 18000 : 9000);
  const powerReservePct = telemetry.powerReservePct ?? Math.max(5, Math.min(100, Math.round(100 - (telemetry.accelG / 1.1) * 85)));

  return (
    <div className="w-full flex flex-col items-center select-none font-mono">
      {/* Cluster Heritage & Mode Selector Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 mb-2 bg-surface-elevated/60 border border-surface-border rounded-lg text-[9px]">
        <div className="flex items-center gap-2">
          <span className="text-ivory-dim uppercase tracking-wider">CLUSTER CHARACTER:</span>
          <span className="text-titanium-bright font-bold uppercase">
            {effectiveStyle === 'power_reserve'
              ? 'Rolls-Royce & Bentley Coachbuilt Power Reserve'
              : effectiveStyle === 'electric_digital'
              ? 'Hypercar EV Glass Cockpit Telemetry'
              : effectiveStyle === 'chronometer'
              ? 'Molsheim Mechanical Chronometer (500 km/h & 1600 PS)'
              : 'Motorsport High-Revving Central Tachometer'}
          </span>
        </div>

        {/* Style Switcher Pills */}
        <div className="flex items-center bg-surface border border-surface-border rounded p-0.5">
          {[
            { id: 'auto' as ClusterStyleMode, label: 'Auto' },
            { id: 'racing_tach' as ClusterStyleMode, label: 'Tach' },
            { id: 'power_reserve' as ClusterStyleMode, label: 'Power Res' },
            { id: 'electric_digital' as ClusterStyleMode, label: 'EV Digital' },
            { id: 'chronometer' as ClusterStyleMode, label: 'Bugatti 500' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setSelectedStyle(item.id)}
              className={`px-2 py-0.5 uppercase tracking-wider rounded transition-all ${
                selectedStyle === item.id
                  ? 'bg-titanium text-background font-bold shadow-xs'
                  : 'text-ivory-dim hover:text-ivory'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* CLUSTER CONTAINER: LEFT WIDGET + CENTER DISPLAY + RIGHT WIDGET */}
      <div className="w-full flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-8 py-3">
        {/* LEFT MULTIFUNCTION WIDGET: CHASSIS & TYRE METROLOGY */}
        <div className="w-full lg:w-72 p-4 bg-surface/80 border border-surface-border rounded-xl space-y-3.5 shadow-xl">
          <div className="flex justify-between items-center text-[10px] text-ivory-dim uppercase border-b border-surface-border/60 pb-2">
            <span>CHASSIS TELEMETRY</span>
            <span className="text-titanium">
              {isRollsOrBentley ? 'AIR SUSPENSION' : isEV ? 'ACTIVE VECTOR' : 'PASM SPORT'}
            </span>
          </div>

          {/* TPMS 4-Corner Readouts */}
          <div className="space-y-1.5">
            <span className="text-[8px] uppercase text-ivory-dim block tracking-wider">
              TYRE PRESSURE & CONTACT PATCH TEMP
            </span>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="bg-surface-elevated/80 p-2 rounded border border-surface-border">
                <span className="text-[8px] text-ivory-dim block">FRONT LEFT</span>
                <span className="text-ivory font-bold">{telemetry.tyrePressuresBar[0]} bar</span>
                <span className="text-titanium ml-2">{telemetry.tyreTempsC[0]}°C</span>
              </div>
              <div className="bg-surface-elevated/80 p-2 rounded border border-surface-border">
                <span className="text-[8px] text-ivory-dim block">FRONT RIGHT</span>
                <span className="text-ivory font-bold">{telemetry.tyrePressuresBar[1]} bar</span>
                <span className="text-titanium ml-2">{telemetry.tyreTempsC[1]}°C</span>
              </div>
              <div className="bg-surface-elevated/80 p-2 rounded border border-surface-border">
                <span className="text-[8px] text-ivory-dim block">REAR LEFT</span>
                <span className="text-ivory font-bold">{telemetry.tyrePressuresBar[2]} bar</span>
                <span className="text-titanium ml-2">{telemetry.tyreTempsC[2]}°C</span>
              </div>
              <div className="bg-surface-elevated/80 p-2 rounded border border-surface-border">
                <span className="text-[8px] text-ivory-dim block">REAR RIGHT</span>
                <span className="text-ivory font-bold">{telemetry.tyrePressuresBar[3]} bar</span>
                <span className="text-titanium ml-2">{telemetry.tyreTempsC[3]}°C</span>
              </div>
            </div>
          </div>

          {/* Pitch, Roll & Brake Rotor */}
          <div className="space-y-1 text-[10px]">
            <div className="flex justify-between">
              <span className="text-ivory-muted">Chassis Pitch (Dive/Squat)</span>
              <span className="text-ivory font-medium">
                {telemetry.pitchDeg > 0 ? `+${telemetry.pitchDeg}°` : `${telemetry.pitchDeg}°`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ivory-muted">Body Roll</span>
              <span className="text-ivory font-medium">{telemetry.rollDeg}°</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ivory-muted">Rotor Thermal Load</span>
              <span className="text-amber-400 font-medium">{telemetry.brakeDiscTempC}°C</span>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* CENTER PRIMARY INSTRUMENT CLUSTERS (4 CHARACTER MODES)         */}
        {/* ============================================================== */}

        {/* 1. ROLLS-ROYCE & BENTLEY COACHBUILT POWER RESERVE CLUSTER */}
        {effectiveStyle === 'power_reserve' && (
          <div className="flex items-center justify-center gap-4 sm:gap-6 p-4 bg-radial from-surface-elevated to-surface border-2 border-[#b5a68d]/40 rounded-2xl shadow-2xl">
            {/* POWER RESERVE GAUGE (0% to 100%) */}
            <div className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-full border-2 border-[#b5a68d]/60 bg-gradient-to-b from-[#181614] to-[#0d0c0b] flex flex-col items-center justify-center shadow-2xl">
              <span className="text-[8px] text-[#b5a68d] uppercase tracking-widest block font-serif mt-2">
                POWER RESERVE
              </span>

              {/* Gauge Face Ticks */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 200">
                {Array.from({ length: 11 }).map((_, i) => {
                  // Angle: 100% on right (0 deg), sweeps counter-clockwise to 0% on left (180 deg)
                  const angle = 180 - i * 18;
                  const rad = (angle * Math.PI) / 180;
                  const x1 = 100 + 72 * Math.cos(rad);
                  const y1 = 100 - 72 * Math.sin(rad);
                  const x2 = 100 + 84 * Math.cos(rad);
                  const y2 = 100 - 84 * Math.sin(rad);
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={i === 0 ? '#ef4444' : '#b5a68d'}
                      strokeWidth={i % 2 === 0 ? '2' : '1'}
                    />
                  );
                })}
              </svg>

              {/* Power Reserve Needle: Points to 100% (at 0 deg) at rest, sweeps left towards 0% (at -180 deg) */}
              <div
                className="absolute w-1 h-20 bg-amber-200 origin-bottom rounded-full transition-transform duration-100 shadow"
                style={{
                  bottom: '50%',
                  transform: `rotate(${90 - (powerReservePct / 100) * 180}deg)`,
                }}
              >
                <div className="w-2 h-2 bg-amber-400 rounded-full -ml-0.5 -mt-1 shadow" />
              </div>

              {/* Center Hub */}
              <div className="w-20 h-20 rounded-full bg-[#121110] border border-[#b5a68d]/40 flex flex-col items-center justify-center z-10 shadow-inner">
                <span className="font-serif text-2xl font-bold text-amber-200">
                  {powerReservePct}%
                </span>
                <span className="text-[7px] text-[#b5a68d] uppercase tracking-wider">AVAILABLE</span>
              </div>
            </div>

            {/* CLASSIC SPEEDOMETER */}
            <div className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-full border-2 border-[#b5a68d]/60 bg-gradient-to-b from-[#181614] to-[#0d0c0b] flex flex-col items-center justify-center shadow-2xl">
              <span className="text-[8px] text-[#b5a68d] uppercase tracking-widest block font-serif mt-2">
                SPEED
              </span>

              {/* Gauge Face Ticks */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 200">
                {Array.from({ length: 14 }).map((_, i) => {
                  const angle = -140 + i * (280 / 13);
                  const rad = (angle * Math.PI) / 180;
                  const x1 = 100 + 72 * Math.cos(rad);
                  const y1 = 100 + 72 * Math.sin(rad);
                  const x2 = 100 + 84 * Math.cos(rad);
                  const y2 = 100 + 84 * Math.sin(rad);
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#b5a68d"
                      strokeWidth={i % 2 === 0 ? '2' : '1'}
                    />
                  );
                })}
              </svg>

              {/* Speed Needle */}
              <div
                className="absolute w-1 h-20 bg-amber-200 origin-bottom rounded-full transition-transform duration-100 shadow"
                style={{
                  bottom: '50%',
                  transform: `rotate(${-140 + (displaySpeed / (currentVehicle.performance?.topSpeedKMH?.value ?? 250)) * 280}deg)`,
                }}
              >
                <div className="w-2 h-2 bg-amber-400 rounded-full -ml-0.5 -mt-1 shadow" />
              </div>

              {/* Center Hub: Speed */}
              <div className="w-20 h-20 rounded-full bg-[#121110] border border-[#b5a68d]/40 flex flex-col items-center justify-center z-10 shadow-inner">
                <span className="font-serif text-2xl font-bold text-amber-200">
                  {displaySpeed}
                </span>
                <span className="text-[7px] text-[#b5a68d] uppercase tracking-wider">{speedUnit}</span>
              </div>
            </div>
          </div>
        )}

        {/* 2. HYPERCAR ELECTRIC DIGITAL GLASS COCKPIT */}
        {effectiveStyle === 'electric_digital' && (
          <div className="w-full max-w-md p-4 sm:p-5 bg-gradient-to-b from-[#0a1118] to-[#04080d] border border-cyan-500/40 rounded-2xl shadow-2xl flex flex-col gap-4">
            {/* Top Bar: Power Output in kW & PS */}
            <div className="flex items-center justify-between border-b border-cyan-500/30 pb-2">
              <div className="flex items-baseline gap-2">
                <span className="font-sans text-3xl font-extrabold text-cyan-400">
                  {telemetry.powerOutputKW ?? Math.round(displaySpeed * 3.8)}
                </span>
                <span className="text-xs text-cyan-300 font-bold uppercase tracking-wider">KW</span>
                <span className="text-xs text-ivory-dim ml-2 font-mono">
                  ({telemetry.powerOutputPS ?? Math.round(displaySpeed * 5.1)} PS)
                </span>
              </div>
              <div className="text-right">
                <span className="text-[9px] text-cyan-400 uppercase tracking-widest block font-bold">
                  QUAD PMSM ALL-WHEEL DRIVE
                </span>
                <span className="text-[8px] text-ivory-dim">TORQUE VECTORING ACTIVE</span>
              </div>
            </div>

            {/* Center: Digital Speed & Motor RPM */}
            <div className="flex items-center justify-around py-1">
              <div className="text-center">
                <span className="text-[9px] text-ivory-dim uppercase tracking-wider block">GROUND SPEED</span>
                <span className="font-sans text-4xl sm:text-5xl font-black text-ivory">
                  {displaySpeed}
                </span>
                <span className="text-[9px] text-cyan-400 font-bold block">{speedUnit}</span>
              </div>

              <div className="w-px h-16 bg-cyan-500/20" />

              <div className="text-center">
                <span className="text-[9px] text-ivory-dim uppercase tracking-wider block">ROTOR MOTOR RPM</span>
                <span className="font-mono text-2xl sm:text-3xl font-bold text-cyan-300">
                  {displayRPM.toLocaleString()}
                </span>
                <span className="text-[8px] text-ivory-dim block">MAX 18,000 RPM</span>
              </div>
            </div>

            {/* 4-Motor Torque Vectoring Graphic */}
            <div className="bg-surface/60 p-2.5 rounded-lg border border-cyan-500/20">
              <div className="flex justify-between items-center text-[8px] text-cyan-300 uppercase mb-1.5 font-bold">
                <span>INDEPENDENT WHEEL TORQUE SPLIT</span>
                <span>STATE OF CHARGE: {telemetry.batterySocPct ?? 84.5}%</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[9px]">
                <div className="flex items-center justify-between bg-surface-elevated px-2 py-1 rounded">
                  <span className="text-ivory-dim">M1 (FL):</span>
                  <span className="text-cyan-400 font-bold">{telemetry.motorTorqueNM ? telemetry.motorTorqueNM[0] : 320} Nm</span>
                </div>
                <div className="flex items-center justify-between bg-surface-elevated px-2 py-1 rounded">
                  <span className="text-ivory-dim">M2 (FR):</span>
                  <span className="text-cyan-400 font-bold">{telemetry.motorTorqueNM ? telemetry.motorTorqueNM[1] : 320} Nm</span>
                </div>
                <div className="flex items-center justify-between bg-surface-elevated px-2 py-1 rounded">
                  <span className="text-ivory-dim">M3 (RL):</span>
                  <span className="text-cyan-400 font-bold">{telemetry.motorTorqueNM ? telemetry.motorTorqueNM[2] : 540} Nm</span>
                </div>
                <div className="flex items-center justify-between bg-surface-elevated px-2 py-1 rounded">
                  <span className="text-ivory-dim">M4 (RR):</span>
                  <span className="text-cyan-400 font-bold">{telemetry.motorTorqueNM ? telemetry.motorTorqueNM[3] : 540} Nm</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. MOLSHEIM MECHANICAL CHRONOMETER (BUGATTI 500 KM/H & 1600 PS) */}
        {effectiveStyle === 'chronometer' && (
          <div className="flex items-center justify-center gap-4 sm:gap-6 p-4 bg-radial from-[#151a22] to-[#0a0d12] border-2 border-surface-border rounded-2xl shadow-2xl">
            {/* HORSEPOWER OUTPUT METER (0 - 1600 PS) */}
            <div className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-full border-2 border-surface-border bg-gradient-to-b from-surface to-background flex flex-col items-center justify-center shadow-xl">
              <span className="text-[8px] text-titanium uppercase tracking-widest block font-bold mt-2">
                POWER (PS)
              </span>

              {/* Dial Face Ticks */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 200">
                {Array.from({ length: 9 }).map((_, i) => {
                  const angle = -140 + i * (280 / 8);
                  const rad = (angle * Math.PI) / 180;
                  const x1 = 100 + 72 * Math.cos(rad);
                  const y1 = 100 + 72 * Math.sin(rad);
                  const x2 = 100 + 84 * Math.cos(rad);
                  const y2 = 100 + 84 * Math.sin(rad);
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={i >= 7 ? '#ef4444' : '#e2e8f0'}
                      strokeWidth={i % 2 === 0 ? '2' : '1'}
                    />
                  );
                })}
              </svg>

              {/* Power Needle */}
              <div
                className="absolute w-1 h-20 bg-amber-400 origin-bottom rounded-full transition-transform duration-75 shadow"
                style={{
                  bottom: '50%',
                  transform: `rotate(${-140 + ((telemetry.powerOutputPS ?? 500) / totalPowerPS) * 280}deg)`,
                }}
              >
                <div className="w-2 h-2 bg-amber-300 rounded-full -ml-0.5 -mt-1 shadow" />
              </div>

              {/* Center Hub */}
              <div className="w-20 h-20 rounded-full bg-background border border-surface-border flex flex-col items-center justify-center z-10 shadow-inner">
                <span className="font-mono text-xl font-bold text-ivory">
                  {telemetry.powerOutputPS ?? Math.round(totalPowerPS * 0.7)}
                </span>
                <span className="text-[7px] text-titanium uppercase tracking-wider">PS</span>
              </div>
            </div>

            {/* 500 KM/H CENTRAL SPEEDOMETER */}
            <div className="relative w-52 h-52 sm:w-56 sm:h-56 rounded-full border-4 border-surface-border bg-gradient-to-b from-surface-elevated to-surface flex flex-col items-center justify-center shadow-2xl">
              <span className="text-[8px] text-titanium-bright uppercase tracking-widest block font-bold mt-2">
                500 KM/H CHRONOMETER
              </span>

              {/* Dial Face Ticks */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 200">
                {Array.from({ length: 26 }).map((_, i) => {
                  const angle = -140 + i * (280 / 25);
                  const rad = (angle * Math.PI) / 180;
                  const x1 = 100 + 74 * Math.cos(rad);
                  const y1 = 100 + 74 * Math.sin(rad);
                  const x2 = 100 + 86 * Math.cos(rad);
                  const y2 = 100 + 86 * Math.sin(rad);
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={i >= 20 ? '#ef4444' : '#e2e8f0'}
                      strokeWidth={i % 5 === 0 ? '2' : '1'}
                    />
                  );
                })}
              </svg>

              {/* Speed Needle */}
              <div
                className="absolute w-1 h-24 bg-red-500 origin-bottom rounded-full transition-transform duration-75 shadow-lg"
                style={{
                  bottom: '50%',
                  transform: `rotate(${-140 + (displaySpeed / 500) * 280}deg)`,
                }}
              >
                <div className="w-2.5 h-2.5 bg-red-400 rounded-full -ml-[3px] -mt-1 shadow" />
              </div>

              {/* Center Hub: Speed & Gear */}
              <div className="w-24 h-24 rounded-full bg-background border-2 border-surface-border flex flex-col items-center justify-center z-10 shadow-inner">
                <span className="text-[8px] text-ivory-dim uppercase tracking-wider">GEAR</span>
                <span className="font-sans text-xl font-extrabold text-titanium-bright -my-0.5">
                  {telemetry.activeGear}
                </span>
                <span className="font-mono text-lg font-bold text-ivory">{displaySpeed}</span>
                <span className="text-[7px] text-ivory-dim">{speedUnit}</span>
              </div>
            </div>
          </div>
        )}

        {/* 4. MOTORSPORT RACING GT CENTRAL TACHOMETER (DEFAULT) */}
        {effectiveStyle === 'racing_tach' && (
          <div className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-full border-4 border-surface-border bg-radial from-surface-elevated to-surface flex items-center justify-center shadow-2xl">
            {/* Dial Face Markings */}
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 200">
              {/* Dynamic Redline Arc */}
              <circle
                cx="100"
                cy="100"
                r="85"
                fill="none"
                stroke="#ef4444"
                strokeWidth="4"
                strokeDasharray="42 500"
                strokeDashoffset="-380"
              />
              {/* Dial Tick Marks */}
              {Array.from({ length: 11 }).map((_, i) => {
                const angle = -135 + (i / 10) * 270;
                const rad = (angle * Math.PI) / 180;
                const x1 = 100 + 74 * Math.cos(rad);
                const y1 = 100 + 74 * Math.sin(rad);
                const x2 = 100 + 86 * Math.cos(rad);
                const y2 = 100 + 86 * Math.sin(rad);
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={i >= 9 ? '#ef4444' : '#e2e8f0'}
                    strokeWidth={i % 2 === 0 ? '2' : '1'}
                  />
                );
              })}
            </svg>

            {/* Yellow Tachometer Sweep Needle */}
            <div
              className="absolute w-1 h-32 bg-yellow-400 origin-bottom rounded-full transition-transform duration-75 shadow-lg"
              style={{
                bottom: '50%',
                transform: `rotate(${needleAngleDeg}deg)`,
              }}
            >
              <div className="w-2.5 h-2.5 bg-yellow-300 rounded-full -ml-[3px] -mt-1 shadow" />
            </div>

            {/* Center Hub: Gear & Digital Speed */}
            <div className="w-32 h-32 rounded-full bg-background border-2 border-surface-border flex flex-col items-center justify-center z-10 shadow-inner px-2 py-1">
              <span className="text-[9px] text-ivory-dim uppercase tracking-wider">GEAR</span>
              <span className="font-sans text-2xl font-extrabold text-titanium-bright -my-0.5">
                {telemetry.activeGear}
              </span>
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-lg font-bold text-ivory">{displaySpeed}</span>
                <span className="text-[8px] text-ivory-dim">{speedUnit}</span>
              </div>
              <span className="text-[9px] text-yellow-400 font-mono">
                {displayRPM} RPM
              </span>
              {/* Interactive Rev Throttle Button */}
              <button
                onMouseDown={startRev}
                onMouseUp={stopRev}
                onMouseLeave={stopRev}
                onTouchStart={startRev}
                onTouchEnd={stopRev}
                className={`mt-1 px-2.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider transition-all border ${
                  isFreeRevving
                    ? 'bg-amber-500 border-amber-400 text-black shadow-lg scale-95'
                    : 'bg-surface-elevated border-surface-border text-ivory-muted hover:text-ivory hover:border-titanium'
                }`}
                title="Hold to Rev Engine Throttle (or press R)"
              >
                {isFreeRevving ? 'REV ACTIVE' : 'HOLD TO REV [R]'}
              </button>
            </div>

            {/* Shift Light Strip at Top */}
            <div className="absolute top-4 flex gap-1.5">
              {[effectiveRedline - 1000, effectiveRedline - 600, effectiveRedline - 250, effectiveRedline].map(
                (rpmThreshold, i) => (
                  <div
                    key={i}
                    className={`w-3 h-1.5 rounded-sm transition-all ${
                      displayRPM >= rpmThreshold
                        ? i === 3
                          ? 'bg-blue-500 animate-pulse'
                          : 'bg-yellow-400'
                        : 'bg-surface-border'
                    }`}
                  />
                )
              )}
            </div>
          </div>
        )}

        {/* RIGHT MULTIFUNCTION WIDGET: G-G ACCELEROMETER & POWERTRAIN */}
        <div className="w-full lg:w-72 p-4 bg-surface/80 border border-surface-border rounded-xl space-y-3.5 shadow-xl">
          <div className="flex justify-between items-center text-[10px] text-ivory-dim uppercase border-b border-surface-border/60 pb-2">
            <span>G-G ACCELERATION PLOT</span>
            <span className="text-titanium">MAX 1.45G</span>
          </div>

          {/* Real-Time G-G Friction Circle */}
          <div className="flex justify-center py-1">
            <div className="relative w-[120px] h-[120px] rounded-full border border-surface-border bg-surface-elevated/40">
              {/* Center Crosshairs */}
              <div className="absolute top-1/2 left-0 right-0 h-px bg-surface-border/60" />
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-surface-border/60" />
              {/* Concentric 1G Circle */}
              <div className="absolute inset-3 rounded-full border border-surface-border/40" />

              {/* Dynamic G-G Friction Trail Polyline & Dots */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                {ggTrail.length > 1 && (
                  <polyline
                    points={ggTrail.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                    strokeOpacity="0.45"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {ggTrail.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x}
                    cy={p.y}
                    r={Math.max(1, ((idx + 1) / ggTrail.length) * 2.5)}
                    fill="#38bdf8"
                    opacity={((idx + 1) / ggTrail.length) * 0.6}
                  />
                ))}
              </svg>

              {/* Dynamic G-G Ball */}
              <div
                className="absolute w-3 h-3 rounded-full bg-titanium-bright shadow-lg -translate-x-1/2 -translate-y-1/2 transition-all duration-75 border border-black/40"
                style={{
                  left: `${ballX}px`,
                  top: `${ballY}px`,
                }}
              />
            </div>
          </div>

          {/* G-Readouts */}
          <div className="grid grid-cols-2 gap-2 text-[10px] border-t border-surface-border/60 pt-2">
            <div>
              <span className="text-[8px] text-ivory-dim uppercase block">LONGITUDINAL</span>
              <span className="text-ivory font-bold">
                {telemetry.accelG >= 0 ? `+${telemetry.accelG}G` : `${telemetry.accelG}G`}
              </span>
            </div>
            <div>
              <span className="text-[8px] text-ivory-dim uppercase block">LATERAL</span>
              <span className="text-ivory font-bold">{telemetry.lateralG}G</span>
            </div>
            <div>
              <span className="text-[8px] text-ivory-dim uppercase block">OIL TEMP</span>
              <span className="text-ivory font-bold">{telemetry.oilTempC}°C</span>
            </div>
            <div>
              <span className="text-[8px] text-ivory-dim uppercase block">COOLANT TEMP</span>
              <span className="text-ivory font-bold">{telemetry.coolantTempC}°C</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
