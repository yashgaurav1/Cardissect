import type { FleetPart, Rec } from './fleetTypes';

/**
 * The illustrative layout starts from the parts a modern car has. This takes out, or renames, what a car
 * of the record's production year or gearbox type would not have carried. A part the record itself names
 * always stays (the 959 and EB110 list ABS). The years are cautious cut-offs for the drawing, not claims
 * about one car: the site labels these layouts illustrative.
 */
export function applyPeriod(parts: FleetPart[], record: Rec): void {
  const year = typeof record.productionStart === 'number' ? record.productionStart : 2020;
  const tree: Rec[] = Array.isArray(record.partsTree) ? record.partsTree : [];
  const listed = tree.map((p) => `${p.name ?? ''}`).join(' | ');
  const manual = record.transmission?.type === 'Manual';
  const drums = /\bdrum brakes?\b/i.test(listed);

  const gone: [boolean, RegExp][] = [
    [year < 2000 && !/touch|infotainment/i.test(listed), /^Central display$/],
    [year < 2000, /^Body control module$/],
    [year < 1980, /^Engine control unit$/],
    [manual, /^Transmission control unit$/],
    [year < 1996 && !/\babs\b/i.test(listed), /^ABS and stability control unit$/],
    [year < 1975, /^Air-conditioning compressor$/],
    [drums, /^Brake caliper/],
  ];
  const keep = parts.filter((p) => !gone.some(([applies, name]) => applies && name.test(p.name)));
  parts.splice(0, parts.length, ...keep);

  for (const p of parts) {
    if (year < 2000 && p.name === 'Instrument cluster display') p.name = 'Instrument cluster';
    if (year < 1996 && p.name === 'ABS and stability control unit') p.name = 'ABS unit';
    if (year < 1975 && p.name === 'Heater and air-conditioning unit') p.name = 'Heater unit';
    if (year < 1960 && p.name === 'Alternator') p.name = 'Generator (dynamo)';
    // One distributor and a lead to each plug, before coils sat on the plugs
    if (year < 1990 && p.name.startsWith('Ignition coil')) {
      p.name = p.name.replace('Ignition coil', 'Spark plug and lead');
      p.id = p.id.replace('ignition-coil', 'spark-plug');
    }
    if (year < 1990 && p.name.startsWith('Catalytic converter')) {
      p.name = p.name.replace('Catalytic converter', 'Front exhaust pipe');
      p.id = p.id.replace('catalytic-converter', 'front-exhaust-pipe');
      p.assembly = 'Pipework';
      p.shape = { kind: 'tube', pts: [[0, 0, -0.16], [0, 0, 0], [0, 0, 0.16]], r: 0.032 };
    }
    if (drums && p.shape.kind === 'disc' && p.system === '50') {
      p.name = p.name.replace('Brake disc', 'Brake drum');
      p.id = p.id.replace('brake-disc', 'brake-drum');
      p.shape = { ...p.shape, t: 0.07 };
    }
  }
}
