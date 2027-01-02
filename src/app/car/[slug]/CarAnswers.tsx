import React from 'react';
import Link from 'next/link';
import { CarPhoto } from '../../../components/CarPhoto';
import type { Answer } from '../../../utils/carFacts';

const h2 = 'font-serif text-[40px] leading-none lg:text-[72px]';

/** The record in sentences, each with the page it was found on. */
export function CarAnswers({ name, answers }: { name: string; answers: Answer[] }) {
  return (
    <section className="mt-24 lg:mt-36">
      <h2 className={h2}>In short</h2>
      {answers.length > 0 ? (
        <div className="mt-10 grid gap-x-16 gap-y-12 md:grid-cols-2 lg:mt-14">
          {answers.map((a) => (
            <div key={a.question}>
              <h3 className="font-serif text-[24px] leading-tight lg:text-[28px]">{a.question}</h3>
              <p className="mt-3 max-w-lg text-[16px] leading-[1.65] text-ivory/80">{a.answer}</p>
              <p className="mt-2 text-[14px] text-ivory-muted">
                From{' '}
                {a.sources.map((s, i) => (
                  <React.Fragment key={s.url}>{i > 0 && ', '}<a href={s.url} target="_blank" rel="noopener noreferrer" className="underline decoration-ivory-dim underline-offset-4 hover:text-ivory">{s.host}</a></React.Fragment>
                ))}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-8 max-w-xl text-[16px] leading-[1.65] text-ivory/80">We have not yet matched a figure for the {name} to the page it came from. Until we do, treat the numbers below as provisional.</p>
      )}
    </section>
  );
}

/** Three cars from the same years. */
export function Contemporaries({ near }: { near: { id: string; make: string; model: string; year: number }[] }) {
  return (
    <section className="mt-24 lg:mt-36">
      <h2 className={h2}>From the same years</h2>
      <ul className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-3 lg:mt-14">
        {near.map((c) => (
          <li key={c.id}>
            <Link href={`/car/${c.id}/specs`} className="group block">
              <CarPhoto slug={c.id} label={`${c.make} ${c.model}, our 3D model`} />
              <span className="mt-3 flex items-baseline justify-between gap-4">
                <span className="font-serif text-[22px] leading-tight group-hover:underline underline-offset-4">{c.make} <em className="italic">{c.model}</em></span>
                <span className="text-[14px] tabular-nums text-ivory-muted">{c.year}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
