import { spawn } from 'node:child_process';
import { Mp3Encoder } from '@breezystack/lamejs';

export function stripWavHeaderIfPresent(buf: Buffer): Buffer {
  if (buf.length < 44) return buf;
  const isRiff = buf.subarray(0, 4).toString('ascii') === 'RIFF';
  const isWave = buf.subarray(8, 12).toString('ascii') === 'WAVE';
  if (!isRiff || !isWave) return buf;

  // Walk RIFF chunks to find the exact 'data' chunk offset
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      const dataStart = offset + 8;
      const dataEnd = Math.min(dataStart + chunkSize, buf.length);
      return buf.subarray(dataStart, dataEnd);
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return buf.subarray(44);
}

export function createSilencePcm(durationMs: number, sampleRate = 24000): Buffer {
  const numSamples = Math.floor((sampleRate * durationMs) / 1000);
  return Buffer.alloc(numSamples * 2);
}

export function pcmDurationSeconds(pcmByteLength: number, sampleRate = 24000): number {
  return pcmByteLength / (sampleRate * 2);
}

export async function encodePcmToMp3(
  pcmBuffer: Buffer,
  sampleRate = 24000
): Promise<Buffer> {
  if (pcmBuffer.length === 0) {
    throw new Error('Cannot encode empty audio buffer.');
  }

  try {
    return await encodeWithFfmpeg(pcmBuffer, sampleRate);
  } catch {
    return encodeWithLameJs(pcmBuffer, sampleRate);
  }
}

function encodeWithFfmpeg(pcmBuffer: Buffer, sampleRate: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        's16le',
        '-ar',
        String(sampleRate),
        '-ac',
        '1',
        '-i',
        'pipe:0',
        '-codec:a',
        'libmp3lame',
        '-b:a',
        '128k',
        '-f',
        'mp3',
        'pipe:1',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );

    const outChunks: Buffer[] = [];
    const errChunks: Buffer[] = [];

    ffmpeg.stdout.on('data', (chunk: Buffer) => outChunks.push(chunk));
    ffmpeg.stderr.on('data', (chunk: Buffer) => errChunks.push(chunk));
    ffmpeg.on('error', (err) => reject(err));
    ffmpeg.on('close', (code) => {
      if (code === 0 && outChunks.length > 0) {
        resolve(Buffer.concat(outChunks));
      } else {
        reject(new Error(Buffer.concat(errChunks).toString('utf8') || `ffmpeg exited ${code}`));
      }
    });

    ffmpeg.stdin.write(pcmBuffer);
    ffmpeg.stdin.end();
  });
}

function encodeWithLameJs(pcmBuffer: Buffer, sampleRate: number): Buffer {
  const samples = new Int16Array(
    pcmBuffer.buffer,
    pcmBuffer.byteOffset,
    Math.floor(pcmBuffer.byteLength / 2)
  );
  const encoder = new Mp3Encoder(1, sampleRate, 128);
  const mp3Parts: Uint8Array[] = [];
  const blockSize = 1152;

  for (let i = 0; i < samples.length; i += blockSize) {
    const chunk = samples.subarray(i, i + blockSize);
    const mp3buf = encoder.encodeBuffer(chunk);
    if (mp3buf.length > 0) {
      mp3Parts.push(new Uint8Array(mp3buf));
    }
  }
  const endBuf = encoder.flush();
  if (endBuf.length > 0) {
    mp3Parts.push(new Uint8Array(endBuf));
  }

  return Buffer.concat(mp3Parts.map((u) => Buffer.from(u)));
}
