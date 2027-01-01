'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import type { ReviewStatus } from '@/types/vehicle';
import type { Silhouette } from '@/vehicles/fleet/silhouette';
import { CarPhoto } from './CarPhoto';
import { SpecTable } from './SpecTable';
import { hasMechanics } from '../vehicles/fleet/blenderBodies';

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
  silhouette?: Silhouette;
  evidence: { published: number; derived: number; estimated: number };
}

interface GarageCatalogueProps {
  initialRows: GarageRowItem[];
}

/** The one car whose mechanical parts are modelled in detail. */
const DETAILED = 'porsche-911-gt3-rs-992';

/** Opening rows: the cars with their own engines and mechanical parts. */
const FEATURED = [DETAILED, 'ferrari-f40', 'mclaren-f1', 'porsche-959'];

type SortKey = 'name' | 'power' | 'accel' | 'newest' | 'oldest' | 'length' | 'published';

export function GarageCatalogue({ initialRows }: GarageCatalogueProps) {
  const [search, setSearch] = useState('');
  const [makeFilter, setMakeFilter] = useState('all');
  const [eraFilter, setEraFilter] = useState('all');
  const [layoutFilter, setLayoutFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [comparedIds, setComparedIds] = useState<string[]>([]);

  const makes = useMemo(() => Array.from(new Set(initialRows.map((r) => r.make))).sort(), [initialRows]);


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

  const browsing = !search.trim() && makeFilter === 'all' && eraFilter === 'all' && layoutFilter === 'all' && sortBy === 'name';
  const groups = browsing
    ? [
        { title: '2010 to today', from: 2010, to: 9999 },
        { title: '1990 to 2009', from: 1990, to: 2010 },
        { title: 'Before 1990', from: 0, to: 1990 },
      ].map(({ title, from, to }) => {
        const rows = filteredRows.filter((r) => (r.year ?? 2000) >= from && (r.year ?? 2000) < to && !FEATURED.includes(r.id));
        return { title, note: `${rows.length} cars`, rows };
      }).filter((g) => g.rows.length)
    : [{ title: '', note: '', rows: filteredRows }];

  const card = (r: GarageRowItem, lead = false) => {
    const compared = comparedIds.includes(r.id);
    return (
      <li key={r.id} className="garage-card">
        <Link href={`/car/${r.id}`} className="group block">
          <div className={`overflow-hidden bg-surface ${compared ? 'outline outline-1 outline-titanium' : ''}`}>
            <CarPhoto slug={r.id} label={`${r.make} ${r.model}, our 3D model`} eager={r.id === DETAILED} className="car-photo" />
          </div>
          <span className={`mt-4 block font-serif leading-tight text-ivory group-hover:underline decoration-1 underline-offset-4 ${lead ? 'text-[36px] lg:text-[52px]' : 'text-[25px]'}`}>
            {r.make} <em className="italic">{r.model}</em>
          </span>
          <span className="mt-1.5 block text-[14px] text-ivory-muted">
            {[r.year, r.powertrain, r.powerKW && `${r.powerKW} kW`, r.accel0to100 && `0–100 km/h in ${r.accel0to100} s`].filter(Boolean).join(', ')}
          </span>
        </Link>
        <div className="mt-3 flex items-center gap-5 text-[14px] text-ivory-muted">
          <Link href={`/drive/${r.id}`} className="inline-flex min-h-[40px] items-center border border-[rgba(241,239,232,0.28)] px-5 text-ivory transition-colors hover:border-ivory" aria-label={`Drive the ${r.make} ${r.model}`}>Drive</Link>
          <Link href={`/car/${r.id}/specs`} className="inline-flex items-center min-h-[40px] hover:text-ivory transition-colors" aria-label={`Specifications of the ${r.make} ${r.model}`}>Specifications</Link>
          <label className="ml-auto inline-flex items-center gap-2 min-h-[40px] cursor-pointer hover:text-ivory">
            <input type="checkbox" checked={compared} onChange={() => toggleCompare(r.id)} className="accent-ivory cursor-pointer" aria-label={`Compare ${r.make} ${r.model}`} />
            Compare
          </label>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-8">
      {browsing && (
        <ul className="grid gap-x-5 gap-y-14 pb-10 lg:grid-cols-2">{FEATURED.map((id) => initialRows.find((r) => r.id === id)).map((r) => r && card(r, true))}</ul>
      )}
      {/* Search, Filters & Sort Toolbar */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ivory-muted pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by make, model, engine or year"
              aria-label="Search vehicles"
              className="w-full bg-surface border border-surface-border pl-10 pr-4 min-h-[46px] font-sans text-base sm:text-[15px] text-ivory placeholder:text-ivory-muted outline-none focus:border-ivory transition-colors"
            />
          </div>

          <select
            value={makeFilter}
            onChange={(e) => setMakeFilter(e.target.value)}
            aria-label="Filter by manufacturer"
            className="bg-surface border border-surface-border px-3 min-h-[46px] font-sans text-[14px] text-ivory outline-none focus:border-ivory cursor-pointer"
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
            className="bg-surface border border-surface-border px-3 min-h-[46px] font-sans text-[14px] text-ivory outline-none focus:border-ivory cursor-pointer"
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
            className="bg-surface border border-surface-border px-3 min-h-[46px] font-sans text-[14px] text-ivory outline-none focus:border-ivory cursor-pointer"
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
            className="bg-surface border border-surface-border px-3 min-h-[46px] font-sans text-[14px] text-ivory outline-none focus:border-ivory cursor-pointer"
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

        <div className="flex flex-wrap justify-between items-center gap-3 text-[14px] text-ivory-muted">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Showing <strong className="font-mono text-ivory">{filteredRows.length}</strong> of {initialRows.length} cars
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
            <span>Tick two cars to compare them</span>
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
          <SpecTable
            cars={comparedCars}
            rows={([
              ['Year', (c) => c.year ?? '—'], ['Engine', (c) => c.powertrain], ['Layout', (c) => c.layout],
              ['Peak power', (c) => (c.powerKW ? `${c.powerKW} kW` : '—')], ['0–100 km/h', (c) => (c.accel0to100 ? `${c.accel0to100} s` : '—')],
              ['Length', (c) => (c.lengthMM ? `${c.lengthMM.toLocaleString('en-GB')} mm` : '—')], ['Wheelbase', (c) => (c.wheelbaseMM ? `${c.wheelbaseMM.toLocaleString('en-GB')} mm` : '—')],
              ['Our model', (c) => (c.id === DETAILED ? 'Detailed' : hasMechanics(c.id) ? 'Own body and mechanical parts' : 'Own body, illustrative inside')],
            ] as [string, (c: GarageRowItem) => string | number][]).map(([label, of]) => ({ label, values: comparedCars.map(of) }))}
          />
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
        <div className="space-y-24 lg:space-y-32">
          {groups.map(({ title, note, rows }) => (
            <section key={title || 'all'}>
              {title && <h2 className="mb-7 flex flex-wrap items-baseline gap-x-5 border-t border-surface-border pt-6 font-serif text-[40px] leading-none text-ivory lg:text-[64px]">{title}<span className="font-sans text-[14px] text-ivory-muted">{note}</span></h2>}
              <ul className="grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{rows.map((r) => card(r))}</ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
