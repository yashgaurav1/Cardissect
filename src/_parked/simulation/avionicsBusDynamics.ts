/**
 * avionicsBusDynamics.ts
 *
 * Global Automobile Dissection Coding System (ADS-2026 Chapter 70 - Electrical & Avionics)
 * High-revving benchmark vehicle: Porsche 911 GT3 RS (992)
 *
 * Implements deterministic calculation of:
 * 1. Zonal domain controller network topology & bus multiplexing (Ethernet, CAN-FD, FlexRay, LIN).
 * 2. Wiring harness physical routing, conductor copper mass & propagation delay.
 * 3. Bus throughput, bandwidth utilization (%), message scheduling & frame latency.
 * 4. Signal integrity, bit error rate (BER) & EMI noise floor attenuation.
 * 5. 48V/12V dual-voltage power distribution, DC-DC converter efficiency & quiescent draw.
 */

export interface AvionicsInputState {
  engineRPM: number;               // Current engine speed [0 to 9200 RPM]
  vehicleSpeedKmh: number;         // Vehicle longitudinal speed [0 to 350 km/h]
  lateralG: number;                // Cornering acceleration [0 to 1.8 G]
  telemetryStreamActive: boolean;  // High-rate 100Hz live telemetry logging
  diagnosticSessionActive: boolean;// UDS DoIP (ISO 14229) flashing / diagnostic dump
  operatingProfile?: 'track_telemetry' | 'launch_sync' | 'diagnostic_scan' | 'highway_cruise' | 'low_power_sleep';
}

export interface DomainControllerSpec {
  controllerId: string;
  name: string;
  processorSpec: string;
  operatingVoltageV: number;
  currentDrawAmps: number;
  powerConsumptionWatts: number;
  busInterfaces: string[];
  messageTransmitRateHz: number;
  temperatureC: number;
}

export interface BusChannelMetrics {
  busType: 'Ethernet_1000BASE_T1' | 'CAN_FD_5M' | 'FlexRay_10M' | 'LIN_Sub_Bus';
  name: string;
  nominalBandwidthMbps: number;
  activePayloadKbps: number;
  busUtilizationPct: number;
  frameLatencyMs: number;
  bitErrorRate: number;
  packetLossPct: number;
}

export interface AvionicsDynoPoint {
  busLoadPct: number;
  frameLatencyMs: number;
  throughputKbps: number;
  harnessPowerLossWatts: number;
  signalToNoiseRatioDb: number;
}

export interface AvionicsCalculationResult {
  // Network Throughput & Latency
  totalNetworkThroughputMbps: number;
  averageBusLatencyMs: number;
  peakBusUtilizationPct: number;
  busChannels: BusChannelMetrics[];

  // Zonal Controllers & Computing
  domainControllers: DomainControllerSpec[];
  totalComputePowerWatts: number;

  // Physical Wiring Harness Metrics
  conventionalHarnessLengthM: number;
  zonalHarnessLengthM: number;
  harnessLengthReductionPct: number;
  harnessCopperMassKg: number;
  harnessMassSavingKg: number;
  signalPropagationDelayNs: number;

  // Power Distribution & DC-DC Efficiency
  mainBatteryVoltageV: number;
  auxiliary48VRailVoltageV: number;
  dcDcConverterEfficiencyPct: number;
  dcDcOutputPowerWatts: number;
  totalQuiescentCurrentMa: number;
  pduSolidStateFuseStatus: 'NORMAL' | 'WARN_PEAK' | 'OVERLOAD';

  // Dyno sweep for visual charts
  dynoSweep: AvionicsDynoPoint[];
}

export const AVIONICS_CONSTANTS = {
  // Conventional vs Zonal Harness benchmark for 992 GT3 RS
  conventionalHarnessLengthM: 2840,
  zonalHarnessLengthM: 1420,
  conductorDensityKgPerKm: 17.5,      // Automotive thin-wall FLRY copper conductor
  propagationSpeedNsPerM: 5.2,        // ~0.64c dielectric velocity factor

  // Bus nominal bandwidth limits
  bandwidthEthernetMbps: 1000.0,
  bandwidthCanFdMbps: 5.0,
  bandwidthFlexRayMbps: 10.0,
  bandwidthLinKbps: 19.2,

  // DC-DC converter & rails
  starterBatteryNominalV: 12.8,       // Lightweight 12V LiFePO4 motorsport battery
  rail48VNominalV: 48.2,              // 48V rail for active aero & steering actuators
  dcDcRatedPowerW: 4800,
  baseQuiescentCurrentMa: 14.5,       // Parasitic draw in sleep
};

export const AVIONICS_PRESETS = [
  {
    id: 'track_telemetry',
    name: 'High-G Track Telemetry Burst (100Hz Sensor Stream)',
    description: 'Nordschleife hot lap at 1.45G; 100Hz inertial, tire temp, strain gauges, and high CAN-FD load.',
    state: {
      engineRPM: 8500,
      vehicleSpeedKmh: 240,
      lateralG: 1.45,
      telemetryStreamActive: true,
      diagnosticSessionActive: false,
      operatingProfile: 'track_telemetry' as const,
    },
  },
  {
    id: 'launch_sync',
    name: 'Launch Control Sync Pulse (Zero-Jitter Engine/DCT Gate)',
    description: 'Standing launch sequence; microsecond-level synchronization between PDC, TC, and PDK transaxle.',
    state: {
      engineRPM: 6500,
      vehicleSpeedKmh: 0,
      lateralG: 0.05,
      telemetryStreamActive: true,
      diagnosticSessionActive: false,
      operatingProfile: 'launch_sync' as const,
    },
  },
  {
    id: 'diagnostic_scan',
    name: 'Pit Lane Diagnostic Scan (DoIP ISO 14229 Data Dump)',
    description: 'High-speed 1Gbps Ethernet flash and ECU event log extraction in pit lane.',
    state: {
      engineRPM: 1200,
      vehicleSpeedKmh: 0,
      lateralG: 0.0,
      telemetryStreamActive: false,
      diagnosticSessionActive: true,
      operatingProfile: 'diagnostic_scan' as const,
    },
  },
  {
    id: 'highway_cruise',
    name: 'Highway Stability & Sensor Fusion Cruise',
    description: '140 km/h autobahn run; balanced bus utilization with chassis stability monitoring.',
    state: {
      engineRPM: 2800,
      vehicleSpeedKmh: 140,
      lateralG: 0.15,
      telemetryStreamActive: false,
      diagnosticSessionActive: false,
      operatingProfile: 'highway_cruise' as const,
    },
  },
  {
    id: 'low_power_sleep',
    name: 'Low-Power Standby & Selective CAN Wake-Up',
    description: 'Vehicle parked in paddock; quiescent current <15mA, sleep mode with keyless polling.',
    state: {
      engineRPM: 0,
      vehicleSpeedKmh: 0,
      lateralG: 0.0,
      telemetryStreamActive: false,
      diagnosticSessionActive: false,
      operatingProfile: 'low_power_sleep' as const,
    },
  },
];

/**
 * Calculates deterministic avionics bus multiplexing, wiring harness metrics & power distribution.
 */
export function calculateAvionicsDynamics(input: AvionicsInputState): AvionicsCalculationResult {
  const rpm = Math.max(0, Math.min(9200, input.engineRPM));
  const speedKmh = Math.max(0, Math.min(350, input.vehicleSpeedKmh));
  const lateralG = Math.max(0, Math.min(2.0, input.lateralG));
  const isTelemetry = input.telemetryStreamActive;
  const isDiag = input.diagnosticSessionActive;
  const isSleep = input.operatingProfile === 'low_power_sleep';

  // 1. Zonal Harness Physical Metrics
  const convLength = AVIONICS_CONSTANTS.conventionalHarnessLengthM;
  const zonalLength = AVIONICS_CONSTANTS.zonalHarnessLengthM;
  const harnessLengthReductionPct = Number((((convLength - zonalLength) / convLength) * 100).toFixed(1));
  const harnessCopperMassKg = Number(((zonalLength / 1000) * AVIONICS_CONSTANTS.conductorDensityKgPerKm).toFixed(1)); // 24.8 kg
  const conventionalMassKg = Number(((convLength / 1000) * AVIONICS_CONSTANTS.conductorDensityKgPerKm).toFixed(1)); // 49.7 kg
  const harnessMassSavingKg = Number((conventionalMassKg - harnessCopperMassKg).toFixed(1));
  const signalPropagationDelayNs = Number((zonalLength * AVIONICS_CONSTANTS.propagationSpeedNsPerM * 0.001 * 10).toFixed(1)); // ~73.8 ns across vehicle length

  // 2. Domain Controllers Computing Load & Power
  const pcmTemp = isSleep ? 24 : Math.round(42 + (rpm / 9000) * 36);
  const vdmTemp = isSleep ? 24 : Math.round(38 + lateralG * 18);
  const ccgTemp = isSleep ? 23 : (isDiag ? 65 : 48);

  const domainControllers: DomainControllerSpec[] = [
    {
      controllerId: 'CCG-01',
      name: 'Central Compute Gateway & Zonal Hub',
      processorSpec: 'Quad ARM Cortex-A78AE + Dual R52 Lockstep',
      operatingVoltageV: 12.6,
      currentDrawAmps: isSleep ? 0.005 : (isDiag ? 14.5 : 8.2),
      powerConsumptionWatts: isSleep ? 0.06 : Number(((isDiag ? 14.5 : 8.2) * 12.6).toFixed(1)),
      busInterfaces: ['1000BASE-T1', 'CAN-FD', 'FlexRay'],
      messageTransmitRateHz: isSleep ? 1 : (isDiag ? 2500 : 1000),
      temperatureC: ccgTemp,
    },
    {
      controllerId: 'PDC-02',
      name: 'Powertrain Domain Controller (DME/PDK)',
      processorSpec: 'TriCore AURIX TC397 300MHz Multi-Core',
      operatingVoltageV: 12.8,
      currentDrawAmps: isSleep ? 0.002 : Number((4.5 + (rpm / 9000) * 8.5).toFixed(2)),
      powerConsumptionWatts: isSleep ? 0.03 : Number(((4.5 + (rpm / 9000) * 8.5) * 12.8).toFixed(1)),
      busInterfaces: ['CAN-FD', 'FlexRay'],
      messageTransmitRateHz: isSleep ? 0 : Math.round(200 + (rpm / 9000) * 800),
      temperatureC: pcmTemp,
    },
    {
      controllerId: 'CCU-03',
      name: 'Chassis Control Unit (PASM / 4WS / EPAS)',
      processorSpec: 'Dual ARM Cortex-R5F Real-Time Vector Core',
      operatingVoltageV: 12.7,
      currentDrawAmps: isSleep ? 0.002 : Number((3.8 + lateralG * 9.2).toFixed(2)),
      powerConsumptionWatts: isSleep ? 0.02 : Number(((3.8 + lateralG * 9.2) * 12.7).toFixed(1)),
      busInterfaces: ['FlexRay', 'CAN-FD'],
      messageTransmitRateHz: isSleep ? 0 : 500,
      temperatureC: vdmTemp,
    },
    {
      controllerId: 'CID-04',
      name: 'Cockpit Infotainment & Digital Cluster',
      processorSpec: 'Hexa-Core GPU SoC 60fps Display Pipeline',
      operatingVoltageV: 12.5,
      currentDrawAmps: isSleep ? 0.003 : 6.4,
      powerConsumptionWatts: isSleep ? 0.04 : 80.0,
      busInterfaces: ['1000BASE-T1', 'CAN-FD'],
      messageTransmitRateHz: isSleep ? 0 : 60,
      temperatureC: isSleep ? 22 : 44,
    },
    {
      controllerId: 'PDU-05',
      name: 'Smart Solid-State Power Distribution Unit',
      processorSpec: 'e-Fuse MOSFET Array + 48V/12V DC-DC Controller',
      operatingVoltageV: 12.8,
      currentDrawAmps: isSleep ? 0.002 : 3.1,
      powerConsumptionWatts: isSleep ? 0.02 : 39.7,
      busInterfaces: ['CAN-FD', 'LIN'],
      messageTransmitRateHz: isSleep ? 1 : 100,
      temperatureC: isSleep ? 23 : 36,
    },
  ];

  const totalComputePowerWatts = Number(
    domainControllers.reduce((sum, d) => sum + d.powerConsumptionWatts, 0).toFixed(1)
  );

  // 3. Multi-Protocol Bus Metrics
  // Ethernet: backbone data dump or video/DoIP
  const ethKbps = isSleep ? 0 : (isDiag ? 820000 : (isTelemetry ? 120000 : 45000));
  const ethUtil = Number(((ethKbps / (AVIONICS_CONSTANTS.bandwidthEthernetMbps * 1000)) * 100).toFixed(2));
  const ethLatency = isSleep ? 0 : Number((0.65 + (ethUtil / 100) * 1.2).toFixed(2));

  // CAN-FD 5M: powertrain, chassis telemetry
  const canFdKbps = isSleep ? 8 : (isTelemetry ? 3950 : 2100);
  const canFdUtil = Number(((canFdKbps / (AVIONICS_CONSTANTS.bandwidthCanFdMbps * 1000)) * 100).toFixed(1));
  const canFdLatency = isSleep ? 15.0 : Number((1.2 + (canFdUtil / 100) * 3.5).toFixed(2));

  // FlexRay 10M: fault-tolerant deterministic steering/braking
  const flexRayKbps = isSleep ? 0 : (speedKmh > 50 ? 5600 : 2800);
  const flexRayUtil = Number(((flexRayKbps / (AVIONICS_CONSTANTS.bandwidthFlexRayMbps * 1000)) * 100).toFixed(1));
  const flexRayLatency = 1.0; // Deterministic static cycle

  // LIN Sub-Bus: Body sensors, mirrors, lighting
  const linKbps = isSleep ? 0.5 : 14.2;
  const linUtil = Number(((linKbps / AVIONICS_CONSTANTS.bandwidthLinKbps) * 100).toFixed(1));
  const linLatency = isSleep ? 50 : 22.0;

  const busChannels: BusChannelMetrics[] = [
    {
      busType: 'Ethernet_1000BASE_T1',
      name: 'Gigabit Automotive Ethernet (Backbone)',
      nominalBandwidthMbps: AVIONICS_CONSTANTS.bandwidthEthernetMbps,
      activePayloadKbps: ethKbps,
      busUtilizationPct: ethUtil,
      frameLatencyMs: ethLatency,
      bitErrorRate: 1e-12,
      packetLossPct: 0.0,
    },
    {
      busType: 'CAN_FD_5M',
      name: 'High-Speed CAN-FD (Powertrain & Sensors)',
      nominalBandwidthMbps: AVIONICS_CONSTANTS.bandwidthCanFdMbps,
      activePayloadKbps: canFdKbps,
      busUtilizationPct: canFdUtil,
      frameLatencyMs: canFdLatency,
      bitErrorRate: 1e-9,
      packetLossPct: canFdUtil > 80 ? 0.02 : 0.0,
    },
    {
      busType: 'FlexRay_10M',
      name: 'Time-Triggered FlexRay (Chassis By-Wire)',
      nominalBandwidthMbps: AVIONICS_CONSTANTS.bandwidthFlexRayMbps,
      activePayloadKbps: flexRayKbps,
      busUtilizationPct: flexRayUtil,
      frameLatencyMs: flexRayLatency,
      bitErrorRate: 1e-11,
      packetLossPct: 0.0,
    },
    {
      busType: 'LIN_Sub_Bus',
      name: 'Local Interconnect Sub-Bus (Cabin & Body)',
      nominalBandwidthMbps: AVIONICS_CONSTANTS.bandwidthLinKbps / 1000,
      activePayloadKbps: linKbps,
      busUtilizationPct: linUtil,
      frameLatencyMs: linLatency,
      bitErrorRate: 1e-8,
      packetLossPct: 0.0,
    },
  ];

  const totalNetworkThroughputMbps = Number(
    ((ethKbps + canFdKbps + flexRayKbps + linKbps) / 1000).toFixed(2)
  );
  const averageBusLatencyMs = Number(
    (busChannels.reduce((sum, b) => sum + b.frameLatencyMs, 0) / busChannels.length).toFixed(2)
  );
  const peakBusUtilizationPct = Math.max(...busChannels.map((b) => b.busUtilizationPct));

  // 4. Power Distribution & 48V/12V DC-DC Efficiency
  const mainBatteryVoltageV = isSleep ? 12.8 : Number((13.8 - (totalComputePowerWatts / 2500)).toFixed(2));
  const auxiliary48VRailVoltageV = isSleep ? 48.0 : Number((48.4 - (lateralG * 1.2)).toFixed(2));
  const dcDcConverterEfficiencyPct = isSleep ? 98.5 : Number((96.8 - (totalComputePowerWatts / 5000)).toFixed(1));
  const dcDcOutputPowerWatts = Number((totalComputePowerWatts * 1.25).toFixed(1));
  const totalQuiescentCurrentMa = isSleep
    ? AVIONICS_CONSTANTS.baseQuiescentCurrentMa
    : Number((totalComputePowerWatts / mainBatteryVoltageV * 1000).toFixed(0));

  const pduSolidStateFuseStatus: 'NORMAL' | 'WARN_PEAK' | 'OVERLOAD' =
    peakBusUtilizationPct > 85 || totalComputePowerWatts > 450
      ? 'WARN_PEAK'
      : 'NORMAL';

  // 5. Dyno Sweep across network load levels (0% to 100%)
  const dynoSweep: AvionicsDynoPoint[] = [];
  for (let load = 5; load <= 100; load += 5) {
    const sweepThroughput = (load / 100) * 1200000; // up to 1.2 Gbps
    const sweepLatency = 0.5 + Math.pow(load / 100, 2.5) * 6.5; // exponential queuing delay at saturation
    const sweepLossWatts = (load / 100) * 42.0;
    const sweepSnr = Math.max(18, 52 - (load / 100) * 22);

    dynoSweep.push({
      busLoadPct: load,
      frameLatencyMs: Number(sweepLatency.toFixed(2)),
      throughputKbps: Number(sweepThroughput.toFixed(0)),
      harnessPowerLossWatts: Number(sweepLossWatts.toFixed(1)),
      signalToNoiseRatioDb: Number(sweepSnr.toFixed(1)),
    });
  }

  return {
    totalNetworkThroughputMbps,
    averageBusLatencyMs,
    peakBusUtilizationPct,
    busChannels,
    domainControllers,
    totalComputePowerWatts,
    conventionalHarnessLengthM: convLength,
    zonalHarnessLengthM: zonalLength,
    harnessLengthReductionPct,
    harnessCopperMassKg,
    harnessMassSavingKg,
    signalPropagationDelayNs,
    mainBatteryVoltageV,
    auxiliary48VRailVoltageV,
    dcDcConverterEfficiencyPct,
    dcDcOutputPowerWatts,
    totalQuiescentCurrentMa,
    pduSolidStateFuseStatus,
    dynoSweep,
  };
}
