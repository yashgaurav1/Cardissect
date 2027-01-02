import { SPORT_GRIP } from './handling';
import { fitLaunch, type PullFigures } from './powertrain';

export type DrivetrainKind = 'RWD' | 'AWD' | 'FWD';
export type PowertrainKind = 'ICE' | 'Hybrid' | 'EV';

export interface DrivingVehicleConfig {
  slug: string;
  make: string;
  model: string;
  year: number | null;
  /** Gears changed by hand with a clutch. */
  manual: boolean;
  massKG: number;
  frontWeightPct: number;
  wheelbaseM: number;
  trackFrontM: number;
  trackRearM: number;
  wheelRadiusM: number;
  cgHeightM: number;
  powertrain: PowertrainKind;
  drivetrain: DrivetrainKind;
  peakPowerKW: number;
  peakTorqueNM: number;
  redlineRPM: number;
  idleRPM: number;
  gearRatios: number[];
  finalDrive: number;
  dragCoeffCd: number;
  frontalAreaM2: number;
  downforceMaxKG: number;
  brakeForceN: number;
  maxSteerDeg: number;
  tyreMu: number;
  /** Sideways grip over the real tyre's: 1 is the car as recorded. Never touches acceleration. */
  cornerGrip: number;
  suspStiffness: number;
  suspDamping: number;
  suspTravelM: number;
  topSpeedKMH: number;
  cockpitEye: [number, number, number];
  /** From the middle of the car to just ahead of its nose. */
  noseM: number;
  /** Seconds without drive while a gear changes. */
  shiftTimeS: number;
  /** Fitted so that full throttle from rest reaches 100 km/h in the recorded time. */
  launchScale: number;
  /** Provenance flag: core specs come from VEHICLE_REGISTRY; handling tuning is estimated gameplay physics. */
  isEstimatedHandling: boolean;
}

const DEFAULT_ICE_RATIOS = [3.62, 2.35, 1.72, 1.32, 1.05, 0.86, 0.72];

function readNum(field: unknown, fallback: number): number {
  if (typeof field === 'number' && Number.isFinite(field)) return field;
  if (field && typeof field === 'object' && 'value' in (field as Record<string, unknown>)) {
    const v = (field as { value?: unknown }).value;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return fallback;
}

/** Derives a vehicle-specific driving dynamics config directly from a CarDissect JSON record. */
export function buildDrivingConfig(vehicle: any): DrivingVehicleConfig {
  const slug = String(vehicle?.id ?? 'porsche-911-gt3-rs-992');
  const isEV = !vehicle?.engine && !!vehicle?.electricDrive;
  const isHybrid = !!vehicle?.engine && !!vehicle?.electricDrive;
  const powertrain: PowertrainKind = isEV ? 'EV' : isHybrid ? 'Hybrid' : 'ICE';

  const layoutStr = String(vehicle?.layout ?? 'RWD').toUpperCase();
  const drivetrain: DrivetrainKind = layoutStr.includes('AWD') || layoutStr.includes('4WD')
    ? 'AWD'
    : layoutStr.includes('FWD')
    ? 'FWD'
    : 'RWD';

  const massKG = readNum(vehicle?.mass?.curbWeightDIN_KG, 0) || readNum(vehicle?.mass?.curbWeightKG, 0) || readNum(vehicle?.mass?.dryWeightKG, 1520);
  const rearBiasDefault = layoutStr.includes('REAR') ? 39.5 : layoutStr.includes('MID') ? 42.5 : 52.0;
  const frontWeightPct = readNum(vehicle?.mass?.weightDistributionFront, 0) || readNum(vehicle?.mass?.weightDistributionFrontPct, rearBiasDefault);
  const wheelbaseM = readNum(vehicle?.dimensions?.wheelbaseMM, 2600) / 1000;
  const trackFrontM = readNum(vehicle?.dimensions?.trackFrontMM, 1620) / 1000;
  const trackRearM = readNum(vehicle?.dimensions?.trackRearMM, 1640) / 1000;

  const rawPowerKW =
    readNum(vehicle?.electricDrive?.combinedOutputPowerKW, 0) ||
    readNum(vehicle?.engine?.peakPowerKW, 0) ||
    Math.round(readNum(vehicle?.engine?.peakPowerHP, 518) * 0.7457);

  const rawTorqueNM =
    readNum(vehicle?.electricDrive?.combinedOutputTorqueNM, 0) ||
    readNum(vehicle?.engine?.peakTorqueNM, 470);

  const redlineRPM = isEV ? 18000 : readNum(vehicle?.engine?.redlineRPM, 8500);
  const idleRPM = isEV ? 0 : 850;
  const parsedRatios: number[] = Array.isArray(vehicle?.transmission?.gearRatios)
    ? vehicle.transmission.gearRatios
        .map((g: any) => Number(g?.ratio ?? g?.value ?? g))
        .filter((n: number) => Number.isFinite(n) && n > 0)
    : [];
  const gearRatios: number[] = parsedRatios.length > 0
    ? parsedRatios
    : isEV
    ? [1.0]
    : DEFAULT_ICE_RATIOS;

  const dragCoeffCd = readNum(vehicle?.aerodynamics?.dragCoefficientCd, 0.34);
  const frontalAreaM2 = readNum(vehicle?.aerodynamics?.frontalAreaM2, 2.08);
  const downforceMaxKG = readNum(vehicle?.aerodynamics?.downforceMaxKG, 220);
  const topSpeedKMH = readNum(vehicle?.performance?.topSpeedKMH, 300);
  // Where the recorded gearing could not reach the recorded top speed, the final drive gives way
  const wheelRadiusM = 0.345;
  const cgHeightM = 0.44;
  const tallest = Math.min(...gearRatios);
  const finalDrive = Math.min(
    readNum(vehicle?.transmission?.finalDriveRatio, isEV ? 9.0 : 3.7),
    (redlineRPM * 0.985 * 2 * Math.PI * wheelRadiusM) / (60 * tallest * (topSpeedKMH / 3.6))
  );
  const box = String(vehicle?.transmission?.type ?? '');
  const shiftTimeS = gearRatios.length < 2 ? 0 : /manual/i.test(box) ? 0.28 : /converter/i.test(box) ? 0.16 : 0.09;

  const isTrack = slug.includes('gt3') || slug.includes('sto') || slug.includes('valkyrie') || slug.includes('jesko') || slug.includes('t50');
  const tyreMu = isTrack ? 1.44 : isEV ? 1.32 : 1.26;
  const brakeForceN = Math.round(massKG * 9.81 * (isTrack ? 1.45 : 1.22));
  // +X is driver-left in world frame when facing +Z (yaw = 0); ez=-0.66 clears seat headrest/bolster
  const cockpitEye: [number, number, number] = slug === 'porsche-911-gt3-rs-992'
    ? [0.375, 1.14, -0.02] // the real cabin's driver, above the 7.5 cm road surface
    : [0.34, 1.06, -0.52];

  const peakPowerKW = Math.max(80, rawPowerKW);
  const peakTorqueNM = Math.max(180, rawTorqueNM);
  const pull: PullFigures = { powertrain, drivetrain, massKG, peakPowerKW, peakTorqueNM, redlineRPM, idleRPM, gearRatios, finalDrive, wheelRadiusM, dragCoeffCd, frontalAreaM2, topSpeedKMH, shiftTimeS, frontWeightPct, cgHeightM, wheelbaseM };
  const launchScale = fitLaunch(pull, tyreMu, readNum(vehicle?.performance?.acceleration0to100KMH, 0) || null);

  return {
    slug,
    make: String(vehicle?.make ?? ''),
    model: String(vehicle?.model ?? ''),
    manual: /manual/i.test(box),
    year: vehicle?.productionStart ?? vehicle?.year ?? null,
    massKG,
    frontWeightPct,
    wheelbaseM,
    trackFrontM,
    trackRearM,
    wheelRadiusM,
    shiftTimeS,
    launchScale,
    noseM: readNum(vehicle?.dimensions?.lengthMM, 4500) / 2000 + 0.08,
    cgHeightM,
    powertrain,
    drivetrain,
    peakPowerKW,
    peakTorqueNM,
    redlineRPM,
    idleRPM,
    gearRatios,
    finalDrive,
    dragCoeffCd,
    frontalAreaM2,
    downforceMaxKG,
    brakeForceN,
    maxSteerDeg: 28,
    tyreMu,
    cornerGrip: SPORT_GRIP,
    suspStiffness: isTrack ? 115000 : 82000,
    suspDamping: isTrack ? 9200 : 7200,
    suspTravelM: 0.075,
    topSpeedKMH,
    cockpitEye,
    isEstimatedHandling: true,
  };
}
