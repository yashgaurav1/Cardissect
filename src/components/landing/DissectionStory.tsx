'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useVehicleStore, type DissectionLevel } from '../../stores/vehicleStore';
import { useUIStore, type CameraPreset } from '../../stores/uiStore';

export interface Chapter { level: DissectionLevel; view: CameraPreset; mark: string; title: string; copy: string }

/**
 * The homepage car stays on screen and comes apart as the page scrolls. Words stay in one place and cross-fade,
 * so the eye only follows the car. The page's opening (`children`) is the first chapter, with the car closed.
 * The shared 3D state goes back to a closed car below the story and on leaving.
 */
export function DissectionStory({ chapters, children }: { chapters: Chapter[]; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = (level: DissectionLevel, view: CameraPreset) => {
      if (useUIStore.getState().cameraPreset !== view) useUIStore.setState({ cameraPreset: view });
      if (useVehicleStore.getState().dissectionLevel !== level) useVehicleStore.getState().setDissectionLevel(level);
    };
    const close = () => {
      useVehicleStore.setState({ dissectionLevel: 0, explodeAmount: 0, selectedPartId: null, isolatedPartId: null });
      useUIStore.setState({ cameraPreset: 'three_quarter' });
    };
    close();
    const steps = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const i = Number((e.target as HTMLElement).dataset.step);
        setAt(i);
        const c = chapters[i - 1];
        show(c?.level ?? 0, c?.view ?? 'three_quarter');
      }),
      { rootMargin: '-50% 0px -49% 0px' } // the step on the middle line of the window
    );
    const whole = new IntersectionObserver(([e]) => { if (!e.isIntersecting) close(); });
    // Once the layer lets go of the window its words would slide over the car, so they fade first
    const last = new IntersectionObserver(([e]) => setLeaving(e.isIntersecting || e.boundingClientRect.top < 0));
    if (end.current) last.observe(end.current);
    if (root.current) whole.observe(root.current);
    root.current?.querySelectorAll('[data-step]').forEach((el) => steps.observe(el));
    return () => {
      steps.disconnect();
      whole.disconnect();
      last.disconnect();
      close();
    };
  }, [chapters]);

  const go = (i: number) => root.current?.querySelector(`[data-step="${i}"]`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const seen = (i: number) => `transition-opacity duration-500 ${at === i && !leaving ? 'opacity-100' : 'pointer-events-none invisible opacity-0 [transition:opacity_300ms,visibility_0s_300ms]'}`;

  return (
    <div ref={root} className="relative">
      <div className="sticky top-0 h-[calc(100svh-56px)]">
        <div className={`absolute inset-0 ${seen(0)}`}>{children}</div>
        {chapters.map((c, i) => (
          <section key={c.level} className={`absolute inset-x-0 top-[58%] lg:top-14 ${seen(i + 1)}`}>
            <h2 className="font-serif text-[40px] leading-[0.95] text-ivory lg:text-[84px]">{c.title}</h2>
            <p className="mt-3 max-w-sm text-[16px] leading-[1.6] text-ivory/80 lg:mt-5 lg:text-[17px]">{c.copy}</p>
          </section>
        ))}
        <nav aria-label="Stages of taking the car apart" className={`absolute inset-x-0 bottom-5 flex gap-2 transition-opacity duration-500 lg:bottom-9 ${leaving ? 'opacity-0' : at === 0 ? 'max-lg:opacity-0' : ''}`}>
          {['Closed', ...chapters.map((c) => c.mark)].map((name, i) => (
            <button
              key={name} type="button" onClick={() => go(i)} aria-current={at === i ? 'step' : undefined}
              className={`min-h-[40px] flex-1 border-t pt-2.5 text-left text-[13px] transition-colors duration-500 ${at === i ? 'border-titanium text-ivory' : 'border-[rgba(241,239,232,0.22)] text-ivory-muted hover:text-ivory'}`}
            >
              <span className={at === i ? '' : 'max-sm:sr-only'}>{name}</span>
            </button>
          ))}
        </nav>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0">
        {['', ...chapters].map((_, i) => <div key={i} data-step={i} className="h-[100svh]" />)}
      </div>
      {/* The pinned layer already takes one window; the rest of the scroll belongs to the chapters */}
      <div ref={end} aria-hidden className="absolute bottom-0 h-px w-px" />
      <div aria-hidden style={{ height: `calc(${chapters.length * 100 + 50}svh + 56px)` }} />
    </div>
  );
}
