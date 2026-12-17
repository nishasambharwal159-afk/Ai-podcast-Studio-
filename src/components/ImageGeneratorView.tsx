import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  Download,
  History,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  GeneratedImageRecord,
  ImageAspectRatio,
  ImageEngineId,
  ImageQualityTier,
  ImageStyleId,
} from '../types/podcast.ts';
import { IMAGE_STYLES } from '../utils/toolsRegistry.ts';
import { sanitizeFileName } from '../utils/podcastUtils.ts';
import {
  computeSmoothNextPercent,
  formatImageNoticeInfo,
  getCanvasAspectContainerClass,
  getImageStageForPercent,
} from '../utils/imageProgressHelpers.ts';

export interface ImageStudioDraft {
  prompt: string;
  negativePrompt: string;
  style: ImageStyleId;
  aspectRatio: ImageAspectRatio;
  quality: ImageQualityTier;
  engine?: ImageEngineId;
  count: number;
  referenceDataUrl?: string;
  referenceName?: string;
}

interface ImageGeneratorViewProps {
  toolTitle: string;
  draft: ImageStudioDraft;
  onDraftChange: (next: ImageStudioDraft) => void;
  images: GeneratedImageRecord[];
  onSaveImages: (newRecords: GeneratedImageRecord[]) => void;
  onToggleSaveToLibrary: (imageId: string) => void;
  onDeleteImage: (imageId: string) => void;
  onRecordUsage: (detail?: string) => void;
}

interface ActiveGenerationMeta {
  prompt: string;
  style: ImageStyleId;
  aspectRatio: ImageAspectRatio;
  quality: ImageQualityTier;
  engine: ImageEngineId;
  count: number;
  mode: 'generate' | 'edit' | 'similar';
  negativePrompt?: string;
  referenceDataUrl?: string;
  parentImageId?: string;
}

const IMAGE_ENGINES: { id: ImageEngineId; label: string; badge: string; detail: string }[] = [
  {
    id: 'vector-studio',
    label: 'AI Illustration Studio',
    badge: 'Ready Now',
    detail: 'Gemini-powered artwork & diagrams (PNG)',
  },
  {
    id: 'gemini-raster',
    label: 'Gemini HD Photo',
    badge: 'Paid Key',
    detail: 'Photorealistic raster renders',
  },
  {
    id: 'openai-images',
    label: 'OpenAI GPT Image',
    badge: 'Secrets Key',
    detail: 'Uses OPENAI_API_KEY in Secrets',
  },
];

const ASPECT_RATIOS: { id: ImageAspectRatio; label: string; hint: string }[] = [
  { id: '1:1', label: '1:1', hint: 'Square' },
  { id: '16:9', label: '16:9', hint: 'Widescreen' },
  { id: '9:16', label: '9:16', hint: 'Vertical' },
  { id: '4:3', label: '4:3', hint: 'Classic' },
];

const QUALITY_TIERS: { id: ImageQualityTier; label: string; detail: string }[] = [
  { id: 'standard', label: 'Standard', detail: 'Fast generation' },
  { id: 'high-1k', label: 'High (1K)', detail: 'Crisp detail' },
  { id: 'ultra-2k', label: 'Ultra (2K)', detail: 'Studio resolution' },
];

const PROMPT_IDEAS = [
  'Glowing cross-section of a plant cell showing chloroplasts converting sunlight into glucose, educational textbook illustration',
  'Minimalist futuristic AI podcast microphone floating over electric blue soundwaves, dark studio backdrop',
  'Ancient Silk Road oasis market at golden hour with camels, parchment scrolls, and astronomical astrolabes',
  'Cutaway 3D render of a human heart pumping oxygenated blood with labeled clean visual paths',
];

function extractBase64Parts(dataUrl: string): { base64: string; mimeType: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

function getBlurClassForPercent(percent: number): string {
  if (percent >= 98) return 'blur-none';
  if (percent >= 80) return 'blur-sm';
  if (percent >= 55) return 'blur-md';
  if (percent >= 30) return 'blur-lg';
  return 'blur-2xl';
}

function getTargetPixelSize(aspectRatio: ImageAspectRatio): { width: number; height: number } {
  switch (aspectRatio) {
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
      return { width: 720, height: 1280 };
    case '4:3':
      return { width: 1024, height: 768 };
    case '1:1':
    default:
      return { width: 1024, height: 1024 };
  }
}

async function rasterizeSvgItemIfNeeded(
  item: { base64: string; mimeType: string },
  aspectRatio: ImageAspectRatio
): Promise<{ dataUrl: string; mimeType: string }> {
  const rawDataUrl = `data:${item.mimeType || 'image/png'};base64,${item.base64}`;
  if (!item.mimeType.includes('svg')) {
    return { dataUrl: rawDataUrl, mimeType: item.mimeType || 'image/png' };
  }

  const { width, height } = getTargetPixelSize(aspectRatio);
  return await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawDataUrl, mimeType: 'image/svg+xml' });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const pngUrl = canvas.toDataURL('image/png');
        resolve({ dataUrl: pngUrl, mimeType: 'image/png' });
      } catch {
        resolve({ dataUrl: rawDataUrl, mimeType: 'image/svg+xml' });
      }
    };
    img.onerror = () => resolve({ dataUrl: rawDataUrl, mimeType: 'image/svg+xml' });
    img.src = rawDataUrl;
  });
}

export function ImageGeneratorView({
  toolTitle,
  draft,
  onDraftChange,
  images,
  onSaveImages,
  onToggleSaveToLibrary,
  onDeleteImage,
  onRecordUsage,
}: ImageGeneratorViewProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [targetPercent, setTargetPercent] = useState(0);
  const [displayPercent, setDisplayPercent] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [serverDetail, setServerDetail] = useState('');
  const [activeGenMeta, setActiveGenMeta] = useState<ActiveGenerationMeta | null>(null);
  const [lastRequestMeta, setLastRequestMeta] = useState<ActiveGenerationMeta | null>(null);
  const [errorInfo, setErrorInfo] = useState<{ message: string; requiresPaidKey?: boolean } | null>(
    null
  );
  const [activeBatchIds, setActiveBatchIds] = useState<string[]>([]);
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [editInstruction, setEditInstruction] = useState('');

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isGenerating) return;
    const timer = window.setInterval(() => {
      setDisplayPercent((prev) => computeSmoothNextPercent(prev, targetPercent));
    }, 110);
    return () => window.clearInterval(timer);
  }, [isGenerating, targetPercent]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const displayedResults =
    activeBatchIds.length > 0
      ? images.filter((img) => activeBatchIds.includes(img.id))
      : images.slice(0, 4);

  async function handleReferenceUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorInfo({ message: 'Please upload a valid PNG, JPG, or WebP reference image.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onDraftChange({
          ...draft,
          referenceDataUrl: reader.result,
          referenceName: file.name,
        });
        setErrorInfo(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleCancelGeneration() {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setTargetPercent(0);
    setDisplayPercent(0);
    setCompletedCount(0);
    setServerDetail('');
  }

  async function runImageRequest(params: ActiveGenerationMeta) {
    if (params.prompt.trim().length < 3) {
      setErrorInfo({ message: 'Please describe the image you want to create (at least 3 characters).' });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLastRequestMeta(params);
    setActiveGenMeta(params);
    setErrorInfo(null);
    setIsGenerating(true);
    setDisplayPercent(4);
    setTargetPercent(10);
    setCompletedCount(0);
    setServerDetail(`Analyzing ${params.style} prompt (${params.aspectRatio})...`);

    try {
      const refParts = params.referenceDataUrl ? extractBase64Parts(params.referenceDataUrl) : null;
      const resp = await fetch('/api/images/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: params.prompt.trim(),
          style: params.style,
          aspectRatio: params.aspectRatio,
          quality: params.quality,
          engine: params.engine,
          count: params.count,
          negativePrompt: params.negativePrompt?.trim() || undefined,
          referenceImageBase64: refParts?.base64,
          referenceImageMimeType: refParts?.mimeType,
          mode: params.mode,
          stream: true,
        }),
      });

      const contentType = resp.headers.get('content-type') || '';

      if (!resp.ok && !contentType.includes('text/event-stream')) {
        const errJson = (await resp.json().catch(() => ({}))) as {
          error?: string;
          requiresPaidKey?: boolean;
        };
        setErrorInfo({
          message: errJson.error || `Image generation failed (${resp.status}).`,
          requiresPaidKey: Boolean(errJson.requiresPaidKey),
        });
        return;
      }

      let resolvedPayload: {
        images?: { base64: string; mimeType: string }[];
        modelUsed?: string;
      } | null = null;

      if (contentType.includes('text/event-stream') && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const processEventBlock = (rawBlock: string) => {
          const lines = rawBlock.split('\n');
          let eventName = 'message';
          const dataLines: string[] = [];

          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (dataLines.length === 0) return;
          const payloadStr = dataLines.join('\n');

          if (eventName === 'progress') {
            const prog = JSON.parse(payloadStr) as {
              percent?: number;
              detail?: string;
              completedCount?: number;
            };
            if (typeof prog.percent === 'number') {
              setTargetPercent((prev) => Math.max(prev, Math.min(100, Math.round(prog.percent!))));
            }
            if (typeof prog.completedCount === 'number') {
              setCompletedCount(prog.completedCount);
            }
            if (prog.detail) {
              setServerDetail(prog.detail);
            }
          } else if (eventName === 'error') {
            const errObj = JSON.parse(payloadStr) as {
              error?: string;
              requiresPaidKey?: boolean;
            };
            const err = new Error(errObj.error || 'Image generation failed.') as Error & {
              requiresPaidKey?: boolean;
            };
            err.requiresPaidKey = Boolean(errObj.requiresPaidKey);
            throw err;
          } else if (eventName === 'result') {
            resolvedPayload = JSON.parse(payloadStr) as {
              images?: { base64: string; mimeType: string }[];
              modelUsed?: string;
            };
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() || '';
          for (const block of blocks) {
            processEventBlock(block);
          }
        }
        if (buffer.trim()) {
          processEventBlock(buffer);
        }
      } else {
        resolvedPayload = (await resp.json().catch(() => null)) as {
          images?: { base64: string; mimeType: string }[];
          modelUsed?: string;
        } | null;
      }

      if (
        !resolvedPayload ||
        !Array.isArray(resolvedPayload.images) ||
        resolvedPayload.images.length === 0
      ) {
        setErrorInfo({
          message: 'Image generation did not return any image frames. Please try again.',
        });
        return;
      }

      setTargetPercent(100);
      setDisplayPercent(100);
      setServerDetail('Image ready in your Generated Canvas.');

      await new Promise((resolve) => window.setTimeout(resolve, 260));
      if (controller.signal.aborted) return;

      const now = new Date().toISOString();
      const rasterized = await Promise.all(
        resolvedPayload.images.map((item) => rasterizeSvgItemIfNeeded(item, params.aspectRatio))
      );
      if (controller.signal.aborted) return;

      const created: GeneratedImageRecord[] = rasterized.map((rendered, idx) => ({
        id: `img-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        prompt: params.prompt.trim(),
        negativePrompt: params.negativePrompt?.trim() || undefined,
        style: params.style,
        aspectRatio: params.aspectRatio,
        quality: params.quality,
        engine: params.engine,
        mimeType: rendered.mimeType,
        dataUrl: rendered.dataUrl,
        modelUsed: resolvedPayload?.modelUsed || 'gemini-vector-studio',
        savedToLibrary: false,
        createdAt: now,
        parentImageId: params.parentImageId,
      }));

      onSaveImages(created);
      setActiveBatchIds(created.map((c) => c.id));
      setEditingImageId(null);
      setEditInstruction('');
      onRecordUsage(`${params.style} · ${params.aspectRatio}`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const typedErr = err as Error & { requiresPaidKey?: boolean };
      setErrorInfo({
        message: typedErr?.message || 'Unable to reach the image generation service.',
        requiresPaidKey: Boolean(typedErr?.requiresPaidKey),
      });
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsGenerating(false);
      }
    }
  }

  function handleDownloadImage(img: GeneratedImageRecord) {
    const ext = img.mimeType.includes('jpeg') ? 'jpg' : 'png';
    const a = document.createElement('a');
    a.href = img.dataUrl;
    a.download = `${sanitizeFileName(img.prompt.slice(0, 40) || 'ai-image')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  const stageInfo = getImageStageForPercent(displayPercent, {
    count: activeGenMeta?.count ?? draft.count,
    style: activeGenMeta?.style ?? draft.style,
    mode: activeGenMeta?.mode ?? 'generate',
    completedCount,
  });

  const noticeInfo = errorInfo
    ? formatImageNoticeInfo(errorInfo.message, errorInfo.requiresPaidKey)
    : null;

  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (displayPercent / 100) * ringCircumference;

  const activeEngine: ImageEngineId = draft.engine || 'vector-studio';

  return (
    <div className="space-y-6" data-testid="image-generator-workspace">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-300">
            AI Image Studio
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {toolTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Create illustrations, educational visuals, poster art, and style-guided renders with edit and variation controls.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <section className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-5 space-y-5">
          {/* Generation Engine Switcher */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Generation Engine
              </span>
              <span className="text-[11px] font-medium text-cyan-600 dark:text-cyan-300">
                {IMAGE_ENGINES.find((e) => e.id === activeEngine)?.label}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {IMAGE_ENGINES.map((eng) => {
                const selected = activeEngine === eng.id;
                return (
                  <button
                    key={eng.id}
                    type="button"
                    data-testid={`image-engine-${eng.id}`}
                    onClick={() => {
                      onDraftChange({ ...draft, engine: eng.id });
                      setErrorInfo(null);
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                      selected
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-800 dark:text-cyan-100 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-700 dark:text-slate-300 hover:border-cyan-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold leading-tight">{eng.label}</span>
                    </div>
                    <span className="mt-0.5 block text-[10px] font-semibold text-fuchsia-600 dark:text-fuchsia-300">
                      {eng.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prompt */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="img-prompt-input"
                className="text-sm font-semibold text-slate-900 dark:text-white"
              >
                Image Prompt
              </label>
              <button
                type="button"
                onClick={() => {
                  const pick = PROMPT_IDEAS[Math.floor(Math.random() * PROMPT_IDEAS.length)];
                  onDraftChange({ ...draft, prompt: pick });
                }}
                className="text-xs font-medium text-indigo-600 dark:text-cyan-300 hover:underline"
              >
                Try Sample Prompt
              </button>
            </div>
            <textarea
              id="img-prompt-input"
              rows={4}
              value={draft.prompt}
              onChange={(e) => onDraftChange({ ...draft, prompt: e.target.value })}
              placeholder="Describe the scene, subject, lighting, educational diagram, or artistic composition..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          {/* 14 Styles Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Visual Style ({IMAGE_STYLES.length} styles)
              </span>
              <span className="text-xs font-semibold text-fuchsia-600 dark:text-fuchsia-300">
                {draft.style}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {IMAGE_STYLES.map((st) => {
                const active = draft.style === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onDraftChange({ ...draft, style: st.id })}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                      active
                        ? 'border-fuchsia-500 bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-200 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-700 dark:text-slate-300 hover:border-indigo-400/50'
                    }`}
                  >
                    <span className="block text-xs font-bold truncate">{st.id}</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {st.summary}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aspect Ratio + Quality + Image Count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Aspect Ratio
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {ASPECT_RATIOS.map((ar) => {
                  const active = draft.aspectRatio === ar.id;
                  return (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => onDraftChange({ ...draft, aspectRatio: ar.id })}
                      className={`rounded-xl border py-2 text-center text-xs font-semibold transition-colors ${
                        active
                          ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {ar.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Number of Images
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((num) => {
                  const active = draft.count === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => onDraftChange({ ...draft, count: num })}
                      className={`rounded-xl border py-2 text-center font-mono text-xs font-bold transition-colors ${
                        active
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Image Quality
            </span>
            <div className="grid grid-cols-3 gap-2">
              {QUALITY_TIERS.map((q) => {
                const active = draft.quality === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onDraftChange({ ...draft, quality: q.id })}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="block text-xs font-bold">{q.label}</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                      {q.detail}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Negative Prompt */}
          <div className="space-y-1.5">
            <label
              htmlFor="img-negative-prompt"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Negative Prompt (Optional)
            </label>
            <input
              id="img-negative-prompt"
              type="text"
              value={draft.negativePrompt}
              onChange={(e) => onDraftChange({ ...draft, negativePrompt: e.target.value })}
              placeholder="e.g. blurry, watermark, low contrast, distorted text"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {/* Reference Image Upload */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Reference Image (Optional)
            </span>
            {draft.referenceDataUrl ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={draft.referenceDataUrl}
                    alt="Reference preview"
                    className="h-12 w-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {draft.referenceName || 'Reference image attached'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Used to guide subject or restyling
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onDraftChange({ ...draft, referenceDataUrl: undefined, referenceName: undefined })
                  }
                  aria-label="Remove reference image"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-500"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#090D1A] px-3 py-3 text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer hover:border-cyan-500 transition-colors">
                <ImagePlus className="h-4 w-4 text-cyan-500" />
                <span>Upload Reference Photo (PNG / JPG)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReferenceUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={() =>
              void runImageRequest({
                prompt: draft.prompt,
                style: draft.style,
                aspectRatio: draft.aspectRatio,
                quality: draft.quality,
                engine: activeEngine,
                count: draft.count,
                negativePrompt: draft.negativePrompt,
                referenceDataUrl: draft.referenceDataUrl,
                mode: 'generate',
              })
            }
            data-testid="generate-image-submit"
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-600 via-violet-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 hover:opacity-95 disabled:opacity-60 transition-opacity"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="font-mono tabular-nums">Generating {displayPercent}%...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate Image</span>
              </>
            )}
          </button>
        </section>

        {/* Right Canvas & History */}
        <div className="xl:col-span-7 space-y-6">
          {noticeInfo && (
            <div
              role="alert"
              data-testid="image-generator-error"
              className="rounded-2xl border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-xs sm:text-sm text-rose-900 dark:text-rose-200 min-w-0">
                  <p className="font-semibold">{noticeInfo.title}</p>
                  <p className="leading-relaxed break-words">{noticeInfo.summary}</p>
                  <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                    {noticeInfo.actionHint}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activeEngine !== 'vector-studio' && lastRequestMeta && !isGenerating && (
                  <button
                    type="button"
                    data-testid="fallback-vector-studio"
                    onClick={() => {
                      onDraftChange({ ...draft, engine: 'vector-studio' });
                      void runImageRequest({ ...lastRequestMeta, engine: 'vector-studio' });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Use AI Illustration Studio</span>
                  </button>
                )}
                {noticeInfo.canQuickRetry && lastRequestMeta && !isGenerating && (
                  <button
                    type="button"
                    data-testid="retry-image-generation"
                    onClick={() => void runImageRequest(lastRequestMeta)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-rose-950/60 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Output Canvas */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Generated Canvas
                </h2>
                {isGenerating && (
                  <span
                    data-testid="canvas-status-badge"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-fuchsia-500/15 border border-fuchsia-500/30 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-fuchsia-700 dark:text-fuchsia-300"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-fuchsia-500 animate-pulse" />
                    {displayPercent}%
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isGenerating && (
                  <button
                    type="button"
                    data-testid="cancel-image-generation"
                    onClick={handleCancelGeneration}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-rose-400 hover:text-rose-500 transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
                {displayedResults.length > 0 && !isGenerating && (
                  <button
                    type="button"
                    onClick={() =>
                      void runImageRequest({
                        prompt: draft.prompt || displayedResults[0].prompt,
                        style: draft.style,
                        aspectRatio: draft.aspectRatio,
                        quality: draft.quality,
                        engine: activeEngine,
                        count: draft.count,
                        negativePrompt: draft.negativePrompt,
                        referenceDataUrl: draft.referenceDataUrl,
                        mode: 'generate',
                      })
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Regenerate</span>
                  </button>
                )}
              </div>
            </div>

            {isGenerating ? (
              <div
                data-testid="image-progress-canvas"
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#070B16] p-3 sm:p-6"
              >
                <div
                  className={`relative min-h-[300px] sm:min-h-[340px] overflow-hidden rounded-2xl border border-white/20 dark:border-slate-700/60 bg-slate-900 shadow-inner flex flex-col items-center justify-center p-3.5 sm:p-6 text-center ${getCanvasAspectContainerClass(
                    activeGenMeta?.aspectRatio ?? draft.aspectRatio
                  )}`}
                >
                  {/* ChatGPT-style progressive diffusion ambient field with blur clearing as % increases */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 transition-all duration-500 ${getBlurClassForPercent(
                      displayPercent
                    )}`}
                  >
                    <div className="absolute -top-1/4 -left-1/4 h-3/4 w-3/4 rounded-full bg-fuchsia-600/45 animate-pulse" />
                    <div className="absolute -bottom-1/4 -right-1/4 h-3/4 w-3/4 rounded-full bg-cyan-500/45 animate-pulse" />
                    <div className="absolute inset-8 rounded-full bg-violet-600/35" />
                    <div className="absolute inset-0 bg-gradient-to-br from-slate-950/60 via-indigo-950/45 to-slate-950/75" />
                  </div>

                  {/* Frosted Progressive HUD */}
                  <div className="relative z-10 w-full max-w-sm rounded-2xl border border-white/15 bg-slate-950/75 backdrop-blur-xl px-4 py-4 sm:px-5 sm:py-5 shadow-2xl space-y-3 sm:space-y-4">
                    <div className="flex items-center justify-center">
                      <div className="relative h-18 w-18 sm:h-22 sm:w-22 flex items-center justify-center">
                        <svg className="h-18 w-18 sm:h-22 sm:w-22 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                          <circle
                            cx="44"
                            cy="44"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(148,163,184,0.22)"
                            strokeWidth="6"
                          />
                          <circle
                            cx="44"
                            cy="44"
                            r={ringRadius}
                            fill="none"
                            stroke="url(#imgProgGradient)"
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                          />
                          <defs>
                            <linearGradient id="imgProgGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#E879F9" />
                              <stop offset="50%" stopColor="#8B5CF6" />
                              <stop offset="100%" stopColor="#22D3EE" />
                            </linearGradient>
                          </defs>
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span
                            data-testid="image-progress-percent"
                            className="font-mono text-lg sm:text-xl font-extrabold tabular-nums text-white"
                          >
                            {displayPercent}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <p
                        data-testid="image-progress-stage"
                        className="font-display text-sm sm:text-base font-bold text-white"
                      >
                        {stageInfo.stageLabel}
                      </p>
                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                        {serverDetail || stageInfo.detail}
                      </p>
                    </div>

                    {/* Linear Progress Bar */}
                    <div className="space-y-1.5">
                      <div
                        role="progressbar"
                        aria-label="Image generation progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={displayPercent}
                        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800"
                      >
                        <svg
                          className="h-full w-full block"
                          viewBox="0 0 100 10"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <defs>
                            <linearGradient id="imgBarGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                              <stop offset="0%" stopColor="#D946EF" />
                              <stop offset="50%" stopColor="#7C3AED" />
                              <stop offset="100%" stopColor="#06B6D4" />
                            </linearGradient>
                          </defs>
                          <rect
                            x="0"
                            y="0"
                            width={Math.max(2, displayPercent)}
                            height="10"
                            rx="5"
                            fill="url(#imgBarGrad)"
                          />
                        </svg>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-400">
                        <span>
                          {activeGenMeta?.style ?? draft.style} · {activeGenMeta?.aspectRatio ?? draft.aspectRatio}
                        </span>
                        <span>
                          {activeGenMeta?.count ?? draft.count} {(activeGenMeta?.count ?? draft.count) > 1 ? 'images' : 'image'} · {activeGenMeta?.quality ?? draft.quality}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : displayedResults.length === 0 ? (
              <div className="min-h-[300px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090D1A] flex flex-col items-center justify-center p-8 text-center space-y-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-fuchsia-500/15 text-fuchsia-500">
                  <Wand2 className="h-6 w-6" />
                </span>
                <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Describe an image to create
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
                  Pick any of the 14 styles on the left—including Realistic, Anime, 3D, Watercolor, Sketch, and Poster Design—then download, edit, or save directly to your Library.
                </p>
              </div>
            ) : (
              <div
                className={`grid gap-4 ${
                  displayedResults.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {displayedResults.map((img) => {
                  const isEditingThis = editingImageId === img.id;
                  return (
                    <article
                      key={img.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] overflow-hidden flex flex-col"
                    >
                      <div className="bg-black/30 flex items-center justify-center overflow-hidden">
                        <img
                          src={img.dataUrl}
                          alt={img.prompt}
                          className="w-full max-h-[420px] object-contain"
                        />
                      </div>

                      <div className="p-3.5 space-y-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-fuchsia-600 dark:text-fuchsia-300">
                              {img.style} · {img.aspectRatio}
                            </span>
                            <span className="font-mono">{img.quality}</span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                            {img.prompt}
                          </p>
                        </div>

                        {isEditingThis && (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={editInstruction}
                              onChange={(e) => setEditInstruction(e.target.value)}
                              placeholder="Describe edit (e.g. change sky to sunset, add labels)..."
                              className="flex-1 rounded-xl border border-cyan-500 bg-white dark:bg-[#0D1221] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              disabled={isGenerating || !editInstruction.trim()}
                              onClick={() =>
                                void runImageRequest({
                                  prompt: editInstruction,
                                  style: draft.style,
                                  aspectRatio: img.aspectRatio,
                                  quality: draft.quality,
                                  engine: activeEngine,
                                  count: 1,
                                  referenceDataUrl: img.dataUrl,
                                  mode: 'edit',
                                  parentImageId: img.id,
                                })
                              }
                              className="rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap"
                            >
                              Apply Edit
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadImage(img)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleSaveToLibrary(img.id)}
                            className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                              img.savedToLibrary
                                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1221] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {img.savedToLibrary ? (
                              <>
                                <BookmarkCheck className="h-3.5 w-3.5" />
                                <span>Saved</span>
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="h-3.5 w-3.5" />
                                <span>Save to Library</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingImageId(isEditingThis ? null : img.id)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1221] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
                          >
                            <Wand2 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            disabled={isGenerating}
                            onClick={() =>
                              void runImageRequest({
                                prompt: img.prompt,
                                style: img.style,
                                aspectRatio: img.aspectRatio,
                                quality: img.quality,
                                engine: img.engine || activeEngine,
                                count: 1,
                                referenceDataUrl: img.dataUrl,
                                mode: 'similar',
                                parentImageId: img.id,
                              })
                            }
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1221] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Similar</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Image History */}
          {images.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-fuchsia-500" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Image History ({images.length})
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {images.slice(0, 12).map((img) => (
                  <div
                    key={img.id}
                    className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveBatchIds([img.id]);
                        onDraftChange({
                          ...draft,
                          prompt: img.prompt,
                          negativePrompt: img.negativePrompt || '',
                          style: img.style,
                          aspectRatio: img.aspectRatio,
                          quality: img.quality,
                        });
                      }}
                      className="text-left flex-1"
                    >
                      <div className="aspect-square w-full overflow-hidden bg-slate-950">
                        <img
                          src={img.dataUrl}
                          alt={img.prompt}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                      <div className="p-2 space-y-0.5">
                        <p className="text-[11px] font-semibold text-fuchsia-600 dark:text-fuchsia-300 truncate">
                          {img.style} · {img.aspectRatio}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1">
                          {img.prompt}
                        </p>
                      </div>
                    </button>
                    <div className="px-2 pb-2 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleDownloadImage(img)}
                        aria-label="Download image"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-cyan-500"
                      >
                        <Download className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteImage(img.id)}
                        aria-label="Delete image"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
