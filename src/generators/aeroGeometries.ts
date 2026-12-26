import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  capsule,
  chamferedShaft,
  extrudeProfile,
  roundedRectShape,
  tubeThrough,
} from './parametricShapes';
import type { ChassisLayout } from './chassisLayout';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface AeroGeos {
  wingMainBlade: THREE.BufferGeometry;
  wingDrsFlap: THREE.BufferGeometry;
  swanneckPylon: THREE.BufferGeometry;
  drsActuator: THREE.BufferGeometry;
  frontSplitter: THREE.BufferGeometry;
  diffuserFlap: THREE.BufferGeometry;
  rearDiffuser: THREE.BufferGeometry;
  underbodyTrays: THREE.BufferGeometry;
  sideIntakeScoop: THREE.BufferGeometry;
}

/** Cambered aerofoil 2D cross section along Z (chord 0.32m, thickness 0.04m). */
function createAirfoilShape(chord: number, thickness: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-chord / 2, 0);
  // Upper camber surface
  s.quadraticCurveTo(-chord * 0.15, thickness * 0.9, chord * 0.2, thickness * 0.4);
  s.lineTo(chord / 2, 0);
  // Lower pressure surface
  s.quadraticCurveTo(chord * 0.1, -thickness * 0.3, -chord * 0.2, -thickness * 0.2);
  s.closePath();
  return s;
}

export function buildAeroGeometries(layout: ChassisLayout): AeroGeos {
  const fz = layout.frontAxleZ;
  const rz = layout.rearAxleZ;

  // Swan-neck rear wing main blade (span 1.62m, cambered foil)
  const mainFoil = createAirfoilShape(0.34, 0.048);
  const wingMainBlade = extrudeProfile(mainFoil, 1.62, 0.003, 16);
  // Rotate so chord aligns with Z and span along X
  wingMainBlade.rotateY(Math.PI / 2);

  // Active DRS upper flap (span 1.58m, chord 0.14m)
  const flapFoil = createAirfoilShape(0.14, 0.024);
  const wingDrsFlap = extrudeProfile(flapFoil, 1.58, 0.002, 16);
  wingDrsFlap.rotateY(Math.PI / 2);

  // Billet aluminum swan-neck pylons grounded down to the rear chassis cross-brace
  const pylonCurve = [
    v(0, -0.56, 0.13),
    v(0, -0.18, 0.01),
    v(0, 0.25, -0.05),
    v(0, 0.52, 0.02),
    v(0, 0.58, 0.14),
  ];
  const swanneckPylon = tubeThrough(pylonCurve, 0.018, 24, 8);

  // DRS electro-hydraulic actuator ram
  const drsActuator = capsule(0.016, 0.09, 14);

  // Carbon front splitter undertray tucked cleanly to body nose width
  const splitterShape = roundedRectShape(1.66, 0.48, 0.16);
  const frontSplitter = extrudeProfile(splitterShape, 0.02, 0.004, 18);
  frontSplitter.rotateX(Math.PI / 2);

  // Active front underfloor diffuser flaps
  const flapShape = roundedRectShape(0.24, 0.12, 0.015);
  const diffuserFlap = extrudeProfile(flapShape, 0.012, 0.002);

  // Multi-channel carbon rear diffuser with 4 vertical aero strakes
  const diffuserBase = roundedRectShape(1.48, 0.72, 0.04);
  const basePlate = extrudeProfile(diffuserBase, 0.02, 0.004, 16);
  basePlate.rotateX(Math.PI / 2 + 0.18);
  const strakeGeos: THREE.BufferGeometry[] = [basePlate.index ? basePlate.toNonIndexed() : basePlate.clone()];
  for (const sx of [-0.52, -0.18, 0.18, 0.52]) {
    const fin = new THREE.Shape();
    fin.moveTo(-0.32, 0);
    fin.lineTo(0.32, 0);
    fin.lineTo(0.30, 0.085);
    fin.lineTo(-0.28, 0.02);
    fin.closePath();
    const g = extrudeProfile(fin, 0.014, 0.002, 8);
    g.rotateY(Math.PI / 2);
    g.rotateX(0.18);
    g.translate(sx, -0.04, 0.02);
    strakeGeos.push(g.index ? g.toNonIndexed() : g);
  }
  const cleanStrakes = strakeGeos.map((g) => {
    if (!g.attributes.normal) g.computeVertexNormals();
    const c = new THREE.BufferGeometry();
    c.setAttribute('position', g.attributes.position);
    c.setAttribute('normal', g.attributes.normal);
    return c;
  });
  const rearDiffuser = BufferGeometryUtils.mergeGeometries(cleanStrakes, false);
  basePlate.dispose();
  strakeGeos.forEach((g) => g.dispose());
  cleanStrakes.forEach((g) => g.dispose());

  // Fully enclosed smooth flat underbody aero trays
  const trayShape = roundedRectShape(1.68, 2.1, 0.06);
  const underbodyTrays = extrudeProfile(trayShape, 0.015, 0.003, 16);
  underbodyTrays.rotateX(Math.PI / 2);

  // Side dynamic induction air scoop duct
  const scoopShape = roundedRectShape(0.18, 0.32, 0.03);
  const sideIntakeScoop = extrudeProfile(scoopShape, 0.08, 0.005);

  return {
    wingMainBlade,
    wingDrsFlap,
    swanneckPylon,
    drsActuator,
    frontSplitter,
    diffuserFlap,
    rearDiffuser,
    underbodyTrays,
    sideIntakeScoop,
  };
}
