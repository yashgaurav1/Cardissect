/**
 * Runs computed by LongitudinalModel from a vehicle record, cached per car.
 * Published figures come from the record. Values the record does not hold are estimates for
 * the physics only (never displayed as data) and are named ESTIMATE_* below.
 */
import { LongitudinalModel, SimulationStepResult, VehiclePhysicalParameters } from './LongitudinalModel';

// Estimates used where the record has no figure.
const ESTIMATE_CG_HEIGHT_M = { sports: 0.44, other: 0.58 };
const ESTIMATE_PITCH_STIFFNESS_NM_PER_RAD = 180000;
const ESTIMATE_DRIVELINE_EFFICIENCY = 0.9;
const ESTIMATE_MU = { semiSlick: 1.35, road: 1.2 }; // Cup 2 / Cup 2 R vs high-performance road tyres

export const STANDING_START_DT = 0.05;
export const BRAKING_DT = 0.02;
const MAX_RUN_SECONDS = 90;

type Num = { value: number | null } | null | undefined;
const val = (n: Num) => (n && typeof n.value === 'number' ? n.value : null);

/** Tyre radius in metres from a size such as "335/30 ZR 21". */
export function tyreRadiusM(size: string | null | undefined): number | null {
  const m = size?.match(/(\d{3})\/(\d{2})\s*Z?R\s*(\d{2})/i);
  if (!m) return null;
  const [w, aspect, rim] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return (rim * 25.4 + (2 * w * aspect) / 100) / 2000;
}

export interface ModelInputs {
  params: VehiclePhysicalParameters;
  torqueAt: (rpm: number) => number;
}

/** Physical parameters from a record, or null when it lacks what the model needs (e.g. electric drive). */
export function modelInputsFromRecord(r: any): ModelInputs | null {
  if (!r || r.electricDrive) return null;
  const ratios: number[] = (r.transmission?.gearRatios ?? []).map((g: { ratio: number }) => g.ratio).filter((x: number) => x > 0);
  const finalDrive = val(r.transmission?.finalDriveRatio);
  const mass = val(r.mass?.curbWeightDIN_KG) || val(r.mass?.dryWeightKG);
  const cd = val(r.aerodynamics?.dragCoefficientCd);
  const area = val(r.aerodynamics?.frontalAreaM2);
  const radius = tyreRadiusM(r.chassis?.tyresRear);
  const peakTorque = val(r.engine?.peakTorqueNM);
  const peakTorqueRpm = val(r.engine?.peakTorqueRPM);
  const peakKW = val(r.engine?.peakPowerKW);
  const redline = val(r.engine?.redlineRPM);
  if (ratios.length < 2 || !finalDrive || !mass || !cd || !area || !radius || !peakTorque || !peakKW || !redline) return null;

  const rear = val(r.mass?.weightDistributionRear);
  // Driven-axle load: all four wheels for all-wheel drive (from the record's layout), else the rear axle.
  const awd = /awd|4wd/i.test(String(r.layout ?? ''));
  const vmax = val(r.performance?.topSpeedKMH);
  const sporty = ['supercar', 'hypercar', 'race'].some((c) => String(r.category ?? '').includes(c));
  const semiSlick = /cup 2/i.test(String(r.chassis?.tyresRear ?? ''));

  // Torque: rises to the published peak by its rpm, then limited by published peak power.
  const tPeakRpm = peakTorqueRpm ?? redline * 0.7;
  const torqueAt = (rpm: number) => {
    const rise = rpm >= tPeakRpm ? 1 : 0.6 + 0.4 * Math.max(0, rpm - 1500) / Math.max(1, tPeakRpm - 1500);
    const powerLimited = (peakKW * 1000) / ((rpm * 2 * Math.PI) / 60);
    return Math.min(peakTorque * rise, powerLimited);
  };

  return {
    torqueAt,
    params: {
      curbWeightKG: mass,
      dragCoefficientCd: cd,
      frontalAreaM2: area,
      wheelRadiusM: radius,
      gearRatios: ratios,
      finalDriveRatio: finalDrive,
      drivelineEfficiency: ESTIMATE_DRIVELINE_EFFICIENCY,
      cgHeightM: sporty ? ESTIMATE_CG_HEIGHT_M.sports : ESTIMATE_CG_HEIGHT_M.other,
      wheelbaseM: (val(r.dimensions?.wheelbaseMM) ?? 2600) / 1000,
      pitchStiffnessNMPerRad: ESTIMATE_PITCH_STIFFNESS_NM_PER_RAD,
      tyreFrictionCoeffMu: semiSlick ? ESTIMATE_MU.semiSlick : ESTIMATE_MU.road,
      rearWeightFraction: awd ? 1 : rear ? rear / 100 : 0.5,
      redlineRPM: redline,
      speedLimitMS: vmax ? vmax / 3.6 : undefined,
    },
  };
}

export interface RunTrace {
  dt: number;
  steps: SimulationStepResult[];
}

const cache = new Map<string, { start: RunTrace | null; brake: RunTrace | null }>();

function traces(r: any) {
  const key = String(r?.id ?? '');
  const hit = cache.get(key);
  if (hit) return hit;
  const inputs = modelInputsFromRecord(r);
  let entry: { start: RunTrace | null; brake: RunTrace | null } = { start: null, brake: null };
  if (inputs) {
    const model = new LongitudinalModel(inputs.params);
    const all = model.simulateStandingStart(MAX_RUN_SECONDS, STANDING_START_DT, inputs.torqueAt);
    // End the run once the car is within 0.3 km/h of its final speed.
    const vEnd = all[all.length - 1].velocityMS;
    const endIdx = all.findIndex((s) => s.velocityMS >= vEnd - 0.3 / 3.6);
    entry = {
      start: { dt: STANDING_START_DT, steps: all.slice(0, endIdx + 1) },
      brake: { dt: BRAKING_DT, steps: model.simulateBraking(100, BRAKING_DT) },
    };
  }
  cache.set(key, entry);
  return entry;
}

export function standingStartTrace(r: any): RunTrace | null {
  return traces(r).start;
}

export function brakingTrace(r: any): RunTrace | null {
  return traces(r).brake;
}

/** Step at run position t (0..1). */
export function sampleTrace(trace: RunTrace, t: number): SimulationStepResult {
  const i = Math.round(Math.max(0, Math.min(1, t)) * (trace.steps.length - 1));
  return trace.steps[i];
}

/** Time in seconds to reach `kmh`, or null if the run never gets there. */
export function timeToSpeed(trace: RunTrace, kmh: number): number | null {
  const i = trace.steps.findIndex((s) => s.velocityKMH >= kmh);
  return i < 0 ? null : (i + 1) * trace.dt;
}

/** Stopping distance in metres for a braking trace. */
export function stoppingDistanceM(trace: RunTrace, fromKMH = 100): number {
  let v = fromKMH / 3.6;
  let d = 0;
  for (const s of trace.steps) {
    d += ((v + s.velocityMS) / 2) * trace.dt;
    v = s.velocityMS;
  }
  return d;
}
