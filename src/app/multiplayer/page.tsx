import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';
import { buildDrivingConfig } from '../../driving/vehicleConfig';
import { getFleetReadinessSummary } from '../../driving/readinessRegistry';
import { MultiplayerClient } from '../../components/drive/MultiplayerClient';

export default function MultiplayerPage() {
  const vehicleConfigs = Object.values(VEHICLE_REGISTRY)
    .map((v) => buildDrivingConfig(v))
    .sort((a, b) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`));
  const fleetSummary = getFleetReadinessSummary();

  return (
    <div className="pointer-events-auto">
      <MultiplayerClient vehicleConfigs={vehicleConfigs} fleetSummary={fleetSummary} />
    </div>
  );
}
