'use client';

import React, { useEffect, useRef } from 'react';
import { useVehicleStore, type DissectionLevel } from '../../stores/vehicleStore';
import { useUIStore, type CameraPreset } from '../../stores/uiStore';

export interface Chapter { level: DissectionLevel; view: CameraPreset; title: string; copy: string }

/**
 * The homepage car stays on screen and comes apart as the chapters scroll past. The page's own opening
 * (`children`) is the first chapter, with the car closed. The shared 3D state goes back to a closed car
 * below the story and on leaving, so the workbench never inherits a half-exploded view.
 */
export function DissectionStory({ chapters, children }: { chapters: Chapter[]; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = ({ level: l, view = 'three_quarter' }: DOMStringMap) => {
      const level = Number(l) as DissectionLevel;
      if (useUIStore.getState().cameraPreset !== view) useUIStore.setState({ cameraPreset: view as CameraPreset });
      if (useVehicleStore.getState().dissectionLevel !== level) useVehicleStore.getState().setDissectionLevel(level);
    };
    const reset = () => {
      useVehicleStore.setState({ dissectionLevel: 0, explodeAmount: 0, selectedPartId: null, isolatedPartId: null });
      useUIStore.setState({ cameraPreset: 'three_quarter' });
    };
    reset();
    const watcher = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && show((e.target as HTMLElement).dataset)),
      { rootMargin: '-50% 0px -49% 0px' } // the chapter on the middle line of the window
    );
    root.current?.querySelectorAll('[data-level]').forEach((el) => watcher.observe(el));
    return () => {
      watcher.disconnect();
      reset();
    };
  }, []);

  return (
    <div ref={root}>
      <div data-level={0}>{children}</div>
      {chapters.map((c) => (
        <section key={c.level} data-level={c.level} data-view={c.view} className="min-h-screen flex items-end lg:items-center pb-10 lg:pb-0">
          <div className="max-w-sm space-y-3 bg-background/85 lg:bg-transparent p-5 -mx-1 lg:p-0 lg:mx-0">
            <h2 className="font-serif text-[40px] lg:text-[56px] leading-[1] text-ivory">{c.title}</h2>
            <p className="text-[16px] lg:text-[17px] leading-[1.6] text-ivory/80">{c.copy}</p>
          </div>
        </section>
      ))}
      <div data-level={0} aria-hidden className="h-[55vh]" />
    </div>
  );
}
