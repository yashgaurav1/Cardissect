import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { SpecTable, type SpecRow } from '../../components/SpecTable';
import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';

export const metadata: Metadata = {
  title: 'Architecture Comparison · Car Dissect',
  description: 'Grounded engineering comparison across Flat-6 vs Inline-6, NA vs Turbo, RWD vs AWD, ICE vs EV, and Manual vs Dual-Clutch vs Automatic transmissions.',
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
  diagram: 'flat-inline' | 'na-turbo' | 'rwd-awd' | 'ice-ev' | 'tx';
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

function massLabel(v: any): string {
  return fmt(v?.mass?.curbWeightDIN_KG ?? v?.mass?.dryWeightKG, ' kg');
}

function ArchitectureDiagram({ kind }: { kind: ComparisonGroup['diagram'] }) {
  return (
    <svg viewBox="0 0 360 54" className="w-full max-w-md h-auto text-ivory-muted" role="img" aria-label={`Architecture schematic: ${kind}`}>
      {kind === 'flat-inline' && (
        <>
          <text x="14" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">FLAT-6 (180°)</text>
          <rect x="30" y="22" width="16" height="20" fill="none" stroke="var(--accent-metal)" strokeWidth="1.2" />
          <line x1="12" y1="32" x2="30" y2="32" stroke="var(--text-ivory)" strokeWidth="2.5" />
          <line x1="46" y1="32" x2="64" y2="32" stroke="var(--text-ivory)" strokeWidth="2.5" />
          <text x="200" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">INLINE-6 (0°)</text>
          <rect x="202" y="24" width="110" height="14" fill="none" stroke="var(--accent-metal)" strokeWidth="1.2" />
          {[214, 232, 250, 268, 286, 304].map((x) => (
            <circle key={x} cx={x} cy={31} r="4.5" fill="none" stroke="var(--text-ivory)" strokeWidth="1.2" />
          ))}
        </>
      )}
      {kind === 'na-turbo' && (
        <>
          <text x="14" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">NA INTAKE</text>
          <line x1="14" y1="32" x2="115" y2="32" stroke="var(--text-ivory)" strokeWidth="1.5" />
          <rect x="115" y="22" width="34" height="20" fill="none" stroke="var(--accent-metal)" strokeWidth="1.2" />
          <text x="200" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">TURBO BOOST</text>
          <circle cx="222" cy="32" r="9" fill="none" stroke="var(--accent-metal)" strokeWidth="1.3" />
          <line x1="231" y1="32" x2="295" y2="32" stroke="var(--text-ivory)" strokeWidth="1.8" />
          <rect x="295" y="22" width="34" height="20" fill="none" stroke="var(--accent-metal)" strokeWidth="1.2" />
          <path d="M312 42 Q267 52 222 41" fill="none" stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="3 2" />
        </>
      )}
      {kind === 'rwd-awd' && (
        <>
          <text x="14" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">RWD</text>
          <line x1="40" y1="32" x2="120" y2="32" stroke="var(--accent-metal)" strokeWidth="1.6" />
          <line x1="120" y1="20" x2="120" y2="44" stroke="var(--accent-metal)" strokeWidth="2.2" />
          <line x1="40" y1="20" x2="40" y2="44" stroke="var(--text-muted)" strokeOpacity="0.4" strokeWidth="1.5" />
          <text x="200" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">AWD</text>
          <line x1="224" y1="32" x2="314" y2="32" stroke="var(--accent-metal)" strokeWidth="1.8" />
          <line x1="224" y1="20" x2="224" y2="44" stroke="var(--accent-metal)" strokeWidth="2.2" />
          <line x1="314" y1="20" x2="314" y2="44" stroke="var(--accent-metal)" strokeWidth="2.2" />
        </>
      )}
      {kind === 'ice-ev' && (
        <>
          <text x="14" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">ICE: FUEL → PISTONS → GBX</text>
          <rect x="14" y="24" width="36" height="16" fill="none" stroke="var(--text-muted)" strokeWidth="1.2" />
          <line x1="50" y1="32" x2="72" y2="32" stroke="var(--accent-metal)" strokeWidth="1.4" />
          <rect x="72" y="24" width="36" height="16" fill="none" stroke="var(--text-ivory)" strokeWidth="1.2" />
          <line x1="108" y1="32" x2="130" y2="32" stroke="var(--accent-metal)" strokeWidth="1.4" />
          <rect x="130" y="24" width="28" height="16" fill="none" stroke="var(--accent-metal)" strokeWidth="1.2" />
          <text x="196" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">EV: PACK → INV → MOTOR</text>
          <rect x="196" y="24" width="52" height="16" fill="none" stroke="var(--text-muted)" strokeWidth="1.2" />
          <line x1="248" y1="32" x2="268" y2="32" stroke="var(--accent-metal)" strokeWidth="1.4" />
          <rect x="268" y="24" width="28" height="16" fill="none" stroke="var(--accent-metal)" strokeWidth="1.2" />
          <line x1="296" y1="32" x2="314" y2="32" stroke="var(--accent-metal)" strokeWidth="1.4" />
          <circle cx="326" cy="32" r="9" fill="none" stroke="var(--text-ivory)" strokeWidth="1.2" />
        </>
      )}
      {kind === 'tx' && (
        <>
          <text x="14" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">DCT: TWIN LAYSHAFT</text>
          <line x1="14" y1="27" x2="98" y2="27" stroke="var(--accent-metal)" strokeWidth="1.8" />
          <line x1="14" y1="37" x2="98" y2="37" stroke="var(--text-ivory)" strokeWidth="1.8" />
          <text x="135" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">MANUAL: 1 CLUTCH</text>
          <line x1="135" y1="32" x2="220" y2="32" stroke="var(--text-ivory)" strokeWidth="1.8" />
          <rect x="155" y="24" width="8" height="16" fill="none" stroke="var(--accent-metal)" strokeWidth="1.2" />
          <text x="248" y="14" fill="var(--text-muted)" fontSize="12" fontFamily="var(--font-sans), sans-serif">AUTO: PLANETARY</text>
          <circle cx="290" cy="32" r="10" fill="none" stroke="var(--accent-metal)" strokeWidth="1.2" />
          <circle cx="290" cy="32" r="4" fill="none" stroke="var(--text-ivory)" strokeWidth="1.2" />
        </>
      )}
    </svg>
  );
}

function rowsFor(ids: string[]): SpecRow[] {
  const all = ids.map(car);
  const row = (label: string, of: (v: any) => string): SpecRow => ({ label, values: all.map(of) });
  return [
    row('Engine', (v) => v.engine?.architecture ?? 'Electric drive'),
    row('Breathing', (v) => v.engine?.aspiration ?? '—'),
    row('Displacement', (v) => fmt(v.engine?.displacementCC, ' cc')),
    row('Peak power', powerLabel),
    row('Redline', (v) => fmt(v.engine?.redlineRPM, ' rpm')),
    row('0–100 km/h', (v) => fmt(v.performance?.acceleration0to100KMH, ' s')),
    row('Gearbox', (v) => (v.transmission ? `${v.transmission.speeds ? `${v.transmission.speeds}-speed ` : ''}${v.transmission.type}` : '—')),
    row('Layout', (v) => v.layout ?? '—'),
    row('Mass', massLabel),
  ];
}

const GROUPS: ComparisonGroup[] = [
  {
    id: 'flat6-vs-inline6',
    title: 'Flat-6 vs Inline-6',
    subtitle: 'Cylinder arrangement, centre of gravity & packaging balance',
    diagram: 'flat-inline',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Boxer / Flat-6',
        summary: 'Two horizontally opposed banks of three cylinders (180° bank angle) fire in 1-6-2-4-3-5 sequence every 120°.',
        tradeoff: 'Ultra-low centre of gravity and short crank length, at the cost of wider rear packaging and two separate cylinder heads/exhaust banks.',
      },
      {
        id: 'mercedes-benz-300-sl',
        label: 'Inline-6',
        summary: 'Six cylinders share one narrow block and cylinder head firing in 1-5-3-6-2-4 sequence.',
        tradeoff: 'Inherently balanced primary and secondary forces with one head and simple exhaust plumbing, but demands a long engine bay and taller deck height.',
      },
    ],
  },
  {
    id: 'na-vs-turbo',
    title: 'Naturally Aspirated vs Turbocharged',
    subtitle: 'Throttle response, volumetric efficiency & torque curve',
    diagram: 'na-turbo',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Naturally Aspirated',
        summary: 'Draws air purely via atmospheric pressure and acoustic intake resonance up to high engine speed.',
        tradeoff: 'Linear throttle response and high-RPM breathing clarity without turbo lag or charge-cooling weight, traded against lower peak mid-range torque.',
      },
      {
        id: 'porsche-959',
        label: 'Twin-Turbocharged Flat-6',
        summary: 'Exhaust turbines drive compressors that pack denser air charge into the same six-cylinder displacement.',
        tradeoff: 'Substantially greater torque and high-altitude efficiency per litre, traded against added intercooling heat load, exhaust backpressure, and boost plumbing.',
      },
    ],
  },
  {
    id: 'rwd-vs-awd',
    title: 'RWD vs AWD',
    subtitle: 'Traction distribution, mass & steering purity',
    diagram: 'rwd-awd',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Rear-Wheel Drive',
        summary: 'Transaxle sends all engine torque exclusively to the rear axle via an electronically controlled limited-slip differential.',
        tradeoff: 'Lower driveline mass, tighter packaging, and uncorrupted front steering feel, limited by rear-axle traction on low-grip launches.',
      },
      {
        id: 'lamborghini-revuelto',
        label: 'All-Wheel Drive',
        summary: 'Distributes propulsion across both front and rear axles to maximize corner-exit and launch traction.',
        tradeoff: 'Superior acceleration out of slow corners and wet-surface stability, traded against added front-axle components, mass, and packaging complexity.',
      },
    ],
  },
  {
    id: 'ice-vs-ev',
    title: 'ICE vs Battery-Electric (EV)',
    subtitle: 'Energy conversion, torque delivery & thermal layout',
    diagram: 'ice-ev',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: 'Internal Combustion',
        summary: 'Burns liquid hydrocarbon fuel in reciprocating pistons across a multi-ratio gearbox.',
        tradeoff: 'High energy-to-mass ratio and rapid refuelling with engaging mechanical harmonics, but lower thermal efficiency and hundreds of reciprocating wear parts.',
      },
      {
        id: 'rimac-nevera',
        label: 'Battery-Electric',
        summary: 'Converts stored DC battery energy into instant AC magnetic torque with regenerative braking.',
        tradeoff: 'Peak torque from zero RPM, no exhaust emissions, and fewer moving drivetrain parts, traded against heavier battery mass and strict cell thermal management.',
      },
    ],
  },
  {
    id: 'transmissions',
    title: 'Transmission Architectures',
    subtitle: 'Dual-clutch vs Manual vs Torque-converter Automatic',
    diagram: 'tx',
    cards: [
      {
        id: 'porsche-911-gt3-rs-992',
        label: '7-Speed Dual-Clutch (DCT)',
        summary: 'Odd and even gears sit on concentric input shafts with pre-selected overlap shifts via twin wet clutches.',
        tradeoff: 'Fastest gear transitions with virtually zero torque cut under track load, traded against heavier casing, hydraulic valve body, and cooling needs.',
      },
      {
        id: 'mclaren-f1',
        label: '6-Speed Manual',
        summary: 'Single dry clutch and mechanically linked selector forks give direct driver control over every ratio.',
        tradeoff: 'Lightweight, tactile, and mechanically transparent, traded against slower shift pauses and human-limited shift speed.',
      },
      {
        id: 'aston-martin-vanquish-2025',
        label: '8-Speed Torque-Converter Auto',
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

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 lg:py-20 space-y-24">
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
          <section key={g.id} id={g.id} className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-serif text-[36px] lg:text-[48px] leading-none text-ivory">{g.title}</h2>
                <p className="font-sans text-sm text-stone">{g.subtitle}</p>
              </div>
              <ArchitectureDiagram kind={g.diagram} />
            </div>
            <SpecTable
              cars={g.cards.map((c) => ({ id: c.id, make: car(c.id).make, model: car(c.id).model, tag: c.label }))}
              rows={[...rowsFor(g.cards.map((c) => c.id)), { label: 'How it works', values: g.cards.map((c) => c.summary) }, { label: 'What it costs', values: g.cards.map((c) => c.tradeoff) }]}
            />
          </section>
        ))}

        <section className="border-t border-surface-border pt-8 font-sans text-sm text-ivory-muted flex flex-wrap items-center justify-between gap-4">
          <span>
            Also compare direct-drive EV reduction in{' '}
            <Link href="/car/porsche-taycan-turbo-gt" className="text-ivory underline underline-offset-4 decoration-stone hover:decoration-ivory">
              Porsche Taycan Turbo GT
            </Link>{' '}
            or browse all 60 records in the{' '}
            <Link href="/garage" className="text-ivory underline underline-offset-4 decoration-stone hover:decoration-ivory">
              Garage
            </Link>.
          </span>
        </section>
      </main>
    </div>
  );
}
