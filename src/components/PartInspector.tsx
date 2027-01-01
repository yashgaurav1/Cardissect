'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { PartNode } from '../types/vehicle';
import { useVehicleStore } from '../stores/vehicleStore';
import Link from 'next/link';
import { X, ExternalLink, Share2, Check, EyeOff, Eye, ArrowUpRight, Route } from 'lucide-react';
import { useUIStore } from '../stores/uiStore';
import { GEOMETRY_NOTE, geometryKindFor, isDeadSource, storyFor } from '../data/partStories';
import { safeHostname } from '../utils/url';
import { trackEvent } from '../utils/telemetry';
import { SteeringDialsWidget } from './SteeringDialsWidget';
import { RevSweepWidget } from './RevSweepWidget';
import { getPartFunction } from '../vehicles/fleet/partFunctions';
import { getFleetModel } from '../vehicles/fleet/fleetModel';
import { ExplanationMode, getEncyclopediaEntry } from '../data/componentEncyclopedia';
import { getDepthNote, SYSTEM_LABELS } from '../data/encyclopediaDepth';
import { VehicleContextCard } from './VehicleContextCard';

interface PartInspectorProps {
  part: PartNode | null;
  onClose: () => void;
}

function SourceLink({ url, label }: { url: string; label: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackEvent({ name: 'source_click', url })}
      className="inline-flex items-center gap-1 text-ivory underline underline-offset-4 decoration-stone hover:decoration-ivory transition-colors"
    >
      <span>{label}</span>
      <ExternalLink size={11} className="shrink-0" aria-hidden />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/**
 * Museum Object Label Inspector with Beginner / Engineering explanation toggle,
 * connected component navigation, isolation, hide/show visibility, and primary citations.
 */
export function PartInspector({ part, onClose }: PartInspectorProps) {
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<ExplanationMode>('beginner');
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const isolatePart = useVehicleStore((s) => s.isolatePart);
  const selectPart = useVehicleStore((s) => s.selectPart);
  const hiddenPartIds = useVehicleStore((s) => s.hiddenPartIds);
  const toggleHidePart = useVehicleStore((s) => s.toggleHidePart);
  const vehicleData = useVehicleStore((s) => s.vehicleData);
  const partId = part?.id ?? null;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('cardissect.explanationMode');
      if (saved === 'beginner' || saved === 'engineering') setMode(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const chooseMode = (next: ExplanationMode) => {
    setMode(next);
    try {
      window.localStorage.setItem('cardissect.explanationMode', next);
    } catch {
      /* ignore */
    }
  };

  const fleetModel = useMemo(() => (vehicleData ? getFleetModel(vehicleData) : null), [vehicleData]);
  const geomKind = useMemo(() => {
    if (!fleetModel || !partId) return null;
    const fp = fleetModel.parts.find((p) => p.recordId === partId || p.id === partId);
    return fp?.geomKind ?? null;
  }, [fleetModel, partId]);

  const relatedLinks = useMemo(() => {
    if (!part) return [];
    const entry = getEncyclopediaEntry(part.name, part.systemCode);
    if (!entry) return [];
    const seen = new Set<string>([part.id]);
    const links: { id: string; label: string }[] = [];
    const idxMap = typeof window !== 'undefined' ? (window as any).__cardissect_anatomy_index as Record<string, { id: string; name: string; systemCode: string }> | undefined : undefined;
    const isRef911 = vehicleData?.id === 'porsche-911-gt3-rs-992';
    for (const rel of entry.related) {
      let targetId: string | null = null;
      if (isRef911 && idxMap) {
        const hit911 = Object.values(idxMap).find(
          (n) => n.systemCode === rel.code && !seen.has(n.id) && (!rel.keyword || `${n.id} ${n.name}`.toLowerCase().includes(rel.keyword.toLowerCase()))
        );
        if (hit911) targetId = hit911.id;
      }
      if (!targetId && fleetModel) {
        const hit = fleetModel.parts.find(
          (fp) => fp.system === rel.code && !seen.has(fp.recordId ?? fp.id) && (!rel.keyword || `${fp.name} ${fp.baseName ?? ''}`.toLowerCase().includes(rel.keyword.toLowerCase()))
        );
        if (hit) targetId = hit.recordId ?? hit.id;
      }
      if (targetId) { seen.add(targetId); links.push({ id: targetId, label: rel.label }); }
    }
    return links.slice(0, 4);
  }, [part, fleetModel, vehicleData?.id]);

  if (!part) return null;

  const story = storyFor(part.id);
  const partFunction = getPartFunction(part.id, part.name, geomKind);
  const encyclopedia = getEncyclopediaEntry(part.name, part.systemCode, !partFunction?.ownText);
  const depthNote = getDepthNote(part.name, part.systemCode, !partFunction?.ownText);
  const geometry = geometryKindFor(part.id);
  const isIsolated = isolatedPartId === part.id;
  const isHidden = hiddenPartIds.includes(part.id);
  const mass = part.massKG;
  const massDead = isDeadSource(mass);

  const handleShare = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('part', part.id);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url.toString()).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
    trackEvent({ name: 'part_select', partId: part.id });
  };

  return (
    <aside
      data-part-id={part.id}
      className="w-full sm:w-[320px] shrink-0 h-full border-l border-surface-border bg-surface flex flex-col pointer-events-auto z-30 font-sans text-ivory md:animate-from-right"
      aria-labelledby="inspector-title"
    >
      {/* Header bar */}
      <div className="h-12 px-6 border-b border-surface-border flex items-center justify-between">
        <span className="font-mono text-[12px] uppercase tracking-wider text-stone">
          Part code {part.systemCode}.{part.subCode}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={handleShare}
            className="text-stone hover:text-ivory p-1.5 transition-colors flex items-center gap-1"
            aria-label="Share component link"
            title="Copy link to component"
          >
            {copied ? <Check size={14} className="text-titanium" /> : <Share2 size={14} />}
            <span className="sr-only">{copied ? 'Link copied' : 'Share component'}</span>
          </button>
          <button
            onClick={onClose}
            className="text-stone hover:text-ivory p-1.5 transition-colors"
            aria-label="Close component details"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5 flex-1 overflow-y-auto">
        {/* Title and parent assembly */}
        <div className="space-y-1.5 border-b border-surface-border pb-4">
          <span className="font-mono text-[12px] uppercase tracking-wider text-stone block">
            {part.systemCode} · {SYSTEM_LABELS[part.systemCode] ?? 'Assembly'}
          </span>
          <h2 id="inspector-title" className="font-serif text-[28px] leading-[1.08] text-ivory font-normal">
            {story?.title ?? part.name}
          </h2>
          {story?.what && (
            <p className="text-[14px] leading-[21px] text-ivory-muted font-normal">
              {story.what.split('. ')[0].replace(/\.$/, '') + '.'}
            </p>
          )}
        </div>

        {/* Explanation depth toggle: Beginner vs Engineering */}
        {encyclopedia && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 border border-surface-border bg-surface-elevated" role="tablist" aria-label="Explanation depth">
              {(['beginner', 'engineering'] as const).map((m) => (
                <button
                  key={m}
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => chooseMode(m)}
                  className={`py-1.5 text-[12px] transition-colors ${
                    mode === m ? 'bg-surface text-ivory border border-titanium' : 'text-ivory-muted hover:text-ivory'
                  }`}
                >
                  {m === 'beginner' ? 'Beginner' : 'Engineering'}
                </button>
              ))}
            </div>
            <p className="text-[14px] leading-[22px] text-ivory">
              {mode === 'engineering' ? encyclopedia.engineering : partFunction?.ownText ? partFunction.functionText : encyclopedia.beginner}
            </p>
          </div>
        )}

        {story ? (
          <>
            <div className="space-y-1.5 border-t border-surface-border pt-4">
              <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">
                On this car
              </h3>
              <p className="text-[14px] leading-[22px] text-ivory">
                {story.why}
              </p>
            </div>

            {story.detail && (
              <div className="space-y-1.5 border-t border-surface-border pt-4">
                <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">
                  Sourced detail
                </h3>
                <p className="text-[14px] leading-[22px] text-ivory">
                  {story.detail.text}
                  <sup className="font-mono text-titanium ml-0.5 font-bold">1</sup>
                </p>
              </div>
            )}

            <div className="border-t border-surface-border pt-4 space-y-1.5">
              <h4 className="font-sans text-[12px] uppercase tracking-wider text-stone">
                Footnotes & Citations
              </h4>
              {story.detail && (
                <p className="text-[13px] leading-[19px] text-stone">
                  <strong className="text-ivory font-mono mr-1">1.</strong>
                  Porsche Newsroom, world premiere release, 17 Aug 2022. Published: {story.detail.evidence} data. Checked 19 Nov 2026. <SourceLink url={story.detail.source.url} label={safeHostname(story.detail.source.url)} />
                </p>
              )}
              {mass?.source && (
                <p className="text-[13px] leading-[19px] text-stone pt-1">
                  <strong className="text-ivory font-mono mr-1">{story.detail ? '2.' : '1.'}</strong>
                  {massDead ? 'Mass figure: its source page is no longer online, so it cannot be re-checked.' : 'Mass figure: homologation entry.'} <SourceLink url={mass.source} label={safeHostname(mass.source)} />
                </p>
              )}
            </div>
          </>
        ) : !encyclopedia && partFunction ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">
                What it does
                <span className="ml-2 font-mono text-[12px] text-ivory-muted lowercase tracking-normal">in general</span>
              </h3>
              <p className="text-[14px] leading-[22px] text-ivory">
                {partFunction.functionText}
              </p>
            </div>
          </div>
        ) : null}

        {partFunction?.sizedBy && !story && (
          <p className="text-[13px] leading-[19px] text-ivory-muted border-t border-surface-border pt-3">
            Sized from this car&apos;s {partFunction.sizedBy.join(', ').toLowerCase()}.
          </p>
        )}

        {/* Vehicle-specific spec context from this car's own record */}
        <VehicleContextCard vehicle={vehicleData} partName={part.name} systemCode={part.systemCode} />

        {/* Connected components direct jump */}
        {relatedLinks.length > 0 && (
          <div className="space-y-2 border-t border-surface-border pt-4">
            <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">
              Connected parts
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {relatedLinks.map((lnk) => (
                <button
                  key={lnk.id}
                  onClick={() => selectPart(lnk.id)}
                  className="inline-flex items-center gap-1 border border-surface-border bg-surface-elevated px-2.5 py-1 text-[12px] text-ivory hover:border-titanium transition-colors"
                >
                  <span>{lnk.label}</span>
                  <ArrowUpRight size={11} className="text-stone" aria-hidden />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Construction, failure mode & cross-architecture comparison */}
        {depthNote && (
          <div className="space-y-2.5 border-t border-surface-border pt-4">
            <div className="space-y-1">
              <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">Construction &amp; material</h3>
              <p className="text-[13px] leading-[19px] text-ivory-muted">{depthNote.typicalConstruction}</p>
            </div>
            <div className="space-y-1">
              <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">If it fails</h3>
              <p className="text-[13px] leading-[19px] text-ivory-muted">{depthNote.failureMode}</p>
            </div>
            <div className="space-y-1">
              <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">Across architectures</h3>
              <p className="text-[13px] leading-[19px] text-ivory-muted">{depthNote.architectureDiff}</p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {['20', '25', '30', '55'].includes(part.systemCode) && (
                <button
                  onClick={() => useUIStore.getState().setGuidedTour('power', 0)}
                  className="inline-flex items-center gap-1 border border-surface-border px-2.5 py-1 text-[12px] text-ivory hover:border-titanium transition-colors"
                >
                  <Route size={11} aria-hidden /> Watch in power flow
                </button>
              )}
              <Link
                href="/compare"
                className="inline-flex items-center gap-1 border border-surface-border px-2.5 py-1 text-[12px] text-ivory-muted hover:text-ivory hover:border-titanium transition-colors"
              >
                Compare architectures <ArrowUpRight size={11} aria-hidden />
              </Link>
            </div>
          </div>
        )}

        {(part.id === '75-70-C-steering-wheel-switches' || part.id === '80-10-C-steering-wheel') && (
          <SteeringDialsWidget />
        )}

        {(part.systemCode === '10' ||
          part.id.toLowerCase().includes('engine') ||
          part.id.toLowerCase().includes('motor') ||
          part.name.toLowerCase().includes('engine') ||
          part.name.toLowerCase().includes('motor')) && (
          <RevSweepWidget />
        )}

        {/* Quiet two-column record data */}
        <div className="space-y-2 border-t border-surface-border pt-4">
          <h3 className="font-sans text-[12px] uppercase tracking-wider text-stone">
            Record data
          </h3>
          <table className="w-full border-collapse text-[14px]">
            <tbody>
              <tr className="border-b border-surface-border">
                <td className="py-2 text-stone">Part code</td>
                <td className="py-2 text-right font-mono text-ivory">{part.systemCode}.{part.subCode}</td>
              </tr>
              <tr className="border-b border-surface-border">
                <td className="py-2 text-stone">Material</td>
                <td className="py-2 text-right text-ivory">{part.material || '—'}</td>
              </tr>
              <tr className="border-b border-surface-border">
                <td className="py-2 text-stone">Supplier</td>
                <td className="py-2 text-right text-ivory">{part.supplierOEM || '—'}</td>
              </tr>
              <tr>
                <td className="py-2 text-stone">Mass</td>
                <td className="py-2 text-right font-mono text-ivory">
                  {typeof mass?.value === 'number' ? `${mass.value} kg` : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[14px] italic text-stone border-t border-surface-border pt-4">
          {GEOMETRY_NOTE[geometry]}
        </p>

        {/* Isolate & Hide controls */}
        {geometry !== 'none' && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => isolatePart(isIsolated ? null : part.id)}
              aria-pressed={isIsolated}
              className="py-2 border border-surface-border hover:border-ivory text-ivory font-sans text-[13px] transition-colors"
            >
              {isIsolated ? 'Show whole car' : 'Isolate part'}
            </button>
            <button
              onClick={() => toggleHidePart(part.id)}
              aria-pressed={isHidden}
              className="inline-flex items-center justify-center gap-1.5 py-2 border border-surface-border hover:border-ivory text-ivory-muted hover:text-ivory font-sans text-[13px] transition-colors"
            >
              {isHidden ? <Eye size={13} aria-hidden /> : <EyeOff size={13} aria-hidden />}
              <span>{isHidden ? 'Show part' : 'Hide part'}</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
