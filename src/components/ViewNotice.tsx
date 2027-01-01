import React from 'react';
import Link from 'next/link';
import { useUIStore } from '../stores/uiStore';

interface ViewNoticeProps {
  slug: string;
  carName: string;
  /** Present for fleet cars: what the illustrative layout was built from. */
  illustrative?: { summary: string; defaultsUsed: string[] } | null;
  /** The bodywork was modelled in Blender for this car; the mechanical parts are still the illustrative layout. */
  ownBody?: boolean;
  /** The mechanical parts were modelled for this car too. */
  ownMechanics?: boolean;
  hidden?: boolean;
  /** The short form, when the full note would cover the view. */
  brief?: boolean;
}

/** Says what the 3D view is and links to the car's sourced specifications. */
export function ViewNotice({ slug, carName, illustrative, ownBody = false, ownMechanics = false, hidden = false, brief = false }: ViewNoticeProps) {
  const backdrop = useUIStore((s) => s.studioBackdrop);
  const specs = (
    <Link href={`/car/${slug}/specs`} className="text-ivory underline underline-offset-2">
      <span className="sm:hidden">Sources</span>
      <span className="hidden sm:inline">Specifications and sources</span>
    </Link>
  );
  const first = !illustrative
    ? 'Our own model, built to published dimensions. Not manufacturer CAD.'
    : ownMechanics ? 'Our own model of this car, drawn by eye. The cabin is illustrative.' : ownBody ? 'Our own body, drawn by eye. What is inside is illustrative.' : 'Illustrative, not a model of the real car.';
  return (
    <div data-studio={backdrop} className={`pointer-events-auto absolute bottom-2 left-4 z-20 max-w-[calc(100%-2rem)] text-[13px] leading-snug text-ivory-muted sm:bottom-3 sm:left-7 sm:max-w-xl ${hidden ? 'hidden' : ''}`}>
      {illustrative && !brief && (
        <details className="group">
          <summary className="inline cursor-pointer list-none">{first} <span className="underline underline-offset-2">How it was drawn</span></summary>
          <p className="mt-1.5 border border-surface-border bg-surface p-3 text-ivory-muted">
            Not manufacturer CAD. {ownBody ? 'The layout is drawn' : 'Drawn'} from the {carName}&apos;s dimensions and layout ({illustrative.summary}).
            {illustrative.defaultsUsed.length > 0 && <> Typical values stand in for {illustrative.defaultsUsed.join(', ').toLowerCase()}.</>}{' '}{specs}
          </p>
        </details>
      )}
      {(!illustrative || brief) && <p>{first} {specs}</p>}
    </div>
  );
}
