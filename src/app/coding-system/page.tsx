import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '../../components/SiteHeader';
import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';
import { systemLocator } from '../../vehicles/fleet/systemLocator';

export const metadata: Metadata = {
  title: 'Part codes: how a car is divided into systems · Car Dissect',
  description: 'The two-digit codes that group every part in Car Dissect, with where each system sits in a car.',
  alternates: { canonical: '/coding-system' },
};

// The codes the 3D workbench and parts list use. Drawings show the LaFerrari layout, which has all of them.
const SYSTEMS = [
  { code: '10', title: 'Structure', desc: 'Floor and tub, sills, bulkheads, crash rails and bumper beams.' },
  { code: '15', title: 'Body', desc: 'Doors, bonnet, roof, glass, lamps, mirrors and trim.' },
  { code: '20', title: 'Engine', desc: 'Block, crankshaft, pistons, heads, camshafts, intake and turbochargers.' },
  { code: '25', title: 'Electric drive', desc: 'Motors, inverters, high-voltage battery and its cables.' },
  { code: '30', title: 'Transmission and driveline', desc: 'Gearbox, clutch, gear set, differentials and drive shafts.' },
  { code: '35', title: 'Exhaust', desc: 'Catalytic converters, pipes, silencer and tailpipes.' },
  { code: '40', title: 'Suspension', desc: 'Wishbones, uprights, springs, dampers and anti-roll bars.' },
  { code: '45', title: 'Steering', desc: 'Rack, tie rods and column.' },
  { code: '50', title: 'Brakes', desc: 'Discs, calipers, master cylinder and stability control.' },
  { code: '55', title: 'Wheels and tyres', desc: 'Rims and tyres, sized from each car’s published fitment.' },
  { code: '60', title: 'Cooling', desc: 'Radiators, fans, coolant pipes and expansion tank.' },
  { code: '65', title: 'Aerodynamics', desc: 'Wings, diffusers and splitters, where a car has them.' },
  { code: '70', title: 'Fuel', desc: 'Tank, pump, filler neck and feed line.' },
  { code: '75', title: 'Electrical and electronics', desc: 'Battery, control units, wiring, displays and lamp units.' },
  { code: '80', title: 'Interior', desc: 'Seats, dashboard, steering wheel, console, pedals and door cards.' },
  { code: '85', title: 'Climate', desc: 'Heater and air-conditioning unit, ducts and compressor.' },
];

const LEVELS = [
  ['Outside', 'The complete car.'],
  ['Body off', 'The body turns see-through, so you can see where everything sits.'],
  ['Systems', 'Each system moves away from the others as one piece.'],
  ['Parts', 'Every system separates into single parts.'],
  ['Moving', 'The engine runs in slow motion with its casings see-through.'],
];

export default function CodingSystemPage() {
  const { outline, systems } = systemLocator(VEHICLE_REGISTRY['ferrari-laferrari'] as never);
  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader />
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 lg:py-24 space-y-16">
        <header className="grid items-end gap-x-16 gap-y-5 lg:grid-cols-[1.5fr_1fr]">
          <h1 className="font-serif text-[56px] leading-[0.88] tracking-[-0.02em] lg:text-[120px]">
            Part <span className="italic">codes</span>
          </h1>
          <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:pb-3 lg:text-[17px]">
            Every part starts with one of sixteen system codes, the same in all {Object.keys(VEHICLE_REGISTRY).length} cars.
            They are this site&apos;s own scheme, not an industry standard. In <code className="font-mono text-ivory">60-10-C-radiator</code>,{' '}
            60 is cooling, 10 the group, C the centre of the car.
          </p>
        </header>

        <ul className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-y-16">
          {SYSTEMS.map((s) => (
            <li key={s.code} className="border-t border-surface-border pt-5">
              <svg viewBox="50 60 520 146" className="w-full h-auto" role="img" aria-label={`Where ${s.title.toLowerCase()} sits in the car, seen from the side`}>
                <path d={outline.body} className="fill-surface-elevated stroke-ivory-dim" strokeWidth="1.5" />
                {s.code !== '55' && outline.wheels.map((w) => <circle key={w.x} cx={w.x} cy={w.y} r={w.r} className="fill-none stroke-ivory-dim" strokeWidth="1.5" />)}
                <path d={systems[s.code]?.line} className="fill-none stroke-titanium" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                <path d={systems[s.code]?.solid} className="fill-titanium stroke-titanium" fillOpacity="0.22" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-mono text-[14px] text-titanium">{s.code}</span>
                <h2 className="font-serif text-[26px] leading-none text-ivory">{s.title}</h2>
              </div>
              <p className="mt-3 font-sans text-[15px] leading-[1.6] text-ivory-muted">{s.desc}</p>
            </li>
          ))}
        </ul>

        <section className="grid gap-8 md:grid-cols-[220px_1fr]">
          <h2 className="font-serif text-[28px] leading-tight text-ivory">Taking a car apart</h2>
          <dl className="divide-y divide-surface-border border-y border-surface-border">
            {LEVELS.map(([name, text]) => (
              <div key={name} className="grid gap-1 py-4 sm:grid-cols-[140px_1fr] sm:gap-6">
                <dt className="font-serif text-lg italic text-ivory">{name}</dt>
                <dd className="font-sans text-[15px] leading-relaxed text-ivory-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Link href="/garage" className="inline-block font-sans text-[15px] text-ivory border-b border-ivory-muted pb-0.5 transition-colors hover:border-ivory">Choose a car from the garage</Link>
      </main>
    </div>
  );
}
