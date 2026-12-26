/**
 * G2 coverage report: for every car, how many record parts are drawn (linked to geometry)
 * versus only listed in the parts tree. Run: npx tsx scripts/dissect-coverage.ts
 */
import { VEHICLE_REGISTRY } from '../src/data/vehicleRegistry';
import { buildFleetModel } from '../src/vehicles/fleet/fleetModel';

const rows = Object.entries(VEHICLE_REGISTRY).map(([slug, record]) => {
  const rec = record as never as { partsTree?: { id?: string; name?: string }[] };
  const m = buildFleetModel(record as never);
  const total = rec.partsTree?.length ?? 0;
  const linked = m.parts.filter((p) => p.recordId).length;
  const listedOnly = (rec.partsTree ?? []).filter((rp) => !m.parts.some((p) => p.recordId === rp.id));
  return { slug, drawn: m.parts.length, total, linked, listed: listedOnly.length, pct: total ? (100 * listedOnly.length) / total : 0, names: listedOnly.map((r) => r.name) };
});
rows.sort((a, b) => b.pct - a.pct);
console.log('slug,drawn_parts,record_parts,linked,listed_only,listed_only_pct');
for (const r of rows) console.log(`${r.slug},${r.drawn},${r.total},${r.linked},${r.listed},${r.pct.toFixed(0)}`);
if (process.argv.includes('--names')) for (const r of rows.slice(0, 15)) console.log(`\n${r.slug}: ${r.names.join(' | ')}`);
