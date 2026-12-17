import { Modality, type LiveServerMessage, type Session } from '@google/genai';
import {
  audioAi,
  createTextInteractionWithFallback,
  isModelOnQuotaCooldown,
  isQuotaOrRateLimitError,
  liveAi,
  markModelQuotaCooldown,
  withRetry,
} from './geminiClient.ts';
import {
  createSilencePcm,
  encodePcmToMp3,
  pcmDurationSeconds,
  stripWavHeaderIfPresent,
} from './audioEncoder.ts';
import {
  assignBatchTimestamps,
  batchDialogueTurns,
  chunkDocumentText,
  cleanDisplayTranscriptText,
  computeTargetWordCount,
} from '../src/utils/podcastUtils.ts';
import type {
  GenerationProgress,
  InputMode,
  PodcastCustomization,
  PodcastLanguage,
  PodcastSpeed,
  PodcastStyle,
  TranscriptSegment,
} from '../src/types/podcast.ts';

interface RawScriptSegment {
  speaker: 'Host 1' | 'Host 2';
  text: string;
}

interface GeneratedScriptResult {
  title: string;
  summary: string;
  segments: RawScriptSegment[];
}

export interface PodcastGenerationOutput {
  title: string;
  summary: string;
  transcript: TranscriptSegment[];
  actualDurationSec: number;
  mp3Base64: string;
  audioMimeType: string;
}

const STYLE_GUIDES: Record<PodcastStyle, string> = {
  educational:
    'Educational & insightful: break down complex ideas into crystal-clear explanations, use relatable analogies, highlight exam-worthy/core takeaways, and keep curiosity high.',
  friendly:
    'Friendly & warm conversation: lively banter, everyday examples, light humor, genuine curiosity, and approachable language as if two sharp friends are chatting over coffee.',
  news:
    'News & analytical roundtable: crisp broadcast pacing, headline framing, key implications, structured takeaways, and journalistic clarity.',
  storytelling:
    'Storytelling narrative: vivid scene-setting, cause-and-effect suspense, human context, and memorable narrative flow.',
  detailed:
    'Deep-dive detailed explanation: thorough step-by-step unpacking of mechanisms, nuances, edge cases, and concrete examples without glossing over important facts.',
};

const LANGUAGE_GUIDES: Record<PodcastLanguage, string> = {
  english:
    'Write the entire podcast dialogue in natural, fluent spoken English. Use conversational phrasing, rhetorical questions, and occasional natural speech cues like <breath> or |yeah| / |mhm| where natural.',
  hindi:
    'Write the entire podcast dialogue in natural, conversational Hindi using Devanagari script (हिंदी). Even if the source material is in English, translate and explain all concepts accurately in natural spoken Hindi (keeping essential technical terms clear). Use warm conversational expressions like "बिलकुल सही", "अरे वाह", "मतलब ये कि", and occasional <breath> cues—never stiff literal textbook translation.',
  hinglish:
    'Write the podcast dialogue in authentic urban Indian Hinglish: write Hindi words in Devanagari script and naturally mix English technical terms/phrases in Latin script (for example: "तो basically, जब हम Neural Networks की बात करते हैं, तो इसका main idea ये है..."). Keep it smooth, natural, and lively.',
};

function getSpeedInstruction(speed: PodcastSpeed): string {
  if (speed === 'slow') return 'Measured, relaxed, clear, unhurried teaching pace';
  if (speed === 'fast') return 'Energetic, crisp, brisk, upbeat broadcast pace';
  return 'Natural, engaging conversational studio pace';
}

function getLanguageCode(language: PodcastLanguage): string {
  if (language === 'hindi') return 'hi-IN';
  if (language === 'hinglish') return 'hi-IN';
  return 'en-US';
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;

  async function runner() {
    while (nextIdx < items.length) {
      const current = nextIdx++;
      results[current] = await worker(items[current], current);
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () =>
    runner()
  );
  await Promise.all(runners);
  return results;
}

async function condenseLongDocument(
  sourceText: string,
  language: PodcastLanguage,
  onProgress: (p: GenerationProgress) => void,
  signal?: AbortSignal
): Promise<{ condensedBrief: string; suggestedTitle: string }> {
  const chunks = chunkDocumentText(sourceText, 18000);
  if (chunks.length <= 1) {
    return { condensedBrief: sourceText, suggestedTitle: '' };
  }

  onProgress({
    stage: 'analyzing',
    progress: 12,
    message: `Analyzing ${chunks.length} sections of your document...`,
    detail: 'Preserving key concepts, examples, and structure across all pages',
  });

  const sectionNotes = await runWithConcurrency(chunks, 3, async (chunk, idx) => {
    if (signal?.aborted) throw new Error('Generation cancelled');
    const interaction = await createTextInteractionWithFallback({
      input: `Analyze Section ${idx + 1} of ${chunks.length} from a larger document. Extract ALL important concepts, facts, definitions, formulas, arguments, and concrete examples so nothing critical is lost when turning this into a ${language} podcast.\n\nSECTION TEXT:\n${chunk}`,
      system_instruction:
        'You are an expert research analyst preparing comprehensive briefing notes for podcast hosts. Never omit important facts or examples.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            sectionTopic: { type: 'string' },
            keyPoints: { type: 'array', items: { type: 'string' } },
            examplesAndData: { type: 'array', items: { type: 'string' } },
          },
          required: ['sectionTopic', 'keyPoints', 'examplesAndData'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      sectionTopic?: string;
      keyPoints?: string[];
      examplesAndData?: string[];
    };

    const pct = 12 + Math.round(((idx + 1) / chunks.length) * 18);
    onProgress({
      stage: 'analyzing',
      progress: pct,
      message: `Processed section ${idx + 1} of ${chunks.length}`,
      detail: parsed.sectionTopic || 'Extracting core concepts',
    });

    return `### Section ${idx + 1}: ${parsed.sectionTopic || 'Core Content'}\nKey Points:\n- ${(parsed.keyPoints || []).join('\n- ')}\nExamples & Evidence:\n- ${(parsed.examplesAndData || []).join('\n- ')}`;
  });

  return {
    condensedBrief: sectionNotes.join('\n\n'),
    suggestedTitle: '',
  };
}

async function generateScriptPart(params: {
  material: string;
  customization: PodcastCustomization;
  inputMode?: InputMode;
  targetWords: number;
  partIndex: number;
  totalParts: number;
  previousContext?: string;
  onProgress?: (p: GenerationProgress) => void;
  startPct?: number;
  endPct?: number;
  signal?: AbortSignal;
}): Promise<GeneratedScriptResult> {
  const {
    material,
    customization,
    inputMode = 'document',
    targetWords,
    partIndex,
    totalParts,
    previousContext,
    onProgress,
    startPct = 33,
    endPct = 49,
    signal,
  } = params;
  const { language, hosts, voiceType, style, speed } = customization;
  const h1Name = (customization.host1Name || 'Rajesh').trim() || 'Rajesh';
  const h2Name = (customization.host2Name || 'Ananya').trim() || 'Ananya';

  const isSolo = hosts === 1;
  const soloSpeaker: 'Host 1' | 'Host 2' = voiceType === 'female' ? 'Host 2' : 'Host 1';
  const hostSetup = isSolo
    ? `Single host format: output EVERY segment with speaker "${soloSpeaker}" (${voiceType === 'female' ? `${h2Name}, Female host` : `${h1Name}, Male host`}). Address the listener directly like an engaging solo podcast host.`
    : `Two-host conversational format: alternate naturally between "Host 1" (${h1Name}, Male voice) and "Host 2" (${h2Name}, Female voice). ${
        voiceType === 'female'
          ? `Host 2 (${h2Name}) leads the episode and introduces key themes while Host 1 (${h1Name}) asks sharp questions, adds examples, and co-explains.`
          : `Host 1 (${h1Name}) leads the episode and introduces key themes while Host 2 (${h2Name}) asks sharp questions, adds examples, and co-explains.`
      } Make them genuinely react to each other, ask curious questions, clarify tricky terms simply, give concrete examples, and avoid robotic turn-by-turn repetition.`;

  const partGuidance =
    totalParts > 1
      ? `This is Part ${partIndex + 1} of ${totalParts} of the episode. ${
          partIndex === 0
            ? 'Open the podcast warmly, hook the listener, introduce the topic, and cover the opening sections thoroughly.'
            : partIndex === totalParts - 1
              ? 'Continue seamlessly from the previous discussion without re-introducing the podcast, cover the remaining sections, and wrap up with a memorable conclusion and takeaways.'
              : 'Continue seamlessly from the previous discussion without repeating the intro or ending the show yet.'
        }${previousContext ? `\n\nPrevious dialogue ended with:\n${previousContext}` : ''}`
      : 'Structure the episode with a compelling hook/intro, thorough engaging exploration of all key points with examples, and a crisp closing takeaway.';

  const questionModeRule =
    inputMode === 'questions'
      ? '\n- QUESTION-SOLVING MODE: Do NOT just give the final answer! Break down every question step by step—first restate the question clearly, explain the intuition and relevant law/concept, walk through each calculation or reasoning step aloud, state the final answer, and share key exam points to remember.'
      : '';

  const prompt = `Create a natural, human-like podcast script covering the source material below.

TARGET LENGTH: Approximately ${targetWords} words across 10 to ${Math.max(18, Math.round(targetWords / 35))} dialogue turns.
STYLE: ${STYLE_GUIDES[style]}
PACING: ${getSpeedInstruction(speed)}
LANGUAGE REQUIREMENT: ${LANGUAGE_GUIDES[language]}
HOSTS: ${hostSetup}
STRUCTURE: ${partGuidance}

IMPORTANT RULES:
- Do NOT simply read the text aloud. Transform it into an engaging, understandable conversation.
- Cover all important ideas, facts, and examples from the source material accurately.
- Keep each individual speaking turn concise and natural (1 to 4 sentences per turn) so the conversation feels dynamic and lively.
- Do NOT prefix the "text" field with "Host 1:" or "Rajesh:"—put only the spoken dialogue inside "text".${questionModeRule}

SOURCE MATERIAL:
${material}`;

  const heartbeatDetails = [
    `Structuring ${language} dialogue in ${style} style...`,
    'Drafting natural host questions and analogies...',
    'Refining pacing and conversational transitions...',
    'Synchronizing speaker turns for voice synthesis...',
  ];
  let currentPct = startPct;
  let tick = 0;

  const heartbeatTimer = onProgress
    ? setInterval(() => {
        if (signal?.aborted) return;
        currentPct = Math.min(endPct, currentPct + 2);
        const detail = heartbeatDetails[tick % heartbeatDetails.length];
        tick += 1;
        onProgress({
          stage: 'scripting',
          progress: currentPct,
          message:
            totalParts > 1
              ? `Writing podcast script (Part ${partIndex + 1} of ${totalParts})...`
              : hosts === 1
                ? 'Writing natural solo podcast script...'
                : 'Writing natural two-host podcast script...',
          detail,
        });
      }, 2200)
    : null;

  let interaction;
  try {
    interaction = await createTextInteractionWithFallback({
      input: prompt,
      system_instruction:
        'You are an award-winning podcast producer and scriptwriter creating realistic, deeply engaging educational and conversational podcasts.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Compelling, concise podcast episode title in the target language or English.',
            },
            summary: {
              type: 'string',
              description: '2-sentence episode description summarizing what listeners will learn.',
            },
            segments: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  speaker: { type: 'string', enum: ['Host 1', 'Host 2'] },
                  text: { type: 'string' },
                },
                required: ['speaker', 'text'],
              },
            },
          },
          required: ['title', 'summary', 'segments'],
        },
      },
    });
  } finally {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
    }
  }

  const rawText = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(rawText) as Partial<GeneratedScriptResult>;

  const cleanedSegments: RawScriptSegment[] = (parsed.segments || [])
    .filter((seg) => seg && typeof seg.text === 'string' && seg.text.trim().length > 0)
    .map((seg) => ({
      speaker: isSolo ? soloSpeaker : seg.speaker === 'Host 2' ? 'Host 2' : 'Host 1',
      text: seg.text.replace(/^(Host\s*[12]|Rajesh|Ananya)\s*:\s*/i, '').trim(),
    }));

  if (cleanedSegments.length === 0) {
    throw new Error('The AI script generator returned an empty script. Please try again.');
  }

  return {
    title: parsed.title?.trim() || 'AI Podcast Episode',
    summary: parsed.summary?.trim() || 'An AI-generated podcast exploring your document.',
    segments: cleanedSegments,
  };
}

function alignPcmEvenBytes(buf: Buffer): Buffer {
  return buf.length % 2 === 0 ? buf : buf.subarray(0, buf.length - 1);
}

interface LiveVoiceSession {
  speakTurn: (text: string) => Promise<Buffer>;
  close: () => void;
}

async function createLiveVoiceSession(
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Zephyr',
  styleDesc: string
): Promise<LiveVoiceSession> {
  let pendingResolve: ((buf: Buffer) => void) | null = null;
  let pendingReject: ((err: Error) => void) | null = null;
  let chunks: Buffer[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  const session: Session = await liveAi.live.connect({
    model: 'gemini-4-live',
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName } },
      },
      systemInstruction: `You are a professional podcast voice actor (${styleDesc}). For every user message, speak ONLY the exact script text inside <speak>...</speak> verbatim, naturally and expressively, with zero extra words, commentary, or greetings.`,
    },
    callbacks: {
      onmessage: (message: LiveServerMessage) => {
        for (const part of message.serverContent?.modelTurn?.parts ?? []) {
          if (part.inlineData?.data) {
            chunks.push(Buffer.from(part.inlineData.data, 'base64'));
          }
        }
        if (message.serverContent?.turnComplete && pendingResolve) {
          if (timer) clearTimeout(timer);
          const resolve = pendingResolve;
          pendingResolve = null;
          pendingReject = null;
          const out = alignPcmEvenBytes(Buffer.concat(chunks));
          chunks = [];
          resolve(out);
        }
      },
      onerror: (err: unknown) => {
        if (pendingReject) {
          if (timer) clearTimeout(timer);
          const reject = pendingReject;
          pendingResolve = null;
          pendingReject = null;
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      },
      onclose: (ev: { code?: number; reason?: string }) => {
        if (pendingReject) {
          if (timer) clearTimeout(timer);
          const reject = pendingReject;
          pendingResolve = null;
          pendingReject = null;
          reject(
            new Error(
              `Live voice session closed unexpectedly (${ev?.code ?? 'unknown'} ${ev?.reason ?? ''})`.trim()
            )
          );
        }
      },
    },
  });

  const speakTurn = (text: string): Promise<Buffer> =>
    new Promise((resolve, reject) => {
      chunks = [];
      pendingResolve = resolve;
      pendingReject = reject;
      timer = setTimeout(() => {
        if (pendingReject) {
          const rej = pendingReject;
          pendingResolve = null;
          pendingReject = null;
          rej(new Error('Voice synthesis turn timed out.'));
        }
      }, 30000);

      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: `<speak>${text}</speak>` }] }],
        turnComplete: true,
      });
    });

  return {
    speakTurn,
    close: () => {
      if (timer) clearTimeout(timer);
      try {
        session.close();
      } catch {
        // Ignore close errors
      }
    },
  };
}

async function synthesizeAllViaLiveVoices(params: {
  segments: RawScriptSegment[];
  customization: PodcastCustomization;
  onProgress: (p: GenerationProgress) => void;
  signal?: AbortSignal;
}): Promise<{ pcmParts: Buffer[]; timedTranscript: TranscriptSegment[] }> {
  const { segments, customization, onProgress, signal } = params;
  const { hosts, voiceType, speed, style, language } = customization;
  const speedText = getSpeedInstruction(speed);
  const langLabel =
    language === 'hindi'
      ? 'natural conversational Hindi'
      : language === 'hinglish'
        ? 'natural Indian conversational Hinglish'
        : 'natural fluent English';
  const styleDesc = `${STYLE_GUIDES[style].split(':')[0]}, ${speedText}, speaking in ${langLabel}`;

  const soloVoice: 'Puck' | 'Kore' = voiceType === 'female' ? 'Kore' : 'Puck';
  let host1Session: LiveVoiceSession | null = null;
  let host2Session: LiveVoiceSession | null = null;

  try {
    if (hosts === 1) {
      host1Session = await createLiveVoiceSession(
        soloVoice,
        `${voiceType === 'female' ? 'Ananya, Female podcast host' : 'Rajesh, Male podcast host'}, ${styleDesc}`
      );
    } else {
      [host1Session, host2Session] = await Promise.all([
        createLiveVoiceSession(
          'Puck',
          `Rajesh, Male podcast host, warm expressive baritone, ${styleDesc}`
        ),
        createLiveVoiceSession(
          'Kore',
          `Ananya, Female podcast co-host, articulate bright engaging, ${styleDesc}`
        ),
      ]);
    }

    const turnPcms = new Array<Buffer>(segments.length);
    let completed = 0;

    const runSpeakerQueue = async (
      speakerFilter: 'Host 1' | 'Host 2' | 'ALL',
      session: LiveVoiceSession
    ) => {
      for (let i = 0; i < segments.length; i++) {
        if (signal?.aborted) throw new Error('Generation cancelled');
        const seg = segments[i];
        if (speakerFilter !== 'ALL' && seg.speaker !== speakerFilter) continue;

        const cleanSpoken = cleanDisplayTranscriptText(seg.text);
        let pcm = await session.speakTurn(cleanSpoken);
        if (pcm.length === 0) {
          pcm = createSilencePcm(500, 24000);
        }
        turnPcms[i] = pcm;
        completed += 1;
        const pct = 52 + Math.round((completed / segments.length) * 38);
        onProgress({
          stage: 'synthesizing',
          progress: pct,
          message: `Generating studio audio (${completed} of ${segments.length} turns)...`,
          detail:
            hosts === 2
              ? 'Recording Host 1 (Rajesh) and Host 2 (Ananya)'
              : `Recording ${voiceType === 'female' ? 'Female (Ananya)' : 'Male (Rajesh)'} host`,
        });
      }
    };

    if (hosts === 1 || !host2Session) {
      await runSpeakerQueue('ALL', host1Session);
    } else {
      await Promise.all([
        runSpeakerQueue('Host 1', host1Session),
        runSpeakerQueue('Host 2', host2Session),
      ]);
    }

    const pauseBuffer = createSilencePcm(100, 24000);
    const pauseSec = pcmDurationSeconds(pauseBuffer.length, 24000);
    const pcmParts: Buffer[] = [];
    const timedTranscript: TranscriptSegment[] = [];
    let cursorSec = 0;

    const h1Name = (customization.host1Name || 'Rajesh').trim() || 'Rajesh';
    const h2Name = (customization.host2Name || 'Ananya').trim() || 'Ananya';
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const pcm = alignPcmEvenBytes(turnPcms[i] || createSilencePcm(400, 24000));
      const durSec = pcmDurationSeconds(pcm.length, 24000);
      timedTranscript.push({
        id: `seg-${i + 1}`,
        speaker: seg.speaker,
        hostName: seg.speaker === 'Host 1' ? h1Name : h2Name,
        role: seg.speaker === 'Host 1' ? 'male' : 'female',
        text: cleanDisplayTranscriptText(seg.text),
        startTimeSec: Number(cursorSec.toFixed(2)),
        endTimeSec: Number((cursorSec + durSec).toFixed(2)),
      });
      pcmParts.push(pcm);
      cursorSec += durSec;
      if (i < segments.length - 1) {
        pcmParts.push(pauseBuffer);
        cursorSec += pauseSec;
      }
    }

    return { pcmParts, timedTranscript };
  } finally {
    host1Session?.close();
    host2Session?.close();
  }
}

async function synthesizeSingleSpeakerPcm(params: {
  text: string;
  language: PodcastLanguage;
  voice: 'Kore' | 'Charon';
  styleDesc: string;
}): Promise<Buffer> {
  const { text, language, voice, styleDesc } = params;
  const interaction = await withRetry(() =>
    audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: styleDesc,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: getLanguageCode(language),
            voice,
          },
        ],
      },
      stream: false,
      store: false,
    })
  );

  const b64 = interaction.output_audio?.data;
  if (!b64) {
    throw new Error('Voice synthesis returned empty audio data.');
  }
  return alignPcmEvenBytes(stripWavHeaderIfPresent(Buffer.from(b64, 'base64')));
}

async function synthesizeBatchPcm(
  batch: RawScriptSegment[],
  customization: PodcastCustomization
): Promise<Buffer> {
  const { hosts, voiceType, speed, style, language } = customization;
  const speedText = getSpeedInstruction(speed);
  const langLabel =
    language === 'hindi'
      ? 'natural conversational Hindi'
      : language === 'hinglish'
        ? 'natural Indian conversational Hinglish'
        : 'natural fluent English';

  const styleDesc = `${STYLE_GUIDES[style].split(':')[0]}, ${speedText}, speaking in ${langLabel}`;

  if (hosts === 1) {
    if (isModelOnQuotaCooldown('gemini-3.8-flash-lite-tts')) {
      throw new Error('TTS_QUOTA_COOLDOWN');
    }
    try {
      const combinedText = batch.map((s) => s.text).join(' ');
      return await synthesizeSingleSpeakerPcm({
        text: combinedText,
        language,
        voice: voiceType === 'female' ? 'Kore' : 'Charon',
        styleDesc,
      });
    } catch (err) {
      if (isQuotaOrRateLimitError(err)) {
        markModelQuotaCooldown('gemini-3.8-flash-lite-tts', err);
      }
      throw err;
    }
  }

  if (isModelOnQuotaCooldown('gemini-3.8-flash-tts')) {
    throw new Error('TTS_QUOTA_COOLDOWN');
  }

  // Dual-speaker natural podcast synthesis using gemini-3.8-flash-tts
  const ttsInputs = batch.map((seg) => ({
    type: 'text' as const,
    text: `${seg.speaker}: ${seg.text}`,
    annotations: [
      {
        type: 'speech_metadata' as const,
        speaker: seg.speaker,
        style:
          seg.speaker === 'Host 1'
            ? `Rajesh (Male podcast host): warm, clear, expressive baritone, ${styleDesc}`
            : `Ananya (Female podcast co-host): articulate, bright, engaging, ${styleDesc}`,
      },
    ],
  }));

  try {
    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: ttsInputs,
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: 'Host 1', voice: 'Puck' },
              { speaker: 'Host 2', voice: 'Kore' },
            ],
          },
        },
        stream: false,
        store: false,
      })
    );

    const b64 = interaction.output_audio?.data;
    if (!b64) {
      throw new Error('Dual-host voice synthesis returned empty audio data.');
    }
    return alignPcmEvenBytes(stripWavHeaderIfPresent(Buffer.from(b64, 'base64')));
  } catch (err) {
    if (isQuotaOrRateLimitError(err)) {
      markModelQuotaCooldown('gemini-3.8-flash-tts', err);
    }
    throw err;
  }
}

export async function generateFullPodcast(params: {
  sourceText: string;
  sourceName: string;
  customization: PodcastCustomization;
  inputMode?: InputMode;
  onProgress: (p: GenerationProgress) => void;
  signal?: AbortSignal;
}): Promise<PodcastGenerationOutput> {
  const { sourceText, customization, inputMode = 'document', onProgress, signal } = params;

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  onProgress({
    stage: 'analyzing',
    progress: 6,
    message: 'Understanding document context...',
    detail: 'Preparing content structure for podcast adaptation',
  });

  const { condensedBrief } = await condenseLongDocument(
    sourceText,
    customization.language,
    onProgress,
    signal
  );

  if (signal?.aborted) throw new Error('Generation cancelled');

  const totalTargetWords = computeTargetWordCount(
    customization.durationMinutes,
    customization.speed
  );
  const numParts =
    totalTargetWords <= 1350 ? 1 : totalTargetWords <= 2600 ? 2 : 3;
  const wordsPerPart = Math.round(totalTargetWords / numParts);
  const materialChunks =
    numParts === 1 ? [condensedBrief] : chunkDocumentText(condensedBrief, Math.ceil(condensedBrief.length / numParts));

  const allRawSegments: RawScriptSegment[] = [];
  let episodeTitle = '';
  let episodeSummary = '';

  for (let i = 0; i < numParts; i++) {
    if (signal?.aborted) throw new Error('Generation cancelled');
    const startPct = 32 + Math.round((i / numParts) * 18);
    const endPct = 32 + Math.round(((i + 1) / numParts) * 18) - 1;
    onProgress({
      stage: 'scripting',
      progress: startPct,
      message:
        numParts > 1
          ? `Writing podcast script (Part ${i + 1} of ${numParts})...`
          : customization.hosts === 1
            ? 'Writing natural solo podcast script...'
            : 'Writing natural two-host podcast script...',
      detail: `Crafting ${customization.language} dialogue in ${customization.style} style`,
    });

    const materialSlice = materialChunks[i] || condensedBrief;
    const prevContext =
      allRawSegments.length > 0
        ? allRawSegments
            .slice(-3)
            .map((s) => `${s.speaker}: ${s.text}`)
            .join('\n')
        : undefined;

    const part = await generateScriptPart({
      material: materialSlice,
      customization,
      inputMode,
      targetWords: wordsPerPart,
      partIndex: i,
      totalParts: numParts,
      previousContext: prevContext,
      onProgress,
      startPct,
      endPct: Math.max(startPct + 2, endPct),
      signal,
    });

    if (i === 0) {
      episodeTitle = part.title;
      episodeSummary = part.summary;
    }
    allRawSegments.push(...part.segments);
  }

  onProgress({
    stage: 'synthesizing',
    progress: 52,
    message: 'Synthesizing realistic AI voices...',
    detail: `${allRawSegments.length} dialogue turns queued for studio audio`,
  });

  const ttsModel =
    customization.hosts === 1 ? 'gemini-3.8-flash-lite-tts' : 'gemini-3.8-flash-tts';

  let finalPcmParts: Buffer[] = [];
  let timedTranscript: TranscriptSegment[] = [];

  const useLiveDirectly = isModelOnQuotaCooldown(ttsModel);

  if (!useLiveDirectly) {
    const batches = batchDialogueTurns(allRawSegments, 4000, 20);
    let completedBatches = 0;
    try {
      const batchPcmResults = await runWithConcurrency(batches, 2, async (batch) => {
        if (signal?.aborted) throw new Error('Generation cancelled');
        const pcm = await synthesizeBatchPcm(batch, customization);
        completedBatches += 1;
        const pct = 52 + Math.round((completedBatches / batches.length) * 38);
        onProgress({
          stage: 'synthesizing',
          progress: pct,
          message: `Generating studio audio (${completedBatches} of ${batches.length} batches)...`,
          detail:
            customization.hosts === 2
              ? 'Voicing Host 1 (Male) and Host 2 (Female)'
              : `Voicing ${customization.voiceType === 'female' ? 'Female' : 'Male'} host`,
        });
        return pcm;
      });

      const interBatchPause = createSilencePcm(150, 24000);
      const pauseDurationSec = pcmDurationSeconds(interBatchPause.length, 24000);
      let cursorSec = 0;
      let segCounter = 1;

      const h1Name = (customization.host1Name || 'Rajesh').trim() || 'Rajesh';
      const h2Name = (customization.host2Name || 'Ananya').trim() || 'Ananya';
      for (let b = 0; b < batches.length; b++) {
        const batchPcm = batchPcmResults[b];
        const batchDurSec = pcmDurationSeconds(batchPcm.length, 24000);
        const baseSegments = batches[b].map((raw) => ({
          id: `seg-${segCounter++}`,
          speaker: raw.speaker,
          hostName: raw.speaker === 'Host 1' ? h1Name : h2Name,
          role: (raw.speaker === 'Host 1' ? 'male' : 'female') as 'male' | 'female',
          text: cleanDisplayTranscriptText(raw.text),
        }));

        const timedBatch = assignBatchTimestamps(baseSegments, cursorSec, batchDurSec);
        timedTranscript.push(...timedBatch);

        finalPcmParts.push(batchPcm);
        cursorSec += batchDurSec;

        if (b < batches.length - 1) {
          finalPcmParts.push(interBatchPause);
          cursorSec += pauseDurationSec;
        }
      }
    } catch (err) {
      const isFallbackable =
        err instanceof Error &&
        (err.message === 'TTS_QUOTA_COOLDOWN' || isQuotaOrRateLimitError(err));
      if (!isFallbackable) {
        throw err;
      }
      finalPcmParts = [];
      timedTranscript = [];
      const liveResult = await synthesizeAllViaLiveVoices({
        segments: allRawSegments,
        customization,
        onProgress,
        signal,
      });
      finalPcmParts = liveResult.pcmParts;
      timedTranscript = liveResult.timedTranscript;
    }
  } else {
    const liveResult = await synthesizeAllViaLiveVoices({
      segments: allRawSegments,
      customization,
      onProgress,
      signal,
    });
    finalPcmParts = liveResult.pcmParts;
    timedTranscript = liveResult.timedTranscript;
  }

  if (signal?.aborted) throw new Error('Generation cancelled');

  onProgress({
    stage: 'encoding',
    progress: 93,
    message: 'Mastering MP3 audio and syncing transcript...',
    detail: 'Encoding 128 kbps MP3 with synchronized speaker timecodes',
  });

  const combinedPcm = Buffer.concat(finalPcmParts);
  const actualDurationSec = Number(pcmDurationSeconds(combinedPcm.length, 24000).toFixed(2));
  const mp3Buffer = await encodePcmToMp3(combinedPcm, 24000);

  onProgress({
    stage: 'complete',
    progress: 100,
    message: 'Podcast ready to play!',
    detail: `${timedTranscript.length} dialogue segments · MP3 mastered`,
  });

  return {
    title: episodeTitle,
    summary: episodeSummary,
    transcript: timedTranscript,
    actualDurationSec,
    mp3Base64: mp3Buffer.toString('base64'),
    audioMimeType: 'audio/mpeg',
  };
}

export async function synthesizeVoiceoverAudio(params: {
  text: string;
  language: PodcastLanguage;
  voiceType: 'male' | 'female';
  speed: PodcastSpeed;
  style: PodcastStyle;
}): Promise<{ mp3Base64: string; audioMimeType: string; actualDurationSec: number }> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const cleanedText = cleanDisplayTranscriptText(params.text).slice(0, 4500);
  const speedText = getSpeedInstruction(params.speed);
  const langLabel =
    params.language === 'hindi'
      ? 'natural spoken Hindi'
      : params.language === 'hinglish'
        ? 'natural Indian Hinglish'
        : 'natural clear English';
  const styleDesc = `${STYLE_GUIDES[params.style].split(':')[0]}, ${speedText}, speaking in ${langLabel}`;
  const voice: 'Kore' | 'Charon' = params.voiceType === 'female' ? 'Kore' : 'Charon';

  let pcm: Buffer;
  if (!isModelOnQuotaCooldown('gemini-3.8-flash-lite-tts')) {
    try {
      pcm = await synthesizeSingleSpeakerPcm({
        text: cleanedText,
        language: params.language,
        voice,
        styleDesc,
      });
    } catch (err) {
      if (isQuotaOrRateLimitError(err)) {
        markModelQuotaCooldown('gemini-3.8-flash-lite-tts', err);
        const liveVoice: 'Puck' | 'Kore' = params.voiceType === 'female' ? 'Kore' : 'Puck';
        const session = await createLiveVoiceSession(liveVoice, styleDesc);
        try {
          pcm = await session.speakTurn(cleanedText);
        } finally {
          session.close();
        }
      } else {
        throw err;
      }
    }
  } else {
    const liveVoice: 'Puck' | 'Kore' = params.voiceType === 'female' ? 'Kore' : 'Puck';
    const session = await createLiveVoiceSession(liveVoice, styleDesc);
    try {
      pcm = await session.speakTurn(cleanedText);
    } finally {
      session.close();
    }
  }

  const aligned = alignPcmEvenBytes(pcm.length > 0 ? pcm : createSilencePcm(500, 24000));
  const actualDurationSec = Number(pcmDurationSeconds(aligned.length, 24000).toFixed(2));
  const mp3Buffer = await encodePcmToMp3(aligned, 24000);

  return {
    mp3Base64: mp3Buffer.toString('base64'),
    audioMimeType: 'audio/mpeg',
    actualDurationSec,
  };
}

export async function generatePodcastScriptOnly(params: {
  sourceText: string;
  sourceName: string;
  inputMode?: InputMode;
  customization: PodcastCustomization;
}): Promise<{
  title: string;
  summary: string;
  transcript: TranscriptSegment[];
  estimatedDurationSec: number;
}> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const targetWords = computeTargetWordCount(
    params.customization.durationMinutes,
    params.customization.speed
  );
  const generated = await generateScriptPart({
    material: params.sourceText.trim().slice(0, 26000),
    customization: params.customization,
    inputMode: params.inputMode || 'document',
    targetWords: Math.min(targetWords, 1400),
    partIndex: 0,
    totalParts: 1,
  });

  const h1Name = (params.customization.host1Name || 'Rajesh').trim() || 'Rajesh';
  const h2Name = (params.customization.host2Name || 'Ananya').trim() || 'Ananya';

  const totalWords = generated.segments.reduce(
    (sum, s) => sum + s.text.split(/\s+/).filter(Boolean).length,
    0
  );
  const estimatedDurationSec = Math.max(20, Math.round((totalWords / 145) * 60));

  const baseSegments = generated.segments.map((seg, idx) => ({
    id: `seg-${idx + 1}`,
    speaker: seg.speaker,
    hostName: seg.speaker === 'Host 1' ? h1Name : h2Name,
    role: (seg.speaker === 'Host 1' ? 'male' : 'female') as 'male' | 'female',
    text: cleanDisplayTranscriptText(seg.text),
  }));

  const transcript = assignBatchTimestamps(baseSegments, 0, estimatedDurationSec);

  return {
    title: generated.title,
    summary: generated.summary,
    transcript,
    estimatedDurationSec,
  };
}

