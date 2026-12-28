'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import type { ReviewStatus } from '@/types/vehicle';
import type { Silhouette } from '@/vehicles/fleet/silhouette';
import { CarSilhouette } from './CarSilhouette';

export interface GarageRowItem {
  id: string;
  make: string;
  model: string;
  year: number | null;
  layout: string;
  powertrain: string;
  powerKW?: number | null;
  accel0to100?: number | null;
  readinessTier?: string;
  assetTierLabel?: string;
  has3D: boolean;
  standIn: boolean;
  lengthMM: number | null;
  wheelbaseMM: number | null;
  reviewStatus: ReviewStatus;
  silhouette: Silhouette;
  evidence: { published: number; derived: number; estimated: number };
}

interface GarageCatalogueProps {
  initialRows: GarageRowItem[];
}

type SortKey = 'name' | 'power' | 'accel' | 'newest' | 'oldest' | 'length' | 'published';

export function GarageCatalogue({ initialRows }: GarageCatalogueProps) {
  const [search, setSearch] = useState('');
  const [makeFilter, setMakeFilter] = useState('all');
  const [eraFilter, setEraFilter] = useState('all');
  const [layoutFilter, setLayoutFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [spotlightId, setSpotlightId] = useState<string>('porsche-911-gt3-rs-992');

  const spotlight = useMemo(
    () => initialRows.find((r) => r.id === spotlightId) ?? initialRows[0],
    [initialRows, spotlightId]
  );

  const makes = useMemo(() => Array.from(new Set(initialRows.map((r) => r.make))).sort(), [initialRows]);

  const counts = useMemo(() => {
    const ev = initialRows.filter((r) => r.powertrain.toLowerCase().includes('electric') || r.layout.includes('Motor')).length;
    const rear = initialRows.filter((r) => r.layout.startsWith('Rear')).length;
    const mid = initialRows.filter((r) => r.layout.startsWith('Mid')).length;
    return { total: initialRows.length, ev, rear, mid };
  }, [initialRows]);

  const toggleCompare = (id: string) => {
    setComparedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparedCars = useMemo(() => {
    return comparedIds
      .map((id) => initialRows.find((r) => r.id === id))
      .filter((r): r is GarageRowItem => !!r);
  }, [comparedIds, initialRows]);

  const filteredRows = useMemo(() => {
    const filtered = initialRows.filter((r) => {
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const full = `${r.make} ${r.model} ${r.powertrain} ${r.year ?? ''} ${r.layout}`.toLowerCase();
        if (!full.includes(q)) return false;
      }
      if (makeFilter !== 'all' && r.make !== makeFilter) return false;
      if (eraFilter !== 'all') {
        const yr = r.year ?? 2000;
        if (eraFilter === 'modern' && yr < 2010) return false;
        if (eraFilter === 'analog' && (yr < 1990 || yr >= 2010)) return false;
        if (eraFilter === 'classic' && yr >= 1990) return false;
      }
      if (layoutFilter !== 'all') {
        if (layoutFilter === 'rear' && !r.layout.startsWith('Rear')) return false;
        if (layoutFilter === 'mid' && !r.layout.startsWith('Mid')) return false;
        if (layoutFilter === 'front' && !['FR', 'F-AWD', 'F-Mid-RWD', 'F-Mid-AWD'].includes(r.layout)) return false;
        if (layoutFilter === 'ev' && !r.powertrain.toLowerCase().includes('electric') && !r.layout.includes('Motor')) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'power') return (b.powerKW ?? 0) - (a.powerKW ?? 0);
      if (sortBy === 'accel') return (a.accel0to100 ?? 99) - (b.accel0to100 ?? 99);
      if (sortBy === 'newest') return (b.year ?? 0) - (a.year ?? 0);
      if (sortBy === 'oldest') return (a.year ?? 9999) - (b.year ?? 9999);
      if (sortBy === 'length') return (b.lengthMM ?? 0) - (a.lengthMM ?? 0);
      if (sortBy === 'published') return b.evidence.published - a.evidence.published;
      return `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`);
    });
  }, [initialRows, search, makeFilter, eraFilter, layoutFilter, sortBy]);

  return (
    <div className="space-y-8">
      {/* Showroom Featured Spotlight */}
      {spotlight && (
        <div className="border border-surface-border bg-surface p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5">
            <CarSilhouette s={spotlight.silhouette} label={`${spotlight.make} ${spotlight.model}, showroom spotlight`} />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-widest text-stone">
                Showroom Spotlight · {spotlight.assetTierLabel ?? (spotlight.standIn ? 'Tier B · Stand-in GLB' : 'Tier C · Illustrative')}
              </span>
              {spotlight.readinessTier && (
                <span className="border border-titanium bg-surface-elevated px-2 py-0.5 font-mono text-[10px] text-ivory">
                  {spotlight.readinessTier}
                </span>
              )}
            </div>
            <div>
              <div className="font-sans text-xs text-ivory-muted">{spotlight.make}</div>
              <h2 className="font-serif italic text-3xl text-ivory leading-tight">{spotlight.model}</h2>
              <p className="mt-1 font-mono text-xs text-ivory-muted">
                {spotlight.year ?? '—'} · {spotlight.layout} · {spotlight.powertrain}
                {spotlight.powerKW ? ` · ${spotlight.powerKW} kW` : ''}
                {spotlight.accel0to100 ? ` · 0–100 ${spotlight.accel0to100}s` : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <Link href={`/car/${spotlight.id}`} className="px-3.5 py-2 bg-ivory text-background font-semibold hover:bg-white transition-colors">
                Dissect 3D
              </Link>
              <Link href={`/drive/${spotlight.id}?cockpit=1`} className="px-3.5 py-2 border border-titanium bg-surface-elevated text-ivory hover:border-ivory transition-colors">
                Sit Inside
              </Link>
              <Link href={`/drive/${spotlight.id}`} className="px-3.5 py-2 border border-surface-border text-ivory hover:border-titanium transition-colors">
                Drive
              </Link>
              <Link href={`/drive/${spotlight.id}?mode=race`} className="px-3.5 py-2 border border-surface-border text-ivory-muted hover:text-ivory transition-colors">
                AI Race
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Search, Filters & Sort Toolbar */}
      <div className="border border-surface-border bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ivory-muted pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search marque, model, year..."
              aria-label="Search vehicles"
              className="w-full bg-background border border-surface-border pl-10 pr-4 py-2.5 font-sans text-sm text-ivory placeholder:text-ivory-muted outline-none focus:border-ivory transition-colors"
            />
          </div>

          <select
            value={makeFilter}
            onChange={(e) => setMakeFilter(e.target.value)}
            aria-label="Filter by manufacturer"
            className="bg-background border border-surface-border px-3 py-2.5 font-sans text-xs text-ivory outline-none focus:border-ivory cursor-pointer"
          >
            <option value="all">All marques</option>
            {makes.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select
            value={eraFilter}
            onChange={(e) => setEraFilter(e.target.value)}
            aria-label="Filter by era"
            className="bg-background border border-surface-border px-3 py-2.5 font-sans text-xs text-ivory outline-none focus:border-ivory cursor-pointer"
          >
            <option value="all">All eras</option>
            <option value="modern">Modern (2010–present)</option>
            <option value="analog">Analog (1990–2009)</option>
            <option value="classic">Classic (Pre-1990)</option>
          </select>

          <select
            value={layoutFilter}
            onChange={(e) => setLayoutFilter(e.target.value)}
            aria-label="Filter by layout"
            className="bg-background border border-surface-border px-3 py-2.5 font-sans text-xs text-ivory outline-none focus:border-ivory cursor-pointer"
          >
            <option value="all">All layouts</option>
            <option value="rear">Rear-engine (RR)</option>
            <option value="mid">Mid-engine (MR / M4)</option>
            <option value="front">Front-engine (FR / F4)</option>
            <option value="ev">Electric (EV)</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort vehicles"
            className="bg-background border border-surface-border px-3 py-2.5 font-sans text-xs text-ivory outline-none focus:border-ivory cursor-pointer"
          >
            <option value="name">Sort: A–Z</option>
            <option value="power">Sort: Highest power</option>
            <option value="accel">Sort: Fastest 0–100</option>
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="length">Sort: Longest</option>
            <option value="published">Sort: Most published figures</option>
          </select>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 text-xs text-ivory-muted pt-2 border-t border-surface-border">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Showing <strong className="font-mono text-ivory">{filteredRows.length}</strong> of {counts.total} vehicles
            </span>
            <span className="hidden sm:inline font-mono text-[11px] text-stone">
              {counts.mid} mid · {counts.rear} rear · {counts.ev} electric
            </span>
          </div>
          <div className="flex items-center gap-4">
            {(search || makeFilter !== 'all' || eraFilter !== 'all' || layoutFilter !== 'all' || sortBy !== 'name') && (
              <button
                onClick={() => {
                  setSearch('');
                  setMakeFilter('all');
                  setEraFilter('all');
                  setLayoutFilter('all');
                  setSortBy('name');
                }}
                className="text-ivory hover:underline"
              >
                Reset
              </button>
            )}
            <Link href="/multiplayer" className="inline-flex items-center gap-1 text-ivory hover:underline">
              <span>Multiplayer (2–8)</span>
              <ArrowUpRight size={12} aria-hidden />
            </Link>
            <Link href="/compare" className="inline-flex items-center gap-1 text-ivory hover:underline">
              <span>Compare architectures</span>
              <ArrowUpRight size={12} aria-hidden />
            </Link>
          </div>
        </div>
      </div>

      {/* Side-by-side comparison drawer (up to 2 selected cars) */}
      {comparedCars.length === 2 && (
        <div className="border border-titanium bg-surface p-6 mb-8 space-y-4">
          <div className="flex items-center justify-between border-b border-surface-border pb-3">
            <div>
              <h3 className="font-serif text-2xl text-ivory font-normal">
                Side-by-side specification
              </h3>
              <p className="font-sans text-xs text-stone">
                Catalogued figures only — dashes mark unrecorded entries
              </p>
            </div>
            <button
              onClick={() => setComparedIds([])}
              className="text-stone hover:text-ivory p-1.5 transition-colors"
              aria-label="Close comparison"
            >
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            {comparedCars.map((c) => (
              <div key={c.id} className="space-y-3">
                <CarSilhouette s={c.silhouette} label={`${c.make} ${c.model}, side silhouette`} />
                <div className="border-b border-surface-border pb-2">
                  <h4 className="font-serif text-xl text-ivory">
                    {c.make} <span className="italic">{c.model}</span>
                  </h4>
                  <p className="text-xs text-stone font-mono">{c.year ?? '—'} · {c.layout}</p>
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-surface-border">
                    <tr>
                      <td className="py-1.5 text-stone">Powertrain</td>
                      <td className="py-1.5 text-right font-mono text-ivory">{c.powertrain}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-stone">Overall length</td>
                      <td className="py-1.5 text-right font-mono text-ivory">{c.lengthMM ? `${c.lengthMM} mm` : '—'}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-stone">Wheelbase</td>
                      <td className="py-1.5 text-right font-mono text-ivory">{c.wheelbaseMM ? `${c.wheelbaseMM} mm` : '—'}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-stone">Published / derived / est.</td>
                      <td className="py-1.5 text-right font-mono text-ivory">
                        {c.evidence.published} / {c.evidence.derived} / {c.evidence.estimated}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 text-stone">Model basis</td>
                      <td className="py-1.5 text-right text-ivory">
                        {c.standIn ? 'Stand-in + 9 system GLBs' : 'Illustrative procedural'}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <Link
                  href={`/car/${c.id}`}
                  className="inline-flex items-center gap-1 text-xs text-titanium hover:underline pt-1"
                >
                  <span>Open 3D workbench</span>
                  <ArrowRight size={11} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Catalogue Grid */}
      {filteredRows.length === 0 ? (
        <div className="border border-surface-border bg-surface p-12 text-center space-y-2">
          <p className="font-serif text-2xl text-ivory">No vehicles matched</p>
          <p className="font-sans text-sm text-ivory-muted">
            Try adjusting your search query or reset the era and layout filters.
          </p>
        </div>
      ) : (
        <ul className="grid gap-px bg-surface-border border border-surface-border sm:grid-cols-2 lg:grid-cols-3">
          {filteredRows.map((r) => {
            const compared = comparedIds.includes(r.id);
            return (
              <li key={r.id} className={`relative flex flex-col bg-surface transition-colors hover:bg-surface-elevated focus-within:bg-surface-elevated ${compared ? 'outline outline-1 -outline-offset-1 outline-titanium' : ''}`}>
                <Link href={`/car/${r.id}`} className="group flex-1 px-5 pt-6 pb-4 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-ivory">
                  <CarSilhouette s={r.silhouette} label={`${r.make} ${r.model}, side silhouette`} />
                  <div className="mt-5 flex items-center justify-between gap-2">
                    <span className="font-sans text-xs text-ivory-muted">{r.make}</span>
                    <span className="font-mono text-[10px] uppercase text-stone">{r.layout}</span>
                  </div>
                  <span className="block font-serif italic text-2xl leading-tight text-ivory group-hover:underline decoration-1 underline-offset-4">{r.model}</span>
                  <span className="mt-2 block font-mono text-xs text-ivory-muted">
                    {r.year ?? '—'} · {r.powertrain}
                    {r.powerKW ? ` · ${r.powerKW} kW` : ''}
                    {r.accel0to100 ? ` · ${r.accel0to100}s` : ''}
                  </span>
                  <span className="mt-1.5 inline-block border border-surface-border px-1.5 py-0.5 font-mono text-[10px] text-stone">
                    {r.readinessTier}
                  </span>
                </Link>
                <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-t border-surface-border font-sans text-[11px]">
                  <Link href={`/car/${r.id}`} className="px-2 py-1 border border-surface-border text-ivory hover:bg-background transition-colors">
                    Dissect
                  </Link>
                  <Link href={`/drive/${r.id}?cockpit=1`} className="px-2 py-1 border border-surface-border text-ivory-muted hover:text-ivory hover:bg-background transition-colors">
                    Cockpit
                  </Link>
                  <Link href={`/drive/${r.id}`} className="px-2 py-1 border border-surface-border text-ivory-muted hover:text-ivory hover:bg-background transition-colors">
                    Drive
                  </Link>
                  <Link href={`/drive/${r.id}?mode=race`} className="px-2 py-1 border border-surface-border text-ivory-muted hover:text-ivory hover:bg-background transition-colors">
                    Race
                  </Link>
                </div>
                <div className="flex items-center justify-between px-5 py-3 border-t border-surface-border font-sans text-xs text-ivory-muted">
                  <button
                    type="button"
                    onClick={() => setSpotlightId(r.id)}
                    className={`text-[11px] hover:text-ivory ${spotlightId === r.id ? 'text-ivory underline' : 'text-stone'}`}
                  >
                    {spotlightId === r.id ? 'Spotlit' : 'Spotlight'}
                  </button>
                  <span className="text-[11px] text-stone">{r.standIn ? 'Stand-in GLB' : 'Illustrative'}</span>
                  <label className="inline-flex items-center gap-2 cursor-pointer hover:text-ivory">
                    <input type="checkbox" checked={compared} onChange={() => toggleCompare(r.id)} className="accent-ivory cursor-pointer" aria-label={`Compare ${r.make} ${r.model}`} />
                    Compare
                  </label>
                </div>
              </li>
            );
          })}
          {Array.from({ length: (3 - (filteredRows.length % 3)) % 3 }, (_, i) => (
            <li key={`pad-${i}`} aria-hidden="true" className="hidden lg:block bg-surface" />
          ))}
        </ul>
      )}
    </div>
  );
}
