import React from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Compass, Layers, Route, SlidersHorizontal } from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { LandingScrollController } from '../components/landing/LandingScrollController';
import { VEHICLE_REGISTRY } from '../data/vehicleRegistry';
import { APPROVED_MODELS } from '../data/approvedModels';

const WORKBENCH = '/car/porsche-911-gt3-rs-992';
const total = Object.keys(VEHICLE_REGISTRY).length;
const with3D = APPROVED_MODELS.length;

const FEATURED_IDS = [
  'porsche-911-gt3-rs-992',
  'lamborghini-revuelto',
  'rimac-nevera',
  'bugatti-chiron-super-sport',
  'mclaren-f1',
  'gordon-murray-t50',
];

function featuredSummary(id: string) {
  const v = (VEHICLE_REGISTRY as Record<string, any>)[id];
  if (!v) return null;
  const eng = v.engine;
  const arch = eng?.architecture ?? 'Electric drive';
  const asp = eng?.aspiration ? ` · ${eng.aspiration}` : '';
  const tx = v.transmission ? `${v.transmission.speeds ? `${v.transmission.speeds}-spd ` : ''}${v.transmission.type}` : '—';
  return {
    id: v.id,
    make: v.make,
    model: v.model,
    year: v.productionStart ?? '—',
    layout: v.layout ?? '—',
    powertrain: `${arch}${asp}`,
    transmission: tx,
    badge: id === 'porsche-911-gt3-rs-992' ? 'Stand-in + 9 system GLBs' : 'Illustrative layout',
  };
}

const featured = FEATURED_IDS.map(featuredSummary).filter((x): x is NonNullable<typeof x> => !!x);

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col pointer-events-auto text-ivory">
      <SiteHeader />
      <LandingScrollController />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8">
        {/* Hero stage: 3D car frames right on desktop and above copy on phone */}
        <section className="min-h-[calc(100vh-56px)] flex flex-col justify-end md:justify-center pb-12 md:pb-0 pt-[32vh] sm:pt-[40vh] md:pt-0 max-w-xl space-y-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-titanium">
            Explore beyond the surface
          </p>

          <h1 className="font-serif text-[52px] sm:text-[74px] leading-[0.95] text-ivory">
            Porsche <em className="italic">911 GT3 RS</em>
          </h1>

          <p className="font-sans text-[15px] text-ivory-muted">
            992 generation · Rear-engine Flat-6 · {total} machines catalogued
          </p>

          <p className="text-[16px] leading-[25px] text-ivory max-w-md">
            Peel back the bodywork, isolate individual mechanical assemblies, trace power from combustion to road, and check where every specification comes from.
          </p>

          <p className="text-[13px] leading-[20px] text-stone pt-2 border-t border-surface-border max-w-md">
            Shown: stand-in body (CarConcept, © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0) paired with 298 procedural mechanical components — not Porsche CAD.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-3">
            <Link
              href={WORKBENCH}
              className="inline-flex items-center gap-2 px-5 py-3 bg-ivory text-background font-sans text-[15px] font-medium transition-opacity hover:opacity-90"
            >
              Inspect the 911 GT3 RS <ArrowRight size={15} aria-hidden />
            </Link>
            <Link
              href="/garage"
              className="inline-flex items-center gap-2 font-sans text-[15px] text-ivory border-b border-stone hover:border-ivory pb-0.5 transition-colors"
            >
              Garage · {total} cars
            </Link>
            <Link
              href="/compare"
              className="inline-flex items-center gap-1.5 font-sans text-[14px] text-ivory-muted hover:text-ivory transition-colors"
            >
              Compare architectures <ArrowUpRight size={13} aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      {/* Solid museum-band editorial sections */}
      <div className="bg-background relative border-t border-surface-border">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8">

          {/* Capabilities Strip */}
          <section className="py-12 border-b border-surface-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Layers, title: '5-layer dissection', copy: 'Transition smoothly from Outside to Body off, Systems, Parts, and live Moving kinematics.' },
              { icon: Route, title: '8-stage Power Flow', copy: 'Walk step-by-step from combustion, pistons, and rods through the PDK gearbox to the tyres.' },
              { icon: SlidersHorizontal, title: 'Linked controls', copy: 'Adjust RPM, gear, steering angle, suspension compression, and braking directly on the 3D rig.' },
              { icon: Compass, title: 'Honest provenance', copy: 'Published quotes, derived values, and estimates are labelled inline — never invented.' },
            ].map((item) => (
              <div key={item.title} className="space-y-2">
                <item.icon size={16} className="text-titanium" aria-hidden />
                <h2 className="font-serif text-[20px] text-ivory font-normal">{item.title}</h2>
                <p className="font-sans text-[13px] leading-[20px] text-ivory-muted">{item.copy}</p>
              </div>
            ))}
          </section>

          {/* Anatomy section with genuine inline SVG Flat-6 cross-section schematic */}
          <section className="py-16 md:py-20 border-b border-surface-border grid md:grid-cols-[220px_1fr] gap-8">
            <h2 className="font-serif text-[28px] text-ivory font-normal">Anatomy</h2>
            <div className="space-y-5 max-w-2xl">
              <p className="text-[16px] leading-[26px] text-ivory">
                Every vehicle separates by ADS-2026 system codes — coachwork, structure, powertrain, transmission, suspension, steering, braking, cooling, and aerodynamics — with Beginner and Engineering depth notes.
              </p>
              <div className="p-5 border border-surface-border bg-surface grid sm:grid-cols-[180px_1fr] gap-5 items-center">
                <svg viewBox="0 0 180 86" className="w-full h-auto bg-surface-elevated border border-surface-border p-2" role="img" aria-label="Horizontally opposed Flat-6 schematic">
                  <rect x="74" y="18" width="32" height="50" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
                  <circle cx="90" cy="43" r="10" fill="none" stroke="var(--accent-metal)" strokeWidth="1.5" />
                  <line x1="28" y1="30" x2="74" y2="30" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
                  <line x1="28" y1="56" x2="74" y2="56" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
                  <rect x="34" y="32" width="16" height="22" fill="none" stroke="var(--text-ivory)" strokeWidth="1.3" />
                  <line x1="50" y1="43" x2="82" y2="43" stroke="var(--accent-metal)" strokeWidth="1.4" />
                  <line x1="106" y1="30" x2="152" y2="30" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
                  <line x1="106" y1="56" x2="152" y2="56" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
                  <rect x="130" y="32" width="16" height="22" fill="none" stroke="var(--text-ivory)" strokeWidth="1.3" />
                  <line x1="98" y1="43" x2="130" y2="43" stroke="var(--accent-metal)" strokeWidth="1.4" />
                  <circle cx="90" cy="43" r="2.2" fill="var(--accent-metal)" />
                  <text x="90" y="79" textAnchor="middle" fill="var(--text-muted)" fontSize="7" fontFamily="monospace">180° OPPOSED · 1-6-2-4-3-5</text>
                </svg>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-stone block">System 20 · Reference assembly</span>
                  <h3 className="font-serif text-[22px] text-ivory">4.0L Flat-6 internal cutaway</h3>
                  <p className="text-[13px] leading-[20px] text-ivory-muted mt-1">
                    156 batched meshes: opposed forged pistons, zero-drift connecting rods, DOHC camshafts, 24 dual horizontal valves, beehive springs, timing chains, and dry-sump ancillaries.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Curated Featured Vehicles */}
          <section className="py-16 md:py-20 border-b border-surface-border space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-serif text-[28px] text-ivory font-normal">Featured studies</h2>
                <p className="font-sans text-[14px] text-stone">
                  Compare six contrasting engineering architectures — rear-engine NA, hybrid V12, quad-motor EV, quad-turbo W16, and pure analogue V12s.
                </p>
              </div>
              <Link
                href="/compare"
                className="inline-flex items-center gap-1.5 font-sans text-[14px] text-ivory border-b border-stone hover:border-ivory pb-0.5 transition-colors"
              >
                Open architecture comparison <ArrowRight size={13} aria-hidden />
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-surface-border border border-surface-border">
              {featured.map((car) => (
                <Link
                  key={car.id}
                  href={`/car/${car.id}`}
                  className="bg-surface hover:bg-surface-elevated transition-colors p-5 flex flex-col justify-between gap-4 group"
                >
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-stone block">{car.year} · {car.layout}</span>
                    <h3 className="font-serif text-[22px] text-ivory mt-1 group-hover:underline decoration-1 underline-offset-4">
                      {car.make} <em className="italic">{car.model}</em>
                    </h3>
                    <p className="font-mono text-[12px] text-ivory-muted mt-1.5">
                      {car.powertrain}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-surface-border font-sans text-[12px] text-stone">
                    <span>{car.transmission} · {car.badge}</span>
                    <ArrowUpRight size={13} className="text-ivory-muted group-hover:text-ivory" aria-hidden />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Evidence & Catalogue */}
          <section className="py-16 md:py-20 grid md:grid-cols-[220px_1fr] gap-8">
            <h2 className="font-serif text-[28px] text-ivory font-normal">Evidence</h2>
            <div className="space-y-4 max-w-2xl">
              <p className="text-[16px] leading-[26px] text-ivory">
                All {total} cars open in the 3D workbench. The 911 uses a licensed stand-in shell; the remaining {total - with3D} are illustrative parametric builds scaled from each car&apos;s own dimensions, layout, and drivetrain.
              </p>
              <div className="p-4 border border-surface-border bg-surface font-sans text-[14px] leading-[22px] text-ivory">
                <span className="font-mono text-stone mr-2">1.</span>
                Porsche Newsroom, world premiere release, 17 Aug 2022. Published: <span className="font-mono">860 kg</span> downforce at <span className="font-mono">285 km/h</span>. Checked 19 Nov 2026.
              </div>
              <div className="pt-2 flex flex-wrap gap-6">
                <Link
                  href="/garage"
                  className="inline-flex items-center gap-2 font-sans text-[15px] text-ivory border-b border-stone hover:border-ivory pb-0.5 transition-colors"
                >
                  Browse all {total} cars <ArrowRight size={14} aria-hidden />
                </Link>
                <Link
                  href="/coding-system"
                  className="inline-flex items-center gap-2 font-sans text-[15px] text-ivory-muted hover:text-ivory transition-colors"
                >
                  ADS-2026 part codes
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      <footer className="border-t border-surface-border bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center font-sans text-[14px] text-ivory-muted">
          <span>Car Dissect — Explore beyond the surface.</span>
          <div className="flex flex-wrap gap-4">
            <Link href="/compare" className="hover:text-ivory transition-colors">Compare</Link>
            <span>·</span>
            <Link href="/about" className="hover:text-ivory transition-colors">Sources and licences</Link>
            <span>·</span>
            <Link href="/coding-system" className="hover:text-ivory transition-colors">Part codes</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
