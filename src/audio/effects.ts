/**
 * Acoustic Perspective & DSP Spatial Processing
 * ADS-2026 Interior, Exterior, and Engine-Bay Audio Filters.
 */

export type AudioPerspective = 'exterior' | 'interior' | 'engine-bay';

export class AcousticPerspectiveManager {
  private ctx: AudioContext | OfflineAudioContext;
  public inputNode: GainNode;
  public outputNode: GainNode;

  // Perspective-specific filter stages
  private cabinLowPass: BiquadFilterNode;
  private cabinResonance: BiquadFilterNode;
  private engineBayBandPass: BiquadFilterNode;
  private masterGain: GainNode;

  // Routing gain nodes for 300ms equal-power crossfade
  private exteriorGain: GainNode;
  private interiorGain: GainNode;
  private engineBayGain: GainNode;

  private currentPerspective: AudioPerspective = 'exterior';

  constructor(ctx: AudioContext | OfflineAudioContext) {
    this.ctx = ctx;
    this.inputNode = ctx.createGain();
    this.outputNode = ctx.createGain();
    this.masterGain = ctx.createGain();

    // 1. Exterior branch: direct high-fidelity exhaust timbre
    this.exteriorGain = ctx.createGain();
    this.exteriorGain.gain.setValueAtTime(1.0, ctx.currentTime);

    // 2. Interior branch: cabin acoustic enclosure (lowpass ~2.8 kHz, resonance ~140 Hz)
    this.interiorGain = ctx.createGain();
    this.interiorGain.gain.setValueAtTime(0.0, ctx.currentTime);

    this.cabinLowPass = ctx.createBiquadFilter();
    this.cabinLowPass.type = 'lowpass';
    this.cabinLowPass.frequency.setValueAtTime(2800, ctx.currentTime);
    this.cabinLowPass.Q.setValueAtTime(1.0, ctx.currentTime);

    this.cabinResonance = ctx.createBiquadFilter();
    this.cabinResonance.type = 'peaking';
    this.cabinResonance.frequency.setValueAtTime(140, ctx.currentTime);
    this.cabinResonance.gain.setValueAtTime(4.0, ctx.currentTime);
    this.cabinResonance.Q.setValueAtTime(2.0, ctx.currentTime);

    // 3. Engine-bay branch: intake-heavy, induction resonance ~1.5 kHz
    this.engineBayGain = ctx.createGain();
    this.engineBayGain.gain.setValueAtTime(0.0, ctx.currentTime);

    this.engineBayBandPass = ctx.createBiquadFilter();
    this.engineBayBandPass.type = 'peaking';
    this.engineBayBandPass.frequency.setValueAtTime(1600, ctx.currentTime);
    this.engineBayBandPass.gain.setValueAtTime(5.0, ctx.currentTime);
    this.engineBayBandPass.Q.setValueAtTime(1.5, ctx.currentTime);

    // Audio Graph Connections
    // Input -> Exterior Branch -> Master
    this.inputNode.connect(this.exteriorGain);
    this.exteriorGain.connect(this.masterGain);

    // Input -> Interior Branch -> Master
    this.inputNode.connect(this.cabinLowPass);
    this.cabinLowPass.connect(this.cabinResonance);
    this.cabinResonance.connect(this.interiorGain);
    this.interiorGain.connect(this.masterGain);

    // Input -> Engine Bay Branch -> Master
    this.inputNode.connect(this.engineBayBandPass);
    this.engineBayBandPass.connect(this.engineBayGain);
    this.engineBayGain.connect(this.masterGain);

    this.masterGain.connect(this.outputNode);
  }

  /**
   * Smoothly crossfade perspective over 300 ms using setTargetAtTime
   */
  public setPerspective(perspective: AudioPerspective, transitionSec = 0.3): void {
    if (this.currentPerspective === perspective) return;
    this.currentPerspective = perspective;

    const t = this.ctx.currentTime;
    const timeConstant = transitionSec / 3; // reaches 95% within transitionSec

    const extTarget = perspective === 'exterior' ? 1.0 : 0.0;
    const intTarget = perspective === 'interior' ? 0.75 : 0.0; // slightly attenuated cabin
    const bayTarget = perspective === 'engine-bay' ? 1.1 : 0.0;

    this.exteriorGain.gain.setTargetAtTime(extTarget, t, timeConstant);
    this.interiorGain.gain.setTargetAtTime(intTarget, t, timeConstant);
    this.engineBayGain.gain.setTargetAtTime(bayTarget, t, timeConstant);
  }

  public setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.05);
  }

  public getPerspective(): AudioPerspective {
    return this.currentPerspective;
  }
}
