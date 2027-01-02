import React, { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { WorkbenchView } from './WorkbenchView';
import { VEHICLE_REGISTRY } from '../../../data/vehicleRegistry';
import { hasBlenderBody, hasMechanics } from '../../../vehicles/fleet/blenderBodies';
import { getApprovedModel } from '../../../data/approvedModels';
import type { Metadata } from 'next';
import type { VehicleRecord } from '../../../types/vehicle';
import { JsonLd } from '../../../components/JsonLd';
import { modelSchema } from '../../../seo/schema';
import { carAnswers, carSummary } from '../../../utils/carFacts';

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const v = VEHICLE_REGISTRY[params.slug];
  if (!v) return { title: 'Not found · Car Dissect' };
  const name = `${v.make} ${v.model}`;
  const model = getApprovedModel(params.slug);
  const description = model
    ? model.standIn
      ? `The ${name} in 3D, using stand-in geometry (CarConcept, ${model.licence}); the body shown is not a ${name}. Specifications from the ${name} record.`
      : `The ${name} in 3D, our own model built to its published dimensions. Not manufacturer CAD.`
    : hasMechanics(params.slug)
    ? `The ${name} in 3D. Body, engine, gearbox, suspension and brakes are our own model, drawn by eye to the car's dimensions. Not manufacturer CAD.`
    : hasBlenderBody(params.slug)
    ? `The ${name} in 3D. The body is our own model, drawn by eye to the car's dimensions; the parts inside are an illustrative layout. Not manufacturer CAD.`
    : `An illustration of the ${name} in 3D, laid out from its published dimensions, layout and engine type. Not a model of the real car.`;
  const image = `/og/${params.slug}.jpg`;
  return {
    title: `${name} in 3D: body, engine and parts · Car Dissect`,
    description,
    alternates: { canonical: `/car/${params.slug}` },
    openGraph: { title: `${name} · Car Dissect`, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', images: [image] },
  };
}

export function generateStaticParams() {
  return Object.keys(VEHICLE_REGISTRY).map((slug) => ({ slug }));
}

export default function CarPage({ params }: { params: { slug: string } }) {
  const vehicle = VEHICLE_REGISTRY[params.slug];

  if (!vehicle) {
    notFound();
  }

  // Every car opens in the 3D workbench. The 911 has its own module; the rest use the
  // illustrative dissection built from their record. Specifications: /car/<slug>/specs.
  const record = vehicle as unknown as VehicleRecord;
  return (
    <>
      <JsonLd data={modelSchema(record, hasBlenderBody(params.slug))} />
      {/* The view is a drawing on a canvas. This says what it shows to anyone, or anything, that cannot see it. */}
      <div className="sr-only">
        <h1>{`${vehicle.make} ${vehicle.model} in 3D`}</h1>
        <p>{[carSummary(record), ...carAnswers(record).map((a) => a.answer)].join(' ')}</p>
        <p>The view opens the car in steps, from its closed body to its separate parts. Each part can be picked by name from the parts list.</p>
      </div>
      <Suspense fallback={null}>
        <WorkbenchView slug={params.slug} vehicle={vehicle} />
      </Suspense>
    </>
  );
}
