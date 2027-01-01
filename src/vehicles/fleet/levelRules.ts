/** Seconds each system takes to settle: light outer parts first, the engine and structure last. */
export const SETTLE: Record<string, number> = { '55': 0.24, '50': 0.27, '65': 0.26, '40': 0.3, '75': 0.3, '85': 0.32, '60': 0.34, '35': 0.36, '80': 0.38, '30': 0.4, '20': 0.42 };
/** Systems shown in Moving, and the parts of them that become see-through. */
export const RUNNING = new Set(['20', '25', '30']);
export const AXLES = /axles|propeller/i;
export const CASING = /crankcase|cylinder bank|cylinder head|cam cover|oil sump|timing cover|casing|plenum|ignition coil|exhaust manifold|battery pack|battery module|motor|inverter/i;
