import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { CarPhoto } from '../components/CarPhoto';
import { DissectionStory, type Chapter } from '../components/landing/DissectionStory';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { countEvidence } from '../utils/evidence';
import { publicUrl } from '../utils/publicUrl';

const HERO = 'porsche-911-gt3-rs-992';
const WORKBENCH = `/car/${HERO}`;
const records = Object.values(VEHICLE_REGISTRY as Record<string, any>);
const total = records.length;

const CHAPTERS: Chapter[] = [
  { level: 1, view: 'three_quarter', mark: 'Body off', title: 'Lift the body away', copy: 'The shell fades and the structure shows: cabin, roll hoops, suspension and engine, each where it sits in the car.' },
  { level: 2, view: 'three_quarter', mark: 'Systems', title: 'Pull the systems apart', copy: 'Engine, gearbox, brakes, cooling and fuel move clear of each other, so you can see what belongs to what.' },
  { level: 3, view: 'rear_three_quarter', mark: 'Parts', title: 'Down to single parts', copy: 'Pistons, valves, gear sets, springs. Pick any one to see its name, what it does and what it connects to.' },
  { level: 4, view: 'rear_three_quarter', mark: 'Running', title: 'Then watch it run', copy: 'Crankshaft, rods, pistons and valves turn together, in firing order, at the speed you set.' },
];

const SHOWN = [
  'mclaren-p1', 'lamborghini-miura-p400sv', 'rolls-royce-phantom-viii', 'ferrari-f40', 'bugatti-tourbillon',
  'mercedes-benz-300-sl', 'rimac-nevera', 'porsche-917k', 'bentley-continental-gt-speed',
];

const cars = SHOWN.map((id) => {
  const v = (VEHICLE_REGISTRY as Record<string, any>)[id];
  const litres = v.engine?.displacementCC?.value ? `${(v.engine.displacementCC.value / 1000).toFixed(1)} L ` : '';
  return { id, make: v.make, model: v.model, line: [v.productionStart, `${litres}${v.engine?.architecture ?? 'Electric'}`].filter(Boolean).join(', ') };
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

const wrap = 'w-full max-w-7xl mx-auto px-5 sm:px-8';
const primary = 'inline-flex items-center gap-2 px-6 min-h-[48px] bg-ivory text-background text-[15px] font-medium transition-opacity hover:opacity-90';
const textLink = 'inline-flex items-center gap-2 min-h-[44px] text-[15px] text-ivory underline decoration-ivory-dim decoration-1 underline-offset-[6px] hover:decoration-ivory transition-colors';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col pointer-events-auto text-ivory">
      <SiteHeader />

      <main className="flex-1">
        <div className={wrap}>
          <DissectionStory chapters={CHAPTERS}>
            <section className="flex h-full flex-col justify-end pb-9 lg:justify-between lg:pb-28 lg:pt-10">
              <h1 className="font-serif text-[62px] leading-[0.86] tracking-tight sm:text-[92px] lg:whitespace-nowrap lg:text-[min(11.6vw,172px)]">
                {total} cars, <em className="italic">taken apart</em>
              </h1>
              <div className="mt-6 flex flex-col gap-x-10 gap-y-6 lg:mt-0 lg:flex-row lg:items-end lg:justify-between">
                <p className="max-w-[300px] text-[16px] leading-[1.55] text-ivory/80 lg:text-[17px]">
                  Open any of them in 3D, lift off the bodywork and see the machinery underneath.
                </p>
                <div className="flex flex-wrap items-center gap-x-7 gap-y-2">
                  <Link href={WORKBENCH} className={primary}>
                    Take apart the 911 <ArrowRight size={16} aria-hidden />
                  </Link>
                  <Link href="/garage" className={textLink}>See all {total} cars</Link>
                </div>
              </div>
            </section>
          </DissectionStory>
        </div>

        {/* Everything below covers the 3D view */}
        <div className="relative bg-background border-t border-surface-border">
          <section className={`${wrap} pt-20 lg:pt-28 pb-20`}>
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 mb-10">
              <h2 className="font-serif text-[44px] lg:text-[64px] leading-[1] max-w-2xl">
                From the 1954 Gullwing to <em className="italic">electric hypercars</em>
              </h2>
              <Link href="/garage" className={textLink}>Browse the garage <ArrowRight size={15} aria-hidden /></Link>
            </div>
            <ul className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8">
              {cars.map((car, i) => (
                <li key={car.id} className={i === 0 ? 'col-span-2 lg:row-span-2' : ''}>
                  <Link href={`/car/${car.id}`} className="group h-full flex flex-col">
                    <div className={`overflow-hidden bg-surface ${i === 0 ? 'lg:flex-1 lg:min-h-0' : ''}`}>
                      <CarPhoto slug={car.id} label={`${car.make} ${car.model}, our 3D model`} className={`car-photo ${i === 0 ? 'lg:h-full lg:aspect-auto' : ''}`} />
                    </div>
                    <span className={`mt-3 block font-serif leading-tight group-hover:underline decoration-1 underline-offset-4 ${i === 0 ? 'text-[30px]' : 'text-[19px] sm:text-[21px]'}`}>
                      {car.make} <em className="italic">{car.model}</em>
                    </span>
                    <span className="mt-1 block text-[13px] text-ivory-muted">{car.line}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="relative border-y border-surface-border overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={publicUrl('/photos/drive.webp')} alt="The 911 on the circuit, seen from behind" width={1600} height={900} loading="lazy" decoding="async" className="block w-full h-[78vh] min-h-[460px] object-cover object-[72%_center] lg:object-center" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-[rgba(14,13,11,0.35)] to-transparent" />
            <div className="absolute inset-x-0 bottom-0">
              <div className={`${wrap} pb-12 lg:pb-16`}>
                <h2 className="font-serif text-[44px] lg:text-[72px] leading-[0.95]">Put it back together <em className="block italic">and drive it</em></h2>
                <p className="mt-4 text-[16px] leading-[1.6] text-ivory/85 max-w-lg">
                  Three kilometres of circuit, for every car here. Each reaches 100 km/h in its recorded time. Set a lap, or race three rivals of the same pace.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2">
                  <Link href={`/drive/${HERO}`} className={primary}>Drive the 911 <ArrowRight size={16} aria-hidden /></Link>
                  <Link href="/garage" className={textLink}>Choose another car</Link>
                </div>
              </div>
            </div>
          </section>

          <section className={`${wrap} py-20 lg:py-28 grid lg:grid-cols-[1fr_1.15fr] gap-12 lg:gap-20 items-start`}>
            <div>
              <h2 className="font-serif text-[44px] lg:text-[64px] leading-[1]">Every figure says <em className="italic">how sure it is</em></h2>
              <p className="mt-5 text-[16px] leading-[1.65] text-ivory/80 max-w-md">
                The records hold {figures.toLocaleString('en-GB')} figures, and each one is labelled. Where we have nothing, you see a dash. About a third still need a better source than a maker&apos;s front page, so those are marked as estimates.
              </p>
              <Link href="/about" className={`${textLink} mt-5`}>How the records are made</Link>
            </div>
            <dl className="space-y-7">
              {LABELS.map(({ key, name, copy, bar }) => (
                <div key={key}>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[17px]">{name}</dt>
                    <dd className="font-serif text-[40px] leading-none tabular-nums">{evidence[key].toLocaleString('en-GB')}</dd>
                  </div>
                  <div className="mt-3 h-[3px] bg-surface-elevated" aria-hidden>
                    <div className={`h-full ${bar}`} style={{ width: `${(evidence[key] / figures) * 100}%` }} />
                  </div>
                  <dd className="mt-2 text-[14px] text-ivory-muted">{copy}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="border-t border-surface-border">
            <div className={`${wrap} py-16 flex flex-wrap items-center justify-between gap-6`}>
              <p className="font-serif text-[30px] lg:text-[38px] leading-tight max-w-xl">Start with the 911. It is the most detailed model here, with 334 mechanical components inside.</p>
              <Link href={WORKBENCH} className={primary}>Open the 911 <ArrowRight size={16} aria-hidden /></Link>
            </div>
          </section>

          <footer className="border-t border-surface-border text-[14px] text-ivory-muted">
            <div className={`${wrap} py-10 flex flex-wrap justify-between gap-x-12 gap-y-6`}>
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
