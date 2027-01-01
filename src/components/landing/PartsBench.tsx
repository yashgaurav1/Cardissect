'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { publicUrl } from '../../utils/publicUrl';

/** Part id, name, then its box in shares of the picture: left, top, width, height. */
type Mark = [string, string, number, number, number, number];
const CAR = 'ferrari-f40';

/**
 * The opening picture: every part of our F40 laid out on a bench. Pointing at a part lights it and names it; choosing it
 * opens it in the car. The positions are a separate file, fetched once the page is quiet.
 */
export function PartsBench({ count, children }: { count: number; children: React.ReactNode }) {
  const router = useRouter();
  const plate = useRef<HTMLDivElement>(null);
  const marks = useRef<{ wide: Mark[]; tall: Mark[] } | null>(null);
  const [hit, setHit] = useState<Mark | null>(null);
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => { import('../../data/benchParts.json').then((m) => { marks.current = m.default as unknown as { wide: Mark[]; tall: Mark[] }; }); }, 700);
    return () => window.clearTimeout(t);
  }, []);

  const under = (e: React.PointerEvent | React.MouseEvent) => {
    const box = plate.current?.getBoundingClientRect();
    if (!box || !marks.current) return null;
    const [x, y] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    const slack = 3 / box.width; // small parts are hard to point at
    const all = window.matchMedia('(orientation: portrait)').matches ? marks.current.tall : marks.current.wide;
    return all
      .filter(([, , l, t, w, h]) => x > l - slack && x < l + w + slack && y > t - slack && y < t + h + slack)
      .sort((a, b) => a[4] * a[5] - b[4] * b[5])[0] ?? null;
  };
  const point = (e: React.PointerEvent | React.MouseEvent) => {
    const m = under(e);
    if (m) setHit(m);
    setLit(!!m);
    return m;
  };

  return (
    <section className="relative h-[calc(100svh-56px)] min-h-[600px] overflow-hidden bg-background landscape:min-h-[520px]">
      <div
        ref={plate}
        className={`bench-plate absolute ${lit ? 'cursor-pointer' : ''}`}
        onPointerMove={(e) => e.pointerType === 'mouse' && point(e)}
        onPointerLeave={() => setLit(false)}
        onClick={(e) => {
          // On a phone the first tap names the part and the second opens it
          const before = lit ? hit?.[0] : null;
          const m = point(e);
          const mouse = window.matchMedia('(hover: hover)').matches;
          if (m && (mouse || before === m[0])) router.push(`/car/${CAR}?level=3&part=${m[0]}`);
        }}
      >
        <picture>
          <source media="(orientation: portrait)" type="image/webp" sizes="100vw" srcSet={`${publicUrl(`/plates/${CAR}-tall-860.webp`)} 860w, ${publicUrl(`/plates/${CAR}-tall-1290.webp`)} 1290w`} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={publicUrl(`/plates/${CAR}-wide-1600.webp`)}
            srcSet={`${publicUrl(`/plates/${CAR}-wide-1600.webp`)} 1600w, ${publicUrl(`/plates/${CAR}-wide-2880.webp`)} 2880w`}
            sizes="100vw" alt={`Our model of the Ferrari F40 with ${count} of its parts laid out on a dark bench`}
            fetchPriority="high" decoding="async" className="bench-photo absolute inset-0 h-full w-full"
          />
        </picture>
        <p className={`pointer-events-none absolute left-[75%] top-[66%] hidden w-[17%] text-[14px] leading-[1.55] text-[#c9c3b7] transition-opacity duration-500 lg:landscape:block ${lit ? 'opacity-0' : ''}`}>
          The Ferrari F40 in {count} parts, all drawn by us. Point at one to learn its name.
        </p>
        {hit && (
          <div aria-hidden className={`bench-light absolute ${lit ? 'opacity-100' : 'opacity-0'}`} style={{ left: `${hit[2] * 100}%`, top: `${hit[3] * 100}%`, width: `${hit[4] * 100}%`, height: `${hit[5] * 100}%` }}>
            <span className={`absolute top-full mt-3 w-max max-w-[min(380px,60vw)] font-serif text-[24px] leading-[1.05] text-ivory lg:text-[30px] ${hit[2] + hit[4] / 2 > 0.6 ? 'right-0 text-right' : 'left-0'} ${hit[3] + hit[5] > 0.86 ? '!top-auto bottom-full mb-3' : ''}`}>{hit[1]}</span>
          </div>
        )}
      </div>
      <div className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${lit ? 'opacity-25' : ''}`}>{children}</div>
    </section>
  );
}
