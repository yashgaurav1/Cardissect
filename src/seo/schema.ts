import type { SourcedNumber, VehicleRecord } from '../types/vehicle';
import { carName, carSummary, engineWords, lastChecked, proven } from '../utils/carFacts';
import { absolute, SITE, SITE_NAME } from './site';

type Json = Record<string, unknown>;
const ORG = { '@type': 'Organization', '@id': `${SITE}/#organization`, name: SITE_NAME, url: SITE };
const quantity = (f: SourcedNumber | null | undefined, unitCode: string): Json | undefined => {
  const ok = proven(f);
  return ok ? { '@type': 'QuantitativeValue', value: ok.value, unitCode } : undefined;
};
/** Leaves out every field we cannot prove, so none is published empty. */
const filled = (o: Json): Json => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));

const trail = (...steps: [string, string][]): Json => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(path) })),
});

function car(v: VehicleRecord): Json {
  const { engine: e, electricDrive: ev, performance: p, dimensions: d, mass } = v;
  const engine = e && filled({
    '@type': 'EngineSpecification', name: engineWords(v), engineDisplacement: quantity(e.displacementCC, 'CMQ'),
    enginePower: quantity(e.peakPowerHP, 'BHP') ?? quantity(e.peakPowerKW, 'KWT'), torque: quantity(e.peakTorqueNM, 'NU'),
  });
  return filled({
    '@type': 'Car', '@id': `${absolute(`/car/${v.id}/specs`)}#car`, name: carName(v), description: carSummary(v), url: absolute(`/car/${v.id}/specs`), image: absolute(`/photos/${v.id}.webp`),
    manufacturer: { '@type': 'Organization', name: v.make }, model: v.model, vehicleModelDate: String(v.productionStart), vehicleEngine: engine || undefined,
    fuelType: e ? undefined : ev ? 'Electric' : undefined, speed: quantity(p?.topSpeedKMH, 'KMH'),
    accelerationTime: proven(p?.acceleration0to100KMH) ? { ...quantity(p?.acceleration0to100KMH, 'SEC'), valueReference: '0 to 100 km/h' } : undefined,
    weight: quantity(mass?.curbWeightDIN_KG, 'KGM') ?? quantity(mass?.dryWeightKG, 'KGM'), depth: quantity(d?.lengthMM, 'MMT'), width: quantity(d?.widthMM, 'MMT'), height: quantity(d?.heightMM, 'MMT'), wheelbase: quantity(d?.wheelbaseMM, 'MMT'),
  });
}

export const siteSchema = (description: string): Json => ({
  '@context': 'https://schema.org',
  '@graph': [ORG, { '@type': 'WebSite', '@id': `${SITE}/#website`, url: SITE, name: SITE_NAME, description, inLanguage: 'en-GB', publisher: { '@id': ORG['@id'] } }],
});

export const garageSchema = (cars: VehicleRecord[]): Json => ({
  '@context': 'https://schema.org',
  '@graph': [trail(['Home', '/'], ['Garage', '/garage']), {
    '@type': 'CollectionPage', url: absolute('/garage'), name: 'Garage', publisher: ORG,
    mainEntity: { '@type': 'ItemList', numberOfItems: cars.length, itemListElement: cars.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: carName(v), url: absolute(`/car/${v.id}`) })) },
  }],
});

/** The 3D page: what is on it is our own drawing, so that is what it says. */
export const modelSchema = (v: VehicleRecord, ownModel: boolean): Json => ({
  '@context': 'https://schema.org',
  '@graph': [trail(['Home', '/'], ['Garage', '/garage'], [carName(v), `/car/${v.id}`]), {
    '@type': 'WebPage', url: absolute(`/car/${v.id}`), name: `${carName(v)} in 3D`, inLanguage: 'en-GB', publisher: ORG,
    about: { '@id': `${absolute(`/car/${v.id}/specs`)}#car` },
    ...(ownModel ? { mainEntity: { '@type': '3DModel', name: `${carName(v)}, 3D model`, description: 'Drawn by eye to the dimensions in the car\u2019s record. Not manufacturer CAD.', image: absolute(`/photos/${v.id}.webp`), creator: { '@id': ORG['@id'] } } } : {}),
  }],
});

export const specsSchema = (v: VehicleRecord, sources: string[]): Json => ({
  '@context': 'https://schema.org',
  '@graph': [trail(['Home', '/'], ['Garage', '/garage'], [carName(v), `/car/${v.id}`], ['Specifications', `/car/${v.id}/specs`]), filled({
    '@type': 'WebPage', url: absolute(`/car/${v.id}/specs`), name: `${carName(v)} specifications`, inLanguage: 'en-GB', publisher: ORG, dateModified: lastChecked(v), mainEntity: car(v), citation: sources.length ? sources : undefined,
  })],
});
