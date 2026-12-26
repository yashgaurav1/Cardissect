import type { GuidedTour, TourStep } from './guidedTours';
import { buildRef911PowerFlow } from './powerFlowRef911';

function valStr(x: any): string {
  if (typeof x === 'string') return x;
  if (x && typeof x === 'object' && typeof x.value === 'string') return x.value;
  return '';
}

function valNum(x: any): number | null {
  if (typeof x === 'number' && Number.isFinite(x)) return x;
  if (x && typeof x === 'object' && typeof x.value === 'number' && Number.isFinite(x.value)) return x.value;
  return null;
}

function archLabel(v: any): string {
  const e = v?.engine;
  if (!e) return 'electric';
  const a = valStr(e.architecture) || 'ICE';
  const disp = valNum(e.displacementCC);
  return `${disp ? `${(disp / 1000).toFixed(1)} L ` : ''}${a}`;
}

export function buildPowerFlowTour(vehicle: any | null, hasEngine: boolean): GuidedTour {
  const id = String(vehicle?.id ?? '');
  const layout = String(vehicle?.layout ?? '');
  const e = vehicle?.engine ?? null;
  const ev = vehicle?.electricDrive ?? null;
  const tx = vehicle?.transmission ?? {};
  const asp = valStr(e?.aspiration);
  const arch = valStr(e?.architecture);
  const firing = valStr(e?.firingOrder);
  const txDes = valStr(tx?.designation) || valStr(tx?.type) || 'gearbox';
  const diffDes = valStr(tx?.differential) || 'differential';
  const speeds = valNum(tx?.speeds);
  const awd = /AWD/i.test(layout);
  const isFrontTransaxle = layout.startsWith('F') && /transaxle/i.test(`${valStr(tx?.type)} ${txDes}`);
  const motorCount = valNum(ev?.motorCount) ?? (layout.startsWith('Quad') ? 4 : awd ? 2 : 1);
  const grossKWH = valNum(ev?.batteryGrossKWH);
  const voltV = valNum(ev?.systemVoltageV);

  // 1. Porsche 911 GT3 RS (992) — bespoke GLB-pinned 8-stage reference sequence (also ICE default when vehicle omitted)
  if ((hasEngine && !vehicle) || id === 'porsche-911-gt3-rs-992') {
    return buildRef911PowerFlow();
  }

  // 2. Pure Electric (Quad-Motor Nevera vs Dual/Single-Motor EVs)
  if (!hasEngine) {
    const isQuad = motorCount >= 4;
    return {
      id: 'power',
      title: isQuad ? 'Quad-motor electric torque vectoring' : 'Electric propulsion power flow',
      subtitle: `${motorCount}-motor EV${grossKWH ? ` · ${grossKWH} kWh pack` : ''}${voltV ? ` · ${voltV} V` : ''}`,
      steps: [
        {
          title: 'Structural battery',
          system: '25',
          keyword: 'battery pack tray',
          overlay: 'coolantCircuit',
          summary: `Stores DC electrical energy low inside the floor${grossKWH ? ` (${grossKWH} kWh gross)` : ''} with zero fuel tank or exhaust.`,
          engineering: `High-voltage cell modules${voltV ? ` at ${voltV} V nominal` : ''} supply DC bus power while liquid cold plates bound cell temperature under repeated peak discharge.`,
        },
        {
          title: isQuad ? 'Four inverters' : 'Power inverters',
          system: '25',
          keyword: 'inverter',
          overlay: 'torquePath',
          summary: isQuad
            ? 'Four independent inverters convert DC battery energy into timed AC waves — one dedicated controller per wheel.'
            : 'Power electronics switch DC bus voltage into precision AC waveforms controlling motor torque and regen braking.',
          engineering: 'Field-oriented control (FOC) regulates phase current in microseconds, enabling positive drive and negative regeneration seamlessly.',
        },
        {
          title: isQuad ? 'Four PMSM motors' : 'Electric drive units',
          system: '25',
          keyword: 'electric motor',
          overlay: 'torquePath',
          summary: isQuad
            ? 'Two front and two rear permanent-magnet motors act directly on each corner without a central gearbox or propshaft.'
            : 'Spinning magnetic fields generate peak torque from standstill with zero shifting interruption.',
          engineering: valStr(ev?.motorType) || 'Permanent-magnet synchronous rotors deliver constant torque up to base speed before field weakening takes over.',
        },
        {
          title: isQuad ? 'Single-speed gearboxes' : 'Reduction gearbox',
          system: '25',
          keyword: 'reduction gearbox',
          overlay: 'torquePath',
          summary: isQuad
            ? 'Two independent outer front gearboxes and a double rear gearbox housing step motor RPM down directly at each axle.'
            : `Fixed helical gear${speeds ? ` (${speeds}-speed)` : ''} steps high motor RPM down into strong wheel-driving torque.`,
          engineering: `${txDes}. Eliminates multi-clutch drag while keeping each drive unit compact inside the axle packaging envelope.`,
        },
        {
          title: 'Torque vectoring',
          system: '30',
          keyword: 'drive shaft',
          overlay: 'torquePath',
          summary: isQuad
            ? 'Independent software torque allocation sends different push or regen force to every single tyre through corners.'
            : 'Axle shafts deliver balanced torque straight to each driven wheel hub.',
          engineering: `${diffDes}. Rapid electronic modulation reacts far faster than mechanical diffs or hydraulic brake intervention.`,
        },
        {
          title: 'Wheels & tyres',
          system: '55',
          keyword: 'tyre',
          overlay: 'torquePath',
          summary: 'Converts independent axle torque directly into road force across the tyre contact patches.',
          engineering: 'Four-corner traction budget balances longitudinal propulsion/regeneration with lateral cornering grip.',
        },
      ],
    };
  }

  // 3. Quad-Turbo W16 AWD (Bugatti Chiron Super Sport, Veyron 16.4, EB110)
  if (arch === 'W16' || /quad/i.test(asp)) {
    return {
      id: 'power',
      title: `${archLabel(vehicle)} quad-turbo AWD flow`,
      subtitle: `${asp || 'Forced-induction'} ${awd ? 'all-wheel drive' : 'chain'}`,
      steps: [
        {
          title: 'Quad turbochargers',
          system: '20',
          keyword: 'turbo',
          overlay: 'intakePath',
          summary: 'Four turbochargers pack dense compressed air through side-pod charge-air intercoolers into the engine.',
          engineering: 'Two-stage or four-way turbocharging feeds high mass airflow while dedicated low-temp radiators pull out compression heat.',
        },
        {
          title: `${arch} engine block`,
          system: '20',
          keyword: 'crankcase',
          overlay: 'torquePath',
          summary: `Packs ${arch === 'W16' ? '16 cylinders in four tightly banked rows' : 'high-output combustion chambers'} behind the cabin.`,
          engineering: `${firing ? `Firing order ${firing}. ` : ''}Short overall block length preserves cabin space while producing sustained thermal load managed by multi-circuit cooling.`,
        },
        {
          title: 'Pistons & rods',
          system: '20',
          keyword: 'piston',
          overlay: 'torquePath',
          summary: 'High-pressure combustion pulses drive every piston downward across staggered V/W banks.',
          engineering: 'Forged pistons and rods carry elevated cylinder pressures imposed by high-boost forced induction.',
        },
        {
          title: 'Crankshaft',
          system: '20',
          keyword: 'crankshaft',
          overlay: 'torquePath',
          summary: 'Combines overlapping cylinder firings into massive continuous rotational torque.',
          engineering: 'Frequent firing events smooth torque ripple so the downstream dual-clutch transaxle receives steady shaft load.',
        },
        {
          title: 'DCT transaxle',
          system: '30',
          keyword: 'gearbox',
          overlay: 'torquePath',
          summary: `${txDes} multiplies torque across ${speeds ?? 7} closely spaced gears.`,
          engineering: 'Heavy-duty shafting, wet clutches, and dedicated rear oil cooler handle sustained high-speed torque load.',
        },
        {
          title: 'AWD propshaft',
          system: '30',
          keyword: 'propeller',
          overlay: 'torquePath',
          summary: 'Splits engine power forward through a central shaft to the front axle while driving the rear directly.',
          engineering: `${diffDes}. Prevents rear-only traction saturation under launch and high-speed stability conditions.`,
        },
        {
          title: 'Axles & differentials',
          system: '30',
          keyword: 'differential',
          overlay: 'torquePath',
          summary: 'Front and rear differentials route torque left and right to all four corners.',
          engineering: 'Electronically regulated slip locking tracks wheel speed deltas between left, right, front, and rear tyres.',
        },
        {
          title: 'All four wheels',
          system: '55',
          keyword: 'tyre',
          overlay: 'torquePath',
          summary: 'Distributes massive driveline output across four wide tyre contact patches simultaneously.',
          engineering: 'Four-wheel traction multiplies launch and high-speed longitudinal force capacity under vertical aero load.',
        },
      ],
    };
  }

  // 4. Performance Hybrid (engine + electricDrive)
  if (ev) {
    return {
      id: 'power',
      title: `Hybrid ${archLabel(vehicle)} power flow`,
      subtitle: `${motorCount}-motor hybrid · ${layout}`,
      steps: [
        {
          title: `${arch || 'Combustion'} engine`,
          system: '20',
          keyword: 'crankcase',
          overlay: 'intakePath',
          summary: `Burns fuel inside the ${archLabel(vehicle)}${asp ? ` (${asp.toLowerCase()})` : ''} to provide high-speed sustained power.`,
          engineering: `${firing ? `Firing order ${firing}. ` : ''}Pairs thermal efficiency at high load with instantaneous electric torque fill at low RPM.`,
        },
        {
          title: 'Crankshaft & clutch',
          system: '20',
          keyword: 'crankshaft',
          overlay: 'torquePath',
          summary: 'Converts piston force into shaft torque feeding straight into the hybrid coupling.',
          engineering: 'Rotating torque blends smoothly with electric motor torque through controlled decoupling clutches.',
        },
        {
          title: 'Hybrid battery & inverter',
          system: '25',
          keyword: 'battery pack',
          overlay: 'coolantCircuit',
          summary: 'Compact high-voltage pack stores recovered braking energy and feeds peak electric boost.',
          engineering: 'High power-density cells and SiC/IGBT inverter prioritise rapid charge/discharge bursts over pure EV range.',
        },
        {
          title: 'Electric traction motor(s)',
          system: '25',
          keyword: 'electric motor',
          overlay: 'torquePath',
          summary: `${motorCount} electric motor${motorCount > 1 ? 's' : ''} add instant zero-lag torque alongside the combustion engine.`,
          engineering: 'Fills gearshift pauses and low-RPM turbo/breathing lag; reverses into generator mode under braking.',
        },
        {
          title: `${speeds ? `${speeds}-speed ` : ''}gearbox`,
          system: '30',
          keyword: 'gearbox',
          overlay: 'torquePath',
          summary: `${txDes} multiplies combined torque toward the driven axle${awd ? 's' : ''}.`,
          engineering: 'Coordinates ICE and electric torque requests continuously to avoid drivetrain shock.',
        },
        {
          title: awd ? 'AWD differentials & axles' : 'Differential & halfshafts',
          system: '30',
          keyword: 'differential',
          overlay: 'torquePath',
          summary: `${diffDes}. Splits blended output smoothly to the driven wheel hubs.`,
          engineering: awd ? 'Combines front electric torque vectoring with rear mechanical/e-diff control.' : 'Balances left/right wheel speed through corners while resisting inner wheelspin.',
        },
        {
          title: 'Wheels & tyres',
          system: '55',
          keyword: 'tyre',
          overlay: 'torquePath',
          summary: 'Turns combined fuel and electric torque into forward acceleration at the tarmac.',
          engineering: 'Blended traction control modulates inverter torque faster than throttle cuts or brake intervention.',
        },
      ],
    };
  }

  // 5. Front-Mid Rear Transaxle GT (Vanquish 2025, 12Cilindri, One-77, Purosangue, LFA)
  if (isFrontTransaxle) {
    return {
      id: 'power',
      title: `${archLabel(vehicle)} rear-transaxle flow`,
      subtitle: `Front-mid engine · rigid torque tube · ${layout}`,
      steps: [
        {
          title: `Front-mid ${arch || 'engine'}`,
          system: '20',
          keyword: 'crankcase',
          overlay: 'intakePath',
          summary: `Engine sits behind the front axle centerline${asp ? ` (${asp.toLowerCase()})` : ''} for balanced weight distribution.`,
          engineering: `${firing ? `Firing order ${firing}. ` : ''}Mounting the heavy block rearward reduces polar moment of inertia for sharper turn-in.`,
        },
        {
          title: 'Pistons & crankshaft',
          system: '20',
          keyword: 'crankshaft',
          overlay: 'torquePath',
          summary: 'Turns firing pulses from every cylinder into smooth spinning output at engine speed.',
          engineering: `${arch === 'V12' ? '60° V12 delivers evenly spaced 60° firing pulses for natural primary and secondary balance.' : 'Counterweighted crank webs balance rotating assembly forces before entering the torque tube.'}`,
        },
        {
          title: 'Rigid torque tube',
          system: '30',
          keyword: 'propeller',
          overlay: 'torquePath',
          summary: 'Structural tube spans down the centre tunnel locking the front engine rigidly to the rear gearbox.',
          engineering: 'Eliminates driveline deflection under torque reversals while housing the high-speed propeller shaft.',
        },
        {
          title: 'Rear transaxle gearbox',
          system: '30',
          keyword: 'gearbox',
          overlay: 'torquePath',
          summary: `${txDes} sits between the rear wheels to push weight toward the rear axle.`,
          engineering: `Relocating gearbox mass rearward shifts static weight distribution close to 50:50${speeds ? ` across ${speeds} ratios` : ''}.`,
        },
        {
          title: awd ? 'Rear e-diff & front PTU' : 'Rear differential',
          system: '30',
          keyword: 'differential',
          overlay: 'torquePath',
          summary: `${diffDes}. Splits transaxle torque across the rear axle${awd ? ' while a front transfer unit engages AWD' : ''}.`,
          engineering: 'Compact integrated housing lowers rear CG and shortens halfshaft angles.',
        },
        {
          title: 'Halfshafts & wheels',
          system: '55',
          keyword: 'tyre',
          overlay: 'torquePath',
          summary: 'CV halfshafts drive wide rear tyres cleanly through suspension travel.',
          engineering: 'Tractive force at the contact patches converts multiplied transaxle torque into forward motion.',
        },
      ],
    };
  }

  // 6. Mid-engine / Rear-engine / FR ICE (Huracán STO V10, Ferrari 458, etc.)
  const steps: TourStep[] = [
    {
      title: asp && /turbo/i.test(asp) ? `${asp} intake` : 'Natural aspiration',
      system: '20',
      keyword: asp && /turbo/i.test(asp) ? 'turbo' : 'plenum',
      overlay: 'intakePath',
      summary: asp && /turbo/i.test(asp)
        ? 'Exhaust-driven turbochargers pack dense cooled air into the intake plenum for strong torque.'
        : `Draws ambient air straight into the ${archLabel(vehicle)} intake plenum with zero turbo lag.`,
      engineering: asp && /turbo/i.test(asp)
        ? 'Charge-air intercoolers pull heat from compressed air before it reaches the cylinder head ports.'
        : 'Acoustic plenum and runner lengths tune ram-charging pressure waves for crisp throttle response.',
    },
    {
      title: `${arch || 'Engine'} combustion`,
      system: '20',
      keyword: 'head',
      overlay: 'intakePath',
      summary: `Compressed air-fuel charge ignites sequentially across the ${arch || 'cylinder'} banks.`,
      engineering: `${firing ? `Firing order ${firing}. ` : ''}High volumetric efficiency and cam timing govern top-end power output.`,
    },
    {
      title: 'Pistons & rods',
      system: '20',
      keyword: 'piston',
      overlay: 'torquePath',
      summary: 'Expanding combustion gas drives pistons and connecting rods to turn the crankshaft.',
      engineering: 'Balanced reciprocating assemblies sustain peak RPM inertia forces across split big-end bearings.',
    },
    {
      title: 'Crankshaft',
      system: '20',
      keyword: 'crankshaft',
      overlay: 'torquePath',
      summary: 'Gathers staggered cylinder firings into one smooth spinning output shaft.',
      engineering: `${arch === 'V10' ? 'Odd/even firing intervals across the 90° V10 crank create its signature harmonic note.' : 'Throws and counterweights tune primary/secondary engine balance and torsional stability.'}`,
    },
    {
      title: `${speeds ? `${speeds}-speed ` : ''}gearbox`,
      system: '30',
      keyword: 'gearbox',
      overlay: 'torquePath',
      summary: `${txDes} multiplies engine torque through closely spaced forward ratios.`,
      engineering: 'Matches narrow peak-power RPM bands smoothly to vehicle road speed with minimal shift interruption.',
    },
    {
      title: awd ? 'AWD differentials & shafts' : 'Differential & halfshafts',
      system: '30',
      keyword: 'differential',
      overlay: 'torquePath',
      summary: `${diffDes}. Splits torque sideways to left and right tyres${awd ? ' plus forward via a propshaft' : ''}.`,
      engineering: 'Controls corner-exit traction while permitting outer wheels to trace longer arcs.',
    },
    {
      title: 'Wheels & tyres',
      system: '55',
      keyword: 'tyre',
      overlay: 'torquePath',
      summary: 'Forged rims deliver multiplied driveline torque straight into the road contact patches.',
      engineering: 'Peak longitudinal acceleration is bounded by rubber friction, axle load transfer, and aero downforce.',
    },
  ];

  return {
    id: 'power',
    title: `${vehicle?.make ?? ''} ${vehicle?.model ?? ''} power flow`.trim(),
    subtitle: `${archLabel(vehicle)} · ${layout}`,
    steps,
  };
}
