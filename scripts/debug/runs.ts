import fs from 'node:fs';
import { brakingTrace, standingStartTrace, stoppingDistanceM, timeToSpeed } from '../../src/simulation/runTraces';
for (const f of fs.readdirSync('src/data/vehicles')) {
  const r = JSON.parse(fs.readFileSync('src/data/vehicles/' + f, 'utf8'));
  const st = standingStartTrace(r); const br = brakingTrace(r);
  const p = r.performance ?? {};
  if (!st || !br) { console.log(f.replace('.json', '').padEnd(34), 'no model (scripted)'); continue; }
  const end = st.steps[st.steps.length - 1];
  const f1 = (x: number | null) => (x === null ? '  -  ' : x.toFixed(1).padStart(5));
  console.log(f.replace('.json', '').padEnd(34),
    `0-100 ${f1(timeToSpeed(st, 100))}s pub ${f1(p.acceleration0to100KMH?.value ?? null)} |`,
    `0-200 ${f1(timeToSpeed(st, 200))}s pub ${f1(p.acceleration0to200KMH?.value ?? null)} |`,
    `vmax ${end.velocityKMH.toFixed(0).padStart(3)} pub ${String(p.topSpeedKMH?.value ?? '-').padStart(3)} |`,
    `100-0 ${stoppingDistanceM(br).toFixed(1)}m pub ${p.braking100to0M?.value ?? '-'}`);
}
