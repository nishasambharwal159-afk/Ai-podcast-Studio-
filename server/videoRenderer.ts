import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export interface FrameConcatEntry {
  fileName: string;
  durationSec: number;
}

export function buildFfmpegConcatManifest(entries: FrameConcatEntry[]): string {
  if (entries.length === 0) {
    throw new Error('At least one video frame is required to build a manifest.');
  }

  const lines: string[] = [];
  for (const entry of entries) {
    const safeDur = Math.max(0.08, Number(entry.durationSec.toFixed(3)));
    const escapedPath = entry.fileName.replace(/'/g, "'\\''");
    lines.push(`file '${escapedPath}'`);
    lines.push(`duration ${safeDur}`);
  }

  // FFmpeg concat demuxer requires the final file listed once more without duration
  const lastEscaped = entries[entries.length - 1].fileName.replace(/'/g, "'\\''");
  lines.push(`file '${lastEscaped}'`);
  return lines.join('\n') + '\n';
}

export interface RenderMp4Input {
  frames: { buffer: Buffer; ext: 'jpg' | 'png'; durationSec: number }[];
  audioBuffer: Buffer;
  audioExt?: 'mp3' | 'wav';
  width: number;
  height: number;
  srtSubtitles?: string;
}

function runFfmpeg(args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    const errChunks: Buffer[] = [];
    proc.stderr.on('data', (chunk: Buffer) => errChunks.push(chunk));
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        const errText = Buffer.concat(errChunks).toString('utf8').trim();
        reject(new Error(errText || `FFmpeg exited with code ${code}`));
      }
    });
  });
}

export async function renderMp4FromPlates(input: RenderMp4Input): Promise<Buffer> {
  const { frames, audioBuffer, audioExt = 'mp3', width, height, srtSubtitles } = input;
  if (frames.length === 0) {
    throw new Error('No animation frames provided for MP4 rendering.');
  }
  if (audioBuffer.length === 0) {
    throw new Error('Audio track is empty; cannot render MP4.');
  }

  const evenW = width % 2 === 0 ? width : width + 1;
  const evenH = height % 2 === 0 ? height : height + 1;

  const jobDir = path.join(os.tmpdir(), `ai-podcast-video-${crypto.randomUUID()}`);
  await fs.mkdir(jobDir, { recursive: true });

  try {
    const concatEntries: FrameConcatEntry[] = [];
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      const fileName = `frame-${String(i).padStart(4, '0')}.${f.ext}`;
      await fs.writeFile(path.join(jobDir, fileName), f.buffer);
      concatEntries.push({ fileName, durationSec: f.durationSec });
    }

    const manifest = buildFfmpegConcatManifest(concatEntries);
    await fs.writeFile(path.join(jobDir, 'concat.txt'), manifest, 'utf8');

    const audioFileName = `audio.${audioExt}`;
    await fs.writeFile(path.join(jobDir, audioFileName), audioBuffer);

    const hasSubtitles = Boolean(srtSubtitles && srtSubtitles.trim().length > 0);
    if (hasSubtitles) {
      await fs.writeFile(path.join(jobDir, 'subtitles.srt'), srtSubtitles!, 'utf8');
    }

    const args: string[] = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      'concat.txt',
      '-i',
      audioFileName,
    ];

    if (hasSubtitles) {
      args.push('-sub_charenc', 'UTF-8', '-i', 'subtitles.srt');
    }

    args.push(
      '-map',
      '0:v:0',
      '-map',
      '1:a:0'
    );

    if (hasSubtitles) {
      args.push('-map', '2:s:0', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=eng');
    }

    args.push(
      '-vf',
      `scale=${evenW}:${evenH}:flags=lanczos,fps=15,format=yuv420p`,
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-tune',
      'stillimage',
      '-crf',
      '23',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-shortest',
      '-movflags',
      '+faststart',
      'output.mp4'
    );

    await runFfmpeg(args, jobDir);
    return await fs.readFile(path.join(jobDir, 'output.mp4'));
  } finally {
    await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}
