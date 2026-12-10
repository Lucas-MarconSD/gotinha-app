import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rawDir = path.resolve(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'raw');
fs.mkdirSync(rawDir, { recursive: true });

const SAMPLE_RATE = 44100;

function renderNotesToWav(notes, waveType = 'sine') {
  const totalSec = notes.reduce((max, n) => Math.max(max, n.delay + n.dur), 0) + 0.08;
  const totalSamples = Math.ceil(totalSec * SAMPLE_RATE);
  const floatBuf = new Float32Array(totalSamples);

  for (const note of notes) {
    const startSample = Math.floor(note.delay * SAMPLE_RATE);
    const lenSamples = Math.floor(note.dur * SAMPLE_RATE);
    const attackSamples = Math.max(1, Math.floor(0.025 * SAMPLE_RATE));

    for (let i = 0; i < lenSamples; i += 1) {
      const idx = startSample + i;
      if (idx >= totalSamples) break;
      const t = i / SAMPLE_RATE;
      const env =
        i < attackSamples
          ? i / attackSamples
          : Math.pow(1 - (i - attackSamples) / Math.max(1, lenSamples - attackSamples), 2.2);

      let sample = Math.sin(2 * Math.PI * note.freq * t);
      if (waveType === 'triangle') {
        sample = (2 / Math.PI) * Math.asin(sample);
      }
      floatBuf[idx] += sample * env * 0.42;
    }
  }

  const dataSize = totalSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34); // 16-bit
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < totalSamples; i += 1) {
    const clamped = Math.max(-0.95, Math.min(0.95, floatBuf[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return buffer;
}

const presets = {
  bell: {
    wave: 'sine',
    notes: [
      { freq: 659.25, delay: 0, dur: 0.34 },
      { freq: 880.0, delay: 0.16, dur: 0.42 },
      { freq: 1046.5, delay: 0.34, dur: 0.56 }
    ]
  },
  droplet: {
    wave: 'sine',
    notes: [
      { freq: 523.25, delay: 0, dur: 0.18 },
      { freq: 783.99, delay: 0.12, dur: 0.24 },
      { freq: 1174.66, delay: 0.25, dur: 0.4 }
    ]
  },
  lullaby: {
    wave: 'triangle',
    notes: [
      { freq: 587.33, delay: 0, dur: 0.28 },
      { freq: 659.25, delay: 0.22, dur: 0.28 },
      { freq: 783.99, delay: 0.44, dur: 0.48 },
      { freq: 659.25, delay: 0.72, dur: 0.5 }
    ]
  }
};

for (const [name, cfg] of Object.entries(presets)) {
  const wav = renderNotesToWav(cfg.notes, cfg.wave);
  const outPath = path.join(rawDir, `${name}.wav`);
  fs.writeFileSync(outPath, wav);
  console.log(`Gerado ${outPath} (${wav.length} bytes)`);
}
