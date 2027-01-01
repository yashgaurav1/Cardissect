import React from 'react';
import { publicUrl } from '@/utils/publicUrl';

/** A picture of the car's own 3D model, taken by scripts/studio-photos.ts. */
export function CarPhoto({ slug, label, eager = false, className = '' }: { slug: string; label: string; eager?: boolean; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={publicUrl(`/photos/${slug}.webp`)}
      alt={label}
      width={1200}
      height={675}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`block w-full aspect-video object-cover ${className}`}
    />
  );
}
