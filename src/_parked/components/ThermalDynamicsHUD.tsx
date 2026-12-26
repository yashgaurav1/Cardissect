'use client';

import React, { useState, useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useVehicleStore } from '../stores/vehicleStore';
import benchmarkVehicle from '../data/vehicles/porsche-911-gt3-rs-992.json';
import {
  calculateThermalCoolingDynamics,
  DEFAULT_992_GT3_RS_RADIATOR,
  THERMAL_CIRCUIT_PRESETS,
  ThermalExchangerResult,
} from '../simulation/thermalCoolingDynamics';
import {
  Flame,
  Thermometer,
  Wind,
  Zap,
  Disc,
  ChevronDown,
  ChevronUp,
  Activity,
  Gauge,
  Sliders,
  RotateCcw,
  AlertTriangle,
  Fan,
  Layers,
  ArrowRight,
} from 'lucide-react';

export type ThermalHUDMode = 'engine_coolant' | 'intercooler' | 'battery_hv' | 'brake_rotors';
export type CoolantInspectorView = 'cad_schematic' | 'ntu_curve';

export function ThermalDynamicsHUD() {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [mode, setMode] = useState<ThermalHUDMode>('engine_coolant');
  const [coolantView, setCoolantView] = useState<CoolantInspectorView>('cad_schematic');

  // Manual interactive tuning state for engine cooling studio
  const [liveSync, setLiveSync] = useState<boolean>(true);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('nordschleife_hot_lap');
  const [manualSpeedKMH, setManualSpeedKMH] = useState<number>(242);
  const [manualRPM, setManualRPM] = useState<number>(8850);
  const [manualAmbientC, setManualAmbientC] = useState<number>(22.0);
  const [manualCoolantC, setManualCoolantC] = useState<number>(96.0);
  const [manualFanOverride, setManualFanOverride] = useState<boolean>(false);

  const { telemetry } = useSimulationStore();
  const { vehicleData } = useVehicleStore();
  const currentVehicle = vehicleData || (benchmarkVehicle as any);

  // Speed and ambient
  const speedKMH = telemetry.speedKMH ?? 0;
  const speedMS = speedKMH / 3.6;
  const rpm = telemetry.engineRPM ?? 850;
  const boostBar = telemetry.boostBar ?? 0.2;
  const isHybridOrEV = !!currentVehicle.electricDrive;
  const hasTurbos = currentVehicle.engine?.aspiration === 'Twin-Turbo' || currentVehicle.engine?.aspiration === 'Quad-Turbo';

  // Effective parameters for Cooling Dynamics Engine
  const effectiveSpeedKMH = liveSync ? speedKMH : manualSpeedKMH;
  const effectiveRPM = liveSync ? rpm : manualRPM;
  const effectiveAmbientC = liveSync ? 22.0 : manualAmbientC;
  const effectiveCoolantC = liveSync ? (telemetry.coolantTempC ?? 92.0) : manualCoolantC;
  const effectiveOilC = liveSync ? (telemetry.oilTempC ?? 98.0) : (manualCoolantC + 8.0);
  const effectiveBrakePowerKW = liveSync
    ? Math.max(15, Math.round((Math.abs(telemetry.accelG) * 386) + (speedKMH > 50 ? 45 : 12)))
    : (manualSpeedKMH > 200 ? 382 : manualSpeedKMH > 100 ? 220 : 25);
  const effectiveFanActive = liveSync ? (speedKMH < 15 || effectiveCoolantC > 102) : manualFanOverride;

  // Execute Deterministic ε-NTU Heat Exchanger Dynamics (ADS-2026 Chapter 60)
  const thermalResult: ThermalExchangerResult = useMemo(() => {
    return calculateThermalCoolingDynamics({
      vehicleSpeedKMH: effectiveSpeedKMH,
      engineRPM: effectiveRPM,
      brakePowerKW: effectiveBrakePowerKW,
      ambientTempC: effectiveAmbientC,
      coolantTempC: effectiveCoolantC,
      oilTempC: effectiveOilC,
      auxiliaryFanActive: effectiveFanActive,
      radiatorCoreSpec: DEFAULT_992_GT3_RS_RADIATOR,
      coolingCircuitPressureBar: 1.4,
    });
  }, [
    effectiveSpeedKMH,
    effectiveRPM,
    effectiveBrakePowerKW,
    effectiveAmbientC,
    effectiveCoolantC,
    effectiveOilC,
    effectiveFanActive,
  ]);

  // Handle Preset Selection
  const applyPreset = (presetId: string) => {
    const p = THERMAL_CIRCUIT_PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    setSelectedPresetId(presetId);
    setLiveSync(false);
    setManualSpeedKMH(p.vehicleSpeedKMH);
    setManualRPM(p.engineRPM);
    setManualAmbientC(p.ambientTempC);
    setManualCoolantC(p.coolantTempC);
    setManualFanOverride(p.auxiliaryFanActive);
  };

  // Charge Air Intercooler calculations
  const ambientTempC = 22.0;
  const pressureRatio = 1.0 + boostBar;
  const compExitTempC = Math.round(ambientTempC + 110 * (pressureRatio - 1.0));
  const intercoolerEffectiveness = 0.86;
  const manifoldAirTempC = Math.round(ambientTempC + (compExitTempC - ambientTempC) * (1 - intercoolerEffectiveness));
  const chargeAirCoolingPowerKW = Math.round(boostBar * (speedMS * 0.9 + 18));

  // High-Voltage Battery loop
  const batteryVoltage = currentVehicle.electricDrive?.systemVoltageV?.value ?? 800;
  const batteryGrossKWH = currentVehicle.electricDrive?.batteryGrossKWH?.value ?? 97;
  const currentDrawAmps = Math.round((Math.abs(telemetry.accelG) * 650) + 40);
  const batteryCellTempC = Math.min(54, Math.round(28 + (currentDrawAmps / 700) * 16));
  const chillerActiveLoadKW = Math.round(4.5 + (batteryCellTempC > 38 ? (batteryCellTempC - 38) * 0.8 : 0));
  const inverterTempC = Math.round(batteryCellTempC + (currentDrawAmps / 700) * 22);

  // Brake Rotors
  const rotorTempFL = telemetry.brakeDiscTempC ?? 240;
  const rotorTempFR = telemetry.brakeDiscTempC ?? 240;
  const rotorTempRL = Math.round(rotorTempFL * 0.78);
  const rotorTempRR = Math.round(rotorTempFR * 0.78);
  const brakeDuctMassFlowKGS = (0.05 + speedMS * 0.012).toFixed(3);

  return (
    <div className="w-full bg-surface-elevated/90 backdrop-blur-md border border-surface-border rounded p-4 font-mono select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-surface-border pb-3 mb-3">
        <div className="flex items-center gap-2">
          <Thermometer size={14} className="text-amber-400" />
          <div>
            <span className="text-[10px] text-titanium uppercase tracking-widest block font-bold">
              THERMAL & COOLING MANAGEMENT METROLOGY STUDIO
            </span>
            <span className="text-[9px] text-ivory-dim">
              ADS-2026 Chapter 60 · ε-NTU Heat Exchanger Dynamics, Wax-Pellet Thermostat & Pit Lane Soak
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mode switch pills */}
          <div className="flex items-center bg-surface border border-surface-border rounded p-0.5 text-[9px]">
            {(
              [
                { id: 'engine_coolant', label: 'Coolant & Oil ε-NTU' },
                { id: 'intercooler', label: 'Charge Air CAC' },
                { id: 'battery_hv', label: 'HV Battery & SiC' },
                { id: 'brake_rotors', label: 'Brake Rotors' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id as any)}
                className={`px-2.5 py-1 uppercase tracking-wider rounded transition-all ${
                  mode === m.id
                    ? 'bg-titanium text-background font-bold shadow'
                    : 'text-ivory-dim hover:text-ivory'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded border border-surface-border text-ivory-dim hover:text-ivory transition-all"
            title={isExpanded ? 'Collapse HUD' : 'Expand HUD'}
          >
            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-4">
          {/* 1. ENGINE COOLANT & LUBRICATION LOOP (ADS-2026 Chapter 60) */}
          {mode === 'engine_coolant' && (
            <div className="space-y-3.5">
              {/* Presets Navigation Bar & Live Sync Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-surface p-2 rounded border border-surface-border">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[9px] text-titanium uppercase font-bold tracking-wider mr-1">
                    Circuit Presets:
                  </span>
                  {THERMAL_CIRCUIT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => applyPreset(p.id)}
                      className={`px-2 py-0.5 text-[8.5px] rounded border transition-all ${
                        !liveSync && selectedPresetId === p.id
                          ? 'border-amber-400 bg-amber-400/20 text-amber-300 font-bold'
                          : 'border-surface-border bg-surface-elevated text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      {p.name.split(' (')[0]}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setLiveSync(!liveSync)}
                    className={`px-2.5 py-1 text-[8.5px] rounded border uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                      liveSync
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300 font-bold'
                        : 'border-surface-border bg-surface-elevated text-ivory-dim hover:text-ivory'
                    }`}
                  >
                    <Activity size={10} className={liveSync ? 'animate-pulse text-emerald-400' : ''} />
                    {liveSync ? 'Live Telemetry Sync' : 'Manual Metrology Tuning'}
                  </button>

                  {/* Dual-View Switcher */}
                  <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8.5px]">
                    <button
                      onClick={() => setCoolantView('cad_schematic')}
                      className={`px-2 py-0.5 rounded transition-all ${
                        coolantView === 'cad_schematic'
                          ? 'bg-titanium text-background font-bold shadow'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      CAD Circuit Schematic
                    </button>
                    <button
                      onClick={() => setCoolantView('ntu_curve')}
                      className={`px-2 py-0.5 rounded transition-all ${
                        coolantView === 'ntu_curve'
                          ? 'bg-titanium text-background font-bold shadow'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      ε-NTU Dyno Plot
                    </button>
                  </div>
                </div>
              </div>

              {/* Manual Tuning Sliders (Visible when Live Sync is Disabled) */}
              {!liveSync && (
                <div className="bg-surface/80 border border-surface-border rounded p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[8px]">
                  <div>
                    <div className="flex justify-between text-ivory-dim mb-1">
                      <span>Vehicle Speed:</span>
                      <span className="text-cyan-300 font-bold">{manualSpeedKMH} km/h</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={320}
                      step={2}
                      value={manualSpeedKMH}
                      onChange={(e) => setManualSpeedKMH(Number(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer h-1"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-ivory-dim mb-1">
                      <span>Engine RPM:</span>
                      <span className="text-amber-300 font-bold">{manualRPM} RPM</span>
                    </div>
                    <input
                      type="range"
                      min={850}
                      max={9000}
                      step={50}
                      value={manualRPM}
                      onChange={(e) => setManualRPM(Number(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer h-1"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-ivory-dim mb-1">
                      <span>Ambient Temperature:</span>
                      <span className="text-ivory font-bold">{manualAmbientC}°C</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      step={1}
                      value={manualAmbientC}
                      onChange={(e) => setManualAmbientC(Number(e.target.value))}
                      className="w-full accent-ivory cursor-pointer h-1"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-ivory-dim mb-1">
                      <span>Coolant Jacket Temp:</span>
                      <span className={manualCoolantC > 102 ? 'text-red-400 font-bold' : 'text-emerald-300 font-bold'}>
                        {manualCoolantC}°C
                      </span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={120}
                      step={0.5}
                      value={manualCoolantC}
                      onChange={(e) => setManualCoolantC(Number(e.target.value))}
                      className="w-full accent-emerald-400 cursor-pointer h-1"
                    />
                  </div>
                </div>
              )}

              {/* Main Visual Metrology Inspector */}
              <div className="bg-surface rounded border border-surface-border p-3.5">
                {coolantView === 'cad_schematic' ? (
                  /* 1. CAD COOLING CIRCUIT SCHEMATIC */
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[9px] border-b border-surface-border pb-1.5">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1.5">
                        <Layers size={11} className="text-cyan-400" />
                        Porsche 992 GT3 RS Triple-Radiator & Multi-Circuit Flow Architecture
                      </span>
                      <span className="text-ivory-dim">
                        Central Airflow Extraction Louvres • Dual Lateral Wheel-Arch Pods • Wax Thermostat Loop
                      </span>
                    </div>

                    <div className="relative w-full h-[210px] bg-background/60 rounded border border-surface-border/50 overflow-hidden flex items-center justify-center">
                      <svg viewBox="0 0 800 240" className="w-full h-full">
                        <defs>
                          <linearGradient id="coolantHotGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.8" />
                            <stop offset="100%" stopColor="#f97316" stopOpacity="0.8" />
                          </linearGradient>
                          <linearGradient id="coolantColdGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.8" />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.8" />
                          </linearGradient>
                          <pattern id="gridPattern" width="20" height="20" patternUnits="userSpaceOnUse">
                            <line x1="0" y1="0" x2="20" y2="0" stroke="#333" strokeWidth="0.5" strokeOpacity="0.2" />
                            <line x1="0" y1="0" x2="0" y2="20" stroke="#333" strokeWidth="0.5" strokeOpacity="0.2" />
                          </pattern>
                        </defs>

                        {/* Background Grid */}
                        <rect x="0" y="0" width="800" height="240" fill="url(#gridPattern)" />

                        {/* Vehicle Outline Boundary (Ghost Coachwork) */}
                        <path
                          d="M 60 120 C 120 40, 240 30, 400 30 C 580 30, 700 60, 750 120 C 700 180, 580 210, 400 210 C 240 210, 120 200, 60 120 Z"
                          fill="none"
                          stroke="#555"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                          opacity="0.3"
                        />

                        {/* Front Air Intake Arrows */}
                        <g opacity="0.65">
                          <line x1="15" y1="95" x2="55" y2="95" stroke="#06b6d4" strokeWidth="2" strokeDasharray="3 3" />
                          <line x1="15" y1="120" x2="55" y2="120" stroke="#06b6d4" strokeWidth="2.5" />
                          <line x1="15" y1="145" x2="55" y2="145" stroke="#06b6d4" strokeWidth="2" strokeDasharray="3 3" />
                          <polygon points="55,120 47,116 47,124" fill="#06b6d4" />
                          <text x="20" y="80" fill="#06b6d4" fontSize="8" fontFamily="monospace">
                            RAM AIR {thermalResult.radiatorFaceAirspeedMS} m/s
                          </text>
                        </g>

                        {/* 1. FRONT CENTER HIGH-TEMPERATURE RADIATOR CORE */}
                        <rect x="70" y="70" width="45" height="100" rx="3" fill="#1e293b" stroke="#06b6d4" strokeWidth="1.5" />
                        <line x1="78" y1="70" x2="78" y2="170" stroke="#06b6d4" strokeWidth="0.5" strokeDasharray="2 2" />
                        <line x1="86" y1="70" x2="86" y2="170" stroke="#06b6d4" strokeWidth="0.5" strokeDasharray="2 2" />
                        <line x1="94" y1="70" x2="94" y2="170" stroke="#06b6d4" strokeWidth="0.5" strokeDasharray="2 2" />
                        <line x1="102" y1="70" x2="102" y2="170" stroke="#06b6d4" strokeWidth="0.5" strokeDasharray="2 2" />
                        <text x="92" y="60" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                          CENTER CORE
                        </text>
                        <text x="92" y="185" textAnchor="middle" fill="#38bdf8" fontSize="7.5" fontFamily="monospace">
                          {thermalResult.actualRadiatorHeatRejectionKW} kW
                        </text>

                        {/* 2. DUAL LATERAL AUXILIARY RADIATORS */}
                        {/* Upper Left Rad */}
                        <rect x="135" y="35" width="30" height="45" rx="2" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
                        <text x="150" y="28" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                          LH RAD
                        </text>
                        {/* Lower Right Rad */}
                        <rect x="135" y="160" width="30" height="45" rx="2" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
                        <text x="150" y="218" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                          RH RAD
                        </text>

                        {/* 3. EXPANSION TANK & 1.4 BAR RELIEF CAP */}
                        <rect x="220" y="25" width="40" height="28" rx="3" fill="#334155" stroke="#f59e0b" strokeWidth="1" />
                        <circle cx="240" cy="25" r="5" fill="#f59e0b" />
                        <text x="240" y="42" textAnchor="middle" fill="#fbbf24" fontSize="7" fontWeight="bold" fontFamily="monospace">
                          1.4 BAR CAP
                        </text>

                        {/* 4. CHASSIS UNDERBODY PIPING (Dual Longitudinal Aluminum Tubes) */}
                        {/* Hot Delivery Line (Red: Engine to Radiators) */}
                        <path
                          d="M 520 105 L 260 105 L 175 60 L 115 85"
                          fill="none"
                          stroke="url(#coolantHotGradient)"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                        />
                        <path
                          d="M 260 105 L 175 180 L 115 155"
                          fill="none"
                          stroke="url(#coolantHotGradient)"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />

                        {/* Cold Return Line (Blue: Radiators to Water Pump & Engine) */}
                        <path
                          d="M 70 120 L 40 120 L 40 135 L 260 135 L 470 135"
                          fill="none"
                          stroke="url(#coolantColdGradient)"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                        />

                        {/* 5. WAX-PELLET THERMOSTAT VALVE UNIT */}
                        <rect x="470" y="115" width="38" height="40" rx="3" fill="#1e293b" stroke="#e2e8f0" strokeWidth="1.2" />
                        <text x="489" y="130" textAnchor="middle" fill="#f8fafc" fontSize="7.5" fontWeight="bold" fontFamily="monospace">
                          THERMO
                        </text>
                        <text
                          x="489"
                          y="145"
                          textAnchor="middle"
                          fill={thermalResult.thermostatStrokePct > 90 ? '#ef4444' : '#38bdf8'}
                          fontSize="8"
                          fontWeight="bold"
                          fontFamily="monospace"
                        >
                          {thermalResult.thermostatStrokePct}%
                        </text>

                        {/* Bypass Short-Circuit Line */}
                        <path
                          d="M 520 105 L 489 105 L 489 115"
                          fill="none"
                          stroke="#ef4444"
                          strokeWidth="2"
                          strokeDasharray={thermalResult.bypassFlowFraction > 0.1 ? 'none' : '2 2'}
                          opacity={thermalResult.bypassFlowFraction > 0.05 ? 0.9 : 0.25}
                        />

                        {/* 6. MECHANICAL ENGINE WATER PUMP */}
                        <circle cx="535" cy="135" r="16" fill="#0f172a" stroke="#06b6d4" strokeWidth="1.5" />
                        <path d="M 535 124 L 535 146 M 524 135 L 546 135" stroke="#06b6d4" strokeWidth="1.5" />
                        <text x="535" y="163" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                          {thermalResult.waterPumpFlowLMin} L/min
                        </text>

                        {/* 7. ENGINE BLOCK & CYLINDER HEAD HEAT JACKET (4.0L Flat-Six) */}
                        <rect x="560" y="80" width="115" height="80" rx="4" fill="#1e293b" stroke="#ef4444" strokeWidth="1.5" />
                        <text x="617" y="100" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                          4.0L FLAT-SIX JACKET
                        </text>
                        <text x="617" y="118" textAnchor="middle" fill="#ef4444" fontSize="11" fontWeight="bold" fontFamily="monospace">
                          {effectiveCoolantC}°C
                        </text>
                        <text x="617" y="132" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                          Generation: {thermalResult.heatRejectionCoolantTargetKW} kW
                        </text>
                        <text x="617" y="146" textAnchor="middle" fill="#38bdf8" fontSize="7" fontFamily="monospace">
                          Outlet: {thermalResult.coolantOutletTempC}°C
                        </text>

                        {/* 8. OIL-TO-WATER HEAT EXCHANGER (Plate Cooler) */}
                        <rect x="690" y="95" width="45" height="50" rx="3" fill="#1e293b" stroke="#f59e0b" strokeWidth="1" />
                        <text x="712" y="112" textAnchor="middle" fill="#fbbf24" fontSize="7.5" fontWeight="bold" fontFamily="monospace">
                          OIL-HEX
                        </text>
                        <text x="712" y="126" textAnchor="middle" fill="#f59e0b" fontSize="9" fontWeight="bold" fontFamily="monospace">
                          {effectiveOilC}°C
                        </text>
                        <text x="712" y="138" textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontFamily="monospace">
                          +{thermalResult.oilToCoolantHeatRejectionKW} kW
                        </text>

                        {/* Legend / Status Badges */}
                        <g transform="translate(20, 215)">
                          <rect x="0" y="0" width="8" height="8" fill="#ef4444" />
                          <text x="12" y="7" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                            Hot Outflow ({effectiveCoolantC}°C)
                          </text>
                          <rect x="130" y="0" width="8" height="8" fill="#06b6d4" />
                          <text x="142" y="7" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                            Chilled Return ({thermalResult.coolantOutletTempC}°C)
                          </text>
                          <rect x="270" y="0" width="8" height="8" fill="#f59e0b" />
                          <text x="282" y="7" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                            Dry-Sump Oil Circuit ({effectiveOilC}°C)
                          </text>
                        </g>
                      </svg>
                    </div>
                  </div>
                ) : (
                  /* 2. RADIATOR ε-NTU PERFORMANCE PLOT */
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[9px] border-b border-surface-border pb-1.5">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1.5">
                        <Activity size={11} className="text-emerald-400" />
                        Heat Exchanger Heat Transfer vs Face Airspeed (ε-NTU Dyno Sweep)
                      </span>
                      <span className="text-ivory-dim">
                        Operating Point: {thermalResult.radiatorFaceAirspeedMS} m/s • Rejection: {thermalResult.actualRadiatorHeatRejectionKW} kW
                      </span>
                    </div>

                    <div className="relative w-full h-[210px] bg-background/60 rounded border border-surface-border/50 overflow-hidden p-2 flex items-center justify-center">
                      <svg viewBox="0 0 700 200" className="w-full h-full">
                        {/* Axes */}
                        <line x1="60" y1="170" x2="660" y2="170" stroke="#444" strokeWidth="1" />
                        <line x1="60" y1="20" x2="60" y2="170" stroke="#444" strokeWidth="1" />

                        {/* Y-Axis Grid & Labels (0 to 180 kW) */}
                        {[0, 45, 90, 135, 180].map((kw, i) => {
                          const y = 170 - (kw / 180) * 145;
                          return (
                            <g key={kw}>
                              <line x1="60" y1={y} x2="660" y2={y} stroke="#333" strokeWidth="0.5" strokeDasharray="2 2" />
                              <text x="50" y={y + 3} textAnchor="end" fill="#888" fontSize="8" fontFamily="monospace">
                                {kw} kW
                              </text>
                            </g>
                          );
                        })}

                        {/* X-Axis Grid & Labels (0 to 30 m/s face speed) */}
                        {[0, 5, 10, 15, 20, 25, 30].map((ms) => {
                          const x = 60 + (ms / 30) * 600;
                          return (
                            <g key={ms}>
                              <line x1={x} y1="20" x2={x} y2="170" stroke="#333" strokeWidth="0.5" strokeDasharray="2 2" />
                              <text x={x} y="185" textAnchor="middle" fill="#888" fontSize="8" fontFamily="monospace">
                                {ms} m/s
                              </text>
                            </g>
                          );
                        })}

                        {/* 1. Maximum Theoretical Heat Rejection Curve (Q_max) */}
                        <path
                          d={thermalResult.radiatorSweepCurve
                            .map((pt, i) => {
                              const x = 60 + (pt.faceAirspeedMS / 30) * 600;
                              const y = 170 - Math.min(180, pt.maxTheoreticalKW) / 180 * 145;
                              return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                            })
                            .join(' ')}
                          fill="none"
                          stroke="#64748b"
                          strokeWidth="1.5"
                          strokeDasharray="3 3"
                        />

                        {/* 2. Actual Dissipated Heat Curve (Q_actual = ε * Q_max) */}
                        <path
                          d={thermalResult.radiatorSweepCurve
                            .map((pt, i) => {
                              const x = 60 + (pt.faceAirspeedMS / 30) * 600;
                              const y = 170 - Math.min(180, pt.heatRejectionKW) / 180 * 145;
                              return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                            })
                            .join(' ')}
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="2.5"
                        />

                        {/* Current Operating Crosshair */}
                        {(() => {
                          const currX = 60 + Math.min(30, thermalResult.radiatorFaceAirspeedMS) / 30 * 600;
                          const currY = 170 - Math.min(180, thermalResult.actualRadiatorHeatRejectionKW) / 180 * 145;
                          return (
                            <g>
                              <line x1={currX} y1="20" x2={currX} y2="170" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 2" />
                              <line x1="60" y1={currY} x2="660" y2={currY} stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 2" />
                              <circle cx={currX} cy={currY} r="5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
                              <text x={currX + 8} y={currY - 8} fill="#fbbf24" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                                {thermalResult.actualRadiatorHeatRejectionKW} kW @ {thermalResult.radiatorFaceAirspeedMS} m/s (ε={thermalResult.effectivenessEpsilon})
                              </text>
                            </g>
                          );
                        })()}

                        {/* Curve Legend */}
                        <g transform="translate(75, 30)">
                          <line x1="0" y1="5" x2="20" y2="5" stroke="#38bdf8" strokeWidth="2.5" />
                          <text x="25" y="8" fill="#38bdf8" fontSize="8" fontFamily="monospace">
                            Actual Heat Rejection Q_rad = ε·Q_max
                          </text>
                          <line x1="210" y1="5" x2="230" y2="5" stroke="#64748b" strokeWidth="1.5" strokeDasharray="3 3" />
                          <text x="235" y="8" fill="#94a3b8" fontSize="8" fontFamily="monospace">
                            Thermodynamic Limit Q_max = C_min·ΔT
                          </text>
                        </g>
                      </svg>
                    </div>
                  </div>
                )}
              </div>

              {/* 3 Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[8.5px]">
                {/* Card 1: Heat Balance & Engine Generation */}
                <div className="bg-surface p-3 rounded border border-surface-border space-y-1.5">
                  <div className="flex justify-between items-center text-titanium font-bold uppercase pb-1 border-b border-surface-border">
                    <span className="flex items-center gap-1">
                      <Flame size={11} className="text-amber-400" />
                      Combustion Enthalpy Balance
                    </span>
                    <span className={thermalResult.netCoolantHeatImbalanceKW > 10 ? 'text-amber-400' : 'text-emerald-400'}>
                      {thermalResult.netCoolantHeatImbalanceKW > 10 ? 'Accumulating' : 'Equilibrium'}
                    </span>
                  </div>

                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Fuel Chemical Power:</span>
                    <span className="font-bold text-ivory">{thermalResult.heatCombustionTotalKW} kW</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Coolant Jacket Target:</span>
                    <span className="font-bold text-cyan-300">{thermalResult.heatRejectionCoolantTargetKW} kW</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Oil Cooler Inflow:</span>
                    <span className="font-bold text-amber-300">+{thermalResult.oilToCoolantHeatRejectionKW} kW</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-t border-surface-border/50">
                    <span className="text-ivory-dim">Radiators Dissipation:</span>
                    <span className="font-bold text-emerald-400">-{thermalResult.actualRadiatorHeatRejectionKW} kW</span>
                  </div>
                  <div className="flex justify-between py-0.5 pt-1 text-[9px] font-bold">
                    <span className="text-ivory">Net Rate of Change (dT/dt):</span>
                    <span className={thermalResult.dTdtCoolantRateDegPerSec > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                      {thermalResult.dTdtCoolantRateDegPerSec > 0 ? '+' : ''}{thermalResult.dTdtCoolantRateDegPerSec} °C/s
                    </span>
                  </div>
                </div>

                {/* Card 2: Radiator Core Aerothermodynamics */}
                <div className="bg-surface p-3 rounded border border-surface-border space-y-1.5">
                  <div className="flex justify-between items-center text-titanium font-bold uppercase pb-1 border-b border-surface-border">
                    <span className="flex items-center gap-1">
                      <Wind size={11} className="text-cyan-400" />
                      ε-NTU Core Mechanics
                    </span>
                    <span className="text-cyan-400 font-bold">ε = {thermalResult.effectivenessEpsilon}</span>
                  </div>

                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Radiator Face Velocity:</span>
                    <span className="font-bold text-cyan-300">{thermalResult.radiatorFaceAirspeedMS} m/s</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Air Mass Flow Rate:</span>
                    <span className="font-bold text-ivory">{thermalResult.radiatorAirMassFlowKGS} kg/s</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Number of Transfer Units (NTU):</span>
                    <span className="font-bold text-ivory">{thermalResult.ntu}</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-t border-surface-border/50">
                    <span className="text-ivory-dim">Coolant ΔT across Core:</span>
                    <span className="font-bold text-emerald-400">-{thermalResult.coolantDeltaTC} °C</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Exit Air Temp (Extraction Louvres):</span>
                    <span className="font-bold text-amber-300">{thermalResult.airExitTempC} °C</span>
                  </div>
                </div>

                {/* Card 3: Hydraulics & Pressure Headroom */}
                <div className="bg-surface p-3 rounded border border-surface-border space-y-1.5">
                  <div className="flex justify-between items-center text-titanium font-bold uppercase pb-1 border-b border-surface-border">
                    <span className="flex items-center gap-1">
                      <Gauge size={11} className="text-emerald-400" />
                      Hydraulics & Boiling Safety
                    </span>
                    <span className={thermalResult.safetyMarginToBoilingC < 25 ? 'text-red-400' : 'text-emerald-400'}>
                      {thermalResult.safetyMarginToBoilingC < 25 ? 'Critical Margin' : 'Nominal Margin'}
                    </span>
                  </div>

                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Water Pump Flow:</span>
                    <span className="font-bold text-ivory">{thermalResult.waterPumpFlowLMin} L/min</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Thermostat Valve Stroke:</span>
                    <span className="font-bold text-cyan-300">
                      {thermalResult.thermostatStrokePct}% ({thermalResult.thermostatState})
                    </span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Pit Lane Thermal Soak Spike:</span>
                    <span className={thermalResult.thermalSoakDeltaC > 0 ? 'text-amber-400 font-bold' : 'text-ivory'}>
                      +{thermalResult.thermalSoakDeltaC} °C
                    </span>
                  </div>
                  <div className="flex justify-between py-0.5 border-t border-surface-border/50">
                    <span className="text-ivory-dim">Pressurized Boiling Point (1.4 bar):</span>
                    <span className="font-bold text-ivory">{thermalResult.glycolBoilingPointC} °C</span>
                  </div>
                  <div className="flex justify-between py-0.5 pt-0.5 text-[9px] font-bold">
                    <span className="text-ivory">Safety Headroom to Boil:</span>
                    <span className="text-emerald-400">+{thermalResult.safetyMarginToBoilingC} °C</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. CHARGE AIR INTERCOOLER CIRCUIT */}
          {mode === 'intercooler' && (
            <div className="space-y-3">
              {hasTurbos ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Turbo Compressor Exit Air */}
                  <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                    <div className="flex justify-between items-center text-[9px]">
                      <span className="text-titanium font-bold uppercase">Turbo Compressor Discharge</span>
                      <span className="text-amber-400 font-bold">Boost: {boostBar.toFixed(2)} bar</span>
                    </div>
                    <div className="space-y-1 text-[8px]">
                      <div className="flex justify-between py-1 border-b border-surface-border/50">
                        <span className="text-ivory-dim">Ambient Intake Air:</span>
                        <span className="font-mono text-ivory">{ambientTempC}°C</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-surface-border/50">
                        <span className="text-ivory-dim">Pressure Ratio (p2/p1):</span>
                        <span className="font-mono text-ivory font-bold">{pressureRatio.toFixed(2)} : 1</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-ivory-dim">Discharge Temp (Pre-CAC):</span>
                        <span className="font-mono text-red-400 font-bold">{compExitTempC}°C</span>
                      </div>
                    </div>
                    <div className="text-[7px] text-ivory-dim pt-1">
                      Adiabatic compression elevates charge air temperature up to {compExitTempC}°C prior to cooling.
                    </div>
                  </div>

                  {/* Charge Air Cooler (Water-to-Air) */}
                  <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                    <div className="flex justify-between items-center text-[9px]">
                      <span className="text-titanium font-bold uppercase">Water-to-Air Core Effectiveness</span>
                      <span className="text-cyan-400 font-bold">86% Efficiency</span>
                    </div>
                    <div className="space-y-1 text-[8px]">
                      <div className="flex justify-between py-1 border-b border-surface-border/50">
                        <span className="text-ivory-dim">Charge Temp Drop (&Delta;T):</span>
                        <span className="font-mono text-emerald-400 font-bold">-{compExitTempC - manifoldAirTempC}°C</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-surface-border/50">
                        <span className="text-ivory-dim">Cooling Loop Flow:</span>
                        <span className="font-mono text-cyan-300">42 L/min Low-Temp Loop</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-ivory-dim">Cooling Power:</span>
                        <span className="font-mono text-cyan-300 font-bold">{chargeAirCoolingPowerKW} kW</span>
                      </div>
                    </div>
                    <div className="text-[7px] text-ivory-dim pt-1">
                      Twin dedicated low-temperature radiators positioned ahead of front wheel arches.
                    </div>
                  </div>

                  {/* Post-Cooler Manifold Air Intake */}
                  <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                    <div className="flex justify-between items-center text-[9px]">
                      <span className="text-titanium font-bold uppercase">Manifold Air Temp (IAT)</span>
                      <span className="text-emerald-400 font-bold">Optimal Density</span>
                    </div>
                    <div className="space-y-1 text-[8px]">
                      <div className="flex justify-between py-1 border-b border-surface-border/50">
                        <span className="text-ivory-dim">Final Intake Temp:</span>
                        <span className="font-mono text-emerald-300 text-sm font-bold">{manifoldAirTempC}°C</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-surface-border/50">
                        <span className="text-ivory-dim">Air Density Gain:</span>
                        <span className="font-mono text-emerald-400 font-bold">
                          +{(Math.max(0, ((compExitTempC - manifoldAirTempC) / (compExitTempC + 273.15)) * 100)).toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-ivory-dim">Volumetric Efficiency:</span>
                        <span className="font-mono text-ivory">108% under boost</span>
                      </div>
                    </div>
                    <div className="text-[7px] text-ivory-dim pt-1">
                      Dense charge air maximizes oxygen mass per combustion cycle, suppressing pre-ignition knock.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-surface p-4 rounded border border-surface-border text-center text-ivory-dim text-[9px]">
                  Naturally Aspirated Architecture: Ambient ram-air induction through direct acoustic resonance plenum chambers.
                  Manifold Air Temperature matches ambient at {ambientTempC}°C with zero forced induction compression thermal penalty.
                </div>
              )}
            </div>
          )}

          {/* 3. HIGH-VOLTAGE BATTERY & INVERTER LOOP */}
          {mode === 'battery_hv' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Battery Pack Temperature */}
                <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center text-[9px]">
                    <span className="text-titanium font-bold uppercase">HV Battery Cell Module</span>
                    <span className="text-emerald-400 font-bold">{batteryVoltage}V Architecture</span>
                  </div>
                  <div className="space-y-1 text-[8px]">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Cell Core Temp:</span>
                      <span className="font-mono text-cyan-300 font-bold">{batteryCellTempC}°C</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Target Operating Window:</span>
                      <span className="font-mono text-ivory">25°C to 45°C</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-ivory-dim">Gross Energy / Capacity:</span>
                      <span className="font-mono text-ivory font-bold">{batteryGrossKWH} kWh</span>
                    </div>
                  </div>
                  <div className="text-[7px] text-ivory-dim pt-1">
                    Direct liquid cooling channels between cell pouch layers prevent thermal throttling under high discharge.
                  </div>
                </div>

                {/* SiC Inverter Power Electronics */}
                <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center text-[9px]">
                    <span className="text-titanium font-bold uppercase">Power Electronics Inverter</span>
                    <span className="text-cyan-400 font-bold">SiC Semiconductors</span>
                  </div>
                  <div className="space-y-1 text-[8px]">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Inverter Junction Temp:</span>
                      <span className="font-mono text-cyan-300 font-bold">{inverterTempC}°C</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Instantaneous Current Draw:</span>
                      <span className="font-mono text-amber-300 font-bold">{currentDrawAmps} A</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-ivory-dim">Inverter Efficiency:</span>
                      <span className="font-mono text-emerald-400 font-bold">98.4%</span>
                    </div>
                  </div>
                  <div className="text-[7px] text-ivory-dim pt-1">
                    Silicon Carbide (SiC) switches minimize conduction and switching losses under 900A peak demand.
                  </div>
                </div>

                {/* Active Chiller & Heat Pump */}
                <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center text-[9px]">
                    <span className="text-titanium font-bold uppercase">Active Chiller Circuit</span>
                    <span className="text-emerald-400 font-bold">Heat Pump Active</span>
                  </div>
                  <div className="space-y-1 text-[8px]">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Chilling Power Demand:</span>
                      <span className="font-mono text-cyan-300 font-bold">{chillerActiveLoadKW} kW</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Refrigerant Loop:</span>
                      <span className="font-mono text-ivory">R1234yf with e-compressor</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-ivory-dim">Pre-conditioning:</span>
                      <span className="font-mono text-emerald-400 font-bold">Active for Launch</span>
                    </div>
                  </div>
                  <div className="text-[7px] text-ivory-dim pt-1">
                    Thermodynamic coupling between high-voltage battery and cabin AC heat pump for waste heat recovery.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. BRAKE ROTOR THERMAL MODEL */}
          {mode === 'brake_rotors' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { id: 'FL', label: 'Front Left', temp: rotorTempFL, maxTemp: 850, dia: 420 },
                  { id: 'FR', label: 'Front Right', temp: rotorTempFR, maxTemp: 850, dia: 420 },
                  { id: 'RL', label: 'Rear Left', temp: rotorTempRL, maxTemp: 850, dia: 410 },
                  { id: 'RR', label: 'Rear Right', temp: rotorTempRR, maxTemp: 850, dia: 410 },
                ].map((corner) => {
                  const pct = Math.min(100, Math.max(0, ((corner.temp - 100) / 750) * 100));
                  const isHot = corner.temp > 500;
                  return (
                    <div key={corner.id} className="bg-surface p-3 rounded border border-surface-border space-y-1">
                      <div className="flex justify-between text-[8px] text-ivory-dim uppercase">
                        <span>{corner.id} · {corner.label}</span>
                        <span className={isHot ? 'text-red-400 font-bold' : 'text-emerald-400'}>
                          {isHot ? 'Peak Grip Window' : 'Bedded'}
                        </span>
                      </div>
                      <div className="text-xl font-bold font-mono text-ivory">
                        {corner.temp} <span className="text-[10px] text-ivory-dim font-normal">°C</span>
                      </div>
                      <div className="w-full bg-surface-elevated h-1.5 rounded overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${isHot ? 'bg-red-400' : 'bg-emerald-400'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[7px] text-ivory-dim">
                        {corner.dia}mm Carbon Ceramic Disc · Duct: {brakeDuctMassFlowKGS} kg/s
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Convective Heat Dissipation Formula */}
              <div className="bg-surface p-3 rounded border border-surface-border flex justify-between items-center text-[8px]">
                <div className="flex items-center gap-2">
                  <Disc size={12} className="text-amber-400" />
                  <span>Convective Heat Dissipation: <strong className="text-ivory">q_conv = h(v) &middot; A &middot; (T_rotor - T_amb)</strong></span>
                </div>
                <div>
                  <span>Brake Cooling Ducts: <strong className="text-cyan-300">Front NACA Inlets + Wheel Arch Vanes</strong></span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
