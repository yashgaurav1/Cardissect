'use client';

import { useEffect, useRef } from 'react';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';
import { EngineAudio, VehicleAudioConfig } from './EngineAudio';
import { IS_PERSONAL_BUILD } from '../types/privateAssets';

export function useEngineAudio(vehicleConfig?: VehicleAudioConfig) {
  const audioRef = useRef<EngineAudio | null>(null);

  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const soundVolume = useUIStore((s) => s.soundVolume);
  const engineRunning = useUIStore((s) => s.engineRunning);
  const toggleSound = useUIStore((s) => s.toggleSound);

  const dissectionLevel = useVehicleStore((s) => s.dissectionLevel);

  // Restore saved volume preference (audio stays muted on load per autoplay rules)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('cardissect.soundVolume');
      if (saved !== null) {
        const parsed = parseFloat(saved);
        if (Number.isFinite(parsed)) useUIStore.getState().setSoundVolume(parsed);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  // 1. Initialize or update EngineAudio instance
  useEffect(() => {
    if (!vehicleConfig) return;

    const audio = new EngineAudio(vehicleConfig);
    audioRef.current = audio;

    // Check personal build manifest if active
    if (IS_PERSONAL_BUILD && typeof window !== 'undefined') {
      fetch('/api/private-assets/manifest.json')
        .then((res) => (res.ok ? res.json() : null))
        .then((manifest) => {
          if (!manifest?.assets) return;
          const clips = manifest.assets.filter((a: any) => a.carId === vehicleConfig.slug && a.kind.startsWith('audio'));
          if (clips.length > 0) {
            audio.setAudioLabel(`Recording (personal build): ${clips[0].sourceNote}`);
          }
        })
        .catch(() => {});
    }

    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, [vehicleConfig]);

  // 2. Keyboard shortcut 'M' for mute/unmute
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleSound();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSound]);

  // 3. Sync volume and mute state
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.setVolume(soundVolume);
      audioRef.current.setMuted(!soundEnabled);
    }
  }, [soundEnabled, soundVolume]);

  // 4. Start/Stop playback based on Moving level or engineRunning
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const shouldPlay = soundEnabled && (dissectionLevel === 4 || engineRunning);

    if (shouldPlay && !audio.isAudioRunning()) {
      audio.start().catch(() => {});
    } else if (!shouldPlay && audio.isAudioRunning()) {
      audio.stop();
    }
  }, [soundEnabled, dissectionLevel, engineRunning]);

  // 5. High-rate parameter updates from simulation telemetry
  useEffect(() => {
    let animId: number;

    const updateFrame = () => {
      const audio = audioRef.current;
      if (audio && audio.isAudioRunning()) {
        const simState = useSimulationStore.getState();
        const uiState = useUIStore.getState();
        const vehicleState = useVehicleStore.getState();
        const telemetry = simState.telemetry;
        const rpm = simState.manualRPM ?? telemetry?.engineRPM ?? 850;
        const speedKmh = telemetry?.speedKMH ?? 0;
        const throttle = telemetry
          ? Math.max(0, Math.min(1, telemetry.accelG > 0 ? telemetry.accelG / 1.0 : (dissectionLevel === 4 && simState.isPlaying ? 0.7 : 0.05)))
          : 0.1;

        const isCabin = uiState.activeTab === 'cockpit';
        const isBay = vehicleState.selectedPartId
          ? (vehicleState.selectedPartId.includes('engine') ||
             vehicleState.selectedPartId.includes('motor') ||
             vehicleState.selectedPartId.includes('intake'))
          : false;
        const perspective = isCabin ? 'interior' : isBay ? 'engine-bay' : 'exterior';

        audio.update(rpm, throttle, speedKmh, perspective);
      }
      animId = requestAnimationFrame(updateFrame);
    };

    animId = requestAnimationFrame(updateFrame);
    return () => cancelAnimationFrame(animId);
  }, [dissectionLevel]);

  return {
    audio: audioRef.current,
    soundEnabled,
    soundVolume,
    engineRunning,
  };
}
