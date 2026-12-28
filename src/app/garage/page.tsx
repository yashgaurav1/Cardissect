import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { GarageCatalogue, GarageRowItem } from '../../components/GarageCatalogue';
import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';
import { getApprovedModel } from '../../data/approvedModels';
import { silhouetteOf } from '../../vehicles/fleet/silhouette';
import { getVehicleReadiness, getFleetReadinessSummary } from '../../driving/readinessRegistry';
import { getVehicleAssetManifest } from '../../data/vehicleAssetManifest';
import { FleetReadinessPanel } from '../../components/FleetReadinessPanel';

export const metadata: Metadata = {
  title: 'Garage · Car Dissect',
  description: 'Every vehicle in the collection: interactive 3D workbenches and cited mechanical specifications.',
};

/** Counts every sourced figure in a record by its evidence label. */
function countEvidence(rec: unknown) {
  const c = { published: 0, derived: 0, estimated: 0 };
  const walk = (o: unknown) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(walk);
    const r = o as Record<string, unknown>;
    if (typeof r.confidence === 'string' && typeof r.value === 'number') {
      const k = r.confidence as keyof typeof c;
      if (k in c) c[k] += 1;
      return;
    }
    Object.values(r).forEach(walk);
  };
  walk(rec);
  return c;
}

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
      silhouette: silhouetteOf(r as never),
    };
  })
  .sort((a, b) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`));

const readinessSummary = getFleetReadinessSummary();

export default function GaragePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-12 space-y-10">
        <header className="space-y-3 max-w-3xl">
          <h1 className="font-serif text-4xl sm:text-5xl leading-tight">
            The <span className="italic">Garage</span>
          </h1>
          <p className="font-sans text-base text-ivory-muted leading-relaxed">
            {rows.length} cars at one scale. Each silhouette is drawn from the car&apos;s own length, height, wheelbase and tyre sizes,
            in the traditional racing colour of its marque&apos;s country, not a factory colour. Open a car to take it apart, or tick two to compare.
          </p>
        </header>

        <FleetReadinessPanel summary={readinessSummary} />

        <GarageCatalogue initialRows={rows} />
      </main>
    </div>
  );
}
