import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { DissectionStory, type Chapter } from '../components/landing/DissectionStory';
import { PartsBench } from '../components/landing/PartsBench';
import { CarIndex, type IndexCar } from '../components/landing/CarIndex';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import benchParts from '../data/benchParts.json';
import { countEvidence } from '../utils/evidence';
import { publicUrl } from '../utils/publicUrl';

const HERO = 'porsche-911-gt3-rs-992';
const WORKBENCH = `/car/${HERO}`;
const registry = VEHICLE_REGISTRY as Record<string, any>;
const records = Object.values(registry);
const total = records.length;
const WORDS: Record<number, string> = { 60: 'Sixty' };
const onBench = benchParts.wide.length;

const CHAPTERS: Chapter[] = [
  { level: 1, view: 'three_quarter', mark: 'Body off', title: 'Lift the body away', copy: 'The shell fades and the structure shows: cabin, roll hoops, suspension and engine, each where it sits in the car.' },
  { level: 2, view: 'three_quarter', mark: 'Systems', title: 'Pull the systems apart', copy: 'Engine, gearbox, brakes, cooling and fuel move clear of each other, so you can see what belongs to what.' },
  { level: 3, view: 'rear_three_quarter', mark: 'Parts', title: 'Down to single parts', copy: 'Pistons, valves, gear sets, springs. Pick any one to see its name, what it does and what it connects to.' },
  { level: 4, view: 'rear_three_quarter', mark: 'Running', title: 'Then watch it run', copy: 'Crankshaft, rods, pistons and valves turn together, in firing order, at the speed you set.' },
];

const litres = (v: any) => (v.engine?.displacementCC?.value ? `${(v.engine.displacementCC.value / 1000).toFixed(1)} L ` : '');
const cars: IndexCar[] = Object.entries(registry)
  .map(([id, v]) => ({ id, make: v.make, model: v.model, year: v.productionStart, line: [v.productionStart, `${litres(v)}${v.engine?.architecture ?? 'Electric'}`].filter(Boolean).join(', ') }))
  .sort((a, b) => a.year - b.year || a.make.localeCompare(b.make));
const decades = Array.from(new Set(cars.map((c) => Math.floor(c.year / 10) * 10))).map((d) => ({ name: `${d}s`, cars: cars.filter((c) => Math.floor(c.year / 10) * 10 === d) }));

const ENGINES = [
  { id: 'mclaren-f1', kind: 'V12', copy: 'Twelve separate throttles under one airbox, with gold foil shields to hold off the heat.' },
  { id: 'ferrari-f40', kind: 'V8', copy: 'Two turbochargers hang beside the block. Each bank keeps its own belt and its own pipes.' },
  { id: 'porsche-959', kind: 'Flat six', copy: 'Cylinders cooled by a fan, heads cooled by water, and one turbocharger that wakes before the other.' },
].map((e) => {
  const v = registry[e.id];
  const mm = (k: string) => v.engine?.[k]?.value ?? '—';
  return { ...e, make: v.make, model: v.model, size: `${litres(v).trim() || '—'}, bore ${mm('boreMM')} mm, stroke ${mm('strokeMM')} mm` };
});

const evidence = records.map(countEvidence).reduce(
  (a, c) => ({ published: a.published + c.published, derived: a.derived + c.derived, estimated: a.estimated + c.estimated }),
  { published: 0, derived: 0, estimated: 0 }
);
const figures = evidence.published + evidence.derived + evidence.estimated;
const LABELS = [
  { key: 'published', name: 'Published', copy: 'Quoted from a maker, a homologation paper or a road test.', bar: 'bg-ivory' },
  { key: 'derived', name: 'Derived', copy: 'Worked out from published figures.', bar: 'bg-titanium' },
  { key: 'estimated', name: 'Estimated', copy: 'Our own approximation, and marked as one.', bar: 'bg-ivory-dim' },
] as const;
const f40 = registry['ferrari-f40'];
const SPECIMEN = [
  { name: 'Length', unit: 'mm', figure: f40.dimensions.lengthMM },
  { name: 'Dry weight', unit: 'kg', figure: f40.mass.dryWeightKG },
  { name: 'Peak power', unit: 'kW', figure: f40.engine.peakPowerKW },
  { name: '0 to 100 km/h', unit: 's', figure: f40.performance.acceleration0to100KMH },
];

const wrap = 'w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12';
const h2 = 'font-serif text-[46px] leading-[0.95] tracking-[-0.015em] lg:text-[88px]';
const primary = 'pointer-events-auto inline-flex items-center gap-3 px-7 min-h-[52px] bg-ivory text-background text-[15px] font-medium transition-opacity hover:opacity-90';
const textLink = 'pointer-events-auto inline-flex items-center gap-2 min-h-[44px] text-[15px] text-ivory underline decoration-ivory-dim decoration-1 underline-offset-[6px] hover:decoration-ivory transition-colors';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col pointer-events-auto text-ivory">
      <SiteHeader />

      <main className="flex-1">
        <PartsBench count={onBench}>
          <div className="px-5 pt-8 sm:px-8 lg:px-12 lg:pt-[min(3.2vw,5svh)]">
            <h1 className="font-serif text-[min(19vw,10.5svh)] leading-[0.84] tracking-[-0.025em] landscape:text-[min(8.6vw,15svh)]">
              {WORDS[total] ?? total} cars, <em className="block italic">taken apart</em>
            </h1>
            <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-2 lg:mt-7">
              <Link href={WORKBENCH} className={primary}>Take apart the 911 <ArrowRight size={16} aria-hidden /></Link>
              <Link href="/garage" className={textLink}>See all {total} cars</Link>
            </div>
          </div>
        </PartsBench>

        <div className={wrap}>
          <DissectionStory chapters={CHAPTERS}>
            <section className="flex h-full flex-col justify-end pb-24 lg:justify-start lg:pt-14">
              <h2 className={h2}>Scroll, and the 911 <em className="block italic">comes to pieces</em></h2>
            </section>
          </DissectionStory>
        </div>

        {/* Everything below covers the 3D view */}
        <div className="relative bg-background">
          <section className="pt-24 lg:pt-40">
            <div className={`${wrap} mb-12 grid items-end gap-x-16 gap-y-6 lg:mb-16 lg:grid-cols-[1.5fr_1fr]`}>
              <h2 className={h2}>Three engines, drawn <em className="italic">to the last valve</em></h2>
              <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:text-[17px]">
                These are our own models, opened outwards the way they come apart in the app. Turn them over, pull a piston, or run them and follow the firing order.
              </p>
            </div>
            <ul className="grid gap-px bg-surface-border md:grid-cols-3">
              {ENGINES.map((e) => (
                <li key={e.id} className="bg-background">
                  <Link href={`/car/${e.id}?level=3`} className="group block">
                    <div className="overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={publicUrl(`/plates/engine-${e.id}-700.webp`)} srcSet={`${publicUrl(`/plates/engine-${e.id}-700.webp`)} 700w, ${publicUrl(`/plates/engine-${e.id}-1100.webp`)} 1100w`}
                        sizes="(min-width: 768px) 34vw, 100vw" width={1100} height={1320} loading="lazy" decoding="async"
                        alt={`The ${e.make} ${e.model}'s ${e.kind} engine opened outwards, our model`} className="car-photo block w-full"
                      />
                    </div>
                    <div className="px-5 pb-10 pt-6 sm:px-8 lg:px-12">
                      <h3 className="font-serif text-[34px] leading-none decoration-1 underline-offset-[6px] group-hover:underline lg:text-[44px]">{e.kind}</h3>
                      <p className="mt-3 text-[15px] text-ivory">{e.make} {e.model}</p>
                      <p className="mt-1 text-[14px] tabular-nums text-ivory-muted">{e.size}</p>
                      <p className="mt-4 max-w-sm text-[15px] leading-[1.6] text-ivory/80">{e.copy}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${wrap} pb-24 pt-24 lg:pb-40 lg:pt-40`}>
            <div className="mb-12 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 lg:mb-20">
              <h2 className={`${h2} max-w-4xl`}>Seventy years, <em className="italic">one garage</em></h2>
              <Link href="/garage" className={textLink}>Browse with pictures <ArrowRight size={15} aria-hidden /></Link>
            </div>
            <CarIndex decades={decades} first={cars.find((c) => c.id === 'lamborghini-miura-p400sv')!} />
          </section>

          <section className="relative overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={publicUrl('/photos/drive.webp')} alt="The 911 on the circuit, seen from behind" width={1600} height={900} loading="lazy" decoding="async" className="block h-[92svh] min-h-[520px] w-full object-cover object-[72%_center] lg:object-center" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-[rgba(14,13,11,0.3)] to-transparent" />
            <div className="absolute inset-x-0 bottom-0">
              <div className={`${wrap} grid items-end gap-x-16 gap-y-7 pb-14 lg:grid-cols-[1.5fr_1fr] lg:pb-20`}>
                <h2 className={h2}>Put it back together <em className="block italic">and drive it</em></h2>
                <div>
                  <p className="max-w-md text-[16px] leading-[1.6] text-ivory/90 lg:text-[17px]">
                    Three kilometres of circuit, for every car here. Each reaches 100 km/h in its recorded time. Set a lap, or race three rivals of the same pace.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-2">
                    <Link href={`/drive/${HERO}`} className={primary}>Drive the 911 <ArrowRight size={16} aria-hidden /></Link>
                    <Link href="/garage" className={textLink}>Choose another car</Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className={`${wrap} py-24 lg:py-40`}>
            <div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-[1.5fr_1fr]">
              <h2 className={h2}>Every figure says <em className="italic">how sure it is</em></h2>
              <div>
                <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:text-[17px]">
                  The records hold {figures.toLocaleString('en-GB')} figures, and each one is labelled. Where we have nothing, you see a dash. About a third still need a better source than a maker&apos;s front page, so those are marked as estimates.
                </p>
                <Link href="/about" className={`${textLink} mt-3`}>How the records are made</Link>
              </div>
            </div>
            <dl className="mt-14 grid grid-cols-2 border-t border-surface-border lg:mt-20 lg:grid-cols-4">
              {SPECIMEN.map(({ name, unit, figure }) => (
                <div key={name} className="border-b border-surface-border py-6 pr-4 lg:py-8">
                  <dt className="text-[14px] text-ivory-muted">F40, {name.toLowerCase()}</dt>
                  <dd className={`mt-4 font-serif text-[48px] leading-none tabular-nums lg:text-[76px] ${figure?.confidence === 'published' ? '' : 'italic text-[#a8a297]'}`}>
                    {figure?.value?.toLocaleString('en-GB') ?? '—'}<span className="ml-2 font-sans text-[15px] not-italic text-ivory-muted">{unit}</span>
                  </dd>
                  <dd className="mt-4 text-[14px] capitalize">{figure?.confidence ?? 'Not found'}</dd>
                </div>
              ))}
            </dl>
            <div aria-hidden className="mt-16 flex h-[6px] gap-[3px] lg:mt-24">
              {LABELS.map(({ key, bar }) => <div key={key} className={bar} style={{ width: `${(evidence[key] / figures) * 100}%` }} />)}
            </div>
            <dl className="mt-7 grid gap-x-10 gap-y-7 sm:grid-cols-3">
              {LABELS.map(({ key, name, copy, bar }) => (
                <div key={key}>
                  <dt className="flex items-center gap-3 text-[16px]"><span aria-hidden className={`h-[10px] w-[10px] ${bar}`} />{name}</dt>
                  <dd className="mt-2 font-serif text-[36px] leading-none tabular-nums">{evidence[key].toLocaleString('en-GB')}</dd>
                  <dd className="mt-2 max-w-[260px] text-[14px] leading-[1.55] text-ivory-muted">{copy}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="border-t border-surface-border">
            <div className={`${wrap} flex flex-wrap items-end justify-between gap-8 py-20 lg:py-28`}>
              <p className="max-w-3xl font-serif text-[34px] leading-[1.08] lg:text-[56px]">Start with the 911. It is the most detailed model here, with 334 mechanical components inside.</p>
              <Link href={WORKBENCH} className={primary}>Open the 911 <ArrowRight size={16} aria-hidden /></Link>
            </div>
          </section>

          <footer className="border-t border-surface-border text-[14px] text-ivory-muted">
            <div className={`${wrap} flex flex-wrap justify-between gap-x-12 gap-y-6 py-10`}>
              <p className="max-w-md leading-[1.6]">
                The 3D models are our own, drawn by eye to recorded dimensions. They are not manufacturer CAD, and Car Dissect is not connected with any car maker.
              </p>
              <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2">
                {[['/garage', 'Garage'], ['/compare', 'Compare'], ['/coding-system', 'Part codes'], ['/about', 'Sources and licences']].map(([href, label]) => (
                  <Link key={href} href={href} className="hover:text-ivory min-h-[32px]">{label}</Link>
                ))}
              </nav>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
