import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  capsule,
  chamferedShaft,
  extrudeProfile,
  roundedRectShape,
} from './parametricShapes';
import type { ChassisLayout } from './chassisLayout';

export interface AeroGeos {
  wingMainBlade: THREE.BufferGeometry;
  wingEndplates: THREE.BufferGeometry;
  wingDrsFlap: THREE.BufferGeometry;
  swanneckPylon: THREE.BufferGeometry;
  wingClevis: THREE.BufferGeometry;
  drsActuator: THREE.BufferGeometry;
  frontSplitter: THREE.BufferGeometry;
  splitterTieRod: THREE.BufferGeometry;
  diffuserFlap: THREE.BufferGeometry;
  rearDiffuser: THREE.BufferGeometry;
  rearExhaustTips: THREE.BufferGeometry;
  underbodyTrays: THREE.BufferGeometry;
  sideIntakeScoopL: THREE.BufferGeometry;
  sideIntakeScoopR: THREE.BufferGeometry;
}

/** Extrude along Z centred ONLY on extrusion thickness (keeps authored X/Y anchor coordinates intact). */
function extrudeAnchored(shape: THREE.Shape, depth: number, bevel = 0.003, curveSegments = 14): THREE.BufferGeometry {
  const inner = Math.max(0.001, depth - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: inner,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  g.translate(0, 0, -inner / 2);
  return g;
}

/** Match carbon weave millimeter scale on procedural aero (where carbonTexture.repeat = 96 for GLB 0..1 UVs). */
function cleanForMerge(g: THREE.BufferGeometry, uvScale = 0.05): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g.clone();
  if (!n.attributes.normal) n.computeVertexNormals();
  const pos = n.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) * uvScale;
    uvs[i * 2 + 1] = (pos.getZ(i) + pos.getY(i)) * uvScale;
  }
  const c = new THREE.BufferGeometry();
  c.setAttribute('position', pos);
  c.setAttribute('normal', n.attributes.normal);
  c.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  n.dispose();
  return c;
}

function mergeClean(parts: THREE.BufferGeometry[], uvScale = 0.05): THREE.BufferGeometry {
  const cleaned = parts.map((p) => cleanForMerge(p, uvScale));
  const merged = BufferGeometryUtils.mergeGeometries(cleaned, false);
  parts.forEach((p) => p.dispose());
  cleaned.forEach((p) => p.dispose());
  if (!merged) throw new Error('Failed to merge aero geometry');
  return merged;
}

function createAirfoilShape(chord: number, thickness: number, gurney = 0): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-chord / 2, 0);
  s.quadraticCurveTo(-chord * 0.22, thickness * 0.72, chord * 0.14, thickness * 0.36);
  s.lineTo(chord / 2, gurney);
  if (gurney > 0) s.lineTo(chord / 2, -thickness * 0.08);
  s.quadraticCurveTo(chord * 0.12, -thickness * 0.36, -chord * 0.22, -thickness * 0.26);
  s.closePath();
  return s;
}

function createEndplateGeo(xPos: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.20, -0.065);
  s.quadraticCurveTo(-0.21, 0.075, -0.13, 0.12);
  s.lineTo(0.18, 0.145);
  s.quadraticCurveTo(0.21, 0.045, 0.18, -0.075);
  s.lineTo(-0.08, -0.085);
  s.closePath();
  const g = extrudeAnchored(s, 0.012, 0.0025, 10);
  g.rotateY(Math.PI / 2);
  g.translate(xPos, 0.025, 0.02);
  return g;
}

function createHollowExhaustTip(xPos: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.036, -0.06),
    new THREE.Vector2(0.045, -0.06),
    new THREE.Vector2(0.045, 0.055),
    new THREE.Vector2(0.041, 0.062),
    new THREE.Vector2(0.035, 0.056),
    new THREE.Vector2(0.034, -0.06),
  ];
  const g = new THREE.LatheGeometry(pts, 28);
  g.rotateX(Math.PI / 2);
  g.translate(xPos, 0, 0);
  return g;
}

export function buildAeroGeometries(layout: ChassisLayout): AeroGeos {
  void layout;

  // 1. Rear wing main blade (anchored at [0, 1.34, 1.92] in AeroSurfaces; span 1.66 m)
  const rawBlade = extrudeProfile(createAirfoilShape(0.30, 0.044, 0.012), 1.66, 0.003, 18);
  rawBlade.rotateY(Math.PI / 2);
  const wingMainBlade = cleanForMerge(rawBlade, 0.05);
  rawBlade.dispose();

  const wingEndplates = mergeClean([createEndplateGeo(-0.835), createEndplateGeo(0.835)], 0.05);

  const rawFlap = extrudeProfile(createAirfoilShape(0.13, 0.022, 0.006), 1.62, 0.002, 14);
  rawFlap.rotateY(Math.PI / 2);
  const wingDrsFlap = cleanForMerge(rawFlap, 0.05);
  rawFlap.dispose();

  // 2. Forged billet swan-neck pylon (NO .center()! Anchored at [±0.34, 0.89, 1.66]).
  // Base buried cleanly into decklid (y=-0.06 -> world 0.83), arches over LE (y=+0.56 -> 1.45, z=+0.17 -> 1.83),
  // drops solidly INTO wing upper surface (y=+0.45 -> 1.34, z=+0.26 -> 1.92) — 0.000 mm gap!
  const pylonShape = new THREE.Shape();
  pylonShape.moveTo(-0.02, -0.06);
  pylonShape.bezierCurveTo(0.02, 0.14, 0.03, 0.36, 0.05, 0.50);
  pylonShape.quadraticCurveTo(0.10, 0.57, 0.22, 0.55);
  pylonShape.lineTo(0.285, 0.44);
  pylonShape.lineTo(0.215, 0.44);
  pylonShape.quadraticCurveTo(0.15, 0.51, 0.11, 0.45);
  pylonShape.bezierCurveTo(0.09, 0.33, 0.08, 0.12, 0.05, -0.06);
  pylonShape.closePath();
  const swanneckPylon = extrudeAnchored(pylonShape, 0.018, 0.003, 18);
  swanneckPylon.rotateY(-Math.PI / 2);

  // Top-mount machined clevis clamping straight onto main blade + decklid base foot
  const topClevis = extrudeProfile(roundedRectShape(0.034, 0.10, 0.006), 0.036, 0.003, 10);
  topClevis.rotateX(Math.PI / 2);
  topClevis.translate(0, 0.46, 0.25);
  const deckFoot = extrudeProfile(roundedRectShape(0.058, 0.12, 0.01), 0.024, 0.003, 10);
  deckFoot.rotateX(Math.PI / 2);
  deckFoot.translate(0, 0.04, 0.02);
  const wingClevis = mergeClean([topClevis, deckFoot], 0.08);

  // Integrated DRS actuator pod mounted between main blade trailing spine and flap hinge
  const podBody = capsule(0.016, 0.082, 14);
  podBody.rotateX(Math.PI / 2 + 0.24);
  const podMount = extrudeProfile(roundedRectShape(0.032, 0.052, 0.008), 0.042, 0.003, 10);
  podMount.translate(0, -0.014, -0.02);
  const drsActuator = mergeClean([podBody, podMount], 0.08);

  // 3. Contoured front splitter seated flush against nose chin (model.glb nose_z<-2.2 minY=0.228, nose_-2.2..-2.0 minY=0.202).
  const sp = new THREE.Shape();
  sp.moveTo(-0.88, 0.18);
  sp.lineTo(-0.90, -0.02);
  sp.quadraticCurveTo(-0.82, -0.18, -0.38, -0.22);
  sp.quadraticCurveTo(0, -0.23, 0.38, -0.22);
  sp.quadraticCurveTo(0.82, -0.18, 0.90, -0.02);
  sp.lineTo(0.88, 0.18);
  sp.closePath();
  const deck = extrudeAnchored(sp, 0.016, 0.004, 16);
  deck.rotateX(Math.PI / 2);
  const splitterParts: THREE.BufferGeometry[] = [deck];
  for (const side of [-1, 1]) {
    const end = new THREE.Shape();
    end.moveTo(-0.14, 0);
    end.lineTo(0.18, 0);
    end.lineTo(0.16, 0.072);
    end.quadraticCurveTo(0.04, 0.066, -0.14, 0.022);
    end.closePath();
    const g = extrudeAnchored(end, 0.01, 0.002, 10);
    g.rotateY(Math.PI / 2);
    g.translate(side * 0.885, 0.0, 0.02);
    splitterParts.push(g);
  }
  const frontSplitter = mergeClean(splitterParts, 0.05);

  const splitterTieRod = chamferedShaft(0.0045, 0.07, 0.001, 10);
  const diffuserFlap = extrudeProfile(roundedRectShape(0.22, 0.10, 0.015), 0.01, 0.002, 10);

  // 4. Contoured Venturi rear diffuser anchored flush inside rear bumper (rear z>1.95 minY=0.116, maxZ=2.144).
  const diffSide = new THREE.Shape();
  diffSide.moveTo(0, 0);
  diffSide.quadraticCurveTo(0.30, 0.015, 0.59, 0.115);
  diffSide.lineTo(0.59, 0.132);
  diffSide.quadraticCurveTo(0.30, 0.032, 0, 0.016);
  diffSide.closePath();
  const pan = extrudeAnchored(diffSide, 1.34, 0.003, 14);
  pan.rotateY(-Math.PI / 2);
  const diffParts: THREE.BufferGeometry[] = [pan];
  for (const sx of [-0.52, -0.18, 0.18, 0.52]) {
    const fin = new THREE.Shape();
    fin.moveTo(0.04, 0);
    fin.quadraticCurveTo(0.32, 0.018, 0.58, 0.105);
    fin.lineTo(0.58, 0.028);
    fin.lineTo(0.18, -0.014);
    fin.lineTo(0.04, -0.006);
    fin.closePath();
    const g = extrudeAnchored(fin, 0.012, 0.002, 10);
    g.rotateY(-Math.PI / 2);
    g.translate(sx, 0, 0);
    diffParts.push(g);
  }
  const rearDiffuser = mergeClean(diffParts, 0.05);

  // Twin center-exit GT3 RS hollow titanium exhaust tips nestled cleanly in rear valance
  const rearExhaustTips = mergeClean([createHollowExhaustTip(-0.068), createHollowExhaustTip(0.068)], 0.08);

  // 5. Flat underbody floor seated inside sill envelope
  const rawTray = extrudeProfile(roundedRectShape(1.42, 2.52, 0.06), 0.012, 0.003, 14);
  rawTray.rotateX(Math.PI / 2);
  const underbodyTrays = cleanForMerge(rawTray, 0.05);
  rawTray.dispose();

  // 6. Symmetric sculpted side intake scoops
  const mkScoop = (sign: number) => {
    const s = new THREE.Shape();
    s.moveTo(-0.08, -0.14);
    s.lineTo(0.08, -0.12);
    s.quadraticCurveTo(0.095, 0.02, 0.06, 0.14);
    s.lineTo(-0.08, 0.10);
    s.closePath();
    const g = extrudeAnchored(s, 0.045, 0.005, 10);
    g.rotateY(sign > 0 ? Math.PI / 2 : -Math.PI / 2);
    return cleanForMerge(g, 0.05);
  };

  return {
    wingMainBlade,
    wingEndplates,
    wingDrsFlap,
    swanneckPylon,
    wingClevis,
    drsActuator,
    frontSplitter,
    splitterTieRod,
    diffuserFlap,
    rearDiffuser,
    rearExhaustTips,
    underbodyTrays,
    sideIntakeScoopL: mkScoop(-1),
    sideIntakeScoopR: mkScoop(1),
  };
}
