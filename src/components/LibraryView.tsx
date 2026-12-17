import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Film,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Library,
  ListPlus,
  Maximize2,
  Mic2,
  Network,
  Pencil,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type {
  GeneratedImageRecord,
  PodcastEpisode,
  PodcastLanguage,
  StudyArtifact,
  StudyFormat,
  UploadedPdfRecord,
} from '../types/podcast.ts';
import {
  formatTimecode,
  formatTranscriptForCopy,
  sanitizeFileName,
} from '../utils/podcastUtils.ts';
import { getPlaybackPosition } from '../utils/podcastStorage.ts';
import {
  filterLibraryEpisodes,
  filterStudyArtifacts,
  filterUploadedPdfs,
  formatBytesCompact,
  type LibrarySort,
  type LibraryTab,
} from '../utils/studioHelpers.ts';
import {
  exportStudyArtifactAsText,
  StudyArtifactViewer,
} from './StudyToolsView.tsx';

interface LibraryViewProps {
  episodes: PodcastEpisode[];
  studyArtifacts: StudyArtifact[];
  uploadedPdfs: UploadedPdfRecord[];
  generatedImages: GeneratedImageRecord[];
  currentEpisodeId: string | null;
  queueIds: string[];
  initialTab?: LibraryTab;
  initialArtifactId?: string | null;
  onClearInitialArtifact?: () => void;
  onPlayEpisode: (episode: PodcastEpisode) => void;
  onAddToQueue: (episodeId: string) => void;
  onDeleteEpisode: (id: string) => void;
  onRenameEpisode: (id: string, nextTitle: string) => void;
  onToggleFavorite: (id: string) => void;
  onMarkDownloaded: (id: string) => void;
  onViewTranscript: (episode: PodcastEpisode) => void;
  onUpdateStudyArtifact: (artifact: StudyArtifact) => void;
  onDeleteStudyArtifact: (id: string) => void;
  onToggleStudyFavorite: (id: string) => void;
  onUsePdfInStudio: (pdf: UploadedPdfRecord) => void;
  onDeletePdf: (id: string) => void;
  onToggleImageSaved: (id: string) => void;
  onToggleImageFavorite: (id: string) => void;
  onDeleteImage: (id: string) => void;
  onReopenImageInGenerator: (image: GeneratedImageRecord) => void;
  onCreateNew: () => void;
}

const LIBRARY_TABS: { id: LibraryTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'podcasts', label: 'Podcasts' },
  { id: 'videos', label: 'Videos' },
  { id: 'images', label: 'Images' },
  { id: 'notes', label: 'Notes & Summaries' },
  { id: 'mindmaps', label: 'Mind Maps' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'quizzes', label: 'Quizzes' },
  { id: 'pdfs', label: 'PDFs' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'favorites', label: 'Favorites' },
];

function getStudyIcon(format: StudyFormat) {
  switch (format) {
    case 'mindmap':
      return Network;
    case 'flashcards':
      return Brain;
    case 'quiz':
      return CheckCircle2;
    case 'summary':
      return ClipboardList;
    case 'revision':
      return Zap;
    case 'important-questions':
      return HelpCircle;
    default:
      return FileText;
  }
}

export function LibraryView({
  episodes,
  studyArtifacts,
  uploadedPdfs,
  generatedImages,
  currentEpisodeId,
  queueIds,
  initialTab = 'all',
  initialArtifactId = null,
  onClearInitialArtifact,
  onPlayEpisode,
  onAddToQueue,
  onDeleteEpisode,
  onRenameEpisode,
  onToggleFavorite,
  onMarkDownloaded,
  onViewTranscript,
  onUpdateStudyArtifact,
  onDeleteStudyArtifact,
  onToggleStudyFavorite,
  onUsePdfInStudio,
  onDeletePdf,
  onToggleImageSaved,
  onToggleImageFavorite,
  onDeleteImage,
  onReopenImageInGenerator,
  onCreateNew,
}: LibraryViewProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<'all' | PodcastLanguage>('all');
  const [sortBy, setSortBy] = useState<LibrarySort>('newest');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [previewImageId, setPreviewImageId] = useState<string | null>(null);

  const [previewArtifactId, setPreviewArtifactId] = useState<string | null>(
    initialArtifactId
  );

  const previewArtifact =
    studyArtifacts.find((a) => a.id === (previewArtifactId || initialArtifactId)) || null;

  const savedImages = useMemo(
    () => generatedImages.filter((img) => img.savedToLibrary),
    [generatedImages]
  );

  const previewImage =
    generatedImages.find((img) => img.id === previewImageId) || null;

  const counts: Record<LibraryTab, number> = useMemo(
    () => ({
      all: episodes.length + studyArtifacts.length + savedImages.length,
      podcasts: episodes.filter((e) => e.mediaType !== 'video').length,
      videos: episodes.filter((e) => e.mediaType === 'video').length,
      images: savedImages.length,
      notes: studyArtifacts.filter(
        (a) =>
          a.format === 'notes' ||
          a.format === 'summary' ||
          a.format === 'revision' ||
          a.format === 'important-questions'
      ).length,
      mindmaps: studyArtifacts.filter((a) => a.format === 'mindmap').length,
      flashcards: studyArtifacts.filter((a) => a.format === 'flashcards').length,
      quizzes: studyArtifacts.filter((a) => a.format === 'quiz').length,
      pdfs: uploadedPdfs.length,
      downloads: episodes.filter((e) => e.isDownloaded).length,
      favorites:
        episodes.filter((e) => e.isFavorite).length +
        studyArtifacts.filter((a) => a.isFavorite).length +
        savedImages.filter((img) => img.isFavorite).length,
    }),
    [episodes, studyArtifacts, uploadedPdfs, savedImages]
  );

  const filteredEpisodes = useMemo(
    () =>
      filterLibraryEpisodes(episodes, {
        tab: activeTab,
        searchQuery,
        language: languageFilter,
        sort: sortBy,
      }),
    [episodes, activeTab, searchQuery, languageFilter, sortBy]
  );

  const filteredArtifacts = useMemo(
    () =>
      filterStudyArtifacts(studyArtifacts, {
        tab: activeTab,
        searchQuery,
        language: languageFilter,
        sort: sortBy,
      }),
    [studyArtifacts, activeTab, searchQuery, languageFilter, sortBy]
  );

  const filteredPdfs = useMemo(
    () => filterUploadedPdfs(uploadedPdfs, searchQuery),
    [uploadedPdfs, searchQuery]
  );

  const filteredImages = useMemo(() => {
    if (activeTab !== 'all' && activeTab !== 'images' && activeTab !== 'favorites') {
      return [];
    }
    const q = searchQuery.trim().toLowerCase();
    const list = savedImages.filter((img) => {
      if (activeTab === 'favorites' && !img.isFavorite) return false;
      if (!q) return true;
      return (
        img.prompt.toLowerCase().includes(q) ||
        img.style.toLowerCase().includes(q) ||
        img.aspectRatio.toLowerCase().includes(q)
      );
    });
    const copy = [...list];
    if (sortBy === 'oldest') {
      copy.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    } else if (sortBy === 'title') {
      copy.sort((a, b) => a.prompt.localeCompare(b.prompt));
    } else {
      copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return copy;
  }, [savedImages, activeTab, searchQuery, sortBy]);

  function handleDownload(ep: PodcastEpisode, format: 'mp3' | 'mp4') {
    const blob = format === 'mp4' ? ep.videoBlob : ep.audioBlob;
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(ep.title)}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onMarkDownloaded(ep.id);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function handleShareEpisode(ep: PodcastEpisode) {
    const text = formatTranscriptForCopy(
      ep.title,
      ep.language,
      ep.style,
      ep.transcript
    );
    try {
      if (navigator.share) {
        await navigator.share({ title: ep.title, text: ep.summary });
      } else {
        await navigator.clipboard.writeText(text);
      }
      setSharedId(ep.id);
      setTimeout(() => setSharedId(null), 2000);
    } catch {
      // ignore cancelled share
    }
  }

  function startRename(id: string, currentTitle: string) {
    setEditingId(id);
    setEditingTitle(currentTitle);
  }

  function commitEpisodeRename(id: string) {
    const trimmed = editingTitle.trim();
    if (trimmed) onRenameEpisode(id, trimmed);
    setEditingId(null);
    setEditingTitle('');
  }

  function commitStudyRename(artifact: StudyArtifact) {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onUpdateStudyArtifact({ ...artifact, title: trimmed });
    }
    setEditingId(null);
    setEditingTitle('');
  }

  function handleDownloadImage(img: GeneratedImageRecord) {
    const ext = img.mimeType.includes('jpeg') ? 'jpg' : 'png';
    const a = document.createElement('a');
    a.href = img.dataUrl;
    a.download = `${sanitizeFileName(img.prompt.slice(0, 42) || 'ai-image')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  const showStudyOnlyEmpty =
    activeTab !== 'pdfs' &&
    filteredEpisodes.length === 0 &&
    filteredArtifacts.length === 0 &&
    filteredImages.length === 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Library
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            All podcasts, animated videos, smart notes, mind maps, flashcards, quizzes, and PDFs stored persistently on your device.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Create New</span>
        </button>
      </div>

      {/* Category Tabs */}
      <div
        role="tablist"
        aria-label="Library sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {LIBRARY_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 text-white shadow-sm'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] text-slate-600 dark:text-slate-300 hover:border-indigo-400/50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-cyan-100' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Language & Sort Controls */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'pdfs'
                ? 'Search uploaded PDFs by filename or text...'
                : 'Search library by title, source, or topic...'
            }
            aria-label="Search saved library content"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
          />
        </div>

        {activeTab !== 'pdfs' && (
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter by language"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-[#0D1221] border border-slate-200 dark:border-slate-800 p-1"
            >
              {(['all', 'english', 'hindi', 'hinglish'] as const).map((lang) => {
                const active = languageFilter === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguageFilter(lang)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] px-2.5 py-1.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Sort library items"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as LibrarySort)}
                className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="recent">Recently Opened</option>
                <option value="title">Title (A–Z)</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* PDFs Tab Content */}
      {activeTab === 'pdfs' ? (
        filteredPdfs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-10 text-center space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-rose-500">
              <FileText className="h-6 w-6" />
            </span>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {uploadedPdfs.length === 0
                ? 'No uploaded PDFs saved yet'
                : 'No PDFs match your search'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Every PDF uploaded in the Create studio, Study Tools, or AI Tutor is archived here automatically for reuse.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              <span>Upload a PDF</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="library-pdfs-list">
            {filteredPdfs.map((pdf) => (
              <article
                key={pdf.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 space-y-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                      {pdf.fileName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {pdf.pageCount} {pdf.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                      {pdf.wordCount.toLocaleString()} words ·{' '}
                      {formatBytesCompact(pdf.sizeBytes || pdf.text.length)}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {pdf.text.slice(0, 220)}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onUsePdfInStudio(pdf)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Open in Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePdf(pdf.id)}
                    aria-label={`Delete PDF ${pdf.fileName}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500 hover:border-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : showStudyOnlyEmpty ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-10 text-center space-y-4">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-indigo-500 dark:text-cyan-300">
            <Library className="h-6 w-6" />
          </span>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {episodes.length === 0 && studyArtifacts.length === 0 && savedImages.length === 0
                ? 'Your library is empty'
                : `No items in ${LIBRARY_TABS.find((t) => t.id === activeTab)?.label || 'Library'}`}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {activeTab === 'downloads'
                ? 'Download any generated MP3 podcast or MP4 video lesson and it will appear right here.'
                : activeTab === 'favorites'
                  ? 'Tap the heart button on any episode, image, or study set to bookmark it under Favorites.'
                  : activeTab === 'images'
                    ? 'Generate visuals in the AI Image Generator inside Tools Hub and click Save to Library.'
                    : 'Create podcasts, animated videos, AI images, smart notes, mind maps, flashcards, or quizzes to build your learning vault.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Create Lesson</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Audio & Video Episodes */}
          {filteredEpisodes.length > 0 && (
            <div className="space-y-3">
              {filteredArtifacts.length > 0 && (
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Podcasts &amp; Animated Videos ({filteredEpisodes.length})
                </h2>
              )}
              <div
                className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] overflow-hidden"
                data-testid="library-episodes-list"
              >
                {filteredEpisodes.map((ep) => {
                  const isSelected = ep.id === currentEpisodeId;
                  const isVideo = ep.mediaType === 'video';
                  const savedPos = getPlaybackPosition(ep.id);
                  const isEditing = editingId === ep.id;
                  const inQueue = queueIds.includes(ep.id);
                  const dateStr = new Date(ep.createdAt).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  });

                  return (
                    <article
                      key={ep.id}
                      className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 sm:p-5 transition-colors ${
                        isSelected
                          ? 'bg-indigo-50/50 dark:bg-[#161F38]'
                          : 'hover:bg-slate-50 dark:hover:bg-[#131B31]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-cyan-300">
                            {isVideo ? (
                              <Film className="h-3.5 w-3.5" />
                            ) : (
                              <Mic2 className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {isVideo
                                ? `Animated Video (${ep.videoCustomization?.aspectRatio || '16:9'})`
                                : 'AI Podcast'}
                            </span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{ep.language}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{ep.style}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatTimecode(ep.actualDurationSec)}
                          </span>
                          {savedPos > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                                Resume {formatTimecode(savedPos)}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{dateStr}</span>
                        </div>

                        {isEditing ? (
                          <div className="flex items-center gap-2 max-w-lg">
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitEpisodeRename(ep.id);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              aria-label={`Rename ${ep.title}`}
                              className="flex-1 rounded-lg border border-cyan-500 bg-white dark:bg-[#090D1A] px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => commitEpisodeRename(ep.id)}
                              aria-label="Save new title"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel rename"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                            {ep.title}
                          </h2>
                        )}

                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-1">
                          {ep.summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onPlayEpisode(ep)}
                          aria-label={`Play ${ep.title}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>{savedPos > 1 ? 'Resume' : isVideo ? 'Watch' : 'Play'}</span>
                        </button>

                        {!isVideo && (
                          <button
                            type="button"
                            onClick={() => onAddToQueue(ep.id)}
                            aria-label={`Queue ${ep.title}`}
                            className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                              inQueue
                                ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <ListPlus className="h-3.5 w-3.5" />
                            <span>{inQueue ? 'Queued' : 'Queue'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onViewTranscript(ep)}
                          aria-label={`View transcript for ${ep.title}`}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors whitespace-nowrap"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Transcript</span>
                        </button>

                        {ep.videoBlob && (
                          <button
                            type="button"
                            onClick={() => handleDownload(ep, 'mp4')}
                            aria-label={`Download MP4 for ${ep.title}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-200 whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>MP4</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDownload(ep, 'mp3')}
                          disabled={!ep.audioBlob}
                          aria-label={`Download MP3 for ${ep.title}`}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>MP3</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleShareEpisode(ep)}
                          aria-label={`Share ${ep.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] text-slate-500 hover:text-cyan-500"
                        >
                          {sharedId === ep.id ? (
                            <Check className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Share2 className="h-4 w-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleFavorite(ep.id)}
                          aria-label={
                            ep.isFavorite
                              ? `Remove ${ep.title} from favorites`
                              : `Add ${ep.title} to favorites`
                          }
                          aria-pressed={Boolean(ep.isFavorite)}
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                            ep.isFavorite
                              ? 'border-rose-400/60 bg-rose-500/10 text-rose-500'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] text-slate-500 hover:text-rose-500'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${ep.isFavorite ? 'fill-current' : ''}`} />
                        </button>

                        <button
                          type="button"
                          onClick={() => startRename(ep.id, ep.title)}
                          aria-label={`Rename ${ep.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] text-slate-500 hover:text-indigo-500 transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteEpisode(ep.id)}
                          aria-label={`Delete ${ep.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] text-slate-500 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* Study Artifacts (Notes, Mind Maps, Flashcards, Quizzes, Revision, Exam Qs) */}
          {filteredArtifacts.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Study Material &amp; Interactive Sets ({filteredArtifacts.length})
              </h2>

              <div
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
                data-testid="library-study-list"
              >
                {filteredArtifacts.map((art) => {
                  const Icon = getStudyIcon(art.format);
                  const isEditing = editingId === art.id;
                  const dateStr = new Date(art.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });

                  return (
                    <article
                      key={art.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 flex flex-col justify-between gap-4 hover:border-cyan-400/50 transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-violet-600 dark:text-cyan-300 capitalize">
                            <Icon className="h-3.5 w-3.5" />
                            <span>{art.format.replace('-', ' ')}</span>
                            <span>·</span>
                            <span>{art.language}</span>
                          </span>
                          <span>{dateStr}</span>
                        </div>

                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitStudyRename(art);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              className="flex-1 rounded-lg border border-cyan-500 bg-white dark:bg-[#090D1A] px-2.5 py-1 text-sm font-semibold text-slate-900 dark:text-white"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => commitStudyRename(art)}
                              className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white line-clamp-1">
                            {art.title}
                          </h3>
                        )}

                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {art.sourceSnippet}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewArtifactId(art.id);
                              onUpdateStudyArtifact({
                                ...art,
                                lastOpenedAt: new Date().toISOString(),
                              });
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 text-xs font-semibold text-white hover:opacity-95"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>Open</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => exportStudyArtifactAsText(art)}
                            aria-label={`Export ${art.title}`}
                            className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Export</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleStudyFavorite(art.id)}
                            aria-label={`Favorite ${art.title}`}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${
                              art.isFavorite
                                ? 'border-rose-400/60 bg-rose-500/10 text-rose-500'
                                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500'
                            }`}
                          >
                            <Heart className={`h-4 w-4 ${art.isFavorite ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => startRename(art.id, art.title)}
                            aria-label={`Rename ${art.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-500"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteStudyArtifact(art.id)}
                            aria-label={`Delete ${art.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* Saved AI Images Gallery */}
          {filteredImages.length > 0 && (
            <div className="space-y-3" data-testid="library-images-section">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-fuchsia-500" />
                <span>Saved AI Images ({filteredImages.length})</span>
              </h2>
              <div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                data-testid="library-images-list"
              >
                {filteredImages.map((img) => {
                  const dateStr = new Date(img.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });
                  return (
                    <article
                      key={img.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] overflow-hidden flex flex-col justify-between"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewImageId(img.id)}
                        aria-label={`View image: ${img.prompt}`}
                        className="relative aspect-video w-full bg-slate-100 dark:bg-[#090D1A] overflow-hidden group"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.prompt}
                          className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform"
                        />
                        <span className="absolute bottom-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/60 text-white opacity-90">
                          <Maximize2 className="h-3.5 w-3.5" />
                        </span>
                      </button>

                      <div className="p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-fuchsia-600 dark:text-fuchsia-300">
                            {img.style} · {img.aspectRatio}
                          </span>
                          <span>{dateStr}</span>
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                          {img.prompt}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onReopenImageInGenerator(img)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
                            >
                              <Wand2 className="h-3.5 w-3.5" />
                              <span>Studio</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadImage(img)}
                              aria-label={`Download ${img.prompt}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>PNG</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onToggleImageFavorite(img.id)}
                              aria-label={`Favorite image ${img.prompt}`}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                                img.isFavorite
                                  ? 'border-rose-400/60 bg-rose-500/10 text-rose-500'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500'
                              }`}
                            >
                              <Heart className={`h-3.5 w-3.5 ${img.isFavorite ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteImage(img.id)}
                              aria-label={`Delete image ${img.prompt}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Image Preview Lightbox Modal */}
      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Preview generated image"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-3xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-fuchsia-600 dark:text-fuchsia-300">
                  {previewImage.style} · {previewImage.aspectRatio} · {previewImage.quality}
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewImage.prompt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewImageId(null)}
                aria-label="Close image preview"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center p-4 max-h-[68vh]">
              <img
                src={previewImage.dataUrl}
                alt={previewImage.prompt}
                className="max-h-[62vh] max-w-full object-contain rounded-xl"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadImage(previewImage)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReopenImageInGenerator(previewImage);
                    setPreviewImageId(null);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Reopen in Image Studio</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onToggleImageSaved(previewImage.id);
                  setPreviewImageId(null);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-300/60 dark:border-rose-900/60 px-3 text-xs font-semibold text-rose-600 dark:text-rose-300"
              >
                Remove from Library
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Study Artifact Viewer Modal */}
      {previewArtifact && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewArtifact.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6"
        >
          <div className="w-full max-w-4xl max-h-[88vh] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-cyan-300">
                  {previewArtifact.format.replace('-', ' ')} · {previewArtifact.language}
                </p>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
                  {previewArtifact.title}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => exportStudyArtifactAsText(previewArtifact)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewArtifactId(null);
                    onClearInitialArtifact?.();
                  }}
                  aria-label="Close study viewer"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-5">
              <StudyArtifactViewer
                artifact={previewArtifact}
                onUpdateArtifact={onUpdateStudyArtifact}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
