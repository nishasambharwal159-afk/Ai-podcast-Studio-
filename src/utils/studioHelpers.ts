import type {
  EpisodeChapter,
  ExploreTopic,
  GeneratedImageRecord,
  LearningCategory,
  LearningMetrics,
  LearningPathRecord,
  PodcastEpisode,
  PodcastLanguage,
  StudyArtifact,
  TutorSession,
  UploadedPdfRecord,
} from '../types/podcast.ts';
import {
  SAMPLE_CHAPTER_TEXT,
  SAMPLE_QUESTION_TEXT,
} from './sampleContent.ts';

export type LibraryTab =
  | 'all'
  | 'podcasts'
  | 'videos'
  | 'images'
  | 'notes'
  | 'mindmaps'
  | 'flashcards'
  | 'quizzes'
  | 'pdfs'
  | 'downloads'
  | 'favorites';

export type LibrarySort = 'newest' | 'oldest' | 'title' | 'recent';

export const LEARNING_CATEGORIES: {
  id: LearningCategory;
  subtitle: string;
  accentGradient: string;
}[] = [
  {
    id: 'History',
    subtitle: 'Civilizations, revolutions & timelines',
    accentGradient: 'from-amber-500/20 to-orange-600/10',
  },
  {
    id: 'Geography',
    subtitle: 'Earth systems, climate & continents',
    accentGradient: 'from-emerald-500/20 to-teal-600/10',
  },
  {
    id: 'Science',
    subtitle: 'Physics, biology & cosmic principles',
    accentGradient: 'from-cyan-500/20 to-blue-600/10',
  },
  {
    id: 'Mathematics',
    subtitle: 'Equations, calculus & problem steps',
    accentGradient: 'from-indigo-500/20 to-violet-600/10',
  },
  {
    id: 'Technology',
    subtitle: 'AI, computing & modern engineering',
    accentGradient: 'from-violet-500/20 to-fuchsia-600/10',
  },
  {
    id: 'English',
    subtitle: 'Literature, rhetoric & clarity',
    accentGradient: 'from-sky-500/20 to-indigo-600/10',
  },
  {
    id: 'General Knowledge',
    subtitle: 'World affairs, economics & society',
    accentGradient: 'from-rose-500/20 to-amber-600/10',
  },
];

export const EXPLORE_SAMPLE_TOPICS: ExploreTopic[] = [
  {
    id: 'exp-science-photosynthesis',
    title: 'How Photosynthesis Powers Life on Earth',
    category: 'Science',
    description:
      'Explore light-dependent reactions, the Calvin Cycle, and chloroplast biology with clear examples.',
    recommendedMode: 'video',
    recommendedInputMode: 'document',
    estimatedMinutes: 5,
    thumbnailUrl: '/src/assets/images/explore_science_cosmos_1797462440698.jpg',
    sourceText: SAMPLE_CHAPTER_TEXT,
    isTrending: true,
    isFeatured: true,
  },
  {
    id: 'exp-science-rockets',
    title: "Newton's Laws & Rocket Propulsion (Exam Questions)",
    category: 'Science',
    description:
      'Step-by-step physics problem breakdown explaining thrust in deep space and F = m × a calculations.',
    recommendedMode: 'video',
    recommendedInputMode: 'questions',
    estimatedMinutes: 5,
    thumbnailUrl: '/src/assets/images/feature_animated_video_1797462440455.jpg',
    sourceText: SAMPLE_QUESTION_TEXT,
    isTrending: true,
    isFeatured: true,
  },
  {
    id: 'exp-history-silk-road',
    title: 'The Silk Road: Ideas, Trade & Cultural Exchange',
    category: 'History',
    description:
      'Trace how overland caravan routes connected Chang’an to the Mediterranean, transforming paper, astronomy, and trade.',
    recommendedMode: 'podcast',
    recommendedInputMode: 'document',
    estimatedMinutes: 10,
    thumbnailUrl: '/src/assets/images/explore_history_archive_1797462440548.jpg',
    isTrending: true,
    isFeatured: true,
    sourceText: `Chapter: The Silk Road Network and Cultural Synthesis

For more than fifteen centuries, the Silk Road functioned not as a single highway, but as a shifting web of oasis towns, mountain passes, and maritime corridors stretching from East Asia to the Mediterranean basin.

1. Beyond Silk: What Actually Moved Along the Routes
Although fine Chinese silk gave the network its modern name, merchants carried glassware from Rome, spices from India, jade from Khotan, and horses from Central Asian steppes. Paper-making techniques traveled westward from China through Samarkand into the Islamic world and Europe, accelerating scholarship and record-keeping everywhere they arrived.

2. Oasis Cities as Centers of Learning
Cities like Dunhuang, Kashgar, Samarkand, and Bukhara thrived as multilingual crossroads. Translators, astronomers, and physicians gathered in courts and libraries, preserving and comparing mathematical treatises, medicinal plants, and navigational instruments such as the brass astrolabe.

3. Historical Legacy
The exchange of crops, printing technologies, and astronomical tables demonstrates that pre-modern regions were deeply interconnected long before ocean steamships or digital networks.`,
  },
  {
    id: 'exp-geo-monsoon',
    title: 'Indian Monsoon System & Atmospheric Pressure Belts',
    category: 'Geography',
    description:
      'Understand differential land-sea heating, the ITCZ shift, and seasonal rainfall patterns across South Asia.',
    recommendedMode: 'video',
    recommendedInputMode: 'document',
    estimatedMinutes: 5,
    isTrending: true,
    sourceText: `Geography Lesson: Understanding the Monsoon Winds

A monsoon is a seasonal reversal of prevailing winds caused by differences in how rapidly land and ocean absorb and release solar heat.

1. Differential Heating of Land and Water
During late spring and early summer, vast landmasses across northern India and the Tibetan Plateau warm far more quickly than the surrounding Indian Ocean. Warm air rises over the continent, creating a broad low-pressure zone. Meanwhile, relatively cooler ocean surfaces maintain higher atmospheric pressure.

2. Moisture-Laden Southwest Flow
Air flows from high pressure over the Indian Ocean toward low pressure over the subcontinent. Because the Coriolis effect deflects Southern Hemisphere trade winds rightward once they cross the equator, these winds arrive across the Arabian Sea and Bay of Bengal as warm, moisture-rich southwest monsoon currents.

3. Orographic Rainfall and Retreat
When humid air meets mountain barriers like the Western Ghats and the Himalayas, it rises, cools, and condenses into heavy seasonal rains vital for agriculture and river basins. In autumn, as land cools faster than water, winds reverse toward the sea as the retreating northeast monsoon.`,
  },
  {
    id: 'exp-math-quadratics',
    title: 'Quadratic Equations & Completing the Square (Step-by-Step)',
    category: 'Mathematics',
    description:
      'Solve real exam-style quadratic equations visually using vertex form, discriminant checks, and geometric intuition.',
    recommendedMode: 'video',
    recommendedInputMode: 'questions',
    estimatedMinutes: 5,
    sourceText: `Question 1: Solve the quadratic equation 2x^2 - 12x + 10 = 0 using both factoring and the quadratic formula, and explain what the discriminant tells us about the roots.

Question 2: A rectangular garden has a length that is 4 meters longer than its width, and its total area is 60 square meters. Set up a quadratic equation and find the exact dimensions step by step.`,
  },
  {
    id: 'exp-tech-transformers',
    title: 'How Attention & Neural Networks Process Language',
    category: 'Technology',
    description:
      'Demystify tokens, embeddings, and self-attention so students grasp modern AI models intuitively.',
    recommendedMode: 'podcast',
    recommendedInputMode: 'document',
    estimatedMinutes: 10,
    thumbnailUrl: '/src/assets/images/hero_learning_studio_1797462439074.jpg',
    isFeatured: true,
    sourceText: `Technology Explainer: Inside Neural Language Understanding

Modern language systems turn human sentences into numerical geometry before predicting useful explanations, translations, or summaries.

1. Tokenization and Vector Embeddings
First, text is split into sub-word tokens. Each token maps to a high-dimensional coordinate vector where words used in similar contexts cluster close together in semantic space.

2. Why Context Changes Meaning
Consider the word "bank" in "river bank" versus "bank account." Static word lists fail here. Self-attention layers let every token compare itself against neighboring tokens in the same passage, updating its representation based on surrounding clues.

3. Parallel Attention Heads
Multiple attention heads run side by side—one head may track grammar agreement, another tracks pronoun references across paragraphs, and another links cause to effect. Stacked together, these layers capture long-range reasoning across chapters and documents.`,
  },
  {
    id: 'exp-english-rhetoric',
    title: 'Mastering Clear Persuasive Writing & Active Voice',
    category: 'English',
    description:
      'Learn ethos, pathos, logos, paragraph rhythm, and how to turn dense essays into crisp spoken narratives.',
    recommendedMode: 'podcast',
    recommendedInputMode: 'document',
    estimatedMinutes: 5,
    sourceText: `English Composition Guide: Clarity, Structure, and Persuasion

Strong writing respects the reader's attention by pairing concrete evidence with clean sentence architecture.

1. Active Voice vs. Passive Constructions
Saying "The research team measured three variables" identifies an actor and moves the sentence forward briskly, whereas passive constructions often obscure responsibility unless the result itself is the true subject.

2. Aristotle's Rhetorical Triangle in Modern Essays
Effective arguments balance credibility (ethos), logical structure with verifiable evidence (logos), and human resonance (pathos).

3. Paragraph Unity and Transitions
Open each paragraph with a clear claim sentence, illustrate it with one specific example rather than vague generalities, and bridge naturally to the next idea.`,
  },
  {
    id: 'exp-gk-circular-economy',
    title: 'Circular Economy & Renewable Energy Grids',
    category: 'General Knowledge',
    description:
      'How modern cities redesign materials, battery storage, and solar microgrids to cut waste and boost resilience.',
    recommendedMode: 'podcast',
    recommendedInputMode: 'document',
    estimatedMinutes: 10,
    sourceText: `General Knowledge Briefing: The Circular Economy and Clean Grids

Unlike traditional linear manufacturing—extract, manufacture, use, discard—a circular economy designs products for repair, component recovery, and continuous reuse.

1. Repairability and Material Recovery
Modular electronics allow batteries, screens, and memory boards to be swapped individually, cutting rare-earth mining demand and electronic waste.

2. Balancing Solar and Wind Power
Because sunlight peaks at midday while household demand peaks in the evening, grid-scale lithium-iron-phosphate batteries, pumped hydro reservoirs, and smart demand-response meters store surplus clean electricity and release it smoothly after sunset.`,
  },
];

export function getTimeGreeting(hour: number, name?: string): string {
  const cleanName = (name || '').trim().split(/\s+/)[0];
  let prefix = 'Good evening';
  if (hour >= 4 && hour < 12) {
    prefix = 'Good morning';
  } else if (hour >= 12 && hour < 17) {
    prefix = 'Good afternoon';
  }
  return cleanName ? `${prefix}, ${cleanName}` : prefix;
}

export function getEpisodeContinueProgressPct(
  episode: PodcastEpisode,
  savedPosSec?: number
): number {
  const duration = Math.max(episode.actualDurationSec || 0, 1);
  const pos = savedPosSec ?? episode.lastPositionSec ?? 0;
  if (pos <= 0) return 0;
  return Math.min(100, Math.max(2, Math.round((pos / duration) * 100)));
}

export function deriveEpisodeChapters(episode: PodcastEpisode): EpisodeChapter[] {
  if (episode.chapters && episode.chapters.length > 0) {
    return episode.chapters;
  }
  if (episode.scenes && episode.scenes.length > 0) {
    return episode.scenes.map((scene) => ({
      title: scene.title,
      startTimeSec: scene.startTimeSec,
    }));
  }
  const transcript = episode.transcript || [];
  if (transcript.length === 0) return [];
  if (transcript.length <= 4) {
    return transcript.map((seg, i) => ({
      title:
        i === 0
          ? 'Introduction'
          : i === transcript.length - 1
            ? 'Key Takeaways'
            : `Part ${i + 1}: ${seg.text.slice(0, 38).trim()}${seg.text.length > 38 ? '…' : ''}`,
      startTimeSec: seg.startTimeSec,
    }));
  }
  const step = Math.max(1, Math.floor(transcript.length / 4));
  const chapters: EpisodeChapter[] = [];
  const labels = ['Introduction & Hook', 'Core Concepts', 'Deep Dive & Examples', 'Summary & Recap'];
  for (let idx = 0; idx < 4; idx++) {
    const segIdx = Math.min(transcript.length - 1, idx * step);
    const seg = transcript[segIdx];
    chapters.push({
      title: labels[idx] || `Chapter ${idx + 1}`,
      startTimeSec: seg.startTimeSec,
    });
  }
  return chapters;
}

function sortByOption<T extends { createdAt: string; title: string }>(
  items: T[],
  sort: LibrarySort,
  getRecentDate?: (item: T) => string | undefined
): T[] {
  const copy = [...items];
  if (sort === 'title') {
    return copy.sort((a, b) => a.title.localeCompare(b.title));
  }
  if (sort === 'oldest') {
    return copy.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }
  if (sort === 'recent' && getRecentDate) {
    return copy.sort((a, b) => {
      const aTime = new Date(getRecentDate(a) || a.createdAt).getTime();
      const bTime = new Date(getRecentDate(b) || b.createdAt).getTime();
      return bTime - aTime;
    });
  }
  return copy.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function filterLibraryEpisodes(
  episodes: PodcastEpisode[],
  options: {
    tab: LibraryTab;
    searchQuery: string;
    language: 'all' | PodcastLanguage;
    sort?: LibrarySort;
  }
): PodcastEpisode[] {
  if (
    options.tab === 'pdfs' ||
    options.tab === 'images' ||
    options.tab === 'notes' ||
    options.tab === 'mindmaps' ||
    options.tab === 'flashcards' ||
    options.tab === 'quizzes'
  ) {
    return [];
  }
  const q = options.searchQuery.trim().toLowerCase();
  const filtered = episodes.filter((ep) => {
    if (options.tab === 'podcasts' && ep.mediaType === 'video') return false;
    if (options.tab === 'videos' && ep.mediaType !== 'video') return false;
    if (options.tab === 'favorites' && !ep.isFavorite) return false;
    if (options.tab === 'downloads' && !ep.isDownloaded) return false;
    if (options.language !== 'all' && ep.language !== options.language) return false;
    if (!q) return true;
    return (
      ep.title.toLowerCase().includes(q) ||
      ep.summary.toLowerCase().includes(q) ||
      ep.sourceName.toLowerCase().includes(q) ||
      ep.language.toLowerCase().includes(q) ||
      (ep.category || '').toLowerCase().includes(q)
    );
  });

  return sortByOption(filtered, options.sort || 'newest', (ep) => ep.lastPlayedAt);
}

export function filterStudyArtifacts(
  artifacts: StudyArtifact[],
  options: {
    tab: LibraryTab;
    searchQuery: string;
    language: 'all' | PodcastLanguage;
    sort?: LibrarySort;
  }
): StudyArtifact[] {
  if (
    options.tab === 'podcasts' ||
    options.tab === 'videos' ||
    options.tab === 'images' ||
    options.tab === 'pdfs' ||
    options.tab === 'downloads'
  ) {
    return [];
  }
  const q = options.searchQuery.trim().toLowerCase();
  const filtered = artifacts.filter((item) => {
    if (options.tab === 'notes' && item.format !== 'notes' && item.format !== 'summary' && item.format !== 'revision' && item.format !== 'important-questions') {
      return false;
    }
    if (options.tab === 'mindmaps' && item.format !== 'mindmap') return false;
    if (options.tab === 'flashcards' && item.format !== 'flashcards') return false;
    if (options.tab === 'quizzes' && item.format !== 'quiz') return false;
    if (options.tab === 'favorites' && !item.isFavorite) return false;
    if (options.language !== 'all' && item.language !== options.language) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.sourceName.toLowerCase().includes(q) ||
      item.sourceSnippet.toLowerCase().includes(q) ||
      item.format.toLowerCase().includes(q)
    );
  });

  return sortByOption(filtered, options.sort || 'newest', (item) => item.lastOpenedAt);
}

export function filterUploadedPdfs(
  pdfs: UploadedPdfRecord[],
  searchQuery: string
): UploadedPdfRecord[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return pdfs;
  return pdfs.filter(
    (pdf) =>
      pdf.fileName.toLowerCase().includes(q) ||
      pdf.text.toLowerCase().includes(q)
  );
}

export interface GlobalSearchResults {
  podcasts: PodcastEpisode[];
  videos: PodcastEpisode[];
  images: GeneratedImageRecord[];
  studyNotesAndMaps: StudyArtifact[];
  studyCardsAndQuizzes: StudyArtifact[];
  pdfs: UploadedPdfRecord[];
  tutorSessions: TutorSession[];
  topics: ExploreTopic[];
}

export function searchStudioContent(params: {
  query: string;
  episodes: PodcastEpisode[];
  pdfs: UploadedPdfRecord[];
  images?: GeneratedImageRecord[];
  studyArtifacts?: StudyArtifact[];
  tutorSessions?: TutorSession[];
  topics?: ExploreTopic[];
}): GlobalSearchResults {
  const q = params.query.trim().toLowerCase();
  const topics = params.topics || EXPLORE_SAMPLE_TOPICS;
  const artifacts = params.studyArtifacts || [];
  const sessions = params.tutorSessions || [];
  const images = (params.images || []).filter((img) => img.savedToLibrary);

  const isNotesOrMap = (a: StudyArtifact) =>
    a.format === 'notes' ||
    a.format === 'summary' ||
    a.format === 'mindmap' ||
    a.format === 'revision' ||
    a.format === 'important-questions';

  const isCardsOrQuiz = (a: StudyArtifact) =>
    a.format === 'flashcards' || a.format === 'quiz';

  if (!q) {
    return {
      podcasts: params.episodes.filter((e) => e.mediaType !== 'video').slice(0, 4),
      videos: params.episodes.filter((e) => e.mediaType === 'video').slice(0, 4),
      images: images.slice(0, 4),
      studyNotesAndMaps: artifacts.filter(isNotesOrMap).slice(0, 4),
      studyCardsAndQuizzes: artifacts.filter(isCardsOrQuiz).slice(0, 4),
      pdfs: params.pdfs.slice(0, 4),
      tutorSessions: sessions.slice(0, 4),
      topics: topics.slice(0, 4),
    };
  }

  const matchesEp = (ep: PodcastEpisode) =>
    ep.title.toLowerCase().includes(q) ||
    ep.summary.toLowerCase().includes(q) ||
    ep.sourceName.toLowerCase().includes(q) ||
    ep.language.toLowerCase().includes(q) ||
    ep.transcript.some((t) => t.text.toLowerCase().includes(q));

  const matchesArtifact = (a: StudyArtifact) =>
    a.title.toLowerCase().includes(q) ||
    a.sourceName.toLowerCase().includes(q) ||
    a.sourceSnippet.toLowerCase().includes(q) ||
    a.format.toLowerCase().includes(q);

  const matchesTutor = (s: TutorSession) =>
    s.title.toLowerCase().includes(q) ||
    (s.documentTitle || '').toLowerCase().includes(q) ||
    s.messages.some((m) => m.text.toLowerCase().includes(q));

  const matchesImage = (img: GeneratedImageRecord) =>
    img.prompt.toLowerCase().includes(q) ||
    img.style.toLowerCase().includes(q) ||
    img.aspectRatio.toLowerCase().includes(q);

  return {
    podcasts: params.episodes.filter((e) => e.mediaType !== 'video' && matchesEp(e)),
    videos: params.episodes.filter((e) => e.mediaType === 'video' && matchesEp(e)),
    images: images.filter(matchesImage),
    studyNotesAndMaps: artifacts.filter((a) => isNotesOrMap(a) && matchesArtifact(a)),
    studyCardsAndQuizzes: artifacts.filter((a) => isCardsOrQuiz(a) && matchesArtifact(a)),
    pdfs: filterUploadedPdfs(params.pdfs, q),
    tutorSessions: sessions.filter(matchesTutor),
    topics: topics.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    ),
  };
}

export interface ComputedLibraryStats {
  totalPodcasts: number;
  totalVideos: number;
  totalImages: number;
  totalPdfs: number;
  totalStudyItems: number;
  completedPathSteps: number;
  totalDownloads: number;
  totalFavorites: number;
  audioBytes: number;
  videoBytes: number;
  imageBytes: number;
  pdfBytes: number;
  studyBytes: number;
  totalStorageBytes: number;
  totalListeningSec: number;
  totalLearningSec: number;
}

export function computeLibraryStats(params: {
  episodes: PodcastEpisode[];
  pdfs: UploadedPdfRecord[];
  images?: GeneratedImageRecord[];
  studyArtifacts?: StudyArtifact[];
  learningPaths?: LearningPathRecord[];
  metrics: LearningMetrics;
}): ComputedLibraryStats {
  let totalPodcasts = 0;
  let totalVideos = 0;
  let totalDownloads = 0;
  let totalFavorites = 0;
  let audioBytes = 0;
  let videoBytes = 0;
  let generatedAudioSec = 0;
  let generatedVideoSec = 0;

  for (const ep of params.episodes) {
    if (ep.mediaType === 'video') {
      totalVideos += 1;
      generatedVideoSec += ep.actualDurationSec || 0;
    } else {
      totalPodcasts += 1;
      generatedAudioSec += ep.actualDurationSec || 0;
    }
    if (ep.isDownloaded) totalDownloads += 1;
    if (ep.isFavorite) totalFavorites += 1;
    audioBytes += ep.audioBlob?.size || 0;
    videoBytes += ep.videoBlob?.size || 0;
  }

  let pdfBytes = 0;
  for (const pdf of params.pdfs) {
    pdfBytes += pdf.sizeBytes || pdf.text.length;
  }

  const artifacts = params.studyArtifacts || [];
  let studyBytes = 0;
  for (const artifact of artifacts) {
    if (artifact.isFavorite) totalFavorites += 1;
    studyBytes += JSON.stringify(artifact.data || {}).length;
  }

  const savedImages = (params.images || []).filter((img) => img.savedToLibrary);
  let imageBytes = 0;
  for (const img of savedImages) {
    if (img.isFavorite) totalFavorites += 1;
    imageBytes += Math.round((img.dataUrl?.length || 0) * 0.75);
  }

  const completedPathSteps = (params.learningPaths || []).reduce(
    (sum, lp) => sum + lp.completedStepIds.length,
    0
  );

  return {
    totalPodcasts,
    totalVideos,
    totalImages: savedImages.length,
    totalPdfs: params.pdfs.length,
    totalStudyItems: artifacts.length,
    completedPathSteps,
    totalDownloads,
    totalFavorites,
    audioBytes,
    videoBytes,
    imageBytes,
    pdfBytes,
    studyBytes,
    totalStorageBytes: audioBytes + videoBytes + imageBytes + pdfBytes + studyBytes,
    totalListeningSec: Math.max(params.metrics.listeningTimeSec, Math.round(generatedAudioSec * 0.25)),
    totalLearningSec: Math.max(
      params.metrics.learningTimeSec,
      Math.round((generatedAudioSec + generatedVideoSec) * 0.25)
    ),
  };
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.0 MB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
