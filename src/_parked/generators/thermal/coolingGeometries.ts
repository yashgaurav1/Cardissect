import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  roundedRectShape,
  extrudeProfile,
  chamferedShaft,
  capsule,
  tubeThrough,
  radiatorFrame,
  corrugatedCore,
} from '../parametricShapes';
import type { ChassisLayout } from '../chassisLayout';

/**
 * Procedural synthesizers for Porsche 911 GT3 RS (992) Cooling System (System 60).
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
 * 60-10-C-central-racing-radiator:
 * Large single central racing radiator core angled in the nose (~30° rake).
 * Features cast aluminum end tanks, reinforced perimeter frame, corrugated cooling fins,
 * and high-pressure hose inlet/outlet spigots.
 */
export function generateCentralRadiator(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Main perimeter aluminum frame: 680 mm wide x 380 mm high x 50 mm thick
  const frame = radiatorFrame(0.68, 0.38, 0.05);
  geos.push(cleanForMerge(frame));

  // Central corrugated cooling matrix
  const core = corrugatedCore(0.61, 0.31, 0.045, 0.012);
  geos.push(cleanForMerge(core));

  // Left & right cast aluminum end tanks
  const tankShape = roundedRectShape(0.06, 0.36, 0.02);
  const leftTank = extrudeProfile(tankShape, 0.065, 0.006);
  leftTank.translate(-0.34, 0, 0);
  geos.push(cleanForMerge(leftTank));

  const rightTank = extrudeProfile(tankShape, 0.065, 0.006);
  rightTank.translate(0.34, 0, 0);
  geos.push(cleanForMerge(rightTank));

  // Inlet & outlet hose spigots (lathe with hose barb retention bead)
  const spigotPts = [
    new THREE.Vector2(0, -0.04),
    new THREE.Vector2(0.022, -0.04),
    new THREE.Vector2(0.022, 0.02),
    new THREE.Vector2(0.025, 0.028),
    new THREE.Vector2(0.022, 0.034),
    new THREE.Vector2(0.022, 0.04),
    new THREE.Vector2(0, 0.04),
  ];
  const inletSpigot = new THREE.LatheGeometry(spigotPts, 16);
  inletSpigot.rotateZ(Math.PI / 2);
  inletSpigot.translate(-0.35, 0.12, 0.03);
  geos.push(cleanForMerge(inletSpigot));

  const outletSpigot = inletSpigot.clone();
  outletSpigot.translate(0.70, -0.24, 0);
  geos.push(cleanForMerge(outletSpigot));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 60-12-C-carbon-radiator-air-duct:
 * Carbon fiber extraction shroud and hood duct.
 * Directs high-temperature cooling air discharged from central radiator
 * upward through the deep nostril louvres in the CFRP front lid.
 */
export function generateRadiatorAirDuct(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Duct outer frame (flared funnel geometry)
  const outerShape = roundedRectShape(0.74, 0.44, 0.04);
  const innerHole = roundedRectShape(0.66, 0.36, 0.025);
  outerShape.holes.push(new THREE.Path(innerHole.getPoints(16)));
  const ductBody = extrudeProfile(outerShape, 0.16, 0.008);
  geos.push(cleanForMerge(ductBody));

  // Central aerodynamic splitter blade separating left/right exhaust flows
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(-0.006, -0.17);
  splitterShape.lineTo(0.006, -0.17);
  splitterShape.lineTo(0.008, 0.17);
  splitterShape.lineTo(-0.008, 0.17);
  splitterShape.closePath();
  const splitter = extrudeProfile(splitterShape, 0.15, 0.003);
  geos.push(cleanForMerge(splitter));

  // Carbon mounting perimeter flange with corner fastening bosses
  const flangeShape = roundedRectShape(0.78, 0.48, 0.05);
  const flangeHole = roundedRectShape(0.72, 0.42, 0.035);
  flangeShape.holes.push(new THREE.Path(flangeHole.getPoints(16)));
  const flange = extrudeProfile(flangeShape, 0.012, 0.003);
  flange.translate(0, 0, -0.075);
  geos.push(cleanForMerge(flange));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 60-15-L/R-hood-air-guide-fins:
 * Hood and roof aerodynamic air guide fins.
 * Mounted along hood nostrils and roof channels to divert hot expelled air
 * outward, preventing thermal ingestion into rear decklid engine intakes.
 */
export function generateHoodAirGuideFin(isLeft: boolean): THREE.BufferGeometry {
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.015, 0.035, 0.04, 0.048);
  finShape.lineTo(0.42, 0.018);
  finShape.quadraticCurveTo(0.38, 0.004, 0.35, 0);
  finShape.closePath();

  const fin = extrudeProfile(finShape, 0.012, 0.002);
  if (!isLeft) fin.scale(-1, 1, 1);
  fin.computeBoundingBox();
  return fin;
}

/**
 * 60-20-L/R-auxiliary-oil-cooler:
 * Auxiliary oil cooler / heat exchanger located in front wheel-arch bays.
 * Keeps transmission and engine lubricants within optimal operating window.
 */
export function generateAuxiliaryOilCooler(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Cooler frame: 260 mm x 220 mm x 45 mm
  const frame = radiatorFrame(0.26, 0.22, 0.045);
  geos.push(cleanForMerge(frame));

  // Corrugated matrix
  const core = corrugatedCore(0.21, 0.17, 0.04, 0.01);
  geos.push(cleanForMerge(core));

  // End tanks with AN-10 motorsport threaded fittings
  const tankShape = roundedRectShape(0.04, 0.20, 0.015);
  const tank = extrudeProfile(tankShape, 0.05, 0.005);
  tank.translate(-0.13, 0, 0);
  geos.push(cleanForMerge(tank));

  const tankR = tank.clone();
  tankR.translate(0.26, 0, 0);
  geos.push(cleanForMerge(tankR));

  // AN fitting bosses (lathe)
  const fitting = chamferedShaft(0.014, 0.035, 0.003, 16);
  fitting.rotateZ(Math.PI / 2);
  fitting.translate(-0.14, 0.06, 0);
  geos.push(cleanForMerge(fitting));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 60-30-L/R-electric-cooling-fan:
 * High-flow brushless electric fan with aerodynamic stator ring,
 * central sealed motor housing, and 7 curved aerodynamic impeller blades.
 */
export function generateElectricCoolingFan(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Outer cylindrical shroud ring with aerodynamic bellmouth lip (lathe)
  const shroudPts = [
    new THREE.Vector2(0.145, -0.025),
    new THREE.Vector2(0.155, -0.025),
    new THREE.Vector2(0.158, -0.018),
    new THREE.Vector2(0.155, 0.018),
    new THREE.Vector2(0.162, 0.025),
    new THREE.Vector2(0.148, 0.025),
    new THREE.Vector2(0.145, 0.018),
  ];
  const shroud = new THREE.LatheGeometry(shroudPts, 28);
  geos.push(cleanForMerge(shroud));

  // Central motor hub
  const hub = chamferedShaft(0.045, 0.042, 0.004, 20);
  geos.push(cleanForMerge(hub));

  // 7 curved aerodynamic impeller blades
  const bladeCount = 7;
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(0.035, 0.015, 0.098, 0.012);
  bladeShape.lineTo(0.092, -0.018);
  bladeShape.quadraticCurveTo(0.035, -0.008, 0, -0.006);
  bladeShape.closePath();

  const baseBlade = extrudeProfile(bladeShape, 0.004, 0.001);
  baseBlade.rotateX(0.28); // blade pitch angle

  for (let i = 0; i < bladeCount; i++) {
    const angle = (i * Math.PI * 2) / bladeCount;
    const b = baseBlade.clone();
    b.translate(0.042, 0, 0);
    b.rotateY(angle);
    geos.push(cleanForMerge(b));
  }

  // 3 stator support struts connecting hub to shroud
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.3;
    const strut = chamferedShaft(0.004, 0.10, 0.001, 8);
    strut.rotateZ(Math.PI / 2);
    strut.translate(0.095, 0, -0.015);
    strut.rotateY(angle);
    geos.push(cleanForMerge(strut));
  }

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 60-40-C-coolant-expansion-tank:
 * Pressurized composite coolant header expansion tank.
 * Features translucent multi-chamber capsule, pressure relief cap,
 * and overflow return barb.
 */
export function generateExpansionTank(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Main pressure capsule reservoir
  const tank = capsule(0.08, 0.22, 24);
  geos.push(cleanForMerge(tank));

  // Top neck & knurled pressure relief cap
  const neck = chamferedShaft(0.028, 0.03, 0.003, 16);
  neck.translate(0, 0.12, 0);
  geos.push(cleanForMerge(neck));

  const cap = chamferedShaft(0.035, 0.018, 0.004, 20);
  cap.translate(0, 0.14, 0);
  geos.push(cleanForMerge(cap));

  // Side return spigot
  const spigot = chamferedShaft(0.01, 0.04, 0.002, 12);
  spigot.rotateZ(Math.PI / 2);
  spigot.translate(0.08, 0.04, 0);
  geos.push(cleanForMerge(spigot));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}

/**
 * 60-50-L/R-coolant-tunnel-pipe:
 * Underfloor aluminum coolant conduits routing between the front central radiator
 * and the rear engine block through the chassis center tunnel.
 */
export function generateCoolantPipe(isFeed: boolean, layout: ChassisLayout): THREE.BufferGeometry {
  const fz = layout.frontAxleZ;
  const rz = layout.rearAxleZ;
  const eng = layout.engineOrigin;
  const radZ = fz - 0.42;

  const sign = isFeed ? 1 : -1;
  const pts = [
    new THREE.Vector3(sign * 0.18, 0.32, radZ + 0.05),
    new THREE.Vector3(sign * 0.22, 0.17, fz + 0.35),
    new THREE.Vector3(sign * 0.15, 0.17, 0),
    new THREE.Vector3(sign * 0.12, 0.17, rz - 0.4),
    new THREE.Vector3(sign * 0.08, eng[1] + 0.05, rz - 0.05),
  ];

  return tubeThrough(pts, 0.018, 32, 8);
}

/**
 * 60-60-C-water-pump-mechanical:
 * Mechanical centrifugal water pump assembly mounted to front of engine block.
 * Features volute scroll housing, impeller shaft, and multi-rib drive pulley.
 */
export function generateWaterPump(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];

  // Volute casing: offset scroll chamber (lathe)
  const volutePts = [
    new THREE.Vector2(0, -0.04),
    new THREE.Vector2(0.065, -0.04),
    new THREE.Vector2(0.072, -0.02),
    new THREE.Vector2(0.068, 0.02),
    new THREE.Vector2(0.045, 0.04),
    new THREE.Vector2(0, 0.04),
  ];
  const volute = new THREE.LatheGeometry(volutePts, 20);
  geos.push(cleanForMerge(volute));

  // Front pulley hub and serpentine belt pulley with outer flanges
  const pulleyPts = [
    new THREE.Vector2(0.02, -0.02),
    new THREE.Vector2(0.058, -0.02),
    new THREE.Vector2(0.062, -0.015),
    new THREE.Vector2(0.054, -0.012),
    new THREE.Vector2(0.054, 0.012),
    new THREE.Vector2(0.062, 0.015),
    new THREE.Vector2(0.058, 0.02),
    new THREE.Vector2(0.02, 0.02),
  ];
  const pulley = new THREE.LatheGeometry(pulleyPts, 24);
  pulley.translate(0, 0.055, 0);
  geos.push(cleanForMerge(pulley));

  // Outlet connection spout
  const spout = chamferedShaft(0.022, 0.05, 0.003, 16);
  spout.rotateZ(Math.PI / 2);
  spout.translate(0.065, -0.01, 0);
  geos.push(cleanForMerge(spout));

  const merged = BufferGeometryUtils.mergeGeometries(geos, false);
  merged.computeBoundingBox();
  return merged;
}
