'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface FleetReadinessSummary {
  total: number;
  exteriorReady: number;
  cockpitReady: number;
  audioReady: number;
  driveReady: number;
  aiRaceReady: number;
  multiplayerReady: number;
}

export function FleetReadinessPanel({ summary }: { summary: FleetReadinessSummary }) {
  const [open, setOpen] = useState(false);

  const metrics = [
    { label: 'Total Catalogue', value: summary.total, note: 'All vehicles' },
    { label: 'Exterior Ready', value: summary.exteriorReady, note: '1 Detailed · 59 Drawn by eye' },
    { label: 'Cockpit Ready', value: summary.cockpitReady, note: '1 Detailed · 59 Illustrative' },
    { label: 'Audio Ready', value: summary.audioReady, note: 'Synthesized Web Audio' },
    { label: 'Drive Ready', value: summary.driveReady, note: 'Derived dynamics config' },
    { label: 'AI Race Ready', value: summary.aiRaceReady, note: '911 GT3 RS · Huracán STO · Nevera' },
    { label: 'Multiplayer Ready', value: summary.multiplayerReady, note: '8-client validated' },
    { label: 'OEM CAD / Audio', value: 0, note: '0/60 bundled (honest gap)' },
  ];

  return (
    <section className="border border-surface-border bg-surface">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-surface-elevated transition-colors"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[11px] uppercase tracking-widest text-stone">
            Fleet Readiness Matrix
          </span>
          <span className="font-mono text-xs text-ivory">
            {summary.total} Catalogue · {summary.driveReady} Drive · {summary.multiplayerReady} Multiplayer Benchmarked
          </span>
        </div>
        {open ? <ChevronUp size={15} className="text-ivory-muted" /> : <ChevronDown size={15} className="text-ivory-muted" />}
      </button>

      {open && (
        <div className="border-t border-surface-border p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {metrics.map((m) => (
            <div key={m.label} className="border border-surface-border bg-background p-3 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-stone">{m.label}</div>
              <div className="font-mono text-xl text-ivory">{m.value}</div>
              <div className="text-[11px] text-ivory-muted">{m.note}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
