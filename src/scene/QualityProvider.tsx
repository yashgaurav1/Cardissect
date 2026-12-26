'use client';

import React from 'react';
import { PerformanceMonitor } from '@react-three/drei';
import { PostEffects, tierSettings, useQualityTierDetection } from './qualityTiers';
import { useUIStore } from '../stores/uiStore';

interface QualityProviderProps {
  children?: React.ReactNode;
}

export function QualityProvider({ children }: QualityProviderProps) {
  const qualityTier = useUIStore((s) => s.qualityTier);
  const setQualityTier = useUIStore((s) => s.setQualityTier);

  useQualityTierDetection();
  const tier = tierSettings(qualityTier, typeof window === 'undefined' ? 1 : window.devicePixelRatio);

  return (
    <>
      <PerformanceMonitor
        onDecline={() => {
          if (!useUIStore.getState().qualityTierLocked) setQualityTier('performance');
        }}
      />
      {children}
      <PostEffects mode={tier.post} />
    </>
  );
}

export function useCurrentTier() {
  const qualityTier = useUIStore((s) => s.qualityTier);
  return tierSettings(qualityTier, typeof window === 'undefined' ? 1 : window.devicePixelRatio);
}
