import React from 'react';
import { publicUrl } from '../utils/publicUrl';

/**
 * Car Dissect signature from the brand kit (Edition 02): monogram plus "Car" in Instrument Serif
 * Regular and "Dissect" in Italic. The wordmark is never compressed or re-spaced; it is shown at
 * 160 px or wider. Below that (phones) the monogram stands alone at 32 px, with the name for
 * assistive technology.
 */
export function BrandMark({ wordmarkFrom = 'sm' }: { wordmarkFrom?: 'sm' | 'never' }) {
  return (
    <span className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={publicUrl('/brand/monogram-ivory.svg')} alt="" width={32} height={32} className="w-8 h-8 shrink-0" />
      <span
        className={`font-serif text-[30px] leading-none text-ivory whitespace-nowrap ${wordmarkFrom === 'sm' ? 'hidden sm:inline' : 'sr-only'}`}
      >
        Car <em className="italic">Dissect</em>
      </span>
      {wordmarkFrom === 'sm' && <span className="sr-only sm:hidden">Car Dissect</span>}
    </span>
  );
}
