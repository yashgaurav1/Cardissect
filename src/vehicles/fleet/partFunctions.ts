/**
 * Authoritative engineering descriptions for fleet dissection components.
 * "What it does": general engineering function by part type in plain language.
 * No numbers, no car-specific claims. Labelled "General function".
 */

import { EXTRA_PRECISE } from './partFunctionExtras';

export interface PartFunctionInfo {
  /** True when the text was written for this very part, in plain words. */
  ownText?: boolean;
  functionText: string;
  sizedBy?: string[];
}

export const GEOMETRY_FUNCTIONS: Record<string, PartFunctionInfo> = {
  'turbocharger': {
    functionText: 'Exhaust-driven radial turbine driving a centrifugal compressor wheel to increase intake air density and mass flow entering the engine.',
  },
  'engine-block': {
    functionText: 'Houses the cylinder bores, crankshaft main bearings, and internal coolant and oil passages, forming the primary structural block of the internal combustion engine.',
    sizedBy: ['Cylinder bore', 'Piston stroke', 'Engine displacement', 'Cylinder count'],
  },
  'brake-disc': {
    functionText: 'Provides friction surface for brake pads to convert vehicle kinetic energy into thermal energy.',
    sizedBy: ['Disc diameter', 'Disc thickness'],
  },
  'brake-caliper': {
    functionText: 'Clamps the pads onto the disc when the brake pedal is pressed.',
    sizedBy: ['Disc diameter', 'Caliper piston count'],
  },
  'wheel-rim': {
    functionText: 'Rotational alloy or carbon wheel supporting the tyre bead, housing the brake caliper and disc, and securing to the hub.',
    sizedBy: ['Rim diameter', 'Tyre section width'],
  },
  'tyre': {
    functionText: "Carries the car's weight and passes drive, braking and cornering forces to the road through the tyre's contact patch.",
    sizedBy: ['Tyre section width', 'Aspect ratio', 'Rim diameter'],
  },
  'gearbox': {
    functionText: 'Multi-speed transmission providing selectable torque multiplication ratios and reversing capability between the engine and drive wheels.',
    sizedBy: ['Gear count', 'Engine torque'],
  },
  'exhaust-silencer': {
    functionText: 'Acoustic expansion chamber with internal baffles and sound-absorbing packing to attenuate exhaust pressure pulsations.',
    sizedBy: ['Engine displacement', 'Exhaust layout'],
  },
  'catalytic-converter': {
    functionText: 'Emissions control device utilizing catalytic precious metal substrates to convert combustion by-products into inert gases.',
  },
  'exhaust-pipe': {
    functionText: 'Conduit routing hot exhaust gases from the manifolds through emissions treatment and sound attenuation to atmospheric discharge.',
  },
  'battery-pack': {
    functionText: 'High-voltage traction battery pack providing electrochemical energy storage to power the electric drive motors and auxiliary systems.',
    sizedBy: ['Battery capacity kWh'],
  },
  'electric-motor': {
    functionText: 'Permanent magnet or induction electric motor converting traction battery electrical energy into rotational drive torque.',
    sizedBy: ['Electric motor count', 'Motor power'],
  },
  'chassis-monocoque': {
    functionText: 'Primary structural passenger cell providing torsional stiffness, crash impact load paths, and cabin occupant protection.',
    sizedBy: ['Wheelbase', 'Overall width', 'Cabin length'],
  },
  'suspension-damper': {
    functionText: 'Telescopic hydraulic or active shock absorber controlling suspension spring bounce and rebound oscillations to stabilize vehicle pitch and roll.',
  },
  'suspension-wishbone': {
    functionText: 'Articulated suspension control arm guiding corner kinematics, managing wheel camber gain, and transmitting dynamic loads into the chassis.',
    sizedBy: ['Track width'],
  },
  'steering-rack': {
    functionText: 'Linear rack-and-pinion actuator translating driver steering wheel rotational input into lateral tie-rod motion to turn the steered wheels.',
    sizedBy: ['Front track width'],
  },
  'cooling-radiator': {
    functionText: 'Liquid-to-air heat exchanger rejecting engine and powertrain thermal heat to passing ambient airflow.',
    sizedBy: ['Overall width', 'Engine displacement'],
  },
  'seat': {
    functionText: 'Ergonomic seating bucket supporting vehicle occupants and anchoring multi-point safety restraints.',
  },
  'radiator-grille': {
    functionText: 'Forward intake grille admitting ambient cooling airflow into the front heat exchangers while expressing marque front identity.',
  },
  'body-envelope': {
    functionText: 'Aerodynamic external coachwork defining exterior surface contours, cooling intake openings, and vehicle silhouette.',
    sizedBy: ['Overall length', 'Overall width', 'Overall height', 'Overhangs'],
  },
  'glazing': {
    functionText: 'Transparent safety glazing providing forward and surrounding visibility while shielding occupants from aerodynamic wind pressure.',
  },
  'differential': {
    functionText: 'Epicyclic or bevel gear unit allowing left and right driven wheels to rotate at different speeds during cornering while transmitting drive torque.',
  },
  'drive-shaft': {
    functionText: 'Articulated torque-transmitting shaft conveying rotational drive from the differential to the driven wheel hubs.',
  },
  'propeller-shaft': {
    functionText: 'Rotational longitudinal drive shaft transmitting engine torque from the transmission to the front or rear drive axle.',
  },
  'fuel-pump': {
    functionText: 'Meters fuel and delivers it under pressure to the engine.',
  },
  'fuel-tank': {
    functionText: 'Reservoir storing combustible liquid fuel securely within the protected lower vehicle architecture.',
  },
  'crankshaft': {
    functionText: 'Converts the reciprocating motion of the pistons into rotation through offset crank throws, delivering engine torque to the flywheel and clutch.',
  },
  'connecting-rod': {
    functionText: 'Links each piston to its crank throw, carrying combustion load in compression and inertia load in tension at every stroke.',
  },
  'piston': {
    functionText: 'Seals the combustion chamber with its rings and transfers gas pressure through the gudgeon pin to the connecting rod.',
  },
  'cylinder-head': {
    functionText: 'Closes the top of the cylinders and carries the valves, ports and camshafts that control the flow of charge in and exhaust out.',
  },
  'intake-plenum': {
    functionText: 'Collects and distributes incoming air to each cylinder runner; throttles or carburettors meter the charge that enters it.',
  },
  'structure-rail': {
    functionText: 'Load-bearing structural member that carries suspension and crash loads into the passenger cell and protects the occupants.',
  },
  'steering-wheel': {
    functionText: 'Driver input for steering, connected through the column to the rack.',
  },
  'instrument-cluster': {
    functionText: 'Shows the driver speed, engine speed, gear and warnings, fed by the vehicle data network.',
  },
  'control-unit': {
    functionText: 'Electronic control unit that reads sensors and commands actuators, such as fuel injection, ignition timing and throttle.',
  },
  'cockpit': {
    functionText: 'Driver environment: dashboard, centre console and controls that place the gear selector, switches and displays within reach.',
  },
  'door': {
    functionText: 'Hinged closure giving access to the cabin; carries the side-impact beam, window regulator and door latch.',
  },
  'body-panel': {
    functionText: 'Outer body panel that closes the structure, shapes the airflow and opens for access to the compartment beneath.',
  },
  'rear-wing': {
    functionText: 'Inverted aerofoil that turns the airflow upward to press the rear axle down (downforce), trading some drag for grip at speed.',
  },
  'diffuser': {
    functionText: 'Expanding underbody channels that slow the air leaving the floor, lowering pressure under the car to create downforce.',
  },
};

interface PartRule {
  pattern: RegExp;
  functionText: string;
  sizedBy?: string[];
}

const RULES: PartRule[] = [
  // Exterior trim and lamps (before the wheel and aero rules, which share words with them)
  { pattern: /wheel.arch.trim/i, functionText: 'Edge trim around the wheel opening that protects the paint from stones and stiffens the lip of the panel.' },
  { pattern: /headlamp/i, functionText: 'Clear outer lens that seals the headlamp and shapes its beam onto the road ahead.' },
  { pattern: /rear.lamp.panel/i, functionText: 'Dark panel across the tail that houses the rear lamps and carries their wiring and seals.' },
  { pattern: /tail.lamp/i, functionText: 'Red outer lens for the tail, brake and fog lamps, making the car and its braking visible to traffic behind.' },
  { pattern: /exterior.mirror/i, functionText: 'Door-mounted mirror giving the driver a view along the side of the car and the lane behind.' },
  { pattern: /door.card/i, functionText: 'Inner door lining that covers the door mechanism and carries the handle, armrest and switches.' },
  { pattern: /side.skirt/i, functionText: 'Lower side panel that covers the sill and limits air spilling under the car from the side.' },
  { pattern: /bumper.valance/i, functionText: 'Lower rear bumper panel that closes the tail around the exhaust and guides air leaving the underbody.' },

  // Wheels and Tyres
  { pattern: /tyre|tire|wheel.and.tyre|wheel.tire|cup[- ]2/i, functionText: "Carries the car's weight and passes drive, braking and cornering forces to the road through the tyre's contact patch.", sizedBy: ['Tyre section width', 'Aspect ratio', 'Rim diameter'] },
  { pattern: /centrelock|center.lock|knockoff|knock.off|wheel.nut/i, functionText: 'High-torque central retention nut securing the wheel assembly rigidly to the rotating drive hub.' },
  { pattern: /\bwheel\.rim\b|\brim\b|\balloy\.wheel\b|\bforged\.wheel\b|\bmagnesium\.wheel\b|\bmodular\.wheel\b|\broad\.wheel\b|\bwheels\b/i, functionText: 'Rotational alloy or carbon wheel supporting the tyre bead, housing the brake caliper and disc, and securing to the hub.', sizedBy: ['Rim diameter', 'Tyre section width'] },

  // Brakes
  { pattern: /caliper|pad/i, functionText: 'Clamps the pads onto the disc when the brake pedal is pressed.', sizedBy: ['Disc diameter', 'Caliper piston count'] },
  { pattern: /drum.brake|alfin/i, functionText: 'Friction brake assembly where internal hydraulic shoes press outward against a rotating finned drum to generate stopping torque.' },
  { pattern: /rotor|brake.disc|disc|pccb|carbon.ceramic|ccst|brakes/i, functionText: 'Provides friction surface for brake pads to convert vehicle kinetic energy into thermal energy.', sizedBy: ['Disc diameter', 'Disc thickness'] },
  { pattern: /\babs\b|stability.control|\besp\b|modulator/i, functionText: 'Electro-hydraulic valve block modulating brake pressure at individual wheels to prevent lockup and maintain directional control.' },
  { pattern: /brake.fluid|reservoir/i, functionText: 'Hydraulic reservoir holding pressurized brake fluid to feed the master cylinder and anti-lock braking circuitry.' },
  { pattern: /master.cylinder|brake.booster/i, functionText: 'Hydraulic cylinder converting driver brake pedal input into pressurized fluid displacement throughout the dual-circuit braking system.' },
  { pattern: /brake.line|brake.hose|brake.duct/i, functionText: 'Reinforced hydraulic conduits and air channels supplying pressurized fluid or cooling air to brake assemblies.' },

  // Suspension & Steering
  { pattern: /upright|knuckle|wheel.carrier|hub/i, functionText: 'Corner suspension upright supporting the wheel hub bearings, steering arm knuckle, and upper and lower suspension link pivots.' },
  { pattern: /camber.link|suspension.link|wishbone|control.arm|multilink|multi.link|trailing.arm|5[- ]link/i, functionText: 'Articulated suspension control arm guiding corner kinematics, managing wheel camber gain, and transmitting dynamic loads into the chassis.', sizedBy: ['Track width'] },
  { pattern: /active.ride|active.roll|earc|dssv|pushrod|rcc.suspension|magnetorheological|scm.e/i, functionText: 'High-response active suspension actuator adjusting hydraulic or electromechanical forces to counteract vehicle body roll, pitch, and heave.' },
  { pattern: /damper|shock|absorber|strut|suspension/i, functionText: 'Telescopic hydraulic or active shock absorber controlling suspension spring bounce and rebound oscillations to stabilize vehicle pitch and roll.' },
  { pattern: /spring|coil|torsion.bar|helper.spring/i, functionText: 'Elastic suspension coil spring supporting vehicle sprung mass and storing energy during road surface bump deflections.' },
  { pattern: /anti.roll|sway.bar|stabilizer/i, functionText: 'Transverse torsion bar linking left and right suspension corners to resist lateral vehicle body roll during cornering.', sizedBy: ['Track width'] },
  { pattern: /steering.rack|steering.gear|rack.and.pinion|epas/i, functionText: 'Linear rack-and-pinion actuator translating driver steering wheel rotational input into lateral tie-rod motion to turn the steered wheels.', sizedBy: ['Front track width'] },
  { pattern: /tie.rod|track.rod|steering.arm/i, functionText: 'Articulated steering linkage transmitting lateral displacement from the steering rack to the wheel upright steering arm.', sizedBy: ['Front track width'] },
  { pattern: /steering.column|steering.shaft/i, functionText: 'Rotational shaft assembly transferring steering wheel angle from the cockpit to the steering rack input pinion.' },
  { pattern: /steering.motor|servo.motor/i, functionText: 'Electric servo motor providing variable assist torque directly to the steering rack or column based on road speed.' },
  { pattern: /rear.axle.steering|rear.steer|steering.actuator|wheel.steering/i, functionText: 'Electromechanical actuator adjusting rear wheel toe angles dynamically to improve low-speed agility and high-speed stability.' },

  // Aerodynamics & Body Exterior
  { pattern: /rear.wing|wing.blade|spoiler|swanneck|longtail.airbrake|airbrake/i, functionText: 'Aerodynamic surface generating downward aerodynamic force on the rear axle to enhance high-speed cornering stability and traction.' },
  { pattern: /wing.strut|wing.pylon|pylon/i, functionText: 'Aerodynamic structural support pylon mounting the rear wing element securely to the rear chassis or decklid.' },
  { pattern: /buttress/i, functionText: 'Sculptured aerodynamic buttress directing laminar airflow smoothly from the roofline to the rear aerodynamic surfaces.' },
  { pattern: /grille|pantheon/i, functionText: 'Forward intake grille admitting ambient cooling airflow into the front heat exchangers while expressing marque front identity.' },
  { pattern: /flap|active.front|active.rear|drs/i, functionText: 'Actuated aerodynamic control surface adjusting downforce and drag trim dynamically based on speed and braking requirements.' },
  { pattern: /splitter|front.lip|undertray.splitter/i, functionText: 'Forward horizontal aerodynamic blade creating high static pressure above and low pressure beneath to produce front-axle downforce.' },
  { pattern: /diffuser/i, functionText: 'Upward-expanding underbody aero channel accelerating air extraction beneath the vehicle to generate underfloor ground-effect suction.' },
  { pattern: /underbody|underfloor|aero.tray/i, functionText: 'Smooth flat underfloor panels minimizing aerodynamic turbulence beneath the chassis and protecting mechanical assemblies.' },
  { pattern: /intake.scoop|air.scoop|louver|louvre|duct|vent/i, functionText: 'Duct or aperture channeling cooling airflow to radiators, oil coolers, brake assemblies, or engine combustion airboxes.' },
  { pattern: /bonnet|hood|front.lid/i, functionText: 'Hinged forward body lid covering the luggage compartment, front cooling radiators, or forward chassis components.' },
  { pattern: /clamshell/i, functionText: 'Large single-piece forward or rear structural body section tilting open to grant immediate access to the chassis and mechanical powertrain.' },
  { pattern: /decklid|engine.cover|tailgate|boot|trunk/i, functionText: 'Rear enclosure panel securing the rear cargo compartment or covering the mid/rear powertrain bay.' },
  { pattern: /door|door.outer|door.shell/i, functionText: 'Hinged side access closure incorporating side-impact beams, latching mechanisms, and exterior styling surfaces.' },
  { pattern: /roof/i, functionText: 'Upper cabin closure protecting occupants from weather and maintaining vehicle rollover structural geometry.' },
  { pattern: /fender|wing|quarter.panel/i, functionText: 'External wheel housing panel managing passing airflow around the wheel openings and containing road spray.' },
  { pattern: /mirror/i, functionText: 'Aerodynamically shaped exterior rear-view mirror housing providing driver rearward visibility with minimal aerodynamic drag.' },
  { pattern: /windscreen|windshield|window|glass|glazing/i, functionText: 'Transparent safety glazing providing forward and surrounding visibility while shielding occupants from aerodynamic wind pressure.' },
  { pattern: /bumper|fascia/i, functionText: 'Front or rear exterior aerodynamic bumper fascia housing lights, sensors, grilles, and aerodynamic ducting.' },
  { pattern: /body.envelope|coachwork|body.panel|bodywork|body.shell|composite.body|kamm.tail|longtail.body/i, functionText: 'Aerodynamic external coachwork defining exterior surface contours, cooling intake openings, and vehicle silhouette.', sizedBy: ['Overall length', 'Overall width', 'Overall height', 'Overhangs'] },

  // Chassis & Structural Frame
  { pattern: /spaceframe|monocoque|monocage|unibody|tub|chassis.tub|spine|passenger.cell|backbone.chassis/i, functionText: 'Primary structural passenger cell providing torsional stiffness, crash impact load paths, and cabin occupant protection.', sizedBy: ['Wheelbase', 'Overall width', 'Cabin length'] },
  { pattern: /subframe|cradle|carrier|crossmember/i, functionText: 'Rigid structural cradle mounting powertrain or suspension linkages and distributing mechanical forces into the main monocoque.' },
  { pattern: /rail|longitudinal|crash.box|deformation|impact.beam/i, functionText: 'Deformable structural beam engineered with progressive crumple zones to absorb and dissipate kinetic impact energy during collisions.' },
  { pattern: /pillar|roof.rail/i, functionText: 'High-strength structural cabin pillar and roof header reinforcing the passenger cell against impact intrusion and rollover loads.' },
  { pattern: /floor|floor.pan/i, functionText: 'Lower structural foundation of the passenger cell providing torsional stiffness, crash load paths, and cabin occupant floor mounting.', sizedBy: ['Wheelbase', 'Overall width', 'Cabin length'] },
  { pattern: /sill|rocker/i, functionText: 'Longitudinal structural box section running along the lower perimeter of the cabin providing side-impact intrusion resistance and bending strength.', sizedBy: ['Wheelbase', 'Overall width'] },
  { pattern: /bulkhead|firewall/i, functionText: 'Transverse structural partition isolating the passenger compartment from mechanical powertrain components, heat, noise, and fluids.', sizedBy: ['Overall width', 'Ground clearance'] },
  { pattern: /roll.cage|roll.hoop|clubsport/i, functionText: 'Rigid tubular safety cage reinforcing cabin occupant survival space during rollover or high-speed track impacts.' },
  { pattern: /tunnel/i, functionText: 'Central longitudinal structural backbone providing high torsional and bending stiffness through the centre of the vehicle.' },

  // Engine Internals & Combustion
  { pattern: /v16.engine|v12.engine|v10.engine|v8.engine|v6.engine|inline.6|engine.assembly|s70[- ]2|tipo[- ]f140|m120|m198|427[- ]fe|gma|cosworth/i, functionText: 'Multi-cylinder internal combustion engine assembly converting combustion thermal energy into rotational drive torque.', sizedBy: ['Displacement', 'Cylinder count'] },
  { pattern: /crankcase|engine.block|cylinder.block|v16.block/i, functionText: 'Houses the cylinder bores, crankshaft main bearings, and internal coolant and oil passages, forming the primary structural block of the internal combustion engine.', sizedBy: ['Cylinder bore', 'Piston stroke', 'Engine displacement', 'Cylinder count'] },
  { pattern: /oil.sump|oil.pan|sump/i, functionText: 'Reservoir at the base of the crankcase collecting circulating engine oil for lubrication and thermal management before return via the pressure or scavenge pumps.', sizedBy: ['Engine length', 'Crankcase width'] },
  { pattern: /crankshaft/i, functionText: 'Converts reciprocating linear piston motion into rotational driving torque through offset crankpins and counterweights, delivering mechanical power to the flywheel.', sizedBy: ['Piston stroke', 'Cylinder count'] },
  { pattern: /flywheel|flexplate/i, functionText: 'Rotational inertia mass mounted to the output end of the crankshaft that dampens torsional vibrations and provides a friction face or drive hub for the transmission.', sizedBy: ['Piston stroke', 'Crankcase dimensions'] },
  { pattern: /timing.cover|chain.cover/i, functionText: 'Encloses the front-facing camshaft timing drive chains or gears and the front crankshaft seal to retain engine oil and exclude debris.', sizedBy: ['Crankcase dimensions', 'Deck height'] },
  { pattern: /timing.chain|timing.belt|sprocket|timing.drive/i, functionText: 'Synchronizes crankshaft and camshaft rotation to ensure microsecond-accurate intake and exhaust valve timing.' },
  { pattern: /cylinder.bank/i, functionText: 'Structural cylinder group containing precision-machined liners in which the pistons reciprocate under combustion gas pressure.', sizedBy: ['Cylinder bore', 'Piston stroke', 'Deck height'] },
  { pattern: /cylinder.head/i, functionText: 'Caps the cylinder block, containing the combustion chambers, intake and exhaust gas ports, spark plugs, and valvetrain guide assemblies.', sizedBy: ['Cylinder bore', 'Cylinder count'] },
  { pattern: /cam.cover|valve.cover/i, functionText: 'Seals the upper valvetrain compartment atop the cylinder head to retain lubricating oil while providing mounting bosses for ignition coils.', sizedBy: ['Cylinder bore', 'Engine length'] },
  { pattern: /camshaft/i, functionText: 'Rotates at half crankshaft speed via the timing drive to actuate the intake or exhaust poppet valves according to predetermined lift and duration profiles.', sizedBy: ['Engine length'] },
  { pattern: /valve|follower|tappet|rocker/i, functionText: 'Precision poppet valve and actuating follower mechanism opening and closing combustion chamber gas ports under spring control.' },
  { pattern: /piston/i, functionText: 'Transfers combustion gas pressure downward through the connecting rod to the crankshaft, sealed against the cylinder wall by compression and oil-control rings.', sizedBy: ['Cylinder bore', 'Piston stroke'] },
  { pattern: /connecting.rod|rod.cyl/i, functionText: 'High-strength structural link converting reciprocating piston travel into crankshaft rotation, transmitting combustion thrust and inertial loads.', sizedBy: ['Piston stroke', 'Cylinder bore'] },
  { pattern: /wrist.pin|piston.pin|pin.cyl/i, functionText: 'Precision hardened pin articulating the small end of the connecting rod inside the piston crown.' },
  { pattern: /piston.ring|rings.cyl/i, functionText: 'Expanding metallic split rings maintaining gas-tight combustion chamber sealing and wiping excess lubricating oil from the cylinder walls.' },
  { pattern: /ignition|spark.plug/i, functionText: 'High-voltage transformer supplying timed electrical discharges to the spark plug to ignite the compressed air-fuel charge in the combustion chamber.' },
  { pattern: /exhaust.manifold|header/i, functionText: 'Gathers high-temperature exhaust gases from individual cylinder exhaust ports and routes them into the catalytic converters or turbocharger turbine housings.', sizedBy: ['Cylinder bore', 'Engine length'] },
  { pattern: /intake.plenum|intake.manifold|throttle/i, functionText: 'Acoustic volume and runner assembly distributing filtered ambient or forced-induction charge air uniformly across the cylinder intake ports.', sizedBy: ['Engine length', 'Cylinder bore'] },
  { pattern: /air.filter|filter.element/i, functionText: 'High-flow filtration medium extracting particulate debris from incoming atmospheric charge air before entry into the induction runners.' },
  { pattern: /turbo|compressor|turbine/i, functionText: 'Exhaust-driven radial turbine driving a centrifugal compressor wheel to increase intake air density and mass flow entering the engine.' },
  { pattern: /intercooler|charge.cooler/i, functionText: 'Heat exchanger cooling compressed intake air from turbochargers to increase air charge density and suppress engine knock.' },
  { pattern: /alternator|generator/i, functionText: 'Engine-driven electromagnetic generator supplying low-voltage direct current to vehicle electrical systems and maintaining auxiliary battery charge.' },
  { pattern: /starter/i, functionText: 'High-torque direct-current electric motor engaging the flywheel ring gear to crank the internal combustion engine during startup.' },
  { pattern: /engine.mount|motor.mount/i, functionText: 'Elastomeric or hydraulic structural bracket securing the powertrain to the vehicle chassis while isolating high-frequency noise and vibration.' },
  { pattern: /oil.pump|oil.filter|oil.tank|scavenge/i, functionText: 'Pumps, filters, and circulates pressurized engine lubricant to bearings, journals, and cooling spray jets.' },
  { pattern: /heat.shield|thermal.reflection|foil/i, functionText: 'Specialized thermal barrier reflecting radiant exhaust heat away from sensitive chassis structures and composite panels.' },
  { pattern: /carburetor/i, functionText: 'Mechanical fuel-metering device blending atmospheric induction air and atomized fuel via venturi vacuum depression.' },

  // Electric & Hybrid Drive
  { pattern: /battery.pack|battery.tray|traction.battery|800v.pack|hpb.battery/i, functionText: 'High-voltage energy storage assembly containing interconnected lithium-ion cell modules, thermal cooling plates, busbars, and safety contactors.', sizedBy: ['Battery capacity (kWh)', 'Wheelbase', 'Track width'] },
  { pattern: /battery.management|bmu|bms/i, functionText: 'Central supervisory unit monitoring individual battery cell voltages, pack state-of-charge, and thermal balance.' },
  { pattern: /battery.module|battery.cell/i, functionText: 'Individual sub-pack of connected battery cells monitored for voltage and temperature, forming part of the high-voltage traction pack.', sizedBy: ['Battery capacity (kWh)'] },
  { pattern: /electric.motor|\be[- ]motor\b|stator|rotor.motor|\be[- ]module\b|\brac[- ]?e\b|axial.flux|synchronous.motor/i, functionText: 'Electromagnetic machine converting high-voltage electrical energy into rotational propulsion torque or recapturing kinetic energy during regenerative braking.', sizedBy: ['Track width', 'Axle position'] },
  { pattern: /inverter|power.electronics/i, functionText: 'Solid-state power electronics module converting high-voltage direct current from the traction battery into variable-frequency multi-phase AC for the electric drive units.' },
  { pattern: /reduction.gearbox|reduction.gear|\be[- ]axle\b/i, functionText: 'Single-speed or multi-ratio gear reduction set matching high-RPM electric traction motor output to wheel speeds while multiplying torque.' },
  { pattern: /onboard.charger/i, functionText: 'Power conversion unit rectifying external alternating-current mains electricity into high-voltage direct current for traction battery recharging.' },
  { pattern: /\bdc[- ]dc\b/i, functionText: 'Solid-state buck converter stepping down high-voltage traction battery power to nominal 12-volt DC to supply vehicle auxiliary electronics.' },
  { pattern: /charge.inlet|charging.port|charging.inlet/i, functionText: 'External connection receptacle coupling high-voltage charging cables to the vehicle onboard charging systems.' },
  { pattern: /high.voltage|orange.cable/i, functionText: 'Heavily insulated, shielded orange wiring conduits carrying high-voltage current between the battery, inverter, and electric drive motors.' },

  // Transmission & Driveline
  { pattern: /torque.converter/i, functionText: 'Hydrodynamic fluid coupling multiplying engine torque at low speeds and damping drivetrain vibration before transmission entry.' },
  { pattern: /shift.fork|gear.selector|shifter/i, functionText: 'Electro-hydraulic or mechanical fork mechanism sliding synchronizer sleeves to engage selected gear ratios.' },
  { pattern: /ring.gear|final.drive|crown.wheel/i, functionText: 'Precision bevel or hypoid gear wheel converting longitudinal transmission output to lateral axle rotation at the differential.' },
  { pattern: /cv.joint|constant.velocity/i, functionText: 'Articulated constant-velocity joint transmitting torque smoothly through dynamic steering angles and suspension travel.' },
  { pattern: /gearbox|transmission|pdk|transaxle/i, functionText: 'Selectable multi-ratio gear assembly providing torque multiplication to keep engine speeds within optimal efficiency and power bands.', sizedBy: ['Transmission speeds', 'Gearbox length'] },
  { pattern: /clutch/i, functionText: 'Friction or fluid coupling transferring rotational torque between the engine output and the transmission input while enabling complete disengagement at rest.' },
  { pattern: /input.shaft|output.shaft|pinion.shaft/i, functionText: 'Rotating hardened transmission shaft supporting selectable drive gears and transferring engine torque to the final drive pinion.' },
  { pattern: /gear.pair|gearset|gear.wheel/i, functionText: 'Intermeshing driving and driven gear wheels providing a specific mechanical reduction ratio and torque multiplication.' },
  { pattern: /differential|limited.slip|lsd/i, functionText: 'Bevel or epicyclic gear mechanism distributing drive torque between wheels on an axle while allowing them to rotate at different speeds during cornering.' },
  { pattern: /drive.shaft|half.shaft|axle.shaft/i, functionText: 'Articulated rotational shaft with constant-velocity joints transmitting drive torque from the differential or reduction gearbox to the wheel hub.', sizedBy: ['Track width'] },
  { pattern: /propeller.shaft|propshaft|torque.tube/i, functionText: 'Longitudinal driveshaft or carbon-fibre torque tube transmitting rotational torque between the powertrain and distant axle differential.', sizedBy: ['Wheelbase'] },

  // Exhaust
  { pattern: /catalytic|catalyst|opf|gpf/i, functionText: 'Exhaust emissions device housing precious-metal catalytic monoliths to convert unburned hydrocarbons, carbon monoxide, and nitrogen oxides into benign compounds.' },
  { pattern: /silencer|muffler/i, functionText: 'Acoustic attenuation chamber utilizing expansion chambers, internal baffles, and sound-absorbing packing to reduce exhaust sound pressure levels.', sizedBy: ['Overall vehicle width'] },
  { pattern: /tailpipe|exhaust.tip/i, functionText: 'Terminal exhaust outlet pipe discharging treated combustion gases safely into the atmosphere away from vehicle bodywork.' },
  { pattern: /exhaust.pipe|downpipe|exhaust/i, functionText: 'Tubular exhaust conduit carrying exhaust gases toward the rear of the vehicle.' },

  // Thermal & Cooling
  { pattern: /battery.chiller|heat.pump|chiller/i, functionText: 'Active refrigeration heat exchanger and pump circulating sub-ambient coolant to maintain optimal high-voltage battery temperatures.' },
  { pattern: /ac.condenser|condenser/i, functionText: 'Front-mounted heat exchanger core rejecting absorbed cabin heat from the air-conditioning refrigerant into the passing airstream.' },
  { pattern: /radiator|heat.exchanger/i, functionText: 'Liquid-to-air core heat exchanger transferring waste heat from circulating engine or battery coolant into passing atmospheric air.', sizedBy: ['Overall width', 'Front overhang'] },
  { pattern: /cooling.fan|fan/i, functionText: 'Draws ambient air through radiator and heat exchanger matrix cores during low vehicle road speeds or stationary idling.' },
  { pattern: /coolant.pipe|coolant.line|water.pipe/i, functionText: 'Circulates ethylene-glycol cooling fluid between heat exchangers, water pump, and powertrain thermal cooling jackets.' },
  { pattern: /expansion.tank|coolant.reservoir/i, functionText: 'Pressurized reservoir accommodating coolant thermal expansion, purging trapped air, and maintaining hydraulic cooling head.' },
  { pattern: /water.pump/i, functionText: 'Centrifugal coolant pump circulating cooling fluid through the engine block, cylinder heads, and radiator network for closed-loop thermal regulation.' },
  { pattern: /thermostat/i, functionText: 'Temperature-actuated valve regulating coolant flow through the main radiator to maintain optimal engine operating temperature.' },

  // Fuel System
  { pattern: /evap|purge.canister/i, functionText: 'Activated charcoal canister capturing evaporative fuel vapors from the tank and venting them safely into the engine intake for combustion.' },
  { pattern: /fuel.filter/i, functionText: 'High-efficiency micro-filtration unit removing particulate contaminants from fuel before delivery to high-pressure injectors.' },
  { pattern: /fuel.tank|fuel.cell/i, functionText: 'Impact-protected fuel reservoir with internal baffles to prevent fuel slosh during acceleration and cornering.', sizedBy: ['Wheelbase', 'Overall width'] },
  { pattern: /fuel.pump/i, functionText: 'Electric pump delivering pressurized fuel from the tank reservoir to the engine fuel rail and injectors.' },
  { pattern: /filler.neck|fuel.filler|fuel.cap/i, functionText: 'Exterior refueling neck and seal linking the external fuel flap to the onboard fuel storage reservoir.' },
  { pattern: /fuel.line|fuel.rail|fuel.feed/i, functionText: 'High-pressure armored conduit transporting fuel from the fuel pump to the engine injection rail.' },
  { pattern: /fuel.injector|injector|direct.injection/i, functionText: 'Electro-magnetic solenoid valve atomizing high-pressure fuel directly into the intake air stream or combustion chamber.' },

  // Electrical, Electronics, Sensors & Instruments
  { pattern: /wheel.speed|hall.sensor/i, functionText: 'Active magnetic sensor measuring individual wheel rotational speed to provide high-rate telemetry for ABS, traction control, and stability systems.' },
  { pattern: /steering.torque|torque.sensor|angle.sensor/i, functionText: 'High-precision sensor measuring driver steering torque input and rotational rate to calculate dynamic electric power steering assist.' },
  { pattern: /lambda|oxygen.sensor|\bo2[- ]sensor\b/i, functionText: 'Exhaust stream sensor measuring residual oxygen levels to enable real-time closed-loop closed air-fuel ratio corrections.' },
  { pattern: /inertial|imu|acceleration.sensor/i, functionText: 'Multi-axis gyroscopic sensor detecting vehicle yaw rate, lateral acceleration, and roll dynamics for chassis stability management.' },
  { pattern: /12.v.battery|12v.battery|auxiliary.battery/i, functionText: 'Low-voltage auxiliary battery supplying electrical energy for control electronics, lights, and instruments when the main powertrain is off.' },
  { pattern: /fuse|relay.box|distribution.box/i, functionText: 'Central power distribution hub housing overcurrent protection fuses and switching relays for vehicle electrical systems.' },
  { pattern: /body.control|bcm/i, functionText: 'Microprocessor module controlling body electrical functions including interior lighting, central locking, and power windows.' },
  { pattern: /wiring|harness/i, functionText: 'Bundled network of insulated electrical wiring distributing electrical power and serial communication data between vehicle systems.' },
  { pattern: /headlight|headlamp/i, functionText: 'Forward illumination assembly providing high and low beam light projection for roadway visibility in low-light conditions.' },
  { pattern: /tail.light|taillight|brake.light/i, functionText: 'Rear illumination cluster providing driving lights, high-intensity brake illumination, and direction indicators.' },
  { pattern: /instrument.cluster|gauge/i, functionText: 'Driver instrument display screen presenting vehicle speed, engine RPM, fluid temperatures, and vital diagnostic indicators.' },
  { pattern: /central.display|touchscreen|infotainment/i, functionText: 'Central cockpit interface display providing navigation mapping, vehicle telemetry configuration, and multimedia controls.' },
  { pattern: /ecu|control.unit|controller|pcm|dme/i, functionText: 'Electronic microprocessor module running control algorithms and sensor diagnostics for vehicle subsystem management.' },

  // Cockpit & Interior
  { pattern: /seat|bucket/i, functionText: 'Ergonomic seating bucket supporting vehicle occupants and anchoring multi-point safety restraints.' },
  { pattern: /dashboard|fascia/i, functionText: 'Cockpit structural fascia housing instrumentation, climate air distribution ducts, and secondary controls.', sizedBy: ['Overall width'] },
  { pattern: /centre.console|console/i, functionText: 'Central interior console housing the transmission selector, drive mode rotary controls, and driver switchgear.' },
  { pattern: /steering.wheel|steering.switch/i, functionText: 'Primary driver directional steering interface and rotary controls, positioned directly ahead of the driver seat.' },
  { pattern: /pedal/i, functionText: 'Cockpit foot controls comprising accelerator, brake, and clutch pedals positioned in the driver footwell.' },
  { pattern: /cabin.air|pollen.filter/i, functionText: 'Multi-stage electrostatic filter trapping pollen, dust, and particulate pollutants before cabin ventilation delivery.' },
  { pattern: /hvac|climate.control|air.condition/i, functionText: 'Climate control unit regulating interior cabin temperature, fresh air intake, and air filtration.' },
  { pattern: /air.duct|ventilation/i, functionText: 'Interior cabin air ducting distributing warm or air-conditioned ventilation throughout the cockpit.' },
  { pattern: /cockpit|interior/i, functionText: 'Integrated driver compartment incorporating seating ergonomics, vehicle controls, instrumentation, and tactile trim surfaces.' },
];

/** Names the broad patterns above would misread ("reduction" holds "duct", "ignition coil" holds "coil"): checked first. */
const PRECISE: PartRule[] = [
  { pattern: /\bignition coil\b/, functionText: 'Steps the battery voltage up to the high voltage that makes the spark plug fire.' },
  { pattern: /\bspark plug\b/, functionText: 'Lights the mixture in the cylinder with a spark; the lead brings the high voltage from the distributor.' },
  { pattern: /\b(air conditioning|ac|a c) compressor\b/, functionText: 'Compresses the refrigerant and pumps it round the air-conditioning circuit.' },
  { pattern: /\btransmission control\b/, functionText: 'Computer that chooses and times the gear changes from speed, load and what the driver asks for.' },
  { pattern: /\breduction gear(box|set)?\b/, functionText: 'Gears that slow the motor\'s high speed to wheel speed and multiply its torque.' },
  { pattern: /\b(wing|spoiler) (stanchion|endplate)\b/, functionText: 'Holds the rear wing in the airflow, or closes its ends so that air cannot spill round them.' },
  { pattern: /\ba pillar\b/, functionText: 'Structural tube beside the windscreen, running back along the roof edge; carries load if the car rolls over.' },
  { pattern: /\bbumper beam\b/, functionText: 'Stiff cross-member behind the bumper skin that spreads an impact into the rails on both sides.' },
  { pattern: /\b(front corner|side air) intake\b/, functionText: 'Opening that feeds outside air to the radiators, the brakes or the engine behind it.' },
  { pattern: /\broof intake scoop\b/, functionText: 'Takes clean air from above the roof to the engine or its cooling.' },
  { pattern: /\bdorsal fin\b/, functionText: 'Upright fin along the engine cover that steadies the car at high speed.' },
  { pattern: /\bside trim line\b/, functionText: 'Trim that marks the edge of the door opening and the air path behind it.' },
  { pattern: /\bpop up headlamp cover\b/, functionText: 'Lid that lifts to raise the headlamp and lies flush with the wing when the lamp is off.' },
  { pattern: /\bbrake drum\b/, functionText: 'Turns with the wheel; shoes inside press outward against it to slow the car.' },
  { pattern: /\binstrument cluster\b/, functionText: 'Shows the driver road speed, engine speed, temperatures and warnings.' },
  { pattern: /\bmirror mounting stalk\b/, functionText: 'Aerodynamic arm connecting the exterior mirror housing firmly to the door shoulder.' },
  { pattern: /\b(flush|rear) door handle\b/, functionText: 'Recessed exterior latch sitting flush with the door skin to reduce wind noise and drag.' },
  { pattern: /\bfront (grille vertical vane|intake horizontal louver)\b/, functionText: 'Shaped intake slat guiding incoming cooling air cleanly into the front heat exchangers.' },
  { pattern: /\brear registration plinth\b/, functionText: 'Recessed panel mounting the rear number plate neatly within the bumper fascia.' },
  { pattern: /\bheadlamp housing bezel\b/, functionText: 'Dark surround framing the headlamp lens cleanly inside the front fascia.' },
  { pattern: /\bheadlamp projector optic\b/, functionText: 'Internal reflector ring and LED daytime light guide that focus the headlamp beam forward.' },
  { pattern: /\b(windscreen wiper blade|exterior mirror glass)\b/, functionText: 'Exterior visibility hardware: wipers clear rain across the screen while convex mirror glass shows the flanks behind.' },
  { pattern: /\brear valance rain light\b/, functionText: 'Central low-mounted rear warning lamp aiding visibility in spray and poor weather.' },
  { pattern: /\bdecklid cooling louver\b/, functionText: 'Vented slats releasing trapped heat from the mid-mounted engine bay.' },
  { pattern: /\bsplitter tie rod\b/, functionText: 'Diagonal metal strut bracing the front splitter deck against downward aero load.' },
  { pattern: /\bgear selector lever\b/, functionText: 'Cabin control allowing the driver to choose forward, reverse, park, or manual gear modes.' },
  { pattern: /\brear diffuser strake\b/, functionText: 'Vertical underbody fin separating venturi airflow channels to steady rear downforce.' },
  { pattern: /\brear valance fin\b/, functionText: 'Vertical strake inside the lower rear valance that tidies wake airflow behind the bumper.' },
  { pattern: /\bfront splitter endplate\b/, functionText: 'Vertical winglet closing the outer edge of the front splitter to keep high-pressure air from spilling outward.' },
];

/** General engineering function and sizing parameters for automotive components; returns null if unmatched. */
export function getPartFunction(
  partIdOrName?: string | null,
  name?: string | null,
  geomKind?: string | null
): PartFunctionInfo | null {
  const spoken = (name || partIdOrName || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  if (geomKind && GEOMETRY_FUNCTIONS[geomKind]) {
    return GEOMETRY_FUNCTIONS[geomKind];
  }
  if (!partIdOrName && !name) return null;
  const target = `${partIdOrName || ''} ${name || ''}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ');

  const precise = PRECISE.find((r) => r.pattern.test(spoken)) ?? EXTRA_PRECISE.find((r) => r.pattern.test(spoken));
  if (precise) return { functionText: precise.functionText, ownText: true };
  if (spoken === 'steering wheel') return GEOMETRY_FUNCTIONS['steering-wheel'];

  if (/turbo|supercharger|compressor|blower/i.test(target)) {
    return GEOMETRY_FUNCTIONS['turbocharger'];
  }

  for (const rule of RULES) {
    if (rule.pattern.test(target)) {
      return {
        functionText: rule.functionText,
        sizedBy: rule.sizedBy,
      };
    }
  }

  return null;
}
