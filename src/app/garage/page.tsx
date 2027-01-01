import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { GarageCatalogue, GarageRowItem } from '../../components/GarageCatalogue';
import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';
import { getApprovedModel } from '../../data/approvedModels';
import { silhouetteOf } from '../../vehicles/fleet/silhouette';
import { getVehicleReadiness, getFleetReadinessSummary } from '../../driving/readinessRegistry';
import { getVehicleAssetManifest } from '../../data/vehicleAssetManifest';
import { countEvidence } from '../../utils/evidence';
import { FleetReadinessPanel } from '../../components/FleetReadinessPanel';

export const metadata: Metadata = {
  title: 'Garage · Car Dissect',
  description: 'Every vehicle in the collection: interactive 3D workbenches and cited mechanical specifications.',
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
      silhouette: silhouetteOf(r as never),
    };
  })
  .sort((a, b) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`));

const readinessSummary = getFleetReadinessSummary();

export default function GaragePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader />
      <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20 space-y-10">
        <header className="space-y-3 max-w-3xl">
          <h1 className="font-serif text-[52px] lg:text-[76px] leading-[0.95]">
            The <span className="italic">Garage</span>
          </h1>
          <p className="font-sans text-base text-ivory-muted leading-relaxed">
            {rows.length} cars you can take apart. The pictures show our own 3D models, in colours picked to suit each car, not factory colours.
          </p>
        </header>

        <GarageCatalogue initialRows={rows} />

        <FleetReadinessPanel summary={readinessSummary} />
      </main>
    </div>
  );
}
