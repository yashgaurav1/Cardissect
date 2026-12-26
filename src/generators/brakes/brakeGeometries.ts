import * as THREE from 'three';

/**
 * Procedural synthesizers for Porsche 911 GT3 RS (992) PCCB Braking System (System 50).
 * All geometries are pure BufferGeometry constructed from lathe, extrude, and tube curves.
 * Zero box or plain cylinder primitives.
 */

/**
 * 408 mm (front) / 380 mm (rear) Porsche Ceramic Composite Brake (PCCB) internally vented disc.
 */
export function generatePccbDisc(front: boolean): THREE.BufferGeometry {
  const outerR = front ? 0.204 : 0.190;
  const innerR = front ? 0.118 : 0.110;
  const thickness = front ? 0.034 : 0.030;
  const hatR = innerR;
  const hatDepth = front ? 0.032 : 0.028;
  const hubBoreR = 0.036;

  // Lathe profile for carbon-ceramic friction rotor and floating aluminum bell/hat
  // Cross section in (r, z)
  const halfT = thickness / 2;
  const pts: THREE.Vector2[] = [
    // Center bore hole
    new THREE.Vector2(hubBoreR, -hatDepth),
    // Center-lock wheel mounting face
    new THREE.Vector2(hatR * 0.72, -hatDepth),
    new THREE.Vector2(hatR * 0.72, -hatDepth + 0.008),
    // Stepped hat bell transition
    new THREE.Vector2(hatR * 0.92, -0.004),
    // Floating pin flange interface
    new THREE.Vector2(hatR, -halfT),
    // Rotor friction surface (inboard)
    new THREE.Vector2(outerR - 0.004, -halfT),
    // Beveled outer edge
    new THREE.Vector2(outerR, -halfT + 0.004),
    new THREE.Vector2(outerR, halfT - 0.004),
    // Rotor friction surface (outboard)
    new THREE.Vector2(outerR - 0.004, halfT),
    new THREE.Vector2(innerR, halfT),
    // Internal ventilation channel inlet step
    new THREE.Vector2(innerR, halfT - 0.008),
    new THREE.Vector2(innerR + 0.012, 0),
    new THREE.Vector2(innerR, -halfT + 0.008),
    new THREE.Vector2(innerR - 0.006, -halfT),
    // Inner hat bell wall
    new THREE.Vector2(hubBoreR + 0.008, -hatDepth + 0.008),
    new THREE.Vector2(hubBoreR, -hatDepth + 0.008),
    new THREE.Vector2(hubBoreR, -hatDepth),
  ];

  return new THREE.LatheGeometry(pts, 36);
}

/**
 * 6-piston (front) or 4-piston (rear) Monobloc Aluminum Brake Caliper.
 */
export function generateBrakeCaliper(front: boolean): THREE.BufferGeometry {
  const length = front ? 0.33 : 0.27;
  const height = front ? 0.12 : 0.10;
  const depth = front ? 0.11 : 0.095;
  const pistonCount = front ? 3 : 2;

  // Contoured caliper side profile
  const shape = new THREE.Shape();
  const halfL = length / 2;
  const halfH = height / 2;

  shape.moveTo(-halfL + 0.03, -halfH);
  shape.lineTo(halfL - 0.03, -halfH);
  shape.quadraticCurveTo(halfL, -halfH + 0.02, halfL, 0);
  shape.quadraticCurveTo(halfL, halfH - 0.02, halfL - 0.04, halfH);
  shape.lineTo(-halfL + 0.04, halfH);
  shape.quadraticCurveTo(-halfL, halfH - 0.02, -halfL, 0);
  shape.quadraticCurveTo(-halfL, -halfH + 0.02, -halfL + 0.03, -halfH);

  // Cutout hole for rotor and pad bridge viewing window
  const hole = new THREE.Path();
  const holeL = halfL - 0.06;
  const holeH = halfH - 0.03;
  hole.moveTo(-holeL, -holeH);
  hole.lineTo(holeL, -holeH);
  hole.lineTo(holeL, holeH);
  hole.lineTo(-holeL, holeH);
  hole.closePath();
  shape.holes.push(hole);

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  };

  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geo.center();
  return geo;
}

/**
 * High-friction track brake pad with backing plate and friction material.
 */
export function generateBrakePad(front: boolean, inner: boolean): THREE.BufferGeometry {
  const padL = front ? 0.14 : 0.11;
  const padH = front ? 0.065 : 0.055;
  const padThick = 0.014;

  const shape = new THREE.Shape();
  const halfL = padL / 2;
  const halfH = padH / 2;

  // Backing plate profile with retention ears
  shape.moveTo(-halfL, -halfH);
  shape.lineTo(halfL, -halfH);
  shape.lineTo(halfL + 0.012, -halfH + 0.02);
  shape.lineTo(halfL, halfH);
  shape.lineTo(-halfL, halfH);
  shape.lineTo(-halfL - 0.012, -halfH + 0.02);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: padThick,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.002,
    bevelThickness: 0.002,
  });
  geo.center();
  return geo;
}

/**
 * Tandem bore brake master cylinder assembly with mounting flange and dual hydraulic ports.
 */
export function generateMasterCylinder(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.018, 0),
    new THREE.Vector2(0.018, 0.04),
    // Flange mounting ear
    new THREE.Vector2(0.045, 0.04),
    new THREE.Vector2(0.045, 0.052),
    new THREE.Vector2(0.022, 0.052),
    // Primary bore cylinder
    new THREE.Vector2(0.022, 0.12),
    new THREE.Vector2(0.025, 0.12),
    new THREE.Vector2(0.025, 0.13),
    new THREE.Vector2(0.022, 0.13),
    // Secondary bore cylinder
    new THREE.Vector2(0.020, 0.19),
    new THREE.Vector2(0.023, 0.19),
    new THREE.Vector2(0.023, 0.20),
    new THREE.Vector2(0.018, 0.21),
    new THREE.Vector2(0, 0.21),
  ];

  return new THREE.LatheGeometry(pts, 20);
}

/**
 * Electronic on-demand brake booster (i-Booster servo unit).
 */
export function generateBrakeBooster(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.03, 0),
    new THREE.Vector2(0.035, 0.02),
    // Motor servo housing body
    new THREE.Vector2(0.082, 0.02),
    new THREE.Vector2(0.085, 0.04),
    new THREE.Vector2(0.085, 0.11),
    new THREE.Vector2(0.082, 0.12),
    // Stepped end cap
    new THREE.Vector2(0.042, 0.12),
    new THREE.Vector2(0.042, 0.14),
    new THREE.Vector2(0.024, 0.14),
    new THREE.Vector2(0, 0.14),
  ];

  return new THREE.LatheGeometry(pts, 24);
}

/**
 * Pressurized dual-chamber brake fluid reservoir.
 */
export function generateFluidReservoir(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.06, -0.04);
  shape.lineTo(0.06, -0.04);
  shape.quadraticCurveTo(0.08, 0, 0.06, 0.05);
  shape.lineTo(-0.06, 0.05);
  shape.quadraticCurveTo(-0.08, 0, -0.06, -0.04);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  });
  geo.center();
  return geo;
}

/**
 * ABS/ESC electro-hydraulic valve block (12-valve control unit).
 */
export function generateAbsModulator(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.055, -0.045);
  shape.lineTo(0.055, -0.045);
  shape.lineTo(0.055, 0.045);
  shape.lineTo(-0.055, 0.045);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.005,
    bevelThickness: 0.005,
  });
  geo.center();
  return geo;
}

/**
 * Braided stainless steel PTFE flexible brake hose line.
 */
export function generateBrakeLine(cornerKey: 'FL' | 'FR' | 'RL' | 'RR'): THREE.BufferGeometry {
  const isFront = cornerKey.startsWith('F');
  const isLeft = cornerKey.endsWith('L');
  const s = isLeft ? -1 : 1;

  // S-curved flexible conduit route arching cleanly around coilover/links to caliper inlet
  const points = isFront
    ? [
        new THREE.Vector3(s * 0.44, 0.42, -1.33),
        new THREE.Vector3(s * 0.54, 0.52, -1.33),
        new THREE.Vector3(s * 0.67, 0.53, -1.36),
        new THREE.Vector3(s * 0.77, 0.49, -1.38),
      ]
    : [
        new THREE.Vector3(s * 0.44, 0.41, 0.90),
        new THREE.Vector3(s * 0.54, 0.51, 0.92),
        new THREE.Vector3(s * 0.66, 0.52, 0.94),
        new THREE.Vector3(s * 0.75, 0.49, 0.96),
      ];

  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, 18, 0.004, 8, false);
}

/**
 * Active Hall-effect wheel speed sensor probe.
 */
export function generateWheelSpeedSensor(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.007, 0),
    new THREE.Vector2(0.007, 0.024),
    // Flange mounting ear
    new THREE.Vector2(0.016, 0.024),
    new THREE.Vector2(0.016, 0.030),
    new THREE.Vector2(0.008, 0.030),
    // Sensor body and cable strain relief
    new THREE.Vector2(0.008, 0.045),
    new THREE.Vector2(0.004, 0.052),
    new THREE.Vector2(0, 0.052),
  ];

  return new THREE.LatheGeometry(pts, 14);
}
