# Global Automobile Dissection Coding System (ADS-2026)
## The Automotive Equivalent to ATA iSpec 2200

In commercial and defense aerospace, the **Air Transport Association (ATA) Spec 100 / iSpec 2200** standardizes every aircraft subsystem into fixed two-digit chapters (e.g., ATA 27 Flight Controls, ATA 32 Landing Gear, ATA 72 Engine). 

Because the automotive industry has fragmented proprietary classification systems (e.g., DIN 70003, VDA, SAE J-standards, KBL), this project establishes the **Automobile Dissection Standard (ADS-2026)**. Every component in the 3D parts tree belongs to a strict two-digit primary system, a two-digit sub-assembly code, and carries a verified material classification, mass breakdown, and OEM supplier designation.

---

## Master System Classification Table

| Chapter Code | System Name | Primary Focus | Kinematic / Cutaway Behavior |
|:---|:---|:---|:---|
| **10** | **Structure & Body-in-White** | Monocoques, spaceframes, subframes, crash boxes, bulkheads | Level 1 Structural Core; isolated during chassis inspection |
| **15** | **Exterior Panels & Glazing** | Clamshells, hoods, doors, roof, glazing, optical light units | Level 0 Kinematics (doors, flaps); Level 1 glass fade; Level 2 lift-off |
| **20** | **Internal Combustion Engine** | Engine block, rotating assembly, valvetrain, intake, turbos, oiling | Level 3 Live Mechanism: crankshaft, rods, pistons, firing order |
| **25** | **Electric Drive & Battery** | Traction motors, inverters, HV battery pack, immersion cooling | Level 3 Live Mechanism: rotor flux, inverter pulsing, cell thermals |
| **30** | **Transmission & Driveline** | Transaxle, clutches, planetary/spur gearsets, differentials, shafts | Level 2 drop/slide; Level 3 gear mesh & torque path visualization |
| **35** | **Fuel & Exhaust Systems** | Fuel cell, high-pressure rails, Inconel headers, catalysts, mufflers | Cutaway routing; thermal map gradient from combustion to tips |
| **40** | **Suspension Systems** | Wishbones, uprights, dampers, coil springs, anti-roll bars | Level 0 suspension travel/compression; Level 2 outward corner explode |
| **45** | **Steering System** | EPAS rack, pinion, column, tie rods, rear-wheel steering | Level 0 steering lock animation; telemetry angle linkage |
| **50** | **Braking System** | Carbon-ceramic rotors, monobloc calipers, hydraulics, ducts | Thermal gradient during 100-0 braking simulation; pad clamp forces |
| **55** | **Wheels & Tyres** | Magnesium/carbon rims, center-locks, compound carcass, TPMS | Level 0 rotational velocity, contact patch slip, tyre deflection |
| **60** | **Cooling & Thermal** | Radiators, charge-air coolers, heat exchangers, coolant circuit | Flow particle overlay; temperature gradient in simulated hot laps |
| **65** | **Aerodynamics & Active Aero** | Splitters, floor venturis, diffusers, active DRS rear wings | Level 0 dynamic wing angle & flap actuation; airflow particle paths |
| **70** | **Electrical & Avionics** | Domain controllers, wiring harnesses, 48V/12V, sensor network | Overlay telemetry harness; ECU bus visualization |
| **80** | **Interior & Coachwork** | Carbon buckets, dashboard binnacle, pedal box, switchgear | Level 1 transparent cockpit cutaway; tactile driver's seat view |

---

## Detailed Sub-System Breakdown (Levels 2 & 3 Parts Tree)

### Chapter 10 · Structure & Body-in-White
- **10.10 Primary Monocoque / Spaceframe:** Pre-preg autoclaved carbon fiber tub, resin-transfer-molded (RTM) passenger cell, extruded and cast aluminum spaceframe.
- **10.20 Front Subframe & Crash Structure:** Aluminum/magnesium engine/axle cradle, carbon front crash absorption cones, sacrificial longitudinal crush rails.
- **10.30 Rear Subframe & Powertrain Cradle:** Welded tubular high-strength steel or hollow-cast aluminum rear frame supporting engine and suspension pickups.
- **10.40 Structural Bulkheads & Firewall:** Composite front firewall, aft engine bulkhead with heat reflection shielding, floor sandwich panels.
- **10.50 Torsional Bracing & Roll Protection:** Integrated rollover hoop structures, carbon-composite cross-braces, strut-tower triangulation bars.

### Chapter 15 · Exterior Panels & Glazing
- **15.10 Hood / Front Bonnet & Latches:** Lightweight carbon bonnet, aerodynamic venting ducts, double-safety mechanical latches.
- **15.20 Engine Decklid / Rear Clamshell:** Rear ventilation louvres, quick-release quarter-turn fasteners, heat-dissipating gold-leaf or ceramic heat shields.
- **15.30 Doors & Kinematic Hinge Assemblies:** Dihedral synchro-helix (Koenigsegg), butterfly (McLaren/Ferrari), gullwing (Mercedes), swan-wing (Aston Martin), or coach suicide doors (Rolls-Royce).
- **15.40 Fenders, Quarter Panels & Wheel Arches:** Carbon-fiber front wings with pressure-relief louvres, rear quarter panels with NACA air duct scoops.
- **15.50 Roof & Pillars:** Fixed lightweight carbon roof skin, A/B/C pillar reinforcement, active retractable spider/targa mechanisms.
- **15.60 Glazing & Transparency Modules:** Acoustic laminated solar-attenuating windshield, lightweight chemically tempered Gorilla Glass rear and side screens.
- **15.70 Lighting & Optical Units:** Matrix LED headlights, laser high-beam projectors, ultra-thin OLED rear light blades, aerodynamic light housings.

### Chapter 20 · Internal Combustion Engine
- **20.10 Engine Block & Crankcase:** Closed-deck aluminum/magnesium alloy block, plasma-sprayed wire arc (PTWA/SUMEBore) cylinder bores, cross-bolted main bearing caps, bedplate assembly.
- **20.20 Rotating Assembly:** Forged flat-plane or cross-plane crankshaft with counterweights, H-beam or I-beam forged titanium connecting rods, slipper-skirt forged aluminum pistons, DLC-coated wrist pins.
- **20.30 Cylinder Heads & Valvetrain:** Quad-camshaft 4-valve-per-cylinder heads, hollow sodium-filled exhaust valves, titanium intake valves, DLC finger followers, variable valve timing (VVT) phasers.
- **20.40 Induction & Air Delivery:** Carbon-fiber intake plenum, individual throttle bodies (ITBs) or electronic drive-by-wire throttles, tuned-length intake runners.
- **20.50 Forced Induction & Turbocharging:** Twin-scroll or variable-geometry (VTG) turbochargers, ceramic ball bearings, electronic wastegates, liquid-to-air charge coolers.
- **20.60 Lubrication System:** Multi-stage dry-sump scavenge and pressure pumps, remote aluminum oil reservoir with de-aerating swirl pot, thermostatic oil cooler.

### Chapter 25 · Electric Drive & Traction Battery
- **25.10 Traction Motors:** Permanent magnet synchronous motors (PMSM) or dual Halbach array axial-flux motors, hairpin stator windings, composite-sleeved rotor.
- **25.20 Inverters & Power Control Units:** Dual-channel 800V Silicon Carbide (SiC) MOSFET inverters with high-frequency vector control algorithms.
- **25.30 Traction Battery Enclosure & Modules:** Structural carbon/aluminum battery enclosure, cylindrical (e.g., 21700) or pouch cell arrays, structural cell-to-pack architecture.
- **25.40 Battery Thermal Management:** Dielectric fluid immersion cooling or serpentine aluminum cold plates, heat pump and refrigerant chiller loops.
- **25.50 HV Distribution & Charging:** High-voltage contactors, pyrotechnic safety disconnect fuses, 800V DC fast-charging port, bidirectional onboard charger.

### Chapter 30 · Transmission & Driveline
- **30.10 Transaxle Casing & Gearbox:** Dual-clutch transmission (DCT), manual gated dog-leg transaxle, or multi-speed epicyclic gearbox; lightweight cast magnesium casings.
- **30.20 Clutch Assemblies:** Dual wet multi-plate clutch packs, carbon-carbon multi-disc racing clutches, ultra-light flywheel assemblies.
- **30.30 Gear Trains & Shafts:** Concentric input shafts, hollow countershafts, helical gearsets with shot-peened teeth, lightweight dog rings and synchro hubs.
- **30.40 Differentials & Torque Vectoring:** Electronically controlled electro-hydraulic limited-slip differential (E-Diff), mechanical helical Torsen unit, or dual-motor e-axle vectoring.
- **30.50 Driveshafts & Half-Shafts:** One-piece filament-wound carbon fiber propeller shaft, tripoid inner CV joints, high-angle ball-type outer constant velocity half-shafts.

### Chapter 35 · Fuel & Exhaust Systems
- **35.10 Fuel Storage & Supply:** Kevlar-reinforced composite fuel cell with internal baffling, high-flow submersible lift pumps, dual direct-injection rails operating at up to 350 bar.
- **35.20 Exhaust Headers & Manifolds:** Hydroformed Inconel 625 or titanium equal-length tubular headers, "hot-V" internal routing where applicable.
- **35.30 Emissions & Aftertreatment:** High-flow 200-cell metal substrate catalytic converters, particulate filters (GPF/OPF), oxygen and NOX sensor bosses.
- **35.40 Mufflers & Tailpipes:** Valved acoustic titanium silencer chambers, ceramic-coated center-exit or diffuser-integrated exhaust tips.

### Chapter 40 · Suspension Systems
- **40.10 Front Suspension Corners:** Forged aluminum or aerodynamic carbon-fiber upper and lower wishbones, pushrod/pullrod rocker links, anti-dive geometry.
- **40.20 Rear Suspension Corners:** Multi-link five-arm or double-wishbone geometry, adjustable eccentric toe cams, anti-squat kinematic arms.
- **40.30 Dampers & Spring Elements:** Coilover assemblies with lightweight titanium springs, 4-way independently adjustable spool-valve or magnetorheological dampers, hydraulic front-axle lift rams.
- **40.40 Anti-Roll Bars (Sway Bars):** Tubular steel or active 48V electromechanical anti-roll bars, adjustable blade ends, spherical uniball drop links.
- **40.50 Wheel Hubs & Uprights:** Billet CNC-machined aluminum or cast magnesium uprights, double-row angular contact cartridge bearings, high-torque center-lock spindles.

### Chapter 45 · Steering System
- **45.10 Steering Gear & Rack:** Variable-ratio speed-sensitive rack-and-pinion, coaxial or dual-pinion electric power assist motor (EPAS).
- **45.20 Steering Column & Linkages:** Collapsible intermediate steering shaft, universal joints, rigid zero-play carbon column, bump-steer corrected tie rod assemblies.
- **45.30 Active Rear-Axle Steering (RAS):** Electromechanical linear actuators modulating rear toe angle up to ±3° for low-speed agility and high-speed stability.

### Chapter 50 · Braking System
- **50.10 Brake Discs / Rotors:** Continuous-fiber Carbon-Ceramic Matrix (CCM-R) or Carbon-Silicon-Carbide (C/SiC) ventilated cross-drilled rotors, billet aluminum hats with floating bobbins.
- **50.20 Brake Calipers:** Monobloc one-piece forged aluminum 6-piston front and 4-piston rear calipers, internal fluid channels, ventilated titanium piston caps.
- **50.30 Brake Actuation & Control:** Electro-hydraulic brake-by-wire module (e.g., Bosch IPB), dual tandem master cylinder, PTFE-lined stainless braided hydraulic hoses.
- **50.40 Brake Thermal Ducting:** Carbon-fiber ram-air ducts from front bumper to wheel well, directional cooling backplates, hub-integrated turbofans.

### Chapter 55 · Wheels & Tyres
- **55.10 Wheel Rims:** Monobloc forged aerospace-grade 6061-T6 aluminum, forged magnesium alloy, or one-piece hollow carbon fiber wheels; center-lock fastening with safety pins.
- **55.20 Tyres:** Asymmetric ultra-high-performance semi-slick compound (e.g., Michelin Pilot Sport Cup 2 R, Pirelli P Zero Trofeo RS), aramid-reinforced sidewall belts, directional tread pattern.
- **55.30 TPMS & Valves:** High-speed aluminum valves, wireless direct tyre pressure and carcass temperature monitoring sensors.

### Chapter 60 · Cooling & Thermal Management
- **60.10 Low-Temperature Radiator Circuit:** Front bumper-mounted radiators cooling intercoolers, electric motors, and inverters (operating range ~45°C - 65°C).
- **60.20 High-Temperature Radiator Circuit:** Massive side or center-mounted radiators cooling the engine cylinder block and heads (operating range ~90°C - 105°C).
- **60.30 Auxiliary Heat Exchangers:** Plate-fin transmission fluid cooler, differential fluid radiator, engine oil cooler, air conditioning condenser.
- **60.40 Ducting, Shrouds & Pumps:** Carbon-fiber aerodynamic fan shrouds, high-flow variable-speed brushless electric water pumps, high-pressure silicone hose network.

### Chapter 65 · Aerodynamics & Active Surfaces
- **65.10 Front Aerodynamic Elements:** Carbon-fiber front splitter, active underbody diffuser flaps, front brake NACA ducts, front wheel wake deflectors.
- **65.20 Floor & Venturi Aerodynamics:** Full carbon underbody flat tray, converging-diverging Venturi ground-effect tunnels, multi-fin rear diffuser.
- **65.30 Rear Active Wing Assembly:** Top-mounted swan-neck pylons, hydraulic or electric twin-actuator DRS wing blade with variable angle-of-attack and airbrake pitch function.
- **65.40 Boundary Layer & Air Bleed:** Front fender louvre vents, side pod air extraction ducts, roof-mounted air scoop (periscope intake).

### Chapter 70 · Electrical & Vehicle Avionics
- **70.10 Domain Controllers & Computing:** Central vehicle dynamics computer, powertrain ECU, body control module (BCM), high-speed Automotive Ethernet and CAN-FD network.
- **70.20 Telemetry & Sensor Instrumentation:** 6-axis inertial measurement unit (IMU), laser ride-height sensors, infrared tyre temperature arrays, wheel speed Hall sensors.
- **70.30 Low-Voltage Power System:** 12V / 48V ultralight lithium-iron-phosphate (LiFePO4) auxiliary battery, solid-state power distribution modules, aerospace-spec Raychem wiring harnesses.

### Chapter 80 · Interior & Coachwork
- **80.10 Seating & Safety Restraints:** Carbon-fiber monocoque shell bucket seats, memory foam with bespoke Alcantara or Connolly leather, 6-point racing harness anchors.
- **80.20 Cockpit Binnacle & Displays:** Driver instrument cluster housing, milled billet aluminum rotary controls, high-contrast anti-glare display panel.
- **80.30 Steering Wheel & Driver Controls:** Carbon steering wheel with tactile shift lights, rotary drive mode dials, active DRS/Push-to-Pass tactile buttons, carbon paddle shifters.
- **80.40 Trim, Insulation & Craftsmanship:** Exposed matte carbon fiber weave, hand-stitched leather surfaces, titanium pedal box with adjustable pivot geometry.

---

## Part Coding Convention
Every single 3D mesh node in the application adheres to this canonical identifier syntax:

```
[SYSTEM_CODE]-[SUB_CODE]-[SIDE]-[COMPONENT_SLUG]
```

**Examples:**
- `20-20-C-crankshaft` (Engine · Rotating Assembly · Center · Crankshaft)
- `40-10-FL-wishbone-upper` (Suspension · Front Links · Front-Left · Upper Wishbone)
- `50-10-FR-rotor-ccmr` (Braking · Rotor · Front-Right · CCM-R Carbon Ceramic Rotor)
- `65-30-C-wing-active-blade` (Aerodynamics · Rear Wing · Center · Active Wing Blade)
- `15-30-L-door-dihedral` (Exterior · Doors · Left · Dihedral Door Assembly)

This enables instantaneous O(1) filtering, isolation, material assignment, kinematic rigging, and dynamic explode vector derivation across all 4 dissection levels.
