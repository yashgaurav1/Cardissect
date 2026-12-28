export type EnvironmentProfileId = 'proving-ground' | 'racing-circuit' | 'scenic-road' | 'studio';

export interface EnvironmentProfile {
  id: EnvironmentProfileId;
  label: string;
  skyBg: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  exposure: number;
  showSky: boolean;
  turbidity: number;
  rayleigh: number;
  mieCoeff: number;
  showScenery: boolean;
  roadRoughness: number;
  envTopColor: string;
  envSideLColor: string;
  envSideRColor: string;
  envIntensity: number;
  dustColor: string;
  smokeColor: string;
}

export const ENVIRONMENT_ORDER: EnvironmentProfileId[] = [
  'proving-ground',
  'racing-circuit',
  'scenic-road',
  'studio',
];

export const ENVIRONMENT_PROFILES: Record<EnvironmentProfileId, EnvironmentProfile> = {
  'proving-ground': {
    id: 'proving-ground',
    label: 'Proving',
    skyBg: '#b8cde0',
    fogColor: '#c8d8e6',
    fogNear: 180,
    fogFar: 740,
    sunPos: [120, 62, -90],
    sunColor: '#fff5e4',
    sunIntensity: 2.25,
    hemiSky: '#d4e6f8',
    hemiGround: '#4a4b42',
    hemiIntensity: 0.85,
    exposure: 1.04,
    showSky: true,
    turbidity: 4.2,
    rayleigh: 1.15,
    mieCoeff: 0.005,
    showScenery: true,
    roadRoughness: 0.82,
    envTopColor: '#cfe2f7',
    envSideLColor: '#e6eff8',
    envSideRColor: '#ffeede',
    envIntensity: 2.1,
    dustColor: '#8d8068',
    smokeColor: '#d9d7d2',
  },
  'racing-circuit': {
    id: 'racing-circuit',
    label: 'Circuit',
    skyBg: '#d8b798',
    fogColor: '#d6bea4',
    fogNear: 140,
    fogFar: 620,
    sunPos: [160, 22, -110],
    sunColor: '#ffd9ad',
    sunIntensity: 2.65,
    hemiSky: '#e8c9a8',
    hemiGround: '#3d372e',
    hemiIntensity: 0.72,
    exposure: 1.0,
    showSky: true,
    turbidity: 8.5,
    rayleigh: 2.2,
    mieCoeff: 0.012,
    showScenery: true,
    roadRoughness: 0.76,
    envTopColor: '#f5d9b8',
    envSideLColor: '#ffdfc0',
    envSideRColor: '#9eb4d4',
    envIntensity: 2.0,
    dustColor: '#8a7254',
    smokeColor: '#d8d0c6',
  },
  'scenic-road': {
    id: 'scenic-road',
    label: 'Scenic',
    skyBg: '#9aaab8',
    fogColor: '#a2b0bc',
    fogNear: 90,
    fogFar: 460,
    sunPos: [60, 85, 40],
    sunColor: '#e8eff7',
    sunIntensity: 1.45,
    hemiSky: '#c6d2de',
    hemiGround: '#3e4439',
    hemiIntensity: 0.95,
    exposure: 1.06,
    showSky: true,
    turbidity: 10.0,
    rayleigh: 0.65,
    mieCoeff: 0.018,
    showScenery: true,
    roadRoughness: 0.42, // damp alpine sheen
    envTopColor: '#d6e0ea',
    envSideLColor: '#c4d0db',
    envSideRColor: '#d0d8e0',
    envIntensity: 1.75,
    dustColor: '#756f60',
    smokeColor: '#c9ced4',
  },
  studio: {
    id: 'studio',
    label: 'Studio',
    skyBg: '#111113',
    fogColor: '#111113',
    fogNear: 45,
    fogFar: 180,
    sunPos: [18, 28, -14],
    sunColor: '#fff6e8',
    sunIntensity: 1.85,
    hemiSky: '#8c96a4',
    hemiGround: '#1a1a1c',
    hemiIntensity: 0.52,
    exposure: 1.12,
    showSky: false,
    turbidity: 2.0,
    rayleigh: 0.5,
    mieCoeff: 0.002,
    showScenery: false,
    roadRoughness: 0.3,
    envTopColor: '#ffffff',
    envSideLColor: '#eaf2ff',
    envSideRColor: '#fff2e2',
    envIntensity: 2.8,
    dustColor: '#5c5852',
    smokeColor: '#8d8b87',
  },
};
