import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { SpecTable, type SpecRow } from '../../components/SpecTable';
import { layoutWords } from '../../utils/layoutWords';
import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';

export const metadata: Metadata = {
  title: 'Side by side: engines, layouts and gearboxes compared · Car Dissect',
  description: 'Five engineering choices compared, from cylinder layout to gearbox, each shown with the cars that made them.',
  alternates: { canonical: '/compare' },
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
        summary: 'Two banks of three cylinders lie flat on either side of the crankshaft.',
        tradeoff: 'The engine sits low and short. It is also wide, and needs two cylinder heads and two sets of exhaust pipes.',
      },
      {
        id: 'mercedes-benz-300-sl',
        label: 'Inline six',
        summary: 'Six cylinders stand in a row under one cylinder head.',
        tradeoff: 'The pistons balance one another, so it runs smoothly with no balance shafts. It needs a long engine bay.',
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
        summary: 'The pistons draw in air at the pressure of the atmosphere.',
        tradeoff: 'The engine answers the pedal at once and keeps pulling to high revs. It makes less torque in the middle of the range.',
      },
      {
        id: 'porsche-959',
        label: 'Twin turbochargers',
        summary: 'Exhaust gas spins two compressors that push more air into each cylinder.',
        tradeoff: 'Far more torque from the same displacement. The air must be cooled, and the turbochargers take a moment to build pressure.',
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
        summary: 'All of the torque goes to the rear wheels, through a limited-slip differential.',
        tradeoff: 'Less weight, and steering free of drive forces. Off the line, two tyres do all the work.',
      },
      {
        id: 'lamborghini-revuelto',
        label: 'All-wheel drive',
        summary: 'Torque goes to all four wheels.',
        tradeoff: 'Stronger starts and more grip on a wet road. The front axle has more parts to carry.',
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
        summary: 'Petrol burns in the cylinders, and a gearbox keeps the engine in its best range.',
        tradeoff: 'Fuel holds a great deal of energy for its weight and a tank fills in minutes. Most of that energy leaves as heat.',
      },
      {
        id: 'rimac-nevera',
        label: 'Battery electric',
        summary: 'A battery feeds electric motors, which also recover energy under braking.',
        tradeoff: 'Full torque from standstill and few moving parts. The battery is heavy and must be kept at the right temperature.',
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
        summary: 'One clutch carries the odd gears and another the even ones, so the next gear is already waiting.',
        tradeoff: 'Changes come with almost no break in drive. The gearbox is heavier and needs its own hydraulics and cooling.',
      },
      {
        id: 'mclaren-f1',
        label: 'Six-speed manual',
        summary: 'The driver works a clutch pedal and moves the gears by hand through a lever.',
        tradeoff: 'Light and simple, with every change under the driver’s control. Each one interrupts the drive.',
      },
      {
        id: 'aston-martin-vanquish-2025',
        label: 'Eight-speed automatic',
        summary: 'A torque converter passes the drive through fluid to sets of planetary gears.',
        tradeoff: 'Smooth at low speed and able to carry a lot of torque. The response is a little softer than with a clutch.',
      },
    ],
  },
];

export default function ComparePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 lg:py-20 space-y-28 lg:space-y-44">
        <section className="grid items-end gap-x-16 gap-y-5 lg:grid-cols-[1.5fr_1fr]">
          <h1 className="font-serif text-[56px] leading-[0.88] tracking-[-0.02em] lg:text-[120px] text-ivory">
            Side <em className="italic">by side</em>
          </h1>
          <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:pb-3 lg:text-[17px]">
            Five engineering choices, each shown with the cars that made them. Figures that differ are bright, and figures that match are dim.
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
              rows={[...rowsFor(g.cards.map((c) => c.id)), { label: 'How it works', values: g.cards.map((c) => c.summary) }, { label: 'In practice', values: g.cards.map((c) => c.tradeoff) }]}
            />
          </section>
        ))}

        <section className="border-t border-surface-border pt-8 font-sans text-sm text-ivory-muted flex flex-wrap items-center justify-between gap-4">
          <span>
            To compare two cars of your own, choose them in the{' '}
            <Link href="/garage" className="text-ivory underline underline-offset-4 decoration-stone hover:decoration-ivory">
              garage
            </Link>.
          </span>
        </section>
      </main>
    </div>
  );
}
