import { publicUrl } from '../utils/publicUrl';

export type AssetQualityTier = 'A' | 'B' | 'C';

export interface VehicleAssetManifestEntry {
  id: string;
  assetTier: AssetQualityTier;
  tierLabel: string;
  provenance: string;
  showroomModelPath: string | null;
  drivingModelPath: string | null;
  blenderSourcePath: string | null;
  assetVersion: string;
  groundLiftM: number;
  shadowFootprintM: [number, number];
  isDedicatedGlb: boolean;
  interiorAvailable: boolean;
  cockpitHidePrefixes: string[];
  notes: string;
}

const DEFAULT_FALLBACK: Omit<VehicleAssetManifestEntry, 'id'> = {
  assetTier: 'C',
  tierLabel: 'Tier C · Illustrative stand-in',
  provenance: 'Dimension-based parametric educational approximation',
  showroomModelPath: null,
  drivingModelPath: null,
  blenderSourcePath: null,
  assetVersion: 'v1',
  groundLiftM: 0,
  shadowFootprintM: [2.45, 5.0],
  isDedicatedGlb: false,
  interiorAvailable: false,
  cockpitHidePrefixes: [],
  notes: 'Uses runtime parametric envelope scaled from vehicle dimensions; Drive Readiness is independent of 3D asset tier.',
};

const DEDICATED_MANIFESTS: Record<string, VehicleAssetManifestEntry> = {
  'porsche-911-gt3-rs-992': {
    id: 'porsche-911-gt3-rs-992',
    assetTier: 'B',
    tierLabel: 'Tier B · Detailed Blender model',
    provenance: 'Original Blender body and cabin at published dimensions, with 9 mechanical assemblies',
    showroomModelPath: '/models/porsche-911-gt3-rs-992/model.glb',
    drivingModelPath: '/models/porsche-911-gt3-rs-992/model.glb',
    blenderSourcePath: 'blender/sources/992_body.blend',
    assetVersion: 'v2',
    groundLiftM: 0,
    shadowFootprintM: [2.3, 4.9],
    isDedicatedGlb: true,
    interiorAvailable: true,
    cockpitHidePrefixes: ['Interior', 'WheelFrontL', 'WheelFrontR'],
    notes: 'Primary mechanical dissection reference vehicle (156-part Level 4 Flat-6, PDK, suspension, brakes, exhaust).',
  },
  'bentley-continental-gt-speed': {
    id: 'bentley-continental-gt-speed',
    assetTier: 'B',
    tierLabel: 'Tier B · Blender approximation',
    provenance: 'Blender 5.3.1 educational approximation (4th-gen 2025 MY+ Ultra Performance Hybrid)',
    showroomModelPath: '/models/bentley-continental-gt-speed/model.glb',
    drivingModelPath: '/models/bentley-continental-gt-speed/model.glb',
    blenderSourcePath: 'assets/blender/vehicles/bentley-continental-gt-speed.blend',
    assetVersion: 'v3',
    groundLiftM: 0.08,
    shadowFootprintM: [2.65, 5.45],
    isDedicatedGlb: true,
    interiorAvailable: false,
    cockpitHidePrefixes: ['Glasshouse', 'Windscreen', 'RearWindow', 'FrontGrille', 'Grille', 'Headlight', 'FrontSplitter', 'WheelFrontL', 'WheelFrontR'],
    notes: 'Reconstructed for 4th-gen single oval headlamp + horizontal LED brow, upright matrix grille, hollow 10-spoke wheels, rotors & calipers. Not official Bentley CAD.',
  },
};

export function getVehicleAssetManifest(id: string): VehicleAssetManifestEntry {
  return DEDICATED_MANIFESTS[id] ?? { id, ...DEFAULT_FALLBACK };
}

export function getVersionedAssetUrl(path: string | null, version: string): string | null {
  if (!path) return null;
  return `${publicUrl(path)}?v=${encodeURIComponent(version)}`;
}

export function getFleetAssetTierCounts(vehicleIds: string[]) {
  const counts = { A: 0, B: 0, C: 0, total: vehicleIds.length };
  for (const id of vehicleIds) {
    const tier = getVehicleAssetManifest(id).assetTier;
    counts[tier] += 1;
  }
  return counts;
}
