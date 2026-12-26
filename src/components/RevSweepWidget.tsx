'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Volume2, Square, Play, Sparkles } from 'lucide-react';
import { useSimulationStore } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import { IS_PERSONAL_BUILD } from '../types/privateAssets';

export function RevSweepWidget() {
  const [isSweeping, setIsSweeping] = useState(false);
  const [sweepRpm, setSweepRpm] = useState<number | null>(null);
  const [audioLabel, setAudioLabel] = useState<string>('Synthesised from cylinder count and firing order');

  const vehicle = useVehicleStore((s) => s.vehicleData);
  const setManualRPM = useSimulationStore((s) => s.setManualRPM);
  const setSoundEnabled = useUIStore((s) => s.setSoundEnabled);
  const setEngineRunning = useUIStore((s) => s.setEngineRunning);

  const animRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  const isElectric = !vehicle?.engine && !!vehicle?.electricDrive;
  const redline = vehicle?.engine?.redlineRPM?.value ?? (isElectric ? 18000 : 8500);
  const idle = isElectric ? 0 : 850;
  const cylinders = vehicle?.engine?.architecture === 'Flat-6' || vehicle?.engine?.architecture === 'I6' || vehicle?.engine?.architecture === 'V6'
    ? 6
    : vehicle?.engine?.architecture === 'V10'
    ? 10
    : vehicle?.engine?.architecture === 'V12'
    ? 12
    : vehicle?.engine?.architecture === 'W16' || vehicle?.engine?.architecture === 'V16'
    ? 16
    : 8;

  // Personal build check
  useEffect(() => {
    if (IS_PERSONAL_BUILD && vehicle && typeof window !== 'undefined') {
      fetch('/api/private-assets/manifest.json')
        .then((res) => (res.ok ? res.json() : null))
        .then((manifest) => {
          if (!manifest?.assets) return;
          const clips = manifest.assets.filter((a: any) => a.carId === vehicle.slug && a.kind.startsWith('audio'));
          if (clips.length > 0) {
            setAudioLabel(`Recording (personal build): ${clips[0].sourceNote}`);
          }
        })
        .catch(() => {});
    }
  }, [vehicle]);

  const stopSweep = () => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    setIsSweeping(false);
    setSweepRpm(null);
    setManualRPM(null);
  };

  const startSweep = () => {
    stopSweep();
    setIsSweeping(true);
    setSoundEnabled(true);
    setEngineRunning(true);

    const DURATION = 4000; // 4 seconds total (2s up, 2s down)
    const startTime = performance.now();
    startTimeRef.current = startTime;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed >= DURATION) {
        stopSweep();
        return;
      }

      const half = DURATION / 2;
      let curRpm = idle;

      if (elapsed < half) {
        // Up-sweep: smooth quadratic acceleration
        const progress = elapsed / half;
        const easeIn = progress * progress;
        curRpm = idle + easeIn * (redline - idle);
      } else {
        // Down-sweep: exponential engine braking decay
        const progress = (elapsed - half) / half;
        const easeOut = 1 - Math.pow(1 - progress, 2);
        curRpm = redline - easeOut * (redline - idle);
      }

      const clampedRpm = Math.round(curRpm);
      setSweepRpm(clampedRpm);
      setManualRPM(clampedRpm);

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const displayRpm = sweepRpm ?? idle;
  const firingFreq = isElectric
    ? Math.round((displayRpm / 60) * 9.0)
    : Math.round((displayRpm / 60) * (cylinders / 2));

  return (
    <div className="border border-surface-border bg-surface-elevated p-3 space-y-2.5 font-sans">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-titanium text-[11px] font-mono uppercase tracking-wider">
          <Volume2 size={13} />
          <span>Acoustic Frequency</span>
        </div>
        <span className="text-[10px] font-mono text-stone">
          {isSweeping ? `${displayRpm} RPM` : `Redline ${redline} RPM`}
        </span>
      </div>

      <div className="space-y-1">
        <p className="text-[13px] leading-tight text-ivory">
          {isElectric ? 'Electric Traction Inverter Whine' : 'Combustion Pulse & Resonator Sweep'}
        </p>
        <p className="text-[11px] text-stone leading-normal line-clamp-2">
          {audioLabel}
        </p>
      </div>

      {/* Mini Tachometer Bar */}
      <div className="space-y-1">
        <div className="w-full bg-surface-elevated h-1.5 overflow-hidden">
          <div
            className="h-full bg-titanium transition-all duration-75"
            style={{ width: `${Math.min(100, Math.max(0, ((displayRpm - idle) / (redline - idle)) * 100))}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] font-mono text-stone">
          <span>{idle} RPM</span>
          <span>{firingFreq} Hz ({isElectric ? 'inverter' : 'firing'})</span>
          <span>{redline} RPM</span>
        </div>
      </div>

      <button
        onClick={isSweeping ? stopSweep : startSweep}
        className={`w-full py-2 px-3 flex items-center justify-center gap-2 text-xs font-mono uppercase tracking-wider transition-colors border ${
          isSweeping
            ? 'bg-surface-elevated border-titanium text-titanium'
            : 'border-surface-border hover:border-ivory text-ivory bg-surface'
        }`}
        aria-label={isSweeping ? 'Stop rev sweep' : 'Play rev sweep'}
      >
        {isSweeping ? <Square size={12} className="fill-current" /> : <Play size={12} className="fill-current" />}
        <span>{isSweeping ? 'Stop Sweep' : 'Listen to Rev Sweep (4s)'}</span>
      </button>
    </div>
  );
}
