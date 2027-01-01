/** Shared PDK 7-speed gear ratios for the Porsche 911 GT3 RS (992) matching src/data/vehicles/porsche-911-gt3-rs-992.json. */
export const GT3_RS_GEAR_RATIOS = [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84] as const;
export const GT3_RS_FINAL_DRIVE = 4.19;
export const GT3_RS_REAR_TYRE_RADIUS_M = 0.367; // 335/30 ZR 21 outer radius from wheelGeometries.ts

/** Computes theoretical wheel RPM and road speed from engine RPM, active gear (1..7), and final drive. */
export function computeWheelSpeed(engineRPM: number, gear: number): { wheelRPM: number; roadKMH: number; crankRadPerSec: number } {
  const clampedGear = Math.max(1, Math.min(GT3_RS_GEAR_RATIOS.length, Math.round(gear)));
  const ratio = GT3_RS_GEAR_RATIOS[clampedGear - 1];
  const wheelRPM = engineRPM / (ratio * GT3_RS_FINAL_DRIVE);
  const wheelRadPerSec = (wheelRPM * 2 * Math.PI) / 60;
  const roadKMH = wheelRadPerSec * GT3_RS_REAR_TYRE_RADIUS_M * 3.6;
  const crankRadPerSec = (engineRPM * 2 * Math.PI) / 60;
  return { wheelRPM, roadKMH, crankRadPerSec };
}

/** Teeth on the input and output wheel of each drawn pair (1..7, reverse), from blender/scripts/build_992_powertrain.py. Counts are illustrative; they follow the published ratios. */
export const GEAR_TEETH = [[13, 49], [18, 43], [23, 40], [26, 35], [29, 32], [32, 31], [34, 29], [15, 45]] as const;
/** Height midway between the gearbox's input shaft (y 0.45) and output shaft (y 0.345). Splits each pair into its two wheels. */
export function pairSplitY(pair: number): number {
  const [a, b] = GEAR_TEETH[pair];
  return 0.45 - (0.105 * a) / (a + b);
}
export const GEARBOX_OUTPUT_Y = 0.345;
