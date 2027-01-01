import type { FiringConfiguration } from './firingModels';

/** The speed the loop is written at; playing it faster or slower gives every other engine speed. */
export const LOOP_RPM = 3000;
const CYCLES = 14;

/**
 * Exhaust pressure over several whole engine cycles, one pulse per cylinder at its own crank angle.
 * The far bank reaches the ear later and weaker, which is what makes a cross-plane V8 burble and a flat-plane one sing.
 * `pulseDeg` is how long a pulse takes to peak: short under load, long on a closed throttle.
 */
export function engineCycles(firing: FiringConfiguration, sampleRate: number, pulseDeg: number): Float32Array {
  const perCycle = Math.round((sampleRate * 120) / LOOP_RPM);
  const out = new Float32Array(perCycle * CYCLES);
  const perDegree = perCycle / firing.cycleDegrees;
  const tau = pulseDeg * perDegree;
  const reach = Math.ceil(tau * 9);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const strength = firing.crankAngles.map(() => 0.9 + rand() * 0.2);
  for (let c = 0; c < CYCLES; c++) {
    firing.crankAngles.forEach((angle, i) => {
      const farBank = firing.cylinders >= 6 && Number(firing.firingOrder[i] ?? i + 1) > firing.cylinders / 2;
      const at = (c * firing.cycleDegrees + angle + (farBank ? 9 : 0) + (rand() - 0.5) * 2.4) * perDegree;
      const size = strength[i] * (farBank ? 0.74 : 1) * (0.95 + rand() * 0.1);
      for (let k = 0; k < reach; k++) {
        const t = k / tau;
        const n = (Math.floor(at) + k + out.length) % out.length;
        out[n] += size * (t * Math.exp(1 - t) - 0.34 * (t / 3) * Math.exp(1 - t / 3)); // pressure, then the pull behind it
      }
    });
  }
  const mean = out.reduce((a, v) => a + v, 0) / out.length;
  const level = Math.sqrt(out.reduce((a, v) => a + (v - mean) ** 2, 0) / out.length) || 1;
  return out.map((v) => ((v - mean) / level) * 0.3);
}
