/**
 * Physically Informed Procedural Powertrain Synthesizer
 * Web Audio implementation for all 60 catalog vehicle architectures.
 */

import { getFiringConfiguration, getFundamentalFiringFrequency, FiringConfiguration } from './firingModels';

export interface SynthParams {
  architecture: string;
  cylinders: number;
  firingOrder?: string;
  redlineRpm: number;
  idleRpm?: number;
  turboCount?: number;
  isElectric?: boolean;
  isHybrid?: boolean;
  reductionRatio?: number;
}

export class PowertrainSynthEngine {
  private ctx: AudioContext | OfflineAudioContext;
  public outputNode: GainNode;

  private params: SynthParams;
  private firingConfig: FiringConfiguration;

  // Synthesis sub-graphs
  // 1. Combustion harmonic oscillators
  private fundamentalOsc: OscillatorNode;
  private subHarmonicOsc: OscillatorNode; // For crossplane V8 rumble / half-order sub-harmonics
  private harmonic2Osc: OscillatorNode;
  private harmonic3Osc: OscillatorNode;
  private harmonic4Osc: OscillatorNode;

  private combustionGain: GainNode;
  private exhaustFilter: BiquadFilterNode;
  private mufflerFilter: BiquadFilterNode;

  // 1.5 Low-RPM firing-order pulse envelope (gives idle distinct cylinder-by-cylinder throb)
  private pulseLfo: OscillatorNode | null = null;
  private pulseDepth: GainNode | null = null;

  // 2. Throttle induction / intake noise
  private intakeNoiseNode: AudioBufferSourceNode | null = null;
  private intakeGain: GainNode;
  private intakeFilter: BiquadFilterNode;

  // 3. Mechanical valvetrain / friction noise
  private mechGain: GainNode;
  private mechFilter: BiquadFilterNode;

  // 4. Turbocharger whistle & blow-off
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private prevThrottle = 0;

  // 5. Electric drive (EV / Hybrid)
  private evInverterOsc: OscillatorNode | null = null;
  private evGearOsc: OscillatorNode | null = null;
  private evGain: GainNode | null = null;

  private isStarted = false;

  constructor(ctx: AudioContext | OfflineAudioContext, params: SynthParams) {
    this.ctx = ctx;
    this.params = params;
    this.outputNode = ctx.createGain();
    this.outputNode.gain.setValueAtTime(0.0, ctx.currentTime);

    this.firingConfig = getFiringConfiguration(
      params.architecture,
      params.cylinders,
      params.firingOrder
    );

    const t = ctx.currentTime;

    // --- 1. Combustion Pulse Train ---
    this.combustionGain = ctx.createGain();
    this.combustionGain.gain.setValueAtTime(0.0, t);

    // Fundamental combustion frequency
    this.fundamentalOsc = ctx.createOscillator();
    this.fundamentalOsc.type = 'sawtooth';
    this.fundamentalOsc.frequency.setValueAtTime(45, t);

    // Sub-harmonic for crossplane rumble or engine order roughness
    this.subHarmonicOsc = ctx.createOscillator();
    this.subHarmonicOsc.type = 'triangle';
    this.subHarmonicOsc.frequency.setValueAtTime(22.5, t);

    this.harmonic2Osc = ctx.createOscillator();
    this.harmonic2Osc.type = 'sine';
    this.harmonic2Osc.frequency.setValueAtTime(90, t);

    this.harmonic3Osc = ctx.createOscillator();
    this.harmonic3Osc.type = 'sine';
    this.harmonic3Osc.frequency.setValueAtTime(135, t);

    this.harmonic4Osc = ctx.createOscillator();
    this.harmonic4Osc.type = 'sine';
    this.harmonic4Osc.frequency.setValueAtTime(180, t);

    // Acoustic Exhaust Biquad Filters
    this.exhaustFilter = ctx.createBiquadFilter();
    this.exhaustFilter.type = 'peaking';
    this.exhaustFilter.frequency.setValueAtTime(420, t);
    this.exhaustFilter.Q.setValueAtTime(2.5, t);
    this.exhaustFilter.gain.setValueAtTime(6.0, t);

    this.mufflerFilter = ctx.createBiquadFilter();
    this.mufflerFilter.type = 'lowpass';
    this.mufflerFilter.frequency.setValueAtTime(3200, t);

    // Connect combustion chain
    this.fundamentalOsc.connect(this.combustionGain);
    if (!this.firingConfig.isEvenFiring) {
      // Accentuate sub-harmonic on uneven-fire engines (cross-plane V8)
      this.subHarmonicOsc.connect(this.combustionGain);
    }
    this.harmonic2Osc.connect(this.combustionGain);
    this.harmonic3Osc.connect(this.combustionGain);
    this.harmonic4Osc.connect(this.combustionGain);

    if (!params.isElectric) {
      this.pulseLfo = ctx.createOscillator();
      this.pulseLfo.type = 'sine';
      this.pulseLfo.frequency.setValueAtTime(22.5, t);
      this.pulseDepth = ctx.createGain();
      this.pulseDepth.gain.setValueAtTime(0.08, t);
      this.pulseLfo.connect(this.pulseDepth);
      this.pulseDepth.connect(this.combustionGain.gain);
    }

    this.combustionGain.connect(this.exhaustFilter);
    this.exhaustFilter.connect(this.mufflerFilter);
    this.mufflerFilter.connect(this.outputNode);

    // --- 2. Induction / Intake Noise ---
    this.intakeGain = ctx.createGain();
    this.intakeGain.gain.setValueAtTime(0.0, t);
    this.intakeFilter = ctx.createBiquadFilter();
    this.intakeFilter.type = 'bandpass';
    this.intakeFilter.frequency.setValueAtTime(800, t);
    this.intakeFilter.Q.setValueAtTime(1.2, t);

    this.setupNoiseBuffer();
    this.intakeFilter.connect(this.intakeGain);
    this.intakeGain.connect(this.outputNode);

    // --- 3. Mechanical Friction / Valvetrain ---
    this.mechGain = ctx.createGain();
    this.mechGain.gain.setValueAtTime(0.0, t);
    this.mechFilter = ctx.createBiquadFilter();
    this.mechFilter.type = 'highpass';
    this.mechFilter.frequency.setValueAtTime(2400, t);
    this.mechFilter.connect(this.mechGain);
    this.mechGain.connect(this.outputNode);

    // --- 4. Turbo Whistle (if turbocharged) ---
    if ((params.turboCount ?? 0) > 0) {
      this.turboOsc = ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.setValueAtTime(1200, t);
      this.turboGain = ctx.createGain();
      this.turboGain.gain.setValueAtTime(0.0, t);

      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.outputNode);
    }

    // --- 5. Electric Powertrain (if EV or Hybrid) ---
    if (params.isElectric || params.isHybrid) {
      this.evInverterOsc = ctx.createOscillator();
      this.evInverterOsc.type = 'sine';
      this.evInverterOsc.frequency.setValueAtTime(4000, t); // PWM carrier whine

      this.evGearOsc = ctx.createOscillator();
      this.evGearOsc.type = 'triangle';
      this.evGearOsc.frequency.setValueAtTime(200, t);

      this.evGain = ctx.createGain();
      this.evGain.gain.setValueAtTime(0.0, t);

      this.evInverterOsc.connect(this.evGain);
      this.evGearOsc.connect(this.evGain);
      this.evGain.connect(this.outputNode);
    }
  }

  private setupNoiseBuffer(): void {
    // Generate 2 seconds of pink/white noise for induction and friction
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      data[i] = (b0 + b1 + b2 + white * 0.5362) * 0.1;
    }

    this.intakeNoiseNode = this.ctx.createBufferSource();
    this.intakeNoiseNode.buffer = noiseBuffer;
    this.intakeNoiseNode.loop = true;
    this.intakeNoiseNode.connect(this.intakeFilter);
    this.intakeNoiseNode.connect(this.mechFilter);
  }

  public start(): void {
    if (this.isStarted) return;
    this.isStarted = true;
    const t = this.ctx.currentTime;

    this.fundamentalOsc.start(t);
    this.subHarmonicOsc.start(t);
    this.harmonic2Osc.start(t);
    this.harmonic3Osc.start(t);
    this.harmonic4Osc.start(t);
    if (this.pulseLfo) this.pulseLfo.start(t);
    if (this.intakeNoiseNode) this.intakeNoiseNode.start(t);
    if (this.turboOsc) this.turboOsc.start(t);
    if (this.evInverterOsc) this.evInverterOsc.start(t);
    if (this.evGearOsc) this.evGearOsc.start(t);

    this.outputNode.gain.setTargetAtTime(0.85, t, 0.05);
  }

  public stop(): void {
    if (!this.isStarted) return;
    const t = this.ctx.currentTime;
    this.outputNode.gain.setTargetAtTime(0.0, t, 0.05);
  }

  /**
   * Real-time acoustic synthesis update frame
   */
  public update(rpm: number, throttle = 0, speedKmh = 0): void {
    const t = this.ctx.currentTime;
    const effectiveRpm = Math.max(0, rpm);
    const clampedThrottle = Math.max(0, Math.min(1, throttle));

    // 1. Calculate fundamental firing frequency
    const f0 = getFundamentalFiringFrequency(effectiveRpm, this.params.cylinders);
    const tc = 0.03; // Smoothing time constant

    if (!this.params.isElectric) {
      this.fundamentalOsc.frequency.setTargetAtTime(Math.max(10, f0), t, tc);
      this.subHarmonicOsc.frequency.setTargetAtTime(Math.max(5, f0 * 0.5), t, tc);
      this.harmonic2Osc.frequency.setTargetAtTime(f0 * 2, t, tc);
      this.harmonic3Osc.frequency.setTargetAtTime(f0 * 3, t, tc);
      this.harmonic4Osc.frequency.setTargetAtTime(f0 * 4, t, tc);

      // Exhaust resonance shifts slightly with gas velocity / RPM
      const exhaustFreq = 350 + (effectiveRpm / this.params.redlineRpm) * 280;
      this.exhaustFilter.frequency.setTargetAtTime(exhaustFreq, t, tc);

      // Combustion gain scales with load & RPM; low-RPM pulse LFO emphasizes firing cadence at idle
      const loadFactor = 0.35 + clampedThrottle * 0.65;
      const rpmFactor = Math.min(1.0, effectiveRpm / (this.params.idleRpm || 900));
      this.combustionGain.gain.setTargetAtTime(0.5 * loadFactor * rpmFactor, t, tc);
      if (this.pulseLfo && this.pulseDepth) {
        const pulseFade = Math.max(0, 1 - Math.max(0, effectiveRpm - 900) / 1400);
        this.pulseLfo.frequency.setTargetAtTime(Math.max(4, f0 * 0.5), t, tc);
        this.pulseDepth.gain.setTargetAtTime(0.14 * loadFactor * pulseFade, t, tc);
      }

      // Intake roar increases dramatically under throttle
      this.intakeGain.gain.setTargetAtTime(0.25 * clampedThrottle * rpmFactor, t, tc);
      this.intakeFilter.frequency.setTargetAtTime(500 + clampedThrottle * 1200, t, tc);

      // Mechanical gear/valvetrain noise
      const mechVolume = (effectiveRpm / this.params.redlineRpm) * 0.12;
      this.mechGain.gain.setTargetAtTime(mechVolume, t, tc);

      // Turbo spool whistle
      if (this.turboOsc && this.turboGain) {
        const boostEstimate = clampedThrottle * (effectiveRpm / this.params.redlineRpm);
        const spoolFreq = 1800 + boostEstimate * 5200;
        this.turboOsc.frequency.setTargetAtTime(spoolFreq, t, tc);
        this.turboGain.gain.setTargetAtTime(boostEstimate * 0.14, t, tc);
      }
    }

    // EV Synthesis
    if ((this.params.isElectric || this.params.isHybrid) && this.evInverterOsc && this.evGearOsc && this.evGain) {
      const redRatio = this.params.reductionRatio || 9.0;
      const wheelRpm = (speedKmh * 1000 / 60) / (2 * Math.PI * 0.35); // Approx 0.35m tyre radius
      const motorRpm = this.params.isElectric ? wheelRpm * redRatio : effectiveRpm;
      
      const motorFreq = Math.max(20, (motorRpm / 60) * 4); // 4 pole-pairs
      this.evInverterOsc.frequency.setTargetAtTime(3500 + motorFreq * 2, t, tc);
      this.evGearOsc.frequency.setTargetAtTime(motorFreq * 3.5, t, tc);

      const evVolume = this.params.isElectric
        ? Math.min(0.6, (motorRpm / 16000) * 0.4 + clampedThrottle * 0.2)
        : Math.min(0.2, (motorRpm / 16000) * 0.15); // subtle in hybrid
      this.evGain.gain.setTargetAtTime(evVolume, t, tc);
    }

    this.prevThrottle = clampedThrottle;
  }
}
