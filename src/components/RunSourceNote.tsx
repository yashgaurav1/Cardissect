'use client';

import React from 'react';
import { useSimulationStore } from '../stores/simulationStore';

/** One line saying whether the run's speed, rpm and gear are computed or scripted. */
export function RunSourceNote({ className = '' }: { className?: string }) {
  const source = useSimulationStore((s) => s.telemetry.runSource);
  const text =
    source === 'longitudinal-model'
      ? 'Computed by a longitudinal model from the published mass, power, gearing, aero and tyres.'
      : 'Scripted profile shaped by the record; not a physics result.';
  return <p className={`font-sans text-[12px] leading-snug text-ivory-muted normal-case tracking-normal ${className}`}>{text}</p>;
}
