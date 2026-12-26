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
