import React, { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { WorkbenchView } from './WorkbenchView';
import { VEHICLE_REGISTRY } from '../../../data/vehicleRegistry';
import { hasBlenderBody, hasMechanics } from '../../../vehicles/fleet/blenderBodies';
import { getApprovedModel } from '../../../data/approvedModels';
import type { Metadata } from 'next';

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const v = VEHICLE_REGISTRY[params.slug];
  if (!v) return { title: 'Not found · Car Dissect' };
  const name = `${v.make} ${v.model}`;
  const model = getApprovedModel(params.slug);
  const description = model
    ? model.standIn
      ? `Interactive 3D dissection of the ${name} using stand-in geometry (CarConcept, ${model.licence}); the body shown is not a ${name}. Specifications from the ${name} record.`
      : `Interactive 3D dissection of the ${name}, modelled by CarDissect to its published dimensions. Not manufacturer CAD.`
    : hasMechanics(params.slug)
    ? `3D dissection of the ${name}. Body, engine, gearbox, suspension and brakes are our own model, drawn by eye to the car's dimensions. Not manufacturer CAD.`
    : hasBlenderBody(params.slug)
    ? `3D dissection of the ${name}. The body is our own model, drawn by eye to the car's dimensions; the parts inside are an illustrative layout. Not manufacturer CAD.`
    : `Illustrative 3D dissection of the ${name}, laid out from its published dimensions, layout and engine type. Not a model of the real car.`;
  const image = model ? `/og/${params.slug}.png` : '/og/default.png';
  return {
    title: `${name} · Car Dissect`,
    description,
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
  return (
    <Suspense fallback={null}>
      <WorkbenchView slug={params.slug} vehicle={vehicle} />
    </Suspense>
  );
}
