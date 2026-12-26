import type { CameraPreset } from '../stores/uiStore';
import { buildPowerFlowTour } from './powerFlowBuilder';

export type TourId = 'power' | 'air' | 'braking' | 'aero';
export type FlowOverlayKey =
  | 'airflowParticles'
  | 'intakePath'
  | 'torquePath'
  | 'coolantCircuit'
  | 'exhaustPath'
  | 'brakingForces'
  | 'suspensionArrows';

export interface TourStep {
  title: string;
  system: string;
  keyword: string;
  /** Exact 3D node ID on the Porsche 911 GT3 RS (992) reference vehicle. */
  partId911?: string;
  /** Preferred camera preset when inspecting this step on the 911 reference vehicle. */
  cameraPreset911?: CameraPreset;
  overlay?: FlowOverlayKey;
  summary: string;
  engineering: string;
}

export interface GuidedTour {
  id: TourId;
  title: string;
  subtitle: string;
  steps: TourStep[];
}

export function getGuidedTour(id: string | null, hasEngine: boolean, vehicle: any | null = null): GuidedTour | null {
  if (!id) return null;
  if (id === 'power') {
    return buildPowerFlowTour(vehicle, hasEngine);
  }
  if (id === 'air') {
    if (hasEngine) {
      const asp = String(vehicle?.engine?.aspiration?.value ?? vehicle?.engine?.aspiration ?? '');
      const forced = /turbo/i.test(asp);
      return {
        id: 'air',
        title: forced ? 'Air, boost & exhaust path' : 'Naturally aspirated breathing path',
        subtitle: forced ? `${asp} intake & exhaust cycle` : 'Ambient intake to tailpipe cycle',
        steps: [
          ...(forced
            ? [{ title: 'Turbochargers & boost', system: '20', keyword: 'turbo', overlay: 'intakePath' as const, summary: 'Exhaust gas spins compressor wheels to pack denser air into the engine before cooling.', engineering: 'Exhaust enthalpy drives radial turbines; side-pod charge-air intercoolers drop compressor discharge temperature to guard knock margin.' }]
            : []),
          { title: 'Intake plenum', system: '20', keyword: 'plenum', overlay: 'airflowParticles', summary: 'Collects fresh incoming air and prepares it to feed every cylinder evenly.', engineering: 'Volume and acoustic tuning exploit Helmholtz resonance to flatten pressure pulses and raise volumetric efficiency.' },
          { title: 'Intake runners', system: '20', keyword: 'intake runner', overlay: 'airflowParticles', summary: 'Guides each cylinder’s share of fresh air down into the cylinder head port.', engineering: 'Runner length and taper govern ram-charging wave arrival against intake valve closing events.' },
          { title: 'Cylinder head', system: '20', keyword: 'head', overlay: 'airflowParticles', summary: 'Times valves, fuel injection, and ignition to burn the air-fuel charge cleanly.', engineering: 'Port swirl/tumble shapes flame speed and knock margin while valve curtain area caps high-RPM breathing.' },
          { title: 'Exhaust manifold', system: '20', keyword: 'manifold', overlay: 'exhaustPath', summary: 'Gathers blistering spent gases from each cylinder immediately after combustion.', engineering: 'Collector merging and primary length tune negative pressure waves to aid scavenging during valve overlap.' },
          { title: 'Catalytic converter', system: '35', keyword: 'catalytic', overlay: 'exhaustPath', summary: 'Reacts harmful exhaust gases inside a hot ceramic honeycomb to clean emissions.', engineering: 'Three-way platinum-group substrates oxidize CO/HC and reduce NOx near stoichiometric lambda windows.' },
          { title: 'Silencer & tailpipe', system: '35', keyword: 'tailpipe', overlay: 'exhaustPath', summary: 'Shapes exhaust sound volume and vents gases cleanly out behind the rear bumper.', engineering: 'Helmholtz cavities and absorptive chambers target resonant drone orders while limiting backpressure losses.' },
        ],
      };
    }
    return {
      id: 'air',
      title: 'Battery thermal management',
      subtitle: 'EV cooling loop',
      steps: [
        { title: 'Front radiator', system: '60', keyword: 'radiator', overlay: 'coolantCircuit', summary: 'Pulls heat out of circulating coolant using moving outside air.', engineering: 'Low-temperature fin-and-tube heat exchanger maintains margin for cell fast-charging and repeated peak discharge.' },
        { title: 'Cooling busbars', system: '25', keyword: 'busbar', overlay: 'coolantCircuit', summary: 'Balances temperature evenly across battery modules so every cell ages and performs together.', engineering: 'Thermal rails and liquid cold plates minimize module-to-module delta-T to prevent local derating.' },
        { title: 'Battery pack', system: '25', keyword: 'battery pack tray', overlay: 'coolantCircuit', summary: 'Holds stored energy within its ideal operating temperature band.', engineering: 'BMS continuously limits charge/discharge current envelopes against pack temperature and cell impedance.' },
      ],
    };
  }
  if (id === 'braking') {
    return {
      id: 'braking',
      title: 'Stopping & corner control',
      subtitle: 'Brakes & suspension geometry',
      steps: [
        { title: 'Master cylinder', system: '50', keyword: 'master', summary: 'Turns foot force on the pedal into pressurized brake fluid across the hydraulic lines.', engineering: 'Tandem piston bore sets pedal leverage and failsafe split-circuit pressure distribution.' },
        { title: 'Flexible brake hose', system: '50', keyword: 'brake hose', summary: 'Carries hydraulic pressure smoothly across moving steering and suspension joints.', engineering: 'Braided reinforcement resists volumetric expansion under high line pressure to preserve firm pedal feel.' },
        { title: 'Brake caliper & disc', system: '50', keyword: 'caliper', summary: 'Clamps friction pads onto the spinning disc to convert forward speed into heat.', engineering: 'Rigid monoblock housing minimizes pad taper while ventilated rotor vanes shed transient thermal spikes.' },
        { title: 'Wishbones & upright', system: '40', keyword: 'wishbone', summary: 'Holds the wheel upright straight and controls tyre angle as the wheel moves up and down.', engineering: 'Defines roll centre height, camber gain under jounce, and longitudinal anti-dive stiffness under braking.' },
        { title: 'Spring & damper', system: '40', keyword: 'spring', summary: 'Carries the car’s weight over bumps and calms bounce quickly for steady tyre grip.', engineering: 'Helical spring rate sets wheel natural frequency while hydraulic shim stacks dissipate kinetic pitch and roll energy.' },
      ],
    };
  }
  return {
    id: 'aero',
    title: 'How the body makes downforce',
    subtitle: 'Schematic aerodynamic path',
    steps: [
      { title: 'Front splitter', system: '65', keyword: 'splitter', overlay: 'airflowParticles', summary: 'Cuts incoming air low at the nose so fast air speeds beneath the floor to pull the front down.', engineering: 'Stagnation pressure above the horizontal deck versus accelerated underbody flow creates speed-squared front downforce.' },
      { title: 'Side air intake', system: '15', keyword: 'side air intake', overlay: 'airflowParticles', summary: 'Feeds outside cooling air into side-mounted radiators or the engine bay behind the doors.', engineering: 'Duct geometry manages pressure recovery and wake energy while minimizing cooling-drag penalty.' },
      { title: 'Rear diffuser', system: '65', keyword: 'diffuser', overlay: 'airflowParticles', summary: 'Gradually expands fast underbody air back to ambient pressure behind the car to generate suction.', engineering: 'Expanding channel geometry with vertical strakes inhibits cross-flow separation and maintains floor suction.' },
      { title: 'Rear wing', system: '65', keyword: 'rear wing', overlay: 'airflowParticles', summary: 'Acts like an upside-down airplane wing pushing the rear tyres harder onto the road at speed.', engineering: 'Inverted cambered airfoil trades induced drag for vertical downforce (L proportional to v²); endplates suppress tip vortices.' },
    ],
  };
}
