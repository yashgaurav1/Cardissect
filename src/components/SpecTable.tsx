import React from 'react';
import Link from 'next/link';
import { CarPhoto } from './CarPhoto';

export interface SpecColumn { id: string; make: string; model: string; tag?: string }
export interface SpecRow { label: string; values: React.ReactNode[] }

/** Cars side by side on shared rows. Where they differ the figures are bright; where they agree they step back. */
export function SpecTable({ cars, rows }: { cars: SpecColumn[]; rows: SpecRow[] }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
      <table className="w-full table-fixed border-collapse text-left" style={{ minWidth: 130 + cars.length * 150 }}>
        <colgroup><col className="w-[104px] sm:w-[180px]" />{cars.map((c) => <col key={c.id} />)}</colgroup>
        <thead>
          <tr className="align-top">
            <td />
            {cars.map((c) => (
              <th key={c.id} scope="col" className="pb-5 pl-4 font-normal">
                <Link href={`/car/${c.id}`} className="group block">
                  <span className="block overflow-hidden bg-surface"><CarPhoto slug={c.id} label={`${c.make} ${c.model}, our 3D model`} className="car-photo" /></span>
                  {c.tag && <span className="mt-3 block text-[13px] text-ivory-muted">{c.tag}</span>}
                  <span className="mt-1 block font-serif text-[20px] leading-tight text-ivory decoration-1 underline-offset-4 group-hover:underline sm:text-[28px]">{c.make} <em className="italic">{c.model}</em></span>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const same = r.values.every((v) => v === r.values[0]);
            return (
              <tr key={r.label} className="border-t border-surface-border align-baseline">
                <th scope="row" className="py-3 text-[14px] font-normal text-ivory-muted">{r.label}</th>
                {r.values.map((v, i) => <td key={cars[i].id} className={`py-3 pl-4 text-[14px] tabular-nums sm:text-[16px] ${same ? 'text-ivory-muted' : 'text-ivory'}`}>{v}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
