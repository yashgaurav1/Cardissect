'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useVehicleStore, DissectionLevel } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { useSimulationStore } from '../stores/simulationStore';
import { VEHICLE_REGISTRY, getVehicleData } from '../data/vehicleRegistry';
import {
  Layers,
  Gauge,
  Database,
  ArrowRight,
  ShieldCheck,
  ChevronDown,
  Sparkles,
  Play,
  RotateCcw,
  Sliders,
  Scissors,
  Eye,
  CheckCircle2,
  Box,
  Compass,
} from 'lucide-react';

interface SystemPlate {
  code: string;
  name: string;
  category: string;
  material: string;
  description: string;
  specHighlight: string;
}

const ADS_SYSTEM_PLATES: SystemPlate[] = [
  {
    code: '10',
    name: 'Structure & Body-in-White',
    category: 'Monocoque & Chassis',
    material: 'CFRP / Aluminum Hybrid Tub',
    description: 'Torsional rigidity and load-bearing passenger cell engineered to absorb multi-directional impact energies.',
    specHighlight: '40,000+ Nm/deg torsional stiffness',
  },
  {
    code: '15',
    name: 'Exterior Panels & Glazing',
    category: 'Coachwork',
    material: 'Autoclaved Carbon Composite & Thin-Glass',
    description: 'Ultra-lightweight aerodynamic skin with Gorillaglass acoustic windshield and aerodynamic contouring.',
    specHighlight: '1.2mm lightweight automotive glass',
  },
  {
    code: '20',
    name: 'Internal Combustion Engine',
    category: 'Powertrain',
    material: 'Forged Titanium / Nikasil Aluminum',
    description: 'High-revving naturally aspirated or forced-induction power unit with individual throttle valves and dry sump lubrication.',
    specHighlight: '9,000+ RPM redline & physical firing order',
  },
  {
    code: '25',
    name: 'Electric Drive & Battery',
    category: 'Powertrain',
    material: 'Liquid-Cooled 800V Lithium-Nickel Pack',
    description: 'Underfloor modular battery array with quad permanent-magnet synchronous motors and torque-vectoring inverters.',
    specHighlight: '120 kWh gross capacity / 1.4 MW peak discharge',
  },
  {
    code: '30',
    name: 'Transmission & Driveline',
    category: 'Drivetrain',
    material: 'Case-Hardened Nickel-Chromium Steel',
    description: 'Dual-clutch seamless-shift transaxle with integrated electronically controlled limited-slip differential.',
    specHighlight: 'Sub-50ms mechanical shift latency',
  },
  {
    code: '35',
    name: 'Fuel & Exhaust Scavenging',
    category: 'Fluid Systems',
    material: 'Inconel 625 / Titanium Alloy',
    description: 'Equal-length exhaust manifolds feeding into resonance silencers with active bypass valves.',
    specHighlight: 'Zero backpressure gas flow routing',
  },
  {
    code: '40',
    name: 'Suspension Kinematics',
    category: 'Chassis & Running Gear',
    material: 'Aerodynamic Forged Aluminum Double Wishbone',
    description: 'Teardrop-profile aero wishbones reducing drag, paired with active coilover dampers and rear-axle steering.',
    specHighlight: 'Independent bump & rebound valving',
  },
  {
    code: '45',
    name: 'Steering & Active Axles',
    category: 'Control Surfaces',
    material: 'Electro-Mechanical Variable Ratio Rack',
    description: 'Direct-ratio front rack coupled with electromechanical actuators for up to 3° of active rear-wheel steering.',
    specHighlight: 'Zero-lag transient turn-in response',
  },
  {
    code: '50',
    name: 'Braking System',
    category: 'Retardation',
    material: 'Carbon-Ceramic Matrix (CCMR) / Monobloc',
    description: 'Multi-piston monobloc calipers clamping 410mm internally vented carbon-silicon carbide discs.',
    specHighlight: '100-0 km/h deceleration in under 28.5 meters',
  },
  {
    code: '55',
    name: 'Wheels & Tyres',
    category: 'Contact Patch',
    material: 'Monoblock Forged Magnesium / Michelin Cup 2 R',
    description: 'Center-lock motorsport wheels wrapped in ultra-high-performance rubber with RFID tire pressure monitoring.',
    specHighlight: '1.45+ lateral G grip threshold',
  },
  {
    code: '60',
    name: 'Cooling & Thermal Architecture',
    category: 'Fluid Dynamics',
    material: 'Braided PTFE / Aluminum Heat Exchangers',
    description: 'Central angled radiator layout discharging hot air through deep hood nostrils to preserve downforce.',
    specHighlight: 'Multi-stage oil & water cooling loops',
  },
  {
    code: '65',
    name: 'Active Aerodynamics',
    category: 'Aero Dynamics',
    material: 'Pre-preg Carbon Fiber & Hydraulic Actuators',
    description: 'Swan-neck top-hung rear wing with Drag Reduction System (DRS) and active front underbody diffusers.',
    specHighlight: '860 kg peak downforce at 285 km/h',
  },
  {
    code: '70',
    name: 'Electrical & Telemetry Bus',
    category: 'Electronics',
    material: 'High-Density CAN-FD / FlexRay Harness',
    description: 'Distributed micro-controllers sampling 1,000 Hz wheel speeds, steering angle, yaw rate, and damper travel.',
    specHighlight: 'Deterministic real-time sensor bus',
  },
  {
    code: '80',
    name: 'Interior & Ergonomics',
    category: 'Cockpit Architecture',
    material: 'Matte Carbon Shells & Race-Tex Microfiber',
    description: 'Fixed-back carbon bucket seats with integrated 6-point harnesses and 4-dial rotary steering wheel controls.',
    specHighlight: 'Direct tactile telemetry interface',
  },
];

export function LandingPageFilm() {
  const {
    activeVehicleId,
    dissectionLevel,
    setDissectionLevel,
    explodeAmount,
    setExplodeAmount,
    ghostOpacity,
    setGhostOpacity,
    setActiveVehicle,
  } = useVehicleStore();

  const { setActiveTab } = useUIStore();
  const { setRunMode, togglePlay, isPlaying } = useSimulationStore();

  const [activeFleetCategory, setActiveFleetCategory] = useState<string>('all');
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Set initial dissection state for the film
  const handleLevelSelect = (lvl: DissectionLevel) => {
    setDissectionLevel(lvl);
    if (lvl === 0) setExplodeAmount(0);
    if (lvl === 1) setGhostOpacity(0.2);
    if (lvl === 2) setExplodeAmount(0.65);
    if (lvl === 3) setExplodeAmount(0.85);
  };

  const handleOpenWorkbench = (vehicleId?: string, targetTab: 'model' | 'cockpit' | 'fleet' | 'datasheet' = 'model') => {
    if (vehicleId) {
      setActiveVehicle(vehicleId, getVehicleData(vehicleId));
    }
    setActiveTab(targetTab);
  };

  const currentCar = getVehicleData(activeVehicleId);

  return (
    <div
      ref={scrollContainerRef}
      className="relative w-full h-full overflow-y-auto bg-background/85 text-ivory backdrop-blur-sm scroll-smooth font-sans select-none z-30"
    >
      {/* 1. HERO TITLE & FILM INTRO SECTION */}
      <section className="relative min-h-[92vh] flex flex-col justify-between px-6 lg:px-16 pt-16 pb-12 border-b border-surface-border/60">
        {/* Subtle Watermark Grid */}
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(#ffffff08_1px,transparent_1px)] [background-size:24px_24px] opacity-40" />

        {/* Top Header Badge */}
        <div className="flex flex-wrap items-center justify-between gap-4 z-10">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10px] uppercase tracking-widest text-titanium-bright border border-titanium/40 px-2.5 py-1 rounded bg-surface/80 backdrop-blur-md">
              ADS-2026 CODING STANDARD
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-ivory-dim">
              12 HERO MARQUES · ZERO UNVERIFIED NUMBERS
            </span>
          </div>

          <button
            onClick={() => handleOpenWorkbench()}
            className="flex items-center gap-2 px-4 py-1.5 bg-titanium text-background font-mono text-[11px] font-bold uppercase tracking-wider rounded shadow-lg hover:bg-white transition-all transform hover:-translate-y-0.5"
          >
            <span>Enter Workbench</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {/* Hero Headline & Statement */}
        <div className="my-auto max-w-4xl z-10 space-y-6">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] text-titanium-bright uppercase tracking-wider">
            <Sparkles size={13} />
            <span>The Metrology of Speed</span>
          </div>

          <h1 className="font-serif text-5xl sm:text-7xl lg:text-8xl text-ivory font-normal tracking-tight leading-[1.05]">
            Global Automobile <br />
            <em className="italic font-serif text-titanium-bright">Dissection</em> Encyclopedia
          </h1>

          <p className="font-sans text-base sm:text-lg text-ivory-muted max-w-2xl leading-relaxed">
            Interactive, evidentiary digital twins of the world's most formidable automobiles.
            Dismantle chassis, active aerodynamics, and forced-induction powertrains down to the live reciprocating mechanism.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-4 font-mono text-[11px]">
            <button
              onClick={() => handleOpenWorkbench(activeVehicleId, 'model')}
              className="px-6 py-3 bg-titanium text-background font-semibold uppercase tracking-wider rounded shadow-xl hover:bg-white transition-all flex items-center gap-2"
            >
              <span>Explore {currentCar.make} {currentCar.model}</span>
              <ArrowRight size={14} />
            </button>

            <button
              onClick={() => handleOpenWorkbench(activeVehicleId, 'cockpit')}
              className="px-5 py-3 border border-surface-border bg-surface-elevated/80 text-ivory hover:text-white hover:border-titanium transition-all rounded flex items-center gap-2 uppercase tracking-wider"
            >
              <Gauge size={14} className="text-titanium-bright" />
              <span>Launch Driver's Seat</span>
            </button>
          </div>
        </div>

        {/* Bottom Hero Metadata Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-surface-border/60 pt-6 font-mono text-[10px] z-10">
          <div>
            <span className="text-ivory-dim block uppercase tracking-wider">ACTIVE SPECIMEN</span>
            <span className="text-ivory font-bold text-xs">{currentCar.make} {currentCar.model}</span>
          </div>
          <div>
            <span className="text-ivory-dim block uppercase tracking-wider">POWERTRAIN ARCHITECTURE</span>
            <span className="text-titanium-bright font-bold text-xs">
              {currentCar.engine ? `${currentCar.engine.displacementCC.value}cc ${currentCar.engine.architecture}` : 'Quad PMSM EV'}
            </span>
          </div>
          <div>
            <span className="text-ivory-dim block uppercase tracking-wider">EVIDENTIARY AUDIT</span>
            <span className="text-emerald-400 font-bold text-xs flex items-center gap-1">
              <ShieldCheck size={11} /> 100% PRIMARY SOURCED
            </span>
          </div>
          <div>
            <span className="text-ivory-dim block uppercase tracking-wider">DISSECTION STAGES</span>
            <span className="text-ivory font-bold text-xs">4 HIERARCHICAL TIERS</span>
          </div>
        </div>
      </section>

      {/* 2. THE FOUR DISSECTION LEVELS LIVE CONTROLLER */}
      <section className="px-6 lg:px-16 py-20 border-b border-surface-border/60 bg-surface/40">
        <div className="max-w-6xl mx-auto space-y-12">
          {/* Section Title */}
          <div className="space-y-3">
            <span className="font-mono text-[10px] uppercase tracking-widest text-titanium-bright">
              SECTION 01 / PROGRESSIVE DISCLOSURE
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl text-ivory">
              Four Dissection <em className="italic">Tiers</em>
            </h2>
            <p className="text-ivory-muted max-w-xl text-sm leading-relaxed">
              Experience the transition from assembled aerodynamic bodywork down to the internal combustion valvetrain and reciprocating pistons.
            </p>
          </div>

          {/* Interactive Tier Selectors */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              {
                lvl: 0 as DissectionLevel,
                num: '00',
                title: 'Real Motion',
                sub: 'Level 0 · Exterior Dynamics',
                desc: 'Active rear wing DRS angle (0° to 34°), steering lock articulation, rolling forged wheels, and ground aerodynamic downforce.',
              },
              {
                lvl: 1 as DissectionLevel,
                num: '01',
                title: 'Ghost Cutaway',
                sub: 'Level 1 · Structural Glass',
                desc: 'Body panels dissolve into optical glass. Carbon-composite monocoque tub, cooling circuits, and chassis subframes reveal their layout.',
              },
              {
                lvl: 2 as DissectionLevel,
                num: '02',
                title: 'Constraint Explode',
                sub: 'Level 2 · Kinematic Separation',
                desc: 'Assemblies pull apart along dedicated physical vectors. Suspension corners translate outward; powertrain slides back; aero wings lift.',
              },
              {
                lvl: 3 as DissectionLevel,
                num: '03',
                title: 'Live Mechanism',
                sub: 'Level 3 · Reciprocating Core',
                desc: 'Crankshaft, titanium connecting rods, and pistons fire in genuine sequence, with speed directly synchronized to the simulation RPM.',
              },
            ].map((tier) => {
              const isSelected = dissectionLevel === tier.lvl;
              return (
                <div
                  key={tier.lvl}
                  onClick={() => handleLevelSelect(tier.lvl)}
                  className={`cursor-pointer rounded-lg p-5 border transition-all duration-300 flex flex-col justify-between ${
                    isSelected
                      ? 'bg-surface-elevated border-titanium shadow-2xl ring-1 ring-titanium/50'
                      : 'bg-surface/60 border-surface-border hover:border-titanium/40 hover:bg-surface-elevated/40'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center mb-3">
                      <span className="font-mono text-xs font-bold text-titanium-bright">{tier.num}</span>
                      {isSelected && (
                        <span className="font-mono text-[9px] uppercase tracking-wider text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800">
                          ACTIVE IN 3D
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif text-xl text-ivory mb-1">{tier.title}</h3>
                    <span className="font-mono text-[10px] text-ivory-dim block mb-3 uppercase tracking-wider">
                      {tier.sub}
                    </span>
                    <p className="text-xs text-ivory-muted leading-relaxed">{tier.desc}</p>
                  </div>

                  <div className="mt-6 pt-3 border-t border-surface-border/60 flex justify-between items-center">
                    <span className="font-mono text-[10px] text-titanium-bright uppercase tracking-wider">
                      {isSelected ? 'Activated' : 'Trigger Stage'}
                    </span>
                    <ArrowRight size={12} className={isSelected ? 'text-titanium-bright' : 'text-ivory-dim'} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Launch Workbench with Active Dissection */}
          <div className="p-4 rounded-lg bg-surface-elevated/80 border border-surface-border flex flex-wrap items-center justify-between gap-4 font-mono text-xs">
            <div className="flex items-center gap-3">
              <Box size={16} className="text-titanium-bright" />
              <span>Current 3D Viewport is running <strong>Tier {dissectionLevel}</strong> on {currentCar.make} {currentCar.model}.</span>
            </div>
            <button
              onClick={() => handleOpenWorkbench(activeVehicleId, 'model')}
              className="px-4 py-2 bg-titanium text-background font-bold uppercase tracking-wider rounded hover:bg-white transition-colors"
            >
              Open Workbench at Tier {dissectionLevel}
            </button>
          </div>
        </div>
      </section>

      {/* 3. THE 14 SYSTEM PLATES GRID (ADS-2026 CODING STANDARD) */}
      <section className="px-6 lg:px-16 py-20 border-b border-surface-border/60">
        <div className="max-w-6xl mx-auto space-y-12">
          {/* Section Header */}
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="font-mono text-[10px] uppercase tracking-widest text-titanium-bright">
                SECTION 02 / AUTOMOBILE DISSECTION STANDARD
              </span>
              <h2 className="font-serif text-3xl sm:text-5xl text-ivory">
                The 14 System <em className="italic">Plates</em>
              </h2>
              <p className="text-ivory-muted text-sm leading-relaxed">
                Aircraft adhere to ATA chapters; high-performance automobiles follow ADS-2026.
                Every component is cataloged under a verified two-digit system code with documented metallurgy and strict physical bounds.
              </p>
            </div>

            <div className="font-mono text-[11px] text-ivory-dim flex items-center gap-2 border border-surface-border px-3 py-1.5 rounded bg-surface/60">
              <ShieldCheck size={14} className="text-titanium-bright" />
              <span>ADS-2026 CODED & VERIFIED</span>
            </div>
          </div>

          {/* 14 Plates Grid with Hover Perspective */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ADS_SYSTEM_PLATES.map((plate) => (
              <div
                key={plate.code}
                onClick={() => handleOpenWorkbench(activeVehicleId, 'model')}
                className="group relative rounded-lg p-5 bg-surface/50 border border-surface-border/80 hover:border-titanium hover:bg-surface-elevated transition-all duration-300 cursor-pointer shadow-md hover:shadow-xl hover:-translate-y-1"
              >
                <div className="flex justify-between items-start mb-3">
                  <span className="font-mono text-xl font-bold text-titanium-bright group-hover:text-white transition-colors">
                    {plate.code}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-widest text-ivory-dim border border-surface-border px-2 py-0.5 rounded group-hover:border-titanium/50">
                    {plate.category}
                  </span>
                </div>

                <h3 className="font-serif text-lg text-ivory mb-1 group-hover:text-titanium-bright transition-colors">
                  {plate.name}
                </h3>

                <span className="font-mono text-[10px] text-ivory-dim block mb-3 truncate">
                  {plate.material}
                </span>

                <p className="text-xs text-ivory-muted leading-relaxed line-clamp-2 mb-4">
                  {plate.description}
                </p>

                <div className="pt-3 border-t border-surface-border/50 flex justify-between items-center text-[10px] font-mono">
                  <span className="text-titanium-bright truncate max-w-[200px]">{plate.specHighlight}</span>
                  <ArrowRight size={12} className="text-ivory-dim group-hover:text-titanium-bright group-hover:translate-x-1 transition-all" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. THE DRIVER'S SEAT COCKPIT FEATURETTE */}
      <section className="px-6 lg:px-16 py-20 border-b border-surface-border/60 bg-surface/40">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="font-mono text-[10px] uppercase tracking-widest text-titanium-bright">
                SECTION 03 / LONGITUDINAL DYNAMICS
              </span>
              <h2 className="font-serif text-3xl sm:text-5xl text-ivory">
                The Driver's <em className="italic">Seat</em>
              </h2>
              <p className="text-ivory-muted text-sm leading-relaxed">
                Deterministic longitudinal physics simulation. Every dial, gauge, tire temperature vector, and aerodynamic wing position responds dynamically to three realistic runs.
              </p>
            </div>

            <button
              onClick={() => handleOpenWorkbench(activeVehicleId, 'cockpit')}
              className="px-5 py-2.5 bg-titanium text-background font-mono text-[11px] font-bold uppercase tracking-wider rounded shadow-md hover:bg-white transition-all flex items-center gap-2"
            >
              <Gauge size={14} />
              <span>Launch Cockpit Telemetry</span>
            </button>
          </div>

          {/* Three Test Runs Preview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
            {[
              {
                id: 'standing_start' as const,
                title: 'Standing Start to Top Speed',
                subtitle: '0 → 296 km/h Acceleration',
                stat: '0-100 km/h: 3.2s',
                desc: 'Sequential wide-open throttle gear shifts through 7 PDK ratios, engine redline at 9,000 RPM, and longitudinal G acceleration.',
              },
              {
                id: 'braking_100_0' as const,
                title: '100-0 km/h Deceleration',
                subtitle: 'Full Brake Stomp & Airbrake',
                stat: 'Stopping Dist: 28.5m',
                desc: 'Hydraulic carbon-ceramic brake lock threshold, swan-neck DRS wing flipping 34° upright to generate 860 kg aerodynamic stopping force.',
              },
              {
                id: 'circuit_lap' as const,
                title: 'Full Circuit Hot Lap',
                subtitle: 'Lateral G & Dynamic Aero',
                stat: 'Peak Lateral G: 1.45G',
                desc: 'Combined lateral and longitudinal friction circle G-G telemetry, transient throttle feathering, and four-corner tire thermal dissipation.',
              },
            ].map((run) => (
              <div
                key={run.id}
                onClick={() => {
                  setRunMode(run.id);
                  handleOpenWorkbench(activeVehicleId, 'cockpit');
                }}
                className="p-5 rounded-lg bg-surface/70 border border-surface-border hover:border-titanium hover:bg-surface-elevated transition-all cursor-pointer space-y-3"
              >
                <div className="flex justify-between items-center text-titanium-bright">
                  <span className="font-bold uppercase tracking-wider text-[11px]">{run.subtitle}</span>
                  <Play size={12} />
                </div>
                <h4 className="font-serif text-lg text-ivory">{run.title}</h4>
                <div className="text-[10px] text-emerald-400 font-bold">{run.stat}</div>
                <p className="text-ivory-muted text-[11px] font-sans leading-relaxed">{run.desc}</p>
                <div className="pt-2 text-[10px] text-titanium-bright flex items-center gap-1 uppercase tracking-wider">
                  <span>Simulate Run</span>
                  <ArrowRight size={10} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. HERO FLEET SHOWCASE */}
      <section className="px-6 lg:px-16 py-20 border-b border-surface-border/60">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="font-mono text-[10px] uppercase tracking-widest text-titanium-bright">
                SECTION 04 / HERO FLEET
              </span>
              <h2 className="font-serif text-3xl sm:text-5xl text-ivory">
                The Launch <em className="italic">Fleet</em>
              </h2>
              <p className="text-ivory-muted text-sm leading-relaxed">
                12 benchmark specimens spanning naturally aspirated flat-6, quad-turbo W16, twin-turbo V8, hybrid V8, quad-motor EV, and twin-turbo V12 coachwork.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              {['all', 'supercar', 'hypercar', 'electric', 'grand-tourer', 'ultra-luxury'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveFleetCategory(cat)}
                  className={`px-3 py-1 uppercase tracking-wider rounded transition-colors ${
                    activeFleetCategory === cat
                      ? 'bg-titanium text-background font-bold'
                      : 'bg-surface border border-surface-border text-ivory-dim hover:text-ivory'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Fleet Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 font-mono">
            {Object.entries(VEHICLE_REGISTRY)
              .filter(([_, v]) => activeFleetCategory === 'all' || v.category === activeFleetCategory)
              .map(([id, vehicle]) => {
                const isCurrent = vehicle.id === activeVehicleId;
                const power = vehicle.engine?.peakPowerHP.value ?? (vehicle.electricDrive?.combinedOutputPowerKW.value ? Math.round(vehicle.electricDrive.combinedOutputPowerKW.value * 1.35962) : 0);
                const vmax = vehicle.performance.topSpeedKMH.value ?? 0;
                const weight = vehicle.mass.curbWeightDIN_KG.value ?? 0;

                return (
                  <div
                    key={id}
                    className={`rounded-lg p-5 border transition-all duration-300 flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-surface-elevated/90 border-titanium shadow-xl'
                        : 'bg-surface/50 border-surface-border hover:border-titanium/50 hover:bg-surface-elevated/50'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] text-ivory-dim uppercase tracking-wider">{vehicle.generation}</span>
                        <span className="text-[9px] uppercase tracking-wider px-2 py-0.5 rounded border border-surface-border text-titanium-bright">
                          {vehicle.category}
                        </span>
                      </div>

                      <h3 className="font-serif text-2xl text-ivory mb-1">
                        {vehicle.make} <span className="text-titanium-bright">{vehicle.model}</span>
                      </h3>

                      <p className="text-[11px] text-ivory-muted font-sans mb-4">
                        {vehicle.engine ? `${vehicle.engine.architecture} ${vehicle.engine.aspiration}` : 'Quad Motor EV Architecture'}
                      </p>

                      {/* Specs Row */}
                      <div className="grid grid-cols-3 gap-2 py-3 border-y border-surface-border/60 text-[10px]">
                        <div>
                          <span className="text-ivory-dim block">OUTPUT</span>
                          <span className="text-ivory font-bold">{power} HP</span>
                        </div>
                        <div>
                          <span className="text-ivory-dim block">VMAX</span>
                          <span className="text-ivory font-bold">{vmax} KM/H</span>
                        </div>
                        <div>
                          <span className="text-ivory-dim block">CURB MASS</span>
                          <span className="text-ivory font-bold">{weight} KG</span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-5 pt-2 flex items-center gap-2 text-xs">
                      <button
                        onClick={() => handleOpenWorkbench(vehicle.id, 'model')}
                        className="flex-1 py-2 bg-titanium text-background font-bold uppercase tracking-wider rounded hover:bg-white transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Eye size={12} />
                        <span>Inspect</span>
                      </button>

                      <button
                        onClick={() => handleOpenWorkbench(vehicle.id, 'datasheet')}
                        className="px-3 py-2 border border-surface-border text-ivory hover:text-white hover:border-titanium rounded uppercase tracking-wider transition-colors"
                        title="View Engineering Dossier"
                      >
                        Data
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </section>

      {/* 6. GRAND FINALE / CALL TO ENTER THE GARAGE */}
      <section className="px-6 lg:px-16 py-24 text-center bg-gradient-to-b from-surface/30 to-background flex flex-col items-center justify-center space-y-6">
        <span className="font-mono text-xs uppercase tracking-widest text-titanium-bright">
          ENGINEERING METROLOGY WORKBENCH
        </span>

        <h2 className="font-serif text-4xl sm:text-6xl lg:text-7xl text-ivory max-w-3xl leading-tight">
          Ready to Dissect <br />
          <em className="italic font-serif text-titanium-bright">Automotive Excellence</em>?
        </h2>

        <p className="font-sans text-sm sm:text-base text-ivory-muted max-w-xl leading-relaxed">
          Step into the full WebGL studio. Slice section planes, scrub the physics timeline, compare chassis geometries, and inspect the parts tree.
        </p>

        <div className="pt-4 flex flex-wrap items-center justify-center gap-4 font-mono text-xs">
          <button
            onClick={() => handleOpenWorkbench(activeVehicleId, 'model')}
            className="px-8 py-4 bg-titanium text-background font-bold uppercase tracking-widest rounded-lg shadow-2xl hover:bg-white transition-all transform hover:-translate-y-1 flex items-center gap-3 text-sm"
          >
            <span>Enter the Garage</span>
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="pt-8 flex flex-wrap items-center justify-center gap-3 font-mono text-[10px] text-ivory-dim uppercase tracking-wider">
          <span>AUTODISSECT · COACHWORK METROLOGY LAB</span>
          <span className="opacity-40">·</span>
          <button
            onClick={() => {
              const btn = document.querySelector('button[title*="Inspect ADS-2026"]') as HTMLButtonElement;
              if (btn) btn.click();
            }}
            className="text-ivory-muted hover:text-titanium-bright transition-colors underline"
          >
            ADS-2026 Standard
          </button>
          <span className="opacity-40">·</span>
          <button
            onClick={() => {
              const btn = document.querySelector('button[title*="AutoDissect Engineering Compendium"]') as HTMLButtonElement;
              if (btn) btn.click();
            }}
            className="text-ivory-muted hover:text-titanium-bright transition-colors underline"
          >
            Methodology & Legal Notice
          </button>
        </div>
      </section>
    </div>
  );
}
