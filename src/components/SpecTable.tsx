import React from 'react';
import Link from 'next/link';
import { CarPhoto } from './CarPhoto';

export interface SpecColumn { id: string; make: string; model: string; tag?: string }
export interface SpecRow { label: string; values: React.ReactNode[] }

const stack = 'max-sm:grid max-sm:grid-cols-[repeat(var(--cars),minmax(0,1fr))] max-sm:gap-x-4';

/** Cars side by side on shared rows. Where they differ the figures are bright; where they agree they step back. */
export function SpecTable({ cars, rows }: { cars: SpecColumn[]; rows: SpecRow[] }) {
  return (
    <div className="overflow-x-auto">
      {/* On a phone each label sits above its figures, so two cars fit side by side without scrolling */}
      <table className={`w-full table-fixed border-collapse text-left max-sm:block ${cars.length > 2 ? 'min-w-[560px]' : ''}`} style={{ '--cars': cars.length } as React.CSSProperties}>
        <colgroup className="max-sm:hidden"><col className="w-[104px] sm:w-[180px]" />{cars.map((c) => <col key={c.id} />)}</colgroup>
        <thead className="max-sm:block">
          <tr className={`align-top ${stack}`}>
            <td className="max-sm:hidden" />
            {cars.map((c) => (
              <th key={c.id} scope="col" className="pb-5 font-normal sm:pl-4">
                <Link href={`/car/${c.id}`} className="group block">
                  <span className="block overflow-hidden bg-surface"><CarPhoto slug={c.id} label={`${c.make} ${c.model}, our 3D model`} className="car-photo" /></span>
                  {c.tag && <span className="mt-3 block text-[13px] text-ivory-muted">{c.tag}</span>}
                  <span className="mt-1 block font-serif text-[20px] leading-tight text-ivory decoration-1 underline-offset-4 group-hover:underline sm:text-[28px]">{c.make} <em className="italic">{c.model}</em></span>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {rows.map((r) => {
            const same = r.values.every((v) => v === r.values[0]);
            return (
              <tr key={r.label} className={`border-t border-surface-border align-baseline ${stack}`}>
                <th scope="row" className="text-[14px] font-normal text-ivory-muted max-sm:col-span-full max-sm:pt-3 sm:py-3">{r.label}</th>
                {r.values.map((v, i) => <td key={cars[i].id} className={`text-[15px] tabular-nums max-sm:pb-3 max-sm:pt-0.5 sm:py-3 sm:pl-4 sm:text-[16px] ${same ? 'text-ivory-muted' : 'text-ivory'}`}>{v}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
