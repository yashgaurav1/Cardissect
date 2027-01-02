'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { publicUrl } from '../../utils/publicUrl';

export interface LineCar { id: string; make: string; model: string; year: number; engine: string; length: number }

/** Metres across each side picture, and its height over its width (blender/scripts/render_cars.py). */
const SPAN = 6.4;
const SHAPE = 0.36;

/** Every car from the side, oldest first, standing on one line at one scale. */
export function FleetLine({ cars }: { cars: LineCar[] }) {
  const strip = useRef<HTMLUListElement>(null);
  const [year, setYear] = useState(cars[0].year);
  const decades = Array.from(new Set(cars.map((c) => Math.floor(c.year / 10) * 10)));
  const calm = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth') as ScrollBehavior;
  const go = (left: number) => strip.current?.scrollTo({ left, behavior: calm() });
  const toDecade = (d: number) => {
    const el = strip.current?.querySelector<HTMLElement>(`[data-year^="${String(d).slice(0, 3)}"]`);
    if (el && strip.current) go(el.offsetLeft - parseFloat(getComputedStyle(strip.current).paddingLeft));
  };
  const page = (way: number) => strip.current && go(strip.current.scrollLeft + way * strip.current.clientWidth * 0.8);
  const follow = () => {
    const el = strip.current;
    if (!el) return;
    const edge = el.scrollLeft + el.clientWidth * 0.3;
    const first = Array.from(el.children).find((c) => (c as HTMLElement).offsetLeft + (c as HTMLElement).offsetWidth > edge) as HTMLElement | undefined;
    if (first) setYear(Number(first.dataset.year));
  };
  const button = 'inline-flex h-12 w-12 items-center justify-center border border-[rgba(242,237,228,0.28)] text-ivory transition-colors hover:border-ivory';
  return (
    <div className="[--metre:66px] sm:[--metre:84px] lg:[--metre:112px]">
      <ul ref={strip} onScroll={follow} tabIndex={0} aria-label="All cars from the side, oldest first" className="fleet-line flex overflow-x-auto px-5 pb-10 sm:px-8 lg:px-12">
        {cars.map((c) => (
          <li key={c.id} data-year={c.year} className="group relative shrink-0" style={{ width: `calc(var(--metre) * ${(c.length + 0.75).toFixed(2)})` }}>
            <Link href={`/car/${c.id}`} prefetch={false} className="block">
              <span className="relative block overflow-hidden border-b border-[rgba(242,237,228,0.3)]" style={{ height: `calc(var(--metre) * ${(SPAN * SHAPE * 0.945).toFixed(3)})` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={publicUrl(`/photos/${c.id}-side.webp`)} alt={`${c.make} ${c.model} from the side, our model`} width={1200} height={432} loading="lazy" decoding="async"
                  className="absolute left-1/2 top-0 max-w-none -translate-x-1/2 transition-[filter] duration-500 group-hover:brightness-125" style={{ width: `calc(var(--metre) * ${SPAN})` }}
                />
              </span>
              <span className="mt-4 block text-[14px] tabular-nums text-ivory-muted">{c.year}</span>
              <span className="mt-0.5 block pr-5 font-serif text-[22px] leading-[1.1] text-ivory decoration-1 underline-offset-4 group-hover:underline lg:text-[28px]">{c.make} <em className="italic">{c.model}</em></span>
              <span className="mt-1.5 block text-[14px] tabular-nums text-ivory-muted">{c.engine}, {c.length.toFixed(2)} m</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-5 px-5 pt-4 sm:px-8 lg:px-12">
        <div className="flex flex-wrap gap-x-6">
          {decades.map((d) => (
            <button key={d} type="button" onClick={() => toDecade(d)} className={`min-h-[44px] text-[15px] tabular-nums transition-colors duration-300 ${Math.floor(year / 10) * 10 === d ? 'text-ivory' : 'text-ivory-muted hover:text-ivory'}`}>{d}s</button>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => page(-1)} aria-label="Earlier cars" className={button}><ArrowLeft size={18} aria-hidden /></button>
          <button type="button" onClick={() => page(1)} aria-label="Later cars" className={button}><ArrowRight size={18} aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
