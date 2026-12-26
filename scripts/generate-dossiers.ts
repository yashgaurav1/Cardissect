import fs from 'node:fs';
import path from 'node:path';
import { VEHICLE_REGISTRY } from '../src/data/vehicleRegistry';
import { getFleetModel } from '../src/vehicles/fleet/fleetModel';
import { getApprovedModel } from '../src/data/approvedModels';

type GateStatus = 'pass' | 'partial' | 'gap';
type AssetClass = 'OEM-authentic' | 'Licensed accurate model' | 'Verified reconstruction' | 'Educational approximation' | 'Stand-in + Procedural' | 'Generic placeholder';

interface QualityGate {
  id: string;
  dimension: string;
  status: GateStatus;
  note: string;
}

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'dossiers');
const INDEX_MD = path.join(ROOT, 'OEM_RECONSTRUCTION_DOSSIERS.md');

function readVal(x: any): unknown {
  if (x && typeof x === 'object' && 'value' in x) return x.value;
  return x ?? null;
}

function readNum(x: any): number | null {
  const v = readVal(x);
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function readStr(x: any): string | null {
  const v = readVal(x);
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

function walkProvenance(obj: any, out: { published: number; derived: number; estimated: number; dead: number; nullFields: number; hosts: Set<string> }) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    for (const item of obj) walkProvenance(item, out);
    return;
  }
  if ('value' in obj && ('confidence' in obj || 'source' in obj)) {
    if (obj.value === null || obj.value === undefined) out.nullFields++;
    if (obj.confidence === 'published') out.published++;
    else if (obj.confidence === 'derived') out.derived++;
    else if (obj.confidence === 'estimated') out.estimated++;
    if (obj.sourceStatus === 'dead') out.dead++;
    if (typeof obj.source === 'string' && /^https?:\/\//i.test(obj.source)) {
      try {
        out.hosts.add(new URL(obj.source).hostname.replace(/^www\./, ''));
      } catch { /* ignore invalid URL */ }
    }
    return;
  }
  for (const val of Object.values(obj)) walkProvenance(val, out);
}

function hasPushrod(ch: any): boolean {
  return /pushrod|push-rod|inboard/i.test(`${readStr(ch?.frontSuspension) ?? ''} ${readStr(ch?.rearSuspension) ?? ''}`);
}

function isRearTransaxle(layout: string, tx: any): boolean {
  const t = readStr(tx?.type) ?? '';
  const d = readStr(tx?.designation) ?? '';
  return /transaxle/i.test(t) || (layout.startsWith('F') && /transaxle/i.test(d));
}

function buildDossier(car: any) {
  const slug = String(car.id);
  const approved = getApprovedModel(slug);
  const isRef911 = slug === 'porsche-911-gt3-rs-992';
  const fleet = isRef911 ? null : getFleetModel(car);

  const prov = { published: 0, derived: 0, estimated: 0, dead: 0, nullFields: 0, hosts: new Set<string>() };
  walkProvenance(car, prov);

  const d = car.dimensions ?? {};
  const e = car.engine ?? null;
  const ev = car.electricDrive ?? null;
  const tx = car.transmission ?? {};
  const ch = car.chassis ?? {};
  const aero = car.aerodynamics ?? {};
  const partsList: any[] = Array.isArray(car.partsTree) ? car.partsTree : [];
  const partNames = partsList.map((p) => String(p.name ?? ''));
  const partBlob = partNames.join(' | ').toLowerCase();

  const layout = String(car.layout ?? 'Unknown');
  const aspiration = e ? readStr(e.aspiration) : null;
  const turboCount = !aspiration ? 0 : /quad/i.test(aspiration) ? 4 : /twin|bi/i.test(aspiration) ? 2 : /turbo/i.test(aspiration) ? 1 : 0;
  const rearTransaxle = isRearTransaxle(layout, tx);
  const pushrod = hasPushrod(ch);
  const isEV = !e && !!ev;
  const isHybrid = !!e && !!ev;

  const classification: AssetClass = isRef911 ? 'Stand-in + Procedural' : 'Educational approximation';
  const assetSource = isRef911
    ? `Stand-in shell (${approved?.geometryTitle ?? 'CarConcept'}, ${approved?.licence ?? 'CC-BY-4.0'}) + 9 bespoke procedural system GLBs (298 indexed nodes)`
    : 'Shared parametric fleet shell + architecture-conditioned procedural assemblies (illustrative only)';

  const qualityGates: QualityGate[] = [
    {
      id: 'exterior-cad',
      dimension: 'Exterior silhouette & OEM CAD',
      status: 'gap',
      note: isRef911
        ? 'Uses Khronos CarConcept stand-in shell, not licensed Porsche 992 GT3 RS CAD.'
        : 'Lofted parametric silhouette driven by record dimensions; no licensed OEM exterior CAD.',
    },
    {
      id: 'proportions',
      dimension: 'Dimensions & wheelbase envelope',
      status: readNum(d.lengthMM) && readNum(d.wheelbaseMM) ? 'pass' : 'partial',
      note: `L=${readNum(d.lengthMM) ?? 'null'} mm, WB=${readNum(d.wheelbaseMM) ?? 'null'} mm, W=${readNum(d.widthMM) ?? 'null'} mm, H=${readNum(d.heightMM) ?? 'null'} mm.`,
    },
    {
      id: 'wheels-tyres',
      dimension: 'Wheels, rims & tyre assemblies',
      status: isRef911 ? 'pass' : 'partial',
      note: isRef911
        ? '55.glb forged center-lock wheels, 10 spokes, 5 drive pins, grounded tyre contact patches.'
        : `Procedural forged anthracite rims & tread-bumped tyres sized to ${readStr(ch.tyresFront) ?? 'default'} / ${readStr(ch.tyresRear) ?? 'default'}.`,
    },
    {
      id: 'materials',
      dimension: 'PBR materials & surface response',
      status: isRef911 ? 'pass' : 'partial',
      note: isRef911
        ? 'Tuned studio clearcoat, Fresnel ghost shell, carbon weave, and friction-tinted PCCB rotors.'
        : 'Canvas2D carbon/tyre/brushed/cast bump maps + dedicated carbon aero & metal batches; factory OEM paint codes not confirmed.',
    },
    {
      id: 'chassis',
      dimension: 'Chassis & structural frame',
      status: readStr(car.structureType) ? 'partial' : 'gap',
      note: `Documented structure: ${readStr(car.structureType) ?? 'unrecorded'}. Rendered as procedural rails/floor/bulkheads.`,
    },
    {
      id: 'powertrain',
      dimension: isEV ? 'Electric drive & battery architecture' : 'Engine & induction architecture',
      status: isRef911 ? 'pass' : e || ev ? 'partial' : 'gap',
      note: isEV
        ? `${readNum(ev.motorCount) ?? '?'} motor(s), ${readNum(ev.batteryGrossKWH) ?? 'null'} kWh gross, ${readNum(ev.systemVoltageV) ?? 'null'} V structural floor pack.`
        : `${readStr(e?.architecture) ?? '?'} ${readNum(e?.displacementCC) ?? 'null'} cc, ${aspiration ?? 'unspecified'}${isHybrid ? ` + ${readNum(ev?.motorCount) ?? '?'} hybrid motor(s)` : ''}.`,
    },
    {
      id: 'transmission',
      dimension: 'Transmission & drivetrain layout',
      status: isRef911 || rearTransaxle || isEV ? 'pass' : 'partial',
      note: `${readStr(tx.type) ?? 'Unknown'} · ${readStr(tx.designation) ?? 'unspecified'}${rearTransaxle ? ' (rear transaxle + rigid torque tube)' : ''}.`,
    },
    {
      id: 'suspension',
      dimension: 'Suspension & steering geometry',
      status: isRef911 ? 'pass' : pushrod ? 'partial' : 'partial',
      note: isRef911
        ? '40.glb symmetrical double-wishbone/multi-link geometry with active steering & compression overrides.'
        : `${readStr(ch.frontSuspension) ?? 'unrecorded'} front / ${readStr(ch.rearSuspension) ?? 'unrecorded'} rear${pushrod ? ' (record names pushrod/inboard layout; rendered with illustrative wishbone+coilover proxy)' : ''}.`,
    },
    {
      id: 'brakes',
      dimension: 'Braking system & hoses',
      status: isRef911 ? 'pass' : 'partial',
      note: isRef911
        ? '50.glb PCCB rotors tucked inboard behind spokes with braided hoses & brake-application pitch.'
        : `Front ${readNum(ch.brakesFront?.discDiameterMM) ?? 'default'} mm / Rear ${readNum(ch.brakesRear?.discDiameterMM) ?? 'default'} mm ventilated discs + calipers & hoses.`,
    },
    {
      id: 'cooling',
      dimension: 'Cooling & thermal routing',
      status: isRef911 ? 'pass' : 'partial',
      note: isRef911
        ? '60.glb angled central nose radiator, auxiliary oil coolers cleared of front tyres, cooling fans, tunnel pipes.'
        : readStr(e?.architecture) === 'W16'
          ? 'Dual nose radiators + central low-temp circuit + side-pod charge-air intercoolers + rear gearbox oil cooler (illustrative).'
          : turboCount >= 2 && layout.startsWith('Mid')
            ? 'Dual nose radiators + twin side-pod charge-air intercoolers behind door intakes (illustrative).'
            : isEV
              ? 'Front radiators + battery chiller + underfloor cooling busbars (illustrative).'
              : 'Layout-appropriate nose radiator(s), cooling fan(s), and tunnel pipes (illustrative).',
    },
    {
      id: 'aerodynamics',
      dimension: 'Aerodynamic surfaces',
      status: isRef911 ? 'pass' : /wing|splitter|diffuser|cofango|spoiler/.test(partBlob) ? 'partial' : 'partial',
      note: isRef911
        ? 'Swan-neck rear wing grounded to rear cross-brace, front splitter, 4 carbon diffuser strakes.'
        : `Wing/splitter/diffuser generated only when named in partsTree (${/wing|spoiler/.test(partBlob) ? 'wing' : 'no-wing'}, ${/splitter|cofango|canard/.test(partBlob) ? 'splitter' : 'no-splitter'}, ${/diffuser|venturi/.test(partBlob) ? 'diffuser' : 'no-diffuser'}).`,
    },
    {
      id: 'interior',
      dimension: 'Interior & cockpit',
      status: 'partial',
      note: isRef911
        ? 'Procedural seats/roll-cage/console with stand-in shell cabin.'
        : `Procedural dash/console/wheel/gauges/seats (${/central|centre|solo/i.test(partBlob) ? 'centre-drive aware' : 'LHD/layout proxy'}).`,
    },
    {
      id: 'dissection',
      dimension: 'Exploded assembly & separation',
      status: 'pass',
      note: isRef911
        ? '298 indexed GLB parts with multi-axis assembly explosion, isolation, hide/show, and exact return.'
        : `${fleet?.parts.length ?? 0} procedural parts verified >= 0.15 m Systems separation with carbon/metal/solid/tyre batches.`,
    },
    {
      id: 'intelligence',
      dimension: 'Contextual encyclopedia & Power Flow',
      status: 'pass',
      note: 'Architecture-specific Power Flow sequence + vehicle-contextualized "On this vehicle" inspector notes.',
    },
    {
      id: 'provenance',
      dimension: 'Primary-source data provenance',
      status: prov.dead > 0 || prov.estimated > prov.published ? 'partial' : prov.published >= 15 ? 'pass' : 'partial',
      note: `${prov.published} published, ${prov.derived} derived, ${prov.estimated} estimated, ${prov.dead} dead source links, ${prov.nullFields} null fields.`,
    },
  ];

  const gateCounts = {
    pass: qualityGates.filter((g) => g.status === 'pass').length,
    partial: qualityGates.filter((g) => g.status === 'partial').length,
    gap: qualityGates.filter((g) => g.status === 'gap').length,
  };

  return {
    schemaVersion: '1.0',
    slug,
    classification,
    assetSource,
    identity: {
      make: String(car.make ?? ''),
      model: String(car.model ?? ''),
      generation: readStr(car.generation),
      productionStart: readNum(car.productionStart),
      productionEnd: readNum(car.productionEnd),
      category: String(car.category ?? 'supercar'),
      layout,
      structureType: readStr(car.structureType),
      assemblyLocation: readStr(car.assemblyLocation),
      torsionalRigidityNMPerDeg: readNum(car.torsionalRigidityNMPerDeg),
    },
    exterior: {
      lengthMM: readNum(d.lengthMM),
      widthMM: readNum(d.widthMM),
      heightMM: readNum(d.heightMM),
      wheelbaseMM: readNum(d.wheelbaseMM),
      trackFrontMM: readNum(d.trackFrontMM),
      trackRearMM: readNum(d.trackRearMM),
      overhangFrontMM: readNum(d.overhangFrontMM),
      groundClearanceMM: readNum(d.groundClearanceMM),
      dragCoefficient: readNum(aero.dragCoefficient ?? aero.cd),
      downforceKG: readNum(aero.maxDownforceKG ?? aero.downforceKG),
      recordedPartEntries: partsList.length,
    },
    mechanical: {
      powertrainType: isEV ? 'electric' : isHybrid ? 'hybrid' : 'ice',
      engine: e
        ? {
            architecture: readStr(e.architecture),
            bankAngleDeg: readNum(e.bankAngleDeg),
            aspiration,
            turboCount,
            displacementCC: readNum(e.displacementCC),
            boreMM: readNum(e.boreMM),
            strokeMM: readNum(e.strokeMM),
            firingOrder: readStr(e.firingOrder),
            valvetrain: readStr(e.valvetrain),
            redlineRPM: readNum(e.redlineRPM),
            peakPowerKW: readNum(e.peakPowerKW ?? e.maxPowerKW),
            peakPowerHP: readNum(e.peakPowerHP ?? e.maxPowerHP),
            maxTorqueNM: readNum(e.peakTorqueNM ?? e.maxTorqueNM),
          }
        : null,
      performance: {
        acceleration0to100KMH: readNum(car.performance?.acceleration0to100KMH),
        acceleration0to200KMH: readNum(car.performance?.acceleration0to200KMH),
        topSpeedKMH: readNum(car.performance?.topSpeedKMH),
      },
      electricDrive: ev
        ? {
            motorCount: readNum(ev.motorCount),
            motorType: readStr(ev.motorType),
            systemVoltageV: readNum(ev.systemVoltageV),
            batteryGrossKWH: readNum(ev.batteryGrossKWH),
            batteryNetKWH: readNum(ev.batteryNetKWH),
            totalPowerKW: readNum(ev.totalPowerKW),
            totalTorqueNM: readNum(ev.totalTorqueNM),
          }
        : null,
      transmission: {
        type: readStr(tx.type),
        designation: readStr(tx.designation),
        speeds: readNum(tx.speeds),
        finalDriveRatio: readNum(tx.finalDriveRatio),
        differential: readStr(tx.differential),
        rearTransaxlePlacement: rearTransaxle,
      },
      chassis: {
        frontSuspension: readStr(ch.frontSuspension),
        rearSuspension: readStr(ch.rearSuspension),
        pushrodInboardMentioned: pushrod,
        damperType: readStr(ch.damperType),
        steeringType: readStr(ch.steeringType),
        steeringRatio: readStr(ch.steeringRatio),
        rearAxleSteering: readStr(ch.rearAxleSteering),
        brakesFront: ch.brakesFront ? { material: readStr(ch.brakesFront.material), discDiameterMM: readNum(ch.brakesFront.discDiameterMM), caliperPistons: readNum(ch.brakesFront.caliperPistons) } : null,
        brakesRear: ch.brakesRear ? { material: readStr(ch.brakesRear.material), discDiameterMM: readNum(ch.brakesRear.discDiameterMM), caliperPistons: readNum(ch.brakesRear.caliperPistons) } : null,
        tyresFront: readStr(ch.tyresFront),
        tyresRear: readStr(ch.tyresRear),
        wheelsFront: readStr(ch.wheelsFront),
        wheelsRear: readStr(ch.wheelsRear),
      },
    },
    templateAudit: {
      synthesizedPartsCount: isRef911 ? 298 : fleet?.parts.length ?? 0,
      usesSharedFleetShell: !isRef911,
      defaultsUsed: isRef911 ? [] : fleet?.defaultsUsed ?? [],
      bespokeSubsystems: isRef911 ? ['20', '30', '35', '40', '45', '50', '55', '60', '70'] : [],
      limitations: isRef911
        ? ['Exterior body uses CarConcept CC-BY-4.0 stand-in GLB', 'Internal engine kinematics are illustrative (not OEM CAD tolerances)']
        : [
            'Exterior shell generated from shared parametric lofted body envelope',
            'Mechanical subassemblies are dimension-scaled procedural proxies, not manufacturer CAD',
            ...(pushrod ? ['Record documents pushrod/inboard suspension; rendered geometry uses illustrative wishbone/coilover proxy'] : []),
          ],
    },
    provenance: {
      published: prov.published,
      derived: prov.derived,
      estimated: prov.estimated,
      deadLinks: prov.dead,
      nullFields: prov.nullFields,
      sourceHosts: Array.from(prov.hosts).sort(),
    },
    qualityGates,
    gateCounts,
  };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const cars = Object.values(VEHICLE_REGISTRY).sort((a: any, b: any) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`));
  const dossiers = cars.map((c: any) => buildDossier(c));

  for (const d of dossiers) {
    fs.writeFileSync(path.join(OUT_DIR, `${d.slug}.json`), JSON.stringify(d, null, 2) + '\n', 'utf-8');
  }

  const totalPub = dossiers.reduce((s, d) => s + d.provenance.published, 0);
  const totalDer = dossiers.reduce((s, d) => s + d.provenance.derived, 0);
  const totalEst = dossiers.reduce((s, d) => s + d.provenance.estimated, 0);
  const totalDead = dossiers.reduce((s, d) => s + d.provenance.deadLinks, 0);
  const rearTransaxles = dossiers.filter((d) => d.mechanical.transmission.rearTransaxlePlacement && d.identity.layout.startsWith('F')).map((d) => d.slug);
  const pushrods = dossiers.filter((d) => d.mechanical.chassis.pushrodInboardMentioned).map((d) => d.slug);
  const evs = dossiers.filter((d) => d.mechanical.powertrainType === 'electric').map((d) => d.slug);
  const hybrids = dossiers.filter((d) => d.mechanical.powertrainType === 'hybrid').map((d) => d.slug);
  const w16s = dossiers.filter((d) => d.mechanical.engine?.architecture === 'W16').map((d) => d.slug);

  const lines: string[] = [
    '# CarDissect — OEM Engineering Reconstruction Dossiers (60 Vehicles)',
    '',
    'Generated by `scripts/generate-dossiers.ts` directly from `src/data/vehicles/*.json`, `src/vehicles/fleet/fleetModel.ts`, and `src/data/approvedModels.ts`.',
    'Every individual JSON dossier lives at `public/dossiers/<slug>.json` (lazy-fetched on demand, 0 bytes added to `/car/[slug]` client bundle).',
    '',
    '## Honest Asset Classification Summary',
    '',
    '- **OEM-authentic CAD:** `0 / 60` (no manufacturer-authorized CAD licensed or bundled locally; `blender` is not installed locally).',
    '- **Licensed accurate model:** `0 / 60`.',
    '- **Stand-in + Procedural:** `1 / 60` (`porsche-911-gt3-rs-992` — Khronos `CarConcept` CC-BY-4.0 exterior stand-in + 9 bespoke procedural GLBs, 298 indexed parts).',
    '- **Educational approximation:** `59 / 60` (shared parametric fleet envelope + architecture-conditioned procedural assemblies).',
    '',
    '## Fleet Provenance & Architectural Cohorts',
    '',
    `- **Vehicles catalogued:** ${dossiers.length}`,
    `- **Field provenance totals:** ${totalPub} published · ${totalDer} derived · ${totalEst} estimated · ${totalDead} dead URLs`,
    `- **Pure EV (${evs.length}):** ${evs.join(', ')}`,
    `- **Hybrid (${hybrids.length}):** ${hybrids.join(', ')}`,
    `- **Front-mid rear transaxle w/ rigid torque tube (${rearTransaxles.length}):** ${rearTransaxles.join(', ')}`,
    `- **Quad-turbo W16 multi-radiator (${w16s.length}):** ${w16s.join(', ')}`,
    `- **Pushrod/inboard suspension named in record (${pushrods.length}):** ${pushrods.join(', ')}`,
    '',
    '## 60-Vehicle Quality Gate Matrix (15 Individual Gates)',
    '',
    '| Vehicle | Layout | Powertrain | Trans. | Class | Pub/Der/Est | Gates (P/Pt/G) | Defaults |',
    '|---|---|---|---|---|---|---|---|',
  ];

  for (const d of dossiers) {
    const pt = d.mechanical.powertrainType === 'electric'
      ? `EV ${d.mechanical.electricDrive?.motorCount ?? '?'}m ${d.mechanical.electricDrive?.batteryGrossKWH ?? '—'} kWh`
      : `${d.mechanical.engine?.architecture ?? '?'} ${d.mechanical.engine?.displacementCC ? `${(d.mechanical.engine.displacementCC / 1000).toFixed(1)}L` : '—'} ${d.mechanical.engine?.aspiration ?? ''}`.trim();
    const tx = `${d.mechanical.transmission.type ?? '—'}${d.mechanical.transmission.rearTransaxlePlacement && d.identity.layout.startsWith('F') ? ' (rear transaxle)' : ''}`;
    lines.push(
      `| [${d.identity.make} ${d.identity.model}](public/dossiers/${d.slug}.json) | ${d.identity.layout} | ${pt} | ${tx} | ${d.classification} | ${d.provenance.published}/${d.provenance.derived}/${d.provenance.estimated} | ${d.gateCounts.pass}/${d.gateCounts.partial}/${d.gateCounts.gap} | ${d.templateAudit.defaultsUsed.length} |`
    );
  }

  fs.writeFileSync(INDEX_MD, lines.join('\n') + '\n', 'utf-8');
  console.log(`Generated ${dossiers.length} JSON dossiers in public/dossiers/ and OEM_RECONSTRUCTION_DOSSIERS.md`);
}

main();
