'use client';

import { useEffect } from 'react';
import { useVehicleStore } from '../../stores/vehicleStore';
import { useUIStore } from '../../stores/uiStore';

/**
 * The homepage shows the closed car from the front three-quarter. Resets the shared 3D state on
 * entry and exit so the workbench never inherits a half-exploded or isolated view.
 */
export function LandingScrollController() {
  useEffect(() => {
    const reset = () => {
      useVehicleStore.setState({ dissectionLevel: 0, explodeAmount: 0, selectedPartId: null, isolatedPartId: null });
      useUIStore.setState({ cameraPreset: 'three_quarter' });
    };
    reset();
    return reset;
  }, []);
  return null;
}
