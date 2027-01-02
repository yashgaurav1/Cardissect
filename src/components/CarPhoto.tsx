import React from 'react';
import { publicUrl } from '@/utils/publicUrl';

/** A studio picture of the car's own 3D model (blender/scripts/render_cars.py). Its edges sink into the page's ground, so it needs no frame. */
export function CarPhoto({ slug, label, eager = false, view = 'front', className = '' }: { slug: string; label: string; eager?: boolean; view?: 'front' | 'rear'; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={publicUrl(`/photos/${slug}${view === 'rear' ? '-rear' : ''}.webp`)}
      alt={label}
      width={1400}
      height={788}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`block w-full aspect-video object-cover mix-blend-lighten ${className}`}
    />
  );
}
