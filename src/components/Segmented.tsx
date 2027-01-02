'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';

export interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onPick: (v: T) => void;
  /** Ink on paper for the white pages, ivory on glass everywhere else. */
  tone?: 'glass' | 'paper';
  /** Stretch over the whole width, each choice taking an equal share. */
  fill?: boolean;
  className?: string;
}

const TONE = {
  glass: { track: 'border-[rgba(241,239,232,0.18)] bg-[rgba(14,13,11,0.55)]', thumb: 'bg-ivory', on: 'text-background', off: 'text-[rgba(241,239,232,0.78)] hover:text-ivory', ring: 'focus-visible:outline-ivory' },
  paper: { track: 'border-black/[0.07] bg-black/[0.045]', thumb: 'bg-white shadow-[0_1px_2px_rgba(20,18,14,0.10),0_2px_8px_rgba(20,18,14,0.08)]', on: 'text-[#14120f]', off: 'text-[#5d584e] hover:text-[#14120f]', ring: 'focus-visible:outline-[#14120f]' },
} as const;

/** The one switch used across the site: a track, and a weight that slides to the choice. Arrow keys move it, as in any radio group. */
export function Segmented<T extends string | number>({ label, value, options, onPick, tone = 'glass', fill = false, className = '' }: SegmentedProps<T>) {
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; y: number; w: number; h: number; still: boolean } | null>(null);
  const at = options.findIndex(([v]) => v === value);
  const look = TONE[tone];

  useLayoutEffect(() => {
    const box = track.current;
    if (!box) return;
    let first = true;
    const place = () => {
      const b = box.querySelector<HTMLElement>('[aria-checked="true"]');
      if (b) setThumb((was) => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight, still: first && was === null || !first }));
      first = false;
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    return () => watch.disconnect();
  }, [at, options.length]);

  const step = (e: React.KeyboardEvent) => {
    const by = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    const next = (at + by + options.length) % options.length;
    onPick(options[next][0]);
    track.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };

  return (
    <div
      ref={track} role="radiogroup" aria-label={label} onKeyDown={step}
      className={`relative inline-flex max-w-full flex-wrap rounded-[22px] border p-[3px] ${fill ? 'w-full' : ''} ${look.track} ${className}`}
    >
      {thumb && (
        <span
          aria-hidden
          className={`absolute left-0 top-0 rounded-[19px] ${look.thumb} ${thumb.still ? '' : 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.3,0.7,0.1,1)] motion-reduce:transition-none'}`}
          style={{ width: thumb.w, height: thumb.h, transform: `translate(${thumb.x}px, ${thumb.y}px)` }}
        />
      )}
      {options.map(([v, name], i) => (
        <button
          key={String(v)} type="button" role="radio" aria-checked={i === at} tabIndex={i === at || (at < 0 && i === 0) ? 0 : -1} onClick={() => onPick(v)}
          className={`relative z-[1] min-h-9 whitespace-nowrap rounded-[19px] px-3.5 font-sans text-[13px] font-medium transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 [@media(pointer:coarse)]:min-h-10 ${fill ? 'flex-1' : ''} ${i === at ? look.on : look.off} ${look.ring}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
