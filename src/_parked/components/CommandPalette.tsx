'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useUIStore, WorkbenchTab, CameraPreset } from '../stores/uiStore';
import { useVehicleStore, DissectionLevel } from '../stores/vehicleStore';
import { useSimulationStore } from '../stores/simulationStore';
import { getVehicleData } from '../data/vehicleRegistry';
import {
  Search,
  Box,
  Layers,
  Camera,
  Ruler,
  Eye,
  Scissors,
  Volume2,
  Gauge,
  Database,
  FileText,
  Film,
  Zap,
  Wind,
  Flame,
  GitCommit,
  Check,
  X,
  UploadCloud,
  Info,
  Cpu,
  Share2,
  RotateCw,
  Sliders,
  Activity,
  MapPin,
} from 'lucide-react';

interface CommandItem {
  id: string;
  category: 'Vehicles' | 'Dissection Tiers' | 'Camera Views' | 'Metrology Overlays' | 'Tools & Navigation';
  label: string;
  sublabel?: string;
  icon: any;
  action: () => void;
  badge?: string;
  shortcut?: string;
}

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveTab,
    setCameraPreset,
    toggleOrthographic,
    toggleMeasureMode,
    toggleEdgeDisplay,
    toggleOverlay,
    activeOverlays,
    toggleGpuModal,
    turntableActive,
    toggleTurntable,
    workbenchTelemetryTab,
    setWorkbenchTelemetryTab,
  } = useUIStore();

  const {
    activeVehicleId,
    setActiveVehicle,
    setDissectionLevel,
    dissectionLevel,
    sectionPlanes,
    setSectionPlanes,
    isolatedPartId,
    isolatePart,
    closures,
    toggleClosuresHUD,
    toggleDoors,
    toggleBonnet,
    toggleActiveWing,
    resetClosures,
    setRideHeightMode,
  } = useVehicleStore();

  const { audioEnabled, toggleAudio } = useSimulationStore();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut listener: Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  // Focus input when opened
  useEffect(() => {
    if (commandPaletteOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setSelectedIndex(0);
    }
  }, [commandPaletteOpen]);

  // Construct all searchable commands
  const allVehicles = [
    { id: 'porsche-911-gt3-rs-992', name: 'Porsche 911 GT3 RS (992.1)', spec: '4.0L Flat-6 · 525 PS' },
    { id: 'bugatti-chiron-super-sport', name: 'Bugatti Chiron Super Sport', spec: '8.0L Quad-Turbo W16 · 1600 PS' },
    { id: 'rimac-nevera', name: 'Rimac Nevera', spec: 'Quad PMSM EV · 1914 PS' },
    { id: 'koenigsegg-jesko', name: 'Koenigsegg Jesko Attack', spec: '5.0L TT V8 · 1600 PS' },
    { id: 'ferrari-sf90-stradale', name: 'Ferrari SF90 Stradale', spec: '4.0L TT V8 PHEV · 1000 PS' },
    { id: 'rolls-royce-phantom-viii', name: 'Rolls-Royce Phantom VIII', spec: '6.75L TT V12 · 571 PS' },
    { id: 'lamborghini-revuelto', name: 'Lamborghini Revuelto', spec: '6.5L V12 + 3 AF Hybrid · 1015 PS' },
    { id: 'mclaren-750s', name: 'McLaren 750S', spec: '4.0L TT V8 · 750 PS' },
    { id: 'pagani-utopia', name: 'Pagani Utopia', spec: '6.0L TT V12 · 864 PS' },
    { id: 'rolls-royce-spectre', name: 'Rolls-Royce Spectre', spec: 'Dual SSM EV · 585 PS' },
    { id: 'bentley-continental-gt-speed', name: 'Bentley Continental GT Speed', spec: '4.0L TT V8 Hybrid · 782 PS' },
    { id: 'mercedes-maybach-s-680', name: 'Mercedes-Maybach S 680', spec: '6.0L BiTurbo V12 · 612 PS' },
    { id: 'bugatti-tourbillon', name: 'Bugatti Tourbillon', spec: '8.3L V16 Hybrid · 1800 PS' },
    { id: 'ferrari-f80', name: 'Ferrari F80', spec: '3.0L TT 120° V6 Hybrid · 1200 PS' },
    { id: 'mclaren-w1', name: 'McLaren W1', spec: '4.0L Flat-Plane TT V8 Hybrid · 1275 PS' },
    { id: 'porsche-918-spyder', name: 'Porsche 918 Spyder', spec: '4.6L Flat-Plane NA V8 Hybrid · 887 PS' },
    { id: 'mclaren-f1', name: 'McLaren F1', spec: '6.1L BMW Motorsport V12 · 627 PS' },
    { id: 'ferrari-f40', name: 'Ferrari F40', spec: '2.9L Tipo F120A TT V8 · 478 PS' },
    { id: 'porsche-carrera-gt', name: 'Porsche Carrera GT', spec: '5.7L M80/01 NA V10 · 612 PS' },
    { id: 'bugatti-veyron-16-4', name: 'Bugatti Veyron 16.4', spec: '8.0L Quad-Turbo W16 · 1001 PS' },
    { id: 'ferrari-laferrari', name: 'Ferrari LaFerrari', spec: '6.3L V12 + HY-KERS · 963 PS' },
    { id: 'mclaren-p1', name: 'McLaren P1', spec: '3.8L Flat-Plane TT V8 + IPAS · 916 PS' },
    { id: 'aston-martin-valkyrie', name: 'Aston Martin Valkyrie', spec: '6.5L Cosworth V12 + KERS · 1155 PS' },
    { id: 'lexus-lfa', name: 'Lexus LFA', spec: '4.8L Yamaha 72° V10 · 560 PS' },
    { id: 'mercedes-amg-one', name: 'Mercedes-AMG ONE', spec: '1.6L F1 Turbo V6 + 4 MGU · 1063 PS' },
    { id: 'gordon-murray-t50', name: 'Gordon Murray T.50', spec: '3.9L Cosworth V12 (12.1k RPM) · 663 PS' },
    { id: 'ford-gt-2017', name: 'Ford GT', spec: '3.5L TT EcoBoost V6 · 660 PS' },
    { id: 'chevrolet-corvette-zr1-c8', name: 'Chevrolet Corvette ZR1', spec: '5.5L Flat-Plane TT LT7 V8 · 1079 PS' },
    { id: 'mercedes-benz-300-sl', name: 'Mercedes-Benz 300 SL Gullwing', spec: '3.0L M198 Slant-6 Direct-Inj · 215 PS' },
    { id: 'ferrari-288-gto', name: 'Ferrari 288 GTO', spec: '2.85L Tipo F114B TT V8 · 400 PS' },
    { id: 'lamborghini-miura-p400sv', name: 'Lamborghini Miura P400SV', spec: '3.9L Transverse V12 · 380 PS' },
    { id: 'porsche-959', name: 'Porsche 959', spec: '2.85L Sequential TT Flat-6 PSK · 444 PS' },
    { id: 'jaguar-xj220', name: 'Jaguar XJ220', spec: '3.5L Twin-Turbo JRV-6 · 542 PS' },
    { id: 'bugatti-eb110-super-sport', name: 'Bugatti EB110 Super Sport', spec: '3.5L Quad-Turbo 60V V12 + AWD · 603 PS' },
    { id: 'pagani-zonda-cinque', name: 'Pagani Zonda Cinque', spec: '7.3L AMG M120 V12 · 669 PS' },
    { id: 'aston-martin-one-77', name: 'Aston Martin One-77', spec: '7.3L Cosworth V12 · 750 PS' },
    { id: 'ferrari-296-gtb', name: 'Ferrari 296 GTB', spec: '3.0L 120° TT Hot-V V6 + MGU-K · 830 PS' },
    { id: 'ferrari-12cilindri', name: 'Ferrari 12Cilindri', spec: '6.5L F140HD V12 (9500 RPM) · 830 PS' },
    { id: 'mclaren-artura', name: 'McLaren Artura', spec: '3.0L 120° TT M630 V6 + Axial Flux · 700 PS' },
    { id: 'maserati-mc20', name: 'Maserati MC20', spec: '3.0L Nettuno Twin-Spark Pre-Chamber V6 · 630 PS' },
    { id: 'ferrari-458-speciale', name: 'Ferrari 458 Speciale', spec: '4.5L Flat-Plane NA V8 (9000 RPM) · 605 PS' },
    { id: 'lamborghini-huracan-sto', name: 'Lamborghini Huracán STO', spec: '5.2L NA 90° V10 · 640 PS' },
    { id: 'porsche-911-gt3-rs-4-0-997', name: 'Porsche 911 GT3 RS 4.0', spec: 'Hans Mezger 4.0L NA Flat-6 · 500 PS' },
    { id: 'mclaren-675lt', name: 'McLaren 675LT', spec: '3.8L Twin-Turbo M838TL V8 · 675 PS' },
    { id: 'porsche-taycan-turbo-gt', name: 'Porsche Taycan Turbo GT', spec: 'Dual PMSM 800V + SiC (1092 hp) · 1108 PS' },
    { id: 'pagani-huayra-bc', name: 'Pagani Huayra BC', spec: '6.0L AMG Twin-Turbo V12 · 802 PS' },
    { id: 'aston-martin-vanquish-2025', name: 'Aston Martin Vanquish', spec: '5.2L Twin-Turbo AE31 V12 · 835 PS' },
    { id: 'ferrari-purosangue', name: 'Ferrari Purosangue', spec: '6.5L F140IA NA V12 (8250 RPM) · 725 PS' },
    { id: 'aston-martin-dbx707', name: 'Aston Martin DBX707', spec: '4.0L Twin-Turbo V8 · 707 PS' },
    { id: 'lamborghini-urus-performante', name: 'Lamborghini Urus Performante', spec: '4.0L Twin-Turbo V8 · 666 PS' },
    { id: 'bentley-flying-spur-speed', name: 'Bentley Flying Spur Speed', spec: '4.0L TT V8 Hybrid · 782 PS' },
    { id: 'mercedes-amg-sl-63-e-perf', name: 'Mercedes-AMG SL 63 S E Performance', spec: '4.0L Biturbo V8 PHEV · 816 PS' },
    { id: 'ford-gt40-mk2', name: 'Ford GT40 Mk II', spec: '7.0L Ford FE V8 (1966 Le Mans Winner) · 485 PS' },
    { id: 'porsche-917k', name: 'Porsche 917K', spec: '4.9L Type 912 180° V12 (1970 Le Mans Winner) · 600 PS' },
    { id: 'sauber-mercedes-c9', name: 'Sauber-Mercedes C9', spec: '5.0L TT M119 V8 (407 km/h Mulsanne) · 720 PS' },
    { id: 'mclaren-f1-gtr', name: 'McLaren F1 GTR', spec: '6.1L BMW S70/2 V12 (1995 Le Mans Winner) · 600 PS' },
    { id: 'porsche-911-gt1-strassenversion', name: 'Porsche 911 GT1 Strassenversion', spec: '3.2L Twin-Turbo Flat-6 · 544 PS' },
    { id: 'mercedes-benz-clk-gtr', name: 'Mercedes-Benz CLK GTR', spec: '6.9L AMG M120 V12 GT1 · 612 PS' },
    { id: 'nissan-r390-gt1', name: 'Nissan R390 GT1', spec: '3.5L Twin-Turbo VRH35L V8 · 558 PS' },
    { id: 'toyota-gt-one-ts020', name: 'Toyota GT-One TS020', spec: '3.6L Twin-Turbo R36V V8 · 600 PS' },
  ];

  const commands: CommandItem[] = [
    // 1. Vehicles
    ...allVehicles.map((car) => ({
      id: `car-${car.id}`,
      category: 'Vehicles' as const,
      label: car.name,
      sublabel: car.spec,
      icon: Box,
      action: () => {
        setActiveVehicle(car.id, getVehicleData(car.id));
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
      badge: car.id === activeVehicleId ? 'Active' : undefined,
    })),

    // 2. Dissection Tiers
    {
      id: 'tier-0',
      category: 'Dissection Tiers',
      label: 'Level 0 · Real Motion',
      sublabel: 'Assembled vehicle with live active aero and suspension kinetics',
      icon: Layers,
      action: () => {
        setDissectionLevel(0);
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
      badge: dissectionLevel === 0 ? 'Selected' : undefined,
    },
    {
      id: 'tier-1',
      category: 'Dissection Tiers',
      label: 'Level 1 · Ghost Cutaway',
      sublabel: 'Translucent bodywork exposing chassis, monocoque & subframes',
      icon: Layers,
      action: () => {
        setDissectionLevel(1);
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
      badge: dissectionLevel === 1 ? 'Selected' : undefined,
    },
    {
      id: 'tier-2',
      category: 'Dissection Tiers',
      label: 'Level 2 · Constraint Explode',
      sublabel: 'Physical assembly separation along mechanical kinematics axes',
      icon: Layers,
      action: () => {
        setDissectionLevel(2);
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
      badge: dissectionLevel === 2 ? 'Selected' : undefined,
    },
    {
      id: 'tier-3',
      category: 'Dissection Tiers',
      label: 'Level 3 · Live Mechanism',
      sublabel: 'Running powertrain with synchronized crank, pistons & valvetrain',
      icon: Layers,
      action: () => {
        setDissectionLevel(3);
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
      badge: dissectionLevel === 3 ? 'Selected' : undefined,
    },

    // 3. Camera Views
    {
      id: 'cam-iso',
      category: 'Camera Views',
      label: 'Three-Quarter Isometric View',
      sublabel: 'Default 3D atelier perspective',
      icon: Camera,
      action: () => {
        setCameraPreset('iso');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'cam-front',
      category: 'Camera Views',
      label: 'Front Elevation View',
      sublabel: 'Orthographic/perspective nose-on alignment',
      icon: Camera,
      action: () => {
        setCameraPreset('front');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'cam-rear',
      category: 'Camera Views',
      label: 'Rear Elevation View',
      sublabel: 'Diffuser, tail light & active wing inspection',
      icon: Camera,
      action: () => {
        setCameraPreset('rear');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'cam-top',
      category: 'Camera Views',
      label: 'Top Plan View',
      sublabel: 'Aerodynamic roofline & downforce profile',
      icon: Camera,
      action: () => {
        setCameraPreset('top');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'cam-left',
      category: 'Camera Views',
      label: 'Side Profile View (Left)',
      sublabel: 'Wheelbase proportions and ground clearance stance',
      icon: Camera,
      action: () => {
        setCameraPreset('left');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'cam-underside',
      category: 'Camera Views',
      label: 'Underside Chassis View',
      sublabel: 'Flat floor venturi tunnels and suspension linkages',
      icon: Camera,
      action: () => {
        setCameraPreset('underside');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },

    // 4. Metrology Overlays
    {
      id: 'ov-airflow',
      category: 'Metrology Overlays',
      label: 'Toggle Aerodynamic Streamlines [W]',
      sublabel: 'CFD fluid dynamics particle flow over bodywork (Press W)',
      icon: Wind,
      action: () => {
        toggleOverlay('airflowParticles');
        setCommandPaletteOpen(false);
      },
      badge: activeOverlays.airflowParticles ? 'ON' : 'OFF',
    },
    {
      id: 'ov-thermal',
      category: 'Metrology Overlays',
      label: 'Toggle Thermal Infrared Heat Map [T]',
      sublabel: 'High-temperature thermal dissipation on rotors & exhaust (Press T)',
      icon: Flame,
      action: () => {
        toggleOverlay('thermalMap');
        setCommandPaletteOpen(false);
      },
      badge: activeOverlays.thermalMap ? 'ON' : 'OFF',
    },
    {
      id: 'ov-torque',
      category: 'Metrology Overlays',
      label: 'Toggle Torque Driveline Vector Path [P]',
      sublabel: 'Mechanical power flow from crank to wheel contact patches (Press P)',
      icon: GitCommit,
      action: () => {
        toggleOverlay('torquePath');
        setCommandPaletteOpen(false);
      },
      badge: activeOverlays.torquePath ? 'ON' : 'OFF',
    },
    {
      id: 'ov-coolant',
      category: 'Metrology Overlays',
      label: 'Toggle High-Pressure Coolant Circuit [C]',
      sublabel: 'Radiators, heat exchangers & powertrain cooling flow (Press C)',
      icon: Zap,
      action: () => {
        toggleOverlay('coolantCircuit');
        setCommandPaletteOpen(false);
      },
      badge: activeOverlays.coolantCircuit ? 'ON' : 'OFF',
    },

    // 5. Tools & Navigation
    {
      id: 'tool-turntable',
      category: 'Tools & Navigation',
      label: 'Toggle 360° Cinematic Turntable Orbit Tour (V)',
      sublabel: 'Continuous slow-orbit camera rotation around datum center for inspection',
      icon: RotateCw,
      action: () => {
        toggleTurntable();
        setCommandPaletteOpen(false);
      },
      badge: turntableActive ? 'ACTIVE' : undefined,
    },
    {
      id: 'tool-telemetry-aero',
      category: 'Tools & Navigation',
      label: 'Open Aero CFD Dynamics Telemetry HUD',
      sublabel: 'Live downforce, drag coefficient, aerodynamic balance & DRS telemetry',
      icon: Wind,
      action: () => {
        setWorkbenchTelemetryTab('aero');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-telemetry-thermal',
      category: 'Tools & Navigation',
      label: 'Open Thermal Dynamics & Multi-Circuit Telemetry HUD',
      sublabel: 'Multi-circuit coolant, lubrication, CAC intercooler & brake rotor thermal rejection',
      icon: Flame,
      action: () => {
        setWorkbenchTelemetryTab('thermal');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-telemetry-chassis',
      category: 'Tools & Navigation',
      label: 'Open Chassis, Suspension & Tyre Kinematics HUD',
      sublabel: 'Corner load transfer, Pacejka tyre modeling, camber/toe kinematics & damping',
      icon: Sliders,
      action: () => {
        setWorkbenchTelemetryTab('chassis');
        setActiveTab('model');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-permalink',
      category: 'Tools & Navigation',
      label: 'Copy Shareable Metrology Permalink (S)',
      sublabel: 'Generate canonical deep-link URL capturing full 3D workbench state',
      icon: Share2,
      action: () => {
        if (typeof window !== 'undefined') {
          navigator.clipboard?.writeText(window.location.href);
        }
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-gpu-diagnostics',
      category: 'Tools & Navigation',
      label: 'Inspect WebGL 2.0 & GPU Hardware Diagnostics (G)',
      sublabel: 'Hardware capabilities, max texture limits, extensions & context recovery',
      icon: Cpu,
      action: () => {
        toggleGpuModal();
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-measure',
      category: 'Tools & Navigation',
      label: 'Toggle 3D Caliper Measurement Tool (M)',
      sublabel: 'Two-point precision distance metrology on surface in mm/in',
      icon: Ruler,
      action: () => {
        toggleMeasureMode();
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-wireframe',
      category: 'Tools & Navigation',
      label: 'Toggle Technical Metrology CAD Edges (E)',
      sublabel: 'Engineering blueprint wireframe edge overlay',
      icon: Eye,
      action: () => {
        toggleEdgeDisplay();
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-ortho',
      category: 'Tools & Navigation',
      label: 'Toggle Orthographic Projection (O)',
      sublabel: 'Zero-distortion engineering CAD view mode',
      icon: Camera,
      action: () => {
        toggleOrthographic();
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-section',
      category: 'Tools & Navigation',
      label: 'Toggle Multi-Axial CAD Section Slicing HUD (X)',
      sublabel: 'Interactive X/Y/Z clipping plane, tomography auto-scan & station presets',
      icon: Scissors,
      shortcut: 'X',
      action: () => {
        setSectionPlanes({ enabled: !sectionPlanes.enabled });
        setCommandPaletteOpen(false);
      },
      badge: sectionPlanes.enabled ? 'Active' : 'Off',
    },
    {
      id: 'tool-closures-hud',
      category: 'Tools & Navigation',
      label: 'Toggle Kinematic Closures & Aero HUD (K)',
      sublabel: 'Interactive door, bonnet, engine decklid, active wing & steering lock controls',
      icon: Sliders,
      shortcut: 'K',
      action: () => {
        toggleClosuresHUD();
        setCommandPaletteOpen(false);
      },
      badge: closures.hudOpen ? 'Open' : undefined,
    },
    {
      id: 'tool-audio-toggle',
      category: 'Tools & Navigation',
      label: 'Toggle Acoustic Engine & Mechanical SFX (U)',
      sublabel: 'Acoustic synthesizer, door latches, wing servos & hydraulic lift sounds',
      icon: Volume2,
      shortcut: 'U',
      action: () => {
        toggleAudio();
        setCommandPaletteOpen(false);
      },
      badge: audioEnabled ? 'Active' : 'Muted',
    },
    {
      id: 'tool-toggle-doors',
      category: 'Tools & Navigation',
      label: closures.doors > 0.05 ? 'Close Passenger Doors' : 'Open Passenger Doors (Kinematic)',
      sublabel: 'Animate doors around physical CAD hinge pivots',
      icon: Sliders,
      action: () => {
        toggleDoors();
        setCommandPaletteOpen(false);
      },
      badge: closures.doors > 0.05 ? `${Math.round(closures.doors * 100)}% Open` : 'Closed',
    },
    {
      id: 'tool-toggle-bonnet',
      category: 'Tools & Navigation',
      label: closures.bonnet > 0.05 ? 'Close Front Bonnet / Frunk' : 'Open Front Bonnet / Frunk',
      sublabel: 'Hinged front cowl aerodynamic bonnet articulation',
      icon: Sliders,
      action: () => {
        toggleBonnet();
        setCommandPaletteOpen(false);
      },
      badge: closures.bonnet > 0.05 ? `${Math.round(closures.bonnet * 100)}% Open` : 'Closed',
    },
    {
      id: 'tool-toggle-wing',
      category: 'Tools & Navigation',
      label: 'Cycle Active Aero Rear Wing Angle',
      sublabel: 'DRS Flat (0°) → Cruise (12°) → Airbrake Attack (34°)',
      icon: Wind,
      action: () => {
        toggleActiveWing();
        setCommandPaletteOpen(false);
      },
      badge: `${Math.round(closures.activeWing * 34)}°`,
    },
    {
      id: 'tool-reset-closures',
      category: 'Tools & Navigation',
      label: 'Reset Kinematic Closures to Neutral Zero',
      sublabel: 'Close all doors, bonnet, engine cover, center steering lock, normal ride height',
      icon: RotateCw,
      action: () => {
        resetClosures();
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-ride-height-track',
      category: 'Tools & Navigation',
      label: 'Suspension: Track Stance (-10mm Ground Effect)',
      sublabel: 'Lower aerodynamic floor clearance and boost underbody downforce',
      icon: Sliders,
      action: () => {
        setRideHeightMode('track');
        setCommandPaletteOpen(false);
      },
      badge: closures.rideHeightMode === 'track' ? 'Active' : undefined,
    },
    {
      id: 'tool-ride-height-lift',
      category: 'Tools & Navigation',
      label: 'Suspension: Hydraulic Front Nose Lift (+30mm)',
      sublabel: 'Elevate front axle clearance for steep kerbs and inclines',
      icon: Sliders,
      action: () => {
        setRideHeightMode('lift');
        setCommandPaletteOpen(false);
      },
      badge: closures.rideHeightMode === 'lift' ? 'Active' : undefined,
    },
    {
      id: 'tool-callouts',
      category: 'Metrology Overlays',
      label: 'Toggle 3D Engineering Callout Hotspots (A)',
      sublabel: 'Interactive component annotation pins across ADS-2026 systems',
      icon: MapPin,
      shortcut: 'A',
      action: () => {
        toggleOverlay('callouts');
        setCommandPaletteOpen(false);
      },
      badge: activeOverlays.callouts ? 'Visible' : 'Hidden',
    },
    {
      id: 'tool-isolation',
      category: 'Tools & Navigation',
      label: isolatedPartId ? 'Exit Component Isolation Focus (Esc)' : 'Isolate Component Focus',
      sublabel: 'Ghost non-selected assemblies and zoom camera onto component',
      icon: Eye,
      shortcut: 'Esc',
      action: () => {
        isolatePart(isolatedPartId ? null : 'engine-assembly');
        setCommandPaletteOpen(false);
      },
      badge: isolatedPartId ? 'Isolated' : undefined,
    },
    {
      id: 'tool-custom-glb',
      category: 'Tools & Navigation',
      label: 'Import Custom GLB Asset (Section 5)',
      sublabel: 'Drag & drop external 3D CAD model into active vehicle slot',
      icon: UploadCloud,
      action: () => {
        setCommandPaletteOpen(false);
        const btn = document.querySelector('button[title*="Import Custom GLB"]') as HTMLButtonElement;
        if (btn) btn.click();
      },
    },
    {
      id: 'tool-export-blueprint',
      category: 'Tools & Navigation',
      label: 'Export High-Res Metrology Blueprint (PNG)',
      sublabel: 'Download uncompressed technical spec sheet with datums and telemetry',
      icon: Camera,
      action: () => {
        setCommandPaletteOpen(false);
        const btn = document.querySelector('button[title*="Export High-Res Metrology Blueprint"]') as HTMLButtonElement;
        if (btn) btn.click();
      },
    },
    {
      id: 'nav-film',
      category: 'Tools & Navigation',
      label: 'Switch to Landing Page Film',
      sublabel: 'Scroll-driven editorial cinematic walkthrough',
      icon: Film,
      action: () => {
        setActiveTab('film');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'nav-cockpit',
      category: 'Tools & Navigation',
      label: "Switch to Driver's Seat Cockpit",
      sublabel: 'Instrument cluster telemetry and longitudinal physics run',
      icon: Gauge,
      action: () => {
        setActiveTab('cockpit');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'nav-fleet',
      category: 'Tools & Navigation',
      label: 'Switch to Fleet Data Manifest',
      sublabel: 'Explore all 60 catalogued vehicles across 7 categories',
      icon: Database,
      action: () => {
        setActiveTab('fleet');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'nav-datasheet',
      category: 'Tools & Navigation',
      label: 'Switch to Technical Data Sheet',
      sublabel: 'Evidentiary engineering dossier and 100% sourced parts tree',
      icon: FileText,
      action: () => {
        setActiveTab('datasheet');
        setCommandPaletteOpen(false);
      },
    },
    {
      id: 'tool-about-dossier',
      category: 'Tools & Navigation',
      label: 'Open Engineering Dossier & ADS-2026 Standards',
      sublabel: 'About AutoDissect, evidentiary protocol, nominative fair use notice, and tech stack',
      icon: Info,
      action: () => {
        setCommandPaletteOpen(false);
        const btn = document.querySelector('button[title*="AutoDissect Engineering Compendium"]') as HTMLButtonElement;
        if (btn) btn.click();
      },
    },
  ];

  // Filter commands by query
  const filtered = commands.filter((cmd) => {
    const q = query.toLowerCase();
    return (
      cmd.label.toLowerCase().includes(q) ||
      (cmd.sublabel && cmd.sublabel.toLowerCase().includes(q)) ||
      cmd.category.toLowerCase().includes(q)
    );
  });

  // Handle arrow keys and enter
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filtered.length) % Math.max(1, filtered.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        filtered[selectedIndex].action();
      }
    }
  };

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-background/80 backdrop-blur-md z-[100] flex items-start justify-center pt-16 sm:pt-24 px-4 animate-in fade-in select-none"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-surface border border-surface-border rounded-xl shadow-2xl flex flex-col overflow-hidden max-h-[75vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="p-3.5 border-b border-surface-border flex items-center gap-3 bg-surface-elevated/40">
          <Search size={16} className="text-titanium-bright shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a vehicle, view, tier, or metrology command..."
            className="w-full bg-transparent font-mono text-[13px] text-ivory placeholder-ivory-dim focus:outline-none"
          />
          <kbd className="hidden sm:inline-block font-mono text-[9px] text-ivory-dim border border-surface-border px-1.5 py-0.5 rounded uppercase">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-6 text-center font-mono text-[11px] text-ivory-dim">
              No matching metrology commands or vehicles found.
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const Icon = cmd.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={cmd.id}
                  onClick={cmd.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`p-2.5 rounded-lg flex items-center justify-between cursor-pointer font-mono transition-all ${
                    isSelected
                      ? 'bg-surface-elevated text-ivory border border-titanium/40'
                      : 'text-ivory-muted hover:bg-surface-elevated/40 hover:text-ivory border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div
                      className={`w-7 h-7 rounded flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-titanium text-background' : 'bg-surface-border/50 text-ivory-dim'
                      }`}
                    >
                      <Icon size={14} />
                    </div>
                    <div className="overflow-hidden">
                      <div className="text-[12px] font-medium text-ivory truncate flex items-center gap-2">
                        <span>{cmd.label}</span>
                        {cmd.badge && (
                          <span className="text-[8px] uppercase tracking-wider px-1 py-0.2 bg-titanium/20 text-titanium-bright rounded">
                            {cmd.badge}
                          </span>
                        )}
                      </div>
                      {cmd.sublabel && (
                        <div className="text-[10px] text-ivory-dim truncate mt-0.5">
                          {cmd.sublabel}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {cmd.shortcut && (
                      <kbd className="hidden sm:inline-block font-mono text-[9px] text-cyan-300 border border-cyan-500/40 bg-cyan-950/40 px-1.5 py-0.2 rounded uppercase font-bold">
                        {cmd.shortcut}
                      </kbd>
                    )}
                    <span className="text-[9px] uppercase tracking-wider text-ivory-dim px-2 py-0.5 rounded bg-background hidden sm:inline">
                      {cmd.category}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Helper Bar */}
        <div className="p-2.5 border-t border-surface-border bg-surface-elevated/30 flex justify-between items-center font-mono text-[9px] text-ivory-dim uppercase tracking-wider">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>ESC Close</span>
          </div>
          <span className="text-titanium-bright">AUTODISSECT METROLOGY</span>
        </div>
      </div>
    </div>
  );
}
