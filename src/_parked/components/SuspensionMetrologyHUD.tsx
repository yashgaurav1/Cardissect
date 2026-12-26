'use client';

import React, { useState, useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useVehicleStore } from '../stores/vehicleStore';
import benchmarkVehicle from '../data/vehicles/porsche-911-gt3-rs-992.json';
import { calculateBrakeHydraulicClamping } from '../simulation/brakeHydraulicsDynamics';
import {
  calculateRearAxleSteeringKinematics,
  RASDynamicsResult,
  RASManeuverScenario,
  OEM_GT3RS_WHEELBASE_M,
  OEM_GT3RS_MAX_RAS_DEG,
  MAX_ACTUATOR_STROKE_MM,
} from '../simulation/rearAxleSteeringKinematics';
import {
  calculateDamperDynoDynamics,
  DamperDynoResult,
  DamperCalibrationMode,
  DamperAxle,
  PASM_PRESET_SETTINGS,
  OEM_GT3RS_PISTON_DIA_MM,
  OEM_GT3RS_ROD_DIA_MM,
  OEM_GT3RS_GAS_PRECHARGE_BAR,
} from '../simulation/damperDynoDynamics';
import {
  calculateAeroBalance,
  generateAeroSpeedSweep,
  AeroBalanceResult,
  AERO_CIRCUIT_PRESETS,
  AeroPreset,
  PORSCHE_992_GT3_RS_AERO_CONSTANTS,
} from '../simulation/aeroBalanceDynamics';
import {
  calculateKammFrictionCircle,
  generateKammEllipsePoints,
  KammFrictionCircleResult,
  KAMM_MOTORSPORT_PRESETS,
  KammPreset,
  TIRE_COMPOUND_PRESETS,
} from '../simulation/kammFrictionCircleDynamics';
import {
  calculateChassisTorsion,
  ChassisTorsionResult,
  CHASSIS_TORSION_PRESETS,
  DEFAULT_992_GT3_RS_ROLL_CAGE,
  DEFAULT_BASE_MONOCOQUE_KNM_DEG,
} from '../simulation/chassisTorsionDynamics';
import {
  calculateEPASSteeringDynamics,
  EPASCalculationResult,
  EPAS_PRESETS,
  EPAS_CONSTANTS,
} from '../simulation/epasSteeringDynamics';
import { Sliders, Gauge, Activity, Crosshair, ChevronDown, ChevronUp, Info, HelpCircle, Wind, Zap, Layers, TrendingUp, Disc, Target } from 'lucide-react';

export type SuspensionHUDMode = 'kinematics' | 'pacejka' | 'alignment' | 'anti_geometry' | 'roll_arb' | 'kingpin_scrub' | 'ackermann' | 'brake_thermal' | 'brake_hydraulics' | 'rear_steer' | 'differential' | 'damper_dyno' | 'aero_balance' | 'kamm_circle' | 'chassis_torsion' | 'epas_steering';

export function SuspensionMetrologyHUD() {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [mode, setMode] = useState<SuspensionHUDMode>('kinematics');
  const [selectedCorner, setSelectedCorner] = useState<'FL' | 'FR' | 'RL' | 'RR'>('FL');
  const [antiGeomAccelG, setAntiGeomAccelG] = useState<number | null>(null);
  const [frontArbSetting, setFrontArbSetting] = useState<'soft' | 'medium' | 'stiff' | 'track'>('medium');
  const [rearArbSetting, setRearArbSetting] = useState<'soft' | 'medium' | 'stiff' | 'track'>('medium');
  const [manualLateralG, setManualLateralG] = useState<number | null>(null);

  // Kingpin & Scrub Radius state
  const [kpiAngleDeg, setKpiAngleDeg] = useState<number>(11.5);
  const [casterAngleDeg, setCasterAngleDeg] = useState<number>(8.5);
  const [wheelOffsetETMM, setWheelOffsetETMM] = useState<number>(45);
  const [brakingImbalanceN, setBrakingImbalanceN] = useState<number>(1500);

  // Ackermann Steering Geometry state
  const [ackermannPct, setAckermannPct] = useState<number>(65);
  const [manualSteerWheelAngle, setManualSteerWheelAngle] = useState<number | null>(null);

  // Brake Thermal Dissipation state
  const [initialBrakeSpeedKMH, setInitialBrakeSpeedKMH] = useState<number>(220);
  const [finalBrakeSpeedKMH, setFinalBrakeSpeedKMH] = useState<number>(60);
  const [rotorMaterial, setRotorMaterial] = useState<'carbon_ceramic' | 'cast_iron'>('carbon_ceramic');
  const [initialRotorTempC, setInitialRotorTempC] = useState<number>(220);
  const [brakingLapsCount, setBrakingLapsCount] = useState<number>(1);

  // Active Rear-Axle Steering (4WS / RAS) state
  const [rasScenario, setRasScenario] = useState<RASManeuverScenario>('HAIRPIN_AGILITY');
  const [rasView, setRasView] = useState<'plan_view' | 'actuator_cad'>('plan_view');
  const [manualRasSpeedKMH, setManualRasSpeedKMH] = useState<number | null>(null);
  const [maxRasAngleDeg, setMaxRasAngleDeg] = useState<number>(2.0);

  // Limited-Slip Differential (LSD) state
  const [lsdThrottlePct, setLsdThrottlePct] = useState<number>(80);
  const [lsdBrakingG, setLsdBrakingG] = useState<number>(0);
  const [lsdAccelRamp, setLsdAccelRamp] = useState<number>(45);
  const [lsdDecelRamp, setLsdDecelRamp] = useState<number>(65);
  const [lsdPreloadNm, setLsdPreloadNm] = useState<number>(80);

  // Damper Force-Velocity (F vs v) Dyno state (ADS-2026 Ch. 45 - PASM 4-Way)
  const [damperCalibrationMode, setDamperCalibrationMode] = useState<DamperCalibrationMode>('TRACK_NORDSCHLEIFE');
  const [damperSelectedAxle, setDamperSelectedAxle] = useState<DamperAxle>('FRONT');
  const [damperCompDial, setDamperCompDial] = useState<number>(-1);
  const [damperRebDial, setDamperRebDial] = useState<number>(+1);
  const [damperView, setDamperView] = useState<'dyno_curve' | 'damper_cad'>('dyno_curve');
  const [damperFluidTempC, setDamperFluidTempC] = useState<number>(65);
  const [damperTrimMode, setDamperTrimMode] = useState<'street' | 'sport' | 'track' | 'wet'>('track');
  const [manualDamperVelocity, setManualDamperVelocity] = useState<number | null>(null);

  // Aerodynamic Center of Pressure (CoP) & Aero Balance state
  const [manualAeroSpeed, setManualAeroSpeed] = useState<number | null>(null);
  const [manualWingFlapDeg, setManualWingFlapDeg] = useState<number | null>(null);
  const [manualPitchDeg, setManualPitchDeg] = useState<number | null>(null);
  const [aeroView, setAeroView] = useState<'side_elevation' | 'airspeed_sweep'>('side_elevation');
  const [aeroPreset, setAeroPreset] = useState<string>('custom');
  const [aeroDrsManual, setAeroDrsManual] = useState<boolean | null>(null);

  // Kamm's Friction Circle state
  const [kammSlipAngle, setKammSlipAngle] = useState<number>(3.5);
  const [kammSlipRatio, setKammSlipRatio] = useState<number>(-6.5);
  const [kammNormalLoad, setKammNormalLoad] = useState<number>(6800);
  const [kammTireMu, setKammTireMu] = useState<number>(1.45);
  const [kammView, setKammView] = useState<'friction_ellipse' | 'contact_patch'>('friction_ellipse');
  const [kammSelectedPreset, setKammSelectedPreset] = useState<string>('trail_braking_entry');
  const [kammTireTempC, setKammTireTempC] = useState<number>(88);
  const [kammTirePressureBar, setKammTirePressureBar] = useState<number>(2.1);
  const [kammLiveTelemetryMode, setKammLiveTelemetryMode] = useState<boolean>(false);

  // Brake Caliper Hydraulic Line Pressure & Piston Clamping state
  const [brakePedalForceN, setBrakePedalForceN] = useState<number>(450);
  const [brakeBiasRatio, setBrakeBiasRatio] = useState<number>(0.625);
  const [brakeBoosterRatio, setBrakeBoosterRatio] = useState<number>(4.2);
  const [masterCylBoreMm, setMasterCylBoreMm] = useState<number>(25.4);
  const [caliperFluidTempC, setCaliperFluidTempC] = useState<number>(155);

  // Chassis Torsional Rigidity & Roll Cage Triangulation state (ADS-2026 Ch. 10)
  const [torsionView, setTorsionView] = useState<'cad_twist' | 'stiffness_curve'>('cad_twist');
  const [torsionPresetId, setTorsionPresetId] = useState<string>('flugplatz_curb_strike');
  const [torsionLiveMode, setTorsionLiveMode] = useState<boolean>(true);
  const [manualChassisLatG, setManualChassisLatG] = useState<number>(1.25);
  const [manualCurbImpulseN, setManualCurbImpulseN] = useState<number>(9200);
  const [manualRollCageEnabled, setManualRollCageEnabled] = useState<boolean>(true);
  const [manualExternalTorqueKNm, setManualExternalTorqueKNm] = useState<number | null>(null);

  // EPAS Steering Dynamics & Aligning Road-Feel state (ADS-2026 Ch. 45)
  const [epasView, setEpasView] = useState<'cad_schematic' | 'aligning_dyno'>('cad_schematic');
  const [epasPresetId, setEpasPresetId] = useState<string>('apex_trail_braking');
  const [epasLiveMode, setEpasLiveMode] = useState<boolean>(true);
  const [manualHandwheelAngleDeg, setManualHandwheelAngleDeg] = useState<number>(85);
  const [manualHandwheelTorqueNm, setManualHandwheelTorqueNm] = useState<number>(4.8);
  const [manualVehicleSpeedKmh, setManualVehicleSpeedKmh] = useState<number>(140);
  const [manualLateralGForce, setManualLateralGForce] = useState<number>(1.45);
  const [manualFrontSlipDeg, setManualFrontSlipDeg] = useState<number>(4.8);
  const [epasAssistMode, setEpasAssistMode] = useState<'comfort' | 'sport' | 'track_attack'>('track_attack');

  const { telemetry, timelineT } = useSimulationStore();
  const { vehicleData, closures, setClosure } = useVehicleStore();
  const currentVehicle = vehicleData || (benchmarkVehicle as any);

  const rideHeightOffsetMM = closures.rideHeightOffsetMM || 0;
  const manualSteerDeg = closures.steeringLock || 0;
  const steerAngleDeg = Math.abs(telemetry.steeringAngleDeg || 0) > 0.1 ? telemetry.steeringAngleDeg : manualSteerDeg;

  // Primary vehicle dimensions & mass metrics
  const massKg = currentVehicle.mass.curbWeightDIN_KG.value ?? 1450;
  const wheelbaseM = (currentVehicle.dimensions.wheelbaseMM.value ?? 2700) / 1000;
  const trackFrontM = (currentVehicle.dimensions.trackFrontMM.value ?? 1600) / 1000;
  const trackRearM = (currentVehicle.dimensions.trackRearMM.value ?? 1600) / 1000;
  const frontDist = (currentVehicle.mass.weightDistributionFront.value ?? 45) / 100;
  const rearDist = 1 - frontDist;

  // Static corner masses (kg)
  const massFL = (massKg * frontDist) / 2;
  const massFR = (massKg * frontDist) / 2;
  const massRL = (massKg * rearDist) / 2;
  const massRR = (massKg * rearDist) / 2;

  // CG Height estimation (supercars ~0.45m, sedans/SUVs ~0.55m)
  const cgHeightM = currentVehicle.category === 'ultra-luxury' ? 0.58 : 0.44;

  // Longitudinal & lateral load transfers (N)
  // Longitudinal load transfer: dFz_long = (m * ax * h_cg) / L
  const accelG = telemetry.accelG ?? 0;
  const lateralG = telemetry.lateralG ?? 0;
  const speedKMH = telemetry.speedKMH ?? 0;
  const speedMS = speedKMH / 3.6;

  const longLoadTransferN = (massKg * accelG * 9.81 * cgHeightM) / wheelbaseM;
  const latLoadTransferFrontN = (massKg * frontDist * lateralG * 9.81 * cgHeightM) / trackFrontM;
  const latLoadTransferRearN = (massKg * rearDist * lateralG * 9.81 * cgHeightM) / trackRearM;

  // Aerodynamic downforce contribution per axle
  const cdA = (currentVehicle.aerodynamics.dragCoefficientCd.value ?? 0.32) * (currentVehicle.aerodynamics.frontalAreaM2.value ?? 2.1);
  const clA = (currentVehicle.aerodynamics.downforceMaxKG?.value ?? 150) > 0 ? 0.65 : 0.25;
  const totalDownforceN = 0.5 * 1.225 * clA * (speedMS * speedMS);
  const downforceFrontN = totalDownforceN * (frontDist * 0.95);
  const downforceRearN = totalDownforceN - downforceFrontN;

  // Normal loads per corner Fz (N)
  const fzFL = Math.max(200, massFL * 9.81 - (longLoadTransferN / 2) - latLoadTransferFrontN + (downforceFrontN / 2));
  const fzFR = Math.max(200, massFR * 9.81 - (longLoadTransferN / 2) + latLoadTransferFrontN + (downforceFrontN / 2));
  const fzRL = Math.max(200, massRL * 9.81 + (longLoadTransferN / 2) - latLoadTransferRearN + (downforceRearN / 2));
  const fzRR = Math.max(200, massRR * 9.81 + (longLoadTransferN / 2) + latLoadTransferRearN + (downforceRearN / 2));

  // Dynamic Suspension Deflections (mm), incorporating load transfer and hydraulic ride height offset
  // Wheel rate front: ~45 N/mm, rear: ~65 N/mm
  const wheelRateFront = 48; // N/mm
  const wheelRateRear = 68;  // N/mm

  const deltaZ_FL = Math.round(((massFL * 9.81) - fzFL) / wheelRateFront) + rideHeightOffsetMM;
  const deltaZ_FR = Math.round(((massFR * 9.81) - fzFR) / wheelRateFront) + rideHeightOffsetMM;
  const deltaZ_RL = Math.round(((massRL * 9.81) - fzRL) / wheelRateRear) + (rideHeightOffsetMM > 0 ? Math.round(rideHeightOffsetMM * 0.35) : rideHeightOffsetMM);
  const deltaZ_RR = Math.round(((massRR * 9.81) - fzRR) / wheelRateRear) + (rideHeightOffsetMM > 0 ? Math.round(rideHeightOffsetMM * 0.35) : rideHeightOffsetMM);

  // Dynamic wishbone angular deflection and steering rack displacement
  const wishboneAngleDeg = ((deltaZ_FL / 260) * (180 / Math.PI)).toFixed(1);
  const steeringRackTravelMM = (steerAngleDeg * 1.25).toFixed(1);

  // Damper velocity approximation (m/s) based on timeline derivative
  const damperVelFL = (telemetry.accelG * 0.08) - (telemetry.lateralG * 0.05);
  const damperVelFR = (telemetry.accelG * 0.08) + (telemetry.lateralG * 0.05);
  const damperVelRL = (-telemetry.accelG * 0.07) - (telemetry.lateralG * 0.04);
  const damperVelRR = (-telemetry.accelG * 0.07) + (telemetry.lateralG * 0.04);

  // Dynamic Camber Angle (deg)
  // Static camber: Front -2.5°, Rear -2.0°
  // Camber gain: 0.035°/mm front, 0.025°/mm rear
  const camberFL = (-2.5 + (deltaZ_FL * 0.035) - telemetry.rollDeg).toFixed(2);
  const camberFR = (-2.5 + (deltaZ_FR * 0.035) + telemetry.rollDeg).toFixed(2);
  const camberRL = (-2.0 + (deltaZ_RL * 0.025) - telemetry.rollDeg).toFixed(2);
  const camberRR = (-2.0 + (deltaZ_RR * 0.025) + telemetry.rollDeg).toFixed(2);

  // Dynamic Toe Angle (deg)
  // Static toe: Front +0.08° (toe-in), Rear +0.18° (toe-in)
  // Bump steer: 0.004°/mm
  const toeFL = (0.08 + (deltaZ_FL * 0.004) + steerAngleDeg).toFixed(2);
  const toeFR = (0.08 + (deltaZ_FR * 0.004) + steerAngleDeg).toFixed(2);
  const toeRL = (0.18 + (deltaZ_RL * 0.003) - (telemetry.speedKMH > 50 ? steerAngleDeg * 0.08 : -steerAngleDeg * 0.05)).toFixed(2);
  const toeRR = (0.18 + (deltaZ_RR * 0.003) - (telemetry.speedKMH > 50 ? steerAngleDeg * 0.08 : -steerAngleDeg * 0.05)).toFixed(2);

  // Caster Angle (deg)
  const casterFront = (8.5 - (telemetry.pitchDeg * 0.9)).toFixed(2);

  // Pacejka 'Magic Formula' Tyre Modeling
  // Fy = D * sin(C * arctan(B * alpha - E * (B * alpha - arctan(B * alpha))))
  const selectedFz = selectedCorner === 'FL' ? fzFL : selectedCorner === 'FR' ? fzFR : selectedCorner === 'RL' ? fzRL : fzRR;
  const pacejkaB = 10.2;  // Stiffness factor
  const pacejkaC = 1.35;  // Shape factor
  const pacejkaMu = 1.45; // Friction coefficient on track compound
  const pacejkaD = selectedFz * pacejkaMu; // Peak lateral force
  const pacejkaE = -0.15; // Curvature factor

  // Slip angle alpha (deg) derived from steering and lateral acceleration
  const currentSlipAngleDeg = Math.min(12, Math.max(-12, (lateralG * 5.2) + (selectedCorner.startsWith('F') ? steerAngleDeg * 0.15 : 0)));

  // Generate Pacejka curve points for SVG [-12° to +12°]
  const pacejkaPoints = useMemo(() => {
    const pts: { alpha: number; fy: number }[] = [];
    for (let a = -12; a <= 12; a += 0.5) {
      const aRad = (a * Math.PI) / 180;
      const bAlpha = pacejkaB * aRad;
      const val = pacejkaD * Math.sin(pacejkaC * Math.atan(bAlpha - pacejkaE * (bAlpha - Math.atan(bAlpha))));
      pts.push({ alpha: a, fy: val });
    }
    return pts;
  }, [pacejkaB, pacejkaC, pacejkaD, pacejkaE]);

  // Current operating lateral force Fy on selected corner
  const currentAlphaRad = (currentSlipAngleDeg * Math.PI) / 180;
  const curBAlpha = pacejkaB * currentAlphaRad;
  const currentOperatingFyN = Math.round(pacejkaD * Math.sin(pacejkaC * Math.atan(curBAlpha - pacejkaE * (curBAlpha - Math.atan(curBAlpha)))));
  const gripSaturationPct = Math.min(100, Math.round((Math.abs(currentOperatingFyN) / (pacejkaD || 1)) * 100));

  // Roll Center & Pitch Center Heights (mm)
  const rollCenterHeightFrontMM = Math.round(55 + (deltaZ_FL + deltaZ_FR) * 0.45);
  const rollCenterHeightRearMM = Math.round(105 + (deltaZ_RL + deltaZ_RR) * 0.55);

  // Dynamic Anti-Dive & Anti-Squat kinematic physics calculations
  const effectiveAccelG = antiGeomAccelG !== null ? antiGeomAccelG : accelG;
  const pitchRateDegPerG = 2.2;
  const antiDivePct = 38; // Front suspension braking anti-dive (%)
  const antiSquatPct = 44; // Rear suspension traction anti-squat (%)
  const antiLiftPct = 52; // Rear suspension braking anti-lift (%)

  const isBraking = effectiveAccelG < -0.01;
  const isAccelerating = effectiveAccelG > 0.01;

  // Longitudinal inertia force at CG level: F_x = m * |ax| * g
  const totalInertiaForceN = massKg * Math.abs(effectiveAccelG) * 9.81;
  // Pitch moment: M_pitch = F_x * h_cg
  const pitchMomentNm = totalInertiaForceN * cgHeightM;
  // Load transfer: dFz = M_pitch / L
  const dynamicLongLoadTransferN = pitchMomentNm / wheelbaseM;

  // Uncompensated pitch angle (degrees)
  const uncompPitchDeg = Number((effectiveAccelG * pitchRateDegPerG).toFixed(2));

  // Anti-geometry percentage based on current acceleration direction
  const activeAntiPct = isBraking ? antiDivePct : isAccelerating ? antiSquatPct : 0;
  const suppressionRatio = activeAntiPct / 100;

  // Compensated pitch angle (degrees)
  const compPitchDeg = Number((uncompPitchDeg * (1 - suppressionRatio)).toFixed(2));
  const pitchSuppressedDeg = Number(Math.abs(uncompPitchDeg - compPitchDeg).toFixed(2));

  // Force partitioning: mechanical chassis link vs coil spring
  const mechanicalForceN = Math.round(dynamicLongLoadTransferN * suppressionRatio);
  const springForceN = Math.round(dynamicLongLoadTransferN * (1 - suppressionRatio));

  // Transient Lateral Roll Dynamics & Anti-Roll Bar (ARB) Stiffness Tuning
  const frontArbRateNPerMM =
    frontArbSetting === 'soft' ? 160 : frontArbSetting === 'medium' ? 240 : frontArbSetting === 'stiff' ? 320 : 420;
  const rearArbRateNPerMM =
    rearArbSetting === 'soft' ? 110 : rearArbSetting === 'medium' ? 170 : rearArbSetting === 'stiff' ? 230 : 300;

  const effectiveLateralG = manualLateralG !== null ? manualLateralG : lateralG;
  const absLatG = Math.abs(effectiveLateralG);

  const rcHeightAtCG = (rollCenterHeightFrontMM / 1000) + 0.61 * ((rollCenterHeightRearMM - rollCenterHeightFrontMM) / 1000);
  const rollArmM = Math.max(0.1, cgHeightM - rcHeightAtCG);

  const baseSpringFrontRollRate = 1420; // Nm/deg
  const baseSpringRearRollRate = 1080;  // Nm/deg
  const arbFrontRollRate = Math.round(frontArbRateNPerMM * 4.8);
  const arbRearRollRate = Math.round(rearArbRateNPerMM * 4.4);

  const totalFrontRollStiffness = baseSpringFrontRollRate + arbFrontRollRate;
  const totalRearRollStiffness = baseSpringRearRollRate + arbRearRollRate;
  const totalRollStiffness = totalFrontRollStiffness + totalRearRollStiffness; // Nm/deg

  const rollMomentNm = Math.round(massKg * absLatG * 9.81 * rollArmM);
  const dynamicRollAngleDeg = totalRollStiffness > 0
    ? Number(((rollMomentNm / totalRollStiffness) * (effectiveLateralG < 0 ? -1 : 1)).toFixed(2))
    : 0;
  const rollGradientDegPerG = absLatG > 0.01
    ? Number((Math.abs(dynamicRollAngleDeg) / absLatG).toFixed(2))
    : Number(((massKg * 9.81 * rollArmM) / totalRollStiffness).toFixed(2));

  const frontRollStiffnessPct = Number(((totalFrontRollStiffness / totalRollStiffness) * 100).toFixed(1));
  const rearRollStiffnessPct = Number((100 - frontRollStiffnessPct).toFixed(1));

  const neutralThreshold = 53.0;
  const balanceDelta = Number((frontRollStiffnessPct - neutralThreshold).toFixed(1));
  const handlingBalance =
    balanceDelta > 2.0
      ? 'Understeer Bias'
      : balanceDelta < -2.0
      ? 'Oversteer Bias'
      : 'Neutral Track Apex Balance';

  // Dynamic Tire Contact Patch Footprint & Pressure Distribution
  const selectedCamber = selectedCorner === 'FL' ? parseFloat(camberFL) : selectedCorner === 'FR' ? parseFloat(camberFR) : selectedCorner === 'RL' ? parseFloat(camberRL) : parseFloat(camberRR);
  const isFrontCorner = selectedCorner.startsWith('F');
  const tireNominalWidthMM = isFrontCorner ? 275 : 335;
  const contactPatchLengthMM = Math.round(110 * Math.pow(Math.max(500, selectedFz) / 3500, 0.45));
  const contactPatchWidthMM = Math.round(tireNominalWidthMM * 0.92);
  const contactAreaCm2 = Number(((contactPatchLengthMM * contactPatchWidthMM * 0.88) / 100).toFixed(1));
  const meanPressureBar = Number((selectedFz / (contactAreaCm2 * 10)).toFixed(2));

  // 5 Rib pressure distribution across width (Inner to Outer)
  const camberBiasPct = selectedCamber * 4.5;
  const ribPressures = [
    Number((meanPressureBar * (1 - camberBiasPct * 0.018)).toFixed(2)),
    Number((meanPressureBar * (1 - camberBiasPct * 0.009)).toFixed(2)),
    Number((meanPressureBar * 1.05).toFixed(2)),
    Number((meanPressureBar * (1 + camberBiasPct * 0.009)).toFixed(2)),
    Number((meanPressureBar * (1 + camberBiasPct * 0.018)).toFixed(2)),
  ];
  const maxRibPressureBar = Math.max(...ribPressures);
  const camberThrustForceN = Math.round(selectedCamber * (isFrontCorner ? 85 : 120));
  const shearStressPeakKPa = Math.round((Math.abs(currentSlipAngleDeg) * 18.5) + (meanPressureBar * 25));

  // Kingpin & Scrub Radius Metrology Calculations
  const tireRadiusMM = 350; // 275/35 R20 ~ 350mm rolling radius
  const uprightPivotDistMM = 126;
  const kpiRad = (kpiAngleDeg * Math.PI) / 180;
  const kpiGroundOffsetMM = tireRadiusMM * Math.tan(kpiRad);
  const groundIntersectMM = uprightPivotDistMM - kpiGroundOffsetMM;
  const scrubRadiusMM = Number((groundIntersectMM - wheelOffsetETMM).toFixed(1));

  // Mechanical trail & pneumatic trail
  const casterRad = (casterAngleDeg * Math.PI) / 180;
  const mechanicalTrailMM = Number((tireRadiusMM * Math.tan(casterRad) - 25).toFixed(1));
  const slipAngleAbs = Math.abs(currentSlipAngleDeg || 2.5);
  const pneumaticTrailMM = Number(((110 / 6) * Math.max(0, 1 - Math.min(1, slipAngleAbs / 8.0))).toFixed(1));
  const totalTrailMM = Number((mechanicalTrailMM + pneumaticTrailMM).toFixed(1));

  // Lateral cornering force & tire carcass lateral deflection
  const frontCornerFyN = Math.round(Math.abs(latLoadTransferFrontN) + 2200);
  const selfAligningTorqueNm = Number(((frontCornerFyN * totalTrailMM) / 1000).toFixed(1));
  const carcassStiffnessNPerMM = 200;
  const carcassDeflectionMM = Number((frontCornerFyN / carcassStiffnessNPerMM).toFixed(1));
  const dynamicScrubRadiusMM = Number((scrubRadiusMM + carcassDeflectionMM).toFixed(1));
  const kickbackTorqueNm = Number(((brakingImbalanceN * Math.abs(scrubRadiusMM)) / 1000).toFixed(1));
  const scrubType = scrubRadiusMM > 1 ? 'Positive' : scrubRadiusMM < -1 ? 'Negative' : 'Zero';

  // Ackermann Steering Geometry Calculations
  const effectiveSteerWheelDeg = manualSteerWheelAngle !== null ? manualSteerWheelAngle : (steerAngleDeg * 12.5);
  const steeringRatio = 12.5;
  const avgSteerAngle = effectiveSteerWheelDeg / steeringRatio;
  const absAvgSteer = Math.abs(avgSteerAngle);

  const ackermannData = useMemo(() => {
    if (absAvgSteer < 0.05) {
      return {
        insideSteerDeg: 0,
        outsideSteerDeg: 0,
        steerDeltaDeg: 0,
        turningRadiusM: 999.0,
        pureInsideDeg: 0,
        pureOutsideDeg: 0,
        scrubWorkKJM: 0,
        modeName: ackermannPct >= 95 ? 'Pure Ackermann' : ackermannPct >= 50 ? 'Pro-Ackermann Track' : ackermannPct > 0 ? 'Reduced Ackermann' : ackermannPct === 0 ? 'Parallel Racing' : 'Anti-Ackermann',
      };
    }
    const avgRad = (absAvgSteer * Math.PI) / 180;
    const rCenter = wheelbaseM / Math.tan(avgRad);
    const pureInsideRad = Math.atan(wheelbaseM / (rCenter - trackFrontM / 2));
    const pureOutsideRad = Math.atan(wheelbaseM / (rCenter + trackFrontM / 2));
    const pureInsideDeg = (pureInsideRad * 180) / Math.PI;
    const pureOutsideDeg = (pureOutsideRad * 180) / Math.PI;

    const factor = ackermannPct / 100;
    const insideMag = effectiveSteerWheelDeg >= 0
      ? absAvgSteer + factor * (pureInsideDeg - absAvgSteer)
      : absAvgSteer + factor * (pureOutsideDeg - absAvgSteer);
    const outsideMag = effectiveSteerWheelDeg >= 0
      ? absAvgSteer + factor * (pureOutsideDeg - absAvgSteer)
      : absAvgSteer + factor * (pureInsideDeg - absAvgSteer);

    const sign = effectiveSteerWheelDeg >= 0 ? 1 : -1;
    const insideSteerDeg = sign * insideMag;
    const outsideSteerDeg = sign * outsideMag;
    const steerDeltaDeg = Math.abs(insideMag - outsideMag);
    const turningRadiusM = wheelbaseM / Math.sin(avgRad);
    const errorDeg = Math.abs((pureInsideDeg - pureOutsideDeg) - steerDeltaDeg);
    const scrubWorkKJM = (errorDeg * 0.12) * (trackFrontM / 1.6);

    let modeName = 'Pro-Ackermann Track';
    if (ackermannPct >= 95) modeName = 'Pure Ackermann';
    else if (ackermannPct >= 50) modeName = 'Pro-Ackermann Track';
    else if (ackermannPct > 0) modeName = 'Reduced Ackermann';
    else if (ackermannPct === 0) modeName = 'Parallel Racing';
    else modeName = 'Anti-Ackermann';

    return {
      insideSteerDeg: Number(insideSteerDeg.toFixed(2)),
      outsideSteerDeg: Number(outsideSteerDeg.toFixed(2)),
      steerDeltaDeg: Number(steerDeltaDeg.toFixed(2)),
      turningRadiusM: Number(turningRadiusM.toFixed(2)),
      pureInsideDeg: Number(pureInsideDeg.toFixed(2)),
      pureOutsideDeg: Number(pureOutsideDeg.toFixed(2)),
      scrubWorkKJM: Number(scrubWorkKJM.toFixed(3)),
      modeName,
    };
  }, [absAvgSteer, effectiveSteerWheelDeg, ackermannPct, wheelbaseM, trackFrontM]);

  // Brake Thermal Dissipation Calculations
  const brakeThermalData = useMemo(() => {
    const v1 = initialBrakeSpeedKMH / 3.6;
    const v2 = finalBrakeSpeedKMH / 3.6;
    const totalKineticEnergyJ = 0.5 * massKg * (v1 * v1 - v2 * v2);
    const frontAxleEnergyJ = totalKineticEnergyJ * 0.68; // 68% front brake bias on GT3 RS
    const singleFrontRotorEnergyJ = frontAxleEnergyJ / 2;

    const isPCCB = rotorMaterial === 'carbon_ceramic';
    const rotorMassKG = isPCCB ? 6.8 : 12.5;
    const specificHeatJPerKgK = isPCCB ? 1200 : 460;
    const thermalMass = rotorMassKG * specificHeatJPerKgK;
    const rotorSurfaceAreaM2 = 0.28;
    const emissivity = isPCCB ? 0.88 : 0.82;

    // Multi-lap temperature accumulation with duty cycle cooling
    const singleStopDeltaT = singleFrontRotorEnergyJ / thermalMass;
    const lapAccumulationFactor = 1 + (brakingLapsCount - 1) * 0.55;
    const accumulatedDeltaT = singleStopDeltaT * lapAccumulationFactor;
    const peakRotorTempC = Math.round(initialRotorTempC + accumulatedDeltaT);

    const airSpeed = Math.max(20, initialBrakeSpeedKMH);
    const hConv = 25 + 0.18 * Math.pow(airSpeed, 0.8);
    const qConvWatts = hConv * rotorSurfaceAreaM2 * Math.max(0, peakRotorTempC - 25);
    const sigma = 5.67e-8;
    const tempK = peakRotorTempC + 273.15;
    const ambK = 298.15;
    const qRadWatts = emissivity * sigma * rotorSurfaceAreaM2 * (Math.pow(tempK, 4) - Math.pow(ambK, 4));
    const totalDissipationKw = Number(((qConvWatts + qRadWatts) / 1000).toFixed(1));

    let frictionCoeffMu = 0.52;
    let padStatus = 'Optimal Track Adhesion';
    if (peakRotorTempC < 150) {
      frictionCoeffMu = Number((0.36 + (peakRotorTempC / 150) * 0.14).toFixed(2));
      padStatus = 'Cold Pad (Warming Up)';
    } else if (peakRotorTempC <= 650) {
      frictionCoeffMu = Number((0.52 - 0.04 * Math.pow((peakRotorTempC - 400) / 250, 2)).toFixed(2));
      padStatus = 'Optimal Track Adhesion';
    } else {
      const fadeDelta = (peakRotorTempC - 650) / 250;
      frictionCoeffMu = Number((Math.max(0.20, 0.48 - fadeDelta * 0.25)).toFixed(2));
      padStatus = peakRotorTempC > 800 ? 'Severe Thermal Fade' : 'Moderate Pad Fade';
    }

    let glowColor = '#334155'; // Graphite
    let glowName = 'Ambient Graphite';
    if (peakRotorTempC >= 850) {
      glowColor = '#fef08a';
      glowName = 'Incandescent Yellow-White Glow';
    } else if (peakRotorTempC >= 650) {
      glowColor = '#fb923c';
      glowName = 'Radiant Cherry-Orange Glow';
    } else if (peakRotorTempC >= 450) {
      glowColor = '#f43f5e';
      glowName = 'Dull Cherry Red Glow';
    }

    const caliperFluidTempC = Math.round(25 + (peakRotorTempC - 25) * 0.26);
    const fluidBoilingMarginC = Math.round(312 - caliperFluidTempC);

    return {
      singleRotorEnergyKJ: Math.round(singleFrontRotorEnergyJ / 1000),
      singleStopDeltaT: Math.round(singleStopDeltaT),
      peakRotorTempC,
      totalDissipationKw,
      frictionCoeffMu,
      padStatus,
      glowColor,
      glowName,
      caliperFluidTempC,
      fluidBoilingMarginC,
      isPCCB,
    };
  }, [initialBrakeSpeedKMH, finalBrakeSpeedKMH, massKg, rotorMaterial, initialRotorTempC, brakingLapsCount]);

  // Active Rear-Axle Steering (4WS / RAS) Calculations (ADS-2026 Ch. 60/65)
  const effectiveRasSpeed = manualRasSpeedKMH !== null ? manualRasSpeedKMH : speedKMH;
  const effectiveRasFrontSteer = steerAngleDeg;
  const rearSteerData: RASDynamicsResult = useMemo(() => {
    return calculateRearAxleSteeringKinematics({
      scenario: rasScenario,
      vehicleSpeedKMH: rasScenario === 'MANUAL' ? effectiveRasSpeed : undefined,
      frontSteerAngleDeg: rasScenario === 'MANUAL' ? effectiveRasFrontSteer : undefined,
      maxRasAngleDeg,
      physicalWheelbaseM: wheelbaseM,
    });
  }, [rasScenario, effectiveRasSpeed, effectiveRasFrontSteer, maxRasAngleDeg, wheelbaseM]);

  // Limited-Slip Differential (LSD) Calculations
  const lsdData = useMemo(() => {
    const isDecel = Math.abs(lsdBrakingG) >= 0.1;
    const isAccel = lsdThrottlePct > 5 && !isDecel;
    const engineTorqueMax = currentVehicle.engine?.torqueNM?.value ?? 470;
    let activeTorque = engineTorqueMax * (lsdThrottlePct / 100);
    let activeRamp = lsdAccelRamp;
    let modeName = 'Power-on Acceleration (Locking)';

    if (isDecel) {
      activeRamp = lsdDecelRamp;
      activeTorque = Math.abs(lsdBrakingG) * 320;
      modeName = 'Trail-Braking Deceleration (Stabilizing Lock)';
    } else if (!isAccel) {
      activeTorque = 20;
      modeName = 'Coast / Apex Float (Low Lock)';
    }

    const pinRadiusM = 0.045;
    const rampRad = (activeRamp * Math.PI) / 180;
    const rampSepForceN = (activeTorque / (2 * pinRadiusM)) / Math.tan(rampRad);
    const numClutches = 8;
    const frictionCoeff = 0.12;
    const meanClutchRadiusM = 0.065;
    const preloadForceN = lsdPreloadNm / (2 * numClutches * frictionCoeff * meanClutchRadiusM);
    const totalClampingN = preloadForceN + rampSepForceN;
    const lockingTorqueNm = Number((2 * numClutches * frictionCoeff * totalClampingN * meanClutchRadiusM).toFixed(1));

    const maxPoss = activeTorque > 0 ? activeTorque * 1.8 : 100;
    const lockupPct = Number(Math.min(100, Math.max(12, (lockingTorqueNm / maxPoss) * 100)).toFixed(1));
    const lockFrac = Math.min(0.95, lockupPct / 100);
    const tbr = Number(((1 + lockFrac) / Math.max(0.05, 1 - lockFrac)).toFixed(2));
    const yawMomentNm = Number(((lockingTorqueNm * 0.35) / 1.6).toFixed(1));

    return {
      activeTorque: Number(activeTorque.toFixed(1)),
      activeRamp,
      modeName,
      rampSepForceN: Math.round(rampSepForceN),
      totalClampingN: Math.round(totalClampingN),
      lockingTorqueNm,
      lockupPct,
      tbr,
      yawMomentNm,
    };
  }, [lsdThrottlePct, lsdBrakingG, lsdAccelRamp, lsdDecelRamp, lsdPreloadNm, currentVehicle]);

  // Damper Force-Velocity (F vs v) Dyno Calculations (ADS-2026 Ch. 45 - PASM 4-Way)
  const dynamicDamperVelocity = manualDamperVelocity !== null
    ? manualDamperVelocity
    : (Math.abs(accelG) > 0.1 ? accelG * 0.05 : (Math.sin(timelineT * 2.5) * 0.065));

  const damperData: DamperDynoResult = useMemo(() => {
    return calculateDamperDynoDynamics({
      calibrationMode: damperCalibrationMode,
      selectedAxle: damperSelectedAxle,
      compressionSetting: damperCompDial,
      reboundSetting: damperRebDial,
      shaftVelocityMPS: dynamicDamperVelocity,
      fluidTemperatureC: damperFluidTempC,
      springRateNPerM: damperSelectedAxle === 'FRONT' ? 140000 : 210000,
      cornerMassKg: damperSelectedAxle === 'FRONT' ? massFL : massRL,
    });
  }, [damperCalibrationMode, damperSelectedAxle, damperCompDial, damperRebDial, dynamicDamperVelocity, damperFluidTempC, massFL, massRL]);

  // Dynamic Aerodynamic Center of Pressure (CoP) & Aero Balance Calculations (ADS-2026 Ch. 65/70)
  const effectiveAeroSpeed = manualAeroSpeed !== null ? manualAeroSpeed : Math.max(100, Math.round(telemetry.speedKMH || 200));
  const effectiveWingFlap = manualWingFlapDeg !== null ? manualWingFlapDeg : (telemetry.drsActive ? 0 : 12);
  const effectivePitchDeg = manualPitchDeg !== null ? manualPitchDeg : Number((accelG * -1.8).toFixed(1)); // braking -> nose dive
  const effectiveDrs = aeroDrsManual !== null ? aeroDrsManual : (effectiveWingFlap <= 2.0 || telemetry.drsActive);

  const aeroResult = useMemo(() => {
    return calculateAeroBalance({
      speedKMH: effectiveAeroSpeed,
      wingAngleDeg: effectiveWingFlap,
      pitchAngleDeg: effectivePitchDeg,
      drsActive: effectiveDrs,
      wheelbaseM,
      frontMassFrac: frontDist,
    });
  }, [effectiveAeroSpeed, effectiveWingFlap, effectivePitchDeg, effectiveDrs, wheelbaseM, frontDist]);

  const aeroSweepData = useMemo(() => {
    return generateAeroSpeedSweep(effectiveWingFlap, effectivePitchDeg, effectiveDrs);
  }, [effectiveWingFlap, effectivePitchDeg, effectiveDrs]);

  const aeroCoPData = useMemo(() => {
    let aeroBalanceMode = 'High-Speed Neutral Aero Balance';
    if (aeroResult.copFrontPct > 34) aeroBalanceMode = 'Front-Loaded (Oversteer Apex Bite)';
    else if (aeroResult.copFrontPct < 28) aeroBalanceMode = 'Rear-Loaded (High-Speed Understeer Stability)';

    return {
      speedKMH: aeroResult.speedKMH,
      wingAngleDeg: aeroResult.wingAngleDeg,
      pitchAngleDeg: aeroResult.pitchAngleDeg,
      operatingMode: aeroResult.operatingMode,
      drsActive: aeroResult.drsActive,
      cl: aeroResult.cLTotal,
      cLFront: aeroResult.cLFront,
      cLRear: aeroResult.cLRear,
      cd: aeroResult.cDTotal,
      liftToDrag: aeroResult.liftToDragRatio,
      totalDownforceN: aeroResult.totalDownforceN,
      totalDownforceKG: aeroResult.totalDownforceKg,
      frontDownforceN: aeroResult.frontDownforceN,
      frontDownforceKG: aeroResult.frontDownforceKg,
      rearDownforceN: aeroResult.rearDownforceN,
      rearDownforceKG: aeroResult.rearDownforceKg,
      totalDragN: aeroResult.totalDragN,
      airbrakeRetardationG: aeroResult.airbrakeRetardationG,
      copFrontPct: aeroResult.copFrontPct,
      copRearPct: aeroResult.copRearPct,
      xCopM: aeroResult.xCopM,
      xCgM: aeroResult.xCgM,
      copCgOffsetM: aeroResult.copCgOffsetM,
      staticMarginPct: aeroResult.staticMarginPct,
      stabilityRegime: aeroResult.stabilityRegime,
      dynamicSplitterHeightMM: aeroResult.dynamicSplitterHeightMm,
      staticSplitterHeightMM: aeroResult.staticSplitterHeightMm,
      groundEffectSuctionFactor: aeroResult.groundEffectSuctionFactor,
      frontAeroHeaveMm: aeroResult.frontAeroHeaveMm,
      rearAeroHeaveMm: aeroResult.rearAeroHeaveMm,
      dynamicRakeAngleDeg: aeroResult.dynamicRakeAngleDeg,
      aeroBalanceMode,
    };
  }, [aeroResult]);

  // Dynamic Kamm's Friction Circle & Combined Slip Calculations (ADS-2026 Ch. 55)
  const effectiveKammSlipAngle = kammLiveTelemetryMode ? Math.min(12, Math.max(0, Math.abs(steerAngleDeg * 0.16 || 3.5))) : kammSlipAngle;
  const effectiveKammSlipRatio = kammLiveTelemetryMode
    ? (telemetry.accelG < -0.1 ? Number((telemetry.accelG * 8.5).toFixed(1)) : telemetry.accelG > 0.05 ? Number((telemetry.accelG * 7.5).toFixed(1)) : kammSlipRatio)
    : kammSlipRatio;
  const effectiveKammNormalLoad = kammLiveTelemetryMode
    ? Math.min(9200, Math.max(1500, Math.round(4500 + Math.abs(lateralG) * 2200 + (accelG < 0 ? Math.abs(accelG) * 1600 : -accelG * 1200))))
    : kammNormalLoad;

  const kammResult = useMemo(() => {
    return calculateKammFrictionCircle({
      normalLoadFzN: effectiveKammNormalLoad,
      slipAngleDeg: effectiveKammSlipAngle,
      slipRatioPct: effectiveKammSlipRatio,
      baseFrictionMu: kammTireMu,
      tireTemperatureC: kammTireTempC,
      tirePressureBar: kammTirePressureBar,
      camberAngleDeg: -2.0,
      tireWidthMm: 335.0,
      casterTrailMm: 18.0,
    });
  }, [effectiveKammNormalLoad, effectiveKammSlipAngle, effectiveKammSlipRatio, kammTireMu, kammTireTempC, kammTirePressureBar]);

  const kammData = useMemo(() => {
    let tractionRegimeLabel = 'Linear Grip Region (Elastic Adhesion)';
    if (kammResult.isSaturated) tractionRegimeLabel = 'Saturated Macro-Slide (ABS/ESC Threshold)';
    else if (Math.abs(kammResult.slipRatioPct) > 2.5 && Math.abs(kammResult.slipAngleDeg) > 1.5) tractionRegimeLabel = 'Trail-Braking Combined Traction Vector';
    else if (Math.abs(kammResult.slipAngleDeg) > 2.5) tractionRegimeLabel = 'Pure Lateral Cornering Apex Bite';
    else if (Math.abs(kammResult.slipRatioPct) > 2.5) tractionRegimeLabel = 'Pure Longitudinal Traction / Braking';

    return {
      slipAngleDeg: kammResult.slipAngleDeg,
      slipRatioPct: kammResult.slipRatioPct,
      normalLoadFzN: kammResult.normalLoadFzN,
      tireMu: kammResult.effectiveFrictionMu,
      baseMu: kammTireMu,
      fXMax: kammResult.fXMaxLongitudinalN,
      fYMax: kammResult.fYMaxLateralN,
      fLimitTheoreticalN: kammResult.fLimitTheoreticalN,
      actualFxN: kammResult.actualFxLongitudinalN,
      actualFyN: kammResult.actualFyLateralN,
      pureLongitudinalDemandN: kammResult.pureLongitudinalDemandN,
      pureLateralDemandN: kammResult.pureLateralDemandN,
      resultantForceN: kammResult.resultantForceN,
      longitudinalForcePct: kammResult.longitudinalForcePct,
      lateralForcePct: kammResult.lateralForcePct,
      gripUtilizationPct: kammResult.gripUtilizationPct,
      ellipseUtilizationFrac: kammResult.ellipseUtilizationFrac,
      isSaturated: kammResult.isSaturated,
      excessGripDeficitN: kammResult.excessGripDeficitN,
      tractionRegime: tractionRegimeLabel,
      regimeEnum: kammResult.tractionRegime,
      quadrant: kammResult.quadrant,
      pneumaticTrailMm: kammResult.pneumaticTrailMm,
      selfAligningTorqueNm: kammResult.selfAligningTorqueNm,
      contactPatchAreaCm2: kammResult.contactPatchAreaCm2,
      contactPatchLengthMm: kammResult.contactPatchLengthMm,
      contactPatchWidthMm: kammResult.contactPatchWidthMm,
      thermalFrictionFactor: kammResult.thermalFrictionFactor,
      loadSensitivityFactor: kammResult.loadSensitivityFactor,
    };
  }, [kammResult, kammTireMu]);

  // Dynamic Brake Hydraulics & Caliper Clamping Calculations
  const brakeHydraulicsData = useMemo(() => {
    const currentDecelG = telemetry.accelG < -0.1 ? telemetry.accelG : undefined;
    return calculateBrakeHydraulicClamping({
      pedalForceN: brakePedalForceN,
      pedalRatio: 4.8,
      boosterRatio: brakeBoosterRatio,
      masterCylinderDiamMm: masterCylBoreMm,
      frontPistons: [30, 34, 38], // 6-piston monobloc
      rearPistons: [30, 32],      // 4-piston monobloc
      frontRotorDiamMm: 408,
      rearRotorDiamMm: 380,
      brakeBiasFrontRatio: brakeBiasRatio,
      rotorTempC: telemetry.brakeDiscTempC || 420,
      fluidTempC: caliperFluidTempC,
      dryBoilingPointC: 310,
      decelG: currentDecelG,
    });
  }, [brakePedalForceN, brakeBoosterRatio, masterCylBoreMm, brakeBiasRatio, telemetry.brakeDiscTempC, caliperFluidTempC, telemetry.accelG]);

  // Dynamic Chassis Torsional Rigidity Calculations (ADS-2026 Ch. 10)
  const effectiveChassisLatG = torsionLiveMode ? Math.abs(lateralG || 0.85) : manualChassisLatG;
  const effectiveCurbImpulseN = torsionLiveMode
    ? (Math.abs(accelG) > 0.6 && Math.abs(lateralG) > 0.6 ? 8500 : 0)
    : manualCurbImpulseN;

  const chassisTorsionData: ChassisTorsionResult = useMemo(() => {
    return calculateChassisTorsion({
      wheelbaseM,
      trackFrontM,
      trackRearM,
      vehicleMassKg: massKg,
      lateralAccelG: effectiveChassisLatG,
      verticalCurbImpulseN: effectiveCurbImpulseN,
      singleWheelAsymmetricLoad: effectiveCurbImpulseN > 0,
      baseMonocoqueStiffnessKNmDeg: DEFAULT_BASE_MONOCOQUE_KNM_DEG,
      rollCageSpec: {
        ...DEFAULT_992_GT3_RS_ROLL_CAGE,
        enabled: torsionLiveMode ? true : manualRollCageEnabled,
      },
      externalTestTorqueKNm: torsionLiveMode ? undefined : (manualExternalTorqueKNm ?? undefined),
    });
  }, [
    wheelbaseM,
    trackFrontM,
    trackRearM,
    massKg,
    effectiveChassisLatG,
    effectiveCurbImpulseN,
    torsionLiveMode,
    manualRollCageEnabled,
    manualExternalTorqueKNm,
  ]);

  // EPAS Steering Dynamics calculation (ADS-2026 Ch. 45)
  const effectiveEpasAngle = epasLiveMode ? (telemetry.steeringAngleDeg || 0) : manualHandwheelAngleDeg;
  const effectiveEpasTorque = epasLiveMode
    ? Math.min(12, Math.max(-12, (telemetry.steeringAngleDeg || 0) * 0.04 + (telemetry.lateralG || 0) * 2.8))
    : manualHandwheelTorqueNm;
  const effectiveEpasSpeed = epasLiveMode ? (telemetry.speedKMH || 0) : manualVehicleSpeedKmh;
  const effectiveEpasLateralG = epasLiveMode ? Math.abs(telemetry.lateralG || 0) : manualLateralGForce;
  const effectiveEpasSlip = epasLiveMode ? Math.min(12, Math.abs(currentSlipAngleDeg || 3.0)) : manualFrontSlipDeg;

  const epasData: EPASCalculationResult = useMemo(() => {
    return calculateEPASSteeringDynamics({
      handwheelAngleDeg: effectiveEpasAngle,
      handwheelTorqueNm: effectiveEpasTorque,
      vehicleSpeedKmh: effectiveEpasSpeed,
      lateralG: effectiveEpasLateralG,
      frontAxleSlipAngleDeg: effectiveEpasSlip,
      surfaceFrictionMu: 1.05,
      steeringMode: epasAssistMode,
    });
  }, [effectiveEpasAngle, effectiveEpasTorque, effectiveEpasSpeed, effectiveEpasLateralG, effectiveEpasSlip, epasAssistMode]);

  return (
    <div className="w-full bg-surface-elevated/90 backdrop-blur-md border border-surface-border rounded p-4 font-mono select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-surface-border pb-3 mb-3">
        <div className="flex items-center gap-2">
          <Activity size={14} className="text-cyan-400" />
          <div>
            <span className="text-[10px] text-titanium uppercase tracking-widest block font-bold">
              KINEMATICS & COMPLIANCE METROLOGY (K&C)
            </span>
            <span className="text-[9px] text-ivory-dim">
              4-Corner Suspension Deflection, Alignment Migration & Pacejka Magic Formula Tyre Slip
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mode switch pills */}
          <div className="flex items-center bg-surface border border-surface-border rounded p-0.5 text-[9px] flex-wrap gap-0.5">
            {(['kinematics', 'pacejka', 'alignment', 'anti_geometry', 'roll_arb', 'kingpin_scrub', 'ackermann', 'brake_thermal', 'brake_hydraulics', 'rear_steer', 'differential', 'damper_dyno', 'aero_balance', 'kamm_circle', 'chassis_torsion', 'epas_steering'] as SuspensionHUDMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-2 py-1 uppercase tracking-wider rounded transition-all ${
                  mode === m
                    ? 'bg-titanium text-background font-bold shadow'
                    : 'text-ivory-dim hover:text-ivory'
                }`}
              >
                {m === 'anti_geometry'
                  ? 'Anti-Geom'
                  : m === 'roll_arb'
                  ? 'Roll & ARB'
                  : m === 'kingpin_scrub'
                  ? 'Kingpin & Scrub'
                  : m === 'ackermann'
                  ? 'Ackermann'
                  : m === 'brake_thermal'
                  ? 'Brake Thermal'
                  : m === 'brake_hydraulics'
                  ? 'Brake Hydraulic'
                  : m === 'rear_steer'
                  ? '4WS / RAS'
                  : m === 'differential'
                  ? 'LSD Diff'
                  : m === 'damper_dyno'
                  ? 'Damper Dyno'
                  : m === 'aero_balance'
                  ? 'Aero Balance'
                  : m === 'kamm_circle'
                  ? "Kamm's Circle"
                  : m === 'chassis_torsion'
                  ? 'Chassis Torsion'
                  : m === 'epas_steering'
                  ? 'EPAS Steering'
                  : m}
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
          {/* 1. KINEMATICS MODE: 4-CORNER SUSPENSION DEFLECTION & DAMPER VELOCITIES */}
          {mode === 'kinematics' && (
            <div className="space-y-3">
              {/* Hydraulic Ride Height & Steering Rack Kinematics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[9px]">
                <div className="p-2 rounded bg-surface border border-surface-border">
                  <span className="text-ivory-dim text-[8px] block">Hydraulic Stance</span>
                  <div className="text-xs font-bold text-cyan-400 uppercase">
                    {closures.rideHeightMode} ({closures.rideHeightOffsetMM > 0 ? '+' : ''}{closures.rideHeightOffsetMM}mm)
                  </div>
                  <span className="text-[8px] text-ivory-dim">
                    {closures.rideHeightOffsetMM > 0 ? 'Nose Lift Extended' : closures.rideHeightOffsetMM < 0 ? 'Track Lowered' : 'Baseline Stance'}
                  </span>
                </div>

                <div className="p-2 rounded bg-surface border border-surface-border">
                  <span className="text-ivory-dim text-[8px] block">A-Arm Deflection</span>
                  <div className="text-xs font-bold text-amber-400">
                    &theta; = {wishboneAngleDeg}&deg;
                  </div>
                  <span className="text-[8px] text-ivory-dim">Double Wishbone</span>
                </div>

                <div className="p-2 rounded bg-surface border border-surface-border">
                  <span className="text-ivory-dim text-[8px] block">Steering Angle Lock</span>
                  <div className="text-xs font-bold text-cyan-400">
                    &delta; = {steerAngleDeg.toFixed(1)}&deg;
                  </div>
                  <span className="text-[8px] text-ivory-dim">Kingpin Axis</span>
                </div>

                <div className="p-2 rounded bg-surface border border-surface-border">
                  <span className="text-ivory-dim text-[8px] block">EPS Rack Travel</span>
                  <div className="text-xs font-bold text-emerald-400">
                    {steeringRackTravelMM} mm
                  </div>
                  <span className="text-[8px] text-ivory-dim">Tie-Rod Displacement</span>
                </div>
              </div>

              {/* Corner Selection Tabs */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'FL', label: 'Front Left', fz: fzFL, dz: deltaZ_FL, vel: damperVelFL, camber: camberFL, toe: toeFL },
                  { id: 'FR', label: 'Front Right', fz: fzFR, dz: deltaZ_FR, vel: damperVelFR, camber: camberFR, toe: toeFR },
                  { id: 'RL', label: 'Rear Left', fz: fzRL, dz: deltaZ_RL, vel: damperVelRL, camber: camberRL, toe: toeRL },
                  { id: 'RR', label: 'Rear Right', fz: fzRR, dz: deltaZ_RR, vel: damperVelRR, camber: camberRR, toe: toeRR },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCorner(c.id as any)}
                    className={`p-2 rounded border text-left transition-all ${
                      selectedCorner === c.id
                        ? 'border-cyan-400 bg-cyan-950/20 text-cyan-200'
                        : 'border-surface-border bg-surface text-ivory-dim hover:border-surface-active'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[9px] font-bold mb-1">
                      <span>{c.id} · {c.label}</span>
                      <span className={c.dz < 0 ? 'text-amber-400' : 'text-emerald-400'}>
                        {c.dz > 0 ? `+${c.dz}` : c.dz} mm
                      </span>
                    </div>
                    <div className="text-[8px] space-y-0.5">
                      <div className="flex justify-between">
                        <span className="text-ivory-dim">Normal Load:</span>
                        <span className="font-mono text-ivory font-bold">{Math.round(c.fz)} N</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ivory-dim">Damper Vel:</span>
                        <span className="font-mono">{c.vel.toFixed(3)} m/s</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ivory-dim">Camber / Toe:</span>
                        <span className="font-mono">{c.camber}° / {c.toe}°</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Graphical Deflection Gauges */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-surface p-3 rounded border border-surface-border">
                {[
                  { id: 'FL', label: 'Front Left', dz: deltaZ_FL, fz: fzFL, maxTravel: 65 },
                  { id: 'FR', label: 'Front Right', dz: deltaZ_FR, fz: fzFR, maxTravel: 65 },
                  { id: 'RL', label: 'Rear Left', dz: deltaZ_RL, fz: fzRL, maxTravel: 75 },
                  { id: 'RR', label: 'Rear Right', dz: deltaZ_RL, fz: fzRR, maxTravel: 75 },
                ].map((item) => {
                  const pct = Math.max(0, Math.min(100, 50 + (item.dz / item.maxTravel) * 50));
                  return (
                    <div key={item.id} className="space-y-1">
                      <div className="flex justify-between text-[8px] text-ivory-dim">
                        <span>{item.id} Rebound</span>
                        <span>Bump (Comp)</span>
                      </div>
                      <div className="relative w-full h-3 bg-surface-elevated rounded overflow-hidden border border-surface-border">
                        <div
                          className="absolute top-0 bottom-0 bg-cyan-400/80 transition-all duration-75"
                          style={{
                            left: item.dz < 0 ? `${pct}%` : '50%',
                            right: item.dz < 0 ? '50%' : `${100 - pct}%`,
                          }}
                        />
                        <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-ivory-dim z-10" />
                      </div>
                      <div className="flex justify-between text-[8px]">
                        <span className="text-ivory-dim">Deflection</span>
                        <span className="font-mono text-ivory font-bold">{item.dz} mm</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. PACEJKA MAGIC FORMULA TYRE SLIP MODE */}
          {mode === 'pacejka' && (
            <div className="space-y-3">
              <div className="flex justify-between items-center text-[9px] text-ivory-dim">
                <div className="flex items-center gap-2">
                  <span>Selected Corner: <strong className="text-ivory">{selectedCorner}</strong></span>
                  <span>Normal Load Fz: <strong className="text-cyan-400">{Math.round(selectedFz)} N</strong></span>
                  <span>Peak Grip Fy,max: <strong className="text-emerald-400">{Math.round(pacejkaD)} N</strong></span>
                </div>
                <div className="flex items-center gap-1">
                  <span>Operating Slip: <strong className="text-amber-400">{currentSlipAngleDeg.toFixed(1)}°</strong></span>
                  <span>Grip Saturation: <strong className={gripSaturationPct > 90 ? 'text-red-400' : 'text-emerald-400'}>{gripSaturationPct}%</strong></span>
                </div>
              </div>

              {/* Pacejka Lateral Force Fy vs Slip Angle Alpha SVG */}
              <div className="relative w-full h-44 bg-surface rounded border border-surface-border p-2">
                <svg className="w-full h-full overflow-visible" viewBox="-14 -2200 28 4400" preserveAspectRatio="none">
                  {/* Grid Lines */}
                  {[-10, -5, 0, 5, 10].map((deg) => (
                    <line key={deg} x1={deg} y1={-2000} x2={deg} y2={2000} stroke="#27272a" strokeWidth="0.1" />
                  ))}
                  {[-1500, -1000, -500, 0, 500, 1000, 1500].map((f) => (
                    <line key={f} x1={-12} y1={f} x2={12} y2={f} stroke="#27272a" strokeWidth="0.1" />
                  ))}

                  {/* Zero Axes */}
                  <line x1={-12} y1={0} x2={12} y2={0} stroke="#52525b" strokeWidth="0.2" />
                  <line x1={0} y1={-2000} x2={0} y2={2000} stroke="#52525b" strokeWidth="0.2" />

                  {/* Pacejka Magic Formula Curve */}
                  <path
                    d={`M ${pacejkaPoints.map((p) => `${p.alpha},${-p.fy}`).join(' L ')}`}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="0.4"
                  />

                  {/* Linear Slip Adhesion Envelope Boundary */}
                  <line x1={-3} y1={pacejkaD * 0.8} x2={3} y2={-pacejkaD * 0.8} stroke="#10b981" strokeWidth="0.15" strokeDasharray="0.3,0.3" />

                  {/* Operating Point Pin */}
                  <circle
                    cx={currentSlipAngleDeg}
                    cy={-currentOperatingFyN}
                    r="0.5"
                    fill="#f59e0b"
                    stroke="#ffffff"
                    strokeWidth="0.15"
                  />
                  <line
                    x1={currentSlipAngleDeg}
                    y1={0}
                    x2={currentSlipAngleDeg}
                    y2={-currentOperatingFyN}
                    stroke="#f59e0b"
                    strokeWidth="0.15"
                    strokeDasharray="0.2,0.2"
                  />
                </svg>

                {/* SVG Overlay Legends */}
                <div className="absolute top-2 left-2 text-[8px] text-cyan-400 bg-surface-elevated/80 px-2 py-0.5 rounded border border-surface-border">
                  Pacejka Curve: Fy(&alpha;) = D &middot; sin(C &middot; arctan(B&alpha; ...))
                </div>
                <div className="absolute bottom-2 right-2 text-[8px] text-amber-400 bg-surface-elevated/80 px-2 py-0.5 rounded border border-surface-border">
                  Active Grip: {Math.abs(currentOperatingFyN)} N @ {currentSlipAngleDeg.toFixed(1)}°
                </div>
              </div>

              {/* Corner Switcher Buttons */}
              <div className="flex gap-2 justify-center">
                {(['FL', 'FR', 'RL', 'RR'] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => setSelectedCorner(c)}
                    className={`px-3 py-1 rounded text-[9px] uppercase tracking-wider border transition-all ${
                      selectedCorner === c
                        ? 'border-cyan-400 bg-cyan-950/40 text-cyan-200 font-bold'
                        : 'border-surface-border text-ivory-dim hover:text-ivory'
                    }`}
                  >
                    Select {c}
                  </button>
                ))}
              </div>

              {/* Dynamic Tire Contact Patch Footprint & Pressure Distribution Heatmap Studio */}
              <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                <div className="flex justify-between items-center text-[9px] uppercase tracking-wider text-ivory-dim">
                  <span>Dynamic Contact Patch Footprint & Tread Pressure Distribution ({selectedCorner})</span>
                  <span className="text-cyan-400 font-bold font-mono">
                    {tireNominalWidthMM}mm Width &middot; {contactAreaCm2} cm&sup2; Area &middot; {meanPressureBar} bar Mean
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-center">
                  {/* 2D Footprint SVG */}
                  <div className="md:col-span-2 relative bg-surface-elevated/40 border border-surface-border rounded p-1 overflow-hidden">
                    <svg viewBox="0 0 380 125" className="w-full h-auto select-none">
                      <defs>
                        {/* Tread groove patterns */}
                        <pattern id="treadSipes" width="10" height="10" patternUnits="userSpaceOnUse">
                          <line x1="0" y1="5" x2="10" y2="5" stroke="rgba(0,0,0,0.5)" strokeWidth="0.8" />
                          <line x1="2" y1="0" x2="8" y2="10" stroke="rgba(0,0,0,0.25)" strokeWidth="0.5" />
                        </pattern>
                      </defs>

                      {/* Road surface texture */}
                      <rect x="10" y="10" width="360" height="105" rx="4" fill="#090d16" stroke="#1e293b" strokeWidth="1" />

                      {/* Direction of travel arrow */}
                      <line x1="25" y1="95" x2="25" y2="25" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="3,3" />
                      <polygon points="22,30 25,20 28,30" fill="#94a3b8" />
                      <text x="25" y="112" fill="#64748b" fontSize="6.5" textAnchor="middle">Rolling &uarr;</text>

                      {/* 5-Rib Footprint Tread Bands */}
                      {(() => {
                        const fpX = 65;
                        const fpY = 20;
                        const fpW = 250;
                        const fpH = 80;
                        const ribW = fpW / 5;
                        const ribNames = ['Inner Shoulder', 'Inner Int.', 'Center Rib', 'Outer Int.', 'Outer Shoulder'];

                        return (
                          <g>
                            {/* Base carcass shadow */}
                            <rect x={fpX - 2} y={fpY - 2} width={fpW + 4} height={fpH + 4} rx="12" fill="#020617" stroke="#334155" strokeWidth="1.2" />

                            {/* 5 Longitudinal Ribs */}
                            {ribPressures.map((press, i) => {
                              const fillColor =
                                press > 2.2
                                  ? '#ef4444'
                                  : press > 1.85
                                  ? '#f59e0b'
                                  : press > 1.35
                                  ? '#10b981'
                                  : '#0284c7';

                              return (
                                <g key={i}>
                                  <rect
                                    x={fpX + i * ribW + 1}
                                    y={fpY}
                                    width={ribW - 2}
                                    height={fpH}
                                    rx="4"
                                    fill={fillColor}
                                    opacity="0.85"
                                  />
                                  {/* Sipe overlay */}
                                  <rect
                                    x={fpX + i * ribW + 1}
                                    y={fpY}
                                    width={ribW - 2}
                                    height={fpH}
                                    rx="4"
                                    fill="url(#treadSipes)"
                                    opacity="0.3"
                                  />
                                  {/* Rib pressure readout */}
                                  <text
                                    x={fpX + i * ribW + ribW / 2}
                                    y={fpY + fpH / 2 + 3}
                                    fill="#ffffff"
                                    fontSize="7.5"
                                    fontWeight="bold"
                                    textAnchor="middle"
                                  >
                                    {press} bar
                                  </text>
                                  <text
                                    x={fpX + i * ribW + ribW / 2}
                                    y={fpY + fpH + 11}
                                    fill="rgba(255,255,255,0.4)"
                                    fontSize="5.5"
                                    textAnchor="middle"
                                  >
                                    {ribNames[i]}
                                  </text>
                                </g>
                              );
                            })}

                            {/* Brush Model Lateral Shear Vectors (Slip Angle deflection) */}
                            {Math.abs(currentSlipAngleDeg) > 0.2 && (
                              <g>
                                {[0.2, 0.4, 0.6, 0.8].map((frac, idx) => {
                                  const shearY = fpY + fpH * frac;
                                  const shearLen = (currentSlipAngleDeg * 3.5 * frac);
                                  const startX = fpX + fpW / 2;
                                  const endX = startX - shearLen;

                                  return (
                                    <line
                                      key={idx}
                                      x1={startX}
                                      y1={shearY}
                                      x2={endX}
                                      y2={shearY}
                                      stroke="#facc15"
                                      strokeWidth="1.2"
                                      strokeDasharray="2,1"
                                    />
                                  );
                                })}
                              </g>
                            )}

                            {/* Camber tilt indicator */}
                            <line
                              x1={fpX}
                              y1={fpY - 7}
                              x2={fpX + fpW}
                              y2={fpY - 7 - selectedCamber * 2.5}
                              stroke="#38bdf8"
                              strokeWidth="1.5"
                            />
                            <text
                              x={fpX + fpW / 2}
                              y={fpY - 10}
                              fill="#38bdf8"
                              fontSize="6.5"
                              textAnchor="middle"
                              fontWeight="bold"
                            >
                              Camber Tilt: {selectedCamber}&deg;
                            </text>
                          </g>
                        );
                      })()}

                      {/* Legend / Info box */}
                      <g transform="translate(325, 25)">
                        <circle cx="5" cy="5" r="3" fill="#10b981" />
                        <text x="12" y="7" fill="#94a3b8" fontSize="6">Optimal (1.5 bar)</text>
                        <circle cx="5" cy="18" r="3" fill="#f59e0b" />
                        <text x="12" y="20" fill="#94a3b8" fontSize="6">Loaded (2.0 bar)</text>
                        <circle cx="5" cy="31" r="3" fill="#ef4444" />
                        <text x="12" y="33" fill="#94a3b8" fontSize="6">Peak/Hot (2.4+ bar)</text>
                      </g>
                    </svg>
                  </div>

                  {/* Footprint Telemetry Metrics */}
                  <div className="space-y-1.5 text-[8px] bg-surface-elevated/60 p-2 rounded border border-surface-border">
                    <div className="flex justify-between py-0.5 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Contact Length (L):</span>
                      <span className="font-mono text-cyan-300 font-bold">{contactPatchLengthMM} mm</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Contact Width (W):</span>
                      <span className="font-mono text-cyan-300 font-bold">{contactPatchWidthMM} mm</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Camber Thrust (F&gamma;):</span>
                      <span className="font-mono text-emerald-300 font-bold">{camberThrustForceN} N (Inward)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Peak Tread Pressure:</span>
                      <span className="font-mono text-amber-300 font-bold">{maxRibPressureBar} bar</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-ivory-dim">Peak Shear Stress:</span>
                      <span className="font-mono text-rose-300 font-bold">{shearStressPeakKPa} kPa</span>
                    </div>
                    <div className="text-[7px] text-ivory-dim/80 pt-1 border-t border-surface-border/50">
                      Camber shifts ground pressure distribution laterally. Under high lateral acceleration, body roll restores full-width uniform contact.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. ALIGNMENT MODE: CAMBER, TOE & CASTER MIGRATION */}
          {mode === 'alignment' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Dynamic Camber Panel */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                <div className="flex justify-between items-center text-[9px]">
                  <span className="text-titanium font-bold uppercase">Dynamic Camber (&gamma;)</span>
                  <span className="text-ivory-dim">Gain: 0.035°/mm</span>
                </div>
                <div className="space-y-1 text-[8px]">
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Front Left (FL):</span>
                    <span className="font-mono text-cyan-300 font-bold">{camberFL}°</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Front Right (FR):</span>
                    <span className="font-mono text-cyan-300 font-bold">{camberFR}°</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Rear Left (RL):</span>
                    <span className="font-mono text-cyan-300 font-bold">{camberRL}°</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-ivory-dim">Rear Right (RR):</span>
                    <span className="font-mono text-cyan-300 font-bold">{camberRR}°</span>
                  </div>
                </div>
                <div className="text-[7px] text-ivory-dim/80 pt-1">
                  Camber angles compensate for roll deflection (&phi; = {telemetry.rollDeg.toFixed(1)}°) to keep tyre contact patch optimal.
                </div>
              </div>

              {/* Dynamic Toe Panel */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                <div className="flex justify-between items-center text-[9px]">
                  <span className="text-titanium font-bold uppercase">Dynamic Toe (&delta;)</span>
                  <span className="text-ivory-dim">Ackermann & Bump</span>
                </div>
                <div className="space-y-1 text-[8px]">
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Front Left (FL):</span>
                    <span className="font-mono text-emerald-300 font-bold">{toeFL}°</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Front Right (FR):</span>
                    <span className="font-mono text-emerald-300 font-bold">{toeFR}°</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Rear Left (RL):</span>
                    <span className="font-mono text-emerald-300 font-bold">{toeRL}°</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-ivory-dim">Rear Right (RR):</span>
                    <span className="font-mono text-emerald-300 font-bold">{toeRR}°</span>
                  </div>
                </div>
                <div className="text-[7px] text-ivory-dim/80 pt-1">
                  Active rear-axle steering provides high-speed co-steering and low-speed counter-steering.
                </div>
              </div>

              {/* Dynamic Caster & Trail Panel */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                <div className="flex justify-between items-center text-[9px]">
                  <span className="text-titanium font-bold uppercase">Caster & Kingpin</span>
                  <span className="text-ivory-dim">Self-Centering Torque</span>
                </div>
                <div className="space-y-1 text-[8px]">
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Dynamic Caster Angle:</span>
                    <span className="font-mono text-amber-300 font-bold">{casterFront}°</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Kingpin Inclination (KPI):</span>
                    <span className="font-mono text-ivory">11.8°</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-surface-border/50">
                    <span className="text-ivory-dim">Pneumatic Trail ($t_p$):</span>
                    <span className="font-mono text-ivory">28 mm</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-ivory-dim">Mechanical Trail ($t_m$):</span>
                    <span className="font-mono text-ivory">18 mm</span>
                  </div>
                </div>
                <div className="text-[7px] text-ivory-dim/80 pt-1">
                  Caster mechanical trail generates aligning torque Mz = Fy &middot; (tm + tp) felt through the steering column.
                </div>
              </div>
            </div>
          )}

          {/* 4. ANTI-GEOMETRY & ROLL CENTER MODE */}
          {mode === 'anti_geometry' && (
            <div className="space-y-3">
              {/* Dynamic Longitudinal Acceleration Controller & Preset Chips */}
              <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[9px]">
                  <div className="flex items-center gap-1.5 font-bold uppercase text-ivory">
                    <Sliders size={12} className="text-cyan-400" />
                    <span>Longitudinal Acceleration Dynamics & Pitch Stabilization</span>
                  </div>

                  {/* Preset buttons */}
                  <div className="flex items-center gap-1 text-[8px]">
                    <button
                      onClick={() => setAntiGeomAccelG(null)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        antiGeomAccelG === null
                          ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                      title="Follow Live Telemetry"
                    >
                      Live ({telemetry.accelG.toFixed(2)}g)
                    </button>
                    <button
                      onClick={() => setAntiGeomAccelG(-1.5)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        antiGeomAccelG === -1.5
                          ? 'bg-rose-950/60 border-rose-500 text-rose-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Full Brake (-1.5g)
                    </button>
                    <button
                      onClick={() => setAntiGeomAccelG(-0.8)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        antiGeomAccelG === -0.8
                          ? 'bg-amber-950/60 border-amber-500 text-amber-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Trail-Brake (-0.8g)
                    </button>
                    <button
                      onClick={() => setAntiGeomAccelG(0.0)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        antiGeomAccelG === 0.0
                          ? 'bg-surface-elevated border-ivory/40 text-ivory font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Coast (0.0g)
                    </button>
                    <button
                      onClick={() => setAntiGeomAccelG(0.6)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        antiGeomAccelG === 0.6
                          ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Roll-on (+0.6g)
                    </button>
                    <button
                      onClick={() => setAntiGeomAccelG(1.2)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        antiGeomAccelG === 1.2
                          ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Launch (+1.2g)
                    </button>
                  </div>
                </div>

                {/* Scrubbing slider */}
                <div className="flex items-center gap-3 pt-1">
                  <span className="text-[8px] text-rose-400 font-mono">-2.0g (Decel)</span>
                  <input
                    type="range"
                    min="-2.0"
                    max="1.5"
                    step="0.05"
                    value={effectiveAccelG}
                    onChange={(e) => setAntiGeomAccelG(parseFloat(e.target.value))}
                    className="flex-1 h-1.5 bg-surface-elevated rounded-lg appearance-none cursor-pointer accent-cyan-400"
                  />
                  <span className="text-[8px] text-emerald-400 font-mono">+1.5g (Accel)</span>
                  <span className="font-bold text-xs text-ivory w-14 text-right font-mono">
                    {effectiveAccelG > 0 ? `+${effectiveAccelG.toFixed(2)}` : effectiveAccelG.toFixed(2)}g
                  </span>
                </div>
              </div>

              {/* 2D Instantaneous Center (IC) & Linkage Geometry Visualizer */}
              <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                <div className="flex justify-between items-center text-[9px] uppercase tracking-wider text-ivory-dim">
                  <span>Instantaneous Center (IC) Linkage Schematic & Dynamic Pitch Compensation</span>
                  <span className="text-cyan-400 font-bold font-mono">
                    {isBraking
                      ? `Anti-Dive Active: ${antiDivePct}% (${pitchSuppressedDeg}° Suppressed)`
                      : isAccelerating
                      ? `Anti-Squat Active: ${antiSquatPct}% (${pitchSuppressedDeg}° Suppressed)`
                      : 'Neutral Equilibrium (0.0° Pitch)'}
                  </span>
                </div>

                <div className="relative bg-surface-elevated/40 border border-surface-border rounded p-1 overflow-hidden">
                  <svg viewBox="0 0 560 175" className="w-full h-auto select-none">
                    {/* Definitions: gradients, markers */}
                    <defs>
                      <linearGradient id="groundGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.02)" />
                        <stop offset="50%" stopColor="rgba(56,189,248,0.15)" />
                        <stop offset="100%" stopColor="rgba(255,255,255,0.02)" />
                      </linearGradient>
                      <marker id="arrowCyan" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                        <path d="M0,0 L6,3 L0,6 L2,3 Z" fill="#38bdf8" />
                      </marker>
                      <marker id="arrowEmerald" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                        <path d="M0,0 L6,3 L0,6 L2,3 Z" fill="#10b981" />
                      </marker>
                    </defs>

                    {/* Road datum surface line */}
                    <line x1="20" y1="140" x2="540" y2="140" stroke="#38bdf8" strokeWidth="1" opacity="0.4" />
                    <rect x="20" y="140" width="520" height="4" fill="url(#groundGrad)" />
                    {/* Ground ticks */}
                    {[50, 100, 150, 200, 250, 300, 350, 400, 450, 500].map((gx) => (
                      <line key={gx} x1={gx} y1="140" x2={gx} y2="144" stroke="rgba(255,255,255,0.2)" strokeWidth="0.8" />
                    ))}

                    {/* Neutral 100% Anti-Dive & Anti-Squat Ray Lines */}
                    {/* CG level is Y = 92. Front contact patch (140, 140). Rear contact patch (420, 140). */}
                    <line x1="140" y1="140" x2="310" y2="92" stroke="rgba(245, 158, 11, 0.25)" strokeDasharray="3,3" strokeWidth="1" />
                    <line x1="420" y1="140" x2="310" y2="92" stroke="rgba(245, 158, 11, 0.25)" strokeDasharray="3,3" strokeWidth="1" />
                    <text x="215" y="112" fill="rgba(245, 158, 11, 0.45)" fontSize="6" fontStyle="italic">100% Neutral Anti-Dive Line</text>
                    <text x="345" y="112" fill="rgba(245, 158, 11, 0.45)" fontSize="6" fontStyle="italic">100% Neutral Anti-Squat Line</text>

                    {/* FRONT SUSPENSION LINKAGE & IC */}
                    {/* Front upright */}
                    <line x1="140" y1="92" x2="140" y2="132" stroke="#e2e8f0" strokeWidth="2.5" />
                    {/* Front lower wishbone */}
                    <line x1="140" y1="132" x2="195" y2="128" stroke="#38bdf8" strokeWidth="2.0" />
                    {/* Front upper wishbone */}
                    <line x1="140" y1="92" x2="185" y2="96" stroke="#38bdf8" strokeWidth="2.0" />
                    {/* Extended projection lines intersecting at Front IC (390, 114) */}
                    <line x1="195" y1="128" x2="390" y2="114" stroke="#38bdf8" strokeWidth="1" strokeDasharray="2,2" opacity="0.6" />
                    <line x1="185" y1="96" x2="390" y2="114" stroke="#38bdf8" strokeWidth="1" strokeDasharray="2,2" opacity="0.6" />
                    {/* Front Instantaneous Center (IC_front) */}
                    <circle cx="390" cy="114" r="3.5" fill="#38bdf8" />
                    <circle cx="390" cy="114" r="6" fill="none" stroke="#38bdf8" strokeWidth="0.8" opacity="0.5" />
                    <text x="396" y="112" fill="#38bdf8" fontSize="6.5" fontWeight="bold">IC Front ({antiDivePct}%)</text>
                    {/* Actual dynamic force line from contact patch (140, 140) to IC (390, 114) */}
                    <line x1="140" y1="140" x2="390" y2="114" stroke="#06b6d4" strokeWidth="1.2" opacity="0.8" />

                    {/* REAR SUSPENSION LINKAGE & IC */}
                    {/* Rear upright */}
                    <line x1="420" y1="92" x2="420" y2="132" stroke="#e2e8f0" strokeWidth="2.5" />
                    {/* Rear lower control arm */}
                    <line x1="420" y1="132" x2="365" y2="129" stroke="#10b981" strokeWidth="2.0" />
                    {/* Rear upper camber link */}
                    <line x1="420" y1="92" x2="375" y2="95" stroke="#10b981" strokeWidth="2.0" />
                    {/* Extended projection lines intersecting at Rear IC (70, 114) */}
                    <line x1="365" y1="129" x2="70" y2="114" stroke="#10b981" strokeWidth="1" strokeDasharray="2,2" opacity="0.6" />
                    <line x1="375" y1="95" x2="70" y2="114" stroke="#10b981" strokeWidth="1" strokeDasharray="2,2" opacity="0.6" />
                    {/* Rear Instantaneous Center (IC_rear) */}
                    <circle cx="70" cy="114" r="3.5" fill="#10b981" />
                    <circle cx="70" cy="114" r="6" fill="none" stroke="#10b981" strokeWidth="0.8" opacity="0.5" />
                    <text x="76" y="112" fill="#10b981" fontSize="6.5" fontWeight="bold">IC Rear ({antiSquatPct}%)</text>
                    {/* Actual dynamic force line from rear contact patch (420, 140) to Rear IC (70, 114) */}
                    <line x1="420" y1="140" x2="70" y2="114" stroke="#10b981" strokeWidth="1.2" opacity="0.8" />

                    {/* VEHICLE MONOCOQUE SILHOUETTES */}
                    {/* Uncompensated Ghost Silhouette (Dashed Red/Amber) showing extreme raw pitch */}
                    <g transform={`rotate(${uncompPitchDeg * 1.5}, 310, 92)`} opacity="0.35">
                      <path
                        d="M 110,120 L 130,78 L 220,72 L 260,50 L 370,50 L 420,78 L 450,110 L 440,125 L 120,125 Z"
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth="1.2"
                        strokeDasharray="3,3"
                      />
                    </g>

                    {/* Compensated Active Silhouette (Solid Titanium) rotated by compPitchDeg */}
                    <g transform={`rotate(${compPitchDeg * 1.5}, 310, 92)`}>
                      <path
                        d="M 110,120 L 130,78 L 220,72 L 260,50 L 370,50 L 420,78 L 450,110 L 440,125 L 120,125 Z"
                        fill="rgba(148, 163, 184, 0.08)"
                        stroke="#94a3b8"
                        strokeWidth="1.5"
                      />
                      {/* Centerline datum */}
                      <line x1="120" y1="102" x2="440" y2="102" stroke="#64748b" strokeWidth="0.8" strokeDasharray="4,2" />
                    </g>

                    {/* Wheels (Road Ground Datum Anchored at Y=140) */}
                    {/* Front Wheel */}
                    <circle cx="140" cy="115" r="25" fill="#0f172a" stroke="#475569" strokeWidth="2.5" />
                    <circle cx="140" cy="115" r="16" fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3,3" />
                    <circle cx="140" cy="115" r="4" fill="#38bdf8" />
                    {/* Front Contact Patch */}
                    <ellipse cx="140" cy="140" rx="6" ry="1.5" fill="#38bdf8" />

                    {/* Rear Wheel */}
                    <circle cx="420" cy="115" r="25" fill="#0f172a" stroke="#475569" strokeWidth="2.5" />
                    <circle cx="420" cy="115" r="16" fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3,3" />
                    <circle cx="420" cy="115" r="4" fill="#10b981" />
                    {/* Rear Contact Patch */}
                    <ellipse cx="420" cy="140" rx="6" ry="1.5" fill="#10b981" />

                    {/* CENTER OF GRAVITY (CG) MARKER */}
                    <g transform="translate(310, 92)">
                      <circle cx="0" cy="0" r="7" fill="none" stroke="#f59e0b" strokeWidth="1.2" />
                      <path d="M0,0 L7,0 A7,7 0 0,0 0,-7 Z" fill="#f59e0b" />
                      <path d="M0,0 L-7,0 A7,7 0 0,0 0,7 Z" fill="#f59e0b" />
                      <text x="10" y="3" fill="#f59e0b" fontSize="7" fontWeight="bold">CG (h: {(cgHeightM * 1000).toFixed(0)}mm)</text>
                    </g>

                    {/* Dynamic Reaction Force Vectors during braking/accel */}
                    {isBraking && (
                      <g>
                        {/* Upward anti-dive mechanical support arrow at front axle */}
                        <line
                          x1="140"
                          y1="140"
                          x2="140"
                          y2="75"
                          stroke="#38bdf8"
                          strokeWidth="2"
                          markerEnd="url(#arrowCyan)"
                        />
                        <text x="145" y="80" fill="#38bdf8" fontSize="6.5" fontWeight="bold">
                          Anti-Dive +{mechanicalForceN}N
                        </text>
                      </g>
                    )}

                    {isAccelerating && (
                      <g>
                        {/* Anti-squat upward chassis pushrod arrow at rear axle */}
                        <line
                          x1="420"
                          y1="140"
                          x2="420"
                          y2="75"
                          stroke="#10b981"
                          strokeWidth="2"
                          markerEnd="url(#arrowEmerald)"
                        />
                        <text x="425" y="80" fill="#10b981" fontSize="6.5" fontWeight="bold">
                          Anti-Squat +{mechanicalForceN}N
                        </text>
                      </g>
                    )}

                    {/* Wheelbase Dimensions Annotation */}
                    <line x1="140" y1="160" x2="420" y2="160" stroke="rgba(255,255,255,0.25)" strokeWidth="0.8" />
                    <line x1="140" y1="156" x2="140" y2="164" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />
                    <line x1="420" y1="156" x2="420" y2="164" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />
                    <text x="280" y="169" fill="rgba(255,255,255,0.5)" fontSize="7" textAnchor="middle">
                      Wheelbase L = {(wheelbaseM * 1000).toFixed(0)} mm
                    </text>
                  </svg>
                </div>
              </div>

              {/* Dynamic Telemetry & Pitch Suppression Comparison Strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[9px]">
                {/* Pitch Suppression Visualizer */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Dynamic Pitch Angle</span>
                    <span className="text-cyan-400 font-bold font-mono">
                      {compPitchDeg > 0 ? `+${compPitchDeg}` : compPitchDeg}° ({effectiveAccelG < 0 ? 'Nose Dive' : 'Tail Squat'})
                    </span>
                  </div>

                  {/* Dual bar comparison: Uncompensated vs Compensated */}
                  <div className="space-y-1.5 pt-0.5">
                    <div>
                      <div className="flex justify-between text-[7.5px] text-ivory-dim mb-0.5">
                        <span>Uncompensated Raw Pitch (Springs Only):</span>
                        <span className="text-rose-400 font-mono font-bold">{uncompPitchDeg}°</span>
                      </div>
                      <div className="h-2 bg-surface-elevated rounded overflow-hidden">
                        <div
                          className="h-full bg-rose-500/80 transition-all duration-150"
                          style={{ width: `${Math.min(100, (Math.abs(uncompPitchDeg) / 4.5) * 100)}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[7.5px] text-ivory-dim mb-0.5">
                        <span>Geometric Compensated Pitch:</span>
                        <span className="text-cyan-400 font-mono font-bold">{compPitchDeg}°</span>
                      </div>
                      <div className="h-2 bg-surface-elevated rounded overflow-hidden">
                        <div
                          className="h-full bg-cyan-400 transition-all duration-150"
                          style={{ width: `${Math.min(100, (Math.abs(compPitchDeg) / 4.5) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="text-[7.5px] text-emerald-400 pt-0.5 border-t border-surface-border/50 flex justify-between">
                    <span>Suppressed Pitch Deflection:</span>
                    <span className="font-bold font-mono">
                      {pitchSuppressedDeg}° ({activeAntiPct}% Mechanical Cancellation)
                    </span>
                  </div>
                </div>

                {/* Dynamic Load Partitioning */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Longitudinal Load Transfer</span>
                    <span className="text-amber-400 font-bold font-mono">
                      {Math.round(dynamicLongLoadTransferN)} N
                    </span>
                  </div>

                  <div className="space-y-1 text-[8px]">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Rigid Inboard Link Load:</span>
                      <span className="font-mono text-cyan-300 font-bold">
                        {mechanicalForceN} N ({activeAntiPct}%)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Coilover Spring Load:</span>
                      <span className="font-mono text-ivory font-bold">
                        {springForceN} N ({100 - activeAntiPct}%)
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-ivory-dim">Pitch Moment Arm (hCG):</span>
                      <span className="font-mono text-ivory">{(cgHeightM * 1000).toFixed(0)} mm</span>
                    </div>
                  </div>

                  <div className="text-[7px] text-ivory-dim/80 pt-0.5">
                    Mechanical load bypasses damper springs and transfers directly into chassis monocoque bulkheads.
                  </div>
                </div>

                {/* Roll Center & Kinematic Axis */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Roll & Pitch Axes</span>
                    <span className="text-emerald-400 font-bold font-mono">
                      {(((rollCenterHeightRearMM - rollCenterHeightFrontMM) / (wheelbaseM * 1000)) * (180 / Math.PI)).toFixed(2)}° Inclined
                    </span>
                  </div>

                  <div className="space-y-1 text-[8px]">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Front Roll Center (hRC):</span>
                      <span className="font-mono text-cyan-400 font-bold">{rollCenterHeightFrontMM} mm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Rear Roll Center (hRC):</span>
                      <span className="font-mono text-cyan-400 font-bold">{rollCenterHeightRearMM} mm</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-ivory-dim">Rear Anti-Lift (Braking):</span>
                      <span className="font-mono text-emerald-400 font-bold">{antiLiftPct}% Geometric</span>
                    </div>
                  </div>

                  <div className="text-[7px] text-ivory-dim/80 pt-0.5">
                    Inboard wishbone axis geometry eliminates need for overly stiff pitch springs, preserving compliance.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. ROLL & ARB DYNAMICS MODE */}
          {mode === 'roll_arb' && (
            <div className="space-y-3">
              {/* Dynamic Lateral Acceleration Controller & Preset Chips */}
              <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[9px]">
                  <div className="flex items-center gap-1.5 font-bold uppercase text-ivory">
                    <Sliders size={12} className="text-cyan-400" />
                    <span>Lateral Acceleration & Anti-Roll Bar (ARB) Tuning Studio</span>
                  </div>

                  {/* Preset buttons */}
                  <div className="flex items-center gap-1 text-[8px]">
                    <button
                      onClick={() => setManualLateralG(null)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        manualLateralG === null
                          ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                      title="Follow Live Telemetry"
                    >
                      Live ({telemetry.lateralG.toFixed(2)}g)
                    </button>
                    <button
                      onClick={() => setManualLateralG(-1.5)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        manualLateralG === -1.5
                          ? 'bg-rose-950/60 border-rose-500 text-rose-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Hard L (-1.5g)
                    </button>
                    <button
                      onClick={() => setManualLateralG(-0.8)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        manualLateralG === -0.8
                          ? 'bg-amber-950/60 border-amber-500 text-amber-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Turn-in L (-0.8g)
                    </button>
                    <button
                      onClick={() => setManualLateralG(0.0)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        manualLateralG === 0.0
                          ? 'bg-surface-elevated border-ivory/40 text-ivory font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Straight (0.0g)
                    </button>
                    <button
                      onClick={() => setManualLateralG(0.8)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        manualLateralG === 0.8
                          ? 'bg-amber-950/60 border-amber-500 text-amber-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Turn-in R (+0.8g)
                    </button>
                    <button
                      onClick={() => setManualLateralG(1.5)}
                      className={`px-1.5 py-0.5 rounded border transition-all ${
                        manualLateralG === 1.5
                          ? 'bg-rose-950/60 border-rose-500 text-rose-300 font-bold'
                          : 'border-surface-border text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Hard R (+1.5g)
                    </button>
                  </div>
                </div>

                {/* Lateral G Scrubbing slider */}
                <div className="flex items-center gap-3 pt-1">
                  <span className="text-[8px] text-rose-400 font-mono">-2.0g (Left Turn)</span>
                  <input
                    type="range"
                    min="-2.0"
                    max="2.0"
                    step="0.05"
                    value={effectiveLateralG}
                    onChange={(e) => setManualLateralG(parseFloat(e.target.value))}
                    className="flex-1 h-1.5 bg-surface-elevated rounded-lg appearance-none cursor-pointer accent-cyan-400"
                  />
                  <span className="text-[8px] text-emerald-400 font-mono">+2.0g (Right Turn)</span>
                  <span className="font-bold text-xs text-ivory w-14 text-right font-mono">
                    {effectiveLateralG > 0 ? `+${effectiveLateralG.toFixed(2)}` : effectiveLateralG.toFixed(2)}g
                  </span>
                </div>
              </div>

              {/* Anti-Roll Bar Torsional Stiffness Selector Panels */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {/* Front ARB Settings */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <div className="flex justify-between items-center text-[9px]">
                    <span className="text-titanium font-bold uppercase">Front Anti-Roll Bar (Torsion Bar)</span>
                    <span className="text-cyan-400 font-bold font-mono">{frontArbRateNPerMM} N/mm ({arbFrontRollRate} Nm/deg)</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[8px]">
                    {(['soft', 'medium', 'stiff', 'track'] as const).map((lvl) => {
                      const rate = lvl === 'soft' ? 160 : lvl === 'medium' ? 240 : lvl === 'stiff' ? 320 : 420;
                      return (
                        <button
                          key={lvl}
                          onClick={() => setFrontArbSetting(lvl)}
                          className={`py-1 rounded border text-center transition-all ${
                            frontArbSetting === lvl
                              ? 'bg-cyan-950/60 border-cyan-400 text-cyan-200 font-bold'
                              : 'border-surface-border text-ivory-dim hover:text-ivory'
                          }`}
                        >
                          <span className="block capitalize">{lvl}</span>
                          <span className="text-[7px] text-ivory-dim">{rate} N/mm</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rear ARB Settings */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <div className="flex justify-between items-center text-[9px]">
                    <span className="text-titanium font-bold uppercase">Rear Anti-Roll Bar (Torsion Bar)</span>
                    <span className="text-emerald-400 font-bold font-mono">{rearArbRateNPerMM} N/mm ({arbRearRollRate} Nm/deg)</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[8px]">
                    {(['soft', 'medium', 'stiff', 'track'] as const).map((lvl) => {
                      const rate = lvl === 'soft' ? 110 : lvl === 'medium' ? 170 : lvl === 'stiff' ? 230 : 300;
                      return (
                        <button
                          key={lvl}
                          onClick={() => setRearArbSetting(lvl)}
                          className={`py-1 rounded border text-center transition-all ${
                            rearArbSetting === lvl
                              ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-bold'
                              : 'border-surface-border text-ivory-dim hover:text-ivory'
                          }`}
                        >
                          <span className="block capitalize">{lvl}</span>
                          <span className="text-[7px] text-ivory-dim">{rate} N/mm</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 2D Transverse Axle & Anti-Roll Bar Deflection Schematic */}
              <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                <div className="flex justify-between items-center text-[9px] uppercase tracking-wider text-ivory-dim">
                  <span>Transverse Axle Kinematics & ARB Torsional Twist Schematic</span>
                  <span className="text-cyan-400 font-bold font-mono">
                    Roll Gradient: {rollGradientDegPerG}&deg;/g &middot; Roll Angle: {dynamicRollAngleDeg}&deg;
                  </span>
                </div>

                <div className="relative bg-surface-elevated/40 border border-surface-border rounded p-1 overflow-hidden">
                  <svg viewBox="0 0 560 175" className="w-full h-auto select-none">
                    <defs>
                      <linearGradient id="arbTwistGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="50%" stopColor={absLatG > 1.2 ? '#f59e0b' : absLatG > 0.6 ? '#10b981' : '#38bdf8'} />
                        <stop offset="100%" stopColor="#38bdf8" />
                      </linearGradient>
                    </defs>

                    {/* Road surface datum line */}
                    <line x1="20" y1="145" x2="540" y2="145" stroke="#38bdf8" strokeWidth="1" opacity="0.4" />
                    <rect x="20" y="145" width="520" height="4" fill="url(#groundGrad)" />

                    {/* Left and Right Wheels (Grounded at Y=145) */}
                    {/* Left Wheel (X=130) */}
                    <g transform="translate(130, 115)">
                      <rect x="-18" y="-30" width="36" height="60" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="2" />
                      <line x1="0" y1="-28" x2="0" y2="28" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3,3" />
                      <circle cx="0" cy="0" r="4" fill="#38bdf8" />
                    </g>
                    {/* Right Wheel (X=430) */}
                    <g transform="translate(430, 115)">
                      <rect x="-18" y="-30" width="36" height="60" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="2" />
                      <line x1="0" y1="-28" x2="0" y2="28" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3,3" />
                      <circle cx="0" cy="0" r="4" fill="#10b981" />
                    </g>

                    {/* Subframe & Monocoque Centerline (Tilted by dynamicRollAngleDeg around Roll Center) */}
                    {/* Roll Center at (280, 132), CG at (280, 92) */}
                    <g transform={`rotate(${dynamicRollAngleDeg}, 280, 132)`}>
                      {/* Chassis Subframe Box */}
                      <path
                        d="M 180,122 L 380,122 L 370,72 L 190,72 Z"
                        fill="rgba(148, 163, 184, 0.08)"
                        stroke="#94a3b8"
                        strokeWidth="1.5"
                      />
                      {/* Vertical roll axis centerline */}
                      <line x1="280" y1="55" x2="280" y2="140" stroke="#64748b" strokeWidth="0.8" strokeDasharray="3,2" />

                      {/* Anti-Roll Bar Mounting Brackets on Subframe */}
                      <rect x="205" y="118" width="10" height="8" rx="1.5" fill="#475569" />
                      <rect x="345" y="118" width="10" height="8" rx="1.5" fill="#475569" />

                      {/* Anti-Roll Bar Center Tube (Torsion Section) */}
                      <line x1="210" y1="122" x2="350" y2="122" stroke="url(#arbTwistGrad)" strokeWidth="4.5" strokeLinecap="round" />
                    </g>

                    {/* ARB Lever Arms & Vertical Drop Links */}
                    {(() => {
                      const rad = (dynamicRollAngleDeg * Math.PI) / 180;
                      const subLX = 280 + (-70) * Math.cos(rad) - (-10) * Math.sin(rad);
                      const subLY = 132 + (-70) * Math.sin(rad) + (-10) * Math.cos(rad);
                      const subRX = 280 + (70) * Math.cos(rad) - (-10) * Math.sin(rad);
                      const subRY = 132 + (70) * Math.sin(rad) + (-10) * Math.cos(rad);

                      return (
                        <g>
                          {/* Left Wishbone: Subframe to Left Hub */}
                          <line x1={subLX} y1={subLY} x2="130" y2="125" stroke="#38bdf8" strokeWidth="2.5" />
                          {/* Right Wishbone: Subframe to Right Hub */}
                          <line x1={subRX} y1={subRY} x2="430" y2="125" stroke="#10b981" strokeWidth="2.5" />

                          {/* Left ARB Drop-Link */}
                          <line x1={subLX + 5} y1={subLY - 4} x2="155" y2="125" stroke="#f59e0b" strokeWidth="2" strokeDasharray="2,2" />
                          {/* Right ARB Drop-Link */}
                          <line x1={subRX - 5} y1={subRY - 4} x2="405" y2="125" stroke="#f59e0b" strokeWidth="2" strokeDasharray="2,2" />

                          {/* Drop-link joints */}
                          <circle cx="155" cy="125" r="3" fill="#f59e0b" />
                          <circle cx="405" cy="125" r="3" fill="#f59e0b" />
                        </g>
                      );
                    })()}

                    {/* Roll Center (RC) Marker at (280, 132) */}
                    <g transform="translate(280, 132)">
                      <circle cx="0" cy="0" r="4.5" fill="#38bdf8" />
                      <line x1="-7" y1="0" x2="7" y2="0" stroke="#38bdf8" strokeWidth="1" />
                      <line x1="0" y1="-7" x2="0" y2="7" stroke="#38bdf8" strokeWidth="1" />
                      <text x="8" y="3" fill="#38bdf8" fontSize="7" fontWeight="bold">RC ({rollCenterHeightFrontMM}mm)</text>
                    </g>

                    {/* Center of Gravity (CG) Marker at (280, 92) */}
                    <g transform="translate(280, 92)">
                      <circle cx="0" cy="0" r="6" fill="none" stroke="#f59e0b" strokeWidth="1.2" />
                      <path d="M0,0 L6,0 A6,6 0 0,0 0,-6 Z" fill="#f59e0b" />
                      <path d="M0,0 L-6,0 A6,6 0 0,0 0,6 Z" fill="#f59e0b" />
                      <text x="9" y="3" fill="#f59e0b" fontSize="7" fontWeight="bold">CG (440mm)</text>
                    </g>

                    {/* Roll Moment Arm (harm) Dimension */}
                    <line x1="265" y1="92" x2="265" y2="132" stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                    <line x1="261" y1="92" x2="269" y2="92" stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                    <line x1="261" y1="132" x2="269" y2="132" stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                    <text x="260" y="114" fill="rgba(255,255,255,0.7)" fontSize="6" textAnchor="end">
                      harm={(rollArmM * 1000).toFixed(0)}mm
                    </text>

                    {/* Torsional Restoring Arrows during lateral acceleration */}
                    {absLatG > 0.1 && (
                      <g>
                        <path
                          d={effectiveLateralG > 0 ? "M 255,60 A 25,25 0 0,1 305,60" : "M 305,60 A 25,25 0 0,1 255,60"}
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="1.8"
                          markerEnd="url(#arrowCyan)"
                        />
                        <text x="280" y="52" fill="#38bdf8" fontSize="6.5" textAnchor="middle" fontWeight="bold">
                          Roll Moment: {rollMomentNm} Nm
                        </text>
                      </g>
                    )}

                    {/* Track Width Annotation */}
                    <line x1="130" y1="160" x2="430" y2="160" stroke="rgba(255,255,255,0.25)" strokeWidth="0.8" />
                    <line x1="130" y1="156" x2="130" y2="164" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />
                    <line x1="430" y1="156" x2="430" y2="164" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />
                    <text x="280" y="169" fill="rgba(255,255,255,0.5)" fontSize="7" textAnchor="middle">
                      Track Front = {(trackFrontM * 1000).toFixed(0)} mm
                    </text>
                  </svg>
                </div>
              </div>

              {/* Dynamic Telemetry & Handling Balance Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[9px]">
                {/* Dynamic Body Roll & Gradient */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Body Roll Deflection (&phi;)</span>
                    <span className="text-cyan-400 font-bold font-mono">
                      {dynamicRollAngleDeg}&deg; ({effectiveLateralG > 0 ? 'Right Roll' : effectiveLateralG < 0 ? 'Left Roll' : 'Level'})
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-0.5">
                    <div className="flex justify-between text-[7.5px] text-ivory-dim">
                      <span>Roll Gradient:</span>
                      <span className="text-emerald-400 font-mono font-bold">{rollGradientDegPerG}&deg;/g</span>
                    </div>
                    <div className="h-2 bg-surface-elevated rounded overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 transition-all duration-150"
                        style={{ width: `${Math.min(100, (Math.abs(dynamicRollAngleDeg) / 3.0) * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-[7.5px] text-ivory-dim pt-0.5 border-t border-surface-border/50 flex justify-between">
                    <span>Roll Moment Arm (hCG - hRC):</span>
                    <span className="font-bold font-mono text-ivory">{(rollArmM * 1000).toFixed(0)} mm</span>
                  </div>
                </div>

                {/* Roll Stiffness Distribution */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Stiffness Distribution</span>
                    <span className="text-amber-400 font-bold font-mono">
                      {totalRollStiffness} Nm/deg
                    </span>
                  </div>

                  <div className="space-y-1 text-[8px]">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Front Axle Stiffness:</span>
                      <span className="font-mono text-cyan-300 font-bold">
                        {totalFrontRollStiffness} Nm/deg ({frontRollStiffnessPct}%)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Rear Axle Stiffness:</span>
                      <span className="font-mono text-emerald-300 font-bold">
                        {totalRearRollStiffness} Nm/deg ({rearRollStiffnessPct}%)
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-ivory-dim">Neutral Threshold:</span>
                      <span className="font-mono text-ivory">53.0% Front</span>
                    </div>
                  </div>
                </div>

                {/* Handling Balance (Understeer / Oversteer) */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Handling Balance Index</span>
                    <span className={`font-bold font-mono ${
                      handlingBalance === 'Understeer Bias'
                        ? 'text-rose-400'
                        : handlingBalance === 'Oversteer Bias'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}>
                      {handlingBalance}
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Front Roll Bias Delta:</span>
                      <span className="font-mono text-ivory font-bold">
                        {balanceDelta > 0 ? `+${balanceDelta}` : balanceDelta}% vs Neutral
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      {handlingBalance === 'Understeer Bias'
                        ? 'Stiff front ARB transfers more lateral load to front outside tire, causing front slip angle saturation first (stable turn-in push).'
                        : handlingBalance === 'Oversteer Bias'
                        ? 'Stiff rear ARB transfers more lateral load to rear outside tire, inducing throttle-steerable rotation and oversteer slip.'
                        : 'Balanced roll distribution matches rear-engine inertial moments, enabling razor-sharp apex pivoting.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: Kingpin & Scrub Radius Studio */}
          {mode === 'kingpin_scrub' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      FRONT WHEEL UPRIGHT & KINGPIN SCRUB RADIUS METROLOGY STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Steering Axis Inclination (KPI / SAI), Ground Scrub Radius, Mechanical & Pneumatic Trail, Carcass Lateral Deflection & Self-Aligning Torque
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[8.5px]">
                    <span className="text-ivory-dim">Scrub Radius:</span>
                    <span className={`px-2 py-0.5 rounded font-bold font-mono ${
                      scrubType === 'Positive' ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30' :
                      scrubType === 'Negative' ? 'bg-cyan-950/80 text-cyan-400 border border-cyan-500/30' :
                      'bg-amber-950/80 text-amber-400 border border-amber-500/30'
                    }`}>
                      {scrubRadiusMM > 0 ? `+${scrubRadiusMM}` : scrubRadiusMM} mm ({scrubType})
                    </span>
                  </div>
                </div>

                {/* Interactive Sliders & Presets */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[8.5px]">
                  {/* KPI Angle Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Kingpin Angle (KPI)</span>
                      <span className="text-ivory font-bold font-mono">{kpiAngleDeg.toFixed(1)}°</span>
                    </div>
                    <input
                      type="range"
                      min="9.0"
                      max="15.0"
                      step="0.5"
                      value={kpiAngleDeg}
                      onChange={(e) => setKpiAngleDeg(parseFloat(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setKpiAngleDeg(9.5)} className="hover:text-ivory">9.5°</button>
                      <button onClick={() => setKpiAngleDeg(11.5)} className="text-titanium font-bold underline">11.5° (GT3 RS)</button>
                      <button onClick={() => setKpiAngleDeg(14.0)} className="hover:text-ivory">14.0°</button>
                    </div>
                  </div>

                  {/* Caster Angle Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Caster Angle</span>
                      <span className="text-ivory font-bold font-mono">{casterAngleDeg.toFixed(1)}°</span>
                    </div>
                    <input
                      type="range"
                      min="5.0"
                      max="12.0"
                      step="0.5"
                      value={casterAngleDeg}
                      onChange={(e) => setCasterAngleDeg(parseFloat(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setCasterAngleDeg(6.0)} className="hover:text-ivory">6.0°</button>
                      <button onClick={() => setCasterAngleDeg(8.5)} className="text-titanium font-bold underline">8.5° (GT3 RS)</button>
                      <button onClick={() => setCasterAngleDeg(11.0)} className="hover:text-ivory">11.0°</button>
                    </div>
                  </div>

                  {/* Wheel Offset ET */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Wheel Offset (ET)</span>
                      <span className="text-ivory font-bold font-mono">+{wheelOffsetETMM} mm</span>
                    </div>
                    <input
                      type="range"
                      min="30"
                      max="60"
                      step="1"
                      value={wheelOffsetETMM}
                      onChange={(e) => setWheelOffsetETMM(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setWheelOffsetETMM(35)} className="hover:text-ivory">ET35</button>
                      <button onClick={() => setWheelOffsetETMM(45)} className="text-titanium font-bold underline">ET45 (OEM)</button>
                      <button onClick={() => setWheelOffsetETMM(55)} className="hover:text-ivory">ET55</button>
                    </div>
                  </div>

                  {/* Split-Mu Braking Imbalance */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Split-μ Braking ΔFx</span>
                      <span className="text-ivory font-bold font-mono">{brakingImbalanceN} N</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="3000"
                      step="100"
                      value={brakingImbalanceN}
                      onChange={(e) => setBrakingImbalanceN(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setBrakingImbalanceN(0)} className="hover:text-ivory">0 N (Symm)</button>
                      <button onClick={() => setBrakingImbalanceN(1500)} className="text-titanium font-bold underline">1500 N</button>
                      <button onClick={() => setBrakingImbalanceN(2800)} className="hover:text-ivory">2800 N</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2D Front Wheel Upright & Kingpin Geometry SVG Schematic */}
              <div className="bg-surface p-3 rounded border border-surface-border flex flex-col items-center">
                <div className="w-full flex justify-between items-center text-[8.5px] text-ivory-dim mb-2 px-1">
                  <span className="text-titanium uppercase font-bold">
                    FRONTAL ELEVATION: KINGPIN STEERING AXIS & GROUND SCRUB RADIUS SCHEMATIC
                  </span>
                  <span className="font-mono text-cyan-400">
                    KPI: {kpiAngleDeg.toFixed(1)}° | Scrub: {scrubRadiusMM > 0 ? `+${scrubRadiusMM}` : scrubRadiusMM} mm | Caster: {casterAngleDeg.toFixed(1)}°
                  </span>
                </div>

                <div className="w-full max-w-[620px] aspect-[2/1] bg-background/90 rounded border border-surface-border/80 overflow-hidden relative">
                  <svg viewBox="0 0 600 300" className="w-full h-full">
                    {/* Definitions for Gradients & Markers */}
                    <defs>
                      <linearGradient id="kingpinAxisGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#22c55e" stopOpacity="0.9" />
                      </linearGradient>
                      <pattern id="roadHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                        <line x1="0" y1="0" x2="0" y2="8" stroke="#334155" strokeWidth="1" />
                      </pattern>
                    </defs>

                    {/* Road Surface Line & Hatch */}
                    <rect x="20" y="250" width="560" height="40" fill="url(#roadHatch)" opacity="0.3" />
                    <line x1="20" y1="250" x2="580" y2="250" stroke="#64748b" strokeWidth="2" />
                    <text x="30" y="275" fill="#64748b" fontSize="8" fontFamily="monospace">GROUND DATUM (Z=0.00)</text>

                    {/* Wheel Center Vertical Axis (Tire Centerline) */}
                    <line x1="330" y1="30" x2="330" y2="250" stroke="#0ea5e9" strokeWidth="1.5" strokeDasharray="5,4" />
                    <text x="335" y="45" fill="#38bdf8" fontSize="8" fontFamily="monospace" fontWeight="bold">TIRE CENTERLINE</text>

                    {/* Wheel Hub Mounting Face */}
                    {(() => {
                      const hubX = 330 - (wheelOffsetETMM * 1.4);
                      return (
                        <g>
                          <line x1={hubX} y1="90" x2={hubX} y2="190" stroke="#94a3b8" strokeWidth="2.5" />
                          <rect x={hubX - 8} y="115" width="8" height="50" fill="#475569" stroke="#94a3b8" strokeWidth="1" />
                          <line x1={hubX} y1="140" x2="330" y2="140" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3,2" />
                          <text x={(hubX + 330) / 2} y="135" fill="#fbbf24" fontSize="7.5" fontFamily="monospace" textAnchor="middle">
                            ET +{wheelOffsetETMM}mm
                          </text>
                        </g>
                      );
                    })()}

                    {/* Tire Cross-section Silhouette at Ground Level */}
                    <rect x="270" y="80" width="120" height="170" rx="6" fill="#1e293b" fillOpacity="0.6" stroke="#475569" strokeWidth="1.5" />
                    <line x1="270" y1="250" x2="390" y2="250" stroke="#38bdf8" strokeWidth="3" />
                    <text x="330" y="244" fill="#94a3b8" fontSize="7" fontFamily="monospace" textAnchor="middle">275/35 R20 TIRE</text>

                    {/* Carcass Lateral Compliance Deflection Arrow under Fy */}
                    {(() => {
                      const deflX = 330 + (carcassDeflectionMM * 1.8);
                      return (
                        <g>
                          <path d={`M 330 230 Q 330 245 ${deflX} 250`} fill="none" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="3,2" />
                          <circle cx={deflX} cy="250" r="3" fill="#f43f5e" />
                          <text x="400" y="235" fill="#f43f5e" fontSize="7" fontFamily="monospace">
                            Carcass Flex: +{carcassDeflectionMM}mm
                          </text>
                        </g>
                      );
                    })()}

                    {/* Upper Ball Joint (UBJ) and Lower Ball Joint (LBJ) */}
                    {(() => {
                      const ubjX = 245;
                      const ubjY = 70;
                      const lbjX = 215;
                      const lbjY = 210;

                      // Kingpin Axis Line Equation: through UBJ and LBJ extended to ground y=250
                      const slope = (lbjY - ubjY) / (lbjX - ubjX); // dy/dx
                      const groundX = ubjX + (250 - ubjY) / slope;

                      return (
                        <g>
                          {/* Upper & Lower Wishbones schematic */}
                          <line x1="100" y1="85" x2={ubjX} y2={ubjY} stroke="#64748b" strokeWidth="2.5" />
                          <line x1="80" y1="220" x2={lbjX} y2={lbjY} stroke="#64748b" strokeWidth="3" />

                          {/* Upright / Spindle Carrier body */}
                          <path
                            d={`M ${ubjX} ${ubjY} L ${lbjX} ${lbjY} L ${330 - (wheelOffsetETMM * 1.4)} 140 Z`}
                            fill="#334155"
                            fillOpacity="0.4"
                            stroke="#64748b"
                            strokeWidth="1.5"
                          />

                          {/* Kingpin Steering Axis (SAI line) */}
                          <line
                            x1={ubjX - (ubjX - groundX) * 0.25}
                            y1={ubjY - (250 - ubjY) * 0.25}
                            x2={groundX}
                            y2={250}
                            stroke="url(#kingpinAxisGrad)"
                            strokeWidth="2.5"
                          />

                          {/* UBJ & LBJ Pivot Markers */}
                          <circle cx={ubjX} cy={ubjY} r="4.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
                          <circle cx={lbjX} cy={lbjY} r="4.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
                          <text x={ubjX - 8} y={ubjY - 8} fill="#38bdf8" fontSize="7.5" fontFamily="monospace" textAnchor="end">UBJ (Pivot)</text>
                          <text x={lbjX - 8} y={lbjY + 12} fill="#38bdf8" fontSize="7.5" fontFamily="monospace" textAnchor="end">LBJ (Pivot)</text>

                          {/* KPI Inclination Arc at UBJ */}
                          <path d={`M ${ubjX} ${ubjY} L ${ubjX} ${ubjY + 50}`} stroke="#94a3b8" strokeWidth="1" strokeDasharray="2,2" />
                          <path
                            d={`M ${ubjX} ${ubjY + 35} A 35 35 0 0 1 ${ubjX + 8} ${ubjY + 34}`}
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="1.5"
                          />
                          <text x={ubjX + 14} y={ubjY + 45} fill="#38bdf8" fontSize="7.5" fontFamily="monospace" fontWeight="bold">
                            {kpiAngleDeg.toFixed(1)}° KPI
                          </text>

                          {/* Kingpin Ground Intersect Point */}
                          <circle cx={groundX} cy="250" r="4.5" fill="#22c55e" stroke="#ffffff" strokeWidth="1.5" />
                          <text x={groundX} y="265" fill="#4ade80" fontSize="7.5" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                            SAI INTERSECT
                          </text>

                          {/* Scrub Radius Dimension Bracket at Ground */}
                          <g>
                            <line x1="330" y1="280" x2="330" y2="292" stroke="#0ea5e9" strokeWidth="1" />
                            <line x1={groundX} y1="280" x2={groundX} y2="292" stroke="#22c55e" strokeWidth="1" />
                            <line x1={groundX} y1="286" x2="330" y2="286" stroke="#f59e0b" strokeWidth="1.5" />
                            <polygon points={`${groundX},286 ${groundX + 4},283 ${groundX + 4},289`} fill="#f59e0b" />
                            <polygon points={`330,286 326,283 326,289`} fill="#f59e0b" />
                            <text
                              x={(groundX + 330) / 2}
                              y="282"
                              fill="#fbbf24"
                              fontSize="8"
                              fontFamily="monospace"
                              textAnchor="middle"
                              fontWeight="bold"
                            >
                              Scrub: {scrubRadiusMM > 0 ? `+${scrubRadiusMM}` : scrubRadiusMM}mm ({scrubType})
                            </text>
                          </g>
                        </g>
                      );
                    })()}

                    {/* Trail Metrics Inset Box */}
                    <g transform="translate(420, 30)">
                      <rect width="160" height="95" rx="4" fill="#0f172a" fillOpacity="0.8" stroke="#334155" strokeWidth="1" />
                      <text x="10" y="16" fill="#cbd5e1" fontSize="8" fontFamily="monospace" fontWeight="bold">TRAIL METROLOGY</text>
                      <line x1="10" y1="22" x2="150" y2="22" stroke="#334155" strokeWidth="1" />
                      <text x="10" y="36" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Caster Angle: <tspan fill="#ffffff" fontWeight="bold">{casterAngleDeg.toFixed(1)}°</tspan></text>
                      <text x="10" y="50" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Mech Trail: <tspan fill="#38bdf8" fontWeight="bold">+{mechanicalTrailMM}mm</tspan></text>
                      <text x="10" y="64" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Pneumatic Trail: <tspan fill="#4ade80" fontWeight="bold">+{pneumaticTrailMM}mm</tspan></text>
                      <text x="10" y="78" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Total Trail (Lt): <tspan fill="#fbbf24" fontWeight="bold">+{totalTrailMM}mm</tspan></text>
                      <text x="10" y="90" fill="#94a3b8" fontSize="7" fontFamily="monospace">Spindle SAT: <tspan fill="#f43f5e" fontWeight="bold">{selfAligningTorqueNm} Nm</tspan></text>
                    </g>
                  </svg>
                </div>
              </div>

              {/* 3 Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[9px]">
                {/* Scrub Radius & Dynamic Compliance */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Ground Scrub Radius</span>
                    <span className={`font-bold font-mono ${
                      scrubType === 'Positive' ? 'text-emerald-400' : scrubType === 'Negative' ? 'text-cyan-400' : 'text-amber-400'
                    }`}>
                      {scrubRadiusMM > 0 ? `+${scrubRadiusMM}` : scrubRadiusMM} mm ({scrubType})
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Dynamic Scrub (Carcass Flex):</span>
                      <span className="font-mono text-ivory font-bold">
                        {dynamicScrubRadiusMM > 0 ? `+${dynamicScrubRadiusMM}` : dynamicScrubRadiusMM} mm
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Carcass Sideways Compliance:</span>
                      <span className="font-mono text-cyan-400 font-bold">
                        +{carcassDeflectionMM} mm @ {frontCornerFyN} N Fy
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Positive scrub radius (+12mm on GT3 RS virtual double-wishbones) gives the driver crisp, organic road texture feedback and creates an opposing yaw moment during one-wheel curb impacts.
                    </p>
                  </div>
                </div>

                {/* Self-Aligning Steering Feedback */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Self-Aligning Torque (Mz)</span>
                    <span className="text-cyan-400 font-bold font-mono">{selfAligningTorqueNm} Nm</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Mechanical Trail (tm):</span>
                      <span className="font-mono text-ivory font-bold">+{mechanicalTrailMM} mm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Pneumatic Brush Trail (tp):</span>
                      <span className="font-mono text-ivory font-bold">+{pneumaticTrailMM} mm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Estimated Rim Torque:</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        ~{(selfAligningTorqueNm / 18.5).toFixed(1)} Nm (Post-EPS)
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      At corner apex when tire slip angle exceeds peak grip (8°), pneumatic trail drops towards zero, providing the driver with immediate tactile feedback that front tire traction has saturated.
                    </p>
                  </div>
                </div>

                {/* Split-Mu Braking Kickback */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Split-μ Braking Kickback</span>
                    <span className={`font-bold font-mono ${
                      kickbackTorqueNm > 25 ? 'text-rose-400' : kickbackTorqueNm > 15 ? 'text-amber-400' : 'text-emerald-400'
                    }`}>
                      {kickbackTorqueNm} Nm
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Braking Imbalance (ΔFx):</span>
                      <span className="font-mono text-ivory font-bold">{brakingImbalanceN} N</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Steering Kickback Sensitivity:</span>
                      <span className="font-mono text-ivory font-bold">
                        {kickbackTorqueNm > 25 ? 'High (Hold Firmly)' : kickbackTorqueNm > 15 ? 'Moderate' : 'Stable / Well-Damped'}
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      When braking across split-friction surfaces (e.g. wet paint or curb stones), unequal retarding forces create a spindle torque through the scrub radius arm, automatically countered by the electronic power steering rack.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: Kinematic Ackermann Steering Geometry Studio */}
          {mode === 'ackermann' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      KINEMATIC ACKERMANN STEERING GEOMETRY STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Inside vs Outside Wheel Steer Angle Delta (Δδ), Turning Radius Arc, Ackermann Linkage Geometry & Low-Speed Tire Scrub
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[8.5px]">
                    <span className="text-ivory-dim">Setup Calibration:</span>
                    <span className="px-2 py-0.5 rounded font-bold font-mono bg-titanium/20 text-titanium border border-titanium/40">
                      {ackermannData.modeName} ({ackermannPct}%)
                    </span>
                  </div>
                </div>

                {/* Steering Wheel Lock Presets & Angle Slider */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[8.5px]">
                  {/* Steering Wheel Angle Control */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Steering Wheel Lock</span>
                      <span className="text-ivory font-bold font-mono">
                        {effectiveSteerWheelDeg > 0 ? `+${effectiveSteerWheelDeg.toFixed(0)}` : effectiveSteerWheelDeg.toFixed(0)}°
                        <span className="text-ivory-dim text-[7.5px] font-normal ml-1">
                          (Road Wheel: {avgSteerAngle.toFixed(1)}°)
                        </span>
                      </span>
                    </div>

                    <input
                      type="range"
                      min="-540"
                      max="540"
                      step="10"
                      value={effectiveSteerWheelDeg}
                      onChange={(e) => setManualSteerWheelAngle(parseFloat(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    {/* Presets */}
                    <div className="flex justify-between text-[7.5px] gap-1">
                      <button
                        onClick={() => setManualSteerWheelAngle(-540)}
                        className={`px-1.5 py-0.5 rounded border transition-all ${
                          effectiveSteerWheelDeg === -540 ? 'bg-titanium text-background font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        Full L (-540°)
                      </button>
                      <button
                        onClick={() => setManualSteerWheelAngle(-270)}
                        className={`px-1.5 py-0.5 rounded border transition-all ${
                          effectiveSteerWheelDeg === -270 ? 'bg-titanium text-background font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        Apex L (-270°)
                      </button>
                      <button
                        onClick={() => setManualSteerWheelAngle(0)}
                        className={`px-1.5 py-0.5 rounded border transition-all ${
                          effectiveSteerWheelDeg === 0 ? 'bg-titanium text-background font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        Center (0°)
                      </button>
                      <button
                        onClick={() => setManualSteerWheelAngle(270)}
                        className={`px-1.5 py-0.5 rounded border transition-all ${
                          effectiveSteerWheelDeg === 270 ? 'bg-titanium text-background font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        Apex R (+270°)
                      </button>
                      <button
                        onClick={() => setManualSteerWheelAngle(540)}
                        className={`px-1.5 py-0.5 rounded border transition-all ${
                          effectiveSteerWheelDeg === 540 ? 'bg-titanium text-background font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        Full R (+540°)
                      </button>
                    </div>
                  </div>

                  {/* Ackermann Calibration Setup */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Ackermann Calibration</span>
                      <span className="text-cyan-400 font-bold font-mono">{ackermannPct}% Ackermann</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[7.5px]">
                      <button
                        onClick={() => setAckermannPct(100)}
                        className={`p-1.5 rounded border text-left transition-all ${
                          ackermannPct === 100 ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        <span className="block font-bold">100% Pure Ackermann</span>
                        <span className="text-[7px] text-ivory-dim">Civilian / Zero parking scrub</span>
                      </button>

                      <button
                        onClick={() => setAckermannPct(65)}
                        className={`p-1.5 rounded border text-left transition-all ${
                          ackermannPct === 65 ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        <span className="block font-bold">65% Pro-Track (GT3 RS)</span>
                        <span className="text-[7px] text-ivory-dim">Optimal high-g cornering grip</span>
                      </button>

                      <button
                        onClick={() => setAckermannPct(0)}
                        className={`p-1.5 rounded border text-left transition-all ${
                          ackermannPct === 0 ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        <span className="block font-bold">0% Parallel Racing</span>
                        <span className="text-[7px] text-ivory-dim">Formula / Sprint track setup</span>
                      </button>

                      <button
                        onClick={() => setAckermannPct(-25)}
                        className={`p-1.5 rounded border text-left transition-all ${
                          ackermannPct === -25 ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        <span className="block font-bold">-25% Anti-Ackermann</span>
                        <span className="text-[7px] text-ivory-dim">High aero downforce setups</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2D Top-down Steering Trapezoid & Turning Radius Schematic */}
              <div className="bg-surface p-3 rounded border border-surface-border flex flex-col items-center">
                <div className="w-full flex justify-between items-center text-[8.5px] text-ivory-dim mb-2 px-1">
                  <span className="text-titanium uppercase font-bold">
                    PLAN VIEW: ACKERMANN STEERING LINKAGE TRAPEZOID & INSTANTANEOUS TURN CENTER (IC)
                  </span>
                  <span className="font-mono text-cyan-400">
                    Inside: {ackermannData.insideSteerDeg > 0 ? `+${ackermannData.insideSteerDeg}` : ackermannData.insideSteerDeg}° | Outside: {ackermannData.outsideSteerDeg > 0 ? `+${ackermannData.outsideSteerDeg}` : ackermannData.outsideSteerDeg}° | Δδ: {ackermannData.steerDeltaDeg}°
                  </span>
                </div>

                <div className="w-full max-w-[620px] aspect-[2/1] bg-background/90 rounded border border-surface-border/80 overflow-hidden relative">
                  <svg viewBox="0 0 600 300" className="w-full h-full">
                    <defs>
                      <linearGradient id="chassisBeamGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#334155" stopOpacity="0.8" />
                        <stop offset="100%" stopColor="#1e293b" stopOpacity="0.8" />
                      </linearGradient>
                    </defs>

                    {/* Chassis Outline */}
                    <rect x="220" y="50" width="160" height="200" rx="10" fill="url(#chassisBeamGrad)" stroke="#475569" strokeWidth="1" strokeDasharray="4,3" />
                    <line x1="300" y1="30" x2="300" y2="270" stroke="#64748b" strokeWidth="1" strokeDasharray="3,3" />

                    {/* Rear Axle Datum (Fixed Y = 230) */}
                    <line x1="160" y1="230" x2="440" y2="230" stroke="#94a3b8" strokeWidth="3" />
                    <rect x="150" y="210" width="20" height="40" rx="3" fill="#334155" stroke="#64748b" strokeWidth="1" />
                    <rect x="430" y="210" width="20" height="40" rx="3" fill="#334155" stroke="#64748b" strokeWidth="1" />
                    <text x="300" y="244" fill="#94a3b8" fontSize="7" fontFamily="monospace" textAnchor="middle">REAR AXLE DATUM</text>

                    {/* Front Axle (Y = 85) */}
                    <line x1="180" y1="85" x2="420" y2="85" stroke="#64748b" strokeWidth="2.5" />

                    {/* Steering Rack Housing (Y = 70) */}
                    {(() => {
                      const rackTravel = (avgSteerAngle * 1.25);
                      return (
                        <g>
                          <rect x="250" y="66" width="100" height="8" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
                          <line x1={250 + rackTravel} y1="70" x2={350 + rackTravel} y2="70" stroke="#38bdf8" strokeWidth="3" />

                          {/* Left and Right Tie-Rods */}
                          <line x1={250 + rackTravel} y1="70" x2="195" y2="80" stroke="#38bdf8" strokeWidth="1.5" />
                          <line x1={350 + rackTravel} y1="70" x2="405" y2="80" stroke="#38bdf8" strokeWidth="1.5" />
                          <circle cx={250 + rackTravel} cy="70" r="3" fill="#38bdf8" />
                          <circle cx={350 + rackTravel} cy="70" r="3" fill="#38bdf8" />
                          <text x="300" y="62" fill="#38bdf8" fontSize="7" fontFamily="monospace" textAnchor="middle">STEERING RACK</text>
                        </g>
                      );
                    })()}

                    {/* Front Wheels (Left & Right) with dynamic Steer Angles */}
                    {(() => {
                      const isTurnLeft = effectiveSteerWheelDeg > 0;
                      const leftWheelAngle = isTurnLeft ? ackermannData.insideSteerDeg : ackermannData.outsideSteerDeg;
                      const rightWheelAngle = isTurnLeft ? ackermannData.outsideSteerDeg : ackermannData.insideSteerDeg;

                      return (
                        <g>
                          {/* Left Front Wheel (Kingpin at 190, 85) */}
                          <g transform={`translate(190, 85) rotate(${leftWheelAngle})`}>
                            {/* Wheel rect */}
                            <rect x="-10" y="-22" width="20" height="44" rx="3" fill="#1e293b" stroke={isTurnLeft ? '#38bdf8' : '#94a3b8'} strokeWidth="1.5" />
                            {/* Tread lines */}
                            <line x1="-5" y1="-18" x2="-5" y2="18" stroke="#475569" strokeWidth="1" />
                            <line x1="5" y1="-18" x2="5" y2="18" stroke="#475569" strokeWidth="1" />
                            <circle cx="0" cy="0" r="3" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
                          </g>

                          {/* Right Front Wheel (Kingpin at 410, 85) */}
                          <g transform={`translate(410, 85) rotate(${rightWheelAngle})`}>
                            {/* Wheel rect */}
                            <rect x="-10" y="-22" width="20" height="44" rx="3" fill="#1e293b" stroke={!isTurnLeft ? '#38bdf8' : '#94a3b8'} strokeWidth="1.5" />
                            {/* Tread lines */}
                            <line x1="-5" y1="-18" x2="-5" y2="18" stroke="#475569" strokeWidth="1" />
                            <line x1="5" y1="-18" x2="5" y2="18" stroke="#475569" strokeWidth="1" />
                            <circle cx="0" cy="0" r="3" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
                          </g>

                          {/* Spindle Projection Lines to Turn Center */}
                          {absAvgSteer > 2 && (
                            <g>
                              {isTurnLeft ? (
                                <>
                                  {/* Left Turn: Center of turn is to the left of vehicle on Rear Axle Line */}
                                  <line x1="190" y1="85" x2="40" y2="230" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4,3" />
                                  <line x1="410" y1="85" x2="40" y2="230" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4,3" />
                                  <circle cx="40" cy="230" r="4.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
                                  <text x="40" y="246" fill="#fbbf24" fontSize="7.5" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                                    IC TURN CENTER
                                  </text>
                                </>
                              ) : (
                                <>
                                  {/* Right Turn: Center of turn is to the right of vehicle */}
                                  <line x1="190" y1="85" x2="560" y2="230" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4,3" />
                                  <line x1="410" y1="85" x2="560" y2="230" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4,3" />
                                  <circle cx="560" cy="230" r="4.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
                                  <text x="560" y="246" fill="#fbbf24" fontSize="7.5" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                                    IC TURN CENTER
                                  </text>
                                </>
                              )}
                            </g>
                          )}
                        </g>
                      );
                    })()}

                    {/* Wheel Angle Readouts */}
                    <text x="175" y="55" fill="#38bdf8" fontSize="8" fontFamily="monospace" textAnchor="end" fontWeight="bold">
                      FL: {effectiveSteerWheelDeg > 0 ? ackermannData.insideSteerDeg : ackermannData.outsideSteerDeg}°
                    </text>
                    <text x="425" y="55" fill="#38bdf8" fontSize="8" fontFamily="monospace" textAnchor="start" fontWeight="bold">
                      FR: {effectiveSteerWheelDeg > 0 ? ackermannData.outsideSteerDeg : ackermannData.insideSteerDeg}°
                    </text>
                  </svg>
                </div>
              </div>

              {/* 3 Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[9px]">
                {/* Steer Angle Delta Card */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Steer Angle Delta (Δδ)</span>
                    <span className="text-cyan-400 font-bold font-mono">{ackermannData.steerDeltaDeg}°</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Inside Wheel Angle (δi):</span>
                      <span className="font-mono text-ivory font-bold">{ackermannData.insideSteerDeg}°</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Outside Wheel Angle (δo):</span>
                      <span className="font-mono text-ivory font-bold">{ackermannData.outsideSteerDeg}°</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Pure Geometric Target:</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {Number(Math.abs(ackermannData.pureInsideDeg - ackermannData.pureOutsideDeg).toFixed(2))}°
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      {ackermannPct >= 95
                        ? '100% Pure Ackermann ensures both front wheel spindles intersect precisely on the rear axle line, eliminating all geometric tire scrub.'
                        : ackermannPct >= 50
                        ? '65% Pro-Ackermann (Porsche GT3 RS calibration) trades slight low-speed scrub for optimal tire slip angle alignment at track speeds.'
                        : 'Parallel / Anti-Ackermann forces the outside front tire to work harder, generating aggressive initial turn-in bite.'}
                    </p>
                  </div>
                </div>

                {/* Turning Radius & Geometry Index */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Turning Radius (R_turn)</span>
                    <span className="text-ivory font-bold font-mono">
                      {ackermannData.turningRadiusM > 100 ? 'Straight' : `${ackermannData.turningRadiusM} m`}
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Curb-to-Curb Turning Circle:</span>
                      <span className="font-mono text-ivory font-bold">
                        {ackermannData.turningRadiusM > 100 ? 'N/A' : `${Number((ackermannData.turningRadiusM * 2 + 1.2).toFixed(1))} m`}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Overall Steering Ratio:</span>
                      <span className="font-mono text-cyan-400 font-bold">12.5 : 1 (Variable Rack)</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Wheelbase of 2.457m combined with rear-axle steering (up to 2.0° counter-phase at low speeds) provides the agility of a sub-2.3m wheelbase city car while maintaining high-speed stability.
                    </p>
                  </div>
                </div>

                {/* Low-Speed Scrub Energy Card */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Low-Speed Scrub Work</span>
                    <span className={`font-bold font-mono ${
                      ackermannData.scrubWorkKJM > 0.2 ? 'text-rose-400' : ackermannData.scrubWorkKJM > 0.05 ? 'text-amber-400' : 'text-emerald-400'
                    }`}>
                      {ackermannData.scrubWorkKJM} kJ/m
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Scrub Classification:</span>
                      <span className="font-mono text-ivory font-bold">
                        {ackermannData.scrubWorkKJM < 0.05 ? 'Pure Concentric Roll' : ackermannData.scrubWorkKJM < 0.25 ? 'Low Track Scrub' : 'Heavy Tire Drag / Judder'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Motorsport Apex Synergy:</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {ackermannPct <= 65 ? 'Optimized for High-g Slip' : 'Sub-optimal for Track'}
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      In full racing applications, the outside front tire operates at a higher slip angle (α_out &gt; α_in) due to heavy lateral load transfer, which natural Ackermann error accommodates at racing speeds.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: Brake Thermal Dissipation Studio */}
          {mode === 'brake_thermal' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      VENTILATED BRAKE ROTOR THERMAL DISSIPATION & PAD FADE STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Kinetic Energy Conversion, Convective & Radiative Cooling, Rotor Incandescence & Dynamic Pad Friction Coefficient (μ)
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[8.5px]">
                    <span className="text-ivory-dim">Rotor State:</span>
                    <span
                      className="px-2 py-0.5 rounded font-bold font-mono border"
                      style={{
                        backgroundColor: `${brakeThermalData.glowColor}20`,
                        color: brakeThermalData.glowColor === '#334155' ? '#cbd5e1' : brakeThermalData.glowColor,
                        borderColor: `${brakeThermalData.glowColor}60`,
                      }}
                    >
                      {brakeThermalData.peakRotorTempC}°C ({brakeThermalData.glowName})
                    </span>
                  </div>
                </div>

                {/* Interactive Controls & Presets */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[8.5px]">
                  {/* Initial Speed Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Initial Speed (v1)</span>
                      <span className="text-ivory font-bold font-mono">{initialBrakeSpeedKMH} km/h</span>
                    </div>
                    <input
                      type="range"
                      min="80"
                      max="320"
                      step="10"
                      value={initialBrakeSpeedKMH}
                      onChange={(e) => setInitialBrakeSpeedKMH(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setInitialBrakeSpeedKMH(100)} className="hover:text-ivory">100</button>
                      <button onClick={() => setInitialBrakeSpeedKMH(200)} className="hover:text-ivory">200</button>
                      <button onClick={() => setInitialBrakeSpeedKMH(250)} className="text-titanium font-bold underline">250 (Track)</button>
                      <button onClick={() => setInitialBrakeSpeedKMH(300)} className="hover:text-ivory">300 (Autobahn)</button>
                    </div>
                  </div>

                  {/* Rotor Material Selector */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Rotor Spec</span>
                      <span className="text-cyan-400 font-bold font-mono">{brakeThermalData.isPCCB ? 'PCCB 410mm' : 'Iron 408mm'}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[7.5px]">
                      <button
                        onClick={() => setRotorMaterial('carbon_ceramic')}
                        className={`p-1 rounded border text-center transition-all ${
                          rotorMaterial === 'carbon_ceramic' ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        PCCB (Ceramic)
                      </button>
                      <button
                        onClick={() => setRotorMaterial('cast_iron')}
                        className={`p-1 rounded border text-center transition-all ${
                          rotorMaterial === 'cast_iron' ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        Cast Iron
                      </button>
                    </div>
                    <span className="text-[7px] text-ivory-dim block text-center">
                      {brakeThermalData.isPCCB ? '6.8kg / 1200 J/kg·K (Limit 1050°C)' : '12.5kg / 460 J/kg·K (Limit 750°C)'}
                    </span>
                  </div>

                  {/* Initial Rotor Temperature */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Baseline Pre-Heat</span>
                      <span className="text-ivory font-bold font-mono">{initialRotorTempC}°C</span>
                    </div>
                    <input
                      type="range"
                      min="25"
                      max="650"
                      step="25"
                      value={initialRotorTempC}
                      onChange={(e) => setInitialRotorTempC(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setInitialRotorTempC(25)} className="hover:text-ivory">25°C</button>
                      <button onClick={() => setInitialRotorTempC(180)} className="hover:text-ivory">180°C</button>
                      <button onClick={() => setInitialRotorTempC(380)} className="text-titanium font-bold underline">380°C (Track)</button>
                      <button onClick={() => setInitialRotorTempC(600)} className="hover:text-ivory">600°C</button>
                    </div>
                  </div>

                  {/* Duty Cycle Laps */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Continuous Duty</span>
                      <span className="text-ivory font-bold font-mono">{brakingLapsCount} Lap{brakingLapsCount > 1 ? 's' : ''}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 text-[7.5px]">
                      {[1, 3, 5, 8].map((laps) => (
                        <button
                          key={laps}
                          onClick={() => setBrakingLapsCount(laps)}
                          className={`p-1 rounded border text-center transition-all ${
                            brakingLapsCount === laps ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                          }`}
                        >
                          {laps === 1 ? 'Single' : `${laps} Laps`}
                        </button>
                      ))}
                    </div>
                    <span className="text-[7px] text-ivory-dim block text-center">
                      {brakingLapsCount > 1 ? 'Cumulative thermal saturation modeling' : 'Single emergency stop dissipation'}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2D Cross-section Ventilated Rotor & Caliper Thermal Infrared SVG Schematic */}
              <div className="bg-surface p-3 rounded border border-surface-border flex flex-col items-center">
                <div className="w-full flex justify-between items-center text-[8.5px] text-ivory-dim mb-2 px-1">
                  <span className="text-titanium uppercase font-bold">
                    CROSS-SECTION ELEVATION: 410×36MM DIRECTIONAL VENTILATED DISC & 6-PISTON MONOBLOC CALIPER
                  </span>
                  <span className="font-mono text-cyan-400">
                    Energy: {brakeThermalData.singleRotorEnergyKJ} kJ | ΔT: +{brakeThermalData.singleStopDeltaT}°C | Dissipation: {brakeThermalData.totalDissipationKw} kW
                  </span>
                </div>

                <div className="w-full max-w-[620px] aspect-[2/1] bg-background/90 rounded border border-surface-border/80 overflow-hidden relative">
                  <svg viewBox="0 0 600 300" className="w-full h-full">
                    <defs>
                      <radialGradient id="rotorGlowGrad" cx="50%" cy="50%" r="50%">
                        <stop offset="60%" stopColor={brakeThermalData.glowColor} stopOpacity="0.85" />
                        <stop offset="90%" stopColor={brakeThermalData.glowColor} stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
                      </radialGradient>
                      <linearGradient id="caliperGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#b91c1c" stopOpacity="0.9" />
                      </linearGradient>
                    </defs>

                    {/* Wheel Hub Center Axis (X=260, Y=150) */}
                    <circle cx="260" cy="150" r="130" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="4,3" />

                    {/* Glowing Rotor Friction Ring */}
                    <circle cx="260" cy="150" r="120" fill="url(#rotorGlowGrad)" />
                    <circle cx="260" cy="150" r="120" fill="none" stroke={brakeThermalData.glowColor} strokeWidth="2" />
                    <circle cx="260" cy="150" r="75" fill="#0f172a" stroke="#475569" strokeWidth="2" />

                    {/* Directional Curved Ventilation Vanes inside Disc */}
                    {Array.from({ length: 24 }).map((_, i) => {
                      const angle = (i * 15 * Math.PI) / 180;
                      const r1 = 80;
                      const r2 = 115;
                      const x1 = 260 + r1 * Math.cos(angle);
                      const y1 = 150 + r1 * Math.sin(angle);
                      const x2 = 260 + r2 * Math.cos(angle + 0.25);
                      const y2 = 150 + r2 * Math.sin(angle + 0.25);
                      return (
                        <path
                          key={i}
                          d={`M ${x1} ${y1} Q ${260 + 98 * Math.cos(angle + 0.1)} ${150 + 98 * Math.sin(angle + 0.1)} ${x2} ${y2}`}
                          fill="none"
                          stroke={brakeThermalData.peakRotorTempC > 400 ? brakeThermalData.glowColor : '#475569'}
                          strokeWidth="1.5"
                          opacity={brakeThermalData.peakRotorTempC > 400 ? 0.9 : 0.4}
                        />
                      );
                    })}

                    {/* Center Aluminum Hat & Pin-Drive Floating Bobbins */}
                    <circle cx="260" cy="150" r="50" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
                    <circle cx="260" cy="150" r="28" fill="#0f172a" stroke="#94a3b8" strokeWidth="1" />
                    {Array.from({ length: 10 }).map((_, i) => {
                      const angle = (i * 36 * Math.PI) / 180;
                      const bx = 260 + 62 * Math.cos(angle);
                      const by = 150 + 62 * Math.sin(angle);
                      return (
                        <circle key={i} cx={bx} cy={by} r="3" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                      );
                    })}
                    <text x="260" y="153" fill="#94a3b8" fontSize="7" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                      FLOATING HAT
                    </text>

                    {/* Monobloc 6-Piston Caliper Clamp (Leading edge / Left flank) */}
                    <g transform="translate(110, 50)">
                      {/* Caliper Outer Body */}
                      <path
                        d="M 50 10 C 20 20, 10 50, 10 100 C 10 150, 20 180, 50 190 L 75 190 L 75 10 Z"
                        fill="url(#caliperGrad)"
                        stroke="#7f1d1d"
                        strokeWidth="2"
                      />
                      <text x="32" y="105" fill="#ffffff" fontSize="9" fontFamily="monospace" fontWeight="bold" transform="rotate(-90 32 105)">
                        6-PISTON MONOBLOC
                      </text>

                      {/* Staggered Differential Pistons (30mm, 34mm, 38mm) */}
                      <circle cx="65" cy="50" r="10" fill="#475569" stroke="#94a3b8" strokeWidth="1.5" />
                      <circle cx="65" cy="100" r="12" fill="#475569" stroke="#94a3b8" strokeWidth="1.5" />
                      <circle cx="65" cy="150" r="14" fill="#475569" stroke="#94a3b8" strokeWidth="1.5" />
                      <text x="65" y="52" fill="#ffffff" fontSize="6.5" fontFamily="monospace" textAnchor="middle">Ø30</text>
                      <text x="65" y="102" fill="#ffffff" fontSize="6.5" fontFamily="monospace" textAnchor="middle">Ø34</text>
                      <text x="65" y="153" fill="#ffffff" fontSize="6.5" fontFamily="monospace" textAnchor="middle">Ø38</text>

                      {/* Brake Pad Clamping Block */}
                      <rect x="76" y="30" width="10" height="140" rx="2" fill="#78350f" stroke="#d97706" strokeWidth="1" />
                    </g>

                    {/* Thermal Gradient Meter Bar (Right Side) */}
                    <g transform="translate(430, 45)">
                      <rect width="145" height="210" rx="4" fill="#0f172a" fillOpacity="0.85" stroke="#334155" strokeWidth="1" />
                      <text x="10" y="18" fill="#cbd5e1" fontSize="8" fontFamily="monospace" fontWeight="bold">THERMAL PROFILE</text>
                      <line x1="10" y1="24" x2="135" y2="24" stroke="#334155" strokeWidth="1" />

                      <text x="10" y="40" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Peak Temp: <tspan fill={brakeThermalData.glowColor} fontWeight="bold">{brakeThermalData.peakRotorTempC}°C</tspan></text>
                      <text x="10" y="55" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Pad Friction: <tspan fill="#38bdf8" fontWeight="bold">μ = {brakeThermalData.frictionCoeffMu}</tspan></text>
                      <text x="10" y="70" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Dissipation: <tspan fill="#4ade80" fontWeight="bold">{brakeThermalData.totalDissipationKw} kW</tspan></text>
                      <text x="10" y="85" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Fluid Temp: <tspan fill="#fbbf24" fontWeight="bold">{brakeThermalData.caliperFluidTempC}°C</tspan></text>
                      <text x="10" y="100" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Boil Margin: <tspan fill={brakeThermalData.fluidBoilingMarginC > 100 ? '#4ade80' : '#f43f5e'} fontWeight="bold">+{brakeThermalData.fluidBoilingMarginC}°C</tspan></text>

                      {/* Vertical Temperature Thermometer Bar */}
                      <g transform="translate(15, 115)">
                        <rect x="0" y="0" width="115" height="12" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1" />
                        <line x1="0" y1="6" x2="115" y2="6" stroke="#475569" strokeWidth="1" />
                        {/* Progress fill */}
                        {(() => {
                          const pct = Math.min(100, Math.max(0, (brakeThermalData.peakRotorTempC / 1050) * 100));
                          return (
                            <rect x="0" y="0" width={(pct * 115) / 100} height="12" rx="3" fill={brakeThermalData.glowColor} fillOpacity="0.8" />
                          );
                        })()}
                        <text x="0" y="24" fill="#64748b" fontSize="6.5" fontFamily="monospace">25°C</text>
                        <text x="45" y="24" fill="#fbbf24" fontSize="6.5" fontFamily="monospace">500°C</text>
                        <text x="90" y="24" fill="#ef4444" fontSize="6.5" fontFamily="monospace">1050°C</text>
                      </g>

                      <text x="10" y="170" fill="#94a3b8" fontSize="7" fontFamily="monospace">
                        Status: <tspan fill={brakeThermalData.frictionCoeffMu >= 0.48 ? '#4ade80' : '#f43f5e'} fontWeight="bold">{brakeThermalData.padStatus}</tspan>
                      </text>
                      <text x="10" y="190" fill="#64748b" fontSize="6.5" fontFamily="monospace">
                        {brakeThermalData.isPCCB ? 'Directional curved cooling vanes' : 'Standard pillar vanes'}
                      </text>
                    </g>
                  </svg>
                </div>
              </div>

              {/* 3 Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[9px]">
                {/* Rotor Thermal State Card */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Rotor Thermal Absorption</span>
                    <span
                      className="font-bold font-mono"
                      style={{ color: brakeThermalData.glowColor === '#334155' ? '#38bdf8' : brakeThermalData.glowColor }}
                    >
                      {brakeThermalData.peakRotorTempC}°C
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Single-Stop Energy Absorbed:</span>
                      <span className="font-mono text-ivory font-bold">{brakeThermalData.singleRotorEnergyKJ} kJ / rotor</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Temperature Rise per Stop:</span>
                      <span className="font-mono text-ivory font-bold">+{brakeThermalData.singleStopDeltaT}°C / stop</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Continuous Heat Dissipation:</span>
                      <span className="font-mono text-emerald-400 font-bold">{brakeThermalData.totalDissipationKw} kW (Conv+Rad)</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      {brakeThermalData.isPCCB
                        ? 'Carbon-ceramic PCCB rotors exhibit high specific heat (1200 J/kg·K) and superior thermal stability, operating without warping up to 1050°C.'
                        : 'Cast iron rotors provide high thermal inertia at lower cost, but experience dimensional expansion and brake shudder above 750°C.'}
                    </p>
                  </div>
                </div>

                {/* Pad Friction Coefficient & Fade */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Pad Friction Coefficient (μ)</span>
                    <span className={`font-bold font-mono ${
                      brakeThermalData.frictionCoeffMu >= 0.48 ? 'text-emerald-400' : 'text-rose-400'
                    }`}>
                      μ = {brakeThermalData.frictionCoeffMu}
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Pad Operating Status:</span>
                      <span className="font-mono text-ivory font-bold">{brakeThermalData.padStatus}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Optimal Thermal Window:</span>
                      <span className="font-mono text-cyan-400 font-bold">350°C - 650°C (Track Peak)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Piston Taper Wear Compensation:</span>
                      <span className="font-mono text-ivory font-bold">Ø30 / Ø34 / Ø38 mm Staggered</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Staggered piston diameters equalize trailing-edge pad pressure, preventing uneven wedge wear and maintaining a stiff, confidence-inspiring pedal feel lap after lap.
                    </p>
                  </div>
                </div>

                {/* Brake Fluid Boiling Margin */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Fluid Boiling Margin</span>
                    <span className={`font-bold font-mono ${
                      brakeThermalData.fluidBoilingMarginC > 100 ? 'text-emerald-400' : 'text-amber-400'
                    }`}>
                      +{brakeThermalData.fluidBoilingMarginC}°C to Boil
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Caliper Internal Fluid Temp:</span>
                      <span className="font-mono text-ivory font-bold">{brakeThermalData.caliperFluidTempC}°C</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">DOT 4 Racing Boiling Point:</span>
                      <span className="font-mono text-ivory font-bold">312°C (Dry Equilibrium)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Vapor Lock Risk Index:</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {brakeThermalData.fluidBoilingMarginC > 100 ? 'Safe / Zero Vapor Lock' : 'Elevated Thermal Stress'}
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Titanium piston caps and ceramic insulating shims create a physical barrier between the glowing brake pads and caliper hydraulic fluid, preventing catastrophic pedal loss from vapor lock.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: Active Rear-Axle Steering (4WS / RAS) Studio */}
          {mode === 'rear_steer' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      ACTIVE REAR-AXLE STEERING (4WS / RAS) METROLOGY STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Electromechanical Spindle Actuator Kinematics & Dynamic Virtual Wheelbase Modulation (ADS-2026 Ch. 60/65)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[8.5px]">
                    <span className="text-ivory-dim">Active Rear Steer:</span>
                    <span className={`px-2 py-0.5 rounded font-bold font-mono border ${
                      rearSteerData.phaseRelation === 'Counter-Phase' ? 'bg-amber-950/80 text-amber-400 border-amber-500/30' :
                      rearSteerData.phaseRelation === 'Same-Phase' ? 'bg-cyan-950/80 text-cyan-400 border-cyan-500/30' :
                      'bg-surface text-ivory-dim border-surface-border'
                    }`}>
                      {rearSteerData.rearSteerAngleDeg > 0 ? `+${rearSteerData.rearSteerAngleDeg}` : rearSteerData.rearSteerAngleDeg}° ({rearSteerData.phaseRelation})
                    </span>
                    <span className="px-2 py-0.5 rounded font-mono text-[7.5px] bg-surface-elevated border border-surface-border text-titanium">
                      Slew: {rearSteerData.actuatorSlewRateDegS}°/s | P: {rearSteerData.actuatorElectricalPowerW} W
                    </span>
                  </div>
                </div>

                {/* Scenario Quick-Select Presets */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[8px] text-ivory-dim">
                    <span className="font-bold text-titanium uppercase">Maneuver Simulation Scenarios (ADS-2026 Telemetry Presets)</span>
                    <span className="font-mono text-cyan-400">Current: {rasScenario.replace(/_/g, ' ')}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[8px]">
                    {[
                      { id: 'HAIRPIN_AGILITY', label: 'Hairpin Agility', speed: 25, steer: 20.0, desc: '25 km/h | δf=20° | Counter-Phase' },
                      { id: 'SLALOM_TRANSITION', label: 'Slalom Transition', speed: 65, steer: 12.0, desc: '65 km/h | δf=12° | Neutral Window' },
                      { id: 'HIGH_SPEED_LANE_CHANGE', label: 'Highway Lane Change', speed: 140, steer: 4.5, desc: '140 km/h | δf=4.5° | In-Phase' },
                      { id: 'TRACK_ATTACK_SCHWEDENKREUZ', label: 'Track Schwedenkreuz', speed: 240, steer: 3.5, desc: '240 km/h | δf=3.5° | High Stability' },
                      { id: 'MANUAL', label: 'Manual Custom', speed: effectiveRasSpeed, steer: effectiveRasFrontSteer, desc: 'Interactive Sliders' },
                    ].map((scen) => (
                      <button
                        key={scen.id}
                        onClick={() => {
                          setRasScenario(scen.id as RASManeuverScenario);
                          if (scen.id !== 'MANUAL') {
                            setManualRasSpeedKMH(scen.speed);
                            setClosure('steeringLock', scen.steer);
                          }
                        }}
                        className={`p-1.5 rounded border text-left transition-all ${
                          rasScenario === scen.id
                            ? 'bg-surface-elevated border-titanium text-titanium font-bold shadow-sm'
                            : 'border-surface-border/60 hover:bg-surface-elevated/50 text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        <div className="font-bold text-[8.5px] truncate">{scen.label}</div>
                        <div className="text-[7px] text-ivory-dim/70 truncate">{scen.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Speed Slider, Front Steer & Authority Controls */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[8.5px]">
                  {/* Vehicle Speed Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Vehicle Speed</span>
                      <span className="text-ivory font-bold font-mono">{effectiveRasSpeed.toFixed(0)} km/h</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="300"
                      step="5"
                      value={effectiveRasSpeed}
                      onChange={(e) => {
                        setRasScenario('MANUAL');
                        setManualRasSpeedKMH(parseFloat(e.target.value));
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setRasScenario('MANUAL'); setManualRasSpeedKMH(15); }} className="hover:text-ivory">15 (Park)</button>
                      <button onClick={() => { setRasScenario('MANUAL'); setManualRasSpeedKMH(45); }} className="hover:text-ivory">45 (Agility)</button>
                      <button onClick={() => { setRasScenario('MANUAL'); setManualRasSpeedKMH(65); }} className="hover:text-ivory">65 (Trans)</button>
                      <button onClick={() => { setRasScenario('MANUAL'); setManualRasSpeedKMH(140); }} className="text-titanium font-bold underline">140 (Lane)</button>
                      <button onClick={() => { setRasScenario('MANUAL'); setManualRasSpeedKMH(240); }} className="hover:text-ivory">240 (Track)</button>
                    </div>
                  </div>

                  {/* Front Steering Angle Lock */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Front Wheel Steer (δf)</span>
                      <span className="text-ivory font-bold font-mono">{effectiveRasFrontSteer.toFixed(1)}°</span>
                    </div>
                    <div className="flex justify-between text-[7.5px] gap-1">
                      {[-20, -10, 0, 10, 20].map((angle) => (
                        <button
                          key={angle}
                          onClick={() => {
                            setRasScenario('MANUAL');
                            setClosure('steeringLock', angle);
                          }}
                          className={`px-1.5 py-0.5 rounded border transition-all ${
                            Math.abs(effectiveRasFrontSteer - angle) < 1 ? 'bg-titanium text-background font-bold' : 'border-surface-border hover:text-ivory'
                          }`}
                        >
                          {angle > 0 ? `+${angle}` : angle}°
                        </button>
                      ))}
                    </div>
                    <span className="text-[7px] text-ivory-dim block text-center">
                      Road wheel angle input delivered to the front steering rack
                    </span>
                  </div>

                  {/* Max Rear Angle Authority */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Max Rear Steer Authority</span>
                      <span className="text-cyan-400 font-bold font-mono">±{maxRasAngleDeg.toFixed(1)}°</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-[7.5px]">
                      {[1.5, 2.0, 2.8].map((deg) => (
                        <button
                          key={deg}
                          onClick={() => setMaxRasAngleDeg(deg)}
                          className={`p-1 rounded border text-center transition-all ${
                            maxRasAngleDeg === deg ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                          }`}
                        >
                          {deg === 2.0 ? '±2.0° (OEM)' : `±${deg}°`}
                        </button>
                      ))}
                    </div>
                    <span className="text-[7px] text-ivory-dim block text-center">
                      Stroke limit: ±6.5 mm on rear multi-link spindle actuators
                    </span>
                  </div>
                </div>

                {/* View Switcher: Dual-Axle Plan View vs 2D CAD Multi-Link Actuator */}
                <div className="flex items-center justify-between border-t border-surface-border/50 pt-2 text-[8px]">
                  <span className="text-ivory-dim uppercase tracking-wider font-semibold">Visual Metrology Inspector:</span>
                  <div className="flex bg-surface-elevated p-0.5 rounded border border-surface-border text-[8px] gap-1">
                    <button
                      onClick={() => setRasView('plan_view')}
                      className={`px-2.5 py-1 rounded transition-all font-bold ${
                        rasView === 'plan_view'
                          ? 'bg-titanium text-background shadow-xs'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Dual-Axle Plan View & Virtual Wheelbase
                    </button>
                    <button
                      onClick={() => setRasView('actuator_cad')}
                      className={`px-2.5 py-1 rounded transition-all font-bold ${
                        rasView === 'actuator_cad'
                          ? 'bg-titanium text-background shadow-xs'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      2D CAD Multi-Link & Spindle Actuator
                    </button>
                  </div>
                </div>
              </div>

              {/* VIEW 1: 2D Dual-Axle Plan-View Schematic */}
              {rasView === 'plan_view' && (
                <div className="bg-surface p-3 rounded border border-surface-border flex flex-col items-center">
                  <div className="w-full flex justify-between items-center text-[8.5px] text-ivory-dim mb-2 px-1">
                    <span className="text-titanium uppercase font-bold">
                      PLAN VIEW: ACTIVE REAR STEER KINEMATICS & VIRTUAL WHEELBASE SCHEMATIC
                    </span>
                    <span className="font-mono text-cyan-400">
                      Front: {rearSteerData.frontSteerAngleDeg}° | Rear: {rearSteerData.rearSteerAngleDeg}° | L_virt: {rearSteerData.virtualWheelbaseM} m
                    </span>
                  </div>

                  <div className="w-full max-w-[620px] aspect-[2/1] bg-background/90 rounded border border-surface-border/80 overflow-hidden relative">
                    <svg viewBox="0 0 600 300" className="w-full h-full">
                      {/* Background Metrology Grid */}
                      <defs>
                        <pattern id="planGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <line x1="0" y1="0" x2="20" y2="0" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
                          <line x1="0" y1="0" x2="0" y2="20" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
                        </pattern>
                      </defs>
                      <rect width="600" height="300" fill="url(#planGrid)" />

                      {/* Chassis Centerline & Body Silhouette */}
                      <rect x="220" y="38" width="160" height="224" rx="14" fill="#1e293b" fillOpacity="0.4" stroke="#475569" strokeWidth="1" strokeDasharray="4,3" />
                      <line x1="300" y1="20" x2="300" y2="280" stroke="#64748b" strokeWidth="1" strokeDasharray="3,3" />

                      {/* Front Axle (Y = 75) & Rear Axle (Y = 225) */}
                      <line x1="170" y1="75" x2="430" y2="75" stroke="#64748b" strokeWidth="2.5" />
                      <line x1="170" y1="225" x2="430" y2="225" stroke="#64748b" strokeWidth="2.5" />

                      {/* Physical Wheelbase Dimension Line (2.457m) */}
                      <line x1="140" y1="75" x2="140" y2="225" stroke="#94a3b8" strokeWidth="1.5" />
                      <line x1="135" y1="75" x2="145" y2="75" stroke="#94a3b8" strokeWidth="1.5" />
                      <line x1="135" y1="225" x2="145" y2="225" stroke="#94a3b8" strokeWidth="1.5" />
                      <text x="130" y="153" fill="#94a3b8" fontSize="7.5" fontFamily="monospace" textAnchor="end">
                        L_phys = 2.457m
                      </text>

                      {/* Virtual Wheelbase Dimension Line */}
                      {(() => {
                        const vOffset = (rearSteerData.wheelbaseDeltaMM / 1000) * 38;
                        const vy = 225 - vOffset;
                        const strokeColor = rearSteerData.phaseRelation === 'Counter-Phase' ? '#f59e0b' : rearSteerData.phaseRelation === 'Same-Phase' ? '#38bdf8' : '#94a3b8';
                        return (
                          <g>
                            <line x1="460" y1="75" x2="460" y2={vy} stroke={strokeColor} strokeWidth="2" />
                            <line x1="455" y1="75" x2="465" y2="75" stroke={strokeColor} strokeWidth="2" />
                            <line x1="455" y1={vy} x2="465" y2={vy} stroke={strokeColor} strokeWidth="2" />
                            <text x="470" y="153" fill={strokeColor} fontSize="7.5" fontFamily="monospace" fontWeight="bold">
                              L_virt = {rearSteerData.virtualWheelbaseM}m ({rearSteerData.wheelbaseDeltaMM > 0 ? `+${rearSteerData.wheelbaseDeltaMM}` : rearSteerData.wheelbaseDeltaMM}mm)
                            </text>
                          </g>
                        );
                      })()}

                      {/* Instantaneous Center of Rotation (ICR) Rays */}
                      {(() => {
                        const fAngle = rearSteerData.frontSteerAngleDeg;
                        const rAngle = rearSteerData.rearSteerAngleDeg;
                        if (Math.abs(fAngle) > 0.5) {
                          const isTurnRight = fAngle > 0;
                          const icrX = isTurnRight ? 530 : 70;
                          return (
                            <g strokeDasharray="3,2" strokeOpacity="0.5">
                              {/* Front Axle projection ray */}
                              <line x1="300" y1="75" x2={icrX} y2="150" stroke="#38bdf8" strokeWidth="1" />
                              {/* Rear Axle projection ray */}
                              <line x1="300" y1="225" x2={icrX} y2="150" stroke={rAngle * fAngle < 0 ? '#f59e0b' : '#38bdf8'} strokeWidth="1" />
                              {/* ICR Marker */}
                              <circle cx={icrX} cy="150" r="4" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
                              <circle cx={icrX} cy="150" r="8" fill="none" stroke="#38bdf8" strokeWidth="0.8" strokeDasharray="2,2" />
                              <text x={icrX} y="170" fill="#38bdf8" fontSize="7" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                                ICR ({rearSteerData.effective4WSTurningRadiusM > 50 ? 'Wide' : `${rearSteerData.effective4WSTurningRadiusM}m`})
                              </text>
                            </g>
                          );
                        }
                        return null;
                      })()}

                      {/* Front Wheels (Rotated by Front Steer Angle) */}
                      {(() => {
                        const fAngle = rearSteerData.frontSteerAngleDeg;
                        return (
                          <g>
                            <g transform={`translate(180, 75) rotate(${fAngle})`}>
                              <rect x="-10" y="-22" width="20" height="44" rx="3" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
                              <circle cx="0" cy="0" r="3" fill="#38bdf8" />
                            </g>
                            <g transform={`translate(420, 75) rotate(${fAngle})`}>
                              <rect x="-10" y="-22" width="20" height="44" rx="3" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
                              <circle cx="0" cy="0" r="3" fill="#38bdf8" />
                            </g>
                            <text x="300" y="65" fill="#38bdf8" fontSize="8" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                              FRONT STEER: {fAngle > 0 ? `+${fAngle}` : fAngle}°
                            </text>
                          </g>
                        );
                      })()}

                      {/* Rear Wheels (Rotated by Active Rear Steer Angle) */}
                      {(() => {
                        const rAngle = rearSteerData.rearSteerAngleDeg;
                        const isCounter = rearSteerData.phaseRelation === 'Counter-Phase';
                        const strokeColor = isCounter ? '#f59e0b' : '#06b6d4';
                        return (
                          <g>
                            <g transform={`translate(180, 225) rotate(${rAngle})`}>
                              <rect x="-10" y="-22" width="20" height="44" rx="3" fill="#1e293b" stroke={strokeColor} strokeWidth="2" />
                              <circle cx="0" cy="0" r="3" fill={strokeColor} />
                            </g>
                            <g transform={`translate(420, 225) rotate(${rAngle})`}>
                              <rect x="-10" y="-22" width="20" height="44" rx="3" fill="#1e293b" stroke={strokeColor} strokeWidth="2" />
                              <circle cx="0" cy="0" r="3" fill={strokeColor} />
                            </g>
                            {/* Rear Actuator Rods & Center Motor */}
                            <line x1="240" y1="225" x2="360" y2="225" stroke="#64748b" strokeWidth="3" />
                            <rect x="285" y="217" width="30" height="16" rx="2" fill="#1e293b" stroke={strokeColor} strokeWidth="1.5" />
                            <circle cx="300" cy="225" r="4" fill={strokeColor} />
                            <text x="300" y="248" fill={strokeColor} fontSize="8" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                              REAR AXLE STEER (4WS): {rAngle > 0 ? `+${rAngle}` : rAngle}° ({rearSteerData.phaseRelation})
                            </text>
                            <text x="300" y="260" fill="#94a3b8" fontSize="6.5" fontFamily="monospace" textAnchor="middle">
                              Actuator Stroke: {rearSteerData.actuatorStrokeMM > 0 ? `+${rearSteerData.actuatorStrokeMM}` : rearSteerData.actuatorStrokeMM} mm / ±6.5 mm
                            </text>
                          </g>
                        );
                      })()}

                      {/* Mode Callout Box */}
                      <g transform="translate(18, 28)">
                        <rect width="112" height="52" rx="3" fill="#0f172a" fillOpacity="0.85" stroke="#334155" strokeWidth="1" />
                        <text x="6" y="14" fill="#94a3b8" fontSize="7" fontFamily="monospace">STEERING REGIME:</text>
                        <text x="6" y="27" fill={rearSteerData.phaseRelation === 'Counter-Phase' ? '#fbbf24' : '#38bdf8'} fontSize="7.5" fontFamily="monospace" fontWeight="bold">
                          {rearSteerData.phaseRelation}
                        </text>
                        <text x="6" y="38" fill="#64748b" fontSize="6.5" fontFamily="monospace">
                          {effectiveRasSpeed < 50 ? 'Agility / Parking (<50km/h)' : effectiveRasSpeed <= 80 ? 'Neutral Blend (50-80km/h)' : 'Stability (>80km/h)'}
                        </text>
                        <text x="6" y="47" fill="#38bdf8" fontSize="6.5" fontFamily="monospace">
                          Side-Slip β: {rearSteerData.chassisSideSlipBetaDeg}°
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* VIEW 2: 2D CAD Multi-Link Suspension & Electromechanical Spindle Actuator Cross-Section */}
              {rasView === 'actuator_cad' && (
                <div className="bg-surface p-3 rounded border border-surface-border flex flex-col items-center">
                  <div className="w-full flex justify-between items-center text-[8.5px] text-ivory-dim mb-2 px-1">
                    <span className="text-titanium uppercase font-bold">
                      2D CAD CROSS-SECTION: REAR MULTI-LINK & ELECTROMECHANICAL SPINDLE ACTUATOR
                    </span>
                    <span className="font-mono text-cyan-400">
                      Stroke: {rearSteerData.actuatorStrokeMM > 0 ? `+${rearSteerData.actuatorStrokeMM}` : rearSteerData.actuatorStrokeMM} mm | Load: {rearSteerData.actuatorNormalLoadN} N | Power: {rearSteerData.actuatorElectricalPowerW} W
                    </span>
                  </div>

                  <div className="w-full max-w-[620px] aspect-[2/1] bg-background/90 rounded border border-surface-border/80 overflow-hidden relative">
                    <svg viewBox="0 0 620 310" className="w-full h-full">
                      {/* Background Metrology Grid */}
                      <defs>
                        <pattern id="cadGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <line x1="0" y1="0" x2="20" y2="0" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
                          <line x1="0" y1="0" x2="0" y2="20" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
                        </pattern>
                      </defs>
                      <rect width="620" height="310" fill="url(#cadGrid)" />

                      {/* Subframe Structure (Left Base: x = 20 to 140) */}
                      <g>
                        <path d="M 30,50 L 130,50 L 140,80 L 140,230 L 130,260 L 30,260 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                        <rect x="40" y="70" width="80" height="40" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1" />
                        <rect x="40" y="200" width="80" height="40" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1" />
                        <text x="80" y="93" fill="#94a3b8" fontSize="7" fontFamily="monospace" textAnchor="middle">REAR SUBFRAME</text>
                        <text x="80" y="223" fill="#64748b" fontSize="6.5" fontFamily="monospace" textAnchor="middle">CAST ALUMINUM</text>
                        {/* Actuator Mounting Bracket Ears */}
                        <rect x="140" y="130" width="22" height="50" rx="3" fill="#334155" stroke="#64748b" strokeWidth="1" />
                        <circle cx="151" cy="155" r="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
                      </g>

                      {/* Electromechanical Linear Actuator (Brushless DC + Planetary Roller Screw) */}
                      {(() => {
                        const strokePx = (rearSteerData.actuatorStrokeMM / 6.5) * 20;
                        const isCounter = rearSteerData.phaseRelation === 'Counter-Phase';
                        const strokeColor = isCounter ? '#f59e0b' : rearSteerData.phaseRelation === 'Same-Phase' ? '#38bdf8' : '#94a3b8';

                        return (
                          <g>
                            {/* Actuator Main Cylinder Housing */}
                            <rect x="162" y="136" width="95" height="38" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
                            {/* Motor Stator Heat-Sink Fins */}
                            {[170, 178, 186, 194, 202, 210].map((fx) => (
                              <line key={fx} x1={fx} y1="133" x2={fx} y2="177" stroke="#334155" strokeWidth="1.5" />
                            ))}
                            {/* Motor Nameplate */}
                            <text x="210" y="152" fill="#38bdf8" fontSize="6.5" fontFamily="monospace" fontWeight="bold">BLDC SERVO</text>
                            <text x="210" y="163" fill="#94a3b8" fontSize="5.5" fontFamily="monospace">{rearSteerData.actuatorElectricalPowerW}W | 12V/48V</text>

                            {/* Planetary Roller Screw Section */}
                            <rect x="257" y="142" width="28" height="26" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
                            <line x1="265" y1="142" x2="265" y2="168" stroke="#334155" strokeWidth="1" />
                            <line x1="275" y1="142" x2="275" y2="168" stroke="#334155" strokeWidth="1" />

                            {/* Dynamic Linear Pushrod Shaft (Translates with stroke) */}
                            <g transform={`translate(${strokePx}, 0)`}>
                              {/* Stainless Pushrod Link */}
                              <rect x="285" y="148" width={65 - strokePx} height="14" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="1" />
                              {/* Tie-rod Monoball Spherical Joint */}
                              <circle cx="350" cy="155" r="9" fill="#1e293b" stroke={strokeColor} strokeWidth="2" />
                              <circle cx="350" cy="155" r="4" fill={strokeColor} />
                              <text x="350" y="140" fill={strokeColor} fontSize="6" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                                MONOBALL
                              </text>
                            </g>

                            {/* Accordion Rubber Dust Boot */}
                            <path
                              d={`M 285,145 L 290,140 L 295,170 L 300,140 L 305,170 L 310,140 L 315,170 L ${320 + strokePx * 0.5},145`}
                              fill="none"
                              stroke="#475569"
                              strokeWidth="1.5"
                            />

                            {/* Stroke Dimension Measurement Callout */}
                            <line x1="285" y1="195" x2={350 + strokePx} y2="195" stroke={strokeColor} strokeWidth="1.5" />
                            <line x1="285" y1="190" x2="285" y2="200" stroke={strokeColor} strokeWidth="1.5" />
                            <line x1={350 + strokePx} y1="190" x2={350 + strokePx} y2="200" stroke={strokeColor} strokeWidth="1.5" />
                            <text x={(285 + 350 + strokePx) / 2} y="208" fill={strokeColor} fontSize="7" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                              Δs = {rearSteerData.actuatorStrokeMM > 0 ? `+${rearSteerData.actuatorStrokeMM}` : rearSteerData.actuatorStrokeMM} mm ({rearSteerData.actuatorStrokePct}%)
                            </text>

                            {/* Tie-rod Force Vector Arrow */}
                            {rearSteerData.actuatorNormalLoadN > 50 && (
                              <g transform={`translate(${310 + strokePx * 0.5}, 125)`}>
                                <line x1="0" y1="0" x2={rearSteerData.actuatorStrokeMM >= 0 ? 30 : -30} y2="0" stroke="#f59e0b" strokeWidth="2" markerEnd="url(#forceArrow)" />
                                <text x={rearSteerData.actuatorStrokeMM >= 0 ? 15 : -15} y="-5" fill="#f59e0b" fontSize="6.5" fontFamily="monospace" textAnchor="middle">
                                  {rearSteerData.actuatorNormalLoadN} N
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })()}

                      {/* Rear Wheel Carrier Upright, Brake & Wheel (Pivoting around Kingpin Axis) */}
                      {(() => {
                        const rAngle = rearSteerData.rearSteerAngleDeg;
                        // Spindle pivots visually around kingpin axis at (430, 155)
                        const pivotX = 430;
                        const pivotY = 155;
                        const visAngle = rAngle * 3.5; // Visually amplify for metrology clarity
                        const isCounter = rearSteerData.phaseRelation === 'Counter-Phase';
                        const strokeColor = isCounter ? '#f59e0b' : rearSteerData.phaseRelation === 'Same-Phase' ? '#38bdf8' : '#94a3b8';

                        return (
                          <g transform={`rotate(${visAngle}, ${pivotX}, ${pivotY})`}>
                            {/* Kingpin Axis (Dashed Centerline) */}
                            <line x1={pivotX} y1="30" x2={pivotX} y2="280" stroke="#64748b" strokeWidth="1" strokeDasharray="3,3" />
                            <circle cx={pivotX} cy="60" r="5" fill="#334155" stroke="#94a3b8" strokeWidth="1" />
                            <circle cx={pivotX} cy="250" r="5" fill="#334155" stroke="#94a3b8" strokeWidth="1" />
                            <text x={pivotX - 10} y="45" fill="#64748b" fontSize="6" fontFamily="monospace" textAnchor="end">VIRTUAL KINGPIN AXIS</text>

                            {/* Wheel Carrier Forged Aluminum Upright Hub */}
                            <path
                              d={`M 350,155 L 400,140 L 420,60 L 440,60 L 440,250 L 420,250 L 400,170 Z`}
                              fill="#1e293b"
                              stroke="#475569"
                              strokeWidth="1.5"
                            />
                            <circle cx={pivotX} cy={pivotY} r="14" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
                            <circle cx={pivotX} cy={pivotY} r="6" fill="#334155" />

                            {/* 410mm PCCB Carbon-Ceramic Brake Rotor */}
                            <rect x="445" y="65" width="12" height="180" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
                            {/* Cross-Drilled Vane Details */}
                            {[85, 105, 125, 185, 205, 225].map((vy) => (
                              <circle key={vy} cx="451" cy={vy} r="1.5" fill="#475569" />
                            ))}

                            {/* Porsche Racing Yellow 4-Piston Monobloc Brake Caliper */}
                            <rect x="435" y="80" width="24" height="60" rx="5" fill="#eab308" stroke="#ca8a04" strokeWidth="1.5" />
                            <circle cx="447" cy="95" r="4" fill="#713f12" />
                            <circle cx="447" cy="125" r="4" fill="#713f12" />
                            <text x="447" y="148" fill="#ca8a04" fontSize="5.5" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                              PCCB 4-POT
                            </text>

                            {/* 335/30 R21 Michelin Pilot Sport Cup 2 R Wheel & Rim */}
                            {/* Forged Magnesium Wheel Rim Drop Center */}
                            <rect x="460" y="50" width="35" height="210" rx="3" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
                            <line x1="478" y1="50" x2="478" y2="260" stroke="#475569" strokeWidth="1" />
                            {/* Massive 335mm Ultra-Wide Track Tire Tread */}
                            <rect x="495" y="38" width="55" height="234" rx="6" fill="#0f172a" stroke="#334155" strokeWidth="2" />
                            {/* Asymmetric Cup 2 R Tread Grooves */}
                            <line x1="510" y1="38" x2="510" y2="272" stroke="#1e293b" strokeWidth="2.5" />
                            <line x1="530" y1="38" x2="530" y2="272" stroke="#1e293b" strokeWidth="2" />
                            <text x="522" y="158" fill="#94a3b8" fontSize="7" fontFamily="monospace" textAnchor="middle" transform={`rotate(90, 522, 158)`} fontWeight="bold">
                              335/30 ZR21 CUP 2 R
                            </text>
                          </g>
                        );
                      })()}

                      {/* Angular Rotation Sweep Arc */}
                      {Math.abs(rearSteerData.rearSteerAngleDeg) > 0.05 && (
                        <g transform="translate(430, 285)">
                          <path
                            d={`M -20,-10 Q 0,${rearSteerData.rearSteerAngleDeg > 0 ? 5 : -5} 20,-10`}
                            fill="none"
                            stroke={rearSteerData.phaseRelation === 'Counter-Phase' ? '#f59e0b' : '#38bdf8'}
                            strokeWidth="2"
                          />
                          <text x="0" y="14" fill={rearSteerData.phaseRelation === 'Counter-Phase' ? '#f59e0b' : '#38bdf8'} fontSize="7.5" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                            δr = {rearSteerData.rearSteerAngleDeg > 0 ? `+${rearSteerData.rearSteerAngleDeg}` : rearSteerData.rearSteerAngleDeg}°
                          </text>
                        </g>
                      )}

                      {/* Metrology Actuator Spec Box */}
                      <g transform="translate(20, 20)">
                        <rect width="135" height="52" rx="3" fill="#0f172a" fillOpacity="0.9" stroke="#334155" strokeWidth="1" />
                        <text x="6" y="13" fill="#94a3b8" fontSize="7" fontFamily="monospace">ACTUATOR SPECIFICATION:</text>
                        <text x="6" y="25" fill="#38bdf8" fontSize="7" fontFamily="monospace" fontWeight="bold">
                          Roller Screw Electromechanical
                        </text>
                        <text x="6" y="36" fill="#cbd5e1" fontSize="6.5" fontFamily="monospace">
                          Stroke: ±6.5 mm (Curr: {rearSteerData.actuatorStrokeMM > 0 ? `+${rearSteerData.actuatorStrokeMM}` : rearSteerData.actuatorStrokeMM}mm)
                        </text>
                        <text x="6" y="46" fill="#94a3b8" fontSize="6" fontFamily="monospace">
                          Slew Rate: {rearSteerData.actuatorSlewRateDegS}°/s | Arm: 186mm
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* 3 Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[9px]">
                {/* Rear Steer Angle & Phase Card */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Active Rear Steer Angle (δr)</span>
                    <span className={`font-bold font-mono ${
                      rearSteerData.phaseRelation === 'Counter-Phase' ? 'text-amber-400' : 'text-cyan-400'
                    }`}>
                      {rearSteerData.rearSteerAngleDeg > 0 ? `+${rearSteerData.rearSteerAngleDeg}` : rearSteerData.rearSteerAngleDeg}°
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Steering Regime Mode:</span>
                      <span className="font-mono text-ivory font-bold">{rearSteerData.steeringRegime}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Actuation Slew Speed:</span>
                      <span className="font-mono text-cyan-400 font-bold">{rearSteerData.actuatorSlewRateDegS} °/s</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Actuator Electrical Draw:</span>
                      <span className="font-mono text-amber-400 font-bold">{rearSteerData.actuatorElectricalPowerW} W</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      {rearSteerData.phaseDescription}
                    </p>
                  </div>
                </div>

                {/* Virtual Wheelbase Modulation */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Virtual Wheelbase Modulation</span>
                    <span className="text-cyan-400 font-bold font-mono">{rearSteerData.virtualWheelbaseM} m</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Physical Wheelbase:</span>
                      <span className="font-mono text-ivory font-bold">{OEM_GT3RS_WHEELBASE_M} m (2457 mm)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Virtual Wheelbase Delta:</span>
                      <span className={`font-mono font-bold ${rearSteerData.wheelbaseDeltaMM < 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {rearSteerData.wheelbaseDeltaMM > 0 ? `+${rearSteerData.wheelbaseDeltaMM}` : rearSteerData.wheelbaseDeltaMM} mm
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Turning Radius (4WS vs 2WS):</span>
                      <span className="font-mono text-ivory font-bold">
                        {rearSteerData.effective4WSTurningRadiusM > 100 ? 'Straight' : `${rearSteerData.effective4WSTurningRadiusM} m`} / {rearSteerData.standardTurningRadiusM > 100 ? 'Straight' : `${rearSteerData.standardTurningRadiusM} m`}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Turning Circle Contraction:</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {rearSteerData.turningRadiusReductionPct > 0 ? `-${rearSteerData.turningRadiusReductionPct}% Agility Gain` : 'Tracking Pure'}
                      </span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Rear-axle steering provides the agile rotation of a sub-2.22m wheelbase city car in tight chicanes, while delivering the high-speed poise of a 2.95m luxury grand tourer through 250 km/h sweepers.
                    </p>
                  </div>
                </div>

                {/* Electromechanical Actuator & Dynamic Stability */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Actuator & Yaw Suppression</span>
                    <span className="text-emerald-400 font-bold font-mono">
                      {rearSteerData.lateralResponseLagMs} ms Lag
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Linear Stroke (±6.5mm Max):</span>
                      <span className="font-mono text-ivory font-bold">
                        {rearSteerData.actuatorStrokeMM > 0 ? `+${rearSteerData.actuatorStrokeMM}` : rearSteerData.actuatorStrokeMM} mm ({rearSteerData.actuatorStrokePct}%)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Tie-Rod Pushrod Load:</span>
                      <span className="font-mono text-cyan-400 font-bold">{rearSteerData.actuatorNormalLoadN} N</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Chassis Side-Slip Angle (β):</span>
                      <span className="font-mono text-amber-400 font-bold">{rearSteerData.chassisSideSlipBetaDeg}°</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Yaw Rate Gain vs 2WS:</span>
                      <span className="font-mono text-emerald-400 font-bold">{rearSteerData.yawRateGainPct}%</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      In-phase high-speed steering develops instantaneous rear lateral force, translating the car laterally across lanes without requiring initial chassis yaw overshoot, keeping aerodynamic downforce balance perfectly centered.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: Limited-Slip Differential (LSD) Studio */}
          {mode === 'differential' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      LIMITED-SLIP DIFFERENTIAL (LSD) RAMP ANGLE & TORQUE VECTORING STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Cross-Pin Ramp Separation Force, Multi-Plate Clutch Clamping, Locking Torque Capacity & Dynamic Torque Bias Ratio (TBR)
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[8.5px]">
                    <span className="text-ivory-dim">Differential Lockup:</span>
                    <span className={`px-2 py-0.5 rounded font-bold font-mono border ${
                      lsdData.lockupPct > 70 ? 'bg-rose-950/80 text-rose-400 border-rose-500/30' :
                      lsdData.lockupPct > 40 ? 'bg-amber-950/80 text-amber-400 border-amber-500/30' :
                      'bg-emerald-950/80 text-emerald-400 border-emerald-500/30'
                    }`}>
                      {lsdData.lockupPct}% Lock ({lsdData.lockingTorqueNm} Nm) | TBR {lsdData.tbr}:1
                    </span>
                  </div>
                </div>

                {/* Interactive Sliders & Presets */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[8.5px]">
                  {/* Throttle Percentage Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Engine Throttle</span>
                      <span className="text-ivory font-bold font-mono">{lsdThrottlePct}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={lsdThrottlePct}
                      onChange={(e) => {
                        setLsdThrottlePct(parseInt(e.target.value));
                        if (parseInt(e.target.value) > 0) setLsdBrakingG(0);
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setLsdThrottlePct(0); setLsdBrakingG(0); }} className="hover:text-ivory">0%</button>
                      <button onClick={() => { setLsdThrottlePct(40); setLsdBrakingG(0); }} className="hover:text-ivory">40%</button>
                      <button onClick={() => { setLsdThrottlePct(80); setLsdBrakingG(0); }} className="text-titanium font-bold underline">80% (Exit)</button>
                      <button onClick={() => { setLsdThrottlePct(100); setLsdBrakingG(0); }} className="hover:text-ivory">100%</button>
                    </div>
                  </div>

                  {/* Trail-Braking Deceleration Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Trail-Brake Load</span>
                      <span className="text-ivory font-bold font-mono">{lsdBrakingG.toFixed(1)} g</span>
                    </div>
                    <input
                      type="range"
                      min="-1.5"
                      max="0.0"
                      step="0.1"
                      value={lsdBrakingG}
                      onChange={(e) => {
                        setLsdBrakingG(parseFloat(e.target.value));
                        if (parseFloat(e.target.value) < 0) setLsdThrottlePct(0);
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setLsdBrakingG(0.0); }} className="hover:text-ivory">0.0g</button>
                      <button onClick={() => { setLsdBrakingG(-0.5); setLsdThrottlePct(0); }} className="hover:text-ivory">-0.5g</button>
                      <button onClick={() => { setLsdBrakingG(-1.0); setLsdThrottlePct(0); }} className="text-titanium font-bold underline">-1.0g</button>
                      <button onClick={() => { setLsdBrakingG(-1.5); setLsdThrottlePct(0); }} className="hover:text-ivory">-1.5g</button>
                    </div>
                  </div>

                  {/* Accel / Decel Ramp Angles */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Ramp Cam Angles</span>
                      <span className="text-cyan-400 font-bold font-mono">{lsdAccelRamp}° / {lsdDecelRamp}°</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-[7px]">
                      <button
                        onClick={() => { setLsdAccelRamp(35); setLsdDecelRamp(45); }}
                        className={`p-1 rounded border text-center transition-all ${
                          lsdAccelRamp === 35 ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        35°/45° Track
                      </button>
                      <button
                        onClick={() => { setLsdAccelRamp(45); setLsdDecelRamp(65); }}
                        className={`p-1 rounded border text-center transition-all ${
                          lsdAccelRamp === 45 ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        45°/65° GT3 RS
                      </button>
                      <button
                        onClick={() => { setLsdAccelRamp(60); setLsdDecelRamp(80); }}
                        className={`p-1 rounded border text-center transition-all ${
                          lsdAccelRamp === 60 ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                        }`}
                      >
                        60°/80° Mild
                      </button>
                    </div>
                    <span className="text-[7px] text-ivory-dim block text-center">
                      Lower ramp angle = steeper ramp = greater clamping force
                    </span>
                  </div>

                  {/* Preload Setting */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Static Preload</span>
                      <span className="text-ivory font-bold font-mono">{lsdPreloadNm} Nm</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="140"
                      step="10"
                      value={lsdPreloadNm}
                      onChange={(e) => setLsdPreloadNm(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setLsdPreloadNm(40)} className="hover:text-ivory">40 Nm</button>
                      <button onClick={() => setLsdPreloadNm(80)} className="text-titanium font-bold underline">80 Nm (OEM)</button>
                      <button onClick={() => setLsdPreloadNm(120)} className="hover:text-ivory">120 Nm</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2D LSD Ramp Cam & Clutch Pack SVG Schematic */}
              <div className="bg-surface p-3 rounded border border-surface-border flex flex-col items-center">
                <div className="w-full flex justify-between items-center text-[8.5px] text-ivory-dim mb-2 px-1">
                  <span className="text-titanium uppercase font-bold">
                    SCHEMATIC: CROSS-PIN V-RAMP EXPANSION & MULTI-PLATE CLUTCH CLAMPING
                  </span>
                  <span className="font-mono text-cyan-400">
                    Mode: {lsdData.modeName} | Clamping: {lsdData.totalClampingN} N | Yaw Moment: {lsdData.yawMomentNm} Nm
                  </span>
                </div>

                <div className="w-full max-w-[620px] aspect-[2/1] bg-background/90 rounded border border-surface-border/80 overflow-hidden relative">
                  <svg viewBox="0 0 600 300" className="w-full h-full">
                    {/* Center Carrier Housing */}
                    <rect x="180" y="50" width="240" height="200" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="2" />
                    <line x1="300" y1="30" x2="300" y2="270" stroke="#475569" strokeWidth="1" strokeDasharray="3,3" />

                    {/* Ring Gear (Crown Wheel) on Left Flank */}
                    <g transform="translate(130, 40)">
                      <rect x="0" y="0" width="40" height="220" rx="4" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
                      {Array.from({ length: 11 }).map((_, i) => (
                        <line key={i} x1="0" y1={10 + i * 20} x2="40" y2={10 + i * 20} stroke="#94a3b8" strokeWidth="2" />
                      ))}
                      <text x="20" y="115" fill="#ffffff" fontSize="8" fontFamily="monospace" fontWeight="bold" transform="rotate(-90 20 115)">
                        CROWN WHEEL
                      </text>
                    </g>

                    {/* Left & Right Output Stub Axles */}
                    <line x1="50" y1="150" x2="180" y2="150" stroke="#94a3b8" strokeWidth="8" />
                    <line x1="420" y1="150" x2="550" y2="150" stroke="#94a3b8" strokeWidth="8" />
                    <text x="70" y="140" fill="#94a3b8" fontSize="7" fontFamily="monospace">LEFT AXLE</text>
                    <text x="490" y="140" fill="#94a3b8" fontSize="7" fontFamily="monospace">RIGHT AXLE</text>

                    {/* Multi-Plate Clutch Packs (Left & Right) */}
                    {/* Left Clutch Pack */}
                    <g transform="translate(195, 80)">
                      <rect width="45" height="140" rx="2" fill="#1e293b" stroke="#d97706" strokeWidth="1" />
                      {Array.from({ length: 8 }).map((_, i) => (
                        <line key={i} x1={5 + i * 5} y1="5" x2={5 + i * 5} y2="135" stroke={i % 2 === 0 ? '#f59e0b' : '#94a3b8'} strokeWidth="2.5" />
                      ))}
                      {/* Clamping Force Expansion Arrows */}
                      {lsdData.lockupPct > 20 && (
                        <g>
                          <line x1="50" y1="70" x2="65" y2="70" stroke="#ef4444" strokeWidth="2" />
                          <polygon points="50,70 54,67 54,73" fill="#ef4444" />
                        </g>
                      )}
                      <text x="22" y="130" fill="#f59e0b" fontSize="6.5" fontFamily="monospace" textAnchor="middle">8-PLATE</text>
                    </g>

                    {/* Right Clutch Pack */}
                    <g transform="translate(360, 80)">
                      <rect width="45" height="140" rx="2" fill="#1e293b" stroke="#d97706" strokeWidth="1" />
                      {Array.from({ length: 8 }).map((_, i) => (
                        <line key={i} x1={5 + i * 5} y1="5" x2={5 + i * 5} y2="135" stroke={i % 2 === 0 ? '#f59e0b' : '#94a3b8'} strokeWidth="2.5" />
                      ))}
                      {lsdData.lockupPct > 20 && (
                        <g>
                          <line x1="-5" y1="70" x2="-20" y2="70" stroke="#ef4444" strokeWidth="2" />
                          <polygon points="-5,70 -9,67 -9,73" fill="#ef4444" />
                        </g>
                      )}
                      <text x="22" y="130" fill="#f59e0b" fontSize="6.5" fontFamily="monospace" textAnchor="middle">8-PLATE</text>
                    </g>

                    {/* Center Pressure Rings & Cross-Pin with V-Ramp Cam */}
                    <g transform="translate(255, 95)">
                      {/* Left and Right Pressure Ring Cam Halves */}
                      {/* V-Ramp Cam Profile cutout */}
                      <path
                        d="M 10 10 L 35 45 L 35 65 L 10 100 Z"
                        fill="#334155"
                        stroke="#38bdf8"
                        strokeWidth="1.5"
                      />
                      <path
                        d="M 80 10 L 55 45 L 55 65 L 80 100 Z"
                        fill="#334155"
                        stroke="#38bdf8"
                        strokeWidth="1.5"
                      />

                      {/* Floating Cross-Pin in the middle of V-ramps */}
                      <circle cx="45" cy="55" r="14" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" />
                      <text x="45" y="58" fill="#000000" fontSize="7" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                        PIN
                      </text>

                      {/* Ramp Angle Annotation */}
                      <text x="45" y="25" fill="#38bdf8" fontSize="8" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                        {lsdData.activeRamp}° RAMP
                      </text>
                    </g>

                    {/* Status HUD readout inside graph */}
                    <g transform="translate(435, 45)">
                      <rect width="140" height="95" rx="4" fill="#0f172a" fillOpacity="0.85" stroke="#334155" strokeWidth="1" />
                      <text x="10" y="18" fill="#cbd5e1" fontSize="8" fontFamily="monospace" fontWeight="bold">DIFFERENTIAL TELEMETRY</text>
                      <line x1="10" y1="24" x2="130" y2="24" stroke="#334155" strokeWidth="1" />
                      <text x="10" y="38" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Lockup: <tspan fill="#f59e0b" fontWeight="bold">{lsdData.lockupPct}%</tspan></text>
                      <text x="10" y="52" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Lock Torque: <tspan fill="#38bdf8" fontWeight="bold">{lsdData.lockingTorqueNm} Nm</tspan></text>
                      <text x="10" y="66" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Bias Ratio: <tspan fill="#4ade80" fontWeight="bold">{lsdData.tbr} : 1</tspan></text>
                      <text x="10" y="80" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">Clamping: <tspan fill="#fbbf24" fontWeight="bold">{lsdData.totalClampingN} N</tspan></text>
                    </g>
                  </svg>
                </div>
              </div>

              {/* 3 Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[9px]">
                {/* Locking Torque & Bias Ratio Card */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Locking Torque & Bias Ratio</span>
                    <span className="text-amber-400 font-bold font-mono">{lsdData.lockingTorqueNm} Nm</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Dynamic Lockup Capacity:</span>
                      <span className="font-mono text-ivory font-bold">{lsdData.lockupPct}% Locked</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Torque Bias Ratio (TBR):</span>
                      <span className="font-mono text-emerald-400 font-bold">{lsdData.tbr} : 1 (Max Outside Split)</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Under hard acceleration out of corners, cross-pin thrust clamps the 8 clutch discs together, transferring up to 4.5× more torque to the high-grip outside rear tire to eliminate wheelspin.
                    </p>
                  </div>
                </div>

                {/* Ramp Angle & Clamping Dynamics Card */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Ramp Separation Clamping</span>
                    <span className="text-cyan-400 font-bold font-mono">{lsdData.totalClampingN} N</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Active Cam Ramp Angle:</span>
                      <span className="font-mono text-ivory font-bold">{lsdData.activeRamp}° Cam Face</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Cam Thrust vs Preload:</span>
                      <span className="font-mono text-ivory font-bold">{lsdData.rampSepForceN} N / {lsdData.totalClampingN - lsdData.rampSepForceN} N</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      The asymmetric 45°/65° GT3 RS ramp profile delivers immediate 100% lock under full power exit (45°), while maintaining a progressive 50% lock during trail-braking entry (65°) to preserve turn-in agility.
                    </p>
                  </div>
                </div>

                {/* Dynamic Yaw Moment & Stability Card */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Differential Yaw Torque</span>
                    <span className="text-emerald-400 font-bold font-mono">{lsdData.yawMomentNm} Nm</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Operating Regime:</span>
                      <span className="font-mono text-cyan-400 font-bold">{lsdData.modeName}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Track Stability Benefit:</span>
                      <span className="font-mono text-emerald-400 font-bold">Prevents Inside Wheel Wheelspin</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Under emergency straight-line braking, the differential acts as an anti-yaw damper, locking both rear wheels together to prevent snap-oversteer over asymmetric bumps or paint lines.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: Damper Force-Velocity (F vs v) Dyno Studio */}
          {mode === 'damper_dyno' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      SUSPENSION DAMPER FORCE-VELOCITY (F VS V) DYNO STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Monotube Internal Floating Piston (IFP) Valving, 4-Way PASM Dial Adjustment & Digressive Blow-Off (ADS-2026 Ch. 45)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[8.5px]">
                    <span className="text-ivory-dim">Damping Ratio:</span>
                    <span className="px-2 py-0.5 rounded font-bold font-mono bg-titanium/20 text-titanium border border-titanium/40 uppercase">
                      ζ_eff = {damperData.zetaEffective} ({damperData.selectedAxle})
                    </span>
                    <span className="px-2 py-0.5 rounded font-mono text-[7.5px] bg-surface-elevated border border-surface-border text-cyan-400">
                      ΔP: {damperData.hydraulicPressureDropBar} bar | P: {damperData.powerDissipationWatts} W
                    </span>
                  </div>
                </div>

                {/* Axle Selection & Preset Quick-Select */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[8px] text-ivory-dim">
                    <span className="font-bold text-titanium uppercase">PASM Damping Calibrations (992 GT3 RS Rotary Presets)</span>
                    <div className="flex bg-surface-elevated p-0.5 rounded border border-surface-border text-[7.5px] gap-1">
                      <button
                        onClick={() => setDamperSelectedAxle('FRONT')}
                        className={`px-2 py-0.5 rounded font-bold transition-all ${
                          damperSelectedAxle === 'FRONT' ? 'bg-titanium text-background' : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        FRONT AXLE (140 N/mm)
                      </button>
                      <button
                        onClick={() => setDamperSelectedAxle('REAR')}
                        className={`px-2 py-0.5 rounded font-bold transition-all ${
                          damperSelectedAxle === 'REAR' ? 'bg-titanium text-background' : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        REAR AXLE (210 N/mm)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 text-[8px]">
                    {[
                      { id: 'TRACK_NORDSCHLEIFE', label: 'Track Nordschleife', comp: -1, reb: +1, desc: 'Compliant Kerb Bump, Tight Rebound' },
                      { id: 'SILVERSTONE_FLAT_CURB', label: 'Silverstone GP', comp: +2, reb: +2, desc: 'Stiff Aero Downforce Platform' },
                      { id: 'SPORT_BALANCED', label: 'Sport Road', comp: -2, reb: -2, desc: 'Progressive Secondary Ride' },
                      { id: 'STREET_COMFORT', label: 'Street Comfort', comp: -4, reb: -4, desc: 'Maximum Compliance & Isolation' },
                      { id: 'WET_CIRCUIT', label: 'Wet Track', comp: -3, reb: -2, desc: 'Soft Bump for Wet Grip' },
                      { id: 'MANUAL_CUSTOM', label: 'Manual Custom', comp: damperCompDial, reb: damperRebDial, desc: '4-Way Rotary Dials' },
                    ].map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => {
                          setDamperCalibrationMode(preset.id as DamperCalibrationMode);
                          if (preset.id !== 'MANUAL_CUSTOM') {
                            setDamperCompDial(preset.comp);
                            setDamperRebDial(preset.reb);
                          }
                        }}
                        className={`p-1.5 rounded border text-left transition-all ${
                          damperCalibrationMode === preset.id
                            ? 'bg-surface-elevated border-titanium text-titanium font-bold shadow-sm'
                            : 'border-surface-border/60 hover:bg-surface-elevated/50 text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        <div className="font-bold text-[8px] truncate">{preset.label}</div>
                        <div className="text-[6.5px] text-ivory-dim/70 truncate">{preset.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4-Way Rotary Dial Controls & Velocity Sliders */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[8.5px]">
                  {/* Rotary Dial Controls: Bump and Rebound */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">PASM Steering Wheel Dials</span>
                      <span className="text-cyan-400 font-bold font-mono">
                        Bump: {damperCompDial > 0 ? `+${damperCompDial}` : damperCompDial} | Reb: {damperRebDial > 0 ? `+${damperRebDial}` : damperRebDial}
                      </span>
                    </div>

                    {/* Compression Dial */}
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[7px] text-ivory-dim">
                        <span>Compression [C]:</span>
                        <span className="font-mono text-ivory">{damperData.lsCompressionRateNsM} N·s/m</span>
                      </div>
                      <div className="flex justify-between gap-0.5 text-[7px]">
                        {[-4, -2, 0, +2, +4].map((step) => (
                          <button
                            key={step}
                            onClick={() => {
                              setDamperCalibrationMode('MANUAL_CUSTOM');
                              setDamperCompDial(step);
                            }}
                            className={`flex-1 py-0.5 rounded border text-center transition-all ${
                              damperCompDial === step ? 'bg-titanium text-background font-bold' : 'border-surface-border hover:text-ivory'
                            }`}
                          >
                            {step > 0 ? `+${step}` : step}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Rebound Dial */}
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[7px] text-ivory-dim">
                        <span>Rebound [R]:</span>
                        <span className="font-mono text-ivory">{damperData.lsReboundRateNsM} N·s/m</span>
                      </div>
                      <div className="flex justify-between gap-0.5 text-[7px]">
                        {[-4, -2, 0, +2, +4].map((step) => (
                          <button
                            key={step}
                            onClick={() => {
                              setDamperCalibrationMode('MANUAL_CUSTOM');
                              setDamperRebDial(step);
                            }}
                            className={`flex-1 py-0.5 rounded border text-center transition-all ${
                              damperRebDial === step ? 'bg-titanium text-background font-bold' : 'border-surface-border hover:text-ivory'
                            }`}
                          >
                            {step > 0 ? `+${step}` : step}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Manual Damper Velocity Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Damper Shaft Velocity (v)</span>
                      <span className="text-ivory font-bold font-mono">
                        {damperData.vMMPS > 0 ? `+${damperData.vMMPS}` : damperData.vMMPS} mm/s ({damperData.strokeDirection})
                      </span>
                    </div>

                    <input
                      type="range"
                      min="-300"
                      max="300"
                      step="10"
                      value={damperData.vMMPS}
                      onChange={(e) => setManualDamperVelocity(parseInt(e.target.value) / 1000)}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setManualDamperVelocity(-0.20)} className="hover:text-ivory">Reb High (-200)</button>
                      <button onClick={() => setManualDamperVelocity(-0.03)} className="hover:text-ivory">Reb Low (-30)</button>
                      <button onClick={() => setManualDamperVelocity(0)} className="hover:text-ivory">Static (0)</button>
                      <button onClick={() => setManualDamperVelocity(0.03)} className="hover:text-ivory">Bump Low (+30)</button>
                      <button onClick={() => setManualDamperVelocity(0.20)} className="text-titanium font-bold underline">Curb Strike (+200)</button>
                    </div>
                  </div>

                  {/* Fluid Temperature & Viscosity */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Damper Fluid Temp (T)</span>
                      <span className="text-cyan-400 font-bold font-mono">{damperFluidTempC}°C</span>
                    </div>

                    <input
                      type="range"
                      min="25"
                      max="120"
                      step="5"
                      value={damperFluidTempC}
                      onChange={(e) => setDamperFluidTempC(parseInt(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <span>Cold Ambient (25°C)</span>
                      <span className="font-mono text-emerald-400">Viscosity: {damperData.fluidViscosityFactor}x</span>
                      <span>Hot Track (120°C)</span>
                    </div>
                    <span className="text-[7px] text-ivory-dim block text-center">
                      Hydraulic fluid thermal thinning accounts for up to 15% damping force attenuation
                    </span>
                  </div>
                </div>

                {/* View Switcher: Shock Dyno Graph vs 2D CAD Monotube Valving */}
                <div className="flex items-center justify-between border-t border-surface-border/50 pt-2 text-[8px]">
                  <span className="text-ivory-dim uppercase tracking-wider font-semibold">Visual Metrology Inspector:</span>
                  <div className="flex bg-surface-elevated p-0.5 rounded border border-surface-border text-[8px] gap-1">
                    <button
                      onClick={() => setDamperView('dyno_curve')}
                      className={`px-2.5 py-1 rounded transition-all font-bold ${
                        damperView === 'dyno_curve'
                          ? 'bg-titanium text-background shadow-xs'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      Shock Dyno Force-Velocity Curve
                    </button>
                    <button
                      onClick={() => setDamperView('damper_cad')}
                      className={`px-2.5 py-1 rounded transition-all font-bold ${
                        damperView === 'damper_cad'
                          ? 'bg-titanium text-background shadow-xs'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      2D CAD Monotube Damper Valving
                    </button>
                  </div>
                </div>
              </div>

              {/* VIEW 1: 2D Shock Dyno Curve SVG Indicator Diagram */}
              {damperView === 'dyno_curve' && (
                <div className="bg-surface p-3 rounded border border-surface-border flex flex-col items-center">
                  <div className="w-full flex justify-between items-center text-[8.5px] text-ivory-dim mb-2 px-1">
                    <span className="text-titanium uppercase font-bold">
                      SHOCK DYNO INDICATOR DIAGRAM: DAMPING FORCE F (N) VS SHAFT VELOCITY V (M/S)
                    </span>
                    <span className="font-mono text-cyan-400">
                      Force: {damperData.dampingForceN} N | Velocity: {damperData.shaftVelocityMMPS} mm/s | {damperData.activeRegime}
                    </span>
                  </div>

                  <div className="w-full max-w-[620px] aspect-[2/1] bg-background/90 rounded border border-surface-border/80 overflow-hidden relative">
                    <svg viewBox="0 0 600 300" className="w-full h-full">
                      {/* Background Metrology Grid */}
                      <defs>
                        <pattern id="dynoGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <line x1="0" y1="0" x2="20" y2="0" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
                          <line x1="0" y1="0" x2="0" y2="20" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
                        </pattern>
                      </defs>
                      <rect width="600" height="300" fill="url(#dynoGrid)" />

                      {/* Major Axes */}
                      <line x1="50" y1="150" x2="550" y2="150" stroke="#64748b" strokeWidth="1.5" />
                      <line x1="300" y1="20" x2="300" y2="280" stroke="#64748b" strokeWidth="1.5" />

                      {/* Quadrant Labels */}
                      <text x="540" y="145" fill="#64748b" fontSize="7.5" fontFamily="monospace" textAnchor="end">+V (BUMP / COMPRESSION)</text>
                      <text x="60" y="145" fill="#64748b" fontSize="7.5" fontFamily="monospace">-V (DROOP / REBOUND)</text>
                      <text x="305" y="32" fill="#64748b" fontSize="7.5" fontFamily="monospace">+F (COMPRESSION FORCE)</text>
                      <text x="305" y="275" fill="#64748b" fontSize="7.5" fontFamily="monospace">-F (REBOUND FORCE)</text>

                      {/* Knee Velocity Dotted Boundaries (±55 mm/s) */}
                      {(() => {
                        const scaleV = 800; // 0.1 m/s = 80px
                        const xKneePos = 300 + damperData.kneeVelocityMPS * scaleV;
                        const xKneeNeg = 300 - damperData.kneeVelocityMPS * scaleV;
                        return (
                          <g stroke="#334155" strokeWidth="1" strokeDasharray="3,3">
                            <line x1={xKneePos} y1="30" x2={xKneePos} y2="270" />
                            <line x1={xKneeNeg} y1="30" x2={xKneeNeg} y2="270" />
                            <text x={xKneePos + 2} y="260" fill="#64748b" fontSize="6.5" fontFamily="monospace">+55mm/s Knee</text>
                            <text x={xKneeNeg - 2} y="260" fill="#64748b" fontSize="6.5" fontFamily="monospace" textAnchor="end">-55mm/s Knee</text>
                          </g>
                        );
                      })()}

                      {/* Plot Helper: Convert Dyno Points into SVG Polyline */}
                      {(() => {
                        const scaleV = 800;
                        const scaleF = 0.038; // 1000 N = 38px
                        const toSvgCoords = (pts: { velocityMPS: number; forceN: number }[]) => {
                          return pts.map(p => `${300 + p.velocityMPS * scaleV},${150 - p.forceN * scaleF}`).join(' ');
                        };

                        const activePts = toSvgCoords(damperData.activeDynoCurve);
                        const streetPts = toSvgCoords(damperData.streetDynoCurve);
                        const sportPts = toSvgCoords(damperData.sportDynoCurve);

                        // Active Operating Point Coordinate
                        const curV = damperData.shaftVelocityMPS;
                        const curF = damperData.dampingForceN;
                        const activeX = 300 + curV * scaleV;
                        const activeY = 150 - curF * scaleF;

                        return (
                          <g>
                            {/* Street Reference Curve (Muted Slate) */}
                            <polyline points={streetPts} fill="none" stroke="#64748b" strokeWidth="1.2" strokeDasharray="3,3" opacity="0.6" />

                            {/* Sport Reference Curve (Amber) */}
                            <polyline points={sportPts} fill="none" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="4,2" opacity="0.6" />

                            {/* Active Custom Dyno Curve (Glowing Cyan) */}
                            <polyline points={activePts} fill="none" stroke="#38bdf8" strokeWidth="3" />

                            {/* Active Operating Point Crosshair & Reticle */}
                            <line x1={activeX} y1="30" x2={activeX} y2="270" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2,2" />
                            <line x1="50" y1={activeY} x2="550" y2={activeY} stroke="#f59e0b" strokeWidth="1" strokeDasharray="2,2" />
                            <circle cx={activeX} cy={activeY} r="7" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" />
                            <circle cx={activeX} cy={activeY} r="12" fill="none" stroke="#f59e0b" strokeWidth="0.8" strokeDasharray="2,2" />

                            <text x={activeX + 10} y={activeY - 10} fill="#fbbf24" fontSize="8" fontFamily="monospace" fontWeight="bold">
                              {damperData.dampingForceN} N @ {damperData.shaftVelocityMMPS} mm/s
                            </text>
                          </g>
                        );
                      })()}

                      {/* Damping Calibration Legend */}
                      <g transform="translate(60, 40)">
                        <rect width="145" height="82" rx="3" fill="#0f172a" fillOpacity="0.9" stroke="#334155" strokeWidth="1" />
                        <text x="8" y="14" fill="#cbd5e1" fontSize="7.5" fontFamily="monospace" fontWeight="bold">PASM 4-WAY COEFFICIENTS</text>
                        <line x1="8" y1="18" x2="137" y2="18" stroke="#334155" strokeWidth="1" />
                        <text x="8" y="30" fill="#94a3b8" fontSize="7" fontFamily="monospace">LS Bump Rate: <tspan fill="#38bdf8" fontWeight="bold">{damperData.lsCompressionRateNsM} N·s/m</tspan></text>
                        <text x="8" y="42" fill="#94a3b8" fontSize="7" fontFamily="monospace">HS Blow-off: <tspan fill="#94a3b8" fontWeight="bold">{damperData.hsCompressionRateNsM} N·s/m ({damperData.blowOffAttenuationPct}%)</tspan></text>
                        <text x="8" y="54" fill="#94a3b8" fontSize="7" fontFamily="monospace">LS Rebound: <tspan fill="#ef4444" fontWeight="bold">{damperData.lsReboundRateNsM} N·s/m</tspan></text>
                        <text x="8" y="66" fill="#94a3b8" fontSize="7" fontFamily="monospace">Damping Ratio: <tspan fill="#4ade80" fontWeight="bold">ζ_eff = {damperData.zetaEffective}</tspan></text>
                        <text x="8" y="76" fill="#64748b" fontSize="6" fontFamily="monospace">Spring: {damperSelectedAxle === 'FRONT' ? '140 N/mm' : '210 N/mm'}</text>
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* VIEW 2: 2D CAD Monotube Damper Valving Cross-Section */}
              {damperView === 'damper_cad' && (
                <div className="bg-surface p-3 rounded border border-surface-border flex flex-col items-center">
                  <div className="w-full flex justify-between items-center text-[8.5px] text-ivory-dim mb-2 px-1">
                    <span className="text-titanium uppercase font-bold">
                      2D CAD CROSS-SECTION: 46MM INVERTED MONOTUBE DAMPER & INTERNAL FLOATING PISTON (IFP)
                    </span>
                    <span className="font-mono text-cyan-400">
                      Pressure Drop: {damperData.hydraulicPressureDropBar} bar | Gas Precharge: {damperData.gasPrechargeBar} bar N2 | Margin: {damperData.cavitationRiskMarginN} N
                    </span>
                  </div>

                  <div className="w-full max-w-[620px] aspect-[2/1] bg-background/90 rounded border border-surface-border/80 overflow-hidden relative">
                    <svg viewBox="0 0 620 310" className="w-full h-full">
                      {/* Background Metrology Grid */}
                      <defs>
                        <pattern id="damperCadGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <line x1="0" y1="0" x2="20" y2="0" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
                          <line x1="0" y1="0" x2="0" y2="20" stroke="#334155" strokeWidth="0.5" strokeOpacity="0.25" />
                        </pattern>
                      </defs>
                      <rect width="620" height="310" fill="url(#damperCadGrid)" />

                      {/* Monotube Cylinder Body (Horizontal layout: x = 120 to 520, y = 80 to 220) */}
                      {(() => {
                        const strokeOffset = (damperData.shaftVelocityMPS / 0.3) * 28;
                        const pistonX = 280 + strokeOffset;
                        const isComp = damperData.dampingForceN >= 0;

                        return (
                          <g>
                            {/* Top Eye Mount & Cylinder Top End (Left: x = 50 to 120) */}
                            <circle cx="70" cy="150" r="22" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
                            <circle cx="70" cy="150" r="10" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
                            <rect x="88" y="125" width="35" height="50" rx="3" fill="#334155" stroke="#475569" strokeWidth="1.5" />
                            <text x="70" y="153" fill="#cbd5e1" fontSize="6.5" fontFamily="monospace" textAnchor="middle">EYE</text>

                            {/* 46mm Steel Monotube Outer Barrel */}
                            <rect x="120" y="85" width="400" height="130" rx="4" fill="#0f172a" stroke="#475569" strokeWidth="2" />
                            {/* Threaded Coilover Grooves on Barrel Exterior */}
                            {[130, 140, 150, 160, 170, 180, 190, 200].map((tx) => (
                              <line key={tx} x1={tx} y1="80" x2={tx} y2="85" stroke="#64748b" strokeWidth="1.5" />
                            ))}
                            {[130, 140, 150, 160, 170, 180, 190, 200].map((tx) => (
                              <line key={tx} x1={tx} y1="215" x2={tx} y2="220" stroke="#64748b" strokeWidth="1.5" />
                            ))}

                            {/* Hydraulic Fluid Chamber (Between Seal Head and IFP) */}
                            <rect x="122" y="87" width="310" height="126" fill="#0284c7" fillOpacity="0.22" />

                            {/* 14mm Hardened Chrome Piston Shaft Entering from Left */}
                            <rect x="40" y="141" width={pistonX - 40} height="18" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="1" />
                            {/* Rod Seal Head & Wiper Assembly (x = 120 to 140) */}
                            <rect x="120" y="87" width="22" height="126" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
                            <rect x="126" y="132" width="10" height="36" fill="#334155" />
                            <text x="131" y="115" fill="#94a3b8" fontSize="5.5" fontFamily="monospace" textAnchor="middle">SEAL</text>

                            {/* Main 46mm Piston Head Assembly (at pistonX) */}
                            <g transform={`translate(${pistonX}, 0)`}>
                              {/* Main Piston Body */}
                              <rect x="-18" y="89" width="36" height="122" rx="2" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
                              <line x1="0" y1="89" x2="0" y2="211" stroke="#334155" strokeWidth="1" />

                              {/* Compression Port (Top) & Rebound Port (Bottom) */}
                              <rect x="-12" y="105" width="24" height="18" fill="#0f172a" stroke="#64748b" strokeWidth="1" />
                              <rect x="-12" y="177" width="24" height="18" fill="#0f172a" stroke="#64748b" strokeWidth="1" />

                              {/* Multi-Stage Preloaded Shim Stacks */}
                              {/* Compression Shim Stack (Right Face) */}
                              <rect x="18" y="98" width="6" height="32" rx="1" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />
                              <rect x="24" y="102" width="4" height="24" rx="1" fill="#f59e0b" />
                              {/* Rebound Shim Stack (Left Face) */}
                              <rect x="-24" y="170" width="6" height="32" rx="1" fill="#38bdf8" stroke="#0284c7" strokeWidth="1" />
                              <rect x="-28" y="174" width="4" height="24" rx="1" fill="#38bdf8" />

                              {/* Piston Center Nut */}
                              <circle cx="0" cy="150" r="8" fill="#475569" stroke="#94a3b8" strokeWidth="1" />

                              {/* Flow Arrows through Ports */}
                              {isComp ? (
                                <g stroke="#f59e0b" strokeWidth="2" fill="none">
                                  <line x1="-8" y1="114" x2="16" y2="114" />
                                  <text x="0" y="100" fill="#f59e0b" fontSize="6" fontFamily="monospace" textAnchor="middle">BUMP FLOW</text>
                                </g>
                              ) : (
                                <g stroke="#38bdf8" strokeWidth="2" fill="none">
                                  <line x1="16" y1="186" x2="-8" y2="186" />
                                  <text x="0" y="205" fill="#38bdf8" fontSize="6" fontFamily="monospace" textAnchor="middle">REBOUND FLOW</text>
                                </g>
                              )}
                            </g>

                            {/* Internal Floating Piston (IFP) (Right: x = 435 to 455) */}
                            <g transform="translate(435, 0)">
                              <rect x="0" y="87" width="20" height="126" rx="2" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
                              {/* Dual O-Ring Seals */}
                              <circle cx="10" cy="95" r="3" fill="#0f172a" />
                              <circle cx="10" cy="205" r="3" fill="#0f172a" />
                              <text x="10" y="153" fill="#cbd5e1" fontSize="6.5" fontFamily="monospace" textAnchor="middle" transform="rotate(-90, 10, 153)">
                                IFP
                              </text>
                            </g>

                            {/* High-Pressure 25 bar N2 Gas Chamber (Right: x = 455 to 520) */}
                            <rect x="455" y="87" width="63" height="126" fill="#1e1e2e" fillOpacity="0.8" />
                            <text x="486" y="145" fill="#38bdf8" fontSize="7" fontFamily="monospace" textAnchor="middle" fontWeight="bold">
                              N2 GAS
                            </text>
                            <text x="486" y="157" fill="#94a3b8" fontSize="6" fontFamily="monospace" textAnchor="middle">
                              25.0 BAR
                            </text>
                            {/* Gas Valve Service Port (Far Right) */}
                            <rect x="520" y="144" width="14" height="12" rx="2" fill="#475569" stroke="#64748b" strokeWidth="1" />
                            <line x1="534" y1="150" x2="542" y2="150" stroke="#94a3b8" strokeWidth="1.5" />

                            {/* Dimension Callout Lines */}
                            <line x1="120" y1="235" x2="520" y2="235" stroke="#64748b" strokeWidth="1" />
                            <line x1="120" y1="230" x2="120" y2="240" stroke="#64748b" strokeWidth="1" />
                            <line x1="520" y1="230" x2="520" y2="240" stroke="#64748b" strokeWidth="1" />
                            <text x="320" y="247" fill="#94a3b8" fontSize="7" fontFamily="monospace" textAnchor="middle">
                              MONOTUBE CYLINDER BORE: Ø 46.0 mm | SHAFT: Ø 14.0 mm
                            </text>
                          </g>
                        );
                      })()}

                      {/* Technical Metrology Callout Box */}
                      <g transform="translate(20, 20)">
                        <rect width="145" height="52" rx="3" fill="#0f172a" fillOpacity="0.9" stroke="#334155" strokeWidth="1" />
                        <text x="6" y="13" fill="#94a3b8" fontSize="7" fontFamily="monospace">VALVING ARCHITECTURE:</text>
                        <text x="6" y="25" fill="#38bdf8" fontSize="7" fontFamily="monospace" fontWeight="bold">
                          Inverted Monotube + IFP
                        </text>
                        <text x="6" y="36" fill="#cbd5e1" fontSize="6.5" fontFamily="monospace">
                          N2 Precharge: 25.0 bar ({damperData.cavitationThresholdForceN} N Holding)
                        </text>
                        <text x="6" y="46" fill="#94a3b8" fontSize="6" fontFamily="monospace">
                          Shim Stack: Multi-stage Swedish Steel
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* 3 Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[9px]">
                {/* Instantaneous Damper Force */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Active Damper Force</span>
                    <span className="text-cyan-400 font-bold font-mono">{damperData.dampingForceN} N</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Shaft Velocity:</span>
                      <span className="font-mono text-ivory font-bold">{damperData.shaftVelocityMMPS} mm/s</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Stroke Direction:</span>
                      <span className="font-mono text-ivory font-bold">{damperData.strokeDirection}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Hydraulic Pressure Drop:</span>
                      <span className="font-mono text-cyan-400 font-bold">ΔP = {damperData.hydraulicPressureDropBar} bar</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      {damperData.activeRegime}
                    </p>
                  </div>
                </div>

                {/* Damping Ratio & Platform Stability */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Damping Ratio (ζ)</span>
                    <span className="text-emerald-400 font-bold font-mono">ζ_eff = {damperData.zetaEffective}</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Critical Damping Rate:</span>
                      <span className="font-mono text-ivory font-bold">{damperData.criticalDampingRateNsM} N·s/m</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Transient Settling Time:</span>
                      <span className="font-mono text-emerald-400 font-bold">{damperData.settlingTimeSeconds} s (2% Band)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Platform Control:</span>
                      <span className="font-mono text-cyan-400 font-bold">{damperData.platformControlEvaluation}</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Low-speed damping (0–55 mm/s) dictates transient chassis roll and pitch settling time during initial steering turn-in and high-downforce braking transition.
                    </p>
                  </div>
                </div>

                {/* High-Speed Blow-Off & Cavitation Posture */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Digressive Blow-Off & Gas</span>
                    <span className="text-amber-400 font-bold font-mono">{damperData.blowOffAttenuationPct}% Slope</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Knee Velocity:</span>
                      <span className="font-mono text-ivory font-bold">{Math.round(damperData.kneeVelocityMPS * 1000)} mm/s (Shim Deflection)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Cavitation Holding Force:</span>
                      <span className="font-mono text-emerald-400 font-bold">{damperData.cavitationThresholdForceN} N (25 bar N2)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Thermal Viscosity Fade:</span>
                      <span className="font-mono text-cyan-400 font-bold">{damperData.fluidViscosityFactor}x ({damperFluidTempC}°C)</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Over sharp apex kerbstones, multi-stage Swedish steel shims deflect outward to blow off hydraulic spike pressure, keeping tires pinned without upsetting aerodynamic balance.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {mode === 'aero_balance' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      DYNAMIC AERODYNAMIC CENTER OF PRESSURE (COP) & AERO BALANCE STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Downforce Scaling Fz = ½ρClAv², Pitch-Sensitive Splitter Ground Effect, Aero Heave & Static Margin Stability (ADS-2026 Ch. 65/70)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[8.5px]">
                    <span className={`px-2 py-0.5 rounded font-bold font-mono border uppercase ${
                      aeroCoPData.operatingMode === 'DRS_LOW_DRAG'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                        : aeroCoPData.operatingMode === 'AIRBRAKE_MAX_DECEL'
                        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
                        : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                    }`}>
                      {aeroCoPData.operatingMode.replace(/_/g, ' ')}
                    </span>
                    <span className={`px-2 py-0.5 rounded font-bold font-mono border uppercase ${
                      aeroCoPData.stabilityRegime === 'HIGH_SPEED_STABLE'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                        : aeroCoPData.stabilityRegime === 'NEUTRAL_COMPETITION'
                        ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                        : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                    }`}>
                      {aeroCoPData.stabilityRegime.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                {/* Circuit Presets Navigation Bar */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[8px] text-ivory-dim uppercase tracking-wider font-bold mr-1">Circuit Scenarios:</span>
                  {AERO_CIRCUIT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setAeroPreset(p.id);
                        setManualAeroSpeed(p.speedKMH);
                        setManualWingFlapDeg(p.wingAngleDeg);
                        setManualPitchDeg(p.pitchAngleDeg);
                        setAeroDrsManual(p.drsActive);
                      }}
                      className={`px-2 py-0.5 rounded text-[8px] border transition-all ${
                        aeroPreset === p.id
                          ? 'bg-titanium/20 text-titanium border-titanium font-bold shadow'
                          : 'bg-surface-elevated/60 text-ivory-dim border-surface-border hover:text-ivory'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setAeroPreset('custom');
                      setManualAeroSpeed(null);
                      setManualWingFlapDeg(null);
                      setManualPitchDeg(null);
                      setAeroDrsManual(null);
                    }}
                    className="px-2 py-0.5 rounded text-[8px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/20 font-bold"
                  >
                    Live Telemetry
                  </button>
                </div>

                {/* Control Sliders Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[8.5px]">
                  {/* Vehicle Airspeed Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1">
                        <Wind size={11} className="text-cyan-400" />
                        Vehicle Airspeed
                      </span>
                      <span className="text-cyan-400 font-bold font-mono">{aeroCoPData.speedKMH} km/h</span>
                    </div>

                    <input
                      type="range"
                      min="60"
                      max="320"
                      step="5"
                      value={aeroCoPData.speedKMH}
                      onChange={(e) => {
                        setAeroPreset('custom');
                        setManualAeroSpeed(parseInt(e.target.value));
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setAeroPreset('custom'); setManualAeroSpeed(140); }} className="hover:text-ivory">Apex (140)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualAeroSpeed(200); }} className="hover:text-ivory">Ref (200)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualAeroSpeed(285); }} className="text-titanium font-bold underline">Vmax (285)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualAeroSpeed(null); }} className="text-cyan-400">Live</button>
                    </div>
                  </div>

                  {/* Active Rear Wing Angle Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1">
                        <Sliders size={11} className="text-amber-400" />
                        Active Wing Articulation
                      </span>
                      <span className="text-amber-400 font-bold font-mono">
                        {aeroCoPData.wingAngleDeg}° {aeroCoPData.wingAngleDeg === 0 ? '(DRS)' : aeroCoPData.wingAngleDeg > 28 ? '(Airbrake)' : '(Downforce)'}
                      </span>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="34"
                      step="1"
                      value={aeroCoPData.wingAngleDeg}
                      onChange={(e) => {
                        setAeroPreset('custom');
                        const val = parseInt(e.target.value);
                        setManualWingFlapDeg(val);
                        if (val === 0) setAeroDrsManual(true);
                        else setAeroDrsManual(false);
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setAeroPreset('custom'); setManualWingFlapDeg(0); setAeroDrsManual(true); }} className="hover:text-ivory">DRS (0°)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualWingFlapDeg(14); setAeroDrsManual(false); }} className="hover:text-ivory">Track (14°)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualWingFlapDeg(22); setAeroDrsManual(false); }} className="hover:text-ivory">High-DF (22°)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualWingFlapDeg(34); setAeroDrsManual(false); }} className="text-amber-400 font-bold underline">Airbrake (34°)</button>
                    </div>
                  </div>

                  {/* Dynamic Pitch Angle Slider */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1">
                        <Gauge size={11} className="text-emerald-400" />
                        Chassis Pitch Angle
                      </span>
                      <span className={`font-bold font-mono ${aeroCoPData.pitchAngleDeg < 0 ? 'text-cyan-400' : aeroCoPData.pitchAngleDeg > 0 ? 'text-amber-400' : 'text-ivory'}`}>
                        {aeroCoPData.pitchAngleDeg > 0 ? `+${aeroCoPData.pitchAngleDeg}` : aeroCoPData.pitchAngleDeg}° {aeroCoPData.pitchAngleDeg < -1 ? '(Dive)' : aeroCoPData.pitchAngleDeg > 1 ? '(Squat)' : '(Level)'}
                      </span>
                    </div>

                    <input
                      type="range"
                      min="-3.5"
                      max="3.5"
                      step="0.1"
                      value={aeroCoPData.pitchAngleDeg}
                      onChange={(e) => {
                        setAeroPreset('custom');
                        setManualPitchDeg(parseFloat(e.target.value));
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setAeroPreset('custom'); setManualPitchDeg(-2.4); }} className="text-cyan-400 font-bold">Braking Dive (-2.4°)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualPitchDeg(0); }} className="hover:text-ivory">Level (0°)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualPitchDeg(1.2); }} className="text-amber-400 font-bold">Squat (+1.2°)</button>
                      <button onClick={() => { setAeroPreset('custom'); setManualPitchDeg(null); }} className="text-cyan-400">Live</button>
                    </div>
                  </div>
                </div>

                {/* DRS Toggle & View Selection Bar */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-surface-border/40 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[8px] text-ivory-dim">DRS Actuator:</span>
                    <button
                      onClick={() => {
                        setAeroPreset('custom');
                        const next = !aeroCoPData.drsActive;
                        setAeroDrsManual(next);
                        if (next) setManualWingFlapDeg(0);
                        else if (manualWingFlapDeg === 0) setManualWingFlapDeg(14);
                      }}
                      className={`px-2 py-0.5 rounded font-mono text-[8px] font-bold border transition-all flex items-center gap-1 ${
                        aeroCoPData.drsActive
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-sm'
                          : 'bg-surface-elevated text-ivory-dim border-surface-border hover:text-ivory'
                      }`}
                    >
                      <Zap size={10} className={aeroCoPData.drsActive ? 'text-emerald-400' : 'text-ivory-dim'} />
                      {aeroCoPData.drsActive ? 'DRS OPEN (0° LOW DRAG)' : 'DRS CLOSED (DOWNFORCE)'}
                    </button>
                    <span className="text-[8px] text-ivory-dim font-mono">
                      L/D: <span className="text-emerald-400 font-bold">{aeroCoPData.liftToDrag}</span> · Cd: <span className="text-amber-400 font-bold">{aeroCoPData.cd}</span> · Cl: <span className="text-cyan-400 font-bold">{aeroCoPData.cl}</span>
                    </span>
                  </div>

                  <div className="flex items-center bg-surface border border-surface-border rounded p-0.5 text-[8.5px]">
                    <button
                      onClick={() => setAeroView('side_elevation')}
                      className={`px-2.5 py-1 rounded transition-all flex items-center gap-1 ${
                        aeroView === 'side_elevation'
                          ? 'bg-titanium text-background font-bold shadow'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      <Crosshair size={10} />
                      Side Elevation Vectors
                    </button>
                    <button
                      onClick={() => setAeroView('airspeed_sweep')}
                      className={`px-2.5 py-1 rounded transition-all flex items-center gap-1 ${
                        aeroView === 'airspeed_sweep'
                          ? 'bg-titanium text-background font-bold shadow'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      <TrendingUp size={10} />
                      Airspeed Dyno Sweep
                    </button>
                  </div>
                </div>
              </div>

              {/* View 1: 2D Side-Elevation Vehicle Aerodynamic CoP & Downforce Vector Schematic */}
              {aeroView === 'side_elevation' && (
                <div className="bg-surface p-4 rounded border border-surface-border">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Crosshair size={12} className="text-emerald-400" />
                      SIDE-ELEVATION AERODYNAMIC COP MIGRATION & DOWNFORCE VECTORS
                    </span>
                    <div className="flex items-center gap-3 text-[8px] text-ivory-dim flex-wrap">
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
                        Front DF ({aeroCoPData.copFrontPct}%)
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                        Rear DF ({aeroCoPData.copRearPct}%)
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                        Resultant CoP (x = {aeroCoPData.xCopM}m)
                      </span>
                    </div>
                  </div>

                  <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                    <svg viewBox="0 0 700 260" className="w-full max-w-[700px] h-auto select-none font-mono">
                      <defs>
                        <marker id="arrow-cyan" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                          <path d="M 0 0 L 10 5 L 0 10 z" fill="#38bdf8" />
                        </marker>
                        <marker id="arrow-amber" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                          <path d="M 0 0 L 10 5 L 0 10 z" fill="#fbbf24" />
                        </marker>
                        <marker id="arrow-emerald" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                          <path d="M 0 0 L 10 5 L 0 10 z" fill="#34d399" />
                        </marker>
                        <marker id="arrow-rose" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                          <path d="M 0 0 L 10 5 L 0 10 z" fill="#f43f5e" />
                        </marker>
                        <linearGradient id="groundFlow" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.1" />
                          <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.45" />
                          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.1" />
                        </linearGradient>
                      </defs>

                      {/* Road Surface Line */}
                      <line x1="40" y1="210" x2="660" y2="210" stroke="#475569" strokeWidth="2" strokeDasharray="6 4" />
                      <text x="50" y="228" fill="#64748b" fontSize="8" letterSpacing="1">ROAD SURFACE DATUM (Z = 0 mm)</text>

                      {/* Pitch transform group for vehicle body */}
                      <g transform={`rotate(${aeroCoPData.pitchAngleDeg * 0.8}, 350, 160)`}>
                        {/* Underbody Venturi Airflow Streamlines */}
                        <path
                          d="M 120 200 Q 230 205 350 203 T 540 188"
                          fill="none"
                          stroke="url(#groundFlow)"
                          strokeWidth="12"
                          strokeLinecap="round"
                        />
                        <path
                          d="M 120 202 Q 230 206 350 204 T 540 190"
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="1.5"
                          strokeDasharray="4 4"
                        />

                        {/* Front Splitter with Ground Effect Highlight */}
                        <rect x="90" y="196" width="60" height="6" rx="2" fill="#38bdf8" opacity="0.85" />
                        
                        {/* Stylized Silhouette of GT3 RS Profile */}
                        <path
                          d="M 100 196 C 130 194 150 170 190 162 C 240 152 280 115 350 115 C 430 115 480 145 530 165 C 560 178 570 195 570 200 L 520 202 C 510 175 460 175 450 202 L 230 202 C 220 175 170 175 160 202 Z"
                          fill="#151b23"
                          stroke="#94a3b8"
                          strokeWidth="2"
                        />
                        {/* Wheels & Tires */}
                        <circle cx="190" cy="190" r="24" fill="#0f172a" stroke="#475569" strokeWidth="4" />
                        <circle cx="190" cy="190" r="14" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
                        <circle cx="485" cy="188" r="26" fill="#0f172a" stroke="#475569" strokeWidth="4" />
                        <circle cx="485" cy="188" r="15" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />

                        {/* Swan-Neck Active Rear Wing */}
                        <path d="M 505 165 Q 520 130 515 95" fill="none" stroke="#64748b" strokeWidth="3" />
                        {/* Main Wing Element & Rotating Flap */}
                        <g transform={`rotate(${-aeroCoPData.wingAngleDeg}, 525, 95)`}>
                          <rect x="495" y="90" width="48" height="6" rx="2" fill="#fbbf24" stroke="#f59e0b" strokeWidth="1" />
                          <path d="M 543 90 L 555 86 L 555 94 Z" fill="#f59e0b" />
                        </g>
                      </g>

                      {/* Splitter Ground Clearance Callout */}
                      <line x1="120" y1="202" x2="120" y2="210" stroke="#38bdf8" strokeWidth="1.5" />
                      <text x="65" y="180" fill="#38bdf8" fontSize="8" fontWeight="bold">
                        H_splitter: {aeroCoPData.dynamicSplitterHeightMM} mm ({aeroCoPData.groundEffectSuctionFactor}x Suction)
                      </text>
                      <path d="M 115 182 L 120 198" fill="none" stroke="#38bdf8" strokeWidth="1" />

                      {/* Wing Angle Display */}
                      <text x="535" y="70" fill="#fbbf24" fontSize="8.5" fontWeight="bold">
                        WING FLAP: {aeroCoPData.wingAngleDeg}°
                      </text>
                      <line x1="530" y1="75" x2="525" y2="92" stroke="#fbbf24" strokeWidth="1" strokeDasharray="2 2" />

                      {/* Front Axle Downforce Vector */}
                      {(() => {
                        const fLen = Math.min(85, Math.max(25, (aeroCoPData.frontDownforceN / 4500) * 80));
                        return (
                          <g>
                            <line
                              x1="190"
                              y1={140 - fLen}
                              x2="190"
                              y2="140"
                              stroke="#38bdf8"
                              strokeWidth="3"
                              markerEnd="url(#arrow-cyan)"
                            />
                            <text x="135" y={135 - fLen} fill="#38bdf8" fontSize="8" fontWeight="bold">
                              Fz,f: {Math.round(aeroCoPData.frontDownforceN)} N ({aeroCoPData.frontDownforceKG} kg · {aeroCoPData.copFrontPct}%)
                            </text>
                            {/* Front Heave Indicator */}
                            <text x="195" y="160" fill="#67e8f9" fontSize="7">
                              -Δz: {aeroCoPData.frontAeroHeaveMm} mm
                            </text>
                          </g>
                        );
                      })()}

                      {/* Rear Axle Downforce Vector */}
                      {(() => {
                        const rLen = Math.min(100, Math.max(30, (aeroCoPData.rearDownforceN / 6500) * 85));
                        return (
                          <g>
                            <line
                              x1="485"
                              y1={135 - rLen}
                              x2="485"
                              y2="135"
                              stroke="#fbbf24"
                              strokeWidth="3"
                              markerEnd="url(#arrow-amber)"
                            />
                            <text x="495" y={130 - rLen} fill="#fbbf24" fontSize="8" fontWeight="bold">
                              Fz,r: {Math.round(aeroCoPData.rearDownforceN)} N ({aeroCoPData.rearDownforceKG} kg · {aeroCoPData.copRearPct}%)
                            </text>
                            {/* Rear Heave Indicator */}
                            <text x="490" y="160" fill="#fde047" fontSize="7">
                              -Δz: {aeroCoPData.rearAeroHeaveMm} mm
                            </text>
                          </g>
                        );
                      })()}

                      {/* Center of Gravity (CG) Position */}
                      {(() => {
                        const cgX = 190 + (485 - 190) * 0.605;
                        const copX = 190 + (485 - 190) * (1 - aeroCoPData.copFrontPct / 100);
                        const totLen = Math.min(115, Math.max(35, (aeroCoPData.totalDownforceN / 9000) * 95));

                        return (
                          <g>
                            {/* CG Marker */}
                            <line x1={cgX} y1="130" x2={cgX} y2="210" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
                            <circle cx={cgX} cy="155" r="5" fill="#f59e0b" stroke="#000" strokeWidth="1.5" />
                            <circle cx={cgX} cy="155" r="8" fill="none" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 2" />
                            <text x={cgX - 18} y="145" fill="#f59e0b" fontSize="8" fontWeight="bold">CG (39.5% F)</text>

                            {/* CoP Marker & Resultant Vector */}
                            <line x1={copX} y1="110" x2={copX} y2="210" stroke="#34d399" strokeWidth="1.5" strokeDasharray="4 2" />
                            <circle cx={copX} cy="160" r="5" fill="#34d399" stroke="#000" strokeWidth="1.5" />
                            <line
                              x1={copX}
                              y1={110 - totLen}
                              x2={copX}
                              y2="110"
                              stroke="#34d399"
                              strokeWidth="3.5"
                              markerEnd="url(#arrow-emerald)"
                            />
                            <text x={copX - 45} y={105 - totLen} fill="#34d399" fontSize="9" fontWeight="bold">
                              CoP: {Math.round(aeroCoPData.totalDownforceN)} N ({aeroCoPData.totalDownforceKG} kg)
                            </text>

                            {/* Static Margin Bracket */}
                            <line x1={cgX} y1="75" x2={copX} y2="75" stroke="#a7f3d0" strokeWidth="1.5" />
                            <line x1={cgX} y1="70" x2={cgX} y2="80" stroke="#a7f3d0" strokeWidth="1.5" />
                            <line x1={copX} y1="70" x2={copX} y2="80" stroke="#a7f3d0" strokeWidth="1.5" />
                            <text x={(cgX + copX) / 2 - 36} y="68" fill="#a7f3d0" fontSize="8" fontWeight="bold">
                              SM: +{aeroCoPData.staticMarginPct}% ({aeroCoPData.stabilityRegime.replace(/_/g, ' ')})
                            </text>
                          </g>
                        );
                      })()}

                      {/* Total Aerodynamic Drag Arrow */}
                      {(() => {
                        const dragLen = Math.min(65, Math.max(15, (aeroCoPData.totalDragN / 6000) * 60));
                        return (
                          <g>
                            <line
                              x1="550"
                              y1="115"
                              x2={550 + dragLen}
                              y2="115"
                              stroke="#f43f5e"
                              strokeWidth="2.5"
                              markerEnd="url(#arrow-rose)"
                            />
                            <text x="550" y="110" fill="#f43f5e" fontSize="7.5" fontWeight="bold">
                              Drag: {aeroCoPData.totalDragN} N (Cd {aeroCoPData.cd})
                            </text>
                          </g>
                        );
                      })()}

                      {/* Wheelbase Dimension Bar */}
                      <line x1="190" y1="240" x2="485" y2="240" stroke="#64748b" strokeWidth="1.5" />
                      <line x1="190" y1="235" x2="190" y2="245" stroke="#64748b" strokeWidth="1.5" />
                      <line x1="485" y1="235" x2="485" y2="245" stroke="#64748b" strokeWidth="1.5" />
                      <text x="337" y="250" fill="#94a3b8" fontSize="8" textAnchor="middle">
                        WHEELBASE L = 2457 mm (x_cop = {aeroCoPData.xCopM} m, x_cg = {aeroCoPData.xCgM} m, Δx = +{aeroCoPData.copCgOffsetM} m)
                      </text>
                    </svg>
                  </div>
                </div>
              )}

              {/* View 2: Airspeed vs Downforce/Drag Dyno Sweep Cartesian Chart */}
              {aeroView === 'airspeed_sweep' && (
                <div className="bg-surface p-4 rounded border border-surface-border space-y-3">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <TrendingUp size={12} className="text-cyan-400" />
                      AIRSPEED VS DOWNFORCE & DRAG DYNO SWEEP (60 TO 300 KM/H)
                    </span>
                    <div className="flex items-center gap-3 text-[8px] text-ivory-dim flex-wrap">
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-1.5 bg-cyan-400 inline-block" />
                        Total DF (kg)
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-1.5 bg-emerald-400 inline-block" />
                        Front DF (kg)
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-1.5 bg-amber-400 inline-block" />
                        Rear DF (kg)
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-1.5 bg-rose-400 inline-block" />
                        Drag Fx (N)
                      </span>
                    </div>
                  </div>

                  <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                    <svg viewBox="0 0 700 260" className="w-full max-w-[700px] h-auto select-none font-mono">
                      {/* Grid Lines */}
                      {/* X grid: 60, 100, 150, 200, 250, 300 */}
                      {[60, 100, 150, 200, 250, 300].map((v) => {
                        const x = 70 + ((v - 60) / 240) * 580;
                        return (
                          <g key={v}>
                            <line x1={x} y1="30" x2={x} y2="210" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
                            <text x={x} y="225" fill="#64748b" fontSize="8" textAnchor="middle">{v} km/h</text>
                          </g>
                        );
                      })}

                      {/* Left Y grid: 0, 200, 400, 600, 800, 1000 kg */}
                      {[0, 250, 500, 750, 1000].map((kg) => {
                        const y = 210 - (kg / 1000) * 180;
                        return (
                          <g key={kg}>
                            <line x1="70" y1={y} x2="650" y2={y} stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
                            <text x="65" y={y + 3} fill="#94a3b8" fontSize="8" textAnchor="end">{kg} kg</text>
                          </g>
                        );
                      })}

                      {/* Right Y grid label: Drag N */}
                      <text x="655" y="35" fill="#f43f5e" fontSize="7.5" textAnchor="start">Drag: 8000N</text>
                      <text x="655" y="120" fill="#f43f5e" fontSize="7.5" textAnchor="start">4000N</text>
                      <text x="655" y="210" fill="#f43f5e" fontSize="7.5" textAnchor="start">0N</text>

                      {/* Swept Curves */}
                      {(() => {
                        // Total Downforce Path (cyan)
                        const totalPath = aeroSweepData.map((pt, idx) => {
                          const x = 70 + ((pt.speedKMH - 60) / 240) * 580;
                          const y = 210 - (Math.min(1000, pt.totalDownforceKg) / 1000) * 180;
                          return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                        }).join(' ');

                        // Front Downforce Path (emerald)
                        const frontPath = aeroSweepData.map((pt, idx) => {
                          const x = 70 + ((pt.speedKMH - 60) / 240) * 580;
                          const y = 210 - (Math.min(1000, pt.frontDownforceKg) / 1000) * 180;
                          return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                        }).join(' ');

                        // Rear Downforce Path (amber)
                        const rearPath = aeroSweepData.map((pt, idx) => {
                          const x = 70 + ((pt.speedKMH - 60) / 240) * 580;
                          const y = 210 - (Math.min(1000, pt.rearDownforceKg) / 1000) * 180;
                          return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                        }).join(' ');

                        // Total Drag Path (rose dashed, 0-8000 N)
                        const dragPath = aeroSweepData.map((pt, idx) => {
                          const x = 70 + ((pt.speedKMH - 60) / 240) * 580;
                          const y = 210 - (Math.min(8000, pt.totalDragN) / 8000) * 180;
                          return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                        }).join(' ');

                        return (
                          <g>
                            <path d={dragPath} fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 3" opacity="0.8" />
                            <path d={rearPath} fill="none" stroke="#fbbf24" strokeWidth="2" />
                            <path d={frontPath} fill="none" stroke="#34d399" strokeWidth="2" />
                            <path d={totalPath} fill="none" stroke="#38bdf8" strokeWidth="3" />
                          </g>
                        );
                      })()}

                      {/* Official Porsche AG Benchmark Targets (200 km/h: 409 kg, 285 km/h: 860 kg) */}
                      {(() => {
                        const x200 = 70 + ((200 - 60) / 240) * 580;
                        const y200 = 210 - (409 / 1000) * 180;
                        const x285 = 70 + ((285 - 60) / 240) * 580;
                        const y285 = 210 - (860 / 1000) * 180;

                        return (
                          <g>
                            {/* 200 km/h Marker */}
                            <circle cx={x200} cy={y200} r="4" fill="#38bdf8" stroke="#fff" strokeWidth="1.5" />
                            <rect x={x200 - 45} y={y200 - 18} width="90" height="13" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
                            <text x={x200} y={y200 - 9} fill="#38bdf8" fontSize="7" fontWeight="bold" textAnchor="middle">
                              OEM: 409 kg @ 200k
                            </text>

                            {/* 285 km/h Marker */}
                            <circle cx={x285} cy={y285} r="4" fill="#38bdf8" stroke="#fff" strokeWidth="1.5" />
                            <rect x={x285 - 45} y={y285 - 18} width="90" height="13" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="0.8" />
                            <text x={x285} y={y285 - 9} fill="#38bdf8" fontSize="7" fontWeight="bold" textAnchor="middle">
                              OEM: 860 kg @ 285k
                            </text>
                          </g>
                        );
                      })()}

                      {/* Current Operating Point Cursor */}
                      {(() => {
                        const clampedSpd = Math.max(60, Math.min(300, aeroCoPData.speedKMH));
                        const curX = 70 + ((clampedSpd - 60) / 240) * 580;
                        const curY = 210 - (Math.min(1000, aeroCoPData.totalDownforceKG) / 1000) * 180;

                        return (
                          <g>
                            <line x1={curX} y1="30" x2={curX} y2="210" stroke="#a7f3d0" strokeWidth="1.5" strokeDasharray="3 2" />
                            <circle cx={curX} cy={curY} r="6" fill="#34d399" stroke="#fff" strokeWidth="2" />
                            <rect x={curX - 55} y="32" width="110" height="18" rx="2" fill="#151b23" stroke="#34d399" strokeWidth="1" />
                            <text x={curX} y="44" fill="#34d399" fontSize="8" fontWeight="bold" textAnchor="middle">
                              {aeroCoPData.totalDownforceKG} kg ({Math.round(aeroCoPData.totalDownforceN)} N)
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
                {/* Total Downforce & CoP Longitudinal Position */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Aerodynamic Force & Retardation</span>
                    <span className="text-emerald-400 font-bold font-mono">
                      {Math.round(aeroCoPData.totalDownforceN)} N ({aeroCoPData.totalDownforceKG} kg)
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Front Axle Aero Load:</span>
                      <span className="font-mono text-cyan-400 font-bold">
                        {Math.round(aeroCoPData.frontDownforceN)} N ({aeroCoPData.frontDownforceKG} kg · {aeroCoPData.copFrontPct}%)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Rear Axle Aero Load:</span>
                      <span className="font-mono text-amber-400 font-bold">
                        {Math.round(aeroCoPData.rearDownforceN)} N ({aeroCoPData.rearDownforceKG} kg · {aeroCoPData.copRearPct}%)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Total Aerodynamic Drag (Fx):</span>
                      <span className="font-mono text-rose-400 font-bold">{aeroCoPData.totalDragN} N (Cd: {aeroCoPData.cd})</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Aero Braking Retardation:</span>
                      <span className="font-mono text-emerald-400 font-bold">{aeroCoPData.airbrakeRetardationG}G decel</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Aerodynamic downforce scales quadratically with airspeed v². Center of pressure coordinates govern front/rear axle grip balance at high speed.
                    </p>
                  </div>
                </div>

                {/* Pitch Sensitivity & Splitter Ground Effect */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Splitter Ground Effect & Heave</span>
                    <span className="text-cyan-400 font-bold font-mono">{aeroCoPData.dynamicSplitterHeightMM} mm</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Lift Coefficient (Cl):</span>
                      <span className="font-mono text-ivory font-bold">{aeroCoPData.cl} (L/D: {aeroCoPData.liftToDrag})</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Venturi Suction Factor:</span>
                      <span className="font-mono text-emerald-400 font-bold">{aeroCoPData.groundEffectSuctionFactor}x amplification</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Front Suspension Aero Heave:</span>
                      <span className="font-mono text-cyan-400 font-bold">-Δz: {aeroCoPData.frontAeroHeaveMm} mm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Rear Suspension Aero Heave:</span>
                      <span className="font-mono text-amber-400 font-bold">-Δz: {aeroCoPData.rearAeroHeaveMm} mm</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Under hard braking, nose dive compresses front ground clearance, triggering intense ground-effect Venturi suction that shifts CoP forward to eliminate entry understeer.
                    </p>
                  </div>
                </div>

                {/* Aerodynamic Static Margin & Yaw Stability */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Aerodynamic Static Margin</span>
                    <span className="text-emerald-400 font-bold font-mono">+{aeroCoPData.staticMarginPct}% (Stable)</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">CG Coordinate (x_cg):</span>
                      <span className="font-mono text-ivory font-bold">{aeroCoPData.xCgM} m from front axle</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">CoP Coordinate (x_cop):</span>
                      <span className="font-mono text-ivory font-bold">{aeroCoPData.xCopM} m from front axle</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Aero/Inertial Lever Arm:</span>
                      <span className="font-mono text-emerald-400 font-bold">+{aeroCoPData.copCgOffsetM} m offset</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Aero Stability Classification:</span>
                      <span className="font-mono text-cyan-400 font-bold">{aeroCoPData.stabilityRegime.replace(/_/g, ' ')}</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Positive static margin (CoP positioned behind CG) creates an aerodynamic restoring moment during crosswind gusts or yaw disturbances, preventing high-speed aerodynamic spin.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {mode === 'kamm_circle' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      DYNAMIC TIRE KAMM'S FRICTION CIRCLE & COMBINED TRACTION STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Coupled Longitudinal Slip Ratio (κ) vs Lateral Slip Angle (α), Contact Patch Shear & Friction Saturation Limit (ADS-2026 Ch. 55)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[8.5px] flex-wrap">
                    <span className={`px-2 py-0.5 rounded font-bold font-mono border uppercase ${
                      kammData.isSaturated
                        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse'
                        : kammData.gripUtilizationPct > 80
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                        : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                    }`}>
                      {kammData.regimeEnum.replace(/_/g, ' ')}
                    </span>
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-surface-elevated border border-surface-border text-cyan-400 uppercase">
                      {kammData.quadrant.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                {/* Motorsport Cornering Presets Bar */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[8px] text-ivory-dim uppercase tracking-wider font-bold mr-1">Traction Presets:</span>
                  {KAMM_MOTORSPORT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setKammSelectedPreset(p.id);
                        setKammLiveTelemetryMode(false);
                        setKammSlipAngle(p.slipAngleDeg);
                        setKammSlipRatio(p.slipRatioPct);
                        setKammNormalLoad(p.normalLoadFzN);
                        setKammTireTempC(p.tireTemperatureC);
                      }}
                      className={`px-2 py-0.5 rounded text-[8px] border transition-all ${
                        !kammLiveTelemetryMode && kammSelectedPreset === p.id
                          ? 'bg-titanium/20 text-titanium border-titanium font-bold shadow'
                          : 'bg-surface-elevated/60 text-ivory-dim border-surface-border hover:text-ivory'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setKammLiveTelemetryMode(!kammLiveTelemetryMode);
                      setKammSelectedPreset('live');
                    }}
                    className={`px-2 py-0.5 rounded text-[8px] border font-bold transition-all ${
                      kammLiveTelemetryMode
                        ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 shadow'
                        : 'bg-surface-elevated/60 text-ivory-dim border-surface-border hover:text-cyan-400'
                    }`}
                  >
                    {kammLiveTelemetryMode ? '● Live Telemetry Synced' : 'Sync Live Telemetry'}
                  </button>
                </div>

                {/* Tire Sliders & Driving Parameters Grid */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[8.5px]">
                  {/* Lateral Slip Angle (alpha) */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1">
                        <Sliders size={11} className="text-cyan-400" />
                        Slip Angle (α)
                      </span>
                      <span className="text-cyan-400 font-bold font-mono">{kammData.slipAngleDeg}°</span>
                    </div>

                    <input
                      type="range"
                      min="0.0"
                      max="12.0"
                      step="0.1"
                      value={kammData.slipAngleDeg}
                      onChange={(e) => {
                        setKammLiveTelemetryMode(false);
                        setKammSelectedPreset('custom');
                        setKammSlipAngle(parseFloat(e.target.value));
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammSlipAngle(0); }} className="hover:text-ivory">0°</button>
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammSlipAngle(3.5); }} className="hover:text-ivory">Entry (3.5°)</button>
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammSlipAngle(6.5); }} className="text-titanium font-bold underline">Peak (6.5°)</button>
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammSlipAngle(10.5); }} className="text-rose-400">Slide (10.5°)</button>
                    </div>
                  </div>

                  {/* Longitudinal Slip Ratio (kappa) */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1">
                        <Gauge size={11} className="text-amber-400" />
                        Slip Ratio (κ)
                      </span>
                      <span className={`font-bold font-mono ${kammData.slipRatioPct < 0 ? 'text-amber-400' : kammData.slipRatioPct > 0 ? 'text-emerald-400' : 'text-ivory'}`}>
                        {kammData.slipRatioPct > 0 ? `+${kammData.slipRatioPct}` : kammData.slipRatioPct}% {kammData.slipRatioPct < 0 ? '(Brake)' : kammData.slipRatioPct > 0 ? '(Drive)' : ''}
                      </span>
                    </div>

                    <input
                      type="range"
                      min="-25.0"
                      max="25.0"
                      step="0.5"
                      value={kammData.slipRatioPct}
                      onChange={(e) => {
                        setKammLiveTelemetryMode(false);
                        setKammSelectedPreset('custom');
                        setKammSlipRatio(parseFloat(e.target.value));
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammSlipRatio(-14); }} className="text-amber-400">Brk (-14%)</button>
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammSlipRatio(-6.5); }} className="hover:text-ivory">Trail (-6.5%)</button>
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammSlipRatio(0); }} className="hover:text-ivory">0%</button>
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammSlipRatio(8.5); }} className="text-emerald-400 font-bold">WOT (+8.5%)</button>
                    </div>
                  </div>

                  {/* Normal Load (Fz) */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1">
                        <Activity size={11} className="text-emerald-400" />
                        Normal Load (Fz)
                      </span>
                      <span className="text-ivory font-bold font-mono">{kammData.normalLoadFzN} N ({Math.round(kammData.normalLoadFzN / 9.81)} kg)</span>
                    </div>

                    <input
                      type="range"
                      min="1500"
                      max="9200"
                      step="100"
                      value={kammData.normalLoadFzN}
                      onChange={(e) => {
                        setKammLiveTelemetryMode(false);
                        setKammSelectedPreset('custom');
                        setKammNormalLoad(parseInt(e.target.value));
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammNormalLoad(2500); }} className="hover:text-ivory">Unloaded (2.5k)</button>
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammNormalLoad(4500); }} className="hover:text-ivory">Static (4.5k)</button>
                      <button onClick={() => { setKammLiveTelemetryMode(false); setKammSelectedPreset('custom'); setKammNormalLoad(8200); }} className="text-titanium font-bold underline">Aero+Roll (8.2k)</button>
                    </div>
                  </div>

                  {/* Tire Tread Temperature & Compound Selector */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold flex items-center gap-1">
                        <Disc size={11} className="text-amber-400" />
                        Tread Temp & Compound
                      </span>
                      <span className={`font-mono font-bold ${
                        kammTireTempC >= 75 && kammTireTempC <= 105
                          ? 'text-emerald-400'
                          : kammTireTempC < 75
                          ? 'text-cyan-400'
                          : 'text-rose-400'
                      }`}>
                        {kammTireTempC}°C (μ: {kammData.tireMu.toFixed(2)})
                      </span>
                    </div>

                    <input
                      type="range"
                      min="25"
                      max="140"
                      step="1"
                      value={kammTireTempC}
                      onChange={(e) => {
                        setKammLiveTelemetryMode(false);
                        setKammSelectedPreset('custom');
                        setKammTireTempC(parseInt(e.target.value));
                      }}
                      className="w-full accent-titanium cursor-pointer h-1.5 bg-surface-border rounded-lg"
                    />

                    <div className="grid grid-cols-4 gap-1 text-[7px]">
                      {[
                        { label: 'Street', mu: 1.15 },
                        { label: 'Cup 2 R', mu: 1.45 },
                        { label: 'Slick', mu: 1.80 },
                        { label: 'Wet', mu: 0.95 },
                      ].map((c) => (
                        <button
                          key={c.label}
                          onClick={() => {
                            setKammLiveTelemetryMode(false);
                            setKammSelectedPreset('custom');
                            setKammTireMu(c.mu);
                          }}
                          className={`p-1 rounded border text-center uppercase tracking-wider transition-all ${
                            kammTireMu === c.mu ? 'bg-surface border-titanium text-titanium font-bold' : 'border-surface-border hover:text-ivory'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* View Switcher Bar */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-surface-border/40 flex-wrap">
                  <div className="flex items-center gap-2 text-[8px] text-ivory-dim font-mono flex-wrap">
                    <span>Adhesion Envelope: <span className="text-cyan-400 font-bold">{kammData.fLimitTheoreticalN} N</span></span>
                    <span>· Fx,max: <span className="text-emerald-400 font-bold">{kammData.fXMax} N</span></span>
                    <span>· Fy,max: <span className="text-amber-400 font-bold">{kammData.fYMax} N</span></span>
                    <span>· Self-Aligning Mz: <span className="text-cyan-400 font-bold">{kammData.selfAligningTorqueNm} Nm</span></span>
                  </div>

                  <div className="flex items-center bg-surface border border-surface-border rounded p-0.5 text-[8.5px]">
                    <button
                      onClick={() => setKammView('friction_ellipse')}
                      className={`px-2.5 py-1 rounded transition-all flex items-center gap-1 ${
                        kammView === 'friction_ellipse'
                          ? 'bg-titanium text-background font-bold shadow'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      <Crosshair size={10} />
                      Polar Friction Ellipse
                    </button>
                    <button
                      onClick={() => setKammView('contact_patch')}
                      className={`px-2.5 py-1 rounded transition-all flex items-center gap-1 ${
                        kammView === 'contact_patch'
                          ? 'bg-titanium text-background font-bold shadow'
                          : 'text-ivory-dim hover:text-ivory'
                      }`}
                    >
                      <Disc size={10} />
                      Contact Patch Shear CAD
                    </button>
                  </div>
                </div>
              </div>

              {/* View 1: 2D Cartesian Kamm's Polar Friction Circle & Ellipse Schematic */}
              {kammView === 'friction_ellipse' && (
                <div className="bg-surface p-4 rounded border border-surface-border">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Crosshair size={12} className="text-cyan-400" />
                      2D CARTESIAN KAMM'S FRICTION CIRCLE (FX VS FY COMBINED COUPLING)
                    </span>
                    <div className="flex items-center gap-3 text-[8px] text-ivory-dim flex-wrap">
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
                        Fx Longitudinal ({kammData.longitudinalForcePct}%)
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                        Fy Lateral ({kammData.lateralForcePct}%)
                      </span>
                      <span className={`flex items-center gap-1 font-bold ${kammData.isSaturated ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}>
                        <span className={`w-2.5 h-2.5 rounded-full inline-block ${kammData.isSaturated ? 'bg-rose-500' : 'bg-emerald-400'}`} />
                        Grip Utilization ({kammData.gripUtilizationPct}%)
                      </span>
                    </div>
                  </div>

                  <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                    <svg viewBox="0 0 540 480" className="w-full max-w-[540px] h-auto select-none font-mono">
                      <defs>
                        <marker id="arrow-vector" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                          <path d="M 0 0 L 10 5 L 0 10 z" fill={kammData.isSaturated ? '#f43f5e' : (kammData.gripUtilizationPct > 80 ? '#fbbf24' : '#34d399')} />
                        </marker>
                      </defs>

                      {/* Concentric Reference Circles */}
                      {/* Origin is at (270, 240) */}
                      <circle cx="270" cy="240" r="45" fill="none" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
                      <text x="274" y="200" fill="#475569" fontSize="7">25%</text>

                      <circle cx="270" cy="240" r="90" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
                      <text x="274" y="155" fill="#475569" fontSize="7">50%</text>

                      <circle cx="270" cy="240" r="135" fill="none" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" />
                      <text x="274" y="110" fill="#64748b" fontSize="7">75%</text>

                      {/* 100% Ideal Circle Reference */}
                      <circle cx="270" cy="240" r="180" fill="none" stroke="#64748b" strokeWidth="1.5" strokeDasharray="5 5" opacity="0.6" />
                      <text x="274" y="66" fill="#94a3b8" fontSize="7.5" fontWeight="bold">100% THEORETICAL ADHESION CIRCLE (F_lim)</text>

                      {/* Actual Dynamic Friction Ellipse (Longitudinal FxMax vs Lateral FyMax) */}
                      {(() => {
                        const scale = 180 / (kammData.normalLoadFzN * kammData.tireMu);
                        const rx = Math.min(225, kammData.fYMax * scale);
                        const ry = Math.min(225, kammData.fXMax * scale);

                        return (
                          <ellipse
                            cx="270"
                            cy="240"
                            rx={rx}
                            ry={ry}
                            fill={kammData.isSaturated ? 'rgba(244, 63, 94, 0.08)' : 'rgba(56, 189, 248, 0.04)'}
                            stroke={kammData.isSaturated ? '#f43f5e' : '#38bdf8'}
                            strokeWidth="2"
                          />
                        );
                      })()}

                      {/* Cartesian Coordinate Axes */}
                      {/* X-axis (Fy Cornering) */}
                      <line x1="30" y1="240" x2="510" y2="240" stroke="#64748b" strokeWidth="1.5" />
                      <polygon points="510,237 517,240 510,243" fill="#64748b" />
                      <polygon points="30,237 23,240 30,243" fill="#64748b" />
                      <text x="465" y="232" fill="#94a3b8" fontSize="8" fontWeight="bold">+Fy (Right Turn)</text>
                      <text x="28" y="232" fill="#94a3b8" fontSize="8" fontWeight="bold">-Fy (Left Turn)</text>

                      {/* Y-axis (Fx Traction/Braking) */}
                      <line x1="270" y1="450" x2="270" y2="30" stroke="#64748b" strokeWidth="1.5" />
                      <polygon points="267,30 270,23 273,30" fill="#64748b" />
                      <polygon points="267,450 270,457 273,450" fill="#64748b" />
                      <text x="278" y="38" fill="#34d399" fontSize="8" fontWeight="bold">+Fx (Acceleration)</text>
                      <text x="278" y="445" fill="#fbbf24" fontSize="8" fontWeight="bold">-Fx (Braking)</text>

                      {/* Operating Traction Point Calculation */}
                      {(() => {
                        const scale = 180 / (kammData.normalLoadFzN * kammData.tireMu);
                        const ptX = 270 + kammData.actualFyN * scale;
                        const ptY = 240 - kammData.actualFxN * scale; // Inverted SVG Y: +Fx goes UP (-y)

                        const vecColor = kammData.isSaturated ? '#f43f5e' : (kammData.gripUtilizationPct > 80 ? '#fbbf24' : '#34d399');

                        return (
                          <g>
                            {/* Dotted projection to axes */}
                            <line x1={ptX} y1="240" x2={ptX} y2={ptY} stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
                            <line x1="270" y1={ptY} x2={ptX} y2={ptY} stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />

                            {/* Operating Force Vector Arrow */}
                            <line
                              x1="270"
                              y1="240"
                              x2={ptX}
                              y2={ptY}
                              stroke={vecColor}
                              strokeWidth="3.5"
                              markerEnd="url(#arrow-vector)"
                            />

                            {/* Target Operating Point Glow */}
                            <circle cx={ptX} cy={ptY} r="6" fill={vecColor} stroke="#ffffff" strokeWidth="1.5" />
                            {kammData.isSaturated && (
                              <circle cx={ptX} cy={ptY} r="14" fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="3 3" className="animate-spin" />
                            )}

                            {/* Vector Resultant Tag */}
                            <rect
                              x={ptX > 270 ? ptX + 12 : ptX - 118}
                              y={ptY < 240 ? ptY - 26 : ptY + 10}
                              width="112"
                              height="36"
                              rx="3"
                              fill="#0f172a"
                              stroke={vecColor}
                              strokeWidth="1.5"
                            />
                            <text
                              x={ptX > 270 ? ptX + 18 : ptX - 112}
                              y={ptY < 240 ? ptY - 13 : ptY + 23}
                              fill={vecColor}
                              fontSize="8"
                              fontWeight="bold"
                            >
                              F_res: {Math.round(kammData.resultantForceN)} N
                            </text>
                            <text
                              x={ptX > 270 ? ptX + 18 : ptX - 112}
                              y={ptY < 240 ? ptY - 1 : ptY + 35}
                              fill="#94a3b8"
                              fontSize="7"
                            >
                              Util: {kammData.gripUtilizationPct}% {kammData.isSaturated ? '(SATURATED)' : ''}
                            </text>
                          </g>
                        );
                      })()}

                      {/* Quadrant Driving Context Hints */}
                      <text x="375" y="75" fill="#475569" fontSize="7">QUADRANT I: ACCEL + RIGHT</text>
                      <text x="45" y="75" fill="#475569" fontSize="7">QUADRANT II: ACCEL + LEFT</text>
                      <text x="45" y="415" fill="#475569" fontSize="7">QUADRANT III: TRAIL-BRAKE + LEFT</text>
                      <text x="365" y="415" fill="#475569" fontSize="7">QUADRANT IV: TRAIL-BRAKE + RIGHT</text>
                    </svg>
                  </div>
                </div>
              )}

              {/* View 2: Contact Patch Pressure Footprint & Tread Shear CAD Schematic */}
              {kammView === 'contact_patch' && (
                <div className="bg-surface p-4 rounded border border-surface-border space-y-3">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Disc size={12} className="text-amber-400" />
                      CONTACT PATCH FOOTPRINT, TREAD SHEAR & PNEUMATIC TRAIL (ADS-2026 CH. 55)
                    </span>
                    <div className="flex items-center gap-3 text-[8px] text-ivory-dim flex-wrap">
                      <span>Area: <strong className="text-cyan-400 font-mono">{kammData.contactPatchAreaCm2} cm²</strong></span>
                      <span>Length: <strong className="text-amber-400 font-mono">{kammData.contactPatchLengthMm} mm</strong></span>
                      <span>Width: <strong className="text-emerald-400 font-mono">{kammData.contactPatchWidthMm} mm (335/30 R21)</strong></span>
                      <span>Pneumatic Trail: <strong className="text-cyan-400 font-mono">{kammData.pneumaticTrailMm} mm</strong></span>
                    </div>
                  </div>

                  <div className="w-full bg-surface-elevated/70 border border-surface-border rounded p-2 flex items-center justify-center overflow-x-auto">
                    <svg viewBox="0 0 640 320" className="w-full max-w-[640px] h-auto select-none font-mono">
                      <defs>
                        <linearGradient id="patchHeatmap" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.2" />
                          <stop offset="35%" stopColor="#f59e0b" stopOpacity="0.5" />
                          <stop offset="65%" stopColor="#ef4444" stopOpacity="0.75" />
                          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.2" />
                        </linearGradient>
                        <marker id="arrow-shear" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                          <path d="M 0 0 L 10 5 L 0 10 z" fill="#38bdf8" />
                        </marker>
                        <marker id="arrow-align" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                          <path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b" />
                        </marker>
                      </defs>

                      {/* Direction of Wheel Travel */}
                      <line x1="80" y1="280" x2="80" y2="40" stroke="#64748b" strokeWidth="2" strokeDasharray="4 4" />
                      <polygon points="76,40 80,30 84,40" fill="#64748b" />
                      <text x="50" y="25" fill="#94a3b8" fontSize="8" fontWeight="bold">DIRECTION OF TRAVEL</text>

                      {/* Tire Centerline & Carcass Outer Contour */}
                      <rect x="200" y="40" width="240" height="240" rx="12" fill="#0f172a" stroke="#334155" strokeWidth="2" />
                      <text x="210" y="32" fill="#64748b" fontSize="7.5">TIRE CARCASS (335 mm SECTION WIDTH)</text>

                      {/* Contact Patch Actual Footprint */}
                      {(() => {
                        const patchW = Math.min(220, Math.max(140, (kammData.contactPatchWidthMm / 335) * 220));
                        const patchH = Math.min(200, Math.max(90, (kammData.contactPatchLengthMm / 160) * 160));
                        const patchX = 320 - patchW / 2;
                        const patchY = 160 - patchH / 2;

                        // Shear offset based on slip angle (transverse displacement of contact rubber)
                        const shearOffset = Math.min(30, Math.max(-30, (kammData.actualFyN / kammData.fYMax) * 26));
                        // Longitudinal shear offset based on slip ratio
                        const longShear = Math.min(25, Math.max(-25, (kammData.actualFxN / kammData.fXMax) * 22));

                        return (
                          <g>
                            {/* Contact Patch Outline & Pressure Heatmap */}
                            <ellipse
                              cx={320 + shearOffset * 0.4}
                              cy={160 - longShear * 0.4}
                              rx={patchW / 2}
                              ry={patchH / 2}
                              fill="url(#patchHeatmap)"
                              stroke={kammData.isSaturated ? '#f43f5e' : '#38bdf8'}
                              strokeWidth="2.5"
                            />

                            {/* Longitudinal Tread Grooves */}
                            {[-0.6, -0.2, 0.2, 0.6].map((offsetRatio, idx) => {
                              const grooveX = 320 + (patchW / 2) * offsetRatio + shearOffset * 0.5;
                              return (
                                <line
                                  key={idx}
                                  x1={grooveX}
                                  y1={patchY + 15}
                                  x2={grooveX}
                                  y2={patchY + patchH - 15}
                                  stroke="#0f172a"
                                  strokeWidth="3"
                                  opacity="0.8"
                                />
                              );
                            })}

                            {/* Contact Patch Geometric Center Marker */}
                            <circle cx="320" cy="160" r="4" fill="#64748b" stroke="#ffffff" strokeWidth="1" />
                            <line x1="320" y1="70" x2="320" y2="250" stroke="#64748b" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
                            <text x="325" y="150" fill="#94a3b8" fontSize="7.5">Centerline (x = 0)</text>

                            {/* Lateral Tread Shear Deformation Vectors */}
                            {[-40, 0, 40].map((yOff, idx) => {
                              const arrowY = 160 + yOff;
                              return (
                                <line
                                  key={idx}
                                  x1={320}
                                  y1={arrowY}
                                  x2={320 + shearOffset}
                                  y2={arrowY}
                                  stroke="#38bdf8"
                                  strokeWidth="2"
                                  markerEnd="url(#arrow-shear)"
                                />
                              );
                            })}

                            {/* Pneumatic Trail Offset Point (Application of Lateral Force Fy) */}
                            {(() => {
                              const trailScale = 1.8; // px per mm
                              const trailPx = kammData.pneumaticTrailMm * trailScale;
                              const forceApplicationY = 160 + trailPx; // Acts BEHIND center (positive Y in screen coordinates)

                              return (
                                <g>
                                  {/* Pneumatic Trail Bracket */}
                                  <line x1="320" y1="160" x2="320" y2={forceApplicationY} stroke="#f59e0b" strokeWidth="2.5" />
                                  <circle cx="320" cy={forceApplicationY} r="4.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />

                                  {/* Pneumatic Trail Callout */}
                                  <text x="330" y={160 + trailPx / 2 + 3} fill="#fbbf24" fontSize="8" fontWeight="bold">
                                    t_p = {kammData.pneumaticTrailMm} mm
                                  </text>

                                  {/* Lateral Force Resultant Arrow at Pneumatic Trail Location */}
                                  <line
                                    x1="320"
                                    y1={forceApplicationY}
                                    x2={320 + shearOffset * 1.5}
                                    y2={forceApplicationY}
                                    stroke="#34d399"
                                    strokeWidth="3"
                                    markerEnd="url(#arrow-align)"
                                  />
                                  <text x={320 + shearOffset * 1.5 + 8} y={forceApplicationY + 3} fill="#34d399" fontSize="8" fontWeight="bold">
                                    Fy: {Math.round(kammData.actualFyN)} N
                                  </text>

                                  {/* Self-Aligning Torque Mz Curved Indicator */}
                                  <path
                                    d={`M 300 140 A 25 25 0 0 ${kammData.actualFyN >= 0 ? 0 : 1} 340 140`}
                                    fill="none"
                                    stroke="#f59e0b"
                                    strokeWidth="2"
                                    strokeDasharray="3 2"
                                  />
                                  <text x="320" y="130" fill="#fbbf24" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                                    Mz: {kammData.selfAligningTorqueNm} Nm
                                  </text>
                                </g>
                              );
                            })()}
                          </g>
                        );
                      })()}

                      {/* Contact Patch Pressure Scale */}
                      <g transform="translate(470, 70)">
                        <text x="0" y="0" fill="#94a3b8" fontSize="8" fontWeight="bold">CONTACT PRESSURE</text>
                        <rect x="0" y="10" width="16" height="130" rx="3" fill="url(#patchHeatmap)" stroke="#475569" strokeWidth="1" />
                        <text x="24" y="20" fill="#ef4444" fontSize="7">Peak: 3.4 bar</text>
                        <text x="24" y="75" fill="#f59e0b" fontSize="7">Nom: 2.1 bar</text>
                        <text x="24" y="135" fill="#38bdf8" fontSize="7">Edge: 0.8 bar</text>
                        <text x="0" y="165" fill="#64748b" fontSize="7">Load Fz: {kammData.normalLoadFzN} N</text>
                        <text x="0" y="178" fill="#64748b" fontSize="7">Temp: {kammTireTempC}°C</text>
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* Telemetry Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Combined Traction Vector */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Combined Adhesion Vector</span>
                    <span className="text-emerald-400 font-bold font-mono">
                      F_res = {Math.round(kammData.resultantForceN)} N
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Longitudinal Force (Fx):</span>
                      <span className="font-mono text-cyan-400 font-bold">
                        {Math.round(kammData.actualFxN)} N ({kammData.longitudinalForcePct}% of Fx,max)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Lateral Cornering Force (Fy):</span>
                      <span className="font-mono text-amber-400 font-bold">
                        {Math.round(kammData.actualFyN)} N ({kammData.lateralForcePct}% of Fy,max)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Theoretical Limit (F_lim):</span>
                      <span className="font-mono text-ivory font-bold">{kammData.fLimitTheoreticalN} N (μ: {kammData.tireMu.toFixed(2)})</span>
                    </div>
                    {kammData.isSaturated && (
                      <div className="flex justify-between py-1 border-b border-surface-border/50 text-rose-400">
                        <span>Excess Grip Deficit:</span>
                        <span className="font-mono font-bold">+{kammData.excessGripDeficitN} N</span>
                      </div>
                    )}
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Total tire grip is coupled nonlinearly: any demand for longitudinal braking or acceleration subtracts available lateral grip for steering adhesion.
                    </p>
                  </div>
                </div>

                {/* Grip Utilization & Saturation Alert */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Grip Capacity Utilization</span>
                    <span className={`font-bold font-mono ${kammData.isSaturated ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}>
                      {kammData.gripUtilizationPct}% {kammData.isSaturated ? '(SATURATED)' : '(IN ENVELOPE)'}
                    </span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    {/* Utilization Progress Bar */}
                    <div className="w-full bg-surface-elevated h-2 rounded overflow-hidden border border-surface-border/80 my-1">
                      <div
                        className={`h-full transition-all duration-200 ${
                          kammData.isSaturated
                            ? 'bg-rose-500'
                            : kammData.gripUtilizationPct > 80
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{ width: `${Math.min(100, kammData.gripUtilizationPct)}%` }}
                      />
                    </div>

                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Longitudinal Capacity (Fx,max):</span>
                      <span className="font-mono text-ivory font-bold">{kammData.fXMax} N</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Lateral Capacity (Fy,max):</span>
                      <span className="font-mono text-ivory font-bold">{kammData.fYMax} N</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      {kammData.isSaturated
                        ? 'Tire compound has exceeded friction ellipse boundary! Micro-slip sliding occurs, causing front wash-out understeer or rear snap oversteer.'
                        : 'Tire operates in linear elastic deformation zone. Grip vector is maintained securely within Kamm friction envelope.'}
                    </p>
                  </div>
                </div>

                {/* Driving Dynamic Regime & Contact Patch Dynamics */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase">Contact Patch Shear & Dynamics</span>
                    <span className="text-cyan-400 font-bold font-mono">{kammData.tractionRegime}</span>
                  </div>

                  <div className="text-[8px] space-y-1">
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Pneumatic Trail (t_p):</span>
                      <span className="font-mono text-amber-400 font-bold">{kammData.pneumaticTrailMm} mm ({kammData.pneumaticTrailMm < 5 ? 'Collapsed' : 'Active'})</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Self-Aligning Torque (Mz):</span>
                      <span className="font-mono text-cyan-400 font-bold">{kammData.selfAligningTorqueNm} Nm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Contact Patch Area (A_patch):</span>
                      <span className="font-mono text-ivory font-bold">{kammData.contactPatchAreaCm2} cm² ({kammData.contactPatchWidthMm}×{kammData.contactPatchLengthMm}mm)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-surface-border/50">
                      <span className="text-ivory-dim">Thermal Efficiency Factor:</span>
                      <span className="font-mono text-emerald-400 font-bold">{kammData.thermalFrictionFactor}x (Load Factor: {kammData.loadSensitivityFactor}x)</span>
                    </div>
                    <p className="text-[7.5px] text-ivory-dim pt-0.5">
                      Professional trail-braking maximizes the resultant adhesion vector along the outer rim of the circle, smoothly trading longitudinal braking force for lateral turn-in bite as the car approaches apex.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 13. MODE: BRAKE HYDRAULIC LINE PRESSURE & MULTI-PISTON CLAMPING STUDIO (ADS-2026 CH 40/42) */}
          {mode === 'brake_hydraulics' && (
            <div className="space-y-4">
              {/* Studio Header & Real-time Metrics Banner */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      HYDRAULIC LINE PRESSURE & MULTI-PISTON CALIPER CLAMPING STUDIO (ADS-2026 CH 40/42)
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Master Cylinder Hydraulic Boost, Staggered Opposed Monobloc Pistons, Clamping Force (kN), Braking Torque (Nm) & Fluid Boiling Margin
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[8.5px] flex-wrap">
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-surface-elevated border border-surface-border text-titanium">
                      Line: {brakeHydraulicsData.masterLinePressureBar} bar ({brakeHydraulicsData.masterLinePressurePsi} PSI)
                    </span>
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-surface-elevated border border-surface-border text-emerald-400">
                      Front Clamp: {brakeHydraulicsData.frontClampingForceKN} kN
                    </span>
                    <span className="px-2 py-0.5 rounded font-mono font-bold bg-surface-elevated border border-surface-border text-cyan-400">
                      Torque: {brakeHydraulicsData.totalBrakingTorqueNm} Nm
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-bold border ${
                        brakeHydraulicsData.fluidStatus === 'Optimal Safety Margin'
                          ? 'bg-emerald-950/40 text-emerald-400 border-emerald-500/40'
                          : brakeHydraulicsData.fluidStatus === 'Thermal Stress'
                          ? 'bg-amber-950/40 text-amber-400 border-amber-500/40'
                          : 'bg-rose-950/40 text-rose-400 border-rose-500/40 animate-pulse'
                      }`}
                    >
                      Fluid: {brakeHydraulicsData.fluidBoilingMarginC}°C Margin ({brakeHydraulicsData.fluidStatus})
                    </span>
                  </div>
                </div>

                {/* Interactive Controls & Presets Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 text-[8.5px]">
                  {/* 1. Driver Pedal Effort */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Driver Pedal Effort</span>
                      <span className="text-ivory font-bold font-mono">{brakeHydraulicsData.pedalForceN} N</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="750"
                      step="10"
                      value={brakePedalForceN}
                      onChange={(e) => setBrakePedalForceN(parseFloat(e.target.value))}
                      className="w-full accent-titanium cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setBrakePedalForceN(0)} className="hover:text-ivory">Rest (0N)</button>
                      <button onClick={() => setBrakePedalForceN(200)} className="hover:text-ivory">Trail (200N)</button>
                      <button onClick={() => setBrakePedalForceN(500)} className="text-titanium font-bold underline">Track (500N)</button>
                      <button onClick={() => setBrakePedalForceN(720)} className="text-amber-400">ABS (720N)</button>
                    </div>
                  </div>

                  {/* 2. Front Brake Bias */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Brake Bias (Front)</span>
                      <span className="text-cyan-400 font-bold font-mono">{brakeHydraulicsData.brakeBiasFrontPct}% F / {(100 - brakeHydraulicsData.brakeBiasFrontPct).toFixed(1)}% R</span>
                    </div>
                    <input
                      type="range"
                      min="0.52"
                      max="0.72"
                      step="0.005"
                      value={brakeBiasRatio}
                      onChange={(e) => setBrakeBiasRatio(parseFloat(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setBrakeBiasRatio(0.56)} className="hover:text-ivory">Loose (56%)</button>
                      <button onClick={() => setBrakeBiasRatio(0.625)} className="text-cyan-400 font-bold underline">GT3 RS (62.5%)</button>
                      <button onClick={() => setBrakeBiasRatio(0.68)} className="hover:text-ivory">Rain (68%)</button>
                    </div>
                  </div>

                  {/* 3. Hydraulic Booster Ratio */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Booster Ratio</span>
                      <span className="text-emerald-400 font-bold font-mono">{brakeBoosterRatio.toFixed(1)} : 1</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 pt-0.5">
                      {[
                        { ratio: 3.2, label: 'Cup 3.2' },
                        { ratio: 4.2, label: 'RS 4.2' },
                        { ratio: 5.2, label: 'Road 5.2' },
                      ].map((b) => (
                        <button
                          key={b.ratio}
                          onClick={() => setBrakeBoosterRatio(b.ratio)}
                          className={`py-1 text-center rounded border transition-all text-[7.5px] ${
                            Math.abs(brakeBoosterRatio - b.ratio) < 0.1
                              ? 'bg-titanium text-background font-bold border-titanium'
                              : 'bg-surface border-surface-border text-ivory-dim hover:text-ivory'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                    <div className="text-[7px] text-ivory-dim text-center">
                      Boosted: {brakeHydraulicsData.boostedPedalForceN} N
                    </div>
                  </div>

                  {/* 4. Caliper Fluid Temp & Boiling Safety */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-titanium uppercase font-bold">Fluid Temp (DOT 4 / SRF)</span>
                      <span className="text-amber-400 font-bold font-mono">{caliperFluidTempC}°C</span>
                    </div>
                    <input
                      type="range"
                      min="80"
                      max="310"
                      step="5"
                      value={caliperFluidTempC}
                      onChange={(e) => setCaliperFluidTempC(parseInt(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer h-1 bg-surface-border rounded-lg"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim">
                      <button onClick={() => setCaliperFluidTempC(90)} className="hover:text-ivory">Cold (90°C)</button>
                      <button onClick={() => setCaliperFluidTempC(160)} className="text-emerald-400 underline">Track (160°C)</button>
                      <button onClick={() => setCaliperFluidTempC(240)} className="text-amber-400">Hot (240°C)</button>
                      <button onClick={() => setCaliperFluidTempC(295)} className="text-rose-400">Boil (295°C)</button>
                    </div>
                  </div>
                </div>

                {/* 2D Monobloc 6-Piston Caliper Cross-Section Metrology Diagram */}
                <div className="bg-surface-elevated p-3 rounded border border-surface-border/60 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-titanium font-bold uppercase text-[9px] flex items-center gap-1.5">
                      <Gauge size={12} className="text-cyan-400" />
                      Monobloc 6-Piston Caliper & Opposed Hydraulic Clamping Cross-Section
                    </span>
                    <span className="text-[8px] text-ivory-dim font-mono">
                      Staggered Bores: Ø30mm / Ø34mm / Ø38mm · Stroke: {brakeHydraulicsData.pistonStrokeDisplacementMm}mm
                    </span>
                  </div>

                  <div className="w-full flex justify-center bg-black/40 rounded p-3 border border-surface-border/40 overflow-x-auto">
                    <svg
                      viewBox="0 0 640 260"
                      className="w-full max-w-[620px] h-auto select-none font-mono text-[9px]"
                    >
                      {/* Grid background lines */}
                      <defs>
                        <pattern id="caliperGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#ffffff08" strokeWidth="0.5" />
                        </pattern>
                      </defs>
                      <rect width="640" height="260" fill="url(#caliperGrid)" />

                      {/* Carbon-Ceramic Rotor Disc (Center Vertical Cross-Section) */}
                      <rect x="306" y="25" width="28" height="210" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                      {/* Vented cooling channels inside rotor */}
                      {[45, 75, 105, 135, 165, 195].map((yVent, idx) => (
                        <rect key={`vent-${idx}`} x="314" y={yVent} width="12" height="14" rx="2" fill="#0f172a" stroke="#334155" strokeWidth="0.75" />
                      ))}
                      <text x="320" y="246" textAnchor="middle" fill="#94a3b8" fontSize="8" fontWeight="bold">
                        PCCB 408×36mm DISC
                      </text>

                      {/* Dynamic Pad Displacement based on line pressure */}
                      {(() => {
                        const dispPx = Math.min(6, (brakeHydraulicsData.masterLinePressureBar / 160) * 5.5);
                        const leftPadX = 286 + dispPx;
                        const rightPadX = 338 - dispPx;

                        const fluidFillAlpha = Math.min(1.0, 0.2 + (brakeHydraulicsData.masterLinePressureBar / 160) * 0.8);
                        const fluidColor = brakeHydraulicsData.masterLinePressureBar > 110 ? '#ef4444' : brakeHydraulicsData.masterLinePressureBar > 50 ? '#f97316' : '#d97706';

                        return (
                          <g>
                            {/* LEFT CALIPER HALF (MONOBLOC FORGED ALUMINUM) */}
                            <path
                              d="M 120 30 L 260 30 L 260 230 L 120 230 C 95 210, 85 50, 120 30 Z"
                              fill="#090d16"
                              stroke="#64748b"
                              strokeWidth="1.5"
                            />
                            {/* Hydraulic Fluid Feed Line Channel (Left) */}
                            <path
                              d="M 100 130 L 160 130 L 160 65 L 210 65 M 160 130 L 210 130 M 160 130 L 160 195 L 210 195"
                              fill="none"
                              stroke={fluidColor}
                              strokeWidth="3"
                              strokeOpacity={fluidFillAlpha}
                              strokeLinecap="round"
                            />
                            <text x="75" y="133" fill="#cbd5e1" fontSize="7.5" textAnchor="end">
                              FEED {brakeHydraulicsData.frontLinePressureBar} BAR
                            </text>

                            {/* Left Staggered Pistons: 30mm (top), 34mm (mid), 38mm (bot) */}
                            {/* Top Piston Ø30mm (Leading) */}
                            <rect x="210" y="48" width="50" height="34" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
                            <rect x={210 + dispPx} y="50" width="48" height="30" rx="1" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
                            <text x="185" y="70" fill="#94a3b8" fontSize="7" textAnchor="end">Ø30 (Lead)</text>

                            {/* Middle Piston Ø34mm (Center) */}
                            <rect x="210" y="111" width="50" height="38" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
                            <rect x={210 + dispPx} y="113" width="48" height="34" rx="1" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
                            <text x="185" y="133" fill="#94a3b8" fontSize="7" textAnchor="end">Ø34 (Mid)</text>

                            {/* Bottom Piston Ø38mm (Trailing) */}
                            <rect x="210" y="174" width="50" height="42" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
                            <rect x={210 + dispPx} y="176" width="48" height="38" rx="1" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
                            <text x="185" y="198" fill="#94a3b8" fontSize="7" textAnchor="end">Ø38 (Trail)</text>

                            {/* Left Friction Pad Backing Plate & Compound */}
                            <rect x={leftPadX - 4} y="40" width="4" height="180" rx="1" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="0.8" />
                            <rect x={leftPadX} y="42" width="16" height="176" rx="2" fill="#b45309" stroke="#d97706" strokeWidth="1" />
                            <text x={leftPadX + 8} y="133" textAnchor="middle" fill="#fef3c7" fontSize="7" transform={`rotate(-90 ${leftPadX + 8} 133)`} fontWeight="bold">
                              PAGID RSC1
                            </text>

                            {/* Clamping Force Vectors (Left -> Right) */}
                            {brakeHydraulicsData.frontClampingForceKN > 2 && (
                              <g>
                                <line x1="220" y1="65" x2={leftPadX} y2="65" stroke="#ef4444" strokeWidth="2" strokeDasharray="3,2" />
                                <polygon points={`${leftPadX},65 ${leftPadX-6},62 ${leftPadX-6},68`} fill="#ef4444" />

                                <line x1="220" y1="130" x2={leftPadX} y2="130" stroke="#ef4444" strokeWidth="2.5" strokeDasharray="3,2" />
                                <polygon points={`${leftPadX},130 ${leftPadX-7},126 ${leftPadX-7},134`} fill="#ef4444" />

                                <line x1="220" y1="195" x2={leftPadX} y2="195" stroke="#ef4444" strokeWidth="3" strokeDasharray="3,2" />
                                <polygon points={`${leftPadX},195 ${leftPadX-8},191 ${leftPadX-8},199`} fill="#ef4444" />
                              </g>
                            )}

                            {/* RIGHT CALIPER HALF (MONOBLOC FORGED ALUMINUM) */}
                            <path
                              d="M 520 30 L 380 30 L 380 230 L 520 230 C 545 210, 555 50, 520 30 Z"
                              fill="#090d16"
                              stroke="#64748b"
                              strokeWidth="1.5"
                            />
                            {/* Hydraulic Fluid Feed Line Channel (Right) */}
                            <path
                              d="M 540 130 L 480 130 L 480 65 L 430 65 M 480 130 L 430 130 M 480 130 L 480 195 L 430 195"
                              fill="none"
                              stroke={fluidColor}
                              strokeWidth="3"
                              strokeOpacity={fluidFillAlpha}
                              strokeLinecap="round"
                            />
                            <text x="565" y="133" fill="#cbd5e1" fontSize="7.5" textAnchor="start">
                              CROSS-OVER {brakeHydraulicsData.frontLinePressureBar} BAR
                            </text>

                            {/* Right Staggered Pistons: 30mm (top), 34mm (mid), 38mm (bot) */}
                            {/* Top Piston Ø30mm */}
                            <rect x="380" y="48" width="50" height="34" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
                            <rect x={380 - dispPx} y="50" width="48" height="30" rx="1" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
                            <text x="455" y="70" fill="#94a3b8" fontSize="7" textAnchor="start">Ø30 (Lead)</text>

                            {/* Middle Piston Ø34mm */}
                            <rect x="380" y="111" width="50" height="38" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
                            <rect x={380 - dispPx} y="113" width="48" height="34" rx="1" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
                            <text x="455" y="133" fill="#94a3b8" fontSize="7" textAnchor="start">Ø34 (Mid)</text>

                            {/* Bottom Piston Ø38mm */}
                            <rect x="380" y="174" width="50" height="42" rx="2" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
                            <rect x={380 - dispPx} y="176" width="48" height="38" rx="1" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
                            <text x="455" y="198" fill="#94a3b8" fontSize="7" textAnchor="start">Ø38 (Trail)</text>

                            {/* Right Friction Pad Backing Plate & Compound */}
                            <rect x={rightPadX + 16} y="40" width="4" height="180" rx="1" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="0.8" />
                            <rect x={rightPadX} y="42" width="16" height="176" rx="2" fill="#b45309" stroke="#d97706" strokeWidth="1" />
                            <text x={rightPadX + 8} y="133" textAnchor="middle" fill="#fef3c7" fontSize="7" transform={`rotate(90 ${rightPadX + 8} 133)`} fontWeight="bold">
                              PAGID RSC1
                            </text>

                            {/* Clamping Force Vectors (Right -> Left) */}
                            {brakeHydraulicsData.frontClampingForceKN > 2 && (
                              <g>
                                <line x1="420" y1="65" x2={rightPadX + 16} y2="65" stroke="#ef4444" strokeWidth="2" strokeDasharray="3,2" />
                                <polygon points={`${rightPadX + 16},65 ${rightPadX + 22},62 ${rightPadX + 22},68`} fill="#ef4444" />

                                <line x1="420" y1="130" x2={rightPadX + 16} y2="130" stroke="#ef4444" strokeWidth="2.5" strokeDasharray="3,2" />
                                <polygon points={`${rightPadX + 16},130 ${rightPadX + 23},126 ${rightPadX + 23},134`} fill="#ef4444" />

                                <line x1="420" y1="195" x2={rightPadX + 16} y2="195" stroke="#ef4444" strokeWidth="3" strokeDasharray="3,2" />
                                <polygon points={`${rightPadX + 16},195 ${rightPadX + 24},191 ${rightPadX + 24},199`} fill="#ef4444" />
                              </g>
                            )}

                            {/* Center Caliper Bridge Bolts */}
                            <circle cx="320" cy="18" r="4" fill="#64748b" stroke="#cbd5e1" strokeWidth="1" />
                            <circle cx="320" cy="242" r="4" fill="#64748b" stroke="#cbd5e1" strokeWidth="1" />
                            <text x="320" y="12" textAnchor="middle" fill="#64748b" fontSize="6.5">BRIDGE TORX M12×1.5</text>
                          </g>
                        );
                      })()}
                    </svg>
                  </div>
                </div>

                {/* Analytical Metrology Telemetry Panels */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[8.5px]">
                  {/* Panel 1: Master Hydraulic Circuit */}
                  <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                    <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                      Master Cylinder Amplification
                    </span>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Master Bore Ø:</span>
                      <span className="font-mono text-ivory font-bold">{masterCylBoreMm} mm (1.00")</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Pedal Pushrod Force:</span>
                      <span className="font-mono text-cyan-400 font-bold">{brakeHydraulicsData.boostedPedalForceN} N</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Line Pressure (Master):</span>
                      <span className="font-mono text-titanium font-bold">{brakeHydraulicsData.masterLinePressureBar} bar</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-ivory-dim">Pad Compliance Travel:</span>
                      <span className="font-mono text-emerald-400 font-bold">{brakeHydraulicsData.pistonStrokeDisplacementMm} mm</span>
                    </div>
                  </div>

                  {/* Panel 2: Caliper Clamping & Axle Split */}
                  <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                    <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                      Axle Clamping & Torque Split
                    </span>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Front (6-Piston, 54.98cm²):</span>
                      <span className="font-mono text-emerald-400 font-bold">{brakeHydraulicsData.frontClampingForceKN} kN ({brakeHydraulicsData.frontLinePressureBar} bar)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Rear (4-Piston, 30.22cm²):</span>
                      <span className="font-mono text-cyan-400 font-bold">{brakeHydraulicsData.rearClampingForceKN} kN ({brakeHydraulicsData.rearLinePressureBar} bar)</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Front Braking Torque:</span>
                      <span className="font-mono text-ivory font-bold">{brakeHydraulicsData.frontBrakingTorqueNm} Nm</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-ivory-dim">Rear Braking Torque:</span>
                      <span className="font-mono text-ivory font-bold">{brakeHydraulicsData.rearBrakingTorqueNm} Nm</span>
                    </div>
                  </div>

                  {/* Panel 3: Pad Friction & Fluid Thermal Safety */}
                  <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                    <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                      Friction & Fluid Boiling Limits
                    </span>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Friction Coeff (μ):</span>
                      <span className="font-mono text-emerald-400 font-bold">μ = {brakeHydraulicsData.padFrictionMu.toFixed(3)}</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Pad Thermal State:</span>
                      <span className="font-mono text-ivory font-bold">{brakeHydraulicsData.padStatus}</span>
                    </div>
                    <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                      <span className="text-ivory-dim">Dry Boiling Point:</span>
                      <span className="font-mono text-cyan-400 font-bold">310°C (Castrol SRF)</span>
                    </div>
                    <div className="flex justify-between py-0.5">
                      <span className="text-ivory-dim">Boiling Vapor Margin:</span>
                      <span className="font-mono text-amber-400 font-bold">{brakeHydraulicsData.fluidBoilingMarginC}°C Margin</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 15. CHASSIS TORSION MODE: BODY-IN-WHITE TORSIONAL RIGIDITY & ROLL CAGE TRIANGULATION (ADS-2026 CH. 10) */}
          {mode === 'chassis_torsion' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      BODY-IN-WHITE TORSIONAL RIGIDITY & ROLL CAGE METROLOGY STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Chassis Torsional Stiffness (k_torsion), Multi-Node Structural Load Paths & Series Compliance Coupling (ADS-2026 Ch. 10)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* View Switcher */}
                    <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8.5px]">
                      <button
                        onClick={() => setTorsionView('cad_twist')}
                        className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                          torsionView === 'cad_twist'
                            ? 'bg-titanium text-background font-bold shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        FEA Load Path & Twist CAD
                      </button>
                      <button
                        onClick={() => setTorsionView('stiffness_curve')}
                        className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                          torsionView === 'stiffness_curve'
                            ? 'bg-titanium text-background font-bold shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        Rigidity vs Compliance Dyno Plot
                      </button>
                    </div>

                    {/* Live Sync Toggle */}
                    <button
                      onClick={() => setTorsionLiveMode(!torsionLiveMode)}
                      className={`px-2 py-0.5 rounded text-[8.5px] uppercase tracking-wider font-bold transition-all border ${
                        torsionLiveMode
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-[0_0_8px_rgba(6,182,212,0.3)]'
                          : 'bg-surface text-ivory-dim border-surface-border hover:text-ivory'
                      }`}
                    >
                      {torsionLiveMode ? '● Live Telemetry Sync' : '○ Manual Test Rig'}
                    </button>
                  </div>
                </div>

                {/* 5 Curated Motorsport Presets */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[8px] text-ivory-dim uppercase tracking-wider mr-1">Load Presets:</span>
                  {CHASSIS_TORSION_PRESETS.map((p) => {
                    const isSelected = torsionPresetId === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          setTorsionPresetId(p.id);
                          setTorsionLiveMode(false);
                          setManualChassisLatG(p.lateralAccelG);
                          setManualCurbImpulseN(p.verticalCurbImpulseN);
                          setManualRollCageEnabled(p.rollCageSpec.enabled);
                          setManualExternalTorqueKNm((p as any).externalTestTorqueKNm ?? null);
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
                  {/* Lateral Acceleration */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Cornering Lateral G:</span>
                      <span className="text-cyan-400 font-bold font-mono">
                        {torsionLiveMode ? (Math.abs(lateralG) || 0.85).toFixed(2) : manualChassisLatG.toFixed(2)} G
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.0"
                      max="2.0"
                      step="0.05"
                      disabled={torsionLiveMode}
                      value={torsionLiveMode ? (Math.abs(lateralG) || 0.85) : manualChassisLatG}
                      onChange={(e) => setManualChassisLatG(parseFloat(e.target.value))}
                      className="w-full accent-cyan-400 h-1 bg-surface-border rounded cursor-pointer disabled:opacity-50"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim/60">
                      <span>0.0G (Straight)</span>
                      <span>2.0G (High Downforce)</span>
                    </div>
                  </div>

                  {/* Asymmetric Curb Impact */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Curb Strike Impulse:</span>
                      <span className="text-amber-400 font-bold font-mono">
                        {effectiveCurbImpulseN} N
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="15000"
                      step="500"
                      disabled={torsionLiveMode}
                      value={effectiveCurbImpulseN}
                      onChange={(e) => setManualCurbImpulseN(parseInt(e.target.value, 10))}
                      className="w-full accent-amber-400 h-1 bg-surface-border rounded cursor-pointer disabled:opacity-50"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim/60">
                      <span>0 N (Smooth Track)</span>
                      <span>15 kN (Kerb Apex)</span>
                    </div>
                  </div>

                  {/* Roll Cage Triangulation Toggle */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-ivory-dim">Roll Cage Triangulation:</span>
                      <span className={`font-mono font-bold text-[8px] ${manualRollCageEnabled ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {manualRollCageEnabled ? '+10.0 kNm/deg' : 'Omitted (0.0)'}
                      </span>
                    </div>
                    <button
                      onClick={() => setManualRollCageEnabled(!manualRollCageEnabled)}
                      disabled={torsionLiveMode}
                      className={`w-full py-1 rounded text-[8px] uppercase tracking-wider font-bold transition-all border disabled:opacity-50 ${
                        manualRollCageEnabled
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                          : 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                      }`}
                    >
                      {manualRollCageEnabled ? '✓ Clubsport Cage (CDS Steel)' : '✕ Bare Monocoque'}
                    </button>
                    <div className="flex justify-between text-[7px] text-ivory-dim/60">
                      <span>38.5 kNm/deg Total</span>
                      <span>28.5 kNm/deg Base</span>
                    </div>
                  </div>

                  {/* ISO Test Rig Torque */}
                  <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Static Lab Rig Torque:</span>
                      <span className="text-titanium font-bold font-mono">
                        {manualExternalTorqueKNm !== null ? `${manualExternalTorqueKNm.toFixed(1)} kNm` : 'Dynamic Track'}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="15"
                      step="0.5"
                      disabled={torsionLiveMode}
                      value={manualExternalTorqueKNm ?? 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setManualExternalTorqueKNm(val > 0 ? val : null);
                      }}
                      className="w-full accent-titanium h-1 bg-surface-border rounded cursor-pointer disabled:opacity-50"
                    />
                    <div className="flex justify-between text-[7px] text-ivory-dim/60">
                      <span>Dynamic Axle Loads</span>
                      <span>15.0 kNm ISO Rig</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* View 1: FEA Structural Load Path & Twist CAD */}
              {torsionView === 'cad_twist' && (
                <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
                    <span className="text-titanium font-bold uppercase tracking-wider">
                      5-Station Finite Element Structural Load Path & Von Mises Stress Field
                    </span>
                    <span className="text-ivory-dim font-mono">
                      Total Chassis Twist: <span className="text-cyan-400 font-bold">{chassisTorsionData.chassisTwistAngleDeg}°</span> ({chassisTorsionData.chassisTwistAngleArcmin} arcmin) • Peak Stress: <span className="text-amber-400 font-bold">{chassisTorsionData.peakVonMisesStressMPa} MPa</span>
                    </span>
                  </div>

                  <div className="relative w-full overflow-hidden bg-background/80 rounded border border-surface-border/50 p-2 flex items-center justify-center">
                    <svg viewBox="0 0 760 320" className="w-full h-auto max-h-[340px] select-none font-mono">
                      <defs>
                        {/* Background Grid Pattern */}
                        <pattern id="chassisGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#262626" strokeWidth="0.5" strokeOpacity="0.4" />
                        </pattern>
                        <marker id="torqueArrowMarker" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                          <path d="M 0 0 L 6 3 L 0 6 Z" fill="#38bdf8" />
                        </marker>
                        <marker id="curbArrowMarker" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
                          <path d="M 0 0 L 6 3 L 0 6 Z" fill="#f59e0b" />
                        </marker>
                      </defs>

                      {/* Grid Backdrop */}
                      <rect x="0" y="0" width="760" height="320" fill="url(#chassisGrid)" />

                      {/* Longitudinal Datum Axis */}
                      <line x1="40" y1="160" x2="720" y2="160" stroke="#404040" strokeWidth="1" strokeDasharray="4 4" />
                      <text x="730" y="163" fill="#737373" fontSize="8" textAnchor="start">+X (FRONT)</text>
                      <text x="30" y="163" fill="#737373" fontSize="8" textAnchor="end">-X (REAR)</text>

                      {/* Vehicle Body-in-White Silhouette Contour */}
                      <g opacity="0.85">
                        {/* Front Crash Structure & Bumper */}
                        <path
                          d="M 640 135 L 690 145 L 690 175 L 640 185 Z"
                          fill="#171717"
                          stroke="#525252"
                          strokeWidth="1.2"
                        />
                        {/* Front Apron & Strut Towers (Station 1) */}
                        <path
                          d="M 520 115 L 640 135 L 640 185 L 520 205 Z"
                          fill="#1c1917"
                          stroke="#78716c"
                          strokeWidth="1.2"
                        />
                        {/* Cockpit Monocoque Tub & High-Strength Sills (Stations 2 & 3) */}
                        <path
                          d="M 280 100 L 520 115 L 520 205 L 280 220 Z"
                          fill="#18181b"
                          stroke="#71717a"
                          strokeWidth="1.5"
                        />
                        {/* Rear Engine Bay & Firewall (Station 4) */}
                        <path
                          d="M 140 115 L 280 100 L 280 220 L 140 205 Z"
                          fill="#1c1917"
                          stroke="#78716c"
                          strokeWidth="1.2"
                        />
                        {/* Rear Subframe Cradle & Bumper (Station 5) */}
                        <path
                          d="M 70 135 L 140 115 L 140 205 L 70 185 Z"
                          fill="#171717"
                          stroke="#525252"
                          strokeWidth="1.2"
                        />

                        {/* Front Wheels (Track Width: 1630mm) */}
                        <rect x="560" y="70" width="45" height="22" rx="3" fill="#262626" stroke="#06b6d4" strokeWidth="1.2" />
                        <rect x="560" y="228" width="45" height="22" rx="3" fill="#262626" stroke="#06b6d4" strokeWidth="1.2" />
                        <text x="582" y="62" fill="#38bdf8" fontSize="7.5" textAnchor="middle">FL WHEEL</text>
                        <text x="582" y="260" fill="#38bdf8" fontSize="7.5" textAnchor="middle">FR WHEEL</text>

                        {/* Rear Wheels (Track Width: 1600mm) */}
                        <rect x="180" y="72" width="48" height="24" rx="3" fill="#262626" stroke="#06b6d4" strokeWidth="1.2" />
                        <rect x="180" y="224" width="48" height="24" rx="3" fill="#262626" stroke="#06b6d4" strokeWidth="1.2" />
                        <text x="204" y="64" fill="#38bdf8" fontSize="7.5" textAnchor="middle">RL WHEEL</text>
                        <text x="204" y="258" fill="#38bdf8" fontSize="7.5" textAnchor="middle">RR WHEEL</text>

                        {/* Front & Rear Axle Connecting Track Bars */}
                        <line x1="582" y1="92" x2="582" y2="228" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 3" />
                        <line x1="204" y1="96" x2="204" y2="224" stroke="#38bdf8" strokeWidth="1" strokeDasharray="3 3" />
                      </g>

                      {/* Roll Cage Triangulation (if enabled) */}
                      {manualRollCageEnabled ? (
                        <g>
                          {/* Main B-Pillar Roll Hoop (Station 3) */}
                          <line x1="400" y1="108" x2="400" y2="212" stroke="#10b981" strokeWidth="2.5" />
                          <circle cx="400" cy="108" r="3.5" fill="#10b981" />
                          <circle cx="400" cy="212" r="3.5" fill="#10b981" />

                          {/* Rear Diagonal Triangulation X-Brace to Shock Towers */}
                          <line x1="400" y1="108" x2="210" y2="210" stroke="#10b981" strokeWidth="2" strokeDasharray="4 2" />
                          <line x1="400" y1="212" x2="210" y2="110" stroke="#10b981" strokeWidth="2" strokeDasharray="4 2" />

                          {/* Front A-Pillar Forward Stays to Bulkhead */}
                          <line x1="400" y1="108" x2="520" y2="115" stroke="#10b981" strokeWidth="1.8" />
                          <line x1="400" y1="212" x2="520" y2="205" stroke="#10b981" strokeWidth="1.8" />

                          {/* Roof Cross-Brace & Harness Bar */}
                          <line x1="330" y1="104" x2="400" y2="212" stroke="#10b981" strokeWidth="1.2" opacity="0.7" />
                          <line x1="330" y1="216" x2="400" y2="108" stroke="#10b981" strokeWidth="1.2" opacity="0.7" />

                          {/* Triangulation Callout */}
                          <rect x="290" y="148" width="140" height="24" rx="3" fill="#064e3b" stroke="#10b981" strokeWidth="1" opacity="0.9" />
                          <text x="360" y="160" fill="#a7f3d0" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                            CLUBSPORT TRIANGULATED CAGE
                          </text>
                          <text x="360" y="168" fill="#d1fae5" fontSize="6.5" textAnchor="middle">
                            +10.0 kNm/deg • 6 Triangulation Nodes • 14.8 kg
                          </text>
                        </g>
                      ) : (
                        <g>
                          {/* Unbraced Monocoque Warning Callout */}
                          <rect x="290" y="148" width="140" height="24" rx="3" fill="#450a0a" stroke="#ef4444" strokeWidth="1" opacity="0.85" />
                          <text x="360" y="160" fill="#fca5a5" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                            ROLL CAGE OMITTED / UNBRACED
                          </text>
                          <text x="360" y="168" fill="#fee2e2" fontSize="6.5" textAnchor="middle">
                            Baseline 28.5 kNm/deg • +35% Torsional Compliance
                          </text>
                        </g>
                      )}

                      {/* 5 FEA Structural Stations */}
                      {chassisTorsionData.nodes.map((node, i) => {
                        // Map longitudinal X from +1.66m (X=582) to -1.66m (X=100)
                        const screenX = 400 + (node.xPositionM / 1.66) * 182;
                        const stressColor =
                          node.structuralCriticality === 'CRITICAL'
                            ? '#ef4444'
                            : node.structuralCriticality === 'ELEVATED'
                            ? '#f59e0b'
                            : '#10b981';

                        return (
                          <g key={node.nodeId}>
                            {/* Vertical Station Marker Line */}
                            <line
                              x1={screenX}
                              y1={85}
                              x2={screenX}
                              y2={235}
                              stroke={stressColor}
                              strokeWidth="1.2"
                              strokeDasharray="2 2"
                              opacity="0.8"
                            />

                            {/* Node Target Rings */}
                            <circle cx={screenX} cy="160" r="14" fill={stressColor} opacity="0.15" />
                            <circle cx={screenX} cy="160" r="6" fill="#171717" stroke={stressColor} strokeWidth="2" />
                            <circle cx={screenX} cy="160" r="2" fill={stressColor} />

                            {/* Top Station Badge */}
                            <g transform={`translate(${screenX}, 42)`}>
                              <rect x="-42" y="-14" width="84" height="28" rx="2" fill="#18181b" stroke={stressColor} strokeWidth="1" />
                              <text x="0" y="-3" fill="#f5f5f5" fontSize="7" fontWeight="bold" textAnchor="middle">
                                ST.{i + 1}: {node.name.split(' ')[0]}
                              </text>
                              <text x="0" y="8" fill={stressColor} fontSize="7" fontWeight="bold" textAnchor="middle">
                                Δθ: {node.twistAngleDeg}° ({node.deflectionMM} mm)
                              </text>
                            </g>

                            {/* Bottom Stress Badge */}
                            <g transform={`translate(${screenX}, 278)`}>
                              <rect x="-38" y="-12" width="76" height="24" rx="2" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                              <text x="0" y="-2" fill="#a1a1aa" fontSize="6.5" textAnchor="middle">
                                VON MISES
                              </text>
                              <text x="0" y="8" fill={stressColor} fontSize="7" fontWeight="bold" textAnchor="middle">
                                {node.vonMisesStressMPa} MPa
                              </text>
                            </g>
                          </g>
                        );
                      })}

                      {/* Curb Asymmetric Impact Vector (if present) */}
                      {effectiveCurbImpulseN > 0 && (
                        <g transform="translate(582, 50)">
                          <path d="M 0 0 L 0 35" stroke="#f59e0b" strokeWidth="3" markerEnd="url(#curbArrowMarker)" />
                          <circle cx="0" cy="0" r="5" fill="#f59e0b" />
                          <text x="12" y="16" fill="#f59e0b" fontSize="8" fontWeight="bold">
                            CURB STRIKE: {effectiveCurbImpulseN} N
                          </text>
                          <text x="12" y="26" fill="#fde68a" fontSize="7">
                            +{chassisTorsionData.curbStrikeTorqueKNm} kNm Asymmetric Couple
                          </text>
                        </g>
                      )}

                      {/* Dynamic Torsional Couple Rotation Arrows */}
                      <g transform="translate(670, 160)">
                        <path
                          d="M -15 -35 A 40 40 0 0 1 15 35"
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="2.5"
                          markerEnd="url(#torqueArrowMarker)"
                        />
                        <text x="25" y="-10" fill="#38bdf8" fontSize="8" fontWeight="bold">
                          +T_front
                        </text>
                        <text x="25" y="2" fill="#93c5fd" fontSize="7">
                          {chassisTorsionData.frontAxleTorqueKNm} kNm
                        </text>
                      </g>

                      <g transform="translate(90, 160)">
                        <path
                          d="M 15 35 A 40 40 0 0 1 -15 -35"
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="2.5"
                          markerEnd="url(#torqueArrowMarker)"
                        />
                        <text x="-65" y="-10" fill="#38bdf8" fontSize="8" fontWeight="bold">
                          -T_rear
                        </text>
                        <text x="-65" y="2" fill="#93c5fd" fontSize="7">
                          {chassisTorsionData.rearAxleTorqueKNm} kNm
                        </text>
                      </g>

                      {/* Angular Twist Protractor Arc */}
                      <g transform="translate(400, 160)">
                        <circle cx="0" cy="0" r="28" fill="none" stroke="#27272a" strokeWidth="2" />
                        <path
                          d={`M 28 0 A 28 28 0 0 1 ${28 * Math.cos((chassisTorsionData.chassisTwistAngleDeg * 15 * Math.PI) / 180)} ${28 * Math.sin((chassisTorsionData.chassisTwistAngleDeg * 15 * Math.PI) / 180)}`}
                          fill="none"
                          stroke="#06b6d4"
                          strokeWidth="4"
                        />
                      </g>
                    </svg>
                  </div>
                </div>
              )}

              {/* View 2: Rigidity vs Compliance Dyno Plot & Benchmark Calibration */}
              {torsionView === 'stiffness_curve' && (
                <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                  <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
                    <span className="text-titanium font-bold uppercase tracking-wider">
                      Torsional Moment (kNm) vs Angular Chassis Twist (Deg) Calibration Dyno
                    </span>
                    <span className="text-ivory-dim font-mono">
                      Operating Rigidity: <span className="text-cyan-400 font-bold">{chassisTorsionData.totalTorsionalStiffnessKNmDeg} kNm/deg</span> • Transfer Efficiency: <span className="text-emerald-400 font-bold">{chassisTorsionData.suspensionTransferEfficiencyPct}%</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                    {/* SVG Dyno Plot (2 Cols) */}
                    <div className="lg:col-span-2 relative bg-background/80 rounded border border-surface-border/50 p-2 flex items-center justify-center">
                      <svg viewBox="0 0 540 280" className="w-full h-auto select-none font-mono">
                        <defs>
                          <pattern id="dynoGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#262626" strokeWidth="0.5" strokeOpacity="0.4" />
                          </pattern>
                        </defs>

                        <rect x="0" y="0" width="540" height="280" fill="url(#dynoGrid)" />

                        {/* Coordinate Axes */}
                        {/* Origin at X=60, Y=240 */}
                        <line x1="60" y1="240" x2="500" y2="240" stroke="#525252" strokeWidth="1.5" />
                        <line x1="60" y1="240" x2="60" y2="30" stroke="#525252" strokeWidth="1.5" />

                        {/* X-Axis Ticks & Labels (Twist Angle 0.0° to 0.40°) */}
                        {[0, 0.1, 0.2, 0.3, 0.4].map((deg) => {
                          const px = 60 + (deg / 0.4) * 420;
                          return (
                            <g key={deg}>
                              <line x1={px} y1="240" x2={px} y2="245" stroke="#737373" strokeWidth="1" />
                              <text x={px} y="258" fill="#a3a3a3" fontSize="8" textAnchor="middle">
                                {deg.toFixed(2)}°
                              </text>
                            </g>
                          );
                        })}
                        <text x="270" y="272" fill="#737373" fontSize="8.5" textAnchor="middle">
                          ANGULAR CHASSIS TWIST DEFLECTION (Δθ DEG)
                        </text>

                        {/* Y-Axis Ticks & Labels (Torque 0 to 12 kNm) */}
                        {[0, 3, 6, 9, 12].map((t) => {
                          const py = 240 - (t / 12) * 200;
                          return (
                            <g key={t}>
                              <line x1="55" y1={py} x2="60" y2={py} stroke="#737373" strokeWidth="1" />
                              <line x1="60" y1={py} x2="480" y2={py} stroke="#262626" strokeWidth="0.5" strokeDasharray="3 3" />
                              <text x="50" y={py + 3} fill="#a3a3a3" fontSize="8" textAnchor="end">
                                {t} kNm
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
                          APPLIED TORSIONAL COUPLE (kNm)
                        </text>

                        {/* Curve 1: 992 GT3 RS with Roll Cage (38.5 kNm/deg) */}
                        <line
                          x1="60"
                          y1="240"
                          x2={60 + (12 / 38.5 / 0.4) * 420}
                          y2={240 - (12 / 12) * 200}
                          stroke="#06b6d4"
                          strokeWidth="2.5"
                        />
                        <text
                          x={60 + (10 / 38.5 / 0.4) * 420 + 8}
                          y={240 - (10 / 12) * 200}
                          fill="#38bdf8"
                          fontSize="8"
                          fontWeight="bold"
                        >
                          992 GT3 RS Clubsport (38.5 kNm/deg)
                        </text>

                        {/* Curve 2: Standard Monocoque Trim (28.5 kNm/deg) */}
                        <line
                          x1="60"
                          y1="240"
                          x2={60 + (11.4 / 28.5 / 0.4) * 420}
                          y2={240 - (11.4 / 12) * 200}
                          stroke="#f59e0b"
                          strokeWidth="2"
                          strokeDasharray="4 2"
                        />
                        <text
                          x={60 + (9 / 28.5 / 0.4) * 420 + 8}
                          y={240 - (9 / 12) * 200 + 4}
                          fill="#fbbf24"
                          fontSize="7.5"
                        >
                          Unbraced Monocoque (28.5 kNm/deg)
                        </text>

                        {/* Curve 3: Road Sports Car (19.5 kNm/deg) */}
                        <line
                          x1="60"
                          y1="240"
                          x2={60 + (7.8 / 19.5 / 0.4) * 420}
                          y2={240 - (7.8 / 12) * 200}
                          stroke="#a855f7"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                        <text
                          x={60 + (6 / 19.5 / 0.4) * 420 + 8}
                          y={240 - (6 / 12) * 200 + 8}
                          fill="#c084fc"
                          fontSize="7.5"
                        >
                          Standard Road Car (19.5 kNm/deg)
                        </text>

                        {/* Curve 4: Koenigsegg Jesko Carbon Tub Benchmark (65.0 kNm/deg) */}
                        <line
                          x1="60"
                          y1="240"
                          x2={60 + (12 / 65.0 / 0.4) * 420}
                          y2={240 - (12 / 12) * 200}
                          stroke="#71717a"
                          strokeWidth="1.2"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={60 + (11.5 / 65.0 / 0.4) * 420 - 4}
                          y={240 - (11.5 / 12) * 200 - 6}
                          fill="#71717a"
                          fontSize="7"
                          textAnchor="end"
                        >
                          Jesko Carbon Tub (65.0 kNm/deg)
                        </text>

                        {/* Dynamic Operating Crosshair */}
                        {(() => {
                          const opTorque = Math.min(12, chassisTorsionData.totalAppliedTorsionKNm);
                          const opTwist = Math.min(0.4, chassisTorsionData.chassisTwistAngleDeg);
                          const opX = 60 + (opTwist / 0.4) * 420;
                          const opY = 240 - (opTorque / 12) * 200;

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
                              <g transform={`translate(${Math.min(380, opX + 10)}, ${Math.max(45, opY - 15)})`}>
                                <rect x="0" y="0" width="115" height="28" rx="2" fill="#18181b" stroke="#06b6d4" strokeWidth="1" opacity="0.9" />
                                <text x="6" y="11" fill="#f5f5f5" fontSize="7" fontWeight="bold">
                                  T_app = {chassisTorsionData.totalAppliedTorsionKNm} kNm
                                </text>
                                <text x="6" y="21" fill="#38bdf8" fontSize="7">
                                  Δθ = {chassisTorsionData.chassisTwistAngleDeg}° ({chassisTorsionData.chassisTwistAngleArcmin}')
                                </text>
                              </g>
                            </g>
                          );
                        })()}
                      </svg>
                    </div>

                    {/* Comparative Benchmarks List (1 Col) */}
                    <div className="space-y-2 text-[8.5px]">
                      <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                        Structural Benchmark Index
                      </span>
                      {chassisTorsionData.stiffnessComparison.map((bm, idx) => {
                        const isCurrentVehicle =
                          (manualRollCageEnabled && bm.label.includes('Clubsport')) ||
                          (!manualRollCageEnabled && bm.label.includes('Standard Monocoque'));

                        return (
                          <div
                            key={idx}
                            className={`p-2 rounded border space-y-1 transition-all ${
                              isCurrentVehicle
                                ? 'bg-cyan-950/20 border-cyan-500/60 shadow-[0_0_8px_rgba(6,182,212,0.15)]'
                                : 'bg-surface-elevated/70 border-surface-border/50'
                            }`}
                          >
                            <div className="flex justify-between items-center">
                              <span className={`font-bold ${isCurrentVehicle ? 'text-cyan-300' : 'text-ivory'}`}>
                                {bm.label.split(' (')[0]}
                              </span>
                              <span className="font-mono text-titanium font-bold">{bm.stiffnessKNmDeg} kNm/deg</span>
                            </div>
                            <div className="flex justify-between text-[7.5px] text-ivory-dim">
                              <span>Twist: {bm.twistDeg}° ({bm.twistArcmin}')</span>
                              <span className="text-emerald-400 font-bold">η = {bm.efficiencyPct}%</span>
                            </div>
                            <div className="w-full bg-surface-border h-1 rounded overflow-hidden">
                              <div
                                className={`h-full rounded ${
                                  bm.stiffnessKNmDeg >= 60
                                    ? 'bg-purple-400'
                                    : bm.stiffnessKNmDeg >= 35
                                    ? 'bg-cyan-400'
                                    : 'bg-amber-400'
                                }`}
                                style={{ width: `${Math.min(100, (bm.stiffnessKNmDeg / 65) * 100)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 3 Analytical Metrology Telemetry Panels */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[8.5px]">
                {/* Panel 1: Torsional Rigidity & Angular Deflection */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    Torsional Rigidity & Deflection
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Total Torsional Rigidity (k):</span>
                    <span className="font-mono text-cyan-400 font-bold">{chassisTorsionData.totalTorsionalStiffnessKNmDeg} kNm/deg</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Applied Torsional Couple (T):</span>
                    <span className="font-mono text-titanium font-bold">{chassisTorsionData.totalAppliedTorsionKNm} kNm</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Axle Torque Split (F / R):</span>
                    <span className="font-mono text-ivory font-bold">{chassisTorsionData.frontAxleTorqueKNm} / {chassisTorsionData.rearAxleTorqueKNm} kNm</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Chassis Angular Twist (Δθ):</span>
                    <span className="font-mono text-amber-400 font-bold">{chassisTorsionData.chassisTwistAngleDeg}° ({chassisTorsionData.chassisTwistAngleArcmin} arcmin)</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Front Hub Linear Deflection:</span>
                    <span className="font-mono text-emerald-400 font-bold">±{chassisTorsionData.frontAxleDeflectionMM} mm</span>
                  </div>
                </div>

                {/* Panel 2: Suspension Series Compliance & Camber Loss */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    Suspension Series Compliance
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Chassis Equivalent Spring Rate:</span>
                    <span className="font-mono text-cyan-400 font-bold">{chassisTorsionData.effectiveChassisSpringRateNPerMM} N/mm</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Suspension Transfer Efficiency:</span>
                    <span className="font-mono text-emerald-400 font-bold">{chassisTorsionData.suspensionTransferEfficiencyPct}%</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Compliance Roll Rate Loss:</span>
                    <span className="font-mono text-rose-400 font-bold">-{chassisTorsionData.chassisComplianceLossPct}% Loss</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Parasitic Camber Migration:</span>
                    <span className="font-mono text-amber-400 font-bold">Δγ = {chassisTorsionData.parasiticCamberDeflectionArcmin} arcmin</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Twist Gradient (per Meter):</span>
                    <span className="font-mono text-ivory font-bold">{chassisTorsionData.twistRateDegPerMeter}°/m</span>
                  </div>
                </div>

                {/* Panel 3: Roll Cage Triangulation & Structural Stress */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    Roll Cage Triangulation & Stress
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Roll Cage Stiffness Bonus:</span>
                    <span className="font-mono text-emerald-400 font-bold">+{chassisTorsionData.rollCageStiffnessBonusKNmDeg} kNm/deg (+{chassisTorsionData.rollCageStiffnessGainPct}%)</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Tub & Cage Material:</span>
                    <span className="font-mono text-ivory font-bold">Al-Steel Hybrid + CDS Steel</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Peak Von Mises Shear Stress:</span>
                    <span className={`font-mono font-bold ${chassisTorsionData.peakVonMisesStressMPa > 300 ? 'text-rose-400' : chassisTorsionData.peakVonMisesStressMPa > 160 ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {chassisTorsionData.peakVonMisesStressMPa} MPa
                    </span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Yield Strength Limit:</span>
                    <span className="font-mono text-titanium font-bold">480 MPa (Re0.2)</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Structural Safety Factor (Sy):</span>
                    <span className="font-mono text-cyan-400 font-bold">Sy = {chassisTorsionData.yieldSafetyFactor}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 16. EPAS STEERING DYNAMICS & ALIGNING TORQUE STUDIO (ADS-2026 CH. 45) */}
          {mode === 'epas_steering' && (
            <div className="space-y-4">
              {/* Studio Header & Controls */}
              <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/50 pb-2">
                  <div>
                    <span className="text-[10px] text-titanium font-bold uppercase tracking-wider block">
                      ELECTRIC POWER-ASSISTED STEERING (EPAS) & ALIGNING ROAD-FEEL STUDIO
                    </span>
                    <span className="text-[8px] text-ivory-dim">
                      Torsion Bar Deflection, Variable Rack & Pinion Kinematics, Pneumatic Trail Mz & Road-Feel Feedback (ADS-2026 Ch. 45)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* View Switcher */}
                    <div className="flex items-center bg-surface-elevated border border-surface-border rounded p-0.5 text-[8.5px]">
                      <button
                        onClick={() => setEpasView('cad_schematic')}
                        className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                          epasView === 'cad_schematic'
                            ? 'bg-titanium text-background font-bold shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        CAD Column & Ball-Screw Rack
                      </button>
                      <button
                        onClick={() => setEpasView('aligning_dyno')}
                        className={`px-2 py-0.5 rounded transition-all uppercase tracking-wider ${
                          epasView === 'aligning_dyno'
                            ? 'bg-titanium text-background font-bold shadow'
                            : 'text-ivory-dim hover:text-ivory'
                        }`}
                      >
                        Variable Ratio & Mz Dyno Plot
                      </button>
                    </div>

                    {/* Live Sync vs Manual Mode */}
                    <button
                      onClick={() => setEpasLiveMode(!epasLiveMode)}
                      className={`px-2 py-0.5 text-[8px] rounded border transition-all uppercase tracking-wider ${
                        epasLiveMode
                          ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50 font-bold'
                          : 'bg-surface-elevated text-ivory-dim border-surface-border hover:text-ivory'
                      }`}
                    >
                      {epasLiveMode ? '● Live Telemetry Sync' : '○ Manual Test Rig'}
                    </button>
                  </div>
                </div>

                {/* 5 Curated Motorsport Presets */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[8px] text-ivory-dim uppercase tracking-wider mr-1">Load Presets:</span>
                  {EPAS_PRESETS.map((p) => {
                    const isSelected = epasPresetId === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          setEpasPresetId(p.id);
                          setEpasLiveMode(false);
                          setManualHandwheelAngleDeg(p.state.handwheelAngleDeg);
                          setManualHandwheelTorqueNm(p.state.handwheelTorqueNm);
                          setManualVehicleSpeedKmh(p.state.vehicleSpeedKmh);
                          setManualLateralGForce(p.state.lateralG);
                          setManualFrontSlipDeg(p.state.frontAxleSlipAngleDeg);
                          setEpasAssistMode(p.state.steeringMode);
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

                {/* Manual Controls Sliders (When not in Live mode) */}
                {!epasLiveMode && (
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 pt-1 text-[8px] border-t border-surface-border/40">
                    <div>
                      <div className="flex justify-between text-ivory-dim mb-0.5">
                        <span>Steering Wheel Angle:</span>
                        <span className="text-cyan-400 font-mono font-bold">{manualHandwheelAngleDeg}°</span>
                      </div>
                      <input
                        type="range"
                        min="-360"
                        max="360"
                        step="5"
                        value={manualHandwheelAngleDeg}
                        onChange={(e) => setManualHandwheelAngleDeg(parseFloat(e.target.value))}
                        className="w-full accent-cyan-400 h-1 bg-surface-border rounded cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-ivory-dim mb-0.5">
                        <span>Driver Input Torque:</span>
                        <span className="text-amber-400 font-mono font-bold">{manualHandwheelTorqueNm} Nm</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="12"
                        step="0.2"
                        value={manualHandwheelTorqueNm}
                        onChange={(e) => setManualHandwheelTorqueNm(parseFloat(e.target.value))}
                        className="w-full accent-amber-400 h-1 bg-surface-border rounded cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-ivory-dim mb-0.5">
                        <span>Vehicle Speed:</span>
                        <span className="text-emerald-400 font-mono font-bold">{manualVehicleSpeedKmh} km/h</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="300"
                        step="5"
                        value={manualVehicleSpeedKmh}
                        onChange={(e) => setManualVehicleSpeedKmh(parseFloat(e.target.value))}
                        className="w-full accent-emerald-400 h-1 bg-surface-border rounded cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-ivory-dim mb-0.5">
                        <span>Lateral Acceleration:</span>
                        <span className="text-rose-400 font-mono font-bold">{manualLateralGForce.toFixed(2)} G</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1.8"
                        step="0.05"
                        value={manualLateralGForce}
                        onChange={(e) => setManualLateralGForce(parseFloat(e.target.value))}
                        className="w-full accent-rose-400 h-1 bg-surface-border rounded cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-ivory-dim mb-0.5">
                        <span>Front Tire Slip Angle:</span>
                        <span className="text-purple-400 font-mono font-bold">{manualFrontSlipDeg.toFixed(1)}°</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="12"
                        step="0.2"
                        value={manualFrontSlipDeg}
                        onChange={(e) => setManualFrontSlipDeg(parseFloat(e.target.value))}
                        className="w-full accent-purple-400 h-1 bg-surface-border rounded cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-ivory-dim mb-0.5">
                        <span>EPAS Profile:</span>
                        <span className="text-cyan-400 font-mono font-bold uppercase">{epasAssistMode}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-0.5">
                        {(['comfort', 'sport', 'track_attack'] as const).map((m) => (
                          <button
                            key={m}
                            onClick={() => setEpasAssistMode(m)}
                            className={`py-0.5 text-[7px] uppercase rounded border transition-all ${
                              epasAssistMode === m
                                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400 font-bold'
                                : 'bg-surface-elevated text-ivory-dim border-surface-border'
                            }`}
                          >
                            {m === 'track_attack' ? 'Track' : m}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* View 1: CAD Column & Ball-Screw Rack */}
              {epasView === 'cad_schematic' && (
                <div className="bg-surface p-3 rounded border border-surface-border space-y-2">
                  <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
                    <span className="text-titanium font-bold uppercase tracking-wider">
                      CAD Steering Column, Torsion Bar & Recirculating Ball-Screw Rack Architecture
                    </span>
                    <span className="text-ivory-dim font-mono">
                      Wheel: <span className="text-cyan-400 font-bold">{epasData.roadWheelAngleDeg}°</span> • Ratio: <span className="text-amber-400 font-bold">{epasData.variableSteeringRatio}:1</span> • Mz: <span className="text-emerald-400 font-bold">{epasData.selfAligningTorqueMzNm} Nm</span>
                    </span>
                  </div>

                  <div className="relative w-full h-[320px] bg-background/80 rounded border border-surface-border/60 overflow-hidden flex items-center justify-center">
                    <svg viewBox="0 0 800 320" className="w-full h-full">
                      <defs>
                        <pattern id="epasGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <line x1="0" y1="0" x2="20" y2="0" stroke="#27272a" strokeWidth="0.5" />
                          <line x1="0" y1="0" x2="0" y2="20" stroke="#27272a" strokeWidth="0.5" />
                        </pattern>
                        <linearGradient id="torsionStressGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#06b6d4" />
                          <stop offset="50%" stopColor="#f59e0b" />
                          <stop offset="100%" stopColor="#ef4444" />
                        </linearGradient>
                        <linearGradient id="rackGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#71717a" />
                          <stop offset="50%" stopColor="#3f3f46" />
                          <stop offset="100%" stopColor="#27272a" />
                        </linearGradient>
                      </defs>

                      <rect width="800" height="320" fill="url(#epasGrid)" />

                      {/* Top Driver Steering Wheel & Upper Column (ST.1) */}
                      <g transform="translate(140, 70)">
                        {/* Steering Wheel Rim */}
                        <circle cx="0" cy="0" r="42" fill="none" stroke="#52525b" strokeWidth="4" />
                        <circle cx="0" cy="0" r="42" fill="none" stroke="#06b6d4" strokeWidth="4" strokeDasharray="60 200" transform={`rotate(${epasData.stations[0].angularPositionDeg})`} />
                        {/* Spokes */}
                        <line x1="-38" y1="0" x2="38" y2="0" stroke="#3f3f46" strokeWidth="3" transform={`rotate(${epasData.stations[0].angularPositionDeg})`} />
                        <line x1="0" y1="0" x2="0" y2="38" stroke="#3f3f46" strokeWidth="3" transform={`rotate(${epasData.stations[0].angularPositionDeg})`} />
                        <circle cx="0" cy="0" r="10" fill="#27272a" stroke="#71717a" strokeWidth="1.5" />
                        <text x="0" y="3" fill="#f5f5f4" fontSize="6.5" textAnchor="middle" fontWeight="bold">992</text>

                        {/* Torque & Angle Badge */}
                        <rect x="52" y="-20" width="85" height="36" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                        <text x="58" y="-7" fill="#06b6d4" fontSize="7" fontWeight="bold">ST.1 STEERING WHEEL</text>
                        <text x="58" y="3" fill="#a1a1aa" fontSize="6.5">δ = {epasData.stations[0].angularPositionDeg}°</text>
                        <text x="58" y="12" fill="#fde68a" fontSize="6.5">T_drv = {epasData.stations[0].torqueNm} Nm</text>
                      </g>

                      {/* Upper Intermediate Shaft & Universal Joint */}
                      <line x1="140" y1="112" x2="250" y2="160" stroke="#71717a" strokeWidth="7" strokeLinecap="round" />
                      <line x1="140" y1="112" x2="250" y2="160" stroke="#a1a1aa" strokeWidth="2" strokeDasharray="6 4" />
                      {/* Universal Joint */}
                      <circle cx="250" cy="160" r="8" fill="#3f3f46" stroke="#a1a1aa" strokeWidth="1.5" />

                      {/* Torsion Bar Sensor Housing (ST.2) */}
                      <g transform="translate(300, 160)">
                        <rect x="-35" y="-14" width="70" height="28" rx="4" fill="#18181b" stroke="#f59e0b" strokeWidth="1.5" />
                        {/* Internal Torsion Bar Element */}
                        <rect x="-28" y="-4" width="56" height="8" rx="2" fill="url(#torsionStressGrad)" opacity="0.9" />
                        
                        {/* Dual Redundant Hall Sensor Callout */}
                        <rect x="-10" y="-18" width="20" height="5" fill="#06b6d4" />
                        <text x="0" y="-21" fill="#06b6d4" fontSize="6" textAnchor="middle">DUAL HALL V1/V2</text>

                        {/* Telemetry Card */}
                        <rect x="-55" y="20" width="110" height="38" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                        <text x="-48" y="32" fill="#f59e0b" fontSize="7" fontWeight="bold">ST.2 TORSION BAR</text>
                        <text x="-48" y="42" fill="#a1a1aa" fontSize="6.5">Twist: <tspan fill="#f59e0b" fontWeight="bold">{epasData.torsionBarDeflectionDeg}°</tspan> (±6.5° max)</text>
                        <text x="-48" y="52" fill="#67e8f9" fontSize="6.5">V1: {epasData.dualHallSensorVoltageV[0]}V | V2: {epasData.dualHallSensorVoltageV[1]}V</text>
                      </g>

                      {/* Helical Steering Pinion Gear (ST.3) */}
                      <g transform="translate(385, 160)">
                        <line x1="-50" y1="0" x2="-15" y2="0" stroke="#71717a" strokeWidth="6" />
                        {/* Pinion Gear Box */}
                        <circle cx="0" cy="0" r="14" fill="#27272a" stroke="#06b6d4" strokeWidth="1.5" />
                        {/* Gear teeth marks */}
                        <circle cx="0" cy="0" r="11" fill="none" stroke="#71717a" strokeWidth="2" strokeDasharray="4 3" />
                        <text x="0" y="24" fill="#a1a1aa" fontSize="6.5" textAnchor="middle">Pinion i = {epasData.variableSteeringRatio}:1</text>
                      </g>

                      {/* Horizontal Steering Rack Housing & Bar */}
                      <g transform="translate(400, 200)">
                        {/* Main Rack Tube */}
                        <rect x="-320" y="-10" width="640" height="20" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1.5" />
                        {/* Internal Moving Toothed Rack Bar */}
                        <rect
                          x={-300 + epasData.rackLinearDisplacementMm * 1.5}
                          y="-6"
                          width="600"
                          height="12"
                          rx="2"
                          fill="url(#rackGrad)"
                          stroke="#71717a"
                          strokeWidth="1"
                        />
                        {/* Center Rack Displacement Marker */}
                        <line
                          x1={epasData.rackLinearDisplacementMm * 1.5}
                          y1="-14"
                          x2={epasData.rackLinearDisplacementMm * 1.5}
                          y2="14"
                          stroke="#06b6d4"
                          strokeWidth="2"
                        />

                        {/* Recirculating Ball-Screw Assist Motor Assembly (ST.4) */}
                        <g transform="translate(110, 0)">
                          {/* Ball Nut Housing */}
                          <rect x="-24" y="-16" width="48" height="32" rx="4" fill="#27272a" stroke="#10b981" strokeWidth="1.5" />
                          {/* Toothed Belt Drive */}
                          <line x1="0" y1="-16" x2="0" y2="-55" stroke="#34d399" strokeWidth="4" strokeDasharray="3 2" />
                          {/* Brushless DC Motor */}
                          <rect x="-20" y="-85" width="40" height="30" rx="3" fill="#18181b" stroke="#10b981" strokeWidth="1.5" />
                          <text x="0" y="-70" fill="#10b981" fontSize="6.5" textAnchor="middle" fontWeight="bold">EPAS BLDC</text>
                          <text x="0" y="-60" fill="#a1a1aa" fontSize="6" textAnchor="middle">{epasData.motorAssistTorqueNm} Nm Assist</text>

                          {/* Telemetry Badge */}
                          <rect x="32" y="-55" width="105" height="36" rx="3" fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                          <text x="38" y="-43" fill="#10b981" fontSize="7" fontWeight="bold">ST.4 BALL-SCREW NUT</text>
                          <text x="38" y="-33" fill="#a1a1aa" fontSize="6.5">Assist: <tspan fill="#34d399" fontWeight="bold">{epasData.ballScrewAssistForceN} N</tspan></text>
                          <text x="38" y="-23" fill="#67e8f9" fontSize="6.5">Transparency: {epasData.roadFeelTransparencyPct}%</text>
                        </g>

                        {/* Left Steering Tie-Rod & Knuckle (ST.5 Left) */}
                        <g transform="translate(-320, 0)">
                          {/* Inner Ball Joint & Bellows */}
                          <circle cx="0" cy="0" r="7" fill="#3f3f46" stroke="#71717a" strokeWidth="1" />
                          {/* Tie Rod Arm */}
                          <line x1="0" y1="0" x2="-45" y2={epasData.roadWheelAngleDeg * 0.8} stroke="#06b6d4" strokeWidth="3.5" strokeLinecap="round" />
                          {/* Outer Tie-Rod End */}
                          <circle cx="-45" cy={epasData.roadWheelAngleDeg * 0.8} r="5" fill="#27272a" stroke="#06b6d4" strokeWidth="1.5" />
                          {/* Forged Knuckle & Wheel Tire Indicator */}
                          <g transform={`translate(-55, ${epasData.roadWheelAngleDeg * 0.8}) rotate(${epasData.roadWheelAngleDeg})`}>
                            <rect x="-6" y="-35" width="12" height="70" rx="3" fill="#27272a" stroke="#38bdf8" strokeWidth="2" />
                            <line x1="0" y1="-35" x2="0" y2="35" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="3 3" />
                            <text x="-12" y="3" fill="#38bdf8" fontSize="6" textAnchor="end">FL TIRE</text>
                          </g>
                        </g>

                        {/* Right Steering Tie-Rod & Knuckle (ST.5 Right) */}
                        <g transform="translate(320, 0)">
                          {/* Inner Ball Joint & Bellows */}
                          <circle cx="0" cy="0" r="7" fill="#3f3f46" stroke="#71717a" strokeWidth="1" />
                          {/* Tie Rod Arm */}
                          <line x1="0" y1="0" x2="45" y2={epasData.roadWheelAngleDeg * 0.8} stroke="#06b6d4" strokeWidth="3.5" strokeLinecap="round" />
                          {/* Outer Tie-Rod End */}
                          <circle cx="45" cy={epasData.roadWheelAngleDeg * 0.8} r="5" fill="#27272a" stroke="#06b6d4" strokeWidth="1.5" />
                          {/* Forged Knuckle & Wheel Tire Indicator */}
                          <g transform={`translate(55, ${epasData.roadWheelAngleDeg * 0.8}) rotate(${epasData.roadWheelAngleDeg})`}>
                            <rect x="-6" y="-35" width="12" height="70" rx="3" fill="#27272a" stroke="#38bdf8" strokeWidth="2" />
                            <line x1="0" y1="-35" x2="0" y2="35" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="3 3" />
                            <text x="12" y="3" fill="#38bdf8" fontSize="6" textAnchor="start">FR TIRE</text>
                          </g>
                        </g>
                      </g>

                      {/* Status Watermark */}
                      <text x="785" y="305" fill="#3f3f46" fontSize="7" textAnchor="end">
                        ADS-2026 CH. 45 · PORSCHE 992 GT3 RS EPAS SPECIFICATION
                      </text>
                    </svg>
                  </div>
                </div>
              )}

              {/* View 2: Variable Ratio & Mz Dyno Plot */}
              {epasView === 'aligning_dyno' && (
                <div className="bg-surface p-3 rounded border border-surface-border space-y-3">
                  <div className="flex justify-between items-center text-[9px] border-b border-surface-border/50 pb-1.5">
                    <span className="text-titanium font-bold uppercase tracking-wider">
                      Variable Ratio & Self-Aligning Torque (Mz) Dyno Curve vs Steering Angle
                    </span>
                    <span className="text-ivory-dim font-mono">
                      On-Center: 14.2:1 • Lock: 11.8:1 • Understeer Fade: <span className={epasData.understeerFeedbackDropPct > 20 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>{epasData.understeerFeedbackDropPct}%</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    {/* 2D Dyno Chart (3 Cols) */}
                    <div className="md:col-span-3 relative h-[280px] bg-background/80 rounded border border-surface-border/60 overflow-hidden flex items-center justify-center">
                      <svg viewBox="0 0 540 280" className="w-full h-full">
                        <defs>
                          <pattern id="epasDynoGrid" width="25" height="25" patternUnits="userSpaceOnUse">
                            <line x1="0" y1="0" x2="25" y2="0" stroke="#27272a" strokeWidth="0.5" />
                            <line x1="0" y1="0" x2="0" y2="25" stroke="#27272a" strokeWidth="0.5" />
                          </pattern>
                        </defs>

                        <rect width="540" height="280" fill="url(#epasDynoGrid)" />

                        {/* Axes */}
                        <line x1="60" y1="240" x2="500" y2="240" stroke="#525252" strokeWidth="1.5" />
                        <line x1="280" y1="240" x2="280" y2="30" stroke="#525252" strokeWidth="1" strokeDasharray="3 3" />
                        <line x1="60" y1="240" x2="60" y2="30" stroke="#525252" strokeWidth="1.5" />

                        {/* X-Axis Steering Angle Ticks (-360° to +360°) */}
                        {[-360, -180, 0, 180, 360].map((ang) => {
                          const px = 280 + (ang / 360) * 200;
                          return (
                            <g key={ang}>
                              <line x1={px} y1="240" x2={px} y2="245" stroke="#737373" strokeWidth="1" />
                              <text x={px} y="255" fill="#737373" fontSize="7.5" textAnchor="middle">
                                {ang}°
                              </text>
                            </g>
                          );
                        })}
                        <text x="280" y="270" fill="#737373" fontSize="8" textAnchor="middle">
                          STEERING HANDWHEEL ANGLE (δ_STEER DEG)
                        </text>

                        {/* Primary Curves */}
                        {/* 1. Variable Steering Ratio Curve (Amber) */}
                        <path
                          d={epasData.dynoSweep.reduce((acc, pt, idx) => {
                            const px = 280 + (pt.steerAngleDeg / 360) * 200;
                            // Map ratio 11.0 to 15.0 to Y=230 to Y=50
                            const py = 230 - ((pt.pinionRatio - 11.0) / 4.0) * 170;
                            return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                          }, '')}
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth="2.5"
                        />

                        {/* 2. Self-Aligning Torque Mz Curve (Cyan) */}
                        <path
                          d={epasData.dynoSweep.reduce((acc, pt, idx) => {
                            const px = 280 + (pt.steerAngleDeg / 360) * 200;
                            // Map Mz -50Nm to +50Nm to Y=230 to Y=50
                            const py = 140 - (pt.aligningTorqueMzNm / 50.0) * 90;
                            return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                          }, '')}
                          fill="none"
                          stroke="#06b6d4"
                          strokeWidth="2"
                          strokeDasharray="4 2"
                        />

                        {/* 3. Driver Input Torque Curve (Emerald) */}
                        <path
                          d={epasData.dynoSweep.reduce((acc, pt, idx) => {
                            const px = 280 + (pt.steerAngleDeg / 360) * 200;
                            const py = 140 - (pt.driverTorqueNm / 12.0) * 90;
                            return `${acc} ${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
                          }, '')}
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="1.5"
                        />

                        {/* Dynamic Operating Point Cursor */}
                        {(() => {
                          const curAngle = Math.max(-360, Math.min(360, epasData.stations[0].angularPositionDeg));
                          const curX = 280 + (curAngle / 360) * 200;
                          const curRatioY = 230 - ((epasData.variableSteeringRatio - 11.0) / 4.0) * 170;

                          return (
                            <g>
                              <line x1={curX} y1="35" x2={curX} y2="240" stroke="#06b6d4" strokeWidth="1" strokeDasharray="2 2" />
                              <circle cx={curX} cy={curRatioY} r="5" fill="#f59e0b" stroke="#18181b" strokeWidth="1.5" />
                              
                              {/* Operating Tooltip Box */}
                              <g transform={`translate(${Math.min(370, Math.max(70, curX - 70))}, 40)`}>
                                <rect x="0" y="0" width="140" height="34" rx="3" fill="#18181b" stroke="#06b6d4" strokeWidth="1" opacity="0.95" />
                                <text x="8" y="12" fill="#fde68a" fontSize="7.5" fontWeight="bold">
                                  {curAngle.toFixed(0)}° • Ratio: {epasData.variableSteeringRatio}:1
                                </text>
                                <text x="8" y="24" fill="#67e8f9" fontSize="7">
                                  Mz = {epasData.selfAligningTorqueMzNm} Nm • Feel: {epasData.roadFeelTransparencyPct}%
                                </text>
                              </g>
                            </g>
                          );
                        })()}

                        {/* Legend */}
                        <g transform="translate(75, 45)">
                          <line x1="0" y1="0" x2="16" y2="0" stroke="#f59e0b" strokeWidth="2.5" />
                          <text x="22" y="3" fill="#f59e0b" fontSize="7">Variable Ratio i(δ)</text>
                          
                          <line x1="0" y1="12" x2="16" y2="12" stroke="#06b6d4" strokeWidth="2" strokeDasharray="4 2" />
                          <text x="22" y="15" fill="#06b6d4" fontSize="7">Aligning Torque Mz</text>

                          <line x1="0" y1="24" x2="16" y2="24" stroke="#10b981" strokeWidth="1.5" />
                          <text x="22" y="27" fill="#10b981" fontSize="7">Driver Input Torque</text>
                        </g>
                      </svg>
                    </div>

                    {/* Side Telemetry Status */}
                    <div className="space-y-2 text-[8.5px]">
                      <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                        Tactile Understeer Meter
                      </span>
                      
                      <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-ivory-dim">Pneumatic Trail:</span>
                          <span className="font-mono text-cyan-400 font-bold">{epasData.pneumaticTrailMm} mm</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ivory-dim">Mechanical Trail:</span>
                          <span className="font-mono text-ivory font-bold">{epasData.mechanicalTrailMm} mm</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ivory-dim">Total Steering Trail:</span>
                          <span className="font-mono text-emerald-400 font-bold">{epasData.totalSteeringTrailMm} mm</span>
                        </div>
                        
                        {/* Trail Collapse Progress Bar */}
                        <div className="space-y-0.5 pt-1">
                          <div className="flex justify-between text-[7.5px]">
                            <span className="text-ivory-dim">Feedback Attenuation:</span>
                            <span className={epasData.understeerFeedbackDropPct > 20 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                              {epasData.understeerFeedbackDropPct}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-surface-border rounded overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                epasData.understeerFeedbackDropPct > 40
                                  ? 'bg-rose-500'
                                  : epasData.understeerFeedbackDropPct > 15
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${epasData.understeerFeedbackDropPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-surface-elevated p-2 rounded border border-surface-border space-y-1">
                        <span className="text-titanium font-bold block text-[8px] uppercase">Road-Feel Transparency</span>
                        <span className="font-mono text-cyan-400 font-bold text-[10px] block">{epasData.roadFeelTransparencyPct}% Direct Feedback</span>
                        <span className="text-[7.5px] text-ivory-dim block leading-tight">{epasData.assistModeDescription}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 3 Analytical Metrology Telemetry Panels */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[8.5px]">
                {/* Panel 1: Torsion Bar & Optical Sensor Metrology */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    Torsion Bar & Optical Sensor Metrology
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Torsion Bar Angular Twist:</span>
                    <span className="font-mono text-amber-400 font-bold">{epasData.torsionBarDeflectionDeg}° (±6.5° limit)</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Measured Torsion Torque:</span>
                    <span className="font-mono text-titanium font-bold">{epasData.torsionBarTorqueNm} Nm</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Torsion Bar Shear Stress:</span>
                    <span className="font-mono text-cyan-400 font-bold">{epasData.torsionBarStressMPa} MPa</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Redundant Hall Voltages:</span>
                    <span className="font-mono text-emerald-400 font-bold">V1: {epasData.dualHallSensorVoltageV[0]}V | V2: {epasData.dualHallSensorVoltageV[1]}V</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Spring Rate Constant (ctb):</span>
                    <span className="font-mono text-ivory font-bold">{EPAS_CONSTANTS.torsionBarStiffnessNmDeg} Nm/deg</span>
                  </div>
                </div>

                {/* Panel 2: Rack & Pinion Kinematics & Aligning Torque */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    Rack Kinematics & Aligning Torque
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Variable Steering Ratio:</span>
                    <span className="font-mono text-amber-400 font-bold">{epasData.variableSteeringRatio}:1 (Quickening)</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Linear Rack Displacement:</span>
                    <span className="font-mono text-cyan-400 font-bold">x = {epasData.rackLinearDisplacementMm} mm</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Front Wheel Steer Angle:</span>
                    <span className="font-mono text-emerald-400 font-bold">δ_wheel = {epasData.roadWheelAngleDeg}°</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Total Steering Trail (nm + tp):</span>
                    <span className="font-mono text-ivory font-bold">{epasData.totalSteeringTrailMm} mm</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Self-Aligning Torque (Mz):</span>
                    <span className="font-mono text-purple-400 font-bold">{epasData.selfAligningTorqueMzNm} Nm</span>
                  </div>
                </div>

                {/* Panel 3: EPAS Ball-Screw Assist & Road-Feel Transparency */}
                <div className="bg-surface p-2.5 rounded border border-surface-border space-y-1.5">
                  <span className="text-titanium font-bold uppercase block border-b border-surface-border/50 pb-1">
                    EPAS Ball-Screw & Road-Feel
                  </span>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Assist Motor Torque:</span>
                    <span className="font-mono text-emerald-400 font-bold">{epasData.motorAssistTorqueNm} Nm</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Ball-Screw Rack Thrust:</span>
                    <span className="font-mono text-cyan-400 font-bold">{epasData.ballScrewAssistForceN} N</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Driver Pinion Force:</span>
                    <span className="font-mono text-amber-400 font-bold">{epasData.manualPinionForceN} N</span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b border-surface-border/40">
                    <span className="text-ivory-dim">Total Resistive Rack Load:</span>
                    <span className="font-mono text-titanium font-bold">{epasData.totalRackForceN} N</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-ivory-dim">Active Flutter Damping:</span>
                    <span className="font-mono text-sky-400 font-bold">{epasData.activeDampingTorqueNm} Nm</span>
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
