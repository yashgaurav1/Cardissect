import type { EncyclopediaEntry } from './componentEncyclopedia';
import type { DepthNote } from './encyclopediaDepth';

interface PartNote { systems: string[]; entry: EncyclopediaEntry; depth: DepthNote }

const COLUMN = { code: '45', keyword: 'column', label: 'Steering column' };
const RACK = { code: '45', keyword: 'rack', label: 'Steering rack' };
const WHEEL = { code: '80', keyword: 'steering wheel', label: 'Steering wheel' };
const FLOOR = { code: '10', keyword: 'floor', label: 'Floor structure' };
const ECU = { code: '75', keyword: 'control', label: 'Control units' };

/** What the driver sits in, holds and looks through. Read before the general entries, which would describe these as suspension or bodywork. */
const NOTES: PartNote[] = [
  {
    systems: ['80'],
    entry: {
      match: /steering wheel/i, label: 'Steering wheel',
      beginner: 'Turns the front wheels through the column and rack, and lets the driver feel how much grip the tyres have.',
      engineering: 'Rim diameter and steering ratio together set the effort at the hands and how far they move for a given wheel angle. Self-aligning torque from the front tyres comes back through the rack and column as feel.',
      related: [COLUMN, RACK],
    },
    depth: {
      typicalConstruction: 'A metal or carbon-fibre frame, padded and wrapped in leather or suede. Recent wheels also hold an airbag and switches.',
      failureMode: 'The covering wears smooth or comes unstitched. A broken spiral cable behind the wheel cuts off its switches, horn and airbag.',
      architectureDiff: 'Older cars have thin, bare rims and nothing but a horn button. Recent cars move most controls on to the wheel, and some flatten or open the rim so the display stays in view.',
    },
  },
  {
    systems: ['45'],
    entry: {
      match: /column/i, label: 'Steering column',
      beginner: 'The shaft that carries the turn of the steering wheel down to the rack.',
      engineering: 'Universal joints take the shaft around the pedals and bulkhead. In a frontal crash it is made to collapse along its length so it does not push the wheel at the driver.',
      related: [WHEEL, RACK],
    },
    depth: {
      typicalConstruction: 'A steel shaft in two sliding sections, carried in bearings, with a universal joint at each bend.',
      failureMode: 'Worn joints or bearings give a clunk and a little free play when the wheel is turned.',
      architectureDiff: 'Some cars put the electric power assistance on the column, others on the rack, where less of the motor is felt at the wheel.',
    },
  },
  {
    systems: ['45'],
    entry: {
      match: /./, label: 'Steering gear',
      beginner: 'Changes the turn of the steering wheel into a side-to-side push that points the front wheels.',
      engineering: 'A pinion on the end of the column moves a toothed rack sideways, and tie rods carry that movement to the uprights. The height of the tie rods against the suspension arms decides how much the wheels steer themselves over bumps.',
      related: [COLUMN, { code: '40', keyword: 'upright', label: 'Upright & hub' }],
    },
    depth: {
      typicalConstruction: 'A hardened steel rack and pinion in an aluminium housing, with forged tie rods and sealed ball joints.',
      failureMode: 'Play in the tie-rod joints makes the car wander. A split rubber boot lets in dirt and wears the rack.',
      architectureDiff: 'Cars without power assistance give the clearest feel but are heavy to park. Hydraulic and electric assistance take away the effort, and some cars steer the rear wheels as well.',
    },
  },
  {
    systems: ['80'],
    entry: {
      match: /\bseats?\b/i, label: 'Seat',
      beginner: 'Holds you in place when the car corners and brakes, and puts your hands, feet and eyes where they need to be.',
      engineering: 'The side bolsters carry the cornering load of the body, so the driver need not hang on to the wheel. A low hip point brings the centre of gravity down and sets the sight line over the dashboard.',
      related: [FLOOR, WHEEL],
    },
    depth: {
      typicalConstruction: 'A steel or carbon-fibre shell with foam pads, covered in leather, suede or cloth.',
      failureMode: 'The outer bolster wears first, because everyone slides over it. Seat runners and motors can jam.',
      architectureDiff: 'Racing and track cars use fixed one-piece shells to save weight. Grand tourers and saloons use reclining seats with motors, heating and softer padding.',
    },
  },
  {
    systems: ['80'],
    entry: {
      match: /pedal/i, label: 'Pedals',
      beginner: 'The brake and accelerator, and a clutch if the car has a manual gearbox.',
      engineering: 'The brake pedal is a lever that multiplies the force of the foot before it reaches the master cylinder. Its ratio is a trade between effort and travel.',
      related: [{ code: '50', keyword: 'master', label: 'Brake hydraulics' }, FLOOR],
    },
    depth: {
      typicalConstruction: 'Steel or aluminium arms on a shared bracket bolted to the front bulkhead.',
      failureMode: 'A long or spongy brake pedal points to air or a leak in the hydraulics, not to the pedal itself.',
      architectureDiff: 'Cars that change gear by themselves have two pedals and manual ones three. In some low cars the seat is fixed and the whole pedal box slides.',
    },
  },
  {
    systems: ['80'],
    entry: {
      match: /door card/i, label: 'Door trim',
      beginner: 'The inside face of the door, with its handle, pocket and armrest.',
      engineering: 'The trim covers the latch, the window lift and the side-impact beam, and seals the cabin from the wet side of the door.',
      related: [{ code: '15', keyword: 'door', label: 'Door' }, FLOOR],
    },
    depth: {
      typicalConstruction: 'A moulded panel covered in leather, suede or carbon fibre and clipped to the door frame.',
      failureMode: 'Clips break and rattle, and coverings lift at the top edge where the sun reaches them.',
      architectureDiff: 'The lightest cars use a bare panel with a pull strap. Luxury cars add thick padding, speakers and sound-deadening.',
    },
  },
  {
    systems: ['80'],
    entry: {
      match: /selector|lever|shift/i, label: 'Gear selector',
      beginner: 'Chooses the gear, or whether the car goes forwards, backwards or stays parked.',
      engineering: 'With a manual gearbox, rods or cables carry the lever’s movement to the shift forks. With an automatic or dual-clutch gearbox it is only a switch, and the control unit does the rest.',
      related: [{ code: '30', keyword: 'gearbox', label: 'Gearbox' }],
    },
    depth: {
      typicalConstruction: 'A machined or moulded lever in a housing on the tunnel, linked by rods, cables or a wire.',
      failureMode: 'Worn bushes make a manual lever vague. An electronic selector fails through its position sensor.',
      architectureDiff: 'In a mid-engined car the linkage has to run back past the engine. Many recent cars do without a lever and use paddles and buttons.',
    },
  },
  {
    systems: ['80', '75'],
    entry: {
      match: /display|instrument|cluster|cockpit|dial|binnacle/i, label: 'Instruments',
      beginner: 'Shows the speed, engine speed, fuel, temperatures and warnings.',
      engineering: 'Sensors send their readings over the car’s data network, and the instrument shows them as needles or as a picture on a screen.',
      related: [ECU, WHEEL],
    },
    depth: {
      typicalConstruction: 'Needles driven by small motors, or a flat screen, behind an anti-glare cover.',
      failureMode: 'Worn needle motors stick or read wrongly. Screens lose pixels or go dark.',
      architectureDiff: 'Older cars have a separate gauge for each reading. Racing cars show only what the driver needs at a glance.',
    },
  },
  {
    systems: ['80'],
    entry: {
      match: /./, label: 'Cabin',
      beginner: 'The dashboard and console hold the instruments, air vents and switches within reach of the driver.',
      engineering: 'A beam behind the dashboard ties the two sides of the car together and carries the steering column, the heater and the passenger airbag.',
      related: [WHEEL, FLOOR],
    },
    depth: {
      typicalConstruction: 'A moulded or carbon-fibre frame on a metal cross beam, covered in leather, suede, wood or metal trim.',
      failureMode: 'Sunlight dries and shrinks the covering, and clips work loose and rattle.',
      architectureDiff: 'Racing cars leave out all but the instruments and switches. Grand tourers hide the beam under thick padding to keep the cabin quiet.',
    },
  },
  {
    systems: ['85'],
    entry: {
      match: /./, label: 'Heating and cooling',
      beginner: 'Warms or cools the air in the cabin and keeps the windows clear.',
      engineering: 'A compressor, condenser and evaporator move heat out of the cabin air. Warmth comes from the engine coolant, or from an electric heater or heat pump in an electric car.',
      related: [{ code: '60', keyword: 'radiator', label: 'Cooling system' }],
    },
    depth: {
      typicalConstruction: 'A moulded box with a fan, flaps and two small radiators, one hot and one cold, feeding plastic ducts.',
      failureMode: 'Refrigerant leaks away and the air stops being cold. A stuck flap sends air to the wrong vent.',
      architectureDiff: 'Older and racing cars often have a heater only, or nothing. Large saloons control each seat’s air separately.',
    },
  },
  {
    systems: ['15'],
    entry: {
      match: /windscreen|windshield|window|rear glass|\bglass\b/i, label: 'Glass',
      beginner: 'Keeps out the wind and rain and lets you see.',
      engineering: 'A bonded windscreen adds to the stiffness of the body and supports the passenger airbag as it opens.',
      related: [{ code: '10', keyword: 'pillar', label: 'Windscreen pillars' }],
    },
    depth: {
      typicalConstruction: 'The windscreen is two layers of glass with plastic between them. Side windows are usually a single layer of toughened glass.',
      failureMode: 'A stone chip can grow into a crack. Toughened side glass breaks into small blunt pieces.',
      architectureDiff: 'Track cars often use thinner glass or plastic side windows to save weight.',
    },
  },
];

export function cabinNote(name: string, systemCode: string): PartNote | null {
  return NOTES.find((n) => n.systems.includes(systemCode) && n.entry.match.test(name)) ?? null;
}
