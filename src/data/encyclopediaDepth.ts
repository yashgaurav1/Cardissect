import { cabinNote } from './cabinNotes';
import { AIR_COOLING } from './componentEncyclopedia';

/** Human-readable ADS-2026 parent assembly labels for inspector headings. */
export const SYSTEM_LABELS: Record<string, string> = {
  '10': 'Structure & Spaceframe', '15': 'Body Panels & Aero', '20': 'Engine & Powertrain',
  '25': 'Electric Drive & Battery', '30': 'Transmission & Drivetrain', '35': 'Exhaust System',
  '40': 'Suspension', '45': 'Steering', '50': 'Braking System', '55': 'Wheels & Tyres',
  '60': 'Cooling System', '65': 'Aerodynamics', '70': 'Fuel System',
  '75': 'Electrical & Controls', '80': 'Cabin & Interior', '85': 'HVAC & Climate',
};

/** Extra engineering depth: failure modes, typical materials/construction, and cross-architecture comparisons. */
export interface DepthNote {
  failureMode: string;
  architectureDiff: string;
  typicalConstruction: string;
}

const DEPTH_RULES: { match: RegExp; note: DepthNote }[] = [
  {
    match: /turbocharger|turbo/i,
    note: {
      typicalConstruction: 'Cast nickel-alloy turbine housing, Inconel turbine wheel, billet aluminium compressor wheel, floating oil-cooled journal or ball bearings.',
      failureMode: 'Worn shaft bearings cause oil consumption, smoke, and whining; a stuck wastegate triggers under-boost sluggishness or dangerous over-boost.',
      architectureDiff: 'Naturally aspirated engines (e.g. Huracán STO V10, T.50 V12) skip turbos for sharper throttle response; twin-turbo V8s trade complexity for broad mid-range torque; Chiron uses four staged turbos.',
    },
  },
  {
    match: /caliper|brake pad|brake line|braided.*line/i,
    note: {
      typicalConstruction: 'Forged monobloc aluminium caliper body with opposed stepped stainless/titanium pistons, ventilated ceramic puck heat insulators, and braided PTFE-lined steel hoses.',
      failureMode: 'Overheated DOT 4/RBF fluid boils causing a soft pedal; torn dust boots seize pistons unevenly; worn pads score the ceramic friction track.',
      architectureDiff: 'GT3 RS uses 6-piston front / 4-piston rear fixed monobloc calipers over 410/390 mm PCCB rotors; iron-disc trims trade higher unsprung mass for lower track-day replacement cost.',
    },
  },
  {
    match: /piston|connecting rod|crankshaft/i,
    note: {
      typicalConstruction: 'Forged aluminium pistons with coated skirts; forged titanium or steel H-beam rods; billet/forged chrome-molybdenum crankshaft.',
      failureMode: 'Oil starvation or detonation can score cylinder walls, seize bearings, bend rods, or fracture pistons under peak combustion pressure.',
      architectureDiff: 'Boxer/flat-6 layouts oppose pistons horizontally for low CG and intrinsic primary balance; V10/V12 engines pack smoother firing intervals into shorter engine bays than inline equivalents.',
    },
  },
  {
    match: /camshaft|cylinder head|intake plenum|intake runner/i,
    note: {
      typicalConstruction: 'Cast AlSi aluminium heads with steel valve seats; nitrided/ground steel cams; moulded composite or carbon-fibre intake plenum.',
      failureMode: 'Timing slip bends valves against pistons; intake vacuum leaks or cracked head gaskets cause misfires, overheating, and power loss.',
      architectureDiff: 'DOHC per-bank layouts double cam count versus pushrod V8s to rev freely above 8,000 RPM; variable cam phasing widens both idle civility and top-end power.',
    },
  },
  {
    match: /exhaust|catalytic|silencer|tailpipe/i,
    note: {
      typicalConstruction: 'Thin-wall titanium or Inconel tubing, embossed stainless heat shields, ceramic monolith catalytic substrate with precious-metal washcoat.',
      failureMode: 'Exhaust cracks leak hot gases and trigger sensor errors; melted catalytic substrates choke backpressure and stall high-RPM flow.',
      architectureDiff: 'Mid-engine supercars package compact short-run rear collectors with heat shielding; front-engine GTs route long dual pipes down the central tunnel. Pure EVs omit exhaust hardware entirely.',
    },
  },
  {
    match: /battery|inverter|electric.*motor|busbar|charger|dc-dc/i,
    note: {
      typicalConstruction: 'Structural aluminium/composite battery enclosure with liquid cold plates; laminated silicon-steel stator + copper windings; SiC/IGBT inverter modules.',
      failureMode: 'Thermal-runaway protection shuts contactors on over-temp or cell imbalance; failed inverter IGBT/SiC switches disable axle torque immediately.',
      architectureDiff: 'Pure EVs (Nevera, Taycan, Spectre) scale output by adding dual or quad axial/radial motors; hybrids (Revuelto, SF90, F80, W1) pair compact high-power packs directly with ICE drivetrains.',
    },
  },
  {
    match: /gearbox|transmission|clutch|differential|drive shaft|flywheel/i,
    note: {
      typicalConstruction: 'Die-cast aluminium/magnesium casing, case-hardened helical alloy-steel gears, multi-plate wet/dry carbon or sintered clutch packs, forged steel CV halfshafts.',
      failureMode: 'Worn synchros grind shifts; slipping clutches waste power as heat; failing CV joints click loudly under tight steering torque.',
      architectureDiff: 'Dual-clutch transaxles shift faster than manuals without torque interruption; rear-engine and front-mid transaxles split mass between axles; EVs use compact fixed reduction gears.',
    },
  },
  {
    match: /wishbone|spring|damper|anti-roll|upright|top mount|steering/i,
    note: {
      typicalConstruction: 'Forged aluminium wishbones and uprights, high-tensile wound spring steel coils, machined aluminium monotube dampers, tubular steel ARBs.',
      failureMode: 'Play in ball joints or tie-rod ends creates wandering steering and uneven tyre wear; leaking dampers let the body bounce uncontrolled over bumps.',
      architectureDiff: 'Double-wishbone and multi-link motorsport layouts control camber curve far more precisely than strut front suspensions, minimizing mid-corner tyre roll-off.',
    },
  },
  {
    match: /brake|caliper|rotor|disc|master cylinder/i,
    note: {
      typicalConstruction: 'Carbon-silicon-carbide ceramic or ventilated cast-iron discs, forged monobloc aluminium calipers, PTFE braided stainless hoses.',
      failureMode: 'Overheated fluid boils causing a soft pedal (fade); cracked rotors vibrate sharply under braking; seized calipers pull the car sideways.',
      architectureDiff: 'Carbon-ceramic discs resist extreme track fade and cut unsprung rotational mass compared with cast iron rotors, though they cost more and favour warmer operating windows.',
    },
  },
  {
    match: /radiator|coolant|cooling fan|expansion/i,
    note: {
      typicalConstruction: 'Brazed aluminium fin-and-tube core with cast end tanks, glass-filled polymer shroud and impeller blades, pressurized composite header tank.',
      failureMode: 'Coolant leaks, stuck thermostats, or dead fans drive rapid overheating, risking warped cylinder heads or EV power derating.',
      architectureDiff: 'Front-engined cars place one large nose radiator ahead of the block; mid-engine cars split angled side/nose coolers with long underfloor pipes; EVs add dedicated battery chillers.',
    },
  },
  {
    match: /wing|diffuser|splitter|canard|intake vane|bonnet vent|scoop/i,
    note: {
      typicalConstruction: 'Autoclaved pre-preg carbon-fibre skins over Nomex honeycomb cores with CNC-machined billet aluminium pylons and brackets.',
      failureMode: 'Loose endplates, bent splitter decks, or blocked intake ducts upset front-to-rear balance, causing high-speed instability or extra drag.',
      architectureDiff: 'Road GTs favour subtle hidden underbody diffusers and deployable lips to preserve low drag; track specials (STO, GT3 RS, Valkyrie) mount tall fixed wings, louvers, and dive planes.',
    },
  },
  {
    match: /fuel tank|fuel pump|fuel rail|filler/i,
    note: {
      typicalConstruction: 'Blow-moulded multi-layer HDPE or Kevlar-reinforced safety bladder, submerged electric lift pump, stainless high-pressure delivery lines.',
      failureMode: 'Starving fuel pumps under lateral G cut engine power instantaneously; clogged rails or injectors cause lean misfires.',
      architectureDiff: 'Mid-engine layouts package tall baffled tanks immediately behind the bulkhead to centre mass; front-engine cars place fuel low ahead of the rear axle.',
    },
  },
  {
    match: /floor pan|bulkhead|sill|pillar|rail|bumper beam/i,
    note: {
      typicalConstruction: 'Extruded and die-cast bonded aluminium spaceframe or autoclaved carbon-fibre monocoque tub with tailored steel crash beams.',
      failureMode: 'Accident deformation or fatigue cracks compromise suspension alignment accuracy and reduce crash energy absorption.',
      architectureDiff: 'Carbon-fibre monocoques achieve exceptional torsional rigidity per kilogram on hypercars; luxury GT/SUV architectures rely on bonded aluminium or multi-material spaceframes.',
    },
  },
];

export function getDepthNote(name: string, systemCode: string, general = true): DepthNote | null {
  if (AIR_COOLING.test(name)) return null;
  const own = cabinNote(name, systemCode);
  if (own) return own.depth;
  for (const r of DEPTH_RULES) {
    if (r.match.test(name)) return r.note;
  }
  if (!general) return null;
  const sysFallback: Record<string, string> = {
    '10': 'floor pan', '15': 'wing', '20': 'piston', '25': 'battery', '30': 'gearbox',
    '35': 'exhaust', '40': 'wishbone', '45': 'steering', '50': 'brake', '60': 'radiator', '65': 'wing', '70': 'fuel tank',
  };
  const key = sysFallback[systemCode];
  return key ? DEPTH_RULES.find((r) => r.match.test(key))?.note ?? null : null;
}
