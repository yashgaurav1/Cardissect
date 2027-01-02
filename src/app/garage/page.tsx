import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { GarageCatalogue, GarageRowItem } from '../../components/GarageCatalogue';
import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';
import { getApprovedModel } from '../../data/approvedModels';
import { getVehicleReadiness } from '../../driving/readinessRegistry';
import { getVehicleAssetManifest } from '../../data/vehicleAssetManifest';
import { countEvidence } from '../../utils/evidence';
import { JsonLd } from '../../components/JsonLd';
import { garageSchema } from '../../seo/schema';
import type { VehicleRecord } from '../../types/vehicle';

export const metadata: Metadata = {
  title: 'Garage: 60 cars from 1954 to 2026 in 3D · Car Dissect',
  description: 'All sixty cars, from the 300 SL to the Tourbillon. Open any of them in 3D, read its specifications and see where each figure comes from.',
  alternates: { canonical: '/garage' },
};

const rows: GarageRowItem[] = Object.entries(VEHICLE_REGISTRY)
  .map(([id, rec]) => {
    const r = rec as any;
    const model = getApprovedModel(id);
    const cc = r.engine?.displacementCC?.value;
    const powertrain = r.electricDrive && !r.engine
      ? 'Electric'
      : [cc ? `${(cc / 1000).toFixed(1)} L` : null, r.engine?.architecture].filter(Boolean).join(' ') || '—';
    const powerKW = r.electricDrive?.combinedOutputPowerKW?.value ?? r.engine?.peakPowerKW?.value ?? (r.engine?.peakPowerHP?.value ? Math.round(r.engine.peakPowerHP.value * 0.7457) : null);
    const accel0to100 = r.performance?.acceleration0to100KMH?.value ?? null;
    const readiness = getVehicleReadiness(id);
    const asset = getVehicleAssetManifest(id);
    return {
      id,
      make: r.make,
      model: r.model,
      year: r.productionStart ?? null,
      layout: r.layout,
      powertrain,
      powerKW,
      accel0to100,
      readinessTier: readiness.tier,
      assetTierLabel: asset.tierLabel,
      evidence: countEvidence(r),
      has3D: true, // every car opens in the 3D workbench (the 911 with a stand-in body, others illustrative)
      standIn: !!model?.standIn,
      lengthMM: r.dimensions?.lengthMM?.value ?? null,
      wheelbaseMM: r.dimensions?.wheelbaseMM?.value ?? null,
      reviewStatus: r.review?.status ?? 'unreviewed',
    };
  })
  .sort((a, b) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`));

export default function GaragePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <JsonLd data={garageSchema(Object.values(VEHICLE_REGISTRY) as unknown as VehicleRecord[])} />
      <SiteHeader />
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 lg:py-24 space-y-12 lg:space-y-16">
        <header className="grid items-end gap-x-16 gap-y-5 lg:grid-cols-[1.5fr_1fr]">
          <h1 className="font-serif text-[64px] leading-[0.86] tracking-[-0.02em] lg:text-[148px]">
            The <span className="italic">Garage</span>
          </h1>
          <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:pb-3 lg:text-[17px]">
            {rows.length} cars, each one our own 3D model. The colours are ours too, chosen to suit the shape rather than copied from a paint chart.
          </p>
        </header>

        <GarageCatalogue initialRows={rows} />
      </main>
    </div>
  );
}
