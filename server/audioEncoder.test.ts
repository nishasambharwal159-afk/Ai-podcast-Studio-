import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSilencePcm,
  encodePcmToMp3,
  pcmDurationSeconds,
  stripWavHeaderIfPresent,
} from './audioEncoder.ts';

test('createSilencePcm and pcmDurationSeconds match 24kHz mono 16-bit PCM math', () => {
  const silence = createSilencePcm(500, 24000);
  // 0.5s * 24000 samples * 2 bytes = 24000 bytes
  assert.equal(silence.length, 24000);
  assert.equal(pcmDurationSeconds(silence.length, 24000), 0.5);
});

test('stripWavHeaderIfPresent strips RIFF WAV header and leaves raw PCM untouched', () => {
  const payload = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(stripWavHeaderIfPresent(payload), payload);

  const wavHeader = Buffer.alloc(44);
  wavHeader.write('RIFF', 0, 'ascii');
  wavHeader.writeUInt32LE(36 + payload.length, 4);
  wavHeader.write('WAVE', 8, 'ascii');
  wavHeader.write('fmt ', 12, 'ascii');
  wavHeader.writeUInt32LE(16, 16);
  wavHeader.write('data', 36, 'ascii');
  wavHeader.writeUInt32LE(payload.length, 40);

  const fullWav = Buffer.concat([wavHeader, payload]);
  assert.deepEqual(stripWavHeaderIfPresent(fullWav), payload);
});

test('encodePcmToMp3 produces valid non-empty MP3 frames', async () => {
  const sampleRate = 24000;
  const numSamples = sampleRate; // 1 second
  const pcm = Buffer.alloc(numSamples * 2);
  for (let i = 0; i < numSamples; i++) {
    const val = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 10000);
    pcm.writeInt16LE(val, i * 2);
  }

  const mp3 = await encodePcmToMp3(pcm, sampleRate);
  assert.ok(mp3.length > 1000, 'Expected substantial MP3 output');
  const isId3 = mp3.subarray(0, 3).toString('ascii') === 'ID3';
  const isMpegSync = mp3[0] === 0xff && (mp3[1] & 0xe0) === 0xe0;
  assert.ok(isId3 || isMpegSync, 'Output should start with ID3 header or MPEG audio frame sync');
});
