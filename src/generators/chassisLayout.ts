import type { ModelManifest } from '../types/modelManifest';

export type V3 = [number, number, number];

/**
 * Positions the procedural systems use, in vehicle space (x right, y up, front at -z, metres).
 * Everything is anchored to hardpoints measured from the model, so parts sit inside the body
 * the model actually has. With a stand-in body these follow the stand-in, not the real car.
 */
export interface ChassisLayout {
  wheelFL: V3;
  wheelFR: V3;
  wheelRL: V3;
  wheelRR: V3;
  tyreRadius: number;
  engineOrigin: V3;
  gearboxOrigin: V3;
  seat: V3;
  frontAxleZ: number;
  rearAxleZ: number;
}

export function layoutFromManifest(m: ModelManifest): ChassisLayout {
  const h = m.hardpoints;
  return {
    wheelFL: h.wheelFrontLeft,
    wheelFR: h.wheelFrontRight,
    wheelRL: h.wheelRearLeft,
    wheelRR: h.wheelRearRight,
    tyreRadius: h.wheelFrontLeft[1] - h.groundPlaneY,
    engineOrigin: h.engineOrigin,
    gearboxOrigin: h.gearboxOrigin,
    seat: h.seatReference,
    frontAxleZ: (h.wheelFrontLeft[2] + h.wheelFrontRight[2]) / 2,
    rearAxleZ: (h.wheelRearLeft[2] + h.wheelRearRight[2]) / 2,
  };
}

/** Engine figures the generators draw from, read from the vehicle record. Null where not published. */
export interface EngineSpec {
  boreM: number;
  strokeM: number;
  /** Rod centre distance. Not published for the 911 GT3 RS; an estimate used for drawing only. */
  rodLengthM: number;
  firingOrder: number[];
  redlineRpm: number;
}

interface RecordLike {
  engine?: {
    boreMM?: { value: number | null } | null;
    strokeMM?: { value: number | null } | null;
    firingOrder?: string | null;
    redlineRPM?: { value: number | null } | null;
  } | null;
}

export function engineSpecFromRecord(r: RecordLike | null | undefined, parseOrder: (s?: string | null) => number[] | null): EngineSpec {
  const bore = r?.engine?.boreMM?.value ?? 102;
  const stroke = r?.engine?.strokeMM?.value ?? 81.5;
  return {
    boreM: bore / 1000,
    strokeM: stroke / 1000,
    rodLengthM: (stroke / 1000) * 1.72, // estimated rod ratio for drawing; not a published figure
    firingOrder: parseOrder(r?.engine?.firingOrder) ?? [1, 6, 2, 4, 3, 5],
    redlineRpm: r?.engine?.redlineRPM?.value ?? 9000,
  };
}
