/** Seconds each system takes to settle: light outer parts first, the engine and structure last. */
export const SETTLE: Record<string, number> = { '55': 0.24, '50': 0.27, '65': 0.26, '40': 0.3, '75': 0.3, '85': 0.32, '60': 0.34, '35': 0.36, '80': 0.38, '30': 0.4, '20': 0.42 };
/** Systems shown in Moving, and the parts of them that become see-through. */
export const RUNNING = new Set(['20', '25', '30']);
/** Running-system parts that only stand in the way there: nothing in them turns. */
export const ASIDE = /intercooler/i;
export const AXLES = /axles|propeller/i;
export const CASING = /crankcase|cylinder bank|cylinder head|cam cover|oil sump|timing cover|casing|plenum|ignition coil|exhaust manifold|battery pack|battery module|motor|inverter/i;
/** On a car whose mechanics were modelled one by one, these cover the running parts too. */
export const MODELLED_CASING = /cylinder liner|main bearing caps|throttle bodies|manual gearbox|charge pipe|oil tank|engine mount|starter motor|shift forks|airbox|heat shield|chain cover|cylinder cooling duct|dry-sump pan|differential casing|clutch casing|shaft tube/i;
