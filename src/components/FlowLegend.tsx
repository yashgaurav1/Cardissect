'use client';

import React from 'react';
import { isLightStudio, useUIStore } from '../stores/uiStore';
import { getFlowPalette } from '../data/flowPalette';

/**
 * Compact on-demand color key for active EngineeringFlows streamlines.
 * Renders zero DOM when all schematic overlays are off.
 */
export function FlowLegend() {
  const overlays = useUIStore((s) => s.activeOverlays);
  const isWhite = useUIStore((s) => isLightStudio(s.studioBackdrop));
  const pal = getFlowPalette(isWhite);

  const items: { key: string; label: string; color: string }[] = [];
  if (overlays.airflowParticles) items.push({ key: 'air', label: 'Aero flow', color: pal.air });
  if (overlays.intakePath) items.push({ key: 'intake', label: 'Intake air', color: pal.intake });
  if (overlays.torquePath) items.push({ key: 'power', label: 'Power path', color: pal.power });
  if (overlays.coolantCircuit) items.push({ key: 'cool', label: 'Cooling', color: pal.cool });
  if (overlays.exhaustPath) items.push({ key: 'exhaust', label: 'Exhaust', color: pal.exhaust });
  if (overlays.brakingForces) items.push({ key: 'brake', label: 'Brake force', color: pal.brake });
  if (overlays.suspensionArrows) items.push({ key: 'susp', label: 'Susp. arrows', color: pal.susp });

  if (items.length === 0) return null;

  return (
    <div
      className="pointer-events-none absolute top-14 right-3 z-20 hidden sm:block border border-surface-border bg-surface px-2.5 py-2 font-sans text-[12px] text-ivory"
      aria-label="Schematic overlay legend"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 max-w-xs">
        {items.map((it) => (
          <span key={it.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: it.color }} aria-hidden />
            <span className="text-ivory-muted">{it.label}</span>
          </span>
        ))}
      </div>
      <p className="mt-1 font-mono text-[12px] uppercase tracking-wider text-stone">
        Schematic only · not CFD / FEA
      </p>
    </div>
  );
}
