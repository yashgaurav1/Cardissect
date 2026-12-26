'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useVehicleStore } from '../stores/vehicleStore';
import benchmarkVehicle from '../data/vehicles/porsche-911-gt3-rs-992.json';
import {
  calculateCylinderIndicatorPV,
  calculateDualClutchTransmissionGears,
  calculateElectricPowertrainHV,
} from '../simulation/powertrainDynamics';
import {
  calculateDualClutchDynamics,
  DualClutchDynamicsResult,
  DEFAULT_PDK_RATIOS,
  MAX_CLUTCH_PRESSURE_BAR,
} from '../simulation/dualClutchTransmissionDynamics';
import {
  calculateELSDDynamics,
  ELSDDynamicsResult,
  ELSDScenario,
  MAX_ELSD_LOCKING_TORQUE_NM,
  DEFAULT_TRACK_WIDTH_M,
} from '../simulation/electronicDifferentialDynamics';
import {
  calculateExhaustGasDynamics,
  ExhaustDynamicsResult,
  EXHAUST_DYNAMICS_PRESETS,
  DEFAULT_992_GT3_RS_EXHAUST_SPEC,
} from '../simulation/exhaustGasDynamics';
import {
  Zap,
  Cpu,
  Activity,
  Sliders,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Gauge,
  Layers,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  Flame,
  Disc,
  Compass,
  GitCommit,
  Split,
  Wind,
  Volume2,
} from 'lucide-react';

export type PowertrainHUDMode = 'indicator_pv' | 'transmission_gears' | 'differential_lsd' | 'electric_powertrain' | 'exhaust_dynamics';

export function PowertrainMetrologyHUD() {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [mode, setMode] = useState<PowertrainHUDMode>('indicator_pv');

  const { telemetry, timelineT } = useSimulationStore();
  const { vehicleData } = useVehicleStore();
  const currentVehicle = vehicleData || (benchmarkVehicle as any);

  // Indicator P-V & Piston Kinematics state
  const [manualCrankAngle, setManualCrankAngle] = useState<number | null>(null);
  const [manualEngineRPM, setManualEngineRPM] = useState<number | null>(null);
  const [manifoldBoostBar, setManifoldBoostBar] = useState<number>(1.0);

  // Transmission & PDK Gears state
  const [selectedGear, setSelectedGear] = useState<number>(3);
  const [targetGear, setTargetGear] = useState<number>(4);
  const [shiftProgress, setShiftProgress] = useState<number | null>(null);
  const [isShiftAnimating, setIsShiftAnimating] = useState<boolean>(false);
  const [animationSpeed, setAnimationSpeed] = useState<'slow' | 'realtime'>('slow');
  const [transmissionView, setTransmissionView] = useState<'schematic' | 'sawtooth'>('schematic');

  // Electronic Limited-Slip Differential (e-LSD) state
  const [diffScenario, setDiffScenario] = useState<ELSDScenario>('APEX_TURN_IN');
  const [diffTurnDirection, setDiffTurnDirection] = useState<'LEFT' | 'RIGHT' | 'STRAIGHT'>('RIGHT');
  const [manualLockPct, setManualLockPct] = useState<number | null>(null);
  const [diffView, setDiffView] = useState<'cad_differential' | 'yaw_vectoring'>('cad_differential');

  // Electric Powertrain & HV state
  const [manualThrottlePct, setManualThrottlePct] = useState<number | null>(null);
  const [manualRegenPct, setManualRegenPct] = useState<number | null>(null);
  const [batterySoCPct, setBatterySoCPct] = useState<number>(85);

  // Exhaust Gas Dynamics & Acoustics state (ADS-2026 Ch. 35)
  const [exhaustView, setExhaustView] = useState<'cad_schematic' | 'backpressure_dyno'>('cad_schematic');
  const [exhaustPresetId, setExhaustPresetId] = useState<string>('redline_track_attack');
  const [exhaustLiveMode, setExhaustLiveMode] = useState<boolean>(true);
  const [manualExhaustRpm, setManualExhaustRpm] = useState<number>(8500);
  const [manualExhaustThrottlePct, setManualExhaustThrottlePct] = useState<number>(95);
  const [manualExhaustFlapState, setManualExhaustFlapState] = useState<'AUTO' | 'OPEN' | 'CLOSED'>('AUTO');
  const [manualCatalystType, setManualCatalystType] = useState<'MOTORSPORT_200_CPSI' | 'OEM_400_CPSI' | 'RESTRICTIVE_600_CPSI'>('MOTORSPORT_200_CPSI');

  // Effective Engine & Vehicle Telemetry
  const liveRPM = telemetry.engineRPM || 6000;
  const effectiveRPM = manualEngineRPM !== null ? manualEngineRPM : liveRPM;

  // Real-time animated crank angle when in live mode: 4-stroke cycle rotates 2 revs (720 deg)
  const animatedCrankAngle = Math.round((timelineT * (effectiveRPM / 60) * 360) % 720);
  const effectiveCrankAngle = manualCrankAngle !== null ? manualCrankAngle : animatedCrankAngle;

  // Engine Geometry specifications from active vehicle
  const boreMM = 102.0; // 4.0L Flat-6
  const strokeMM = 81.5;
  const conRodMM = 130.0;
  const compressionRatio = currentVehicle.engine?.compressionRatio ?? 13.3;

  // Shift animation effect
  useEffect(() => {
    if (!isShiftAnimating) return;
    let animationFrameId: number;
    const startTime = performance.now();
    const duration = animationSpeed === 'slow' ? 1400 : 80;

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const p = Math.min(1.0, elapsed / duration);
      setShiftProgress(p);

      if (p < 1.0) {
        animationFrameId = requestAnimationFrame(animate);
      } else {
        // Shift complete: commit target gear
        setSelectedGear(targetGear);
        setShiftProgress(null);
        setIsShiftAnimating(false);
      }
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isShiftAnimating, targetGear, animationSpeed]);

  const handlePaddleUpshift = () => {
    if (selectedGear >= 7 || isShiftAnimating) return;
    setTargetGear(selectedGear + 1);
    setShiftProgress(0.0);
    setIsShiftAnimating(true);
  };

  const handlePaddleDownshift = () => {
    if (selectedGear <= 1 || isShiftAnimating) return;
    setTargetGear(selectedGear - 1);
    setShiftProgress(0.0);
    setIsShiftAnimating(true);
  };

  const handleManualGearSelect = (g: number) => {
    if (g === selectedGear) return;
    setTargetGear(g);
    setShiftProgress(0.0);
    setIsShiftAnimating(true);
  };

  // Indicator P-V Calculation
  const indicatorData = useMemo(() => {
    return calculateCylinderIndicatorPV(
      effectiveCrankAngle,
      effectiveRPM,
      boreMM,
      strokeMM,
      conRodMM,
      compressionRatio,
      manifoldBoostBar
    );
  }, [effectiveCrankAngle, effectiveRPM, boreMM, strokeMM, conRodMM, compressionRatio, manifoldBoostBar]);

  // Transmission Gears Calculation
  const gearRatios = DEFAULT_PDK_RATIOS; // Porsche 7-speed PDK
  const finalDriveRatio = 4.19;
  const tireRadiusM = 0.335; // 335/30 R21
  const engineTorqueNm = (currentVehicle.engine?.peakTorqueNM?.value as number) || 465;

  const transmissionData = useMemo(() => {
    return calculateDualClutchTransmissionGears(
      selectedGear,
      effectiveRPM,
      tireRadiusM,
      gearRatios,
      finalDriveRatio,
      9000
    );
  }, [selectedGear, effectiveRPM, tireRadiusM, finalDriveRatio]);

  // Deep PDK Dual-Clutch Pre-Selection & Handover Dynamics
  const dctDynamics: DualClutchDynamicsResult = useMemo(() => {
    return calculateDualClutchDynamics({
      currentGear: selectedGear,
      targetGear,
      shiftProgress,
      engineRPM: effectiveRPM,
      engineTorqueNm,
      gearRatios,
      finalDriveRatio,
      tireRadiusM,
      nominalShiftTimeMs: 80,
    });
  }, [selectedGear, targetGear, shiftProgress, effectiveRPM, engineTorqueNm, gearRatios, finalDriveRatio, tireRadiusM]);

  // Electronic Limited-Slip Differential (e-LSD) & Torque Vectoring Dynamics
  const elsdData: ELSDDynamicsResult = useMemo(() => {
    const steerAngle = telemetry.steeringAngleDeg || (diffTurnDirection === 'RIGHT' ? 40 : diffTurnDirection === 'LEFT' ? -40 : 0);
    const latG = Math.abs(telemetry.lateralG) || 1.35;
    const lonG = telemetry.accelG || 0.4;
    const speed = telemetry.speedKMH || 110;

    return calculateELSDDynamics({
      scenario: diffScenario,
      manualLockPct,
      turnDirection: diffTurnDirection,
      engineTorqueNm,
      gearRatio: gearRatios[selectedGear - 1] || 1.58,
      finalDriveRatio,
      vehicleSpeedKMH: speed,
      steeringAngleDeg: Math.abs(steerAngle),
      lateralAccelG: latG,
      longitudinalAccelG: lonG,
      trackWidthM: DEFAULT_TRACK_WIDTH_M,
      tireRadiusM,
      maxLockingTorqueNm: MAX_ELSD_LOCKING_TORQUE_NM,
    });
  }, [diffScenario, manualLockPct, diffTurnDirection, engineTorqueNm, selectedGear, gearRatios, finalDriveRatio, telemetry, tireRadiusM]);

  // Electric Powertrain HV Calculation
  const effectiveThrottle = manualThrottlePct !== null
    ? manualThrottlePct
    : Math.max(0, Math.round(telemetry.accelG > 0 ? telemetry.accelG * 80 : 40));
  const effectiveRegen = manualRegenPct !== null
    ? manualRegenPct
    : Math.max(0, Math.round(telemetry.accelG < -0.2 ? Math.abs(telemetry.accelG) * 90 : 0));

  const electricData = useMemo(() => {
    const isEV = !currentVehicle.engine && !!currentVehicle.electricDrive;
    const maxKW = isEV ? 750 : (currentVehicle.electricDrive?.hybridSystemPowerHP ? 150 : 250);
    return calculateElectricPowertrainHV(
      effectiveRegen > 0 ? 0 : effectiveThrottle,
      effectiveRegen,
      batterySoCPct,
      800,
      0.075,
      maxKW
    );
  }, [effectiveThrottle, effectiveRegen, batterySoCPct, currentVehicle]);

  // Exhaust Gas Dynamics & Backpressure Calculation (ADS-2026 Ch. 35)
  const effectiveExhaustRpm = exhaustLiveMode ? Math.round(telemetry.engineRPM || 6500) : manualExhaustRpm;
  const effectiveExhaustThrottle = exhaustLiveMode
    ? Math.max(10, Math.min(100, Math.round(telemetry.accelG > 0 ? telemetry.accelG * 80 : 35)))
    : manualExhaustThrottlePct;

  const exhaustData: ExhaustDynamicsResult = useMemo(() => {
    return calculateExhaustGasDynamics({
      engineRpm: effectiveExhaustRpm,
      throttlePct: effectiveExhaustThrottle,
      exhaustFlapState: exhaustLiveMode ? 'AUTO' : manualExhaustFlapState,
      ambientTempC: 25.0,
      fuelRailPressureBar: 350.0,
      engineDisplacementL: 3.996,
      cylinderCount: 6,
      systemSpec: {
        ...DEFAULT_992_GT3_RS_EXHAUST_SPEC,
        catalystType: manualCatalystType,
      },
    });
  }, [effectiveExhaustRpm, effectiveExhaustThrottle, exhaustLiveMode, manualExhaustFlapState, manualCatalystType]);

  return (
    <div className="w-full bg-surface-elevated/90 backdrop-blur-md border border-surface-border rounded p-4 font-mono select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-surface-border pb-3 mb-3">
        <div className="flex items-center gap-2">
          <Zap size={14} className="text-amber-400" />
          <div>
            <span className="text-[10px] text-titanium uppercase tracking-widest block font-bold">
              POWERTRAIN, DRIVETRAIN & EXHAUST METROLOGY (ADS-2026 CH. 20/25/30/35)
            </span>
            <span className="text-[8px] text-ivory-dim">
              Thermodynamic P-V Indicator, PDK Gears, e-LSD, Inconel Headers, Catalytic Backpressure & Valved Acoustics
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mode Switch Pills */}
          <div className="flex items-center bg-surface border border-surface-border rounded p-0.5 text-[9px] flex-wrap gap-0.5">
            {[
              { id: 'indicator_pv', label: 'Indicator P-V' },
              { id: 'transmission_gears', label: 'DCT Gears' },
              { id: 'differential_lsd', label: 'e-LSD Vectoring' },
              { id: 'electric_powertrain', label: '800V Inverter' },
              { id: 'exhaust_dynamics', label: 'Exhaust Gas' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id as PowertrainHUDMode)}
                className={`px-2 py-1 uppercase tracking-wider rounded transition-all ${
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
          {/* MODE 1: CYLINDER P-V INDICATOR & PISTON KINEMATICS */}
          {mode === 'indicator_pv' && (
            <div className="space-y-4">
              {/* Studio Header & Sliders */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      CYLINDER PRESSURE-VOLUME (P-V) INDICATOR DIAGRAM & PISTON KINEMATICS
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Otto 4-Stroke Cycle (0°–720°), Piston Kinematics s(θ), v(θ), a(θ) & Mean Effective Pressure
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[8.5px]">
                    <span className="text-ivory-dim">Thermodynamic State:</span>
                    <span className="px-2 py-0.5 rounded font-bold font-mono bg-amber-500/20 text-amber-400 border border-amber-500/40 uppercase">
                      {indicatorData.thermodynamicState} ({indicatorData.crankAngleDeg}°)
                    </span>
                  </div>
                </div>

                {/* Slider Controls */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[8.5px]">
                  {/* Crank Angle Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Crank Angle (θ)</span>
                      <span className="text-cyan-400 font-bold font-mono">{indicatorData.crankAngleDeg}° / 720°</span>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="720"
                      step="2"
                      value={indicatorData.crankAngleDeg}
                      onChange={(e) => setManualCrankAngle(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setManualCrankAngle(0)} className="hover:text-ivory">TDC 0°</button>
                      <button onClick={() => setManualCrankAngle(180)} className="hover:text-ivory">BDC 180°</button>
                      <button onClick={() => setManualCrankAngle(340)} className="text-amber-400">Spark 340°</button>
                      <button onClick={() => setManualCrankAngle(372)} className="text-rose-400 font-bold">Peak 372°</button>
                      <button onClick={() => setManualCrankAngle(null)} className="text-cyan-400">Live</button>
                    </div>
                  </div>

                  {/* Engine RPM Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Engine Speed (RPM)</span>
                      <span className="text-amber-400 font-bold font-mono">{effectiveRPM} RPM</span>
                    </div>

                    <input
                      type="range"
                      min="1000"
                      max="9000"
                      step="250"
                      value={effectiveRPM}
                      onChange={(e) => setManualEngineRPM(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setManualEngineRPM(3000)} className="hover:text-ivory">3000</button>
                      <button onClick={() => setManualEngineRPM(6000)} className="hover:text-ivory">6000</button>
                      <button onClick={() => setManualEngineRPM(9000)} className="text-amber-400 font-bold underline">9000 Redline</button>
                      <button onClick={() => setManualEngineRPM(null)} className="text-cyan-400">Live</button>
                    </div>
                  </div>

                  {/* Manifold Absolute Pressure */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Manifold Pressure</span>
                      <span className="text-emerald-400 font-bold font-mono">{manifoldBoostBar.toFixed(2)} bar</span>
                    </div>

                    <input
                      type="range"
                      min="0.8"
                      max="2.5"
                      step="0.05"
                      value={manifoldBoostBar}
                      onChange={(e) => setManifoldBoostBar(parseFloat(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setManifoldBoostBar(1.0)} className="hover:text-ivory">NA (1.0 bar)</button>
                      <button onClick={() => setManifoldBoostBar(1.4)} className="hover:text-ivory">Mild Boost (1.4)</button>
                      <button onClick={() => setManifoldBoostBar(2.0)} className="text-emerald-400 font-bold underline">Race Boost (2.0)</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2D P-V Indicator Plot & Piston Kinematics Schematic */}
              <div className="bg-surface p-4 rounded border border-surface-border">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Crosshair size={12} className="text-amber-400" />
                    THERMODYNAMIC P-V DIAGRAM & PISTON RECIPROCATING KINEMATICS
                  </span>
                  <div className="flex items-center gap-3 text-[8px] text-ivory-dim">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
                      Intake (1 bar)
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                      Compression
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                      Combustion (Peak: 142 bar)
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                      Exhaust Scavenge
                    </span>
                  </div>
                </div>

                <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                  <svg viewBox="0 0 700 280" className="w-full max-w-[700px] h-auto select-none font-mono">
                    <defs>
                      <marker id="arrow-pv" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
                      </marker>
                    </defs>

                    {/* ================= LEFT HALF: P-V DIAGRAM ================= */}
                    <g transform="translate(40, 20)">
                      {/* Axes */}
                      {/* Y-axis: Pressure 0 - 160 bar */}
                      <line x1="40" y1="220" x2="40" y2="20" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrow-pv)" />
                      <text x="35" y="15" fill="#94a3b8" fontSize="8" textAnchor="end" fontWeight="bold">PRESSURE P (bar)</text>
                      <text x="32" y="222" fill="#64748b" fontSize="7" textAnchor="end">0</text>
                      <text x="32" y="172" fill="#64748b" fontSize="7" textAnchor="end">40</text>
                      <text x="32" y="122" fill="#64748b" fontSize="7" textAnchor="end">80</text>
                      <text x="32" y="72" fill="#64748b" fontSize="7" textAnchor="end">120</text>
                      <text x="32" y="32" fill="#64748b" fontSize="7" textAnchor="end">150</text>

                      {/* X-axis: Volume V 0 - 750 cm3 */}
                      <line x1="40" y1="220" x2="330" y2="220" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrow-pv)" />
                      <text x="330" y="235" fill="#94a3b8" fontSize="8" textAnchor="end" fontWeight="bold">CYLINDER VOLUME V (cm³)</text>

                      {/* TDC and BDC Volume lines */}
                      {/* Scale: V from 0 to 750 maps to x=40 to x=320 (width 280, 0.373 px/cm3) */}
                      {/* V_c = 54.1 cm3 -> x = 40 + 54.1 * 0.373 = 60.2 */}
                      {/* V_max = 720 cm3 -> x = 40 + 720 * 0.373 = 308.6 */}
                      <line x1="60" y1="30" x2="60" y2="220" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
                      <text x="60" y="232" fill="#f59e0b" fontSize="7" textAnchor="middle">TDC (Vc)</text>

                      <line x1="308" y1="30" x2="308" y2="220" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
                      <text x="308" y="232" fill="#38bdf8" fontSize="7" textAnchor="middle">BDC (Vc+Vd)</text>

                      {/* P-V Closed Loop Curves */}
                      {/* 1. Intake Stroke (bottom line: 1 bar) */}
                      <line x1="60" y1="218" x2="308" y2="218" stroke="#38bdf8" strokeWidth="2" />
                      {/* 2. Compression Stroke (curve from BDC 1 bar to TDC ~45 bar) */}
                      <path
                        d="M 308 218 C 220 215 110 195 60 165"
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="2.5"
                      />
                      {/* 3. Combustion Rise (from 45 bar at 340 deg up to 142 bar at peak ATDC) */}
                      <path
                        d="M 60 165 L 68 40"
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="3"
                      />
                      {/* 4. Power / Expansion Stroke (from 142 bar down to 5 bar at BDC) */}
                      <path
                        d="M 68 40 C 100 85 190 185 308 212"
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="2.5"
                      />
                      {/* 5. Exhaust Blowdown & Return */}
                      <line x1="308" y1="212" x2="308" y2="218" stroke="#34d399" strokeWidth="2" />

                      {/* Current Operating Point on P-V Curve */}
                      {(() => {
                        const px = 40 + Math.min(270, indicatorData.instantaneousVolumeCM3 * 0.373);
                        // Pressure 0-160 bar maps to 220 - (P / 160) * 190
                        const py = Math.max(25, 220 - (indicatorData.cylinderPressureBar / 160) * 190);

                        return (
                          <g>
                            <line x1="40" y1={py} x2={px} y2={py} stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                            <line x1={px} y1="220" x2={px} y2={py} stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                            <circle cx={px} cy={py} r="5" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />
                            <circle cx={px} cy={py} r="10" fill="none" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="2 2" />
                            <text x={px + 8} y={py - 6} fill="#ffffff" fontSize="8" fontWeight="bold">
                              {indicatorData.cylinderPressureBar} bar ({indicatorData.instantaneousVolumeCM3} cm³)
                            </text>
                          </g>
                        );
                      })()}
                    </g>

                    {/* ================= RIGHT HALF: PISTON & CRANK MECHANISM ================= */}
                    <g transform="translate(420, 20)">
                      <text x="130" y="15" fill="#94a3b8" fontSize="8" textAnchor="middle" fontWeight="bold">
                        CYLINDER BORE & CRANK KINEMATICS
                      </text>

                      {/* Cylinder Walls (Bore = 102mm -> width 80px) */}
                      <line x1="90" y1="30" x2="90" y2="150" stroke="#64748b" strokeWidth="3" />
                      <line x1="170" y1="30" x2="170" y2="150" stroke="#64748b" strokeWidth="3" />
                      {/* Cylinder Head */}
                      <line x1="85" y1="30" x2="175" y2="30" stroke="#94a3b8" strokeWidth="4" />
                      {/* Spark Plug */}
                      <rect x="127" y="22" width="6" height="12" fill="#f59e0b" />
                      {indicatorData.crankAngleDeg >= 335 && indicatorData.crankAngleDeg <= 375 && (
                        <circle cx="130" cy="36" r="4" fill="#fbbf24" className="animate-ping" />
                      )}

                      {/* Piston Head & Wrist Pin */}
                      {(() => {
                        // Stroke = 81.5mm maps to ~60px vertical travel
                        // pistonPositionMM from 0 to 81.5 maps to yOffset = 0 to 60
                        const yPiston = 45 + (indicatorData.pistonPositionMM / 81.5) * 60;
                        const wristX = 130;
                        const wristY = yPiston + 18;

                        // Crank Throw at bottom (center at 130, 185, radius 30px)
                        const crankCenterX = 130;
                        const crankCenterY = 185;
                        const crankRad = (indicatorData.crankAngleDeg * Math.PI) / 180;
                        // In standard engine coords, 0 deg TDC is UP (-y)
                        const crankPinX = crankCenterX + 28 * Math.sin(crankRad);
                        const crankPinY = crankCenterY - 28 * Math.cos(crankRad);

                        return (
                          <g>
                            {/* Piston Body */}
                            <rect x="94" y={yPiston} width="72" height="26" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
                            {/* Piston Rings */}
                            <line x1="94" y1={yPiston + 5} x2="166" y2={yPiston + 5} stroke="#38bdf8" strokeWidth="1" />
                            <line x1="94" y1={yPiston + 9} x2="166" y2={yPiston + 9} stroke="#38bdf8" strokeWidth="1" />
                            {/* Wrist Pin */}
                            <circle cx={wristX} cy={wristY} r="4" fill="#94a3b8" stroke="#000" strokeWidth="1" />

                            {/* Connecting Rod */}
                            <line x1={wristX} y1={wristY} x2={crankPinX} y2={crankPinY} stroke="#fbbf24" strokeWidth="3.5" strokeLinecap="round" />

                            {/* Crankshaft Center & Counterweight Circle */}
                            <circle cx={crankCenterX} cy={crankCenterY} r="32" fill="none" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" />
                            <circle cx={crankCenterX} cy={crankCenterY} r="6" fill="#64748b" stroke="#000" strokeWidth="1.5" />

                            {/* Crank Web & Pin */}
                            <line x1={crankCenterX} y1={crankCenterY} x2={crankPinX} y2={crankPinY} stroke="#f59e0b" strokeWidth="3" />
                            <circle cx={crankPinX} cy={crankPinY} r="4" fill="#f59e0b" stroke="#000" strokeWidth="1" />

                            {/* Piston Kinematic Telemetry overlay */}
                            <text x="180" y={yPiston + 14} fill="#38bdf8" fontSize="7.5" fontWeight="bold">
                              s(θ) = {indicatorData.pistonPositionMM} mm
                            </text>
                            <text x="180" y={yPiston + 26} fill="#fbbf24" fontSize="7.5">
                              v(θ) = {indicatorData.pistonVelocityMPS} m/s
                            </text>
                          </g>
                        );
                      })()}
                    </g>
                  </svg>
                </div>
              </div>

              {/* Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Cylinder Pressure & Work */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Cylinder Pressure</span>
                    <span className="text-rose-400 font-bold font-mono">
                      {indicatorData.cylinderPressureBar} bar
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Peak Combustion Pressure:</span>
                      <span className="font-mono text-rose-400 font-bold">142.0 bar (at ~12° ATDC)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Indicated MEP (IMEP):</span>
                      <span className="font-mono text-emerald-400 font-bold">{indicatorData.imepBar} bar</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Brake MEP (BMEP):</span>
                      <span className="font-mono text-amber-400 font-bold">{indicatorData.bmepBar} bar (η_m = 88%)</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      High-compression (13.3:1) naturally aspirated flat-6 extracts maximum thermodynamic expansion work per cycle across its 9,000 RPM operational ceiling.
                    </p>
                  </div>
                </div>

                {/* Piston Kinematic Dynamics */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Piston Kinematics</span>
                    <span className="text-cyan-400 font-bold font-mono">{indicatorData.pistonVelocityMPS} m/s</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Piston Stroke Position:</span>
                      <span className="font-mono text-ivory font-bold">{indicatorData.pistonPositionMM} mm / {indicatorData.strokeMM} mm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Mean Piston Speed (v_mps):</span>
                      <span className="font-mono text-cyan-400 font-bold">{indicatorData.meanPistonSpeedMPS} m/s</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Piston Acceleration a(θ):</span>
                      <span className="font-mono text-rose-400 font-bold">{indicatorData.pistonAccelMPS2} m/s²</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      At 9,000 RPM, mean piston speed reaches 24.45 m/s with peak inertial accelerations exceeding 25,000 m/s², requiring forged titanium connecting rods.
                    </p>
                  </div>
                </div>

                {/* Thermodynamic Phase & Geometry */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Cylinder Chamber</span>
                    <span className="text-emerald-400 font-bold font-mono">{indicatorData.instantaneousVolumeCM3} cm³</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Cylinder Displacement (Vd):</span>
                      <span className="font-mono text-ivory font-bold">{indicatorData.displacedVolumeCM3} cm³</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Clearance Volume (Vc):</span>
                      <span className="font-mono text-ivory font-bold">{indicatorData.clearanceVolumeCM3} cm³</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Bore × Stroke:</span>
                      <span className="font-mono text-ivory font-bold">{indicatorData.boreMM} × {indicatorData.strokeMM} mm</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Over-square bore/stroke geometry (1.25:1 ratio) reduces reciprocating piston travel, allowing ultra-high rotative engine speeds with reduced friction.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 2: DUAL-CLUTCH TRANSMISSION (DCT / PDK) GEAR RATIOS & CONCENTRIC SHAFTS */}
          {mode === 'transmission_gears' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      PDK DUAL-CLUTCH METROLOGY & GEARSHIFT STUDIO (ADS-2026 CH. 25/30)
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Concentric Dual Input Shafts, Wet Multi-Plate Clutches (K1/K2), Spark Retard Ignition Cut & Rev-Matching
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Shift Phase Badge */}
                    <div className="flex items-center gap-1.5 text-[8.5px]">
                      <span className="text-ivory-dim">Phase:</span>
                      <span className={`px-2 py-0.5 rounded font-bold font-mono border uppercase tracking-wider ${
                        dctDynamics.shiftPhase === 'STEADY_IN_GEAR'
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                          : dctDynamics.shiftPhase === 'TORQUE_RAMP'
                          ? 'bg-blue-500/20 text-blue-400 border-blue-500/40'
                          : dctDynamics.shiftPhase === 'CLUTCH_CROSSOVER'
                          ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 animate-pulse'
                          : dctDynamics.shiftPhase === 'INERTIA_PHASE'
                          ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
                          : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                      }`}>
                        {dctDynamics.shiftPhase.replace('_', ' ')}
                      </span>
                    </div>

                    {/* View Switcher */}
                    <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8px]">
                      <button
                        onClick={() => setTransmissionView('schematic')}
                        className={`px-2 py-0.5 rounded uppercase font-bold transition-all ${
                          transmissionView === 'schematic'
                            ? 'bg-titanium text-background shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        Schematic
                      </button>
                      <button
                        onClick={() => setTransmissionView('sawtooth')}
                        className={`px-2 py-0.5 rounded uppercase font-bold transition-all ${
                          transmissionView === 'sawtooth'
                            ? 'bg-titanium text-background shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        Sawtooth V-n
                      </button>
                    </div>
                  </div>
                </div>

                {/* Paddle Shifters & Micro-Step Handover Controls */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-[8.5px]">
                  {/* Paddle Shifters & Active Gear Display (5 cols) */}
                  <div className="lg:col-span-5 bg-surface-elevated p-2.5 rounded border border-surface-border/60 flex flex-col justify-between space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-titanium uppercase font-bold tracking-wider">Steering Paddle Shifters</span>
                      <span className="text-[7.5px] text-ivory-dim">80ms Motorsport PDK Handover</span>
                    </div>

                    {/* Interactive Paddles & Big Gear Display */}
                    <div className="flex items-center justify-between gap-2 py-1">
                      {/* Downshift Paddle L */}
                      <button
                        onClick={handlePaddleDownshift}
                        disabled={selectedGear <= 1 || isShiftAnimating}
                        className={`flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded border uppercase font-bold text-[8.5px] transition-all ${
                          selectedGear <= 1 || isShiftAnimating
                            ? 'opacity-40 border-surface-border text-ivory-dim cursor-not-allowed'
                            : 'border-cyan-500/50 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 active:scale-95 shadow-sm'
                        }`}
                        title="Downshift with Electronic Throttle Blip Rev-Match"
                      >
                        <ChevronLeft size={13} />
                        Paddle L [-]
                      </button>

                      {/* Current Gear Cluster */}
                      <div className="px-3 py-1 bg-surface border border-surface-border rounded text-center min-w-[90px]">
                        <span className="text-[7px] text-ivory-dim uppercase tracking-wider block">ENGAGED</span>
                        <div className="flex items-baseline justify-center gap-1">
                          <span className="text-lg font-bold font-mono text-titanium">
                            G{selectedGear}
                          </span>
                          {dctDynamics.isShiftActive && (
                            <span className="text-[10px] text-amber-400 font-bold font-mono animate-pulse">
                              → G{dctDynamics.targetGear}
                            </span>
                          )}
                        </div>
                        <span className="text-[7px] font-mono text-cyan-400 block">
                          i = {dctDynamics.currentGearRatio.toFixed(2)}
                        </span>
                      </div>

                      {/* Upshift Paddle R */}
                      <button
                        onClick={handlePaddleUpshift}
                        disabled={selectedGear >= 7 || isShiftAnimating}
                        className={`flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded border uppercase font-bold text-[8.5px] transition-all ${
                          selectedGear >= 7 || isShiftAnimating
                            ? 'opacity-40 border-surface-border text-ivory-dim cursor-not-allowed'
                            : 'border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 active:scale-95 shadow-sm'
                        }`}
                        title="Upshift with Ignition Cut Spark Retard"
                      >
                        Paddle R [+]
                        <ChevronRight size={13} />
                      </button>
                    </div>

                    {/* Quick Gear Selector Buttons */}
                    <div className="grid grid-cols-7 gap-1 text-[7.5px]">
                      {[1, 2, 3, 4, 5, 6, 7].map((g) => {
                        const isCur = selectedGear === g;
                        const isPre = dctDynamics.preselectedGear === g && !isCur;
                        const isOdd = g % 2 !== 0;

                        return (
                          <button
                            key={g}
                            onClick={() => handleManualGearSelect(g)}
                            disabled={isShiftAnimating}
                            className={`p-1 rounded border text-center font-bold tracking-wider transition-all relative ${
                              isCur
                                ? 'bg-surface border-titanium text-titanium shadow-sm'
                                : isPre
                                ? 'border-dashed border-amber-400 text-amber-300 bg-amber-500/10'
                                : isOdd
                                ? 'border-surface-border text-cyan-400/80 hover:border-cyan-500/50'
                                : 'border-surface-border text-amber-400/80 hover:border-amber-500/50'
                            }`}
                          >
                            {g}st
                            {isPre && (
                              <span className="absolute -top-1.5 -right-1 px-0.5 bg-amber-500 text-background text-[5.5px] rounded font-mono font-bold">
                                PRE
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Shift Handover Micro-Step Inspector (7 cols) */}
                  <div className="lg:col-span-7 bg-surface-elevated p-2.5 rounded border border-surface-border/60 flex flex-col justify-between space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Sliders size={12} className="text-amber-400" />
                        <span className="text-titanium uppercase font-bold tracking-wider">
                          Handover Micro-Step Inspector
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[7.5px]">
                        <span className="text-ivory-dim">
                          Progress: <strong className="text-amber-400 font-mono">{Math.round(dctDynamics.shiftProgress * 100)}%</strong> ({dctDynamics.elapsedTimeMs} ms / 80 ms)
                        </span>
                      </div>
                    </div>

                    {/* Progress Scrubbing Slider */}
                    <div className="space-y-1">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={Math.round(dctDynamics.shiftProgress * 100)}
                        onChange={(e) => {
                          setIsShiftAnimating(false);
                          const val = parseInt(e.target.value) / 100;
                          setShiftProgress(val);
                        }}
                        className="w-full accent-amber-400 cursor-pointer h-1.5 bg-surface-border rounded-lg"
                      />

                      {/* Shift Phase Markers */}
                      <div className="grid grid-cols-4 text-[7px] text-center font-mono border-t border-surface-border/40 pt-1">
                        <div className={`border-r border-surface-border/40 ${dctDynamics.shiftPhase === 'TORQUE_RAMP' ? 'text-blue-400 font-bold' : 'text-ivory-dim'}`}>
                          0-16ms: Ramp
                        </div>
                        <div className={`border-r border-surface-border/40 ${dctDynamics.shiftPhase === 'CLUTCH_CROSSOVER' ? 'text-amber-400 font-bold' : 'text-ivory-dim'}`}>
                          16-44ms: Crossover
                        </div>
                        <div className={`border-r border-surface-border/40 ${dctDynamics.shiftPhase === 'INERTIA_PHASE' ? 'text-rose-400 font-bold' : 'text-ivory-dim'}`}>
                          44-72ms: Inertia (Cut)
                        </div>
                        <div className={dctDynamics.shiftPhase === 'LOCKED' ? 'text-emerald-400 font-bold' : 'text-ivory-dim'}>
                          72-80ms: Lock
                        </div>
                      </div>
                    </div>

                    {/* Animation Controls Row */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-surface-border/40 text-[7.5px]">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            if (isShiftAnimating) {
                              setIsShiftAnimating(false);
                            } else {
                              setShiftProgress(0.0);
                              setIsShiftAnimating(true);
                            }
                          }}
                          className="flex items-center gap-1 px-2 py-1 bg-surface border border-surface-border hover:border-titanium rounded font-bold uppercase transition-all"
                        >
                          <Play size={10} className="text-amber-400" />
                          {isShiftAnimating ? 'Pause' : 'Play Handover'}
                        </button>

                        <button
                          onClick={() => {
                            setIsShiftAnimating(false);
                            setShiftProgress(null);
                          }}
                          className="flex items-center gap-1 px-2 py-1 bg-surface border border-surface-border hover:border-titanium rounded uppercase transition-all text-ivory-dim hover:text-ivory"
                        >
                          <RotateCcw size={10} />
                          Reset In-Gear
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <span className="text-ivory-dim">Speed:</span>
                        <button
                          onClick={() => setAnimationSpeed('slow')}
                          className={`px-1.5 py-0.5 rounded border uppercase font-mono ${
                            animationSpeed === 'slow'
                              ? 'border-titanium text-titanium font-bold bg-surface'
                              : 'border-surface-border text-ivory-dim'
                          }`}
                        >
                          Slow-Mo (1.4s)
                        </button>
                        <button
                          onClick={() => setAnimationSpeed('realtime')}
                          className={`px-1.5 py-0.5 rounded border uppercase font-mono ${
                            animationSpeed === 'realtime'
                              ? 'border-amber-400 text-amber-400 font-bold bg-surface'
                              : 'border-surface-border text-ivory-dim'
                          }`}
                        >
                          80ms Realtime
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* VIEW 1: 2D SVG CONCENTRIC DUAL INPUT SHAFT & CLUTCH SCHEMATIC */}
              {transmissionView === 'schematic' && (
                <div className="bg-surface p-4 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Disc size={13} className="text-cyan-400" />
                      PDK CONCENTRIC DUAL INPUT SHAFTS & ELECTRO-HYDRAULIC CLUTCHES (ADS-2026 CAD SCHEMATIC)
                    </span>
                    <div className="flex items-center gap-3 text-[8px]">
                      <span className="text-cyan-400">Shaft 1 (Odd: 1,3,5,7): {dctDynamics.shaft1TorqueNm} Nm</span>
                      <span className="text-amber-400">Shaft 2 (Even: 2,4,6): {dctDynamics.shaft2TorqueNm} Nm</span>
                    </div>
                  </div>

                  <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                    <svg viewBox="0 0 680 270" className="w-full max-w-[680px] h-auto select-none font-mono">
                      <defs>
                        <linearGradient id="pdk-flywheel" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#334155" />
                          <stop offset="100%" stopColor="#475569" />
                        </linearGradient>
                        <linearGradient id="pdk-k1-pressure" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#0891b2" />
                          <stop offset="100%" stopColor="#38bdf8" />
                        </linearGradient>
                        <linearGradient id="pdk-k2-pressure" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#d97706" />
                          <stop offset="100%" stopColor="#fbbf24" />
                        </linearGradient>
                        <marker id="arrow-torque" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
                          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#38bdf8" />
                        </marker>
                      </defs>

                      {/* ================= TOP ECU STATUS BANNER ================= */}
                      <g transform="translate(20, 8)">
                        {dctDynamics.isIgnitionCutActive ? (
                          <g>
                            <rect x="0" y="0" width="640" height="22" rx="3" fill="#450a0a" stroke="#f43f5e" strokeWidth="1.5" />
                            <text x="320" y="14" fill="#fecdd3" fontSize="8" fontWeight="bold" textAnchor="middle">
                              🔥 ECU IGNITION CUT & SPARK RETARD: -25.0° (OVERRUN ACOUSTIC CRACKLE) — ENGINE SPEED: {dctDynamics.instantaneousEngineRPM} RPM
                            </text>
                          </g>
                        ) : dctDynamics.isRevMatching ? (
                          <g>
                            <rect x="0" y="0" width="640" height="22" rx="3" fill="#082f49" stroke="#06b6d4" strokeWidth="1.5" />
                            <text x="320" y="14" fill="#cffafe" fontSize="8" fontWeight="bold" textAnchor="middle">
                              ⚡ ECU THROTTLE BLIP REV-MATCH: +35.0% TPS — ENGINE SPEED: {dctDynamics.instantaneousEngineRPM} RPM
                            </text>
                          </g>
                        ) : (
                          <g>
                            <rect x="0" y="0" width="640" height="22" rx="3" fill="#064e3b" stroke="#10b981" strokeWidth="1" opacity="0.9" />
                            <text x="320" y="14" fill="#a7f3d0" fontSize="8" fontWeight="bold" textAnchor="middle">
                              ✓ ECU CLOSED-LOOP ADVANCE: 0.0° RETARD — FULL TORQUE LOCKUP ({dctDynamics.instantaneousEngineRPM} RPM)
                            </text>
                          </g>
                        )}
                      </g>

                      {/* ================= ENGINE FLYWHEEL HUB (LEFT) ================= */}
                      <g transform="translate(20, 42)">
                        {/* Dual-Mass Flywheel Housing */}
                        <rect x="0" y="30" width="35" height="130" rx="3" fill="url(#pdk-flywheel)" stroke="#64748b" strokeWidth="1.5" />
                        <line x1="17" y1="30" x2="17" y2="160" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />
                        <text x="17" y="98" fill="#cbd5e1" fontSize="7" fontWeight="bold" textAnchor="middle" transform="rotate(-90 17 98)">
                          FLYWHEEL {effectiveRPM} RPM
                        </text>
                      </g>

                      {/* ================= DUAL WET CLUTCH PACKS (K1 & K2) ================= */}
                      <g transform="translate(62, 42)">
                        {/* CLUTCH 1 (K1, ODD GEARS, UPPER) */}
                        <g>
                          {/* Clutch Pack Housing */}
                          <rect x="0" y="25" width="48" height="48" rx="2" fill="#0f172a" stroke={dctDynamics.k1PressureBar > 3.5 ? '#38bdf8' : '#475569'} strokeWidth="1.5" />
                          {/* Friction Discs */}
                          <line x1="10" y1="30" x2="10" y2="68" stroke="#38bdf8" strokeWidth="2.5" />
                          <line x1="18" y1="30" x2="18" y2="68" stroke="#94a3b8" strokeWidth="2.5" />
                          <line x1="26" y1="30" x2="26" y2="68" stroke="#38bdf8" strokeWidth="2.5" />
                          <line x1="34" y1="30" x2="34" y2="68" stroke="#94a3b8" strokeWidth="2.5" />
                          <line x1="42" y1="30" x2="42" y2="68" stroke="#38bdf8" strokeWidth="2.5" />

                          {/* Pressure gauge fill bar */}
                          <rect x="52" y="30" width="4" height="38" fill="#1e293b" rx="1" />
                          <rect
                            x="52"
                            y={68 - (dctDynamics.k1PressureBar / MAX_CLUTCH_PRESSURE_BAR) * 38}
                            width="4"
                            height={(dctDynamics.k1PressureBar / MAX_CLUTCH_PRESSURE_BAR) * 38}
                            fill="url(#pdk-k1-pressure)"
                            rx="1"
                          />

                          <text x="60" y="42" fill="#38bdf8" fontSize="7" fontWeight="bold">
                            K1: {dctDynamics.k1PressureBar} bar
                          </text>
                          <text x="60" y="52" fill="#94a3b8" fontSize="6.5">
                            {dctDynamics.k1ClampedPct}% Clamped
                          </text>
                          <text x="60" y="62" fill="#64748b" fontSize="6">
                            Δω {dctDynamics.k1SlipRadS} rad/s
                          </text>
                        </g>

                        {/* CLUTCH 2 (K2, EVEN GEARS, LOWER) */}
                        <g>
                          {/* Clutch Pack Housing */}
                          <rect x="0" y="115" width="48" height="48" rx="2" fill="#0f172a" stroke={dctDynamics.k2PressureBar > 3.5 ? '#f59e0b' : '#475569'} strokeWidth="1.5" />
                          {/* Friction Discs */}
                          <line x1="10" y1="120" x2="10" y2="158" stroke="#f59e0b" strokeWidth="2.5" />
                          <line x1="18" y1="120" x2="18" y2="158" stroke="#94a3b8" strokeWidth="2.5" />
                          <line x1="26" y1="120" x2="26" y2="158" stroke="#f59e0b" strokeWidth="2.5" />
                          <line x1="34" y1="120" x2="34" y2="158" stroke="#94a3b8" strokeWidth="2.5" />
                          <line x1="42" y1="120" x2="42" y2="158" stroke="#f59e0b" strokeWidth="2.5" />

                          {/* Pressure gauge fill bar */}
                          <rect x="52" y="120" width="4" height="38" fill="#1e293b" rx="1" />
                          <rect
                            x="52"
                            y={158 - (dctDynamics.k2PressureBar / MAX_CLUTCH_PRESSURE_BAR) * 38}
                            width="4"
                            height={(dctDynamics.k2PressureBar / MAX_CLUTCH_PRESSURE_BAR) * 38}
                            fill="url(#pdk-k2-pressure)"
                            rx="1"
                          />

                          <text x="60" y="132" fill="#f59e0b" fontSize="7" fontWeight="bold">
                            K2: {dctDynamics.k2PressureBar} bar
                          </text>
                          <text x="60" y="142" fill="#94a3b8" fontSize="6.5">
                            {dctDynamics.k2ClampedPct}% Clamped
                          </text>
                          <text x="60" y="152" fill="#64748b" fontSize="6">
                            Δω {dctDynamics.k2SlipRadS} rad/s
                          </text>
                        </g>
                      </g>

                      {/* ================= CONCENTRIC DUAL INPUT SHAFTS ================= */}
                      <g transform="translate(180, 42)">
                        {/* SHAFT 2: OUTER HOLLOW SLEEVE (AMBER, EVEN GEARS) */}
                        {/* Extends from x=0 to x=155, height 26px (y=82 to y=108) */}
                        <rect
                          x="0"
                          y="82"
                          width="155"
                          height="26"
                          fill="#451a03"
                          stroke={dctDynamics.shaft2TorqueNm > 0 ? '#f59e0b' : '#78350f'}
                          strokeWidth={dctDynamics.shaft2TorqueNm > 0 ? 2 : 1.2}
                          strokeDasharray="4 2"
                        />
                        <text x="75" y="78" fill="#f59e0b" fontSize="6.5" fontWeight="bold" textAnchor="middle">
                          OUTER HOLLOW SHAFT 2 (EVEN: 2, 4, 6)
                        </text>

                        {/* Even Pinion Gears mounted on Shaft 2 */}
                        {/* Gear 2 Pinion (x=45) */}
                        <g transform="translate(45, 95)">
                          <rect x="-8" y="-36" width="16" height="72" rx="2" fill="#1e293b" stroke={selectedGear === 2 ? '#38bdf8' : dctDynamics.preselectedGear === 2 ? '#f59e0b' : '#64748b'} strokeWidth={selectedGear === 2 || dctDynamics.preselectedGear === 2 ? 2.5 : 1} />
                          <text x="0" y="-40" fill={selectedGear === 2 ? '#38bdf8' : dctDynamics.preselectedGear === 2 ? '#f59e0b' : '#94a3b8'} fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            2nd (2.29)
                          </text>
                        </g>

                        {/* Gear 4 Pinion (x=105) */}
                        <g transform="translate(105, 95)">
                          <rect x="-8" y="-28" width="16" height="56" rx="2" fill="#1e293b" stroke={selectedGear === 4 ? '#38bdf8' : dctDynamics.preselectedGear === 4 ? '#f59e0b' : '#64748b'} strokeWidth={selectedGear === 4 || dctDynamics.preselectedGear === 4 ? 2.5 : 1} />
                          <text x="0" y="-32" fill={selectedGear === 4 ? '#38bdf8' : dctDynamics.preselectedGear === 4 ? '#f59e0b' : '#94a3b8'} fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            4th (1.18)
                          </text>
                        </g>

                        {/* Gear 6 Pinion (x=145) */}
                        <g transform="translate(145, 95)">
                          <rect x="-7" y="-22" width="14" height="44" rx="2" fill="#1e293b" stroke={selectedGear === 6 ? '#38bdf8' : dctDynamics.preselectedGear === 6 ? '#f59e0b' : '#64748b'} strokeWidth={selectedGear === 6 || dctDynamics.preselectedGear === 6 ? 2.5 : 1} />
                          <text x="0" y="-26" fill={selectedGear === 6 ? '#38bdf8' : dctDynamics.preselectedGear === 6 ? '#f59e0b' : '#94a3b8'} fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            6th (0.79)
                          </text>
                        </g>

                        {/* SHAFT 1: INNER SOLID SHAFT (CYAN, ODD GEARS) */}
                        {/* Runs through center of Shaft 2 and extends out from x=0 to x=340, height 12px (y=89 to y=101) */}
                        <rect
                          x="0"
                          y="89"
                          width="340"
                          height="12"
                          fill="#083344"
                          stroke={dctDynamics.shaft1TorqueNm > 0 ? '#38bdf8' : '#0e7490'}
                          strokeWidth={dctDynamics.shaft1TorqueNm > 0 ? 2 : 1.2}
                        />
                        <text x="250" y="78" fill="#38bdf8" fontSize="6.5" fontWeight="bold" textAnchor="middle">
                          INNER SOLID SHAFT 1 (ODD: 1, 3, 5, 7)
                        </text>

                        {/* Odd Pinion Gears mounted on Shaft 1 */}
                        {/* Gear 1 Pinion (x=205) */}
                        <g transform="translate(205, 95)">
                          <rect x="-8" y="-42" width="16" height="84" rx="2" fill="#1e293b" stroke={selectedGear === 1 ? '#38bdf8' : dctDynamics.preselectedGear === 1 ? '#f59e0b' : '#64748b'} strokeWidth={selectedGear === 1 || dctDynamics.preselectedGear === 1 ? 2.5 : 1} />
                          <text x="0" y="-46" fill={selectedGear === 1 ? '#38bdf8' : dctDynamics.preselectedGear === 1 ? '#f59e0b' : '#94a3b8'} fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            1st (3.91)
                          </text>
                        </g>

                        {/* Gear 3 Pinion (x=250) */}
                        <g transform="translate(250, 95)">
                          <rect x="-8" y="-32" width="16" height="64" rx="2" fill="#1e293b" stroke={selectedGear === 3 ? '#38bdf8' : dctDynamics.preselectedGear === 3 ? '#f59e0b' : '#64748b'} strokeWidth={selectedGear === 3 || dctDynamics.preselectedGear === 3 ? 2.5 : 1} />
                          <text x="0" y="-36" fill={selectedGear === 3 ? '#38bdf8' : dctDynamics.preselectedGear === 3 ? '#f59e0b' : '#94a3b8'} fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            3rd (1.58)
                          </text>
                        </g>

                        {/* Gear 5 Pinion (x=290) */}
                        <g transform="translate(290, 95)">
                          <rect x="-7" y="-24" width="14" height="48" rx="2" fill="#1e293b" stroke={selectedGear === 5 ? '#38bdf8' : dctDynamics.preselectedGear === 5 ? '#f59e0b' : '#64748b'} strokeWidth={selectedGear === 5 || dctDynamics.preselectedGear === 5 ? 2.5 : 1} />
                          <text x="0" y="-28" fill={selectedGear === 5 ? '#38bdf8' : dctDynamics.preselectedGear === 5 ? '#f59e0b' : '#94a3b8'} fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            5th (0.94)
                          </text>
                        </g>

                        {/* Gear 7 Pinion (x=330) */}
                        <g transform="translate(330, 95)">
                          <rect x="-7" y="-18" width="14" height="36" rx="2" fill="#1e293b" stroke={selectedGear === 7 ? '#38bdf8' : dctDynamics.preselectedGear === 7 ? '#f59e0b' : '#64748b'} strokeWidth={selectedGear === 7 || dctDynamics.preselectedGear === 7 ? 2.5 : 1} />
                          <text x="0" y="-22" fill={selectedGear === 7 ? '#38bdf8' : dctDynamics.preselectedGear === 7 ? '#f59e0b' : '#94a3b8'} fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            7th (0.62)
                          </text>
                        </g>

                        {/* ================= COUNTERSHAFT & SHIFT FORKS (BOTTOM) ================= */}
                        {/* Countershaft axis at y=175 */}
                        <line x1="20" y1="175" x2="380" y2="175" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
                        <text x="200" y="196" fill="#94a3b8" fontSize="6.5" textAnchor="middle" fontWeight="bold">
                          OUTPUT COUNTERSHAFT (DRIVES 4.19:1 FINAL DRIVE DIFFERENTIAL)
                        </text>

                        {/* SHIFT FORK 3 (Gears 2 & 4, Shaft 2) */}
                        <g transform="translate(75, 175)">
                          {/* Sliding Synchronizer Dog Sleeve */}
                          {(() => {
                            const isEngaged2 = selectedGear === 2;
                            const isEngaged4 = selectedGear === 4;
                            const isPre2 = dctDynamics.preselectedGear === 2;
                            const isPre4 = dctDynamics.preselectedGear === 4;
                            const sleeveX = isEngaged2 || isPre2 ? -18 : isEngaged4 || isPre4 ? 18 : 0;
                            const isHighlighted = isEngaged2 || isEngaged4 || isPre2 || isPre4;

                            return (
                              <g>
                                <rect x={sleeveX - 8} y="-12" width="16" height="24" rx="2" fill="#0f172a" stroke={isHighlighted ? '#f59e0b' : '#64748b'} strokeWidth="1.5" />
                                <text x="0" y="18" fill={isHighlighted ? '#f59e0b' : '#64748b'} fontSize="5.5" textAnchor="middle">
                                  Fork 3 (2/4)
                                </text>
                              </g>
                            );
                          })()}
                        </g>

                        {/* SHIFT FORK 1 (Gears 1 & 3, Shaft 1) */}
                        <g transform="translate(228, 175)">
                          {(() => {
                            const isEngaged1 = selectedGear === 1;
                            const isEngaged3 = selectedGear === 3;
                            const isPre1 = dctDynamics.preselectedGear === 1;
                            const isPre3 = dctDynamics.preselectedGear === 3;
                            const sleeveX = isEngaged1 || isPre1 ? -16 : isEngaged3 || isPre3 ? 16 : 0;
                            const isHighlighted = isEngaged1 || isEngaged3 || isPre1 || isPre3;

                            return (
                              <g>
                                <rect x={sleeveX - 8} y="-12" width="16" height="24" rx="2" fill="#0f172a" stroke={isHighlighted ? '#38bdf8' : '#64748b'} strokeWidth="1.5" />
                                <text x="0" y="18" fill={isHighlighted ? '#38bdf8' : '#64748b'} fontSize="5.5" textAnchor="middle">
                                  Fork 1 (1/3)
                                </text>
                              </g>
                            );
                          })()}
                        </g>

                        {/* SHIFT FORK 2 (Gears 5 & 7, Shaft 1) */}
                        <g transform="translate(310, 175)">
                          {(() => {
                            const isEngaged5 = selectedGear === 5;
                            const isEngaged7 = selectedGear === 7;
                            const isPre5 = dctDynamics.preselectedGear === 5;
                            const isPre7 = dctDynamics.preselectedGear === 7;
                            const sleeveX = isEngaged5 || isPre5 ? -14 : isEngaged7 || isPre7 ? 14 : 0;
                            const isHighlighted = isEngaged5 || isEngaged7 || isPre5 || isPre7;

                            return (
                              <g>
                                <rect x={sleeveX - 8} y="-12" width="16" height="24" rx="2" fill="#0f172a" stroke={isHighlighted ? '#38bdf8' : '#64748b'} strokeWidth="1.5" />
                                <text x="0" y="18" fill={isHighlighted ? '#38bdf8' : '#64748b'} fontSize="5.5" textAnchor="middle">
                                  Fork 2 (5/7)
                                </text>
                              </g>
                            );
                          })()}
                        </g>

                        {/* Final Drive Bevel Pinion & Ring Gear */}
                        <g transform="translate(410, 175)">
                          <polygon points="0,-16 16,-8 16,8 0,16" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
                          <circle cx="36" cy="0" r="28" fill="none" stroke="#64748b" strokeWidth="3" strokeDasharray="3 3" />
                          <text x="36" y="-32" fill="#94a3b8" fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            DIFF 4.19:1
                          </text>
                        </g>
                      </g>

                      {/* ================= LIVE TORQUE CONTINUITY SUMMARY CALLOUT ================= */}
                      <g transform="translate(20, 246)">
                        <rect x="0" y="0" width="640" height="20" rx="3" fill="#0f172a" stroke="#334155" />
                        <text x="12" y="13" fill="#cbd5e1" fontSize="7" fontWeight="bold">
                          TORQUE OVERLAP CONTINUITY:
                        </text>
                        <text x="175" y="13" fill="#10b981" fontSize="7.5" fontWeight="bold">
                          {dctDynamics.totalTransmittedTorqueNm} Nm ({dctDynamics.torqueContinuityPct}% TRACTIVE CONTINUITY — ZERO TORQUE DROP)
                        </text>
                        <text x="520" y="13" fill="#94a3b8" fontSize="7">
                          PRE-SELECTED: <strong className="text-amber-400 font-mono">GEAR {dctDynamics.preselectedGear}</strong>
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* VIEW 2: 2D SAWTOOTH TRACTION VELOCITY CHART (SPEED VS RPM) */}
              {transmissionView === 'sawtooth' && (
                <div className="bg-surface p-4 rounded border border-surface-border">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Layers size={12} className="text-cyan-400" />
                      PDK GEAR RATIO SAWTOOTH TRACTION VELOCITY CHART (SPEED VS RPM)
                    </span>
                    <div className="flex items-center gap-3 text-[8px] text-ivory-dim">
                      <span className="text-cyan-400">Current Speed: {dctDynamics.vehicleSpeedKMH} km/h</span>
                      <span className="text-amber-400">Vmax: 296 km/h</span>
                    </div>
                  </div>

                  <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                    <svg viewBox="0 0 650 240" className="w-full max-w-[650px] h-auto select-none font-mono">
                      {/* Grid Lines */}
                      <line x1="50" y1="200" x2="610" y2="200" stroke="#64748b" strokeWidth="1.5" />
                      <line x1="50" y1="200" x2="50" y2="30" stroke="#64748b" strokeWidth="1.5" />

                      <text x="45" y="25" fill="#94a3b8" fontSize="8" textAnchor="end" fontWeight="bold">ENGINE RPM</text>
                      <text x="610" y="215" fill="#94a3b8" fontSize="8" textAnchor="end" fontWeight="bold">SPEED (km/h)</text>

                      {/* RPM Tick Marks */}
                      <text x="42" y="202" fill="#64748b" fontSize="7" textAnchor="end">0</text>
                      <text x="42" y="144" fill="#64748b" fontSize="7" textAnchor="end">3000</text>
                      <text x="42" y="87" fill="#64748b" fontSize="7" textAnchor="end">6000</text>
                      <text x="42" y="32" fill="#f43f5e" fontSize="7" textAnchor="end" fontWeight="bold">9000</text>

                      <line x1="50" y1="30" x2="610" y2="30" stroke="#f43f5e" strokeWidth="1" strokeDasharray="3 3" opacity="0.4" />

                      {/* Sawtooth Lines for each gear */}
                      {gearRatios.map((ratio, idx) => {
                        const gearNum = idx + 1;
                        const vTopKMH = transmissionData.redlineSpeedsKMH[idx];
                        const xTop = 50 + vTopKMH * 1.75;
                        const xBase = 50;
                        const isCurrent = gearNum === selectedGear;

                        return (
                          <g key={gearNum}>
                            <line
                              x1={xBase}
                              y1="200"
                              x2={xTop}
                              y2="30"
                              stroke={isCurrent ? '#38bdf8' : (gearNum % 2 !== 0 ? '#64748b' : '#475569')}
                              strokeWidth={isCurrent ? 3 : 1.5}
                            />
                            <text x={xTop} y="22" fill={isCurrent ? '#38bdf8' : '#94a3b8'} fontSize="7.5" fontWeight={isCurrent ? 'bold' : 'normal'} textAnchor="middle">
                              {gearNum}st ({vTopKMH})
                            </text>
                          </g>
                        );
                      })}

                      {/* Current Operating Point Indicator */}
                      {(() => {
                        const curX = 50 + dctDynamics.vehicleSpeedKMH * 1.75;
                        const curY = 200 - (dctDynamics.instantaneousEngineRPM / 9000) * 170;

                        return (
                          <g>
                            <line x1="50" y1={curY} x2={curX} y2={curY} stroke="#38bdf8" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                            <line x1={curX} y1="200" x2={curX} y2={curY} stroke="#38bdf8" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                            <circle cx={curX} cy={curY} r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
                            <text x={curX + 8} y={curY - 4} fill="#38bdf8" fontSize="8" fontWeight="bold">
                              {dctDynamics.vehicleSpeedKMH} km/h @ {dctDynamics.instantaneousEngineRPM} RPM
                            </text>
                          </g>
                        );
                      })()}
                    </svg>
                  </div>
                </div>
              )}

              {/* Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Card 1: Clutch Hydraulic Line Pressure */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Clutch Pressures (K1 / K2)</span>
                    <span className="text-cyan-400 font-bold font-mono">
                      {dctDynamics.k1PressureBar} / {dctDynamics.k2PressureBar} bar
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Clutch 1 (K1, Odd):</span>
                      <span className="font-mono text-cyan-400 font-bold">{dctDynamics.k1PressureBar} bar ({dctDynamics.k1ClampedPct}%)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Clutch 2 (K2, Even):</span>
                      <span className="font-mono text-amber-400 font-bold">{dctDynamics.k2PressureBar} bar ({dctDynamics.k2ClampedPct}%)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Touch Point (Kiss Point):</span>
                      <span className="font-mono text-ivory font-bold">3.50 bar</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Electro-hydraulic proportional valves cross-fade hydraulic clamping line pressures across input shafts with zero pressure cavitation.
                    </p>
                  </div>
                </div>

                {/* Card 2: Torque Continuity & Handover */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Torque Continuity</span>
                    <span className="text-emerald-400 font-bold font-mono">
                      {dctDynamics.torqueContinuityPct}% Continuity
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Total Transmitted Torque:</span>
                      <span className="font-mono text-emerald-400 font-bold">{dctDynamics.totalTransmittedTorqueNm} Nm / {dctDynamics.engineTorqueNm} Nm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Shaft 1 (Odd) Torque:</span>
                      <span className="font-mono text-cyan-400 font-bold">{dctDynamics.shaft1TorqueNm} Nm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Shaft 2 (Even) Torque:</span>
                      <span className="font-mono text-amber-400 font-bold">{dctDynamics.shaft2TorqueNm} Nm</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Dual-clutch torque overlap ensures zero tractive drop, eliminating vehicle pitch oscillation and maximizing acceleration under full throttle.
                    </p>
                  </div>
                </div>

                {/* Card 3: ECU Spark Timing & Pre-Selection */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">ECU Timing & Synchro</span>
                    <span className={`font-bold font-mono ${dctDynamics.isIgnitionCutActive ? 'text-rose-400' : dctDynamics.isRevMatching ? 'text-cyan-400' : 'text-emerald-400'}`}>
                      {dctDynamics.isIgnitionCutActive ? 'Spark Retard -25°' : dctDynamics.isRevMatching ? '+35% Blip' : 'Optimal Advance'}
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Pre-Selected Gear:</span>
                      <span className="font-mono text-amber-400 font-bold">Gear {dctDynamics.preselectedGear} (Shift Fork Engaged)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Shift Duration:</span>
                      <span className="font-mono text-ivory font-bold">{dctDynamics.shiftDurationMs} ms (PDK Motorsport)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Acoustic Event:</span>
                      <span className="font-mono text-ivory font-bold">{dctDynamics.acousticEvent.replace('_', ' ')}</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      During upshifts, momentary spark retard cuts engine inertia speed to match the higher gear, generating the distinctive motorsport exhaust crackle.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 3: ELECTRONIC LIMITED-SLIP DIFFERENTIAL (E-LSD / PTV+) & TORQUE VECTORING */}
          {mode === 'differential_lsd' && (
            <div className="space-y-4">
              {/* Studio Header & Operating Scenario Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      ELECTRONIC LIMITED-SLIP DIFFERENTIAL (E-LSD / PTV+) & TORQUE VECTORING STUDIO (ADS-2026 CH. 30/32/34)
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Bevel Planetary Carrier, Hydraulic Multi-Plate Clutch Pack (0-2000 Nm), Active Yaw Moment (Mz) & Asymmetric Traction
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Scenario Badge */}
                    <div className="flex items-center gap-1.5 text-[8.5px]">
                      <span className="text-ivory-dim">Operating Regime:</span>
                      <span className={`px-2 py-0.5 rounded font-bold font-mono border uppercase tracking-wider ${
                        elsdData.scenario === 'CORNER_ENTRY_BRAKING'
                          ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                          : elsdData.scenario === 'APEX_TURN_IN'
                          ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                          : elsdData.scenario === 'POWER_EXIT'
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                          : elsdData.scenario === 'SPLIT_MU_LAUNCH'
                          ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                          : 'bg-titanium/20 text-titanium border-surface-border'
                      }`}>
                        {elsdData.scenario.replace(/_/g, ' ')}
                      </span>
                    </div>

                    {/* View Switcher */}
                    <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8px]">
                      <button
                        onClick={() => setDiffView('cad_differential')}
                        className={`px-2 py-0.5 rounded uppercase font-bold transition-all ${
                          diffView === 'cad_differential'
                            ? 'bg-titanium text-background shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        CAD Planetary
                      </button>
                      <button
                        onClick={() => setDiffView('yaw_vectoring')}
                        className={`px-2 py-0.5 rounded uppercase font-bold transition-all ${
                          diffView === 'yaw_vectoring'
                            ? 'bg-titanium text-background shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        Yaw Vectoring Mz
                      </button>
                    </div>
                  </div>
                </div>

                {/* Scenario & Steering Controls */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-[8.5px]">
                  {/* Scenario Presets (6 cols) */}
                  <div className="lg:col-span-6 bg-surface-elevated p-2.5 rounded border border-surface-border/60 space-y-2">
                    <span className="text-titanium uppercase font-bold tracking-wider block">
                      Differential Dynamic Operating Scenarios
                    </span>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[7.5px]">
                      {[
                        { id: 'CORNER_ENTRY_BRAKING', label: 'Entry Braking (42%)' },
                        { id: 'APEX_TURN_IN', label: 'Apex Turn-In (24%)' },
                        { id: 'POWER_EXIT', label: 'Power Exit (85%)' },
                        { id: 'SPLIT_MU_LAUNCH', label: 'Split-μ (100%)' },
                      ].map((sc) => (
                        <button
                          key={sc.id}
                          onClick={() => {
                            setDiffScenario(sc.id as ELSDScenario);
                            setManualLockPct(null);
                          }}
                          className={`p-1.5 rounded border text-center uppercase tracking-wider font-bold transition-all ${
                            diffScenario === sc.id && manualLockPct === null
                              ? 'bg-surface border-titanium text-titanium shadow-sm'
                              : 'border-surface-border text-ivory-dim hover:text-ivory hover:border-surface-border/80'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>

                    <p className="text-[7px] text-ivory-dim pt-1 border-t border-surface-border/40">
                      {elsdData.ptvStatusDescription}
                    </p>
                  </div>

                  {/* Steering Direction & Manual Lockup Override (6 cols) */}
                  <div className="lg:col-span-6 bg-surface-elevated p-2.5 rounded border border-surface-border/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-titanium uppercase font-bold tracking-wider">
                        Turn Direction & Clamping Lockup Override
                      </span>
                      <span className="text-[7.5px] text-amber-400 font-mono">
                        {elsdData.lockupPct.toFixed(1)}% Clamped ({elsdData.lockingTorqueNm} Nm)
                      </span>
                    </div>

                    {/* Turn Direction Selector */}
                    <div className="grid grid-cols-3 gap-1.5 text-[7.5px]">
                      {[
                        { id: 'LEFT', label: '◀ Turn Left' },
                        { id: 'STRAIGHT', label: 'Straight (0°)' },
                        { id: 'RIGHT', label: 'Turn Right ▶' },
                      ].map((dir) => (
                        <button
                          key={dir.id}
                          onClick={() => setDiffTurnDirection(dir.id as 'LEFT' | 'RIGHT' | 'STRAIGHT')}
                          className={`p-1.5 rounded border text-center uppercase tracking-wider font-bold transition-all ${
                            diffTurnDirection === dir.id
                              ? 'bg-surface border-cyan-400 text-cyan-400 shadow-sm'
                              : 'border-surface-border text-ivory-dim hover:text-ivory'
                          }`}
                        >
                          {dir.label}
                        </button>
                      ))}
                    </div>

                    {/* Manual Lockup Slider */}
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-[7px] text-ivory-dim">
                        <span>Open Diff (0%)</span>
                        <span>Pre-Load (40%)</span>
                        <span>Power Clamp (85%)</span>
                        <span>Spool Lock (100%)</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={elsdData.lockupPct}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          setManualLockPct(val);
                          setDiffScenario('MANUAL');
                        }}
                        className="w-full accent-amber-400 cursor-pointer h-1.5 bg-surface-border rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* VIEW 1: 2D CAD DIFFERENTIAL ASSEMBLY & MULTI-PLATE CLUTCH SCHEMATIC */}
              {diffView === 'cad_differential' && (
                <div className="bg-surface p-4 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Split size={13} className="text-amber-400" />
                      E-LSD PLANETARY BEVEL CARRIER & HYDRAULIC CLUTCH PACK SCHEMATIC
                    </span>
                    <div className="flex items-center gap-3 text-[8px]">
                      <span className="text-cyan-400">Left Wheel: {elsdData.leftWheelTorqueNm} Nm</span>
                      <span className="text-amber-400">Right Wheel: {elsdData.rightWheelTorqueNm} Nm</span>
                    </div>
                  </div>

                  <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                    <svg viewBox="0 0 680 270" className="w-full max-w-[680px] h-auto select-none font-mono">
                      <defs>
                        <linearGradient id="diff-carrier-grad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#1e293b" />
                          <stop offset="100%" stopColor="#0f172a" />
                        </linearGradient>
                        <linearGradient id="diff-clutch-grad" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#d97706" />
                          <stop offset="100%" stopColor="#f59e0b" />
                        </linearGradient>
                      </defs>

                      {/* ================= TOP METROLOGY BANNER ================= */}
                      <g transform="translate(20, 8)">
                        {elsdData.yawMomentDirection === 'PRO_STEER_INTO_APEX' ? (
                          <g>
                            <rect x="0" y="0" width="640" height="22" rx="3" fill="#082f49" stroke="#06b6d4" strokeWidth="1.5" />
                            <text x="320" y="14" fill="#cffafe" fontSize="8" fontWeight="bold" textAnchor="middle">
                              ⚡ ACTIVE TORQUE VECTORING: Mz = {elsdData.inducedYawMomentNm} Nm INTO CORNER APEX (TORQUE BIAS: {elsdData.torqueBiasRatio})
                            </text>
                          </g>
                        ) : elsdData.yawMomentDirection === 'STABILIZING_ANTI_SPIN' ? (
                          <g>
                            <rect x="0" y="0" width="640" height="22" rx="3" fill="#451a03" stroke="#f59e0b" strokeWidth="1.5" />
                            <text x="320" y="14" fill="#fef3c7" fontSize="8" fontWeight="bold" textAnchor="middle">
                              🛡️ DECELERATION PRE-LOAD: {elsdData.lockingTorqueNm} Nm LOCKUP STABILIZING REAR AXLE UNDER BRAKING
                            </text>
                          </g>
                        ) : (
                          <g>
                            <rect x="0" y="0" width="640" height="22" rx="3" fill="#064e3b" stroke="#10b981" strokeWidth="1" opacity="0.9" />
                            <text x="320" y="14" fill="#a7f3d0" fontSize="8" fontWeight="bold" textAnchor="middle">
                              ✓ SYMMETRIC DRIVE: 50% / 50% TORQUE SPLIT — ZERO YAW BIAS ({elsdData.crownWheelRPM} RPM)
                            </text>
                          </g>
                        )}
                      </g>

                      {/* ================= LEFT REAR TIRE & HALF-SHAFT ================= */}
                      <g transform="translate(30, 42)">
                        {/* Left Wheel */}
                        <rect
                          x="0"
                          y="45"
                          width="32"
                          height="105"
                          rx="4"
                          fill="#020617"
                          stroke={diffTurnDirection === 'RIGHT' ? '#38bdf8' : '#475569'}
                          strokeWidth={diffTurnDirection === 'RIGHT' ? 2.5 : 1.5}
                        />
                        {/* Tire Treads */}
                        <line x1="8" y1="55" x2="24" y2="55" stroke="#334155" strokeWidth="2" />
                        <line x1="8" y1="80" x2="24" y2="80" stroke="#334155" strokeWidth="2" />
                        <line x1="8" y1="115" x2="24" y2="115" stroke="#334155" strokeWidth="2" />
                        <line x1="8" y1="140" x2="24" y2="140" stroke="#334155" strokeWidth="2" />

                        <text x="16" y="38" fill={diffTurnDirection === 'RIGHT' ? '#38bdf8' : '#94a3b8'} fontSize="7" fontWeight="bold" textAnchor="middle">
                          LEFT REAR TIRE
                        </text>
                        <text x="16" y="162" fill="#38bdf8" fontSize="6.5" fontWeight="bold" textAnchor="middle">
                          {elsdData.leftWheelTorqueNm} Nm
                        </text>
                        <text x="16" y="172" fill="#64748b" fontSize="6" textAnchor="middle">
                          {elsdData.leftAxleRPM} RPM
                        </text>
                        {diffTurnDirection === 'RIGHT' && (
                          <text x="16" y="182" fill="#38bdf8" fontSize="5.5" fontWeight="bold" textAnchor="middle">
                            [OUTSIDE TIRE]
                          </text>
                        )}

                        {/* Left Half-Shaft (Solid Steel Axle) */}
                        <rect x="32" y="93" width="225" height="10" fill="#083344" stroke="#38bdf8" strokeWidth="1.5" />
                        <text x="140" y="88" fill="#38bdf8" fontSize="6.5" textAnchor="middle">
                          LEFT HALF-SHAFT (T_left = {elsdData.leftWheelTorqueNm} Nm)
                        </text>
                      </g>

                      {/* ================= DIFFERENTIAL ASSEMBLY (CENTER) ================= */}
                      <g transform="translate(285, 42)">
                        {/* Transaxle Countershaft Bevel Drive Pinion (Top) */}
                        <g transform="translate(-15, 0)">
                          <rect x="-6" y="0" width="12" height="35" fill="#334155" stroke="#94a3b8" strokeWidth="1" />
                          <polygon points="-16,35 16,35 12,48 -12,48" fill="#475569" stroke="#94a3b8" strokeWidth="1.5" />
                          <text x="0" y="-4" fill="#94a3b8" fontSize="6" textAnchor="middle">
                            PINION (4.19:1)
                          </text>
                        </g>

                        {/* Hypoid Crown Wheel / Ring Gear */}
                        <g transform="translate(0, 98)">
                          <ellipse cx="0" cy="0" rx="14" ry="72" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
                          {/* Teeth hashes */}
                          <line x1="-12" y1="-65" x2="6" y2="-65" stroke="#cbd5e1" strokeWidth="2" />
                          <line x1="-12" y1="-45" x2="6" y2="-45" stroke="#cbd5e1" strokeWidth="2" />
                          <line x1="-12" y1="-25" x2="6" y2="-25" stroke="#cbd5e1" strokeWidth="2" />
                          <line x1="-12" y1="25" x2="6" y2="25" stroke="#cbd5e1" strokeWidth="2" />
                          <line x1="-12" y1="45" x2="6" y2="45" stroke="#cbd5e1" strokeWidth="2" />
                          <line x1="-12" y1="65" x2="6" y2="65" stroke="#cbd5e1" strokeWidth="2" />

                          <text x="-24" y="-76" fill="#cbd5e1" fontSize="7" fontWeight="bold">
                            CROWN WHEEL: {elsdData.crownWheelTorqueNm} Nm
                          </text>
                        </g>

                        {/* Differential Carrier Cage (Housing) */}
                        <rect x="0" y="45" width="135" height="106" rx="12" fill="url(#diff-carrier-grad)" stroke="#475569" strokeWidth="1.5" />
                        <text x="68" y="40" fill="#94a3b8" fontSize="6.5" textAnchor="middle" fontWeight="bold">
                          CARRIER CAGE ({elsdData.crownWheelRPM} RPM)
                        </text>

                        {/* Spider Gear Cross-Pin (Vertical axis) */}
                        <line x1="68" y1="52" x2="68" y2="144" stroke="#64748b" strokeWidth="5" strokeLinecap="round" />

                        {/* Upper Spider Bevel Pinion (Planet) */}
                        <g transform="translate(68, 65)">
                          <polygon points="-12,-8 12,-8 8,8 -8,8" fill="#334155" stroke="#fbbf24" strokeWidth="1.5" />
                          <circle cx="0" cy="0" r="3" fill="#000" />
                        </g>

                        {/* Lower Spider Bevel Pinion (Planet) */}
                        <g transform="translate(68, 131)">
                          <polygon points="-8,-8 8,-8 12,8 -12,8" fill="#334155" stroke="#fbbf24" strokeWidth="1.5" />
                          <circle cx="0" cy="0" r="3" fill="#000" />
                          <text x="0" y="22" fill="#fbbf24" fontSize="6" textAnchor="middle">
                            Spider: {elsdData.spiderPinionRPM} RPM
                          </text>
                        </g>

                        {/* Left Side Bevel Sun Gear */}
                        <g transform="translate(32, 98)">
                          <polygon points="-8,-14 -8,14 8,10 8,-10" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
                        </g>

                        {/* Right Side Bevel Sun Gear */}
                        <g transform="translate(104, 98)">
                          <polygon points="-8,-10 -8,10 8,14 8,-14" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.5" />
                        </g>

                        {/* MULTI-PLATE WET CLUTCH PACK (E-LSD LOCKING PACK) */}
                        <g transform="translate(142, 68)">
                          <rect x="0" y="0" width="38" height="60" rx="2" fill="#0f172a" stroke={elsdData.lockupPct > 10 ? '#f59e0b' : '#475569'} strokeWidth="1.5" />
                          {/* Friction & Steel plates */}
                          <line x1="6" y1="5" x2="6" y2="55" stroke="#f59e0b" strokeWidth="2.5" />
                          <line x1="12" y1="5" x2="12" y2="55" stroke="#94a3b8" strokeWidth="2" />
                          <line x1="18" y1="5" x2="18" y2="55" stroke="#f59e0b" strokeWidth="2.5" />
                          <line x1="24" y1="5" x2="24" y2="55" stroke="#94a3b8" strokeWidth="2" />
                          <line x1="30" y1="5" x2="30" y2="55" stroke="#f59e0b" strokeWidth="2.5" />

                          {/* Clamping Piston with arrows */}
                          <rect x="40" y="5" width="6" height="50" rx="1" fill="#451a03" stroke="#f59e0b" strokeWidth="1" />
                          <polygon points="48,30 54,26 54,34" fill="#f59e0b" />

                          <text x="19" y="-6" fill="#f59e0b" fontSize="6.5" textAnchor="middle" fontWeight="bold">
                            K_DIFF CLUTCH PACK
                          </text>
                          <text x="19" y="70" fill="#f59e0b" fontSize="6" textAnchor="middle">
                            {elsdData.clutchPressureBar} bar ({elsdData.lockupPct}%)
                          </text>
                        </g>
                      </g>

                      {/* ================= RIGHT REAR TIRE & HALF-SHAFT ================= */}
                      <g transform="translate(470, 42)">
                        {/* Right Half-Shaft (Solid Steel Axle) */}
                        <rect x="0" y="93" width="138" height="10" fill="#451a03" stroke="#f59e0b" strokeWidth="1.5" />
                        <text x="68" y="88" fill="#f59e0b" fontSize="6.5" textAnchor="middle">
                          RIGHT HALF-SHAFT (T_right = {elsdData.rightWheelTorqueNm} Nm)
                        </text>

                        {/* Right Wheel */}
                        <rect
                          x="138"
                          y="45"
                          width="32"
                          height="105"
                          rx="4"
                          fill="#020617"
                          stroke={diffTurnDirection === 'LEFT' ? '#38bdf8' : '#475569'}
                          strokeWidth={diffTurnDirection === 'LEFT' ? 2.5 : 1.5}
                        />
                        {/* Tire Treads */}
                        <line x1="146" y1="55" x2="162" y2="55" stroke="#334155" strokeWidth="2" />
                        <line x1="146" y1="80" x2="162" y2="80" stroke="#334155" strokeWidth="2" />
                        <line x1="146" y1="115" x2="162" y2="115" stroke="#334155" strokeWidth="2" />
                        <line x1="146" y1="140" x2="162" y2="140" stroke="#334155" strokeWidth="2" />

                        <text x="154" y="38" fill={diffTurnDirection === 'LEFT' ? '#38bdf8' : '#94a3b8'} fontSize="7" fontWeight="bold" textAnchor="middle">
                          RIGHT REAR TIRE
                        </text>
                        <text x="154" y="162" fill="#f59e0b" fontSize="6.5" fontWeight="bold" textAnchor="middle">
                          {elsdData.rightWheelTorqueNm} Nm
                        </text>
                        <text x="154" y="172" fill="#64748b" fontSize="6" textAnchor="middle">
                          {elsdData.rightAxleRPM} RPM
                        </text>
                        {diffTurnDirection === 'LEFT' && (
                          <text x="154" y="182" fill="#38bdf8" fontSize="5.5" fontWeight="bold" textAnchor="middle">
                            [OUTSIDE TIRE]
                          </text>
                        )}
                      </g>

                      {/* ================= BOTTOM VECTORING SUMMARY CALLOUT ================= */}
                      <g transform="translate(20, 246)">
                        <rect x="0" y="0" width="640" height="20" rx="3" fill="#0f172a" stroke="#334155" />
                        <text x="12" y="13" fill="#cbd5e1" fontSize="7" fontWeight="bold">
                          TORQUE BIAS:
                        </text>
                        <text x="80" y="13" fill="#38bdf8" fontSize="7.5" fontWeight="bold">
                          {elsdData.torqueBiasRatio} (ΔT = {elsdData.torqueTransferDeltaNm} Nm)
                        </text>
                        <text x="250" y="13" fill="#f59e0b" fontSize="7" fontWeight="bold">
                          LOCKING CLAMP: {elsdData.lockingTorqueNm} Nm ({elsdData.clutchClampingForceKN} kN)
                        </text>
                        <text x="470" y="13" fill="#10b981" fontSize="7" fontWeight="bold">
                          INDUCED YAW MOMENT: Mz = {elsdData.inducedYawMomentNm} Nm
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* VIEW 2: YAW VECTORING POLAR & CHASSIS MOMENT DIAGRAM */}
              {diffView === 'yaw_vectoring' && (
                <div className="bg-surface p-4 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Compass size={13} className="text-cyan-400" />
                      ACTIVE YAW MOMENT (Mz) & CHASSIS ROTATION POLAR
                    </span>
                    <div className="flex items-center gap-3 text-[8px]">
                      <span className="text-cyan-400">Induced Mz: {elsdData.inducedYawMomentNm} Nm</span>
                      <span className="text-amber-400">Rear Track: 1,632 mm</span>
                    </div>
                  </div>

                  <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                    <svg viewBox="0 0 650 240" className="w-full max-w-[650px] h-auto select-none font-mono">
                      {/* Chassis Outline (Top-Down Silhouette) */}
                      <g transform="translate(325, 120)">
                        {/* Car Body Outline */}
                        <path
                          d="M -45,-80 C -45,-95 45,-95 45,-80 L 52,60 C 52,85 -52,85 -52,60 Z"
                          fill="#0f172a"
                          stroke="#475569"
                          strokeWidth="2"
                        />
                        {/* Windshield */}
                        <path d="M -35,-40 L 35,-40 L 40,-15 L -40,-15 Z" fill="#1e293b" stroke="#334155" />
                        {/* Rear Engine Bay */}
                        <rect x="-35" y="20" width="70" height="40" rx="3" fill="#1e293b" stroke="#64748b" />
                        <text x="0" y="44" fill="#94a3b8" fontSize="6.5" textAnchor="middle" fontWeight="bold">
                          FLAT-6 4.0L
                        </text>

                        {/* Front Wheels (Steered) */}
                        {(() => {
                          const steerAngle = diffTurnDirection === 'RIGHT' ? 25 : diffTurnDirection === 'LEFT' ? -25 : 0;
                          return (
                            <g>
                              {/* Left Front Wheel */}
                              <rect
                                x="-65"
                                y="-85"
                                width="14"
                                height="32"
                                rx="2"
                                fill="#020617"
                                stroke="#94a3b8"
                                strokeWidth="1.5"
                                transform={`rotate(${steerAngle} -58 -69)`}
                              />
                              {/* Right Front Wheel */}
                              <rect
                                x="51"
                                y="-85"
                                width="14"
                                height="32"
                                rx="2"
                                fill="#020617"
                                stroke="#94a3b8"
                                strokeWidth="1.5"
                                transform={`rotate(${steerAngle} 58 -69)`}
                              />
                            </g>
                          );
                        })()}

                        {/* Rear Driven Wheels with Tractive Force Vectors */}
                        {/* Left Rear Wheel */}
                        <g transform="translate(-62, 50)">
                          <rect x="-8" y="-20" width="16" height="40" rx="2" fill="#020617" stroke={diffTurnDirection === 'RIGHT' ? '#38bdf8' : '#64748b'} strokeWidth="2" />
                          {/* Force Vector Arrow (F_x,left) */}
                          <line
                            x1="0"
                            y1="-20"
                            x2="0"
                            y2={-20 - Math.min(60, (elsdData.leftWheelTorqueNm / 4000) * 55)}
                            stroke="#38bdf8"
                            strokeWidth="3.5"
                            markerEnd="url(#arrow-torque)"
                          />
                          <text x="-12" y="-45" fill="#38bdf8" fontSize="7" fontWeight="bold" textAnchor="end">
                            Fx,L: {Math.round(elsdData.leftWheelTorqueNm / tireRadiusM)} N
                          </text>
                        </g>

                        {/* Right Rear Wheel */}
                        <g transform="translate(62, 50)">
                          <rect x="-8" y="-20" width="16" height="40" rx="2" fill="#020617" stroke={diffTurnDirection === 'LEFT' ? '#38bdf8' : '#64748b'} strokeWidth="2" />
                          {/* Force Vector Arrow (F_x,right) */}
                          <line
                            x1="0"
                            y1="-20"
                            x2="0"
                            y2={-20 - Math.min(60, (elsdData.rightWheelTorqueNm / 4000) * 55)}
                            stroke="#f59e0b"
                            strokeWidth="3.5"
                            markerEnd="url(#arrow-torque)"
                          />
                          <text x="12" y="-45" fill="#f59e0b" fontSize="7" fontWeight="bold" textAnchor="start">
                            Fx,R: {Math.round(elsdData.rightWheelTorqueNm / tireRadiusM)} N
                          </text>
                        </g>

                        {/* Center of Gravity (CG) & Induced Yaw Moment Mz Arrow */}
                        <circle cx="0" cy="0" r="5" fill="#ffffff" stroke="#000" strokeWidth="1.5" />
                        <text x="8" y="4" fill="#ffffff" fontSize="6.5" fontWeight="bold">CG</text>

                        {/* Curved Yaw Moment Arrow around CG */}
                        {diffTurnDirection === 'RIGHT' && (
                          <g>
                            <path
                              d="M -35,-15 A 40 40 0 0 1 35,-15"
                              fill="none"
                              stroke="#06b6d4"
                              strokeWidth="3"
                              strokeDasharray="4 2"
                            />
                            <polygon points="35,-15 28,-22 28,-8" fill="#06b6d4" />
                            <text x="0" y="-30" fill="#06b6d4" fontSize="8" fontWeight="bold" textAnchor="middle">
                              ↻ Mz = +{elsdData.inducedYawMomentNm} Nm (Apex Vectoring)
                            </text>
                          </g>
                        )}
                        {diffTurnDirection === 'LEFT' && (
                          <g>
                            <path
                              d="M 35,-15 A 40 40 0 0 0 -35,-15"
                              fill="none"
                              stroke="#06b6d4"
                              strokeWidth="3"
                              strokeDasharray="4 2"
                            />
                            <polygon points="-35,-15 -28,-22 -28,-8" fill="#06b6d4" />
                            <text x="0" y="-30" fill="#06b6d4" fontSize="8" fontWeight="bold" textAnchor="middle">
                              ↺ Mz = -{elsdData.inducedYawMomentNm} Nm (Apex Vectoring)
                            </text>
                          </g>
                        )}
                        {diffTurnDirection === 'STRAIGHT' && (
                          <text x="0" y="-25" fill="#10b981" fontSize="7.5" textAnchor="middle">
                            Mz = 0 Nm (Neutral Steering Trim)
                          </text>
                        )}
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Card 1: Torque Distribution */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Torque Distribution</span>
                    <span className="text-cyan-400 font-bold font-mono">
                      {elsdData.torqueBiasRatio}
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Crown Wheel Input:</span>
                      <span className="font-mono text-ivory font-bold">{elsdData.crownWheelTorqueNm} Nm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Left Wheel Torque:</span>
                      <span className="font-mono text-cyan-400 font-bold">{elsdData.leftWheelTorqueNm} Nm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Right Wheel Torque:</span>
                      <span className="font-mono text-amber-400 font-bold">{elsdData.rightWheelTorqueNm} Nm</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Differential clutch pack selectively biases tractive torque across half-shafts, directing up to 85% of engine torque to the outer tire.
                    </p>
                  </div>
                </div>

                {/* Card 2: Active Yaw Moment Mz */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Active Yaw Moment (Mz)</span>
                    <span className="text-emerald-400 font-bold font-mono">
                      {elsdData.inducedYawMomentNm} Nm
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Vectoring Action:</span>
                      <span className="font-mono text-emerald-400 font-bold">{elsdData.yawMomentDirection.replace(/_/g, ' ')}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Torque Delta (2·T_lock):</span>
                      <span className="font-mono text-ivory font-bold">{elsdData.torqueTransferDeltaNm} Nm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Rear Axle Track Width:</span>
                      <span className="font-mono text-ivory font-bold">1,632 mm (GT3 RS)</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Tractive force difference between rear tires generates a corrective yaw moment around the vehicle CG, pivoting the chassis into the apex.
                    </p>
                  </div>
                </div>

                {/* Card 3: Hydraulics & Thermal Load */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Diff Hydraulics & Slip</span>
                    <span className="text-amber-400 font-bold font-mono">
                      {elsdData.clutchPressureBar} bar ({elsdData.lockupPct}%)
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Clamping Normal Force:</span>
                      <span className="font-mono text-ivory font-bold">{elsdData.clutchClampingForceKN} kN</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Spider Pinion Speed:</span>
                      <span className="font-mono text-amber-400 font-bold">{elsdData.spiderPinionRPM} RPM (Δω {elsdData.clutchSlipRadS} rad/s)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Thermal Dissipation:</span>
                      <span className="font-mono text-rose-400 font-bold">{elsdData.thermalDissipationKW} kW ({elsdData.clutchPackTempC} °C)</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Multi-plate wet carbon clutch pack operates within transaxle fluid reservoir, dissipating up to 15 kW during aggressive yaw vectoring.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 4: 800V HIGH-VOLTAGE BATTERY & SIC INVERTER */}
          {mode === 'electric_powertrain' && (
            <div className="space-y-4">
              {/* Studio Header & Sliders */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      800V HIGH-VOLTAGE BATTERY & SILICON CARBIDE (SIC) INVERTER METROLOGY STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Battery State of Charge, Internal Resistance Sag Vterm = Voc - I·Ri, 3-Phase FOC Vectoring & Regen
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[8.5px]">
                    <span className="text-ivory-dim">Operating Mode:</span>
                    <span className={`px-2 py-0.5 rounded font-bold font-mono border uppercase ${
                      electricData.operatingMode === 'Regenerative Braking'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                    }`}>
                      {electricData.operatingMode}
                    </span>
                  </div>
                </div>

                {/* Control Sliders */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[8.5px]">
                  {/* Throttle Demand Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Propulsion Demand</span>
                      <span className="text-amber-400 font-bold font-mono">{electricData.throttlePct}% WOT</span>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={electricData.throttlePct}
                      onChange={(e) => {
                        setManualThrottlePct(parseInt(e.target.value));
                        setManualRegenPct(0);
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setManualThrottlePct(0); setManualRegenPct(0); }} className="hover:text-ivory">0%</button>
                      <button onClick={() => { setManualThrottlePct(50); setManualRegenPct(0); }} className="hover:text-ivory">50%</button>
                      <button onClick={() => { setManualThrottlePct(100); setManualRegenPct(0); }} className="text-amber-400 font-bold underline">100% Launch</button>
                    </div>
                  </div>

                  {/* Regenerative Braking Demand Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Regen Braking Demand</span>
                      <span className="text-emerald-400 font-bold font-mono">{electricData.regenBrakingPct}% Regen</span>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={electricData.regenBrakingPct}
                      onChange={(e) => {
                        setManualRegenPct(parseInt(e.target.value));
                        setManualThrottlePct(0);
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setManualRegenPct(0); setManualThrottlePct(0); }} className="hover:text-ivory">Coast</button>
                      <button onClick={() => { setManualRegenPct(50); setManualThrottlePct(0); }} className="hover:text-ivory">110 kW</button>
                      <button onClick={() => { setManualRegenPct(100); setManualThrottlePct(0); }} className="text-emerald-400 font-bold underline">220 kW Peak</button>
                    </div>
                  </div>

                  {/* Battery State of Charge (SoC) */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Battery SoC</span>
                      <span className="text-cyan-400 font-bold font-mono">{batterySoCPct}% SoC</span>
                    </div>

                    <input
                      type="range"
                      min="10"
                      max="100"
                      step="1"
                      value={batterySoCPct}
                      onChange={(e) => setBatterySoCPct(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setBatterySoCPct(20)} className="hover:text-ivory">Low (20%)</button>
                      <button onClick={() => setBatterySoCPct(50)} className="hover:text-ivory">50%</button>
                      <button onClick={() => setBatterySoCPct(95)} className="text-cyan-400 font-bold underline">Full (95%)</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2D High-Voltage Architecture Circuit Schematic */}
              <div className="bg-surface p-4 rounded border border-surface-border">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Zap size={12} className="text-amber-400" />
                    800V HV BATTERY PACK, SILICON CARBIDE (SIC) INVERTER & PMSM MOTOR SCHEMATIC
                  </span>
                  <div className="flex items-center gap-3 text-[8px] text-ivory-dim">
                    <span className="text-amber-400">Voc: {electricData.openCircuitVoltageV} V</span>
                    <span className="text-emerald-400">Vterm: {electricData.terminalVoltageV} V</span>
                    <span className="text-cyan-400">I: {electricData.currentAmps} A</span>
                  </div>
                </div>

                <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                  <svg viewBox="0 0 650 200" className="w-full max-w-[650px] h-auto select-none font-mono">
                    <defs>
                      <marker id="arrow-elec" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="#fbbf24" />
                      </marker>
                    </defs>

                    {/* 1. BATTERY PACK MODULE */}
                    <rect x="30" y="40" width="140" height="120" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
                    <text x="100" y="60" fill="#38bdf8" fontSize="8.5" fontWeight="bold" textAnchor="middle">
                      800V HV BATTERY
                    </text>
                    <text x="100" y="75" fill="#94a3b8" fontSize="7.5" textAnchor="middle">
                      SoC: {electricData.batterySoCPct}%
                    </text>
                    {/* Cell Stack Bars */}
                    {[0, 1, 2, 3].map((b) => (
                      <rect key={b} x={45 + b * 28} y="90" width="18" height="50" rx="1" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
                    ))}
                    <text x="100" y="152" fill="#38bdf8" fontSize="7" textAnchor="middle">
                      Ri = 0.075 Ω
                    </text>

                    {/* High Voltage DC Bus Lines */}
                    <line x1="170" y1="70" x2="260" y2="70" stroke="#f43f5e" strokeWidth="3" />
                    <text x="215" y="63" fill="#f43f5e" fontSize="7.5" textAnchor="middle" fontWeight="bold">+800V DC</text>

                    <line x1="170" y1="130" x2="260" y2="130" stroke="#3b82f6" strokeWidth="3" />
                    <text x="215" y="142" fill="#3b82f6" fontSize="7.5" textAnchor="middle" fontWeight="bold">-0V GND</text>

                    {/* 2. SILICON CARBIDE (SIC) INVERTER */}
                    <rect x="260" y="40" width="150" height="120" rx="4" fill="#0f172a" stroke="#fbbf24" strokeWidth="2" />
                    <text x="335" y="60" fill="#fbbf24" fontSize="8.5" fontWeight="bold" textAnchor="middle">
                      SiC DUAL INVERTER
                    </text>
                    <text x="335" y="75" fill="#94a3b8" fontSize="7.5" textAnchor="middle">
                      η = {electricData.inverterEfficiencyPct}% FOC
                    </text>
                    {/* Switching bridge symbols */}
                    <path d="M 285 90 L 305 130 M 325 90 L 345 130 M 365 90 L 385 130" stroke="#fbbf24" strokeWidth="2" />
                    <text x="335" y="150" fill="#fbbf24" fontSize="7" textAnchor="middle">
                      Loss: {electricData.inverterPowerLossKW} kW
                    </text>

                    {/* 3-Phase AC Lines */}
                    <line x1="410" y1="80" x2="490" y2="80" stroke="#fbbf24" strokeWidth="2" />
                    <line x1="410" y1="100" x2="490" y2="100" stroke="#fbbf24" strokeWidth="2" />
                    <line x1="410" y1="120" x2="490" y2="120" stroke="#fbbf24" strokeWidth="2" />
                    <text x="450" y="72" fill="#fbbf24" fontSize="7.5" textAnchor="middle">3Φ AC</text>

                    {/* 3. PERMANENT MAGNET SYNCHRONOUS MOTOR (PMSM) */}
                    <circle cx="550" cy="100" r="45" fill="#0f172a" stroke="#34d399" strokeWidth="2" />
                    <circle cx="550" cy="100" r="28" fill="#1e293b" stroke="#34d399" strokeWidth="1" strokeDasharray="3 3" />
                    <text x="550" y="95" fill="#34d399" fontSize="8" fontWeight="bold" textAnchor="middle">
                      PMSM MOTOR
                    </text>
                    <text x="550" y="110" fill="#94a3b8" fontSize="7.5" textAnchor="middle">
                      {Math.abs(electricData.motorTorqueNM)} Nm
                    </text>
                  </svg>
                </div>
              </div>

              {/* Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Electrical Potential & Current */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Bus Voltage & Sag</span>
                    <span className="text-emerald-400 font-bold font-mono">
                      {electricData.terminalVoltageV} V
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Open Circuit Voltage (Voc):</span>
                      <span className="font-mono text-ivory font-bold">{electricData.openCircuitVoltageV} V</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Discharge Current:</span>
                      <span className="font-mono text-cyan-400 font-bold">{electricData.currentAmps} A</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Internal Resistance Sag (ΔV):</span>
                      <span className="font-mono text-amber-400 font-bold">
                        {(electricData.openCircuitVoltageV - electricData.terminalVoltageV).toFixed(1)} V
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      800V high-voltage architecture halves current requirements compared to 400V systems, reducing I²R thermal cabling losses and improving sustained power delivery.
                    </p>
                  </div>
                </div>

                {/* Power Output & Regeneration */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Power Delivery</span>
                    <span className="text-amber-400 font-bold font-mono">
                      {Math.abs(electricData.powerKW)} kW ({Math.round(Math.abs(electricData.powerKW) * 1.341)} hp)
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Motor Drive Torque:</span>
                      <span className="font-mono text-cyan-400 font-bold">{Math.abs(electricData.motorTorqueNM)} Nm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Regenerative Recovery:</span>
                      <span className="font-mono text-emerald-400 font-bold">{electricData.regenRecoveredKW} kW</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Operating Mode:</span>
                      <span className="font-mono text-ivory font-bold">{electricData.operatingMode}</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Under hard braking, electric traction motors operate in 4-quadrant regeneration, converting vehicle kinetic energy back into battery storage at up to 220 kW.
                    </p>
                  </div>
                </div>

                {/* Inverter Efficiency & Losses */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Inverter Efficiency</span>
                    <span className="text-emerald-400 font-bold font-mono">
                      {electricData.inverterEfficiencyPct}% (SiC)
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Inverter Heat Loss:</span>
                      <span className="font-mono text-rose-400 font-bold">{electricData.inverterPowerLossKW} kW</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Switching Technology:</span>
                      <span className="font-mono text-ivory font-bold">Silicon Carbide MOSFETs</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Cooling Mechanism:</span>
                      <span className="font-mono text-cyan-400 font-bold">Direct Pin-Fin Glycol Chilling</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Wide bandgap Silicon Carbide (SiC) power switches reduce conduction and switching losses by over 70% compared to traditional Silicon IGBT inverters.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 5: INCONEL EXHAUST GAS DYNAMICS, BACKPRESSURE & VALVED ACOUSTICS (ADS-2026 CH. 35) */}
          {mode === 'exhaust_dynamics' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div className="flex items-center gap-2">
                    <Flame size={14} className="text-amber-400" />
                    <div>
                      <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                        INCONEL EXHAUST GAS DYNAMICS & ACOUSTIC RESONANCE STUDIO
                      </span>
                      <span className="text-[8px] text-ivory-dim">
                        Thermodynamic EGT Gradients, Catalytic/GPF Backpressure (ΔP), Equal-Length Scavenge Wave Tuning & Helmholtz Valved Acoustics (ADS-2026 Ch. 35)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* View Switcher */}
                    <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8.5px]">
                      <button
                        onClick={() => setExhaustView('cad_schematic')}
                        className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                          exhaustView === 'cad_schematic'
                            ? 'bg-titanium text-background font-bold shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        CAD Flow & Thermal Gradient
                      </button>
                      <button
                        onClick={() => setExhaustView('backpressure_dyno')}
                        className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                          exhaustView === 'backpressure_dyno'
                            ? 'bg-titanium text-background font-bold shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        Backpressure & Acoustic Dyno Plot
                      </button>
                    </div>

                    {/* Live Sync Toggle */}
                    <button
                      onClick={() => setExhaustLiveMode(!exhaustLiveMode)}
                      className={`px-2 py-0.5 rounded text-[8.5px] uppercase tracking-wider font-bold transition-all border ${
                        exhaustLiveMode
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-[0_0_8px_rgba(6,182,212,0.3)]'
                          : 'bg-surface text-ivory-dim border-surface-border hover:text-ivory'
                      }`}
                    >
                      {exhaustLiveMode ? '● Live Telemetry Sync' : '○ Manual Test Bench'}
                    </button>
                  </div>
                </div>

                {/* 5 Curated Motorsport Presets */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[8px] text-ivory-dim uppercase tracking-wider mr-1">Load Presets:</span>
                  {EXHAUST_DYNAMICS_PRESETS.map((p) => {
                    const isSelected = exhaustPresetId === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          setExhaustPresetId(p.id);
                          setExhaustLiveMode(false);
                          setManualExhaustRpm(p.engineRpm);
                          setManualExhaustThrottlePct(p.throttlePct);
                          setManualExhaustFlapState(p.exhaustFlapState);
                        }}
                        className={`px-2 py-1 rounded text-[8px] uppercase tracking-wider transition-all border ${
                          isSelected
                            ? 'bg-titanium/20 text-titanium border-titanium font-bold'
                            : 'bg-surface-elevated text-ivory-dim border-surface-border hover:text-ivory'
                        }`}
                        title={p.subtitle}
                      >
                        {p.name.split(' (')[0]}
                      </button>
                    );
                  })}
                </div>

                {/* Manual Tuning Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-surface-border/40 text-[8.5px]">
                  {/* Engine RPM */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Engine Speed:</span>
                      <span className="text-amber-400 font-bold font-mono">
                        {effectiveExhaustRpm} RPM
                      </span>
                    </div>
                    <input
                      type="range"
                      min="800"
                      max="9000"
                      step="100"
                      disabled={exhaustLiveMode}
                      value={effectiveExhaustRpm}
                      onChange={(e) => setManualExhaustRpm(parseInt(e.target.value, 10))}
                      className="w-full accent-amber-400 h-1 bg-surface-border rounded cursor-pointer disabled:opacity-50"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim/60">
                      <span>850 RPM (Idle)</span>
                      <span>9000 RPM (Redline)</span>
                    </div>
                  </div>

                  {/* Engine Load / Throttle */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Throttle / Load:</span>
                      <span className="text-cyan-400 font-bold font-mono">
                        {effectiveExhaustThrottle}% WOT
                      </span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="100"
                      step="5"
                      disabled={exhaustLiveMode}
                      value={effectiveExhaustThrottle}
                      onChange={(e) => setManualExhaustThrottlePct(parseInt(e.target.value, 10))}
                      className="w-full accent-cyan-400 h-1 bg-surface-border rounded cursor-pointer disabled:opacity-50"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim/60">
                      <span>5% (Part Throttle)</span>
                      <span>100% (Full Throttle)</span>
                    </div>
                  </div>

                  {/* Active Exhaust Flap Toggle */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-ivory-dim">Active Bypass Flap:</span>
                      <span className={`font-mono font-bold text-[8px] ${exhaustData.effectiveFlapPositionPct > 80 ? 'text-emerald-400' : exhaustData.effectiveFlapPositionPct > 20 ? 'text-amber-400' : 'text-ivory-dim'}`}>
                        {exhaustData.effectiveFlapPositionPct}% Open ({exhaustData.flapOperationalState})
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['AUTO', 'OPEN', 'CLOSED'] as const).map((st) => (
                        <button
                          key={st}
                          onClick={() => setManualExhaustFlapState(st)}
                          disabled={exhaustLiveMode}
                          className={`py-0.5 rounded text-[7.5px] uppercase font-bold transition-all border disabled:opacity-50 ${
                            (!exhaustLiveMode && manualExhaustFlapState === st) || (exhaustLiveMode && st === 'AUTO')
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                              : 'bg-surface text-ivory-dim border-surface-border hover:text-ivory'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between text-[7px] text-ivory-dim/60">
                      <span>Quiet Muffled</span>
                      <span>Straight Bypass</span>
                    </div>
                  </div>

                  {/* Catalytic Substrate Specification */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-ivory-dim">Catalyst Matrix:</span>
                      <span className="font-mono text-emerald-400 font-bold text-[8px]">
                        {manualCatalystType === 'MOTORSPORT_200_CPSI' ? '200 CPSI Metal' : manualCatalystType === 'OEM_400_CPSI' ? '400 CPSI OEM' : '600 CPSI Restrictive'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: 'MOTORSPORT_200_CPSI', label: '200 CPSI' },
                        { id: 'OEM_400_CPSI', label: '400 CPSI' },
                        { id: 'RESTRICTIVE_600_CPSI', label: '600 CPSI' },
                      ].map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setManualCatalystType(c.id as any)}
                          className={`py-0.5 rounded text-[7px] uppercase font-bold transition-all border ${
                            manualCatalystType === c.id
                              ? 'bg-titanium/20 text-titanium border-titanium'
                              : 'bg-surface text-ivory-dim border-surface-border hover:text-ivory'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between text-[7px] text-ivory-dim/60">
                      <span>Low Backpressure</span>
                      <span>High Filtration</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* View 1: CAD Exhaust Flow & Thermal Gradient Schematic */}
              {exhaustView === 'cad_schematic' && (
                <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
                    <span className="text-titanium font-bold uppercase tracking-wider">
                      5-Station Equal-Length Exhaust Path & Thermal EGT Gradient (°C)
                    </span>
                    <span className="text-ivory-dim font-mono">
                      Port EGT: <span className="text-amber-400 font-bold">{exhaustData.stations[0].gasTempC}°C</span> • Sound Speed: <span className="text-cyan-400 font-bold">{exhaustData.soundSpeedMS} m/s</span> • Backpressure: <span className="text-emerald-400 font-bold">{exhaustData.totalBackpressureMbar} mbar</span>
                    </span>
                  </div>

                  <div className="relative w-full overflow-hidden bg-background/80 rounded border border-surface-border/50 p-2 flex items-center justify-center">
                    <svg viewBox="0 0 760 320" className="w-full h-auto max-h-[340px] select-none font-mono">
                      <defs>
                        {/* Background Grid Pattern */}
                        <pattern id="exhaustGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#262626" strokeWidth="0.5" strokeOpacity="0.4" />
                        </pattern>
                        {/* EGT Thermal Gradient (Port to Tip) */}
                        <linearGradient id="egtGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#fef08a" />   {/* Port: Yellow-white hot (900°C) */}
                          <stop offset="25%" stopColor="#f59e0b" />  {/* Collector: Bright Amber (850°C) */}
                          <stop offset="50%" stopColor="#ef4444" />  {/* Cat/GPF: Cherry Red (770°C) */}
                          <stop offset="78%" stopColor="#9333ea" />  {/* Muffler: Crimson/Purple (580°C) */}
                          <stop offset="100%" stopColor="#0284c7" /> {/* Tailpipe: Cooled Blue (360°C) */}
                        </linearGradient>
                        <marker id="exhaustParticleMarker" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                          <path d="M 0 0 L 6 3 L 0 6 Z" fill="#f59e0b" />
                        </marker>
                      </defs>

                      {/* Grid Backdrop */}
                      <rect x="0" y="0" width="760" height="320" fill="url(#exhaustGrid)" />

                      {/* Engine Cylinder Banks (Porsche 4.0L Flat-6 Boxer) */}
                      {/* Left Bank: Cylinders 1-2-3 (Top) */}
                      <g opacity="0.9">
                        <rect x="50" y="45" width="160" height="40" rx="3" fill="#18181b" stroke="#525252" strokeWidth="1.2" />
                        <text x="130" y="60" fill="#a1a1aa" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                          LEFT CYLINDER BANK (CYL 1 - 2 - 3)
                        </text>
                        <text x="130" y="73" fill="#71717a" fontSize="6.5" textAnchor="middle">
                          Exhaust Port Flange • 3× Primary Runners
                        </text>

                        {/* 3 Exhaust Ports */}
                        <circle cx="80" cy="85" r="7" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
                        <circle cx="130" cy="85" r="7" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
                        <circle cx="180" cy="85" r="7" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />

                        {/* 3 Equal-Length Inconel Primary Runners Merging */}
                        <path d="M 80 92 C 80 120 190 125 210 135" fill="none" stroke="url(#egtGradient)" strokeWidth="4.5" />
                        <path d="M 130 92 C 130 115 195 125 210 135" fill="none" stroke="url(#egtGradient)" strokeWidth="4.5" />
                        <path d="M 180 92 C 180 110 200 125 210 135" fill="none" stroke="url(#egtGradient)" strokeWidth="4.5" />
                      </g>

                      {/* Right Bank: Cylinders 4-5-6 (Bottom) */}
                      <g opacity="0.9">
                        <rect x="50" y="235" width="160" height="40" rx="3" fill="#18181b" stroke="#525252" strokeWidth="1.2" />
                        <text x="130" y="250" fill="#a1a1aa" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                          RIGHT CYLINDER BANK (CYL 4 - 5 - 6)
                        </text>
                        <text x="130" y="263" fill="#71717a" fontSize="6.5" textAnchor="middle">
                          Exhaust Port Flange • 3× Primary Runners
                        </text>

                        {/* 3 Exhaust Ports */}
                        <circle cx="80" cy="235" r="7" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
                        <circle cx="130" cy="235" r="7" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
                        <circle cx="180" cy="235" r="7" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />

                        {/* 3 Equal-Length Inconel Primary Runners Merging */}
                        <path d="M 80 228 C 80 200 190 195 210 185" fill="none" stroke="url(#egtGradient)" strokeWidth="4.5" />
                        <path d="M 130 228 C 130 205 195 195 210 185" fill="none" stroke="url(#egtGradient)" strokeWidth="4.5" />
                        <path d="M 180 228 C 180 210 200 195 210 185" fill="none" stroke="url(#egtGradient)" strokeWidth="4.5" />
                      </g>

                      {/* Station 2: 3-into-1 Merge Collectors (ST.2) */}
                      <polygon points="210,125 235,135 210,145" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />
                      <polygon points="210,175 235,185 210,195" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />

                      {/* Intermediate Pipes to Catalytic Converters */}
                      <path d="M 235 135 L 290 135" fill="none" stroke="url(#egtGradient)" strokeWidth="5.5" />
                      <path d="M 235 185 L 290 185" fill="none" stroke="url(#egtGradient)" strokeWidth="5.5" />

                      {/* Station 3: Underfloor 200-CPSI Metal Catalysts & GPF Canisters (ST.3) */}
                      <g transform="translate(290, 115)">
                        <rect x="0" y="0" width="75" height="40" rx="5" fill="#1c1917" stroke="#ef4444" strokeWidth="1.5" />
                        {/* Honeycomb Matrix Lines */}
                        <line x1="15" y1="5" x2="15" y2="35" stroke="#ef4444" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                        <line x1="35" y1="5" x2="35" y2="35" stroke="#ef4444" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                        <line x1="55" y1="5" x2="55" y2="35" stroke="#ef4444" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                        <text x="37" y="24" fill="#fca5a5" fontSize="7" fontWeight="bold" textAnchor="middle">
                          200 CPSI CAT
                        </text>
                      </g>

                      <g transform="translate(290, 165)">
                        <rect x="0" y="0" width="75" height="40" rx="5" fill="#1c1917" stroke="#ef4444" strokeWidth="1.5" />
                        <line x1="15" y1="5" x2="15" y2="35" stroke="#ef4444" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                        <line x1="35" y1="5" x2="35" y2="35" stroke="#ef4444" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                        <line x1="55" y1="5" x2="55" y2="35" stroke="#ef4444" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
                        <text x="37" y="24" fill="#fca5a5" fontSize="7" fontWeight="bold" textAnchor="middle">
                          200 CPSI CAT
                        </text>
                      </g>

                      {/* Flow to Rear Muffler & Electronic Bypass Valves */}
                      <path d="M 365 135 L 430 135" fill="none" stroke="url(#egtGradient)" strokeWidth="5.5" />
                      <path d="M 365 185 L 430 185" fill="none" stroke="url(#egtGradient)" strokeWidth="5.5" />

                      {/* Station 4: Rear Titanium Silencer & Active Valved Bypass (ST.4) */}
                      <g transform="translate(430, 95)">
                        {/* Large Titanium Silencer Housing */}
                        <rect x="0" y="0" width="180" height="130" rx="8" fill="#18181b" stroke="#9333ea" strokeWidth="1.8" />
                        <text x="90" y="20" fill="#d8b4fe" fontSize="8" fontWeight="bold" textAnchor="middle">
                          TITANIUM REAR SILENCER BOX
                        </text>
                        <text x="90" y="32" fill="#c084fc" fontSize="6.5" textAnchor="middle">
                          Acoustic Chamber • Helmholtz Resonator • Dual Butterfly Bypass
                        </text>

                        {/* Internal Labyrinth Acoustic Baffles */}
                        <path d="M 30 45 L 80 45 L 80 85 L 140 85" fill="none" stroke="#6b21a8" strokeWidth="1.5" strokeDasharray="3 3" />
                        <path d="M 30 85 L 70 85 L 70 45 L 140 45" fill="none" stroke="#6b21a8" strokeWidth="1.5" strokeDasharray="3 3" />

                        {/* Active Electronic Bypass Valves (Upper & Lower) */}
                        {/* Upper Valve */}
                        <g transform="translate(100, 42)">
                          <circle cx="0" cy="0" r="12" fill="#27272a" stroke={exhaustData.effectiveFlapPositionPct > 50 ? '#10b981' : '#f59e0b'} strokeWidth="1.5" />
                          <line
                            x1="-10"
                            y1="0"
                            x2="10"
                            y2="0"
                            stroke={exhaustData.effectiveFlapPositionPct > 50 ? '#10b981' : '#f59e0b'}
                            strokeWidth="3"
                            transform={`rotate(${(exhaustData.effectiveFlapPositionPct / 100) * 90})`}
                          />
                          <text x="0" y="-15" fill={exhaustData.effectiveFlapPositionPct > 50 ? '#34d399' : '#fbbf24'} fontSize="6.5" fontWeight="bold" textAnchor="middle">
                            FLAP {exhaustData.effectiveFlapPositionPct}%
                          </text>
                        </g>

                        {/* Lower Valve */}
                        <g transform="translate(100, 88)">
                          <circle cx="0" cy="0" r="12" fill="#27272a" stroke={exhaustData.effectiveFlapPositionPct > 50 ? '#10b981' : '#f59e0b'} strokeWidth="1.5" />
                          <line
                            x1="-10"
                            y1="0"
                            x2="10"
                            y2="0"
                            stroke={exhaustData.effectiveFlapPositionPct > 50 ? '#10b981' : '#f59e0b'}
                            strokeWidth="3"
                            transform={`rotate(${(exhaustData.effectiveFlapPositionPct / 100) * 90})`}
                          />
                        </g>

                        {/* Straight-Through Titanium Bypass Tubes */}
                        <path
                          d="M 0 42 L 180 60"
                          fill="none"
                          stroke={exhaustData.effectiveFlapPositionPct > 50 ? '#10b981' : '#4b5563'}
                          strokeWidth="4"
                          strokeDasharray={exhaustData.effectiveFlapPositionPct > 50 ? 'none' : '4 4'}
                          opacity={exhaustData.effectiveFlapPositionPct > 50 ? 0.9 : 0.4}
                        />
                        <path
                          d="M 0 88 L 180 70"
                          fill="none"
                          stroke={exhaustData.effectiveFlapPositionPct > 50 ? '#10b981' : '#4b5563'}
                          strokeWidth="4"
                          strokeDasharray={exhaustData.effectiveFlapPositionPct > 50 ? 'none' : '4 4'}
                          opacity={exhaustData.effectiveFlapPositionPct > 50 ? 0.9 : 0.4}
                        />

                        {/* Helmholtz Anti-Drone Chamber (285 Hz) */}
                        <g transform="translate(45, 108)">
                          <rect x="0" y="0" width="90" height="16" rx="2" fill="#2e1065" stroke="#a855f7" strokeWidth="1" />
                          <text x="45" y="11" fill="#e9d5ff" fontSize="6.5" textAnchor="middle">
                            HELMHOLTZ RESONATOR (285 Hz)
                          </text>
                        </g>
                      </g>

                      {/* Station 5: Twin Center-Exit Titanium Tailpipes (ST.5) */}
                      <g transform="translate(610, 150)">
                        {/* Upper Tip */}
                        <rect x="0" y="-14" width="45" height="12" rx="2" fill="#171717" stroke="#0284c7" strokeWidth="1.5" />
                        <ellipse cx="45" cy="-8" rx="3" ry="6" fill="#0284c7" />

                        {/* Lower Tip */}
                        <rect x="0" y="2" width="45" height="12" rx="2" fill="#171717" stroke="#0284c7" strokeWidth="1.5" />
                        <ellipse cx="45" cy="8" rx="3" ry="6" fill="#0284c7" />

                        {/* Gas Plumes */}
                        <path d="M 48 -8 L 85 -14 L 85 -2 Z" fill="#0284c7" opacity="0.3" />
                        <path d="M 48 8 L 85 2 L 85 14 Z" fill="#0284c7" opacity="0.3" />

                        <text x="22" y="-18" fill="#38bdf8" fontSize="7" fontWeight="bold" textAnchor="middle">
                          TWIN Ø70mm TIPS
                        </text>
                        <text x="65" y="0" fill="#7dd3fc" fontSize="6.5" textAnchor="start">
                          {exhaustData.tailpipeGasVelocityMS} m/s
                        </text>
                      </g>

                      {/* 5 Structural Stations Callouts */}
                      {exhaustData.stations.map((st, i) => {
                        const xPos = 90 + i * 135;
                        const yPos = i % 2 === 0 ? 25 : 290;
                        return (
                          <g key={st.stationId} transform={`translate(${xPos}, ${yPos})`}>
                            <rect x="-42" y="-14" width="84" height="28" rx="2" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                            <text x="0" y="-3" fill="#f5f5f5" fontSize="7" fontWeight="bold" textAnchor="middle">
                              {st.name.split(':')[0]}
                            </text>
                            <text x="0" y="8" fill="#f59e0b" fontSize="7" fontWeight="bold" textAnchor="middle">
                              {st.gasTempC}°C ({st.flowVelocityMS} m/s)
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>
              )}

              {/* View 2: Backpressure & Acoustic Resonance Dyno Plot */}
              {exhaustView === 'backpressure_dyno' && (
                <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                  <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
                    <span className="text-titanium font-bold uppercase tracking-wider">
                      Exhaust Backpressure (mbar) & Acoustic Harmonics Dyno Calibration
                    </span>
                    <span className="text-ivory-dim font-mono">
                      Backpressure: <span className="text-emerald-400 font-bold">{exhaustData.totalBackpressureMbar} mbar</span> ({exhaustData.totalBackpressureKPa} kPa) • Loss: <span className="text-rose-400 font-bold">{exhaustData.enginePumpingLossKW} kW</span> • Firing: <span className="text-cyan-400 font-bold">{exhaustData.primaryFiringFrequencyHz} Hz</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                    {/* SVG Dyno Plot (2 Cols) */}
                    <div className="lg:col-span-2 relative bg-background/80 rounded border border-surface-border/50 p-2 flex items-center justify-center">
                      <svg viewBox="0 0 540 280" className="w-full h-auto select-none font-mono">
                        <defs>
                          <pattern id="exDynoGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#262626" strokeWidth="0.5" strokeOpacity="0.4" />
                          </pattern>
                        </defs>

                        <rect x="0" y="0" width="540" height="280" fill="url(#exDynoGrid)" />

                        {/* Origin at X=60, Y=240 */}
                        <line x1="60" y1="240" x2="500" y2="240" stroke="#525252" strokeWidth="1.5" />
                        <line x1="60" y1="240" x2="60" y2="30" stroke="#525252" strokeWidth="1.5" />

                        {/* X-Axis Ticks (RPM 1000 to 9000) */}
                        {[1000, 3000, 5000, 7000, 9000].map((r) => {
                          const px = 60 + ((r - 1000) / 8000) * 420;
                          return (
                            <g key={r}>
                              <line x1={px} y1="240" x2={px} y2="245" stroke="#737373" strokeWidth="1" />
                              <text x={px} y="258" fill="#a3a3a3" fontSize="8" textAnchor="middle">
                                {r}
                              </text>
                            </g>
                          );
                        })}
                        <text x="270" y="272" fill="#737373" fontSize="8.5" textAnchor="middle">
                          ENGINE CRANKSHAFT SPEED (RPM)
                        </text>

                        {/* Y-Axis Left Ticks (Backpressure 0 to 500 mbar) */}
                        {[0, 100, 200, 300, 400, 500].map((bp) => {
                          const py = 240 - (bp / 500) * 200;
                          return (
                            <g key={bp}>
                              <line x1="55" y1={py} x2="60" y2={py} stroke="#737373" strokeWidth="1" />
                              <line x1="60" y1={py} x2="480" y2={py} stroke="#262626" strokeWidth="0.5" strokeDasharray="3 3" />
                              <text x="50" y={py + 3} fill="#a3a3a3" fontSize="8" textAnchor="end">
                                {bp}
                              </text>
                            </g>
                          );
                        })}
                        <text
                          transform="rotate(-90 20 135)"
                          x="20"
                          y="135"
                          fill="#737373"
                          fontSize="8.5"
                          textAnchor="middle"
                        >
                          EXHAUST BACKPRESSURE (MBAR)
                        </text>

                        {/* Curve 1: Backpressure Open Flaps (Cyan) */}
                        <path
                          d={`M ${exhaustData.dynoCurve
                            .map((p) => `${60 + ((p.rpm - 1000) / 8000) * 420},${240 - (p.backpressureOpenMbar / 500) * 200}`)
                            .join(' L ')}`}
                          fill="none"
                          stroke="#06b6d4"
                          strokeWidth="2.5"
                        />
                        <text x="410" y="170" fill="#38bdf8" fontSize="8" fontWeight="bold">
                          Valves Open (Track)
                        </text>

                        {/* Curve 2: Backpressure Closed Flaps (Amber Dashed) */}
                        <path
                          d={`M ${exhaustData.dynoCurve
                            .map((p) => `${60 + ((p.rpm - 1000) / 8000) * 420},${240 - (p.backpressureClosedMbar / 500) * 200}`)
                            .join(' L ')}`}
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth="2"
                          strokeDasharray="4 2"
                        />
                        <text x="360" y="60" fill="#fbbf24" fontSize="8">
                          Valves Closed (Muffled)
                        </text>

                        {/* Curve 3: Pumping Loss kW (Rose Line) */}
                        <path
                          d={`M ${exhaustData.dynoCurve
                            .map((p) => `${60 + ((p.rpm - 1000) / 8000) * 420},${240 - ((p.pumpingLossClosedKW * 25) / 500) * 200}`)
                            .join(' L ')}`}
                          fill="none"
                          stroke="#f43f5e"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                        <text x="430" y="105" fill="#f43f5e" fontSize="7.5">
                          Pumping Loss (kW)
                        </text>

                        {/* Dynamic Operating Crosshair */}
                        {(() => {
                          const opRpm = Math.max(1000, Math.min(9000, effectiveExhaustRpm));
                          const opX = 60 + ((opRpm - 1000) / 8000) * 420;
                          const opY = 240 - (Math.min(500, exhaustData.totalBackpressureMbar) / 500) * 200;

                          return (
                            <g>
                              {/* Drop Lines */}
                              <line x1="60" y1={opY} x2={opX} y2={opY} stroke="#06b6d4" strokeWidth="1" strokeDasharray="3 3" />
                              <line x1={opX} y1="240" x2={opX} y2={opY} stroke="#06b6d4" strokeWidth="1" strokeDasharray="3 3" />

                              {/* Target Point */}
                              <circle cx={opX} cy={opY} r="7" fill="#06b6d4" opacity="0.3" />
                              <circle cx={opX} cy={opY} r="5" fill="#18181b" stroke="#06b6d4" strokeWidth="2.5" />
                              <circle cx={opX} cy={opY} r="2" fill="#38bdf8" />

                              {/* Callout Tag */}
                              <g transform={`translate(${Math.min(360, opX + 10)}, ${Math.max(45, opY - 20)})`}>
                                <rect x="0" y="0" width="135" height="34" rx="2" fill="#18181b" stroke="#06b6d4" strokeWidth="1" opacity="0.9" />
                                <text x="6" y="11" fill="#f5f5f5" fontSize="7" fontWeight="bold">
                                  {opRpm} RPM • ΔP = {exhaustData.totalBackpressureMbar} mbar
                                </text>
                                <text x="6" y="21" fill="#38bdf8" fontSize="7">
                                  Loss: {exhaustData.enginePumpingLossKW} kW ({exhaustData.backpressureStatus})
                                </text>
                                <text x="6" y="30" fill="#a855f7" fontSize="6.5">
                                  Sound: {exhaustData.overallSoundLevelDbA} dBA • {exhaustData.primaryFiringFrequencyHz} Hz
                                </text>
                              </g>
                            </g>
                          );
                        })()}
                      </svg>
                    </div>

                    {/* Acoustic Harmonics Spectrum (1 Col) */}
                    <div className="space-y-2 text-[8.5px]">
                      <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                        Acoustic Harmonics Spectrum
                      </span>
                      {exhaustData.harmonics.map((h) => (
                        <div key={h.order} className="p-2 bg-surface-elevated rounded border border-surface-border space-y-1">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-ivory">{h.label.split(' (')[0]}</span>
                            <span className="font-mono text-cyan-400 font-bold">{h.frequencyHz} Hz</span>
                          </div>
                          <div className="flex justify-between text-[7.5px] text-ivory-dim">
                            <span>Order #{h.order}</span>
                            <span className="text-amber-400 font-bold">{h.soundPressureDb} dB</span>
                          </div>
                          <div className="w-full bg-surface-border h-1 rounded overflow-hidden">
                            <div
                              className="h-full bg-purple-400 rounded"
                              style={{ width: `${Math.min(100, (h.soundPressureDb / 115) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 3 Analytical Metrology Telemetry Panels */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[8.5px]">
                {/* Panel 1: Exhaust Gas Thermofluids & Flow Velocity */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    Gas Thermofluids & Velocity
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Exhaust Mass Flow:</span>
                    <span className="font-mono text-amber-400 font-bold">{exhaustData.exhaustMassFlowKgS} kg/s</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Volumetric Gas Flow:</span>
                    <span className="font-mono text-titanium font-bold">{exhaustData.volumetricFlowM3S} m³/s</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Speed of Sound in Gas:</span>
                    <span className="font-mono text-cyan-400 font-bold">{exhaustData.soundSpeedMS} m/s</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Header / Tip Flow Velocity:</span>
                    <span className="font-mono text-ivory font-bold">{exhaustData.headerGasVelocityMS} / {exhaustData.tailpipeGasVelocityMS} m/s</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Peak Exhaust Mach Number:</span>
                    <span className="font-mono text-emerald-400 font-bold">M = {exhaustData.peakMachNumber}</span>
                  </div>
                </div>

                {/* Panel 2: Catalytic Converter & GPF Backpressure */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    Catalytic & GPF Backpressure
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Total Backpressure (ΔP):</span>
                    <span className="font-mono text-emerald-400 font-bold">{exhaustData.totalBackpressureMbar} mbar ({exhaustData.totalBackpressureKPa} kPa)</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Cat / GPF / Silencer Split:</span>
                    <span className="font-mono text-ivory font-bold">{exhaustData.catalyticBackpressureMbar} / {exhaustData.gpfBackpressureMbar} / {exhaustData.mufflerBackpressureMbar} mbar</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Pumping Power Loss:</span>
                    <span className="font-mono text-rose-400 font-bold">{exhaustData.enginePumpingLossKW} kW Loss</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Scavenge Wave Tuning:</span>
                    <span className="font-mono text-cyan-400 font-bold">{exhaustData.scavengeTuningEfficiencyPct}% (L={exhaustData.optimalHeaderLengthMm}mm)</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Backpressure Rating:</span>
                    <span className={`font-mono font-bold ${exhaustData.backpressureStatus === 'OPTIMAL_SCAVENGE' ? 'text-emerald-400' : exhaustData.backpressureStatus === 'NOMINAL' ? 'text-cyan-400' : 'text-amber-400'}`}>
                      {exhaustData.backpressureStatus}
                    </span>
                  </div>
                </div>

                {/* Panel 3: Active Valving & Acoustic Harmonics */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    Active Valving & Acoustics
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Bypass Flap Position:</span>
                    <span className="font-mono text-emerald-400 font-bold">{exhaustData.effectiveFlapPositionPct}% ({exhaustData.flapOperationalState})</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Sound Pressure Level:</span>
                    <span className="font-mono text-amber-400 font-bold">{exhaustData.overallSoundLevelDbA} dBA</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Primary Firing Harmonic:</span>
                    <span className="font-mono text-cyan-400 font-bold">{exhaustData.primaryFiringFrequencyHz} Hz</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Helmholtz Resonator Notch:</span>
                    <span className="font-mono text-purple-400 font-bold">285 Hz Anti-Drone</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Exhaust System Architecture:</span>
                    <span className="font-mono text-ivory font-bold">Inconel 625 / Titanium</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
