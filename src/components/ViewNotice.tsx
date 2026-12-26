import React from 'react';
import Link from 'next/link';

interface ViewNoticeProps {
  slug: string;
  carName: string;
  /** Present for fleet cars: what the illustrative layout was built from. */
  illustrative?: { summary: string; defaultsUsed: string[] } | null;
  hidden?: boolean;
  /** The short form, when the full note would cover the view. */
  brief?: boolean;
}

/** Says what the 3D view is and links to the car's sourced specifications. */
export function ViewNotice({ slug, carName, illustrative, hidden = false, brief = false }: ViewNoticeProps) {
  const specs = (
    <Link href={`/car/${slug}/specs`} className="text-ivory underline underline-offset-2">
      <span className="sm:hidden">Sources</span>
      <span className="hidden sm:inline">Specifications and sources</span>
    </Link>
  );
  return (
    <div className={`absolute bottom-3 left-3 z-20 max-w-[calc(100%-1.5rem)] border border-surface-border bg-surface px-3 py-2 text-[13px] leading-snug text-ivory-muted pointer-events-auto sm:left-4 sm:max-w-xl ${hidden ? 'hidden' : ''}`}>
      {illustrative ? (
        <p>
          Illustrative, not a model of the real car.{' '}
          <span className={brief ? 'hidden' : 'hidden sm:inline'}>
            Drawn from the {carName}&apos;s dimensions and layout ({illustrative.summary}).
            {illustrative.defaultsUsed.length > 0 && <> Typical values stand in for {illustrative.defaultsUsed.join(', ').toLowerCase()}.</>}{' '}
          </span>
          {specs}
        </p>
      ) : (
        <p>{specs}</p>
      )}
    </div>
  );
}
