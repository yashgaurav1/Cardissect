'use client';

import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, ToneMapping, N8AO } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { getGPUTier } from 'detect-gpu';
import { useUIStore, QualityTier } from '../stores/uiStore';

/**
 * Quality tiers.
 * - performance: low-poly model (model.low.glb), DPR 1, no post-processing.
 * - high: full model, DPR up to 1.5, bloom on emissives and AgX tone mapping.
 * - ultra: as high, DPR up to 2, plus N8AO ambient occlusion.
 * The tier comes from detect-gpu, drops to performance when drei's PerformanceMonitor sees
 * sustained low frame rates, and can be forced with ?tier=low|high|ultra.
 */
export interface TierSettings {
  lowPolyModel: boolean;
  dpr: number;
  post: 'none' | 'basic' | 'full';
}

export function tierSettings(tier: QualityTier, deviceDpr = 1): TierSettings {
  if (tier === 'performance') return { lowPolyModel: true, dpr: 1, post: 'none' };
  if (tier === 'high') return { lowPolyModel: false, dpr: Math.min(1.5, deviceDpr), post: 'basic' };
  return { lowPolyModel: false, dpr: Math.min(2, deviceDpr), post: 'full' };
}

const URL_TIERS: Record<string, QualityTier> = { low: 'performance', performance: 'performance', high: 'high', ultra: 'ultra' };

/** Picks the initial tier once: URL override first, else the detected GPU tier. */
export function useQualityTierDetection() {
  const setQualityTier = useUIStore((s) => s.setQualityTier);
  useEffect(() => {
    if (useUIStore.getState().qualityTierResolved) return; // already decided (canvas persists across routes)
    if (typeof window !== 'undefined' && (window as any).__cardissect_qa) {
      setQualityTier('high');
      useUIStore.setState({ qualityTierResolved: true, lowPolyModel: false });
      return;
    }
    const forced = new URLSearchParams(window.location.search).get('tier');
    if (forced && URL_TIERS[forced]) {
      setQualityTier(URL_TIERS[forced]);
      useUIStore.setState({ qualityTierLocked: true, qualityTierResolved: true, lowPolyModel: URL_TIERS[forced] === 'performance' });
      return;
    }
    let mounted = true;

    // Self-hosted benchmarks with 800ms fallback timeout (P5/R4)
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('detect-gpu timeout')), 800);
    });

    Promise.race([
      getGPUTier({ benchmarksURL: '/benchmarks' }),
      timeoutPromise,
    ])
      .then((gpu) => {
        if (!mounted) return;
        // P6: phones (<768px or low-tier mobile) default to performance tier (model.low.glb)
        const isPhone = typeof window !== 'undefined' && (window.innerWidth < 768 || (gpu.isMobile && gpu.tier < 3));
        if (isPhone) {
          setQualityTier('performance');
          return;
        }
        // detect-gpu rates some integrated GPUs (e.g. Intel UHD) as tier 3; N8AO then drops them to ~12 fps.
        const integrated = /intel|uhd|iris|apple m\d|adreno|mali/i.test(gpu.gpu ?? '');
        const tier: QualityTier = gpu.tier >= 3 ? (integrated ? 'high' : 'ultra') : gpu.tier === 2 ? 'high' : 'performance';
        setQualityTier(tier);
      })
      .catch(() => {
        if (!mounted) return;
        const isPhone = typeof window !== 'undefined' && window.innerWidth < 768;
        setQualityTier(isPhone ? 'performance' : 'high');
      })
      .finally(() => useUIStore.setState((st) => ({ qualityTierResolved: true, lowPolyModel: st.qualityTier === 'performance' })));
    return () => {
      mounted = false;
    };
  }, [setQualityTier]);
}

export function PostEffects({ mode }: { mode: TierSettings['post'] }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  // The composer turns the renderer's clearing off for good; without it, old frames would show through
  useEffect(() => {
    if (mode !== 'none') return;
    gl.autoClear = true;
    invalidate();
  }, [mode, gl, invalidate]);
  if (mode === 'none') return null; // the renderer then does AgX itself (StudioCanvas), so tiers match
  // Smooth edges where pixels are large; at high pixel density they already look smooth
  const msaa = window.devicePixelRatio < 1.5 ? 4 : 0;
  if (mode === 'basic') {
    return (
      <EffectComposer multisampling={msaa}>
        <Bloom intensity={0.16} luminanceThreshold={1.0} luminanceSmoothing={0.1} />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={msaa}>
      <N8AO aoRadius={0.6} intensity={1.2} distanceFalloff={0.6} halfRes />
      <Bloom intensity={0.16} luminanceThreshold={1.0} luminanceSmoothing={0.1} />
      <ToneMapping mode={ToneMappingMode.AGX} />
    </EffectComposer>
  );
}
