'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CarPhoto } from '../CarPhoto';

export interface IndexCar { id: string; make: string; model: string; year: number; line: string }

/** Every car by decade, set as running text. The picture beside it follows the name under the pointer. */
export function CarIndex({ decades, first }: { decades: { name: string; cars: IndexCar[] }[]; first: IndexCar }) {
  const [shown, setShown] = useState(first);
  const [seen, setSeen] = useState([first]);
  const show = (car: IndexCar) => {
    setShown(car);
    setSeen((s) => (s.some((c) => c.id === car.id) ? s : [...s, car]));
  };
  return (
    <div className="grid gap-x-16 lg:grid-cols-[1.15fr_1fr]">
      <div className="lg:order-2">
        <div className="sticky top-10 mb-10 hidden lg:block">
          <div className="relative aspect-video overflow-hidden bg-surface">
            {seen.map((car) => (
              <CarPhoto key={car.id} slug={car.id} label={`${car.make} ${car.model}, our 3D model`} className={`absolute inset-0 transition-opacity duration-500 ${car.id === shown.id ? 'opacity-100' : 'opacity-0'}`} />
            ))}
          </div>
          <p className="mt-4 flex items-baseline justify-between gap-6 border-t border-surface-border pt-4">
            <span className="font-serif text-[26px] leading-tight">{shown.make} <em className="italic">{shown.model}</em></span>
            <span className="shrink-0 text-[14px] text-ivory-muted">{shown.line}</span>
          </p>
        </div>
      </div>
      <div>
        {decades.map(({ name, cars }) => (
          <section key={name} className="grid gap-x-8 gap-y-3 border-t border-surface-border py-6 sm:grid-cols-[92px_1fr] lg:py-7">
            <h3 className="text-[15px] leading-[1.9] text-ivory-muted">{name}</h3>
            <ul className="flex flex-wrap gap-x-7 gap-y-1">
              {cars.map((car) => (
                <li key={car.id}>
                  <Link
                    href={`/car/${car.id}`} prefetch={false} onPointerEnter={() => show(car)} onFocus={() => show(car)}
                    className={`inline-block py-1 font-serif text-[25px] leading-[1.15] transition-colors duration-300 lg:text-[29px] ${car.id === shown.id ? 'lg:text-ivory' : 'lg:text-[#a8a297] lg:hover:text-ivory'}`}
                  >
                    {car.make} <em className="italic">{car.model}</em>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
