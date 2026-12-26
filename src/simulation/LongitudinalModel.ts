/**
 * LongitudinalModel
 * Deterministic Longitudinal Vehicle Dynamics Engine
 * Derived from physical equations: tractive force, tyre adhesion limits, aerodynamic drag, rolling resistance, and pitch kinematics.
 */

export interface VehiclePhysicalParameters {
  curbWeightKG: number;
  dragCoefficientCd: number;
  frontalAreaM2: number;
  wheelRadiusM: number;
  gearRatios: number[];
  finalDriveRatio: number;
  drivelineEfficiency: number; // e.g. 0.92
  cgHeightM: number;           // Center of gravity height (approx 0.44m for supercar)
  wheelbaseM: number;          // 2.457m for 911 GT3 RS
  pitchStiffnessNMPerRad: number; // Suspension pitch resistance
  tyreFrictionCoeffMu?: number;   // Approx 1.40 for Cup 2 R
  rearWeightFraction?: number;    // Approx 0.615 for rear-engine 911
  redlineRPM?: number;            // Rev limit; upshift 250 rpm below it (default 9000)
  speedLimitMS?: number;          // Published top speed, if the car is limited (default none)
}

export interface SimulationStepResult {
  velocityMS: number;
  velocityKMH: number;
  accelerationMS2: number;
  accelG: number;
  engineRPM: number;
  engagedGear: number;
  aeroDragN: number;
  downforceN: number;
  pitchAngleDeg: number;
}

export class LongitudinalModel {
  private params: VehiclePhysicalParameters;
  private airDensityRho = 1.225; // kg/m^3 standard sea level
  private gravityG = 9.80665;    // m/s^2

  constructor(params: VehiclePhysicalParameters) {
    this.params = {
      tyreFrictionCoeffMu: 1.35,
      rearWeightFraction: 0.615,
      redlineRPM: 9000,
      ...params,
    };
  }

  /**
   * Calculates aerodynamic drag force at a given speed in m/s
   */
  public calculateAeroDrag(velocityMS: number): number {
    return (
      0.5 *
      this.airDensityRho *
      this.params.dragCoefficientCd *
      this.params.frontalAreaM2 *
      velocityMS *
      velocityMS
    );
  }

  /**
   * Calculates dynamic aerodynamic downforce in Newtons
   */
  public calculateDownforce(velocityMS: number, downforceCoeffCl: number = 0.85): number {
    return (
      0.5 *
      this.airDensityRho *
      downforceCoeffCl *
      this.params.frontalAreaM2 *
      velocityMS *
      velocityMS
    );
  }

  /**
   * Calculates body pitch angle (dive under braking, squat under acceleration)
   */
  public calculatePitchAngleDeg(accelerationMS2: number): number {
    // Dynamic weight transfer moment = m * a * h_cg
    const pitchMoment = this.params.curbWeightKG * accelerationMS2 * this.params.cgHeightM;
    const pitchRad = pitchMoment / this.params.pitchStiffnessNMPerRad;
    return pitchRad * (180 / Math.PI);
  }

  /**
   * Simulates full standing start 0-Top Speed run with fixed time step dt
   */
  public simulateStandingStart(
    durationSec: number = 25.0,
    dt: number = 0.05,
    getEngineTorque: (rpm: number) => number = () => 465
  ): SimulationStepResult[] {
    const steps: SimulationStepResult[] = [];
    let v = 0.001; // initial crawl m/s
    let gear = 1;
    let t = 0;
    let prevAccel = 0;

    const mu = this.params.tyreFrictionCoeffMu!;
    const rearFraction = this.params.rearWeightFraction!;

    while (t <= durationSec) {
      const gearRatio = this.params.gearRatios[gear - 1] || 1.0;
      const totalRatio = gearRatio * this.params.finalDriveRatio;

      // Wheel rotational speed to engine RPM
      const wheelOmega = v / this.params.wheelRadiusM;
      let engineRPM = (wheelOmega * totalRatio * 60) / (2 * Math.PI);
      if (engineRPM < 1500) engineRPM = 1500; // Launch slip

      // Upshift 250 rpm below the rev limit
      const redline = this.params.redlineRPM!;
      if (engineRPM >= redline - 250 && gear < this.params.gearRatios.length) {
        gear += 1;
      }

      const engineTorque = getEngineTorque(engineRPM);
      const idealTractiveForce =
        (engineTorque * totalRatio * this.params.drivelineEfficiency) /
        this.params.wheelRadiusM;

      // Dynamic normal force on driving axle (including longitudinal squat transfer)
      const aeroDownforce = this.calculateDownforce(v);
      const staticNormal = this.params.curbWeightKG * this.gravityG * rearFraction;
      // Longitudinal load transfer onto the rear (driven) axle: m * a * h / L. Not for all-wheel drive (fraction 1).
      const transfer = rearFraction < 1 ? (this.params.curbWeightKG * prevAccel * this.params.cgHeightM) / this.params.wheelbaseM : 0;
      const maxTireAdhesionForce = (staticNormal + transfer + aeroDownforce * 0.6) * mu;

      // Actual tractive force bounded by tire adhesion friction limit
      const effectiveTractiveForce = Math.min(idealTractiveForce, maxTireAdhesionForce);

      const aeroDrag = this.calculateAeroDrag(v);
      const rollingResistance = 0.015 * this.params.curbWeightKG * this.gravityG;

      const netForce = Math.max(0, effectiveTractiveForce - aeroDrag - rollingResistance);
      let accel = netForce / (this.params.curbWeightKG * 1.08); // 8% drivetrain rotational inertia allowance
      const limit = this.params.speedLimitMS;
      if (limit && v + accel * dt >= limit) {
        accel = Math.max(0, (limit - v) / dt);
      }

      prevAccel = accel;
      v += accel * dt;
      t += dt;

      const vKMH = v * 3.6;
      const pitchDeg = this.calculatePitchAngleDeg(accel);

      steps.push({
        velocityMS: v,
        velocityKMH: vKMH,
        accelerationMS2: accel,
        accelG: accel / this.gravityG,
        engineRPM: Math.min(redline, Math.round(engineRPM)),
        engagedGear: gear,
        aeroDragN: aeroDrag,
        downforceN: aeroDownforce,
        pitchAngleDeg: pitchDeg,
      });
    }

    return steps;
  }

  /**
   * Simulates a full stop from `fromKMH` with fixed time step dt. Braking force is limited by tyre
   * adhesion on all four wheels plus aerodynamic downforce; drag and rolling resistance add to it.
   * Gears are stepped down as revs fall, as a dual-clutch gearbox does.
   */
  public simulateBraking(fromKMH: number = 100, dt: number = 0.02): SimulationStepResult[] {
    const steps: SimulationStepResult[] = [];
    const mu = this.params.tyreFrictionCoeffMu!;
    const m = this.params.curbWeightKG;
    const redline = this.params.redlineRPM!;
    const ratios = this.params.gearRatios;
    let v = fromKMH / 3.6;
    let gear = ratios.length;
    const rpmIn = (g: number, speed: number) =>
      ((speed / this.params.wheelRadiusM) * (ratios[g - 1] || 1) * this.params.finalDriveRatio * 60) / (2 * Math.PI);
    // Start in the highest gear that keeps revs under the limit.
    while (gear > 1 && rpmIn(gear - 1, v) < redline - 500) gear -= 1;

    while (v > 0) {
      const downforce = this.calculateDownforce(v);
      const brakeForce = (m * this.gravityG + downforce) * mu;
      const resist = this.calculateAeroDrag(v) + 0.015 * m * this.gravityG;
      const decel = (brakeForce + resist) / (m * 1.08);
      v = Math.max(0, v - decel * dt);
      while (gear > 1 && rpmIn(gear, v) < 3500) gear -= 1;
      steps.push({
        velocityMS: v,
        velocityKMH: v * 3.6,
        accelerationMS2: -decel,
        accelG: -decel / this.gravityG,
        engineRPM: Math.max(1000, Math.min(redline, Math.round(rpmIn(gear, v)))),
        engagedGear: gear,
        aeroDragN: this.calculateAeroDrag(v),
        downforceN: downforce,
        pitchAngleDeg: this.calculatePitchAngleDeg(-decel),
      });
    }
    return steps;
  }
}
