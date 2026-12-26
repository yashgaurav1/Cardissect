'use client';

import React from 'react';
import { useVehicleStore } from '../stores/vehicleStore';
import type { AnatomyNode } from '../types/anatomy';

/** Where the selected part sits: car, system, assembly, part. On phones only the last two steps show. */
export function PartBreadcrumbs({ steps }: { steps: AnatomyNode[] }) {
  const selectPart = useVehicleStore((s) => s.selectPart);
  if (!steps.length) return null;
  return (
    <nav aria-label="Component breadcrumbs" className="absolute left-3 right-3 top-3 z-20 flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-1.5 border border-surface-border bg-surface px-3 py-1.5 font-sans text-[13px] text-ivory-muted pointer-events-auto animate-fade sm:left-4">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const hideClass = i === 0 && steps.length > 2
          ? 'hidden lg:flex'
          : i < steps.length - 2
            ? 'hidden md:flex'
            : 'flex';
        return (
          <span key={step.id} className={`items-center gap-1.5 ${hideClass} ${last ? 'min-w-0' : 'min-w-0 shrink'}`}>
            {i > 0 && <span aria-hidden className={i === 1 && steps.length > 2 ? 'hidden lg:inline' : i === steps.length - 2 ? 'hidden md:inline' : ''}>/</span>}
            {last ? (
              <span aria-current="page" className="truncate text-ivory">{step.name}</span>
            ) : (
              <button onClick={() => selectPart(null)} className="max-w-[160px] truncate transition-colors hover:text-ivory">{step.name}</button>
            )}
          </span>
        );
      })}
    </nav>
  );
}
