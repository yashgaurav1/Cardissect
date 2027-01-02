import type { SourcedNumber, VehicleRecord } from '../types/vehicle';
import { layoutWords } from './layoutWords';
import { safeHostname } from './url';

/** One sentence a reader, a search engine or an assistant can quote, and the pages its figures were found on. */
export interface Answer { question: string; answer: string; sources: { host: string; url: string }[] }

/** A figure may be quoted only if it was published and was found on the page it cites. */
export const proven = (f: SourcedNumber | null | undefined): SourcedNumber | null =>
  f?.value != null && f.confidence === 'published' && f.figureFound === true && f.source ? f : null;

const n = (x: number) => x.toLocaleString('en-GB');
const mph = (kmh: number) => Math.round(kmh * 0.621371);
const list = (parts: string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const article = (t: string) => (/^(8|11|18|[aeiou])/i.test(t) ? 'an' : 'a');

export const carName = (v: VehicleRecord) => `${v.make} ${v.model}`;

/** "twin-turbo 2.9 litre V8", with the size only when it is proven. */
export function engineWords(v: VehicleRecord): string | null {
  if (!v.engine) return null;
  const cc = proven(v.engine.displacementCC)?.value;
  const shape = v.engine.architecture.replace(/^Flat-6$/, 'flat-six').replace(/^I6$/, 'straight-six');
  return [v.engine.aspiration.replace(/_/g, ' ').toLowerCase(), cc && `${(cc / 1000).toFixed(1)} litre`, shape].filter(Boolean).join(' ');
}

/** What the car is, in one sentence that holds no unproven number. */
export function carSummary(v: VehicleRecord): string {
  const engine = engineWords(v);
  const layout = lower(layoutWords(v.layout, !!engine) ?? 'road');
  const years = v.productionEnd === v.productionStart ? `built in ${v.productionStart}` : v.productionEnd ? `built from ${v.productionStart} to ${v.productionEnd}` : `introduced in ${v.productionStart}`;
  if (!engine) return `The ${carName(v)} is an electric car with ${layout}, ${years}.`;
  return `The ${carName(v)} is a ${layout} car with ${article(engine)} ${engine}${v.electricDrive ? ' and electric drive' : ''}, ${years}.`;
}

/** The questions people ask about a car, answered only where the figures are proven. */
export function carAnswers(v: VehicleRecord): Answer[] {
  const name = carName(v);
  const { performance: p, engine: e, electricDrive: ev, mass, dimensions: d } = v;
  const out: Answer[] = [];
  const add = (question: string, lead: string, parts: [SourcedNumber | null, (x: number) => string][]) => {
    const held = parts.filter((x): x is [SourcedNumber, (x: number) => string] => !!x[0]);
    if (!held.length) return;
    const urls = Array.from(new Set(held.map(([f]) => f.source as string)));
    out.push({ question, answer: `${lead} ${list(held.map(([f, say]) => say(f.value as number)))}.`, sources: urls.map((url) => ({ url, host: safeHostname(url) })) });
  };
  add(`How fast is the ${name}?`, `The ${name}`, [
    [proven(p?.topSpeedKMH), (x) => `reaches ${n(x)} km/h (${mph(x)} mph)`],
    [proven(p?.acceleration0to100KMH), (x) => `takes ${x} seconds from 0 to 100 km/h`],
    [proven(p?.acceleration0to200KMH), (x) => `${proven(p?.acceleration0to100KMH) ? '' : 'takes '}${x} seconds from 0 to 200 km/h`],
  ]);
  // A hybrid has two outputs: the whole car's, and the engine's alone. They are never run together.
  const whole = e && ev ? proven(ev.combinedOutputPowerKW) : null;
  const hp = whole && proven(e?.peakPowerKW) ? null : proven(e?.peakPowerHP);
  const from = e && ev && !whole ? `Without its electric motors, the ${name} makes` : `The ${name} makes`;
  add(`How much power does the ${name} have?`, from, [
    [whole, (x) => `${n(x)} kW with its electric motors`],
    [hp ?? proven(e?.peakPowerKW), (x) => `${n(x)} ${hp ? 'hp' : 'kW'}${whole ? ' from the engine alone' : ''}`],
    [whole ? null : proven(e?.peakTorqueNM), (x) => `${n(x)} Nm of torque`],
    [e ? null : proven(ev?.combinedOutputPowerKW), (x) => `${n(x)} kW`],
  ]);
  const cc = proven(e?.displacementCC);
  if (cc) add(`What engine is in the ${name}?`, `The ${name} has`, [
    [cc, (x) => { const w = `${e!.aspiration.replace(/_/g, ' ').toLowerCase()} ${e!.architecture.replace(/^Flat-6$/, 'flat-six').replace(/^I6$/, 'straight-six')}`; return `${article(w)} ${w} of ${n(x)} cc`; }],
    [proven(e?.redlineRPM), (x) => `a redline of ${n(x)} rpm`],
  ]);
  add(`How big is the battery in the ${name}?`, `The ${name} carries`, [[proven(ev?.batteryGrossKWH), (x) => `${article(String(x))} ${x} kWh battery`]]);
  add(`How much does the ${name} weigh?`, `The ${name} weighs`, [
    [proven(mass?.curbWeightDIN_KG), (x) => `${n(x)} kg ready to drive`],
    [proven(mass?.dryWeightKG), (x) => `${n(x)} kg dry`],
  ]);
  add(`How big is the ${name}?`, `The ${name} measures`, [
    [proven(d?.lengthMM), (x) => `${n(x)} mm in length`], [proven(d?.widthMM), (x) => `${n(x)} mm in width`],
    [proven(d?.heightMM), (x) => `${n(x)} mm in height`], [proven(d?.wheelbaseMM), (x) => `${n(x)} mm between its axles`],
  ]);
  return out;
}

/** The few proven figures worth a place in a page title or description. */
export function headlineFigures(v: VehicleRecord): string[] {
  const { performance: p, engine: e, electricDrive: ev, mass } = v;
  const say = (f: SourcedNumber | null | undefined, unit: string, before = '') => { const ok = proven(f); return ok ? `${before}${n(ok.value as number)} ${unit}` : null; };
  return [
    ev ? say(ev.combinedOutputPowerKW, 'kW') : say(e?.peakPowerHP, 'hp') ?? say(e?.peakPowerKW, 'kW'),
    say(p?.topSpeedKMH, 'km/h'), say(p?.acceleration0to100KMH, 's', '0 to 100 km/h in '), say(mass?.curbWeightDIN_KG, 'kg') ?? say(mass?.dryWeightKG, 'kg dry'),
  ].filter((x): x is string => !!x);
}

/** The day a figure of this record was last checked. */
export function lastChecked(v: VehicleRecord): string | undefined {
  return (JSON.stringify(v).match(/"checkedAt":"(\d{4}-\d\d-\d\d)/g) ?? []).map((m) => m.slice(-10)).sort().pop();
}

/** Three cars of other makers from the nearest years. */
export function contemporaries(v: VehicleRecord, all: VehicleRecord[]): VehicleRecord[] {
  const near = all.filter((o) => o.make !== v.make).sort((a, b) => Math.abs(a.productionStart - v.productionStart) - Math.abs(b.productionStart - v.productionStart) || a.id.localeCompare(b.id));
  const out: VehicleRecord[] = [];
  for (const c of near) if (out.length < 3 && !out.some((o) => o.make === c.make)) out.push(c);
  return out;
}
