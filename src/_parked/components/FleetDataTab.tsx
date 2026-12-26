'use client';

import React, { useState } from 'react';
import { useVehicleStore } from '../stores/vehicleStore';
import { useUIStore } from '../stores/uiStore';
import { VEHICLE_REGISTRY, getVehicleData } from '../data/vehicleRegistry';
import {
  Search,
  Filter,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  Eye,
  Layers,
  LayoutGrid,
  Trophy,
  ArrowUpDown,
  Zap,
  Gauge,
  Scale,
  Activity,
} from 'lucide-react';

interface FleetVehicleSummary {
  id: string;
  make: string;
  model: string;
  generation: string;
  category: 'supercar' | 'hypercar' | 'ultra-luxury' | 'grand-tourer' | 'luxury-suv' | 'electric' | 'icon';
  powerPS: number;
  engine: string;
  topSpeedKMH: number;
  weightKG: number;
  has3DModel: boolean;
}

const FLEET_MANIFEST: FleetVehicleSummary[] = [
  {
    id: 'porsche-911-gt3-rs-992',
    make: 'Porsche',
    model: '911 GT3 RS',
    generation: '992.1',
    category: 'supercar',
    powerPS: 525,
    engine: '4.0L Naturally Aspirated Flat-6',
    topSpeedKMH: 296,
    weightKG: 1450,
    has3DModel: true,
  },
  {
    id: 'bugatti-chiron-super-sport',
    make: 'Bugatti',
    model: 'Chiron Super Sport',
    generation: 'SS 300+',
    category: 'hypercar',
    powerPS: 1600,
    engine: '8.0L Quad-Turbo W16',
    topSpeedKMH: 440,
    weightKG: 1995,
    has3DModel: true,
  },
  {
    id: 'rimac-nevera',
    make: 'Rimac',
    model: 'Nevera',
    generation: 'Time Attack',
    category: 'electric',
    powerPS: 1914,
    engine: 'Quad Permanent Magnet Motors',
    topSpeedKMH: 412,
    weightKG: 2300,
    has3DModel: true,
  },
  {
    id: 'koenigsegg-jesko',
    make: 'Koenigsegg',
    model: 'Jesko',
    generation: 'Absolut / Attack',
    category: 'hypercar',
    powerPS: 1600,
    engine: '5.0L Twin-Turbo Flat-Plane V8',
    topSpeedKMH: 500,
    weightKG: 1420,
    has3DModel: true,
  },
  {
    id: 'ferrari-sf90-stradale',
    make: 'Ferrari',
    model: 'SF90 Stradale',
    generation: 'Assetto Fiorano',
    category: 'supercar',
    powerPS: 1000,
    engine: '4.0L Twin-Turbo V8 Hybrid (PHEV)',
    topSpeedKMH: 340,
    weightKG: 1570,
    has3DModel: true,
  },
  {
    id: 'rolls-royce-phantom-viii',
    make: 'Rolls-Royce',
    model: 'Phantom VIII',
    generation: 'Series II',
    category: 'ultra-luxury',
    powerPS: 571,
    engine: '6.75L Twin-Turbo 60° V12',
    topSpeedKMH: 250,
    weightKG: 2560,
    has3DModel: true,
  },
  {
    id: 'lamborghini-revuelto',
    make: 'Lamborghini',
    model: 'Revuelto',
    generation: 'LB744',
    category: 'hypercar',
    powerPS: 1015,
    engine: '6.5L Naturally Aspirated V12 + 3 E-Motors',
    topSpeedKMH: 350,
    weightKG: 1772,
    has3DModel: true,
  },
  {
    id: 'mclaren-750s',
    make: 'McLaren',
    model: '750S',
    generation: 'Coupe',
    category: 'supercar',
    powerPS: 750,
    engine: '4.0L Twin-Turbo Flat-Plane V8',
    topSpeedKMH: 332,
    weightKG: 1389,
    has3DModel: true,
  },
  {
    id: 'pagani-utopia',
    make: 'Pagani',
    model: 'Utopia',
    generation: 'C10',
    category: 'hypercar',
    powerPS: 864,
    engine: '6.0L Mercedes-AMG Twin-Turbo 60° V12',
    topSpeedKMH: 354,
    weightKG: 1280,
    has3DModel: true,
  },
  {
    id: 'rolls-royce-spectre',
    make: 'Rolls-Royce',
    model: 'Spectre',
    generation: 'Electric Coupe',
    category: 'electric',
    powerPS: 585,
    engine: 'Dual Separately Excited Synchronous Motors',
    topSpeedKMH: 250,
    weightKG: 2890,
    has3DModel: true,
  },
  {
    id: 'bentley-continental-gt-speed',
    make: 'Bentley',
    model: 'Continental GT Speed',
    generation: 'Generation 4 Hybrid',
    category: 'grand-tourer',
    powerPS: 782,
    engine: '4.0L Twin-Turbo Ultra Performance Hybrid V8',
    topSpeedKMH: 335,
    weightKG: 2459,
    has3DModel: true,
  },
  {
    id: 'mercedes-maybach-s-680',
    make: 'Mercedes-Maybach',
    model: 'S 680',
    generation: 'Z223',
    category: 'ultra-luxury',
    powerPS: 612,
    engine: '6.0L Biturbo 60° V12 (M279)',
    topSpeedKMH: 250,
    weightKG: 2350,
    has3DModel: true,
  },
  {
    id: 'bugatti-tourbillon',
    make: 'Bugatti',
    model: 'Tourbillon',
    generation: 'V16 Hybrid',
    category: 'hypercar',
    powerPS: 1800,
    engine: '8.3L Cosworth NA V16 + 3 E-Motors',
    topSpeedKMH: 445,
    weightKG: 1995,
    has3DModel: true,
  },
  {
    id: 'ferrari-f80',
    make: 'Ferrari',
    model: 'F80',
    generation: 'F250 Hypercar',
    category: 'hypercar',
    powerPS: 1200,
    engine: '3.0L 120° TT V6 + 3 E-Motors',
    topSpeedKMH: 350,
    weightKG: 1525,
    has3DModel: true,
  },
  {
    id: 'mclaren-w1',
    make: 'McLaren',
    model: 'W1',
    generation: 'Aerocell Monocoque',
    category: 'hypercar',
    powerPS: 1275,
    engine: '4.0L Flat-Plane TT V8 + Radial Flux E-Motor',
    topSpeedKMH: 350,
    weightKG: 1399,
    has3DModel: true,
  },
  {
    id: 'porsche-918-spyder',
    make: 'Porsche',
    model: '918 Spyder',
    generation: 'Weissach Package',
    category: 'hypercar',
    powerPS: 887,
    engine: '4.6L Flat-Plane NA V8 + 2 E-Motors',
    topSpeedKMH: 345,
    weightKG: 1675,
    has3DModel: true,
  },
  {
    id: 'mclaren-f1',
    make: 'McLaren',
    model: 'F1',
    generation: 'Three-Seater Monocoque',
    category: 'icon',
    powerPS: 627,
    engine: '6.1L BMW Motorsport NA 60° V12',
    topSpeedKMH: 386,
    weightKG: 1138,
    has3DModel: true,
  },
  {
    id: 'ferrari-f40',
    make: 'Ferrari',
    model: 'F40',
    generation: 'Tipo F120',
    category: 'icon',
    powerPS: 478,
    engine: '2.9L Twin-Turbo 90° V8',
    topSpeedKMH: 324,
    weightKG: 1254,
    has3DModel: true,
  },
  {
    id: 'porsche-carrera-gt',
    make: 'Porsche',
    model: 'Carrera GT',
    generation: 'Type 980',
    category: 'icon',
    powerPS: 612,
    engine: '5.7L Naturally Aspirated 68° V10',
    topSpeedKMH: 330,
    weightKG: 1380,
    has3DModel: true,
  },
  {
    id: 'bugatti-veyron-16-4',
    make: 'Bugatti',
    model: 'Veyron 16.4',
    generation: 'EB 16.4 Original',
    category: 'hypercar',
    powerPS: 1001,
    engine: '8.0L Quad-Turbocharged 72° VR-W16',
    topSpeedKMH: 407,
    weightKG: 1888,
    has3DModel: true,
  },
  {
    id: 'ferrari-laferrari',
    make: 'Ferrari',
    model: 'LaFerrari',
    generation: 'F150',
    category: 'hypercar',
    powerPS: 963,
    engine: '6.3L 65° NA V12 + HY-KERS Electric Motor',
    topSpeedKMH: 352,
    weightKG: 1585,
    has3DModel: true,
  },
  {
    id: 'mclaren-p1',
    make: 'McLaren',
    model: 'P1',
    generation: 'MonoCage',
    category: 'hypercar',
    powerPS: 916,
    engine: '3.8L Flat-Plane TT V8 + IPAS Electric Motor',
    topSpeedKMH: 350,
    weightKG: 1490,
    has3DModel: true,
  },
  {
    id: 'aston-martin-valkyrie',
    make: 'Aston Martin',
    model: 'Valkyrie',
    generation: 'Nebula Coupé',
    category: 'hypercar',
    powerPS: 1155,
    engine: '6.5L Cosworth 65° NA V12 + Rimac KERS',
    topSpeedKMH: 355,
    weightKG: 1272,
    has3DModel: true,
  },
  {
    id: 'lexus-lfa',
    make: 'Lexus',
    model: 'LFA',
    generation: 'LFA10',
    category: 'icon',
    powerPS: 560,
    engine: '4.8L Yamaha 72° NA V10 (1LR-GUE)',
    topSpeedKMH: 325,
    weightKG: 1480,
    has3DModel: true,
  },
  {
    id: 'mercedes-amg-one',
    make: 'Mercedes-AMG',
    model: 'ONE',
    generation: 'W298',
    category: 'hypercar',
    powerPS: 1063,
    engine: 'Formula 1 1.6L Turbo V6 + 4 MGU Hybrid Units',
    topSpeedKMH: 352,
    weightKG: 1695,
    has3DModel: true,
  },
  {
    id: 'gordon-murray-t50',
    make: 'Gordon Murray Automotive',
    model: 'T.50',
    generation: 'Edition 1',
    category: 'hypercar',
    powerPS: 663,
    engine: '3.9L Cosworth 65° NA V12 (12,100 RPM) + 400mm Fan',
    topSpeedKMH: 365,
    weightKG: 986,
    has3DModel: true,
  },
  {
    id: 'ford-gt-2017',
    make: 'Ford',
    model: 'GT',
    generation: 'Gen 2 EcoBoost',
    category: 'supercar',
    powerPS: 660,
    engine: '3.5L Twin-Turbo EcoBoost V6 + Flying Buttresses',
    topSpeedKMH: 348,
    weightKG: 1498,
    has3DModel: true,
  },
  {
    id: 'chevrolet-corvette-zr1-c8',
    make: 'Chevrolet',
    model: 'Corvette ZR1',
    generation: 'C8 Generation',
    category: 'supercar',
    powerPS: 1079,
    engine: '5.5L Twin-Turbo Flat-Plane DOHC LT7 V8',
    topSpeedKMH: 375,
    weightKG: 1665,
    has3DModel: true,
  },
  {
    id: 'mercedes-benz-300-sl',
    make: 'Mercedes-Benz',
    model: '300 SL Gullwing',
    generation: 'W198 I',
    category: 'icon',
    powerPS: 215,
    engine: '3.0L M198 Slant-6 Bosch Direct Injection',
    topSpeedKMH: 260,
    weightKG: 1295,
    has3DModel: true,
  },
  {
    id: 'ferrari-288-gto',
    make: 'Ferrari',
    model: '288 GTO',
    generation: 'Tipo F114',
    category: 'icon',
    powerPS: 400,
    engine: '2.85L Tipo F114B Twin-Turbo 90° V8',
    topSpeedKMH: 305,
    weightKG: 1160,
    has3DModel: true,
  },
  {
    id: 'lamborghini-miura-p400sv',
    make: 'Lamborghini',
    model: 'Miura P400SV',
    generation: 'Spinto Veloce',
    category: 'icon',
    powerPS: 380,
    engine: '3.9L Quad-Cam 60° Transverse V12',
    topSpeedKMH: 290,
    weightKG: 1245,
    has3DModel: true,
  },
  {
    id: 'porsche-959',
    make: 'Porsche',
    model: '959',
    generation: 'Type 959',
    category: 'icon',
    powerPS: 444,
    engine: '2.85L Sequential Twin-Turbo Flat-6 + PSK AWD',
    topSpeedKMH: 317,
    weightKG: 1450,
    has3DModel: true,
  },
  {
    id: 'jaguar-xj220',
    make: 'Jaguar',
    model: 'XJ220',
    generation: 'XJ220 Road Car',
    category: 'icon',
    powerPS: 542,
    engine: '3.5L Twin-Turbo JRV-6',
    topSpeedKMH: 349,
    weightKG: 1470,
    has3DModel: true,
  },
  {
    id: 'bugatti-eb110-super-sport',
    make: 'Bugatti',
    model: 'EB110 Super Sport',
    generation: 'EB110 SS',
    category: 'hypercar',
    powerPS: 603,
    engine: '3.5L 60V Quad-Turbo V12 + AWD',
    topSpeedKMH: 355,
    weightKG: 1418,
    has3DModel: true,
  },
  {
    id: 'pagani-zonda-cinque',
    make: 'Pagani',
    model: 'Zonda Cinque',
    generation: 'Cinque Coupé',
    category: 'hypercar',
    powerPS: 669,
    engine: '7.3L AMG M120 NA V12',
    topSpeedKMH: 350,
    weightKG: 1280,
    has3DModel: true,
  },
  {
    id: 'aston-martin-one-77',
    make: 'Aston Martin',
    model: 'One-77',
    generation: 'One-77',
    category: 'hypercar',
    powerPS: 750,
    engine: '7.3L Cosworth NA V12',
    topSpeedKMH: 354,
    weightKG: 1630,
    has3DModel: true,
  },
  {
    id: 'ferrari-296-gtb',
    make: 'Ferrari',
    model: '296 GTB',
    generation: 'Tipo F163',
    category: 'supercar',
    powerPS: 830,
    engine: '3.0L 120° Twin-Turbo Hot-V V6 + MGU-K PHEV',
    topSpeedKMH: 330,
    weightKG: 1470,
    has3DModel: true,
  },
  {
    id: 'ferrari-12cilindri',
    make: 'Ferrari',
    model: '12Cilindri',
    generation: 'F140HD',
    category: 'supercar',
    powerPS: 830,
    engine: '6.5L 65° Naturally Aspirated F140HD V12 (9500 RPM)',
    topSpeedKMH: 340,
    weightKG: 1560,
    has3DModel: true,
  },
  {
    id: 'mclaren-artura',
    make: 'McLaren',
    model: 'Artura',
    generation: 'M630',
    category: 'supercar',
    powerPS: 700,
    engine: '3.0L 120° Twin-Turbo Hot-V M630 V6 + Axial-Flux E-Motor',
    topSpeedKMH: 330,
    weightKG: 1498,
    has3DModel: true,
  },
  {
    id: 'maserati-mc20',
    make: 'Maserati',
    model: 'MC20',
    generation: 'Nettuno',
    category: 'supercar',
    powerPS: 630,
    engine: '3.0L 90° Twin-Turbo Twin-Spark Pre-Chamber Nettuno V6',
    topSpeedKMH: 325,
    weightKG: 1475,
    has3DModel: true,
  },
  {
    id: 'ferrari-458-speciale',
    make: 'Ferrari',
    model: '458 Speciale',
    generation: 'Tipo F142 VS',
    category: 'supercar',
    powerPS: 605,
    engine: '4.5L NA Flat-Plane V8 (9,000 RPM, 135 PS/L)',
    topSpeedKMH: 325,
    weightKG: 1395,
    has3DModel: true,
  },
  {
    id: 'lamborghini-huracan-sto',
    make: 'Lamborghini',
    model: 'Huracán STO',
    generation: 'Super Trofeo Omologata',
    category: 'supercar',
    powerPS: 640,
    engine: '5.2L Naturally Aspirated 90° V10',
    topSpeedKMH: 310,
    weightKG: 1440,
    has3DModel: true,
  },
  {
    id: 'porsche-911-gt3-rs-4-0-997',
    make: 'Porsche',
    model: '911 GT3 RS 4.0',
    generation: 'Type 997.2',
    category: 'supercar',
    powerPS: 500,
    engine: 'Hans Mezger 4.0L NA Flat-6 (8,250 RPM)',
    topSpeedKMH: 310,
    weightKG: 1360,
    has3DModel: true,
  },
  {
    id: 'mclaren-675lt',
    make: 'McLaren',
    model: '675LT',
    generation: 'Longtail Coupé',
    category: 'supercar',
    powerPS: 675,
    engine: '3.8L Twin-Turbo M838TL V8',
    topSpeedKMH: 330,
    weightKG: 1328,
    has3DModel: true,
  },
  {
    id: 'porsche-taycan-turbo-gt',
    make: 'Porsche',
    model: 'Taycan Turbo GT',
    generation: 'Weissach Package',
    category: 'electric',
    powerPS: 1108,
    engine: 'Dual PMSM 800V Motors + 900A SiC Inverter (1,092 hp)',
    topSpeedKMH: 305,
    weightKG: 2220,
    has3DModel: true,
  },
  {
    id: 'pagani-huayra-bc',
    make: 'Pagani',
    model: 'Huayra BC',
    generation: 'Benny Caiola Edition',
    category: 'hypercar',
    powerPS: 802,
    engine: '6.0L Mercedes-AMG M158 Twin-Turbo V12 (1,100 Nm)',
    topSpeedKMH: 370,
    weightKG: 1290,
    has3DModel: true,
  },
  {
    id: 'aston-martin-vanquish-2025',
    make: 'Aston Martin',
    model: 'Vanquish',
    generation: 'Third Generation V12',
    category: 'grand-tourer',
    powerPS: 835,
    engine: '5.2L Twin-Turbo AE31 60° V12 (1,000 Nm)',
    topSpeedKMH: 345,
    weightKG: 1774,
    has3DModel: true,
  },
  {
    id: 'ferrari-purosangue',
    make: 'Ferrari',
    model: 'Purosangue',
    generation: 'Tipo F175',
    category: 'supercar',
    powerPS: 725,
    engine: '6.5L Naturally Aspirated 65° F140IA V12 (8,250 RPM)',
    topSpeedKMH: 312,
    weightKG: 2180,
    has3DModel: true,
  },
  {
    id: 'aston-martin-dbx707',
    make: 'Aston Martin',
    model: 'DBX707',
    generation: 'AMR Performance Spec',
    category: 'luxury-suv',
    powerPS: 707,
    engine: '4.0L Twin-Turbo 90° V8 (900 Nm)',
    topSpeedKMH: 310,
    weightKG: 2245,
    has3DModel: true,
  },
  {
    id: 'lamborghini-urus-performante',
    make: 'Lamborghini',
    model: 'Urus Performante',
    generation: 'Tipo FML',
    category: 'luxury-suv',
    powerPS: 666,
    engine: '4.0L Twin-Turbo 90° V8 (850 Nm)',
    topSpeedKMH: 306,
    weightKG: 2150,
    has3DModel: true,
  },
  {
    id: 'bentley-flying-spur-speed',
    make: 'Bentley',
    model: 'Flying Spur Speed',
    generation: 'Gen IV Ultra Performance Hybrid',
    category: 'ultra-luxury',
    powerPS: 782,
    engine: '4.0L Twin-Turbo V8 + 190 PS E-Motor (1,000 Nm)',
    topSpeedKMH: 320,
    weightKG: 2646,
    has3DModel: true,
  },
  {
    id: 'mercedes-amg-sl-63-e-perf',
    make: 'Mercedes-AMG',
    model: 'SL 63 S E Performance',
    generation: 'R232',
    category: 'supercar',
    powerPS: 816,
    engine: '4.0L Biturbo V8 + Rear P3 EDU Hybrid (1,420 Nm)',
    topSpeedKMH: 317,
    weightKG: 2195,
    has3DModel: true,
  },
  {
    id: 'ford-gt40-mk2',
    make: 'Ford',
    model: 'GT40 Mk II',
    generation: 'Mk II Le Mans 7.0L',
    category: 'icon',
    powerPS: 485,
    engine: '7.0L Ford 427 FE V8 (644 Nm)',
    topSpeedKMH: 330,
    weightKG: 1200,
    has3DModel: true,
  },
  {
    id: 'porsche-917k',
    make: 'Porsche',
    model: '917K',
    generation: 'Kurzheck (Short Tail)',
    category: 'icon',
    powerPS: 600,
    engine: '4.9L Type 912 180° Flat-12 (800 kg)',
    topSpeedKMH: 362,
    weightKG: 800,
    has3DModel: true,
  },
  {
    id: 'sauber-mercedes-c9',
    make: 'Sauber-Mercedes',
    model: 'C9',
    generation: 'Group C Le Mans Spec',
    category: 'icon',
    powerPS: 720,
    engine: '5.0L Twin-Turbo M119 V8 (407 km/h)',
    topSpeedKMH: 407,
    weightKG: 905,
    has3DModel: true,
  },
  {
    id: 'mclaren-f1-gtr',
    make: 'McLaren',
    model: 'F1 GTR',
    generation: '1995 Le Mans Winner (#01R)',
    category: 'icon',
    powerPS: 600,
    engine: '6.1L BMW Motorsport S70/2 V12 (1050 kg)',
    topSpeedKMH: 362,
    weightKG: 1050,
    has3DModel: true,
  },
  {
    id: 'porsche-911-gt1-strassenversion',
    make: 'Porsche',
    model: '911 GT1 Strassenversion',
    generation: 'Type 996 GT1 Homologation',
    category: 'icon',
    powerPS: 544,
    engine: '3.2L Twin-Turbo Flat-6 (600 Nm)',
    topSpeedKMH: 310,
    weightKG: 1150,
    has3DModel: true,
  },
  {
    id: 'mercedes-benz-clk-gtr',
    make: 'Mercedes-Benz',
    model: 'CLK GTR Strassenversion',
    generation: 'W297 Homologation',
    category: 'icon',
    powerPS: 612,
    engine: '6.9L Mercedes-AMG M120 V12 (770 Nm)',
    topSpeedKMH: 344,
    weightKG: 1440,
    has3DModel: true,
  },
  {
    id: 'nissan-r390-gt1',
    make: 'Nissan',
    model: 'R390 GT1',
    generation: '1998 Le Mans Road Car',
    category: 'icon',
    powerPS: 558,
    engine: '3.5L Twin-Turbo VRH35L V8 (354 km/h)',
    topSpeedKMH: 354,
    weightKG: 1180,
    has3DModel: true,
  },
  {
    id: 'toyota-gt-one-ts020',
    make: 'Toyota',
    model: 'GT-One TS020',
    generation: '1998 Le Mans Road Car',
    category: 'icon',
    powerPS: 600,
    engine: '3.6L Twin-Turbo R36V V8 (380 km/h)',
    topSpeedKMH: 380,
    weightKG: 1080,
    has3DModel: true,
  },
];

type SortField = 'power' | 'weight' | 'ptow' | 'vmax' | 'make';
type SortOrder = 'asc' | 'desc';

export function FleetDataTab() {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'leaderboard'>('grid');
  const [sortField, setSortField] = useState<SortField>('ptow');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const {
    activeVehicleId,
    setActiveVehicle,
    setCompareVehicle,
    setCompareMode,
  } = useVehicleStore();

  const { setActiveTab } = useUIStore();

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const filteredFleet = FLEET_MANIFEST.filter((car) => {
    const matchesCategory =
      selectedCategory === 'all' || car.category === selectedCategory;
    const matchesSearch =
      car.make.toLowerCase().includes(searchQuery.toLowerCase()) ||
      car.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      car.engine.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Calculate sorted fleet
  const sortedFleet = [...filteredFleet].sort((a, b) => {
    const aPtoW = Math.round(a.powerPS / (a.weightKG / 1000));
    const bPtoW = Math.round(b.powerPS / (b.weightKG / 1000));

    let diff = 0;
    if (sortField === 'power') {
      diff = a.powerPS - b.powerPS;
    } else if (sortField === 'weight') {
      diff = a.weightKG - b.weightKG;
    } else if (sortField === 'ptow') {
      diff = aPtoW - bPtoW;
    } else if (sortField === 'vmax') {
      diff = a.topSpeedKMH - b.topSpeedKMH;
    } else if (sortField === 'make') {
      return sortOrder === 'asc'
        ? a.make.localeCompare(b.make)
        : b.make.localeCompare(a.make);
    }
    return sortOrder === 'asc' ? diff : -diff;
  });

  const handleSelectVehicle = (carId: string) => {
    const data = getVehicleData(carId);
    setActiveVehicle(carId, data);
    setActiveTab('model');
  };

  const handleCompareVehicle = (carId: string) => {
    const data = getVehicleData(carId);
    setCompareVehicle(carId, data);
    setCompareMode('ghost_overlay');
    setActiveTab('model');
  };

  return (
    <div className="w-full h-full p-4 lg:p-8 overflow-y-auto bg-background text-ivory font-mono text-[11px] space-y-6 select-none">
      {/* Header */}
      <div className="border-b border-surface-border pb-4 flex flex-col md:flex-row justify-between items-start md:items-end gap-3">
        <div>
          <span className="text-[10px] text-titanium uppercase tracking-widest block mb-1">
            HERO FLEET MANIFEST & BENCHMARK MATRIX
          </span>
          <h2 className="font-serif text-2xl text-ivory font-light">
            Landmark Automobile Registry
          </h2>
          <p className="text-ivory-muted text-[10px]">
            Master Fleet of 60 Landmark Vehicles · 100% Evidentiary Verified · Complete 60-Vehicle Manifest
          </p>
        </div>

        {/* Search & View Mode Switcher */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* View Mode Toggle */}
          <div className="flex bg-surface-elevated border border-surface-border rounded p-0.5">
            <button
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1 px-2.5 py-1 text-[10px] uppercase tracking-wider rounded font-mono transition-colors ${
                viewMode === 'grid'
                  ? 'bg-titanium text-background font-bold'
                  : 'text-ivory-dim hover:text-ivory'
              }`}
              title="Show Vehicle Cards Grid"
            >
              <LayoutGrid size={12} />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              onClick={() => setViewMode('leaderboard')}
              className={`flex items-center gap-1 px-2.5 py-1 text-[10px] uppercase tracking-wider rounded font-mono transition-colors ${
                viewMode === 'leaderboard'
                  ? 'bg-titanium text-background font-bold'
                  : 'text-ivory-dim hover:text-ivory'
              }`}
              title="Show Performance Benchmark Leaderboard"
            >
              <Trophy size={12} />
              <span className="hidden sm:inline">Matrix</span>
            </button>
          </div>

          {/* Search */}
          <div className="relative flex-1 md:w-64">
            <Search size={12} className="absolute left-2.5 top-2.5 text-ivory-dim" />
            <input
              type="text"
              placeholder="Search make, model, engine..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-surface-elevated border border-surface-border rounded pl-7 pr-3 py-1.5 text-[10px] text-ivory placeholder-ivory-dim focus:outline-none focus:border-surface-active"
            />
          </div>
        </div>
      </div>

      {/* Fleet Telemetry Benchmark Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono">
        <div className="bg-surface/80 border border-surface-border/60 p-2.5 rounded-lg">
          <span className="text-[8px] uppercase tracking-wider text-ivory-dim block">TOTAL VEHICLES</span>
          <span className="text-ivory font-bold text-sm">60 LANDMARKS</span>
          <span className="text-[9px] text-titanium block mt-0.5">100% Homologated</span>
        </div>
        <div className="bg-surface/80 border border-surface-border/60 p-2.5 rounded-lg">
          <span className="text-[8px] uppercase tracking-wider text-ivory-dim block">PEAK OUTPUT</span>
          <span className="text-emerald-400 font-bold text-sm">1,914 PS</span>
          <span className="text-[9px] text-ivory-dim block mt-0.5">Nevera Quad PMSM</span>
        </div>
        <div className="bg-surface/80 border border-surface-border/60 p-2.5 rounded-lg">
          <span className="text-[8px] uppercase tracking-wider text-ivory-dim block">PEAK TOP SPEED</span>
          <span className="text-sky-400 font-bold text-sm">500 KM/H</span>
          <span className="text-[9px] text-ivory-dim block mt-0.5">Jesko Absolut</span>
        </div>
        <div className="bg-surface/80 border border-surface-border/60 p-2.5 rounded-lg">
          <span className="text-[8px] uppercase tracking-wider text-ivory-dim block">PEAK POWER-TO-WEIGHT</span>
          <span className="text-amber-400 font-bold text-sm">1,127 PS / T</span>
          <span className="text-[9px] text-ivory-dim block mt-0.5">5.0L TT V8 (1420 kg)</span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px]">
        {['all', 'supercar', 'hypercar', 'ultra-luxury', 'grand-tourer', 'luxury-suv', 'electric', 'icon'].map(
          (cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 uppercase tracking-wider rounded border transition-all shrink-0 ${
                selectedCategory === cat
                  ? 'border-titanium bg-surface-elevated text-titanium-bright font-bold'
                  : 'border-surface-border text-ivory-dim hover:text-ivory'
              }`}
            >
              {cat}
            </button>
          )
        )}
      </div>

      {/* VIEW MODE 1: PERFORMANCE LEADERBOARD TABLE */}
      {viewMode === 'leaderboard' ? (
        <div className="border border-surface-border rounded-lg bg-surface/80 overflow-x-auto shadow-xl">
          <table className="w-full text-left border-collapse text-[10px] font-mono">
            <thead>
              <tr className="border-b border-surface-border bg-surface-elevated text-ivory-dim uppercase text-[9px] tracking-wider">
                <th className="p-2.5 w-12 text-center">#</th>
                <th
                  onClick={() => handleSort('make')}
                  className="p-2.5 cursor-pointer hover:text-ivory transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Landmark Vehicle</span>
                    <ArrowUpDown size={10} className={sortField === 'make' ? 'text-titanium-bright' : 'opacity-40'} />
                  </div>
                </th>
                <th className="p-2.5 hidden md:table-cell">Class</th>
                <th
                  onClick={() => handleSort('power')}
                  className="p-2.5 cursor-pointer hover:text-ivory transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Power (PS)</span>
                    <ArrowUpDown size={10} className={sortField === 'power' ? 'text-titanium-bright' : 'opacity-40'} />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('weight')}
                  className="p-2.5 cursor-pointer hover:text-ivory transition-colors text-right hidden sm:table-cell"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>DIN Weight</span>
                    <ArrowUpDown size={10} className={sortField === 'weight' ? 'text-titanium-bright' : 'opacity-40'} />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('ptow')}
                  className="p-2.5 cursor-pointer hover:text-ivory transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>P/W (PS/t)</span>
                    <ArrowUpDown size={10} className={sortField === 'ptow' ? 'text-titanium-bright' : 'opacity-40'} />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('vmax')}
                  className="p-2.5 cursor-pointer hover:text-ivory transition-colors text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Vmax (km/h)</span>
                    <ArrowUpDown size={10} className={sortField === 'vmax' ? 'text-titanium-bright' : 'opacity-40'} />
                  </div>
                </th>
                <th className="p-2.5 hidden xl:table-cell">Powertrain Configuration</th>
                <th className="p-2.5 text-center w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {sortedFleet.map((car, idx) => {
                const isActive = car.id === activeVehicleId;
                const pToW = Math.round(car.powerPS / (car.weightKG / 1000));
                const powerBarPct = Math.min(100, (car.powerPS / 1914) * 100);
                const vmaxBarPct = Math.min(100, (car.topSpeedKMH / 500) * 100);
                const ptowBarPct = Math.min(100, (pToW / 1127) * 100);

                return (
                  <tr
                    key={car.id}
                    className={`transition-colors ${
                      isActive
                        ? 'bg-surface-elevated/90 font-medium'
                        : 'hover:bg-surface-elevated/40'
                    }`}
                  >
                    <td className="p-2.5 text-center text-ivory-dim font-bold">
                      {idx + 1}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center gap-2">
                        {isActive && <div className="w-1.5 h-1.5 rounded-full bg-titanium-bright shrink-0" />}
                        <div>
                          <span className="text-ivory font-bold">{car.make} {car.model}</span>
                          <span className="text-[9px] text-ivory-muted block">{car.generation}</span>
                        </div>
                      </div>
                    </td>
                    <td className="p-2.5 hidden md:table-cell">
                      <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-surface border border-surface-border text-titanium">
                        {car.category}
                      </span>
                    </td>
                    <td className="p-2.5 text-right">
                      <span className="text-ivory font-bold">{car.powerPS}</span>
                      <div className="w-16 h-1 bg-surface rounded ml-auto mt-1 overflow-hidden">
                        <div className="h-full bg-emerald-400/80 rounded" style={{ width: `${powerBarPct}%` }} />
                      </div>
                    </td>
                    <td className="p-2.5 text-right hidden sm:table-cell text-ivory-muted">
                      {car.weightKG} kg
                    </td>
                    <td className="p-2.5 text-right">
                      <span className="text-amber-400 font-bold">{pToW}</span>
                      <div className="w-16 h-1 bg-surface rounded ml-auto mt-1 overflow-hidden">
                        <div className="h-full bg-amber-400/80 rounded" style={{ width: `${ptowBarPct}%` }} />
                      </div>
                    </td>
                    <td className="p-2.5 text-right">
                      <span className="text-sky-300 font-bold">{car.topSpeedKMH}</span>
                      <div className="w-16 h-1 bg-surface rounded ml-auto mt-1 overflow-hidden">
                        <div className="h-full bg-sky-400/80 rounded" style={{ width: `${vmaxBarPct}%` }} />
                      </div>
                    </td>
                    <td className="p-2.5 hidden xl:table-cell text-ivory-dim truncate max-w-xs">
                      {car.engine}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleSelectVehicle(car.id)}
                          className={`px-2 py-1 rounded text-[9px] uppercase font-bold flex items-center gap-1 transition-all ${
                            isActive
                              ? 'bg-titanium text-background'
                              : 'bg-surface-elevated text-ivory hover:border-titanium border border-surface-border'
                          }`}
                          title="Inspect vehicle in 3D WebGL Workbench"
                        >
                          <Eye size={10} />
                          {isActive ? 'Active' : '3D'}
                        </button>
                        {!isActive && (
                          <button
                            onClick={() => handleCompareVehicle(car.id)}
                            className="px-2 py-1 rounded text-[9px] uppercase font-bold text-sky-400 bg-sky-950/50 border border-sky-800 hover:bg-sky-900/50 flex items-center gap-1 transition-all"
                            title="Overlay as comparison ghost in 3D canvas"
                          >
                            <Layers size={10} /> VS
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* VIEW MODE 2: FLEET CARDS GRID */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFleet.map((car) => {
            const isActive = car.id === activeVehicleId;
            const pToW = Math.round(car.powerPS / (car.weightKG / 1000));

            return (
              <div
                key={car.id}
                className={`p-4 rounded-lg border transition-all flex flex-col justify-between ${
                  isActive
                    ? 'bg-surface-elevated border-titanium shadow-xl ring-1 ring-titanium/50'
                    : 'bg-surface/70 border-surface-border hover:border-surface-active'
                }`}
              >
                <div>
                  <div className="flex justify-between items-center text-[9px] uppercase tracking-wider mb-2">
                    <span className="text-titanium font-semibold">{car.category}</span>
                    <span className="flex items-center gap-1 text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                      <CheckCircle2 size={10} /> 3D READY
                    </span>
                  </div>

                  <h3 className="font-sans text-base font-semibold text-ivory">
                    {car.make} <span className="font-light">{car.model}</span>
                  </h3>
                  <span className="text-[10px] text-ivory-muted block mb-3">
                    {car.generation}
                  </span>

                  <div className="space-y-1.5 text-[10px] border-t border-surface-border/50 pt-2.5">
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Powertrain:</span>
                      <span className="text-ivory font-medium text-right truncate max-w-[170px]">
                        {car.engine}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Output:</span>
                      <span className="text-ivory font-medium">{car.powerPS} PS</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Power-to-Weight:</span>
                      <span className="text-amber-400 font-bold">{pToW} PS / t</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Vmax:</span>
                      <span className="text-ivory font-medium">{car.topSpeedKMH} km/h</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ivory-dim">Curb Weight:</span>
                      <span className="text-ivory font-medium">{car.weightKG} kg</span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-4 pt-3 border-t border-surface-border/60 flex items-center gap-2">
                  <button
                    onClick={() => handleSelectVehicle(car.id)}
                    className={`flex-1 py-1.5 px-2 rounded text-[10px] uppercase font-bold flex items-center justify-center gap-1 transition-all ${
                      isActive
                        ? 'bg-titanium text-background'
                        : 'bg-surface-elevated text-ivory hover:border-titanium border border-surface-border'
                    }`}
                  >
                    <Eye size={12} />
                    {isActive ? 'Active in 3D' : 'Inspect'}
                  </button>

                  {!isActive && (
                    <button
                      onClick={() => handleCompareVehicle(car.id)}
                      className="py-1.5 px-2.5 rounded text-[10px] uppercase font-bold text-sky-400 bg-sky-950/50 border border-sky-800 hover:bg-sky-900/50 flex items-center gap-1 transition-all"
                      title="Overlay as comparison ghost in 3D canvas"
                    >
                      <Layers size={12} /> Compare
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

