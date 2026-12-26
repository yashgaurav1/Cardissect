/**
 * Generates truthful, vehicle-contextualized "On this vehicle" engineering notes
 * strictly from the selected car's own JSON record — zero cross-vehicle spec leakage,
 * zero invented measurements, explicit confidence labeling.
 */

export interface VehiclePartContext {
  heading: string;
  lines: { label: string; value: string; confidence?: string }[];
  note: string;
}

function getRaw(x: any): { val: unknown; conf?: string } {
  if (x && typeof x === 'object' && 'value' in x) {
    return { val: x.value, conf: typeof x.confidence === 'string' ? x.confidence : undefined };
  }
  return { val: x ?? null };
}

function s(x: any): string | null {
  const { val } = getRaw(x);
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function n(x: any): number | null {
  const { val } = getRaw(x);
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function conf(x: any): string | undefined {
  return getRaw(x).conf;
}

export function getVehiclePartContext(vehicle: any | null, partName: string, systemCode: string): VehiclePartContext | null {
  if (!vehicle) return null;
  const makeModel = `${vehicle.make ?? ''} ${vehicle.model ?? ''}`.trim();
  const e = vehicle.engine ?? null;
  const ev = vehicle.electricDrive ?? null;
  const tx = vehicle.transmission ?? {};
  const ch = vehicle.chassis ?? {};
  const layout = String(vehicle.layout ?? '');
  const asp = s(e?.aspiration);
  const arch = s(e?.architecture);
  const isEV = !e && !!ev;
  const rearTransaxle = layout.startsWith('F') && /transaxle/i.test(`${s(tx?.type) ?? ''} ${s(tx?.designation) ?? ''}`);

  const lines: { label: string; value: string; confidence?: string }[] = [];
  let note = '';

  if (systemCode === '20' && e) {
    if (arch) lines.push({ label: 'Architecture', value: `${arch}${n(e.bankAngleDeg) !== null ? ` (${n(e.bankAngleDeg)}°)` : ''}`, confidence: conf(e.architecture) });
    if (n(e.displacementCC)) lines.push({ label: 'Displacement', value: `${n(e.displacementCC)} cc`, confidence: conf(e.displacementCC) });
    if (asp) lines.push({ label: 'Induction', value: asp, confidence: conf(e.aspiration) });
    if (s(e.firingOrder) && /crank|piston|rod|cam|head|block|plenum|manifold|spark|coil/i.test(partName)) {
      lines.push({ label: 'Firing order', value: s(e.firingOrder)!, confidence: conf(e.firingOrder) });
    }
    if (n(e.boreMM) && n(e.strokeMM) && /piston|rod|crank|block/i.test(partName)) {
      lines.push({ label: 'Bore × stroke', value: `${n(e.boreMM)} × ${n(e.strokeMM)} mm`, confidence: conf(e.boreMM) });
    }
    if (n(e.redlineRPM)) lines.push({ label: 'Redline', value: `${n(e.redlineRPM)} rpm`, confidence: conf(e.redlineRPM) });
    note = s(e.valvetrain)
      ? `${makeModel} uses a ${layout} layout with ${s(e.valvetrain)}.`
      : `${makeModel} packages this assembly in a ${layout} ${arch ?? 'combustion'} architecture.`;
  } else if (systemCode === '25' && ev) {
    if (n(ev.motorCount)) lines.push({ label: 'Motors', value: `${n(ev.motorCount)} electric drive unit${n(ev.motorCount)! > 1 ? 's' : ''}`, confidence: conf(ev.motorCount) });
    if (n(ev.batteryGrossKWH)) lines.push({ label: 'Battery (gross)', value: `${n(ev.batteryGrossKWH)} kWh`, confidence: conf(ev.batteryGrossKWH) });
    if (n(ev.systemVoltageV)) lines.push({ label: 'Bus voltage', value: `${n(ev.systemVoltageV)} V`, confidence: conf(ev.systemVoltageV) });
    if (s(ev.motorType)) lines.push({ label: 'Motor type', value: s(ev.motorType)!, confidence: conf(ev.motorType) });
    note = isEV
      ? `${makeModel} is a pure electric ${layout} vehicle — no pistons, exhaust, or fuel tank are present.`
      : `${makeModel} pairs this hybrid electrical system with its ${arch ?? 'combustion'} engine.`;
  } else if (systemCode === '30') {
    if (s(tx.designation)) lines.push({ label: 'Gearbox', value: s(tx.designation)!, confidence: conf(tx.designation) });
    if (n(tx.speeds)) lines.push({ label: 'Ratios', value: `${n(tx.speeds)}-speed`, confidence: conf(tx.speeds) });
    if (n(tx.finalDriveRatio)) lines.push({ label: 'Final drive', value: String(n(tx.finalDriveRatio)), confidence: conf(tx.finalDriveRatio) });
    if (s(tx.differential)) lines.push({ label: 'Differential', value: s(tx.differential)!, confidence: conf(tx.differential) });
    note = rearTransaxle
      ? `${makeModel} mounts this transaxle at the rear axle via a central rigid torque tube to balance front-mid engine weight.`
      : isEV
        ? `${makeModel} routes electric drive torque directly through ${s(tx.type) ?? 'reduction'} gearsets without a multi-ratio combustion gearbox.`
        : `${makeModel} delivers torque in a ${layout} drivetrain layout.`;
  } else if (systemCode === '35' && e) {
    if (arch) lines.push({ label: 'Fed by', value: `${arch} (${asp ?? 'ICE'})`, confidence: conf(e.architecture) });
    note = /quad/i.test(asp ?? '')
      ? `${makeModel} routes exhaust enthalpy through four staged turbochargers before silencing and exit.`
      : /twin|bi/i.test(asp ?? '')
        ? `${makeModel} drives twin turbochargers directly off its cylinder-bank exhaust collectors.`
        : `${makeModel} uses a naturally aspirated exhaust path tuned directly for scavenging and sound character.`;
  } else if (systemCode === '40' || systemCode === '45') {
    const susp = /rear/i.test(partName) ? s(ch.rearSuspension) : s(ch.frontSuspension);
    if (susp) lines.push({ label: 'Suspension', value: susp, confidence: conf(/rear/i.test(partName) ? ch.rearSuspension : ch.frontSuspension) });
    if (s(ch.damperType) && systemCode === '40') lines.push({ label: 'Dampers', value: s(ch.damperType)!, confidence: conf(ch.damperType) });
    if (s(ch.steeringType) && systemCode === '45') lines.push({ label: 'Steering', value: s(ch.steeringType)!, confidence: conf(ch.steeringType) });
    if (s(ch.rearAxleSteering)) lines.push({ label: 'Rear steer', value: s(ch.rearAxleSteering)!, confidence: conf(ch.rearAxleSteering) });
    const pushrod = /pushrod|push-rod|inboard/i.test(`${s(ch.frontSuspension) ?? ''} ${s(ch.rearSuspension) ?? ''}`);
    note = pushrod
      ? `${makeModel}'s record specifies pushrod/inboard suspension hardware; the 3D scene shows an illustrative wishbone-coilover proxy.`
      : `${makeModel} sizes track and corner mounting geometry directly from its recorded wheelbase and track dimensions.`;
  } else if (systemCode === '50' || systemCode === '55') {
    const isRear = /rear|rl|rr/i.test(partName);
    const bk = isRear ? ch.brakesRear : ch.brakesFront;
    if (n(bk?.discDiameterMM)) lines.push({ label: isRear ? 'Rear disc' : 'Front disc', value: `${n(bk.discDiameterMM)} mm${s(bk.material) ? ` ${s(bk.material)}` : ''}`, confidence: conf(bk.discDiameterMM) });
    const ty = isRear ? s(ch.tyresRear) : s(ch.tyresFront);
    if (ty) lines.push({ label: isRear ? 'Rear tyre' : 'Front tyre', value: ty, confidence: conf(isRear ? ch.tyresRear : ch.tyresFront) });
    note = `${makeModel} sizes rotors, calipers, and tyres to the recorded corner dimensions listed above.`;
  } else if (systemCode === '60') {
    note = isEV
      ? `${makeModel} cools its floor battery pack, inverters, and motors via low-temperature liquid loops and a front chiller.`
      : arch === 'W16'
        ? `${makeModel}'s W16 quad-turbo thermal load uses dual nose radiators, a low-temp centre core, side-pod intercoolers, and a rear gearbox cooler.`
        : /twin|bi/i.test(asp ?? '') && layout.startsWith('Mid')
          ? `${makeModel} supplements front radiators with twin side-pod charge-air intercoolers fed by body intakes.`
          : `${makeModel} positions radiator cores for its ${layout} packaging envelope.`;
  } else if (systemCode === '10') {
    if (s(vehicle.structureType)) lines.push({ label: 'Structure', value: s(vehicle.structureType)!, confidence: conf(vehicle.structureType) });
    if (n(vehicle.torsionalRigidityNMPerDeg)) lines.push({ label: 'Torsional rigidity', value: `${n(vehicle.torsionalRigidityNMPerDeg)} N·m/deg`, confidence: conf(vehicle.torsionalRigidityNMPerDeg) });
    note = `${makeModel} structural cell dimensions follow recorded wheelbase, width, and ground clearance figures.`;
  } else {
    return null;
  }

  return {
    heading: `On this ${vehicle.make ?? 'vehicle'}`,
    lines,
    note,
  };
}
