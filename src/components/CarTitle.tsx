'use client';

import React from 'react';
import Link from 'next/link';
import type { VehicleRecord } from '../types/vehicle';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';

/** "Mid-RWD" in words. */
function layoutWords(layout: unknown, engine: boolean): string | null {
  if (typeof layout !== 'string') return null;
  const where = /^Mid/.test(layout) ? 'Mid-engined' : /^Rear/.test(layout) ? 'Rear-engined' : 'Front-engined';
  const driven = /AWD$/.test(layout) ? 'four-wheel drive' : 'rear-wheel drive';
  return engine ? `${where}, ${driven}` : driven[0].toUpperCase() + driven.slice(1);
}

/** The car's name over its 3D view, with the facts its record holds and the way to the track. Steps back once the car opens. */
export function CarTitle({ slug, vehicle, hidden }: { slug: string; vehicle: VehicleRecord; hidden: boolean }) {
  const open = useVehicleStore((s) => s.dissectionLevel > 0);
  const backdrop = useUIStore((s) => s.studioBackdrop);
  const v = vehicle as any;
  const sure = (x: any) => (x?.value && x.confidence === 'estimated' ? 'est.' : '');
  const powerOf = [v.electricDrive?.combinedOutputPowerKW, v.engine?.peakPowerKW, v.engine?.peakPowerHP].find((x) => x?.value);
  const cc = v.engine?.displacementCC?.value;
  const kW = v.electricDrive?.combinedOutputPowerKW?.value ?? v.engine?.peakPowerKW?.value ?? (v.engine?.peakPowerHP?.value ? Math.round(v.engine.peakPowerHP.value * 0.7457) : null);
  const to100 = v.performance?.acceleration0to100KMH?.value;
  const top = v.performance?.topSpeedKMH?.value;
  const ready = v.mass?.curbWeightDIN_KG?.value;
  const weight = ready ?? v.mass?.dryWeightKG?.value;
  const facts = [v.productionStart, v.engine ? [cc && `${(cc / 1000).toFixed(1)} litre`, v.engine.architecture].filter(Boolean).join(' ') : 'Electric', layoutWords(v.layout, !!v.engine)].filter(Boolean);
  const figures = [
    [kW && kW.toLocaleString('en-GB'), 'kW', 'Power', sure(powerOf)],
    [to100, 's', '0 to 100 km/h', sure(v.performance?.acceleration0to100KMH)],
    [top, 'km/h', 'Top speed', sure(v.performance?.topSpeedKMH)],
    [weight && weight.toLocaleString('en-GB'), 'kg', ready ? 'Ready to drive' : 'Dry weight', sure(ready ? v.mass?.curbWeightDIN_KG : v.mass?.dryWeightKG)],
  ].filter(([value]) => value);
  if (hidden) return null;
  return (
    <>
    <div data-studio={backdrop} className="pointer-events-none absolute left-4 top-4 z-10 max-w-[calc(100%-2rem)] sm:left-7 sm:top-6">
      <p aria-hidden className={`origin-top-left font-serif leading-[0.95] transition-transform duration-500 ${open ? 'scale-[0.5]' : ''}`}>
        <span className="block text-[24px] text-ivory-muted sm:text-[32px]">{v.make}</span>
        <em className="block text-[46px] italic text-ivory sm:text-[84px]">{v.model}</em>
      </p>
      <div className={`transition-opacity duration-300 ${open ? 'invisible opacity-0' : ''}`}>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px] tabular-nums text-ivory sm:text-[15px]">{facts.map((f) => <span key={String(f)}>{f}</span>)}</p>
        <Link href={`/drive/${slug}`} className="pointer-events-auto mt-5 inline-flex min-h-[46px] items-center bg-ivory px-6 text-[15px] font-medium text-[var(--button-ink)] transition-opacity hover:opacity-85" style={{ '--button-ink': backdrop === 'white' ? '#F7F6F3' : '#0E0D0B' } as React.CSSProperties}>Drive this car</Link>
      </div>
    </div>
    <dl data-studio={backdrop} className={`pointer-events-none absolute right-8 top-7 z-10 hidden text-right transition-opacity duration-300 lg:block [@media(max-height:700px)]:hidden ${open ? 'invisible opacity-0' : ''}`}>
      {figures.map(([value, unit, label, est]) => (
        <div key={label} className="mb-5 flex flex-col-reverse">
          <dt className="text-[13px] text-ivory-muted">{label}{est && <span title="No document behind this figure yet">, {est}</span>}</dt>
          <dd className="font-serif text-[38px] leading-none tabular-nums text-ivory">{value}<span className="ml-1.5 font-sans text-[14px] text-ivory-muted">{unit}</span></dd>
        </div>
      ))}
    </dl>
    {/* Phones: the same figures in a row under the car */}
    <dl data-studio={backdrop} className={`pointer-events-none absolute inset-x-4 bottom-16 z-10 grid grid-cols-4 gap-2 transition-opacity duration-300 sm:hidden [@media(max-height:620px)]:hidden ${open ? 'invisible opacity-0' : ''}`}>
      {figures.map(([value, unit, label, est]) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="mt-1 text-[12px] leading-tight text-ivory-muted">{label === '0 to 100 km/h' ? '0–100' : label === 'Ready to drive' ? 'Weight' : label}{est && `, ${est}`}</dt>
          <dd className="whitespace-nowrap font-serif text-[24px] leading-none tabular-nums text-ivory">{value}<span className="ml-1 font-sans text-[12px] text-ivory-muted">{unit}</span></dd>
        </div>
      ))}
    </dl>
    </>
  );
}
