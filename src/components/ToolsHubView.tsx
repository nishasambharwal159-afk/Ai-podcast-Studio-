import { useMemo, useState } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  Atom,
  AudioLines,
  BadgeCheck,
  BookMarked,
  BookOpen,
  Bot,
  Camera,
  Captions,
  CheckSquare,
  Clapperboard,
  ClipboardList,
  Clock,
  Cpu,
  FileAudio,
  FileQuestion,
  FileSearch,
  FileText,
  Film,
  Filter,
  Globe2,
  GraduationCap,
  HelpCircle,
  History,
  Image as ImageIcon,
  Landmark,
  Languages,
  Layers,
  ListChecks,
  ListOrdered,
  MessagesSquare,
  Mic2,
  Network,
  Notebook,
  NotebookPen,
  Palette,
  PenTool,
  Presentation,
  Radio,
  RefreshCw,
  Route,
  ScanText,
  ScrollText,
  Search,
  Sigma,
  Smile,
  Sparkles,
  SpellCheck,
  Star,
  Tv,
  Users,
  Video,
  Volume2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type {
  CreateWorkflowId,
  ExtractedDocument,
  GeneratedImageRecord,
  GenerationProgress,
  InputMode,
  LearningPathRecord,
  MainSection,
  PodcastCustomization,
  PodcastEpisode,
  PodcastLanguage,
  ProductionMode,
  StudyArtifact,
  StudyFormat,
  ToolCategoryId,
  ToolDefinition,
  ToolPreferences,
  TutorMode,
  TutorSession,
  UploadedPdfRecord,
  VideoCustomization,
} from '../types/podcast.ts';
import {
  AI_TOOLS_CATALOG,
  TOOL_CATEGORIES,
  getToolById,
  searchToolsCatalog,
} from '../utils/toolsRegistry.ts';
import { ImageGeneratorView, type ImageStudioDraft } from './ImageGeneratorView.tsx';
import {
  PodcastToVideoToolWorkspace,
  ProductivityToolWorkspace,
  ScriptGeneratorToolWorkspace,
  SubtitleGeneratorToolWorkspace,
  TtsVoiceToolWorkspace,
} from './DedicatedToolWorkspaces.tsx';
import { StudyToolsView } from './StudyToolsView.tsx';
import { AiTutorView } from './AiTutorView.tsx';
import { LearningPathView } from './LearningPathView.tsx';
import { CreateView } from './CreateView.tsx';

const ICON_MAP: Record<string, typeof Sparkles> = {
  FileAudio,
  Mic2,
  HelpCircle,
  Volume2,
  AudioLines,
  Radio,
  ListChecks,
  ScrollText,
  MessagesSquare,
  Film,
  Clapperboard,
  Presentation,
  Tv,
  PenTool,
  Smile,
  Users,
  Sparkles,
  Video,
  Captions,
  Image: ImageIcon,
  Palette,
  Wand2,
  FileText,
  ClipboardList,
  NotebookPen,
  ListOrdered,
  CheckSquare,
  Layers,
  Network,
  BadgeCheck,
  Zap,
  BookOpen,
  BookMarked,
  FileQuestion,
  Bot,
  Camera,
  FileSearch,
  Sigma,
  Atom,
  Landmark,
  Globe2,
  Cpu,
  GraduationCap,
  Notebook,
  Filter,
  Languages,
  SpellCheck,
  RefreshCw,
  AlignLeft,
  ScanText,
  Search,
  Route,
};

interface ToolsHubViewProps {
  activeToolId: string | null;
  onSelectTool: (toolId: string | null) => void;
  toolPreferences: ToolPreferences;
  onToggleFavoriteTool: (toolId: string) => void;
  onRecordToolUsage: (tool: ToolDefinition, detail?: string) => void;
  // Shared Draft & Workspace State (Preserved across Back navigation)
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
  defaultLanguage: PodcastLanguage;
  uploadedPdfs: UploadedPdfRecord[];
  episodes: PodcastEpisode[];
  generatedImages: GeneratedImageRecord[];
  studyArtifacts: StudyArtifact[];
  learningPaths: LearningPathRecord[];
  tutorSessions: TutorSession[];
  activeTutorSessionId: string | null;
  onSelectTutorSession: (id: string | null) => void;
  onSaveTutorSession: (session: TutorSession) => void;
  onDeleteTutorSession: (id: string) => void;
  onSaveStudyArtifact: (artifact: StudyArtifact) => void;
  activeLearningPathId: string | null;
  onSelectLearningPath: (id: string | null) => void;
  onSaveLearningPath: (lp: LearningPathRecord) => void;
  onDeleteLearningPath: (id: string) => void;
  // Image Generator handlers & draft
  imageDraft: ImageStudioDraft;
  onImageDraftChange: (next: ImageStudioDraft) => void;
  onSaveGeneratedImages: (records: GeneratedImageRecord[]) => void;
  onToggleImageSavedToLibrary: (imageId: string) => void;
  onDeleteGeneratedImage: (imageId: string) => void;
  // Podcast / Video Studio props
  activeWorkflow: CreateWorkflowId;
  onSelectWorkflow: (wf: CreateWorkflowId) => void;
  customization: PodcastCustomization;
  onCustomizationChange: (next: PodcastCustomization) => void;
  videoCustomization: VideoCustomization;
  onVideoCustomizationChange: (next: VideoCustomization) => void;
  onGenerateMedia: () => void;
  onRetryFailedStage: () => void;
  canRetryFailedStage: boolean;
  onCancelGeneration: () => void;
  isGenerating: boolean;
  progress: GenerationProgress | null;
  errorMessage: string | null;
  onDismissError: () => void;
  currentEpisode: PodcastEpisode | null;
  seekRequestSec: number | null;
  onSeekHandled: () => void;
  onUpgradeEpisodeToVideo: (ep: PodcastEpisode) => void;
  defaultPlaybackRate: number;
  onListeningProgress: (deltaSec: number, mode: ProductionMode) => void;
  onDownloadRecorded: (epId: string) => void;
  textFocusSignal: number;
  pdfHighlightSignal: number;
  isAudioPlaying: boolean;
  audioCurrentTime: number;
  audioDuration: number;
  audioPlaybackRate: number;
  audioVolume: number;
  audioIsMuted: boolean;
  onToggleAudioPlayPause: () => void;
  onAudioSeek: (sec: number) => void;
  onAudioSkip: (deltaSec: number) => void;
  onAudioRateChange: (rate: number) => void;
  onAudioVolumeChange: (vol: number) => void;
  onAudioToggleMute: () => void;
  onAddBookmark: (timeSec: number, label: string) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onAddToQueue: (episodeId: string) => void;
  isCurrentInQueue: boolean;
  onOpenFullScreenPlayer: () => void;
  // Cross navigation callbacks
  onOpenSearch: () => void;
  onOpenLibraryTab: (tab: 'images' | 'videos' | 'podcasts') => void;
  onPlayEpisode: (ep: PodcastEpisode) => void;
  onNavigate: (sec: MainSection) => void;
  onConvertTextToPodcast: (text: string, title: string) => void;
  onConvertTextToFlashcards: (text: string, title: string) => void;
  onApplyToolPresets: (tool: ToolDefinition) => void;
}

export function ToolsHubView(props: ToolsHubViewProps) {
  const {
    activeToolId,
    onSelectTool,
    toolPreferences,
    onToggleFavoriteTool,
    onRecordToolUsage,
    generatedImages,
    episodes,
  } = props;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategoryId | 'all'>('all');
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const activeTool = activeToolId ? getToolById(activeToolId) || null : null;

  const filteredTools = useMemo(
    () => searchToolsCatalog(AI_TOOLS_CATALOG, searchQuery, selectedCategory),
    [searchQuery, selectedCategory]
  );

  const favoriteTools = useMemo(
    () =>
      toolPreferences.favoriteToolIds
        .map((id) => getToolById(id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [toolPreferences.favoriteToolIds]
  );

  const recentTools = useMemo(
    () =>
      toolPreferences.recentToolIds
        .map((id) => getToolById(id))
        .filter((t): t is ToolDefinition => Boolean(t))
        .slice(0, 6),
    [toolPreferences.recentToolIds]
  );

  function handleOpenTool(tool: ToolDefinition) {
    if (tool.workspaceKind === 'smart-search') {
      onRecordToolUsage(tool, 'Opened Global Search');
      props.onOpenSearch();
      return;
    }
    props.onApplyToolPresets(tool);
    onRecordToolUsage(tool);
    onSelectTool(tool.id);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function renderToolCard(tool: ToolDefinition) {
    const Icon = ICON_MAP[tool.iconKey] || Sparkles;
    const isFav = toolPreferences.favoriteToolIds.includes(tool.id);
    const catMeta = TOOL_CATEGORIES.find((c) => c.id === tool.category);

    return (
      <div
        key={tool.id}
        data-testid={`tool-card-${tool.id}`}
        className="group relative rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 flex flex-col justify-between gap-3 hover:border-indigo-400/60 dark:hover:border-cyan-400/50 hover:-translate-y-0.5 transition-all duration-150"
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => handleOpenTool(tool)}
            className="flex-1 text-left space-y-2.5 focus-visible:outline-none"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#151D35] border border-slate-200/80 dark:border-slate-700/60">
                <Icon className={`h-5 w-5 ${catMeta?.accentColor || 'text-indigo-500'}`} />
              </span>
              {tool.badgeLabel && (
                <span className="text-[11px] font-semibold text-fuchsia-600 dark:text-fuchsia-300">
                  {tool.badgeLabel}
                </span>
              )}
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-cyan-300 transition-colors">
                {tool.name}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {tool.shortDescription}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavoriteTool(tool.id);
            }}
            aria-label={isFav ? `Unfavorite ${tool.name}` : `Favorite ${tool.name}`}
            aria-pressed={isFav}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isFav
                ? 'border-amber-400/60 bg-amber-500/10 text-amber-500'
                : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:text-amber-500'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleOpenTool(tool)}
          className="w-full min-h-[36px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600 transition-colors"
        >
          Open Tool
        </button>
      </div>
    );
  }

  // Dedicated Active Tool Workspace View
  if (activeTool) {
    const isFav = toolPreferences.favoriteToolIds.includes(activeTool.id);
    const catMeta = TOOL_CATEGORIES.find((c) => c.id === activeTool.category);

    return (
      <div className="space-y-5" data-testid="active-tool-workspace">
        {/* Back Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSelectTool(null)}
              data-testid="back-to-tools-btn"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-cyan-400 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Tools Hub</span>
            </button>
            <div className="min-w-0">
              <p className={`text-[11px] font-semibold ${catMeta?.accentColor || 'text-cyan-400'}`}>
                {catMeta?.title}
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {activeTool.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleFavoriteTool(activeTool.id)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              isFav
                ? 'border-amber-400/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
            <span>{isFav ? 'Favorited' : 'Save Favorite'}</span>
          </button>
        </div>

        {/* Dedicated Tool Content */}
        {activeTool.workspaceKind === 'image-generator' && (
          <ImageGeneratorView
            toolTitle={activeTool.name}
            draft={props.imageDraft}
            onDraftChange={props.onImageDraftChange}
            images={generatedImages}
            onSaveImages={props.onSaveGeneratedImages}
            onToggleSaveToLibrary={props.onToggleImageSavedToLibrary}
            onDeleteImage={props.onDeleteGeneratedImage}
            onRecordUsage={(detail) => onRecordToolUsage(activeTool, detail)}
          />
        )}

        {activeTool.workspaceKind === 'tts-studio' && (
          <TtsVoiceToolWorkspace
            toolTitle={activeTool.name}
            sourceText={props.sourceText}
            sourceName={props.sourceName}
            defaultLanguage={props.defaultLanguage}
            uploadedPdfs={props.uploadedPdfs}
            onSourceTextChange={props.onSourceTextChange}
            onPdfExtracted={props.onPdfExtracted}
            onConvertTextToPodcast={props.onConvertTextToPodcast}
            onRecordUsage={(detail) => onRecordToolUsage(activeTool, detail)}
          />
        )}

        {activeTool.workspaceKind === 'script-generator' && (
          <ScriptGeneratorToolWorkspace
            toolTitle={activeTool.name}
            sourceText={props.sourceText}
            sourceName={props.sourceName}
            defaultLanguage={props.defaultLanguage}
            uploadedPdfs={props.uploadedPdfs}
            onSourceTextChange={props.onSourceTextChange}
            onPdfExtracted={props.onPdfExtracted}
            onRecordUsage={(detail) => onRecordToolUsage(activeTool, detail)}
          />
        )}

        {activeTool.workspaceKind === 'subtitle-generator' && (
          <SubtitleGeneratorToolWorkspace
            toolTitle={activeTool.name}
            episodes={episodes}
            sourceText={props.sourceText}
            onSourceTextChange={props.onSourceTextChange}
            onRecordUsage={(detail) => onRecordToolUsage(activeTool, detail)}
          />
        )}

        {activeTool.workspaceKind === 'podcast-to-video' && (
          <PodcastToVideoToolWorkspace
            episodes={episodes}
            videoCustomization={props.videoCustomization}
            onVideoCustomizationChange={props.onVideoCustomizationChange}
            onUpgradeEpisodeToVideo={props.onUpgradeEpisodeToVideo}
            onCreateNewPodcast={() => {
              const podTool = getToolById('pdf-to-podcast');
              if (podTool) handleOpenTool(podTool);
            }}
          />
        )}

        {(activeTool.workspaceKind === 'productivity-tool' ||
          activeTool.workspaceKind === 'audio-summarizer') &&
          activeTool.presetTransformKind && (
            <ProductivityToolWorkspace
              key={activeTool.id}
              toolTitle={activeTool.name}
              kind={activeTool.presetTransformKind}
              sourceText={props.sourceText}
              sourceName={props.sourceName}
              defaultLanguage={props.defaultLanguage}
              uploadedPdfs={props.uploadedPdfs}
              episodes={episodes}
              onSourceTextChange={props.onSourceTextChange}
              onPdfExtracted={props.onPdfExtracted}
              onRecordUsage={(detail) => onRecordToolUsage(activeTool, detail)}
            />
          )}

        {activeTool.workspaceKind === 'study-tool' && (
          <StudyToolsView
            key={activeTool.id}
            initialFormat={activeTool.presetStudyFormat || 'notes'}
            sourceText={props.sourceText}
            sourceName={props.sourceName}
            uploadedPdfs={props.uploadedPdfs}
            defaultLanguage={props.defaultLanguage}
            artifacts={props.studyArtifacts}
            onSourceTextChange={props.onSourceTextChange}
            onPdfExtracted={props.onPdfExtracted}
            onSaveArtifact={props.onSaveStudyArtifact}
            onOpenTutorWithText={(text, title) => {
              props.onSourceTextChange(text, title);
              const askTool = getToolById('ask-ai');
              if (askTool) handleOpenTool(askTool);
            }}
          />
        )}

        {activeTool.workspaceKind === 'tutor-solver' && (
          <AiTutorView
            key={activeTool.id}
            sessions={props.tutorSessions}
            activeSessionId={props.activeTutorSessionId}
            initialMode={activeTool.presetTutorMode || 'ask-anything'}
            workspaceTitle={activeTool.presetTutorTitle || activeTool.name}
            initialPrompt={activeTool.presetTutorPrompt || ''}
            defaultLanguage={props.defaultLanguage}
            uploadedPdfs={props.uploadedPdfs}
            activeSourceText={props.sourceText}
            activeSourceName={props.sourceName}
            onSelectSession={props.onSelectTutorSession}
            onSaveSession={props.onSaveTutorSession}
            onDeleteSession={props.onDeleteTutorSession}
            onConvertTextToPodcast={props.onConvertTextToPodcast}
            onConvertTextToFlashcards={props.onConvertTextToFlashcards}
          />
        )}

        {activeTool.workspaceKind === 'learning-path' && (
          <LearningPathView
            paths={props.learningPaths}
            activePathId={props.activeLearningPathId}
            defaultLanguage={props.defaultLanguage}
            activeSourceText={props.sourceText}
            onSelectPath={props.onSelectLearningPath}
            onSavePath={props.onSaveLearningPath}
            onDeletePath={props.onDeleteLearningPath}
            onGeneratePodcastForStage={(text, title) => {
              props.onSourceTextChange(text, title);
              const podTool = getToolById('text-to-podcast');
              if (podTool) handleOpenTool(podTool);
            }}
            onAskTutorForStage={(text, title) => {
              props.onSourceTextChange(text, title);
              const askTool = getToolById('ask-ai');
              if (askTool) handleOpenTool(askTool);
            }}
          />
        )}

        {(activeTool.workspaceKind === 'podcast-studio' ||
          activeTool.workspaceKind === 'video-studio') && (
          <CreateView
            activeWorkflow={props.activeWorkflow}
            onSelectWorkflow={props.onSelectWorkflow}
            onLaunchStudyFormat={(fmt: StudyFormat) => {
              const match = AI_TOOLS_CATALOG.find(
                (t) => t.workspaceKind === 'study-tool' && t.presetStudyFormat === fmt
              );
              if (match) handleOpenTool(match);
            }}
            onLaunchContentStudio={() => props.onNavigate('content-studio')}
            onLaunchTutorMode={(mode: TutorMode) => {
              const match = AI_TOOLS_CATALOG.find(
                (t) => t.workspaceKind === 'tutor-solver' && t.presetTutorMode === mode
              );
              if (match) handleOpenTool(match);
            }}
            onNavigate={props.onNavigate}
            sourceText={props.sourceText}
            sourceName={props.sourceName}
            extractedDoc={props.extractedDoc}
            inputMode={props.inputMode}
            onInputModeChange={props.onInputModeChange}
            productionMode={props.productionMode}
            onProductionModeChange={props.onProductionModeChange}
            onSourceTextChange={props.onSourceTextChange}
            onPdfExtracted={props.onPdfExtracted}
            onClearSource={props.onClearSource}
            customization={props.customization}
            onCustomizationChange={props.onCustomizationChange}
            videoCustomization={props.videoCustomization}
            onVideoCustomizationChange={props.onVideoCustomizationChange}
            onGenerate={props.onGenerateMedia}
            onRetryFailedStage={props.onRetryFailedStage}
            canRetryFailedStage={props.canRetryFailedStage}
            onCancelGeneration={props.onCancelGeneration}
            isGenerating={props.isGenerating}
            progress={props.progress}
            errorMessage={props.errorMessage}
            onDismissError={props.onDismissError}
            currentEpisode={props.currentEpisode}
            seekRequestSec={props.seekRequestSec}
            onSeekHandled={props.onSeekHandled}
            onUpgradeToVideo={props.onUpgradeEpisodeToVideo}
            defaultPlaybackRate={props.defaultPlaybackRate}
            onListeningProgress={props.onListeningProgress}
            onDownloadRecorded={props.onDownloadRecorded}
            textFocusSignal={props.textFocusSignal}
            pdfHighlightSignal={props.pdfHighlightSignal}
            isAudioPlaying={props.isAudioPlaying}
            audioCurrentTime={props.audioCurrentTime}
            audioDuration={props.audioDuration}
            audioPlaybackRate={props.audioPlaybackRate}
            audioVolume={props.audioVolume}
            audioIsMuted={props.audioIsMuted}
            onToggleAudioPlayPause={props.onToggleAudioPlayPause}
            onAudioSeek={props.onAudioSeek}
            onAudioSkip={props.onAudioSkip}
            onAudioRateChange={props.onAudioRateChange}
            onAudioVolumeChange={props.onAudioVolumeChange}
            onAudioToggleMute={props.onAudioToggleMute}
            onAddBookmark={props.onAddBookmark}
            onDeleteBookmark={props.onDeleteBookmark}
            onAddToQueue={props.onAddToQueue}
            isCurrentInQueue={props.isCurrentInQueue}
            onOpenFullScreenPlayer={props.onOpenFullScreenPlayer}
          />
        )}
      </div>
    );
  }

  const recentVideos = episodes.filter((e) => e.mediaType === 'video').slice(0, 3);
  const recentPodcasts = episodes.filter((e) => e.mediaType !== 'video').slice(0, 3);
  const recentImages = generatedImages.slice(0, 4);

  return (
    <div className="space-y-8" data-testid="tools-hub-directory">
      {/* Header & Top Search */}
      <section className="rounded-3xl border border-indigo-200/70 dark:border-indigo-500/25 bg-gradient-to-br from-[#EEF2FF] via-white to-[#ECFEFF] dark:from-[#121933] dark:via-[#0D1221] dark:to-[#0A1E33] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-cyan-300">
              Centralized AI Studio
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              AI Tools Hub
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Explore {AI_TOOLS_CATALOG.length} dedicated AI audio, video, image, study, question solver, and productivity tools—each opens in its own focused workspace.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-[#11172A] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-cyan-400"
          >
            <History className="h-4 w-4 text-cyan-500" />
            <span>Usage History ({toolPreferences.history.length})</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative max-w-2xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder='Search tools by name or function (e.g. "image", "MCQ", "PDF", "podcast", "subtitle")...'
            aria-label="Search AI tools"
            data-testid="tools-hub-search"
            className="w-full rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#090D1A] pl-11 pr-10 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear tool search"
              className="absolute right-3 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCategory === 'all'
                ? 'bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 text-white'
                : 'border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
            }`}
          >
            <span>All Categories</span>
            <span className="font-mono text-[11px] opacity-80">{AI_TOOLS_CATALOG.length}</span>
          </button>

          {TOOL_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const count = AI_TOOLS_CATALOG.filter((t) => t.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 text-white'
                    : 'border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>{cat.title}</span>
                <span className="font-mono text-[11px] opacity-80">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recently Used + Favorites + Recent Creations Strip (Shown when browsing All without active search) */}
      {!searchQuery.trim() && selectedCategory === 'all' && (
        <div className="space-y-6">
          {recentTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-cyan-500" />
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Recently Used Tools
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentTools.map((tool) => {
                  const Icon = ICON_MAP[tool.iconKey] || Sparkles;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleOpenTool(tool)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-cyan-400 transition-colors"
                    >
                      <Icon className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-300" />
                      <span>{tool.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {favoriteTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Favorite Tools ({favoriteTools.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {favoriteTools.map((tool) => renderToolCard(tool))}
              </div>
            </section>
          )}

          {(recentImages.length > 0 || recentVideos.length > 0 || recentPodcasts.length > 0) && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Recently Generated Creations
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-fuchsia-600 dark:text-fuchsia-300">
                      Recent Images ({generatedImages.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => props.onOpenLibraryTab('images')}
                      className="text-indigo-600 dark:text-cyan-300 hover:underline"
                    >
                      Library
                    </button>
                  </div>
                  {recentImages.length === 0 ? (
                    <p className="text-xs text-slate-500">No generated images yet.</p>
                  ) : (
                    <div className="grid grid-cols-4 gap-1.5">
                      {recentImages.map((img) => (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => {
                            const imgTool = getToolById('ai-image-generator');
                            if (imgTool) handleOpenTool(imgTool);
                          }}
                          className="aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700"
                        >
                          <img src={img.dataUrl} alt={img.prompt} className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-cyan-600 dark:text-cyan-300">
                      Recent Videos ({episodes.filter((e) => e.mediaType === 'video').length})
                    </span>
                    <button
                      type="button"
                      onClick={() => props.onOpenLibraryTab('videos')}
                      className="text-indigo-600 dark:text-cyan-300 hover:underline"
                    >
                      Library
                    </button>
                  </div>
                  {recentVideos.length === 0 ? (
                    <p className="text-xs text-slate-500">No animated videos yet.</p>
                  ) : (
                    <div className="space-y-1">
                      {recentVideos.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => props.onPlayEpisode(v)}
                          className="block w-full text-left text-xs font-medium text-slate-700 dark:text-slate-200 truncate hover:text-cyan-400"
                        >
                          {v.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-violet-600 dark:text-violet-300">
                      Recent Podcasts ({episodes.filter((e) => e.mediaType !== 'video').length})
                    </span>
                    <button
                      type="button"
                      onClick={() => props.onOpenLibraryTab('podcasts')}
                      className="text-indigo-600 dark:text-cyan-300 hover:underline"
                    >
                      Library
                    </button>
                  </div>
                  {recentPodcasts.length === 0 ? (
                    <p className="text-xs text-slate-500">No podcasts generated yet.</p>
                  ) : (
                    <div className="space-y-1">
                      {recentPodcasts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => props.onPlayEpisode(p)}
                          className="block w-full text-left text-xs font-medium text-slate-700 dark:text-slate-200 truncate hover:text-indigo-400"
                        >
                          {p.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Categorized Tools Sections */}
      {filteredTools.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-10 text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No matching tools found
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Try searching for "podcast", "video", "image", "MCQ", "PDF", "translate", or "math".
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {TOOL_CATEGORIES.filter(
            (cat) => selectedCategory === 'all' || selectedCategory === cat.id
          ).map((cat) => {
            const catTools = filteredTools.filter((t) => t.category === cat.id);
            if (catTools.length === 0) return null;
            return (
              <section
                key={cat.id}
                aria-label={cat.title}
                data-testid={`tool-category-${cat.id}`}
                className="space-y-3.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                      {cat.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {cat.subtitle}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {catTools.length} tools
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {catTools.map((tool) => renderToolCard(tool))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Tool Usage History Modal */}
      {showHistoryModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tool Usage History"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Tool Usage History
              </h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                aria-label="Close history"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {toolPreferences.history.length === 0 ? (
                <p className="p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Your recent tool launches and generations will appear here.
                </p>
              ) : (
                toolPreferences.history.map((item, idx) => {
                  const tool = getToolById(item.toolId);
                  return (
                    <button
                      key={`${item.toolId}-${idx}`}
                      type="button"
                      onClick={() => {
                        setShowHistoryModal(false);
                        if (tool) handleOpenTool(tool);
                      }}
                      className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-[#131B31]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.toolName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.detail || item.category}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        {new Date(item.usedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
