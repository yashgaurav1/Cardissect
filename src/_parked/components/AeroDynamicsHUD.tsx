'use client';

import React, { useState, useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useVehicleStore } from '../stores/vehicleStore';
import benchmarkVehicle from '../data/vehicles/porsche-911-gt3-rs-992.json';
import { calculateActiveAeroActuator } from '../simulation/activeAeroActuatorDynamics';
import { AeroPolarCurve } from './AeroPolarCurve';
import { Wind, Gauge, Activity, ArrowDown, ChevronDown, ChevronUp, Layers, Sliders, Zap } from 'lucide-react';

export type AeroHUDMode = 'surface_cp' | 'venturi_tunnel' | 'active_aero' | 'drs_actuator' | 'wake_vortices';

export function AeroDynamicsHUD() {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [mode, setMode] = useState<AeroHUDMode>('surface_cp');

  // DRS & Hydraulic Actuator Studio state
  const [actuatorFlapDeg, setActuatorFlapDeg] = useState<number>(14.0);
  const [actuatorSpeedKMH, setActuatorSpeedKMH] = useState<number>(240);
  const [actuatorLateralG, setActuatorLateralG] = useState<number>(0.05);
  const [actuatorThrottlePct, setActuatorThrottlePct] = useState<number>(100);
  const [actuatorBrakingDecelG, setActuatorBrakingDecelG] = useState<number>(0.0);

  // Dynamic Active Aero DRS & Actuator Calculation
  const drsActuatorData = useMemo(() => {
    return calculateActiveAeroActuator({
      speedKMH: actuatorSpeedKMH,
      flapAngleDeg: actuatorFlapDeg,
      lateralG: actuatorLateralG,
      throttlePct: actuatorThrottlePct,
      brakingDecelG: actuatorBrakingDecelG,
      cylinderBoreMm: 22.0,
      bellcrankArmMm: 42.0,
    });
  }, [actuatorSpeedKMH, actuatorFlapDeg, actuatorLateralG, actuatorThrottlePct, actuatorBrakingDecelG]);

  const { telemetry } = useSimulationStore();
  const { vehicleData, closures } = useVehicleStore();
  const currentVehicle = vehicleData || (benchmarkVehicle as any);

  // Speed and dynamic pressure
  const speedKMH = telemetry.speedKMH ?? 0;
  const speedMS = speedKMH / 3.6;
  const airDensityRho = 1.225; // kg/m^3 standard sea level
  const dynamicPressureQ = Math.round(0.5 * airDensityRho * Math.pow(speedMS, 2)); // Pa

  // Frontal area & baseline drag
  const frontalArea = currentVehicle.aerodynamics?.frontalAreaM2?.value ?? 2.15;
  const cdBase = currentVehicle.aerodynamics?.dragCoefficientCd?.value ?? 0.38;
  const maxDownforce = currentVehicle.aerodynamics?.downforceMaxKG?.value ?? 400;
  const downforceRefSpeed = currentVehicle.aerodynamics?.downforceSpeedKMH?.value ?? 250;
  const massKg = currentVehicle.mass?.curbWeightDIN_KG?.value ?? 1450;

  // Active Aero & Closures Integration
  const hasDRS = currentVehicle.aerodynamics?.dragReductionSystemDRS ?? false;
  const telemetryWingDeg = telemetry.activeAeroWingDeg || 0;
  const manualWingDeg = Math.round((closures.activeWing ?? 0.35) * 34);
  const isBrakingHard = telemetry.accelG < -0.4;
  const activeWingAngleDeg = isBrakingHard
    ? 34
    : telemetryWingDeg > 0
    ? telemetryWingDeg
    : manualWingDeg;

  // Dynamic Drag Coefficient (Cd) calculation accounting for wing angle, closures, ride height, and yaw
  const wingDeltaCd = activeWingAngleDeg <= 4 ? -0.05 : (activeWingAngleDeg / 34) * 0.31;
  const doorsDeltaCd = (closures.doors || 0) * 0.42;
  const bonnetDeltaCd = (closures.bonnet || 0) * 0.18;
  const decklidDeltaCd = (closures.engineCover || 0) * 0.12;
  const rideHeightDeltaCd =
    closures.rideHeightMode === 'track'
      ? -0.02
      : closures.rideHeightMode === 'lift'
      ? 0.05
      : 0;
  const yawDeltaCd = Math.abs(closures.steeringLock || 0) * 0.0025;

  const dynamicCd = Math.max(
    0.22,
    Number(
      (
        cdBase +
        wingDeltaCd +
        doorsDeltaCd +
        bonnetDeltaCd +
        decklidDeltaCd +
        rideHeightDeltaCd +
        yawDeltaCd
      ).toFixed(3)
    )
  );
  const cdPctChange = Math.round(((dynamicCd - cdBase) / cdBase) * 100);

  // Dynamic Airbrake Deceleration Retardation Force
  const airbrakeDeltaCd = Math.max(0, dynamicCd - cdBase);
  const airbrakeRetardN = Math.round(dynamicPressureQ * frontalArea * airbrakeDeltaCd);
  const airbrakeRetardG = massKg > 0 ? (airbrakeRetardN / (massKg * 9.81)).toFixed(2) : '0.00';

  // Dynamic Downforce & Drag (quadratic law F_z ~ v^2, modulated by wing angle and ride height ground effect)
  const downforceWingMultiplier = 0.7 + (activeWingAngleDeg / 34) * 0.75;
  const downforceHeightMultiplier =
    closures.rideHeightMode === 'track' ? 1.22 : closures.rideHeightMode === 'lift' ? 0.72 : 1.0;
  const totalDownforceKG = Math.round(
    maxDownforce *
      Math.pow(Math.min(1.5, speedKMH / downforceRefSpeed), 2) *
      downforceWingMultiplier *
      downforceHeightMultiplier
  );
  const totalDragN = Math.round(dynamicPressureQ * frontalArea * dynamicCd);

  // Dynamic Center of Pressure (CoP) balance
  // Higher rear wing angle pushes CoP rearward; open bonnet induces front lift pushing CoP rearward
  const baseCopFront = 39.5;
  const wingCopShift = (activeWingAngleDeg - 12) * -0.22;
  const bonnetCopShift = (closures.bonnet || 0) * -4.5;
  const copFrontPct = Math.max(
    28,
    Math.min(52, baseCopFront + wingCopShift + bonnetCopShift + Math.sin(speedMS * 0.05) * 1.2)
  ).toFixed(1);
  const copRearPct = (100 - parseFloat(copFrontPct)).toFixed(1);

  const isAirbrakeActive = activeWingAngleDeg >= 30;
  const isDRSActive = activeWingAngleDeg <= 4;
  const areClosuresOpen =
    (closures.doors || 0) > 0.05 ||
    (closures.bonnet || 0) > 0.05 ||
    (closures.engineCover || 0) > 0.05;

  const aeroModeLabel = isAirbrakeActive
    ? `AIRBRAKE DEPLOYED (+${cdPctChange}% Drag / ${airbrakeRetardG}G Aero Retardation)`
    : isDRSActive
    ? 'DRS ACTIVE (Low-Drag High-Speed Vmax Mode)'
    : areClosuresOpen
    ? `COACHWORK DISRUPTED (+${cdPctChange}% Form Drag / Separated Flow)`
    : speedKMH > 100
    ? 'DYNAMIC HIGH-DOWNFORCE CORNERING'
    : 'STANDBY / BASELINE CRUISE';

  // Surface Pressure Coefficients (Cp = 1 - (v / v_inf)^2)
  // Stagnation point Cp = +1.00 at nose
  const cpStagnationNose = 1.00;
  const cpBonnet = (0.28 - (speedMS / 100) * 0.12).toFixed(2);
  const cpWindscreenBase = 0.72;
  const cpRoofApex = (-0.58 - (speedMS / 100) * 0.22).toFixed(2); // Suction peak
  const cpRearWingUpper = (-0.95 - (activeWingAngleDeg / 45) * 0.85).toFixed(2); // Strong low-pressure suction under wing
  const cpRearDeck = (-0.24).toFixed(2);

  // Venturi Underbody Tunnel Ground Effect
  const groundClearanceMM = currentVehicle.dimensions?.groundClearanceMM?.value ?? 100;
  // Underbody suction scales with dynamic pressure and inversely with ride height squared
  const venturiThroatPressureKPa = (
    -1.0 * (dynamicPressureQ / 1000) * 1.85 * (100 / Math.max(50, groundClearanceMM))
  ).toFixed(2);
  const underbodyDownforceKG = Math.round(totalDownforceKG * 0.48); // ~48% total downforce generated by floor

  // Wake Turbulent Kinetic Energy (k = 3/2 * (I * v)^2)
  const turbulenceIntensity = 0.14; // 14% wake turbulence behind diffuser
  const turbulentKineticEnergyJouleKG = (1.5 * Math.pow(turbulenceIntensity * speedMS, 2)).toFixed(1);
  const downwashAngleDeg = (3.2 + (activeWingAngleDeg / 45) * 7.5).toFixed(1);

  return (
    <div className="w-full bg-surface-elevated/90 backdrop-blur-md border border-surface-border rounded p-4 font-mono select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-surface-border pb-3 mb-3">
        <div className="flex items-center gap-2">
          <Wind size={15} className="text-cyan-400" />
          <h3 className="text-xs uppercase tracking-widest text-ivory font-bold">
            Aerodynamic Pressure Mapping & CFD Telemetry
          </h3>
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-800/60 text-cyan-300">
            q = {dynamicPressureQ} Pa
          </span>
        </div>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-ivory-dim hover:text-ivory p-1 rounded transition-colors"
          title={isExpanded ? 'Collapse Aero HUD' : 'Expand Aero HUD'}
        >
          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-4">
          {/* Subsystem Mode Navigation Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
            <button
              onClick={() => setMode('surface_cp')}
              className={`px-2.5 py-1.5 rounded border transition-all text-left flex items-center gap-1.5 ${
                mode === 'surface_cp'
                  ? 'border-cyan-500 bg-cyan-950/40 text-cyan-300 font-bold'
                  : 'border-surface-border text-ivory-dim hover:text-ivory bg-surface'
              }`}
            >
              <Activity size={11} className={mode === 'surface_cp' ? 'text-cyan-400' : 'text-ivory-dim'} />
              <span>Surface Cp Map</span>
            </button>

            <button
              onClick={() => setMode('venturi_tunnel')}
              className={`px-2.5 py-1.5 rounded border transition-all text-left flex items-center gap-1.5 ${
                mode === 'venturi_tunnel'
                  ? 'border-cyan-500 bg-cyan-950/40 text-cyan-300 font-bold'
                  : 'border-surface-border text-ivory-dim hover:text-ivory bg-surface'
              }`}
            >
              <ArrowDown size={11} className={mode === 'venturi_tunnel' ? 'text-cyan-400' : 'text-ivory-dim'} />
              <span>Venturi Ground Effect</span>
            </button>

            <button
              onClick={() => setMode('active_aero')}
              className={`px-2.5 py-1.5 rounded border transition-all text-left flex items-center gap-1.5 ${
                mode === 'active_aero'
                  ? 'border-cyan-500 bg-cyan-950/40 text-cyan-300 font-bold'
                  : 'border-surface-border text-ivory-dim hover:text-ivory bg-surface'
              }`}
            >
              <Sliders size={11} className={mode === 'active_aero' ? 'text-cyan-400' : 'text-ivory-dim'} />
              <span>Active Aero & Wing</span>
            </button>

            <button
              onClick={() => setMode('drs_actuator')}
              className={`px-2.5 py-1.5 rounded border transition-all text-left flex items-center gap-1.5 ${
                mode === 'drs_actuator'
                  ? 'border-cyan-500 bg-cyan-950/40 text-cyan-300 font-bold'
                  : 'border-surface-border text-ivory-dim hover:text-ivory bg-surface'
              }`}
            >
              <Zap size={11} className={mode === 'drs_actuator' ? 'text-amber-400' : 'text-ivory-dim'} />
              <span>DRS Actuator Studio</span>
            </button>

            <button
              onClick={() => setMode('wake_vortices')}
              className={`px-2.5 py-1.5 rounded border transition-all text-left flex items-center gap-1.5 ${
                mode === 'wake_vortices'
                  ? 'border-cyan-500 bg-cyan-950/40 text-cyan-300 font-bold'
                  : 'border-surface-border text-ivory-dim hover:text-ivory bg-surface'
              }`}
            >
              <Layers size={11} className={mode === 'wake_vortices' ? 'text-cyan-400' : 'text-ivory-dim'} />
              <span>Wake & Vorticity</span>
            </button>
          </div>

          {/* MODE 1: SURFACE PRESSURE COEFFICIENT (Cp) MAPPING */}
          {mode === 'surface_cp' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Total Downforce</span>
                  <div className="text-sm font-bold text-cyan-400 flex items-baseline gap-1">
                    <span>{totalDownforceKG}</span>
                    <span className="text-[9px] text-ivory-dim font-normal">kg @ {speedKMH.toFixed(0)} km/h</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Total Drag: <span className="text-ivory">{totalDragN} N</span>
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Nose Stagnation Point</span>
                  <div className="text-sm font-bold text-amber-400 flex items-baseline gap-1">
                    <span>+{cpStagnationNose.toFixed(2)}</span>
                    <span className="text-[9px] text-ivory-dim font-normal">Cp (Max Pressure)</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Stagnation: <span className="text-ivory">{dynamicPressureQ} Pa</span>
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Roof Suction Peak</span>
                  <div className="text-sm font-bold text-sky-400 flex items-baseline gap-1">
                    <span>{cpRoofApex}</span>
                    <span className="text-[9px] text-ivory-dim font-normal">Cp (Suction)</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Local v: <span className="text-ivory">{(speedMS * 1.25).toFixed(1)} m/s</span>
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Wing Lower Suction</span>
                  <div className="text-sm font-bold text-emerald-400 flex items-baseline gap-1">
                    <span>{cpRearWingUpper}</span>
                    <span className="text-[9px] text-ivory-dim font-normal">Cp (Underwing)</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Downforce Delta: <span className="text-ivory">{(totalDownforceKG * 0.52).toFixed(0)} kg</span>
                  </div>
                </div>
              </div>

              {/* Longitudinal Surface Pressure Profile Diagram */}
              <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                <div className="flex justify-between items-center text-[9px] text-ivory-dim uppercase tracking-wider">
                  <span>Longitudinal Streamline Pressure Profile (Cp Distribution)</span>
                  <span>Free-Stream Airspeed: {speedMS.toFixed(1)} m/s</span>
                </div>

                {/* Pressure Gradient Track Bar */}
                <div className="space-y-1.5 text-[9px]">
                  <div className="flex items-center justify-between text-ivory">
                    <span className="w-24 text-ivory-dim">Front Bumper:</span>
                    <div className="flex-1 mx-2 h-2 rounded bg-surface-elevated overflow-hidden flex">
                      <div className="bg-amber-500 h-full w-[100%]" />
                    </div>
                    <span className="w-14 text-right text-amber-400 font-bold">+{cpStagnationNose.toFixed(2)} Cp</span>
                  </div>

                  <div className="flex items-center justify-between text-ivory">
                    <span className="w-24 text-ivory-dim">Bonnet Flap:</span>
                    <div className="flex-1 mx-2 h-2 rounded bg-surface-elevated overflow-hidden flex">
                      <div className="bg-amber-400 h-full w-[28%]" />
                    </div>
                    <span className="w-14 text-right text-amber-300">+{cpBonnet} Cp</span>
                  </div>

                  <div className="flex items-center justify-between text-ivory">
                    <span className="w-24 text-ivory-dim">Windscreen Base:</span>
                    <div className="flex-1 mx-2 h-2 rounded bg-surface-elevated overflow-hidden flex">
                      <div className="bg-amber-500 h-full w-[72%]" />
                    </div>
                    <span className="w-14 text-right text-amber-400">+{cpWindscreenBase.toFixed(2)} Cp</span>
                  </div>

                  <div className="flex items-center justify-between text-ivory">
                    <span className="w-24 text-ivory-dim">Roof Crown:</span>
                    <div className="flex-1 mx-2 h-2 rounded bg-surface-elevated overflow-hidden flex">
                      <div className="bg-sky-500 h-full w-[58%]" />
                    </div>
                    <span className="w-14 text-right text-sky-400">{cpRoofApex} Cp</span>
                  </div>

                  <div className="flex items-center justify-between text-ivory">
                    <span className="w-24 text-ivory-dim">Rear Wing Suction:</span>
                    <div className="flex-1 mx-2 h-2 rounded bg-surface-elevated overflow-hidden flex">
                      <div className="bg-emerald-500 h-full w-[95%]" />
                    </div>
                    <span className="w-14 text-right text-emerald-400 font-bold">{cpRearWingUpper} Cp</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 2: VENTURI TUNNEL & GROUND EFFECT */}
          {mode === 'venturi_tunnel' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px]">
                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Venturi Floor Suction</span>
                  <div className="text-sm font-bold text-cyan-400 flex items-baseline gap-1">
                    <span>{venturiThroatPressureKPa}</span>
                    <span className="text-[9px] text-ivory-dim font-normal">kPa (Throat)</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Ground Effect: <span className="text-ivory">{underbodyDownforceKG} kg</span>
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Ride Height Sensitivity</span>
                  <div className="text-sm font-bold text-amber-400 flex items-baseline gap-1">
                    <span>{groundClearanceMM}</span>
                    <span className="text-[9px] text-ivory-dim font-normal">mm Clearance</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Porpoising Margin: <span className="text-emerald-400 font-bold">Stable (&gt;22mm)</span>
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border col-span-2 sm:col-span-1">
                  <span className="text-ivory-dim text-[9px] block">Diffuser Expansion Ratio</span>
                  <div className="text-sm font-bold text-emerald-400 flex items-baseline gap-1">
                    <span>1 : 2.45</span>
                    <span className="text-[9px] text-ivory-dim font-normal">Area Ratio</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Diffuser Angle: <span className="text-ivory">11.5° (Attached Flow)</span>
                  </div>
                </div>
              </div>

              {/* Venturi Ground Effect Flow Schematic */}
              <div className="bg-surface p-2.5 rounded border border-surface-border text-[9px] space-y-1.5">
                <div className="flex justify-between text-ivory-dim">
                  <span>Underbody Flow Acceleration</span>
                  <span>Throat Velocity: {(speedMS * 1.45).toFixed(1)} m/s</span>
                </div>
                <div className="h-4 bg-surface-elevated rounded overflow-hidden flex items-center px-2 relative">
                  <div
                    className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-cyan-600/30 via-cyan-400/60 to-emerald-500/30 transition-all duration-150"
                    style={{ width: `${Math.min(100, (speedKMH / 300) * 100)}%` }}
                  />
                  <div className="relative z-10 flex justify-between w-full text-[8px] font-bold text-ivory">
                    <span>Splitter Inflow</span>
                    <span className="text-cyan-200">Venturi Throat (Max Vacuum)</span>
                    <span>Rear Diffuser Exhaust</span>
                  </div>
                </div>
                <p className="text-[8px] text-ivory-dim italic">
                  *Underbody downforce generates minimal induced drag penalty compared to upper-surface wings (L/D &gt; 5.2:1).
                </p>
              </div>
            </div>
          )}

          {/* MODE 3: ACTIVE AERO & CENTER OF PRESSURE */}
          {mode === 'active_aero' && (
            <div className="space-y-3">
              {/* Dynamic State Alert Banner */}
              <div className={`p-2 rounded border text-[10px] flex items-center justify-between ${
                isBrakingHard
                  ? 'border-red-500/60 bg-red-950/30 text-red-200'
                  : hasDRS && speedKMH > 200
                  ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-200'
                  : 'border-cyan-500/60 bg-cyan-950/30 text-cyan-200'
              }`}>
                <div className="flex items-center gap-1.5 font-bold">
                  <Sliders size={13} />
                  <span>{aeroModeLabel}</span>
                </div>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/40 border border-white/10">
                  Wing: {activeWingAngleDeg}°
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Wing Flap Incline</span>
                  <div className="text-sm font-bold text-cyan-400">
                    {activeWingAngleDeg}°
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    {activeWingAngleDeg <= 4
                      ? 'DRS Mode'
                      : activeWingAngleDeg >= 30
                      ? 'Airbrake Attack'
                      : 'Cruise Downforce'}
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Dynamic Drag (Cd)</span>
                  <div className="text-sm font-bold text-amber-400 flex items-baseline gap-1">
                    <span>{dynamicCd}</span>
                    <span className={`text-[9px] font-normal ${
                      cdPctChange > 0 ? 'text-rose-400' : cdPctChange < 0 ? 'text-emerald-400' : 'text-ivory-dim'
                    }`}>
                      {cdPctChange >= 0 ? `+${cdPctChange}%` : `${cdPctChange}%`}
                    </span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Base: {cdBase} Cd
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Center of Pressure</span>
                  <div className="text-sm font-bold text-amber-400">
                    {copFrontPct}% F / {copRearPct}% R
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    {parseFloat(copFrontPct) < 35 ? 'Rear Downforce Biased' : 'Neutral Aero Stability'}
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Airbrake Retarder Force</span>
                  <div className={`text-sm font-bold ${airbrakeRetardN > 0 ? 'text-rose-400' : 'text-ivory-dim'}`}>
                    {airbrakeRetardN > 0 ? `${airbrakeRetardN} N` : '0 N (Stowed)'}
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    {airbrakeRetardN > 0 ? `${airbrakeRetardG} G Decel` : 'Baseline Trim'}
                  </div>
                </div>
              </div>

              {/* Interactive Aerodynamic Polar Lift/Drag Curve */}
              <AeroPolarCurve />

              {/* Real-time Closures Drag & Ground Effect Telemetry Strip */}
              <div className="p-2 rounded bg-surface/60 border border-surface-border text-[9px] grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div>
                  <span className="text-ivory-dim block">Hydraulic Stance:</span>
                  <span className="text-emerald-400 font-bold uppercase">
                    {closures.rideHeightMode} ({closures.rideHeightOffsetMM > 0 ? '+' : ''}{closures.rideHeightOffsetMM}mm)
                  </span>
                </div>
                <div>
                  <span className="text-ivory-dim block">Coachwork Drag Delta:</span>
                  <span className={(doorsDeltaCd + bonnetDeltaCd + decklidDeltaCd) > 0 ? 'text-rose-400 font-bold' : 'text-ivory'}>
                    +{(doorsDeltaCd + bonnetDeltaCd + decklidDeltaCd).toFixed(3)} Cd
                  </span>
                </div>
                <div>
                  <span className="text-ivory-dim block">Aero Downforce Multiplier:</span>
                  <span className="text-cyan-400 font-bold">
                    {(downforceWingMultiplier * downforceHeightMultiplier).toFixed(2)}x
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* MODE 4: WAKE, VORTICITY & DOWNWASH */}
          {mode === 'wake_vortices' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px]">
                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Turbulent Kinetic Energy</span>
                  <div className="text-sm font-bold text-cyan-400 flex items-baseline gap-1">
                    <span>{turbulentKineticEnergyJouleKG}</span>
                    <span className="text-[9px] text-ivory-dim font-normal">J/kg (Wake k)</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Boundary Layer: <span className="text-ivory">Attached</span>
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border">
                  <span className="text-ivory-dim text-[9px] block">Downwash Angle</span>
                  <div className="text-sm font-bold text-sky-400 flex items-baseline gap-1">
                    <span>{downwashAngleDeg}°</span>
                    <span className="text-[9px] text-ivory-dim font-normal">Deflection (&epsilon;)</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Diffuser Plume Scavenge
                  </div>
                </div>

                <div className="bg-surface p-2 rounded border border-surface-border col-span-2 sm:col-span-1">
                  <span className="text-ivory-dim text-[9px] block">Trailing Tip Vortices</span>
                  <div className="text-sm font-bold text-emerald-400 flex items-baseline gap-1">
                    <span>&Gamma; = {(speedMS * 0.42).toFixed(1)}</span>
                    <span className="text-[9px] text-ivory-dim font-normal">m&sup2;/s Circulation</span>
                  </div>
                  <div className="text-[9px] text-ivory-dim mt-0.5">
                    Endplate Vortex Shedding
                  </div>
                </div>
              </div>

              <div className="bg-surface p-2.5 rounded border border-surface-border text-[9px] space-y-1">
                <span className="text-ivory-dim block uppercase">CFD Telemetry Diagnostics</span>
                <p className="text-ivory">
                  High-speed vortex shed frequency: <span className="text-cyan-400 font-bold">{(speedMS * 2.8).toFixed(1)} Hz</span>. Downwash airflow from the swan-neck rear wing interacts constructively with underbody diffuser exhaust, preventing flow stall across yaw angles up to &plusmn;12°.
                </p>
              </div>
            </div>
          )}

          {/* MODE 5: DRS & HYDRAULIC ACTUATOR KINEMATICS STUDIO (ADS-2026 CH 10/12) */}
          {mode === 'drs_actuator' && (
            <div className="space-y-3">
              {/* Studio Header & Real-time Metrics Banner */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      ACTIVE AERO DRS & HYDRAULIC ACTUATOR KINEMATICS STUDIO (ADS-2026 CH 10/12)
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Dual Electro-Hydraulic Servo Pylons, Aerodynamic Air Load, Flap Slew Kinematics, Front Diffuser Sync & DRS Permissibility Envelope
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[8.5px] flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-bold border ${
                        drsActuatorData.aeroMode === 'DRS_LOW_DRAG'
                          ? 'bg-emerald-950/40 text-emerald-400 border-emerald-500/40'
                          : drsActuatorData.aeroMode === 'AIRBRAKE_RETARD'
                          ? 'bg-rose-950/40 text-rose-400 border-rose-500/40 animate-pulse'
                          : drsActuatorData.aeroMode === 'MAX_DOWNFORCE'
                          ? 'bg-cyan-950/40 text-cyan-400 border-cyan-500/40'
                          : 'bg-surface-elevated text-titanium border-surface-border'
                      }`}
                    >
                      {drsActuatorData.aeroMode.replace(/_/g, ' ')} ({drsActuatorData.flapAngleDeg}°)
                    </span>

                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-surface-elevated border border-surface-border text-cyan-400">
                      Stroke: {drsActuatorData.strokeMm} mm ({drsActuatorData.strokePct}%)
                    </span>

                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-surface-elevated border border-surface-border text-amber-400">
                      Hydraulic: {drsActuatorData.hydraulicPressureBar} bar
                    </span>

                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-surface-elevated border border-surface-border text-emerald-400">
                      Downforce: {drsActuatorData.flapDownforceN} N
                    </span>

                    <span
                      className={`px-2 py-0.5 rounded font-mono font-bold border ${
                        drsActuatorData.drsPermissible
                          ? 'bg-emerald-950/40 text-emerald-400 border-emerald-500/40'
                          : 'bg-amber-950/40 text-amber-400 border-amber-500/40'
                      }`}
                    >
                      {drsActuatorData.drsPermissible ? 'DRS: PERMITTED' : 'DRS: INHIBITED'}
                    </span>
                  </div>
                </div>

                {/* Interactive Controls & Flight Envelope Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 text-[8.5px]">
                  {/* 1. Wing Flap Angle Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Wing Flap Pitch</span>
                      <span className="text-cyan-400 font-bold font-mono">{drsActuatorData.flapAngleDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="38"
                      step="0.5"
                      value={actuatorFlapDeg}
                      onChange={(e) => setActuatorFlapDeg(parseFloat(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setActuatorFlapDeg(0)} className="text-emerald-400 font-bold">DRS (0°)</button>
                      <button onClick={() => setActuatorFlapDeg(14)} className="hover:text-ivory">Track (14°)</button>
                      <button onClick={() => setActuatorFlapDeg(24)} className="hover:text-ivory">Max (24°)</button>
                      <button onClick={() => setActuatorFlapDeg(34)} className="text-rose-400 font-bold">Airbrake (34°)</button>
                    </div>
                  </div>

                  {/* 2. Free-Stream Airspeed */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Airspeed (v)</span>
                      <span className="text-ivory font-bold font-mono">{actuatorSpeedKMH} km/h</span>
                    </div>
                    <input
                      type="range"
                      min="80"
                      max="320"
                      step="5"
                      value={actuatorSpeedKMH}
                      onChange={(e) => setActuatorSpeedKMH(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setActuatorSpeedKMH(100)} className="hover:text-ivory">100 (Gate)</button>
                      <button onClick={() => setActuatorSpeedKMH(200)} className="hover:text-ivory">200</button>
                      <button onClick={() => setActuatorSpeedKMH(250)} className="text-titanium font-bold underline">250</button>
                      <button onClick={() => setActuatorSpeedKMH(296)} className="text-cyan-400 font-bold">296 (Vmax)</button>
                    </div>
                  </div>

                  {/* 3. Lateral Acceleration */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Lateral Cornering</span>
                      <span className="text-amber-400 font-bold font-mono">{actuatorLateralG.toFixed(2)} G</span>
                    </div>
                    <input
                      type="range"
                      min="-1.5"
                      max="1.5"
                      step="0.05"
                      value={actuatorLateralG}
                      onChange={(e) => setActuatorLateralG(parseFloat(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setActuatorLateralG(0.0)} className="text-emerald-400 underline">Straight (0G)</button>
                      <button onClick={() => setActuatorLateralG(0.20)} className="hover:text-ivory">Mild (0.2G)</button>
                      <button onClick={() => setActuatorLateralG(0.65)} className="text-amber-400">Turn (0.65G)</button>
                      <button onClick={() => setActuatorLateralG(1.20)} className="text-rose-400">Peak (1.2G)</button>
                    </div>
                  </div>

                  {/* 4. Throttle / Braking Regime */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Throttle / Decel</span>
                      <span className="text-emerald-400 font-bold font-mono">
                        {actuatorBrakingDecelG < -0.1 ? `${actuatorBrakingDecelG} G Brk` : `${actuatorThrottlePct}% WOT`}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 pt-0.5">
                      <button
                        onClick={() => {
                          setActuatorThrottlePct(100);
                          setActuatorBrakingDecelG(0.0);
                        }}
                        className={`py-1 text-center rounded border transition-all text-[7.5px] ${
                          actuatorThrottlePct === 100 && actuatorBrakingDecelG === 0
                            ? 'bg-titanium text-background font-bold border-titanium'
                            : 'bg-surface border-surface-border text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        WOT (100%)
                      </button>
                      <button
                        onClick={() => {
                          setActuatorThrottlePct(70);
                          setActuatorBrakingDecelG(0.0);
                        }}
                        className={`py-1 text-center rounded border transition-all text-[7.5px] ${
                          actuatorThrottlePct === 70
                            ? 'bg-titanium text-background font-bold border-titanium'
                            : 'bg-surface border-surface-border text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        Part Throttle
                      </button>
                      <button
                        onClick={() => {
                          setActuatorThrottlePct(0);
                          setActuatorBrakingDecelG(-0.35);
                        }}
                        className={`py-1 text-center rounded border transition-all text-[7.5px] ${
                          actuatorBrakingDecelG === -0.35
                            ? 'bg-titanium text-background font-bold border-titanium'
                            : 'bg-surface border-surface-border text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        Trail Brk (-0.35G)
                      </button>
                      <button
                        onClick={() => {
                          setActuatorThrottlePct(0);
                          setActuatorBrakingDecelG(-1.2);
                          setActuatorFlapDeg(34);
                        }}
                        className={`py-1 text-center rounded border transition-all text-[7.5px] ${
                          actuatorBrakingDecelG === -1.2
                            ? 'bg-rose-900/60 text-rose-200 font-bold border-rose-500'
                            : 'bg-surface border-surface-border text-rose-400 hover:text-rose-200'
                        }`}
                      >
                        Airbrake (-1.2G)
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2D Swan-Neck Upright & Actuator Kinematic Schematic */}
                <div className="bg-surface-elevated p-3 rounded border border-surface-border/60 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase text-[9px] flex items-center gap-1.5">
                      <Wind size={12} className="text-cyan-400" />
                      Swan-Neck Top-Mount Pylon & Electro-Hydraulic Flap Linkage Cross-Section
                    </span>
                    <span className="text-[8px] text-ivory-dim font-mono">
                      Pivot Hinge (X:380, Y:110) · Slew Rate: 150°/s · Full Slew: {drsActuatorData.slewTimeMs} ms
                    </span>
                  </div>

                  <div className="w-full flex justify-center bg-black/40 rounded p-3 border border-surface-border/40 overflow-x-auto">
                    <svg
                      viewBox="0 0 620 260"
                      className="w-full max-w-[600px] h-auto select-none font-mono text-[9px]"
                    >
                      <defs>
                        <pattern id="actuatorGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#ffffff08" strokeWidth="0.5" />
                        </pattern>
                        {/* Streamline gradient */}
                        <linearGradient id="streamlineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.2" />
                          <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.8" />
                          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.1" />
                        </linearGradient>
                      </defs>
                      <rect width="620" height="260" fill="url(#actuatorGrid)" />

                      {/* Free-stream Airflow Velocity Vectors (Left -> Right) */}
                      {[40, 80, 120, 160, 200].map((yStream, idx) => (
                        <g key={`stream-${idx}`}>
                          <line x1="20" y1={yStream} x2="140" y2={yStream} stroke="url(#streamlineGrad)" strokeWidth="1.5" strokeDasharray="6,4" />
                          <polygon points={`140,${yStream} 134,${yStream-3} 134,${yStream+3}`} fill="#38bdf8" fillOpacity="0.6" />
                        </g>
                      ))}
                      <text x="30" y="25" fill="#38bdf8" fontSize="8" fontWeight="bold">
                        FREE-STREAM AIRFLOW ({actuatorSpeedKMH} KM/H, q = {drsActuatorData.dynamicPressureQPa} Pa)
                      </text>

                      {/* 1. Swan-Neck Top-Mount Carbon Upright Pylon */}
                      {/* Mounts from above to leave the lower high-vacuum suction face undisturbed */}
                      <path
                        d="M 180 240 C 200 180, 230 40, 310 35 C 360 30, 420 50, 430 85 L 390 85 C 380 65, 340 55, 305 60 C 255 65, 230 180, 210 240 Z"
                        fill="#0f172a"
                        stroke="#475569"
                        strokeWidth="1.5"
                      />
                      <text x="215" y="215" fill="#64748b" fontSize="7" transform="rotate(-65 215 215)">
                        SWAN-NECK CARBON PYLON
                      </text>

                      {/* 2. Fixed Main Aerofoil Profile */}
                      {/* Leading edge at X:150, trailing edge at X:360, cambered aerofoil */}
                      <path
                        d="M 160 135 C 220 115, 300 115, 360 130 C 330 155, 240 160, 160 135 Z"
                        fill="#1e293b"
                        stroke="#94a3b8"
                        strokeWidth="1.5"
                      />
                      {/* High-vacuum lower suction text */}
                      <text x="250" y="152" fill="#38bdf8" fontSize="7" textAnchor="middle">
                        HIGH-VACUUM SUCTION (LOWER FACE)
                      </text>

                      {/* 3. Hydraulic Actuator Cylinder Body inside Pylon */}
                      <rect x="330" y="55" width="44" height="22" rx="3" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1" />
                      {/* Hydraulic fluid fill indicator */}
                      <rect
                        x="332"
                        y="57"
                        width="20"
                        height="18"
                        rx="2"
                        fill={drsActuatorData.hydraulicPressureBar > 80 ? '#ef4444' : '#f97316'}
                        opacity="0.85"
                      />
                      <text x="352" y="70" fill="#cbd5e1" fontSize="6.5" textAnchor="middle" fontWeight="bold">
                        {drsActuatorData.hydraulicPressureBar} BAR
                      </text>

                      {/* 4. Actuator Piston Pushrod & Linkage Kinematics */}
                      {(() => {
                        // Flap pivot at X:380, Y:125
                        const pivotX = 380;
                        const pivotY = 125;
                        const flapAngleRad = (drsActuatorData.flapAngleDeg * Math.PI) / 180;

                        // Linear stroke displacement
                        const strokePx = (drsActuatorData.strokeMm / 48) * 28;
                        const pushrodEndX = 374 + strokePx * 0.4;
                        const pushrodEndY = 66 + strokePx * 0.8;

                        // Flap geometry rotated by flapAngleRad
                        // Flap length: 110px
                        const flapEndX = pivotX + Math.cos(-flapAngleRad) * 110;
                        const flapEndY = pivotY + Math.sin(-flapAngleRad) * 110;

                        // Upper aerofoil thickness profile points
                        const flapUpperX = pivotX + Math.cos(-flapAngleRad + 0.18) * 105;
                        const flapUpperY = pivotY + Math.sin(-flapAngleRad + 0.18) * 105;

                        return (
                          <g>
                            {/* Extending Piston Pushrod */}
                            <line x1="360" y1="66" x2={pushrodEndX} y2={pushrodEndY} stroke="#e2e8f0" strokeWidth="3.5" strokeLinecap="round" />

                            {/* Bellcrank Linkage Arm connecting pushrod to flap root */}
                            <line x1={pushrodEndX} y1={pushrodEndY} x2={pivotX} y2={pivotY} stroke="#94a3b8" strokeWidth="2.5" strokeDasharray="3,2" />
                            <circle cx={pushrodEndX} cy={pushrodEndY} r="3.5" fill="#38bdf8" stroke="#0284c7" strokeWidth="1" />

                            {/* Rotating Upper Active Flap */}
                            <path
                              d={`M ${pivotX} ${pivotY} Q ${pivotX + (flapUpperX - pivotX)*0.5} ${pivotY + (flapUpperY - pivotY)*0.5 - 6} ${flapUpperX} ${flapUpperY} L ${flapEndX} ${flapEndY} Z`}
                              fill={drsActuatorData.aeroMode === 'AIRBRAKE_RETARD' ? '#991b1b' : drsActuatorData.aeroMode === 'DRS_LOW_DRAG' ? '#065f46' : '#0369a1'}
                              stroke={drsActuatorData.aeroMode === 'AIRBRAKE_RETARD' ? '#f87171' : drsActuatorData.aeroMode === 'DRS_LOW_DRAG' ? '#34d399' : '#38bdf8'}
                              strokeWidth="2"
                            />

                            {/* Pivot Pin Bearing */}
                            <circle cx={pivotX} cy={pivotY} r="5" fill="#f8fafc" stroke="#475569" strokeWidth="1.5" />
                            <circle cx={pivotX} cy={pivotY} r="2" fill="#0f172a" />
                            <text x={pivotX} y={pivotY + 14} textAnchor="middle" fill="#94a3b8" fontSize="7">
                              PIVOT HINGE
                            </text>

                            {/* Aerodynamic Force Vectors reacting on the flap */}
                            {/* Downforce Vector Arrow (Downwards) */}
                            {drsActuatorData.flapDownforceN > 200 && (
                              <g>
                                <line
                                  x1={pivotX + 50}
                                  y1={pivotY}
                                  x2={pivotX + 50}
                                  y2={pivotY + Math.min(70, drsActuatorData.flapDownforceN * 0.02)}
                                  stroke="#38bdf8"
                                  strokeWidth="2.5"
                                />
                                <polygon
                                  points={`${pivotX + 50},${pivotY + Math.min(70, drsActuatorData.flapDownforceN * 0.02)} ${pivotX + 46},${pivotY + Math.min(70, drsActuatorData.flapDownforceN * 0.02) - 6} ${pivotX + 54},${pivotY + Math.min(70, drsActuatorData.flapDownforceN * 0.02) - 6}`}
                                  fill="#38bdf8"
                                />
                                <text x={pivotX + 56} y={pivotY + 35} fill="#38bdf8" fontSize="7.5" fontWeight="bold">
                                  L: {drsActuatorData.flapDownforceN} N
                                </text>
                              </g>
                            )}

                            {/* Drag Vector Arrow (Rearwards / Right) */}
                            {drsActuatorData.flapDragN > 80 && (
                              <g>
                                <line
                                  x1={pivotX + 50}
                                  y1={pivotY - 15}
                                  x2={pivotX + 50 + Math.min(70, drsActuatorData.flapDragN * 0.035)}
                                  y2={pivotY - 15}
                                  stroke="#ef4444"
                                  strokeWidth="2.5"
                                />
                                <polygon
                                  points={`${pivotX + 50 + Math.min(70, drsActuatorData.flapDragN * 0.035)},${pivotY - 15} ${pivotX + 50 + Math.min(70, drsActuatorData.flapDragN * 0.035) - 6},${pivotY - 19} ${pivotX + 50 + Math.min(70, drsActuatorData.flapDragN * 0.035) - 6},${pivotY - 11}`}
                                  fill="#ef4444"
                                />
                                <text x={pivotX + 55} y={pivotY - 20} fill="#ef4444" fontSize="7.5" fontWeight="bold">
                                  D: {drsActuatorData.flapDragN} N
                                </text>
                              </g>
                            )}

                            {/* In Airbrake Mode: Draw stagnation air turbulence behind flap */}
                            {drsActuatorData.aeroMode === 'AIRBRAKE_RETARD' && (
                              <g opacity="0.75">
                                <path
                                  d={`M ${flapUpperX + 10} ${flapUpperY} Q ${flapUpperX + 50} ${flapUpperY - 30} ${flapUpperX + 90} ${flapUpperY + 10} Q ${flapUpperX + 60} ${flapUpperY + 50} ${flapUpperX + 20} ${flapUpperY + 30}`}
                                  fill="none"
                                  stroke="#ef4444"
                                  strokeWidth="1.5"
                                  strokeDasharray="4,3"
                                />
                                <text x={flapUpperX + 50} y={flapUpperY - 35} fill="#f87171" fontSize="7" textAnchor="middle">
                                  MASSIVE AIRBRAKE DRAG WAKE ({drsActuatorData.airbrakeDecelG}G)
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })()}
                    </svg>
                  </div>
                </div>

                {/* Analytical Telemetry Panels */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[8.5px]">
                  {/* Panel 1: Hydraulic Actuator Kinematics */}
                  <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                    <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                      Actuator Kinematics & Slew
                    </span>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Cylinder Piston Bore:</span>
                      <span className="font-mono text-ivory font-bold">Ø22.0 mm (Dual-Acting)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Linear Stroke Travel:</span>
                      <span className="font-mono text-cyan-400 font-bold">{drsActuatorData.strokeMm} mm / 48 mm ({drsActuatorData.strokePct}%)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Hydraulic Pressure:</span>
                      <span className="font-mono text-amber-400 font-bold">{drsActuatorData.hydraulicPressureBar} bar ({drsActuatorData.hydraulicPressurePsi} PSI)</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-ivory-dim">Slew Rate / Response:</span>
                      <span className="font-mono text-emerald-400 font-bold">{drsActuatorData.slewRateDegPerSec}°/s ({drsActuatorData.slewTimeMs} ms)</span>
                    </div>
                  </div>

                  {/* Panel 2: Aerodynamic Load & Retardation */}
                  <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                    <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                      Aerodynamic Force Reaction
                    </span>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Dynamic Pressure (q):</span>
                      <span className="font-mono text-ivory font-bold">{drsActuatorData.dynamicPressureQPa} Pa</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Flap Downforce (L):</span>
                      <span className="font-mono text-cyan-400 font-bold">{drsActuatorData.flapDownforceN} N ({Math.round(drsActuatorData.flapDownforceN / 9.81)} kg)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Flap Drag (D):</span>
                      <span className="font-mono text-rose-400 font-bold">{drsActuatorData.flapDragN} N</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-ivory-dim">Lift-to-Drag / Decel:</span>
                      <span className="font-mono text-emerald-400 font-bold">L/D: {drsActuatorData.liftToDragRatio} · {drsActuatorData.airbrakeDecelG}G Decel</span>
                    </div>
                  </div>

                  {/* Panel 3: DRS Gate & Front Diffuser Sync */}
                  <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                    <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                      DRS Gate & Front Sync
                    </span>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">DRS Envelope Status:</span>
                      <span className={`font-mono font-bold ${drsActuatorData.drsPermissible ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {drsActuatorData.drsPermissible ? 'Permitted (Clear)' : 'Inhibited'}
                      </span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Gate Condition:</span>
                      <span className="font-mono text-ivory text-[7.5px] truncate max-w-[130px]" title={drsActuatorData.drsInhibitReason || 'All flight parameters within DRS safe window'}>
                        {drsActuatorData.drsInhibitReason || 'All Safe'}
                      </span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Front Active Diffuser:</span>
                      <span className="font-mono text-cyan-400 font-bold">{drsActuatorData.frontDiffuserAngleDeg}° (Synced)</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-ivory-dim">Aero Balance Margin:</span>
                      <span className="font-mono text-emerald-400 font-bold">Stable (39.5% CoP)</span>
                    </div>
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
