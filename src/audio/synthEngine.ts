/**
 * Physically Informed Procedural Powertrain Synthesizer
 * Web Audio implementation for all 60 catalog vehicle architectures.
 */

import { computeEqualPowerGains, getFiringConfiguration, FiringConfiguration } from './firingModels';
import { engineCycles, LOOP_RPM } from './engineCycles';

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

  // 1. Exhaust: two loops of real firing pulses, one for an open throttle and one for a closed one
  private loadLoop: AudioBufferSourceNode | null = null;
  private coastLoop: AudioBufferSourceNode | null = null;
  private loadGain: GainNode;
  private coastGain: GainNode;
  private combustionGain: GainNode;
  private exhaustFilter: BiquadFilterNode;
  private mufflerFilter: BiquadFilterNode;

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

    // --- 1. Exhaust pulses ---
    this.combustionGain = ctx.createGain();
    this.combustionGain.gain.setValueAtTime(0.0, t);
    this.loadGain = ctx.createGain();
    this.coastGain = ctx.createGain();
    this.loadGain.gain.setValueAtTime(0.0, t);
    this.coastGain.gain.setValueAtTime(1.0, t);

    if (!params.isElectric) {
      const loop = (pulseDeg: number, into: GainNode) => {
        const data = engineCycles(this.firingConfig, ctx.sampleRate, pulseDeg);
        const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
        buffer.getChannelData(0).set(data);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        src.connect(into).connect(this.combustionGain);
        return src;
      };
      this.loadLoop = loop(11, this.loadGain);
      this.coastLoop = loop(30, this.coastGain);
    }

    // The pipe saturates when the engine works hard
    const pipe = ctx.createWaveShaper();
    pipe.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * 2.2) / 1.1);
    pipe.oversample = '2x';

    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.setValueAtTime(135, t);
    body.Q.setValueAtTime(0.9, t);
    body.gain.setValueAtTime(5.0, t);

    this.exhaustFilter = ctx.createBiquadFilter();
    this.exhaustFilter.type = 'peaking';
    this.exhaustFilter.frequency.setValueAtTime(420, t);
    this.exhaustFilter.Q.setValueAtTime(1.6, t);
    this.exhaustFilter.gain.setValueAtTime(6.0, t);

    this.mufflerFilter = ctx.createBiquadFilter();
    this.mufflerFilter.type = 'lowpass';
    this.mufflerFilter.frequency.setValueAtTime(1500, t);

    this.combustionGain.connect(pipe);
    pipe.connect(body).connect(this.exhaustFilter).connect(this.mufflerFilter).connect(this.outputNode);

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

    this.loadLoop?.start(t);
    this.coastLoop?.start(t);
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

    const tc = 0.03; // Smoothing time constant

    if (!this.params.isElectric) {
      const rate = Math.max(0.05, effectiveRpm / LOOP_RPM);
      const revs = Math.min(1, effectiveRpm / this.params.redlineRpm);
      this.loadLoop?.playbackRate.setTargetAtTime(rate, t, tc);
      this.coastLoop?.playbackRate.setTargetAtTime(rate, t, tc);
      const { gain1, gain2 } = computeEqualPowerGains(clampedThrottle);
      this.coastGain.gain.setTargetAtTime(gain1, t, 0.05);
      this.loadGain.gain.setTargetAtTime(gain2, t, 0.05);

      // The pipe rings higher, and opens up, as the gas moves faster; turbines in the way muffle it
      const open = (this.params.turboCount ?? 0) > 0 ? 0.68 : 1;
      this.exhaustFilter.frequency.setTargetAtTime(330 + revs * 620, t, tc);
      this.mufflerFilter.frequency.setTargetAtTime((900 + revs * 3200 + clampedThrottle * 3600) * open, t, 0.06);

      const loadFactor = 0.42 + clampedThrottle * 0.58;
      const rpmFactor = Math.min(1.0, effectiveRpm / (this.params.idleRpm || 900));
      this.combustionGain.gain.setTargetAtTime((0.75 + revs * 0.45) * loadFactor * rpmFactor, t, tc);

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

  }
}
