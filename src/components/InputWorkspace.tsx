import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Box,
  CheckCircle2,
  Clock,
  FileText,
  Film,
  Gauge,
  Globe,
  HelpCircle,
  Layers,
  Loader2,
  Mic2,
  Monitor,
  PenTool,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Upload,
  Users,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  ExtractedDocument,
  GenerationProgress,
  HostCount,
  InputMode,
  PodcastCustomization,
  PodcastDuration,
  PodcastLanguage,
  PodcastSpeed,
  PodcastStyle,
  ProductionMode,
  VideoAspectRatio,
  VideoCustomization,
  VideoQuality,
  VideoStyle,
  VoicePreference,
} from '../types/podcast.ts';
import { countWords } from '../utils/podcastUtils.ts';
import {
  SAMPLE_CHAPTER_TEXT,
  SAMPLE_CHAPTER_TITLE,
  SAMPLE_QUESTION_TEXT,
  SAMPLE_QUESTION_TITLE,
} from '../utils/sampleContent.ts';

interface InputWorkspaceProps {
  sourceText: string;
  sourceName: string;
  extractedDoc: ExtractedDocument | null;
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  productionMode: ProductionMode;
  onProductionModeChange: (mode: ProductionMode) => void;
  onSourceTextChange: (text: string, name?: string) => void;
  onPdfExtracted: (doc: ExtractedDocument) => void;
  onClearSource: () => void;
  customization: PodcastCustomization;
  onCustomizationChange: (next: PodcastCustomization) => void;
  videoCustomization: VideoCustomization;
  onVideoCustomizationChange: (next: VideoCustomization) => void;
  onGenerate: () => void;
  onRetryFailedStage: () => void;
  canRetryFailedStage: boolean;
  onCancelGeneration: () => void;
  isGenerating: boolean;
  progress: GenerationProgress | null;
  errorMessage: string | null;
  onDismissError: () => void;
  textFocusSignal?: number;
  pdfHighlightSignal?: number;
}

const LANGUAGES: { value: PodcastLanguage; label: string }[] = [
  { value: 'english', label: 'English' },
  { value: 'hindi', label: 'Hindi (हिंदी)' },
  { value: 'hinglish', label: 'Hinglish' },
];

const DURATIONS: PodcastDuration[] = [5, 10, 15, 20, 30, 60];

const SPEEDS: { value: PodcastSpeed; label: string }[] = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
];

const STYLES: { value: PodcastStyle; label: string; hint: string }[] = [
  { value: 'educational', label: 'Educational', hint: 'Clear concept breakdown' },
  { value: 'friendly', label: 'Friendly Conversation', hint: 'Warm, relaxed dialogue' },
  { value: 'news', label: 'News Discussion', hint: 'Crisp anchor briefing' },
  { value: 'storytelling', label: 'Storytelling', hint: 'Engaging narrative flow' },
  { value: 'detailed', label: 'Detailed Explanation', hint: 'Deep, step-by-step mastery' },
];

const VIDEO_STYLES: { value: VideoStyle; label: string; icon: typeof Layers }[] = [
  { value: '2d-animation', label: '2D Animation', icon: Layers },
  { value: '3d-animation', label: '3D Animation', icon: Box },
  { value: 'whiteboard', label: 'Whiteboard', icon: PenTool },
  { value: 'cartoon', label: 'Cartoon Edu', icon: Sparkles },
  { value: 'motion-graphics', label: 'Motion Graphics', icon: Wand2 },
  { value: 'realistic', label: 'Realistic Edu', icon: Monitor },
];

const VIDEO_QUALITIES: VideoQuality[] = ['480p', '720p', '1080p'];

const VIDEO_PROGRESS_STEPS = [
  { id: 'analyzing', label: 'Analyzing document' },
  { id: 'scripting', label: 'Creating podcast script' },
  { id: 'synthesizing', label: 'Generating AI voices' },
  { id: 'scenes', label: 'Creating animated scenes' },
  { id: 'syncing', label: 'Synchronizing audio and video' },
  { id: 'rendering', label: 'Rendering final video' },
] as const;

function getVideoStepIndex(stage: GenerationProgress['stage']): number {
  switch (stage) {
    case 'analyzing':
      return 0;
    case 'scripting':
      return 1;
    case 'synthesizing':
    case 'encoding':
      return 2;
    case 'scenes':
      return 3;
    case 'syncing':
      return 4;
    case 'rendering':
      return 5;
    case 'complete':
      return 6;
    default:
      return 0;
  }
}

export function InputWorkspace({
  sourceText,
  sourceName,
  extractedDoc,
  inputMode,
  onInputModeChange,
  productionMode,
  onProductionModeChange,
  onSourceTextChange,
  onPdfExtracted,
  onClearSource,
  customization,
  onCustomizationChange,
  videoCustomization,
  onVideoCustomizationChange,
  onGenerate,
  onRetryFailedStage,
  canRetryFailedStage,
  onCancelGeneration,
  isGenerating,
  progress,
  errorMessage,
  onDismissError,
  textFocusSignal = 0,
  pdfHighlightSignal = 0,
}: InputWorkspaceProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState('Extracting pages from PDF...');
  const [extractError, setExtractError] = useState<string | null>(null);
  const [pdfPulseHighlight, setPdfPulseHighlight] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textFocusSignal > 0) {
      textareaRef.current?.focus();
    }
  }, [textFocusSignal]);

  useEffect(() => {
    if (pdfHighlightSignal > 0) {
      setPdfPulseHighlight(true);
      const timer = window.setTimeout(() => setPdfPulseHighlight(false), 1800);
      return () => window.clearTimeout(timer);
    }
  }, [pdfHighlightSignal]);

  const wordCount = countWords(sourceText);

  async function processPdfFile(file: File) {
    const isPdf =
      file.name.toLowerCase().endsWith('.pdf') ||
      file.type === 'application/pdf' ||
      file.type === 'application/x-pdf';
    if (!isPdf) {
      setExtractError('Please choose a valid PDF (.pdf) document.');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setExtractError('PDF file exceeds the 50 MB limit. Please upload a smaller file.');
      return;
    }

    setExtractError(null);
    setExtractStatus('Extracting pages from PDF...');
    setIsExtracting(true);
    try {
      const { extractPdfTextInBrowser } = await import('../utils/browserPdfExtractor.ts');
      const localDoc = await extractPdfTextInBrowser(file);
      if (localDoc) {
        onPdfExtracted(localDoc);
        return;
      }

      if (file.size > 20 * 1024 * 1024) {
        throw new Error(
          'This scanned/image-only PDF is larger than 20 MB. Please upload a scanned PDF under 20 MB or paste the text directly.'
        );
      }

      setExtractStatus('Running AI OCR on scanned PDF...');
      const uploadForOcr = async (): Promise<Response> => {
        const formData = new FormData();
        formData.append('file', file);
        return await fetch('/api/extract-pdf', {
          method: 'POST',
          body: formData,
        });
      };

      let response: Response;
      try {
        response = await uploadForOcr();
      } catch (networkErr) {
        await new Promise((r) => setTimeout(r, 600));
        try {
          response = await uploadForOcr();
        } catch {
          const rawMsg = networkErr instanceof Error ? networkErr.message : '';
          if (rawMsg.toLowerCase().includes('fetch')) {
            throw new Error(
              'Unable to reach the server for PDF OCR. Please check your connection, try a smaller PDF (under 20 MB), or paste the text directly.'
            );
          }
          throw networkErr;
        }
      }

      const payload = (await response.json().catch(() => ({}))) as ExtractedDocument & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Could not extract text from PDF.');
      }

      onPdfExtracted(payload);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'PDF extraction failed.');
    } finally {
      setIsExtracting(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processPdfFile(file);
    }
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processPdfFile(file);
    }
  }

  function handleLoadSample() {
    setExtractError(null);
    if (inputMode === 'questions') {
      onSourceTextChange(SAMPLE_QUESTION_TEXT, SAMPLE_QUESTION_TITLE);
    } else {
      onSourceTextChange(SAMPLE_CHAPTER_TEXT, SAMPLE_CHAPTER_TITLE);
    }
  }

  const updateSetting = <K extends keyof PodcastCustomization>(
    key: K,
    value: PodcastCustomization[K]
  ) => {
    onCustomizationChange({ ...customization, [key]: value });
  };

  const updateVideoSetting = <K extends keyof VideoCustomization>(
    key: K,
    value: VideoCustomization[K]
  ) => {
    onVideoCustomizationChange({ ...videoCustomization, [key]: value });
  };

  const langLabel =
    customization.language === 'hindi'
      ? 'Hindi'
      : customization.language === 'hinglish'
        ? 'Hinglish'
        : 'English';
  const styleLabel =
    STYLES.find((s) => s.value === customization.style)?.label || 'Educational';
  const videoStyleLabel =
    VIDEO_STYLES.find((s) => s.value === videoCustomization.style)?.label || '2D Animation';

  const activeVideoStepIdx = progress ? getVideoStepIndex(progress.stage) : 0;

  return (
    <section
      aria-label="Input and customization studio"
      className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#131926] p-4 sm:p-5 space-y-5"
    >
      {/* Error Banner (with Stage Retry when available) */}
      {(errorMessage || extractError) && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200 space-y-2"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
              <span>{extractError || errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setExtractError(null);
                onDismissError();
              }}
              aria-label="Dismiss error"
              className="rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {canRetryFailedStage && !extractError && (
            <button
              type="button"
              onClick={onRetryFailedStage}
              className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-500 transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Retry Failed Stage</span>
            </button>
          )}
        </div>
      )}

      {/* 1. Input & Source Material */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            1. Input &amp; Source Material
          </h2>
          <div className="flex items-center gap-2">
            {sourceText && (
              <button
                type="button"
                onClick={onClearSource}
                disabled={isGenerating}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={handleLoadSample}
              disabled={isGenerating}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              {inputMode === 'questions' ? (
                <>
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>Sample Question</span>
                </>
              ) : (
                <>
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Sample Chapter</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Input Mode Tabs: Document / Chapter vs Educational Questions */}
        <div
          role="group"
          aria-label="Input source type"
          className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] p-1"
        >
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => onInputModeChange('document')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
              inputMode === 'document'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>PDF / Chapter Text</span>
          </button>
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => onInputModeChange('questions')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
              inputMode === 'questions'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Questions (Step-by-Step)</span>
          </button>
        </div>

        {/* PDF & Document Dropzone */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            {inputMode === 'questions'
              ? 'Upload Question Paper / Worksheet PDF (Optional)'
              : 'PDF & Document'}
          </span>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-lg border border-dashed p-3.5 transition-all ${
              isDragging || pdfPulseHighlight
                ? 'border-cyan-500 bg-cyan-500/10 ring-2 ring-cyan-500/30'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D121D] hover:border-indigo-500/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf,application/x-pdf"
              onChange={handleFileChange}
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
            />
            {isExtracting ? (
              <div className="flex items-center justify-center gap-2.5 py-2">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {extractStatus}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isGenerating}
                className="w-full flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-200/80 dark:bg-slate-800 text-rose-600 dark:text-rose-400">
                  <FileText className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Upload PDF
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    {inputMode === 'questions'
                      ? 'Supports single or multi-question PDF worksheets (up to 50 MB)'
                      : 'Supports multi-page textbook/documents (up to 50 MB)'}
                  </span>
                </span>
                <Upload className="h-4 w-4 text-slate-400 shrink-0" />
              </button>
            )}
          </div>

          {extractedDoc && (
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <span className="truncate">
                  Text extracted: {extractedDoc.pageCount}{' '}
                  {extractedDoc.pageCount === 1 ? 'page' : 'pages'} ({extractedDoc.fileName})
                </span>
                <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400 shrink-0">
                  {extractedDoc.wordCount.toLocaleString()} words
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className="h-full w-full bg-gradient-to-r from-indigo-500 to-purple-500" />
              </div>
            </div>
          )}
        </div>

        {extractedDoc && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Extracted Text Preview
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Editable below before generating
              </span>
            </div>
            <p className="max-h-24 overflow-y-auto text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
              {extractedDoc.text.slice(0, 900)}
              {extractedDoc.text.length > 900 ? '…' : ''}
            </p>
          </div>
        )}

        {/* Paste Text / Questions */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="source-text-editor"
              className="text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              {inputMode === 'questions'
                ? 'Enter Individual or Multiple Questions'
                : extractedDoc
                  ? 'Review or Edit Source Text'
                  : 'Or Paste Text Directly'}
            </label>
            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {wordCount.toLocaleString()} words
            </span>
          </div>
          <textarea
            ref={textareaRef}
            id="source-text-editor"
            value={sourceText}
            onChange={(e) => onSourceTextChange(e.target.value, sourceName)}
            disabled={isGenerating}
            rows={extractedDoc ? 4 : 5}
            placeholder={
              inputMode === 'questions'
                ? 'Type or paste one or more questions (math, science, history, coding)—AI will break down every concept step by step...'
                : 'Paste textbook chapters, study notes, or articles here...'
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] px-3 py-2.5 text-xs sm:text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
          />
        </div>
      </div>

      <div className="border-t border-slate-200 dark:border-slate-800/80" />

      {/* 2. Podcast & Video Studio Customization */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-cyan-500/15 dark:text-cyan-300">
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              2. Studio Customization
            </h2>
          </div>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {productionMode === 'video' ? 'Animated Video' : 'Podcast Audio'}
            <span aria-hidden="true"> · </span>
            {langLabel}
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">{customization.durationMinutes}m</span>
          </span>
        </div>

        {/* Group A: Output Format & Language */}
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Output Format
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100/90 dark:bg-[#0B101D] p-1.5 border border-slate-200/70 dark:border-slate-800/90">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => onProductionModeChange('podcast')}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all min-h-[48px] ${
                  productionMode === 'podcast'
                    ? 'bg-white dark:bg-[#18223A] text-indigo-700 dark:text-cyan-200 shadow-sm ring-1 ring-indigo-500/35 dark:ring-cyan-400/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    productionMode === 'podcast'
                      ? 'bg-gradient-to-br from-indigo-600 to-cyan-500 text-white'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Mic2 className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold leading-tight whitespace-nowrap">
                    Podcast Audio
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    MP3 dialogue
                  </span>
                </span>
              </button>

              <button
                type="button"
                disabled={isGenerating}
                onClick={() => onProductionModeChange('video')}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all min-h-[48px] ${
                  productionMode === 'video'
                    ? 'bg-white dark:bg-[#18223A] text-indigo-700 dark:text-cyan-200 shadow-sm ring-1 ring-indigo-500/35 dark:ring-cyan-400/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    productionMode === 'video'
                      ? 'bg-gradient-to-br from-indigo-600 to-cyan-500 text-white'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Film className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold leading-tight whitespace-nowrap">
                    Animated Video
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Synced MP4 scenes
                  </span>
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Globe className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400" />
              <span>{productionMode === 'video' ? 'Explanation Language' : 'Language'}</span>
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/90 dark:bg-[#0B101D] p-1 border border-slate-200/70 dark:border-slate-800/90">
              {LANGUAGES.map((lang) => {
                const active = customization.language === lang.value;
                return (
                  <button
                    key={lang.value}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => updateSetting('language', lang.value)}
                    className={`rounded-lg px-2 py-2 text-xs font-semibold transition-all whitespace-nowrap min-h-[42px] ${
                      active
                        ? 'bg-white dark:bg-[#18223A] text-indigo-700 dark:text-cyan-200 shadow-sm ring-1 ring-indigo-500/35 dark:ring-cyan-400/40'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Group B: Visual Scene Studio (Video Mode) */}
        {productionMode === 'video' && (
          <div className="rounded-2xl bg-indigo-50/55 dark:bg-[#0B1222] border border-indigo-200/70 dark:border-indigo-500/25 p-3.5 sm:p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <Film className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300" />
                <span>Visual Scene Studio</span>
              </span>
              <span className="text-[11px] font-medium text-indigo-600 dark:text-cyan-300">
                {videoStyleLabel}
                <span aria-hidden="true"> · </span>
                {videoCustomization.quality}
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Video Style
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {VIDEO_STYLES.map((vs) => {
                  const active = videoCustomization.style === vs.value;
                  const StyleIcon = vs.icon;
                  return (
                    <button
                      key={vs.value}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => updateVideoSetting('style', vs.value)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all min-h-[44px] ${
                        active
                          ? 'border-indigo-500 dark:border-cyan-400 bg-gradient-to-br from-indigo-600/15 via-blue-500/10 to-cyan-500/15 text-indigo-700 dark:text-cyan-200 shadow-sm'
                          : 'border-slate-200/90 dark:border-slate-800 bg-white/85 dark:bg-[#121A2D] text-slate-700 dark:text-slate-300 hover:border-indigo-400/50 dark:hover:border-cyan-400/40'
                      }`}
                    >
                      <StyleIcon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? 'text-indigo-600 dark:text-cyan-300' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{vs.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Video Quality
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/85 dark:bg-[#121A2D] p-1 border border-slate-200/80 dark:border-slate-800">
                  {VIDEO_QUALITIES.map((q) => {
                    const active = videoCustomization.quality === q;
                    return (
                      <button
                        key={q}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => updateVideoSetting('quality', q)}
                        className={`rounded-lg py-1.5 text-xs font-mono font-semibold transition-all min-h-[40px] ${
                          active
                            ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {q}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Video Format
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/85 dark:bg-[#121A2D] p-1 border border-slate-200/80 dark:border-slate-800">
                  {(
                    [
                      { value: '16:9', label: '16:9', icon: Monitor },
                      { value: '9:16', label: '9:16', icon: Smartphone },
                    ] as { value: VideoAspectRatio; label: string; icon: typeof Monitor }[]
                  ).map((fmt) => {
                    const active = videoCustomization.aspectRatio === fmt.value;
                    const FmtIcon = fmt.icon;
                    return (
                      <button
                        key={fmt.value}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => updateVideoSetting('aspectRatio', fmt.value)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-mono font-semibold transition-all min-h-[40px] ${
                          active
                            ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <FmtIcon className="h-3.5 w-3.5" />
                        <span>{fmt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-white/90 dark:bg-[#121A2D] border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 min-h-[52px]">
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Animated Host Presenters
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {(customization.host1Name?.trim() || 'Rajesh')} &amp; {(customization.host2Name?.trim() || 'Ananya')} appear on stage
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={videoCustomization.showPresenters}
                aria-label="Toggle Animated Host Presenters"
                disabled={isGenerating}
                onClick={() =>
                  updateVideoSetting('showPresenters', !videoCustomization.showPresenters)
                }
                className="inline-flex items-center gap-2.5 shrink-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg px-1"
              >
                <span
                  className={`text-[11px] font-bold ${
                    videoCustomization.showPresenters
                      ? 'text-indigo-600 dark:text-cyan-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {videoCustomization.showPresenters ? 'Enabled' : 'Hidden'}
                </span>
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    videoCustomization.showPresenters
                      ? 'bg-gradient-to-r from-indigo-600 to-cyan-500'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                      videoCustomization.showPresenters ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Group C: Duration, Voices & Pacing */}
        <div className="space-y-4 pt-1 border-t border-slate-200/80 dark:border-slate-800/80">
          <div className="space-y-1.5 pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Clock className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400" />
              <span>Duration</span>
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 rounded-xl bg-slate-100/90 dark:bg-[#0B101D] p-1 border border-slate-200/70 dark:border-slate-800/90">
              {DURATIONS.map((mins) => {
                const active = customization.durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => updateSetting('durationMinutes', mins)}
                    className={`rounded-lg py-2 text-xs font-semibold font-mono tabular-nums transition-all min-h-[42px] ${
                      active
                        ? 'bg-white dark:bg-[#18223A] text-indigo-700 dark:text-cyan-200 shadow-sm ring-1 ring-indigo-500/35 dark:ring-cyan-400/40'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400" />
                <span>Number of Hosts</span>
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100/90 dark:bg-[#0B101D] p-1 border border-slate-200/70 dark:border-slate-800/90">
                {([1, 2] as HostCount[]).map((count) => {
                  const active = customization.hosts === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => updateSetting('hosts', count)}
                      className={`rounded-lg px-2 py-2 text-xs font-semibold transition-all whitespace-nowrap min-h-[42px] ${
                        active
                          ? 'bg-white dark:bg-[#18223A] text-indigo-700 dark:text-cyan-200 shadow-sm ring-1 ring-indigo-500/35 dark:ring-cyan-400/40'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {count === 1 ? '1 Host' : '2 Hosts'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Gauge className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400" />
                <span>Speaking Speed</span>
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/90 dark:bg-[#0B101D] p-1 border border-slate-200/70 dark:border-slate-800/90">
                {SPEEDS.map((s) => {
                  const active = customization.speed === s.value;
                  return (
                    <button
                      key={s.value}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => updateSetting('speed', s.value)}
                      className={`rounded-lg px-1.5 py-2 text-xs font-semibold transition-all min-h-[42px] ${
                        active
                          ? 'bg-white dark:bg-[#18223A] text-indigo-700 dark:text-cyan-200 shadow-sm ring-1 ring-indigo-500/35 dark:ring-cyan-400/40'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Volume2 className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400" />
                <span>{customization.hosts === 1 ? 'Voice Type' : 'Lead Host Voice'}</span>
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {customization.hosts === 2
                  ? `${customization.host1Name?.trim() || 'Rajesh'} (Male) & ${customization.host2Name?.trim() || 'Ananya'} (Female)`
                  : customization.voiceType === 'female'
                    ? `${customization.host2Name?.trim() || 'Ananya'} (Female)`
                    : `${customization.host1Name?.trim() || 'Rajesh'} (Male)`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'male', label: 'Male', host: customization.host1Name?.trim() || 'Rajesh' },
                  { value: 'female', label: 'Female', host: customization.host2Name?.trim() || 'Ananya' },
                ] as { value: VoicePreference; label: string; host: string }[]
              ).map((voice) => {
                const active = customization.voiceType === voice.value;
                return (
                  <button
                    key={voice.value}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => updateSetting('voiceType', voice.value)}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all min-h-[48px] ${
                      active
                        ? 'border-indigo-500 dark:border-cyan-400 bg-gradient-to-br from-indigo-600/15 via-blue-500/10 to-cyan-500/15 text-indigo-700 dark:text-cyan-200 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1322] text-slate-700 dark:text-slate-300 hover:border-indigo-400/50 dark:hover:border-cyan-400/40'
                    }`}
                  >
                    <span>
                      <span className="block text-xs font-bold">{voice.label}</span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                        {voice.host}
                      </span>
                    </span>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        active
                          ? 'bg-indigo-600 dark:bg-cyan-400'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Custom AI Host Names */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="space-y-1">
                <label
                  htmlFor="host1-name-input"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  Male Host Name
                </label>
                <input
                  id="host1-name-input"
                  type="text"
                  maxLength={24}
                  disabled={isGenerating}
                  value={customization.host1Name ?? 'Rajesh'}
                  onChange={(e) => updateSetting('host1Name', e.target.value)}
                  placeholder="Rajesh"
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1322] px-2.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="host2-name-input"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                >
                  Female Host Name
                </label>
                <input
                  id="host2-name-input"
                  type="text"
                  maxLength={24}
                  disabled={isGenerating}
                  value={customization.host2Name ?? 'Ananya'}
                  onChange={(e) => updateSetting('host2Name', e.target.value)}
                  placeholder="Ananya"
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1322] px-2.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Group D: Narration Style */}
        <div className="space-y-2 pt-1 border-t border-slate-200/80 dark:border-slate-800/80">
          <span className="block pt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Narration Style
          </span>
          <div className="grid grid-cols-2 gap-2">
            {STYLES.map((st, idx) => {
              const active = customization.style === st.value;
              const isLastFull = idx === STYLES.length - 1;
              return (
                <button
                  key={st.value}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => updateSetting('style', st.value)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-all min-h-[52px] ${
                    isLastFull ? 'col-span-2' : ''
                  } ${
                    active
                      ? 'border-indigo-500 dark:border-cyan-400 bg-gradient-to-br from-indigo-600/15 via-blue-500/10 to-cyan-500/15 text-indigo-700 dark:text-cyan-200 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1322] text-slate-700 dark:text-slate-300 hover:border-indigo-400/50 dark:hover:border-cyan-400/40'
                  }`}
                >
                  <span className="block text-xs font-bold leading-tight">{st.label}</span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {st.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Progress OR Generate Button */}
        {isGenerating && progress ? (
          <div
            aria-live="polite"
            className="rounded-2xl border border-indigo-500/40 bg-indigo-500/10 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {progress.message}
                </span>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-indigo-600 dark:text-indigo-400 shrink-0">
                {progress.progress}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400 transition-[width] duration-300 ease-out"
                style={{ width: `${Math.max(4, progress.progress)}%` }}
              />
            </div>

            {productionMode === 'video' && (
              <ul className="space-y-1 pt-1">
                {VIDEO_PROGRESS_STEPS.map((step, sIdx) => {
                  const isDone = sIdx < activeVideoStepIdx;
                  const isCurrent = sIdx === activeVideoStepIdx;
                  return (
                    <li
                      key={step.id}
                      className={`flex items-center gap-2 text-[11px] ${
                        isDone
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isCurrent
                            ? 'font-semibold text-indigo-700 dark:text-indigo-200'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : isCurrent ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      ) : (
                        <span className="h-3.5 w-3.5 rounded-full border border-slate-400/50 shrink-0" />
                      )}
                      <span>{step.label}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                {progress.detail || 'Preparing studio...'}
              </p>
              <button
                type="button"
                onClick={onCancelGeneration}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-500 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onGenerate}
            disabled={sourceText.trim().length < 40}
            className="w-full rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 py-3.5 text-center text-white shadow-md shadow-indigo-600/20 transition-all hover:opacity-95 active:scale-[0.99] disabled:from-slate-300 disabled:via-slate-300 disabled:to-slate-300 dark:disabled:from-slate-800 dark:disabled:via-slate-800 dark:disabled:to-slate-800 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 min-h-[54px]"
          >
            <span className="flex items-center justify-center gap-2 text-sm font-bold">
              {productionMode === 'video' ? (
                <>
                  <Film className="h-4 w-4" />
                  <span>Generate Animated Video</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate AI Podcast</span>
                </>
              )}
            </span>
            <span className="block text-[11px] opacity-90 mt-0.5">
              {productionMode === 'video'
                ? `${videoStyleLabel} · ${videoCustomization.quality} ${videoCustomization.aspectRatio} · ${langLabel}`
                : `${customization.hosts} ${customization.hosts === 1 ? 'Host' : 'Hosts'} · ${customization.durationMinutes} mins · ${styleLabel} · ${langLabel}`}
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
