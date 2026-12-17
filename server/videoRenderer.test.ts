import test from 'node:test';
import assert from 'node:assert/strict';
import { createSilencePcm, encodePcmToMp3 } from './audioEncoder.ts';
import { buildFfmpegConcatManifest, renderMp4FromPlates } from './videoRenderer.ts';

// Minimal 2x2 valid RGB PNG buffer
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR4nGP4z8DwHwMAAf8B/e+p0GAAAAAASUVORK5CYII=';

test('buildFfmpegConcatManifest generates escaped concat entries with trailing repeat', () => {
  const manifest = buildFfmpegConcatManifest([
    { fileName: 'frame-0000.jpg', durationSec: 2.5 },
    { fileName: 'frame-0001.jpg', durationSec: 3.0 },
  ]);
  assert.ok(manifest.includes("file 'frame-0000.jpg'\nduration 2.5\n"));
  assert.ok(manifest.includes("file 'frame-0001.jpg'\nduration 3\nfile 'frame-0001.jpg'\n"));
});

test('renderMp4FromPlates muxes frames, MP3 audio, and UTF-8 subtitles into valid MP4', async () => {
  const pngBuf = Buffer.from(TINY_PNG_BASE64, 'base64');
  const pcm = createSilencePcm(1500, 24000);
  const mp3 = await encodePcmToMp3(pcm, 24000);

  const mp4 = await renderMp4FromPlates({
    frames: [
      { buffer: pngBuf, ext: 'png', durationSec: 0.75 },
      { buffer: pngBuf, ext: 'png', durationSec: 0.75 },
    ],
    audioBuffer: mp3,
    audioExt: 'mp3',
    width: 320,
    height: 180,
    srtSubtitles: '1\n00:00:00,000 --> 00:00:01,500\nRajesh: प्रकाश संश्लेषण\n',
  });

  assert.ok(mp4.length > 2000, `Expected real MP4 output, got ${mp4.length} bytes`);
  assert.equal(mp4.subarray(4, 8).toString('ascii'), 'ftyp');
});
