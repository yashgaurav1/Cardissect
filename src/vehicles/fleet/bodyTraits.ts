import type { Rec } from './fleetTypes';

/** Side profile. Lengths are shares of overall length, heights shares of (roof height - ground clearance). */
export interface Profile {
  nose: [number, number]; // height at the leading edge, and 0.12 m behind it
  fender: number;
  cowl: [number, number]; // position, height
  roofFront: number; // roof start, behind the cowl
  roofRear: [number, number]; // roof end from the tail, height
  haunch: number | null; // height over the rear axle, where the roof has already ended
  deck: [number, number]; // decklid break from the tail, height
  tail: number;
  rearGlass: number; // share of roof end to deck covered by the rear window
}

export type Lamp = 'strip' | 'slit' | 'tall' | 'oval' | 'twin' | 'popup' | 'round-face' | 'bar-face';
export type TailLamp = 'block' | 'slim' | 'bar' | 'round' | 'round2' | 'tall';
export type Grille = 'wide' | 'upright' | 'arched' | 'oval' | 'split' | 'mouth';

/**
 * The general character of one car's outline, on top of its body type. These are drawing choices made by
 * eye, not measurements: length, width, height, wheelbase, track and tyres still come from the record.
 */
export interface BodyTraits extends Partial<Profile> {
  /** Section from round (2.6) to sharp-edged (6.5). */
  edge?: number;
  /** How far the front and rear wings stand above the bonnet and deck, in metres. */
  wings?: [number, number];
  /** Half width at the nose, between the wheels and at the tail, against the full width. */
  plan?: [number, number, number];
  /** How much the corners pull in at the nose and tail. */
  corner?: [number, number];
  /** How much the cabin narrows toward the roof. */
  tumble?: number;
  lamp?: Lamp;
  tailLamp?: TailLamp;
  grille?: Grille;
  /** Opening behind the door: low and tall, or a small one high on the flank, or a curved line round the door. */
  side?: 'tall' | 'high' | 'curve';
  scoop?: boolean;
  fin?: boolean;
  spokes?: number;
}

/** Keyed by model name as in the record. A car without an entry keeps its body type's plain shape. */
const TRAITS: Record<string, BodyTraits> = {
  // ---- saloons, SUVs and front-engined cars
  DBX707: { nose: [0.5, 0.58], cowl: [0.3, 0.72], roofRear: [0.17, 0.92], deck: [0.04, 0.72], tail: 0.64, edge: 3.6, wings: [0.03, 0.03], corner: [0.3, 0.26], grille: 'oval', tailLamp: 'bar', spokes: 10 },
  Purosangue: { nose: [0.42, 0.53], fender: 0.64, cowl: [0.36, 0.7], roofRear: [0.19, 0.9], deck: [0.04, 0.7], tail: 0.62, edge: 3.4, wings: [0.06, 0.05], plan: [0.4, 0.94, 0.42], corner: [0.34, 0.28], tumble: 0.42, lamp: 'slit', grille: 'split', tailLamp: 'slim', spokes: 5 },
  'Urus Performante': { nose: [0.5, 0.57], cowl: [0.29, 0.71], roofRear: [0.19, 0.91], deck: [0.03, 0.7], tail: 0.6, edge: 6, plan: [0.44, 0.96, 0.44], corner: [0.14, 0.12], tumble: 0.42, lamp: 'slit', grille: 'split', tailLamp: 'bar', spokes: 7 },
  'Phantom VIII': { nose: [0.68, 0.73], fender: 0.75, cowl: [0.36, 0.77], roofFront: 0.12, roofRear: [0.23, 0.96], deck: [0.12, 0.74], tail: 0.6, rearGlass: 0.8, edge: 6.4, plan: [0.44, 0.985, 0.42], corner: [0.12, 0.2], tumble: 0.26, lamp: 'bar-face', grille: 'upright', tailLamp: 'tall', spokes: 9 },
  Spectre: { nose: [0.62, 0.68], fender: 0.72, cowl: [0.38, 0.74], roofFront: 0.15, roofRear: [0.36, 0.95], deck: [0.05, 0.62], tail: 0.54, rearGlass: 0.62, edge: 5, corner: [0.14, 0.24], tumble: 0.32, lamp: 'bar-face', grille: 'upright', tailLamp: 'tall', spokes: 8 },
  'S 680': { nose: [0.56, 0.64], fender: 0.7, cowl: [0.32, 0.72], roofRear: [0.25, 0.95], deck: [0.12, 0.73], tail: 0.62, edge: 4, corner: [0.22, 0.22], tumble: 0.34, lamp: 'strip', grille: 'upright', tailLamp: 'slim', spokes: 14 },
  'Flying Spur Speed': { nose: [0.56, 0.63], fender: 0.71, cowl: [0.34, 0.72], roofRear: [0.24, 0.94], deck: [0.11, 0.73], tail: 0.63, edge: 4.6, wings: [0.02, 0.04], corner: [0.2, 0.18], tumble: 0.36, lamp: 'round-face', grille: 'upright', tailLamp: 'block', spokes: 11 },
  'Taycan Turbo GT': { nose: [0.4, 0.5], fender: 0.64, cowl: [0.29, 0.69], roofFront: 0.17, roofRear: [0.33, 0.94], deck: [0.06, 0.68], tail: 0.6, rearGlass: 0.8, edge: 3.2, wings: [0.07, 0.05], plan: [0.4, 0.95, 0.42], corner: [0.32, 0.28], tumble: 0.44, lamp: 'strip', grille: 'mouth', tailLamp: 'bar', spokes: 7 },
  'Continental GT Speed': { nose: [0.52, 0.6], fender: 0.69, cowl: [0.38, 0.7], roofFront: 0.14, roofRear: [0.31, 0.93], deck: [0.05, 0.7], tail: 0.6, rearGlass: 0.78, edge: 3.8, wings: [0.02, 0.06], corner: [0.22, 0.28], tumble: 0.42, lamp: 'round-face', grille: 'upright', tailLamp: 'round', spokes: 10 },
  'One-77': { nose: [0.36, 0.48], cowl: [0.43, 0.67], roofFront: 0.14, roofRear: [0.26, 0.92], deck: [0.05, 0.73], tail: 0.66, edge: 3, wings: [0.07, 0.08], plan: [0.39, 0.92, 0.42], corner: [0.36, 0.3], tumble: 0.46, lamp: 'tall', grille: 'oval', tailLamp: 'slim', side: 'high', spokes: 10 },
  Vanquish: { nose: [0.4, 0.52], cowl: [0.45, 0.68], roofFront: 0.13, roofRear: [0.27, 0.92], deck: [0.03, 0.76], tail: 0.73, edge: 3.4, wings: [0.05, 0.07], plan: [0.42, 0.94, 0.44], corner: [0.28, 0.16], tumble: 0.46, lamp: 'strip', grille: 'oval', tailLamp: 'tall', spokes: 7 },
  '12Cilindri': { nose: [0.36, 0.5], fender: 0.63, cowl: [0.46, 0.67], roofFront: 0.13, roofRear: [0.24, 0.9], deck: [0.04, 0.7], tail: 0.64, edge: 4.4, wings: [0.04, 0.07], plan: [0.43, 0.94, 0.43], corner: [0.18, 0.2], tumble: 0.44, lamp: 'slit', grille: 'wide', tailLamp: 'slim', spokes: 5 },
  LFA: { nose: [0.4, 0.5], cowl: [0.37, 0.68], roofFront: 0.15, roofRear: [0.33, 0.94], deck: [0.05, 0.72], tail: 0.67, rearGlass: 0.7, edge: 4.6, wings: [0.02, 0.02], plan: [0.41, 0.95, 0.43], corner: [0.26, 0.16], tumble: 0.42, lamp: 'strip', grille: 'split', tailLamp: 'round', side: 'high', spokes: 10 },
  'SL 63 S E Performance': { nose: [0.46, 0.55], cowl: [0.39, 0.68], roofFront: 0.13, roofRear: [0.33, 0.93], deck: [0.17, 0.69], tail: 0.6, rearGlass: 0.8, edge: 3.6, wings: [0.02, 0.03], corner: [0.26, 0.28], tumble: 0.4, lamp: 'strip', grille: 'wide', tailLamp: 'slim', spokes: 5 },
  '300 SL Gullwing': { nose: [0.44, 0.56], fender: 0.63, cowl: [0.41, 0.67], roofFront: 0.12, roofRear: [0.33, 0.93], deck: [0.16, 0.62], tail: 0.46, rearGlass: 0.75, edge: 2.7, wings: [0.06, 0.05], plan: [0.38, 0.95, 0.37], corner: [0.36, 0.42], tumble: 0.46, lamp: 'oval', grille: 'mouth', tailLamp: 'round', side: 'high', spokes: 16 },

  // ---- rear-engined
  '911 GT3 RS 4.0': { nose: [0.36, 0.45], fender: 0.61, cowl: [0.3, 0.68], roofFront: 0.15, roofRear: [0.38, 0.95], deck: [0.06, 0.62], tail: 0.54, edge: 3, wings: [0.09, 0.03], plan: [0.39, 0.93, 0.42], corner: [0.38, 0.34], tumble: 0.42, lamp: 'oval', grille: 'split', tailLamp: 'slim', spokes: 6 },
  '911 GT3 RS': { nose: [0.35, 0.44], fender: 0.6, cowl: [0.3, 0.68], roofFront: 0.15, roofRear: [0.38, 0.95], deck: [0.06, 0.64], tail: 0.57, edge: 3, wings: [0.09, 0.03], plan: [0.41, 0.93, 0.43], corner: [0.36, 0.28], tumble: 0.42, lamp: 'oval', grille: 'wide', tailLamp: 'bar', side: 'high', spokes: 10 },
  '959': { nose: [0.4, 0.48], fender: 0.6, cowl: [0.31, 0.68], roofFront: 0.14, roofRear: [0.38, 0.95], deck: [0.09, 0.62], tail: 0.55, edge: 2.8, wings: [0.06, 0.02], plan: [0.4, 0.955, 0.43], corner: [0.42, 0.36], tumble: 0.42, lamp: 'oval', grille: 'mouth', tailLamp: 'bar', side: 'high', spokes: 5 },

  // ---- Bugatti
  'Chiron Super Sport': { nose: [0.4, 0.5], cowl: [0.27, 0.66], roofFront: 0.16, roofRear: [0.44, 0.96], haunch: 0.84, deck: [0.04, 0.72], tail: 0.66, edge: 3.2, wings: [0.03, 0.03], corner: [0.3, 0.2], tumble: 0.46, lamp: 'slit', grille: 'arched', tailLamp: 'bar', side: 'curve', spokes: 10 },
  'EB110 Super Sport': { nose: [0.34, 0.42], fender: 0.56, cowl: [0.23, 0.62], roofFront: 0.19, roofRear: [0.42, 0.95], haunch: 0.8, deck: [0.05, 0.74], tail: 0.68, edge: 5.6, plan: [0.43, 0.97, 0.44], corner: [0.14, 0.14], tumble: 0.38, lamp: 'strip', grille: 'mouth', tailLamp: 'round2', side: 'high', spokes: 7 },
  Tourbillon: { nose: [0.33, 0.44], cowl: [0.28, 0.64], roofFront: 0.17, roofRear: [0.41, 0.96], haunch: 0.8, deck: [0.05, 0.66], tail: 0.6, edge: 3, wings: [0.08, 0.06], plan: [0.41, 0.92, 0.42], corner: [0.34, 0.24], tumble: 0.52, lamp: 'slit', grille: 'arched', tailLamp: 'bar', side: 'curve', spokes: 5 },
  'Veyron 16.4': { nose: [0.44, 0.52], fender: 0.63, cowl: [0.27, 0.67], roofFront: 0.16, roofRear: [0.48, 0.96], haunch: 0.84, deck: [0.12, 0.68], tail: 0.58, edge: 2.8, wings: [0.04, 0.02], plan: [0.4, 0.96, 0.4], corner: [0.4, 0.4], tumble: 0.42, lamp: 'strip', grille: 'arched', tailLamp: 'round2', scoop: true, spokes: 8 },

  // ---- Ferrari, mid-engined
  '288 GTO': { nose: [0.32, 0.42], fender: 0.57, cowl: [0.27, 0.64], roofFront: 0.17, roofRear: [0.41, 0.95], haunch: 0.75, deck: [0.05, 0.71], tail: 0.67, rearGlass: 0.25, edge: 4, wings: [0.05, 0.06], plan: [0.42, 0.95, 0.44], corner: [0.16, 0.12], lamp: 'popup', grille: 'wide', tailLamp: 'round2', side: 'high', spokes: 5 },
  F40: { nose: [0.27, 0.37], fender: 0.54, cowl: [0.25, 0.62], roofFront: 0.18, roofRear: [0.42, 0.96], haunch: 0.8, deck: [0.03, 0.74], tail: 0.71, rearGlass: 0.72, edge: 5.8, plan: [0.44, 0.97, 0.46], corner: [0.12, 0.08], tumble: 0.42, lamp: 'popup', grille: 'wide', tailLamp: 'round2', side: 'high', spokes: 5 },
  '458 Speciale': { nose: [0.3, 0.41], fender: 0.57, cowl: [0.24, 0.63], roofFront: 0.19, roofRear: [0.42, 0.95], haunch: 0.77, deck: [0.05, 0.71], tail: 0.64, edge: 3.4, wings: [0.07, 0.06], plan: [0.41, 0.94, 0.42], corner: [0.3, 0.2], tumble: 0.48, lamp: 'tall', grille: 'wide', tailLamp: 'round', spokes: 5 },
  LaFerrari: { nose: [0.26, 0.36], fender: 0.54, cowl: [0.25, 0.61], roofFront: 0.17, roofRear: [0.48, 0.96], haunch: 0.76, deck: [0.05, 0.66], tail: 0.58, edge: 3.2, wings: [0.11, 0.08], plan: [0.38, 0.9, 0.42], corner: [0.38, 0.22], tumble: 0.54, lamp: 'tall', grille: 'split', tailLamp: 'round', side: 'tall', spokes: 5 },
  'SF90 Stradale': { nose: [0.32, 0.41], fender: 0.57, cowl: [0.21, 0.62], roofFront: 0.18, roofRear: [0.49, 0.96], haunch: 0.76, deck: [0.05, 0.7], tail: 0.63, edge: 3.8, wings: [0.06, 0.07], plan: [0.42, 0.93, 0.43], corner: [0.24, 0.18], tumble: 0.52, lamp: 'slit', grille: 'wide', tailLamp: 'slim', side: 'tall', spokes: 10 },
  '296 GTB': { nose: [0.36, 0.44], cowl: [0.24, 0.64], roofFront: 0.18, roofRear: [0.46, 0.97], haunch: 0.77, deck: [0.08, 0.73], tail: 0.67, rearGlass: 0.2, edge: 3.1, wings: [0.05, 0.09], plan: [0.42, 0.93, 0.42], corner: [0.26, 0.2], tumble: 0.5, lamp: 'strip', grille: 'wide', tailLamp: 'slim', side: 'tall', spokes: 5 },
  F80: { nose: [0.25, 0.34], fender: 0.55, cowl: [0.25, 0.6], roofFront: 0.17, roofRear: [0.46, 0.96], haunch: 0.74, deck: [0.03, 0.71], tail: 0.67, edge: 5.4, wings: [0.08, 0.05], plan: [0.45, 0.91, 0.45], corner: [0.1, 0.08], tumble: 0.56, lamp: 'slit', grille: 'split', tailLamp: 'bar', side: 'tall', spokes: 5 },

  // ---- Lamborghini
  'Miura P400SV': { nose: [0.32, 0.44], fender: 0.58, cowl: [0.3, 0.64], roofFront: 0.14, roofRear: [0.42, 0.94], haunch: 0.79, deck: [0.05, 0.64], tail: 0.56, rearGlass: 0.12, edge: 2.8, wings: [0.06, 0.06], plan: [0.4, 0.94, 0.41], corner: [0.3, 0.26], tumble: 0.46, lamp: 'oval', grille: 'wide', tailLamp: 'slim', side: 'high', spokes: 5 },
  'Huracán STO': { nose: [0.28, 0.38], fender: 0.57, cowl: [0.2, 0.63], roofFront: 0.22, roofRear: [0.44, 0.96], haunch: 0.79, deck: [0.05, 0.7], tail: 0.63, rearGlass: 0.15, edge: 6, wings: [0.04, 0.03], plan: [0.45, 0.94, 0.45], corner: [0.08, 0.08], tumble: 0.46, lamp: 'strip', grille: 'split', tailLamp: 'slim', side: 'tall', scoop: true, fin: true, spokes: 10 },
  Revuelto: { nose: [0.24, 0.35], fender: 0.55, cowl: [0.21, 0.62], roofFront: 0.21, roofRear: [0.46, 0.96], haunch: 0.77, deck: [0.05, 0.71], tail: 0.62, rearGlass: 0.2, edge: 6.4, wings: [0.03, 0.05], plan: [0.42, 0.9, 0.45], corner: [0.1, 0.08], tumble: 0.52, lamp: 'slit', grille: 'split', tailLamp: 'slim', side: 'tall', spokes: 7 },

  // ---- McLaren
  F1: { nose: [0.3, 0.42], fender: 0.57, cowl: [0.22, 0.62], roofFront: 0.17, roofRear: [0.46, 0.95], haunch: 0.77, deck: [0.06, 0.68], tail: 0.6, edge: 3, wings: [0.05, 0.03], plan: [0.39, 0.93, 0.42], corner: [0.34, 0.24], tumble: 0.5, lamp: 'oval', grille: 'split', tailLamp: 'round2', scoop: true, spokes: 5 },
  'F1 GTR': { nose: [0.27, 0.39], fender: 0.56, cowl: [0.22, 0.61], roofFront: 0.17, roofRear: [0.46, 0.95], haunch: 0.77, deck: [0.04, 0.69], tail: 0.62, edge: 3.3, wings: [0.06, 0.04], plan: [0.42, 0.95, 0.45], corner: [0.24, 0.12], tumble: 0.5, lamp: 'oval', grille: 'wide', tailLamp: 'round2', side: 'high', scoop: true, spokes: 6 },
  P1: { nose: [0.28, 0.38], fender: 0.55, cowl: [0.23, 0.61], roofFront: 0.17, roofRear: [0.5, 0.97], haunch: 0.74, deck: [0.05, 0.62], tail: 0.55, edge: 2.8, wings: [0.09, 0.06], plan: [0.39, 0.88, 0.41], corner: [0.4, 0.3], tumble: 0.58, lamp: 'strip', grille: 'split', tailLamp: 'bar', side: 'tall', scoop: true, spokes: 10 },
  '675LT': { nose: [0.3, 0.4], fender: 0.57, cowl: [0.23, 0.62], roofFront: 0.18, roofRear: [0.46, 0.96], haunch: 0.76, deck: [0.02, 0.72], tail: 0.66, edge: 3.4, wings: [0.06, 0.05], plan: [0.42, 0.92, 0.44], corner: [0.3, 0.12], tumble: 0.52, lamp: 'strip', grille: 'split', tailLamp: 'bar', side: 'tall', spokes: 10 },
  '750S': { nose: [0.33, 0.42], fender: 0.58, cowl: [0.22, 0.63], roofFront: 0.17, roofRear: [0.5, 0.97], haunch: 0.75, deck: [0.05, 0.7], tail: 0.63, edge: 3, wings: [0.07, 0.07], plan: [0.41, 0.94, 0.42], corner: [0.36, 0.22], tumble: 0.56, lamp: 'twin', grille: 'mouth', tailLamp: 'slim', spokes: 10 },
  Artura: { nose: [0.35, 0.43], cowl: [0.25, 0.64], roofFront: 0.17, roofRear: [0.47, 0.96], haunch: 0.78, deck: [0.07, 0.68], tail: 0.6, edge: 3.8, wings: [0.04, 0.05], plan: [0.42, 0.93, 0.42], corner: [0.28, 0.24], tumble: 0.48, lamp: 'slit', grille: 'split', tailLamp: 'slim', side: 'tall', spokes: 7 },
  W1: { nose: [0.23, 0.34], fender: 0.54, cowl: [0.24, 0.6], roofFront: 0.17, roofRear: [0.46, 0.97], haunch: 0.72, deck: [0.03, 0.66], tail: 0.6, edge: 3.8, wings: [0.11, 0.09], plan: [0.42, 0.86, 0.44], corner: [0.22, 0.12], tumble: 0.6, lamp: 'slit', grille: 'split', tailLamp: 'slim', side: 'tall', scoop: true, spokes: 5 },

  // ---- other mid-engined road cars
  Valkyrie: { nose: [0.2, 0.33], fender: 0.5, cowl: [0.25, 0.57], roofFront: 0.17, roofRear: [0.5, 0.97], haunch: 0.68, deck: [0.05, 0.56], tail: 0.46, edge: 2.7, wings: [0.14, 0.12], plan: [0.36, 0.82, 0.38], corner: [0.44, 0.3], tumble: 0.64, lamp: 'twin', grille: 'mouth', tailLamp: 'slim', scoop: true, spokes: 12 },
  'Corvette ZR1': { nose: [0.35, 0.44], fender: 0.59, cowl: [0.26, 0.64], roofFront: 0.17, roofRear: [0.41, 0.96], haunch: 0.81, deck: [0.06, 0.74], tail: 0.69, edge: 5.2, wings: [0.05, 0.05], plan: [0.43, 0.93, 0.46], corner: [0.16, 0.08], tumble: 0.46, lamp: 'strip', grille: 'split', tailLamp: 'block', side: 'tall', spokes: 10 },
  GT: { nose: [0.3, 0.41], fender: 0.57, cowl: [0.27, 0.62], roofFront: 0.16, roofRear: [0.5, 0.97], haunch: 0.73, deck: [0.05, 0.65], tail: 0.59, edge: 3.2, wings: [0.1, 0.1], plan: [0.42, 0.84, 0.43], corner: [0.26, 0.2], tumble: 0.6, lamp: 'strip', grille: 'split', tailLamp: 'round', side: 'tall', spokes: 7 },
  'GT40 Mk II': { nose: [0.34, 0.48], fender: 0.62, cowl: [0.29, 0.66], roofFront: 0.15, roofRear: [0.46, 0.96], haunch: 0.8, deck: [0.03, 0.75], tail: 0.72, rearGlass: 0.45, edge: 3.5, wings: [0.07, 0.05], plan: [0.42, 0.95, 0.45], corner: [0.3, 0.08], tumble: 0.42, lamp: 'twin', grille: 'mouth', tailLamp: 'round', side: 'high', spokes: 8 },
  'T.50': { nose: [0.32, 0.43], fender: 0.57, cowl: [0.24, 0.63], roofFront: 0.17, roofRear: [0.46, 0.95], haunch: 0.78, deck: [0.06, 0.7], tail: 0.64, edge: 2.9, wings: [0.06, 0.05], plan: [0.39, 0.94, 0.42], corner: [0.38, 0.22], tumble: 0.5, lamp: 'oval', grille: 'mouth', tailLamp: 'round', side: 'high', scoop: true, spokes: 10 },
  XJ220: { nose: [0.3, 0.42], fender: 0.57, cowl: [0.27, 0.63], roofFront: 0.16, roofRear: [0.5, 0.96], haunch: 0.77, deck: [0.05, 0.62], tail: 0.54, edge: 2.7, wings: [0.03, 0.03], plan: [0.38, 0.95, 0.41], corner: [0.44, 0.34], tumble: 0.48, lamp: 'slit', grille: 'mouth', tailLamp: 'slim', side: 'high', spokes: 5 },
  Jesko: { nose: [0.27, 0.38], fender: 0.56, cowl: [0.24, 0.62], roofFront: 0.15, roofRear: [0.5, 0.96], haunch: 0.78, deck: [0.04, 0.7], tail: 0.63, edge: 3.3, wings: [0.08, 0.05], plan: [0.41, 0.91, 0.44], corner: [0.3, 0.12], tumble: 0.5, lamp: 'twin', grille: 'mouth', tailLamp: 'slim', side: 'tall', spokes: 7 },
  MC20: { nose: [0.33, 0.43], fender: 0.59, cowl: [0.26, 0.64], roofFront: 0.16, roofRear: [0.46, 0.96], haunch: 0.79, deck: [0.06, 0.7], tail: 0.62, edge: 2.9, wings: [0.08, 0.07], plan: [0.41, 0.95, 0.42], corner: [0.34, 0.26], tumble: 0.48, lamp: 'tall', grille: 'oval', tailLamp: 'slim', side: 'high', spokes: 10 },
  'Huayra BC': { nose: [0.3, 0.42], fender: 0.57, cowl: [0.26, 0.63], roofFront: 0.15, roofRear: [0.51, 0.96], haunch: 0.78, deck: [0.05, 0.66], tail: 0.58, edge: 2.8, wings: [0.09, 0.07], plan: [0.37, 0.92, 0.4], corner: [0.42, 0.32], tumble: 0.52, lamp: 'twin', grille: 'mouth', tailLamp: 'round2', side: 'high', spokes: 6 },
  Utopia: { nose: [0.34, 0.45], fender: 0.6, cowl: [0.27, 0.65], roofFront: 0.15, roofRear: [0.5, 0.95], haunch: 0.79, deck: [0.1, 0.65], tail: 0.55, edge: 2.6, wings: [0.08, 0.08], plan: [0.36, 0.93, 0.38], corner: [0.46, 0.4], tumble: 0.5, lamp: 'oval', grille: 'mouth', tailLamp: 'round2', side: 'curve', spokes: 7 },
  'Zonda Cinque': { nose: [0.3, 0.4], fender: 0.56, cowl: [0.2, 0.62], roofFront: 0.16, roofRear: [0.55, 0.95], haunch: 0.75, deck: [0.04, 0.69], tail: 0.62, edge: 3.1, wings: [0.06, 0.05], plan: [0.39, 0.94, 0.45], corner: [0.34, 0.14], tumble: 0.52, lamp: 'twin', grille: 'split', tailLamp: 'round2', side: 'tall', scoop: true, spokes: 6 },
  '918 Spyder': { nose: [0.31, 0.42], fender: 0.57, cowl: [0.25, 0.63], roofFront: 0.16, roofRear: [0.5, 0.94], haunch: 0.77, deck: [0.07, 0.66], tail: 0.58, edge: 3.1, wings: [0.09, 0.06], plan: [0.41, 0.93, 0.42], corner: [0.34, 0.26], tumble: 0.48, lamp: 'strip', grille: 'split', tailLamp: 'slim', side: 'tall', spokes: 10 },
  'Carrera GT': { nose: [0.33, 0.44], fender: 0.58, cowl: [0.27, 0.64], roofFront: 0.14, roofRear: [0.53, 0.94], haunch: 0.79, deck: [0.07, 0.67], tail: 0.58, rearGlass: 0.18, edge: 3, wings: [0.08, 0.04], plan: [0.4, 0.95, 0.42], corner: [0.36, 0.28], tumble: 0.44, lamp: 'oval', grille: 'split', tailLamp: 'slim', side: 'tall', spokes: 5 },
  Nevera: { nose: [0.34, 0.43], fender: 0.59, cowl: [0.25, 0.64], roofFront: 0.17, roofRear: [0.44, 0.96], haunch: 0.81, deck: [0.05, 0.71], tail: 0.63, edge: 3.9, wings: [0.04, 0.05], plan: [0.42, 0.94, 0.43], corner: [0.24, 0.18], tumble: 0.46, lamp: 'strip', grille: 'split', tailLamp: 'bar', side: 'curve', spokes: 5 },
  ONE: { nose: [0.24, 0.35], fender: 0.55, cowl: [0.25, 0.6], roofFront: 0.17, roofRear: [0.5, 0.96], haunch: 0.72, deck: [0.04, 0.62], tail: 0.55, edge: 3.1, wings: [0.1, 0.07], plan: [0.43, 0.88, 0.42], corner: [0.26, 0.2], tumble: 0.58, lamp: 'slit', grille: 'wide', tailLamp: 'slim', side: 'high', scoop: true, fin: true, spokes: 10 },

  // ---- Le Mans cars and their road versions
  'CLK GTR Strassenversion': { nose: [0.36, 0.46], fender: 0.6, cowl: [0.32, 0.65], roofFront: 0.13, roofRear: [0.5, 0.96], haunch: 0.74, deck: [0.03, 0.69], tail: 0.63, edge: 4.8, wings: [0.05, 0.03], plan: [0.42, 0.96, 0.45], corner: [0.2, 0.08], tumble: 0.5, lamp: 'twin', grille: 'upright', tailLamp: 'slim', side: 'high', scoop: true, spokes: 6 },
  'R390 GT1': { nose: [0.27, 0.39], fender: 0.56, cowl: [0.27, 0.61], roofFront: 0.14, roofRear: [0.52, 0.96], haunch: 0.72, deck: [0.02, 0.69], tail: 0.64, edge: 3, wings: [0.08, 0.05], plan: [0.41, 0.94, 0.46], corner: [0.34, 0.08], tumble: 0.56, lamp: 'oval', grille: 'mouth', tailLamp: 'round2', side: 'high', spokes: 6 },
  '911 GT1 Strassenversion': { nose: [0.32, 0.43], fender: 0.59, cowl: [0.29, 0.64], roofFront: 0.13, roofRear: [0.52, 0.96], haunch: 0.75, deck: [0.03, 0.67], tail: 0.6, edge: 3, wings: [0.1, 0.04], plan: [0.4, 0.93, 0.45], corner: [0.38, 0.14], tumble: 0.48, lamp: 'oval', grille: 'split', tailLamp: 'slim', side: 'high', scoop: true, spokes: 5 },
  'GT-One TS020': { nose: [0.17, 0.29], fender: 0.5, cowl: [0.27, 0.54], roofFront: 0.14, roofRear: [0.5, 0.97], haunch: 0.66, deck: [0.02, 0.6], tail: 0.55, edge: 3.6, wings: [0.17, 0.12], plan: [0.44, 0.84, 0.46], corner: [0.2, 0.06], tumble: 0.66, lamp: 'twin', grille: 'mouth', tailLamp: 'slim', scoop: true, spokes: 6 },
  '917K': { nose: [0.28, 0.44], fender: 0.6, cowl: [0.24, 0.6], roofFront: 0.14, roofRear: [0.55, 0.96], haunch: 0.78, deck: [0.02, 0.77], tail: 0.74, rearGlass: 0.3, edge: 2.8, wings: [0.13, 0.08], plan: [0.41, 0.93, 0.44], corner: [0.4, 0.08], tumble: 0.56, lamp: 'twin', grille: 'mouth', tailLamp: 'round', side: 'high', spokes: 5 },
  C9: { nose: [0.18, 0.31], fender: 0.5, cowl: [0.26, 0.55], roofFront: 0.13, roofRear: [0.54, 0.97], haunch: 0.68, deck: [0.02, 0.62], tail: 0.58, edge: 3.4, wings: [0.13, 0.08], plan: [0.44, 0.97, 0.46], corner: [0.24, 0.06], tumble: 0.62, lamp: 'twin', grille: 'mouth', tailLamp: 'slim', side: 'high', spokes: 8 },
};

export const traitsOf = (record: Rec): BodyTraits => TRAITS[String(record.model ?? '')] ?? {};
export const TRAIT_NAMES = Object.keys(TRAITS);
