/**
 * Engine Firing Order & Kinematic Frequency Modeling
 * ADS-2026 Architectural acoustics for internal combustion and electric powertrains.
 */

export interface FiringConfiguration {
  architecture: string;
  cylinders: number;
  cycleDegrees: number; // 720 for 4-stroke
  firingIntervals: number[]; // relative crank degrees between consecutive cylinder firings
  crankAngles: number[]; // absolute crank angle (0..720) for each cylinder firing
  firingOrder: string[];
  isEvenFiring: boolean;
}

/**
 * Standard firing configurations across the 60-car encyclopedia
 */
export function getFiringConfiguration(
  architecture: string,
  cylinders: number,
  firingOrderStr?: string
): FiringConfiguration {
  const normArch = architecture.toLowerCase().trim();

  // 1. Flat-6 (Porsche 911 GT3 RS)
  if (normArch.includes('flat-6') || normArch.includes('boxer') || (cylinders === 6 && normArch.includes('flat'))) {
    const order = firingOrderStr ? firingOrderStr.split('-') : ['1', '6', '2', '4', '3', '5'];
    return {
      architecture: 'flat-6',
      cylinders: 6,
      cycleDegrees: 720,
      firingIntervals: [120, 120, 120, 120, 120, 120],
      crankAngles: [0, 120, 240, 360, 480, 600],
      firingOrder: order,
      isEvenFiring: true,
    };
  }

  // 2. Inline-6 (Jaguar / BMW classic)
  if (normArch.includes('i6') || normArch.includes('inline-6')) {
    const order = firingOrderStr ? firingOrderStr.split('-') : ['1', '5', '3', '6', '2', '4'];
    return {
      architecture: 'inline-6',
      cylinders: 6,
      cycleDegrees: 720,
      firingIntervals: [120, 120, 120, 120, 120, 120],
      crankAngles: [0, 120, 240, 360, 480, 600],
      firingOrder: order,
      isEvenFiring: true,
    };
  }

  // 3. V6 (60°, 90°, 120°)
  if (cylinders === 6) {
    const is120 = normArch.includes('120') || normArch.includes('296') || normArch.includes('artura');
    const is90 = normArch.includes('90');
    const order = firingOrderStr ? firingOrderStr.split('-') : ['1', '4', '2', '5', '3', '6'];
    
    // 90° V6 with odd-fire crankpins or split pins
    const intervals = is90
      ? [90, 150, 90, 150, 90, 150]
      : [120, 120, 120, 120, 120, 120];

    const angles: number[] = [];
    let cur = 0;
    for (const iv of intervals) {
      angles.push(cur);
      cur = (cur + iv) % 720;
    }

    return {
      architecture: is120 ? 'v6-120' : is90 ? 'v6-90' : 'v6-60',
      cylinders: 6,
      cycleDegrees: 720,
      firingIntervals: intervals,
      crankAngles: angles,
      firingOrder: order,
      isEvenFiring: !is90,
    };
  }

  // 4. V8 (Cross-plane vs Flat-plane)
  if (cylinders === 8) {
    const FLAT_PLANE_ORDERS = [
      '1-8-3-6-4-5-2-7',
      '1-8-2-7-4-5-3-6',
      '1-5-3-7-4-8-2-6',
      '1-4-3-7-8-6-5-2',
    ];
    const isFlatPlane =
      normArch.includes('flat-plane') ||
      normArch.includes('flatplane') ||
      normArch.includes('458') ||
      normArch.includes('918') ||
      normArch.includes('750s') ||
      normArch.includes('675lt') ||
      (!!firingOrderStr && FLAT_PLANE_ORDERS.some((o) => firingOrderStr.includes(o)));

    if (isFlatPlane) {
      const order = firingOrderStr ? firingOrderStr.split('-') : ['1', '8', '3', '6', '4', '5', '2', '7'];
      return {
        architecture: 'v8-flatplane',
        cylinders: 8,
        cycleDegrees: 720,
        firingIntervals: [90, 90, 90, 90, 90, 90, 90, 90],
        crankAngles: [0, 90, 180, 270, 360, 450, 540, 630],
        firingOrder: order,
        isEvenFiring: true,
      };
    }

    // Cross-plane V8 (characteristic 90° crank with paired bank rumble)
    const order = firingOrderStr ? firingOrderStr.split('-') : ['1', '5', '4', '8', '6', '3', '7', '2'];
    return {
      architecture: 'v8-crossplane',
      cylinders: 8,
      cycleDegrees: 720,
      firingIntervals: [90, 90, 90, 90, 90, 90, 90, 90],
      crankAngles: [0, 90, 180, 270, 360, 450, 540, 630],
      firingOrder: order,
      isEvenFiring: false,
    };
  }

  // 5. V10 (72° / 90° e.g. LFA, Huracan)
  if (cylinders === 10) {
    const order = firingOrderStr ? firingOrderStr.split('-') : ['1', '6', '5', '10', '2', '7', '3', '8', '4', '9'];
    return {
      architecture: 'v10',
      cylinders: 10,
      cycleDegrees: 720,
      firingIntervals: Array(10).fill(72),
      crankAngles: Array.from({ length: 10 }, (_, i) => i * 72),
      firingOrder: order,
      isEvenFiring: true,
    };
  }

  // 6. V12 (60° e.g. Ferrari, McLaren F1, Miura)
  if (cylinders === 12) {
    const order = firingOrderStr
      ? firingOrderStr.split('-')
      : ['1', '12', '4', '9', '2', '11', '6', '7', '3', '10', '5', '8'];
    return {
      architecture: 'v12',
      cylinders: 12,
      cycleDegrees: 720,
      firingIntervals: Array(12).fill(60),
      crankAngles: Array.from({ length: 12 }, (_, i) => i * 60),
      firingOrder: order,
      isEvenFiring: true,
    };
  }

  // 7. W16 (Bugatti Chiron, Veyron)
  if (cylinders === 16) {
    const isV16 = normArch.includes('v16') || normArch.includes('tourbillon');
    const order = Array.from({ length: 16 }, (_, i) => String(i + 1));
    return {
      architecture: isV16 ? 'v16' : 'w16',
      cylinders: 16,
      cycleDegrees: 720,
      firingIntervals: Array(16).fill(45),
      crankAngles: Array.from({ length: 16 }, (_, i) => i * 45),
      firingOrder: order,
      isEvenFiring: true,
    };
  }

  // Default fallback for any multi-cylinder engine
  const c = Math.max(1, cylinders);
  const intv = 720 / c;
  return {
    architecture: `engine-${c}`,
    cylinders: c,
    cycleDegrees: 720,
    firingIntervals: Array(c).fill(intv),
    crankAngles: Array.from({ length: c }, (_, i) => (i * intv) % 720),
    firingOrder: Array.from({ length: c }, (_, i) => String(i + 1)),
    isEvenFiring: true,
  };
}

/**
 * Fundamental combustion firing frequency (Hz)
 * For a four-stroke engine: f = (RPM / 60) * (cylinders / 2)
 */
export function getFundamentalFiringFrequency(rpm: number, cylinders: number): number {
  return (Math.max(0, rpm) / 60) * (Math.max(1, cylinders) / 2);
}

/**
 * Equal-power crossfade gains (cos/sin).
 * Guaranteed property: gain1^2 + gain2^2 === 1.0 (constant acoustic power)
 */
export function computeEqualPowerGains(alpha: number): { gain1: number; gain2: number } {
  const clamped = Math.max(0, Math.min(1, alpha));
  const angle = clamped * (Math.PI / 2);
  const gain1 = Math.cos(angle);
  const gain2 = Math.sin(angle);
  return { gain1, gain2 };
}

/**
 * Pitch scaling playbackRate calculation clamped to avoid artifacts
 */
export function computePlaybackRate(
  currentRpm: number,
  recordedRpm: number,
  minRate = 0.7,
  maxRate = 1.4
): number {
  if (recordedRpm <= 0) return 1.0;
  const rawRate = currentRpm / recordedRpm;
  return Math.max(minRate, Math.min(maxRate, rawRate));
}
