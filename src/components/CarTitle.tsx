'use client';

import React from 'react';
import Link from 'next/link';
import type { VehicleRecord } from '../types/vehicle';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';

/** The car's name over its 3D view, with the facts its record holds and the way to the track. Steps back once the car opens. */
export function CarTitle({ slug, vehicle, hidden }: { slug: string; vehicle: VehicleRecord; hidden: boolean }) {
  const open = useVehicleStore((s) => s.dissectionLevel > 0);
  const backdrop = useUIStore((s) => s.studioBackdrop);
  const v = vehicle as any;
  const cc = v.engine?.displacementCC?.value;
  const kW = v.electricDrive?.combinedOutputPowerKW?.value ?? v.engine?.peakPowerKW?.value ?? (v.engine?.peakPowerHP?.value ? Math.round(v.engine.peakPowerHP.value * 0.7457) : null);
  const to100 = v.performance?.acceleration0to100KMH?.value;
  const facts = [v.productionStart, v.engine ? [cc && `${(cc / 1000).toFixed(1)} L`, v.engine.architecture].filter(Boolean).join(' ') : 'Electric', kW && `${kW.toLocaleString('en-GB')} kW`, to100 && `0–100 km/h in ${to100} s`].filter(Boolean);
  if (hidden) return null;
  return (
    <div data-studio={backdrop} className="pointer-events-none absolute left-4 top-4 z-10 max-w-[calc(100%-2rem)] sm:left-7 sm:top-6">
      <p aria-hidden className={`origin-top-left font-serif leading-[0.95] transition-transform duration-500 ${open ? 'scale-[0.5]' : ''}`}>
        <span className="block text-[24px] text-ivory-muted sm:text-[30px]">{v.make}</span>
        <em className="block text-[46px] italic text-ivory sm:text-[72px]">{v.model}</em>
      </p>
      <div className={`transition-opacity duration-300 ${open ? 'invisible opacity-0' : ''}`}>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px] tabular-nums text-ivory sm:text-[15px]">{facts.map((f) => <span key={String(f)}>{f}</span>)}</p>
        <Link href={`/drive/${slug}`} className="pointer-events-auto mt-5 inline-flex min-h-[46px] items-center bg-ivory px-6 text-[15px] font-medium text-[var(--button-ink)] transition-opacity hover:opacity-85" style={{ '--button-ink': backdrop === 'white' ? '#F7F6F3' : '#0E0D0B' } as React.CSSProperties}>Drive this car</Link>
      </div>
    </div>
  );
}
