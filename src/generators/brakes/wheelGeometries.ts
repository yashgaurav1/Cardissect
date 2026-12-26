import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Procedural synthesizers for Porsche 911 GT3 RS (992) Wheels & Tyres (System 55).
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
 * 20-inch (front, 9.5J) / 21-inch (rear, 12J) Forged Lightweight Magnesium Wheel Rim.
 * Features center-lock hub mounting, stepped barrel, drop-center, and 10 tapered spokes.
 */
export function generateForgedRim(front: boolean): THREE.BufferGeometry {
  const rimR = front ? 0.254 : 0.268; // 20" vs 21" outer bead radius
  const width = front ? 0.245 : 0.320; // 9.5J vs 12J barrel width
  const halfW = width / 2;
  const hubR = 0.075;
  const hubBore = 0.038;

  // Barrel lathe profile: inner bead, barrel well, drop center, outer bead & rim flange
  const barrelPts: THREE.Vector2[] = [
    // Outer rim lip & bead seat (outboard / outside face)
    new THREE.Vector2(rimR, halfW),
    new THREE.Vector2(rimR + 0.012, halfW),
    new THREE.Vector2(rimR + 0.012, halfW - 0.015),
    new THREE.Vector2(rimR - 0.008, halfW - 0.022),
    // Outer safety hump
    new THREE.Vector2(rimR - 0.012, halfW - 0.035),
    // Drop center well
    new THREE.Vector2(rimR - 0.028, halfW - 0.070),
    new THREE.Vector2(rimR - 0.032, 0),
    new THREE.Vector2(rimR - 0.028, -halfW + 0.070),
    // Inner safety hump
    new THREE.Vector2(rimR - 0.012, -halfW + 0.035),
    // Inner bead seat & inner flange
    new THREE.Vector2(rimR - 0.008, -halfW + 0.022),
    new THREE.Vector2(rimR + 0.012, -halfW + 0.015),
    new THREE.Vector2(rimR + 0.012, -halfW),
    new THREE.Vector2(rimR - 0.018, -halfW),
    new THREE.Vector2(rimR - 0.038, 0),
    new THREE.Vector2(rimR - 0.018, halfW),
  ];
  const barrel = new THREE.LatheGeometry(barrelPts, 36);

  // Center hub lathe profile
  const hubPts: THREE.Vector2[] = [
    new THREE.Vector2(hubBore, halfW - 0.03),
    new THREE.Vector2(hubR * 0.65, halfW - 0.03),
    new THREE.Vector2(hubR * 0.75, halfW - 0.045),
    new THREE.Vector2(hubR, halfW - 0.055),
    new THREE.Vector2(hubR, halfW - 0.08),
    new THREE.Vector2(hubBore + 0.008, halfW - 0.08),
    new THREE.Vector2(hubBore, halfW - 0.07),
    new THREE.Vector2(hubBore, halfW - 0.03),
  ];
  const hub = new THREE.LatheGeometry(hubPts, 24);

  // 10 Lightweight Forged Spokes (5 pairs of split U-spokes)
  const spokeGeos: THREE.BufferGeometry[] = [];
  const spokeCount = 10;
  const spokeLen = rimR - hubR + 0.015;
  const spokeThick = 0.016;

  for (let i = 0; i < spokeCount; i++) {
    const angle = (i * 2 * Math.PI) / spokeCount;
    const spokeShape = new THREE.Shape();
    // Tapered aerodynamic spoke cross-section
    const wInner = 0.018;
    const wOuter = 0.012;
    spokeShape.moveTo(-wInner, 0);
    spokeShape.lineTo(wInner, 0);
    spokeShape.lineTo(wOuter, spokeLen);
    spokeShape.lineTo(-wOuter, spokeLen);
    spokeShape.closePath();

    const spoke = new THREE.ExtrudeGeometry(spokeShape, {
      depth: spokeThick,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.003,
      bevelThickness: 0.003,
    });
    spoke.center();

    // Rotate spoke flat into the XZ plane so it shares the Y-revolution axis with barrel and hub
    spoke.rotateX(Math.PI / 2);
    const midR = hubR + spokeLen / 2;
    const spokeMesh = new THREE.Mesh(spoke);
    spokeMesh.position.set(
      Math.sin(angle) * midR,
      halfW - 0.042,
      Math.cos(angle) * midR
    );
    spokeMesh.rotation.set(0, angle, 0);
    spokeMesh.updateMatrix();

    const bakedSpoke = spoke.clone().applyMatrix4(spokeMesh.matrix);
    spokeGeos.push(bakedSpoke);
    spoke.dispose();
  }

  const cleanBarrel = cleanForMerge(barrel);
  const cleanHub = cleanForMerge(hub);
  const cleanSpokes = spokeGeos.map(cleanForMerge);

  const merged = BufferGeometryUtils.mergeGeometries([cleanBarrel, cleanHub, ...cleanSpokes]);
  barrel.dispose();
  hub.dispose();
  cleanBarrel.dispose();
  cleanHub.dispose();
  spokeGeos.forEach((g) => g.dispose());
  cleanSpokes.forEach((g) => g.dispose());

  return merged;
}

/**
 * Michelin Pilot Sport Cup 2 R Ultra-High Performance Semi-Slick Tyre.
 * Front: 275/35 ZR 20 (OD ~ 0.700 m, Width ~ 0.275 m)
 * Rear: 335/30 ZR 21 (OD ~ 0.735 m, Width ~ 0.335 m)
 */
export function generateTyre(front: boolean): THREE.BufferGeometry {
  const outerR = front ? 0.350 : 0.367;
  const innerR = front ? 0.254 : 0.268;
  const width = front ? 0.275 : 0.335;
  const halfW = width / 2;

  // Lathe cross-section of radial tyre casing: inner bead, sidewall bulge, tread shoulder, crown
  const pts: THREE.Vector2[] = [
    // Inboard bead toe & seat
    new THREE.Vector2(innerR, -halfW + 0.015),
    new THREE.Vector2(innerR + 0.022, -halfW + 0.012),
    // Inboard sidewall bulge
    new THREE.Vector2(innerR + (outerR - innerR) * 0.45, -halfW - 0.014),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.75, -halfW - 0.010),
    // Inboard shoulder
    new THREE.Vector2(outerR - 0.012, -halfW + 0.005),
    new THREE.Vector2(outerR - 0.003, -halfW + 0.025),
    // Crown profile with subtle tread curvature and rain groove indents
    new THREE.Vector2(outerR, -halfW * 0.4),
    new THREE.Vector2(outerR - 0.004, -halfW * 0.2), // Rain groove 1
    new THREE.Vector2(outerR, -halfW * 0.15),
    new THREE.Vector2(outerR, 0), // Tread center
    new THREE.Vector2(outerR, halfW * 0.15),
    new THREE.Vector2(outerR - 0.004, halfW * 0.2), // Rain groove 2
    new THREE.Vector2(outerR, halfW * 0.4),
    // Outboard asymmetric massive slick shoulder
    new THREE.Vector2(outerR - 0.002, halfW - 0.025),
    new THREE.Vector2(outerR - 0.010, halfW - 0.005),
    // Outboard sidewall bulge
    new THREE.Vector2(innerR + (outerR - innerR) * 0.75, halfW + 0.010),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.45, halfW + 0.014),
    new THREE.Vector2(innerR + 0.022, halfW - 0.012),
    // Outboard bead toe
    new THREE.Vector2(innerR, halfW - 0.015),
    // Inner carcass wall
    new THREE.Vector2(innerR + 0.018, 0),
    new THREE.Vector2(innerR, -halfW + 0.015),
  ];

  return new THREE.LatheGeometry(pts, 40);
}

/**
 * Anodized aluminum center-lock wheel nut with internal safety locking splines.
 */
export function generateCenterLockNut(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.018, 0),
    // Conical wheel mating seat
    new THREE.Vector2(0.038, 0.018),
    new THREE.Vector2(0.046, 0.025),
    // Nut outer drive collar
    new THREE.Vector2(0.046, 0.042),
    new THREE.Vector2(0.042, 0.045),
    // Recessed center locking pin cup
    new THREE.Vector2(0.024, 0.045),
    new THREE.Vector2(0.024, 0.028),
    new THREE.Vector2(0, 0.028),
  ];

  return new THREE.LatheGeometry(pts, 24);
}

/**
 * Center-lock hub drive pin interface with 5 hardened steel drive pins.
 */
export function generateHubDrivePins(): THREE.BufferGeometry {
  const flangePts: THREE.Vector2[] = [
    new THREE.Vector2(0.036, 0),
    new THREE.Vector2(0.068, 0),
    new THREE.Vector2(0.068, 0.014),
    new THREE.Vector2(0.036, 0.014),
    new THREE.Vector2(0.036, 0),
  ];
  const flange = new THREE.LatheGeometry(flangePts, 24);

  // 5 Drive Pins arrayed around radius R = 0.052 m
  const pinGeos: THREE.BufferGeometry[] = [];
  const pinRadius = 0.052;
  for (let i = 0; i < 5; i++) {
    const angle = (i * 2 * Math.PI) / 5;
    const pinPts: THREE.Vector2[] = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.007, 0),
      new THREE.Vector2(0.007, 0.026),
      new THREE.Vector2(0.005, 0.029),
      new THREE.Vector2(0, 0.029),
    ];
    const pin = new THREE.LatheGeometry(pinPts, 12);
    // Array pins in the XZ plane along the Y revolution axis to match the flange
    pin.translate(Math.cos(angle) * pinRadius, 0.012, Math.sin(angle) * pinRadius);
    pinGeos.push(pin);
  }

  const cleanFlange = cleanForMerge(flange);
  const cleanPins = pinGeos.map(cleanForMerge);

  const merged = BufferGeometryUtils.mergeGeometries([cleanFlange, ...cleanPins]);
  flange.dispose();
  cleanFlange.dispose();
  pinGeos.forEach((g) => g.dispose());
  cleanPins.forEach((g) => g.dispose());

  return merged;
}
