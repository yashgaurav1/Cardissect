import * as THREE from 'three';

/**
 * Porsche 911 GT3 RS (992.1) Parametric Surface Synthesis Engine
 *
 * Implements ADS-2026 Chapter 10/15 aerodynamic surfaces:
 * - Iconic 911 fastback flyline (roof peak at Z = -0.22m, Y = 1.322m to tail at Z = +2.20m)
 * - Drooping sloping bonnet with twin active radiator extraction nostrils
 * - Raised round front headlight brows
 * - Muscular rear haunches (Coke-bottle waist flaring to 1.94m over 335/30 R21 rear rubber)
 * - Real wheel arch openings (Front: R=0.38m at Z=-1.228m; Rear: R=0.40m at Z=+1.228m)
 * - Swan-neck dual-element rear wing towering above roof (Y = 1.44m)
 */

// Helper to create a smooth BufferGeometry by lofting an array of 3D point cross-sections
export function createLoftedGeometry(
  sections: [number, number, number][][],
  closeLoops: boolean = false
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const numSections = sections.length;
  const numPoints = sections[0].length;

  for (let s = 0; s < numSections; s++) {
    const sec = sections[s];
    const u = s / (numSections - 1);
    for (let p = 0; p < numPoints; p++) {
      const pt = sec[p];
      vertices.push(pt[0], pt[1], pt[2]);
      const v = p / (numPoints - 1);
      uvs.push(u, v);
    }
  }

  for (let s = 0; s < numSections - 1; s++) {
    for (let p = 0; p < (closeLoops ? numPoints : numPoints - 1); p++) {
      const pNext = (p + 1) % numPoints;
      const a = s * numPoints + p;
      const b = (s + 1) * numPoints + p;
      const c = (s + 1) * numPoints + pNext;
      const d = s * numPoints + pNext;

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 1. PORSCHE 911 ROOF & GREENHOUSE FASTBACK (ADS: 10-20 & 15-40)
 * Unbroken 911 roofline with double-bubble recess, A-pillars, C-pillars and rear window slope.
 */
export function createPorsche911RoofGeometry(): THREE.BufferGeometry {
  // Z stations from windshield base to rear engine deck lid
  // Z = -0.85 (base of windshield) -> Z = -0.25 (top of windshield/roof peak) -> Z = +0.45 (rear of roof) -> Z = +1.35 (rear window base)
  const zStations = [
    { z: -0.85, yBase: 0.88, yCenter: 0.89, halfWidth: 0.65, tuck: 0.58 }, // Base of windshield
    { z: -0.65, yBase: 1.05, yCenter: 1.07, halfWidth: 0.63, tuck: 0.57 },
    { z: -0.45, yBase: 1.22, yCenter: 1.23, halfWidth: 0.61, tuck: 0.55 },
    { z: -0.25, yBase: 1.30, yCenter: 1.322, halfWidth: 0.59, tuck: 0.53 }, // Peak of roof (1.322m)
    { z: 0.00, yBase: 1.295, yCenter: 1.315, halfWidth: 0.58, tuck: 0.52 },
    { z: 0.25, yBase: 1.26, yCenter: 1.28, halfWidth: 0.57, tuck: 0.51 },
    { z: 0.50, yBase: 1.20, yCenter: 1.21, halfWidth: 0.56, tuck: 0.50 }, // Top of rear glass
    { z: 0.75, yBase: 1.12, yCenter: 1.13, halfWidth: 0.55, tuck: 0.49 }, // Mid fastback slope
    { z: 1.05, yBase: 1.03, yCenter: 1.04, halfWidth: 0.54, tuck: 0.48 },
    { z: 1.35, yBase: 0.95, yCenter: 0.96, halfWidth: 0.53, tuck: 0.47 }, // Base of rear glass
  ];

  const sections: [number, number, number][][] = [];

  for (const st of zStations) {
    const pts: [number, number, number][] = [];
    const numPts = 13;
    for (let i = 0; i < numPts; i++) {
      const t = (i / (numPts - 1)) * 2 - 1; // -1 to +1 across width
      const absT = Math.abs(t);
      const x = t * st.halfWidth;

      // Double-bubble crown profile (subtle 10mm central aerodynamic depression on 992 RS roof)
      const centerDepression = Math.cos(t * Math.PI) * 0.012;
      const arch = (1 - absT * absT) * (st.yCenter - st.yBase);
      const y = st.yBase + arch + centerDepression;

      pts.push([x, y, st.z]);
    }
    sections.push(pts);
  }

  return createLoftedGeometry(sections, false);
}

/**
 * 2. PORSCHE 911 FRONT HOOD / BONNET (ADS: 15-10)
 * Slopes gracefully down between the high fender brows.
 */
export function createPorsche911HoodGeometry(): THREE.BufferGeometry {
  // Z from windshield cowl (Z = -0.85) to nose bumper shutline (Z = -1.95)
  const zStations = [
    { z: -0.85, yCenter: 0.87, halfWidth: 0.58, browRise: 0.04 },
    { z: -1.05, yCenter: 0.81, halfWidth: 0.56, browRise: 0.045 },
    { z: -1.25, yCenter: 0.74, halfWidth: 0.54, browRise: 0.05 },
    { z: -1.45, yCenter: 0.67, halfWidth: 0.52, browRise: 0.045 },
    { z: -1.65, yCenter: 0.59, halfWidth: 0.50, browRise: 0.035 },
    { z: -1.82, yCenter: 0.50, halfWidth: 0.48, browRise: 0.02 },
    { z: -1.95, yCenter: 0.45, halfWidth: 0.46, browRise: 0.01 }, // Nose tip shutline
  ];

  const sections: [number, number, number][][] = [];

  for (const st of zStations) {
    const pts: [number, number, number][] = [];
    const numPts = 11;
    for (let i = 0; i < numPts; i++) {
      const t = (i / (numPts - 1)) * 2 - 1; // -1 to +1
      const x = t * st.halfWidth;
      const absT = Math.abs(t);

      // Drooping center profile with slight trough and raised outer edge seams
      const centerDip = Math.sin(absT * Math.PI * 0.5) * st.browRise;
      const y = st.yCenter + centerDip;

      pts.push([x, y, st.z]);
    }
    sections.push(pts);
  }

  return createLoftedGeometry(sections, false);
}

/**
 * 3. PORSCHE 911 FRONT FENDER & HEADLIGHT BROW (ADS: 10-30-FL / FR)
 * Left or right front fender with high headlight crown and wheel arch cutout.
 */
export function createPorsche911FrontFenderGeometry(isRight: boolean): THREE.BufferGeometry {
  const sign = isRight ? 1 : -1;
  const geom = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Front axle center at Z = -1.2285m, Y = 0.35m, Arch radius = 0.38m
  // Fender spans Z from -0.80m (A-pillar/door seam) to -2.15m (front bumper)
  const zSlices = [
    { z: -0.80, yCrown: 0.88, xInner: 0.58, xOuter: 0.84, ySill: 0.32 },
    { z: -0.98, yCrown: 0.85, xInner: 0.56, xOuter: 0.86, ySill: 0.33 },
    { z: -1.10, yCrown: 0.82, xInner: 0.54, xOuter: 0.88, ySill: 0.42 }, // Arch top begins
    { z: -1.228, yCrown: 0.80, xInner: 0.53, xOuter: 0.89, ySill: 0.72 }, // Axle center (arch apex)
    { z: -1.35, yCrown: 0.79, xInner: 0.52, xOuter: 0.88, ySill: 0.55 },
    { z: -1.55, yCrown: 0.78, xInner: 0.50, xOuter: 0.87, ySill: 0.36 }, // Arch front
    { z: -1.75, yCrown: 0.76, xInner: 0.48, xOuter: 0.85, ySill: 0.34 }, // Headlight blister
    { z: -1.95, yCrown: 0.71, xInner: 0.46, xOuter: 0.82, ySill: 0.32 }, // Headlight lens apex
    { z: -2.12, yCrown: 0.58, xInner: 0.42, xOuter: 0.75, ySill: 0.30 }, // Nose corner
  ];

  const numSlices = zSlices.length;
  const ptsPerSlice = 7;

  for (let s = 0; s < numSlices; s++) {
    const sl = zSlices[s];
    const u = s / (numSlices - 1);

    for (let p = 0; p < ptsPerSlice; p++) {
      const v = p / (ptsPerSlice - 1); // 0 (inner hood seam) to 1 (lower sill/wheel arch)

      let x: number;
      let y: number;

      if (v < 0.4) {
        // Inner hood seam to crown of fender (parabolic convex rise)
        const localT = v / 0.4;
        x = THREE.MathUtils.lerp(sl.xInner, (sl.xInner + sl.xOuter) * 0.5, localT);
        y = THREE.MathUtils.lerp(sl.yCrown - 0.04, sl.yCrown, Math.sin(localT * Math.PI * 0.5));
      } else {
        // Crown to outer flank & downward to wheel arch lip
        const localT = (v - 0.4) / 0.6;
        x = THREE.MathUtils.lerp((sl.xInner + sl.xOuter) * 0.5, sl.xOuter, Math.sin(localT * Math.PI * 0.5));
        y = THREE.MathUtils.lerp(sl.yCrown, sl.ySill, localT * localT);
      }

      vertices.push(sign * x, y, sl.z);
      uvs.push(u, v);
    }
  }

  for (let s = 0; s < numSlices - 1; s++) {
    for (let p = 0; p < ptsPerSlice - 1; p++) {
      const a = s * ptsPerSlice + p;
      const b = (s + 1) * ptsPerSlice + p;
      const c = (s + 1) * ptsPerSlice + (p + 1);
      const d = s * ptsPerSlice + (p + 1);

      if (isRight) {
        indices.push(a, b, d);
        indices.push(b, c, d);
      } else {
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 4. PORSCHE 911 REAR QUARTER & COKE-BOTTLE HAUNCH (ADS: 10-30-RL / RR)
 * The iconic wide rear hip flaring outwards over the rear wheels to 1.94m.
 */
export function createPorsche911RearHaunchGeometry(isRight: boolean): THREE.BufferGeometry {
  const sign = isRight ? 1 : -1;
  const geom = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Rear axle center at Z = +1.2285m, Y = 0.3675m, Arch radius = 0.40m
  // Haunch spans Z from +0.40m (B-pillar door shutline) to +2.20m (rear tail)
  const zSlices = [
    { z: 0.40, yBelt: 0.96, xInner: 0.57, xOuter: 0.89, ySill: 0.22 }, // Door seam
    { z: 0.65, yBelt: 0.98, xInner: 0.56, xOuter: 0.93, ySill: 0.23 }, // Flaring starts
    { z: 0.90, yBelt: 1.00, xInner: 0.55, xOuter: 0.96, ySill: 0.45 }, // Arch front lip
    { z: 1.228, yBelt: 1.02, xInner: 0.53, xOuter: 0.975, ySill: 0.77 }, // Max widebody flare at axle (1.95m wide!)
    { z: 1.45, yBelt: 1.00, xInner: 0.52, xOuter: 0.96, ySill: 0.62 },
    { z: 1.70, yBelt: 0.97, xInner: 0.50, xOuter: 0.94, ySill: 0.38 }, // Arch rear
    { z: 1.95, yBelt: 0.92, xInner: 0.48, xOuter: 0.89, ySill: 0.35 },
    { z: 2.18, yBelt: 0.88, xInner: 0.44, xOuter: 0.82, ySill: 0.32 }, // Tail edge
  ];

  const numSlices = zSlices.length;
  const ptsPerSlice = 7;

  for (let s = 0; s < numSlices; s++) {
    const sl = zSlices[s];
    const u = s / (numSlices - 1);

    for (let p = 0; p < ptsPerSlice; p++) {
      const v = p / (ptsPerSlice - 1);

      let x: number;
      let y: number;

      if (v < 0.4) {
        // C-pillar/decklid seam to wide muscular haunch shoulder
        const localT = v / 0.4;
        x = THREE.MathUtils.lerp(sl.xInner, sl.xOuter * 0.92, localT);
        y = THREE.MathUtils.lerp(sl.yBelt - 0.03, sl.yBelt + 0.02, Math.sin(localT * Math.PI * 0.5));
      } else {
        // Shoulder around bulbous haunch down to arch lip/sill
        const localT = (v - 0.4) / 0.6;
        x = THREE.MathUtils.lerp(sl.xOuter * 0.92, sl.xOuter, Math.sin(localT * Math.PI));
        y = THREE.MathUtils.lerp(sl.yBelt + 0.02, sl.ySill, localT * localT);
      }

      vertices.push(sign * x, y, sl.z);
      uvs.push(u, v);
    }
  }

  for (let s = 0; s < numSlices - 1; s++) {
    for (let p = 0; p < ptsPerSlice - 1; p++) {
      const a = s * ptsPerSlice + p;
      const b = (s + 1) * ptsPerSlice + p;
      const c = (s + 1) * ptsPerSlice + (p + 1);
      const d = s * ptsPerSlice + (p + 1);

      if (isRight) {
        indices.push(a, b, d);
        indices.push(b, c, d);
      } else {
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 5. PORSCHE 911 DOOR PANEL (ADS: 10-40-L / R)
 * Sculpted door shell between front wheel arch and rear haunch.
 */
export function createPorsche911DoorGeometry(isRight: boolean): THREE.BufferGeometry {
  const sign = isRight ? 1 : -1;
  const geom = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Spans Z from -0.78m (front shutline) to +0.38m (rear shutline)
  const zSlices = [
    { z: -0.78, yBelt: 0.88, xBelt: 0.84, ySill: 0.22, xSill: 0.80 },
    { z: -0.45, yBelt: 0.89, xBelt: 0.85, ySill: 0.22, xSill: 0.81 },
    { z: -0.10, yBelt: 0.91, xBelt: 0.86, ySill: 0.22, xSill: 0.82 },
    { z: 0.18, yBelt: 0.93, xBelt: 0.87, ySill: 0.22, xSill: 0.83 },
    { z: 0.38, yBelt: 0.95, xBelt: 0.89, ySill: 0.22, xSill: 0.84 },
  ];

  const numSlices = zSlices.length;
  const ptsPerSlice = 6;

  for (let s = 0; s < numSlices; s++) {
    const sl = zSlices[s];
    const u = s / (numSlices - 1);

    for (let p = 0; p < ptsPerSlice; p++) {
      const v = p / (ptsPerSlice - 1); // 0 (beltline under window) to 1 (rocker sill)

      // Slight inward tumblehome / waist curve
      const waistPinch = Math.sin(v * Math.PI) * 0.025;
      const x = THREE.MathUtils.lerp(sl.xBelt, sl.xSill, v) - waistPinch;
      const y = THREE.MathUtils.lerp(sl.yBelt, sl.ySill, v);

      vertices.push(sign * x, y, sl.z);
      uvs.push(u, v);
    }
  }

  for (let s = 0; s < numSlices - 1; s++) {
    for (let p = 0; p < ptsPerSlice - 1; p++) {
      const a = s * ptsPerSlice + p;
      const b = (s + 1) * ptsPerSlice + p;
      const c = (s + 1) * ptsPerSlice + (p + 1);
      const d = s * ptsPerSlice + (p + 1);

      if (isRight) {
        indices.push(a, b, d);
        indices.push(b, c, d);
      } else {
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 6. PORSCHE 911 REAR ENGINE DECKLID & DUCKTAIL LIP (ADS: 15-50)
 * Sloping rear engine cover tapering into the aerodynamic ducktail.
 */
export function createPorsche911DecklidGeometry(): THREE.BufferGeometry {
  const zStations = [
    { z: 1.35, yCenter: 0.95, halfWidth: 0.52 },
    { z: 1.55, yCenter: 0.93, halfWidth: 0.50 },
    { z: 1.75, yCenter: 0.91, halfWidth: 0.48 },
    { z: 1.95, yCenter: 0.89, halfWidth: 0.46 },
    { z: 2.12, yCenter: 0.87, halfWidth: 0.44 },
    { z: 2.22, yCenter: 0.91, halfWidth: 0.43 }, // Upturned ducktail lip edge (+40mm kickup)
  ];

  const sections: [number, number, number][][] = [];

  for (const st of zStations) {
    const pts: [number, number, number][] = [];
    const numPts = 11;
    for (let i = 0; i < numPts; i++) {
      const t = (i / (numPts - 1)) * 2 - 1;
      const x = t * st.halfWidth;
      const arch = Math.cos(t * Math.PI * 0.5) * 0.02;
      const y = st.yCenter + arch;
      pts.push([x, y, st.z]);
    }
    sections.push(pts);
  }

  return createLoftedGeometry(sections, false);
}

/**
 * 7. PORSCHE 911 FRONT BUMPER FASCIA & AERODYNAMIC SPLITTER (ADS: 15-20)
 * Low aerodynamic nose with central intake mouth, side air blades and front splitter.
 */
export function createPorsche911FrontBumperGeometry(): THREE.BufferGeometry {
  const zStations = [
    { z: -1.95, yTop: 0.65, yBottom: 0.16, halfWidth: 0.82 },
    { z: -2.08, yTop: 0.56, yBottom: 0.15, halfWidth: 0.80 },
    { z: -2.20, yTop: 0.46, yBottom: 0.14, halfWidth: 0.77 },
    { z: -2.26, yTop: 0.38, yBottom: 0.13, halfWidth: 0.72 }, // Nose apex
  ];

  const sections: [number, number, number][][] = [];

  for (const st of zStations) {
    const pts: [number, number, number][] = [];
    const numPts = 13;
    for (let i = 0; i < numPts; i++) {
      const t = (i / (numPts - 1)) * 2 - 1;
      const absT = Math.abs(t);
      const x = t * st.halfWidth;
      const y = THREE.MathUtils.lerp(st.yTop, st.yBottom, absT * 0.6 + 0.2);
      pts.push([x, y, st.z]);
    }
    sections.push(pts);
  }

  return createLoftedGeometry(sections, false);
}

/**
 * 8. PORSCHE 911 REAR BUMPER & UNDERBODY DIFFUSER (ADS: 15-30)
 * Sculpted rear bumper wrapping around exhaust exits and underbody tunnels.
 */
export function createPorsche911RearBumperGeometry(): THREE.BufferGeometry {
  const zStations = [
    { z: 2.18, yTop: 0.88, yBottom: 0.25, halfWidth: 0.82 },
    { z: 2.26, yTop: 0.82, yBottom: 0.26, halfWidth: 0.80 },
    { z: 2.33, yTop: 0.72, yBottom: 0.28, halfWidth: 0.76 }, // Rear bumper tip
  ];

  const sections: [number, number, number][][] = [];

  for (const st of zStations) {
    const pts: [number, number, number][] = [];
    const numPts = 13;
    for (let i = 0; i < numPts; i++) {
      const t = (i / (numPts - 1)) * 2 - 1;
      const absT = Math.abs(t);
      const x = t * st.halfWidth;
      const y = THREE.MathUtils.lerp(st.yTop, st.yBottom, absT * 0.5 + 0.25);
      pts.push([x, y, st.z]);
    }
    sections.push(pts);
  }

  return createLoftedGeometry(sections, false);
}

/**
 * 9. PORSCHE 992 GT3 RS SWAN-NECK ACTIVE REAR WING (ADS: 65-10)
 * Iconic double-element swan-neck rear wing towering above the roofline.
 */
export function createSwanNeckPylonGeometry(isRight: boolean): THREE.BufferGeometry {
  const sign = isRight ? 1 : -1;
  const x = sign * 0.44; // Mounts on rear deck at ±440mm from centerline

  // Smooth swan-neck S-curve spine from deck mounting pad up, arching forward and over the wing blade
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, 0.92, 1.85), // Base on rear deck
    new THREE.Vector3(x, 1.15, 1.95), // Rising spine
    new THREE.Vector3(x, 1.38, 2.05), // Upper neck
    new THREE.Vector3(x, 1.48, 2.08), // Swan arch apex
    new THREE.Vector3(x, 1.45, 2.18), // Top mount dropping down to wing chord
  ]);

  // Extrude aerofoil strut profile along the curve
  const shape = new THREE.Shape();
  // Thin teardrop airfoil cross-section (thickness 18mm, length 90mm)
  shape.moveTo(0, 0.045);
  shape.quadraticCurveTo(0.009, 0, 0, -0.045);
  shape.quadraticCurveTo(-0.009, 0, 0, 0.045);

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    steps: 24,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    extrudePath: curve,
  };

  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 10. REAL PERFORMANCE TYRE PROFILE (Michelin Pilot Sport Cup 2 R)
 * Lathed high-performance tyre with flat contact tread, square performance shoulders,
 * and curved sidewall with bead protector.
 */
export function createPerformanceTyreGeometry(
  outerRadius: number, // 0.35m (front 20") or 0.3675m (rear 21")
  innerRimRadius: number, // 0.254m (20") or 0.266m (21")
  width: number // 0.275m (front) or 0.335m (rear)
): THREE.BufferGeometry {
  const halfW = width * 0.5;
  const treadCrownR = outerRadius;
  const shoulderR = outerRadius - 0.012;
  const sidewallMaxR = (outerRadius + innerRimRadius) * 0.5;
  const sidewallBulge = halfW + 0.008;

  // 2D half-cross section points in (X=radius from center, Y=axial offset along width)
  const profilePoints: THREE.Vector2[] = [
    new THREE.Vector2(innerRimRadius, halfW - 0.025), // Inner bead
    new THREE.Vector2(innerRimRadius + 0.02, halfW - 0.015), // Rim protector
    new THREE.Vector2(sidewallMaxR, sidewallBulge), // Bulging sidewall
    new THREE.Vector2(shoulderR, halfW), // Square performance shoulder
    new THREE.Vector2(treadCrownR, halfW * 0.7), // Outer tread
    new THREE.Vector2(treadCrownR + 0.002, 0), // Center tread crown
    new THREE.Vector2(treadCrownR, -halfW * 0.7),
    new THREE.Vector2(shoulderR, -halfW), // Inner shoulder
    new THREE.Vector2(sidewallMaxR, -sidewallBulge), // Inner sidewall
    new THREE.Vector2(innerRimRadius + 0.02, -halfW + 0.015),
    new THREE.Vector2(innerRimRadius, -halfW + 0.025), // Inner bead
  ];

  // Lathe around central axis (Z=0) with 36 segments for smooth circular roundness
  const geom = new THREE.LatheGeometry(profilePoints, 36);
  geom.computeVertexNormals();
  return geom;
}
