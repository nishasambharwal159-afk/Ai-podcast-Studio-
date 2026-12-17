import { useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  ClipboardList,
  FileAudio,
  FileText,
  Film,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Mic2,
  Network,
  Sparkles,
  Type,
  Users,
  Wand2,
} from 'lucide-react';
import type {
  CreateWorkflowId,
  ExtractedDocument,
  GenerationProgress,
  InputMode,
  MainSection,
  PodcastCustomization,
  PodcastEpisode,
  ProductionMode,
  StudyFormat,
  TutorMode,
  VideoCustomization,
} from '../types/podcast.ts';
import { InputWorkspace } from './InputWorkspace.tsx';
import { AudioPlayer } from './AudioPlayer.tsx';
import { VideoPlayerStage } from './VideoPlayerStage.tsx';

interface CreateViewProps {
  activeWorkflow: CreateWorkflowId;
  onSelectWorkflow: (workflow: CreateWorkflowId) => void;
  onLaunchStudyFormat: (format: StudyFormat) => void;
  onLaunchContentStudio: () => void;
  onLaunchTutorMode: (mode: TutorMode) => void;
  onNavigate: (section: MainSection) => void;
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
  currentEpisode: PodcastEpisode | null;
  seekRequestSec: number | null;
  onSeekHandled: () => void;
  onUpgradeToVideo: (ep: PodcastEpisode) => void;
  defaultPlaybackRate: number;
  onListeningProgress: (deltaSec: number, mode: ProductionMode) => void;
  onDownloadRecorded: (epId: string) => void;
  textFocusSignal: number;
  pdfHighlightSignal: number;
  // Shared global audio player props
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
}

type WorkflowCategoryId = 'audio' | 'video' | 'study' | 'solver';

interface WorkflowDef {
  id: CreateWorkflowId;
  category: WorkflowCategoryId;
  title: string;
  subtitle: string;
  icon: typeof Mic2;
}

const WORKFLOW_CATEGORIES: { id: WorkflowCategoryId; label: string }[] = [
  { id: 'audio', label: 'Audio Creation' },
  { id: 'video', label: 'Video Creation' },
  { id: 'study', label: 'Study Material' },
  { id: 'solver', label: 'Question Solver' },
];

const ALL_WORKFLOWS: WorkflowDef[] = [
  // Audio Creation
  { id: 'podcast', category: 'audio', title: 'Generate Podcast', subtitle: '2-host natural audio', icon: Mic2 },
  { id: 'pdf-audio', category: 'audio', title: 'PDF to Audio', subtitle: 'Extract PDF & narrate', icon: FileAudio },
  { id: 'text-audio', category: 'audio', title: 'Text to Audio', subtitle: 'Paste notes & listen', icon: Type },
  { id: 'question-podcast', category: 'audio', title: 'Question to Podcast', subtitle: 'Q&A spoken breakdown', icon: HelpCircle },
  { id: 'conversation', category: 'audio', title: 'AI Conversation', subtitle: 'Deep host discussion', icon: Users },

  // Video Creation
  { id: 'video', category: 'video', title: 'Animated Video', subtitle: 'Synced visual scenes', icon: Film },
  { id: 'presenter-video', category: 'video', title: 'Presenter Video', subtitle: 'AI hosts on stage', icon: Sparkles },
  { id: 'whiteboard-video', category: 'video', title: 'Whiteboard Lesson', subtitle: 'Sketch-style diagrams', icon: BookOpen },
  { id: 'motion-video', category: 'video', title: 'Motion Graphics', subtitle: 'Dynamic flowcharts', icon: Wand2 },
  { id: 'podcast-video', category: 'video', title: 'Podcast + Video', subtitle: 'MP3 + Full MP4 export', icon: Layers },

  // Study Material
  { id: 'pdf-notes', category: 'study', title: 'Smart Notes', subtitle: 'Organized study sheets', icon: FileText },
  { id: 'smart-summary', category: 'study', title: 'AI Summary', subtitle: 'Short to detailed tiers', icon: ClipboardList },
  { id: 'mind-map', category: 'study', title: 'AI Mind Map', subtitle: 'Visual concept graph', icon: Network },
  { id: 'flashcards', category: 'study', title: 'Flashcards', subtitle: 'Active recall cards', icon: Brain },
  { id: 'quiz', category: 'study', title: 'AI Quiz', subtitle: 'MCQs & explanations', icon: CheckCircle2 },
  { id: 'important-questions', category: 'study', title: 'Exam Questions', subtitle: '2 / 5 / 10 mark Q&A', icon: HelpCircle },
  { id: 'content-studio', category: 'study', title: 'Content Studio', subtitle: 'All outputs at once', icon: Layers },

  // Question Solver
  { id: 'explain-question', category: 'solver', title: 'Explain Question', subtitle: 'Guided animated walkthrough', icon: HelpCircle },
  { id: 'step-by-step', category: 'solver', title: 'Step-by-Step Tutor', subtitle: 'Formula & proof steps', icon: Bot },
  { id: 'image-solver', category: 'solver', title: 'Image Solver', subtitle: 'Upload photo of question', icon: ImageIcon },
  { id: 'pdf-question-analysis', category: 'solver', title: 'PDF Q&A Analysis', subtitle: 'Ask questions on PDF', icon: FileText },
];

export function CreateView({
  activeWorkflow,
  onSelectWorkflow,
  onLaunchStudyFormat,
  onLaunchContentStudio,
  onLaunchTutorMode,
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
  currentEpisode,
  seekRequestSec,
  onSeekHandled,
  onUpgradeToVideo,
  defaultPlaybackRate,
  onListeningProgress,
  onDownloadRecorded,
  textFocusSignal,
  pdfHighlightSignal,
  isAudioPlaying,
  audioCurrentTime,
  audioDuration,
  audioPlaybackRate,
  audioVolume,
  audioIsMuted,
  onToggleAudioPlayPause,
  onAudioSeek,
  onAudioSkip,
  onAudioRateChange,
  onAudioVolumeChange,
  onAudioToggleMute,
  onAddBookmark,
  onDeleteBookmark,
  onAddToQueue,
  isCurrentInQueue,
  onOpenFullScreenPlayer,
}: CreateViewProps) {
  const studioGridRef = useRef<HTMLDivElement>(null);
  const initialCat = ALL_WORKFLOWS.find((w) => w.id === activeWorkflow)?.category || 'audio';
  const [selectedCat, setSelectedCat] = useState<WorkflowCategoryId>(initialCat);

  const visibleWorkflows = ALL_WORKFLOWS.filter((w) => w.category === selectedCat);

  function handlePickWorkflow(wf: WorkflowDef) {
    if (wf.id === 'pdf-notes') {
      onLaunchStudyFormat('notes');
      return;
    }
    if (wf.id === 'smart-summary') {
      onLaunchStudyFormat('summary');
      return;
    }
    if (wf.id === 'mind-map') {
      onLaunchStudyFormat('mindmap');
      return;
    }
    if (wf.id === 'flashcards') {
      onLaunchStudyFormat('flashcards');
      return;
    }
    if (wf.id === 'quiz') {
      onLaunchStudyFormat('quiz');
      return;
    }
    if (wf.id === 'important-questions') {
      onLaunchStudyFormat('important-questions');
      return;
    }
    if (wf.id === 'content-studio') {
      onLaunchContentStudio();
      return;
    }
    if (wf.id === 'step-by-step') {
      onLaunchTutorMode('step-by-step');
      return;
    }
    if (wf.id === 'image-solver') {
      onLaunchTutorMode('image-solver');
      return;
    }
    if (wf.id === 'pdf-question-analysis') {
      onLaunchTutorMode('pdf-qa');
      return;
    }

    onSelectWorkflow(wf.id);
    studioGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="space-y-6">
      {/* Categorized Workflow Launcher */}
      <section aria-label="Creation workflows" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Create Studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Pick a creation category below to configure podcasts, animated videos, study materials, or step-by-step problem solving.
            </p>
          </div>
          {sourceName && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-cyan-300">
              <FileText className="h-3.5 w-3.5" />
              <span className="truncate max-w-[260px]">Source: {sourceName}</span>
            </span>
          )}
        </div>

        {/* 4 Clean Category Tabs */}
        <div
          role="tablist"
          aria-label="Create workflow categories"
          className="flex flex-wrap gap-2"
        >
          {WORKFLOW_CATEGORIES.map((cat) => {
            const active = selectedCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCat(cat.id)}
                className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all min-h-[40px] ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 text-white shadow-sm'
                    : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] text-slate-600 dark:text-slate-300 hover:border-indigo-400/50'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {visibleWorkflows.map((wf) => {
            const Icon = wf.icon;
            const active = activeWorkflow === wf.id;
            return (
              <button
                key={wf.id}
                type="button"
                onClick={() => handlePickWorkflow(wf)}
                className={`rounded-2xl border p-3.5 text-left transition-all min-h-[90px] flex flex-col justify-between ${
                  active
                    ? 'border-indigo-500 dark:border-cyan-400 bg-gradient-to-br from-violet-500/15 via-blue-500/10 to-cyan-500/15 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] hover:border-indigo-400/50 dark:hover:border-cyan-400/40'
                }`}
              >
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${
                    active
                      ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                      : 'bg-slate-100 dark:bg-[#151D35] text-indigo-600 dark:text-cyan-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="pt-2 space-y-0.5">
                  <span className="block text-xs font-bold text-slate-900 dark:text-white leading-tight">
                    {wf.title}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    {wf.subtitle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Preserved 2-Column Audio & Animated Video Workspace */}
      <div
        ref={studioGridRef}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        <div className="lg:col-span-5">
          <InputWorkspace
            sourceText={sourceText}
            sourceName={sourceName}
            extractedDoc={extractedDoc}
            inputMode={inputMode}
            onInputModeChange={onInputModeChange}
            productionMode={productionMode}
            onProductionModeChange={onProductionModeChange}
            onSourceTextChange={onSourceTextChange}
            onPdfExtracted={onPdfExtracted}
            onClearSource={onClearSource}
            customization={customization}
            onCustomizationChange={onCustomizationChange}
            videoCustomization={videoCustomization}
            onVideoCustomizationChange={onVideoCustomizationChange}
            onGenerate={onGenerate}
            onRetryFailedStage={onRetryFailedStage}
            canRetryFailedStage={canRetryFailedStage}
            onCancelGeneration={onCancelGeneration}
            isGenerating={isGenerating}
            progress={progress}
            errorMessage={errorMessage}
            onDismissError={onDismissError}
            textFocusSignal={textFocusSignal}
            pdfHighlightSignal={pdfHighlightSignal}
          />
        </div>

        <div className="lg:col-span-7 lg:sticky lg:top-20">
          {currentEpisode?.mediaType === 'video' &&
          currentEpisode.scenes &&
          currentEpisode.scenes.length > 0 ? (
            <VideoPlayerStage
              episode={currentEpisode}
              seekRequestSec={seekRequestSec}
              onSeekHandled={onSeekHandled}
              onTimeUpdate={() => {}}
              defaultPlaybackRate={defaultPlaybackRate}
              onListeningProgress={(delta) => onListeningProgress(delta, 'video')}
              onDownloadRecorded={() => onDownloadRecorded(currentEpisode.id)}
            />
          ) : (
            <AudioPlayer
              episode={currentEpisode}
              isPlaying={isAudioPlaying}
              currentTime={audioCurrentTime}
              duration={audioDuration}
              playbackRate={audioPlaybackRate}
              volume={audioVolume}
              isMuted={audioIsMuted}
              onTogglePlayPause={onToggleAudioPlayPause}
              onSeek={onAudioSeek}
              onSkip={onAudioSkip}
              onChangePlaybackRate={onAudioRateChange}
              onChangeVolume={onAudioVolumeChange}
              onToggleMute={onAudioToggleMute}
              onAddBookmark={onAddBookmark}
              onDeleteBookmark={onDeleteBookmark}
              onAddToQueue={onAddToQueue}
              inQueue={isCurrentInQueue}
              onOpenFullScreen={onOpenFullScreenPlayer}
              onUpgradeToVideo={
                currentEpisode ? (ep) => onUpgradeToVideo(ep) : undefined
              }
              isUpgradingVideo={isGenerating}
              onDownloadRecorded={() =>
                currentEpisode ? onDownloadRecorded(currentEpisode.id) : undefined
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
