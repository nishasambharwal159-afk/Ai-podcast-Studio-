import type {
  PodcastDuration,
  PodcastLanguage,
  PodcastSpeed,
  PodcastStyle,
  TranscriptSegment,
  VideoAspectRatio,
  VideoQuality,
  VideoScene,
} from '../types/podcast.ts';

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function chunkDocumentText(text: string, maxCharsPerChunk = 18000): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length <= maxCharsPerChunk) return [normalized];

  const chunks: string[] = [];
  const paragraphs = normalized.split(/\n{2,}/);
  let current = '';

  const flush = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const para of paragraphs) {
    if (para.length > maxCharsPerChunk) {
      flush();
      const sentences = para.split(/(?<=[.!?।])\s+/);
      let sentenceBuf = '';
      for (const sentence of sentences) {
        if (sentence.length > maxCharsPerChunk) {
          if (sentenceBuf.trim()) {
            chunks.push(sentenceBuf.trim());
            sentenceBuf = '';
          }
          for (let i = 0; i < sentence.length; i += maxCharsPerChunk) {
            chunks.push(sentence.slice(i, i + maxCharsPerChunk).trim());
          }
        } else if ((sentenceBuf + ' ' + sentence).trim().length > maxCharsPerChunk) {
          chunks.push(sentenceBuf.trim());
          sentenceBuf = sentence;
        } else {
          sentenceBuf = sentenceBuf ? `${sentenceBuf} ${sentence}` : sentence;
        }
      }
      if (sentenceBuf.trim()) {
        chunks.push(sentenceBuf.trim());
      }
    } else if ((current + '\n\n' + para).trim().length > maxCharsPerChunk) {
      flush();
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }

  flush();
  return chunks;
}

export function computeTargetWordCount(
  durationMinutes: PodcastDuration,
  speed: PodcastSpeed
): number {
  const wpm = speed === 'slow' ? 115 : speed === 'fast' ? 175 : 145;
  // Cap single-pass synthesis target responsibly while scaling smoothly across durations
  const rawTarget = durationMinutes * wpm;
  return Math.min(rawTarget, 4800);
}

export interface DialogueTurnInput {
  speaker: 'Host 1' | 'Host 2';
  text: string;
}

export function batchDialogueTurns<T extends DialogueTurnInput>(
  turns: T[],
  maxCharsPerBatch = 1200,
  maxTurnsPerBatch = 8
): T[][] {
  if (turns.length === 0) return [];
  const batches: T[][] = [];
  let currentBatch: T[] = [];
  let currentChars = 0;

  for (const turn of turns) {
    const turnLen = turn.text.length + 12;
    const exceedsChars = currentBatch.length > 0 && currentChars + turnLen > maxCharsPerBatch;
    const exceedsTurns = currentBatch.length >= maxTurnsPerBatch;
    if (exceedsChars || exceedsTurns) {
      batches.push(currentBatch);
      currentBatch = [];
      currentChars = 0;
    }
    currentBatch.push(turn);
    currentChars += turnLen;
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }
  return batches;
}

export function assignBatchTimestamps(
  batchTurns: Omit<TranscriptSegment, 'startTimeSec' | 'endTimeSec'>[],
  batchStartSec: number,
  batchDurationSec: number
): TranscriptSegment[] {
  if (batchTurns.length === 0) return [];
  const weights = batchTurns.map((t) => Math.max(t.text.trim().length, 1));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = batchStartSec;
  return batchTurns.map((turn, idx) => {
    const ratio = weights[idx] / totalWeight;
    const duration = batchDurationSec * ratio;
    const startTimeSec = Number(cursor.toFixed(2));
    const endTimeSec = Number(
      (idx === batchTurns.length - 1 ? batchStartSec + batchDurationSec : cursor + duration).toFixed(2)
    );
    cursor += duration;
    return {
      ...turn,
      startTimeSec,
      endTimeSec,
    };
  });
}

export function formatTimecode(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '00:00';
  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatTranscriptForCopy(
  title: string,
  language: PodcastLanguage,
  style: PodcastStyle,
  transcript: TranscriptSegment[]
): string {
  const header = `${title}\nLanguage: ${language.toUpperCase()} | Style: ${style}\n${'='.repeat(48)}\n\n`;
  const body = transcript
    .map((seg) => `[${formatTimecode(seg.startTimeSec)}] ${seg.speaker} (${seg.hostName}): ${seg.text}`)
    .join('\n\n');
  return header + body;
}

export function sanitizeFileName(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'ai-podcast-episode';
}

export function findActiveSegmentIndex(
  transcript: TranscriptSegment[],
  currentTimeSec: number
): number {
  if (transcript.length === 0) return -1;
  for (let i = 0; i < transcript.length; i++) {
    const seg = transcript[i];
    if (currentTimeSec >= seg.startTimeSec && currentTimeSec < seg.endTimeSec) {
      return i;
    }
  }
  if (currentTimeSec >= transcript[transcript.length - 1].startTimeSec) {
    return transcript.length - 1;
  }
  return 0;
}

export function cleanDisplayTranscriptText(text: string): string {
  return text
    .replace(/\|([^|]+)\|/g, '$1')
    .replace(/<laugh>/gi, '(laughs)')
    .replace(/<chuckle>/gi, '(chuckles)')
    .replace(/<(breath|gasp|sigh|pause)>/gi, '')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function formatExtractedPdfPages(pages: string[], totalPages?: number): string {
  const effectivePageCount = totalPages || pages.length;
  return pages
    .map((pageText, idx) => {
      const cleaned = String(pageText ?? '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (!cleaned) return '';
      return effectivePageCount > 1 ? `[Page ${idx + 1}]\n${cleaned}` : cleaned;
    })
    .filter(Boolean)
    .join('\n\n');
}

export function getVideoDimensions(
  quality: VideoQuality,
  aspectRatio: VideoAspectRatio
): { width: number; height: number } {
  const baseHeights: Record<VideoQuality, number> = {
    '480p': 480,
    '720p': 720,
    '1080p': 1080,
  };
  const h = baseHeights[quality];
  if (aspectRatio === '16:9') {
    const w = Math.round((h * 16) / 9);
    return {
      width: w % 2 === 0 ? w : w + 1,
      height: h % 2 === 0 ? h : h + 1,
    };
  }
  // Portrait 9:16 uses quality height as horizontal width (e.g., 720x1280)
  const w = h;
  const portraitH = Math.round((w * 16) / 9);
  return {
    width: w % 2 === 0 ? w : w + 1,
    height: portraitH % 2 === 0 ? portraitH : portraitH + 1,
  };
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3600000);
  const minutes = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrtSubtitles(transcript: TranscriptSegment[]): string {
  if (transcript.length === 0) return '';
  return transcript
    .map((seg, idx) => {
      const start = formatSrtTimestamp(seg.startTimeSec);
      const end = formatSrtTimestamp(Math.max(seg.endTimeSec, seg.startTimeSec + 0.4));
      return `${idx + 1}\n${start} --> ${end}\n${seg.hostName}: ${cleanDisplayTranscriptText(seg.text)}`;
    })
    .join('\n\n');
}

export function findActiveSceneIndex(
  scenes: VideoScene[],
  currentTimeSec: number
): number {
  if (scenes.length === 0) return -1;
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    if (currentTimeSec >= scene.startTimeSec && currentTimeSec < scene.endTimeSec) {
      return i;
    }
  }
  if (currentTimeSec >= scenes[scenes.length - 1].startTimeSec) {
    return scenes.length - 1;
  }
  return 0;
}

export interface RawSceneTimingInput extends Omit<VideoScene, 'startTimeSec' | 'endTimeSec'> {
  startSegmentIndex?: number;
  endSegmentIndex?: number;
}

export function alignScenesToTranscript(
  rawScenes: RawSceneTimingInput[],
  transcript: TranscriptSegment[],
  totalDurationSec?: number
): VideoScene[] {
  const totalDur = Math.max(
    totalDurationSec ?? transcript[transcript.length - 1]?.endTimeSec ?? 1,
    1
  );
  if (rawScenes.length === 0) return [];
  if (transcript.length === 0) {
    const slice = totalDur / rawScenes.length;
    return rawScenes.map((scene, idx) => ({
      ...scene,
      sceneIndex: idx,
      startTimeSec: Number((idx * slice).toFixed(2)),
      endTimeSec: Number(
        (idx === rawScenes.length - 1 ? totalDur : (idx + 1) * slice).toFixed(2)
      ),
    }));
  }

  const count = rawScenes.length;
  const maxSegIdx = transcript.length - 1;

  // Compute monotonic start segment indices for each scene
  const startIndices: number[] = [];
  for (let i = 0; i < count; i++) {
    const suggested = rawScenes[i].startSegmentIndex;
    const defaultStart = Math.floor((i * transcript.length) / count);
    let idx =
      typeof suggested === 'number' && Number.isFinite(suggested)
        ? Math.max(0, Math.min(maxSegIdx, Math.round(suggested)))
        : defaultStart;
    if (i === 0) {
      idx = 0;
    } else {
      const prev = startIndices[i - 1];
      const maxAllowed = Math.max(prev, transcript.length - (count - i));
      if (idx <= prev && maxAllowed > prev) {
        idx = prev + 1;
      } else if (idx < prev) {
        idx = prev;
      }
      idx = Math.min(idx, maxSegIdx);
    }
    startIndices.push(idx);
  }

  const aligned: VideoScene[] = [];
  for (let i = 0; i < count; i++) {
    const startSeg = transcript[startIndices[i]];
    const startTimeSec =
      i === 0 ? 0 : Number(Math.min(startSeg.startTimeSec, totalDur).toFixed(2));
    const endTimeSec =
      i === count - 1
        ? Number(totalDur.toFixed(2))
        : Number(
            Math.max(
              startTimeSec + 0.5,
              Math.min(transcript[startIndices[i + 1]].startTimeSec, totalDur)
            ).toFixed(2)
          );

    const { startSegmentIndex: _s, endSegmentIndex: _e, ...rest } = rawScenes[i];
    aligned.push({
      ...rest,
      sceneIndex: i,
      startTimeSec,
      endTimeSec,
    });
  }

  // Normalize contiguous boundaries so scene[i].end === scene[i+1].start
  for (let i = 0; i < aligned.length - 1; i++) {
    aligned[i].endTimeSec = aligned[i + 1].startTimeSec;
  }
  aligned[aligned.length - 1].endTimeSec = Number(totalDur.toFixed(2));
  return aligned;
}

export interface HighlightToken {
  text: string;
  highlighted: boolean;
}

export function splitTextByKeywords(text: string, keywords: string[]): HighlightToken[] {
  const cleanKeywords = keywords
    .map((k) => k.trim())
    .filter((k) => k.length >= 2)
    .sort((a, b) => b.length - a.length);

  if (!text || cleanKeywords.length === 0) {
    return text ? [{ text, highlighted: false }] : [];
  }

  const escaped = cleanKeywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);
  const keywordSet = new Set(cleanKeywords.map((k) => k.toLowerCase()));

  return parts
    .filter((p) => p.length > 0)
    .map((part) => ({
      text: part,
      highlighted: keywordSet.has(part.toLowerCase()),
    }));
}

