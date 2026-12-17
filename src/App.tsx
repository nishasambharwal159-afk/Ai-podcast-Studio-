import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  CreateWorkflowId,
  EpisodeBookmark,
  ExploreTopic,
  ExtractedDocument,
  FailedPipelineStep,
  GeneratedImageRecord,
  GenerationProgress,
  InputMode,
  LearningCategory,
  LearningMetrics,
  LearningPathRecord,
  MainSection,
  PodcastCustomization,
  PodcastEpisode,
  PodcastLanguage,
  ProductionMode,
  QuestionBreakdown,
  StudioNotification,
  StudyArtifact,
  StudyFormat,
  ToolDefinition,
  ToolPreferences,
  TranscriptSegment,
  TutorMode,
  TutorSession,
  UploadedPdfRecord,
  UserProfile,
  VideoCustomization,
  VideoScene,
} from './types/podcast.ts';
import { countWords, formatTimecode } from './utils/podcastUtils.ts';
import {
  base64ToMp3Blob,
  clearStudioCache,
  deleteEpisodeFromLibrary,
  deleteGeneratedImage,
  deleteLearningPath,
  deleteStudyArtifact,
  deleteTutorSession,
  deleteUploadedPdf,
  getPlaybackPosition,
  loadAllEpisodes,
  loadAllGeneratedImages,
  loadAllLearningPaths,
  loadAllStudyArtifacts,
  loadAllTutorSessions,
  loadAllUploadedPdfs,
  loadAppSettings,
  loadLearningMetrics,
  loadNotifications,
  loadToolPreferences,
  loadUserProfile,
  saveAppSettings,
  saveEpisodeToLibrary,
  saveGeneratedImage,
  saveLearningMetrics,
  saveLearningPath,
  saveNotifications,
  savePlaybackPosition,
  saveStudyArtifact,
  saveToolPreferences,
  saveTutorSession,
  saveUploadedPdf,
  saveUserProfile,
} from './utils/podcastStorage.ts';
import {
  deriveEpisodeChapters,
  type LibraryTab,
} from './utils/studioHelpers.ts';
import { getToolById } from './utils/toolsRegistry.ts';
import { generateSceneAnimationPlates } from './utils/videoCanvasRenderer.ts';
import { StudioOpeningAnimation } from './components/StudioOpeningAnimation.tsx';
import { DesktopSidebar } from './components/DesktopSidebar.tsx';
import { TopStudioHeader } from './components/TopStudioHeader.tsx';
import { BottomNavBar } from './components/BottomNavBar.tsx';
import { HomeView } from './components/HomeView.tsx';
import { CreateView } from './components/CreateView.tsx';
import { LibraryView } from './components/LibraryView.tsx';
import { ExploreView } from './components/ExploreView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { AiTutorView } from './components/AiTutorView.tsx';
import { StudyToolsView } from './components/StudyToolsView.tsx';
import { ContentStudioView } from './components/ContentStudioView.tsx';
import { LearningPathView } from './components/LearningPathView.tsx';
import { ToolsHubView } from './components/ToolsHubView.tsx';
import type { ImageStudioDraft } from './components/ImageGeneratorView.tsx';
import { MiniAudioPlayer } from './components/MiniAudioPlayer.tsx';
import { FullScreenAudioPlayer } from './components/FullScreenAudioPlayer.tsx';
import {
  GlobalSearchModal,
  NotificationCenterModal,
  TranscriptQuickModal,
} from './components/SearchAndNotificationOverlays.tsx';

interface SseGenerateResult {
  title: string;
  summary: string;
  transcript: TranscriptSegment[];
  actualDurationSec: number;
  mp3Base64: string;
  audioMimeType: string;
}

interface VideoPipelineCheckpoint {
  sourceText: string;
  sourceName: string;
  inputMode: InputMode;
  customization: PodcastCustomization;
  videoCustomization: VideoCustomization;
  existingEpisodeId?: string;
  podcastResult?: SseGenerateResult;
  audioBlob?: Blob;
  scenes?: VideoScene[];
  questionAnalysis?: QuestionBreakdown[];
  failedStep?: FailedPipelineStep;
}

export default function App() {
  const [appSettings, setAppSettings] = useState<AppSettings>(() => loadAppSettings());
  const [userProfile, setUserProfile] = useState<UserProfile>(() => loadUserProfile());
  const [notifications, setNotifications] = useState<StudioNotification[]>(() =>
    loadNotifications()
  );
  const [learningMetrics, setLearningMetrics] = useState<LearningMetrics>(() =>
    loadLearningMetrics()
  );

  // Navigation & Section Context
  const [activeSection, setActiveSection] = useState<MainSection>('home');
  const [activeWorkflow, setActiveWorkflow] = useState<CreateWorkflowId>('podcast');
  const [exploreCategory, setExploreCategory] = useState<LearningCategory | 'All'>('All');
  const [libraryInitialTab, setLibraryInitialTab] = useState<LibraryTab>('all');
  const [libraryPreviewArtifactId, setLibraryPreviewArtifactId] = useState<string | null>(null);
  const [studyInitialFormat, setStudyInitialFormat] = useState<StudyFormat>('notes');
  const [tutorInitialMode, setTutorInitialMode] = useState<TutorMode>('ask-anything');
  const [activeTutorSessionId, setActiveTutorSessionId] = useState<string | null>(null);
  const [activeLearningPathId, setActiveLearningPathId] = useState<string | null>(null);

  // Overlays
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [transcriptModalEpisode, setTranscriptModalEpisode] = useState<PodcastEpisode | null>(
    null
  );

  // Focus signals for Create quick actions
  const [textFocusSignal, setTextFocusSignal] = useState(0);
  const [pdfHighlightSignal, setPdfHighlightSignal] = useState(0);

  // Source & studio customization state
  const [sourceText, setSourceText] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [extractedDoc, setExtractedDoc] = useState<ExtractedDocument | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>('document');
  const [productionMode, setProductionMode] = useState<ProductionMode>('podcast');
  const [customization, setCustomization] = useState<PodcastCustomization>(() => ({
    language: appSettings.defaultPodcastLanguage,
    durationMinutes: 5,
    hosts: 2,
    voiceType: appSettings.defaultVoice,
    speed: 'normal',
    style: 'educational',
    host1Name: 'Rajesh',
    host2Name: 'Ananya',
  }));
  const [videoCustomization, setVideoCustomization] = useState<VideoCustomization>(() => ({
    style: appSettings.defaultVideoStyle,
    quality: appSettings.defaultVideoQuality,
    aspectRatio: '16:9',
    showPresenters: true,
  }));

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canRetryFailedStage, setCanRetryFailedStage] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const videoCheckpointRef = useRef<VideoPipelineCheckpoint | null>(null);

  // Persisted Workspace Stores
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [uploadedPdfs, setUploadedPdfs] = useState<UploadedPdfRecord[]>([]);
  const [studyArtifacts, setStudyArtifacts] = useState<StudyArtifact[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPathRecord[]>([]);
  const [tutorSessions, setTutorSessions] = useState<TutorSession[]>([]);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImageRecord[]>([]);
  const [toolPreferences, setToolPreferences] = useState<ToolPreferences>(() =>
    loadToolPreferences()
  );
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [imageDraft, setImageDraft] = useState<ImageStudioDraft>({
    prompt: '',
    negativePrompt: '',
    style: 'Realistic',
    aspectRatio: '1:1',
    quality: 'standard',
    engine: 'vector-studio',
    count: 1,
  });
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(null);
  const [seekRequestSec, setSeekRequestSec] = useState<number | null>(null);

  // Global Audio Engine State
  const globalAudioRef = useRef<HTMLAudioElement>(null);
  const autoPlayRequestedRef = useRef(false);
  const lastMetricTickRef = useRef(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioPlaybackRate, setAudioPlaybackRate] = useState<number>(
    appSettings.defaultPlaybackSpeed || 1
  );
  const [audioVolume, setAudioVolume] = useState(1);
  const [audioIsMuted, setAudioIsMuted] = useState(false);
  const [playbackQueueIds, setPlaybackQueueIds] = useState<string[]>([]);
  const [miniPlayerDismissed, setMiniPlayerDismissed] = useState(false);
  const [isFullScreenPlayerOpen, setIsFullScreenPlayerOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (appSettings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveAppSettings(appSettings);
  }, [appSettings]);

  useEffect(() => {
    saveUserProfile(userProfile);
  }, [userProfile]);

  useEffect(() => {
    saveNotifications(notifications);
  }, [notifications]);

  useEffect(() => {
    saveLearningMetrics(learningMetrics);
  }, [learningMetrics]);

  useEffect(() => {
    saveToolPreferences(toolPreferences);
  }, [toolPreferences]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadAllEpisodes(),
      loadAllUploadedPdfs(),
      loadAllStudyArtifacts(),
      loadAllLearningPaths(),
      loadAllTutorSessions(),
      loadAllGeneratedImages(),
    ]).then(([loadedEps, loadedPdfs, loadedStudy, loadedPaths, loadedTutor, loadedImages]) => {
      if (!active) return;
      setEpisodes(loadedEps);
      setUploadedPdfs(loadedPdfs);
      setStudyArtifacts(loadedStudy);
      setLearningPaths(loadedPaths);
      setTutorSessions(loadedTutor);
      setGeneratedImages(loadedImages);
      if (loadedEps.length > 0) {
        setCurrentEpisodeId((prev) => prev || loadedEps[0].id);
      }
      if (loadedPaths.length > 0) {
        setActiveLearningPathId((prev) => prev || loadedPaths[0].id);
      }
      if (loadedTutor.length > 0) {
        setActiveTutorSessionId((prev) => prev || loadedTutor[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const currentEpisode = episodes.find((ep) => ep.id === currentEpisodeId) || null;
  const audioEpisode =
    currentEpisode && currentEpisode.mediaType !== 'video' ? currentEpisode : null;
  const unreadNotificationCount = notifications.filter((n) => !n.read).length;
  const savedImagesCount = generatedImages.filter((img) => img.savedToLibrary).length;

  const audioUrl = useMemo(() => {
    if (!audioEpisode?.audioBlob) return '';
    return URL.createObjectURL(audioEpisode.audioBlob);
  }, [audioEpisode?.id, audioEpisode?.audioBlob]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    const audio = globalAudioRef.current;
    if (!audio) return;
    audio.playbackRate = audioPlaybackRate;
  }, [audioPlaybackRate, audioUrl]);

  useEffect(() => {
    const audio = globalAudioRef.current;
    if (!audio) return;
    audio.volume = audioIsMuted ? 0 : audioVolume;
    audio.muted = audioIsMuted;
  }, [audioVolume, audioIsMuted]);

  useEffect(() => {
    if (seekRequestSec === null || !audioEpisode) return;
    const audio = globalAudioRef.current;
    if (audio && Number.isFinite(seekRequestSec)) {
      audio.currentTime = Math.max(0, seekRequestSec);
      setAudioCurrentTime(audio.currentTime);
    }
    setSeekRequestSec(null);
  }, [seekRequestSec, audioEpisode?.id]);

  // Background / System MediaSession Controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !audioEpisode) {
      return;
    }
    const h1 = audioEpisode.host1Name || 'Rajesh';
    const h2 = audioEpisode.host2Name || 'Ananya';
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: audioEpisode.title,
        artist: audioEpisode.hosts === 1 ? h1 : `${h1} & ${h2}`,
        album: 'AI Podcast Studio',
        artwork: [
          {
            src: '/src/assets/images/podcast_studio_cover_1797421988643.jpg',
            sizes: '512x512',
            type: 'image/jpeg',
          },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => {
        void globalAudioRef.current?.play();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        globalAudioRef.current?.pause();
      });
      navigator.mediaSession.setActionHandler('seekbackward', () => handleAudioSkip(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => handleAudioSkip(10));
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        if (playbackQueueIds.length > 0) handlePlayNextInQueue();
      });
    } catch {
      // ignore environments without full MediaSession support
    }
  }, [audioEpisode?.id, playbackQueueIds]);

  function pushNotification(
    notif: Omit<StudioNotification, 'id' | 'createdAt' | 'read'>
  ) {
    if (!appSettings.notificationsEnabled && notif.type !== 'error') return;
    const item: StudioNotification = {
      ...notif,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    setNotifications((prev) => [item, ...prev].slice(0, 40));
  }

  function handleNavigate(section: MainSection) {
    setActiveSection(section);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleUpdateSettings(next: AppSettings) {
    const prev = appSettings;
    setAppSettings(next);
    if (next.defaultPodcastLanguage !== prev.defaultPodcastLanguage) {
      setCustomization((c) => ({ ...c, language: next.defaultPodcastLanguage }));
    }
    if (next.defaultVoice !== prev.defaultVoice) {
      setCustomization((c) => ({ ...c, voiceType: next.defaultVoice }));
    }
    if (next.defaultVideoQuality !== prev.defaultVideoQuality) {
      setVideoCustomization((v) => ({ ...v, quality: next.defaultVideoQuality }));
    }
    if (next.defaultVideoStyle !== prev.defaultVideoStyle) {
      setVideoCustomization((v) => ({ ...v, style: next.defaultVideoStyle }));
    }
    if (next.defaultPlaybackSpeed !== prev.defaultPlaybackSpeed) {
      setAudioPlaybackRate(next.defaultPlaybackSpeed);
    }
  }

  function applyWorkflowPresets(workflow: CreateWorkflowId) {
    setActiveWorkflow(workflow);
    setErrorMessage(null);
    setCanRetryFailedStage(false);

    if (
      workflow === 'podcast' ||
      workflow === 'pdf-audio' ||
      workflow === 'text-audio' ||
      workflow === 'question-podcast' ||
      workflow === 'conversation'
    ) {
      setProductionMode('podcast');
      setInputMode(workflow === 'question-podcast' ? 'questions' : 'document');
    } else if (
      workflow === 'video' ||
      workflow === 'presenter-video' ||
      workflow === 'whiteboard-video' ||
      workflow === 'cartoon-video' ||
      workflow === 'motion-video' ||
      workflow === 'podcast-video'
    ) {
      setProductionMode('video');
      setInputMode('document');
      if (workflow === 'whiteboard-video') {
        setVideoCustomization((v) => ({ ...v, style: 'whiteboard' }));
      } else if (workflow === 'cartoon-video') {
        setVideoCustomization((v) => ({ ...v, style: 'cartoon' }));
      } else if (workflow === 'motion-video') {
        setVideoCustomization((v) => ({ ...v, style: 'motion-graphics' }));
      } else if (workflow === 'presenter-video') {
        setVideoCustomization((v) => ({ ...v, showPresenters: true }));
      }
    } else if (workflow === 'explain-question') {
      setInputMode('questions');
      setProductionMode('video');
    }

    if (workflow === 'pdf-audio') {
      setPdfHighlightSignal((n) => n + 1);
    } else if (workflow === 'text-audio' || workflow === 'explain-question') {
      setTextFocusSignal((n) => n + 1);
    }
  }

  function handleStartWorkflow(workflow: CreateWorkflowId) {
    applyWorkflowPresets(workflow);
    handleNavigate('create');
  }

  function handleLoadExploreTopic(topic: ExploreTopic, mode?: ProductionMode) {
    setSourceText(topic.sourceText);
    setSourceName(topic.title);
    setExtractedDoc(null);
    setInputMode(topic.recommendedInputMode);
    setProductionMode(mode || topic.recommendedMode);
    setCustomization((c) => ({ ...c, durationMinutes: topic.estimatedMinutes }));
    setActiveWorkflow(
      topic.recommendedInputMode === 'questions'
        ? 'explain-question'
        : (mode || topic.recommendedMode) === 'video'
          ? 'video'
          : 'podcast'
    );
    setErrorMessage(null);
    setCanRetryFailedStage(false);
    handleNavigate('create');
  }

  function handleClearSource() {
    setSourceText('');
    setSourceName('');
    setExtractedDoc(null);
    setErrorMessage(null);
    setCanRetryFailedStage(false);
    videoCheckpointRef.current = null;
  }

  function handlePdfExtracted(doc: ExtractedDocument) {
    setExtractedDoc(doc);
    setSourceText(doc.text);
    setSourceName(doc.fileName.replace(/\.pdf$/i, ''));
    setErrorMessage(null);

    const record: UploadedPdfRecord = {
      id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fileName: doc.fileName,
      pageCount: doc.pageCount,
      wordCount: doc.wordCount,
      charCount: doc.charCount,
      text: doc.text,
      extractionMethod: doc.extractionMethod,
      uploadedAt: new Date().toISOString(),
      sizeBytes: doc.sizeBytes || doc.text.length,
    };
    void saveUploadedPdf(record);
    setUploadedPdfs((prev) => [record, ...prev.filter((p) => p.fileName !== doc.fileName)]);
  }

  function handleSourceTextChange(text: string, name?: string) {
    setSourceText(text);
    if (name !== undefined) {
      setSourceName(name);
    }
    if (!text.trim()) {
      setExtractedDoc(null);
    }
  }

  async function runPodcastSseStage(params: {
    sourceText: string;
    sourceName: string;
    inputMode: InputMode;
    customization: PodcastCustomization;
    signal: AbortSignal;
    scaleProgressForVideo: boolean;
  }): Promise<SseGenerateResult> {
    const response = await fetch('/api/podcasts/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceText: params.sourceText,
        sourceName: params.sourceName || 'Pasted Notes',
        customization: params.customization,
        inputMode: params.inputMode,
      }),
      signal: params.signal,
    });

    if (!response.ok) {
      const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(errPayload.error || `Server error (${response.status})`);
    }

    if (!response.body) {
      throw new Error('Streaming response body unavailable.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalResult: SseGenerateResult | null = null;

    const processRawSseEvent = (rawEvent: string): SseGenerateResult | null => {
      const lines = rawEvent.split('\n');
      let eventName = 'message';
      const dataLines: string[] = [];

      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) return null;
      const payloadStr = dataLines.join('\n');

      if (eventName === 'progress') {
        const p = JSON.parse(payloadStr) as GenerationProgress;
        if (params.scaleProgressForVideo) {
          setProgress({
            ...p,
            stage: p.stage === 'complete' || p.stage === 'encoding' ? 'synthesizing' : p.stage,
            progress: Math.min(55, Math.max(4, Math.round(p.progress * 0.55))),
          });
        } else {
          setProgress(p);
        }
      } else if (eventName === 'error') {
        const errObj = JSON.parse(payloadStr) as { error?: string };
        throw new Error(errObj.error || 'Podcast generation failed.');
      } else if (eventName === 'result') {
        return JSON.parse(payloadStr) as SseGenerateResult;
      }
      return null;
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const rawEvents = buffer.split('\n\n');
      buffer = rawEvents.pop() ?? '';

      for (const rawEvent of rawEvents) {
        const maybeResult = processRawSseEvent(rawEvent);
        if (maybeResult) finalResult = maybeResult;
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const maybeResult = processRawSseEvent(buffer);
      if (maybeResult) finalResult = maybeResult;
    }

    if (!finalResult) {
      throw new Error('Generation ended before producing audio.');
    }

    return finalResult;
  }

  async function executeVideoPipeline(
    checkpoint: VideoPipelineCheckpoint,
    startFromStep: FailedPipelineStep,
    navigateOnComplete = true
  ): Promise<PodcastEpisode | null> {
    const controller = new AbortController();
    abortRef.current = controller;
    let activeStep: FailedPipelineStep = startFromStep;

    setErrorMessage(null);
    setCanRetryFailedStage(false);
    setIsGenerating(true);

    try {
      if (startFromStep === 'podcast' || !checkpoint.podcastResult || !checkpoint.audioBlob) {
        activeStep = 'podcast';
        setProgress({
          stage: 'analyzing',
          progress: 4,
          message: 'Analyzing document & crafting lesson...',
          detail:
            checkpoint.inputMode === 'questions'
              ? 'Preparing step-by-step question breakdown'
              : 'Extracting key concepts and examples',
        });

        const podcastResult = await runPodcastSseStage({
          sourceText: checkpoint.sourceText,
          sourceName: checkpoint.sourceName,
          inputMode: checkpoint.inputMode,
          customization: checkpoint.customization,
          signal: controller.signal,
          scaleProgressForVideo: true,
        });

        checkpoint.podcastResult = podcastResult;
        checkpoint.audioBlob = base64ToMp3Blob(
          podcastResult.mp3Base64,
          podcastResult.audioMimeType || 'audio/mpeg'
        );
      }

      if (controller.signal.aborted) throw new Error('Generation cancelled');

      const podcastResult = checkpoint.podcastResult!;
      const audioBlob = checkpoint.audioBlob!;

      if (startFromStep === 'podcast' || startFromStep === 'scenes' || !checkpoint.scenes) {
        activeStep = 'scenes';
        setProgress({
          stage: 'scenes',
          progress: 62,
          message: 'Creating animated educational scenes...',
          detail: `Designing ${checkpoint.videoCustomization.style.replace('-', ' ')} visuals synced to hosts`,
        });

        const sceneResp = await fetch('/api/videos/plan-scenes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: podcastResult.title,
            summary: podcastResult.summary,
            sourceText: checkpoint.sourceText,
            inputMode: checkpoint.inputMode,
            language: checkpoint.customization.language,
            transcript: podcastResult.transcript,
            actualDurationSec: podcastResult.actualDurationSec,
            videoCustomization: checkpoint.videoCustomization,
          }),
          signal: controller.signal,
        });

        const sceneData = (await sceneResp.json().catch(() => ({}))) as {
          scenes?: VideoScene[];
          questionAnalysis?: QuestionBreakdown[];
          error?: string;
        };
        if (!sceneResp.ok || !Array.isArray(sceneData.scenes)) {
          throw new Error(sceneData.error || 'Failed to generate animated scene blueprint.');
        }

        checkpoint.scenes = sceneData.scenes;
        checkpoint.questionAnalysis = sceneData.questionAnalysis || [];
      }

      if (controller.signal.aborted) throw new Error('Generation cancelled');

      activeStep = 'render';
      setProgress({
        stage: 'syncing',
        progress: 74,
        message: 'Synchronizing audio and animated scenes...',
        detail: `${checkpoint.scenes!.length} scenes aligned with host speech & presenters`,
      });

      const plateBundle = await generateSceneAnimationPlates({
        title: podcastResult.title,
        scenes: checkpoint.scenes!,
        transcript: podcastResult.transcript,
        videoCustomization: checkpoint.videoCustomization,
        hostsCount: checkpoint.customization.hosts,
        voiceType: checkpoint.customization.voiceType,
        totalDurationSec: podcastResult.actualDurationSec,
        onProgress: (pct, detail) => {
          setProgress({
            stage: 'syncing',
            progress: 74 + Math.round((pct / 100) * 12),
            message: 'Synchronizing audio and video frames...',
            detail,
          });
        },
      });

      if (controller.signal.aborted) throw new Error('Generation cancelled');

      setProgress({
        stage: 'rendering',
        progress: 89,
        message: 'Rendering final MP4 video...',
        detail: `Encoding ${plateBundle.width}×${plateBundle.height} H.264 MP4 with synchronized audio & subtitles`,
      });

      const formData = new FormData();
      formData.append('audio', audioBlob, 'audio.mp3');
      plateBundle.blobs.forEach((blob, idx) => {
        formData.append('frames', blob, `frame-${String(idx).padStart(4, '0')}.jpg`);
      });
      formData.append(
        'meta',
        JSON.stringify({
          durationsSec: plateBundle.durationsSec,
          width: plateBundle.width,
          height: plateBundle.height,
          srtSubtitles: plateBundle.srtSubtitles,
        })
      );

      const renderResp = await fetch('/api/videos/render-mp4', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      if (!renderResp.ok) {
        const errPayload = (await renderResp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || 'Failed to render final MP4 video.');
      }

      const videoBlob = await renderResp.blob();

      const existingEp = checkpoint.existingEpisodeId
        ? episodes.find((e) => e.id === checkpoint.existingEpisodeId)
        : undefined;

      const baseEpisode: PodcastEpisode = {
        id: existingEp?.id || `ep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: podcastResult.title,
        summary: podcastResult.summary,
        createdAt: existingEp?.createdAt || new Date().toISOString(),
        sourceName: checkpoint.sourceName || 'Pasted Notes',
        sourceWordCount: existingEp?.sourceWordCount || countWords(checkpoint.sourceText),
        language: checkpoint.customization.language,
        style: checkpoint.customization.style,
        durationMinutes: checkpoint.customization.durationMinutes,
        actualDurationSec: podcastResult.actualDurationSec,
        hosts: checkpoint.customization.hosts,
        voiceType: checkpoint.customization.voiceType,
        speed: checkpoint.customization.speed,
        transcript: podcastResult.transcript,
        audioMimeType: podcastResult.audioMimeType || 'audio/mpeg',
        audioBlob,
        lastPositionSec: 0,
        lastPlayedAt: new Date().toISOString(),
        mediaType: 'video',
        inputMode: checkpoint.inputMode,
        videoCustomization: checkpoint.videoCustomization,
        scenes: checkpoint.scenes!,
        questionAnalysis: checkpoint.questionAnalysis || [],
        videoMimeType: 'video/mp4',
        videoBlob,
        isFavorite: existingEp?.isFavorite,
        isDownloaded: existingEp?.isDownloaded,
        host1Name: checkpoint.customization.host1Name,
        host2Name: checkpoint.customization.host2Name,
        bookmarks: existingEp?.bookmarks || [],
      };
      baseEpisode.chapters = deriveEpisodeChapters(baseEpisode);

      await saveEpisodeToLibrary(baseEpisode);
      setEpisodes((prev) => {
        const withoutExisting = prev.filter((e) => e.id !== baseEpisode.id);
        return [baseEpisode, ...withoutExisting];
      });
      setCurrentEpisodeId(baseEpisode.id);
      if (navigateOnComplete) {
        setActiveSection('create');
      }
      videoCheckpointRef.current = null;
      setCanRetryFailedStage(false);

      pushNotification({
        type: 'video-success',
        title: 'Animated Video Ready',
        message: `"${baseEpisode.title}" finished rendering (${baseEpisode.scenes?.length || 0} synced scenes).`,
        episodeId: baseEpisode.id,
      });

      return baseEpisode;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setErrorMessage('Video generation cancelled.');
      } else {
        checkpoint.failedStep = activeStep;
        videoCheckpointRef.current = checkpoint;
        setCanRetryFailedStage(true);
        const stageName =
          activeStep === 'podcast'
            ? 'Podcast audio synthesis'
            : activeStep === 'scenes'
              ? 'Animated scene planning'
              : 'MP4 video rendering';
        const errMsg = err instanceof Error ? err.message : 'Unexpected error';
        setErrorMessage(
          `${stageName} failed: ${errMsg}. You can retry this stage without losing completed progress.`
        );
        pushNotification({
          type: 'error',
          title: 'Video Generation Failed',
          message: `${stageName}: ${errMsg}`,
        });
      }
      return null;
    } finally {
      setIsGenerating(false);
      setProgress(null);
      abortRef.current = null;
    }
  }

  async function generatePodcastEpisode(params: {
    text: string;
    title: string;
    mode: InputMode;
    cust: PodcastCustomization;
    navigateOnComplete: boolean;
  }): Promise<PodcastEpisode | null> {
    setErrorMessage(null);
    setCanRetryFailedStage(false);
    setIsGenerating(true);
    setProgress({
      stage: 'analyzing',
      progress: 4,
      message: 'Connecting to AI Podcast Studio...',
      detail: 'Sending document for context analysis',
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const finalResult = await runPodcastSseStage({
        sourceText: params.text,
        sourceName: params.title || 'Pasted Notes',
        inputMode: params.mode,
        customization: params.cust,
        signal: controller.signal,
        scaleProgressForVideo: false,
      });

      const audioBlob = base64ToMp3Blob(
        finalResult.mp3Base64,
        finalResult.audioMimeType || 'audio/mpeg'
      );

      const newEpisode: PodcastEpisode = {
        id: `ep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: finalResult.title,
        summary: finalResult.summary,
        createdAt: new Date().toISOString(),
        lastPlayedAt: new Date().toISOString(),
        sourceName: params.title || 'Pasted Notes',
        sourceWordCount: countWords(params.text),
        language: params.cust.language,
        style: params.cust.style,
        durationMinutes: params.cust.durationMinutes,
        actualDurationSec: finalResult.actualDurationSec,
        hosts: params.cust.hosts,
        voiceType: params.cust.voiceType,
        speed: params.cust.speed,
        transcript: finalResult.transcript,
        audioMimeType: finalResult.audioMimeType || 'audio/mpeg',
        audioBlob,
        lastPositionSec: 0,
        mediaType: 'podcast',
        inputMode: params.mode,
        host1Name: params.cust.host1Name,
        host2Name: params.cust.host2Name,
        bookmarks: [],
      };
      newEpisode.chapters = deriveEpisodeChapters(newEpisode);

      await saveEpisodeToLibrary(newEpisode);
      setEpisodes((prev) => [newEpisode, ...prev]);
      setCurrentEpisodeId(newEpisode.id);
      setMiniPlayerDismissed(false);
      if (params.navigateOnComplete) {
        setActiveSection('create');
      }

      pushNotification({
        type: 'podcast-success',
        title: 'Podcast Generation Completed',
        message: `"${newEpisode.title}" is ready to play and download.`,
        episodeId: newEpisode.id,
      });

      return newEpisode;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setErrorMessage('Podcast generation cancelled.');
      } else {
        const msg = err instanceof Error ? err.message : 'Failed to generate podcast.';
        setErrorMessage(msg);
        pushNotification({
          type: 'error',
          title: 'Podcast Generation Failed',
          message: msg,
        });
      }
      return null;
    } finally {
      setIsGenerating(false);
      setProgress(null);
      abortRef.current = null;
    }
  }

  async function handleGenerate() {
    if (sourceText.trim().length < 40) {
      setErrorMessage(
        'Please provide at least a short paragraph of text, a question, or upload a PDF before generating.'
      );
      return;
    }

    if (productionMode === 'video') {
      const checkpoint: VideoPipelineCheckpoint = {
        sourceText,
        sourceName: sourceName || (inputMode === 'questions' ? 'Study Questions' : 'Pasted Notes'),
        inputMode,
        customization,
        videoCustomization,
      };
      videoCheckpointRef.current = checkpoint;
      await executeVideoPipeline(checkpoint, 'podcast', true);
      return;
    }

    await generatePodcastEpisode({
      text: sourceText,
      title: sourceName || 'Pasted Notes',
      mode: inputMode,
      cust: customization,
      navigateOnComplete: true,
    });
  }

  async function handleGenerateMediaFromStudio(
    mode: 'podcast' | 'video',
    text: string,
    title: string,
    language: PodcastLanguage
  ): Promise<PodcastEpisode | null> {
    const studioCust: PodcastCustomization = {
      ...customization,
      language,
    };
    if (mode === 'video') {
      const checkpoint: VideoPipelineCheckpoint = {
        sourceText: text,
        sourceName: title,
        inputMode: 'document',
        customization: studioCust,
        videoCustomization,
      };
      return executeVideoPipeline(checkpoint, 'podcast', false);
    }
    return generatePodcastEpisode({
      text,
      title,
      mode: 'document',
      cust: studioCust,
      navigateOnComplete: false,
    });
  }

  async function handleRetryFailedStage() {
    const cp = videoCheckpointRef.current;
    if (!cp) return;
    await executeVideoPipeline(cp, cp.failedStep || 'podcast', true);
  }

  async function handleUpgradeEpisodeToVideo(episode: PodcastEpisode) {
    if (!episode.audioBlob) return;
    setProductionMode('video');
    const transcriptText = episode.transcript.map((t) => `${t.hostName}: ${t.text}`).join('\n');
    const checkpoint: VideoPipelineCheckpoint = {
      sourceText: sourceText.trim().length >= 40 ? sourceText : transcriptText,
      sourceName: episode.sourceName,
      inputMode: episode.inputMode || inputMode,
      customization: {
        language: episode.language,
        durationMinutes: episode.durationMinutes,
        hosts: episode.hosts,
        voiceType: episode.voiceType,
        speed: episode.speed,
        style: episode.style,
        host1Name: episode.host1Name,
        host2Name: episode.host2Name,
      },
      videoCustomization,
      existingEpisodeId: episode.id,
      podcastResult: {
        title: episode.title,
        summary: episode.summary,
        transcript: episode.transcript,
        actualDurationSec: episode.actualDurationSec,
        mp3Base64: '',
        audioMimeType: episode.audioMimeType,
      },
      audioBlob: episode.audioBlob,
    };
    videoCheckpointRef.current = checkpoint;
    await executeVideoPipeline(checkpoint, 'scenes', true);
  }

  function handleCancelGeneration() {
    abortRef.current?.abort();
  }

  // ==========================================
  // Global Audio Controls
  // ==========================================
  function handleToggleAudioPlayPause() {
    const audio = globalAudioRef.current;
    if (!audio || !audioUrl) return;
    if (audio.paused) {
      void audio.play();
    } else {
      audio.pause();
    }
  }

  function handleAudioSeek(sec: number) {
    const audio = globalAudioRef.current;
    const clamped = Math.max(0, Math.min(sec, audioDuration || audioEpisode?.actualDurationSec || sec));
    if (audio) {
      audio.currentTime = clamped;
    }
    setAudioCurrentTime(clamped);
    if (audioEpisode) {
      savePlaybackPosition(audioEpisode.id, clamped);
    }
  }

  function handleAudioSkip(deltaSec: number) {
    const current = globalAudioRef.current?.currentTime ?? audioCurrentTime;
    handleAudioSeek(current + deltaSec);
  }

  function handleAddBookmark(timeSec: number, label: string) {
    if (!currentEpisode) return;
    const nextBm: EpisodeBookmark = {
      id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timeSec: Math.round(timeSec * 10) / 10,
      label: label || `Bookmark @ ${formatTimecode(timeSec)}`,
      createdAt: new Date().toISOString(),
    };
    const updated: PodcastEpisode = {
      ...currentEpisode,
      bookmarks: [...(currentEpisode.bookmarks || []), nextBm],
    };
    setEpisodes((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    void saveEpisodeToLibrary(updated);
  }

  function handleDeleteBookmark(bookmarkId: string) {
    if (!currentEpisode) return;
    const updated: PodcastEpisode = {
      ...currentEpisode,
      bookmarks: (currentEpisode.bookmarks || []).filter((b) => b.id !== bookmarkId),
    };
    setEpisodes((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    void saveEpisodeToLibrary(updated);
  }

  function handleToggleQueue(episodeId: string) {
    setPlaybackQueueIds((prev) =>
      prev.includes(episodeId) ? prev.filter((id) => id !== episodeId) : [...prev, episodeId]
    );
  }

  function handlePlayNextInQueue() {
    if (playbackQueueIds.length === 0) return;
    const nextId = playbackQueueIds.find((id) => id !== currentEpisodeId) || playbackQueueIds[0];
    const nextEp = episodes.find((e) => e.id === nextId);
    if (!nextEp) return;
    setPlaybackQueueIds((prev) => prev.filter((id) => id !== nextId));
    autoPlayRequestedRef.current = true;
    setCurrentEpisodeId(nextEp.id);
    setMiniPlayerDismissed(false);
  }

  async function handlePlayEpisode(episode: PodcastEpisode) {
    const updated: PodcastEpisode = {
      ...episode,
      lastPlayedAt: new Date().toISOString(),
    };
    setEpisodes((prev) => prev.map((e) => (e.id === episode.id ? updated : e)));
    void saveEpisodeToLibrary(updated);
    autoPlayRequestedRef.current = episode.mediaType !== 'video';
    setCurrentEpisodeId(episode.id);
    setMiniPlayerDismissed(false);
    handleNavigate('create');
  }

  async function handleDeleteEpisode(id: string) {
    await deleteEpisodeFromLibrary(id);
    setPlaybackQueueIds((prev) => prev.filter((qId) => qId !== id));
    setEpisodes((prev) => {
      const next = prev.filter((ep) => ep.id !== id);
      if (currentEpisodeId === id) {
        setIsAudioPlaying(false);
        setCurrentEpisodeId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  async function handleRenameEpisode(id: string, nextTitle: string) {
    const target = episodes.find((e) => e.id === id);
    if (!target) return;
    const updated = { ...target, title: nextTitle };
    setEpisodes((prev) => prev.map((e) => (e.id === id ? updated : e)));
    await saveEpisodeToLibrary(updated);
  }

  async function handleToggleFavorite(id: string) {
    const target = episodes.find((e) => e.id === id);
    if (!target) return;
    const updated = { ...target, isFavorite: !target.isFavorite };
    setEpisodes((prev) => prev.map((e) => (e.id === id ? updated : e)));
    await saveEpisodeToLibrary(updated);
  }

  async function handleMarkDownloaded(id: string) {
    const target = episodes.find((e) => e.id === id);
    if (!target) return;
    const updated = {
      ...target,
      isDownloaded: true,
      downloadedAt: new Date().toISOString(),
    };
    setEpisodes((prev) => prev.map((e) => (e.id === id ? updated : e)));
    await saveEpisodeToLibrary(updated);
  }

  function handleUsePdfInStudio(pdf: UploadedPdfRecord) {
    setExtractedDoc({
      text: pdf.text,
      pageCount: pdf.pageCount,
      wordCount: pdf.wordCount,
      charCount: pdf.charCount,
      fileName: pdf.fileName,
      extractionMethod: pdf.extractionMethod,
      sizeBytes: pdf.sizeBytes,
    });
    setSourceText(pdf.text);
    setSourceName(pdf.fileName.replace(/\.pdf$/i, ''));
    setInputMode('document');
    setActiveWorkflow('pdf-audio');
    handleNavigate('create');
  }

  async function handleDeletePdf(id: string) {
    await deleteUploadedPdf(id);
    setUploadedPdfs((prev) => prev.filter((p) => p.id !== id));
  }

  // ==========================================
  // Study Artifacts, Paths & Tutor CRUD
  // ==========================================
  async function handleSaveStudyArtifact(artifact: StudyArtifact) {
    const isNew = !studyArtifacts.some((a) => a.id === artifact.id);
    setStudyArtifacts((prev) => {
      const rest = prev.filter((a) => a.id !== artifact.id);
      return [artifact, ...rest];
    });
    await saveStudyArtifact(artifact);
    if (isNew) {
      pushNotification({
        type: 'study-success',
        title: 'Study Material Ready',
        message: `Generated ${artifact.format.replace('-', ' ')}: "${artifact.title}"`,
      });
    }
  }

  async function handleDeleteStudyArtifact(id: string) {
    await deleteStudyArtifact(id);
    setStudyArtifacts((prev) => prev.filter((a) => a.id !== id));
  }

  async function handleToggleStudyFavorite(id: string) {
    const target = studyArtifacts.find((a) => a.id === id);
    if (!target) return;
    const updated = { ...target, isFavorite: !target.isFavorite };
    setStudyArtifacts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    await saveStudyArtifact(updated);
  }

  async function handleSaveLearningPath(pathRecord: LearningPathRecord) {
    setLearningPaths((prev) => {
      const rest = prev.filter((p) => p.id !== pathRecord.id);
      return [pathRecord, ...rest];
    });
    await saveLearningPath(pathRecord);
  }

  async function handleDeleteLearningPath(id: string) {
    await deleteLearningPath(id);
    setLearningPaths((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeLearningPathId === id) {
        setActiveLearningPathId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  async function handleSaveTutorSession(session: TutorSession) {
    setTutorSessions((prev) => {
      const rest = prev.filter((s) => s.id !== session.id);
      return [session, ...rest];
    });
    await saveTutorSession(session);
  }

  async function handleDeleteTutorSession(id: string) {
    await deleteTutorSession(id);
    setTutorSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeTutorSessionId === id) {
        setActiveTutorSessionId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  function handleListeningProgress(deltaSec: number, mode: ProductionMode) {
    setLearningMetrics((prev) => ({
      listeningTimeSec:
        mode === 'podcast' ? prev.listeningTimeSec + deltaSec : prev.listeningTimeSec,
      learningTimeSec: prev.learningTimeSec + deltaSec,
    }));
  }

  // ==========================================
  // Tools Hub & AI Image Generator Handlers
  // ==========================================
  function handleToggleFavoriteTool(toolId: string) {
    setToolPreferences((prev) => {
      const exists = prev.favoriteToolIds.includes(toolId);
      return {
        ...prev,
        favoriteToolIds: exists
          ? prev.favoriteToolIds.filter((id) => id !== toolId)
          : [toolId, ...prev.favoriteToolIds],
      };
    });
  }

  function handleRecordToolUsage(tool: ToolDefinition, detail?: string) {
    setToolPreferences((prev) => ({
      ...prev,
      recentToolIds: [tool.id, ...prev.recentToolIds.filter((id) => id !== tool.id)].slice(
        0,
        12
      ),
      history: [
        {
          toolId: tool.id,
          toolName: tool.name,
          category: tool.category,
          usedAt: new Date().toISOString(),
          detail,
        },
        ...prev.history,
      ].slice(0, 40),
    }));
  }

  function handleApplyToolPresets(tool: ToolDefinition) {
    if (tool.presetWorkflow) {
      applyWorkflowPresets(tool.presetWorkflow);
    }
    if (tool.presetVideoStyle) {
      setVideoCustomization((prev) => ({
        ...prev,
        style: tool.presetVideoStyle!,
        ...(tool.presetShowPresenters !== undefined
          ? { showPresenters: tool.presetShowPresenters }
          : {}),
      }));
    } else if (tool.presetShowPresenters !== undefined) {
      setVideoCustomization((prev) => ({
        ...prev,
        showPresenters: tool.presetShowPresenters!,
      }));
    }
    if (tool.presetImageStyle) {
      setImageDraft((prev) => ({ ...prev, style: tool.presetImageStyle! }));
    }
  }

  async function handleSaveGeneratedImages(records: GeneratedImageRecord[]) {
    setGeneratedImages((prev) => {
      const ids = new Set(records.map((r) => r.id));
      return [...records, ...prev.filter((item) => !ids.has(item.id))];
    });
    for (const record of records) {
      await saveGeneratedImage(record);
    }
    if (records.length > 0) {
      pushNotification({
        type: 'update',
        title: `${records.length} AI ${records.length === 1 ? 'Image' : 'Images'} Generated`,
        message: `"${records[0].prompt.slice(0, 72)}${records[0].prompt.length > 72 ? '…' : ''}" (${records[0].style})`,
      });
    }
  }

  async function handleToggleImageSavedToLibrary(imageId: string) {
    const target = generatedImages.find((img) => img.id === imageId);
    if (!target) return;
    const updated: GeneratedImageRecord = {
      ...target,
      savedToLibrary: !target.savedToLibrary,
    };
    setGeneratedImages((prev) => prev.map((img) => (img.id === imageId ? updated : img)));
    await saveGeneratedImage(updated);
  }

  async function handleToggleImageFavorite(imageId: string) {
    const target = generatedImages.find((img) => img.id === imageId);
    if (!target) return;
    const updated: GeneratedImageRecord = {
      ...target,
      isFavorite: !target.isFavorite,
    };
    setGeneratedImages((prev) => prev.map((img) => (img.id === imageId ? updated : img)));
    await saveGeneratedImage(updated);
  }

  async function handleDeleteGeneratedImage(imageId: string) {
    await deleteGeneratedImage(imageId);
    setGeneratedImages((prev) => prev.filter((img) => img.id !== imageId));
  }

  function handleReopenImageInGenerator(img: GeneratedImageRecord) {
    setImageDraft({
      prompt: img.prompt,
      negativePrompt: img.negativePrompt || '',
      style: img.style,
      aspectRatio: img.aspectRatio,
      quality: img.quality,
      count: 1,
      referenceDataUrl: img.dataUrl,
      referenceName: 'Saved Image',
    });
    setActiveToolId('ai-image-generator');
    handleNavigate('tools');
  }

  function handleClearCache() {
    clearStudioCache();
    setNotifications([]);
  }

  const showMiniPlayer = Boolean(
    audioEpisode?.audioBlob &&
      !miniPlayerDismissed &&
      !isFullScreenPlayerOpen &&
      activeSection !== 'create'
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070A14] text-slate-900 dark:text-slate-100">
      <StudioOpeningAnimation />

      {/* Centralized Audio Engine */}
      <audio
        ref={globalAudioRef}
        src={audioUrl || undefined}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          const dur = Number.isFinite(el.duration) && el.duration > 0
            ? el.duration
            : audioEpisode?.actualDurationSec || 0;
          setAudioDuration(dur);
          el.playbackRate = audioPlaybackRate;
          if (audioEpisode) {
            const saved = getPlaybackPosition(audioEpisode.id);
            if (saved > 0 && saved < Math.max(0, dur - 2)) {
              el.currentTime = saved;
              setAudioCurrentTime(saved);
            } else {
              setAudioCurrentTime(0);
            }
          }
          if (autoPlayRequestedRef.current) {
            autoPlayRequestedRef.current = false;
            void el.play().catch(() => {});
          }
        }}
        onPlay={() => setIsAudioPlaying(true)}
        onPause={() => setIsAudioPlaying(false)}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setAudioCurrentTime(t);
          if (audioEpisode) {
            savePlaybackPosition(audioEpisode.id, t);
          }
          const now = Date.now();
          if (now - lastMetricTickRef.current >= 5000) {
            lastMetricTickRef.current = now;
            handleListeningProgress(5, 'podcast');
          }
        }}
        onEnded={() => {
          setIsAudioPlaying(false);
          if (playbackQueueIds.length > 0) {
            handlePlayNextInQueue();
          }
        }}
        className="hidden"
      />

      {/* Desktop Left Navigation Rail */}
      <DesktopSidebar
        activeSection={activeSection}
        onNavigate={(sec) => {
          if (sec === 'library') {
            setLibraryInitialTab('all');
            setLibraryPreviewArtifactId(null);
          }
          handleNavigate(sec);
        }}
        libraryCount={episodes.length + savedImagesCount}
        studyCount={studyArtifacts.length}
        pathsCount={learningPaths.length}
      />

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <TopStudioHeader
          activeSection={activeSection}
          onNavigate={handleNavigate}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          unreadNotifications={unreadNotificationCount}
          theme={appSettings.theme}
          onToggleTheme={() =>
            handleUpdateSettings({
              ...appSettings,
              theme: appSettings.theme === 'dark' ? 'light' : 'dark',
            })
          }
          profile={userProfile}
        />

        <main
          className={`flex-1 max-w-[1440px] w-full mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7 ${
            showMiniPlayer ? 'pb-40 lg:pb-24' : 'pb-24 lg:pb-10'
          }`}
        >
          {activeSection === 'home' && (
            <HomeView
              profile={userProfile}
              episodes={episodes}
              studyArtifacts={studyArtifacts}
              learningPaths={learningPaths}
              onNavigate={handleNavigate}
              onStartWorkflow={handleStartWorkflow}
              onOpenExploreCategory={(cat) => {
                setExploreCategory(cat);
                handleNavigate('explore');
              }}
              onPlayEpisode={(ep) => void handlePlayEpisode(ep)}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onMarkDownloaded={(id) => void handleMarkDownloaded(id)}
              onOpenStudyArtifact={(art) => {
                setLibraryInitialTab('all');
                setLibraryPreviewArtifactId(art.id);
                handleNavigate('library');
              }}
              onOpenStudyFormat={(fmt) => {
                setStudyInitialFormat(fmt);
                handleNavigate('study-tools');
              }}
              onOpenLearningPath={(pathId) => {
                setActiveLearningPathId(pathId);
                handleNavigate('learning-paths');
              }}
            />
          )}

          {activeSection === 'tools' && (
            <ToolsHubView
              activeToolId={activeToolId}
              onSelectTool={setActiveToolId}
              toolPreferences={toolPreferences}
              onToggleFavoriteTool={handleToggleFavoriteTool}
              onRecordToolUsage={handleRecordToolUsage}
              sourceText={sourceText}
              sourceName={sourceName}
              extractedDoc={extractedDoc}
              inputMode={inputMode}
              onInputModeChange={setInputMode}
              productionMode={productionMode}
              onProductionModeChange={setProductionMode}
              onSourceTextChange={handleSourceTextChange}
              onPdfExtracted={handlePdfExtracted}
              onClearSource={handleClearSource}
              defaultLanguage={appSettings.defaultPodcastLanguage}
              uploadedPdfs={uploadedPdfs}
              episodes={episodes}
              generatedImages={generatedImages}
              studyArtifacts={studyArtifacts}
              learningPaths={learningPaths}
              tutorSessions={tutorSessions}
              activeTutorSessionId={activeTutorSessionId}
              onSelectTutorSession={setActiveTutorSessionId}
              onSaveTutorSession={(s) => void handleSaveTutorSession(s)}
              onDeleteTutorSession={(id) => void handleDeleteTutorSession(id)}
              onSaveStudyArtifact={(art) => void handleSaveStudyArtifact(art)}
              activeLearningPathId={activeLearningPathId}
              onSelectLearningPath={setActiveLearningPathId}
              onSaveLearningPath={(lp) => void handleSaveLearningPath(lp)}
              onDeleteLearningPath={(id) => void handleDeleteLearningPath(id)}
              imageDraft={imageDraft}
              onImageDraftChange={setImageDraft}
              onSaveGeneratedImages={(recs) => void handleSaveGeneratedImages(recs)}
              onToggleImageSavedToLibrary={(id) => void handleToggleImageSavedToLibrary(id)}
              onDeleteGeneratedImage={(id) => void handleDeleteGeneratedImage(id)}
              activeWorkflow={activeWorkflow}
              onSelectWorkflow={applyWorkflowPresets}
              customization={customization}
              onCustomizationChange={setCustomization}
              videoCustomization={videoCustomization}
              onVideoCustomizationChange={setVideoCustomization}
              onGenerateMedia={() => void handleGenerate()}
              onRetryFailedStage={() => void handleRetryFailedStage()}
              canRetryFailedStage={canRetryFailedStage}
              onCancelGeneration={handleCancelGeneration}
              isGenerating={isGenerating}
              progress={progress}
              errorMessage={errorMessage}
              onDismissError={() => {
                setErrorMessage(null);
                setCanRetryFailedStage(false);
              }}
              currentEpisode={currentEpisode}
              seekRequestSec={seekRequestSec}
              onSeekHandled={() => setSeekRequestSec(null)}
              onUpgradeEpisodeToVideo={(ep) => void handleUpgradeEpisodeToVideo(ep)}
              defaultPlaybackRate={appSettings.defaultPlaybackSpeed}
              onListeningProgress={handleListeningProgress}
              onDownloadRecorded={(id) => void handleMarkDownloaded(id)}
              textFocusSignal={textFocusSignal}
              pdfHighlightSignal={pdfHighlightSignal}
              isAudioPlaying={isAudioPlaying}
              audioCurrentTime={audioCurrentTime}
              audioDuration={audioDuration}
              audioPlaybackRate={audioPlaybackRate}
              audioVolume={audioVolume}
              audioIsMuted={audioIsMuted}
              onToggleAudioPlayPause={handleToggleAudioPlayPause}
              onAudioSeek={handleAudioSeek}
              onAudioSkip={handleAudioSkip}
              onAudioRateChange={setAudioPlaybackRate}
              onAudioVolumeChange={(vol) => {
                setAudioVolume(vol);
                if (vol > 0 && audioIsMuted) setAudioIsMuted(false);
              }}
              onAudioToggleMute={() => setAudioIsMuted((m) => !m)}
              onAddBookmark={handleAddBookmark}
              onDeleteBookmark={handleDeleteBookmark}
              onAddToQueue={handleToggleQueue}
              isCurrentInQueue={
                currentEpisode ? playbackQueueIds.includes(currentEpisode.id) : false
              }
              onOpenFullScreenPlayer={() => setIsFullScreenPlayerOpen(true)}
              onOpenSearch={() => setIsSearchOpen(true)}
              onOpenLibraryTab={(tab) => {
                setLibraryInitialTab(tab);
                setLibraryPreviewArtifactId(null);
                handleNavigate('library');
              }}
              onPlayEpisode={(ep) => void handlePlayEpisode(ep)}
              onNavigate={handleNavigate}
              onConvertTextToPodcast={(text, title) => {
                setSourceText(text);
                setSourceName(title);
                setInputMode('document');
                applyWorkflowPresets('text-audio');
                const podTool = getToolById('text-to-podcast');
                if (podTool) setActiveToolId(podTool.id);
              }}
              onConvertTextToFlashcards={(text, title) => {
                setSourceText(text);
                setSourceName(title);
                const fcTool = getToolById('flashcard-generator');
                if (fcTool) setActiveToolId(fcTool.id);
              }}
              onApplyToolPresets={handleApplyToolPresets}
            />
          )}

          {activeSection === 'create' && (
            <CreateView
              activeWorkflow={activeWorkflow}
              onSelectWorkflow={handleStartWorkflow}
              onLaunchStudyFormat={(fmt) => {
                setStudyInitialFormat(fmt);
                handleNavigate('study-tools');
              }}
              onLaunchContentStudio={() => handleNavigate('content-studio')}
              onLaunchTutorMode={(tMode) => {
                setTutorInitialMode(tMode);
                handleNavigate('tutor');
              }}
              onNavigate={handleNavigate}
              sourceText={sourceText}
              sourceName={sourceName}
              extractedDoc={extractedDoc}
              inputMode={inputMode}
              onInputModeChange={setInputMode}
              productionMode={productionMode}
              onProductionModeChange={setProductionMode}
              onSourceTextChange={handleSourceTextChange}
              onPdfExtracted={handlePdfExtracted}
              onClearSource={handleClearSource}
              customization={customization}
              onCustomizationChange={setCustomization}
              videoCustomization={videoCustomization}
              onVideoCustomizationChange={setVideoCustomization}
              onGenerate={() => void handleGenerate()}
              onRetryFailedStage={() => void handleRetryFailedStage()}
              canRetryFailedStage={canRetryFailedStage}
              onCancelGeneration={handleCancelGeneration}
              isGenerating={isGenerating}
              progress={progress}
              errorMessage={errorMessage}
              onDismissError={() => {
                setErrorMessage(null);
                setCanRetryFailedStage(false);
              }}
              currentEpisode={currentEpisode}
              seekRequestSec={seekRequestSec}
              onSeekHandled={() => setSeekRequestSec(null)}
              onUpgradeToVideo={(ep) => void handleUpgradeEpisodeToVideo(ep)}
              defaultPlaybackRate={appSettings.defaultPlaybackSpeed}
              onListeningProgress={handleListeningProgress}
              onDownloadRecorded={(id) => void handleMarkDownloaded(id)}
              textFocusSignal={textFocusSignal}
              pdfHighlightSignal={pdfHighlightSignal}
              isAudioPlaying={isAudioPlaying}
              audioCurrentTime={audioCurrentTime}
              audioDuration={audioDuration}
              audioPlaybackRate={audioPlaybackRate}
              audioVolume={audioVolume}
              audioIsMuted={audioIsMuted}
              onToggleAudioPlayPause={handleToggleAudioPlayPause}
              onAudioSeek={handleAudioSeek}
              onAudioSkip={handleAudioSkip}
              onAudioRateChange={setAudioPlaybackRate}
              onAudioVolumeChange={(vol) => {
                setAudioVolume(vol);
                if (vol > 0 && audioIsMuted) setAudioIsMuted(false);
              }}
              onAudioToggleMute={() => setAudioIsMuted((m) => !m)}
              onAddBookmark={handleAddBookmark}
              onDeleteBookmark={handleDeleteBookmark}
              onAddToQueue={handleToggleQueue}
              isCurrentInQueue={
                currentEpisode ? playbackQueueIds.includes(currentEpisode.id) : false
              }
              onOpenFullScreenPlayer={() => setIsFullScreenPlayerOpen(true)}
            />
          )}

          {activeSection === 'library' && (
            <LibraryView
              key={`${libraryInitialTab}-${libraryPreviewArtifactId || 'none'}`}
              episodes={episodes}
              studyArtifacts={studyArtifacts}
              uploadedPdfs={uploadedPdfs}
              generatedImages={generatedImages}
              currentEpisodeId={currentEpisodeId}
              queueIds={playbackQueueIds}
              initialTab={libraryInitialTab}
              initialArtifactId={libraryPreviewArtifactId}
              onClearInitialArtifact={() => setLibraryPreviewArtifactId(null)}
              onPlayEpisode={(ep) => void handlePlayEpisode(ep)}
              onAddToQueue={handleToggleQueue}
              onDeleteEpisode={(id) => void handleDeleteEpisode(id)}
              onRenameEpisode={(id, title) => void handleRenameEpisode(id, title)}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onMarkDownloaded={(id) => void handleMarkDownloaded(id)}
              onViewTranscript={(ep) => setTranscriptModalEpisode(ep)}
              onUpdateStudyArtifact={(art) => void handleSaveStudyArtifact(art)}
              onDeleteStudyArtifact={(id) => void handleDeleteStudyArtifact(id)}
              onToggleStudyFavorite={(id) => void handleToggleStudyFavorite(id)}
              onUsePdfInStudio={handleUsePdfInStudio}
              onDeletePdf={(id) => void handleDeletePdf(id)}
              onToggleImageSaved={(id) => void handleToggleImageSavedToLibrary(id)}
              onToggleImageFavorite={(id) => void handleToggleImageFavorite(id)}
              onDeleteImage={(id) => void handleDeleteGeneratedImage(id)}
              onReopenImageInGenerator={handleReopenImageInGenerator}
              onCreateNew={() => handleStartWorkflow('podcast')}
            />
          )}

          {activeSection === 'tutor' && (
            <AiTutorView
              sessions={tutorSessions}
              activeSessionId={activeTutorSessionId}
              initialMode={tutorInitialMode}
              defaultLanguage={appSettings.defaultPodcastLanguage}
              uploadedPdfs={uploadedPdfs}
              activeSourceText={sourceText}
              activeSourceName={sourceName}
              onSelectSession={setActiveTutorSessionId}
              onSaveSession={(s) => void handleSaveTutorSession(s)}
              onDeleteSession={(id) => void handleDeleteTutorSession(id)}
              onConvertTextToPodcast={(text, title) => {
                setSourceText(text);
                setSourceName(title);
                setInputMode('document');
                setProductionMode('podcast');
                handleStartWorkflow('text-audio');
              }}
              onConvertTextToFlashcards={(text, title) => {
                setSourceText(text);
                setSourceName(title);
                setStudyInitialFormat('flashcards');
                handleNavigate('study-tools');
              }}
            />
          )}

          {activeSection === 'study-tools' && (
            <StudyToolsView
              key={studyInitialFormat}
              initialFormat={studyInitialFormat}
              sourceText={sourceText}
              sourceName={sourceName}
              uploadedPdfs={uploadedPdfs}
              defaultLanguage={appSettings.defaultPodcastLanguage}
              artifacts={studyArtifacts}
              onSourceTextChange={handleSourceTextChange}
              onPdfExtracted={handlePdfExtracted}
              onSaveArtifact={(art) => void handleSaveStudyArtifact(art)}
              onOpenTutorWithText={(text, title) => {
                setSourceText(text);
                setSourceName(title);
                setTutorInitialMode('ask-anything');
                handleNavigate('tutor');
              }}
            />
          )}

          {activeSection === 'content-studio' && (
            <ContentStudioView
              sourceText={sourceText}
              sourceName={sourceName}
              uploadedPdfs={uploadedPdfs}
              defaultLanguage={appSettings.defaultPodcastLanguage}
              existingEpisodes={episodes}
              existingArtifacts={studyArtifacts}
              onSourceTextChange={handleSourceTextChange}
              onPdfExtracted={handlePdfExtracted}
              onSaveArtifact={(art) => void handleSaveStudyArtifact(art)}
              onGenerateMediaOutput={handleGenerateMediaFromStudio}
              onOpenArtifact={(art) => {
                setLibraryInitialTab('all');
                setLibraryPreviewArtifactId(art.id);
                handleNavigate('library');
              }}
              onOpenEpisode={(ep) => void handlePlayEpisode(ep)}
            />
          )}

          {activeSection === 'learning-paths' && (
            <LearningPathView
              paths={learningPaths}
              activePathId={activeLearningPathId}
              defaultLanguage={appSettings.defaultPodcastLanguage}
              activeSourceText={sourceText}
              onSelectPath={setActiveLearningPathId}
              onSavePath={(lp) => void handleSaveLearningPath(lp)}
              onDeletePath={(id) => void handleDeleteLearningPath(id)}
              onGeneratePodcastForStage={(text, title) => {
                setSourceText(text);
                setSourceName(title);
                setInputMode('document');
                setProductionMode('podcast');
                handleStartWorkflow('text-audio');
              }}
              onAskTutorForStage={(text, title) => {
                setSourceText(text);
                setSourceName(title);
                setTutorInitialMode('teacher');
                handleNavigate('tutor');
              }}
            />
          )}

          {activeSection === 'explore' && (
            <ExploreView
              selectedCategory={exploreCategory}
              onSelectCategory={setExploreCategory}
              episodes={episodes}
              onLoadTopicInStudio={handleLoadExploreTopic}
              onPlayEpisode={(ep) => void handlePlayEpisode(ep)}
            />
          )}

          {activeSection === 'profile' && (
            <ProfileView
              profile={userProfile}
              onUpdateProfile={setUserProfile}
              settings={appSettings}
              onUpdateSettings={handleUpdateSettings}
              episodes={episodes}
              studyArtifacts={studyArtifacts}
              learningPaths={learningPaths}
              uploadedPdfs={uploadedPdfs}
              generatedImages={generatedImages}
              metrics={learningMetrics}
              onOpenDownloads={() => {
                setLibraryInitialTab('downloads');
                setLibraryPreviewArtifactId(null);
                handleNavigate('library');
              }}
              onClearCache={handleClearCache}
              onSubmitFeedback={(msg) =>
                pushNotification({
                  type: 'update',
                  title: 'Feedback Submitted',
                  message: `Recorded feedback: "${msg.slice(0, 80)}${msg.length > 80 ? '…' : ''}"`,
                })
              }
            />
          )}
        </main>
      </div>

      {/* Persistent Mini Audio Player */}
      {showMiniPlayer && audioEpisode && (
        <MiniAudioPlayer
          episode={audioEpisode}
          isPlaying={isAudioPlaying}
          currentTime={audioCurrentTime}
          duration={audioDuration}
          hasNextInQueue={playbackQueueIds.length > 0}
          onTogglePlayPause={handleToggleAudioPlayPause}
          onPlayNext={handlePlayNextInQueue}
          onOpenFullScreen={() => setIsFullScreenPlayerOpen(true)}
          onDismiss={() => setMiniPlayerDismissed(true)}
        />
      )}

      {/* Full Screen Podcast Player Modal */}
      <FullScreenAudioPlayer
        isOpen={isFullScreenPlayerOpen}
        episode={audioEpisode}
        allEpisodes={episodes.filter((e) => e.mediaType !== 'video')}
        queueIds={playbackQueueIds}
        isPlaying={isAudioPlaying}
        currentTime={audioCurrentTime}
        duration={audioDuration}
        playbackRate={audioPlaybackRate}
        volume={audioVolume}
        isMuted={audioIsMuted}
        onClose={() => setIsFullScreenPlayerOpen(false)}
        onTogglePlayPause={handleToggleAudioPlayPause}
        onSeek={handleAudioSeek}
        onSkip={handleAudioSkip}
        onChangePlaybackRate={setAudioPlaybackRate}
        onChangeVolume={(vol) => {
          setAudioVolume(vol);
          if (vol > 0 && audioIsMuted) setAudioIsMuted(false);
        }}
        onToggleMute={() => setAudioIsMuted((m) => !m)}
        onAddBookmark={handleAddBookmark}
        onDeleteBookmark={handleDeleteBookmark}
        onPlayEpisodeFromQueue={(ep) => {
          autoPlayRequestedRef.current = true;
          setCurrentEpisodeId(ep.id);
        }}
        onRemoveFromQueue={(id) =>
          setPlaybackQueueIds((prev) => prev.filter((qId) => qId !== id))
        }
        onPlayNextInQueue={handlePlayNextInQueue}
        onDownloadRecorded={() =>
          audioEpisode ? void handleMarkDownloaded(audioEpisode.id) : undefined
        }
      />

      {/* Mobile Fixed 5-Tab Bottom Bar */}
      <BottomNavBar
        activeSection={activeSection}
        onNavigate={(sec) => {
          if (sec === 'library') {
            setLibraryInitialTab('all');
            setLibraryPreviewArtifactId(null);
          }
          handleNavigate(sec);
        }}
        libraryCount={episodes.length + studyArtifacts.length + savedImagesCount}
      />

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        episodes={episodes}
        studyArtifacts={studyArtifacts}
        tutorSessions={tutorSessions}
        uploadedPdfs={uploadedPdfs}
        generatedImages={generatedImages}
        onPlayEpisode={(ep) => void handlePlayEpisode(ep)}
        onOpenStudyArtifact={(art) => {
          setLibraryInitialTab('all');
          setLibraryPreviewArtifactId(art.id);
          handleNavigate('library');
        }}
        onOpenTutorSession={(session) => {
          setActiveTutorSessionId(session.id);
          handleNavigate('tutor');
        }}
        onOpenImageStudio={handleReopenImageInGenerator}
        onUsePdf={handleUsePdfInStudio}
        onLoadTopic={(topic) => handleLoadExploreTopic(topic)}
      />

      <NotificationCenterModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onClearAll={() => setNotifications([])}
        onSelectNotification={(n) => {
          setNotifications((prev) =>
            prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
          );
          if (n.episodeId) {
            const found = episodes.find((e) => e.id === n.episodeId);
            if (found) void handlePlayEpisode(found);
          } else if (n.type === 'study-success') {
            setLibraryInitialTab('notes');
            handleNavigate('library');
          }
        }}
      />

      <TranscriptQuickModal
        episode={transcriptModalEpisode}
        onClose={() => setTranscriptModalEpisode(null)}
        onPlay={(ep) => void handlePlayEpisode(ep)}
      />
    </div>
  );
}
