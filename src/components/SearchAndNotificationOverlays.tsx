import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BookOpen,
  Bot,
  Brain,
  Check,
  CheckCheck,
  Compass,
  Copy,
  FileText,
  Film,
  Image as ImageIcon,
  Mic2,
  Play,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExploreTopic,
  GeneratedImageRecord,
  PodcastEpisode,
  StudioNotification,
  StudyArtifact,
  TutorSession,
  UploadedPdfRecord,
} from '../types/podcast.ts';
import {
  cleanDisplayTranscriptText,
  formatTimecode,
  formatTranscriptForCopy,
} from '../utils/podcastUtils.ts';
import { searchStudioContent } from '../utils/studioHelpers.ts';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  episodes: PodcastEpisode[];
  studyArtifacts: StudyArtifact[];
  tutorSessions: TutorSession[];
  uploadedPdfs: UploadedPdfRecord[];
  generatedImages?: GeneratedImageRecord[];
  onPlayEpisode: (ep: PodcastEpisode) => void;
  onOpenStudyArtifact: (artifact: StudyArtifact) => void;
  onOpenTutorSession: (session: TutorSession) => void;
  onOpenImageStudio?: (image: GeneratedImageRecord) => void;
  onUsePdf: (pdf: UploadedPdfRecord) => void;
  onLoadTopic: (topic: ExploreTopic) => void;
}

export function GlobalSearchModal({
  isOpen,
  onClose,
  episodes,
  studyArtifacts,
  tutorSessions,
  uploadedPdfs,
  generatedImages = [],
  onPlayEpisode,
  onOpenStudyArtifact,
  onOpenTutorSession,
  onOpenImageStudio,
  onUsePdf,
  onLoadTopic,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(
    () =>
      searchStudioContent({
        query,
        episodes,
        pdfs: uploadedPdfs,
        images: generatedImages,
        studyArtifacts,
        tutorSessions,
      }),
    [query, episodes, uploadedPdfs, generatedImages, studyArtifacts, tutorSessions]
  );

  if (!isOpen) return null;

  const totalFound =
    results.podcasts.length +
    results.videos.length +
    results.images.length +
    results.studyNotesAndMaps.length +
    results.studyCardsAndQuizzes.length +
    results.tutorSessions.length +
    results.pdfs.length +
    results.topics.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search library and learning topics"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-sm p-4 pt-16 sm:pt-24"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-indigo-500 dark:text-cyan-300 shrink-0" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search podcasts, videos, notes, mind maps, flashcards, quizzes, tutor chats, PDFs..."
            aria-label="Global search query"
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {totalFound === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No matching items found
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try another keyword from your podcast titles, study notes, flashcards, tutor chats, or PDFs.
              </p>
            </div>
          ) : (
            <>
              {results.videos.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                    Animated Videos ({results.videos.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.videos.map((ep) => (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => {
                          onPlayEpisode(ep);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-3 flex items-center justify-between gap-3 text-left hover:border-cyan-400 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Film className="h-4 w-4 text-cyan-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {ep.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {ep.language} · {formatTimecode(ep.actualDurationSec)}
                            </p>
                          </div>
                        </div>
                        <Play className="h-4 w-4 text-indigo-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.podcasts.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                    Saved Podcasts ({results.podcasts.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.podcasts.map((ep) => (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => {
                          onPlayEpisode(ep);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-3 flex items-center justify-between gap-3 text-left hover:border-indigo-400 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Mic2 className="h-4 w-4 text-indigo-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {ep.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {ep.language} · {formatTimecode(ep.actualDurationSec)}
                            </p>
                          </div>
                        </div>
                        <Play className="h-4 w-4 text-indigo-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.images.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-300">
                    Saved AI Images ({results.images.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.images.map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => {
                          onOpenImageStudio?.(img);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-2.5 flex items-center justify-between gap-3 text-left hover:border-fuchsia-400 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={img.dataUrl}
                            alt={img.prompt}
                            className="h-9 w-9 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {img.prompt}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {img.style} · {img.aspectRatio}
                            </p>
                          </div>
                        </div>
                        <ImageIcon className="h-4 w-4 text-fuchsia-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.studyNotesAndMaps.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-300">
                    Notes, Summaries &amp; Mind Maps ({results.studyNotesAndMaps.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.studyNotesAndMaps.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          onOpenStudyArtifact(art);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-3 flex items-center justify-between gap-3 text-left hover:border-violet-400 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <BookOpen className="h-4 w-4 text-violet-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {art.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 capitalize truncate">
                              {art.format.replace('-', ' ')} · {art.language}
                            </p>
                          </div>
                        </div>
                        <Sparkles className="h-4 w-4 text-violet-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.studyCardsAndQuizzes.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                    Flashcards &amp; Quizzes ({results.studyCardsAndQuizzes.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.studyCardsAndQuizzes.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          onOpenStudyArtifact(art);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-3 flex items-center justify-between gap-3 text-left hover:border-amber-400 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Brain className="h-4 w-4 text-amber-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {art.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 capitalize truncate">
                              {art.format} · {art.language}
                            </p>
                          </div>
                        </div>
                        <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.tutorSessions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-300">
                    AI Tutor Sessions ({results.tutorSessions.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.tutorSessions.map((session) => (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => {
                          onOpenTutorSession(session);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-3 flex items-center justify-between gap-3 text-left hover:border-sky-400 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Bot className="h-4 w-4 text-sky-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {session.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 capitalize truncate">
                              {session.mode.replace('-', ' ')} · {session.messages.length} messages
                            </p>
                          </div>
                        </div>
                        <Sparkles className="h-4 w-4 text-sky-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.pdfs.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Uploaded PDFs ({results.pdfs.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.pdfs.map((pdf) => (
                      <button
                        key={pdf.id}
                        type="button"
                        onClick={() => {
                          onUsePdf(pdf);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-3 flex items-center justify-between gap-3 text-left hover:border-rose-400 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="h-4 w-4 text-rose-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {pdf.fileName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {pdf.pageCount} pages · {pdf.wordCount.toLocaleString()} words
                            </p>
                          </div>
                        </div>
                        <Sparkles className="h-4 w-4 text-indigo-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.topics.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Explore Sample Topics ({results.topics.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.topics.map((topic) => (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => {
                          onLoadTopic(topic);
                          onClose();
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-3 flex items-center justify-between gap-3 text-left hover:border-emerald-400 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Compass className="h-4 w-4 text-emerald-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {topic.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {topic.category} · {topic.description}
                            </p>
                          </div>
                        </div>
                        <Sparkles className="h-4 w-4 text-cyan-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface NotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: StudioNotification[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onSelectNotification: (notif: StudioNotification) => void;
}

export function NotificationCenterModal({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
  onClearAll,
  onSelectNotification,
}: NotificationCenterModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notification Center"
      className="fixed inset-0 z-50 flex items-start justify-end bg-black/55 backdrop-blur-sm p-3 sm:p-6"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] shadow-2xl overflow-hidden mt-12">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-indigo-500 dark:text-cyan-300" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Notifications
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {notifications.some((n) => !n.read) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark read</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                aria-label="Clear all notifications"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="max-h-[70vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {notifications.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                All caught up
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Podcast completions, video renders, study sets, and studio updates appear here.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const Icon =
                n.type === 'error'
                  ? AlertCircle
                  : n.type === 'video-success'
                    ? Film
                    : n.type === 'podcast-success'
                      ? Mic2
                      : n.type === 'study-success'
                        ? BookOpen
                        : Sparkles;
              const iconColor =
                n.type === 'error'
                  ? 'text-rose-500 bg-rose-500/15'
                  : n.type === 'video-success'
                    ? 'text-cyan-400 bg-cyan-500/15'
                    : n.type === 'podcast-success'
                      ? 'text-emerald-400 bg-emerald-500/15'
                      : n.type === 'study-success'
                        ? 'text-violet-400 bg-violet-500/15'
                        : 'text-indigo-400 bg-indigo-500/15';

              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onSelectNotification(n);
                    if (n.episodeId) onClose();
                  }}
                  className={`w-full p-4 flex items-start gap-3 text-left transition-colors ${
                    n.read
                      ? 'hover:bg-slate-50 dark:hover:bg-[#131B31]'
                      : 'bg-indigo-50/50 dark:bg-[#162038] hover:bg-indigo-50 dark:hover:bg-[#1A2642]'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconColor}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {n.title}
                      </p>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {new Date(n.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

interface TranscriptQuickModalProps {
  episode: PodcastEpisode | null;
  onClose: () => void;
  onPlay: (ep: PodcastEpisode) => void;
}

export function TranscriptQuickModal({
  episode,
  onClose,
  onPlay,
}: TranscriptQuickModalProps) {
  const [copied, setCopied] = useState(false);
  if (!episode) return null;

  async function handleCopy() {
    if (!episode) return;
    const text = formatTranscriptForCopy(
      episode.title,
      episode.language,
      episode.style,
      episode.transcript
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Transcript for ${episode.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs text-indigo-600 dark:text-cyan-300 capitalize">
              Transcript · {episode.language}
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {episode.title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onPlay(episode);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Play</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close transcript"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-3">
          {episode.transcript.map((seg) => (
            <div
              key={seg.id}
              className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-indigo-600 dark:text-cyan-300">
                  {seg.speaker} ({seg.hostName})
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {formatTimecode(seg.startTimeSec)}
                </span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {cleanDisplayTranscriptText(seg.text)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
