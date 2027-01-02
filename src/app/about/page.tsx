import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { publicUrl } from '../../utils/publicUrl';
import { APPROVED_MODELS } from '../../data/approvedModels';
import carConceptManifest from '../../../public/models/car-concept/manifest.json';
import { ExternalLink } from 'lucide-react';

export const metadata: Metadata = {
  title: 'How the cars are made and sourced · Car Dissect',
  description: 'How the models are made, where the figures come from, and whose work the site uses.',
  alternates: { canonical: '/about' },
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

const STEPS = [
  { file: 'ferrari-f40', title: 'Measured', alt: 'The Ferrari F40, closed, our 3D model', copy: 'Length, width, height, wheelbase and tyre sizes come from the car\u2019s record. The body is built to them. The shapes in between are drawn by eye, so they are close to the real car but not exact.' },
  { file: 'about-body-off', title: 'Furnished', alt: 'The F40 with its body faded, showing the frame and engine', copy: 'The 911 GT3 RS, F40, McLaren F1 and Porsche 959 have their own engines, gearboxes, suspension and frames, sized from their records. The other cars carry a layout made from their engine type and drivetrain.' },
  { file: 'about-parts', title: 'Separated', alt: 'The F40 separated into single parts', copy: 'Each part has a name, a code and a place. Parts we have not drawn yet are listed and marked.' },
];

const GUESSED = [
  ['Body surfaces', 'Everything between the measured points. None of it is manufacturer CAD.'],
  ['Paint and wheels', 'Picked by eye to suit each car. They are not factory colours or options.'],
  ['Engine sound', 'Made from the number of cylinders, their firing order and the turbos. It is not a recording.'],
  ['Driving', 'Power, weight, gearing and the time to 100 km/h follow the record. Grip and balance are estimates.'],
];

const LABELS = [
  ['Published', 'Quoted from a manufacturer document, a homologation paper or an instrumented road test.'],
  ['Derived', 'Worked out from published figures, for example swept volume from bore and stroke.'],
  ['Estimated', 'Our own approximation, used where no document we have read gives the figure.'],
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader />

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-24 px-5 py-14 sm:px-8 lg:px-12 lg:space-y-40 lg:py-24">
        <section>
          <h1 className="font-serif text-[56px] leading-[0.88] tracking-[-0.02em] lg:text-[132px]">How the cars <em className="italic">are made</em></h1>
          <p className="mt-5 max-w-2xl text-[16px] leading-[1.65] text-ivory-muted lg:text-[17px]">
            Each model begins with the real car&apos;s measurements. This page explains what is measured, what is drawn by eye, and whose work we have used.
          </p>
          <ol className="mt-12 grid gap-x-5 gap-y-12 lg:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.file}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={publicUrl(`/photos/${s.file}.webp`)} alt={s.alt} width={960} height={540} decoding="async" className="block aspect-video w-full bg-surface object-cover" />
                <h2 className="mt-5 font-serif text-[30px] leading-none">{s.title}</h2>
                <p className="mt-3 text-[15px] leading-[1.65] text-ivory-muted">{s.copy}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-x-20 gap-y-8 border-t border-surface-border pt-12 lg:grid-cols-[1fr_1.4fr]">
          <h2 className="font-serif text-[40px] leading-none lg:text-[80px]">Judged <em className="italic">by eye</em></h2>
          <dl className="divide-y divide-surface-border">
            {GUESSED.map(([what, how]) => (
              <div key={what} className="grid gap-x-8 gap-y-1 py-5 first:pt-0 sm:grid-cols-[150px_1fr]">
                <dt className="text-[16px]">{what}</dt>
                <dd className="text-[15px] leading-[1.65] text-ivory-muted">{how}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="grid gap-x-20 gap-y-8 border-t border-surface-border pt-12 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="font-serif text-[40px] leading-none lg:text-[80px]">Three kinds <em className="italic">of figure</em></h2>
            <p className="mt-5 max-w-md text-[15px] leading-[1.65] text-ivory-muted">
              Every figure carries one of three labels. Most have not been checked against their source yet, and each car&apos;s specification page says so. Where we have nothing, you see a dash.
            </p>
          </div>
          <dl className="divide-y divide-surface-border">
            {LABELS.map(([name, how]) => (
              <div key={name} className="grid gap-x-8 gap-y-1 py-5 first:pt-0 sm:grid-cols-[150px_1fr]">
                <dt className="text-[16px]">{name}</dt>
                <dd className="text-[15px] leading-[1.65] text-ivory-muted">{how}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 3D Model Attribution Directory */}
        <section className="space-y-6 border-t border-surface-border pt-12 font-sans">
          <div className="space-y-2">
            <h2 className="font-serif text-[36px] leading-none text-ivory lg:text-[48px]">Models and licences</h2>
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
                  <span className="font-mono text-[12px] text-ivory-muted block">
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
