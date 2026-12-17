import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Captions,
  Check,
  Copy,
  Download,
  FileAudio,
  FileText,
  FileUp,
  Film,
  Loader2,
  Mic2,
  Play,
  ScrollText,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type {
  ExtractedDocument,
  PodcastEpisode,
  PodcastLanguage,
  PodcastSpeed,
  PodcastStyle,
  ProductivityTransformKind,
  TranscriptSegment,
  UploadedPdfRecord,
  VideoAspectRatio,
  VideoCustomization,
  VideoQuality,
  VideoStyle,
  VoicePreference,
} from '../types/podcast.ts';
import { base64ToMp3Blob } from '../utils/podcastStorage.ts';
import {
  buildSrtSubtitles,
  cleanDisplayTranscriptText,
  formatTimecode,
  sanitizeFileName,
} from '../utils/podcastUtils.ts';

function formatSrtToVtt(srt: string): string {
  return `WEBVTT\n\n${srt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')}`;
}

interface SharedSourcePickerProps {
  sourceText: string;
  sourceName: string;
  uploadedPdfs: UploadedPdfRecord[];
  episodes?: PodcastEpisode[];
  onSourceTextChange: (text: string, name?: string) => void;
  onPdfExtracted: (doc: ExtractedDocument) => void;
  placeholder?: string;
  showEpisodePicker?: boolean;
}

function SharedSourcePicker({
  sourceText,
  sourceName,
  uploadedPdfs,
  episodes = [],
  onSourceTextChange,
  onPdfExtracted,
  placeholder = 'Paste notes, chapter text, questions, or transcript here...',
  showEpisodePicker = false,
}: SharedSourcePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  async function handlePdfUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setExtractError(null);
    setIsExtracting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/extract-pdf', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as ExtractedDocument & { error?: string };
      if (!res.ok || !data.text) {
        throw new Error(data.error || 'Failed to extract PDF text.');
      }
      onPdfExtracted(data);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setIsExtracting(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Source Content {sourceName ? `(${sourceName})` : ''}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isExtracting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-400"
          >
            {isExtracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5 text-cyan-500" />}
            <span>{isExtracting ? 'Extracting...' : 'Upload PDF'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => void handlePdfUpload(e)}
            className="hidden"
          />

          {uploadedPdfs.length > 0 && (
            <select
              aria-label="Choose saved PDF"
              defaultValue=""
              onChange={(e) => {
                const chosen = uploadedPdfs.find((p) => p.id === e.target.value);
                if (chosen) onSourceTextChange(chosen.text, chosen.fileName.replace(/\.pdf$/i, ''));
                e.target.value = '';
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 max-w-[190px]"
            >
              <option value="" disabled>
                Load Saved PDF...
              </option>
              {uploadedPdfs.map((pdf) => (
                <option key={pdf.id} value={pdf.id}>
                  {pdf.fileName}
                </option>
              ))}
            </select>
          )}

          {showEpisodePicker && episodes.length > 0 && (
            <select
              aria-label="Load transcript from saved episode"
              defaultValue=""
              onChange={(e) => {
                const ep = episodes.find((item) => item.id === e.target.value);
                if (ep) {
                  const text = ep.transcript.map((s) => `${s.hostName}: ${cleanDisplayTranscriptText(s.text)}`).join('\n');
                  onSourceTextChange(text, ep.title);
                }
                e.target.value = '';
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 max-w-[210px]"
            >
              <option value="" disabled>
                Load Library Episode...
              </option>
              {episodes.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.title}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {extractError && (
        <p className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          {extractError}
        </p>
      )}

      <textarea
        rows={6}
        value={sourceText}
        onChange={(e) => onSourceTextChange(e.target.value, sourceName || 'Custom Text')}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
      />
    </div>
  );
}

// ==========================================
// 1. AI Voice Generator & Text to Speech
// ==========================================
export function TtsVoiceToolWorkspace({
  toolTitle,
  sourceText,
  sourceName,
  defaultLanguage,
  uploadedPdfs,
  onSourceTextChange,
  onPdfExtracted,
  onConvertTextToPodcast,
  onRecordUsage,
}: {
  toolTitle: string;
  sourceText: string;
  sourceName: string;
  defaultLanguage: PodcastLanguage;
  uploadedPdfs: UploadedPdfRecord[];
  onSourceTextChange: (text: string, name?: string) => void;
  onPdfExtracted: (doc: ExtractedDocument) => void;
  onConvertTextToPodcast: (text: string, title: string) => void;
  onRecordUsage: (detail?: string) => void;
}) {
  const [language, setLanguage] = useState<PodcastLanguage>(defaultLanguage);
  const [voiceType, setVoiceType] = useState<VoicePreference>('male');
  const [speed, setSpeed] = useState<PodcastSpeed>('normal');
  const [style, setStyle] = useState<PodcastStyle>('educational');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audioResult, setAudioResult] = useState<{
    url: string;
    durationSec: number;
    voiceLabel: string;
  } | null>(null);

  async function handleGenerateSpeech() {
    if (sourceText.trim().length < 5) {
      setErrorMsg('Please enter at least a sentence or upload a PDF to synthesize speech.');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const res = await fetch('/api/audio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sourceText.trim(),
          language,
          voiceType,
          speed,
          style,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        mp3Base64?: string;
        audioMimeType?: string;
        actualDurationSec?: number;
        error?: string;
      };
      if (!res.ok || !data.mp3Base64) {
        throw new Error(data.error || 'Voice synthesis failed.');
      }
      if (audioResult?.url) URL.revokeObjectURL(audioResult.url);
      const blob = base64ToMp3Blob(data.mp3Base64, data.audioMimeType || 'audio/mpeg');
      const url = URL.createObjectURL(blob);
      setAudioResult({
        url,
        durationSec: data.actualDurationSec || 0,
        voiceLabel: voiceType === 'female' ? 'Female (Ananya)' : 'Male (Rajesh)',
      });
      onRecordUsage(`${language} · ${voiceType}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate speech.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="tts-tool-workspace">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-300">
          AI Audio Studio
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {toolTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Synthesize natural, human-sounding MP3 voiceovers in English, Hindi, or Hinglish.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-5">
          <SharedSourcePicker
            sourceText={sourceText}
            sourceName={sourceName}
            uploadedPdfs={uploadedPdfs}
            onSourceTextChange={onSourceTextChange}
            onPdfExtracted={onPdfExtracted}
            placeholder="Enter or paste text for AI narration (Hindi, English, or Hinglish)..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Language
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['english', 'hindi', 'hinglish'] as PodcastLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                      language === lang
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                AI Voice
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['male', 'female'] as VoicePreference[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVoiceType(v)}
                    className={`rounded-xl border py-2 text-xs font-semibold ${
                      voiceType === v
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {v === 'male' ? 'Male (Rajesh)' : 'Female (Ananya)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Speaking Speed
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['slow', 'normal', 'fast'] as PodcastSpeed[]).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeed(sp)}
                    className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                      speed === sp
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tts-style-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Delivery Style
              </label>
              <select
                id="tts-style-select"
                value={style}
                onChange={(e) => setStyle(e.target.value as PodcastStyle)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <option value="educational">Educational</option>
                <option value="friendly">Friendly Warm</option>
                <option value="news">News Anchor</option>
                <option value="storytelling">Storytelling</option>
                <option value="detailed">Detailed Lecture</option>
              </select>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void handleGenerateSpeech()}
            data-testid="generate-tts-btn"
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Synthesizing Voice Audio...</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" />
                <span>Generate Voice MP3</span>
              </>
            )}
          </button>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Voice Output Player
          </h2>
          {audioResult ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-[#131B31] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">{audioResult.voiceLabel}</span>
                  <span className="font-mono tabular-nums">
                    {formatTimecode(audioResult.durationSec)}
                  </span>
                </div>
                <audio controls src={audioResult.url} className="w-full" />
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={audioResult.url}
                  download={`${sanitizeFileName(sourceName || 'ai-voiceover')}.mp3`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download MP3</span>
                </a>
                <button
                  type="button"
                  onClick={() => onConvertTextToPodcast(sourceText, sourceName || 'Voice Script')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-400"
                >
                  <Mic2 className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Turn into 2-Host Podcast</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-center space-y-2">
              <FileAudio className="h-8 w-8 mx-auto text-violet-500" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No audio generated yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paste your script, choose Male or Female AI voice, and generate instant studio audio.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// ==========================================
// 2. Podcast Transcript / Script Generator
// ==========================================
export function ScriptGeneratorToolWorkspace({
  toolTitle,
  sourceText,
  sourceName,
  defaultLanguage,
  uploadedPdfs,
  onSourceTextChange,
  onPdfExtracted,
  onRecordUsage,
}: {
  toolTitle: string;
  sourceText: string;
  sourceName: string;
  defaultLanguage: PodcastLanguage;
  uploadedPdfs: UploadedPdfRecord[];
  onSourceTextChange: (text: string, name?: string) => void;
  onPdfExtracted: (doc: ExtractedDocument) => void;
  onRecordUsage: (detail?: string) => void;
}) {
  const [language, setLanguage] = useState<PodcastLanguage>(defaultLanguage);
  const [hosts, setHosts] = useState<1 | 2>(2);
  const [style, setStyle] = useState<PodcastStyle>('educational');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    title: string;
    summary: string;
    transcript: TranscriptSegment[];
    estimatedDurationSec: number;
  } | null>(null);

  async function handleGenerateScript() {
    if (sourceText.trim().length < 40) {
      setErrorMsg('Please upload a PDF or paste at least 40 characters to draft a podcast transcript.');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const res = await fetch('/api/audio/script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceText: sourceText.trim(),
          sourceName: sourceName || 'Study Notes',
          customization: {
            language,
            durationMinutes: 5,
            hosts,
            voiceType: 'male',
            speed: 'normal',
            style,
            host1Name: 'Rajesh',
            host2Name: 'Ananya',
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        title?: string;
        summary?: string;
        transcript?: TranscriptSegment[];
        estimatedDurationSec?: number;
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.transcript)) {
        throw new Error(data.error || 'Failed to generate podcast script.');
      }
      setResult({
        title: data.title || 'AI Podcast Script',
        summary: data.summary || '',
        transcript: data.transcript,
        estimatedDurationSec: data.estimatedDurationSec || 0,
      });
      onRecordUsage(`${language} · ${data.transcript.length} turns`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setIsLoading(false);
    }
  }

  function exportTextFile(format: 'txt' | 'srt') {
    if (!result) return;
    const content =
      format === 'srt'
        ? buildSrtSubtitles(result.transcript)
        : `${result.title}\n\n${result.summary}\n\n` +
          result.transcript
            .map((s) => `[${formatTimecode(s.startTimeSec)}] ${s.hostName}: ${s.text}`)
            .join('\n\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(result.title)}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return (
    <div className="space-y-6" data-testid="script-generator-workspace">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-300">
          AI Audio Tools
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {toolTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Draft structured, natural podcast dialogue scripts ready for studio narration or subtitle export.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
        <SharedSourcePicker
          sourceText={sourceText}
          sourceName={sourceName}
          uploadedPdfs={uploadedPdfs}
          onSourceTextChange={onSourceTextChange}
          onPdfExtracted={onPdfExtracted}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="grid grid-cols-3 gap-1">
            {(['english', 'hindi', 'hinglish'] as PodcastLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                  language === lang
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1">
            {([1, 2] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHosts(h)}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  hosts === h
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                }`}
              >
                {h === 1 ? '1 Host' : '2 Hosts'}
              </button>
            ))}
          </div>

          <select
            aria-label="Podcast script style"
            value={style}
            onChange={(e) => setStyle(e.target.value as PodcastStyle)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            <option value="educational">Educational</option>
            <option value="friendly">Friendly Chat</option>
            <option value="news">News Briefing</option>
            <option value="storytelling">Storytelling</option>
            <option value="detailed">Detailed</option>
          </select>
        </div>

        {errorMsg && (
          <p className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-200">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void handleGenerateScript()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScrollText className="h-4 w-4" />}
          <span>{isLoading ? 'Writing Transcript...' : 'Generate Transcript Script'}</span>
        </button>
      </section>

      {result && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {result.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {result.transcript.length} dialogue turns · Est. {formatTimecode(result.estimatedDurationSec)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const txt = result.transcript.map((s) => `${s.hostName}: ${s.text}`).join('\n\n');
                  void navigator.clipboard.writeText(txt);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => exportTextFile('txt')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.TXT</span>
              </button>
              <button
                type="button"
                onClick={() => exportTextFile('srt')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-cyan-500/50 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-700 dark:text-cyan-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.SRT</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {result.transcript.map((seg) => (
              <div
                key={seg.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3 space-y-1"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-indigo-600 dark:text-cyan-300">
                    {seg.hostName}
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {formatTimecode(seg.startTimeSec)} – {formatTimecode(seg.endTimeSec)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {seg.text}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ==========================================
// 3. AI Subtitle Generator (.SRT / .VTT)
// ==========================================
export function SubtitleGeneratorToolWorkspace({
  toolTitle,
  episodes,
  sourceText,
  onSourceTextChange,
  onRecordUsage,
}: {
  toolTitle: string;
  episodes: PodcastEpisode[];
  sourceText: string;
  onSourceTextChange: (text: string, name?: string) => void;
  onRecordUsage: (detail?: string) => void;
}) {
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string>(episodes[0]?.id || '');
  const [wordsPerSecond, setWordsPerSecond] = useState<number>(2.4);

  const selectedEpisode = episodes.find((e) => e.id === selectedEpisodeId) || null;

  const generatedSrt = useMemo(() => {
    if (selectedEpisode && selectedEpisode.transcript.length > 0) {
      return buildSrtSubtitles(selectedEpisode.transcript);
    }
    const lines = sourceText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return '';
    let cursor = 0;
    const segments: TranscriptSegment[] = lines.map((line, i) => {
      const words = line.split(/\s+/).filter(Boolean).length;
      const dur = Math.max(2, Math.round((words / wordsPerSecond) * 10) / 10);
      const seg: TranscriptSegment = {
        id: `sub-${i + 1}`,
        speaker: 'Host 1',
        hostName: 'Narrator',
        role: 'male',
        text: line,
        startTimeSec: cursor,
        endTimeSec: Number((cursor + dur).toFixed(2)),
      };
      cursor = seg.endTimeSec + 0.15;
      return seg;
    });
    return buildSrtSubtitles(segments);
  }, [selectedEpisode, sourceText, wordsPerSecond]);

  function downloadSubtitles(ext: 'srt' | 'vtt') {
    if (!generatedSrt) return;
    const body = ext === 'vtt' ? formatSrtToVtt(generatedSrt) : generatedSrt;
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(selectedEpisode?.title || 'subtitles')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    onRecordUsage(`Exported .${ext.toUpperCase()}`);
  }

  return (
    <div className="space-y-6" data-testid="subtitle-generator-workspace">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
          AI Video Tools
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {toolTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Generate accurate timecoded .SRT and .VTT captions from any Library podcast/video or pasted script.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
          {episodes.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="subtitle-ep-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Pick Library Episode (Timed Transcript)
              </label>
              <select
                id="subtitle-ep-select"
                value={selectedEpisodeId}
                onChange={(e) => setSelectedEpisodeId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">Custom Script Below</option>
                {episodes.map((ep) => (
                  <option key={ep.id} value={ep.id}>
                    {ep.title} ({formatTimecode(ep.actualDurationSec)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {!selectedEpisode && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Or Paste Narration Lines (One Cue Per Line)
              </label>
              <textarea
                rows={7}
                value={sourceText}
                onChange={(e) => onSourceTextChange(e.target.value, 'Subtitle Script')}
                placeholder="Line 1: Welcome to our lesson on Photosynthesis.&#10;Line 2: Sunlight powers glucose creation inside chloroplasts."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              />
              <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Reading Speed: {wordsPerSecond.toFixed(1)} words/sec</span>
                <input
                  type="range"
                  min="1.6"
                  max="3.5"
                  step="0.2"
                  value={wordsPerSecond}
                  onChange={(e) => setWordsPerSecond(Number(e.target.value))}
                />
              </label>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Captions className="h-4 w-4 text-cyan-500" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Timed Subtitles Preview
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!generatedSrt}
                onClick={() => downloadSubtitles('srt')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cyan-600 px-3 text-xs font-semibold text-white disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download .SRT</span>
              </button>
              <button
                type="button"
                disabled={!generatedSrt}
                onClick={() => downloadSubtitles('vtt')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download .VTT</span>
              </button>
            </div>
          </div>

          <pre className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-4 font-mono text-xs text-slate-700 dark:text-slate-300 max-h-[360px] overflow-y-auto whitespace-pre-wrap">
            {generatedSrt || 'Select an episode or paste script lines to preview generated SRT timecodes.'}
          </pre>
        </section>
      </div>
    </div>
  );
}

// ==========================================
// 4. Podcast to Video Converter
// ==========================================
export function PodcastToVideoToolWorkspace({
  episodes,
  videoCustomization,
  onVideoCustomizationChange,
  onUpgradeEpisodeToVideo,
  onCreateNewPodcast,
}: {
  episodes: PodcastEpisode[];
  videoCustomization: VideoCustomization;
  onVideoCustomizationChange: (next: VideoCustomization) => void;
  onUpgradeEpisodeToVideo: (ep: PodcastEpisode) => void;
  onCreateNewPodcast: () => void;
}) {
  const audioEpisodes = episodes.filter((e) => e.mediaType !== 'video' && Boolean(e.audioBlob));

  return (
    <div className="space-y-6" data-testid="podcast-to-video-workspace">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
          AI Video Tools
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Podcast to Video Converter
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Pick any saved audio podcast episode to render synced animated educational scenes &amp; downloadable H.264 MP4 video.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Visual Style
          </label>
          <select
            value={videoCustomization.style}
            onChange={(e) =>
              onVideoCustomizationChange({
                ...videoCustomization,
                style: e.target.value as VideoStyle,
              })
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            <option value="2d-animation">2D Animation</option>
            <option value="3d-animation">3D Animation</option>
            <option value="whiteboard">Whiteboard</option>
            <option value="cartoon">Cartoon Edu</option>
            <option value="motion-graphics">Motion Graphics</option>
            <option value="realistic">Realistic Edu</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Quality
          </label>
          <select
            value={videoCustomization.quality}
            onChange={(e) =>
              onVideoCustomizationChange({
                ...videoCustomization,
                quality: e.target.value as VideoQuality,
              })
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-white"
          >
            <option value="480p">480p</option>
            <option value="720p">720p HD</option>
            <option value="1080p">1080p Full HD</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Aspect Ratio
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['16:9', '9:16'] as VideoAspectRatio[]).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() =>
                  onVideoCustomizationChange({ ...videoCustomization, aspectRatio: ar })
                }
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  videoCustomization.aspectRatio === ar
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>
      </section>

      {audioEpisodes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-10 text-center space-y-3">
          <Film className="h-9 w-9 mx-auto text-cyan-500" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No saved audio podcasts ready yet
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Create an audio podcast first, and then convert it here into a synchronized animated MP4 video.
          </p>
          <button
            type="button"
            onClick={onCreateNewPodcast}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            <Mic2 className="h-4 w-4" />
            <span>Create Audio Podcast</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {audioEpisodes.map((ep) => (
            <article
              key={ep.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-indigo-600 dark:text-cyan-300 capitalize">
                  {ep.language} · {formatTimecode(ep.actualDurationSec)}
                </p>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                  {ep.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {ep.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpgradeEpisodeToVideo(ep)}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Convert to Animated Video</span>
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

// ==========================================
// 5. Productivity & Analysis Tool Workspace
// ==========================================
const TRANSFORM_META: Record<
  ProductivityTransformKind,
  { subtitle: string; buttonLabel: string; primaryHeading: string; listHeading: string }
> = {
  translate: {
    subtitle: 'Accurate bilingual translation across English, Hindi, Hinglish, and major global languages.',
    buttonLabel: 'Translate Content',
    primaryHeading: 'Translated Output',
    listHeading: 'Section & Term Mapping',
  },
  grammar: {
    subtitle: 'Fix grammar, spelling, punctuation, and clarity with line-by-line explanations.',
    buttonLabel: 'Check & Polish Grammar',
    primaryHeading: 'Polished Text',
    listHeading: 'Corrections & Explanations',
  },
  rewrite: {
    subtitle: 'Adapt notes into Academic, Simple, Concise, or Engaging writing styles.',
    buttonLabel: 'Rewrite Content',
    primaryHeading: 'Rewritten Version',
    listHeading: 'Alternative Angles & Highlights',
  },
  analyze: {
    subtitle: 'Inspect core thesis, themes, reading difficulty, evidence, and logical structure.',
    buttonLabel: 'Analyze Document',
    primaryHeading: 'Executive Analysis',
    listHeading: 'Analytical Breakdown',
  },
  definitions: {
    subtitle: 'Extract essential terms, academic definitions, formulas, and memorable examples.',
    buttonLabel: 'Find Definitions',
    primaryHeading: 'Concept Overview',
    listHeading: 'Definitions & Examples',
  },
  'extract-questions': {
    subtitle: 'Pull out every exam question from PDFs or worksheets paired with clear solutions.',
    buttonLabel: 'Extract & Solve Questions',
    primaryHeading: 'Question Bank Overview',
    listHeading: 'Extracted Questions & Model Answers',
  },
  'audio-summary': {
    subtitle: 'Summarize podcast episodes, audio transcripts, or lecture recordings cleanly.',
    buttonLabel: 'Summarize Audio / Transcript',
    primaryHeading: 'Episode / Audio Recap',
    listHeading: 'Topic Moments & Takeaways',
  },
};

export function ProductivityToolWorkspace({
  toolTitle,
  kind,
  sourceText,
  sourceName,
  defaultLanguage,
  uploadedPdfs,
  episodes,
  onSourceTextChange,
  onPdfExtracted,
  onRecordUsage,
}: {
  toolTitle: string;
  kind: ProductivityTransformKind;
  sourceText: string;
  sourceName: string;
  defaultLanguage: PodcastLanguage;
  uploadedPdfs: UploadedPdfRecord[];
  episodes: PodcastEpisode[];
  onSourceTextChange: (text: string, name?: string) => void;
  onPdfExtracted: (doc: ExtractedDocument) => void;
  onRecordUsage: (detail?: string) => void;
}) {
  const meta = TRANSFORM_META[kind];
  const [language, setLanguage] = useState<PodcastLanguage>(defaultLanguage);
  const [targetLanguage, setTargetLanguage] = useState<string>('Hindi (Devanagari)');
  const [rewriteTone, setRewriteTone] = useState<'Academic' | 'Simple' | 'Concise' | 'Engaging'>('Simple');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    title: string;
    primaryResult: string;
    highlights: string[];
    structuredItems: { label: string; detail: string; note?: string }[];
  } | null>(null);

  async function handleRunTool() {
    if (sourceText.trim().length < 5) {
      setErrorMsg('Please upload a PDF, select a saved item, or enter text first.');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const res = await fetch('/api/tools/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          sourceText: sourceText.trim(),
          sourceName: sourceName || toolTitle,
          language,
          targetLanguage,
          rewriteTone,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        title?: string;
        primaryResult?: string;
        highlights?: string[];
        structuredItems?: { label: string; detail: string; note?: string }[];
        error?: string;
      };
      if (!res.ok || !payload.primaryResult) {
        throw new Error(payload.error || 'Tool processing failed.');
      }
      setResult({
        title: payload.title || toolTitle,
        primaryResult: payload.primaryResult,
        highlights: Array.isArray(payload.highlights) ? payload.highlights : [],
        structuredItems: Array.isArray(payload.structuredItems) ? payload.structuredItems : [],
      });
      onRecordUsage(kind === 'translate' ? targetLanguage : kind === 'rewrite' ? rewriteTone : language);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process content.');
    } finally {
      setIsLoading(false);
    }
  }

  function exportResultTxt() {
    if (!result) return;
    const text = [
      result.title,
      '',
      result.primaryResult,
      '',
      'Highlights:',
      ...result.highlights.map((h) => `- ${h}`),
      '',
      ...result.structuredItems.map((it) => `${it.label}\n${it.detail}${it.note ? `\nNote: ${it.note}` : ''}`),
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(result.title)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return (
    <div className="space-y-6" data-testid={`productivity-workspace-${kind}`}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
          AI Tool Workspace
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {toolTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {meta.subtitle}
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
        <SharedSourcePicker
          sourceText={sourceText}
          sourceName={sourceName}
          uploadedPdfs={uploadedPdfs}
          episodes={episodes}
          showEpisodePicker={kind === 'audio-summary' || episodes.length > 0}
          onSourceTextChange={onSourceTextChange}
          onPdfExtracted={onPdfExtracted}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          {kind === 'translate' ? (
            <div className="flex items-center gap-2">
              <label htmlFor="target-lang-select" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Translate To:
              </label>
              <select
                id="target-lang-select"
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
              >
                <option value="Hindi (Devanagari)">Hindi (हिंदी)</option>
                <option value="English">English</option>
                <option value="Hinglish">Hinglish</option>
                <option value="Spanish">Spanish</option>
                <option value="French">French</option>
                <option value="German">German</option>
                <option value="Japanese">Japanese</option>
              </select>
            </div>
          ) : kind === 'rewrite' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mr-1">
                Tone:
              </span>
              {(['Simple', 'Academic', 'Concise', 'Engaging'] as const).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setRewriteTone(tone)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    rewriteTone === tone
                      ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tone}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mr-1">
                Output Language:
              </span>
              {(['english', 'hindi', 'hinglish'] as PodcastLanguage[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold capitalize ${
                    language === lang
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void handleRunTool()}
            data-testid="run-productivity-tool-btn"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{isLoading ? 'Processing...' : meta.buttonLabel}</span>
          </button>
        </div>

        {errorMsg && (
          <p className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-200">
            {errorMsg}
          </p>
        )}
      </section>

      {result && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-indigo-600 dark:text-cyan-300">
                {meta.primaryHeading}
              </p>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {result.title}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(result.primaryResult);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={exportResultTxt}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export .TXT</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-4 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            {result.primaryResult}
          </div>

          {result.highlights.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Key Takeaways
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.highlights.map((h, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#11172A] px-3 py-2 text-xs text-slate-700 dark:text-slate-300"
                  >
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.structuredItems.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {meta.listHeading}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {result.structuredItems.map((it, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3.5 space-y-1.5"
                  >
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      {it.label}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {it.detail}
                    </p>
                    {it.note && (
                      <p className="text-[11px] font-medium text-indigo-600 dark:text-cyan-300">
                        {it.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
