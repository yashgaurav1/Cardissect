import React from 'react';
import { VehicleRecord } from '../types/vehicle';
import { publicUrl } from '../utils/publicUrl';

interface DimensionalDrawingProps {
  vehicle: VehicleRecord;
  footnotes?: { length?: number; height?: number; wheelbase?: number; overhangFront?: number; overhangRear?: number };
}

const W = 1200;
const GROUND = 330;
const CAR = 980;
/** The side pictures (blender/scripts/render_cars.py): millimetres across, height over width, and where the ground and the car's middle lie. */
const PHOTO = { span: 6400, shape: 0.36, ground: 0.949, middle: 0.4985 };

const mm = (v: number) => `${v.toLocaleString('en-GB')} mm`;

/** One dimension: a line with end ticks and its label. */
function Dim({ x1, x2, y, label, note }: { x1: number; x2: number; y: number; label: string; note?: number }) {
  return (
    <g>
      <path d={`M${x1} ${y}H${x2}M${x1} ${y - 6}V${y + 6}M${x2} ${y - 6}V${y + 6}`} className="fill-none stroke-ivory-muted" strokeWidth="1" />
      <text x={(x1 + x2) / 2} y={y + 24} textAnchor="middle" className="hidden fill-ivory font-sans text-[14px] tabular-nums sm:block">
        {label}{note ? <tspan className="fill-ivory-muted text-[11px]" dy="-4">{` ${note}`}</tspan> : null}
      </text>
    </g>
  );
}

/** The car from the side with its recorded measurements drawn against it, both at one scale. */
export function DimensionalDrawing({ vehicle, footnotes = {} }: DimensionalDrawingProps) {
  const d = vehicle.dimensions;
  const [length, wheelbase, height, front, rear] = [d?.lengthMM, d?.wheelbaseMM, d?.heightMM, d?.overhangFrontMM, d?.overhangRearMM].map((n) => n?.value ?? null);

  if (!length || !wheelbase) {
    return <p className="border-t border-surface-border pt-6 text-[15px] text-ivory-muted">There is no side drawing for this car, because its record lacks a length or a wheelbase.</p>;
  }

  const k = CAR / length; // picture units to a millimetre
  const tail = (W - CAR) / 2 - 20;
  const nose = tail + CAR;
  const frontX = nose - (front ?? (rear != null ? length - wheelbase - rear : (length - wheelbase) * 0.45)) * k;
  const rearX = frontX - wheelbase * k;
  const roof = height ? GROUND - height * k : null;
  const wide = PHOTO.span * k;
  const top = Math.min(roof ?? 40, 40) - 24;

  return (
    <figure>
      <svg viewBox={`0 ${top} ${W} ${GROUND + 136 - top}`} className="h-auto w-full" role="img" aria-label={`${vehicle.make} ${vehicle.model} from the side, ${mm(length)} long with a ${mm(wheelbase)} wheelbase`}>
        <image href={publicUrl(`/photos/${vehicle.id}-side.webp`)} x={(tail + nose) / 2 - wide * PHOTO.middle} y={GROUND - wide * PHOTO.shape * PHOTO.ground} width={wide} height={wide * PHOTO.shape} />
        <path d={`M0 ${GROUND}H${W}`} className="stroke-ivory-dim" strokeWidth="1" />
        <path d={`M${tail} ${GROUND + 8}V${GROUND + 98}M${nose} ${GROUND + 8}V${GROUND + 98}M${frontX} ${GROUND + 8}V${GROUND + 42}M${rearX} ${GROUND + 8}V${GROUND + 42}`} className="stroke-ivory-dim" strokeWidth="1" />
        {rear != null && <Dim x1={tail} x2={rearX} y={GROUND + 34} label={`Rear overhang: ${mm(rear)}`} note={footnotes.overhangRear} />}
        <Dim x1={rearX} x2={frontX} y={GROUND + 34} label={`Wheelbase: ${mm(wheelbase)}`} note={footnotes.wheelbase} />
        {front != null && <Dim x1={frontX} x2={nose} y={GROUND + 34} label={`Front overhang: ${mm(front)}`} note={footnotes.overhangFront} />}
        <Dim x1={tail} x2={nose} y={GROUND + 92} label={`Length: ${mm(length)}`} note={footnotes.length} />
        {roof != null && height != null && (
          <g>
            <path d={`M${nose + 30} ${roof}V${GROUND}M${nose + 24} ${roof}h12`} className="fill-none stroke-ivory-muted" strokeWidth="1" />
            <text transform={`translate(${nose + 50} ${(roof + GROUND) / 2}) rotate(90)`} textAnchor="middle" className="hidden fill-ivory font-sans text-[14px] tabular-nums sm:block">
              {`Height: ${mm(height)}`}{footnotes.height ? <tspan className="fill-ivory-muted text-[11px]" dy="-4">{` ${footnotes.height}`}</tspan> : null}
            </text>
          </g>
        )}
      </svg>
      <figcaption className="mt-5 flex flex-col gap-1 text-[14px] text-ivory-muted sm:flex-row sm:justify-between sm:gap-10">
        <span>Tyres: {vehicle.chassis?.tyresFront ?? '—'} front, {vehicle.chassis?.tyresRear ?? '—'} rear</span>
        <span>Our own model, with the recorded measurements at the same scale.</span>
      </figcaption>
    </figure>
  );
}
