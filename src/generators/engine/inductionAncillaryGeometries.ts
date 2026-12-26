import * as THREE from 'three';
import { capsule, chamferedShaft, extrudeProfile, roundedRectShape, trumpet } from '../parametricShapes';

export interface InductionParams {
  borePitch: number;
}

/** Dual-Resonance Carbon Intake Plenum Chamber */
export function generateIntakePlenum(p: InductionParams): THREE.BufferGeometry {
  const g = capsule(0.065, p.borePitch * 3 + 0.12, 24);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Resonance Flap Switching Valve */
export function generateResonanceValve(): THREE.BufferGeometry {
  const s = roundedRectShape(0.045, 0.045, 0.008);
  return extrudeProfile(s, 0.012, 0.002, 10);
}

/** Carbon Air Filter Enclosure */
export function generateAirbox(p: InductionParams): THREE.BufferGeometry {
  const s = roundedRectShape(0.24, 0.16, 0.03);
  return extrudeProfile(s, p.borePitch * 2.2, 0.006, 12);
}

/** High-Flow Conical Sports Air Filter Element */
export function generateAirFilter(): THREE.BufferGeometry {
  const g = trumpet(0.04, 0.065, 0.14, 18);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Direct Injection High-Pressure Fuel Rail */
export function generateFuelRail(p: InductionParams): THREE.BufferGeometry {
  const g = chamferedShaft(0.009, p.borePitch * 2.8, 0.002, 14);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Cam-Driven High-Pressure Fuel Pump (250 bar) */
export function generateHighPressurePump(): THREE.BufferGeometry {
  return chamferedShaft(0.028, 0.08, 0.003, 16);
}

/** Individual Throttle Body (ITB) */
export function generateThrottleBody(): THREE.BufferGeometry {
  return chamferedShaft(0.026, 0.045, 0.003, 18);
}

/** High-Pressure Direct Fuel Injector */
export function generateFuelInjector(): THREE.BufferGeometry {
  return chamferedShaft(0.007, 0.05, 0.001, 12);
}

/** External Lightweight Dry-Sump Oil Reservoir */
export function generateOilTank(): THREE.BufferGeometry {
  return capsule(0.085, 0.32, 22);
}

/** Multi-Stage Crankcase Oil Scavenge Pump Unit */
export function generateScavengePump(): THREE.BufferGeometry {
  const s = roundedRectShape(0.07, 0.06, 0.012);
  return extrudeProfile(s, 0.18, 0.004, 10);
}

/** Centrifugal Crankcase Oil-Air Separator */
export function generateOilSeparator(): THREE.BufferGeometry {
  return capsule(0.045, 0.12, 16);
}

/** High-Torque Reduction Gear Starter Motor */
export function generateStarterMotor(): THREE.BufferGeometry {
  const g = chamferedShaft(0.042, 0.13, 0.004, 18);
  g.rotateX(Math.PI / 2);
  return g;
}

/** High-Output Compact 14V Alternator */
export function generateAlternator(): THREE.BufferGeometry {
  const g = chamferedShaft(0.052, 0.12, 0.004, 20);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Lightweight Scroll A/C Compressor */
export function generateAcCompressor(): THREE.BufferGeometry {
  const g = chamferedShaft(0.048, 0.13, 0.004, 18);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Hydraulic Active Dynamic Engine Mount */
export function generateEngineMount(): THREE.BufferGeometry {
  const s = roundedRectShape(0.075, 0.055, 0.012);
  return extrudeProfile(s, 0.065, 0.003, 12);
}

/** Iridium-Tipped High-Heat Spark Plug */
export function generateSparkPlug(): THREE.BufferGeometry {
  return chamferedShaft(0.006, 0.055, 0.001, 10);
}

/** Direct-Mount Pencil Ignition Coil */
export function generateIgnitionCoil(): THREE.BufferGeometry {
  return chamferedShaft(0.012, 0.065, 0.002, 12);
}
