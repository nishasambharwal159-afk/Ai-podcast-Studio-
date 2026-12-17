import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Brain,
  CheckCircle2,
  ClipboardList,
  FileText,
  FileUp,
  Film,
  HelpCircle,
  Layers,
  Loader2,
  Mic2,
  Network,
  Sparkles,
} from 'lucide-react';
import type {
  ExtractedDocument,
  PodcastEpisode,
  PodcastLanguage,
  StudyArtifact,
  StudyFormat,
  UploadedPdfRecord,
} from '../types/podcast.ts';
import { SAMPLE_CHAPTER_TEXT, SAMPLE_CHAPTER_TITLE } from '../utils/sampleContent.ts';

export type StudioOutputKey =
  | 'podcast'
  | 'video'
  | 'notes'
  | 'summary'
  | 'mindmap'
  | 'flashcards'
  | 'quiz'
  | 'important-questions';

interface OutputProgressItem {
  key: StudioOutputKey;
  status: 'idle' | 'queued' | 'running' | 'done' | 'reused' | 'error';
  message: string;
  artifact?: StudyArtifact;
  episode?: PodcastEpisode;
}

interface ContentStudioViewProps {
  sourceText: string;
  sourceName: string;
  uploadedPdfs: UploadedPdfRecord[];
  defaultLanguage: PodcastLanguage;
  existingEpisodes: PodcastEpisode[];
  existingArtifacts: StudyArtifact[];
  onSourceTextChange: (text: string, name?: string) => void;
  onPdfExtracted: (doc: ExtractedDocument) => void;
  onSaveArtifact: (artifact: StudyArtifact) => void;
  onGenerateMediaOutput: (
    mode: 'podcast' | 'video',
    text: string,
    title: string,
    language: PodcastLanguage
  ) => Promise<PodcastEpisode | null>;
  onOpenArtifact: (artifact: StudyArtifact) => void;
  onOpenEpisode: (episode: PodcastEpisode) => void;
}

const OUTPUT_OPTIONS: {
  key: StudioOutputKey;
  label: string;
  detail: string;
  icon: typeof Mic2;
}[] = [
  { key: 'podcast', label: 'AI Podcast', detail: '2-host natural MP3 dialogue', icon: Mic2 },
  { key: 'video', label: 'Animated Video', detail: 'Synced scenes + MP4 export', icon: Film },
  { key: 'notes', label: 'Smart Notes', detail: 'Sections & glossary terms', icon: FileText },
  { key: 'summary', label: 'AI Summary', detail: 'Short, medium & detailed', icon: ClipboardList },
  { key: 'mindmap', label: 'AI Mind Map', detail: 'Visual concept hierarchy', icon: Network },
  { key: 'flashcards', label: 'Flashcards', detail: 'Active recall Q&A deck', icon: Brain },
  { key: 'quiz', label: 'AI Quiz', detail: 'MCQs, T/F & explanations', icon: CheckCircle2 },
  { key: 'important-questions', label: 'Important Questions', detail: 'Exam rubric answers', icon: HelpCircle },
];

export function ContentStudioView({
  sourceText,
  sourceName,
  uploadedPdfs,
  defaultLanguage,
  existingEpisodes,
  existingArtifacts,
  onSourceTextChange,
  onPdfExtracted,
  onSaveArtifact,
  onGenerateMediaOutput,
  onOpenArtifact,
  onOpenEpisode,
}: ContentStudioViewProps) {
  const [selectedOutputs, setSelectedOutputs] = useState<StudioOutputKey[]>([
    'notes',
    'summary',
    'mindmap',
    'flashcards',
  ]);
  const [language, setLanguage] = useState<PodcastLanguage>(defaultLanguage);
  const [avoidDuplicates, setAvoidDuplicates] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, OutputProgressItem>>({});
  const pdfInputRef = useRef<HTMLInputElement>(null);

  function toggleOutput(key: StudioOutputKey) {
    setSelectedOutputs((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  async function handlePdfUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setIsExtractingPdf(true);
    try {
      const { extractPdfTextInBrowser } = await import('../utils/browserPdfExtractor.ts');
      const localDoc = await extractPdfTextInBrowser(file);
      if (localDoc) {
        onPdfExtracted(localDoc);
        return;
      }
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/extract-pdf', { method: 'POST', body: fd });
      const payload = (await res.json().catch(() => ({}))) as ExtractedDocument & { error?: string };
      if (!res.ok || !payload.text) throw new Error(payload.error || 'PDF extraction failed.');
      onPdfExtracted(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF extraction failed.');
    } finally {
      setIsExtractingPdf(false);
    }
  }

  function updateResult(key: StudioOutputKey, next: Partial<OutputProgressItem>) {
    setResults((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || { key, status: 'idle', message: '' }),
        ...next,
      },
    }));
  }

  async function handleRunMultiOutput() {
    if (sourceText.trim().length < 40) {
      setErrorMsg('Please upload a PDF or paste at least 40 characters of study content.');
      return;
    }
    if (selectedOutputs.length === 0) {
      setErrorMsg('Select at least one output format to generate.');
      return;
    }

    setErrorMsg(null);
    setIsRunning(true);

    const snippet = sourceText.trim().slice(0, 140);
    const titleLabel = sourceName.trim() || 'Study Material';

    // Mark selected items queued
    const initialMap: Record<string, OutputProgressItem> = {};
    for (const key of selectedOutputs) {
      initialMap[key] = { key, status: 'queued', message: 'Waiting in queue...' };
    }
    setResults(initialMap);

    for (const key of selectedOutputs) {
      if (key === 'podcast' || key === 'video') {
        if (avoidDuplicates) {
          const dupEp = existingEpisodes.find(
            (e) =>
              (e.mediaType || 'podcast') === key &&
              e.language === language &&
              e.sourceName.toLowerCase() === titleLabel.toLowerCase()
          );
          if (dupEp) {
            updateResult(key, {
              status: 'reused',
              message: `Reused existing ${key} from Library`,
              episode: dupEp,
            });
            continue;
          }
        }
        updateResult(key, {
          status: 'running',
          message: key === 'video' ? 'Generating animated video...' : 'Generating AI podcast...',
        });
        try {
          const ep = await onGenerateMediaOutput(key, sourceText, titleLabel, language);
          if (ep) {
            updateResult(key, {
              status: 'done',
              message: 'Saved to Library',
              episode: ep,
            });
          } else {
            updateResult(key, { status: 'error', message: 'Generation cancelled or failed.' });
          }
        } catch (err) {
          updateResult(key, {
            status: 'error',
            message: err instanceof Error ? err.message : 'Media generation failed.',
          });
        }
        continue;
      }

      // Study material formats
      const format = key as StudyFormat;
      if (avoidDuplicates) {
        const dupStudy = existingArtifacts.find(
          (a) =>
            a.format === format &&
            a.language === language &&
            a.sourceSnippet === snippet
        );
        if (dupStudy) {
          updateResult(key, {
            status: 'reused',
            message: 'Reused existing item for identical source',
            artifact: dupStudy,
          });
          continue;
        }
      }

      updateResult(key, { status: 'running', message: 'Generating with Gemini AI...' });
      try {
        const res = await fetch('/api/study/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            format,
            sourceText,
            sourceName: titleLabel,
            language,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          title?: string;
          data?: StudyArtifact['data'];
          error?: string;
        };
        if (!res.ok || !payload.data) {
          throw new Error(payload.error || 'Failed to generate output.');
        }

        const artifact: StudyArtifact = {
          id: `study-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          format,
          title: payload.title || `${titleLabel} — ${format}`,
          sourceName: titleLabel,
          sourceSnippet: snippet,
          language,
          createdAt: new Date().toISOString(),
          data: payload.data,
        };
        onSaveArtifact(artifact);
        updateResult(key, {
          status: 'done',
          message: 'Saved to Library',
          artifact,
        });
      } catch (err) {
        updateResult(key, {
          status: 'error',
          message: err instanceof Error ? err.message : 'Failed to generate output.',
        });
      }
    }

    setIsRunning(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Content Studio
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          Upload one PDF or chapter and generate multiple synchronized learning outputs at once—each tracked individually and saved cleanly to your Library.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input Column */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              1. Single Source Input
            </h2>
            <button
              type="button"
              onClick={() => onSourceTextChange(SAMPLE_CHAPTER_TEXT, SAMPLE_CHAPTER_TITLE)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-cyan-300 hover:underline"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Sample Chapter</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => void handlePdfUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={isExtractingPdf || isRunning}
              onClick={() => pdfInputRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A2E] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {isExtractingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileUp className="h-3.5 w-3.5 text-cyan-500" />
              )}
              <span>{isExtractingPdf ? 'Extracting PDF...' : 'Upload PDF'}</span>
            </button>

            {uploadedPdfs.length > 0 && (
              <select
                aria-label="Pick saved PDF"
                value=""
                onChange={(e) => {
                  const found = uploadedPdfs.find((p) => p.id === e.target.value);
                  if (found) onSourceTextChange(found.text, found.fileName.replace(/\.pdf$/i, ''));
                }}
                className="h-9 max-w-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A2E] px-2.5 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="">Pick Saved PDF...</option>
                {uploadedPdfs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fileName}
                  </option>
                ))}
              </select>
            )}
          </div>

          <textarea
            rows={7}
            disabled={isRunning}
            value={sourceText}
            onChange={(e) => onSourceTextChange(e.target.value, sourceName)}
            placeholder="Paste textbook text, notes, or upload a PDF above..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
          />

          <div className="space-y-3">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Language
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['english', 'hindi', 'hinglish'] as PodcastLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setLanguage(lang)}
                    className={`rounded-xl py-2 text-xs font-semibold capitalize border ${
                      language === lang
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={avoidDuplicates}
                onChange={(e) => setAvoidDuplicates(e.target.checked)}
                className="rounded accent-indigo-500"
              />
              <span>Reuse existing outputs if identical content was already generated</span>
            </label>
          </div>
        </section>

        {/* Output Selection + Multi Progress Column */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                2. Choose Outputs ({selectedOutputs.length} selected)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any combination to generate from your source material.
              </p>
            </div>
            <button
              type="button"
              disabled={isRunning}
              onClick={() =>
                setSelectedOutputs(
                  selectedOutputs.length === OUTPUT_OPTIONS.length
                    ? ['notes', 'flashcards']
                    : OUTPUT_OPTIONS.map((o) => o.key)
                )
              }
              className="text-xs font-semibold text-indigo-600 dark:text-cyan-300 hover:underline"
            >
              {selectedOutputs.length === OUTPUT_OPTIONS.length ? 'Select Minimal' : 'Select All'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {OUTPUT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const checked = selectedOutputs.includes(opt.key);
              const progressItem = results[opt.key];

              return (
                <div
                  key={opt.key}
                  className={`rounded-2xl border p-3.5 transition-all ${
                    checked
                      ? 'border-indigo-500/70 bg-indigo-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#090D1A]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => toggleOutput(opt.key)}
                    className="w-full flex items-start justify-between gap-3 text-left"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-[#131A2E] text-indigo-600 dark:text-cyan-300 border border-slate-200/80 dark:border-slate-700/60">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {opt.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {opt.detail}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                        checked
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {checked && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </span>
                  </button>

                  {progressItem && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          progressItem.status === 'error'
                            ? 'text-red-500'
                            : progressItem.status === 'done' || progressItem.status === 'reused'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-indigo-600 dark:text-cyan-300'
                        }`}
                      >
                        {progressItem.status === 'running' && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        <span>{progressItem.message}</span>
                      </span>

                      {progressItem.artifact && (
                        <button
                          type="button"
                          onClick={() => onOpenArtifact(progressItem.artifact!)}
                          className="font-semibold text-cyan-600 dark:text-cyan-300 hover:underline shrink-0"
                        >
                          Open
                        </button>
                      )}
                      {progressItem.episode && (
                        <button
                          type="button"
                          onClick={() => onOpenEpisode(progressItem.episode!)}
                          className="font-semibold text-cyan-600 dark:text-cyan-300 hover:underline shrink-0"
                        >
                          Play
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-200 flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isRunning || selectedOutputs.length === 0}
            onClick={() => void handleRunMultiOutput()}
            className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-5 py-3 text-sm font-bold text-white shadow-lg hover:opacity-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Running Multi-Output Studio...</span>
              </>
            ) : (
              <>
                <Layers className="h-4 w-4" />
                <span>Generate {selectedOutputs.length} Selected Outputs</span>
              </>
            )}
          </button>
        </section>
      </div>
    </div>
  );
}
