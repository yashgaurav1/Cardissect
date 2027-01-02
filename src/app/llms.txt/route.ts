import { VEHICLE_REGISTRY } from '../../data/vehicleRegistry';
import type { VehicleRecord } from '../../types/vehicle';
import { absolute } from '../../seo/site';
import { carAnswers, carName, carSummary } from '../../utils/carFacts';

export const dynamic = 'force-static';

/** A plain text guide to the site for AI assistants: what each page holds, and the facts that may be quoted. */
export function GET() {
  const cars = Object.values(VEHICLE_REGISTRY) as unknown as VehicleRecord[];
  const lines = cars.map((v) => `- [${carName(v)}](${absolute(`/car/${v.id}/specs`)}): ${[carSummary(v), ...carAnswers(v).map((a) => `${a.answer} (${a.sources.map((s) => s.host).join(', ')})`)].join(' ')}`);
  const text = `# Car Dissect

> ${cars.length} cars in 3D, from the bodywork to the valves, with a record of specifications that shows where each figure comes from.

Every figure is marked published, derived or estimated. The figures below were each found on the page named beside them. The 3D models are our own drawings, made by eye to recorded dimensions. They are not manufacturer CAD and are not evidence of a car's exact shape.

## Pages

- [Garage](${absolute('/garage')}): all the cars
- [Side by side](${absolute('/compare')}): five engineering choices compared
- [Part codes](${absolute('/coding-system')}): how each part is numbered
- [About](${absolute('/about')}): how the models are made and where the figures come from

## Cars

${lines.join('\n')}
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
