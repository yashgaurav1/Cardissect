import type { CameraPreset } from '../stores/uiStore';
import type { GuidedTour, TourStep } from './guidedTours';

function step911(
  title: string,
  system: string,
  keyword: string,
  partId911: string,
  cameraPreset911: CameraPreset,
  overlay: TourStep['overlay'],
  summary: string,
  engineering: string
): TourStep {
  return { title, system, keyword, partId911, cameraPreset911, overlay, summary, engineering };
}

/** Porsche 911 GT3 RS (992) — bespoke GLB-pinned 8-stage Flat-6 PDK RWD sequence. */
export function buildRef911PowerFlow(): GuidedTour {
  return {
    id: 'power',
    title: '911 GT3 RS power flow',
    subtitle: '8-stage 4.0 L Flat-6 PDK RWD chain',
    steps: [
      step911('Combustion', '20', 'head', '20-62-spark-plug-cyl-1', 'engine_head', 'intakePath',
        'Spark ignites the compressed air-fuel charge in each cylinder head of the naturally aspirated 4.0 L Flat-6.',
        'Peak cylinder pressure rises sharply near TDC inside opposing 180° combustion chambers fed by individual throttle bodies.'),
      step911('Pistons', '20', 'piston', '20-25-C-piston-cyl-1', 'engine_pistons', 'torquePath',
        'Expanding gas pushes all six forged pistons horizontally apart along opposing bores.',
        'Opposing boxer banks cancel primary inertia forces; three-ring packs seal combustion pressure across DLC-coated wrist pins.'),
      step911('Connecting rods', '20', 'rod', '20-20-FL-rod-cyl-1', 'engine_pistons', 'torquePath',
        'Titanium connecting rods swing between piston pins and offset crank journals to convert thrust into spin.',
        'Alternates between peak gas compression and 9,000 RPM tensile inertia loads across split hydrodynamic big-end bearings.'),
      step911('Crankshaft', '20', 'crankshaft', '20-20-C-crankshaft-flat6', 'engine_crankshaft', 'torquePath',
        'Collects staggered pushes from all six cylinders (1-6-2-4-3-5) into one spinning shaft.',
        '120° firing interval across a 720° 4-stroke cycle delivers uniform torque pulses into the rear-mounted transaxle.'),
      step911('PDK gearbox', '30', 'gearbox', '30-10-C-pdk-transmission-7speed', 'rear_three_quarter', 'torquePath',
        'Seven-speed Porsche Doppelkupplung (PDK) multiplies torque with overlapping dual-clutch shifts.',
        'Concentric odd/even input shafts pre-select the next gear; short 4.19 final drive maximizes acceleration out of corners.'),
      step911('Differential', '30', 'differential', '30-20-C-ptv-differential-lock', 'rear_three_quarter', 'torquePath',
        'Electronically regulated PTV Plus differential splits torque between left and right rear wheels.',
        'Variable clutch locking resists inside wheelspin on corner exit while remaining open for turn-in rotation.'),
      step911('Driveshafts', '30', 'halfshaft', '30-54-R-halfshaft-high-strength', 'rear_three_quarter', 'torquePath',
        'High-strength steel halfshafts with CV joints carry torque across moving rear suspension links.',
        'Tripod and Rzeppa joints maintain constant angular velocity across jounce, droop, and rear-axle steering angle.'),
      step911('Wheels', '55', 'tyre', '55-20-RR-tyre-cup2r', 'rear_three_quarter', 'torquePath',
        'Forged centre-lock rims drive wide rear tyres against the tarmac to generate forward thrust.',
        'Contact-patch tractive force equals axle torque divided by dynamic rolling radius (0.367 m rear), bounded by downforce and grip.'),
    ],
  };
}
