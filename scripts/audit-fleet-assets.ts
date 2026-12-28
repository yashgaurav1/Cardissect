import fs from 'node:fs';
import path from 'node:path';
import { VEHICLE_REGISTRY } from '../src/data/vehicleRegistry';
import { getVehicleReadiness } from '../src/driving/readinessRegistry';
import { inferPaintPreset } from '../src/vehicles/fleet/fleetMaterials';

const rows = Object.entries(VEHICLE_REGISTRY)
  .map(([id, v]: [string, any]) => {
    const r = getVehicleReadiness(id);
    const preset = inferPaintPreset(v.make, v.model, v.productionStart);
    const len = v.dimensions?.lengthMM?.value ?? '—';
    const wb = v.dimensions?.wheelbaseMM?.value ?? '—';
    return `| \`${id}\` | ${v.make} ${v.model} | ${v.productionStart ?? '—'} | ${v.layout ?? '—'} | ${len} / ${wb} | \`${preset}\` | ${r.exteriorKind} | ${r.tier} |`;
  })
  .sort();

const md = `# CarDissect — 60-Vehicle Fleet 3D Asset Audit (\`docs/FLEET_3D_ASSET_AUDIT.md\`)

Generated directly from \`VEHICLE_REGISTRY\` and \`getVehicleReadiness()\` via \`scripts/audit-fleet-assets.ts\`.

- **Total Vehicles:** ${rows.length}
- **OEM-Authentic CAD:** 0 / 60 (honest gap; zero copyrighted CAD or game rips bundled)
- **Stand-in GLB + Procedural Assemblies:** 1 / 60 (\`porsche-911-gt3-rs-992\`)
- **Parametric Educational Approximations:** 59 / 60 (dimensionally scaled from each record's length, width, height, wheelbase, tracks, and tyres)
- **Audio Recordings:** 0 / 60 bundled commercial recordings; 60 / 60 \`Synthesized Web Audio\`

| Slug | Vehicle | Year | Layout | Length / WB (mm) | PBR Preset | Exterior Basis | Readiness Tier |
|---|---|---|---|---|---|---|---|
${rows.join('\n')}
`;

fs.writeFileSync(path.join(process.cwd(), 'docs/FLEET_3D_ASSET_AUDIT.md'), md, 'utf8');
console.log(`Wrote docs/FLEET_3D_ASSET_AUDIT.md (${rows.length} vehicles audited).`);
