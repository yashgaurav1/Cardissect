'use client';

import React, { useEffect, useRef, useState } from 'react';
import { publicUrl } from '../../utils/publicUrl';

export interface Scene { from: number; to: number; title: string; copy: string }

const FRAMES = 143;
const NEAR = 9; // decoded pictures kept on each side of the one on screen
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const folder = (small: boolean) => `/film/${small ? 's' : 'l'}`;
const file = (small: boolean, i: number) => publicUrl(`${folder(small)}/${String(i).padStart(3, '0')}.webp`);
/** Every eighth picture first, then the ones between, so the whole film can be scrubbed roughly from early on. */
const ORDER = [8, 4, 2, 1].flatMap((step) => Array.from({ length: Math.ceil(FRAMES / step) }, (_, i) => i * step)).filter((f, i, all) => all.indexOf(f) === i);

/**
 * The opening: one car, whole, that comes apart as the page scrolls. The pictures are ray traced ahead of time
 * (blender/scripts/render_film.py); the scroll only chooses which one shows. The opening words are `children`.
 */
export function Film({ scenes, alt, children }: { scenes: Scene[]; alt: string; children: React.ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(-1);

  useEffect(() => {
    const el = root.current;
    const ctx = canvas.current?.getContext('2d');
    if (!el || !ctx || !canvas.current) return;
    const cv = canvas.current;
    const small = window.innerWidth < 900;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = new AbortController();
    const blobs: (Blob | undefined)[] = [];
    const ready = new Map<number, ImageBitmap>();
    const busy = new Set<number>();
    let shown = 0;
    let raf = 0;
    let drawn = '';

    const progress = () => {
      const r = el.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - window.innerHeight));
    };
    const nearest = (f: number) => {
      let best = -1;
      ready.forEach((_, i) => { if (best < 0 || Math.abs(i - f) < Math.abs(best - f)) best = i; });
      return best;
    };
    const decode = (f: number) => {
      for (let d = 0; d <= NEAR; d++) for (const i of d ? [f + d, f - d] : [f]) {
        const blob = blobs[i];
        if (!blob || ready.has(i) || busy.has(i)) continue;
        busy.add(i);
        createImageBitmap(blob).then((b) => {
          busy.delete(i);
          if (stop.signal.aborted) return b.close();
          ready.set(i, b);
          wake();
        }).catch(() => busy.delete(i));
      }
      ready.forEach((b, i) => { if (Math.abs(i - f) > NEAR + 3) { b.close(); ready.delete(i); } });
    };
    const paint = (i: number) => {
      const b = ready.get(i);
      if (!b) return;
      const [w, h] = [cv.width, cv.height];
      // Wide windows are filled; on a tall phone the whole car stays in view
      const k = w > h ? Math.max(w / b.width, h / b.height) : (w * 1.24) / b.width;
      ctx.drawImage(b, (w - b.width * k) / 2, w > h ? (h - b.height * k) / 2 : h * 0.6 - (b.height * k) / 2, b.width * k, b.height * k);
    };
    const draw = () => {
      raf = 0;
      const p = progress();
      const goal = p * (FRAMES - 1);
      shown = still ? goal : shown + (goal - shown) * 0.16;
      if (Math.abs(goal - shown) < 0.02) shown = goal;
      const f = Math.round(shown);
      decode(f);
      // One sharp picture at a time: blending two shows every edge twice
      const a = nearest(shown);
      const mark = `${a}:${cv.width}:${cv.height}`;
      if (a >= 0 && mark !== drawn) {
        ctx.fillStyle = '#0E0D0B';
        ctx.fillRect(0, 0, cv.width, cv.height);
        paint(a);
        drawn = mark;
        cv.style.opacity = '1';
      }
      if (line.current) line.current.style.transform = `scaleX(${p})`;
      setAt(p < 0.07 ? -1 : scenes.findIndex((s) => p >= s.from && p < s.to));
      if (shown !== goal) wake();
    };
    const wake = () => { raf ||= requestAnimationFrame(draw); };
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(cv.clientWidth * dpr);
      cv.height = Math.round(cv.clientHeight * dpr);
      wake();
    };
    // Four at a time, once the page has its first picture up
    const queue = [...ORDER];
    const fetchNext = async (): Promise<void> => {
      const i = queue.shift();
      if (i === undefined) return;
      try {
        const res = await fetch(file(small, i), { signal: stop.signal });
        if (res.ok) { blobs[i] = await res.blob(); wake(); }
      } catch { /* leaving the page, or offline: the nearest picture stays up */ }
      if (!stop.signal.aborted) return fetchNext();
    };
    const start = window.setTimeout(() => { for (let n = 0; n < 4; n++) void fetchNext(); }, 250);

    size();
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', size);
    return () => {
      stop.abort();
      window.clearTimeout(start);
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', size);
      ready.forEach((b) => b.close());
    };
  }, [scenes]);

  const seen = (on: boolean) => `transition-opacity duration-500 ${on ? 'opacity-100' : 'pointer-events-none invisible opacity-0 [transition:opacity_260ms,visibility_0s_260ms]'}`;
  return (
    <section ref={root} className="relative h-[520svh] bg-background">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <picture>
          <source media="(max-width: 899px)" srcSet={file(true, 0)} type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={file(false, 0)} alt={alt} width={1600} height={900} fetchPriority="high" decoding="async"
            className="absolute left-1/2 top-[60%] w-[124%] max-w-none -translate-x-1/2 -translate-y-1/2 landscape:top-1/2 landscape:h-full landscape:w-full landscape:object-cover"
          />
        </picture>
        <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full opacity-0" />
        <div className={`absolute inset-x-0 top-[72px] portrait:top-[15svh] ${seen(at === -1)}`}>{children}</div>
        {/* Shade under the words, so they stay clear of the metal behind them */}
        <div aria-hidden className={`absolute inset-0 bg-[radial-gradient(70%_62%_at_0%_100%,rgba(14,13,11,0.96)_22%,rgba(14,13,11,0.72)_48%,transparent_78%)] transition-opacity duration-700 portrait:hidden ${at === -1 ? 'opacity-0' : ''}`} />
        {scenes.map((s, i) => (
          <div key={s.title} className={`absolute inset-x-5 sm:inset-x-8 lg:inset-x-12 portrait:top-[15svh] landscape:bottom-[10svh] ${seen(at === i)}`}>
            <h2 className="font-serif text-[44px] leading-[0.95] tracking-[-0.015em] text-ivory lg:text-[76px]">{s.title}</h2>
            <p className="mt-3 max-w-[360px] text-[16px] leading-[1.55] text-ivory/80 lg:mt-4 lg:text-[17px]">{s.copy}</p>
          </div>
        ))}
        <div aria-hidden className={`absolute inset-x-5 bottom-[5svh] h-px bg-[rgba(242,237,228,0.16)] transition-opacity duration-500 sm:inset-x-8 lg:inset-x-12 ${at === -1 ? 'opacity-0' : ''}`}>
          <div ref={line} className="h-px origin-left scale-x-0 bg-ivory" />
        </div>
      </div>
    </section>
  );
}
