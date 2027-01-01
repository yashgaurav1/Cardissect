import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  roundedRectShape,
  extrudeProfile,
  chamferedShaft,
  capsule,
  tubeThrough,
} from '../parametricShapes';
import type { ChassisLayout } from '../chassisLayout';

/**
 * Procedural synthesizers for Porsche 911 GT3 RS (992) Fuel System (System 70).
 * All geometries are pure BufferGeometry constructed from lathe, extrude, and tube curves.
 * Zero box or plain cylinder primitives.
 */

function cleanForMerge(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = g.index ? g.toNonIndexed() : g.clone();
  if (!nonIndexed.attributes.normal) nonIndexed.computeVertexNormals();
  const clean = new THREE.BufferGeometry();
  clean.setAttribute('position', nonIndexed.attributes.position);
  clean.setAttribute('normal', nonIndexed.attributes.normal);
  return clean;
}

/**
 * 70-10-C-fuel-tank-composite:
 * 64-litre lightweight blow-moulded composite fuel cell.
 * Positioned in the lower chassis bay behind the front axle.
 * Features contoured shell with lower anti-surge sump well, reinforcement ribs,
 * and aluminum chassis cradle mounting lugs.
 */
export function generateFuelTank(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Main contoured fuel cell body: 680 mm wide x 340 mm high x 380 mm long
  const tankShape = roundedRectShape(0.68, 0.34, 0.07);
  const tankBody = extrudeProfile(tankShape, 0.38, 0.025, 16);
  geos.push(cleanForMerge(tankBody));

  // Lower anti-surge collector sump well
  const sumpShape = roundedRectShape(0.24, 0.20, 0.04);
  const sump = extrudeProfile(sumpShape, 0.06, 0.01, 12);
  sump.translate(0, -0.19, 0);
  geos.push(cleanForMerge(sump));

  // Top module mounting collar rings (for fuel pump and level sender)
  const collar1 = chamferedShaft(0.08, 0.02, 0.003, 20);
  collar1.translate(0.12, 0.17, 0);
  geos.push(cleanForMerge(collar1));

  const collar2 = chamferedShaft(0.045, 0.018, 0.002, 16);
  collar2.translate(-0.14, 0.17, 0);
  geos.push(cleanForMerge(collar2));

  // 4 aluminum chassis mounting cradle lugs with elastomer isolation bushings
  const lugShape = roundedRectShape(0.04, 0.025, 0.006);
  const lugPositions = [
    [-0.34, -0.12, -0.16],
    [-0.34, -0.12, 0.16],
    [0.34, -0.12, -0.16],
    [0.34, -0.12, 0.16],
  ];
  for (const [x, y, z] of lugPositions) {
    const lug = extrudeProfile(lugShape, 0.03, 0.003);
    lug.translate(x, y, z);
    geos.push(cleanForMerge(lug));
  }

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 70-20-C-internal-fuel-pump-module:
 * High-flow internal swirl-pot lift pump assembly.
 * Mounted through the top right aperture of the fuel cell.
 * Features circular bolt flange, electric motor canister, high-pressure outlet fitting,
 * and electrical bulkhead connector.
 */
export function generateFuelPumpModule(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Top circular mounting flange ring (lathe)
  const flangePts = [
    new THREE.Vector2(0.035, -0.008),
    new THREE.Vector2(0.078, -0.008),
    new THREE.Vector2(0.082, -0.004),
    new THREE.Vector2(0.082, 0.006),
    new THREE.Vector2(0.076, 0.008),
    new THREE.Vector2(0.035, 0.008),
  ];
  const flange = new THREE.LatheGeometry(flangePts, 24);
  geos.push(cleanForMerge(flange));

  // Cylindrical pump canister / motor body
  const body = chamferedShaft(0.042, 0.18, 0.005, 20);
  body.translate(0, -0.09, 0);
  geos.push(cleanForMerge(body));

  // High-pressure outlet elbow fitting
  const outlet = chamferedShaft(0.012, 0.035, 0.002, 12);
  outlet.rotateZ(Math.PI / 2);
  outlet.translate(0.035, 0.02, 0);
  geos.push(cleanForMerge(outlet));

  // Electrical connector boss
  const connShape = roundedRectShape(0.022, 0.016, 0.003);
  const conn = extrudeProfile(connShape, 0.025, 0.002);
  conn.translate(-0.03, 0.02, 0);
  geos.push(cleanForMerge(conn));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 70-30-R-fuel-filler-neck-cap:
 * Motorsport quick-fill filler neck assembly.
 * Routes from right front wing filler flap down to the fuel cell top inlet.
 * Features angled aluminum pipe and quarter-turn motorsport dry-break cap.
 */
export function generateFillerNeck(layout: ChassisLayout): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const fz = layout.frontAxleZ;

  // Angled filler neck pipe running from right wing to fuel cell
  const pts = [
    new THREE.Vector3(0.28, 0.48, fz + 0.42),
    new THREE.Vector3(0.55, 0.62, fz + 0.40),
    new THREE.Vector3(0.72, 0.74, fz + 0.38),
  ];
  const pipe = tubeThrough(pts, 0.026, 24, 8);
  geos.push(cleanForMerge(pipe));

  // Motorsport dry-break filler cap at wing surface
  const capPts = [
    new THREE.Vector2(0, -0.01),
    new THREE.Vector2(0.045, -0.01),
    new THREE.Vector2(0.048, -0.004),
    new THREE.Vector2(0.046, 0.012),
    new THREE.Vector2(0.038, 0.015),
    new THREE.Vector2(0, 0.015),
  ];
  const cap = new THREE.LatheGeometry(capPts, 24);
  cap.rotateZ(-0.4);
  cap.translate(0.73, 0.75, fz + 0.38);
  geos.push(cleanForMerge(cap));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 70-40-C-fuel-level-sender-unit:
 * Solid-state acoustic fuel level sender unit.
 * Features aluminum mounting flange and vertical sensing guide probe.
 */
export function generateLevelSender(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Top mounting flange (lathe)
  const flange = chamferedShaft(0.038, 0.012, 0.002, 18);
  geos.push(cleanForMerge(flange));

  // Vertical sensing probe shaft
  const probe = chamferedShaft(0.010, 0.24, 0.002, 12);
  probe.translate(0, -0.12, 0);
  geos.push(cleanForMerge(probe));

  // Float bobbin collar (lathe)
  const bobbin = chamferedShaft(0.022, 0.025, 0.003, 16);
  bobbin.translate(0, -0.08, 0);
  geos.push(cleanForMerge(bobbin));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 70-50-C-fuel-tank-vent-evap-valve:
 * Rollover safety vent and EVAP pressure valve.
 * Dual-stage valve housing with breather nipple.
 */
export function generateVentValve(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Valve body (lathe)
  const valve = chamferedShaft(0.024, 0.055, 0.004, 16);
  geos.push(cleanForMerge(valve));

  // Breather barb fitting
  const barb = chamferedShaft(0.008, 0.025, 0.001, 10);
  barb.rotateZ(Math.PI / 2);
  barb.translate(0.025, 0.015, 0);
  geos.push(cleanForMerge(barb));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 70-60-C-carbon-evap-canister:
 * Activated carbon evaporative emission purge canister.
 * Features composite canister body, solenoid purge valve, and retention strap.
 */
export function generateEvapCanister(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Cylindrical canister body
  const body = capsule(0.052, 0.17, 20);
  geos.push(cleanForMerge(body));

  // Purge solenoid valve cap
  const solenoid = chamferedShaft(0.018, 0.035, 0.002, 14);
  solenoid.translate(0, 0.10, 0);
  geos.push(cleanForMerge(solenoid));

  // Dual vapor line nipples
  const nipple1 = chamferedShaft(0.007, 0.025, 0.001, 10);
  nipple1.rotateZ(Math.PI / 2);
  nipple1.translate(0.028, 0.09, 0);
  geos.push(cleanForMerge(nipple1));

  const nipple2 = nipple1.clone();
  nipple2.translate(0, -0.02, 0.02);
  geos.push(cleanForMerge(nipple2));

  // Mounting bracket retention strap
  const strapShape = roundedRectShape(0.12, 0.018, 0.004);
  const strap = extrudeProfile(strapShape, 0.004, 0.001);
  strap.translate(0, 0, 0);
  geos.push(cleanForMerge(strap));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 70-70-L/R-fuel-line:
 * Stainless steel armored high-pressure fuel delivery and return lines.
 * Routes along the chassis floor tunnel between front fuel cell and rear engine.
 */
export function generateFuelLine(isFeed: boolean, layout: ChassisLayout): THREE.BufferGeometry {
  const fz = layout.frontAxleZ;
  const rz = layout.rearAxleZ;
  const eng = layout.engineOrigin;

  const sign = isFeed ? 1 : -1;
  const radius = isFeed ? 0.007 : 0.005;

  const pts = [
    new THREE.Vector3(sign * 0.12, 0.42, fz + 0.45),
    new THREE.Vector3(sign * 0.08, 0.20, fz + 0.60),
    new THREE.Vector3(sign * 0.06, 0.20, 0),
    new THREE.Vector3(sign * 0.06, 0.22, rz - 0.20),
    new THREE.Vector3(sign * 0.05, eng[1] + 0.18, eng[2] + 0.10),
  ];

  return tubeThrough(pts, radius, 32, 6);
}

/**
 * 70-80-C-inline-micro-fuel-filter:
 * High-pressure 10-micron inline fuel filter.
 * Billet aluminum cylindrical canister with threaded end-caps and mounting clamp.
 */
export function generateFuelFilter(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Filter canister body (lathe)
  const bodyPts = [
    new THREE.Vector2(0, -0.045),
    new THREE.Vector2(0.012, -0.045),
    new THREE.Vector2(0.026, -0.035),
    new THREE.Vector2(0.028, 0),
    new THREE.Vector2(0.026, 0.035),
    new THREE.Vector2(0.012, 0.045),
    new THREE.Vector2(0, 0.045),
  ];
  const body = new THREE.LatheGeometry(bodyPts, 20);
  geos.push(cleanForMerge(body));

  // Mounting clamp bracket
  const clampShape = roundedRectShape(0.068, 0.022, 0.005);
  const clamp = extrudeProfile(clampShape, 0.005, 0.001);
  clamp.translate(0, 0, -0.025);
  geos.push(cleanForMerge(clamp));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}
