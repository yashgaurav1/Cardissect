import * as THREE from 'three';
import {
  chamferedShaft,
  corrugatedCore,
  extrudeProfile,
  radiatorFrame,
  roundedRectShape,
  tubeThrough,
} from './parametricShapes';
import type { ChassisLayout } from './chassisLayout';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface ElectronicsHVACGeos {
  battery12v: THREE.BufferGeometry;
  ecuBox: THREE.BufferGeometry;
  tcuBox: THREE.BufferGeometry;
  bcmBox: THREE.BufferGeometry;
  dynamicsController: THREE.BufferGeometry;
  fuseBox: THREE.BufferGeometry;
  tunnelHarness: THREE.BufferGeometry;
  engineHarness: THREE.BufferGeometry;
  headlightModule: THREE.BufferGeometry;
  taillightBar: THREE.BufferGeometry;
  clusterDisplay: THREE.BufferGeometry;
  pcmDisplay: THREE.BufferGeometry;
  rotaryDials: THREE.BufferGeometry;
  lambdaSensor: THREE.BufferGeometry;
  crankSensor: THREE.BufferGeometry;
  imuSensor: THREE.BufferGeometry;
  acCondenserFrame: THREE.BufferGeometry;
  acCondenserCore: THREE.BufferGeometry;
  blowerFan: THREE.BufferGeometry;
  evaporatorCore: THREE.BufferGeometry;
  filterHousing: THREE.BufferGeometry;
  airDucts: THREE.BufferGeometry;
}

export function buildElectronicsHVACGeometries(layout: ChassisLayout): ElectronicsHVACGeos {
  const fz = layout.frontAxleZ;
  const rz = layout.rearAxleZ;
  const eng = layout.engineOrigin;

  // 12V LiFePO4 lightweight battery
  const battery12v = extrudeProfile(roundedRectShape(0.24, 0.16, 0.015), 0.18, 0.005);

  // Control units (billet aluminum finned cases)
  const ecuBox = extrudeProfile(roundedRectShape(0.22, 0.18, 0.012), 0.045, 0.004);
  const tcuBox = extrudeProfile(roundedRectShape(0.18, 0.15, 0.012), 0.038, 0.004);
  const bcmBox = extrudeProfile(roundedRectShape(0.16, 0.14, 0.01), 0.035, 0.003);
  const dynamicsController = extrudeProfile(roundedRectShape(0.14, 0.12, 0.01), 0.03, 0.003);
  const fuseBox = extrudeProfile(roundedRectShape(0.18, 0.12, 0.015), 0.08, 0.004);

  // Main tunnel wiring harness (Raychem DR-25 loom routing)
  const tunnelHarness = tubeThrough(
    [
      v(-0.15, 0.42, fz + 0.35),
      v(-0.06, 0.28, fz + 0.5),
      v(0, 0.26, 0),
      v(0, 0.28, rz - 0.45),
      v(-0.18, 0.45, rz - 0.1),
    ],
    0.012,
    32,
    8
  );

  // Engine bay wiring harness loom
  const engineHarness = tubeThrough(
    [
      v(-0.18, 0.45, rz - 0.1),
      v(0, eng[1] + 0.22, eng[2]),
      v(0.24, eng[1] + 0.18, eng[2] - 0.1),
      v(-0.24, eng[1] + 0.18, eng[2] - 0.1),
    ],
    0.008,
    24,
    6
  );

  // Matrix LED headlight module (aerodynamic bezel & projector lenses)
  const headlightShape = roundedRectShape(0.32, 0.18, 0.04);
  const headlightModule = extrudeProfile(headlightShape, 0.2, 0.008, 16);

  // Seamless OLED taillight lightbar with twin vertical mounting stays grounded to the rear frame rails
  const taillightShape = roundedRectShape(1.42, 0.05, 0.015);
  const taillightBar = extrudeProfile(taillightShape, 0.06, 0.004, 16);
  const stayL = chamferedShaft(0.012, 0.44, 0.002, 10);
  stayL.translate(-0.46, -0.22, -0.06);
  const stayR = chamferedShaft(0.012, 0.44, 0.002, 10);
  stayR.translate(0.46, -0.22, -0.06);
  const barN = taillightBar.index ? taillightBar.toNonIndexed() : taillightBar;
  const sLN = stayL.index ? stayL.toNonIndexed() : stayL;
  const sRN = stayR.index ? stayR.toNonIndexed() : stayR;
  const posArr = new Float32Array(
    barN.attributes.position.array.length + sLN.attributes.position.array.length + sRN.attributes.position.array.length
  );
  posArr.set(barN.attributes.position.array, 0);
  posArr.set(sLN.attributes.position.array, barN.attributes.position.array.length);
  posArr.set(sRN.attributes.position.array, barN.attributes.position.array.length + sLN.attributes.position.array.length);
  const taillightWithStays = new THREE.BufferGeometry();
  taillightWithStays.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  taillightWithStays.computeVertexNormals();
  taillightBar.dispose();
  stayL.dispose();
  stayR.dispose();

  // Dual 7-inch TFT digital instrument cluster
  const clusterShape = roundedRectShape(0.44, 0.14, 0.02);
  const clusterDisplay = extrudeProfile(clusterShape, 0.03, 0.003);

  // Central 10.9-inch PCM touchscreen
  const pcmShape = roundedRectShape(0.28, 0.16, 0.015);
  const pcmDisplay = extrudeProfile(pcmShape, 0.02, 0.002);

  // Steering wheel rotary dials (PASM, PTV, ESC, Drive Mode)
  const rotaryDials = chamferedShaft(0.016, 0.02, 0.002, 16);

  // Lambda oxygen sensor (pre-cat)
  const lambdaSensor = chamferedShaft(0.012, 0.06, 0.002, 12);

  // Crankshaft position sensor
  const crankSensor = chamferedShaft(0.009, 0.045, 0.001, 10);

  // 6-axis IMU acceleration sensor
  const imuSensor = extrudeProfile(roundedRectShape(0.045, 0.045, 0.005), 0.02, 0.002);

  // 85: HVAC condenser, blower, evaporator, pollen filter, ducts
  const acCondenserFrame = radiatorFrame(0.58, 0.3, 0.025);
  const acCondenserCore = corrugatedCore(0.54, 0.26, 0.022, 0.01);
  const blowerFan = chamferedShaft(0.09, 0.12, 0.008, 20);
  const evaporatorCore = extrudeProfile(roundedRectShape(0.26, 0.18, 0.01), 0.08, 0.004);
  const filterHousing = extrudeProfile(roundedRectShape(0.24, 0.14, 0.012), 0.06, 0.003);

  // Lightweight molded dashboard air distribution ducts
  const airDucts = tubeThrough(
    [
      v(-0.45, 0.72, fz + 0.8),
      v(-0.15, 0.68, fz + 0.85),
      v(0.15, 0.68, fz + 0.85),
      v(0.45, 0.72, fz + 0.8),
    ],
    0.025,
    20,
    8
  );

  return {
    battery12v,
    ecuBox,
    tcuBox,
    bcmBox,
    dynamicsController,
    fuseBox,
    tunnelHarness,
    engineHarness,
    headlightModule,
    taillightBar: taillightWithStays,
    clusterDisplay,
    pcmDisplay,
    rotaryDials,
    lambdaSensor,
    crankSensor,
    imuSensor,
    acCondenserFrame,
    acCondenserCore,
    blowerFan,
    evaporatorCore,
    filterHousing,
    airDucts,
  };
}
