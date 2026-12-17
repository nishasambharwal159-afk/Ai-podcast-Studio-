import { createTextInteractionWithFallback } from './geminiClient.ts';
import type {
  FlashcardsData,
  ImportantQuestionsData,
  LearningPathRecord,
  LearningPathStep,
  MindMapData,
  PodcastLanguage,
  ProductivityTransformKind,
  QuizData,
  RevisionData,
  SmartNotesData,
  StudyArtifactPayload,
  StudyFormat,
  SummaryData,
  TutorMode,
} from '../src/types/podcast.ts';

function languageInstruction(language: PodcastLanguage): string {
  if (language === 'hindi') {
    return 'Respond in natural, clear Hindi using Devanagari script (हिंदी), keeping technical symbols and formulas accurate.';
  }
  if (language === 'hinglish') {
    return 'Respond in clear Hinglish (Devanagari Hindi mixed naturally with essential English technical terms).';
  }
  return 'Respond in clear, structured educational English.';
}

const TUTOR_MODE_INSTRUCTIONS: Record<TutorMode, string> = {
  'ask-anything':
    'Answer directly, clearly, and thoroughly with concrete examples and intuition.',
  teacher:
    'Explain like a patient master teacher: start with a 1-sentence core idea, unpack intuition with an everyday analogy, walk through details clearly, and verify understanding.',
  'difficult-topic':
    'Deconstruct this tough concept from first principles: identify why learners get confused, explain each layer simply, and connect it to concrete examples.',
  'step-by-step':
    'Solve the problem strictly step by step: State Given Information -> Identify Rule/Formula -> Show Every Intermediate Step -> State Final Answer clearly -> Common Mistake to Avoid.',
  'image-solver':
    'Carefully inspect the uploaded image (handwritten notes, equation, diagram, or question). Transcribe what is shown, then explain or solve it clearly step by step.',
  'pdf-qa':
    'Prioritize the uploaded document material strictly when answering. Ground every claim in the document text and cite the relevant section/topic from the document.',
};

export interface TutorChatRequest {
  message: string;
  mode: TutorMode;
  language: PodcastLanguage;
  simpleMode: boolean;
  documentTitle?: string;
  documentText?: string;
  imageBase64?: string;
  imageMimeType?: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
}

export interface TutorChatResponse {
  answer: string;
  followUpSuggestions: string[];
  citedContext?: string;
}

export async function runTutorChat(
  req: TutorChatRequest
): Promise<TutorChatResponse> {
  const docSlice = req.documentText?.trim().slice(0, 24000) || '';
  const historySlice = (req.history || []).slice(-8);

  const historyBlock =
    historySlice.length > 0
      ? `\nRECENT CONVERSATION HISTORY:\n${historySlice
          .map((m) => `${m.role === 'user' ? 'Student' : 'AI Tutor'}: ${m.text}`)
          .join('\n')}\n`
      : '';

  const docBlock = docSlice
    ? `\nUPLOADED DOCUMENT CONTEXT (${req.documentTitle || 'Study Document'}):\n"""\n${docSlice}\n"""\nCRITICAL: Prioritize the uploaded document above when answering. Mention if the question goes beyond the uploaded pages.\n`
    : '';

  const promptText = `${historyBlock}${docBlock}
STUDENT QUESTION:
${req.message}

Return JSON with:
- "answer": complete, clear markdown-free (clean paragraphs, numbered steps, or bullet lines with "- ") educational response.
- "followUpSuggestions": exactly 3 short, natural follow-up questions the student could click next.
- "citedContext": short phrase naming which uploaded document section/topic was referenced (empty string if no document was used).`;

  const systemInstruction = `You are an expert personal AI Study Tutor inside an educational studio.
Mode instruction: ${TUTOR_MODE_INSTRUCTIONS[req.mode]}
${
  req.simpleMode
    ? 'SIMPLE LANGUAGE MODE ENABLED: Use short sentences, plain everyday words, zero unnecessary jargon, and relatable real-life analogies.'
    : 'Balance clarity with academic accuracy.'
}
${languageInstruction(req.language)}`;

  const inputPayload =
    req.imageBase64 && req.imageMimeType
      ? [
          {
            type: 'image' as const,
            mime_type: req.imageMimeType,
            data: req.imageBase64,
          },
          {
            type: 'text' as const,
            text: promptText,
          },
        ]
      : promptText;

  const interaction = await createTextInteractionWithFallback({
    input: inputPayload,
    system_instruction: systemInstruction,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          answer: { type: 'string' },
          followUpSuggestions: {
            type: 'array',
            items: { type: 'string' },
          },
          citedContext: { type: 'string' },
        },
        required: ['answer', 'followUpSuggestions'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
    answer?: string;
    followUpSuggestions?: string[];
    citedContext?: string;
  };

  return {
    answer:
      parsed.answer?.trim() ||
      'I reviewed your question, please rephrase or share a bit more detail so I can help clearly.',
    followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
      ? parsed.followUpSuggestions.slice(0, 3)
      : [],
    citedContext: parsed.citedContext?.trim() || undefined,
  };
}

export interface GenerateStudyMaterialRequest {
  format: StudyFormat;
  sourceText: string;
  sourceName?: string;
  language: PodcastLanguage;
  summaryLength?: 'short' | 'medium' | 'detailed';
  marksTier?: 'mixed' | '2' | '5' | '10';
  itemCount?: number;
}

export interface GenerateStudyMaterialResponse {
  title: string;
  format: StudyFormat;
  data: StudyArtifactPayload;
}

const BRANCH_COLORS = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

export async function generateStudyMaterial(
  req: GenerateStudyMaterialRequest
): Promise<GenerateStudyMaterialResponse> {
  const material = req.sourceText.trim().slice(0, 26000);
  const langRule = languageInstruction(req.language);
  const sourceLabel = req.sourceName?.trim() || 'Study Material';

  if (req.format === 'notes') {
    const interaction = await createTextInteractionWithFallback({
      input: `Create comprehensive, well-structured Smart Study Notes from the material below (${sourceLabel}).\n${langRule}\n\nSOURCE:\n${material}`,
      system_instruction:
        'You create organized, high-retention study notes with logical sections, clear bullet points, callout highlights, and essential glossary terms.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            overview: { type: 'string' },
            sections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  heading: { type: 'string' },
                  bullets: { type: 'array', items: { type: 'string' } },
                  callout: { type: 'string' },
                },
                required: ['heading', 'bullets'],
              },
            },
            keyTerms: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  definition: { type: 'string' },
                },
                required: ['term', 'definition'],
              },
            },
          },
          required: ['title', 'overview', 'sections', 'keyTerms'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as SmartNotesData & {
      title?: string;
    };
    return {
      title: parsed.title || `${sourceLabel} — Smart Notes`,
      format: 'notes',
      data: {
        overview: parsed.overview || '',
        sections: Array.isArray(parsed.sections) ? parsed.sections : [],
        keyTerms: Array.isArray(parsed.keyTerms) ? parsed.keyTerms : [],
      },
    };
  }

  if (req.format === 'summary') {
    const preferred = req.summaryLength || 'medium';
    const interaction = await createTextInteractionWithFallback({
      input: `Generate a three-tier AI Summary (short ~2 sentences, medium ~1-2 paragraphs, detailed multi-paragraph) plus 5 key takeaways for "${sourceLabel}".\n${langRule}\n\nSOURCE:\n${material}`,
      system_instruction:
        'You synthesize documents into accurate, multi-depth summaries preserving critical ideas, numbers, and examples.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            shortSummary: { type: 'string' },
            mediumSummary: { type: 'string' },
            detailedSummary: { type: 'string' },
            keyTakeaways: { type: 'array', items: { type: 'string' } },
          },
          required: ['title', 'shortSummary', 'mediumSummary', 'detailedSummary', 'keyTakeaways'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as Omit<
      SummaryData,
      'length'
    > & { title?: string };
    return {
      title: parsed.title || `${sourceLabel} — AI Summary`,
      format: 'summary',
      data: {
        length: preferred,
        shortSummary: parsed.shortSummary || '',
        mediumSummary: parsed.mediumSummary || '',
        detailedSummary: parsed.detailedSummary || '',
        keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : [],
      },
    };
  }

  if (req.format === 'mindmap') {
    const interaction = await createTextInteractionWithFallback({
      input: `Build a structured visual AI Mind Map for "${sourceLabel}" showing 4 to 6 main conceptual branches and 2 to 4 concrete child nodes per branch.\n${langRule}\n\nSOURCE:\n${material}`,
      system_instruction:
        'You map complex subjects into clear hierarchical concept graphs with crisp branch titles and concise child node explanations.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            centralTopic: { type: 'string' },
            overview: { type: 'string' },
            branches: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  summary: { type: 'string' },
                  children: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        detail: { type: 'string' },
                      },
                      required: ['title', 'detail'],
                    },
                  },
                },
                required: ['title', 'summary', 'children'],
              },
            },
          },
          required: ['title', 'centralTopic', 'overview', 'branches'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      title?: string;
      centralTopic?: string;
      overview?: string;
      branches?: { title: string; summary: string; children: { title: string; detail: string }[] }[];
    };
    const data: MindMapData = {
      centralTopic: parsed.centralTopic || sourceLabel,
      overview: parsed.overview || '',
      branches: (parsed.branches || []).map((b, i) => ({
        id: `branch-${i + 1}`,
        title: b.title,
        color: BRANCH_COLORS[i % BRANCH_COLORS.length],
        summary: b.summary,
        children: Array.isArray(b.children) ? b.children : [],
      })),
    };
    return {
      title: parsed.title || `${sourceLabel} — Mind Map`,
      format: 'mindmap',
      data,
    };
  }

  if (req.format === 'flashcards') {
    const count = Math.min(16, Math.max(6, req.itemCount || 10));
    const interaction = await createTextInteractionWithFallback({
      input: `Generate ${count} high-yield question-and-answer flashcards from "${sourceLabel}" covering key concepts, definitions, and cause-effect relationships.\n${langRule}\n\nSOURCE:\n${material}`,
      system_instruction:
        'You create active-recall flashcards with sharp prompts on the front, concise accurate answers on the back, and subtle memory hints.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            cards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string' },
                  back: { type: 'string' },
                  hint: { type: 'string' },
                  topic: { type: 'string' },
                },
                required: ['front', 'back', 'topic'],
              },
            },
          },
          required: ['title', 'cards'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      title?: string;
      cards?: { front: string; back: string; hint?: string; topic: string }[];
    };
    const data: FlashcardsData = {
      cards: (parsed.cards || []).map((c, idx) => ({
        id: `fc-${Date.now()}-${idx}`,
        front: c.front,
        back: c.back,
        hint: c.hint,
        topic: c.topic || 'Core Concept',
        mastered: false,
      })),
    };
    return {
      title: parsed.title || `${sourceLabel} — Flashcards`,
      format: 'flashcards',
      data,
    };
  }

  if (req.format === 'quiz') {
    const count = Math.min(12, Math.max(5, req.itemCount || 8));
    const interaction = await createTextInteractionWithFallback({
      input: `Create an interactive ${count}-question quiz from "${sourceLabel}" including MCQs (4 options), True/False (2 options: "True", "False"), and short conceptual check questions (4 plausible options or exact answer).\nEnsure every "correctAnswer" matches one of the "options" strings verbatim for MCQ and True/False.\n${langRule}\n\nSOURCE:\n${material}`,
      system_instruction:
        'You design fair, insightful educational assessments with clear explanations for each correct answer.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['mcq', 'true-false', 'short'] },
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctAnswer: { type: 'string' },
                  explanation: { type: 'string' },
                },
                required: ['type', 'question', 'options', 'correctAnswer', 'explanation'],
              },
            },
          },
          required: ['title', 'questions'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
      title?: string;
      questions?: {
        type: 'mcq' | 'true-false' | 'short';
        question: string;
        options: string[];
        correctAnswer: string;
        explanation: string;
      }[];
    };
    const data: QuizData = {
      questions: (parsed.questions || []).map((q, idx) => ({
        id: `q-${Date.now()}-${idx}`,
        type: q.type || 'mcq',
        question: q.question,
        options: Array.isArray(q.options) ? q.options : [],
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
      })),
    };
    return {
      title: parsed.title || `${sourceLabel} — Practice Quiz`,
      format: 'quiz',
      data,
    };
  }

  if (req.format === 'revision') {
    const interaction = await createTextInteractionWithFallback({
      input: `Create a high-speed Exam Revision Sheet from "${sourceLabel}": a 1-minute recap, 6–8 must-know facts/formulas, 4 common student mistakes to avoid, and a rapid pre-exam self-checklist.\n${langRule}\n\nSOURCE:\n${material}`,
      system_instruction:
        'You create crisp, high-impact rapid revision materials that help learners recall whole chapters in minutes.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            oneMinuteRecap: { type: 'string' },
            mustKnowFacts: { type: 'array', items: { type: 'string' } },
            commonMistakes: { type: 'array', items: { type: 'string' } },
            rapidChecklist: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'title',
            'oneMinuteRecap',
            'mustKnowFacts',
            'commonMistakes',
            'rapidChecklist',
          ],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as RevisionData & {
      title?: string;
    };
    return {
      title: parsed.title || `${sourceLabel} — Quick Revision`,
      format: 'revision',
      data: {
        oneMinuteRecap: parsed.oneMinuteRecap || '',
        mustKnowFacts: Array.isArray(parsed.mustKnowFacts) ? parsed.mustKnowFacts : [],
        commonMistakes: Array.isArray(parsed.commonMistakes) ? parsed.commonMistakes : [],
        rapidChecklist: Array.isArray(parsed.rapidChecklist) ? parsed.rapidChecklist : [],
      },
    };
  }

  // important-questions
  const marksTier = req.marksTier || 'mixed';
  const tierRule =
    marksTier === 'mixed'
      ? 'Generate a balanced exam set mixing 2-mark, 5-mark, and 10-mark questions with depth-appropriate model answers.'
      : `Generate 6 important ${marksTier}-mark exam questions with depth-appropriate model answers matching a ${marksTier}-mark rubric.`;

  const interaction = await createTextInteractionWithFallback({
    input: `${tierRule}\nSource: "${sourceLabel}".\n${langRule}\n\nSOURCE:\n${material}`,
    system_instruction:
      'You write exam-focused important questions with clear, structured model answers and specific examiner marking tips.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                marks: { type: 'integer' },
                question: { type: 'string' },
                modelAnswer: { type: 'string' },
                scoringTips: { type: 'string' },
              },
              required: ['marks', 'question', 'modelAnswer', 'scoringTips'],
            },
          },
        },
        required: ['title', 'items'],
      },
    },
  });
  const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
    title?: string;
    items?: { marks: number; question: string; modelAnswer: string; scoringTips: string }[];
  };
  const data: ImportantQuestionsData = {
    marksTier,
    items: (parsed.items || []).map((it, idx) => ({
      id: `iq-${Date.now()}-${idx}`,
      marks: Number(it.marks) || (marksTier === 'mixed' ? 5 : Number(marksTier)),
      question: it.question,
      modelAnswer: it.modelAnswer,
      scoringTips: it.scoringTips,
    })),
  };
  return {
    title: parsed.title || `${sourceLabel} — Important Questions`,
    format: 'important-questions',
    data,
  };
}

export interface GenerateLearningPathRequest {
  subject: string;
  topic: string;
  level: 'beginner' | 'intermediate' | 'exam-prep';
  language: PodcastLanguage;
  sourceText?: string;
}

export async function generateLearningPath(
  req: GenerateLearningPathRequest
): Promise<Omit<LearningPathRecord, 'id' | 'completedStepIds' | 'createdAt' | 'updatedAt'>> {
  const langRule = languageInstruction(req.language);
  const optionalSource = req.sourceText?.trim()
    ? `\nREFERENCE MATERIAL TO INCORPORATE:\n${req.sourceText.trim().slice(0, 12000)}\n`
    : '';

  const prompt = `Create a structured 7-stage Learning Path for Subject "${req.subject}", Topic "${req.topic}", Level "${req.level}".
Follow this natural progression across the 7 stages:
1. Introduction
2. Basic Concepts
3. Detailed Explanation
4. Important Definitions
5. Practice Questions
6. Revision
7. Final Quiz

For EVERY stage, provide:
- "stageType": stage name (e.g., "Introduction")
- "title": crisp topic-specific lesson title
- "summary": 1-2 sentence overview
- "explanation": clear 2-3 paragraph lesson content with concrete examples
- "keyTerms": 2-4 essential terms with short definitions
- "practicePrompt": an active thinking or problem prompt for the learner
- "checkQuestion": 1 MCQ check with 4 options and "correctAnswer" matching one option verbatim + explanation.

${langRule}
${optionalSource}`;

  const interaction = await createTextInteractionWithFallback({
    input: prompt,
    system_instruction:
      'You are a master curriculum architect building progressive, self-contained learning paths.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          overview: { type: 'string' },
          steps: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                stageType: { type: 'string' },
                title: { type: 'string' },
                summary: { type: 'string' },
                explanation: { type: 'string' },
                keyTerms: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      term: { type: 'string' },
                      definition: { type: 'string' },
                    },
                    required: ['term', 'definition'],
                  },
                },
                practicePrompt: { type: 'string' },
                checkQuestion: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctAnswer: { type: 'string' },
                    explanation: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctAnswer', 'explanation'],
                },
              },
              required: [
                'stageType',
                'title',
                'summary',
                'explanation',
                'keyTerms',
                'practicePrompt',
                'checkQuestion',
              ],
            },
          },
        },
        required: ['title', 'overview', 'steps'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
    title?: string;
    overview?: string;
    steps?: Omit<LearningPathStep, 'id' | 'order'>[];
  };

  const steps: LearningPathStep[] = (parsed.steps || []).map((step, idx) => ({
    id: `step-${idx + 1}`,
    order: idx + 1,
    stageType: step.stageType || `Stage ${idx + 1}`,
    title: step.title,
    summary: step.summary,
    explanation: step.explanation,
    keyTerms: Array.isArray(step.keyTerms) ? step.keyTerms : [],
    practicePrompt: step.practicePrompt || '',
    checkQuestion: step.checkQuestion,
  }));

  return {
    subject: req.subject,
    topic: req.topic,
    level: req.level,
    language: req.language,
    title: parsed.title || `${req.topic} — Learning Path`,
    overview: parsed.overview || '',
    steps,
  };
}

export interface ProductivityTransformRequest {
  kind: ProductivityTransformKind;
  sourceText: string;
  sourceName?: string;
  language: PodcastLanguage;
  targetLanguage?: string;
  rewriteTone?: 'Academic' | 'Simple' | 'Concise' | 'Engaging';
}

export interface ProductivityTransformResponse {
  title: string;
  primaryResult: string;
  highlights: string[];
  structuredItems: { label: string; detail: string; note?: string }[];
}

export async function runProductivityTransform(
  req: ProductivityTransformRequest
): Promise<ProductivityTransformResponse> {
  const material = req.sourceText.trim().slice(0, 26000);
  const sourceLabel = req.sourceName?.trim() || 'Document';
  const langRule = languageInstruction(req.language);

  let taskPrompt = '';
  let systemRole = 'You are a precise, helpful AI educational writing and analysis assistant.';

  switch (req.kind) {
    case 'translate': {
      const target = req.targetLanguage?.trim() || 'Hindi';
      systemRole =
        'You are a native bilingual educational translator preserving technical accuracy, meaning, and natural fluency.';
      taskPrompt = `Translate the following text from "${sourceLabel}" into ${target}.
Return JSON with:
- "title": short translated heading
- "primaryResult": complete, fluent ${target} translation
- "highlights": 3–4 key terms with their ${target} equivalents
- "structuredItems": paragraph-by-paragraph or key phrase comparisons where "label" is source snippet and "detail" is ${target} rendering.`;
      break;
    }
    case 'grammar': {
      systemRole =
        'You are a meticulous writing editor fixing grammar, punctuation, clarity, and awkward phrasing while preserving the author voice.';
      taskPrompt = `Check grammar, spelling, punctuation, and clarity in the text below. ${langRule}
Return JSON with:
- "title": short summary like "Grammar & Style Review"
- "primaryResult": fully corrected and polished version of the text
- "highlights": 3–5 overall writing strengths or readability observations
- "structuredItems": each specific correction where "label" is "Original -> Corrected" and "detail" explains why the fix improves clarity.`;
      break;
    }
    case 'rewrite': {
      const tone = req.rewriteTone || 'Simple';
      systemRole =
        'You transform complex or rough text into crisp, audience-tailored prose without losing factual accuracy.';
      taskPrompt = `Rewrite the text below in a ${tone} tone. ${langRule}
Return JSON with:
- "title": concise rewritten title
- "primaryResult": complete rewritten text in ${tone} style
- "highlights": 3–4 key improvements made in tone/readability
- "structuredItems": 3–5 alternative phrasing options or section highlights ("label": section/idea, "detail": rewritten insight).`;
      break;
    }
    case 'analyze': {
      systemRole =
        'You analyze documents deeply for structure, themes, evidence quality, reading level, and gaps.';
      taskPrompt = `Perform a thorough Document Analysis on "${sourceLabel}". ${langRule}
Return JSON with:
- "title": concise analytical title
- "primaryResult": executive analytical overview covering main thesis, tone, audience level, and structure
- "highlights": 4–6 key analytical insights or core arguments
- "structuredItems": analytical dimensions ("label": dimension such as Reading Level, Core Themes, Evidence & Examples, Logical Gaps, Recommended Next Steps; "detail": detailed finding).`;
      break;
    }
    case 'definitions': {
      systemRole =
        'You extract and define academic terms, laws, concepts, and formulas clearly with relatable examples.';
      taskPrompt = `Find and explain all important terms, concepts, formulas, or vocabulary from "${sourceLabel}" (or define the requested term directly). ${langRule}
Return JSON with:
- "title": Glossary title for "${sourceLabel}"
- "primaryResult": brief 2-sentence overview connecting the key terms
- "highlights": 3–5 core takeaways or memory hooks
- "structuredItems": 6–12 glossary cards where "label" is the Term/Formula, "detail" is a crystal-clear definition, and "note" is a concrete real-world example.`;
      break;
    }
    case 'extract-questions': {
      systemRole =
        'You extract all explicit and implicit study/exam questions from worksheets, textbooks, and notes, and pair each with a clear model answer.';
      taskPrompt = `Extract every question (or identify key testable questions) from "${sourceLabel}". ${langRule}
Return JSON with:
- "title": "${sourceLabel} — Extracted Questions & Answers"
- "primaryResult": 2-sentence summary of the question bank scope and difficulty
- "highlights": 3–5 core topics tested across these questions
- "structuredItems": up to 12 items where "label" is the exact Question, "detail" is a clear step-by-step or model answer, and "note" is the topic/marks hint.`;
      break;
    }
    case 'audio-summary':
    default: {
      systemRole =
        'You distill spoken podcast transcripts and audio lessons into crisp structured summaries.';
      taskPrompt = `Summarize this podcast or audio transcript from "${sourceLabel}". ${langRule}
Return JSON with:
- "title": crisp summary title
- "primaryResult": 2-paragraph cohesive recap of the discussion
- "highlights": 5–7 key spoken takeaways
- "structuredItems": chapter-like moments where "label" is the topic segment and "detail" is what the host(s) explained.`;
      break;
    }
  }

  const interaction = await createTextInteractionWithFallback({
    input: `${taskPrompt}\n\nSOURCE CONTENT:\n${material}`,
    system_instruction: systemRole,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          primaryResult: { type: 'string' },
          highlights: { type: 'array', items: { type: 'string' } },
          structuredItems: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                detail: { type: 'string' },
                note: { type: 'string' },
              },
              required: ['label', 'detail'],
            },
          },
        },
        required: ['title', 'primaryResult', 'highlights', 'structuredItems'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as Partial<
    ProductivityTransformResponse
  >;

  return {
    title: parsed.title?.trim() || `${sourceLabel} — Result`,
    primaryResult: parsed.primaryResult?.trim() || '',
    highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
    structuredItems: Array.isArray(parsed.structuredItems) ? parsed.structuredItems : [],
  };
}

