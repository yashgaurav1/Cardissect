import { notFound } from 'next/navigation';
import { VEHICLE_REGISTRY } from '../../../data/vehicleRegistry';
import { buildDrivingConfig } from '../../../driving/vehicleConfig';
import { getVehicleAudioConfig } from '../../../audio/EngineAudio';
import { DriveClient } from '../../../components/drive/DriveClient';

export function generateStaticParams() {
  return Object.keys(VEHICLE_REGISTRY).map((slug) => ({ slug }));
}

const OPPONENT_SLUGS = ['porsche-911-gt3-rs-992', 'lamborghini-huracan-sto', 'rimac-nevera'];

export default function DrivePage({ params }: { params: { slug: string } }) {
  const reg = VEHICLE_REGISTRY as Record<string, any>;
  const vehicle = reg[params.slug];
  if (!vehicle) notFound();

  const playerCfg = buildDrivingConfig(vehicle);
  const audioCfg = getVehicleAudioConfig(params.slug, vehicle);
  const opponentConfigs = OPPONENT_SLUGS
    .filter((s) => reg[s])
    .map((s) => buildDrivingConfig(reg[s]));
  const opponentRecords: Record<string, any> = {};
  for (const s of OPPONENT_SLUGS) {
    if (reg[s]) opponentRecords[s] = reg[s];
  }

  return (
    <div className="pointer-events-auto">
      <DriveClient
        slug={params.slug}
        playerCfg={playerCfg}
        playerRecord={vehicle}
        audioCfg={audioCfg}
        opponentConfigs={opponentConfigs}
        opponentRecords={opponentRecords}
      />
    </div>
  );
}
