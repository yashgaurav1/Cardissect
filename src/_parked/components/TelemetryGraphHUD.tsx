'use client';

import React, { useState, useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { Activity, Zap, TrendingUp, Sliders, ChevronDown, ChevronUp, Wind } from 'lucide-react';

export function TelemetryGraphHUD() {
  const [mode, setMode] = useState<'dyno' | 'run' | 'gears' | 'aero'>('dyno');
  const [isExpanded, setIsExpanded] = useState(true);
  const { timelineT, telemetry } = useSimulationStore();
  const { vehicleData, compareVehicleData } = useVehicleStore();
  const { unitSystem } = useUIStore();

  // Primary car parameters
  const redline = vehicleData?.engine?.redlineRPM?.value || 8000;
  const peakPowerHP = vehicleData?.engine?.peakPowerHP?.value || 600;
  const peakPowerKW = vehicleData?.engine?.peakPowerKW?.value || Math.round(peakPowerHP * 0.7457);
  const peakPowerRPM = vehicleData?.engine?.peakPowerRPM?.value || (redline * 0.9);
  const peakTorqueNM = vehicleData?.engine?.peakTorqueNM?.value || 650;
  const peakTorqueRPM = vehicleData?.engine?.peakTorqueRPM?.value || (redline * 0.55);
  const topSpeed = vehicleData?.performance?.topSpeedKMH?.value || 330;
  const zeroTo100 = vehicleData?.performance?.acceleration0to100KMH?.value || 3.2;
  const zeroTo200 = vehicleData?.performance?.acceleration0to200KMH?.value || 9.5;
  const finalDrive = vehicleData?.transmission?.finalDriveRatio?.value || 3.8;
  const gearRatios = vehicleData?.transmission?.gearRatios || [];

  // Comparison car parameters (if active)
  const comparePowerHP = compareVehicleData?.engine?.peakPowerHP?.value || null;
  const compareTorqueNM = compareVehicleData?.engine?.peakTorqueNM?.value || null;
  const compareRedline = compareVehicleData?.engine?.redlineRPM?.value || 8000;
  const comparePowerRPM = compareVehicleData?.engine?.peakPowerRPM?.value || (compareRedline * 0.9);
  const compareTorqueRPM = compareVehicleData?.engine?.peakTorqueRPM?.value || (compareRedline * 0.55);
  const compareTopSpeed = compareVehicleData?.performance?.topSpeedKMH?.value || null;
  const compareZeroTo100 = compareVehicleData?.performance?.acceleration0to100KMH?.value || null;
  const compareZeroTo200 = compareVehicleData?.performance?.acceleration0to200KMH?.value || null;
  const compareFinalDrive = compareVehicleData?.transmission?.finalDriveRatio?.value || 3.8;
  const compareGearRatios = compareVehicleData?.transmission?.gearRatios || [];

  // Generate Dyno Curve Points
  const dynoPoints = useMemo(() => {
    const points: { rpm: number; hp: number; torque: number }[] = [];
    const steps = 40;
    const minRPM = 1000;
    const maxRPM = Math.max(redline, 8000);

    for (let i = 0; i <= steps; i++) {
      const rpm = minRPM + (i / steps) * (maxRPM - minRPM);

      let tNorm = 0;
      if (rpm < peakTorqueRPM) {
        const x = (rpm - minRPM) / (peakTorqueRPM - minRPM);
        tNorm = 0.65 + 0.35 * Math.sin(x * Math.PI * 0.5);
      } else {
        const x = (rpm - peakTorqueRPM) / (maxRPM - peakTorqueRPM);
        tNorm = 1.0 - 0.35 * Math.pow(x, 1.4);
      }
      const torque = Math.round(peakTorqueNM * Math.max(0.2, tNorm));
      const calculatedHP = Math.round((torque * rpm) / 7127);
      const hp = Math.min(Math.round(peakPowerHP * 1.02), calculatedHP);

      points.push({ rpm, hp, torque });
    }
    return points;
  }, [redline, peakPowerHP, peakPowerRPM, peakTorqueNM, peakTorqueRPM]);

  // Generate Comparison Dyno Curve Points
  const compareDynoPoints = useMemo(() => {
    if (!comparePowerHP || !compareTorqueNM) return null;
    const points: { rpm: number; hp: number; torque: number }[] = [];
    const steps = 40;
    const minRPM = 1000;
    const maxRPM = Math.max(compareRedline, 8000);

    for (let i = 0; i <= steps; i++) {
      const rpm = minRPM + (i / steps) * (maxRPM - minRPM);
      let tNorm = 0;
      if (rpm < compareTorqueRPM) {
        const x = (rpm - minRPM) / (compareTorqueRPM - minRPM);
        tNorm = 0.65 + 0.35 * Math.sin(x * Math.PI * 0.5);
      } else {
        const x = (rpm - compareTorqueRPM) / (maxRPM - compareTorqueRPM);
        tNorm = 1.0 - 0.35 * Math.pow(x, 1.4);
      }
      const torque = Math.round(compareTorqueNM * Math.max(0.2, tNorm));
      const calculatedHP = Math.round((torque * rpm) / 7127);
      const hp = Math.min(Math.round(comparePowerHP * 1.02), calculatedHP);
      points.push({ rpm, hp, torque });
    }
    return points;
  }, [comparePowerHP, compareTorqueNM, compareRedline, comparePowerRPM, compareTorqueRPM]);

  // Generate Longitudinal Run Points (0-30s acceleration curve)
  const runPoints = useMemo(() => {
    const points: { t: number; speed: number }[] = [];
    const totalT = 30; // seconds
    const steps = 50;

    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * totalT;
      let speed = 0;
      if (t <= zeroTo100) {
        speed = 100 * Math.pow(t / zeroTo100, 0.85);
      } else if (t <= zeroTo200) {
        const frac = (t - zeroTo100) / (zeroTo200 - zeroTo100);
        speed = 100 + 100 * Math.pow(frac, 0.9);
      } else {
        const frac = (t - zeroTo200) / (totalT - zeroTo200);
        speed = 200 + (topSpeed - 200) * (1 - Math.exp(-frac * 2.8));
      }
      points.push({ t, speed: Math.min(topSpeed, Math.round(speed)) });
    }
    return points;
  }, [topSpeed, zeroTo100, zeroTo200]);

  // Generate Comparison Run Points
  const compareRunPoints = useMemo(() => {
    if (!compareTopSpeed || !compareZeroTo100 || !compareZeroTo200) return null;
    const points: { t: number; speed: number }[] = [];
    const totalT = 30;
    const steps = 50;

    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * totalT;
      let speed = 0;
      if (t <= compareZeroTo100) {
        speed = 100 * Math.pow(t / compareZeroTo100, 0.85);
      } else if (t <= compareZeroTo200) {
        const frac = (t - compareZeroTo100) / (compareZeroTo200 - compareZeroTo100);
        speed = 100 + 100 * Math.pow(frac, 0.9);
      } else {
        const frac = (t - compareZeroTo200) / (totalT - compareZeroTo200);
        speed = 200 + (compareTopSpeed - 200) * (1 - Math.exp(-frac * 2.8));
      }
      points.push({ t, speed: Math.min(compareTopSpeed, Math.round(speed)) });
    }
    return points;
  }, [compareTopSpeed, compareZeroTo100, compareZeroTo200]);

  // Generate Gear Sawtooth Rays
  const gearSawtooth = useMemo(() => {
    const rays: { gear: number; minSpeed: number; maxSpeed: number }[] = [];
    const circumferenceM = 2.105;
    const minRPM = 1200;

    for (const g of gearRatios) {
      const totalRatio = g.ratio * finalDrive;
      const minSpeed = Math.round((minRPM * 60 * circumferenceM) / (1000 * totalRatio));
      const maxSpeed = Math.round((redline * 60 * circumferenceM) / (1000 * totalRatio));
      rays.push({ gear: g.gear, minSpeed, maxSpeed: Math.min(topSpeed, maxSpeed) });
    }
    return rays;
  }, [gearRatios, finalDrive, redline, topSpeed]);

  // Generate Comparison Gear Sawtooth Rays
  const compareGearSawtooth = useMemo(() => {
    if (!compareGearRatios.length) return null;
    const rays: { gear: number; minSpeed: number; maxSpeed: number }[] = [];
    const circumferenceM = 2.105;
    const minRPM = 1200;

    for (const g of compareGearRatios) {
      const totalRatio = g.ratio * compareFinalDrive;
      const minSpeed = Math.round((minRPM * 60 * circumferenceM) / (1000 * totalRatio));
      const maxSpeed = Math.round((compareRedline * 60 * circumferenceM) / (1000 * totalRatio));
      rays.push({ gear: g.gear, minSpeed, maxSpeed: Math.min(compareTopSpeed || 350, maxSpeed) });
    }
    return rays;
  }, [compareGearRatios, compareFinalDrive, compareRedline, compareTopSpeed]);

  // Aerodynamic parameters & physical force modeling
  const dragCd = vehicleData?.aerodynamics?.dragCoefficientCd?.value || 0.35;
  const frontalArea = vehicleData?.aerodynamics?.frontalAreaM2?.value || 2.10;
  const downforceRefKG = vehicleData?.aerodynamics?.downforceMaxKG?.value || 160;
  const downforceRefSpeedKMH = vehicleData?.aerodynamics?.downforceSpeedKMH?.value || 250;
  const hasDRS = !!vehicleData?.aerodynamics?.dragReductionSystemDRS;
  const frontAeroShare = (vehicleData?.mass?.weightDistributionFront?.value || 40) / 100;
  const rearAeroShare = 1 - frontAeroShare;

  // Comparison aero parameters
  const compareDragCd = compareVehicleData?.aerodynamics?.dragCoefficientCd?.value || null;
  const compareFrontalArea = compareVehicleData?.aerodynamics?.frontalAreaM2?.value || 2.10;
  const compareDownforceRefKG = compareVehicleData?.aerodynamics?.downforceMaxKG?.value || null;
  const compareDownforceRefSpeedKMH = compareVehicleData?.aerodynamics?.downforceSpeedKMH?.value || 250;

  // Derive ClA and CdA (rho = 1.225 kg/m^3)
  const rho = 1.225;
  const vRefMS = downforceRefSpeedKMH / 3.6;
  const downforceRefN = downforceRefKG * 9.80665;
  const clA = (2 * downforceRefN) / (rho * vRefMS * vRefMS);
  const cdA = dragCd * frontalArea;

  // Max run speed boundary for X-axis
  const maxRunSpeed = Math.max(topSpeed, compareTopSpeed || 0) * 1.08;

  // Aero curves across speeds 0 to maxRunSpeed
  const aeroPoints = useMemo(() => {
    const points: { speed: number; downforceKG: number; dragKG: number; dragN: number; frontKG: number; rearKG: number; drsDownforceKG?: number }[] = [];
    const steps = 35;
    for (let i = 0; i <= steps; i++) {
      const spd = (i / steps) * maxRunSpeed;
      const vMS = spd / 3.6;
      const q = 0.5 * rho * vMS * vMS;
      const downforceN = q * clA;
      const downforceKG = Math.round(downforceN / 9.80665);
      const dragN = Math.round(q * cdA);
      const dragKG = Math.round(dragN / 9.80665);
      const frontKG = Math.round(downforceKG * frontAeroShare);
      const rearKG = downforceKG - frontKG;
      const drsDownforceKG = hasDRS ? Math.round(downforceKG * 0.65) : undefined;
      points.push({ speed: Math.round(spd), downforceKG, dragKG, dragN, frontKG, rearKG, drsDownforceKG });
    }
    return points;
  }, [maxRunSpeed, clA, cdA, frontAeroShare, hasDRS]);

  // Comparison aero curves
  const compareAeroPoints = useMemo(() => {
    if (!compareDownforceRefKG || !compareDragCd) return null;
    const compVRefMS = compareDownforceRefSpeedKMH / 3.6;
    const compClA = (2 * (compareDownforceRefKG * 9.80665)) / (rho * compVRefMS * compVRefMS);
    const compCdA = compareDragCd * compareFrontalArea;
    const points: { speed: number; downforceKG: number; dragKG: number }[] = [];
    const steps = 35;
    for (let i = 0; i <= steps; i++) {
      const spd = (i / steps) * maxRunSpeed;
      const vMS = spd / 3.6;
      const q = 0.5 * rho * vMS * vMS;
      const downforceKG = Math.round((q * compClA) / 9.80665);
      const dragN = Math.round(q * compCdA);
      const dragKG = Math.round(dragN / 9.80665);
      points.push({ speed: Math.round(spd), downforceKG, dragKG });
    }
    return points;
  }, [compareDownforceRefKG, compareDragCd, compareDownforceRefSpeedKMH, compareFrontalArea, maxRunSpeed]);

  const maxDownforceVal = Math.max(...aeroPoints.map((p) => p.downforceKG), compareDownforceRefKG || 0, 350);
  const maxAeroForceY = maxDownforceVal * 1.15;

  // Dimensions for SVG graphing
  const svgWidth = 600;
  const svgHeight = 140;
  const padLeft = 45;
  const padRight = 45;
  const padTop = 15;
  const padBottom = 22;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  // Max scales
  const maxDynoY = Math.max(peakPowerHP, peakTorqueNM, comparePowerHP || 0, compareTorqueNM || 0) * 1.15;
  const maxRPM = Math.max(redline, compareRedline, 8000);

  // Helper coordinate conversions
  const getDynoX = (rpm: number) => padLeft + ((rpm - 1000) / (maxRPM - 1000)) * plotW;
  const getDynoY = (val: number) => padTop + plotH - (val / maxDynoY) * plotH;

  const getRunX = (t: number) => padLeft + (t / 30) * plotW;
  const getRunY = (spd: number) => padTop + plotH - (spd / maxRunSpeed) * plotH;

  const getGearSpeedX = (spd: number) => padLeft + (spd / maxRunSpeed) * plotW;
  const getGearRpmY = (rpm: number) => padTop + plotH - ((rpm - 1000) / (maxRPM - 1000)) * plotH;
  const getAeroForceY = (val: number) => padTop + plotH - (val / maxAeroForceY) * plotH;

  // Current simulation cursor positions
  const currentRPM = telemetry.engineRPM || 1000;
  const cursorDynoX = Math.min(padLeft + plotW, Math.max(padLeft, getDynoX(currentRPM)));
  const cursorRunX = padLeft + timelineT * plotW;
  const cursorGearX = getGearSpeedX(telemetry.speedKMH);
  const cursorGearY = getGearRpmY(currentRPM);

  // Current simulation aero metrics
  const currentSpeedMS = (telemetry.speedKMH || 0) / 3.6;
  const currentQ = 0.5 * rho * currentSpeedMS * currentSpeedMS;
  const currentDownforceN = Math.round(currentQ * clA);
  const currentDownforceKG = Math.round(currentDownforceN / 9.80665);
  const currentDragN = Math.round(currentQ * cdA);
  const currentDragKG = Math.round(currentDragN / 9.80665);
  const currentAeroKW = Math.round((currentDragN * currentSpeedMS) / 1000);
  const liftToDragRatio = (clA / cdA).toFixed(2);

  return (
    <div className="w-full bg-surface-base/80 border border-surface-border rounded-lg overflow-hidden backdrop-blur-md">
      {/* Header bar */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-surface-border/60 bg-surface-elevated/40 text-[10px]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-titanium font-semibold tracking-wider uppercase">
            <Activity size={12} className="text-cyan-400" />
            <span>Interactive Metrology Telemetry</span>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center rounded bg-surface-base border border-surface-border p-0.5 text-[9px]">
            <button
              onClick={() => setMode('dyno')}
              className={`px-2 py-0.5 rounded transition-all ${
                mode === 'dyno'
                  ? 'bg-titanium-bright/20 text-ivory font-bold border border-titanium/40'
                  : 'text-ivory-dim hover:text-ivory'
              }`}
            >
              Dyno (Power & Torque)
            </button>
            <button
              onClick={() => setMode('run')}
              className={`px-2 py-0.5 rounded transition-all ${
                mode === 'run'
                  ? 'bg-titanium-bright/20 text-ivory font-bold border border-titanium/40'
                  : 'text-ivory-dim hover:text-ivory'
              }`}
            >
              Longitudinal Run (V vs T)
            </button>
            <button
              onClick={() => setMode('gears')}
              className={`px-2 py-0.5 rounded transition-all ${
                mode === 'gears'
                  ? 'bg-titanium-bright/20 text-ivory font-bold border border-titanium/40'
                  : 'text-ivory-dim hover:text-ivory'
              }`}
            >
              Sawtooth (Gears & Shifts)
            </button>
            <button
              onClick={() => setMode('aero')}
              className={`px-2 py-0.5 rounded transition-all ${
                mode === 'aero'
                  ? 'bg-titanium-bright/20 text-ivory font-bold border border-titanium/40'
                  : 'text-ivory-dim hover:text-ivory'
              }`}
            >
              Aero (Downforce & Drag)
            </button>
          </div>
        </div>

        {/* Legend & Toggle */}
        <div className="flex items-center gap-4 text-[9px]">
          {mode === 'dyno' ? (
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-sky-400">
                <span className="w-2.5 h-0.5 bg-sky-400 inline-block" /> Power ({unitSystem === 'metric' ? 'kW' : 'hp'})
              </span>
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Torque (Nm)
              </span>
              {compareVehicleData && (
                <span className="flex items-center gap-1 text-ivory-dim">
                  <span className="w-2.5 h-0.5 border-b border-dashed border-ivory-dim inline-block" /> Delta Ghost
                </span>
              )}
            </div>
          ) : mode === 'run' ? (
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-cyan-400">
                <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" /> Speed ({unitSystem === 'us' ? 'MPH' : 'KM/H'})
              </span>
              {compareVehicleData && (
                <span className="flex items-center gap-1 text-amber-400">
                  <span className="w-2.5 h-0.5 border-b border-dashed border-amber-400 inline-block" /> {compareVehicleData.model}
                </span>
              )}
            </div>
          ) : mode === 'gears' ? (
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Gear Rays (RPM vs V)
              </span>
              {compareVehicleData && (
                <span className="flex items-center gap-1 text-amber-400">
                  <span className="w-2.5 h-0.5 border-b border-dashed border-amber-400 inline-block" /> Compare Gearing
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Downforce (kg)
              </span>
              <span className="flex items-center gap-1 text-amber-400">
                <span className="w-2.5 h-0.5 bg-amber-400 inline-block" /> Drag (kg eq.)
              </span>
              {hasDRS && (
                <span className="flex items-center gap-1 text-sky-400">
                  <span className="w-2.5 h-0.5 border-b border-dotted border-sky-400 inline-block" /> Low Drag DRS
                </span>
              )}
              {compareVehicleData && (
                <span className="flex items-center gap-1 text-amber-300">
                  <span className="w-2.5 h-0.5 border-b border-dashed border-amber-300 inline-block" /> Compare Aero
                </span>
              )}
            </div>
          )}

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-ivory-dim hover:text-ivory transition-colors p-0.5"
            title={isExpanded ? 'Collapse graph' : 'Expand graph'}
          >
            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>

      {/* SVG Canvas Area */}
      {isExpanded && (
        <div className="p-2 relative">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto block select-none">
            {/* Grid Lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => (
              <g key={`grid-y-${i}`}>
                <line
                  x1={padLeft}
                  y1={padTop + pct * plotH}
                  x2={padLeft + plotW}
                  y2={padTop + pct * plotH}
                  stroke="#27272a"
                  strokeWidth="0.8"
                  strokeDasharray="2,2"
                />
              </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => (
              <g key={`grid-x-${i}`}>
                <line
                  x1={padLeft + pct * plotW}
                  y1={padTop}
                  x2={padLeft + pct * plotW}
                  y2={padTop + plotH}
                  stroke="#27272a"
                  strokeWidth="0.8"
                  strokeDasharray="2,2"
                />
              </g>
            ))}

            {mode === 'dyno' ? (
              <>
                {/* Axis Labels */}
                <text x={padLeft - 6} y={padTop + 8} fill="#38bdf8" fontSize="8" textAnchor="end">
                  {Math.round(maxDynoY)}
                </text>
                <text x={padLeft - 6} y={padTop + plotH * 0.5 + 3} fill="#71717a" fontSize="7" textAnchor="end">
                  {Math.round(maxDynoY * 0.5)}
                </text>
                <text x={padLeft - 6} y={padTop + plotH} fill="#71717a" fontSize="7" textAnchor="end">
                  0
                </text>

                {/* RPM X-Labels */}
                <text x={padLeft} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="start">
                  1k
                </text>
                <text x={padLeft + plotW * 0.33} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="middle">
                  {Math.round(1000 + (maxRPM - 1000) * 0.33)}
                </text>
                <text x={padLeft + plotW * 0.66} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="middle">
                  {Math.round(1000 + (maxRPM - 1000) * 0.66)}
                </text>
                <text x={padLeft + plotW} y={padTop + plotH + 14} fill="#f59e0b" fontSize="7" textAnchor="end">
                  {maxRPM} RPM
                </text>

                {/* Compare Ghost Dyno Curves */}
                {compareDynoPoints && (
                  <>
                    <polyline
                      points={compareDynoPoints.map((p) => `${getDynoX(p.rpm)},${getDynoY(p.hp)}`).join(' ')}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.2"
                      strokeDasharray="3,3"
                      strokeOpacity="0.5"
                    />
                    <polyline
                      points={compareDynoPoints.map((p) => `${getDynoX(p.rpm)},${getDynoY(p.torque)}`).join(' ')}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="1.2"
                      strokeDasharray="3,3"
                      strokeOpacity="0.5"
                    />
                  </>
                )}

                {/* Primary Dyno Curves */}
                <polyline
                  points={dynoPoints.map((p) => `${getDynoX(p.rpm)},${getDynoY(p.hp)}`).join(' ')}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={dynoPoints.map((p) => `${getDynoX(p.rpm)},${getDynoY(p.torque)}`).join(' ')}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Current RPM Cursor Line */}
                <line
                  x1={cursorDynoX}
                  y1={padTop}
                  x2={cursorDynoX}
                  y2={padTop + plotH}
                  stroke="#f43f5e"
                  strokeWidth="1.2"
                />
                <circle cx={cursorDynoX} cy={padTop + 4} r="2.5" fill="#f43f5e" />
              </>
            ) : mode === 'run' ? (
              <>
                {/* Longitudinal Run Y Labels */}
                <text x={padLeft - 6} y={padTop + 8} fill="#22d3ee" fontSize="8" textAnchor="end">
                  {Math.round(maxRunSpeed)}
                </text>
                <text x={padLeft - 6} y={padTop + plotH * 0.5 + 3} fill="#71717a" fontSize="7" textAnchor="end">
                  {Math.round(maxRunSpeed * 0.5)}
                </text>
                <text x={padLeft - 6} y={padTop + plotH} fill="#71717a" fontSize="7" textAnchor="end">
                  0
                </text>

                {/* Time X Labels */}
                <text x={padLeft} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="start">
                  0.0s
                </text>
                <text x={padLeft + plotW * 0.33} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="middle">
                  10.0s
                </text>
                <text x={padLeft + plotW * 0.66} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="middle">
                  20.0s
                </text>
                <text x={padLeft + plotW} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="end">
                  30.0s
                </text>

                {/* Compare Run Curve */}
                {compareRunPoints && (
                  <polyline
                    points={compareRunPoints.map((p) => `${getRunX(p.t)},${getRunY(p.speed)}`).join(' ')}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="1.5"
                    strokeDasharray="4,3"
                    strokeOpacity="0.75"
                  />
                )}

                {/* Primary Run Velocity Curve */}
                <polyline
                  points={runPoints.map((p) => `${getRunX(p.t)},${getRunY(p.speed)}`).join(' ')}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Timeline Progress Cursor */}
                <line
                  x1={cursorRunX}
                  y1={padTop}
                  x2={cursorRunX}
                  y2={padTop + plotH}
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                />
                <circle cx={cursorRunX} cy={padTop + plotH - (telemetry.speedKMH / maxRunSpeed) * plotH} r="3" fill="#38bdf8" />
              </>
            ) : mode === 'gears' ? (
              <>
                {/* Gears Y Labels (RPM) */}
                <text x={padLeft - 6} y={padTop + 8} fill="#f59e0b" fontSize="8" textAnchor="end">
                  {maxRPM}
                </text>
                <text x={padLeft - 6} y={padTop + plotH * 0.5 + 3} fill="#71717a" fontSize="7" textAnchor="end">
                  {Math.round(maxRPM * 0.5)}
                </text>
                <text x={padLeft - 6} y={padTop + plotH} fill="#71717a" fontSize="7" textAnchor="end">
                  1000
                </text>

                {/* Speed X Labels */}
                <text x={padLeft} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="start">
                  0
                </text>
                <text x={padLeft + plotW * 0.33} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="middle">
                  {Math.round(maxRunSpeed * 0.33)}
                </text>
                <text x={padLeft + plotW * 0.66} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="middle">
                  {Math.round(maxRunSpeed * 0.66)}
                </text>
                <text x={padLeft + plotW} y={padTop + plotH + 14} fill="#06b6d4" fontSize="7" textAnchor="end">
                  {Math.round(maxRunSpeed)} km/h
                </text>

                {/* Compare Gear Rays */}
                {compareGearSawtooth &&
                  compareGearSawtooth.map((g, idx) => (
                    <line
                      key={`comp-gear-${idx}`}
                      x1={getGearSpeedX(g.minSpeed)}
                      y1={getGearRpmY(1200)}
                      x2={getGearSpeedX(g.maxSpeed)}
                      y2={getGearRpmY(compareRedline)}
                      stroke="#fbbf24"
                      strokeWidth="1.2"
                      strokeDasharray="3,3"
                      strokeOpacity="0.6"
                    />
                  ))}

                {/* Primary Gear Rays & Shift Vertical Drops */}
                {gearSawtooth.map((g, idx) => {
                  const x1 = getGearSpeedX(g.minSpeed);
                  const y1 = getGearRpmY(1200);
                  const x2 = getGearSpeedX(g.maxSpeed);
                  const y2 = getGearRpmY(redline);

                  return (
                    <g key={`gear-${idx}`}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#10b981"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      {/* Gear Tag */}
                      <text
                        x={x2 + 2}
                        y={y2 - 2}
                        fill="#10b981"
                        fontSize="7"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        G{g.gear}
                      </text>
                      {/* Shift Drop Line to next gear */}
                      {idx < gearSawtooth.length - 1 && (
                        <line
                          x1={x2}
                          y1={y2}
                          x2={x2}
                          y2={getGearRpmY(
                            (redline * gearRatios[idx + 1].ratio) / gearRatios[idx].ratio
                          )}
                          stroke="#ef4444"
                          strokeWidth="1"
                          strokeDasharray="2,2"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Current Operating Point Pin */}
                <circle cx={cursorGearX} cy={cursorGearY} r="4" fill="#f43f5e" />
                <circle cx={cursorGearX} cy={cursorGearY} r="7" fill="none" stroke="#f43f5e" strokeWidth="1" opacity="0.6" />
              </>
            ) : (
              <>
                {/* Aero Polars: Downforce & Drag Force Curves */}
                <defs>
                  <linearGradient id="aeroDownforceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Aero Force Y Labels (kg) */}
                <text x={padLeft - 6} y={padTop + 8} fill="#10b981" fontSize="8" textAnchor="end">
                  {Math.round(maxDownforceVal)} kg
                </text>
                <text x={padLeft - 6} y={padTop + plotH * 0.5 + 3} fill="#71717a" fontSize="7" textAnchor="end">
                  {Math.round(maxDownforceVal * 0.5)} kg
                </text>
                <text x={padLeft - 6} y={padTop + plotH} fill="#71717a" fontSize="7" textAnchor="end">
                  0 kg
                </text>

                {/* Speed X Labels */}
                <text x={padLeft} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="start">
                  0
                </text>
                <text x={padLeft + plotW * 0.33} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="middle">
                  {Math.round(maxRunSpeed * 0.33)}
                </text>
                <text x={padLeft + plotW * 0.66} y={padTop + plotH + 14} fill="#71717a" fontSize="7" textAnchor="middle">
                  {Math.round(maxRunSpeed * 0.66)}
                </text>
                <text x={padLeft + plotW} y={padTop + plotH + 14} fill="#06b6d4" fontSize="7" textAnchor="end">
                  {Math.round(maxRunSpeed)} km/h
                </text>

                {/* Downforce Area Gradient Fill */}
                <polygon
                  points={[
                    `${padLeft},${padTop + plotH}`,
                    ...aeroPoints.map((p) => `${getGearSpeedX(p.speed)},${getAeroForceY(p.downforceKG)}`),
                    `${padLeft + plotW},${padTop + plotH}`,
                  ].join(' ')}
                  fill="url(#aeroDownforceGrad)"
                />

                {/* Comparison Vehicle Aero Overlays */}
                {compareAeroPoints && (
                  <>
                    <polyline
                      points={compareAeroPoints.map((p) => `${getGearSpeedX(p.speed)},${getAeroForceY(p.downforceKG)}`).join(' ')}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="1.4"
                      strokeDasharray="4,4"
                    />
                    <polyline
                      points={compareAeroPoints.map((p) => `${getGearSpeedX(p.speed)},${getAeroForceY(p.dragKG)}`).join(' ')}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="1.2"
                      strokeDasharray="3,3"
                      strokeOpacity="0.6"
                    />
                  </>
                )}

                {/* Front & Rear Axle Downforce Distribution Lines */}
                <polyline
                  points={aeroPoints.map((p) => `${getGearSpeedX(p.speed)},${getAeroForceY(p.frontKG)}`).join(' ')}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="1.0"
                  strokeDasharray="3,3"
                />
                <polyline
                  points={aeroPoints.map((p) => `${getGearSpeedX(p.speed)},${getAeroForceY(p.rearKG)}`).join(' ')}
                  fill="none"
                  stroke="#a855f7"
                  strokeWidth="1.0"
                  strokeDasharray="3,3"
                />

                {/* Low-Drag DRS Curve */}
                {hasDRS && (
                  <polyline
                    points={aeroPoints.map((p) => `${getGearSpeedX(p.speed)},${getAeroForceY(p.drsDownforceKG || 0)}`).join(' ')}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.2"
                    strokeDasharray="2,2"
                  />
                )}

                {/* Primary Drag Resistance Curve (kg eq.) */}
                <polyline
                  points={aeroPoints.map((p) => `${getGearSpeedX(p.speed)},${getAeroForceY(p.dragKG)}`).join(' ')}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Primary Total Downforce Curve */}
                <polyline
                  points={aeroPoints.map((p) => `${getGearSpeedX(p.speed)},${getAeroForceY(p.downforceKG)}`).join(' ')}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Current Simulation Speed Cursor */}
                <line
                  x1={getGearSpeedX(telemetry.speedKMH)}
                  y1={padTop}
                  x2={getGearSpeedX(telemetry.speedKMH)}
                  y2={padTop + plotH}
                  stroke="#10b981"
                  strokeWidth="1.5"
                  strokeDasharray="2,2"
                />
                <circle cx={getGearSpeedX(telemetry.speedKMH)} cy={getAeroForceY(currentDownforceKG)} r="4" fill="#10b981" />
                <circle cx={getGearSpeedX(telemetry.speedKMH)} cy={getAeroForceY(currentDragKG)} r="3" fill="#f59e0b" />
              </>
            )}
          </svg>

          {/* Instantaneous Status Overlay Badges */}
          <div className="flex items-center justify-between text-[9px] text-ivory-muted pt-1 px-1 border-t border-surface-border/40">
            {mode === 'dyno' ? (
              <div className="flex items-center gap-4">
                <span>
                  RPM Cursor: <strong className="text-ivory font-mono">{currentRPM}</strong>
                </span>
                <span>
                  Peak Power: <strong className="text-sky-400 font-mono">{peakPowerHP} HP</strong> @ {peakPowerRPM} RPM
                </span>
                <span>
                  Peak Torque: <strong className="text-emerald-400 font-mono">{peakTorqueNM} Nm</strong> @ {peakTorqueRPM} RPM
                </span>
              </div>
            ) : mode === 'run' ? (
              <div className="flex items-center gap-4">
                <span>
                  0-100 km/h: <strong className="text-cyan-400 font-mono">{zeroTo100}s</strong>
                </span>
                <span>
                  0-200 km/h: <strong className="text-cyan-400 font-mono">{zeroTo200}s</strong>
                </span>
                <span>
                  Vmax: <strong className="text-amber-400 font-mono">{topSpeed} km/h</strong>
                </span>
              </div>
            ) : mode === 'gears' ? (
              <div className="flex items-center gap-4">
                <span>
                  Active Gear: <strong className="text-emerald-400 font-mono">G{telemetry.activeGear}</strong>
                </span>
                <span>
                  Current Speed: <strong className="text-cyan-400 font-mono">{telemetry.speedKMH} km/h</strong>
                </span>
                <span>
                  Current Engine: <strong className="text-amber-400 font-mono">{currentRPM} RPM</strong>
                </span>
                <span>
                  Final Drive: <strong className="text-ivory font-mono">{finalDrive}:1</strong>
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <span>
                  Downforce: <strong className="text-emerald-400 font-mono">{currentDownforceKG} kg</strong> ({currentDownforceN} N)
                </span>
                <span>
                  Drag: <strong className="text-amber-400 font-mono">{currentDragN} N</strong>
                </span>
                <span>
                  Aero Power Loss: <strong className="text-rose-400 font-mono">{currentAeroKW} kW</strong>
                </span>
                <span>
                  Aero Balance: <strong className="text-cyan-400 font-mono">{Math.round(frontAeroShare * 100)}% F / {Math.round(rearAeroShare * 100)}% R</strong>
                </span>
                <span>
                  L/D Ratio: <strong className="text-sky-300 font-mono">{liftToDragRatio}:1</strong>
                </span>
              </div>
            )}

            {compareVehicleData && (
              <div className="text-[9px] text-amber-300 font-mono">
                VS: {compareVehicleData.make} {compareVehicleData.model} (
                {comparePowerHP} HP · {compareTopSpeed} km/h)
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
