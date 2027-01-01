'use client';

import React, { useMemo } from 'react';
import type * as THREE from 'three';
import { buildDrivingConfig } from '../../driving/vehicleConfig';
import { useVehicleStore } from '../../stores/vehicleStore';
import type { FleetModel } from '../fleet/fleetModel';
import Cockpit from './Cockpit';

/** "Sit inside" on the car page: the same cabin as on the track, parked, where a click opens the part. */
export default function SeatedCabin({ model, paint, picked, onPick }: { model: FleetModel; paint: THREE.Color; picked: string | null; onPick: (id: string) => void }) {
  const record = useVehicleStore((s) => s.vehicleData);
  const cfg = useMemo(() => buildDrivingConfig(record), [record]);
  return <Cockpit slug={model.slug} parts={model.parts} cfg={cfg} paint={paint} onPick={onPick} picked={picked} hideDriverSeat />;
}
