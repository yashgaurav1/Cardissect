import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { SpecTable, type SpecRow } from '../../components/SpecTable';
import { layoutWords } from '../../utils/layoutWords';
import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';

export const metadata: Metadata = {
  title: 'Side by side · Car Dissect',
  description: 'Grounded engineering comparison across Flat six or inline six, NA vs Turbo, Two driven wheels or four, ICE vs EV, and Manual vs Dual-Clutch vs Automatic transmissions.',
};

type SpecVal = { value?: number | null; unit?: string; confidence?: string } | null | undefined;

function fmt(s: SpecVal, suffix = ''): string {
  if (!s || typeof s.value !== 'number') return '—';
  const tag = s.confidence === 'published' ? '' : s.confidence === 'derived' ? ' (derived)' : ' (est.)';
  return `${s.value.toLocaleString()}${suffix}${tag}`;
}

interface ComparisonCardData {
  id: string;
  label: string;
  summary: string;
  tradeoff: string;
}

interface ComparisonGroup {
  id: string;
  title: string;
  subtitle: string;
  cards: ComparisonCardData[];
}

function car(id: string): any {
  return (VEHICLE_REGISTRY as Record<string, any>)[id];
}

function powerLabel(v: any): string {
  const kw = v?.engine?.peakPowerKW ?? v?.electricDrive?.combinedOutputPowerKW ?? v?.performance?.powerKW;
  if (kw && typeof kw.value === 'number') return fmt(kw, ' kW');
  const hp = v?.engine?.peakPowerHP;
  if (hp && typeof hp.value === 'number') return fmt(hp, ' hp');
  return '—';
}

const lower = (t: string) => t[0] + t.slice(1).toLowerCase();

/** "I6" and "Flat-6" in words. */
function engineWords(a: string | undefined): string {
  if (!a) return 'Electric motors';
  const inline = /^(?:I|Inline-?)(\d+)$/.exec(a);
  return inline ? `Inline ${inline[1]}` : a.replace('Flat-6', 'Flat six');
}

function massLabel(v: any): string {
  return fmt(v?.mass?.curbWeightDIN_KG?.value ? v.mass.curbWeightDIN_KG : v?.mass?.dryWeightKG, ' kg');
}

function rowsFor(ids: string[]): SpecRow[] {
  const all = ids.map(car);
  const row = (label: string, of: (v: any) => string): SpecRow => ({ label, values: all.map(of) });
  return [
    row('Engine', (v) => engineWords(v.engine?.architecture)),
    row('Breathing', (v) => (v.engine?.aspiration ? lower(v.engine.aspiration) : '—')),
    row('Displacement', (v) => fmt(v.engine?.displacementCC, ' cc')),
    row('Peak power', powerLabel),
    row('Redline', (v) => fmt(v.engine?.redlineRPM, ' rpm')),
    row('0–100 km/h', (v) => fmt(v.performance?.acceleration0to100KMH, ' s')),
    row('Gearbox', (v) => (v.transmission ? `${v.transmission.speeds ? `${v.transmission.speeds}-speed ` : ''}${v.transmission.type}` : '—')),
    row('Layout', (v) => layoutWords(v.layout, !!v.engine) ?? '—'),
    row('Mass', massLabel),
  ];
}

const GROUPS: ComparisonGroup[] = [
  {
    id: 'flat6-vs-inline6',
    title: 'Flat six or inline six',
    subtitle: 'Where six cylinders sit, and what that does to the rest of the car',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Flat six',
        summary: 'Two horizontally opposed banks of three cylinders (180° bank angle) fire in 1-6-2-4-3-5 sequence every 120°.',
        tradeoff: 'Ultra-low centre of gravity and short crank length, at the cost of wider rear packaging and two separate cylinder heads/exhaust banks.',
      },
      {
        id: 'mercedes-benz-300-sl',
        label: 'Inline six',
        summary: 'Six cylinders share one narrow block and cylinder head firing in 1-5-3-6-2-4 sequence.',
        tradeoff: 'Inherently balanced primary and secondary forces with one head and simple exhaust plumbing, but demands a long engine bay and taller deck height.',
      },
    ],
  },
  {
    id: 'na-vs-turbo',
    title: 'Atmosphere or boost',
    subtitle: 'How the air gets in, and how soon the torque follows',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Naturally aspirated',
        summary: 'Draws air purely via atmospheric pressure and acoustic intake resonance up to high engine speed.',
        tradeoff: 'Linear throttle response and high-RPM breathing clarity without turbo lag or charge-cooling weight, traded against lower peak mid-range torque.',
      },
      {
        id: 'porsche-959',
        label: 'Twin turbochargers',
        summary: 'Exhaust turbines drive compressors that pack denser air charge into the same six-cylinder displacement.',
        tradeoff: 'Substantially greater torque and high-altitude efficiency per litre, traded against added intercooling heat load, exhaust backpressure, and boost plumbing.',
      },
    ],
  },
  {
    id: 'rwd-vs-awd',
    title: 'Two driven wheels or four',
    subtitle: 'Traction against weight and steering feel',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Rear-wheel drive',
        summary: 'Transaxle sends all engine torque exclusively to the rear axle via an electronically controlled limited-slip differential.',
        tradeoff: 'Lower driveline mass, tighter packaging, and uncorrupted front steering feel, limited by rear-axle traction on low-grip launches.',
      },
      {
        id: 'lamborghini-revuelto',
        label: 'All-wheel drive',
        summary: 'Distributes propulsion across both front and rear axles to maximize corner-exit and launch traction.',
        tradeoff: 'Superior acceleration out of slow corners and wet-surface stability, traded against added front-axle components, mass, and packaging complexity.',
      },
    ],
  },
  {
    id: 'ice-vs-ev',
    title: 'Petrol or battery',
    subtitle: 'Where the energy is kept and how the torque arrives',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Petrol engine',
        summary: 'Burns liquid hydrocarbon fuel in reciprocating pistons across a multi-ratio gearbox.',
        tradeoff: 'High energy-to-mass ratio and rapid refuelling with engaging mechanical harmonics, but lower thermal efficiency and hundreds of reciprocating wear parts.',
      },
      {
        id: 'rimac-nevera',
        label: 'Battery electric',
        summary: 'Converts stored DC battery energy into instant AC magnetic torque with regenerative braking.',
        tradeoff: 'Peak torque from zero RPM, no exhaust emissions, and fewer moving drivetrain parts, traded against heavier battery mass and strict cell thermal management.',
      },
    ],
  },
  {
    id: 'transmissions',
    title: 'Three ways to change gear',
    subtitle: 'Two clutches, one clutch, or a torque converter',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Seven-speed dual clutch',
        summary: 'Odd and even gears sit on concentric input shafts with pre-selected overlap shifts via twin wet clutches.',
        tradeoff: 'Fastest gear transitions with virtually zero torque cut under track load, traded against heavier casing, hydraulic valve body, and cooling needs.',
      },
      {
        id: 'mclaren-f1',
        label: 'Six-speed manual',
        summary: 'Single dry clutch and mechanically linked selector forks give direct driver control over every ratio.',
        tradeoff: 'Lightweight, tactile, and mechanically transparent, traded against slower shift pauses and human-limited shift speed.',
      },
      {
        id: 'aston-martin-vanquish-2025',
        label: 'Eight-speed automatic',
        summary: 'Fluid torque converter couples planetary gearsets shifted smoothly under hydraulic clutch control.',
        tradeoff: 'Effortless low-speed smoothness and high torque capacity in front-engine GTs, traded against slightly softer throttle lockup than rigid clutches.',
      },
    ],
  },
];

export default function ComparePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 lg:py-20 space-y-28 lg:space-y-44">
        <section className="space-y-4">
          <h1 className="font-serif text-[56px] leading-[0.88] tracking-[-0.02em] lg:text-[120px] text-ivory">
            Side <em className="italic">by side</em>
          </h1>
          <p className="font-sans text-base text-ivory-muted leading-relaxed max-w-2xl">
            Five engineering choices, each shown with the cars that made them. Bright figures differ, dim ones match. A dash
            means no sourced figure; estimates are marked.
          </p>
        </section>

        {GROUPS.map((g) => (
          <section key={g.id} id={g.id} className="space-y-10 lg:space-y-14">
            <div className="grid items-end gap-x-16 gap-y-4 lg:grid-cols-[1.5fr_1fr]">
              <h2 className="font-serif text-[44px] leading-[0.95] tracking-[-0.015em] text-ivory lg:text-[76px]">{g.title}</h2>
              <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:text-[17px]">{g.subtitle}.</p>
            </div>
            <SpecTable
              cars={g.cards.map((c) => ({ id: c.id, make: car(c.id).make, model: car(c.id).model, tag: c.label }))}
              rows={[...rowsFor(g.cards.map((c) => c.id)), { label: 'How it works', values: g.cards.map((c) => c.summary) }, { label: 'What it costs', values: g.cards.map((c) => c.tradeoff) }]}
            />
          </section>
        ))}

        <section className="border-t border-surface-border pt-8 font-sans text-sm text-ivory-muted flex flex-wrap items-center justify-between gap-4">
          <span>
            Pick any two cars for yourself in the{' '}
            <Link href="/garage" className="text-ivory underline underline-offset-4 decoration-stone hover:decoration-ivory">
              Garage
            </Link>.
          </span>
        </section>
      </main>
    </div>
  );
}
