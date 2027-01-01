import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { APPROVED_MODELS } from '../../data/approvedModels';
import carConceptManifest from '../../../public/models/car-concept/manifest.json';
import { ExternalLink } from 'lucide-react';

export const metadata: Metadata = {
  title: 'About · Car Dissect',
  description: 'Methodology, data sourcing standards, and 3D asset attribution across the Cardissect archive.',
};

const LAB_MODELS = [
  {
    slug: carConceptManifest.slug,
    geometryTitle: carConceptManifest.source.title,
    attribution: carConceptManifest.source.attribution,
    licence: carConceptManifest.source.licence,
    sourceUrl: carConceptManifest.source.url,
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-12 space-y-16">
        {/* Header */}
        <section className="space-y-4">
          <h1 className="font-serif text-4xl sm:text-5xl text-ivory tracking-tight">
            How this <span className="italic">works</span>
          </h1>
          <p className="font-sans text-base text-ivory-muted leading-relaxed max-w-2xl">
            Car Dissect takes sixty cars apart in 3D and shows where each figure comes from. This page says what is real, what is
            illustrative, and whose work it uses.
          </p>
        </section>

        {/* Current State Notice */}
        <section className="p-6 bg-surface border border-surface-border space-y-3 font-sans text-sm">
          <h2 className="font-serif text-xl text-ivory">What you are looking at</h2>
          <div className="space-y-3 text-[15px] leading-relaxed text-ivory-muted">
            <p>
              All sixty cars open in the 3D workbench. Each has a body modelled by us to that car&apos;s own length, width,
              height, wheelbase and tyre sizes. The shapes between those measurements are drawn by eye, so they are close to the real
              cars but not exact. Apart from the 911 and the Ferrari F40, the parts inside are illustrative: laid out from the engine type and drivetrain.
            </p>
            <p>
              The Porsche 911 GT3 RS has its own body and cabin, modelled by us to the car&apos;s published length, width and wheelbase.
              The surfaces between those measurements are drawn by eye; it is not Porsche CAD. Its engine, gearbox, suspension and radiators are drawn from the 911&apos;s own dimensions. The F40&apos;s engine, turbos, gearbox, suspension, brakes, cooling and frame are also our own model, sized from its record and drawn by eye between those figures; it is not Ferrari CAD.
            </p>
            <p>
              Paint and wheel designs are picked by eye to suit each car. They are not factory colours or options. Engine sound is
              synthesised from cylinder count and firing order.
            </p>
          </div>
        </section>

        {/* Sourcing Framework */}
        <section className="space-y-6">
          <div className="space-y-2">
            <h2 className="font-serif text-2xl text-ivory">How sure each figure is</h2>
            <p className="font-sans text-sm text-ivory-muted">
              Every figure carries one of three labels. Most have not been checked against their source yet, and each car&apos;s
              specification page says so. If a figure could not be confirmed, you see a dash instead of a guess.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-sans">
            <div className="p-5 bg-surface border border-surface-border space-y-2">
              <span className="font-mono text-xs uppercase text-titanium font-semibold block">Published</span>
              <p className="text-sm text-ivory-muted leading-relaxed">
                Quoted from a manufacturer document, homologation paper or instrumented road test.
              </p>
            </div>
            <div className="p-5 bg-surface border border-surface-border space-y-2">
              <span className="font-mono text-xs uppercase text-ivory font-semibold block">Derived</span>
              <p className="text-sm text-ivory-muted leading-relaxed">
                Worked out from published figures, for example swept volume from bore and stroke.
              </p>
            </div>
            <div className="p-5 bg-surface border border-surface-border space-y-2">
              <span className="font-mono text-xs uppercase text-ivory-muted font-semibold block">Estimated</span>
              <p className="text-sm text-ivory-muted leading-relaxed">
                Our own approximation, used where no document gives the figure.
              </p>
            </div>
          </div>
        </section>

        {/* 3D Model Attribution Directory */}
        <section className="space-y-6 border-t border-surface-border pt-12 font-sans">
          <div className="space-y-2">
            <h2 className="font-serif text-2xl text-ivory">Models and licences</h2>
            <p className="text-sm text-ivory-muted">
              The 3D models used on this site, who made them and under which licence.
            </p>
          </div>

          <div className="space-y-4">
            {[
              ...APPROVED_MODELS.map((m) => ({
                key: m.slug,
                label: m.standIn ? `${m.slug} (stand-in)` : m.illustrative ? `${m.slug} (our own model)` : m.slug,
                ...m,
              })),
              ...LAB_MODELS.map((m) => ({
                key: m.slug,
                label: `${m.slug} (laboratory test only)`,
                ...m,
              })),
            ].map((m) => (
              <div
                key={m.key}
                className="p-5 bg-surface border border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <span className="text-ivory font-serif text-lg block">{m.geometryTitle}</span>
                  <span className="text-ivory-muted text-xs block">{m.attribution}</span>
                  <span className="font-mono text-[11px] text-ivory-muted block">
                    Licence: {m.licence} · Role: {m.label}
                  </span>
                </div>
                {m.sourceUrl && (
                  <a
                    href={m.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-ivory hover:underline shrink-0"
                  >
                    <span>View source</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
