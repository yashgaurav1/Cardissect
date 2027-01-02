import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import type { VehicleRecord } from '../../../../types/vehicle';
import { JsonLd } from '../../../../components/JsonLd';
import { specsSchema } from '../../../../seo/schema';
import { carAnswers, carSummary, contemporaries, headlineFigures } from '../../../../utils/carFacts';
import { CarAnswers, Contemporaries } from '../CarAnswers';
import { DataOnlyVehicleView } from '../DataOnlyVehicleView';
import { VEHICLE_REGISTRY } from '../../../../data/vehicleRegistry';

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const v = VEHICLE_REGISTRY[params.slug];
  if (!v) return { title: 'Not found · Car Dissect' };
  const record = v as unknown as VehicleRecord;
  const title = `${v.make} ${v.model} specifications and dimensions · Car Dissect`;
  const figures = headlineFigures(record);
  const description = `${carSummary(record)} ${figures.length ? `${figures.join(', ')}. ` : ''}Each figure with its source.`;
  const images = [{ url: `/og/${params.slug}.jpg`, width: 1200, height: 630 }];
  return { title, description, alternates: { canonical: `/car/${params.slug}/specs` }, openGraph: { title, description, images }, twitter: { card: 'summary_large_image', images } };
}

export function generateStaticParams() {
  return Object.keys(VEHICLE_REGISTRY).map((slug) => ({ slug }));
}

/** Full specification record (dimensions drawing, cited figures, parts list) for one car. */
export default function CarSpecsPage({ params }: { params: { slug: string } }) {
  const vehicle = VEHICLE_REGISTRY[params.slug];
  if (!vehicle) notFound();
  const record = vehicle as unknown as VehicleRecord;
  const answers = carAnswers(record);
  const near = contemporaries(record, Object.values(VEHICLE_REGISTRY) as unknown as VehicleRecord[]).map(({ id, make, model, productionStart }) => ({ id, make, model, year: productionStart }));
  return (
    <main className="pointer-events-auto min-h-screen">
      <JsonLd data={specsSchema(record, Array.from(new Set(answers.flatMap((a) => a.sources.map((s) => s.url)))))} />
      <DataOnlyVehicleView vehicle={vehicle} answers={<CarAnswers name={`${vehicle.make} ${vehicle.model}`} answers={answers} />}>
        <Contemporaries near={near} />
      </DataOnlyVehicleView>
    </main>
  );
}
