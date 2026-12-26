import fs from 'node:fs';
import path from 'node:path';
import { AnatomyNode, AnatomyTreeSchema, countSelectableParts } from '../src/types/anatomy';

const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'src', 'vehicles', 'porsche-911-gt3-rs-992', 'anatomy.json');

// Helper to construct a part node
function part(
  id: string,
  name: string,
  systemCode: string,
  parentId: string,
  geometry: AnatomyNode['geometry'],
  explode: AnatomyNode['explode'],
  visibleFrom = 3,
  fidelity: AnatomyNode['fidelity'] = 'illustrative',
  story?: string,
  placement?: AnatomyNode['placement']
): AnatomyNode {
  return {
    id,
    name,
    systemCode,
    parentId,
    kind: 'part',
    geometry,
    placement,
    explode,
    visibleFrom,
    story: story || null,
    evidence: null,
    fidelity,
  };
}

// Helper to construct an assembly node
function assembly(
  id: string,
  name: string,
  systemCode: string,
  parentId: string,
  explode: AnatomyNode['explode'],
  children: AnatomyNode[],
  visibleFrom = 2
): AnatomyNode {
  return {
    id,
    name,
    systemCode,
    parentId,
    kind: 'assembly',
    geometry: { source: 'none', reason: 'Assembly grouping node' },
    explode,
    visibleFrom,
    fidelity: 'illustrative',
    children,
  };
}

// Helper to construct a system node
function system(
  id: string,
  name: string,
  systemCode: string,
  explode: AnatomyNode['explode'],
  children: AnatomyNode[],
  visibleFrom = 1
): AnatomyNode {
  return {
    id,
    name,
    systemCode,
    parentId: 'porsche-911-gt3-rs-992',
    kind: 'system',
    geometry: { source: 'none', reason: 'System level container' },
    explode,
    visibleFrom,
    fidelity: 'illustrative',
    children,
  };
}

// -------------------------------------------------------------
// SYSTEM 15: BODY PANELS & AERO (30 parts)
// -------------------------------------------------------------
const bodyPanels: AnatomyNode[] = [
  assembly('asm-15-closures', 'Closures & Panels', '15', 'sys-15', { axis: [0, 0.5, 0], distance: 0.6, order: 1 }, [
    part('15-10-C-bonnet-carbon', 'Carbon Front Lid (Bonnet)', '15', 'asm-15-closures', { source: 'glb', nodeNames: ['BodyHood'] }, { axis: [0, 1, 0.4], distance: 0.5, order: 2 }, 1, 'stand-in'),
    part('15-10-C-rear-decklid', 'Rear Engine Decklid Cover', '15', 'asm-15-closures', { source: 'glb', nodeNames: ['BodyDecklid'] }, { axis: [0, 0.8, -0.5], distance: 0.5, order: 2 }, 1, 'stand-in'),
    part('15-20-L-door-outer-cf', 'Driver Door Outer Carbon Panel', '15', 'asm-15-closures', { source: 'glb', nodeNames: ['DoorLeft'] }, { axis: [-1, 0, 0], distance: 0.6, order: 2 }, 1, 'stand-in'),
    part('15-20-R-door-outer-cf', 'Passenger Door Outer Carbon Panel', '15', 'asm-15-closures', { source: 'glb', nodeNames: ['DoorRight'] }, { axis: [1, 0, 0], distance: 0.6, order: 2 }, 1, 'stand-in'),
    part('15-30-C-roof-carbon-double-bubble', 'Carbon Double-Bubble Roof', '15', 'asm-15-closures', { source: 'glb', nodeNames: ['BodyRoof'] }, { axis: [0, 1, 0], distance: 0.7, order: 1 }, 1, 'stand-in'),
    part('15-40-FL-fender-louvers-carbon', 'Front Left Carbon Wing with Wheel Arch Louvers', '15', 'asm-15-closures', { source: 'generator', generator: 'fenderLouver' }, { axis: [-0.8, 0.3, 0.5], distance: 0.4, order: 3 }),
    part('15-40-FR-fender-louvers-carbon', 'Front Right Carbon Wing with Wheel Arch Louvers', '15', 'asm-15-closures', { source: 'generator', generator: 'fenderLouver' }, { axis: [0.8, 0.3, 0.5], distance: 0.4, order: 3 }),
    part('15-40-RL-quarter-panel', 'Rear Left Quarter Panel Widebody', '15', 'asm-15-closures', { source: 'generator', generator: 'quarterPanel' }, { axis: [-0.9, 0.2, -0.6], distance: 0.4, order: 3 }),
    part('15-40-RR-quarter-panel', 'Rear Right Quarter Panel Widebody', '15', 'asm-15-closures', { source: 'generator', generator: 'quarterPanel' }, { axis: [0.9, 0.2, -0.6], distance: 0.4, order: 3 }),
    part('15-50-L-rocker-sill-aero', 'Driver Carbon Side Sill with Aero Blade', '15', 'asm-15-closures', { source: 'generator', generator: 'sillBlade' }, { axis: [-0.9, -0.2, 0], distance: 0.3, order: 3 }),
    part('15-50-R-rocker-sill-aero', 'Passenger Carbon Side Sill with Aero Blade', '15', 'asm-15-closures', { source: 'generator', generator: 'sillBlade' }, { axis: [0.9, -0.2, 0], distance: 0.3, order: 3 }),
    part('15-60-L-exterior-mirror-cf', 'Driver Carbon Aerodynamic Door Mirror', '15', 'asm-15-closures', { source: 'glb', nodeNames: ['MirrorLeft'] }, { axis: [-0.8, 0.2, 0.2], distance: 0.3, order: 3 }, 1, 'stand-in'),
    part('15-60-R-exterior-mirror-cf', 'Passenger Carbon Aerodynamic Door Mirror', '15', 'asm-15-closures', { source: 'glb', nodeNames: ['MirrorRight'] }, { axis: [0.8, 0.2, 0.2], distance: 0.3, order: 3 }, 1, 'stand-in'),
  ]),
  assembly('asm-15-glazing', 'Lightweight Glazing', '15', 'sys-15', { axis: [0, 0.6, 0], distance: 0.5, order: 2 }, [
    part('15-70-C-windscreen-lightweight', 'Lightweight Acoustic Glass Windscreen', '15', 'asm-15-glazing', { source: 'glb', nodeNames: ['GlassWindshield'] }, { axis: [0, 0.6, 0.4], distance: 0.4, order: 2 }, 1, 'stand-in'),
    part('15-70-C-rear-window-lightweight', 'Lightweight Polycarbonate Rear Window', '15', 'asm-15-glazing', { source: 'glb', nodeNames: ['GlassRear'] }, { axis: [0, 0.6, -0.4], distance: 0.4, order: 2 }, 1, 'stand-in'),
    part('15-70-FL-door-glass', 'Driver Door Lightweight Glass', '15', 'asm-15-glazing', { source: 'glb', nodeNames: ['GlassSideLeft'] }, { axis: [-0.6, 0.3, 0], distance: 0.4, order: 2 }, 1, 'stand-in'),
    part('15-70-FR-door-glass', 'Passenger Door Lightweight Glass', '15', 'asm-15-glazing', { source: 'glb', nodeNames: ['GlassSideRight'] }, { axis: [0.6, 0.3, 0], distance: 0.4, order: 2 }, 1, 'stand-in'),
    part('15-70-RL-quarter-glass', 'Rear Left Lightweight Quarter Window', '15', 'asm-15-glazing', { source: 'generator', generator: 'quarterGlass' }, { axis: [-0.6, 0.3, -0.3], distance: 0.4, order: 2 }),
    part('15-70-RR-quarter-glass', 'Rear Right Lightweight Quarter Window', '15', 'asm-15-glazing', { source: 'generator', generator: 'quarterGlass' }, { axis: [0.6, 0.3, -0.3], distance: 0.4, order: 2 }),
  ]),
  assembly('asm-15-aero', 'Active Aerodynamics & Aero Surfaces', '15', 'sys-15', { axis: [0, 0.4, -0.3], distance: 0.6, order: 1 }, [
    part('65-30-C-rear-wing-drs-assembly', 'Carbon Swan-Neck Rear Wing Main Blade', '15', 'asm-15-aero', { source: 'generator', generator: 'rearWing' }, { axis: [0, 0.8, -0.8], distance: 0.7, order: 2 }, 1, 'illustrative', '65-30-C-rear-wing-drs-assembly'),
    part('15-80-C-rear-wing-flap-active', 'Active DRS Upper Flap (Hydraulic Pivot)', '15', 'asm-15-aero', { source: 'generator', generator: 'drsFlap' }, { axis: [0, 0.9, -0.9], distance: 0.7, order: 3 }),
    part('15-80-L-wing-strut-swanneck', 'Driver Swan-Neck Aluminum Billet Pylon', '15', 'asm-15-aero', { source: 'generator', generator: 'swanneckStrut' }, { axis: [-0.3, 0.5, -0.7], distance: 0.5, order: 2 }),
    part('15-80-R-wing-strut-swanneck', 'Passenger Swan-Neck Aluminum Billet Pylon', '15', 'asm-15-aero', { source: 'generator', generator: 'swanneckStrut' }, { axis: [0.3, 0.5, -0.7], distance: 0.5, order: 2 }),
    part('15-80-C-drs-hydraulic-actuator', 'DRS Electro-Hydraulic Actuator Ram', '15', 'asm-15-aero', { source: 'generator', generator: 'hydraulicRam' }, { axis: [0, 0.6, -0.75], distance: 0.6, order: 3 }),
    part('15-85-C-front-splitter-carbon', 'Carbon Front Splitter Undertray', '15', 'asm-15-aero', { source: 'generator', generator: 'splitter' }, { axis: [0, -0.3, 0.8], distance: 0.5, order: 2 }),
    part('15-85-L-active-front-diffuser-flap', 'Left Active Underfloor Diffuser Flap', '15', 'asm-15-aero', { source: 'generator', generator: 'aeroFlap' }, { axis: [-0.4, -0.2, 0.6], distance: 0.4, order: 3 }),
    part('15-85-R-active-front-diffuser-flap', 'Right Active Underfloor Diffuser Flap', '15', 'asm-15-aero', { source: 'generator', generator: 'aeroFlap' }, { axis: [0.4, -0.2, 0.6], distance: 0.4, order: 3 }),
    part('15-90-C-rear-diffuser-carbon', 'Carbon Multi-Channel Rear Diffuser', '15', 'asm-15-aero', { source: 'generator', generator: 'diffuser' }, { axis: [0, -0.3, -0.9], distance: 0.5, order: 2 }),
    part('15-95-C-underbody-panelling-aero', 'Fully Enclosed Flat Underfloor Aero Trays', '15', 'asm-15-aero', { source: 'generator', generator: 'underfloor' }, { axis: [0, -0.5, 0], distance: 0.4, order: 2 }),
    part('15-95-L-side-air-intake-scoop', 'Left Rear Quarter Dynamic Induction Air Scoop', '15', 'asm-15-aero', { source: 'generator', generator: 'sideScoop' }, { axis: [-0.8, 0.1, -0.4], distance: 0.4, order: 3 }),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 10: STRUCTURE & SPACEFRAME (20 parts)
// -------------------------------------------------------------
const structureSystem: AnatomyNode[] = [
  assembly('asm-10-spaceframe', 'Aluminum-Steel Hybrid Spaceframe', '10', 'sys-10', { axis: [0, 0, 0], distance: 0.2, order: 1 }, [
    part('10-10-C-aluminum-hybrid-spaceframe', 'Main Chassis Monocoque Spine & Floor', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'chassisRail' }, { axis: [0, 0, 0], distance: 0, order: 0 }, 1, 'illustrative', '10-10-C-aluminum-hybrid-spaceframe'),
    part('10-20-L-front-longitudinal-member', 'Front Left High-Strength Hydroformed Rail', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'chassisRail' }, { axis: [-0.4, 0, 0.6], distance: 0.3, order: 2 }),
    part('10-20-R-front-longitudinal-member', 'Front Right High-Strength Hydroformed Rail', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'chassisRail' }, { axis: [0.4, 0, 0.6], distance: 0.3, order: 2 }),
    part('10-25-C-front-crossmember-strut', 'Front Suspension Shock Tower Brace Member', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'strutBrace' }, { axis: [0, 0.3, 0.5], distance: 0.3, order: 2 }),
    part('10-30-C-bulkhead-firewall', 'Cockpit Front Aluminum Bulkhead / Firewall', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'firewall' }, { axis: [0, 0.2, 0.2], distance: 0.3, order: 2 }),
    part('10-35-L-a-pillar-structure', 'Left A-Pillar Ultra-High-Strength Steel Core', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'pillarCore' }, { axis: [-0.5, 0.4, 0.2], distance: 0.3, order: 2 }),
    part('10-35-R-a-pillar-structure', 'Right A-Pillar Ultra-High-Strength Steel Core', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'pillarCore' }, { axis: [0.5, 0.4, 0.2], distance: 0.3, order: 2 }),
    part('10-40-L-b-pillar-structure', 'Left B-Pillar Reinforced Safety Node', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'pillarCore' }, { axis: [-0.6, 0.4, -0.2], distance: 0.3, order: 2 }),
    part('10-40-R-b-pillar-structure', 'Right B-Pillar Reinforced Safety Node', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'pillarCore' }, { axis: [0.6, 0.4, -0.2], distance: 0.3, order: 2 }),
    part('10-45-L-roof-rail-member', 'Left Roof Header Reinforcement Member', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'roofRail' }, { axis: [-0.5, 0.6, 0], distance: 0.3, order: 2 }),
    part('10-45-R-roof-rail-member', 'Right Roof Header Reinforcement Member', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'roofRail' }, { axis: [0.5, 0.6, 0], distance: 0.3, order: 2 }),
    part('10-50-L-side-sill-extrusion', 'Left Side Sill Multi-Chamber Aluminum Extrusion', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'sillExtrusion' }, { axis: [-0.7, -0.1, 0], distance: 0.3, order: 2 }),
    part('10-50-R-side-sill-extrusion', 'Right Side Sill Multi-Chamber Aluminum Extrusion', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'sillExtrusion' }, { axis: [0.7, -0.1, 0], distance: 0.3, order: 2 }),
    part('10-55-C-transmission-tunnel-spine', 'Rigid Central Structural Transmission Tunnel', '10', 'asm-10-spaceframe', { source: 'generator', generator: 'tunnelSpine' }, { axis: [0, 0.1, 0], distance: 0.2, order: 2 }),
  ]),
  assembly('asm-10-subframes', 'Subframes & Clubsport Cage', '10', 'sys-10', { axis: [0, 0.2, -0.3], distance: 0.4, order: 2 }, [
    part('10-60-C-rear-engine-carrier-subframe', 'Cast Aluminum Rear Engine Cradle Subframe', '10', 'asm-10-subframes', { source: 'generator', generator: 'engineCradle' }, { axis: [0, -0.2, -0.8], distance: 0.4, order: 2 }),
    part('10-65-C-rear-suspension-crossmember', 'Rear Axle Kinematic Suspension Crossmember', '10', 'asm-10-subframes', { source: 'generator', generator: 'rearCarrier' }, { axis: [0, 0, -0.6], distance: 0.4, order: 2 }),
    part('10-70-FL-crash-box-element', 'Front Left Aluminum Crash Box Deformation Tube', '10', 'asm-10-subframes', { source: 'generator', generator: 'crashBox' }, { axis: [-0.4, 0, 0.8], distance: 0.4, order: 3 }),
    part('10-70-FR-crash-box-element', 'Front Right Aluminum Crash Box Deformation Tube', '10', 'asm-10-subframes', { source: 'generator', generator: 'crashBox' }, { axis: [0.4, 0, 0.8], distance: 0.4, order: 3 }),
    part('10-80-C-clubsport-roll-cage-main-hoop', 'Bolt-In Steel Clubsport Roll Cage Main Hoop', '10', 'asm-10-subframes', { source: 'glb', nodeNames: ['Cage'] }, { axis: [0, 0.5, -0.2], distance: 0.4, order: 2 }, 1, 'stand-in'),
    part('10-80-C-clubsport-roll-cage-rear-struts', 'Roll Cage Rear Diagonal Reinforcement Struts', '10', 'asm-10-subframes', { source: 'generator', generator: 'cageStruts' }, { axis: [0, 0.4, -0.5], distance: 0.4, order: 3 }),
  ]),
];

// Helper to assemble 4.0L Boxer Engine (148 parts)
function buildEngineParts(): AnatomyNode[] {
  const assemblies: AnatomyNode[] = [];

  // 1. Block & Casings (8 parts)
  assemblies.push(
    assembly('asm-20-block', 'Crankcase & Cylinder Heads', '20', 'sys-20', { axis: [0, 0, -0.4], distance: 0.4, order: 1 }, [
      part('20-10-C-boxer6-crankcase', 'Two-Piece Aluminum-Silicon Boxer Crankcase', '20', 'asm-20-block', { source: 'generator', generator: 'crankcase' }, { axis: [0, 0, 0], distance: 0, order: 0 }, 2, 'illustrative', '20-10-C-boxer6-crankcase'),
      part('20-15-L-crankcase-half-left', 'Crankcase Left Casting (Cyl 1-3)', '20', 'asm-20-block', { source: 'generator', generator: 'crankcaseHalf' }, { axis: [-0.3, 0, 0], distance: 0.25, order: 2 }),
      part('20-15-R-crankcase-half-right', 'Crankcase Right Casting (Cyl 4-6)', '20', 'asm-20-block', { source: 'generator', generator: 'crankcaseHalf' }, { axis: [0.3, 0, 0], distance: 0.25, order: 2 }),
      part('20-30-C-cylinder-heads-dohc', '4-Valve DOHC Cylinder Head Bank 1 (Left)', '20', 'asm-20-block', { source: 'generator', generator: 'cylinderHead' }, { axis: [-0.5, 0, 0], distance: 0.4, order: 2 }, 2, 'illustrative', '20-30-C-cylinder-heads-dohc'),
      part('20-30-R-cylinder-head-bank2', '4-Valve DOHC Cylinder Head Bank 2 (Right)', '20', 'asm-20-block', { source: 'generator', generator: 'cylinderHead' }, { axis: [0.5, 0, 0], distance: 0.4, order: 2 }),
      part('20-35-L-cam-cover-bank1', 'Lightweight Magnesium Camshaft Cover Bank 1', '20', 'asm-20-block', { source: 'generator', generator: 'camCover' }, { axis: [-0.65, 0, 0], distance: 0.5, order: 1 }),
      part('20-35-R-cam-cover-bank2', 'Lightweight Magnesium Camshaft Cover Bank 2', '20', 'asm-20-block', { source: 'generator', generator: 'camCover' }, { axis: [0.65, 0, 0], distance: 0.5, order: 1 }),
      part('20-38-C-timing-chain-cover', 'Front Engine Timing Chain Enclosure', '20', 'asm-20-block', { source: 'generator', generator: 'timingCover' }, { axis: [0, 0, 0.4], distance: 0.3, order: 2 }),
    ])
  );

  // 2. Cranktrain (7 parts)
  assemblies.push(
    assembly('asm-20-cranktrain', 'Cranktrain & Rotating Assembly', '20', 'sys-20', { axis: [0, 0, 0], distance: 0.3, order: 2 }, [
      part('20-20-C-crankshaft-flat6', 'Forged Steel Flat-Plane Crankshaft with 8 Counterweights', '20', 'asm-20-cranktrain', { source: 'generator', generator: 'crankshaft' }, { axis: [0, 0, 0], distance: 0, order: 0 }, 3, 'illustrative', '20-20-C-crankshaft-flat6'),
      part('20-22-C-crankshaft-main-bearings', 'Multi-Layer Polymer Coated Main Bearings Set', '20', 'asm-20-cranktrain', { source: 'generator', generator: 'mainBearings' }, { axis: [0, 0.1, 0], distance: 0.15, order: 3 }),
      part('20-24-C-flywheel-dual-mass', 'Lightweight Single-Mass Sports Flywheel', '20', 'asm-20-cranktrain', { source: 'generator', generator: 'flywheel' }, { axis: [0, 0, -0.3], distance: 0.3, order: 2 }),
      part('20-26-C-harmonic-damper-pulley', 'Crankshaft Torsional Vibration Harmonic Damper', '20', 'asm-20-cranktrain', { source: 'generator', generator: 'damperPulley' }, { axis: [0, 0, 0.3], distance: 0.3, order: 2 }),
      part('20-28-C-timing-chain-drive-sprocket', 'Crankshaft Timing Drive Double Sprocket', '20', 'asm-20-cranktrain', { source: 'generator', generator: 'timingSprocket' }, { axis: [0, 0, 0.25], distance: 0.2, order: 3 }),
      part('20-29-L-timing-chain-bank1', 'Inverted Tooth Silent Timing Chain Bank 1', '20', 'asm-20-cranktrain', { source: 'generator', generator: 'timingChain' }, { axis: [-0.2, 0.1, 0.25], distance: 0.25, order: 3 }),
      part('20-29-R-timing-chain-bank2', 'Inverted Tooth Silent Timing Chain Bank 2', '20', 'asm-20-cranktrain', { source: 'generator', generator: 'timingChain' }, { axis: [0.2, 0.1, 0.25], distance: 0.25, order: 3 }),
    ])
  );

  // 3. Pistons & Titanium Connecting Rods (24 parts: 6 pistons, 6 rods, 6 pins, 6 ring packs)
  const pistonParts: AnatomyNode[] = [];
  for (let c = 1; c <= 6; c++) {
    const bank = c <= 3 ? 1 : 2;
    const sign = bank === 1 ? -1 : 1;
    const cylIndex = (c - 1) % 3;
    const zVal = Number(((cylIndex - 1) * 0.18).toFixed(2));
    const storyRod = c === 1 ? '20-20-FL-connecting-rod-ti' : undefined;
    const storyPiston = c === 1 ? '20-25-C-piston-assembly-forged' : undefined;
    pistonParts.push(
      part(`20-25-C-piston-cyl-${c}`, `Forged Box-in-Box Racing Piston Cyl ${c}`, '20', 'asm-20-pistons', { source: 'generator', generator: 'piston', params: { cylinder: c } }, { axis: [sign, 0, zVal], distance: 0.35, order: 3 }, 3, 'illustrative', storyPiston),
      part(`20-20-FL-rod-cyl-${c}`, `Forged Titanium Connecting Rod Cyl ${c}`, '20', 'asm-20-pistons', { source: 'generator', generator: 'connectingRod', params: { cylinder: c } }, { axis: [sign * 0.7, 0, zVal], distance: 0.25, order: 3 }, 3, 'illustrative', storyRod),
      part(`20-25-C-pin-cyl-${c}`, `DLC-Coated Steel Wrist Pin Cyl ${c}`, '20', 'asm-20-pistons', { source: 'generator', generator: 'wristPin', params: { cylinder: c } }, { axis: [sign, 0.05, zVal], distance: 0.4, order: 4 }, 3),
      part(`20-25-C-rings-cyl-${c}`, `Low-Friction Nitrided Piston Ring Pack Cyl ${c}`, '20', 'asm-20-pistons', { source: 'generator', generator: 'pistonRings', params: { cylinder: c } }, { axis: [sign, -0.05, zVal], distance: 0.4, order: 4 }, 3)
    );
  }
  assemblies.push(assembly('asm-20-pistons', 'Pistons & Titanium Connecting Rods', '20', 'sys-20', { axis: [0, 0, 0], distance: 0.3, order: 2 }, pistonParts));

  // 4. Valvetrain: 4 Cams, 24 Valves, 24 Springs, 24 Finger Followers (76 parts)
  const valvetrainParts: AnatomyNode[] = [
    part('20-32-L-camshaft-intake-b1', 'Intake Camshaft Bank 1 (High-Lift Profile)', '20', 'asm-20-valvetrain', { source: 'generator', generator: 'camshaft' }, { axis: [-0.6, 0.2, 0], distance: 0.35, order: 2 }, 3),
    part('20-32-L-camshaft-exhaust-b1', 'Exhaust Camshaft Bank 1 (Sodium Cooled Exhaust)', '20', 'asm-20-valvetrain', { source: 'generator', generator: 'camshaft' }, { axis: [-0.6, -0.2, 0], distance: 0.35, order: 2 }, 3),
    part('20-32-R-camshaft-intake-b2', 'Intake Camshaft Bank 2 (High-Lift Profile)', '20', 'asm-20-valvetrain', { source: 'generator', generator: 'camshaft' }, { axis: [0.6, 0.2, 0], distance: 0.35, order: 2 }, 3),
    part('20-32-R-camshaft-exhaust-b2', 'Exhaust Camshaft Bank 2', '20', 'asm-20-valvetrain', { source: 'generator', generator: 'camshaft' }, { axis: [0.6, -0.2, 0], distance: 0.35, order: 2 }, 3),
  ];
  for (let c = 1; c <= 6; c++) {
    const bank = c <= 3 ? 1 : 2;
    const sign = bank === 1 ? -1 : 1;
    const cylIndex = (c - 1) % 3;
    const zVal = (cylIndex - 1) * 0.18;
    for (let v = 1; v <= 2; v++) {
      const vZ = Number((zVal + (v === 1 ? -0.04 : 0.04)).toFixed(3));
      valvetrainParts.push(
        part(`20-34-intake-valve-cyl-${c}-v${v}`, `Intake Valve Cyl ${c} (#${v}) Titanium Head`, '20', 'asm-20-valvetrain', { source: 'generator', generator: 'valve', params: { type: 'intake', cylinder: c, index: v } }, { axis: [sign * 0.8, 0.3, vZ], distance: 0.45, order: 4 }, 3),
        part(`20-34-exhaust-valve-cyl-${c}-v${v}`, `Exhaust Valve Cyl ${c} (#${v}) Sodium-Filled`, '20', 'asm-20-valvetrain', { source: 'generator', generator: 'valve', params: { type: 'exhaust', cylinder: c, index: v } }, { axis: [sign * 0.8, -0.3, vZ], distance: 0.45, order: 4 }, 3),
        part(`20-36-spring-intake-cyl-${c}-v${v}`, `Ovate-Wire Beehive Valve Spring In Cyl ${c} (#${v})`, '20', 'asm-20-valvetrain', { source: 'generator', generator: 'valveSpring', params: { cylinder: c, index: v } }, { axis: [sign * 0.75, 0.3, vZ], distance: 0.4, order: 4 }, 3),
        part(`20-36-spring-exhaust-cyl-${c}-v${v}`, `Ovate-Wire Beehive Valve Spring Ex Cyl ${c} (#${v})`, '20', 'asm-20-valvetrain', { source: 'generator', generator: 'valveSpring', params: { cylinder: c, index: v } }, { axis: [sign * 0.75, -0.3, vZ], distance: 0.4, order: 4 }, 3),
        part(`20-37-follower-intake-cyl-${c}-v${v}`, `DLC Rigid Finger Follower In Cyl ${c} (#${v})`, '20', 'asm-20-valvetrain', { source: 'generator', generator: 'fingerFollower', params: { cylinder: c, index: v } }, { axis: [sign * 0.7, 0.25, vZ], distance: 0.35, order: 4 }, 3),
        part(`20-37-follower-exhaust-cyl-${c}-v${v}`, `DLC Rigid Finger Follower Ex Cyl ${c} (#${v})`, '20', 'asm-20-valvetrain', { source: 'generator', generator: 'fingerFollower', params: { cylinder: c, index: v } }, { axis: [sign * 0.7, -0.25, vZ], distance: 0.35, order: 4 }, 3)
      );
    }
  }
  assemblies.push(assembly('asm-20-valvetrain', 'DOHC Valvetrain & Camshaft Drive', '20', 'sys-20', { axis: [0, 0, 0], distance: 0.4, order: 3 }, valvetrainParts));

  // 5. Induction & Individual Throttle Bodies (21 parts)
  const inductionParts: AnatomyNode[] = [
    part('20-40-C-carbon-intake-plenum', 'Dual-Resonance Carbon Intake Plenum Chamber', '20', 'asm-20-induction', { source: 'generator', generator: 'intakePlenum' }, { axis: [0, 0.5, 0], distance: 0.5, order: 1 }, 2, 'illustrative', '20-40-C-carbon-intake-plenum'),
    part('20-42-L-plenum-resonance-valve', 'Left Switching Flap Resonance Valve', '20', 'asm-20-induction', { source: 'generator', generator: 'resonanceValve' }, { axis: [-0.2, 0.5, 0], distance: 0.55, order: 2 }, 3),
    part('20-42-R-plenum-resonance-valve', 'Right Switching Flap Resonance Valve', '20', 'asm-20-induction', { source: 'generator', generator: 'resonanceValve' }, { axis: [0.2, 0.5, 0], distance: 0.55, order: 2 }, 3),
    part('20-44-C-air-cleaner-box-housing', 'Carbon Air Filter Enclosure with Ram Ducts', '20', 'asm-20-induction', { source: 'generator', generator: 'airbox' }, { axis: [0, 0.6, 0.2], distance: 0.6, order: 1 }, 2),
    part('20-45-L-conical-air-filter-element', 'Left High-Flow Conical Sports Air Filter', '20', 'asm-20-induction', { source: 'generator', generator: 'airFilter' }, { axis: [-0.3, 0.6, 0.2], distance: 0.65, order: 2 }, 3),
    part('20-45-R-conical-air-filter-element', 'Right High-Flow Conical Sports Air Filter', '20', 'asm-20-induction', { source: 'generator', generator: 'airFilter' }, { axis: [0.3, 0.6, 0.2], distance: 0.65, order: 2 }, 3),
    part('20-48-L-high-pressure-fuel-rail', 'Direct Injection High-Pressure Fuel Rail Bank 1', '20', 'asm-20-induction', { source: 'generator', generator: 'fuelRail' }, { axis: [-0.4, 0.2, 0], distance: 0.35, order: 3 }, 3),
    part('20-48-R-high-pressure-fuel-rail', 'Direct Injection High-Pressure Fuel Rail Bank 2', '20', 'asm-20-induction', { source: 'generator', generator: 'fuelRail' }, { axis: [0.4, 0.2, 0], distance: 0.35, order: 3 }, 3),
    part('20-49-C-high-pressure-fuel-pump', 'Cam-Driven High-Pressure Fuel Pump (250 bar)', '20', 'asm-20-induction', { source: 'generator', generator: 'highPressurePump' }, { axis: [0.2, 0.3, 0.3], distance: 0.4, order: 3 }, 3),
  ];
  for (let c = 1; c <= 6; c++) {
    const bank = c <= 3 ? 1 : 2;
    const sign = bank === 1 ? -1 : 1;
    const cylIndex = (c - 1) % 3;
    const zVal = Number(((cylIndex - 1) * 0.18).toFixed(2));
    inductionParts.push(
      part(`20-46-throttle-body-cyl-${c}`, `Individual Throttle Body (ITB) Cyl ${c}`, '20', 'asm-20-induction', { source: 'generator', generator: 'throttleBody', params: { cylinder: c } }, { axis: [sign * 0.4, 0.35, zVal], distance: 0.4, order: 3 }, 3),
      part(`20-47-fuel-injector-cyl-${c}`, `High-Pressure Solenoid Direct Injector Cyl ${c}`, '20', 'asm-20-induction', { source: 'generator', generator: 'fuelInjector', params: { cylinder: c } }, { axis: [sign * 0.45, 0.2, zVal], distance: 0.35, order: 4 }, 3)
    );
  }
  assemblies.push(assembly('asm-20-induction', 'Induction, ITBs & Direct Injection', '20', 'sys-20', { axis: [0, 0.3, 0], distance: 0.4, order: 2 }, inductionParts));

  // 6. Ignition, Lubrication & Ancillaries (22 parts)
  const ignitionLubricationParts: AnatomyNode[] = [
    part('20-50-C-dry-sump-oil-tank', 'External Lightweight Oil Reservoir (Dry Sump)', '20', 'asm-20-ancillaries', { source: 'generator', generator: 'oilTank' }, { axis: [0.4, 0.1, -0.4], distance: 0.4, order: 2 }, 2),
    part('20-52-C-crankcase-scavenge-pumps', 'Multi-Stage Crankcase Oil Scavenge Pump Unit', '20', 'asm-20-ancillaries', { source: 'generator', generator: 'scavengePump' }, { axis: [0, -0.3, 0], distance: 0.3, order: 3 }, 3),
    part('20-54-C-oil-centrifuge-separator', 'Centrifugal Crankcase Oil-Air Separator', '20', 'asm-20-ancillaries', { source: 'generator', generator: 'oilSeparator' }, { axis: [0.3, 0.2, 0.1], distance: 0.35, order: 3 }, 3),
    part('20-56-C-starter-motor-gear-reduction', 'High-Torque Reduction Gear Starter Motor', '20', 'asm-20-ancillaries', { source: 'generator', generator: 'starterMotor' }, { axis: [-0.3, -0.15, -0.2], distance: 0.35, order: 3 }, 3),
    part('20-58-C-alternator-compact-14v', 'High-Output Compact 14V Alternator', '20', 'asm-20-ancillaries', { source: 'generator', generator: 'alternator' }, { axis: [-0.25, 0.25, 0.3], distance: 0.4, order: 3 }, 3),
    part('20-59-C-ac-compressor-scroll', 'Lightweight Scroll A/C Compressor', '20', 'asm-20-ancillaries', { source: 'generator', generator: 'acCompressor' }, { axis: [0.25, 0.25, 0.3], distance: 0.4, order: 3 }, 3),
    part('20-60-L-engine-carrier-mount', 'Hydraulic Active Dynamic Engine Mount Left', '20', 'asm-20-ancillaries', { source: 'generator', generator: 'engineMount' }, { axis: [-0.5, 0, -0.3], distance: 0.35, order: 2 }, 2),
    part('20-60-R-engine-carrier-mount', 'Hydraulic Active Dynamic Engine Mount Right', '20', 'asm-20-ancillaries', { source: 'generator', generator: 'engineMount' }, { axis: [0.5, 0, -0.3], distance: 0.35, order: 2 }, 2),
  ];
  for (let c = 1; c <= 6; c++) {
    const bank = c <= 3 ? 1 : 2;
    const sign = bank === 1 ? -1 : 1;
    const cylIndex = (c - 1) % 3;
    const zVal = Number(((cylIndex - 1) * 0.18).toFixed(2));
    ignitionLubricationParts.push(
      part(`20-62-spark-plug-cyl-${c}`, `Iridium-Tipped High-Heat Spark Plug Cyl ${c}`, '20', 'asm-20-ancillaries', { source: 'generator', generator: 'sparkPlug', params: { cylinder: c } }, { axis: [sign * 0.6, 0, zVal], distance: 0.45, order: 4 }, 3),
      part(`20-64-ignition-coil-cyl-${c}`, `Direct-Mount Pencil Ignition Coil Cyl ${c}`, '20', 'asm-20-ancillaries', { source: 'generator', generator: 'ignitionCoil', params: { cylinder: c } }, { axis: [sign * 0.7, 0, zVal], distance: 0.5, order: 3 }, 3)
    );
  }
  assemblies.push(assembly('asm-20-ancillaries', 'Ignition, Lubrication & Ancillaries', '20', 'sys-20', { axis: [0, 0, 0], distance: 0.4, order: 2 }, ignitionLubricationParts));

  return assemblies;
}

// -------------------------------------------------------------
// SYSTEM 35: EXHAUST SYSTEM (12 parts)
// -------------------------------------------------------------
const exhaustSystem: AnatomyNode[] = [
  assembly('asm-35-exhaust', 'Exhaust Headers, Catalysts & Titanium Muffler', '35', 'sys-35', { axis: [0, -0.3, -0.6], distance: 0.5, order: 1 }, [
    part('35-10-C-titanium-exhaust-system', 'Equal-Length Hydroformed Exhaust Headers Bank 1', '35', 'asm-35-exhaust', { source: 'generator', generator: 'exhaustHeader' }, { axis: [-0.4, -0.2, -0.2], distance: 0.3, order: 2 }, 2, 'illustrative', '35-10-C-titanium-exhaust-system'),
    part('35-12-R-exhaust-header-bank2', 'Equal-Length Hydroformed Exhaust Headers Bank 2', '35', 'asm-35-exhaust', { source: 'generator', generator: 'exhaustHeader' }, { axis: [0.4, -0.2, -0.2], distance: 0.3, order: 2 }, 2),
    part('35-20-L-catalytic-converter-sport', 'High-Flow 200-Cell Metal Matrix Pre-Cat Bank 1', '35', 'asm-35-exhaust', { source: 'generator', generator: 'catConverter' }, { axis: [-0.35, -0.2, -0.4], distance: 0.4, order: 3 }, 3),
    part('35-20-R-catalytic-converter-sport', 'High-Flow 200-Cell Metal Matrix Pre-Cat Bank 2', '35', 'asm-35-exhaust', { source: 'generator', generator: 'catConverter' }, { axis: [0.35, -0.2, -0.4], distance: 0.4, order: 3 }, 3),
    part('35-25-L-gpf-particulate-filter', 'Gasoline Particulate Filter (GPF) Canister Left', '35', 'asm-35-exhaust', { source: 'generator', generator: 'gpfFilter' }, { axis: [-0.3, -0.2, -0.55], distance: 0.45, order: 3 }, 3),
    part('35-25-R-gpf-particulate-filter', 'Gasoline Particulate Filter (GPF) Canister Right', '35', 'asm-35-exhaust', { source: 'generator', generator: 'gpfFilter' }, { axis: [0.3, -0.2, -0.55], distance: 0.45, order: 3 }, 3),
    part('35-30-C-titanium-silencer-muffler', 'Lightweight Titanium Transverse Center Silencer', '35', 'asm-35-exhaust', { source: 'generator', generator: 'titaniumMuffler' }, { axis: [0, -0.15, -0.75], distance: 0.5, order: 2 }, 2),
    part('35-40-C-dual-center-tailpipes', 'Dual Center Exit Thin-Wall Titanium Tailpipes', '35', 'asm-35-exhaust', { source: 'generator', generator: 'tailpipes' }, { axis: [0, -0.15, -0.9], distance: 0.6, order: 1 }, 1),
    part('35-50-L-active-exhaust-valve', 'Electronic Servo Exhaust Flap Valve Left', '35', 'asm-35-exhaust', { source: 'generator', generator: 'exhaustValve' }, { axis: [-0.15, -0.15, -0.8], distance: 0.55, order: 3 }, 3),
    part('35-50-R-active-exhaust-valve', 'Electronic Servo Exhaust Flap Valve Right', '35', 'asm-35-exhaust', { source: 'generator', generator: 'exhaustValve' }, { axis: [0.15, -0.15, -0.8], distance: 0.55, order: 3 }, 3),
    part('35-60-L-exhaust-heat-shield-embossed', 'Embossed Inconel Thermal Heat Shield Left', '35', 'asm-35-exhaust', { source: 'generator', generator: 'heatShield' }, { axis: [-0.4, 0.05, -0.5], distance: 0.4, order: 2 }, 3),
    part('35-60-R-exhaust-heat-shield-embossed', 'Embossed Inconel Thermal Heat Shield Right', '35', 'asm-35-exhaust', { source: 'generator', generator: 'heatShield' }, { axis: [0.4, 0.05, -0.5], distance: 0.4, order: 2 }, 3),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 30: 7-SPEED DUAL-CLUTCH TRANSMISSION (26 parts)
// -------------------------------------------------------------
const transmissionSystem: AnatomyNode[] = [
  assembly('asm-30-pdk', 'PDK 7-Speed Transmission & Differential', '30', 'sys-30', { axis: [0, 0, 0.4], distance: 0.5, order: 1 }, [
    part('30-10-C-pdk-transmission-7speed', '7-Speed Dual-Clutch Gearbox Aluminum Casing', '30', 'asm-30-pdk', { source: 'generator', generator: 'pdkCase' }, { axis: [0, 0, 0], distance: 0, order: 0 }, 2, 'illustrative', '30-10-C-pdk-transmission-7speed'),
    part('30-15-C-dual-clutch-wet-pack', 'Wet Multi-Plate Dual Clutch Assembly (K1/K2)', '30', 'asm-30-pdk', { source: 'generator', generator: 'clutchPack' }, { axis: [0, 0, -0.3], distance: 0.3, order: 2 }, 3),
    part('30-20-C-inner-solid-input-shaft', 'Solid Inner Input Shaft 1 (Gears 1, 3, 5, 7)', '30', 'asm-30-pdk', { source: 'generator', generator: 'shaft' }, { axis: [0, 0.05, 0], distance: 0.2, order: 3 }, 3),
    part('30-22-C-outer-hollow-input-shaft', 'Hollow Outer Input Shaft 2 (Gears 2, 4, 6, R)', '30', 'asm-30-pdk', { source: 'generator', generator: 'shaft' }, { axis: [0, 0.05, -0.1], distance: 0.2, order: 3 }, 3),
    part('30-25-C-pinion-output-shaft', 'Helical Pinion Output Shaft to Final Drive', '30', 'asm-30-pdk', { source: 'generator', generator: 'outputShaft' }, { axis: [0, -0.05, 0], distance: 0.2, order: 3 }, 3),
    // Gear pairs 1 through 7 + Reverse (8 parts)
    part('30-31-C-gear-set-1st', 'Shortened Ratio 1st Speed Gear Pair', '30', 'asm-30-pdk', { source: 'generator', generator: 'gearPair', params: { gear: 1 } }, { axis: [0, 0, -0.2], distance: 0.25, order: 4 }, 3),
    part('30-32-C-gear-set-2nd', 'Shortened Ratio 2nd Speed Gear Pair', '30', 'asm-30-pdk', { source: 'generator', generator: 'gearPair', params: { gear: 2 } }, { axis: [0, 0, -0.15], distance: 0.25, order: 4 }, 3),
    part('30-33-C-gear-set-3rd', 'Shortened Ratio 3rd Speed Gear Pair', '30', 'asm-30-pdk', { source: 'generator', generator: 'gearPair', params: { gear: 3 } }, { axis: [0, 0, -0.1], distance: 0.25, order: 4 }, 3),
    part('30-34-C-gear-set-4th', 'Shortened Ratio 4th Speed Gear Pair', '30', 'asm-30-pdk', { source: 'generator', generator: 'gearPair', params: { gear: 4 } }, { axis: [0, 0, -0.05], distance: 0.25, order: 4 }, 3),
    part('30-35-C-gear-set-5th', 'Shortened Ratio 5th Speed Gear Pair', '30', 'asm-30-pdk', { source: 'generator', generator: 'gearPair', params: { gear: 5 } }, { axis: [0, 0, 0.05], distance: 0.25, order: 4 }, 3),
    part('30-36-C-gear-set-6th', 'Shortened Ratio 6th Speed Gear Pair', '30', 'asm-30-pdk', { source: 'generator', generator: 'gearPair', params: { gear: 6 } }, { axis: [0, 0, 0.1], distance: 0.25, order: 4 }, 3),
    part('30-37-C-gear-set-7th', 'Track-Tuned 7th Top Speed Gear Pair', '30', 'asm-30-pdk', { source: 'generator', generator: 'gearPair', params: { gear: 7 } }, { axis: [0, 0, 0.15], distance: 0.25, order: 4 }, 3),
    part('30-38-C-gear-set-reverse', 'Reverse Idler & Gear Pair Assembly', '30', 'asm-30-pdk', { source: 'generator', generator: 'gearPair', params: { gear: 'R' } }, { axis: [0, 0, 0.2], distance: 0.25, order: 4 }, 3),
    // Shift hydraulics & mechatronics (3 parts)
    part('30-40-C-shift-fork-actuators', 'Electro-Hydraulic Shift Fork Actuators (x4)', '30', 'asm-30-pdk', { source: 'generator', generator: 'shiftFork' }, { axis: [0, 0.15, 0], distance: 0.3, order: 3 }, 3),
    part('30-42-C-mechatronic-valve-body', 'PDK Hydraulic Valve Body & Solenoids', '30', 'asm-30-pdk', { source: 'generator', generator: 'valveBody' }, { axis: [0, -0.15, 0], distance: 0.3, order: 3 }, 3),
    part('30-44-C-transmission-oil-pump', 'Integrated Mechanical Transmission Fluid Pump', '30', 'asm-30-pdk', { source: 'generator', generator: 'oilPump' }, { axis: [0, -0.1, -0.25], distance: 0.3, order: 3 }, 3),
    // Differential & Halfshafts (10 parts)
    part('30-20-C-ptv-differential-lock', 'PTV Plus Electronically Controlled Locking Differential', '30', 'asm-30-pdk', { source: 'generator', generator: 'ptvDiff' }, { axis: [0, 0, 0.3], distance: 0.3, order: 2 }, 2, 'illustrative', '30-20-C-ptv-differential-lock'),
    part('30-52-C-final-drive-ring-gear', 'Hypoid Crown Final Drive Ring Gear', '30', 'asm-30-pdk', { source: 'generator', generator: 'ringGear' }, { axis: [0, 0, 0.3], distance: 0.35, order: 3 }, 3),
    part('30-54-L-halfshaft-high-strength', 'Rear Left High-Strength Tubular Drive Halfshaft', '30', 'asm-30-pdk', { source: 'generator', generator: 'halfShaft' }, { axis: [-0.5, 0, 0.3], distance: 0.4, order: 3 }, 3),
    part('30-54-R-halfshaft-high-strength', 'Rear Right High-Strength Tubular Drive Halfshaft', '30', 'asm-30-pdk', { source: 'generator', generator: 'halfShaft' }, { axis: [0.5, 0, 0.3], distance: 0.4, order: 3 }, 3),
    part('30-56-L-inner-cv-joint', 'Inner Constant Velocity (CV) Plunging Tripod Left', '30', 'asm-30-pdk', { source: 'generator', generator: 'cvJoint' }, { axis: [-0.25, 0, 0.3], distance: 0.35, order: 4 }, 3),
    part('30-56-R-inner-cv-joint', 'Inner Constant Velocity (CV) Plunging Tripod Right', '30', 'asm-30-pdk', { source: 'generator', generator: 'cvJoint' }, { axis: [0.25, 0, 0.3], distance: 0.35, order: 4 }, 3),
    part('30-58-L-outer-cv-joint', 'Outer Fixed Rzeppa Ball CV Joint Left', '30', 'asm-30-pdk', { source: 'generator', generator: 'cvJoint' }, { axis: [-0.75, 0, 0.3], distance: 0.45, order: 4 }, 3),
    part('30-58-R-outer-cv-joint', 'Outer Fixed Rzeppa Ball CV Joint Right', '30', 'asm-30-pdk', { source: 'generator', generator: 'cvJoint' }, { axis: [0.75, 0, 0.3], distance: 0.45, order: 4 }, 3),
    part('30-60-L-transmission-mount', 'Hydraulic Transmission Bushing Mount Left', '30', 'asm-30-pdk', { source: 'generator', generator: 'transMount' }, { axis: [-0.35, 0, 0.1], distance: 0.3, order: 2 }, 3),
    part('30-60-R-transmission-mount', 'Hydraulic Transmission Bushing Mount Right', '30', 'asm-30-pdk', { source: 'generator', generator: 'transMount' }, { axis: [0.35, 0, 0.1], distance: 0.3, order: 2 }, 3),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 40: SUSPENSION & REAR AXLE STEER (34 parts)
// -------------------------------------------------------------
const suspensionSystem: AnatomyNode[] = [
  assembly('asm-40-front-suspension', 'Front Aero Double Wishbone Suspension', '40', 'sys-40', { axis: [0, 0, 0.6], distance: 0.5, order: 1 }, [
    part('40-10-FL-aero-double-wishbone-lower', 'Front Left Aero-Profiled Lower Wishbone (40kg downforce)', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'wishboneLower' }, { axis: [-0.5, -0.15, 0.5], distance: 0.4, order: 2 }, 2, 'illustrative', '40-10-FL-aero-double-wishbone-lower'),
    part('40-10-FR-aero-double-wishbone-lower', 'Front Right Aero-Profiled Lower Wishbone', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'wishboneLower' }, { axis: [0.5, -0.15, 0.5], distance: 0.4, order: 2 }, 2, 'illustrative', '40-10-FR-aero-double-wishbone-lower'),
    part('40-12-FL-wishbone-upper', 'Front Left Forged Aluminum Upper Wishbone', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'wishboneUpper' }, { axis: [-0.45, 0.15, 0.5], distance: 0.4, order: 2 }, 3),
    part('40-12-FR-wishbone-upper', 'Front Right Forged Aluminum Upper Wishbone', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'wishboneUpper' }, { axis: [0.45, 0.15, 0.5], distance: 0.4, order: 2 }, 3),
    part('40-14-FL-wheel-upright-knuckle', 'Front Left Forged Aluminum Wheel Upright', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'upright' }, { axis: [-0.75, 0, 0.5], distance: 0.45, order: 3 }, 3),
    part('40-14-FR-wheel-upright-knuckle', 'Front Right Forged Aluminum Wheel Upright', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'upright' }, { axis: [0.75, 0, 0.5], distance: 0.45, order: 3 }, 3),
    part('40-16-FL-wheel-bearing-hub', 'Front Left Low-Friction Wheel Hub Bearing', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'wheelBearing' }, { axis: [-0.85, 0, 0.5], distance: 0.5, order: 4 }, 3),
    part('40-16-FR-wheel-bearing-hub', 'Front Right Low-Friction Wheel Hub Bearing', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'wheelBearing' }, { axis: [0.85, 0, 0.5], distance: 0.5, order: 4 }, 3),
    part('40-18-FL-coilover-damper-pasm', 'Front Left Inverted Coilover Damper (PASM 4-Way)', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'coilover' }, { axis: [-0.45, 0.25, 0.5], distance: 0.45, order: 3 }, 2),
    part('40-18-FR-coilover-damper-pasm', 'Front Right Inverted Coilover Damper (PASM 4-Way)', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'coilover' }, { axis: [0.45, 0.25, 0.5], distance: 0.45, order: 3 }, 2),
    part('40-19-FL-spring-helper-set', 'Front Left Main Spring + Helper Spring Set', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'damperSpring' }, { axis: [-0.45, 0.25, 0.5], distance: 0.5, order: 4 }, 3),
    part('40-19-FR-spring-helper-set', 'Front Right Main Spring + Helper Spring Set', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'damperSpring' }, { axis: [0.45, 0.25, 0.5], distance: 0.5, order: 4 }, 3),
    part('40-22-C-front-anti-roll-bar', 'Tubular Lightweight Front Anti-Roll Bar', '40', 'asm-40-front-suspension', { source: 'generator', generator: 'antiRollBar' }, { axis: [0, -0.1, 0.45], distance: 0.35, order: 2 }, 3),
  ]),
  assembly('asm-40-rear-suspension', 'Rear Multi-Link Suspension & Active Steer', '40', 'sys-40', { axis: [0, 0, -0.5], distance: 0.5, order: 1 }, [
    part('40-20-C-rear-multilink-suspension', 'Rear Multi-Link Architecture with Ball Joints', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'rearMultilink' }, { axis: [0, 0, -0.5], distance: 0.3, order: 2 }, 2, 'illustrative', '40-20-C-rear-multilink-suspension'),
    part('40-24-RL-camber-link-upper', 'Rear Left Forged Upper Camber Link', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'suspensionLink' }, { axis: [-0.5, 0.15, -0.5], distance: 0.4, order: 3 }, 3),
    part('40-24-RR-camber-link-upper', 'Rear Right Forged Upper Camber Link', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'suspensionLink' }, { axis: [0.5, 0.15, -0.5], distance: 0.4, order: 3 }, 3),
    part('40-26-RL-track-control-arm', 'Rear Left Lower Track Control Arm', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'suspensionLink' }, { axis: [-0.5, -0.15, -0.5], distance: 0.4, order: 3 }, 3),
    part('40-26-RR-track-control-arm', 'Rear Right Lower Track Control Arm', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'suspensionLink' }, { axis: [0.5, -0.15, -0.5], distance: 0.4, order: 3 }, 3),
    part('40-28-RL-trailing-arm-link', 'Rear Left Longitudinal Trailing Arm', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'trailingArm' }, { axis: [-0.5, 0, -0.35], distance: 0.4, order: 3 }, 3),
    part('40-28-RR-trailing-arm-link', 'Rear Right Longitudinal Trailing Arm', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'trailingArm' }, { axis: [0.5, 0, -0.35], distance: 0.4, order: 3 }, 3),
    part('40-30-RL-wheel-upright-cast', 'Rear Left Forged Aluminum Wheel Upright', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'upright' }, { axis: [-0.8, 0, -0.5], distance: 0.45, order: 3 }, 3),
    part('40-30-RR-wheel-upright-cast', 'Rear Right Forged Aluminum Wheel Upright', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'upright' }, { axis: [0.8, 0, -0.5], distance: 0.45, order: 3 }, 3),
    part('40-32-RL-wheel-bearing-hub', 'Rear Left Heavy-Duty Wheel Hub Bearing', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'wheelBearing' }, { axis: [-0.9, 0, -0.5], distance: 0.5, order: 4 }, 3),
    part('40-32-RR-wheel-bearing-hub', 'Rear Right Heavy-Duty Wheel Hub Bearing', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'wheelBearing' }, { axis: [0.9, 0, -0.5], distance: 0.5, order: 4 }, 3),
    part('40-34-RL-coilover-damper-pasm', 'Rear Left Coilover Damper with Remote Reservoir', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'coilover' }, { axis: [-0.5, 0.25, -0.5], distance: 0.45, order: 3 }, 2),
    part('40-34-RR-coilover-damper-pasm', 'Rear Right Coilover Damper with Remote Reservoir', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'coilover' }, { axis: [0.5, 0.25, -0.5], distance: 0.45, order: 3 }, 2),
    part('40-36-RL-progressive-spring', 'Rear Left Linear Main Spring + Helper Spring', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'damperSpring' }, { axis: [-0.5, 0.25, -0.5], distance: 0.5, order: 4 }, 3),
    part('40-36-RR-progressive-spring', 'Rear Right Linear Main Spring + Helper Spring', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'damperSpring' }, { axis: [0.5, 0.25, -0.5], distance: 0.5, order: 4 }, 3),
    part('40-38-C-rear-anti-roll-bar', 'Adjustable Rear Tubular Anti-Roll Bar', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'antiRollBar' }, { axis: [0, -0.1, -0.6], distance: 0.35, order: 2 }, 3),
    part('40-40-L-active-rear-axle-steer-actuator', 'Active Rear-Axle Steering Linear Actuator Left', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'steerActuator' }, { axis: [-0.35, 0, -0.55], distance: 0.4, order: 3 }, 2),
    part('40-40-R-active-rear-axle-steer-actuator', 'Active Rear-Axle Steering Linear Actuator Right', '40', 'asm-40-rear-suspension', { source: 'generator', generator: 'steerActuator' }, { axis: [0.35, 0, -0.55], distance: 0.4, order: 3 }, 2),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 45: STEERING GEAR (8 parts)
// -------------------------------------------------------------
const steeringSystem: AnatomyNode[] = [
  assembly('asm-45-steering', 'Electromechanical Power Steering Gear', '45', 'sys-45', { axis: [0, 0, 0.5], distance: 0.4, order: 1 }, [
    part('45-10-C-steering-rack', 'Variable-Ratio Dual-Pinion Electric Steering Rack', '45', 'asm-45-steering', { source: 'generator', generator: 'steeringRack' }, { axis: [0, 0, 0.45], distance: 0.35, order: 2 }, 2, 'illustrative', '45-10-C-steering-rack'),
    part('45-20-C-electric-assist-servo-motor', 'Brushless DC Electric Power Steering Motor', '45', 'asm-45-steering', { source: 'generator', generator: 'steeringMotor' }, { axis: [0.2, 0.1, 0.45], distance: 0.4, order: 3 }, 3),
    part('45-30-L-tie-rod-inner-outer', 'Steering Tie Rod & Track Rod End Left', '45', 'asm-45-steering', { source: 'generator', generator: 'tieRod' }, { axis: [-0.6, 0, 0.45], distance: 0.45, order: 3 }, 3),
    part('45-30-R-tie-rod-inner-outer', 'Steering Tie Rod & Track Rod End Right', '45', 'asm-45-steering', { source: 'generator', generator: 'tieRod' }, { axis: [0.6, 0, 0.45], distance: 0.45, order: 3 }, 3),
    part('45-40-C-steering-column-intermediate', 'Telescoping Safety Steering Column with U-Joints', '45', 'asm-45-steering', { source: 'generator', generator: 'steeringColumn' }, { axis: [-0.2, 0.25, 0.3], distance: 0.35, order: 2 }, 3),
    part('45-50-C-steering-torque-sensor', 'Contactless Optical Steering Torque & Angle Sensor', '45', 'asm-45-steering', { source: 'generator', generator: 'torqueSensor' }, { axis: [-0.1, 0.15, 0.4], distance: 0.35, order: 3 }, 3),
    part('45-60-L-rack-protective-bellows', 'Silicone Steering Rack Boot Bellows Left', '45', 'asm-45-steering', { source: 'generator', generator: 'rackBellows' }, { axis: [-0.4, 0, 0.45], distance: 0.4, order: 4 }, 3),
    part('45-60-R-rack-protective-bellows', 'Silicone Steering Rack Boot Bellows Right', '45', 'asm-45-steering', { source: 'generator', generator: 'rackBellows' }, { axis: [0.4, 0, 0.45], distance: 0.4, order: 4 }, 3),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 50: BRAKES & HYDRAULICS (28 parts)
// -------------------------------------------------------------
const brakesSystem: AnatomyNode[] = [
  assembly('asm-50-rotors', 'Carbon-Ceramic Discs (PCCB)', '50', 'sys-50', { axis: [0, 0, 0], distance: 0.5, order: 1 }, [
    part('50-10-FL-rotor-pccb', 'Front Left 408 mm Carbon-Ceramic Internally Vented Disc', '50', 'asm-50-rotors', { source: 'generator', generator: 'brakeRotor' }, { axis: [-0.9, 0, 0.5], distance: 0.55, order: 2 }, 2, 'illustrative', '50-10-FL-rotor-pccb'),
    part('50-10-FR-rotor-pccb', 'Front Right 408 mm Carbon-Ceramic Internally Vented Disc', '50', 'asm-50-rotors', { source: 'generator', generator: 'brakeRotor' }, { axis: [0.9, 0, 0.5], distance: 0.55, order: 2 }, 2, 'illustrative', '50-10-FR-rotor-pccb'),
    part('50-10-RL-rotor-pccb', 'Rear Left 380 mm Carbon-Ceramic Internally Vented Disc', '50', 'asm-50-rotors', { source: 'generator', generator: 'brakeRotor' }, { axis: [-0.95, 0, -0.5], distance: 0.55, order: 2 }, 2, 'illustrative', '50-10-RL-rotor-pccb'),
    part('50-10-RR-rotor-pccb', 'Rear Right 380 mm Carbon-Ceramic Internally Vented Disc', '50', 'asm-50-rotors', { source: 'generator', generator: 'brakeRotor' }, { axis: [0.95, 0, -0.5], distance: 0.55, order: 2 }, 2, 'illustrative', '50-10-RR-rotor-pccb'),
  ]),
  assembly('asm-50-calipers', 'Monobloc Calipers & Racing Pads', '50', 'sys-50', { axis: [0, 0, 0], distance: 0.6, order: 2 }, [
    part('50-20-FL-caliper-6piston-monobloc', 'Front Left 6-Piston Aluminum Monobloc Caliper (Red)', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakeCaliper' }, { axis: [-0.95, 0.1, 0.5], distance: 0.6, order: 3 }, 2),
    part('50-20-FR-caliper-6piston-monobloc', 'Front Right 6-Piston Aluminum Monobloc Caliper (Red)', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakeCaliper' }, { axis: [0.95, 0.1, 0.5], distance: 0.6, order: 3 }, 2),
    part('50-20-RL-caliper-4piston-monobloc', 'Rear Left 4-Piston Aluminum Monobloc Caliper (Red)', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakeCaliper' }, { axis: [-1.0, 0.1, -0.5], distance: 0.6, order: 3 }, 2),
    part('50-20-RR-caliper-4piston-monobloc', 'Rear Right 4-Piston Aluminum Monobloc Caliper (Red)', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakeCaliper' }, { axis: [1.0, 0.1, -0.5], distance: 0.6, order: 3 }, 2),
    // 8 pads
    part('50-25-FL-pad-inner', 'Front Left Inner High-Friction Track Brake Pad', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakePad' }, { axis: [-0.92, 0.1, 0.5], distance: 0.58, order: 4 }, 3),
    part('50-25-FL-pad-outer', 'Front Left Outer High-Friction Track Brake Pad', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakePad' }, { axis: [-0.98, 0.1, 0.5], distance: 0.62, order: 4 }, 3),
    part('50-25-FR-pad-inner', 'Front Right Inner High-Friction Track Brake Pad', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakePad' }, { axis: [0.92, 0.1, 0.5], distance: 0.58, order: 4 }, 3),
    part('50-25-FR-pad-outer', 'Front Right Outer High-Friction Track Brake Pad', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakePad' }, { axis: [0.98, 0.1, 0.5], distance: 0.62, order: 4 }, 3),
    part('50-25-RL-pad-inner', 'Rear Left Inner High-Friction Track Brake Pad', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakePad' }, { axis: [-0.97, 0.1, -0.5], distance: 0.58, order: 4 }, 3),
    part('50-25-RL-pad-outer', 'Rear Left Outer High-Friction Track Brake Pad', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakePad' }, { axis: [-1.03, 0.1, -0.5], distance: 0.62, order: 4 }, 3),
    part('50-25-RR-pad-inner', 'Rear Right Inner High-Friction Track Brake Pad', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakePad' }, { axis: [0.97, 0.1, -0.5], distance: 0.58, order: 4 }, 3),
    part('50-25-RR-pad-outer', 'Rear Right Outer High-Friction Track Brake Pad', '50', 'asm-50-calipers', { source: 'generator', generator: 'brakePad' }, { axis: [1.03, 0.1, -0.5], distance: 0.62, order: 4 }, 3),
  ]),
  assembly('asm-50-hydraulics', 'Master Cylinder & ABS/ESC Hydraulics', '50', 'sys-50', { axis: [-0.3, 0.3, 0.3], distance: 0.4, order: 2 }, [
    part('50-30-C-tandem-master-cylinder', 'Tandem Bore Brake Master Cylinder Assembly', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'masterCylinder' }, { axis: [-0.35, 0.35, 0.35], distance: 0.35, order: 3 }, 3),
    part('50-32-C-electronic-brake-booster', 'Electronic On-Demand Brake Booster (i-Booster)', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'brakeBooster' }, { axis: [-0.35, 0.35, 0.45], distance: 0.4, order: 3 }, 3),
    part('50-34-C-brake-fluid-reservoir', 'Pressurized Dual-Chamber Brake Fluid Reservoir', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'fluidReservoir' }, { axis: [-0.35, 0.45, 0.35], distance: 0.45, order: 3 }, 3),
    part('50-40-C-abs-esc-hydraulic-modulator', 'Motorsport Multi-Stage ABS/ESC Hydraulic Valve Block', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'absBlock' }, { axis: [-0.25, 0.25, 0.45], distance: 0.4, order: 2 }, 2),
    part('50-45-FL-braided-stainless-line', 'Front Left Braided Stainless Steel PTFE Brake Line', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'brakeLine' }, { axis: [-0.7, 0.1, 0.5], distance: 0.5, order: 4 }, 3),
    part('50-45-FR-braided-stainless-line', 'Front Right Braided Stainless Steel PTFE Brake Line', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'brakeLine' }, { axis: [0.7, 0.1, 0.5], distance: 0.5, order: 4 }, 3),
    part('50-45-RL-braided-stainless-line', 'Rear Left Braided Stainless Steel PTFE Brake Line', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'brakeLine' }, { axis: [-0.7, 0.1, -0.5], distance: 0.5, order: 4 }, 3),
    part('50-45-RR-braided-stainless-line', 'Rear Right Braided Stainless Steel PTFE Brake Line', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'brakeLine' }, { axis: [0.7, 0.1, -0.5], distance: 0.5, order: 4 }, 3),
    part('50-50-FL-wheel-speed-hall-sensor', 'Front Left Active Hall-Effect Wheel Speed Sensor', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'speedSensor' }, { axis: [-0.8, -0.05, 0.5], distance: 0.5, order: 4 }, 3),
    part('50-50-FR-wheel-speed-hall-sensor', 'Front Right Active Hall-Effect Wheel Speed Sensor', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'speedSensor' }, { axis: [0.8, -0.05, 0.5], distance: 0.5, order: 4 }, 3),
    part('50-50-RL-wheel-speed-hall-sensor', 'Rear Left Active Hall-Effect Wheel Speed Sensor', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'speedSensor' }, { axis: [-0.8, -0.05, -0.5], distance: 0.5, order: 4 }, 3),
    part('50-50-RR-wheel-speed-hall-sensor', 'Rear Right Active Hall-Effect Wheel Speed Sensor', '50', 'asm-50-hydraulics', { source: 'generator', generator: 'speedSensor' }, { axis: [0.8, -0.05, -0.5], distance: 0.5, order: 4 }, 3),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 55: WHEELS, TYRES & CENTRE-LOCKS (16 parts)
// -------------------------------------------------------------
const wheelsSystem: AnatomyNode[] = [
  assembly('asm-55-wheels-tyres', 'Magnesium Wheels & Cup 2 R Tyres', '55', 'sys-55', { axis: [0, 0, 0], distance: 0.6, order: 1 }, [
    part('55-10-FL-wheel-rim-forged', 'Front Left 20-inch Forged Lightweight Magnesium Rim', '55', 'asm-55-wheels-tyres', { source: 'glb', nodeNames: ['WheelFrontLeft'] }, { axis: [-1.1, 0, 0.5], distance: 0.7, order: 1 }, 1, 'stand-in'),
    part('55-10-FR-wheel-rim-forged', 'Front Right 20-inch Forged Lightweight Magnesium Rim', '55', 'asm-55-wheels-tyres', { source: 'glb', nodeNames: ['WheelFrontRight'] }, { axis: [1.1, 0, 0.5], distance: 0.7, order: 1 }, 1, 'stand-in'),
    part('55-10-RL-wheel-rim-forged', 'Rear Left 21-inch Forged Lightweight Magnesium Rim', '55', 'asm-55-wheels-tyres', { source: 'glb', nodeNames: ['WheelRearLeft'] }, { axis: [-1.15, 0, -0.5], distance: 0.7, order: 1 }, 1, 'stand-in'),
    part('55-10-RR-wheel-rim-forged', 'Rear Right 21-inch Forged Lightweight Magnesium Rim', '55', 'asm-55-wheels-tyres', { source: 'glb', nodeNames: ['WheelRearRight'] }, { axis: [1.15, 0, -0.5], distance: 0.7, order: 1 }, 1, 'stand-in'),
    part('55-20-FL-tyre-cup2r', 'Front Left Michelin Pilot Sport Cup 2 R 275/35 ZR 20', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'tyre' }, { axis: [-1.1, 0, 0.5], distance: 0.8, order: 2 }, 1),
    part('55-20-FR-tyre-cup2r', 'Front Right Michelin Pilot Sport Cup 2 R 275/35 ZR 20', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'tyre' }, { axis: [1.1, 0, 0.5], distance: 0.8, order: 2 }, 1),
    part('55-20-RL-tyre-cup2r', 'Rear Left Michelin Pilot Sport Cup 2 R 335/30 ZR 21', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'tyre' }, { axis: [-1.15, 0, -0.5], distance: 0.8, order: 2 }, 1),
    part('55-20-RR-tyre-cup2r', 'Rear Right Michelin Pilot Sport Cup 2 R 335/30 ZR 21', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'tyre' }, { axis: [1.15, 0, -0.5], distance: 0.8, order: 2 }, 1),
    part('55-30-FL-centrelock-nut-anodized', 'Front Left Anodized Motorsport Center-Lock Nut', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'centerLockNut' }, { axis: [-1.2, 0, 0.5], distance: 0.9, order: 3 }, 2),
    part('55-30-FR-centrelock-nut-anodized', 'Front Right Anodized Motorsport Center-Lock Nut', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'centerLockNut' }, { axis: [1.2, 0, 0.5], distance: 0.9, order: 3 }, 2),
    part('55-30-RL-centrelock-nut-anodized', 'Rear Left Anodized Motorsport Center-Lock Nut', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'centerLockNut' }, { axis: [-1.25, 0, -0.5], distance: 0.9, order: 3 }, 2),
    part('55-30-RR-centrelock-nut-anodized', 'Rear Right Anodized Motorsport Center-Lock Nut', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'centerLockNut' }, { axis: [1.25, 0, -0.5], distance: 0.9, order: 3 }, 2),
    part('55-35-FL-hub-drive-pins', 'Front Left Drive Pin Locking Interface', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'drivePins' }, { axis: [-1.0, 0, 0.5], distance: 0.65, order: 3 }, 3),
    part('55-35-FR-hub-drive-pins', 'Front Right Drive Pin Locking Interface', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'drivePins' }, { axis: [1.0, 0, 0.5], distance: 0.65, order: 3 }, 3),
    part('55-35-RL-hub-drive-pins', 'Rear Left Drive Pin Locking Interface', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'drivePins' }, { axis: [-1.05, 0, -0.5], distance: 0.65, order: 3 }, 3),
    part('55-35-RR-hub-drive-pins', 'Rear Right Drive Pin Locking Interface', '55', 'asm-55-wheels-tyres', { source: 'generator', generator: 'drivePins' }, { axis: [1.05, 0, -0.5], distance: 0.65, order: 3 }, 3),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 60: COOLING ARCHITECTURE (12 parts)
// -------------------------------------------------------------
const coolingSystem: AnatomyNode[] = [
  assembly('asm-60-cooling', 'Central Racing Radiator & Oil Coolers', '60', 'sys-60', { axis: [0, 0, 0.8], distance: 0.5, order: 1 }, [
    part('60-10-C-central-racing-radiator', 'Single Central Racing Radiator Core (Angled in Nose)', '60', 'asm-60-cooling', { source: 'generator', generator: 'radiatorCore' }, { axis: [0, 0, 0.8], distance: 0.5, order: 2 }, 1, 'illustrative', '60-10-C-central-racing-radiator'),
    part('60-12-C-carbon-radiator-air-duct', 'Carbon Fiber Nose Extraction Shroud & Hood Duct', '60', 'asm-60-cooling', { source: 'generator', generator: 'radiatorDuct' }, { axis: [0, 0.25, 0.75], distance: 0.55, order: 2 }, 2),
    part('60-15-L-hood-air-guide-fins', 'Left Roof Air Guide Fin (Diverts Hot Air Away from Intake)', '60', 'asm-60-cooling', { source: 'generator', generator: 'hoodFin' }, { axis: [-0.25, 0.4, 0.4], distance: 0.4, order: 3 }, 2),
    part('60-15-R-hood-air-guide-fins', 'Right Roof Air Guide Fin (Diverts Hot Air Away from Intake)', '60', 'asm-60-cooling', { source: 'generator', generator: 'hoodFin' }, { axis: [0.25, 0.4, 0.4], distance: 0.4, order: 3 }, 2),
    part('60-20-L-auxiliary-oil-cooler', 'Front Left Wheel Arch Transmission/Auxiliary Oil Cooler', '60', 'asm-60-cooling', { source: 'generator', generator: 'oilCooler' }, { axis: [-0.6, -0.1, 0.7], distance: 0.45, order: 3 }, 2),
    part('60-20-R-auxiliary-oil-cooler', 'Front Right Wheel Arch Auxiliary Radiator Core', '60', 'asm-60-cooling', { source: 'generator', generator: 'oilCooler' }, { axis: [0.6, -0.1, 0.7], distance: 0.45, order: 3 }, 2),
    part('60-30-L-electric-cooling-fan', 'High-Flow Brushless Electric Radiator Fan Left', '60', 'asm-60-cooling', { source: 'generator', generator: 'coolingFan' }, { axis: [-0.2, -0.05, 0.85], distance: 0.55, order: 3 }, 3),
    part('60-30-R-electric-cooling-fan', 'High-Flow Brushless Electric Radiator Fan Right', '60', 'asm-60-cooling', { source: 'generator', generator: 'coolingFan' }, { axis: [0.2, -0.05, 0.85], distance: 0.55, order: 3 }, 3),
    part('60-40-C-coolant-expansion-tank', 'Pressurized Composite Coolant Expansion Header Tank', '60', 'asm-60-cooling', { source: 'generator', generator: 'expansionTank' }, { axis: [0.35, 0.25, 0.1], distance: 0.35, order: 3 }, 3),
    part('60-50-L-coolant-tunnel-pipe-feed', 'Underfloor Aluminum Coolant Delivery Conduit (Feed)', '60', 'asm-60-cooling', { source: 'generator', generator: 'coolantPipe' }, { axis: [-0.15, -0.2, 0], distance: 0.25, order: 4 }, 3),
    part('60-50-R-coolant-tunnel-pipe-return', 'Underfloor Aluminum Coolant Return Conduit', '60', 'asm-60-cooling', { source: 'generator', generator: 'coolantPipe' }, { axis: [0.15, -0.2, 0], distance: 0.25, order: 4 }, 3),
    part('60-60-C-water-pump-mechanical', 'Engine Block Mechanical High-Flow Water Pump', '60', 'asm-60-cooling', { source: 'generator', generator: 'waterPump' }, { axis: [0, 0.1, -0.1], distance: 0.3, order: 3 }, 3),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 70: FUEL CELL & SUPPLY (9 parts)
// -------------------------------------------------------------
const fuelSystem: AnatomyNode[] = [
  assembly('asm-70-fuel', 'Lightweight Fuel Cell & Direct Injection Feed', '70', 'sys-70', { axis: [0, 0, 0.3], distance: 0.4, order: 1 }, [
    part('70-10-C-fuel-tank-composite', '64-Litre Lightweight Blow-Moulded Fuel Cell', '70', 'asm-70-fuel', { source: 'generator', generator: 'fuelTank' }, { axis: [0, 0.1, 0.3], distance: 0.35, order: 2 }, 2),
    part('70-20-C-internal-fuel-pump-module', 'Internal High-Flow Swirl-Pot Electric Lift Pump', '70', 'asm-70-fuel', { source: 'generator', generator: 'fuelPump' }, { axis: [0, 0.2, 0.3], distance: 0.4, order: 3 }, 3),
    part('70-30-R-fuel-filler-neck-cap', 'Right Front Fender Motorsport Quick-Fill Filler Neck', '70', 'asm-70-fuel', { source: 'generator', generator: 'fillerNeck' }, { axis: [0.75, 0.35, 0.3], distance: 0.5, order: 2 }, 2),
    part('70-40-C-fuel-level-sender-unit', 'Solid-State Acoustic Fuel Tank Level Sender', '70', 'asm-70-fuel', { source: 'generator', generator: 'levelSender' }, { axis: [0.05, 0.2, 0.35], distance: 0.45, order: 4 }, 3),
    part('70-50-C-fuel-tank-vent-evap-valve', 'Rollover Safety Vent & EVAP Pressure Valve', '70', 'asm-70-fuel', { source: 'generator', generator: 'ventValve' }, { axis: [0, 0.3, 0.3], distance: 0.45, order: 3 }, 3),
    part('70-60-C-carbon-evap-canister', 'Activated Carbon Evaporative Purge Canister', '70', 'asm-70-fuel', { source: 'generator', generator: 'evapCanister' }, { axis: [-0.35, 0.15, 0.3], distance: 0.4, order: 3 }, 3),
    part('70-70-L-fuel-feed-line-underfloor', 'Stainless Steel Armored Fuel Feed Line to Engine', '70', 'asm-70-fuel', { source: 'generator', generator: 'fuelLine' }, { axis: [-0.1, -0.15, 0], distance: 0.3, order: 4 }, 3),
    part('70-70-R-fuel-return-line-underfloor', 'Low-Pressure Fuel Return Line', '70', 'asm-70-fuel', { source: 'generator', generator: 'fuelLine' }, { axis: [0.1, -0.15, 0], distance: 0.3, order: 4 }, 3),
    part('70-80-C-inline-micro-fuel-filter', 'High-Pressure 10-Micron Inline Fuel Filter', '70', 'asm-70-fuel', { source: 'generator', generator: 'fuelFilter' }, { axis: [0, -0.1, -0.1], distance: 0.3, order: 4 }, 3),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 75: ELECTRICAL & ELECTRONICS (18 parts)
// -------------------------------------------------------------
const electricalSystem: AnatomyNode[] = [
  assembly('asm-75-electronics', 'Control Units, Harnesses & Displays', '75', 'sys-75', { axis: [0, 0.3, 0], distance: 0.4, order: 1 }, [
    part('75-10-C-lithium-starter-battery-12v', '12V 40Ah Lightweight LiFePO4 Racing Starter Battery', '75', 'asm-75-electronics', { source: 'generator', generator: 'battery' }, { axis: [0.35, 0.25, 0.4], distance: 0.45, order: 2 }, 2),
    part('75-20-C-bosch-motorsport-ecu', 'Bosch Motorsport Engine Control Unit (ECU)', '75', 'asm-75-electronics', { source: 'generator', generator: 'ecu' }, { axis: [-0.4, 0.25, -0.2], distance: 0.4, order: 2 }, 2),
    part('75-22-C-transmission-control-unit', 'PDK Dedicated High-Speed Transmission Control Unit', '75', 'asm-75-electronics', { source: 'generator', generator: 'tcu' }, { axis: [0.4, 0.25, -0.2], distance: 0.4, order: 2 }, 2),
    part('75-24-C-body-control-module', 'Central Gateway & Body Control Module (BCM)', '75', 'asm-75-electronics', { source: 'generator', generator: 'bcm' }, { axis: [-0.3, 0.3, 0.1], distance: 0.35, order: 3 }, 3),
    part('75-26-C-chassis-dynamics-controller', 'Vehicle Dynamics Controller (PASM/PTV/DRS Manager)', '75', 'asm-75-electronics', { source: 'generator', generator: 'dynamicsEcu' }, { axis: [0, 0.2, 0], distance: 0.3, order: 3 }, 3),
    part('75-30-C-power-distribution-fusebox', 'Front Main Power Distribution Box & Fuses', '75', 'asm-75-electronics', { source: 'generator', generator: 'fuseBox' }, { axis: [0.3, 0.35, 0.35], distance: 0.4, order: 3 }, 3),
    part('75-40-C-main-tunnel-wiring-harness', 'Lightweight Raychem Dr-25 Cockpit Backbone Wiring Loom', '75', 'asm-75-electronics', { source: 'generator', generator: 'wiringHarness' }, { axis: [0, 0.05, 0], distance: 0.2, order: 3 }, 2),
    part('75-42-C-engine-sub-harness-loom', 'High-Temperature Motorsport Engine Bay Wiring Loom', '75', 'asm-75-electronics', { source: 'generator', generator: 'engineHarness' }, { axis: [0, 0.15, -0.3], distance: 0.3, order: 3 }, 3),
    part('75-50-FL-matrix-led-headlight-unit', 'Front Left Matrix LED Headlight Module', '75', 'asm-75-electronics', { source: 'glb', nodeNames: ['LightFrontLeft'] }, { axis: [-0.7, 0.3, 0.8], distance: 0.5, order: 2 }, 1, 'stand-in'),
    part('75-50-FR-matrix-led-headlight-unit', 'Front Right Matrix LED Headlight Module', '75', 'asm-75-electronics', { source: 'glb', nodeNames: ['LightFrontRight'] }, { axis: [0.7, 0.3, 0.8], distance: 0.5, order: 2 }, 1, 'stand-in'),
    part('75-55-C-oled-taillight-lightbar', 'Rear Seamless LED/OLED Lightbar Taillight Unit', '75', 'asm-75-electronics', { source: 'glb', nodeNames: ['LightRear'] }, { axis: [0, 0.4, -1.0], distance: 0.6, order: 1 }, 1, 'stand-in'),
    part('75-60-C-instrument-cluster-displays', 'Dual 7-inch TFT Track Screen Instrument Cluster', '75', 'asm-75-electronics', { source: 'generator', generator: 'clusterDisplay' }, { axis: [-0.35, 0.45, 0.1], distance: 0.4, order: 2 }, 2),
    part('75-62-C-pcm-central-touchscreen-10in', 'Porsche Communication Management 10.9-inch Display', '75', 'asm-75-electronics', { source: 'generator', generator: 'pcmDisplay' }, { axis: [0, 0.45, 0.15], distance: 0.4, order: 2 }, 2),
    part('75-70-C-steering-wheel-switches', 'Four Rotary Dials (PASM, PTV, ESC/TC, Drive Mode)', '75', 'asm-75-electronics', { source: 'generator', generator: 'steeringSwitches' }, { axis: [-0.35, 0.4, 0.05], distance: 0.45, order: 3 }, 2),
    part('75-80-FL-lambda-oxygen-sensor-wideband', 'Wideband Oxygen Sensor Bank 1 (Pre-Cat)', '75', 'asm-75-electronics', { source: 'generator', generator: 'lambdaSensor' }, { axis: [-0.4, -0.15, -0.3], distance: 0.35, order: 4 }, 3),
    part('75-80-FR-lambda-oxygen-sensor-wideband', 'Wideband Oxygen Sensor Bank 2 (Pre-Cat)', '75', 'asm-75-electronics', { source: 'generator', generator: 'lambdaSensor' }, { axis: [0.4, -0.15, -0.3], distance: 0.35, order: 4 }, 3),
    part('75-85-C-crankshaft-position-sensor', 'High-Resolution Variable Reluctance Crank Sensor', '75', 'asm-75-electronics', { source: 'generator', generator: 'crankSensor' }, { axis: [0.1, -0.05, 0.25], distance: 0.3, order: 4 }, 3),
    part('75-90-C-inertial-measurement-unit-6axis', '6-Axis IMU Yaw/Pitch/Roll Acceleration Sensor', '75', 'asm-75-electronics', { source: 'generator', generator: 'imuSensor' }, { axis: [0, 0.1, 0], distance: 0.25, order: 4 }, 3),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 80: INTERIOR (11 parts)
// -------------------------------------------------------------
const interiorSystem: AnatomyNode[] = [
  assembly('asm-80-cockpit', 'Cockpit & Lightweight Interior', '80', 'sys-80', { axis: [0, 0.4, 0], distance: 0.4, order: 1 }, [
    part('80-10-L-carbon-bucket-seat', 'Driver Carbon-Fibre Full Bucket Racing Seat', '80', 'asm-80-cockpit', { source: 'glb', nodeNames: ['SeatLeft'] }, { axis: [-0.35, 0.5, -0.1], distance: 0.5, order: 2 }, 1, 'stand-in'),
    part('80-10-R-carbon-bucket-seat', 'Passenger Carbon-Fibre Full Bucket Racing Seat', '80', 'asm-80-cockpit', { source: 'glb', nodeNames: ['SeatRight'] }, { axis: [0.35, 0.5, -0.1], distance: 0.5, order: 2 }, 1, 'stand-in'),
    part('80-15-L-racing-harness-6point', 'Driver FIA-Approved 6-Point Racing Harness (Red)', '80', 'asm-80-cockpit', { source: 'generator', generator: 'racingHarness' }, { axis: [-0.35, 0.55, -0.15], distance: 0.55, order: 3 }, 2),
    part('80-15-R-racing-harness-6point', 'Passenger FIA-Approved 6-Point Racing Harness', '80', 'asm-80-cockpit', { source: 'generator', generator: 'racingHarness' }, { axis: [0.35, 0.55, -0.15], distance: 0.55, order: 3 }, 2),
    part('80-20-C-gt-sports-steering-wheel', 'Race-Tex GT Sports Steering Wheel with Yellow 12 o Clock Mark', '80', 'asm-80-cockpit', { source: 'glb', nodeNames: ['SteeringWheel'] }, { axis: [-0.35, 0.45, 0.1], distance: 0.45, order: 2 }, 1, 'stand-in'),
    part('80-25-C-magnesium-shift-paddles', 'Magnetic Contact Magnesium PDK Paddle Shifters', '80', 'asm-80-cockpit', { source: 'generator', generator: 'shiftPaddles' }, { axis: [-0.35, 0.45, 0.08], distance: 0.45, order: 3 }, 2),
    part('80-30-C-pedal-box-assembly', 'Floor-Mounted Aluminum Throttle & Brake Pedal Box', '80', 'asm-80-cockpit', { source: 'generator', generator: 'pedalBox' }, { axis: [-0.35, -0.05, 0.35], distance: 0.35, order: 2 }, 2),
    part('80-40-C-lightweight-dashboard-carrier', 'Race-Tex Trimmed Lightweight Dashboard Top Carrier', '80', 'asm-80-cockpit', { source: 'glb', nodeNames: ['Dashboard'] }, { axis: [0, 0.4, 0.2], distance: 0.4, order: 2 }, 1, 'stand-in'),
    part('80-50-C-center-console-tunnel-trim', 'Carbon Fiber Minimalist Center Console Tunnel', '80', 'asm-80-cockpit', { source: 'glb', nodeNames: ['CenterConsole'] }, { axis: [0, 0.15, 0], distance: 0.3, order: 2 }, 1, 'stand-in'),
    part('80-60-L-carbon-door-sill-guard', 'Driver Carbon Door Sill Guard with Illuminated GT3 RS Logo', '80', 'asm-80-cockpit', { source: 'generator', generator: 'doorSill' }, { axis: [-0.65, 0.05, 0], distance: 0.35, order: 3 }, 2),
    part('80-60-R-carbon-door-sill-guard', 'Passenger Carbon Door Sill Guard with GT3 RS Logo', '80', 'asm-80-cockpit', { source: 'generator', generator: 'doorSill' }, { axis: [0.65, 0.05, 0], distance: 0.35, order: 3 }, 2),
  ]),
];

// -------------------------------------------------------------
// SYSTEM 85: HVAC (5 parts)
// -------------------------------------------------------------
const hvacSystem: AnatomyNode[] = [
  assembly('asm-85-hvac', 'Lightweight 2-Zone Climate Control', '85', 'sys-85', { axis: [0, 0.2, 0.3], distance: 0.4, order: 1 }, [
    part('85-10-C-lightweight-ac-condenser', 'Ultra-Thin Front Crossflow A/C Condenser Core', '85', 'asm-85-hvac', { source: 'generator', generator: 'acCondenser' }, { axis: [0, 0, 0.85], distance: 0.45, order: 2 }, 2),
    part('85-20-C-cabin-hvac-blower-fan', 'Compact Variable-Speed Centrifugal Blower Unit', '85', 'asm-85-hvac', { source: 'generator', generator: 'blowerFan' }, { axis: [0.15, 0.25, 0.25], distance: 0.35, order: 3 }, 3),
    part('85-30-C-evaporator-core-microchannel', 'Micro-Channel Aluminum HVAC Evaporator Core', '85', 'asm-85-hvac', { source: 'generator', generator: 'evaporator' }, { axis: [0, 0.25, 0.25], distance: 0.35, order: 3 }, 3),
    part('85-40-C-cabin-air-pollen-filter-housing', 'Bio-Functional Anti-Allergen Cabin Filter Housing', '85', 'asm-85-hvac', { source: 'generator', generator: 'pollenFilter' }, { axis: [0.2, 0.3, 0.3], distance: 0.4, order: 3 }, 3),
    part('85-50-C-cockpit-air-duct-distribution', 'Lightweight Molded Dashboard Air Distribution Ducts', '85', 'asm-85-hvac', { source: 'generator', generator: 'airDucts' }, { axis: [0, 0.35, 0.2], distance: 0.35, order: 3 }, 3),
  ]),
];

// Assemble full tree
const anatomyTree: AnatomyNode = {
  id: 'porsche-911-gt3-rs-992',
  name: 'Porsche 911 GT3 RS (992)',
  systemCode: '00',
  parentId: null,
  kind: 'car',
  geometry: { source: 'none', reason: 'Root vehicle container' },
  explode: { axis: [0, 0, 0], distance: 0, order: 0 },
  visibleFrom: 0,
  fidelity: 'sourced-shape',
  children: [
    system('sys-15', 'Body Panels & Aero', '15', { axis: [0, 0.5, 0], distance: 0.6, order: 1 }, bodyPanels),
    system('sys-10', 'Structure & Spaceframe', '10', { axis: [0, 0, 0], distance: 0.3, order: 1 }, structureSystem),
    system('sys-20', '4.0L Flat-6 Boxer Powertrain', '20', { axis: [0, 0, -0.6], distance: 0.6, order: 1 }, buildEngineParts()),
    system('sys-35', 'Titanium Exhaust System', '35', { axis: [0, -0.3, -0.8], distance: 0.7, order: 1 }, exhaustSystem),
    system('sys-30', 'PDK 7-Speed Transmission', '30', { axis: [0, 0, 0.4], distance: 0.6, order: 1 }, transmissionSystem),
    system('sys-40', 'Suspension & Rear-Axle Steer', '40', { axis: [0, 0, 0], distance: 0.6, order: 1 }, suspensionSystem),
    system('sys-45', 'Steering System', '45', { axis: [0, 0, 0.5], distance: 0.5, order: 1 }, steeringSystem),
    system('sys-50', 'Braking Hydraulics & PCCB', '50', { axis: [0, 0, 0], distance: 0.6, order: 1 }, brakesSystem),
    system('sys-55', 'Wheels & Tyres', '55', { axis: [0, 0, 0], distance: 0.8, order: 1 }, wheelsSystem),
    system('sys-60', 'Cooling System', '60', { axis: [0, 0, 0.8], distance: 0.7, order: 1 }, coolingSystem),
    system('sys-70', 'Fuel System', '70', { axis: [0, 0, 0.3], distance: 0.5, order: 1 }, fuelSystem),
    system('sys-75', 'Electrical & Electronics', '75', { axis: [0, 0.3, 0], distance: 0.5, order: 1 }, electricalSystem),
    system('sys-80', 'Interior & Cockpit', '80', { axis: [0, 0.4, 0], distance: 0.5, order: 1 }, interiorSystem),
    system('sys-85', 'HVAC & Climate', '85', { axis: [0, 0.2, 0.3], distance: 0.5, order: 1 }, hvacSystem),
  ],
};

// Validate against schema
console.log('Validating anatomy tree against AnatomyTreeSchema...');
const parsed = AnatomyTreeSchema.safeParse(anatomyTree);
if (!parsed.success) {
  console.error('Validation FAILED:', parsed.error);
  process.exit(1);
}

const totalParts = countSelectableParts(anatomyTree);
console.log(`Validation SUCCESS! Total selectable parts: ${totalParts}`);

// Write JSON
fs.writeFileSync(OUT_PATH, JSON.stringify(anatomyTree, null, 2), 'utf-8');
console.log(`Saved anatomy tree to ${OUT_PATH}`);
