import type { Metadata } from 'next';
import { SiteHeader } from '../../components/SiteHeader';
import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';
import { buildDrivingConfig } from '../../driving/vehicleConfig';
import { getFleetReadinessSummary } from '../../driving/readinessRegistry';
import { silhouetteOf, type Silhouette } from '../../vehicles/fleet/silhouette';
import { MultiplayerClient } from '../../components/drive/MultiplayerClient';

/** Needs a local server, so it is kept out of search results. */
export const metadata: Metadata = { title: 'Drive together · Car Dissect', robots: { index: false } };

export default function MultiplayerPage() {
  const entries = Object.entries(VEHICLE_REGISTRY);
  const vehicleConfigs = entries
    .map(([, v]) => buildDrivingConfig(v))
    .sort((a, b) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`));

  const silhouettesBySlug: Record<string, Silhouette> = {};
  for (const [id, v] of entries) {
    silhouettesBySlug[id] = silhouetteOf(v as never);
  }

  const fleetSummary = getFleetReadinessSummary();

  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader />
      <MultiplayerClient
        vehicleConfigs={vehicleConfigs}
        silhouettesBySlug={silhouettesBySlug}
        fleetSummary={fleetSummary}
      />
    </div>
  );
}
