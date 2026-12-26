import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { DataOnlyVehicleView } from '../DataOnlyVehicleView';
import { VEHICLE_REGISTRY } from '../../../../data/vehicleRegistry';

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const v = VEHICLE_REGISTRY[params.slug];
  if (!v) return { title: 'Not found · Car Dissect' };
  return {
    title: `${v.make} ${v.model} specifications · Car Dissect`,
    description: `Published specifications, sources and parts record for the ${v.make} ${v.model}.`,
  };
}

export function generateStaticParams() {
  return Object.keys(VEHICLE_REGISTRY).map((slug) => ({ slug }));
}

/** Full specification record (dimensions drawing, cited figures, parts list) for one car. */
export default function CarSpecsPage({ params }: { params: { slug: string } }) {
  const vehicle = VEHICLE_REGISTRY[params.slug];
  if (!vehicle) notFound();
  return (
    <main className="pointer-events-auto min-h-screen">
      <DataOnlyVehicleView vehicle={vehicle} />
    </main>
  );
}
