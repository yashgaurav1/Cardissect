import { describe, it } from 'node:test';
import assert from 'node:assert';
import { calculateDopplerShift, calculateSpatialAcoustics, EngineAcousticSynthesizer } from './EngineAcousticSynthesizer';

describe('Acoustic Doppler & Spatial Panning Metrology Model', () => {
  const SPEED_KMH = 300; // ~83.33 m/s
  const LATERAL_OFFSET_M = 6.0; // 6 meters from track centerline
  const C_SOUND = 343.2; // Speed of sound at 20°C in m/s

  it('should calculate higher pitch compression when vehicle is approaching microphone', () => {
    // 80 meters before microphone
    const approachingState = calculateDopplerShift(SPEED_KMH, -80.0, LATERAL_OFFSET_M, C_SOUND);

    assert(approachingState.radialVelocity > 0, 'Radial velocity must be positive towards observer');
    assert(approachingState.dopplerMultiplier > 1.0, 'Doppler multiplier must exceed 1.0 during approach');
    assert(approachingState.pitchShiftPct > 25.0, 'At 300 km/h, pitch shift must exceed +25%');
    assert(approachingState.stereoPan < 0, 'Approaching vehicle must be panned to left stereo channel');
  });

  it('should calculate exactly 1.000x neutral frequency ratio at Closest Point of Approach (CPA)', () => {
    // Exactly at x = 0
    const cpaState = calculateDopplerShift(SPEED_KMH, 0.0, LATERAL_OFFSET_M, C_SOUND);

    assert.strictEqual(cpaState.radialVelocity, 0, 'Radial velocity at CPA must be exactly zero');
    assert.strictEqual(cpaState.dopplerMultiplier, 1.0, 'Doppler multiplier at CPA must be exactly 1.0');
    assert.strictEqual(cpaState.pitchShiftPct, 0, 'Pitch shift at CPA must be exactly 0%');
    assert.strictEqual(cpaState.attenuationGain, 1.0, 'Attenuation gain at CPA must be normalized to 1.0');
    assert.strictEqual(cpaState.stereoPan, 0, 'Stereo pan at CPA must be centered');
  });

  it('should calculate lower pitch expansion when vehicle is receding away from microphone', () => {
    // 80 meters past microphone
    const recedingState = calculateDopplerShift(SPEED_KMH, 80.0, LATERAL_OFFSET_M, C_SOUND);

    assert(recedingState.radialVelocity < 0, 'Radial velocity must be negative as vehicle recedes');
    assert(recedingState.dopplerMultiplier < 1.0, 'Doppler multiplier must drop below 1.0 during recession');
    assert(recedingState.pitchShiftPct < -15.0, 'At 300 km/h, receding pitch shift must drop below -15%');
    assert(recedingState.stereoPan > 0, 'Receding vehicle must be panned to right stereo channel');
  });

  it('should attenuate sound gain according to inverse-distance law away from CPA', () => {
    const cpa = calculateDopplerShift(SPEED_KMH, 0.0, LATERAL_OFFSET_M, C_SOUND);
    const distant = calculateDopplerShift(SPEED_KMH, 100.0, LATERAL_OFFSET_M, C_SOUND);

    assert(distant.attenuationGain < cpa.attenuationGain, 'Gain at distance must be lower than at CPA');
    assert(distant.attenuationGain < 0.1, 'Gain at 100m away should be below 0.1 for 6m lateral baseline');
  });
});

describe('3D Spatial Audio Positioning Metrology Engine', () => {
  it('should pan left door hinge to the left channel from front-three-quarter camera view', () => {
    const cameraFront: [number, number, number] = [0, 1.5, 4.5];
    const leftDoorPos: [number, number, number] = [-0.84, 0.65, -0.45];
    const rightDoorPos: [number, number, number] = [0.84, 0.65, -0.45];

    const leftSpatial = calculateSpatialAcoustics(leftDoorPos, cameraFront);
    const rightSpatial = calculateSpatialAcoustics(rightDoorPos, cameraFront);

    assert(leftSpatial.stereoPan < 0, 'Left door must pan to left audio channel (< 0)');
    assert(rightSpatial.stereoPan > 0, 'Right door must pan to right audio channel (> 0)');
    assert(leftSpatial.distanceGain > 0.5, 'Door at ~4.5m distance must retain solid gain');
  });

  it('should correctly pan longitudinal mechanisms when viewing car from right flank', () => {
    // Camera situated at right flank: (4.5, 1.5, 0)
    // Front of car is at -Z (which is to observer's right when facing car from +X)
    // Rear of car is at +Z (which is to observer's left when facing car from +X)
    const cameraRightFlank: [number, number, number] = [4.5, 1.5, 0];
    const frontBonnetPos: [number, number, number] = [0.0, 0.76, -1.45];
    const rearWingPos: [number, number, number] = [0.0, 1.35, 2.05];

    const bonnetSpatial = calculateSpatialAcoustics(frontBonnetPos, cameraRightFlank);
    const wingSpatial = calculateSpatialAcoustics(rearWingPos, cameraRightFlank);

    // Looking from right flank towards origin: front of car (-Z) is to camera's right (+pan)
    assert(bonnetSpatial.stereoPan > 0, 'Front bonnet must pan right when viewing from right flank');
    // Rear of car (+Z) is to camera's left (-pan)
    assert(wingSpatial.stereoPan < 0, 'Rear wing must pan left when viewing from right flank');
  });

  it('should attenuate gain with distance in accordance with inverse distance law', () => {
    const cameraPos: [number, number, number] = [0, 1.5, 4.5];
    const closePos: [number, number, number] = [0, 1.5, 2.0]; // ~2.5m away
    const farPos: [number, number, number] = [0, 1.5, 12.0]; // ~7.5m away

    const closeSpatial = calculateSpatialAcoustics(closePos, cameraPos);
    const farSpatial = calculateSpatialAcoustics(farPos, cameraPos);

    assert(closeSpatial.distanceGain > farSpatial.distanceGain, 'Closer mechanism must have greater gain');
    assert.strictEqual(closeSpatial.distanceGain, 1.0, 'Within reference distance, gain is max 1.0');
    assert(farSpatial.distanceGain < 0.6, 'At 7.5m, gain should be below 0.6');
  });

  it('should track camera position state in EngineAcousticSynthesizer singleton', () => {
    const synth = EngineAcousticSynthesizer.getInstance();
    synth.setSpatialCameraPosition(2.5, 1.8, -3.2);
    const pos = synth.getSpatialCameraPosition();
    assert.strictEqual(pos[0], 2.5);
    assert.strictEqual(pos[1], 1.8);
    assert.strictEqual(pos[2], -3.2);
  });
});

describe('Kinematic Mechanical Acoustic Synthesizer Methods', () => {
  const synth = EngineAcousticSynthesizer.getInstance();

  it('should safely execute all mechanical closures sound synthesis without throwing in headless environments', () => {
    assert.doesNotThrow(() => synth.playDoorLatchSound(true, 'left'));
    assert.doesNotThrow(() => synth.playDoorLatchSound(false, 'right'));
    assert.doesNotThrow(() => synth.playBonnetReleaseSound(true));
    assert.doesNotThrow(() => synth.playBonnetReleaseSound(false));
    assert.doesNotThrow(() => synth.playEngineDecklidSound(true));
    assert.doesNotThrow(() => synth.playEngineDecklidSound(false));
    assert.doesNotThrow(() => synth.playWingServoSound());
    assert.doesNotThrow(() => synth.playHydraulicLiftSound('lift'));
    assert.doesNotThrow(() => synth.playHydraulicLiftSound('track'));
    assert.doesNotThrow(() => synth.playHydraulicLiftSound('normal'));
  });

  it('should correctly detect powertrain acoustic profile from engine metadata', () => {
    const boxerMock: any = { engine: { architecture: 'Naturally Aspirated Flat-6' } };
    assert.strictEqual(synth.detectProfile(boxerMock), 'boxer6');

    const v12Mock: any = { engine: { architecture: '65° Naturally Aspirated V12' } };
    assert.strictEqual(synth.detectProfile(v12Mock), 'v12');

    const w16Mock: any = { engine: { architecture: '8.0L Quad-Turbo W16' } };
    assert.strictEqual(synth.detectProfile(w16Mock), 'w16');

    const evMock: any = { engine: null, electricDrive: { motors: [{ type: 'PMSM' }] } };
    assert.strictEqual(synth.detectProfile(evMock), 'ev');
  });
});
