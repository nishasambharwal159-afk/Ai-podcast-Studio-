import { createTextInteractionWithFallback } from './geminiClient.ts';
import {
  alignScenesToTranscript,
  type RawSceneTimingInput,
} from '../src/utils/podcastUtils.ts';
import type {
  InputMode,
  PodcastLanguage,
  QuestionBreakdown,
  SceneVisualKind,
  TranscriptSegment,
  VideoCustomization,
  VideoScene,
} from '../src/types/podcast.ts';

export interface PlanVideoScenesInput {
  title: string;
  summary: string;
  sourceText: string;
  inputMode: InputMode;
  language: PodcastLanguage;
  transcript: TranscriptSegment[];
  actualDurationSec: number;
  videoCustomization: VideoCustomization;
}

export interface PlanVideoScenesResult {
  scenes: VideoScene[];
  questionAnalysis: QuestionBreakdown[];
}

const VALID_VISUAL_KINDS = new Set<SceneVisualKind>([
  'diagram',
  'flowchart',
  'timeline',
  'map',
  'scientific-demo',
  'historical-scene',
  'definition-card',
  'question-step',
  'summary-takeaways',
]);

const DEFAULT_ACCENTS = [
  '#6366f1',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
];

function sanitizeHexColor(input: string | undefined, idx: number): string {
  if (input && /^#[0-9a-f]{6}$/i.test(input.trim())) {
    return input.trim();
  }
  return DEFAULT_ACCENTS[idx % DEFAULT_ACCENTS.length];
}

export async function planVideoScenes(
  input: PlanVideoScenesInput
): Promise<PlanVideoScenesResult> {
  const {
    title,
    summary,
    sourceText,
    inputMode,
    language,
    transcript,
    actualDurationSec,
    videoCustomization,
  } = input;

  const targetSceneCount = Math.min(
    Math.max(transcript.length, 4),
    Math.max(6, Math.min(12, Math.round(transcript.length / 2)))
  );

  const indexedTranscript = transcript
    .map(
      (seg, idx) =>
        `[${idx}] (${seg.startTimeSec.toFixed(1)}s-${seg.endTimeSec.toFixed(1)}s) ${seg.speaker} (${seg.hostName}): ${seg.text}`
    )
    .join('\n');

  const languageNote =
    language === 'hindi'
      ? 'Write scene titles, labels, definitions, and steps in clear natural Hindi (Devanagari script) while preserving standard scientific symbols/formulas.'
      : language === 'hinglish'
        ? 'Write scene titles and explanations in crisp Hinglish or clear English technical labels matching the narration.'
        : 'Write all scene titles, labels, definitions, and steps in crisp educational English.';

  const prompt = `You are an award-winning educational animation director designing visual scenes synchronized 1:1 with the timed podcast narration below.

LESSON TITLE: ${title}
SUMMARY: ${summary}
INPUT MODE: ${inputMode === 'questions' ? 'Educational Questions (MUST explain step-by-step!)' : 'Document / Chapter Study Lesson'}
VIDEO VISUAL STYLE: ${videoCustomization.style} (${videoCustomization.aspectRatio})
${languageNote}

TASK:
1. Divide the ${transcript.length} narration segments into ${targetSceneCount} logical educational scenes so that EVERY topic, definition, historical/geographical/scientific concept, or question step discussed by the hosts appears on screen at the EXACT moment they talk about it.
2. For each scene, set "startSegmentIndex" (0 to ${Math.max(0, transcript.length - 1)}, strictly increasing, starting at 0 for scene 0).
3. Choose the BEST matching "visualKind" from:
   - "diagram" (labeled system parts, cycle, architecture, anatomy)
   - "flowchart" (cause-and-effect steps, inputs -> process -> outputs)
   - "timeline" (historical events, chronological stages, dates)
   - "map" (geographical regions, routes, movements, Earth/space scale)
   - "scientific-demo" (physics forces, chemical reactions, biology lab experiments)
   - "historical-scene" (eras, leaders, monuments, historical context)
   - "definition-card" (key term + clear definition + formula/fact)
   - "question-step" (step-by-step problem solving, given -> formula -> calculation -> result)
   - "summary-takeaways" (closing recap & key memory anchors)
4. Provide 2 to 5 concise "elements" ({ label, detail, stepNumber?, emphasis? }) with concrete facts/data from the lesson (NO placeholder text!).
5. Include 2 to 4 important "keywords" spoken during that scene so the player highlights them on screen, plus an optional "formulaOrFact" (equation, date, or core rule) and optional "definitionTerm" / "definitionText".
6. ${
    inputMode === 'questions'
      ? 'Populate "questionAnalysis" with every question from the source input, breaking each down into clear "steps", "finalAnswer", and "rememberPoints".'
      : 'If the source text contains explicit questions or key formulas/concepts worth quizzing, optionally include them in "questionAnalysis"; otherwise return an empty array.'
  }

TIMED NARRATION TRANSCRIPT:
${indexedTranscript}

SOURCE MATERIAL REFERENCE:
${sourceText.slice(0, 8000)}`;

  const interaction = await createTextInteractionWithFallback({
    input: prompt,
    system_instruction:
      'You design ultra-clear, topic-accurate educational animations synchronized to narration timestamps. Never invent random visuals unrelated to the spoken content.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          scenes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                startSegmentIndex: { type: 'integer' },
                title: { type: 'string' },
                subtitle: { type: 'string' },
                visualKind: {
                  type: 'string',
                  enum: [
                    'diagram',
                    'flowchart',
                    'timeline',
                    'map',
                    'scientific-demo',
                    'historical-scene',
                    'definition-card',
                    'question-step',
                    'summary-takeaways',
                  ],
                },
                visualInstruction: { type: 'string' },
                keywords: { type: 'array', items: { type: 'string' } },
                formulaOrFact: { type: 'string' },
                definitionTerm: { type: 'string' },
                definitionText: { type: 'string' },
                speakerMood: {
                  type: 'string',
                  enum: ['explaining', 'questioning', 'excited', 'summarizing'],
                },
                accentColor: { type: 'string' },
                elements: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      detail: { type: 'string' },
                      stepNumber: { type: 'integer' },
                      emphasis: {
                        type: 'string',
                        enum: ['primary', 'secondary', 'accent'],
                      },
                    },
                    required: ['label', 'detail'],
                  },
                },
              },
              required: [
                'startSegmentIndex',
                'title',
                'subtitle',
                'visualKind',
                'visualInstruction',
                'keywords',
                'elements',
                'speakerMood',
              ],
            },
          },
          questionAnalysis: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                steps: { type: 'array', items: { type: 'string' } },
                finalAnswer: { type: 'string' },
                rememberPoints: { type: 'array', items: { type: 'string' } },
              },
              required: ['question', 'steps', 'finalAnswer', 'rememberPoints'],
            },
          },
        },
        required: ['scenes', 'questionAnalysis'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
    scenes?: Array<
      Partial<RawSceneTimingInput> & {
        startSegmentIndex?: number;
        visualKind?: string;
      }
    >;
    questionAnalysis?: QuestionBreakdown[];
  };

  const rawList = Array.isArray(parsed.scenes) ? parsed.scenes : [];
  const sanitizedRaw: RawSceneTimingInput[] = rawList
    .filter((sc) => sc && typeof sc.title === 'string' && sc.title.trim().length > 0)
    .map((sc, idx) => {
      const kind = VALID_VISUAL_KINDS.has(sc.visualKind as SceneVisualKind)
        ? (sc.visualKind as SceneVisualKind)
        : inputMode === 'questions'
          ? 'question-step'
          : 'diagram';

      const mood =
        sc.speakerMood === 'questioning' ||
        sc.speakerMood === 'excited' ||
        sc.speakerMood === 'summarizing'
          ? sc.speakerMood
          : 'explaining';

      const elements = (Array.isArray(sc.elements) ? sc.elements : [])
        .filter((el) => el && typeof el.label === 'string' && el.label.trim().length > 0)
        .slice(0, 5)
        .map((el, elIdx) => ({
          label: el.label.trim().slice(0, 64),
          detail: (el.detail || '').trim().slice(0, 140),
          stepNumber: typeof el.stepNumber === 'number' ? el.stepNumber : elIdx + 1,
          emphasis:
            el.emphasis === 'primary' || el.emphasis === 'accent'
              ? el.emphasis
              : ('secondary' as const),
        }));

      if (elements.length === 0) {
        elements.push({
          label: sc.title!.trim().slice(0, 48),
          detail: (sc.subtitle || summary).trim().slice(0, 120),
          stepNumber: 1,
          emphasis: 'primary',
        });
      }

      return {
        id: `scene-${idx + 1}`,
        sceneIndex: idx,
        title: sc.title!.trim().slice(0, 80),
        subtitle: (sc.subtitle || '').trim().slice(0, 120),
        visualKind: kind,
        visualInstruction: (sc.visualInstruction || '').trim().slice(0, 220),
        keywords: (Array.isArray(sc.keywords) ? sc.keywords : [])
          .map((k) => String(k).trim())
          .filter(Boolean)
          .slice(0, 5),
        formulaOrFact: sc.formulaOrFact?.trim() || undefined,
        definitionTerm: sc.definitionTerm?.trim() || undefined,
        definitionText: sc.definitionText?.trim() || undefined,
        elements,
        speakerMood: mood,
        accentColor: sanitizeHexColor(sc.accentColor, idx),
        startSegmentIndex: sc.startSegmentIndex,
      };
    });

  if (sanitizedRaw.length === 0) {
    sanitizedRaw.push({
      id: 'scene-1',
      sceneIndex: 0,
      title: title.slice(0, 80),
      subtitle: summary.slice(0, 120),
      visualKind: inputMode === 'questions' ? 'question-step' : 'diagram',
      visualInstruction: 'Visual overview of the lesson concepts',
      keywords: title.split(/\s+/).slice(0, 3),
      elements: [{ label: 'Key Concept', detail: summary.slice(0, 120), stepNumber: 1, emphasis: 'primary' }],
      speakerMood: 'explaining',
      accentColor: DEFAULT_ACCENTS[0],
      startSegmentIndex: 0,
    });
  }

  const alignedScenes = alignScenesToTranscript(sanitizedRaw, transcript, actualDurationSec);

  const cleanQuestions: QuestionBreakdown[] = (
    Array.isArray(parsed.questionAnalysis) ? parsed.questionAnalysis : []
  )
    .filter((q) => q && typeof q.question === 'string' && q.question.trim().length > 0)
    .map((q) => ({
      question: q.question.trim(),
      steps: (Array.isArray(q.steps) ? q.steps : [])
        .map((s) => String(s).trim())
        .filter(Boolean),
      finalAnswer: String(q.finalAnswer || '').trim(),
      rememberPoints: (Array.isArray(q.rememberPoints) ? q.rememberPoints : [])
        .map((p) => String(p).trim())
        .filter(Boolean),
    }));

  return {
    scenes: alignedScenes,
    questionAnalysis: cleanQuestions,
  };
}
