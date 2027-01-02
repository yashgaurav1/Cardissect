import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Film, type Scene } from '../components/landing/Film';
import { PartsBench } from '../components/landing/PartsBench';
import { FleetLine, type LineCar } from '../components/landing/FleetLine';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import benchParts from '../data/benchParts.json';
import { countEvidence } from '../utils/evidence';
import { publicUrl } from '../utils/publicUrl';
import type { Metadata } from 'next';
import { JsonLd } from '../components/JsonLd';
import { siteSchema } from '../seo/schema';

export const metadata: Metadata = { alternates: { canonical: '/' } };

const HERO = 'porsche-911-gt3-rs-992';
const WORKBENCH = `/car/${HERO}`;
const registry = VEHICLE_REGISTRY as Record<string, any>;
const records = Object.values(registry);
const total = records.length;
const onBench = benchParts.wide.length;

const SCENES: Scene[] = [
  { from: 0.09, to: 0.37, title: 'Bodywork', copy: 'Nose, doors, tail and glass, lifted clear of the frame.' },
  { from: 0.37, to: 0.7, title: 'Running gear', copy: 'Wheels, brakes, springs and tanks, each beside the corner it serves.' },
  { from: 0.7, to: 1.01, title: 'The V8', copy: 'Cam covers, valves, pistons and crankshaft, every one a separate part.' },
];

const litres = (v: any) => (v.engine?.displacementCC?.value ? `${(v.engine.displacementCC.value / 1000).toFixed(1)} L ` : '');
const cars: LineCar[] = Object.entries(registry)
  .map(([id, v]) => ({ id, make: v.make, model: v.model, year: v.productionStart, engine: `${litres(v)}${v.engine?.architecture ?? 'Electric'}`, length: v.dimensions.lengthMM.value / 1000 }))
  .sort((a, b) => a.year - b.year || a.make.localeCompare(b.make));

const ENGINES = [
  { id: 'mclaren-f1', kind: 'V12', copy: 'One throttle for each cylinder, a single airbox above them, and gold foil where the heat collects.' },
  { id: 'ferrari-f40', kind: 'V8', copy: 'One turbocharger for each bank of four, each with its own belt and its own pipework.' },
  { id: 'porsche-959', kind: 'Flat six', copy: 'Air cools the cylinders and water cools the heads. The second turbocharger joins as the revs rise.' },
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
      <JsonLd data={siteSchema('Sixty cars in 3D, from the bodywork to the valves, with the source of each figure.')} />
      <SiteHeader />

      <main className="-mt-14 flex-1">
        <Film scenes={SCENES} alt="Our model of the Ferrari F40 in a dark studio">
          <div className="flex flex-col items-center px-5 text-center">
            <h1 className="font-serif text-[clamp(56px,16.5vw,92px)] leading-[0.86] tracking-[-0.025em] landscape:text-[min(8.4vw,17svh)]">
              Beneath <em className="italic max-sm:block">the paint</em>
            </h1>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-7 gap-y-1 lg:mt-7">
              <Link href="/car/ferrari-f40" className={primary}>Open the F40 <ArrowRight size={16} aria-hidden /></Link>
              <Link href="/garage" className={textLink}>Browse all {total} cars</Link>
            </div>
          </div>
        </Film>

        <div className="relative bg-background">
          <section className="pt-16 lg:pt-24">
            <div className={`${wrap} reveal mb-12 grid items-end gap-x-16 gap-y-6 lg:mb-16 lg:grid-cols-[1.5fr_1fr]`}>
              <h2 className={h2}>V12, V8 <em className="block italic">and flat six</em></h2>
              <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:text-[17px]">
                Modelled down to the valves. Lift out a piston and look at it from every side, or set the engine running and watch the cylinders fire in order.
              </p>
            </div>
            <ul className="grid md:grid-cols-3">
              {ENGINES.map((e) => (
                <li key={e.id} className="bg-background">
                  <Link href={`/car/${e.id}?level=3`} className="group block">
                    <div className="overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={publicUrl(`/plates/engine-${e.id}-700.webp`)} srcSet={`${publicUrl(`/plates/engine-${e.id}-700.webp`)} 700w, ${publicUrl(`/plates/engine-${e.id}-1100.webp`)} 1100w`}
                        sizes="(min-width: 768px) 34vw, 100vw" width={1100} height={1320} loading="lazy" decoding="async"
                        alt={`The ${e.make} ${e.model}'s ${e.kind} engine opened outwards, our model`} className="sink block w-full"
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

          <PartsBench count={onBench}>
            <div className="px-5 pt-14 sm:px-8 lg:px-12 lg:pt-[7svh]">
              <h2 className={h2}>The F40 <em className="block italic">in {onBench} parts</em></h2>
            </div>
          </PartsBench>

          <section className="pb-28 pt-24 lg:pb-44 lg:pt-40">
            <div className={`${wrap} reveal mb-10 grid items-end gap-x-16 gap-y-6 lg:mb-14 lg:grid-cols-[1.5fr_1fr]`}>
              <h2 className={h2}>{cars[0].year} to {cars[cars.length - 1].year}, <em className="block italic">at one scale</em></h2>
              <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:text-[17px]">
                All {total} cars at their true length, oldest first. Select one to open it, or <Link href="/garage" className="underline decoration-ivory-dim underline-offset-4 hover:decoration-ivory">browse the garage</Link>.
              </p>
            </div>
            <FleetLine cars={cars} />
          </section>

          <section className="relative overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={publicUrl('/photos/drive.webp')} alt="The 911 on the circuit, seen from behind" width={1600} height={900} loading="lazy" decoding="async" className="block h-[92svh] min-h-[520px] w-full object-cover object-[72%_center] lg:object-center" />
            <div className="absolute inset-0 bg-[linear-gradient(to_top,#0E0D0B,rgba(14,13,11,0.35)_45%,transparent_75%),linear-gradient(to_right,rgba(14,13,11,0.7),transparent_52%)]" />
            <div className="absolute inset-x-0 bottom-0">
              <div className={`${wrap} pb-14 lg:pb-20`}>
                <h2 className={h2}>Three kilometres <em className="block italic">of open circuit</em></h2>
                <div className="mt-7">
                  <p className="max-w-md text-[16px] leading-[1.6] text-ivory/90 lg:text-[17px]">
                    Every car here can be driven, with its own weight, power and gearing. Each reaches 100 km/h in its recorded time. Take the track alone, or with three rivals of the same pace.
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
            <div className="reveal grid items-end gap-x-16 gap-y-6 lg:grid-cols-[1.5fr_1fr]">
              <h2 className={h2}>Published, derived <em className="block italic">or estimated</em></h2>
              <div>
                <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:text-[17px]">
                  Each of our {figures.toLocaleString('en-GB')} figures carries one of these labels. Where no figure is known, the record shows a dash. {evidence.estimated.toLocaleString('en-GB')} are still estimates, and we replace them as better documents turn up.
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
              <p className="max-w-3xl font-serif text-[34px] leading-[1.08] lg:text-[56px]">The 911 GT3 RS is our most complete model, with 334 mechanical components.</p>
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
