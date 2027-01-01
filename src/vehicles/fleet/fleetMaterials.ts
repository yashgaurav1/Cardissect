import * as THREE from 'three';
import { selectedLook } from '../../scene/selectedLook';
import {
  createBrushedMetalTexture,
  createCarbonBumpTexture,
  createCastMetalTexture,
  createClearcoatFlakeTexture,
  createLampBumpTexture,
  createTyreBumpTexture,
} from './fleetTextures';


export interface FleetMaterials {
  solid: THREE.MeshStandardMaterial;
  dim: THREE.MeshStandardMaterial;
  tyre: THREE.MeshStandardMaterial;
  tyreDim: THREE.MeshStandardMaterial;
  paint: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  ghost: THREE.MeshStandardMaterial;
  selected: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  seam: THREE.MeshBasicMaterial;
  lamp: THREE.MeshPhysicalMaterial;
  tail: THREE.MeshPhysicalMaterial;
}

export type PaintFinishPreset = 'lacquer' | 'grand-tourer' | 'track-satin' | 'classic-enamel';

const FINISH_PRESETS: Record<PaintFinishPreset, { roughness: number; metalness: number; clearcoat: number; clearcoatRoughness: number; envMapIntensity: number }> = {
  lacquer: { roughness: 0.16, metalness: 0.48, clearcoat: 1.0, clearcoatRoughness: 0.042, envMapIntensity: 1.28 },
  'grand-tourer': { roughness: 0.12, metalness: 0.56, clearcoat: 1.0, clearcoatRoughness: 0.025, envMapIntensity: 1.42 },
  'track-satin': { roughness: 0.24, metalness: 0.42, clearcoat: 0.85, clearcoatRoughness: 0.11, envMapIntensity: 1.15 },
  'classic-enamel': { roughness: 0.22, metalness: 0.28, clearcoat: 0.72, clearcoatRoughness: 0.09, envMapIntensity: 1.08 },
};

export function inferPaintPreset(make = '', model = '', year?: number | null): PaintFinishPreset {
  const m = `${make} ${model}`.toLowerCase();
  if (year && year < 1995) return 'classic-enamel';
  if (m.includes('bentley') || m.includes('rolls-royce') || m.includes('maybach') || m.includes('vanquish')) return 'grand-tourer';
  if (m.includes('sto') || m.includes('valkyrie') || m.includes('jesko') || m.includes('gt3')) return 'track-satin';
  return 'lacquer';
}

export function createFleetMaterials(
  paintColor: string,
  isWhite = true,
  finishPreset: PaintFinishPreset = 'lacquer'
): FleetMaterials {
  const preset = FINISH_PRESETS[finishPreset];
  const carbonBump = createCarbonBumpTexture();
  const tyreBump = createTyreBumpTexture();
  const lampBump = createLampBumpTexture();
  const flakeBump = createClearcoatFlakeTexture();
  const brushedBump = createBrushedMetalTexture();
  const castBump = createCastMetalTexture();

  const solid = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.54, envMapIntensity: 0.88, bumpMap: castBump ?? undefined, bumpScale: 0.0024 });
  // Matte, or the studio lights turn see-through parts white
  const dim = new THREE.MeshStandardMaterial({ color: isWhite ? '#8a8780' : '#ffffff', roughness: 1, metalness: 0, envMapIntensity: 0.3, transparent: true, opacity: 0.17, depthWrite: false });

  const tyre = new THREE.MeshStandardMaterial({ color: '#171615', roughness: 0.92, metalness: 0.0, envMapIntensity: 0.3, bumpMap: tyreBump ?? undefined, bumpScale: 0.013 });
  const tyreDim = tyre.clone();
  tyreDim.transparent = true;
  tyreDim.opacity = 0.12;
  tyreDim.depthWrite = false;

  // Metallic clearcoat lacquer tuned per vehicle category preset
  const paint = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    roughness: preset.roughness,
    metalness: preset.metalness,
    clearcoat: preset.clearcoat,
    clearcoatRoughness: preset.clearcoatRoughness,
    envMapIntensity: preset.envMapIntensity,
    bumpMap: flakeBump ?? undefined,
    bumpScale: 0.0018,
  });

  // Glasshouse: deep smoked automotive tint with crisp clearcoat softbox reflections
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#0c1218',
    roughness: 0.05,
    metalness: 0.34,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.65,
    transparent: true,
    opacity: 0.88,
    depthWrite: true,
    side: THREE.FrontSide,
  });

  const ghost = new THREE.MeshStandardMaterial({ color: '#8C867B', roughness: 0.6, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false });
  const selected = new THREE.MeshStandardMaterial(selectedLook(isWhite));

  // Dry matte-weave carbon fibre: low diffuse albedo & high roughness prevent front rim-light/overhead specular blowout
  const trim = new THREE.MeshStandardMaterial({ color: '#0c0b0a', roughness: 0.84, metalness: 0.02, envMapIntensity: 0.14, bumpMap: carbonBump ?? undefined, bumpScale: 0.016 });
  // Neutral brushed satin aluminium/titanium brightwork for grille vanes, DRL blades, Bugatti C-line, and handles
  const metal = new THREE.MeshStandardMaterial({ color: '#B4AFA7', roughness: 0.24, metalness: 0.88, envMapIntensity: 1.42, bumpMap: brushedBump ?? undefined, bumpScale: 0.003 });
  const seam = new THREE.MeshBasicMaterial({ color: '#0d0b0a' });

  const lamp = new THREE.MeshPhysicalMaterial({ color: '#e8e5de', roughness: 0.05, metalness: 0.2, clearcoat: 1, emissive: '#fff6e6', emissiveIntensity: 0.52, bumpMap: lampBump ?? undefined, bumpScale: 0.006 });
  const tail = new THREE.MeshPhysicalMaterial({ color: '#9e1913', roughness: 0.1, metalness: 0.1, clearcoat: 1, emissive: '#d6261c', emissiveIntensity: 0.9 });

  return { solid, dim, tyre, tyreDim, paint, glass, ghost, selected, trim, metal, seam, lamp, tail };
}

export function disposeFleetMaterials(materials: FleetMaterials): void {
  Object.values(materials).forEach((m: THREE.Material) => {
    (m as THREE.MeshStandardMaterial).bumpMap?.dispose();
    m.dispose();
  });
}
