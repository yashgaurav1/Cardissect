import type { QualityTier } from '../stores/uiStore';

export interface DetectedGpu {
  tier: number;
  /** detect-gpu's own verdict: 'BENCHMARK' when the GPU is in its list, 'FALLBACK' when it is not. */
  type?: string;
  isMobile?: boolean;
  gpu?: string;
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render/i;
// detect-gpu rates some integrated GPUs (e.g. Intel UHD) as tier 3; ambient occlusion then drops them to ~12 fps.
const INTEGRATED = /intel|uhd|iris|apple (m\d|gpu)|adreno|mali/i;

/** The starting quality for a device. Phones always start on the light models. */
export function chooseTier(gpu: DetectedGpu, width: number, renderer = gpu.gpu ?? ''): QualityTier {
  if (width < 768 || (gpu.isMobile && gpu.tier < 3)) return 'performance';
  if (SOFTWARE.test(renderer)) return 'performance';
  // A desktop GPU missing from the list reports tier 1, but is usually newer than the list, not weaker.
  // Start it on high; the frame-rate monitor still steps it down if it struggles.
  if (gpu.type === 'FALLBACK') return 'high';
  if (gpu.tier >= 3) return INTEGRATED.test(renderer) ? 'high' : 'ultra';
  return gpu.tier === 2 ? 'high' : 'performance';
}
