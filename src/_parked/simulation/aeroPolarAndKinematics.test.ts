import test from 'node:test';
import assert from 'node:assert';

// Kinematic Suspension Model Functions for Test Validation
export function calculateWishboneKinematics(
  rideHeightOffsetMM: number,
  armLengthM = 0.26
) {
  const dy = rideHeightOffsetMM / 1000;
  // Deflection angle theta in radians & degrees
  const angleRad = Math.asin(Math.max(-1, Math.min(1, dy / armLengthM)));
  const angleDeg = (angleRad * 180) / Math.PI;
  // Damper stroke length change
  const damperStrokeMM = rideHeightOffsetMM;
  return {
    angleRad,
    angleDeg: Number(angleDeg.toFixed(2)),
    damperStrokeMM,
  };
}

export function calculateSteeringRackTravel(
  steeringAngleDeg: number,
  ratioMMEveryDeg = 1.25
) {
  // Transverse rack travel in millimeters
  const rackTravelMM = Number((steeringAngleDeg * ratioMMEveryDeg).toFixed(2));
  return rackTravelMM;
}

// Aerodynamic Polar Trajectory Model Functions
export function calculateAeroPolarPoint(
  alphaDeg: number,
  cdBase = 0.38,
  coachworkDeltaCd = 0
) {
  const a = Math.max(0, Math.min(34, alphaDeg));
  const f = a / 34;

  // Downforce coefficient Cl: 0.65 to 1.70
  const cl = Number((0.65 + 1.05 * Math.sin(f * (Math.PI / 2))).toFixed(3));

  // Drag coefficient Cd
  const wingDelta = a <= 4 ? -0.05 : (a / 34) * 0.31;
  const cd = Number((cdBase + wingDelta + coachworkDeltaCd).toFixed(3));

  // Aerodynamic Efficiency (Lift-to-Drag Ratio L/D)
  const lod = Number((cl / cd).toFixed(2));

  return { alpha: a, cd, cl, lod };
}

// Anti-Dive & Anti-Squat Suspension Geometry Model Functions
export function calculateAntiGeometryPitch(
  accelG: number,
  massKg = 1450,
  wheelbaseM = 2.457,
  cgHeightM = 0.44,
  pitchRateDegPerG = 2.2,
  antiDivePct = 38,
  antiSquatPct = 44
) {
  const isBraking = accelG < -0.01;
  const isAccel = accelG > 0.01;

  // Total longitudinal load transfer inertia force (N)
  const loadTransferN = (massKg * Math.abs(accelG) * 9.81 * cgHeightM) / wheelbaseM;

  // Uncompensated body pitch angle (deg)
  const uncompPitchDeg = Number((accelG * pitchRateDegPerG).toFixed(2));

  // Anti-geometry compensation factor
  const antiPct = isBraking ? antiDivePct : isAccel ? antiSquatPct : 0;
  const suppressionFactor = antiPct / 100;

  // Compensated body pitch angle (deg)
  const compPitchDeg = Number((uncompPitchDeg * (1 - suppressionFactor)).toFixed(2));

  // Suppressed pitch angle (deg)
  const suppressedDeg = Number(Math.abs(uncompPitchDeg - compPitchDeg).toFixed(2));

  // Mechanical force reacted directly into chassis monocoque links vs coil springs
  const mechanicalForceN = Math.round(loadTransferN * suppressionFactor);
  const springForceN = Math.round(loadTransferN * (1 - suppressionFactor));

  return {
    accelG,
    loadTransferN: Math.round(loadTransferN),
    uncompPitchDeg,
    compPitchDeg,
    suppressedDeg,
    antiPct,
    mechanicalForceN,
    springForceN,
  };
}

// Roll & Anti-Roll Bar (ARB) Dynamics Model Functions
export function calculateRollAndARBDynamics(
  lateralG: number,
  frontArbStiffnessNPerMM = 240, // Medium default
  rearArbStiffnessNPerMM = 170, // Medium default
  massKg = 1450,
  cgHeightM = 0.44,
  frontRcHeightM = 0.055,
  rearRcHeightM = 0.105
) {
  const absG = Math.abs(lateralG);
  const rcHeightAtCG = frontRcHeightM + 0.61 * (rearRcHeightM - frontRcHeightM);
  const rollArmM = Math.max(0.1, cgHeightM - rcHeightAtCG);

  // Base spring roll rates (Nm/deg)
  const baseSpringFrontRollRate = 1420;
  const baseSpringRearRollRate = 1080;

  // ARB contributions (Nm/deg)
  const arbFrontRollRate = Math.round(frontArbStiffnessNPerMM * 4.8);
  const arbRearRollRate = Math.round(rearArbStiffnessNPerMM * 4.4);

  const totalFrontRollStiffness = baseSpringFrontRollRate + arbFrontRollRate;
  const totalRearRollStiffness = baseSpringRearRollRate + arbRearRollRate;
  const totalRollStiffness = totalFrontRollStiffness + totalRearRollStiffness; // Nm/deg

  // Roll moment: M_roll = m * lateralG * 9.81 * rollArm (Nm)
  const rollMomentNm = massKg * absG * 9.81 * rollArmM;

  // Body roll angle phi (deg)
  const rollAngleDeg = totalRollStiffness > 0
    ? Number((rollMomentNm / totalRollStiffness).toFixed(2))
    : 0;
  const rollGradientDegPerG = absG > 0.01 ? Number((rollAngleDeg / absG).toFixed(2)) : Number((1.0 * 9.81 * massKg * rollArmM / totalRollStiffness).toFixed(2));

  // Front roll stiffness percentage
  const frontRollStiffnessPct = Number(((totalFrontRollStiffness / totalRollStiffness) * 100).toFixed(1));

  // Handling Balance Index (Understeer / Neutral / Oversteer)
  const neutralThreshold = 53.0;
  const balanceDelta = Number((frontRollStiffnessPct - neutralThreshold).toFixed(1));
  const handlingBalance =
    balanceDelta > 2.0
      ? 'Understeer Bias'
      : balanceDelta < -2.0
      ? 'Oversteer Bias'
      : 'Neutral Track Apex Balance';

  return {
    lateralG,
    rollArmM: Number(rollArmM.toFixed(3)),
    rollMomentNm: Math.round(rollMomentNm),
    totalRollStiffness,
    totalFrontRollStiffness,
    totalRearRollStiffness,
    frontRollStiffnessPct,
    rollAngleDeg: lateralG < 0 ? -rollAngleDeg : rollAngleDeg,
    rollGradientDegPerG,
    balanceDelta,
    handlingBalance,
  };
}

// Tire Contact Patch Footprint & Pressure Model Functions
export function calculateTireContactPatch(
  cornerFzN: number,
  dynamicCamberDeg: number,
  slipAngleDeg: number,
  isFrontCorner = true
) {
  const nominalWidthMM = isFrontCorner ? 275 : 335;
  const patchLengthMM = Math.round(110 * Math.pow(Math.max(500, cornerFzN) / 3500, 0.45));
  const patchWidthMM = Math.round(nominalWidthMM * 0.92);
  const contactAreaCm2 = Number(((patchLengthMM * patchWidthMM * 0.88) / 100).toFixed(1));

  const meanPressureBar = Number((cornerFzN / (contactAreaCm2 * 10)).toFixed(2));
  const camberBias = dynamicCamberDeg * 4.5;

  const innerPressureBar = Number((meanPressureBar * (1 - camberBias * 0.015)).toFixed(2));
  const centerPressureBar = Number((meanPressureBar * 1.05).toFixed(2));
  const outerPressureBar = Number((meanPressureBar * (1 + camberBias * 0.015)).toFixed(2));

  const camberStiffness = isFrontCorner ? 85 : 120;
  const camberThrustN = Number((dynamicCamberDeg * camberStiffness).toFixed(1));
  const shearStressPeakKPa = Math.round((Math.abs(slipAngleDeg) * 18.5) + (meanPressureBar * 25));

  return {
    cornerFzN,
    patchLengthMM,
    patchWidthMM,
    contactAreaCm2,
    meanPressureBar,
    innerPressureBar,
    centerPressureBar,
    outerPressureBar,
    camberThrustN,
    shearStressPeakKPa,
  };
}

test('Kinematic Double-Wishbone & Steering Rack Metrology Model', async (t) => {
  await t.test('should calculate zero wishbone deflection at baseline normal stance (0mm)', () => {
    const k = calculateWishboneKinematics(0);
    assert.strictEqual(k.angleDeg, 0);
    assert.strictEqual(k.damperStrokeMM, 0);
  });

  await t.test('should calculate downward wishbone deflection and damper extension in Lift Mode (+30mm)', () => {
    const k = calculateWishboneKinematics(30);
    assert.ok(k.angleDeg > 6.0 && k.angleDeg < 7.0, `Expected ~6.63 deg, got ${k.angleDeg}`);
    assert.strictEqual(k.damperStrokeMM, 30);
  });

  await t.test('should calculate upward wishbone compression in Track Attack Mode (-10mm)', () => {
    const k = calculateWishboneKinematics(-10);
    assert.ok(k.angleDeg < -2.0 && k.angleDeg > -2.5, `Expected ~-2.20 deg, got ${k.angleDeg}`);
    assert.strictEqual(k.damperStrokeMM, -10);
  });

  await t.test('should compute symmetric transverse steering rack displacement under wheel lock', () => {
    const rackCenter = calculateSteeringRackTravel(0);
    assert.strictEqual(rackCenter, 0);

    const rackFullLeft = calculateSteeringRackTravel(-35);
    assert.strictEqual(rackFullLeft, -43.75); // -35 * 1.25mm

    const rackFullRight = calculateSteeringRackTravel(35);
    assert.strictEqual(rackFullRight, 43.75); // +35 * 1.25mm
  });
});

test('Aerodynamic Polar Curve & Lift-to-Drag Telemetry Model', async (t) => {
  await t.test('should calculate lowest drag in DRS Active Mode (0 deg flap)', () => {
    const pt = calculateAeroPolarPoint(0, 0.38);
    assert.strictEqual(pt.alpha, 0);
    assert.strictEqual(pt.cd, 0.33); // 0.38 - 0.05
    assert.strictEqual(pt.cl, 0.65); // baseline floor downforce
    assert.ok(pt.lod >= 1.9, 'Expected DRS L/D ~1.97');
  });

  await t.test('should calculate maximum aerodynamic efficiency L/D in Cruise / Track Trim (12 deg)', () => {
    const pt = calculateAeroPolarPoint(12, 0.38);
    assert.strictEqual(pt.alpha, 12);
    assert.ok(pt.cd >= 0.38 && pt.cd <= 0.50, `Expected moderate drag ~0.489, got ${pt.cd}`);
    assert.ok(pt.cl >= 1.15 && pt.cl <= 1.25, `Expected strong downforce ~1.20, got ${pt.cl}`);
    assert.ok(pt.lod >= 2.4, `Expected high efficiency ratio, got ${pt.lod}`);
  });

  await t.test('should calculate maximum deceleration drag in Airbrake Mode (34 deg)', () => {
    const pt = calculateAeroPolarPoint(34, 0.38);
    assert.strictEqual(pt.alpha, 34);
    assert.strictEqual(pt.cd, 0.69); // 0.38 + 0.31 = 0.69
    assert.strictEqual(pt.cl, 1.70); // 0.65 + 1.05 = 1.70
    assert.ok(pt.cd > 0.65, 'Airbrake drag must exceed 0.65 Cd');
  });

  await t.test('should account for coachwork disruption drag penalty across polar curve', () => {
    const ptClean = calculateAeroPolarPoint(12, 0.38, 0);
    const ptOpenDoors = calculateAeroPolarPoint(12, 0.38, 0.42); // doors open
    assert.ok(ptOpenDoors.cd > ptClean.cd + 0.40, 'Open doors must add aerodynamic drag penalty');
    assert.ok(ptOpenDoors.lod < ptClean.lod, 'Open doors must severely degrade Lift-to-Drag efficiency');
  });
});

test('Kinematic Anti-Dive & Anti-Squat Suspension Geometry Model', async (t) => {
  await t.test('should calculate zero pitch deflection and load transfer at steady coast (0.0g)', () => {
    const res = calculateAntiGeometryPitch(0.0);
    assert.strictEqual(res.uncompPitchDeg, 0);
    assert.strictEqual(res.compPitchDeg, 0);
    assert.strictEqual(res.suppressedDeg, 0);
    assert.strictEqual(res.mechanicalForceN, 0);
  });

  await t.test('should suppress nose dive under -1.5g emergency braking via 38% Anti-Dive geometry', () => {
    const res = calculateAntiGeometryPitch(-1.5);
    assert.strictEqual(res.uncompPitchDeg, -3.30);
    assert.strictEqual(res.compPitchDeg, -2.05);
    assert.strictEqual(res.suppressedDeg, 1.25);
    assert.ok(res.mechanicalForceN > 1400 && res.mechanicalForceN < 1500, `Expected ~1452 N, got ${res.mechanicalForceN}`);
    assert.ok(res.springForceN > 2300 && res.springForceN < 2400, `Expected ~2368 N, got ${res.springForceN}`);
  });

  await t.test('should suppress tail squat under +1.2g launch acceleration via 44% Anti-Squat geometry', () => {
    const res = calculateAntiGeometryPitch(1.2);
    assert.strictEqual(res.uncompPitchDeg, 2.64);
    assert.strictEqual(res.compPitchDeg, 1.48);
    assert.strictEqual(res.suppressedDeg, 1.16);
    assert.ok(res.mechanicalForceN > 1300 && res.mechanicalForceN < 1400, `Expected ~1345 N, got ${res.mechanicalForceN}`);
  });

  await t.test('should calculate trail-braking pitch reduction at -0.8g', () => {
    const res = calculateAntiGeometryPitch(-0.8);
    assert.strictEqual(res.uncompPitchDeg, -1.76);
    assert.strictEqual(res.compPitchDeg, -1.09);
    assert.strictEqual(res.suppressedDeg, 0.67);
  });
});

test('Transient Lateral Roll Dynamics & Anti-Roll Bar (ARB) Tuning Model', async (t) => {
  await t.test('should calculate zero body roll at 0.0g lateral acceleration', () => {
    const res = calculateRollAndARBDynamics(0.0);
    assert.strictEqual(res.rollAngleDeg, 0);
    assert.strictEqual(res.rollMomentNm, 0);
  });

  await t.test('should reduce dynamic body roll angle by stiffening ARBs to Track Attack trim', () => {
    const mediumTrim = calculateRollAndARBDynamics(1.5, 240, 170);
    const trackTrim = calculateRollAndARBDynamics(1.5, 420, 300);

    assert.ok(mediumTrim.rollAngleDeg > trackTrim.rollAngleDeg, 'Track trim must have less body roll than Medium trim');
    assert.ok(trackTrim.rollAngleDeg < 1.4, `Track trim roll angle should be <= 1.4 deg, got ${trackTrim.rollAngleDeg}`);
    assert.ok(trackTrim.totalRollStiffness > mediumTrim.totalRollStiffness, 'Track trim roll stiffness must be higher');
  });

  await t.test('should shift handling balance towards understeer when front ARB is stiffened', () => {
    const understeerSetup = calculateRollAndARBDynamics(1.0, 420, 110); // Stiff front, soft rear
    assert.strictEqual(understeerSetup.handlingBalance, 'Understeer Bias');
    assert.ok(understeerSetup.frontRollStiffnessPct > 55.0, 'Front roll stiffness % must exceed 55% for understeer');
  });

  await t.test('should shift handling balance towards oversteer when rear ARB is stiffened', () => {
    const oversteerSetup = calculateRollAndARBDynamics(1.0, 160, 300); // Soft front, stiff rear
    assert.strictEqual(oversteerSetup.handlingBalance, 'Oversteer Bias');
    assert.ok(oversteerSetup.frontRollStiffnessPct < 51.0, 'Front roll stiffness % must drop below 51% for oversteer');
  });
});

// Kinematic Kingpin Geometry & Scrub Radius Model Functions
export function calculateKingpinAndScrubRadius(
  kpiDeg = 11.5,
  casterDeg = 8.5,
  wheelOffsetMM = 45,
  uprightPivotDistMM = 126,
  tireRadiusMM = 350,
  lateralForceN = 2500,
  carcassStiffnessNPerMM = 200,
  slipAngleDeg = 3.0,
  brakingImbalanceN = 1500
) {
  // Ground intersect distance of kingpin axis from hub face
  const kpiRad = (kpiDeg * Math.PI) / 180;
  const kpiGroundOffsetMM = tireRadiusMM * Math.tan(kpiRad);
  const groundIntersectMM = uprightPivotDistMM - kpiGroundOffsetMM;

  // Static scrub radius (positive when ground intersect is inside wheel center plane)
  const scrubRadiusMM = Number((groundIntersectMM - wheelOffsetMM).toFixed(2));

  // Mechanical trail
  const casterRad = (casterDeg * Math.PI) / 180;
  const mechanicalTrailMM = Number((tireRadiusMM * Math.tan(casterRad) - 25).toFixed(2));

  // Pneumatic trail from brush model
  const peakSlip = 8.0;
  const normalizedSlip = Math.min(1.0, Math.abs(slipAngleDeg) / peakSlip);
  const nominalPatchLength = 110;
  const pneumaticTrailMM = Number(((nominalPatchLength / 6) * Math.max(0, 1.0 - normalizedSlip)).toFixed(2));

  const totalTrailMM = Number((mechanicalTrailMM + pneumaticTrailMM).toFixed(2));

  // Self-aligning torque Mz
  const selfAligningTorqueNm = Number(((lateralForceN * totalTrailMM) / 1000).toFixed(2));

  // Tire carcass lateral compliance deflection
  const carcassDeflectionMM = Number((lateralForceN / carcassStiffnessNPerMM).toFixed(2));

  // Dynamic scrub radius under carcass deflection
  const dynamicScrubRadiusMM = Number((scrubRadiusMM + carcassDeflectionMM).toFixed(2));

  // Steering kickback torque from split-mu braking asymmetry
  const kickbackTorqueNm = Number(((brakingImbalanceN * Math.abs(scrubRadiusMM)) / 1000).toFixed(2));

  return {
    groundIntersectMM,
    scrubRadiusMM,
    mechanicalTrailMM,
    pneumaticTrailMM,
    totalTrailMM,
    selfAligningTorqueNm,
    carcassDeflectionMM,
    dynamicScrubRadiusMM,
    kickbackTorqueNm,
    scrubType: scrubRadiusMM > 1 ? 'Positive' : scrubRadiusMM < -1 ? 'Negative' : 'Zero',
  };
}

// Kinematic Ackermann Steering Geometry Model Functions
export function calculateAckermannKinematics(
  steeringWheelAngleDeg: number,
  wheelbaseM = 2.457,
  trackWidthM = 1.638,
  ackermannPct = 65,
  steeringRatio = 12.5
) {
  const avgSteerDeg = steeringWheelAngleDeg / steeringRatio;
  const absAvgSteerDeg = Math.abs(avgSteerDeg);

  if (absAvgSteerDeg < 0.05) {
    return {
      avgSteerDeg: 0,
      insideSteerDeg: 0,
      outsideSteerDeg: 0,
      steerDeltaDeg: 0,
      turningRadiusM: 999.0,
      pureInsideDeg: 0,
      pureOutsideDeg: 0,
      scrubWorkKJM: 0,
      geometryMode: ackermannPct >= 95 ? 'Pure Ackermann' : ackermannPct >= 50 ? 'Pro-Ackermann Track' : ackermannPct > 0 ? 'Reduced Ackermann' : ackermannPct === 0 ? 'Parallel Racing' : 'Anti-Ackermann',
    };
  }

  const avgRad = (absAvgSteerDeg * Math.PI) / 180;
  const rCenter = wheelbaseM / Math.tan(avgRad);

  // Pure geometric Ackermann
  const pureInsideRad = Math.atan(wheelbaseM / (rCenter - trackWidthM / 2));
  const pureOutsideRad = Math.atan(wheelbaseM / (rCenter + trackWidthM / 2));

  const pureInsideDeg = (pureInsideRad * 180) / Math.PI;
  const pureOutsideDeg = (pureOutsideRad * 180) / Math.PI;

  // Actual inside & outside angles blended by Ackermann %
  const factor = ackermannPct / 100;
  const insideSteerMag = avgSteerDeg >= 0
    ? absAvgSteerDeg + factor * (pureInsideDeg - absAvgSteerDeg)
    : absAvgSteerDeg + factor * (pureOutsideDeg - absAvgSteerDeg);
  const outsideSteerMag = avgSteerDeg >= 0
    ? absAvgSteerDeg + factor * (pureOutsideDeg - absAvgSteerDeg)
    : absAvgSteerDeg + factor * (pureInsideDeg - absAvgSteerDeg);

  const sign = avgSteerDeg >= 0 ? 1 : -1;
  const insideSteerDeg = Number((sign * insideSteerMag).toFixed(2));
  const outsideSteerDeg = Number((sign * outsideSteerMag).toFixed(2));
  const steerDeltaDeg = Number((Math.abs(insideSteerMag - outsideSteerMag)).toFixed(2));

  const turningRadiusM = Number((wheelbaseM / Math.sin(avgRad)).toFixed(2));

  // Low speed scrub work penalty when deviating from pure Ackermann
  const errorDeg = Math.abs((pureInsideDeg - pureOutsideDeg) - steerDeltaDeg);
  const scrubWorkKJM = Number(((errorDeg * 0.12) * (trackWidthM / 1.6)).toFixed(3));

  let geometryMode = 'Pro-Ackermann Track';
  if (ackermannPct >= 95) geometryMode = 'Pure Ackermann';
  else if (ackermannPct >= 50) geometryMode = 'Pro-Ackermann Track';
  else if (ackermannPct > 0) geometryMode = 'Reduced Ackermann';
  else if (ackermannPct === 0) geometryMode = 'Parallel Racing';
  else geometryMode = 'Anti-Ackermann';

  return {
    avgSteerDeg: Number(avgSteerDeg.toFixed(2)),
    insideSteerDeg,
    outsideSteerDeg,
    steerDeltaDeg,
    turningRadiusM,
    pureInsideDeg: Number(pureInsideDeg.toFixed(2)),
    pureOutsideDeg: Number(pureOutsideDeg.toFixed(2)),
    scrubWorkKJM,
    geometryMode,
  };
}
test('Dynamic Tire Contact Patch & Pressure Distribution Model', async (t) => {
  await t.test('should expand contact patch area under higher normal load Fz', () => {
    const lightCorner = calculateTireContactPatch(2500, -2.5, 0, true);
    const loadedCorner = calculateTireContactPatch(6500, -2.5, 0, true);

    assert.ok(loadedCorner.contactAreaCm2 > lightCorner.contactAreaCm2, 'Contact patch area must expand with load');
    assert.ok(loadedCorner.patchLengthMM > lightCorner.patchLengthMM, 'Contact patch length must expand with load');
  });

  await t.test('should shift pressure distribution towards inner shoulder with negative camber', () => {
    const negCamber = calculateTireContactPatch(4000, -3.0, 0, true);
    assert.ok(negCamber.innerPressureBar > negCamber.outerPressureBar, 'Inner shoulder must have higher pressure under negative camber');
  });

  await t.test('should calculate inward camber thrust force under negative camber', () => {
    const patch = calculateTireContactPatch(4000, -2.5, 0, true);
    assert.ok(patch.camberThrustN < 0, 'Negative camber must generate inward lateral thrust');
  });
});

test('Kinematic Kingpin Geometry & Scrub Radius Model', async (t) => {
  await t.test('should calculate positive scrub radius for baseline GT3 RS virtual steering axis', () => {
    const res = calculateKingpinAndScrubRadius();
    assert.strictEqual(res.scrubType, 'Positive');
    assert.ok(res.scrubRadiusMM > 5 && res.scrubRadiusMM < 20, `Expected scrub radius between 5 and 20mm, got ${res.scrubRadiusMM}`);
    assert.ok(res.selfAligningTorqueNm > 50, `Expected SAT > 50 Nm, got ${res.selfAligningTorqueNm}`);
  });

  await t.test('should calculate tire carcass deflection under lateral load', () => {
    const res = calculateKingpinAndScrubRadius(11.5, 8.5, 45, 126, 350, 3000, 200);
    assert.strictEqual(res.carcassDeflectionMM, 15.0);
    assert.strictEqual(res.dynamicScrubRadiusMM, Number((res.scrubRadiusMM + 15.0).toFixed(2)));
  });

  await t.test('should calculate steering kickback torque under asymmetric braking', () => {
    const res = calculateKingpinAndScrubRadius(11.5, 8.5, 45, 126, 350, 2500, 200, 3.0, 2000);
    assert.ok(res.kickbackTorqueNm > 15 && res.kickbackTorqueNm < 30, `Expected kickback ~19.5 Nm, got ${res.kickbackTorqueNm}`);
  });
});

test('Kinematic Ackermann Steering Geometry Model', async (t) => {
  await t.test('should calculate zero steer delta when steering wheel is on-center', () => {
    const res = calculateAckermannKinematics(0);
    assert.strictEqual(res.avgSteerDeg, 0);
    assert.strictEqual(res.steerDeltaDeg, 0);
    assert.strictEqual(res.scrubWorkKJM, 0);
  });

  await t.test('should calculate inside wheel turning tighter than outside wheel with Pro-Ackermann setup', () => {
    const res = calculateAckermannKinematics(180, 2.457, 1.638, 65, 12.5); // 14.4 deg avg steer
    assert.ok(res.insideSteerDeg > res.outsideSteerDeg, 'Inside wheel must turn more than outside wheel');
    assert.ok(res.steerDeltaDeg > 1.0, `Expected steer delta > 1.0 deg, got ${res.steerDeltaDeg}`);
    assert.strictEqual(res.geometryMode, 'Pro-Ackermann Track');
    assert.ok(res.turningRadiusM < 11.0, `Expected turning radius < 11m, got ${res.turningRadiusM}`);
  });

  await t.test('should calculate zero steer delta for 0% Parallel Racing setup', () => {
    const res = calculateAckermannKinematics(180, 2.457, 1.638, 0, 12.5);
    assert.strictEqual(res.steerDeltaDeg, 0);
    assert.strictEqual(res.insideSteerDeg, res.outsideSteerDeg);
    assert.strictEqual(res.geometryMode, 'Parallel Racing');
    assert.ok(res.scrubWorkKJM > 0.2, 'Parallel setup must have significant low-speed scrub work penalty');
  });

  await t.test('should maximize steer delta with 100% Pure Geometric Ackermann', () => {
    const pure = calculateAckermannKinematics(240, 2.457, 1.638, 100, 12.5);
    const track = calculateAckermannKinematics(240, 2.457, 1.638, 65, 12.5);

    assert.ok(pure.steerDeltaDeg > track.steerDeltaDeg, 'Pure Ackermann must produce larger steer delta than 65% track');
    assert.strictEqual(pure.geometryMode, 'Pure Ackermann');
    assert.strictEqual(pure.scrubWorkKJM, 0); // Zero geometric scrub in pure Ackermann
  });
});

// Kinematic Brake Thermal Dissipation Model Functions
export function calculateBrakeThermalDynamics(
  initialSpeedKMH = 200,
  finalSpeedKMH = 0,
  vehicleMassKG = 1450,
  rotorMaterial: 'carbon_ceramic' | 'cast_iron' = 'carbon_ceramic',
  frontBrakeBiasPct = 68,
  ambientTempC = 25,
  initialRotorTempC = 120
) {
  const v1 = initialSpeedKMH / 3.6;
  const v2 = finalSpeedKMH / 3.6;

  // Kinetic energy dissipated (Joules)
  const totalKineticEnergyJ = 0.5 * vehicleMassKG * (v1 * v1 - v2 * v2);
  const frontAxleEnergyJ = totalKineticEnergyJ * (frontBrakeBiasPct / 100);
  const singleFrontRotorEnergyJ = frontAxleEnergyJ / 2;

  // Material thermal properties
  const isPCCB = rotorMaterial === 'carbon_ceramic';
  const rotorMassKG = isPCCB ? 6.8 : 12.5; // GT3 RS 410x36mm PCCB vs Iron
  const specificHeatJPerKgK = isPCCB ? 1200 : 460;
  const thermalMass = rotorMassKG * specificHeatJPerKgK; // J/K
  const rotorSurfaceAreaM2 = 0.28; // Front 410mm disc swept surface area
  const emissivity = isPCCB ? 0.88 : 0.82;

  // Temperature rise from single braking event (adiabatic instantaneous assumption)
  const deltaTempC = Number((singleFrontRotorEnergyJ / thermalMass).toFixed(1));
  const peakRotorTempC = Number((initialRotorTempC + deltaTempC).toFixed(1));

  // Convective cooling rate at initial speed
  const airSpeedKMH = Math.max(20, initialSpeedKMH);
  const hConv = 25 + 0.18 * Math.pow(airSpeedKMH, 0.8);
  const qConvWatts = Number((hConv * rotorSurfaceAreaM2 * Math.max(0, peakRotorTempC - ambientTempC)).toFixed(1));

  // Radiative cooling rate (Stefan-Boltzmann law)
  const sigma = 5.67e-8;
  const tempK = peakRotorTempC + 273.15;
  const ambK = ambientTempC + 273.15;
  const qRadWatts = Number((emissivity * sigma * rotorSurfaceAreaM2 * (Math.pow(tempK, 4) - Math.pow(ambK, 4))).toFixed(1));
  const totalDissipationKw = Number(((qConvWatts + qRadWatts) / 1000).toFixed(2));

  // Pad friction coefficient mu(T)
  let frictionCoeffMu = 0.50;
  let padStatus = 'Optimal Track Adhesion';

  if (peakRotorTempC < 150) {
    frictionCoeffMu = Number((0.36 + (peakRotorTempC / 150) * 0.14).toFixed(2));
    padStatus = 'Cold Pad (Warming Up)';
  } else if (peakRotorTempC <= 650) {
    frictionCoeffMu = Number((0.52 - 0.04 * Math.pow((peakRotorTempC - 400) / 250, 2)).toFixed(2));
    padStatus = 'Optimal Track Adhesion';
  } else {
    // Thermal fade zone
    const fadeDelta = (peakRotorTempC - 650) / 250;
    frictionCoeffMu = Number((Math.max(0.20, 0.48 - fadeDelta * 0.25)).toFixed(2));
    padStatus = peakRotorTempC > 800 ? 'Severe Thermal Fade' : 'Moderate Pad Fade';
  }

  // Rotor Thermal Glow Color
  let glowColor = 'graphite';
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

  // Caliper & Brake Fluid Boiling Margin
  const caliperFluidTempC = Number((ambientTempC + (peakRotorTempC - ambientTempC) * 0.26).toFixed(1));
  const dot4RacingBoilTempC = 312; // Castrol SRF / Porsche Racing fluid
  const fluidBoilingMarginC = Number((dot4RacingBoilTempC - caliperFluidTempC).toFixed(1));

  return {
    singleFrontRotorEnergyKJ: Number((singleFrontRotorEnergyJ / 1000).toFixed(1)),
    deltaTempC,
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
}

// Active Rear-Axle Steering (4WS / RAS) Kinematic Model Functions
export function calculateRearAxleSteeringKinematics(
  frontSteerAngleDeg: number,
  speedKMH: number,
  wheelbaseM = 2.457,
  maxRearSteerDeg = 2.0
) {
  const absFrontDeg = Math.abs(frontSteerAngleDeg);
  if (absFrontDeg < 0.1) {
    return {
      frontSteerAngleDeg: 0,
      rearSteerAngleDeg: 0,
      steeringMode: 'Neutral',
      phaseRelation: 'Neutral Tracking',
      virtualWheelbaseM: wheelbaseM,
      wheelbaseDeltaMM: 0,
      turningRadiusM: 999.0,
      radiusReductionPct: 0,
    };
  }

  const sign = frontSteerAngleDeg >= 0 ? 1 : -1;
  let rearSteerAngleDeg = 0;
  let steeringMode = 'Counter-Phase (Agility)';
  let phaseRelation = 'Counter-Phase';

  if (speedKMH < 50) {
    // Low Speed: Counter-Phase (turns opposite to front wheels)
    const factor = Math.min(1.0, absFrontDeg / 15.0);
    rearSteerAngleDeg = Number((-sign * Math.min(maxRearSteerDeg, maxRearSteerDeg * factor)).toFixed(2));
    steeringMode = 'Counter-Phase (Agility & Parking)';
    phaseRelation = 'Counter-Phase';
  } else if (speedKMH <= 80) {
    // Medium Speed: Blend transition
    const transitionRatio = (speedKMH - 50) / 30; // 0 to 1
    const rawAngle = -maxRearSteerDeg * (1 - transitionRatio) + (maxRearSteerDeg * 0.6) * transitionRatio;
    rearSteerAngleDeg = Number((sign * (rawAngle * (absFrontDeg / 15.0))).toFixed(2));
    steeringMode = 'Neutral Transition Window';
    phaseRelation = rearSteerAngleDeg * sign > 0 ? 'Same-Phase' : 'Counter-Phase';
  } else {
    // High Speed: In-Phase / Same-Phase (turns same direction as front wheels)
    const factor = Math.min(1.0, absFrontDeg / 15.0);
    rearSteerAngleDeg = Number((sign * Math.min(maxRearSteerDeg, (maxRearSteerDeg * 0.8) * factor)).toFixed(2));
    steeringMode = 'In-Phase (High-Speed Stability)';
    phaseRelation = 'Same-Phase';
  }

  // Virtual Wheelbase Calculation
  const frontRad = (absFrontDeg * Math.PI) / 180;
  const rearRad = (Math.abs(rearSteerAngleDeg) * Math.PI) / 180;
  const isCounter = (frontSteerAngleDeg * rearSteerAngleDeg) < 0;

  let virtualWheelbaseM = wheelbaseM;
  if (isCounter && rearRad > 0.001) {
    // Counter-phase effectively shortens turning radius as if wheelbase is shorter
    virtualWheelbaseM = Number((wheelbaseM * (1 - Math.tan(rearRad) / Math.tan(frontRad))).toFixed(3));
  } else if (!isCounter && rearRad > 0.001) {
    // Same-phase effectively lengthens wheelbase for straight-line tracking
    virtualWheelbaseM = Number((wheelbaseM * (1 + Math.tan(rearRad) / Math.tan(frontRad))).toFixed(3));
  }
  const wheelbaseDeltaMM = Math.round((virtualWheelbaseM - wheelbaseM) * 1000);

  // Standard turning radius without rear steer vs with rear steer
  const standardRadiusM = wheelbaseM / Math.sin(frontRad);
  const effectiveRadiusM = isCounter
    ? wheelbaseM / (Math.tan(frontRad) + Math.tan(rearRad))
    : standardRadiusM;

  const turningRadiusM = Number(effectiveRadiusM.toFixed(2));
  const radiusReductionPct = isCounter
    ? Number((((standardRadiusM - effectiveRadiusM) / standardRadiusM) * 100).toFixed(1))
    : 0;

  return {
    frontSteerAngleDeg: Number(frontSteerAngleDeg.toFixed(2)),
    rearSteerAngleDeg,
    steeringMode,
    phaseRelation,
    virtualWheelbaseM,
    wheelbaseDeltaMM,
    turningRadiusM,
    radiusReductionPct,
  };
}

test('Kinematic Brake Thermal Dissipation Model', async (t) => {
  await t.test('should calculate energy and temperature rise for 200 km/h to 0 emergency stop', () => {
    const pccb = calculateBrakeThermalDynamics(200, 0, 1450, 'carbon_ceramic', 68, 25, 25);
    assert.ok(pccb.singleFrontRotorEnergyKJ > 700 && pccb.singleFrontRotorEnergyKJ < 800, `Expected ~758 kJ, got ${pccb.singleFrontRotorEnergyKJ}`);
    assert.ok(pccb.deltaTempC > 80 && pccb.deltaTempC < 110, `Expected ~93C rise, got ${pccb.deltaTempC}`);
    assert.strictEqual(pccb.padStatus, 'Cold Pad (Warming Up)');
  });

  await t.test('should achieve peak friction coefficient mu in 300C-650C track window', () => {
    const trackStop = calculateBrakeThermalDynamics(250, 80, 1450, 'carbon_ceramic', 68, 25, 420);
    assert.ok(trackStop.frictionCoeffMu >= 0.50, `Expected mu >= 0.50, got ${trackStop.frictionCoeffMu}`);
    assert.strictEqual(trackStop.padStatus, 'Optimal Track Adhesion');
  });

  await t.test('should model thermal pad fade when rotor exceeds 750C', () => {
    const extremeBraking = calculateBrakeThermalDynamics(300, 0, 1450, 'carbon_ceramic', 68, 25, 750);
    assert.ok(extremeBraking.frictionCoeffMu < 0.45, `Expected faded mu < 0.45, got ${extremeBraking.frictionCoeffMu}`);
    assert.ok(extremeBraking.padStatus.includes('Fade'));
    assert.ok(extremeBraking.peakRotorTempC > 800);
  });

  await t.test('should maintain safe brake fluid boiling margin under high temperature', () => {
    const res = calculateBrakeThermalDynamics(200, 0, 1450, 'carbon_ceramic', 68, 25, 200);
    assert.ok(res.fluidBoilingMarginC > 180, `Expected boiling margin > 180C, got ${res.fluidBoilingMarginC}`);
  });
});

test('Active Rear-Axle Steering (4WS / RAS) Kinematic Model', async (t) => {
  await t.test('should steer counter-phase at low speed (< 50 km/h) to shorten virtual wheelbase', () => {
    const lowSpeed = calculateRearAxleSteeringKinematics(15.0, 30.0, 2.457, 2.0);
    assert.strictEqual(lowSpeed.phaseRelation, 'Counter-Phase');
    assert.ok(lowSpeed.rearSteerAngleDeg < 0, 'Rear steer must be negative for positive front steer');
    assert.strictEqual(lowSpeed.rearSteerAngleDeg, -2.0);
    assert.ok(lowSpeed.virtualWheelbaseM < 2.457, 'Virtual wheelbase must be shorter than physical wheelbase');
    assert.ok(lowSpeed.wheelbaseDeltaMM < -200, `Expected delta < -200mm, got ${lowSpeed.wheelbaseDeltaMM}`);
    assert.ok(lowSpeed.radiusReductionPct > 10.0, `Expected radius reduction > 10%, got ${lowSpeed.radiusReductionPct}`);
  });

  await t.test('should steer in-phase at high speed (>= 80 km/h) to lengthen virtual wheelbase', () => {
    const highSpeed = calculateRearAxleSteeringKinematics(10.0, 140.0, 2.457, 2.0);
    assert.strictEqual(highSpeed.phaseRelation, 'Same-Phase');
    assert.ok(highSpeed.rearSteerAngleDeg > 0, 'Rear steer must be positive for positive front steer in same-phase');
    assert.ok(highSpeed.virtualWheelbaseM > 2.457, 'Virtual wheelbase must be longer than physical wheelbase');
    assert.ok(highSpeed.wheelbaseDeltaMM > 100, `Expected delta > 100mm, got ${highSpeed.wheelbaseDeltaMM}`);
  });

  await t.test('should track neutrally when front steering angle is on-center', () => {
    const neutral = calculateRearAxleSteeringKinematics(0.0, 100.0);
    assert.strictEqual(neutral.rearSteerAngleDeg, 0);
    assert.strictEqual(neutral.wheelbaseDeltaMM, 0);
  });
});

// Kinematic Limited-Slip Differential (LSD) Model Functions
export function calculateLSDTorqueVectoring(
  inputTorqueNm = 470,
  throttlePct = 80,
  brakingG = 0,
  accelRampDeg = 45,
  decelRampDeg = 65,
  preloadNm = 80,
  numClutchPlates = 8,
  frictionCoeff = 0.12,
  pinRadiusM = 0.045,
  clutchMeanRadiusM = 0.065
) {
  const isAccel = throttlePct > 5 && Math.abs(brakingG) < 0.1;
  const isDecel = Math.abs(brakingG) >= 0.1;

  let activeRampDeg = accelRampDeg;
  let activeTorqueNm = inputTorqueNm * (throttlePct / 100);
  let operatingMode = 'Power-on Acceleration (Locking)';

  if (isDecel) {
    activeRampDeg = decelRampDeg;
    // Decel retarding torque from braking / engine drag (~250 Nm)
    activeTorqueNm = Math.abs(brakingG) * 320;
    operatingMode = 'Trail-Braking Deceleration (Stabilizing Lock)';
  } else if (!isAccel) {
    activeTorqueNm = 20;
    operatingMode = 'Coast / Apex Float (Low Lock)';
  }

  // Cross-pin thrust force pushing pressure rings outward
  const rampRad = (activeRampDeg * Math.PI) / 180;
  const rampSeparationForceN = (activeTorqueNm / (2 * pinRadiusM)) / Math.tan(rampRad);

  // Preload Belleville spring force (corresponds to static preload torque)
  const preloadForceN = preloadNm / (2 * numClutchPlates * frictionCoeff * clutchMeanRadiusM);
  const totalClampingForceN = preloadForceN + rampSeparationForceN;

  // Total locking torque capacity (Nm)
  const lockingTorqueNm = Number((2 * numClutchPlates * frictionCoeff * totalClampingForceN * clutchMeanRadiusM).toFixed(1));

  // Locking percentage
  const maxPossibleTorque = activeTorqueNm > 0 ? activeTorqueNm * 1.8 : 100;
  const lockupPct = Number(Math.min(100, Math.max(12, (lockingTorqueNm / maxPossibleTorque) * 100)).toFixed(1));

  // Torque Bias Ratio (TBR)
  const lockFrac = Math.min(0.95, lockupPct / 100);
  const torqueBiasRatio = Number(((1 + lockFrac) / Math.max(0.05, 1 - lockFrac)).toFixed(2));

  // Dynamic yaw stabilization moment (Nm) across 1.6m rear track
  const yawMomentDiffNm = Number(((lockingTorqueNm * 0.35) / 1.6).toFixed(1));

  return {
    activeTorqueNm: Number(activeTorqueNm.toFixed(1)),
    activeRampDeg,
    operatingMode,
    rampSeparationForceN: Math.round(rampSeparationForceN),
    totalClampingForceN: Math.round(totalClampingForceN),
    lockingTorqueNm,
    lockupPct,
    torqueBiasRatio,
    yawMomentDiffNm,
  };
}

// Kinematic Suspension Damper Force-Velocity (F vs v) Model Functions
export function calculateDamperForceVelocity(
  damperVelocityMPS: number,
  trimMode: 'street' | 'sport' | 'track' | 'wet' = 'track'
) {
  const v = damperVelocityMPS;
  const isComp = v >= 0;
  const absV = Math.abs(v);
  const vKnee = 0.05; // 50 mm/s transition knee between low and high speed

  // Damping rate profiles (N / (m/s))
  const profiles = {
    street: { lsComp: 2800, hsComp: 1200, lsReb: 4500, hsReb: 1800 },
    sport:  { lsComp: 4200, hsComp: 1800, lsReb: 6500, hsReb: 2600 },
    track:  { lsComp: 5800, hsComp: 2400, lsReb: 9200, hsReb: 3800 },
    wet:    { lsComp: 3200, hsComp: 1400, lsReb: 5100, hsReb: 2000 },
  };

  const p = profiles[trimMode] || profiles.track;

  let dampingForceN = 0;
  let regime = 'Low-Speed Body Control';

  if (isComp) {
    if (absV <= vKnee) {
      dampingForceN = p.lsComp * absV;
      regime = 'Low-Speed Compression (Roll/Dive Pitch Control)';
    } else {
      dampingForceN = p.lsComp * vKnee + p.hsComp * (absV - vKnee);
      regime = 'High-Speed Compression (Curb / Bump Blow-Off)';
    }
  } else {
    if (absV <= vKnee) {
      dampingForceN = -(p.lsReb * absV);
      regime = 'Low-Speed Rebound (Chassis Settle & Pitch)';
    } else {
      dampingForceN = -(p.lsReb * vKnee + p.hsReb * (absV - vKnee));
      regime = 'High-Speed Rebound (Wheel Extension Control)';
    }
  }

  // Damping ratio zeta calculation for GT3 RS corner (m ~ 362 kg, K ~ 140 N/mm)
  const cornerMassKg = 362;
  const springRateNPerM = 140000;
  const criticalDamping = 2 * Math.sqrt(cornerMassKg * springRateNPerM);
  const dampingRatioZeta = Number((p.lsComp / criticalDamping).toFixed(2));

  return {
    velocityMPS: Number(v.toFixed(3)),
    velocityMMPS: Math.round(v * 1000),
    dampingForceN: Number(dampingForceN.toFixed(1)),
    direction: isComp ? 'Compression (Bump)' : 'Rebound (Droop)',
    regime,
    dampingRatioZeta,
    trimMode,
  };
}

test('Kinematic Limited-Slip Differential (LSD) Model', async (t) => {
  await t.test('should develop aggressive locking torque under full power acceleration (45 deg ramp)', () => {
    const powerOn = calculateLSDTorqueVectoring(470, 100, 0, 45, 65, 80);
    assert.strictEqual(powerOn.operatingMode, 'Power-on Acceleration (Locking)');
    assert.ok(powerOn.lockingTorqueNm > 350, `Expected locking torque > 350 Nm, got ${powerOn.lockingTorqueNm}`);
    assert.ok(powerOn.lockupPct > 45, `Expected lockup > 45%, got ${powerOn.lockupPct}%`);
    assert.ok(powerOn.torqueBiasRatio > 2.5, `Expected TBR > 2.5, got ${powerOn.torqueBiasRatio}`);
  });

  await t.test('should maintain stabilizing deceleration lock under trail-braking (65 deg ramp)', () => {
    const trailBraking = calculateLSDTorqueVectoring(470, 0, -1.2, 45, 65, 80);
    assert.strictEqual(trailBraking.operatingMode, 'Trail-Braking Deceleration (Stabilizing Lock)');
    assert.ok(trailBraking.lockingTorqueNm > 200, `Expected decel lock > 200 Nm, got ${trailBraking.lockingTorqueNm}`);
    assert.ok(trailBraking.totalClampingForceN > 1500, `Expected clamping > 1500 N, got ${trailBraking.totalClampingForceN}`);
  });

  await t.test('should maintain minimal static preload lock under zero throttle coast', () => {
    const coast = calculateLSDTorqueVectoring(470, 0, 0, 45, 65, 80);
    assert.strictEqual(coast.operatingMode, 'Coast / Apex Float (Low Lock)');
    assert.ok(coast.lockingTorqueNm < 150, `Expected low coast lock < 150 Nm, got ${coast.lockingTorqueNm}`);
  });
});

test('Kinematic Suspension Damper Force-Velocity Model', async (t) => {
  await t.test('should generate high low-speed damping force in Track Attack mode', () => {
    const trackLowSpeed = calculateDamperForceVelocity(0.04, 'track'); // 40 mm/s roll
    assert.strictEqual(trackLowSpeed.direction, 'Compression (Bump)');
    assert.strictEqual(trackLowSpeed.regime, 'Low-Speed Compression (Roll/Dive Pitch Control)');
    assert.ok(trackLowSpeed.dampingForceN > 200, `Expected force > 200 N, got ${trackLowSpeed.dampingForceN}`);
    assert.strictEqual(trackLowSpeed.dampingRatioZeta, 0.41);
  });

  await t.test('should digressive blow-off over high-speed curb strike (> 50 mm/s)', () => {
    const curbStrike = calculateDamperForceVelocity(0.20, 'track'); // 200 mm/s
    assert.strictEqual(curbStrike.regime, 'High-Speed Compression (Curb / Bump Blow-Off)');
    assert.ok(curbStrike.dampingForceN > 600, `Expected blow-off force > 600 N, got ${curbStrike.dampingForceN}`);
  });

  await t.test('should provide asymmetric rebound damping stiffer than compression', () => {
    const comp = calculateDamperForceVelocity(0.03, 'track');
    const reb = calculateDamperForceVelocity(-0.03, 'track');
    assert.ok(Math.abs(reb.dampingForceN) > Math.abs(comp.dampingForceN), 'Rebound damping must be stiffer than compression');
  });
});

// Kinematic Aerodynamic Center of Pressure (CoP) & Aero Balance Model Functions
export function calculateAeroBalanceAndCoP(
  speedKMH = 200,
  wingAngleDeg = 12,
  pitchAngleDeg = 0,
  rideHeightOffsetMM = 0,
  wheelbaseM = 2.457,
  frontalAreaM2 = 2.1,
  airDensity = 1.225
) {
  const v = speedKMH / 3.6;
  const flapFrac = Math.max(0, Math.min(1, wingAngleDeg / 34));

  // Downforce coefficient Cl
  const cl = 0.65 + 1.05 * Math.sin(flapFrac * (Math.PI / 2));
  const totalDownforceN = Number((0.5 * airDensity * cl * frontalAreaM2 * v * v).toFixed(1));
  const totalDownforceKG = Number((totalDownforceN / 9.81).toFixed(1));

  // Pitch sensitivity (nose down = splitter ground effect increases front downforce)
  const pitchSensitivityDelta = -pitchAngleDeg * 0.024;

  // Wing angle rear bias
  const baseRearBias = 0.68 + (flapFrac - 0.35) * 0.10;
  const effectiveFrontBias = Math.max(0.18, Math.min(0.48, (1 - baseRearBias) + pitchSensitivityDelta));
  const effectiveRearBias = 1 - effectiveFrontBias;

  const frontDownforceN = Number((totalDownforceN * effectiveFrontBias).toFixed(1));
  const rearDownforceN = Number((totalDownforceN * effectiveRearBias).toFixed(1));

  const copFrontPct = Number((effectiveFrontBias * 100).toFixed(1));
  const copRearPct = Number((effectiveRearBias * 100).toFixed(1));

  // Longitudinal position from front axle (m)
  const xCopM = Number((wheelbaseM * (1 - effectiveFrontBias)).toFixed(3));

  // Center of Gravity (m from front axle) for 39.5% front weight distribution
  const xCgM = Number((wheelbaseM * (1 - 0.395)).toFixed(3)); // 1.486m
  const staticMarginPct = Number((((xCopM - xCgM) / wheelbaseM) * 100).toFixed(1));

  // Front Splitter Ground Clearance (mm)
  const baseSplitterHeightMM = 95;
  const dynamicPitchSagMM = pitchAngleDeg * -22; // Nose dives down when pitch is negative
  const dynamicSplitterHeightMM = Math.max(35, Math.round(baseSplitterHeightMM + rideHeightOffsetMM - dynamicPitchSagMM));

  let aeroBalanceMode = 'High-Speed Neutral Aero Balance';
  if (copFrontPct > 34) aeroBalanceMode = 'Front-Loaded (Oversteer Apex Bite)';
  else if (copFrontPct < 28) aeroBalanceMode = 'Rear-Loaded (High-Speed Understeer Stability)';

  return {
    speedKMH,
    wingAngleDeg,
    cl: Number(cl.toFixed(3)),
    totalDownforceN,
    totalDownforceKG,
    frontDownforceN,
    rearDownforceN,
    copFrontPct,
    copRearPct,
    xCopM,
    xCgM,
    staticMarginPct,
    dynamicSplitterHeightMM,
    aeroBalanceMode,
  };
}

// Kinematic Kamm's Friction Circle (Combined Traction) Model Functions
export function calculateKammFrictionCircle(
  slipAngleDeg = 4.0,
  slipRatioPct = -8.0,
  normalLoadFzN = 4500,
  frictionMu = 1.45
) {
  const fLimit = normalLoadFzN * frictionMu;
  const fXMax = fLimit * 1.05; // Longitudinal traction limit
  const fYMax = fLimit;        // Lateral traction limit

  // Pure longitudinal component from slip ratio
  const normKappa = Math.min(1.0, Math.abs(slipRatioPct) / 14.0);
  const rawFx = fXMax * Math.sin(normKappa * (Math.PI / 2)) * (slipRatioPct >= 0 ? 1 : -1);

  // Pure lateral component from slip angle
  const normAlpha = Math.min(1.0, Math.abs(slipAngleDeg) / 8.5);
  const rawFy = fYMax * Math.sin(normAlpha * (Math.PI / 2)) * (slipAngleDeg >= 0 ? 1 : -1);

  // Combined ellipse factor
  const ellipseFactor = Math.sqrt(Math.pow(rawFx / fXMax, 2) + Math.pow(rawFy / fYMax, 2));

  // Clamping to friction circle if saturated
  const isSaturated = ellipseFactor > 1.0;
  const scale = isSaturated ? (1.0 / ellipseFactor) : 1.0;
  const actualFxN = Number((rawFx * scale).toFixed(1));
  const actualFyN = Number((rawFy * scale).toFixed(1));

  const resultantForceN = Number((Math.sqrt(actualFxN * actualFxN + actualFyN * actualFyN)).toFixed(1));
  const gripUtilizationPct = Number((Math.min(100, ellipseFactor * 100)).toFixed(1));

  let tractionRegime = 'Linear Grip Region (Under Limit)';
  if (isSaturated) tractionRegime = 'Saturated Friction Limit (Sliding / ABS-ESC Active)';
  else if (Math.abs(slipRatioPct) > 3 && Math.abs(slipAngleDeg) > 1.5) tractionRegime = 'Trail-Braking Combined Traction';
  else if (Math.abs(slipAngleDeg) > 2.5) tractionRegime = 'Pure Lateral Cornering Apex';
  else if (Math.abs(slipRatioPct) > 3) tractionRegime = 'Pure Longitudinal Traction/Braking';

  return {
    slipAngleDeg,
    slipRatioPct,
    fXMax: Math.round(fXMax),
    fYMax: Math.round(fYMax),
    actualFxN,
    actualFyN,
    resultantForceN,
    gripUtilizationPct,
    isSaturated,
    tractionRegime,
  };
}

test('Kinematic Aerodynamic Center of Pressure (CoP) & Aero Balance Model', async (t) => {
  await t.test('should calculate downforce growth and rearward CoP shift with high wing angle', () => {
    const drsMode = calculateAeroBalanceAndCoP(250, 0, 0); // DRS Low Drag
    const trackMode = calculateAeroBalanceAndCoP(250, 12, 0); // 12 deg Cruise
    const airbrake = calculateAeroBalanceAndCoP(250, 34, 0); // 34 deg Airbrake

    assert.ok(airbrake.totalDownforceN > trackMode.totalDownforceN, 'Airbrake downforce must exceed track trim');
    assert.ok(trackMode.totalDownforceN > drsMode.totalDownforceN, 'Track downforce must exceed DRS trim');
    assert.ok(airbrake.copRearPct > drsMode.copRearPct, 'Rear wing deployment must shift CoP rearward');
    assert.ok(trackMode.staticMarginPct > 0, 'Center of Pressure must be behind CG for positive static margin');
  });

  await t.test('should shift CoP forward under nose-down braking pitch via ground effect compression', () => {
    const levelCoast = calculateAeroBalanceAndCoP(200, 12, 0);
    const noseDownDive = calculateAeroBalanceAndCoP(200, 12, -2.5); // 2.5 deg nose dive

    assert.ok(noseDownDive.copFrontPct > levelCoast.copFrontPct, 'Nose dive must increase front CoP %');
    assert.ok(noseDownDive.dynamicSplitterHeightMM < levelCoast.dynamicSplitterHeightMM, 'Front splitter must be lower under dive');
    assert.strictEqual(noseDownDive.aeroBalanceMode, 'Front-Loaded (Oversteer Apex Bite)');
  });
});

test('Kinematic Kamm Friction Circle (Combined Traction) Model', async (t) => {
  await t.test('should maintain grip within 100% boundary under moderate trail-braking', () => {
    const trailBraking = calculateKammFrictionCircle(3.5, -6.0, 4500, 1.45);
    assert.ok(trailBraking.gripUtilizationPct < 100, `Expected grip utilization < 100%, got ${trailBraking.gripUtilizationPct}%`);
    assert.strictEqual(trailBraking.isSaturated, false);
    assert.strictEqual(trailBraking.tractionRegime, 'Trail-Braking Combined Traction');
  });

  await t.test('should clamp resultant forces to friction circle boundary when overloaded', () => {
    const saturated = calculateKammFrictionCircle(8.0, -15.0, 4500, 1.45);
    assert.strictEqual(saturated.isSaturated, true);
    assert.strictEqual(saturated.gripUtilizationPct, 100);
    assert.strictEqual(saturated.tractionRegime, 'Saturated Friction Limit (Sliding / ABS-ESC Active)');
    assert.ok(saturated.resultantForceN <= saturated.fXMax * 1.02);
  });
});
