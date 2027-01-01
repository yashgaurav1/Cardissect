import { CYLINDERS, deg, fig, parseTyre, slugify, type FleetPart, type Rec, type Side, type Vec3 } from './fleetTypes';
import { cowlShare } from './fleetBody';
import { getVehicleOverride } from './overrides';

/**
 * Engines drawn closer to the real one than the generic block: cylinder spacing, block length, crank height, and room for a
 * fuel tank between the seats and the engine, in metres. Drawn by eye. The F1's 200 mm flywheel is what lets its crank sit so low.
 */
const ENGINE_FIT: Record<string, { pitch?: number; engLen: number; crankY: number; tankBay?: number; zE?: number }> = {
  'mclaren-f1': { pitch: 0.092, engLen: 0.6, crankY: 0.26, tankBay: 0.2 },
  'porsche-959': { engLen: 0.47, crankY: 0.365, zE: 1.58 }, // behind the rear axle, with the gearbox ahead of it
};

/** Every dimension and layout decision derived from one car's record, shared by the part builders. */
export function deriveContext(record: Rec) {
  const defaults: string[] = [];
  const val = (x: unknown, fallback: number, label: string) => {
    const n = fig(x);
    if (n === null) {
      defaults.push(label);
      return fallback;
    }
    return n;
  };

  const slug = String(record.slug ?? record.id ?? '');
  const override = getVehicleOverride(slug);

  const engineOrientation = override?.engineOrientation?.value ?? 'longitudinal';
  const isTransverseEngine = engineOrientation === 'transverse';

  const gearboxPosOverride = override?.gearboxPosition?.value;
  const txTypeStr = String(record.transmission?.type ?? '');
  const txDesStr = String(record.transmission?.designation ?? '');
  const layoutStr = String(record.layout ?? 'Mid-RWD');
  const isFrontLayout = layoutStr.startsWith('F');
  const isRearTransaxle =
    gearboxPosOverride === 'rear-transaxle' ||
    (!gearboxPosOverride && (
      /transaxle/i.test(txTypeStr) ||
      (isFrontLayout && /rear[^.]*transaxle|transaxle/i.test(txDesStr))
    ));
  const isTransverseGearbox = gearboxPosOverride === 'transverse' || isTransverseEngine;

  // The record's own parts say when the driver sits in the middle (McLaren F1, GMA T.50)
  const partsText = (Array.isArray(record.partsTree) ? record.partsTree : []).map((p: Rec) => `${p.name ?? ''} ${p.notes ?? ''}`).join(' ');
  const soloSeat = /single central[^.]*seat/i.test(partsText);
  const driverPosition = override?.driverPosition?.value ?? (soloSeat || /central (monoposto )?driver|central driving position/i.test(partsText) ? 'centre' : 'left');
  const isCentreDriver = driverPosition === 'centre';

  const category: string = record.category ?? 'supercar';
  const isSuv = category === 'luxury-suv';
  const isLimo = category === 'ultra-luxury';
  const d = record.dimensions ?? {};
  const L = val(d.lengthMM, 4600, 'Length') / 1000;
  const W = val(d.widthMM, 1950, 'Width') / 1000;
  const H = val(d.heightMM, isSuv ? 1700 : isLimo ? 1550 : 1220, 'Height') / 1000;
  const WB = val(d.wheelbaseMM, 2700, 'Wheelbase') / 1000;
  const tF = val(d.trackFrontMM, W * 860, 'Front track') / 1000;
  const tR = val(d.trackRearMM, W * 860, 'Rear track') / 1000;
  const gc = val(d.groundClearanceMM, isSuv ? 190 : 110, 'Ground clearance') / 1000;
  const oF = val(d.overhangFrontMM, (L - WB) * 450, 'Front overhang') / 1000;

  const zF = -WB / 2;
  const zR = WB / 2;
  const nose = zF - oF;
  const tail = zR + Math.max(0.5, L - WB - oF);

  const ch = record.chassis ?? {};
  const tyreF = parseTyre(ch.tyresFront) ?? (defaults.push('Front tyre size'), { w: 0.265, rim: 0.254, r: 0.34 });
  const tyreR = parseTyre(ch.tyresRear) ?? parseTyre(ch.tyresFront) ?? (defaults.push('Rear tyre size'), { w: 0.305, rim: 0.254, r: 0.35 });
  const discF = val(ch.brakesFront?.discDiameterMM, 380, 'Front disc diameter') / 2000;
  const discR = val(ch.brakesRear?.discDiameterMM, 360, 'Rear disc diameter') / 2000;
  const discTF = val(ch.brakesFront?.discThicknessMM, 34, 'Front disc thickness') / 1000;
  const discTR = val(ch.brakesRear?.discThicknessMM, 32, 'Rear disc thickness') / 1000;

  const layout: string = record.layout ?? 'Mid-RWD';
  const engine = record.engine ?? null;
  const ev = record.electricDrive ?? null;
  const hybrid = !!engine && !!ev;
  const electric = !engine && !!ev;
  const awd = /AWD/.test(layout);
  const enginePos: 'front' | 'front-mid' | 'mid' | 'rear' =
    layout.startsWith('F-Mid') ? 'front-mid' : layout.startsWith('F') ? 'front' : layout.startsWith('Rear') ? 'rear' : layout === 'FR' ? 'front' : 'mid';

  const parts: FleetPart[] = [];
  // A NaN part offset means "compute radially from the assembly centre" (filled in below).
  const push = (p: Omit<FleetPart, 'part'> & { part?: Vec3 }) => parts.push({ ...p, part: p.part ?? [NaN, 0, 0] });
  const id = (code: string, sub: string, side: Side, name: string) => `${code}-${sub}-${side}-${slugify(name)}`;

  // ---------------------------------------------------------------- engine geometry
  const arch: string = engine?.architecture ?? 'V8';
  const nCyl = CYLINDERS[arch] ?? 8;
  const dispL = (fig(engine?.displacementCC) ?? 4000) / 1000;
  let bore = (fig(engine?.boreMM) ?? 0) / 1000;
  let stroke = (fig(engine?.strokeMM) ?? 0) / 1000;
  if (engine && (!bore || !stroke)) {
    const sq = Math.cbrt((4 * (dispL / 1000 / nCyl)) / Math.PI);
    bore = bore || sq;
    stroke = stroke || sq;
    defaults.push('Bore and stroke (square cylinders assumed from displacement)');
  }
  const bankAngle = deg(fig(engine?.bankAngleDeg) ?? (arch === 'Flat-6' ? 180 : arch === 'I6' ? 0 : arch === 'V12' ? 60 : 90));
  let banks: { a: number; cyl: number }[];
  if (arch === 'I6') banks = [{ a: 0, cyl: 6 }];
  else if (arch === 'W16') {
    const half = bankAngle / 2;
    banks = [-half - deg(7.5), -half + deg(7.5), half - deg(7.5), half + deg(7.5)].map((a) => ({ a, cyl: 4 }));
  } else banks = [-bankAngle / 2, bankAngle / 2].map((a) => ({ a, cyl: nCyl / 2 }));

  const fit = ENGINE_FIT[slug];
  const pitch = fit?.pitch ?? bore * 1.24;
  const perBank = Math.max(...banks.map((b) => b.cyl));
  const engLen = electric ? 0 : fit?.engLen ?? perBank * pitch + 0.16;
  const endGap = (engLen - perBank * pitch) / 2; // from each end of the block to its first cylinder
  const rodLen = stroke * 1.65;
  const deckD = stroke / 2 + rodLen + bore * 0.32 + 0.012;
  const crankY = fit?.crankY ?? gc + (isSuv ? 0.3 : 0.22);

  const gearSide = enginePos === 'rear' ? -1 : 1; // gearbox toward +Z except in rear-engined cars
  const zE = fit?.zE ?? (
    enginePos === 'front' ? zF + engLen / 2 - 0.05 : enginePos === 'front-mid' ? zF + engLen / 2 + 0.12 : enginePos === 'mid' ? zR - 0.15 - engLen / 2 : zR + engLen / 2 - 0.12);
  const tr = record.transmission ?? {};
  const speeds = fig(tr.speeds) ?? 7;
  const gLen = electric ? 0 : speeds >= 8 ? 0.68 : 0.56;
  const zG = isRearTransaxle
    ? zR - 0.1
    : isTransverseEngine
      ? zE
      : zE + gearSide * (engLen / 2 + gLen / 2 + 0.1);

  // Cabin extent (where seats, dash and bulkheads sit); the dashboard never sits ahead of the windscreen
  const cowlZ = nose + (tail - nose) * cowlShare({ record, H, isSuv, isLimo, enginePos, layout });
  const cabinFront = Math.max(cowlZ - 0.05, enginePos === 'front' || enginePos === 'front-mid' ? zE + engLen / 2 + 0.12 : enginePos === 'mid' && !electric ? zF + 0.42 : zF + 0.6);
  const cabinRear =
    enginePos === 'mid' ? zE - engLen / 2 - 0.12 - (fit?.tankBay ?? 0) : enginePos === 'rear' ? zR - 0.2 : isSuv || isLimo ? zR + 0.35 : zR - 0.05;
  const fourSeats = !electric && enginePos === 'mid' ? false : cabinRear - cabinFront > 1.75;

  const engineSys: Vec3 = [0, 0.85, gearSide * 0.35];
  const tailward: Vec3 = [0, 0.15, 1.1];

  return {
    record, defaults, val, category, isSuv, isLimo, L, W, H, WB, tF, tR, gc, oF, zF, zR, nose, tail,
    ch, tyreF, tyreR, discF, discR, discTF, discTR, layout, engine, ev, electric, hybrid, awd, enginePos,
    override, engineOrientation, isTransverseEngine, isRearTransaxle, isTransverseGearbox, driverPosition, isCentreDriver, soloSeat,
    parts, push, id, arch, nCyl, dispL, bore, stroke, bankAngle, banks, pitch, perBank, engLen, endGap, rodLen, deckD,
    crankY, gearSide, zE, tr, speeds, gLen, zG, cabinFront, cabinRear, fourSeats, engineSys, tailward,
  };
}

export type FleetContext = ReturnType<typeof deriveContext>;
