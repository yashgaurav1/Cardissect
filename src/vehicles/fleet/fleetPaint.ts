/**
 * Illustrative paint: the marque's traditional international racing colour, in a deep studio shade.
 * It is not a claim about a car's factory colour; the garage page says so.
 */
export const RACING_COLOURS = {
  italy: '#7A1713',
  britain: '#143C2C',
  germany: '#8B9096',
  france: '#1F4E86',
  usa: '#1C3159',
  japan: '#EEEBE3',
  sweden: '#2A5575',
  none: '#3F4144',
} as const;

const MARQUE: Record<string, keyof typeof RACING_COLOURS> = {
  Ferrari: 'italy', Lamborghini: 'italy', Maserati: 'italy', Pagani: 'italy',
  'Aston Martin': 'britain', Bentley: 'britain', 'Gordon Murray Automotive': 'britain', Jaguar: 'britain', McLaren: 'britain', 'Rolls-Royce': 'britain',
  Porsche: 'germany', 'Mercedes-AMG': 'germany', 'Mercedes-Benz': 'germany', 'Mercedes-Maybach': 'germany', 'Sauber-Mercedes': 'germany',
  Bugatti: 'france',
  Chevrolet: 'usa', Ford: 'usa',
  Lexus: 'japan', Nissan: 'japan', Toyota: 'japan',
  Koenigsegg: 'sweden',
};

export function fleetPaint(make: unknown): string {
  return RACING_COLOURS[MARQUE[String(make)] ?? 'none'];
}
