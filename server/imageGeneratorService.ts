import {
  createTextInteractionWithFallback,
  extractErrorDetails,
  formatGeminiError,
  imageAi,
  isDailyQuotaError,
  isQuotaOrRateLimitError,
} from './geminiClient.ts';
import { IMAGE_STYLES } from '../src/utils/toolsRegistry.ts';
import { clampInflightImagePercent } from '../src/utils/imageProgressHelpers.ts';
import {
  getSvgDimensionsForAspectRatio,
  sanitizeAndNormalizeSvg,
} from './svgSanitizer.ts';
import type {
  ImageAspectRatio,
  ImageEngineId,
  ImageQualityTier,
  ImageStyleId,
} from '../src/types/podcast.ts';

export interface ImageGenerationProgressEvent {
  percent: number;
  stage: string;
  detail: string;
  completedCount: number;
  totalCount: number;
}

export interface GenerateImageRequest {
  prompt: string;
  style: ImageStyleId;
  aspectRatio: ImageAspectRatio;
  quality: ImageQualityTier;
  engine?: ImageEngineId;
  count: number;
  negativePrompt?: string;
  referenceImageBase64?: string;
  referenceImageMimeType?: string;
  mode?: 'generate' | 'edit' | 'similar';
  onProgress?: (event: ImageGenerationProgressEvent) => void;
  signal?: AbortSignal;
}

export interface GeneratedImageOutputItem {
  base64: string;
  mimeType: string;
}

export interface GenerateImageResponse {
  images: GeneratedImageOutputItem[];
  modelUsed: string;
  engineUsed: ImageEngineId;
}

export class ImageGenerationApiError extends Error {
  statusCode: number;
  requiresPaidKey: boolean;

  constructor(message: string, statusCode = 500, requiresPaidKey = false) {
    super(message);
    this.statusCode = statusCode;
    this.requiresPaidKey = requiresPaidKey;
  }
}

function buildImagePrompt(req: GenerateImageRequest): string {
  const styleMeta = IMAGE_STYLES.find((s) => s.id === req.style) || IMAGE_STYLES[0];
  const neg = req.negativePrompt?.trim();
  const basePrompt = req.prompt.trim();

  if (req.mode === 'edit' && req.referenceImageBase64) {
    return [
      `Edit the provided image carefully according to this instruction: ${basePrompt}.`,
      `Apply visual style (${req.style}): ${styleMeta.promptCue}.`,
      neg ? `Avoid: ${neg}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  if (req.mode === 'similar' && req.referenceImageBase64) {
    return [
      `Create a fresh variation inspired by the composition, subject, and palette of the provided reference image: ${basePrompt}.`,
      `Style (${req.style}): ${styleMeta.promptCue}.`,
      neg ? `Avoid: ${neg}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  return [
    basePrompt,
    `Visual style (${req.style}): ${styleMeta.promptCue}.`,
    neg ? `Strictly avoid: ${neg}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function extractImageFromInteraction(interaction: unknown): GeneratedImageOutputItem | null {
  const res = interaction as {
    output_image?: { data?: string; mime_type?: string };
    steps?: {
      type?: string;
      outputs?: { type?: string; data?: string; mime_type?: string }[];
    }[];
  };

  if (res?.output_image?.data) {
    return {
      base64: res.output_image.data,
      mimeType: res.output_image.mime_type || 'image/png',
    };
  }

  for (const step of res?.steps || []) {
    if (step.type === 'model_output' && Array.isArray(step.outputs)) {
      for (const block of step.outputs) {
        if (block.type === 'image' && block.data) {
          return {
            base64: block.data,
            mimeType: block.mime_type || 'image/png',
          };
        }
      }
    }
  }
  return null;
}

function extractTextFromInteraction(interaction: unknown): string {
  const res = interaction as {
    output_text?: string;
    steps?: {
      type?: string;
      outputs?: { type?: string; text?: string }[];
    }[];
  };
  if (typeof res?.output_text === 'string' && res.output_text.trim()) {
    return res.output_text;
  }
  const chunks: string[] = [];
  for (const step of res?.steps || []) {
    if (step.type === 'model_output' && Array.isArray(step.outputs)) {
      for (const block of step.outputs) {
        if (block.type === 'text' && block.text) {
          chunks.push(block.text);
        }
      }
    }
  }
  return chunks.join('\n');
}

function isHardBillingOrZeroQuotaError(err: unknown): boolean {
  if (isDailyQuotaError(err)) return true;
  const details = extractErrorDetails(err).toLowerCase();
  return (
    details.includes('403') ||
    details.includes('permission_denied') ||
    details.includes('api_key_invalid') ||
    details.includes('billing') ||
    details.includes('paid') ||
    details.includes('limit: 0') ||
    details.includes('free_tier')
  );
}

async function generateVectorStudioImage(
  req: GenerateImageRequest,
  variationIndex: number,
  totalCount: number
): Promise<{ item: GeneratedImageOutputItem; modelUsed: string }> {
  const { width, height } = getSvgDimensionsForAspectRatio(req.aspectRatio);
  const styleMeta = IMAGE_STYLES.find((s) => s.id === req.style) || IMAGE_STYLES[0];
  const detailBudget =
    req.quality === 'ultra-2k'
      ? 'high-density layered shapes, intricate lighting highlights, specular gradients, and rich background depth'
      : req.quality === 'high-1k'
        ? 'detailed multi-layer composition with smooth gradients, ambient glow, and crisp silhouettes'
        : 'clean, vivid, balanced layered composition with gradients and clear visual hierarchy';

  const variationCue =
    totalCount > 1
      ? `Variation #${variationIndex + 1} of ${totalCount}: explore a distinct camera framing, color temperature, or focal lighting emphasis while keeping the exact subject.`
      : '';

  const systemInstruction = [
    'You are an award-winning vector illustrator, scientific diagram artist, and visual designer.',
    'Output ONLY raw, valid, self-contained SVG markup starting with <svg and ending with </svg>. Do NOT include markdown code fences, prose, or explanations.',
    `Canvas dimensions: viewBox="0 0 ${width} ${height}" width="${width}" height="${height}".`,
    'Craft rich layered artwork using <defs> (linearGradient, radialGradient, soft glow filter), background atmosphere, midground context, and finely sculpted foreground <path>/<g> elements with shadows and rim highlights.',
    'If the prompt is educational, scientific, diagram, or poster-related, include crisp legible typography labels and neat callout pointers.',
    'Security rules: NEVER include <script>, <foreignObject>, onclick/onload attributes, or external http/https URLs.',
  ].join(' ');

  const promptText = [
    `Subject & request: ${buildImagePrompt(req)}`,
    `Style direction (${req.style}): ${styleMeta.promptCue}`,
    `Detail level: ${detailBudget}`,
    variationCue,
  ]
    .filter(Boolean)
    .join('\n');

  const canAttachRef =
    Boolean(req.referenceImageBase64 && req.referenceImageMimeType) &&
    (req.referenceImageMimeType === 'image/png' ||
      req.referenceImageMimeType === 'image/jpeg' ||
      req.referenceImageMimeType === 'image/webp');

  const inputPayload = canAttachRef
    ? [
        {
          type: 'image' as const,
          data: req.referenceImageBase64!,
          mime_type: req.referenceImageMimeType!,
        },
        {
          type: 'text' as const,
          text: promptText,
        },
      ]
    : promptText;

  const interaction = await createTextInteractionWithFallback({
    system_instruction: systemInstruction,
    input: inputPayload,
  });

  const rawText = extractTextFromInteraction(interaction);
  const cleanSvg = sanitizeAndNormalizeSvg(rawText, req.aspectRatio);
  if (!cleanSvg) {
    throw new Error('The Vector Studio engine returned incomplete SVG markup. Please try again.');
  }

  return {
    item: {
      base64: Buffer.from(cleanSvg, 'utf-8').toString('base64'),
      mimeType: 'image/svg+xml',
    },
    modelUsed: 'gemini-vector-studio',
  };
}

function mapOpenAiSize(aspectRatio: ImageAspectRatio): string {
  switch (aspectRatio) {
    case '16:9':
    case '4:3':
      return '1536x1024';
    case '9:16':
      return '1024x1536';
    case '1:1':
    default:
      return '1024x1024';
  }
}

async function generateOpenAiImage(
  req: GenerateImageRequest
): Promise<GeneratedImageOutputItem> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new ImageGenerationApiError(
      'OPENAI_API_KEY is not configured in Settings > Secrets. Add OPENAI_API_KEY to use the OpenAI Image Engine, or switch to AI Illustration Studio.',
      403,
      false
    );
  }

  const resp = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: req.signal,
    body: JSON.stringify({
      model: 'gpt-image-1',
      prompt: buildImagePrompt(req),
      size: mapOpenAiSize(req.aspectRatio),
      quality: req.quality === 'ultra-2k' ? 'high' : 'medium',
      n: 1,
    }),
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    data?: { b64_json?: string; url?: string }[];
    error?: { message?: string };
  };

  if (!resp.ok) {
    throw new ImageGenerationApiError(
      payload.error?.message || `OpenAI image generation failed (${resp.status}).`,
      resp.status,
      false
    );
  }

  const first = payload.data?.[0];
  if (first?.b64_json) {
    return { base64: first.b64_json, mimeType: 'image/png' };
  }
  if (first?.url) {
    const imgResp = await fetch(first.url, { signal: req.signal });
    const buf = Buffer.from(await imgResp.arrayBuffer());
    return { base64: buf.toString('base64'), mimeType: 'image/png' };
  }
  throw new Error('OpenAI did not return image data.');
}

export async function generateOrEditImages(
  req: GenerateImageRequest
): Promise<GenerateImageResponse> {
  const engineUsed: ImageEngineId = req.engine || 'vector-studio';

  if (engineUsed !== 'openai-images' && !process.env.GEMINI_API_KEY) {
    throw new ImageGenerationApiError(
      'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      403,
      engineUsed === 'gemini-raster'
    );
  }

  const count = Math.min(4, Math.max(1, Math.round(req.count || 1)));
  const useHighQualityModel = req.quality === 'high-1k' || req.quality === 'ultra-2k';
  const rasterModel = useHighQualityModel ? 'gemini-nano-banana-3' : 'gemini-3.1-flash-lite-image';
  const promptText = buildImagePrompt(req);

  const inputPayload =
    req.referenceImageBase64 && req.referenceImageMimeType
      ? [
          {
            type: 'image' as const,
            data: req.referenceImageBase64,
            mime_type: req.referenceImageMimeType,
          },
          {
            type: 'text' as const,
            text: promptText,
          },
        ]
      : promptText;

  const responseFormat = useHighQualityModel
    ? ({
        type: 'image',
        aspect_ratio: req.aspectRatio,
        image_size: req.quality === 'ultra-2k' ? '2K' : '1K',
      } as const)
    : ({
        type: 'image',
        aspect_ratio: req.aspectRatio,
      } as const);

  let completedCount = 0;
  let currentPercent = 12;

  const emitProgress = (percent: number, stage: string, detail: string) => {
    if (req.signal?.aborted) return;
    currentPercent = Math.max(currentPercent, percent);
    req.onProgress?.({
      percent: currentPercent,
      stage,
      detail,
      completedCount,
      totalCount: count,
    });
  };

  const engineLabel =
    engineUsed === 'vector-studio'
      ? 'AI Illustration Studio'
      : engineUsed === 'openai-images'
        ? 'OpenAI Image Engine'
        : rasterModel;

  emitProgress(12, 'Analyzing prompt', `Preparing ${req.style} prompt (${req.aspectRatio})...`);

  const heartbeatSteps = [24, 36, 48, 60, 71, 80, 87, 92];
  let stepIdx = 0;
  const heartbeat = setInterval(() => {
    if (req.signal?.aborted || stepIdx >= heartbeatSteps.length) return;
    const nextPct = clampInflightImagePercent(
      Math.max(heartbeatSteps[stepIdx], currentPercent + 4)
    );
    stepIdx += 1;
    const stage =
      nextPct < 35
        ? 'Composing scene'
        : nextPct < 70
          ? 'Rendering lighting & detail'
          : 'Finalizing details';
    const detail =
      count > 1 && completedCount > 0
        ? `Rendered ${completedCount} of ${count} images, synthesizing remaining frames...`
        : `Synthesizing ${req.style} artwork via ${engineLabel}...`;
    emitProgress(nextPct, stage, detail);
  }, 550);

  const runSingleGeneration = async (idx: number): Promise<GeneratedImageOutputItem> => {
    if (req.signal?.aborted) {
      throw new Error('Image generation cancelled.');
    }

    if (engineUsed === 'vector-studio') {
      const { item } = await generateVectorStudioImage(req, idx, count);
      return item;
    }

    if (engineUsed === 'openai-images') {
      return await generateOpenAiImage(req);
    }

    const executeOnce = async () => {
      const interaction = await imageAi.interactions.create(
        {
          model: rasterModel,
          input: inputPayload,
          response_format: responseFormat,
          stream: false,
          store: false,
        },
        {
          retries: { strategy: 'none' },
          ...(req.signal ? { fetch_options: { signal: req.signal } } : {}),
        }
      );
      const img = extractImageFromInteraction(interaction);
      if (!img) {
        throw new Error('The image model did not return image bytes for this prompt.');
      }
      return img;
    };

    try {
      return await executeOnce();
    } catch (err) {
      if (
        isQuotaOrRateLimitError(err) &&
        !isHardBillingOrZeroQuotaError(err) &&
        !req.signal?.aborted
      ) {
        emitProgress(
          clampInflightImagePercent(currentPercent),
          'Retrying rate limit',
          'Brief rate limit pause, retrying generation...'
        );
        await new Promise((resolve) => setTimeout(resolve, 1400));
        if (!req.signal?.aborted) {
          return await executeOnce();
        }
      }
      throw err;
    }
  };

  try {
    emitProgress(20, 'Composing scene', `Sending ${count} render request${count > 1 ? 's' : ''} to ${engineLabel}...`);

    const results = await Promise.all(
      Array.from({ length: count }, async (_item, idx) => {
        const img = await runSingleGeneration(idx);
        completedCount += 1;
        const milestone = clampInflightImagePercent(24 + Math.round((completedCount / count) * 66));
        emitProgress(
          milestone,
          completedCount === count ? 'Finalizing canvas' : 'Rendering lighting & detail',
          completedCount === count
            ? 'All image frames received, preparing canvas...'
            : `Completed ${completedCount} of ${count} images...`
        );
        return img;
      })
    );

    if (!req.signal?.aborted) {
      req.onProgress?.({
        percent: 100,
        stage: 'Completed',
        detail: 'Image ready in your Generated Canvas.',
        completedCount: count,
        totalCount: count,
      });
    }

    return {
      images: results,
      modelUsed:
        engineUsed === 'vector-studio'
          ? 'gemini-vector-studio'
          : engineUsed === 'openai-images'
            ? 'gpt-image-1'
            : rasterModel,
      engineUsed,
    };
  } catch (err) {
    if (err instanceof ImageGenerationApiError) {
      throw err;
    }

    const details = extractErrorDetails(err).toLowerCase();
    const isPaidOrPermError =
      details.includes('403') ||
      details.includes('permission_denied') ||
      details.includes('billing') ||
      details.includes('paid') ||
      details.includes('api_key_invalid') ||
      details.includes('quota') ||
      details.includes('429');

    if (isPaidOrPermError && engineUsed === 'gemini-raster') {
      throw new ImageGenerationApiError(
        `${formatGeminiError(err)} Gemini image generation models (${rasterModel}) require a billing-enabled Gemini API key in AI Studio — or switch Engine to "AI Illustration Studio" to generate artwork right now.`,
        details.includes('429') ? 429 : 403,
        true
      );
    }

    throw new ImageGenerationApiError(formatGeminiError(err), 500, false);
  } finally {
    clearInterval(heartbeat);
  }
}


