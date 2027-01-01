/**
 * How each car's cabin is dressed: colours, trim, wheel, instruments, vents and gear lever.
 * Chosen by eye to suit the car and its era. Like the layout around it, this is an illustration and not a copy of the real cabin.
 */
export type WheelKind = 'vintage' | 'sport' | 'flat' | 'yoke' | 'grand';
export type DialKind = 'vintage' | 'analog' | 'screen' | 'race' | 'grand';
export type TrimKind = 'carbon' | 'wood' | 'metal' | 'gloss' | 'paint';
export type ScreenKind = 'none' | 'wide' | 'tall';
/** Shape of the dashboard. */
export type DashForm = 'soft' | 'low' | 'grand' | 'classic' | 'race';
export type LeverKind = 'gate' | 'stick' | 'rocker' | 'race';

export interface CockpitStyle {
  /** Dashboard top, door tops and wheel rim. */
  upper: string;
  /** Lower dashboard, doors and tunnel. */
  lower: string;
  hide: string;
  /** Roof lining and pillars. */
  lining: string;
  accent: string;
  stitch: string;
  trim: TrimKind;
  wheel: WheelKind;
  dials: DialKind;
  screen: ScreenKind;
  vents: 'round' | 'slim';
  lever: LeverKind;
  form: DashForm;
}

const HIDES = {
  black: ['#1d1c1b', '#242220', '#211f1d', '#2b2826'],
  tan: ['#4a3423', '#5d4735', '#644d3b', '#705743'],
  cream: ['#6b5d4b', '#9c8f7a', '#a89b86', '#b3a792'],
  oxblood: ['#33201d', '#3b2421', '#462925', '#502f2a'],
  navy: ['#212935', '#262c36', '#2b323d', '#343c49'],
  grey: ['#3d3d3d', '#454340', '#4b4946', '#575450'],
  green: ['#1c3226', '#2b372f', '#303d34', '#3a4a3f'],
  alcantara: ['#232221', '#1e1d1c', '#2a2827', '#383533'],
} as const;
type Hide = keyof typeof HIDES;
const LININGS: Record<Hide, string> = { black: '#33302d', tan: '#463c32', cream: '#82786a', oxblood: '#322d2b', navy: '#31333a', grey: '#45423f', green: '#353a35', alcantara: '#2f2d2b' };

const make = (hide: Hide, stitch: string, trim: TrimKind, wheel: WheelKind, dials: DialKind, screen: ScreenKind, vents: 'round' | 'slim', lever: LeverKind): CockpitStyle => {
  const [upper, lower, seat, accent] = HIDES[hide];
  const form: DashForm = dials === 'vintage' ? 'classic' : lever === 'race' ? 'race' : wheel === 'grand' ? 'grand' : wheel === 'yoke' || screen === 'tall' || (hide === 'alcantara' && dials === 'screen') ? 'low' : 'soft';
  return { form, lining: LININGS[hide], upper, lower, hide: seat, accent, stitch, trim, wheel, dials, screen, vents, lever };
};

const IVORY = '#b9b09c';
const RUST = '#8a5430';
const SILVER = '#8d8d8a';

const STYLES: Record<string, CockpitStyle> = {
  'aston-martin-dbx707': make('navy', IVORY, 'gloss', 'flat', 'screen', 'wide', 'slim', 'rocker'),
  'aston-martin-one-77': make('tan', IVORY, 'metal', 'sport', 'analog', 'none', 'round', 'rocker'),
  'aston-martin-valkyrie': make('alcantara', SILVER, 'carbon', 'yoke', 'race', 'none', 'slim', 'race'),
  'aston-martin-vanquish-2025': make('oxblood', IVORY, 'carbon', 'flat', 'screen', 'wide', 'slim', 'rocker'),
  'bentley-continental-gt-speed': make('green', IVORY, 'wood', 'grand', 'screen', 'wide', 'round', 'stick'),
  'bentley-flying-spur-speed': make('cream', RUST, 'wood', 'grand', 'screen', 'wide', 'round', 'stick'),
  'bugatti-chiron-super-sport': make('navy', IVORY, 'metal', 'flat', 'analog', 'none', 'slim', 'stick'),
  'bugatti-eb110-super-sport': make('grey', IVORY, 'wood', 'sport', 'analog', 'none', 'slim', 'gate'),
  'bugatti-tourbillon': make('tan', IVORY, 'metal', 'flat', 'analog', 'none', 'slim', 'rocker'),
  'bugatti-veyron-16-4': make('tan', IVORY, 'metal', 'sport', 'analog', 'none', 'round', 'stick'),
  'chevrolet-corvette-zr1-c8': make('black', RUST, 'carbon', 'flat', 'screen', 'wide', 'slim', 'rocker'),
  'ferrari-12cilindri': make('tan', IVORY, 'gloss', 'flat', 'screen', 'wide', 'round', 'gate'),
  'ferrari-288-gto': make('black', IVORY, 'metal', 'vintage', 'analog', 'none', 'slim', 'gate'),
  'ferrari-296-gtb': make('tan', IVORY, 'carbon', 'flat', 'screen', 'none', 'round', 'gate'),
  'ferrari-458-speciale': make('alcantara', IVORY, 'carbon', 'flat', 'analog', 'none', 'round', 'rocker'),
  'ferrari-f40': make('oxblood', SILVER, 'carbon', 'vintage', 'analog', 'none', 'slim', 'gate'),
  'ferrari-f80': make('alcantara', IVORY, 'carbon', 'yoke', 'screen', 'none', 'slim', 'rocker'),
  'ferrari-laferrari': make('oxblood', SILVER, 'carbon', 'yoke', 'screen', 'none', 'round', 'rocker'),
  'ferrari-purosangue': make('cream', RUST, 'gloss', 'flat', 'screen', 'none', 'round', 'gate'),
  'ferrari-sf90-stradale': make('black', IVORY, 'carbon', 'flat', 'screen', 'none', 'round', 'gate'),
  'ford-gt-2017': make('grey', SILVER, 'carbon', 'yoke', 'screen', 'wide', 'slim', 'rocker'),
  'ford-gt40-mk2': make('black', SILVER, 'metal', 'vintage', 'vintage', 'none', 'round', 'race'),
  'gordon-murray-t50': make('grey', RUST, 'metal', 'sport', 'analog', 'none', 'slim', 'stick'),
  'jaguar-xj220': make('cream', IVORY, 'gloss', 'sport', 'analog', 'none', 'round', 'stick'),
  'koenigsegg-jesko': make('alcantara', RUST, 'carbon', 'flat', 'screen', 'tall', 'slim', 'rocker'),
  'lamborghini-huracan-sto': make('navy', RUST, 'carbon', 'flat', 'screen', 'tall', 'slim', 'rocker'),
  'lamborghini-miura-p400sv': make('tan', IVORY, 'metal', 'vintage', 'vintage', 'none', 'round', 'gate'),
  'lamborghini-revuelto': make('black', RUST, 'carbon', 'flat', 'screen', 'tall', 'slim', 'rocker'),
  'lamborghini-urus-performante': make('black', IVORY, 'carbon', 'flat', 'screen', 'tall', 'slim', 'stick'),
  'lexus-lfa': make('oxblood', IVORY, 'metal', 'flat', 'analog', 'wide', 'slim', 'rocker'),
  'maserati-mc20': make('cream', IVORY, 'carbon', 'flat', 'screen', 'wide', 'slim', 'rocker'),
  'mclaren-675lt': make('alcantara', IVORY, 'carbon', 'sport', 'analog', 'tall', 'slim', 'rocker'),
  'mclaren-750s': make('navy', IVORY, 'carbon', 'flat', 'screen', 'tall', 'slim', 'rocker'),
  'mclaren-artura': make('grey', IVORY, 'gloss', 'flat', 'screen', 'tall', 'slim', 'rocker'),
  'mclaren-f1': make('cream', RUST, 'carbon', 'sport', 'analog', 'none', 'slim', 'stick'),
  'mclaren-f1-gtr': make('alcantara', SILVER, 'carbon', 'flat', 'race', 'none', 'slim', 'race'),
  'mclaren-p1': make('grey', RUST, 'carbon', 'flat', 'screen', 'tall', 'slim', 'rocker'),
  'mclaren-w1': make('alcantara', RUST, 'carbon', 'yoke', 'screen', 'tall', 'slim', 'rocker'),
  'mercedes-amg-one': make('alcantara', SILVER, 'carbon', 'yoke', 'race', 'wide', 'slim', 'rocker'),
  'mercedes-amg-sl-63-e-perf': make('oxblood', IVORY, 'metal', 'flat', 'screen', 'tall', 'round', 'rocker'),
  'mercedes-benz-300-sl': make('tan', IVORY, 'paint', 'vintage', 'vintage', 'none', 'round', 'stick'),
  'mercedes-benz-clk-gtr': make('black', SILVER, 'carbon', 'sport', 'analog', 'none', 'round', 'rocker'),
  'mercedes-maybach-s-680': make('cream', RUST, 'wood', 'grand', 'grand', 'tall', 'round', 'rocker'),
  'nissan-r390-gt1': make('black', SILVER, 'carbon', 'sport', 'analog', 'none', 'round', 'stick'),
  'pagani-huayra-bc': make('tan', IVORY, 'metal', 'flat', 'analog', 'tall', 'round', 'gate'),
  'pagani-utopia': make('tan', IVORY, 'metal', 'sport', 'vintage', 'none', 'round', 'gate'),
  'pagani-zonda-cinque': make('oxblood', IVORY, 'carbon', 'flat', 'analog', 'none', 'round', 'rocker'),
  'porsche-911-gt1-strassenversion': make('grey', SILVER, 'gloss', 'sport', 'analog', 'none', 'slim', 'stick'),
  'porsche-911-gt3-rs-992': make('alcantara', RUST, 'carbon', 'flat', 'analog', 'tall', 'slim', 'rocker'),
  'porsche-911-gt3-rs-4-0-997': make('alcantara', SILVER, 'carbon', 'sport', 'analog', 'wide', 'slim', 'stick'),
  'porsche-917k': make('black', SILVER, 'metal', 'vintage', 'vintage', 'none', 'round', 'race'),
  'porsche-918-spyder': make('black', IVORY, 'carbon', 'flat', 'analog', 'tall', 'slim', 'rocker'),
  'porsche-959': make('oxblood', IVORY, 'gloss', 'sport', 'analog', 'none', 'slim', 'stick'),
  'porsche-carrera-gt': make('grey', IVORY, 'metal', 'sport', 'analog', 'none', 'round', 'stick'),
  'porsche-taycan-turbo-gt': make('alcantara', IVORY, 'gloss', 'flat', 'screen', 'wide', 'slim', 'rocker'),
  'rimac-nevera': make('navy', IVORY, 'metal', 'flat', 'screen', 'tall', 'slim', 'rocker'),
  'rolls-royce-phantom-viii': make('cream', RUST, 'wood', 'grand', 'grand', 'wide', 'round', 'rocker'),
  'rolls-royce-spectre': make('cream', RUST, 'gloss', 'grand', 'grand', 'wide', 'round', 'rocker'),
  'sauber-mercedes-c9': make('black', SILVER, 'metal', 'sport', 'race', 'none', 'slim', 'race'),
  'toyota-gt-one-ts020': make('alcantara', SILVER, 'carbon', 'flat', 'race', 'none', 'slim', 'race'),
};
const PLAIN = make('black', IVORY, 'gloss', 'sport', 'screen', 'none', 'slim', 'stick');

export const cockpitStyle = (slug: unknown): CockpitStyle => STYLES[String(slug)] ?? PLAIN;
export const DRESSED_CABINS = Object.keys(STYLES);
