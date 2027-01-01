/**
 * How each car is dressed: a paint that suits it, the finish of its wheels and how their spokes run.
 * Chosen by eye. It is not a claim about a factory colour or a wheel option; the garage and about pages say so.
 */
export type SpokeStyle = 'straight' | 'twin' | 'split' | 'swept';
type RimFinish = 'dark' | 'graphite' | 'silver' | 'bronze' | 'pale';

const RIM_TONES: Record<RimFinish, string> = { dark: '#2E2D2A', graphite: '#454340', silver: '#7C7A75', bronze: '#6B5230', pale: '#A5A29B' };

const STYLES: Record<string, [paint: string, rim: RimFinish, spokes: SpokeStyle]> = {
  'aston-martin-dbx707': ['#0A407C', 'graphite', 'twin'],
  'aston-martin-one-77': ['#6F8CA3', 'silver', 'split'],
  'aston-martin-valkyrie': ['#044833', 'dark', 'twin'],
  'aston-martin-vanquish-2025': ['#5B131D', 'graphite', 'split'],
  'bentley-continental-gt-speed': ['#0A402F', 'graphite', 'twin'],
  'bentley-flying-spur-speed': ['#21385B', 'silver', 'straight'],
  'bugatti-chiron-super-sport': ['#0D4686', 'graphite', 'split'],
  'bugatti-eb110-super-sport': ['#062F84', 'silver', 'straight'],
  'bugatti-tourbillon': ['#0C5974', 'silver', 'swept'],
  'bugatti-veyron-16-4': ['#78090B', 'silver', 'split'],
  'chevrolet-corvette-zr1-c8': ['#A54400', 'dark', 'split'],
  'ferrari-12cilindri': ['#B5870B', 'silver', 'split'],
  'ferrari-288-gto': ['#8C0500', 'silver', 'straight'],
  'ferrari-296-gtb': ['#900500', 'graphite', 'split'],
  'ferrari-458-speciale': ['#08317B', 'dark', 'twin'],
  'ferrari-f40': ['#950600', 'silver', 'straight'],
  'ferrari-f80': ['#860300', 'dark', 'swept'],
  'ferrari-laferrari': ['#9A0400', 'dark', 'split'],
  'ferrari-purosangue': ['#570308', 'graphite', 'swept'],
  'ferrari-sf90-stradale': ['#8D0400', 'graphite', 'twin'],
  'ford-gt-2017': ['#063788', 'silver', 'twin'],
  'ford-gt40-mk2': ['#6FA3C4', 'bronze', 'straight'],
  'gordon-murray-t50': ['#DAD8D1', 'graphite', 'straight'],
  'jaguar-xj220': ['#53707F', 'silver', 'straight'],
  'koenigsegg-jesko': ['#AF4000', 'dark', 'swept'],
  'lamborghini-huracan-sto': ['#175F9E', 'dark', 'split'],
  'lamborghini-miura-p400sv': ['#769710', 'bronze', 'straight'],
  'lamborghini-revuelto': ['#B24300', 'dark', 'split'],
  'lamborghini-urus-performante': ['#B28800', 'dark', 'split'],
  'lexus-lfa': ['#E4E2DA', 'graphite', 'twin'],
  'maserati-mc20': ['#DCE0DE', 'graphite', 'split'],
  'mclaren-675lt': ['#AEB4B6', 'dark', 'twin'],
  'mclaren-750s': ['#126F90', 'dark', 'split'],
  'mclaren-artura': ['#648F14', 'dark', 'twin'],
  'mclaren-f1': ['#8F979B', 'graphite', 'straight'],
  'mclaren-f1-gtr': ['#4B5054', 'silver', 'split'],
  'mclaren-p1': ['#B88300', 'dark', 'twin'],
  'mclaren-w1': ['#B74C00', 'dark', 'swept'],
  'mercedes-amg-one': ['#9AA0A4', 'dark', 'split'],
  'mercedes-amg-sl-63-e-perf': ['#770606', 'graphite', 'split'],
  'mercedes-benz-300-sl': ['#B0B4B5', 'silver', 'straight'],
  'mercedes-benz-clk-gtr': ['#A2A8AB', 'silver', 'twin'],
  'mercedes-maybach-s-680': ['#3C2328', 'silver', 'straight'],
  'nissan-r390-gt1': ['#830304', 'silver', 'split'],
  'pagani-huayra-bc': ['#780210', 'graphite', 'twin'],
  'pagani-utopia': ['#784527', 'silver', 'swept'],
  'pagani-zonda-cinque': ['#E2E0DA', 'dark', 'twin'],
  'porsche-911-gt1-strassenversion': ['#E2E1DB', 'silver', 'split'],
  'porsche-911-gt3-rs-4-0-997': ['#E2E1DB', 'graphite', 'straight'],
  'porsche-917k': ['#940300', 'graphite', 'straight'],
  'porsche-918-spyder': ['#A9AFB2', 'graphite', 'straight'],
  'porsche-959': ['#B2B7B8', 'silver', 'straight'],
  'porsche-carrera-gt': ['#858C91', 'silver', 'straight'],
  'porsche-taycan-turbo-gt': ['#5E5990', 'graphite', 'split'],
  'rimac-nevera': ['#30799E', 'dark', 'swept'],
  'rolls-royce-phantom-viii': ['#132442', 'silver', 'straight'],
  'rolls-royce-spectre': ['#7C8248', 'silver', 'straight'],
  'sauber-mercedes-c9': ['#A9AEB0', 'bronze', 'straight'],
  'toyota-gt-one-ts020': ['#9E0400', 'pale', 'split'],
};
const PLAIN: (typeof STYLES)[string] = ['#3F4144', 'dark', 'straight'];

const styleOf = (slug: unknown) => STYLES[String(slug)] ?? PLAIN;
export const STYLED_CARS = Object.keys(STYLES);
export const fleetPaint = (slug: unknown): string => styleOf(slug)[0];
export const rimTone = (slug: unknown): string => RIM_TONES[styleOf(slug)[1]];
export const spokeStyle = (slug: unknown): SpokeStyle => styleOf(slug)[2];
