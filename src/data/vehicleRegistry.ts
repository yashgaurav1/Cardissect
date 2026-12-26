import porsche911 from './vehicles/porsche-911-gt3-rs-992.json';
import bugattiChiron from './vehicles/bugatti-chiron-super-sport.json';
import rimacNevera from './vehicles/rimac-nevera.json';
import rollsRoycePhantom from './vehicles/rolls-royce-phantom-viii.json';
import koenigseggJesko from './vehicles/koenigsegg-jesko.json';
import ferrariSF90 from './vehicles/ferrari-sf90-stradale.json';
import lamborghiniRevuelto from './vehicles/lamborghini-revuelto.json';
import mclaren750s from './vehicles/mclaren-750s.json';
import paganiUtopia from './vehicles/pagani-utopia.json';
import rollsRoyceSpectre from './vehicles/rolls-royce-spectre.json';
import bentleyContinental from './vehicles/bentley-continental-gt-speed.json';
import maybachS680 from './vehicles/mercedes-maybach-s-680.json';
import bugattiTourbillon from './vehicles/bugatti-tourbillon.json';
import ferrariF80 from './vehicles/ferrari-f80.json';
import mclarenW1 from './vehicles/mclaren-w1.json';
import porsche918 from './vehicles/porsche-918-spyder.json';
import mclarenF1 from './vehicles/mclaren-f1.json';
import ferrariF40 from './vehicles/ferrari-f40.json';
import porscheCarreraGT from './vehicles/porsche-carrera-gt.json';
import bugattiVeyron from './vehicles/bugatti-veyron-16-4.json';
import ferrariLaFerrari from './vehicles/ferrari-laferrari.json';
import mclarenP1 from './vehicles/mclaren-p1.json';
import astonMartinValkyrie from './vehicles/aston-martin-valkyrie.json';
import lexusLFA from './vehicles/lexus-lfa.json';
import amgOne from './vehicles/mercedes-amg-one.json';
import gordonMurrayT50 from './vehicles/gordon-murray-t50.json';
import fordGT from './vehicles/ford-gt-2017.json';
import corvetteZR1 from './vehicles/chevrolet-corvette-zr1-c8.json';
import mercedes300SL from './vehicles/mercedes-benz-300-sl.json';
import ferrari288GTO from './vehicles/ferrari-288-gto.json';
import lamborghiniMiura from './vehicles/lamborghini-miura-p400sv.json';
import porsche959 from './vehicles/porsche-959.json';
import jaguarXJ220 from './vehicles/jaguar-xj220.json';
import bugattiEB110 from './vehicles/bugatti-eb110-super-sport.json';
import paganiZondaCinque from './vehicles/pagani-zonda-cinque.json';
import astonMartinOne77 from './vehicles/aston-martin-one-77.json';
import ferrari296GTB from './vehicles/ferrari-296-gtb.json';
import ferrari12Cilindri from './vehicles/ferrari-12cilindri.json';
import mclarenArtura from './vehicles/mclaren-artura.json';
import maseratiMC20 from './vehicles/maserati-mc20.json';
import ferrari458Speciale from './vehicles/ferrari-458-speciale.json';
import lamborghiniHuracanSTO from './vehicles/lamborghini-huracan-sto.json';
import porsche911GT3RS40 from './vehicles/porsche-911-gt3-rs-4-0-997.json';
import mclaren675LT from './vehicles/mclaren-675lt.json';
import porscheTaycanTurboGT from './vehicles/porsche-taycan-turbo-gt.json';
import paganiHuayraBC from './vehicles/pagani-huayra-bc.json';
import astonMartinVanquish2025 from './vehicles/aston-martin-vanquish-2025.json';
import ferrariPurosangue from './vehicles/ferrari-purosangue.json';
import astonMartinDBX707 from './vehicles/aston-martin-dbx707.json';
import urusPerformante from './vehicles/lamborghini-urus-performante.json';
import flyingSpurSpeed from './vehicles/bentley-flying-spur-speed.json';
import amgSL63EPerf from './vehicles/mercedes-amg-sl-63-e-perf.json';
import fordGT40Mk2 from './vehicles/ford-gt40-mk2.json';
import porsche917K from './vehicles/porsche-917k.json';
import sauberMercedesC9 from './vehicles/sauber-mercedes-c9.json';
import mclarenF1GTR from './vehicles/mclaren-f1-gtr.json';
import porsche911GT1 from './vehicles/porsche-911-gt1-strassenversion.json';
import clkGTR from './vehicles/mercedes-benz-clk-gtr.json';
import r390GT1 from './vehicles/nissan-r390-gt1.json';
import gtOneTS020 from './vehicles/toyota-gt-one-ts020.json';
import { VehicleRecord } from '../types/vehicle';

export const VEHICLE_REGISTRY: Record<string, VehicleRecord> = {
  'porsche-911-gt3-rs-992': porsche911 as unknown as VehicleRecord,
  'bugatti-chiron-super-sport': bugattiChiron as unknown as VehicleRecord,
  'rimac-nevera': rimacNevera as unknown as VehicleRecord,
  'rolls-royce-phantom-viii': rollsRoycePhantom as unknown as VehicleRecord,
  'koenigsegg-jesko': koenigseggJesko as unknown as VehicleRecord,
  'ferrari-sf90-stradale': ferrariSF90 as unknown as VehicleRecord,
  'lamborghini-revuelto': lamborghiniRevuelto as unknown as VehicleRecord,
  'mclaren-750s': mclaren750s as unknown as VehicleRecord,
  'pagani-utopia': paganiUtopia as unknown as VehicleRecord,
  'rolls-royce-spectre': rollsRoyceSpectre as unknown as VehicleRecord,
  'bentley-continental-gt-speed': bentleyContinental as unknown as VehicleRecord,
  'mercedes-maybach-s-680': maybachS680 as unknown as VehicleRecord,
  'bugatti-tourbillon': bugattiTourbillon as unknown as VehicleRecord,
  'ferrari-f80': ferrariF80 as unknown as VehicleRecord,
  'mclaren-w1': mclarenW1 as unknown as VehicleRecord,
  'porsche-918-spyder': porsche918 as unknown as VehicleRecord,
  'mclaren-f1': mclarenF1 as unknown as VehicleRecord,
  'ferrari-f40': ferrariF40 as unknown as VehicleRecord,
  'porsche-carrera-gt': porscheCarreraGT as unknown as VehicleRecord,
  'bugatti-veyron-16-4': bugattiVeyron as unknown as VehicleRecord,
  'ferrari-laferrari': ferrariLaFerrari as unknown as VehicleRecord,
  'mclaren-p1': mclarenP1 as unknown as VehicleRecord,
  'aston-martin-valkyrie': astonMartinValkyrie as unknown as VehicleRecord,
  'lexus-lfa': lexusLFA as unknown as VehicleRecord,
  'mercedes-amg-one': amgOne as unknown as VehicleRecord,
  'gordon-murray-t50': gordonMurrayT50 as unknown as VehicleRecord,
  'ford-gt-2017': fordGT as unknown as VehicleRecord,
  'chevrolet-corvette-zr1-c8': corvetteZR1 as unknown as VehicleRecord,
  'mercedes-benz-300-sl': mercedes300SL as unknown as VehicleRecord,
  'ferrari-288-gto': ferrari288GTO as unknown as VehicleRecord,
  'lamborghini-miura-p400sv': lamborghiniMiura as unknown as VehicleRecord,
  'porsche-959': porsche959 as unknown as VehicleRecord,
  'jaguar-xj220': jaguarXJ220 as unknown as VehicleRecord,
  'bugatti-eb110-super-sport': bugattiEB110 as unknown as VehicleRecord,
  'pagani-zonda-cinque': paganiZondaCinque as unknown as VehicleRecord,
  'aston-martin-one-77': astonMartinOne77 as unknown as VehicleRecord,
  'ferrari-296-gtb': ferrari296GTB as unknown as VehicleRecord,
  'ferrari-12cilindri': ferrari12Cilindri as unknown as VehicleRecord,
  'mclaren-artura': mclarenArtura as unknown as VehicleRecord,
  'maserati-mc20': maseratiMC20 as unknown as VehicleRecord,
  'ferrari-458-speciale': ferrari458Speciale as unknown as VehicleRecord,
  'lamborghini-huracan-sto': lamborghiniHuracanSTO as unknown as VehicleRecord,
  'porsche-911-gt3-rs-4-0-997': porsche911GT3RS40 as unknown as VehicleRecord,
  'mclaren-675lt': mclaren675LT as unknown as VehicleRecord,
  'porsche-taycan-turbo-gt': porscheTaycanTurboGT as unknown as VehicleRecord,
  'pagani-huayra-bc': paganiHuayraBC as unknown as VehicleRecord,
  'aston-martin-vanquish-2025': astonMartinVanquish2025 as unknown as VehicleRecord,
  'ferrari-purosangue': ferrariPurosangue as unknown as VehicleRecord,
  'aston-martin-dbx707': astonMartinDBX707 as unknown as VehicleRecord,
  'lamborghini-urus-performante': urusPerformante as unknown as VehicleRecord,
  'bentley-flying-spur-speed': flyingSpurSpeed as unknown as VehicleRecord,
  'mercedes-amg-sl-63-e-perf': amgSL63EPerf as unknown as VehicleRecord,
  'ford-gt40-mk2': fordGT40Mk2 as unknown as VehicleRecord,
  'porsche-917k': porsche917K as unknown as VehicleRecord,
  'sauber-mercedes-c9': sauberMercedesC9 as unknown as VehicleRecord,
  'mclaren-f1-gtr': mclarenF1GTR as unknown as VehicleRecord,
  'porsche-911-gt1-strassenversion': porsche911GT1 as unknown as VehicleRecord,
  'mercedes-benz-clk-gtr': clkGTR as unknown as VehicleRecord,
  'nissan-r390-gt1': r390GT1 as unknown as VehicleRecord,
  'toyota-gt-one-ts020': gtOneTS020 as unknown as VehicleRecord,
};

// STEP-1 FOCUS FLAG: restricts the UI to the 911 until body quality is proven.
// All 60 data files remain on disk. Flip to false to restore the full fleet.
export const STEP1_SINGLE_CAR_MODE = true;
export const STEP1_FOCUS_ID = 'porsche-911-gt3-rs-992';

export function getVehicleData(id: string): VehicleRecord {
  return VEHICLE_REGISTRY[id] || (porsche911 as unknown as VehicleRecord);
}

export function getAllVehicles(): VehicleRecord[] {
  return Object.values(VEHICLE_REGISTRY);
}
