export type EnvironmentProfileId = 'afternoon' | 'dusk' | 'overcast';

/** Colours are linear RGB; the sky, fog and reflections are all drawn from the same few values, so they agree. */
export interface EnvironmentProfile {
  label: string;
  sun: [number, number, number];
  sunColour: string;
  sunPower: number;
  zenith: [number, number, number];
  horizon: [number, number, number];
  glow: [number, number, number];
  clouds: number;
  fogFrom: number;
  fogTo: number;
  fill: number;
  exposure: number;
  roughness: number;
  /** Standing water on the road, 0..1. */
  wet: number;
  lampsNeeded: boolean;
}

export const ENVIRONMENT_ORDER: EnvironmentProfileId[] = ['afternoon', 'dusk', 'overcast'];

export const ENVIRONMENT_PROFILES: Record<EnvironmentProfileId, EnvironmentProfile> = {
  afternoon: {
    label: 'Late afternoon', sun: [-0.62, 0.42, 0.66], sunColour: '#ffdfb4', sunPower: 5.6,
    zenith: [0.075, 0.2, 0.47], horizon: [0.6, 0.7, 0.78], glow: [1.3, 0.85, 0.45], clouds: 0.55,
    fogFrom: 260, fogTo: 2700, fill: 0.84, exposure: 1.12, roughness: 0.8, wet: 0, lampsNeeded: false,
  },
  dusk: {
    label: 'Dusk', sun: [-0.72, 0.13, 0.68], sunColour: '#ff9f5e', sunPower: 3.1,
    zenith: [0.085, 0.13, 0.27], horizon: [0.58, 0.38, 0.3], glow: [1.7, 0.62, 0.2], clouds: 0.75,
    fogFrom: 160, fogTo: 1900, fill: 1.15, exposure: 1.45, roughness: 0.72, wet: 0, lampsNeeded: true,
  },
  overcast: {
    label: 'After rain', sun: [0.4, 0.8, 0.45], sunColour: '#dfe6ec', sunPower: 1.5,
    zenith: [0.33, 0.37, 0.41], horizon: [0.55, 0.58, 0.6], glow: [0.12, 0.12, 0.12], clouds: 1,
    fogFrom: 70, fogTo: 1300, fill: 0.85, exposure: 1.02, roughness: 0.34, wet: 1, lampsNeeded: true,
  },
};
