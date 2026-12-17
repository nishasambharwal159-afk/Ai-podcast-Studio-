export type PodcastLanguage = 'english' | 'hindi' | 'hinglish';

export type PodcastStyle =
  | 'educational'
  | 'friendly'
  | 'news'
  | 'storytelling'
  | 'detailed';

export type PodcastSpeed = 'slow' | 'normal' | 'fast';

export type PodcastDuration = 5 | 10 | 15 | 20 | 30 | 60;

export type HostCount = 1 | 2;

export type VoicePreference = 'male' | 'female';

export type InputMode = 'document' | 'questions';

export type ProductionMode = 'podcast' | 'video';

export type MainSection =
  | 'home'
  | 'tools'
  | 'create'
  | 'library'
  | 'tutor'
  | 'profile'
  | 'explore'
  | 'study-tools'
  | 'learning-paths'
  | 'content-studio';

export type CreateWorkflowId =
  | 'podcast'
  | 'pdf-audio'
  | 'text-audio'
  | 'question-podcast'
  | 'conversation'
  | 'video'
  | 'presenter-video'
  | 'whiteboard-video'
  | 'cartoon-video'
  | 'motion-video'
  | 'podcast-video'
  | 'pdf-notes'
  | 'smart-summary'
  | 'mind-map'
  | 'flashcards'
  | 'quiz'
  | 'important-questions'
  | 'content-studio'
  | 'explain-question'
  | 'step-by-step'
  | 'image-solver'
  | 'pdf-question-analysis';

export type LearningCategory =
  | 'History'
  | 'Geography'
  | 'Science'
  | 'Mathematics'
  | 'Technology'
  | 'English'
  | 'General Knowledge';

export type VideoStyle =
  | '2d-animation'
  | '3d-animation'
  | 'whiteboard'
  | 'cartoon'
  | 'motion-graphics'
  | 'realistic';

export type VideoQuality = '480p' | '720p' | '1080p';

export type VideoAspectRatio = '16:9' | '9:16';

export interface PodcastCustomization {
  language: PodcastLanguage;
  durationMinutes: PodcastDuration;
  hosts: HostCount;
  voiceType: VoicePreference;
  speed: PodcastSpeed;
  style: PodcastStyle;
  host1Name?: string;
  host2Name?: string;
}

export interface VideoCustomization {
  style: VideoStyle;
  quality: VideoQuality;
  aspectRatio: VideoAspectRatio;
  showPresenters: boolean;
}

export type SceneVisualKind =
  | 'diagram'
  | 'flowchart'
  | 'timeline'
  | 'map'
  | 'scientific-demo'
  | 'historical-scene'
  | 'definition-card'
  | 'question-step'
  | 'summary-takeaways';

export interface SceneVisualElement {
  label: string;
  detail: string;
  stepNumber?: number;
  emphasis?: 'primary' | 'secondary' | 'accent';
}

export interface VideoScene {
  id: string;
  sceneIndex: number;
  title: string;
  subtitle: string;
  visualKind: SceneVisualKind;
  visualInstruction: string;
  startTimeSec: number;
  endTimeSec: number;
  keywords: string[];
  formulaOrFact?: string;
  definitionTerm?: string;
  definitionText?: string;
  elements: SceneVisualElement[];
  speakerMood: 'explaining' | 'questioning' | 'excited' | 'summarizing';
  accentColor: string;
}

export interface QuestionBreakdown {
  question: string;
  steps: string[];
  finalAnswer: string;
  rememberPoints: string[];
}

export interface TranscriptSegment {
  id: string;
  speaker: 'Host 1' | 'Host 2';
  hostName: string;
  role: 'male' | 'female';
  text: string;
  startTimeSec: number;
  endTimeSec: number;
}

export interface EpisodeBookmark {
  id: string;
  timeSec: number;
  label: string;
  createdAt: string;
}

export interface EpisodeChapter {
  title: string;
  startTimeSec: number;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  summary: string;
  createdAt: string;
  sourceName: string;
  sourceWordCount: number;
  language: PodcastLanguage;
  style: PodcastStyle;
  durationMinutes: PodcastDuration;
  actualDurationSec: number;
  hosts: HostCount;
  voiceType: VoicePreference;
  speed: PodcastSpeed;
  transcript: TranscriptSegment[];
  audioMimeType: string;
  audioBlob?: Blob;
  lastPositionSec?: number;
  mediaType?: ProductionMode;
  inputMode?: InputMode;
  videoCustomization?: VideoCustomization;
  scenes?: VideoScene[];
  questionAnalysis?: QuestionBreakdown[];
  videoMimeType?: string;
  videoBlob?: Blob;
  isFavorite?: boolean;
  isDownloaded?: boolean;
  downloadedAt?: string;
  lastPlayedAt?: string;
  category?: LearningCategory;
  host1Name?: string;
  host2Name?: string;
  bookmarks?: EpisodeBookmark[];
  chapters?: EpisodeChapter[];
}

export interface UploadedPdfRecord {
  id: string;
  fileName: string;
  pageCount: number;
  wordCount: number;
  charCount: number;
  text: string;
  extractionMethod: 'pdf-text' | 'gemini-ocr' | 'pasted';
  uploadedAt: string;
  sizeBytes?: number;
}

export interface StudioNotification {
  id: string;
  type: 'podcast-success' | 'video-success' | 'study-success' | 'error' | 'reminder' | 'update';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  episodeId?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  bio: string;
  avatarUrl: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  uiLanguage: 'english' | 'hindi';
  notificationsEnabled: boolean;
  learningRemindersEnabled?: boolean;
  defaultPodcastLanguage: PodcastLanguage;
  defaultVoice: VoicePreference;
  defaultPlaybackSpeed: number;
  defaultVideoQuality: VideoQuality;
  defaultVideoStyle: VideoStyle;
}

export interface LearningMetrics {
  listeningTimeSec: number;
  learningTimeSec: number;
}

export interface ExploreTopic {
  id: string;
  title: string;
  category: LearningCategory;
  description: string;
  recommendedMode: ProductionMode;
  recommendedInputMode: InputMode;
  estimatedMinutes: PodcastDuration;
  thumbnailUrl?: string;
  sourceText: string;
  isTrending?: boolean;
  isFeatured?: boolean;
}

export interface ExtractedDocument {
  text: string;
  pageCount: number;
  wordCount: number;
  charCount: number;
  fileName: string;
  extractionMethod: 'pdf-text' | 'gemini-ocr' | 'pasted';
  sizeBytes?: number;
}

export type PipelineStageId =
  | 'analyzing'
  | 'scripting'
  | 'synthesizing'
  | 'encoding'
  | 'scenes'
  | 'syncing'
  | 'rendering'
  | 'complete'
  | 'error';

export type FailedPipelineStep = 'podcast' | 'scenes' | 'render';

export interface GenerationProgress {
  stage: PipelineStageId;
  progress: number;
  message: string;
  detail?: string;
  failedStep?: FailedPipelineStep;
}

// ==========================================
// Smart Study Tools & Content Studio Types
// ==========================================

export type StudyFormat =
  | 'notes'
  | 'summary'
  | 'mindmap'
  | 'flashcards'
  | 'quiz'
  | 'revision'
  | 'important-questions';

export interface SmartNotesData {
  overview: string;
  sections: {
    heading: string;
    bullets: string[];
    callout?: string;
  }[];
  keyTerms: {
    term: string;
    definition: string;
  }[];
}

export interface SummaryData {
  length: 'short' | 'medium' | 'detailed';
  shortSummary: string;
  mediumSummary: string;
  detailedSummary: string;
  keyTakeaways: string[];
}

export interface MindMapChildNode {
  title: string;
  detail: string;
}

export interface MindMapBranch {
  id: string;
  title: string;
  color: string;
  summary: string;
  children: MindMapChildNode[];
}

export interface MindMapData {
  centralTopic: string;
  overview: string;
  branches: MindMapBranch[];
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
  topic: string;
  mastered?: boolean;
}

export interface FlashcardsData {
  cards: FlashcardItem[];
}

export interface QuizQuestionItem {
  id: string;
  type: 'mcq' | 'true-false' | 'short';
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface QuizData {
  questions: QuizQuestionItem[];
}

export interface RevisionData {
  oneMinuteRecap: string;
  mustKnowFacts: string[];
  commonMistakes: string[];
  rapidChecklist: string[];
}

export interface ImportantQuestionItem {
  id: string;
  marks: number;
  question: string;
  modelAnswer: string;
  scoringTips: string;
}

export interface ImportantQuestionsData {
  marksTier: 'mixed' | '2' | '5' | '10';
  items: ImportantQuestionItem[];
}

export type StudyArtifactPayload =
  | SmartNotesData
  | SummaryData
  | MindMapData
  | FlashcardsData
  | QuizData
  | RevisionData
  | ImportantQuestionsData;

export interface StudyArtifact {
  id: string;
  format: StudyFormat;
  title: string;
  sourceName: string;
  sourceSnippet: string;
  language: PodcastLanguage;
  createdAt: string;
  lastOpenedAt?: string;
  isFavorite?: boolean;
  category?: LearningCategory;
  data: StudyArtifactPayload;
}

// ==========================================
// AI Study Tutor Types
// ==========================================

export type TutorMode =
  | 'ask-anything'
  | 'teacher'
  | 'difficult-topic'
  | 'step-by-step'
  | 'image-solver'
  | 'pdf-qa';

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode: TutorMode;
  imageDataUrl?: string;
  attachmentName?: string;
  citedContext?: string;
  followUps?: string[];
  timestamp: string;
}

export interface TutorSession {
  id: string;
  title: string;
  language: PodcastLanguage;
  simpleMode: boolean;
  mode: TutorMode;
  documentTitle?: string;
  documentText?: string;
  messages: TutorMessage[];
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// AI Learning Path Types
// ==========================================

export interface LearningPathStep {
  id: string;
  order: number;
  stageType: string;
  title: string;
  summary: string;
  explanation: string;
  keyTerms: { term: string; definition: string }[];
  practicePrompt: string;
  checkQuestion: {
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  };
}

export interface LearningPathRecord {
  id: string;
  subject: string;
  topic: string;
  level: 'beginner' | 'intermediate' | 'exam-prep';
  language: PodcastLanguage;
  title: string;
  overview: string;
  steps: LearningPathStep[];
  completedStepIds: string[];
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// AI Tools Hub & Image Generation Types
// ==========================================

export type ToolCategoryId =
  | 'audio'
  | 'video'
  | 'image'
  | 'study'
  | 'solver'
  | 'productivity';

export type ToolWorkspaceKind =
  | 'podcast-studio'
  | 'video-studio'
  | 'image-generator'
  | 'tts-studio'
  | 'audio-summarizer'
  | 'script-generator'
  | 'podcast-to-video'
  | 'subtitle-generator'
  | 'study-tool'
  | 'tutor-solver'
  | 'productivity-tool'
  | 'learning-path'
  | 'smart-search';

export type ProductivityTransformKind =
  | 'translate'
  | 'grammar'
  | 'rewrite'
  | 'analyze'
  | 'definitions'
  | 'extract-questions'
  | 'audio-summary';

export type ImageStyleId =
  | 'Realistic'
  | 'Anime'
  | '3D'
  | 'Cartoon'
  | 'Digital Art'
  | 'Cinematic'
  | 'Watercolor'
  | 'Oil Painting'
  | 'Sketch'
  | 'Fantasy'
  | 'Minimalist'
  | 'Pixel Art'
  | 'Illustration'
  | 'Poster Design';

export type ImageAspectRatio = '1:1' | '16:9' | '9:16' | '4:3';

export type ImageQualityTier = 'standard' | 'high-1k' | 'ultra-2k';

export type ImageEngineId = 'vector-studio' | 'gemini-raster' | 'openai-images';

export interface GeneratedImageRecord {
  id: string;
  prompt: string;
  negativePrompt?: string;
  style: ImageStyleId;
  aspectRatio: ImageAspectRatio;
  quality: ImageQualityTier;
  engine?: ImageEngineId;
  mimeType: string;
  dataUrl: string;
  modelUsed: string;
  savedToLibrary: boolean;
  isFavorite?: boolean;
  createdAt: string;
  parentImageId?: string;
}

export interface ToolDefinition {
  id: string;
  name: string;
  category: ToolCategoryId;
  shortDescription: string;
  keywords: string[];
  iconKey: string;
  workspaceKind: ToolWorkspaceKind;
  badgeLabel?: string;
  presetWorkflow?: CreateWorkflowId;
  presetStudyFormat?: StudyFormat;
  presetTutorMode?: TutorMode;
  presetTutorPrompt?: string;
  presetTutorTitle?: string;
  presetTransformKind?: ProductivityTransformKind;
  presetImageStyle?: ImageStyleId;
  presetVideoStyle?: VideoStyle;
  presetShowPresenters?: boolean;
}

export interface ToolUsageRecord {
  toolId: string;
  toolName: string;
  category: ToolCategoryId;
  usedAt: string;
  detail?: string;
}

export interface ToolPreferences {
  favoriteToolIds: string[];
  recentToolIds: string[];
  history: ToolUsageRecord[];
}

