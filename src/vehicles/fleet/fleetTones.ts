import type { FleetPart } from './fleetTypes';

/** Neutral material tones, so parts read as what they are made of. Paint stays the only saturated colour. */
const ALUMINIUM = '#B7B3AA';
const STEEL = '#8C8D8D';
const DARK_STEEL = '#5C5C5B';
const BLACK = '#2A2927';
const RUBBER = '#1F1E1C';

const NAME_TONES: [RegExp, string][] = [
  [/orange|high-voltage.*harness|cooling busbar/i, '#9A6237'], // safety colour of high-voltage cable, muted
  [/serpentine.*belt|harness|hose|wiring/i, RUBBER],
  [/oil filler cap/i, '#9E8255'], // muted anodized bronze cap accent
  [/intake runner|charge pipe/i, ALUMINIUM],
  [/fuel rail/i, STEEL],
  [/cam cover|plenum|timing cover|ignition coil|air duct/i, BLACK],
  [/piston,|^piston/i, '#D0CCC3'],
  [/connecting rod|crankshaft|camshaft|flywheel|clutch|gear pair|drive shaft|propeller|output shaft/i, STEEL],
  [/manifold|silencer|tailpipe|exhaust|catalytic/i, '#A69787'],
  [/turbo/i, '#77726B'],
  [/mount|pedal/i, DARK_STEEL],
];
const SHAPE_TONES: Partial<Record<FleetPart['shape']['kind'], string>> = {
  spring: '#3B3A38', disc: '#ABA8A1', caliper: '#7D7870', rim: '#2E2D2A', radiator: '#34322F', seat: '#3A322B', ring: RUBBER, dash: '#2B2723', upright: ALUMINIUM,
};
const SYSTEM_TONES: Record<string, string> = {
  '10': '#6E6B66', '20': ALUMINIUM, '25': '#5F6466', '30': '#A7A49C', '35': '#A1968A', '40': '#8A8781', '45': DARK_STEEL, '50': DARK_STEEL,
  '60': '#4E4D4A', '65': '#191816', '70': '#4A4743', '75': '#3E4244', '80': '#332D27', '85': '#565551',
};

export function partTone(p: FleetPart): string {
  if (p.tone) return p.tone;
  if (p.system === '80') return SHAPE_TONES[p.shape.kind] ?? SYSTEM_TONES['80'];
  const base = p.baseName ?? p.name;
  return NAME_TONES.find(([re]) => re.test(base))?.[1] ?? SHAPE_TONES[p.shape.kind] ?? SYSTEM_TONES[p.system] ?? DARK_STEEL;
}
