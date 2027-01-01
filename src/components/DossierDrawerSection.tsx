'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { useVehicleStore } from '../stores/vehicleStore';
import { publicUrl } from '../utils/publicUrl';

interface DossierGate {
  id: string;
  dimension: string;
  status: 'pass' | 'partial' | 'gap';
  note: string;
}

interface DossierPayload {
  slug: string;
  classification: string;
  assetSource: string;
  identity: { layout: string; structureType: string | null; generation: string | null };
  templateAudit: { synthesizedPartsCount: number; defaultsUsed: string[]; limitations: string[] };
  provenance: { published: number; derived: number; estimated: number; deadLinks: number; nullFields: number };
  gateCounts: { pass: number; partial: number; gap: number };
  qualityGates: DossierGate[];
}

/** Lazy-fetches /dossiers/<slug>.json on demand so dossier metadata adds zero bytes to /car/[slug]. */
export function DossierDrawerSection() {
  const slug = useVehicleStore((s) => s.activeVehicleId ?? s.vehicleData?.id ?? '');
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<DossierPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(false);

  if (!slug) return null;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && (!data || data.slug !== slug)) {
      setLoading(true);
      setErr(false);
      fetch(publicUrl(`/dossiers/${slug}.json`))
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('missing'))))
        .then((json: DossierPayload) => setData(json))
        .catch(() => setErr(true))
        .finally(() => setLoading(false));
    }
  };

  return (
    <div className="pt-1 border-t border-surface-border space-y-2">
      <button
        onClick={toggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between py-1 text-[12px] text-ivory-muted hover:text-ivory transition-colors"
      >
        <span className="flex items-center gap-1.5">
          <FileText size={12} aria-hidden /> Engineering dossier &amp; limits
        </span>
        {open ? <ChevronUp size={12} aria-hidden /> : <ChevronDown size={12} aria-hidden />}
      </button>

      {open && (
        <div className="border border-surface-border bg-surface-elevated p-2.5 space-y-2 text-[11px]">
          {loading && <p className="text-stone">Loading dossier…</p>}
          {err && <p className="text-stone">Dossier unavailable for this vehicle.</p>}
          {data && data.slug === slug && (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-surface-border pb-1.5">
                <span className="font-mono text-[10px] uppercase text-stone">Asset class</span>
                <span className="border border-titanium px-1.5 py-0.5 font-mono text-[10px] text-ivory">
                  {data.classification}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-ivory-muted">{data.assetSource}</p>
              <div className="grid grid-cols-3 gap-1 pt-0.5 font-mono text-[10px] text-center">
                <div className="border border-surface-border py-1">
                  <div className="text-ivory">{data.provenance.published}</div>
                  <div className="text-stone">pub</div>
                </div>
                <div className="border border-surface-border py-1">
                  <div className="text-ivory">{data.provenance.derived}</div>
                  <div className="text-stone">der</div>
                </div>
                <div className="border border-surface-border py-1">
                  <div className="text-ivory">{data.provenance.estimated}</div>
                  <div className="text-stone">est</div>
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-stone">
                <span>15 gates: {data.gateCounts.pass} pass · {data.gateCounts.partial} partial · {data.gateCounts.gap} gap</span>
              </div>
              <ul className="space-y-1 max-h-36 overflow-y-auto border-t border-surface-border pt-1.5 pr-1">
                {data.qualityGates.map((g) => (
                  <li key={g.id} className="flex items-start justify-between gap-2 text-[10px] leading-tight">
                    <span className="text-ivory-muted">{g.dimension}</span>
                    <span className={`font-mono uppercase shrink-0 ${g.status === 'pass' ? 'text-ivory' : 'text-stone'}`}>
                      {g.status}
                    </span>
                  </li>
                ))}
              </ul>
              {data.templateAudit.limitations.length > 0 && (
                <p className="text-[10px] leading-snug text-stone border-t border-surface-border pt-1.5">
                  {data.templateAudit.limitations[0]}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
