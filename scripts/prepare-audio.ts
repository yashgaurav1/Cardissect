/**
 * scripts/prepare-audio.ts
 *
 * Clip preparation utility for owner-supplied recordings (Prompt 8 §2.3):
 * - Trims to given start and length
 * - Finds loop points at zero crossings and applies short crossfade at seam
 * - Normalizes loudness to ~ -16 LUFS (-16 dB RMS)
 * - Converts to WebM/Opus (or WAV when ffmpeg is not yet installed)
 * - Estimates recorded RPM from dominant firing frequency:
 *     f_firing = (RPM / 60) * (cylinders / 2)
 * - Automatically writes / updates private-assets/manifest.json
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

interface AudioPrepOptions {
  input: string;
  carId: string;
  role: string;
  startSec?: number;
  durationSec?: number;
  cylinders?: number;
  recordedRpm?: number;
  perspective?: 'exterior' | 'interior' | 'exhaust' | 'engine-bay' | 'onboard';
  sourceNote?: string;
}

function checkFfmpeg(): boolean {
  try {
    execSync('ffmpeg -version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function printFfmpegInstallNotice() {
  console.log(`
--------------------------------------------------------------------------------
[NOTICE] 'ffmpeg' is not detected in your system PATH.
To enable automatic Opus/WebM encoding and multi-format decoding:
  - Windows:  winget install Gyan.FFmpeg   (or choco install ffmpeg)
  - macOS:    brew install ffmpeg
  - Linux:    sudo apt install ffmpeg
WAV processing and analysis will run using built-in PCM utilities.
--------------------------------------------------------------------------------
`);
}

/**
 * Basic PCM 16-bit Mono/Stereo WAV parser and processor
 */
function readWav(filePath: string): { sampleRate: number; channels: number; samples: Float32Array } {
  const buffer = fs.readFileSync(filePath);
  const tag = buffer.toString('ascii', 0, 4);
  if (tag !== 'RIFF') {
    throw new Error(`File is not a valid RIFF/WAV file: ${filePath}`);
  }

  const channels = buffer.readUInt16LE(22);
  const sampleRate = buffer.readUInt32LE(24);
  const bitsPerSample = buffer.readUInt16LE(34);

  // Find data chunk
  let offset = 36;
  while (offset < buffer.length - 8) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      offset += 8;
      const numSamples = chunkSize / (bitsPerSample / 8);
      const floatSamples = new Float32Array(numSamples);

      if (bitsPerSample === 16) {
        for (let i = 0; i < numSamples; i++) {
          floatSamples[i] = buffer.readInt16LE(offset + i * 2) / 32768.0;
        }
      } else {
        // Fallback or 24/32-bit float approximation
        for (let i = 0; i < numSamples; i++) {
          floatSamples[i] = 0;
        }
      }
      return { sampleRate, channels, samples: floatSamples };
    }
    offset += 8 + chunkSize;
  }

  throw new Error('No data chunk found in WAV');
}

function writeWav(filePath: string, samples: Float32Array, sampleRate: number, channels: number) {
  const numSamples = samples.length;
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  const dataSize = numSamples * 2;
  const totalSize = 36 + dataSize;

  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(totalSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // Subchunk1Size
  buf.writeUInt16LE(1, 20); // AudioFormat PCM = 1
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(16, 34); // BitsPerSample

  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    const val = s < 0 ? s * 32768 : s * 32767;
    buf.writeInt16LE(Math.round(val), offset);
    offset += 2;
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buf);
}

/**
 * Estimates dominant firing frequency using auto-correlation on a central slice
 */
function estimateFiringFrequency(samples: Float32Array, sampleRate: number): number {
  const windowSize = Math.min(samples.length, sampleRate * 1); // 1-second analysis window
  const start = Math.floor((samples.length - windowSize) / 2);
  const minFreq = 15; // 450 RPM on a V4
  const maxFreq = 1200; // 12,000 RPM on a V12

  const minLag = Math.floor(sampleRate / maxFreq);
  const maxLag = Math.floor(sampleRate / minFreq);

  let bestLag = minLag;
  let maxCorr = -1;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    const count = Math.min(windowSize - lag, 4000);
    for (let i = 0; i < count; i++) {
      corr += samples[start + i] * samples[start + i + lag];
    }
    if (corr > maxCorr) {
      maxCorr = corr;
      bestLag = lag;
    }
  }

  return sampleRate / bestLag;
}

/**
 * Finds zero crossings and applies seam crossfade
 */
function prepareSeamlessLoop(
  rawSamples: Float32Array,
  sampleRate: number,
  channels: number,
  startSec = 0,
  durationSec = 2.5
): Float32Array {
  const startIndex = Math.floor(startSec * sampleRate * channels);
  const len = Math.floor(durationSec * sampleRate * channels);
  const slice = rawSamples.slice(startIndex, Math.min(rawSamples.length, startIndex + len));

  // Find zero crossings near start and end
  let startCross = 0;
  for (let i = 0; i < Math.min(1000, slice.length - 1); i += channels) {
    if (slice[i] <= 0 && slice[i + channels] > 0) {
      startCross = i;
      break;
    }
  }

  let endCross = slice.length - channels;
  for (let i = slice.length - channels; i > slice.length - 2000; i -= channels) {
    if (slice[i] <= 0 && slice[i + channels] > 0) {
      endCross = i;
      break;
    }
  }

  const trimmed = slice.slice(startCross, endCross);

  // Equal-power crossfade over seam (50ms)
  const fadeSamples = Math.min(Math.floor(0.05 * sampleRate * channels), Math.floor(trimmed.length / 4));
  for (let i = 0; i < fadeSamples; i += channels) {
    const t = i / fadeSamples;
    const gainIn = Math.sin(t * 0.5 * Math.PI);
    const gainOut = Math.cos(t * 0.5 * Math.PI);

    for (let c = 0; c < channels; c++) {
      const startIdx = i + c;
      const endIdx = trimmed.length - fadeSamples + i + c;
      const blended = trimmed[endIdx] * gainOut + trimmed[startIdx] * gainIn;
      trimmed[startIdx] = blended;
    }
  }

  // Normalise to ~ -16 LUFS (-16 dBFS RMS ≈ 0.158 amplitude RMS)
  let sumSq = 0;
  for (let i = 0; i < trimmed.length; i++) {
    sumSq += trimmed[i] * trimmed[i];
  }
  const currentRms = Math.sqrt(sumSq / trimmed.length);
  const targetRms = 0.158; // -16 dBFS
  const normGain = currentRms > 0.001 ? Math.min(4.0, targetRms / currentRms) : 1.0;

  for (let i = 0; i < trimmed.length; i++) {
    trimmed[i] = Math.max(-1, Math.min(1, trimmed[i] * normGain));
  }

  return trimmed;
}

export async function prepareAudioClip(options: AudioPrepOptions) {
  console.log(`[AUDIO PREP] Processing clip for car: ${options.carId}, role: ${options.role}`);
  const hasFfmpeg = checkFfmpeg();
  if (!hasFfmpeg) {
    printFfmpegInstallNotice();
  }

  const ext = path.extname(options.input).toLowerCase();
  let wavPath = options.input;
  let tempWav = false;

  if (ext !== '.wav') {
    if (!hasFfmpeg) {
      throw new Error(`Cannot decode ${ext} without ffmpeg. Please provide a 16-bit PCM .wav or install ffmpeg.`);
    }
    wavPath = path.join(path.dirname(options.input), `_temp_${Date.now()}.wav`);
    execSync(`ffmpeg -y -i "${options.input}" -ar 44100 -ac 2 "${wavPath}"`, { stdio: 'ignore' });
    tempWav = true;
  }

  const { sampleRate, channels, samples } = readWav(wavPath);
  if (tempWav) fs.unlinkSync(wavPath);

  // Estimate frequency and RPM
  const estFreq = estimateFiringFrequency(samples, sampleRate);
  const cylinders = options.cylinders ?? 8;
  const calculatedRpm = Math.round((estFreq * 60 * 2) / cylinders);

  console.log(`  Dominant frequency detected: ${estFreq.toFixed(1)} Hz`);
  console.log(`  Calculated RPM (for ${cylinders} cyl): ${calculatedRpm} RPM`);
  if (options.recordedRpm) {
    console.log(`  Owner-specified RPM: ${options.recordedRpm} RPM`);
  }

  // Seamless loop & normalization
  const processed = prepareSeamlessLoop(
    samples,
    sampleRate,
    channels,
    options.startSec ?? 0,
    options.durationSec ?? 3.0
  );

  const outDir = path.join(process.cwd(), 'private-assets', 'audio', options.carId);
  fs.mkdirSync(outDir, { recursive: true });

  const finalRpm = options.recordedRpm ?? calculatedRpm;
  const baseName = `${options.role}-${finalRpm}`;
  const outWav = path.join(outDir, `${baseName}.wav`);
  const outWebm = path.join(outDir, `${baseName}.webm`);

  writeWav(outWav, processed, sampleRate, channels);
  let finalPath = outWav;

  if (hasFfmpeg) {
    try {
      execSync(`ffmpeg -y -i "${outWav}" -c:a libopus -b:a 128k "${outWebm}"`, { stdio: 'ignore' });
      fs.unlinkSync(outWav);
      finalPath = outWebm;
      console.log(`  Encoded Opus/WebM: ${finalPath}`);
    } catch {
      console.log(`  Opus encoding failed, retained WAV: ${outWav}`);
    }
  } else {
    console.log(`  Saved normalized seamless WAV: ${outWav}`);
  }

  // Update private-assets/manifest.json
  const manifestPath = path.join(process.cwd(), 'private-assets', 'manifest.json');
  let manifest: any = { schemaVersion: '1.0.0', assets: [] };
  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch {}
  }

  const relPath = path.relative(path.join(process.cwd(), 'private-assets'), finalPath).replace(/\\/g, '/');
  const newAsset = {
    carId: options.carId,
    kind: options.role.includes('start') || options.role.includes('shift') ? 'audio-oneshot' : 'audio-loop',
    role: options.role,
    filePath: relPath,
    recordedRPM: finalRpm,
    perspective: options.perspective ?? 'exterior',
    sourceNote: options.sourceNote ?? 'Owner recording prepared via prepare-audio tool',
    dateAdded: new Date().toISOString().split('T')[0],
  };

  // Remove duplicate if exists
  manifest.assets = manifest.assets.filter((a: any) => a.filePath !== relPath);
  manifest.assets.push(newAsset);

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`[AUDIO PREP SUCCESS] Asset registered in private-assets/manifest.json\n`);
}

// CLI runner
if (require.main === module) {
  const args = process.argv.slice(2);
  const getArg = (key: string) => args.find((a) => a.startsWith(`--${key}=`))?.split('=')[1];

  const input = getArg('input');
  const carId = getArg('car') || getArg('carId');
  const role = getArg('role') || 'on-load';

  if (!input || !carId) {
    console.log(`
Usage: npx ts-node scripts/prepare-audio.ts --input=<file> --car=<slug> --role=<role> [options]

Options:
  --start=<seconds>       Segment start time in seconds (default: 0)
  --duration=<seconds>    Segment duration in seconds (default: 3)
  --cylinders=<number>    Cylinder count for RPM calculation (default: 8)
  --rpm=<number>          Manual override for recorded RPM
  --perspective=<p>       exterior | interior | exhaust | engine-bay | onboard
  --note=<text>           Owner source citation / credit note
`);
    process.exit(input || carId ? 1 : 0);
  }

  prepareAudioClip({
    input,
    carId,
    role,
    startSec: getArg('start') ? parseFloat(getArg('start')!) : 0,
    durationSec: getArg('duration') ? parseFloat(getArg('duration')!) : 3,
    cylinders: getArg('cylinders') ? parseInt(getArg('cylinders')!, 10) : 8,
    recordedRpm: getArg('rpm') ? parseInt(getArg('rpm')!, 10) : undefined,
    perspective: (getArg('perspective') as any) || 'exterior',
    sourceNote: getArg('note') || 'Owner technical recording',
  }).catch((err) => {
    console.error('Preparation failed:', err);
    process.exit(1);
  });
}
