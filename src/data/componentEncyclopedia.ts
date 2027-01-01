import { cabinNote } from './cabinNotes';

export type ExplanationMode = 'beginner' | 'engineering';

export interface EncyclopediaEntry {
  match: RegExp;
  label: string;
  beginner: string;
  engineering: string;
  related: { code: string; keyword?: string; label: string }[];
}

/**
 * Dual-depth automotive component encyclopedia (Beginner vs Engineering).
 * Covers core assemblies across ICE, hybrid, and battery-electric architectures.
 * Never claims vehicle-specific measurements; focuses strictly on working principles.
 */
const ENTRIES: EncyclopediaEntry[] = [
  {
    match: /turbocharger|turbo/i,
    label: 'Turbocharger',
    beginner: 'Uses hot exhaust gases leaving the engine to spin a small fan that packs more air into the cylinders, making more power without needing a bigger engine.',
    engineering: 'Exhaust enthalpy drives a radial-inflow turbine coupled by a common shaft to a centrifugal compressor. Compressing intake air raises manifold charge density; an intercooler reduces discharge temperature to mitigate detonation while a wastegate or variable vane ring regulates boost pressure.',
    related: [
      { code: '20', keyword: 'manifold', label: 'Exhaust manifold' },
      { code: '20', keyword: 'plenum', label: 'Intake plenum' },
      { code: '60', keyword: 'radiator', label: 'Cooling system' },
    ],
  },
  {
    match: /caliper/i,
    label: 'Brake caliper',
    beginner: 'Squeezes the brake pads tightly against the spinning disc when you press the pedal, turning speed into heat to slow the car down.',
    engineering: 'Rigid forged monobloc aluminum body bridges the rotor to resist spreading under high hydraulic pressure. Opposed stepped pistons equalize pad pressure and taper leading/trailing thermal wear across the carbon-ceramic friction track while minimizing fluid heat soak.',
    related: [
      { code: '50', keyword: 'rotor', label: 'Brake rotor' },
      { code: '50', keyword: 'pad', label: 'Brake pad' },
      { code: '50', keyword: 'line', label: 'Braided brake line' },
    ],
  },
  {
    match: /piston/i,
    label: 'Piston',
    beginner: 'Moves up and down inside the cylinder like a bicycle pump plunger, pushed downward by each fuel burn to turn the engine.',
    engineering: 'Reciprocating crown transfers peak combustion pressure through the wrist pin to the connecting rod. Compression and scraper rings seal blow-by gases and meter cylinder-wall oil film while crown skirt profile compensates for thermal expansion.',
    related: [
      { code: '20', keyword: 'rod', label: 'Connecting rod' },
      { code: '20', keyword: 'crankshaft', label: 'Crankshaft' },
      { code: '20', keyword: 'head', label: 'Cylinder head' },
    ],
  },
  {
    match: /connecting rod|con-?rod/i,
    label: 'Connecting rod',
    beginner: 'The strong metal arm linking the piston to the crankshaft, turning straight up-and-down motion into spinning motion.',
    engineering: 'Carries alternating compressive combustion loads and high-RPM tensile inertia loads at TDC overlap. The small end articulates around the gudgeon pin while the split big end rides on a hydrodynamic journal bearing around the crankpin.',
    related: [
      { code: '20', keyword: 'piston', label: 'Piston' },
      { code: '20', keyword: 'crankshaft', label: 'Crankshaft' },
    ],
  },
  {
    match: /crankshaft/i,
    label: 'Crankshaft',
    beginner: 'The main spinning backbone at the bottom of the engine that collects pushes from every piston and sends turning force to the gearbox.',
    engineering: 'Converts reciprocating slider-crank forces into continuous rotational torque. Throw spacing and crankpin angular phasing set firing order, primary/secondary balance forces, and torsional harmonics, damped at the nose by a harmonic balancer.',
    related: [
      { code: '20', keyword: 'flywheel', label: 'Flywheel' },
      { code: '20', keyword: 'rod', label: 'Connecting rod' },
      { code: '30', keyword: 'clutch', label: 'Clutch / gearbox' },
    ],
  },
  {
    match: /camshaft|cam cover/i,
    label: 'Camshaft',
    beginner: 'A rod with egg-shaped bumps that spins at half engine speed to push open the valves at exactly the right moment.',
    engineering: 'Eccentric cam lobes govern valve lift profile, duration, and overlap at 0.5× crankshaft speed in a four-stroke cycle. Variable cam phasing shifts intake and exhaust events to trade low-speed scavenging against high-RPM volumetric efficiency.',
    related: [
      { code: '20', keyword: 'head', label: 'Cylinder head' },
      { code: '20', keyword: 'crankshaft', label: 'Crankshaft' },
    ],
  },
  {
    match: /crankcase|cylinder bank|engine block/i,
    label: 'Engine block',
    beginner: 'The main structural metal housing of the engine that holds the cylinders, crankshaft, and cooling passages together.',
    engineering: 'Resists combustion tension between head bolts and main bearing caps alongside drivetrain reaction torque. Internal water jackets and pressurized oil galleries maintain thermal uniformity and hydrodynamic bearing supply.',
    related: [
      { code: '20', keyword: 'head', label: 'Cylinder head' },
      { code: '20', keyword: 'sump', label: 'Oil sump' },
      { code: '60', keyword: 'radiator', label: 'Radiator' },
    ],
  },
  {
    match: /cylinder head/i,
    label: 'Cylinder head',
    beginner: 'Sits on top of the cylinders like a lid full of air passages, valves, and spark plugs that control breathing and ignition.',
    engineering: 'Forms the combustion chamber roof and houses intake/exhaust ports, valve seats, guides, injectors, and spark plugs. Port tumble/swirl geometry directly governs flame speed, knock margin, and discharge coefficient.',
    related: [
      { code: '20', keyword: 'camshaft', label: 'Camshaft' },
      { code: '20', keyword: 'plenum', label: 'Intake plenum' },
      { code: '20', keyword: 'manifold', label: 'Exhaust manifold' },
    ],
  },
  {
    match: /intake plenum|intake manifold/i,
    label: 'Intake plenum',
    beginner: 'The smooth air chamber that splits fresh air evenly between all the engine cylinders before each intake stroke.',
    engineering: 'Plenum volume and runner length tune Helmholtz and acoustic ram-charging resonance peaks to boost volumetric efficiency across target RPM bands while smoothing cylinder-to-cylinder pressure pulsations.',
    related: [
      { code: '20', keyword: 'head', label: 'Cylinder head' },
      { code: '20', keyword: 'turbo', label: 'Turbocharger' },
    ],
  },
  {
    match: /exhaust manifold|catalytic|silencer|tailpipe|exhaust/i,
    label: 'Exhaust system',
    beginner: 'Carries hot spent gases away from the engine, cleans up harmful emissions, quietens the sound, and vents them out the back.',
    engineering: 'Primary runner length and collector merging shape pressure-wave scavenging to aid cylinder evacuation. Three-way catalytic substrates oxidize CO/HC and reduce NOx near stoichiometric air-fuel ratio before Helmholtz/absorptive silencers attenuate acoustic peaks.',
    related: [
      { code: '20', keyword: 'head', label: 'Cylinder head' },
      { code: '35', keyword: 'catalytic', label: 'Catalytic converter' },
      { code: '35', keyword: 'silencer', label: 'Rear silencer' },
    ],
  },
  {
    match: /battery pack|battery module|battery tray|battery lid|battery housing|battery enclosure|battery cell|h-shaped.*battery|structural.*battery|hybrid battery|traction battery/i,
    label: 'Traction battery pack',
    beginner: 'Stores electricity inside hundreds or thousands of cells under the floor so the car keeps a low, stable centre of gravity.',
    engineering: 'Series-parallel cell modules set pack voltage and amp-hour capacity. A sealed structural enclosure integrates liquid cold plates, pyro-fuses, contactors, and cell-level thermal/voltage sensing under the battery management unit.',
    related: [
      { code: '25', keyword: 'inverter', label: 'Power inverter' },
      { code: '25', keyword: 'motor', label: 'Electric motor' },
      { code: '60', keyword: 'chiller', label: 'Battery cooling' },
    ],
  },
  {
    match: /electric.*motor|traction motor/i,
    label: 'Electric motor',
    beginner: 'Uses spinning magnetic fields powered by the battery to turn the wheels smoothly and instantaneously with no shifting delay.',
    engineering: 'Three-phase AC excitation drives synchronous torque from zero RPM up to base speed before field weakening extends high-speed power. During deceleration the rotor reverses torque sign to act as a regenerative generator.',
    related: [
      { code: '25', keyword: 'inverter', label: 'Inverter' },
      { code: '25', keyword: 'gearbox', label: 'Reduction gearbox' },
      { code: '25', keyword: 'battery', label: 'Battery pack' },
    ],
  },
  {
    match: /inverter/i,
    label: 'Power inverter',
    beginner: 'Converts direct-current electricity from the battery into carefully timed alternating current that controls how fast and hard the electric motor pulls.',
    engineering: 'High-frequency SiC or IGBT half-bridge switches synthesize three-phase PWM current waveforms via field-oriented control (FOC), governing torque sign, phase advance, and regenerative power recovery.',
    related: [
      { code: '25', keyword: 'motor', label: 'Electric motor' },
      { code: '25', keyword: 'battery', label: 'Battery pack' },
    ],
  },
  {
    match: /gearbox|transmission|pdk|transaxle|gear pair/i,
    label: 'Transmission',
    beginner: 'Matches the engine speed to road speed using different gear ratios so the car pulls strongly off the line and cruises calmly on the highway.',
    engineering: 'Multi-ratio helical gear sets multiply torque and widen usable speed range. Dual-clutch architectures pre-select the adjacent gear on the alternate layshaft to execute overlap shifts with minimal torque interruption.',
    related: [
      { code: '30', keyword: 'clutch', label: 'Clutch / converter' },
      { code: '30', keyword: 'differential', label: 'Differential' },
      { code: '20', keyword: 'flywheel', label: 'Flywheel' },
    ],
  },
  {
    match: /clutch|torque converter|flywheel/i,
    label: 'Clutch assembly',
    beginner: 'Smoothly connects and disconnects the engine from the gearbox so the car can stop without stalling and shift between gears cleanly.',
    engineering: 'Friction or hydraulic coupling decouples engine inertia during ratio changes and launch slip. Dual-mass flywheels and torsional springs attenuate firing-order torque spikes before they excite gear rattle.',
    related: [
      { code: '30', keyword: 'gearbox', label: 'Gearbox' },
      { code: '20', keyword: 'crankshaft', label: 'Crankshaft' },
    ],
  },
  {
    match: /differential/i,
    label: 'Differential',
    beginner: 'Lets the left and right wheels spin at different speeds when turning a corner so the tyres do not scrub or hop.',
    engineering: 'Bevel planetary gearset splits input torque while allowing unequal axle speeds. Limited-slip or electronically controlled clutch packs bias torque across the axle to resist inner-wheel spin under corner-exit acceleration.',
    related: [
      { code: '30', keyword: 'drive shaft', label: 'Drive shafts' },
      { code: '30', keyword: 'gearbox', label: 'Gearbox' },
    ],
  },
  {
    match: /wishbone|control arm|multilink|upright|hub/i,
    label: 'Suspension linkage',
    beginner: 'Strong hinged arms that let the wheel bounce smoothly over bumps while keeping the tyre firmly pointed and flat on the road.',
    engineering: 'Defines instant centre height, camber-gain curve under jounce, anti-dive/anti-squat geometry, and caster trail. Double-wishbone and multi-link layouts decouple longitudinal compliance from lateral stiffness under braking and cornering.',
    related: [
      { code: '40', keyword: 'spring', label: 'Coil spring' },
      { code: '40', keyword: 'damper', label: 'Damper' },
      { code: '50', keyword: 'disc', label: 'Brake disc' },
    ],
  },
  {
    match: /coil spring|spring/i,
    label: 'Suspension spring',
    beginner: 'Carries the weight of the car and absorbs the energy of bumps so the cabin stays calm instead of jolting.',
    engineering: 'Helical torsion element converts vertical wheel displacement into stored elastic potential energy. Wheel rate (spring rate scaled by motion ratio squared) sets sprung natural frequency and steady-state roll balance.',
    related: [
      { code: '40', keyword: 'damper', label: 'Damper' },
      { code: '40', keyword: 'wishbone', label: 'Wishbone' },
    ],
  },
  {
    match: /damper|shock/i,
    label: 'Damper',
    beginner: 'Stops the springs from bouncing up and down repeatedly after a bump by turning motion gently into heat inside oil valves.',
    engineering: 'Viscous hydraulic dashpot dissipates kinetic energy across asymmetric compression and rebound shim stacks. Low-speed damping manages pitch/roll transients while high-speed blow-off manages sharp kerb impacts.',
    related: [
      { code: '40', keyword: 'spring', label: 'Coil spring' },
      { code: '40', keyword: 'anti-roll', label: 'Anti-roll bar' },
    ],
  },
  {
    match: /anti-roll|sway bar/i,
    label: 'Anti-roll bar',
    beginner: 'A springy steel bar linking left and right wheels so the car leans less in fast corners without making straight-line bumps harsh.',
    engineering: 'Torsional beam reacts only to differential wheel travel (body roll), adding roll stiffness independently of heave ride rate to tune front-to-rear lateral load transfer distribution.',
    related: [
      { code: '40', keyword: 'wishbone', label: 'Wishbone' },
      { code: '40', keyword: 'damper', label: 'Damper' },
    ],
  },
  {
    match: /steering rack|tie rod|steering column/i,
    label: 'Steering system',
    beginner: 'Turns movements of the steering wheel into smooth left-and-right angling of the front wheels so the car points where you steer.',
    engineering: 'Pinion-and-rack gearing converts rotational driver input into lateral tie-rod displacement across the steering arms, geometry-tuned for Ackermann ratio, minimal bump steer, and predictable on-centre torque feedback.',
    related: [
      { code: '80', keyword: 'wheel', label: 'Steering wheel' },
      { code: '40', keyword: 'upright', label: 'Front upright' },
    ],
  },
  {
    match: /brake disc|rotor|caliper/i,
    label: 'Braking assembly',
    beginner: 'Squeezes friction pads onto a spinning disc attached to the wheel, turning the car\'s forward speed into heat to slow down safely.',
    engineering: 'Hydraulic piston clamping force generates friction torque across effective rotor radius. Internal radial cooling vanes reject transient kinetic energy; rigid monoblock calipers minimize pad taper and pedal compliance.',
    related: [
      { code: '55', keyword: 'wheel', label: 'Wheel & tyre' },
      { code: '50', keyword: 'master', label: 'Master cylinder' },
    ],
  },
  {
    match: /radiator|cooling fan|coolant/i,
    label: 'Cooling circuit',
    beginner: 'Uses moving outside air flowing through thin metal fins to pull heat away from the engine, brakes, or battery.',
    engineering: 'Liquid-to-air fin-and-tube heat exchanger rejects waste thermal load proportional to coolant mass flow and ram-air ΔT. Shrouded electric fans maintain airflow margin at low vehicle speed and idle.',
    related: [
      { code: '20', keyword: 'water pump', label: 'Water pump' },
      { code: '60', keyword: 'pipe', label: 'Coolant pipe' },
    ],
  },
  {
    match: /rear wing|diffuser|splitter|airfoil|endplate|dorsal fin/i,
    label: 'Aerodynamic surface',
    beginner: 'Shapes the air rushing over and under the car to gently press the tyres harder onto the road at speed for extra grip and stability.',
    engineering: 'Inverted-camber wings and expanding underbody venturi tunnels accelerate local flow to create a static pressure differential across the surface, trading induced drag for speed-squared vertical downforce (L ∝ ½ρv²SC_L).',
    related: [
      { code: '65', keyword: 'wing', label: 'Rear wing' },
      { code: '65', keyword: 'diffuser', label: 'Diffuser' },
      { code: '65', keyword: 'splitter', label: 'Front splitter' },
    ],
  },
  {
    match: /fuel tank|fuel pump|fuel line|filler neck/i,
    label: 'Fuel system',
    beginner: 'Safely stores fuel low in the car and pumps it steadily forward to the engine under controlled pressure.',
    engineering: 'Baffled bladder or moulded tank prevents slosh starvation under lateral G. In-tank lift pump feeds high-pressure direct-injection pumps regulated to match stoichiometric or lambda-enriched load demands.',
    related: [
      { code: '20', keyword: 'plenum', label: 'Intake system' },
      { code: '20', keyword: 'head', label: 'Cylinder head' },
    ],
  },
  {
    match: /onboard charger|dc-dc|battery management|charging inlet|high-voltage/i,
    label: 'EV power electronics',
    beginner: 'Safely manages charging from a plug, monitors every battery cell, and steps high voltage down to run lights and screens.',
    engineering: 'Onboard AC/DC rectifier handles grid charging while the isolated buck DC-DC converter replaces the 12 V alternator. The BMS enforces cell voltage, current, and thermal envelopes and controls main pyro-fuse contactors.',
    related: [
      { code: '25', keyword: 'battery', label: 'Battery pack' },
      { code: '25', keyword: 'inverter', label: 'Power inverter' },
    ],
  },
  {
    match: /alternator|water pump|starter motor|ignition coil|expansion tank|12 v battery|control unit|\becu\b/i,
    label: 'Ancillary & control',
    beginner: 'Helper parts that crank the engine to start, keep the battery topped up, spark the fuel, circulate coolant, or coordinate the car electronically.',
    engineering: 'Engine and transmission control units execute closed-loop fuel, spark, cam-phase, and shift-pressure maps from sensor inputs while belt- or electrically-driven ancillaries maintain electrical bus stability and coolant pressure.',
    related: [
      { code: '20', keyword: 'crankcase', label: 'Engine block' },
      { code: '60', keyword: 'radiator', label: 'Radiator' },
    ],
  },
  {
    match: /floor pan|bulkhead|side sill|a-pillar|rail|bumper beam|spaceframe|monocoque/i,
    label: 'Chassis structure',
    beginner: 'Forms the strong protective safety cage around passengers and holds the suspension, engine, and body straight under hard cornering.',
    engineering: 'Primary load-bearing tub and triangulated crash rails resist bending and torsional twist so suspension kinematics remain predictable. Controlled crush zones absorb frontal and rear impact energy ahead of the rigid passenger cell.',
    related: [
      { code: '40', keyword: 'wishbone', label: 'Suspension' },
      { code: '15', keyword: 'door', label: 'Body panels' },
    ],
  },
  {
    match: /tyre|wheel rim/i,
    label: 'Wheel & tyre',
    beginner: 'The tyre is the only part touching the road — its rubber flexes and grips while the lightweight rim connects it to the brakes and axle.',
    engineering: 'Pneumatic carcass generates lateral cornering force via slip angle and longitudinal traction via slip ratio inside a compact contact patch. Wheel width, offset, and rotational inertia govern steering response and unsprung mass.',
    related: [
      { code: '50', keyword: 'disc', label: 'Brake disc' },
      { code: '40', keyword: 'upright', label: 'Upright & hub' },
    ],
  },
  {
    match: /seat|dashboard|steering wheel|cluster|pedal|door|bonnet|roof|decklid|mirror/i,
    label: 'Body & cabin',
    beginner: 'Keeps occupants protected, comfortable, and in control while shaping the smooth outer skin that slices through the air.',
    engineering: 'Ergonomic seating and H-point geometry anchor driver visibility and lateral support; closures balance torsional seal stiffness, mass, and crash-latch integrity while exterior glazing and mirrors manage boundary-layer wind noise.',
    related: [
      { code: '45', keyword: 'column', label: 'Steering column' },
      { code: '10', keyword: 'floor', label: 'Floor structure' },
    ],
  },
];

/** Air-cooling parts of an engine: the radiator texts, which the words "cooling fan" would find, are wrong for them. */
export const AIR_COOLING = /engine cooling fan|cooling fan housing|cylinder cooling duct/i;

/** `general: false` leaves out the text of the whole system, for a part that has its own description. */
export function getEncyclopediaEntry(name: string, systemCode: string, general = true): EncyclopediaEntry | null {
  if (AIR_COOLING.test(name)) return null;
  const own = cabinNote(name, systemCode);
  if (own) return own.entry;
  for (const e of ENTRIES) {
    if (e.match.test(name)) return e;
  }
  if (!general) return null;
  const bySystem: Record<string, string> = {
    '10': 'floor pan',
    '15': 'door',
    '20': 'engine block',
    '25': 'electric motor',
    '30': 'gearbox',
    '35': 'exhaust',
    '40': 'wishbone',
    '45': 'steering rack',
    '50': 'brake disc',
    '55': 'tyre',
    '60': 'radiator',
    '65': 'rear wing',
    '70': 'fuel tank',
    '75': 'control unit',
    '80': 'seat',
  };
  const fallback = bySystem[systemCode];
  return fallback ? ENTRIES.find((e) => e.match.test(fallback)) ?? null : null;
}
