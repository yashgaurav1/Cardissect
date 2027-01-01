import React from 'react';
import { VehicleRecord } from '../types/vehicle';
import type { Silhouette } from '@/vehicles/fleet/silhouette';

interface DimensionalDrawingProps {
  vehicle: VehicleRecord;
  /** Side outline on the shared silhouette canvas (centimetres, 620 wide, ground at 198). */
  silhouette?: Silhouette;
  footnotes?: { length?: number; height?: number; wheelbase?: number; overhangFront?: number; overhangRear?: number };
}

const W = 1080;
const GROUND = 292;
const CAR_PX = 800;

function mm(val: number): string {
  return `${val.toLocaleString('en-US').replace(/,/g, ' ')} mm`;
}

function tyreRadius(size?: string | null): { r: number; rim: number } | null {
  const m = size?.match(/(\d{3})\/(\d{2})\s*[A-Z]*\s*R?\s*(\d{2})/i);
  if (!m) return null;
  const rim = (Number(m[3]) * 25.4) / 2;
  return { r: rim + (Number(m[1]) * Number(m[2])) / 100, rim };
}

/** One dimension: a line with end ticks and its label. */
function Dim({ x1, x2, y, label, note }: { x1: number; x2: number; y: number; label: string; note?: number }) {
  return (
    <g>
      <path d={`M${x1} ${y}H${x2}M${x1} ${y - 6}V${y + 6}M${x2} ${y - 6}V${y + 6}`} className="stroke-ivory-muted fill-none" strokeWidth="1" />
      <text x={(x1 + x2) / 2} y={y + 20} textAnchor="middle" className="hidden sm:block fill-ivory font-mono text-[13px]">
        {label}
        {note ? <tspan className="fill-ivory-muted text-[11px]">{` [${note}]`}</tspan> : null}
      </text>
    </g>
  );
}

export function DimensionalDrawing({ vehicle, silhouette, footnotes = {} }: DimensionalDrawingProps) {
  const d = vehicle.dimensions;
  const length = d?.lengthMM?.value ?? null;
  const wheelbase = d?.wheelbaseMM?.value ?? null;
  const height = d?.heightMM?.value ?? null;
  const front = d?.overhangFrontMM?.value ?? null;
  const rear = d?.overhangRearMM?.value ?? null;

  if (!length || !wheelbase) {
    return (
      <div className="border border-surface-border bg-surface p-6 font-sans text-sm text-ivory-muted">
        <p className="text-ivory font-medium mb-1">No side drawing for this car</p>
        <p>Its record has no published length or wheelbase. The figures it does have are listed below.</p>
      </div>
    );
  }

  const k = CAR_PX / length; // px per mm
  const x0 = (W - CAR_PX) / 2 - 20;
  const x1 = x0 + CAR_PX;
  const frontX = x0 + (front ?? (rear != null ? length - wheelbase - rear : (length - wheelbase) * 0.45)) * k;
  const rearX = frontX + wheelbase * k;
  const roofY = height ? GROUND - height * k : null;
  const ft = tyreRadius(vehicle.chassis?.tyresFront);
  const rt = tyreRadius(vehicle.chassis?.tyresRear);
  const cm = k * 10; // the silhouette canvas is in centimetres
  const top = Math.max(0, Math.round((roofY ?? 90) - 34));
  const place = `translate(${x0 - ((620 - length / 10) / 2) * cm} ${GROUND - 198 * cm}) scale(${cm})`;

  return (
    <figure className="border border-surface-border bg-surface p-5 sm:p-8">
      <svg viewBox={`0 ${top} ${W} ${440 - top}`} className="w-full h-auto select-none" role="img" aria-label={`Side drawing of the ${vehicle.make} ${vehicle.model} with its dimensions`}>
          {silhouette && (
            <g transform={place}>
              {silhouette.wing && <path d={silhouette.wing} className="stroke-ivory-muted fill-none" strokeWidth="3" />}
              <path d={silhouette.body} fill={silhouette.paint} className="stroke-ivory-muted" strokeWidth="0.8" />
              {silhouette.glass && <path d={silhouette.glass} className="fill-background" />}
              {silhouette.door && <path d={silhouette.door} className="fill-none" stroke="rgba(14,13,11,0.55)" strokeWidth="0.9" />}
            </g>
          )}
          <line x1={x0 - 40} x2={x1 + 70} y1={GROUND} y2={GROUND} className="stroke-ivory-muted" strokeWidth="1" />
          {([[frontX, ft], [rearX, rt]] as const).map(([x, t]) => {
            const r = (t?.r ?? 330) * k;
            return (
              <g key={x}>
                <circle cx={x} cy={GROUND - r} r={r} className="fill-background stroke-ivory-muted" strokeWidth="1.2" />
                <circle cx={x} cy={GROUND - r} r={(t?.rim ?? 230) * k} className="fill-surface-elevated stroke-ivory-muted" strokeWidth="1" />
                <path d={`M${x} ${GROUND - r - 7}V${GROUND + 40}M${x - 7} ${GROUND - r}H${x + 7}`} className="stroke-ivory-muted" strokeWidth="1" />
              </g>
            );
          })}
          <path d={`M${x0} ${GROUND - 130}V${GROUND + 102}M${x1} ${GROUND - 130}V${GROUND + 102}`} className="stroke-ivory-dim" strokeWidth="1" strokeDasharray="3 4" />

          {front != null && <Dim x1={x0} x2={frontX} y={GROUND + 34} label={`Front overhang: ${mm(front)}`} note={footnotes.overhangFront} />}
          <Dim x1={frontX} x2={rearX} y={GROUND + 34} label={`Wheelbase: ${mm(wheelbase)}`} note={footnotes.wheelbase} />
          {rear != null && <Dim x1={rearX} x2={x1} y={GROUND + 34} label={`Rear overhang: ${mm(rear)}`} note={footnotes.overhangRear} />}
          <Dim x1={x0} x2={x1} y={GROUND + 96} label={`Length: ${mm(length)}`} note={footnotes.length} />

          {roofY != null && height != null && (
            <g>
              <path d={`M${(x0 + x1) / 2} ${roofY}H${x1 + 50}`} className="stroke-ivory-dim" strokeDasharray="3 4" />
              <path d={`M${x1 + 44} ${roofY}V${GROUND}M${x1 + 38} ${roofY}h12`} className="stroke-ivory-muted fill-none" />
              <text transform={`translate(${x1 + 66} ${(roofY + GROUND) / 2}) rotate(90)`} textAnchor="middle" className="hidden sm:block fill-ivory font-mono text-[13px]">
                {`Height: ${mm(height)}`}
                {footnotes.height ? <tspan className="fill-ivory-muted text-[11px]">{` [${footnotes.height}]`}</tspan> : null}
              </text>
            </g>
          )}
      </svg>
      <figcaption className="mt-4 flex flex-col gap-1 border-t border-surface-border pt-4 font-sans text-sm text-ivory-muted sm:flex-row sm:justify-between">
        <span>
          Tyres: {vehicle.chassis?.tyresFront ?? '—'} front, {vehicle.chassis?.tyresRear ?? '—'} rear
        </span>
        <span>Measurements are to scale. The outline is traced from our 3D model.</span>
      </figcaption>
    </figure>
  );
}
