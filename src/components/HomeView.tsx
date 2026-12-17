import { useState } from 'react';
import {
  Atom,
  BookOpen,
  Bot,
  Compass,
  Cpu,
  Download,
  FileText,
  FileUp,
  Film,
  FolderKanban,
  Globe2,
  Heart,
  HelpCircle,
  Landmark,
  Layers,
  LayoutGrid,
  Mic2,
  Play,
  Plus,
  Route,
  Sigma,
  Sparkles,
} from 'lucide-react';
import type {
  CreateWorkflowId,
  LearningCategory,
  LearningPathRecord,
  MainSection,
  PodcastEpisode,
  StudyArtifact,
  StudyFormat,
  UserProfile,
} from '../types/podcast.ts';
import { formatTimecode, sanitizeFileName } from '../utils/podcastUtils.ts';
import { getPlaybackPosition } from '../utils/podcastStorage.ts';
import {
  getEpisodeContinueProgressPct,
  getTimeGreeting,
  LEARNING_CATEGORIES,
} from '../utils/studioHelpers.ts';

interface HomeViewProps {
  profile: UserProfile;
  episodes: PodcastEpisode[];
  studyArtifacts: StudyArtifact[];
  learningPaths: LearningPathRecord[];
  onNavigate: (section: MainSection) => void;
  onStartWorkflow: (workflow: CreateWorkflowId) => void;
  onOpenExploreCategory: (category: LearningCategory) => void;
  onPlayEpisode: (episode: PodcastEpisode) => void;
  onToggleFavorite: (episodeId: string) => void;
  onMarkDownloaded: (episodeId: string) => void;
  onOpenStudyArtifact: (artifact: StudyArtifact) => void;
  onOpenStudyFormat: (format: StudyFormat) => void;
  onOpenLearningPath: (pathId: string) => void;
}

const QUICK_ACTIONS: {
  id: CreateWorkflowId;
  title: string;
  subtitle: string;
  icon: typeof FileUp;
  gradient: string;
  iconColor: string;
}[] = [
  {
    id: 'podcast',
    title: 'Create Podcast',
    subtitle: '2-host natural audio',
    icon: Mic2,
    gradient: 'from-violet-500/20 via-purple-500/10 to-transparent',
    iconColor: 'text-violet-500 dark:text-violet-300',
  },
  {
    id: 'video',
    title: 'Generate AI Video',
    subtitle: 'Synced visual scenes',
    icon: Film,
    gradient: 'from-cyan-500/20 via-blue-500/10 to-transparent',
    iconColor: 'text-cyan-500 dark:text-cyan-300',
  },
  {
    id: 'pdf-audio',
    title: 'Upload PDF',
    subtitle: 'Books, notes & papers',
    icon: FileUp,
    gradient: 'from-rose-500/20 via-orange-500/10 to-transparent',
    iconColor: 'text-rose-500 dark:text-rose-300',
  },
  {
    id: 'explain-question',
    title: 'Ask a Question',
    subtitle: 'Step-by-step AI Tutor',
    icon: HelpCircle,
    gradient: 'from-emerald-500/20 via-teal-500/10 to-transparent',
    iconColor: 'text-emerald-500 dark:text-emerald-300',
  },
];

const CATEGORY_ICONS: Record<LearningCategory, typeof Atom> = {
  History: Landmark,
  Geography: Globe2,
  Science: Atom,
  Mathematics: Sigma,
  Technology: Cpu,
  English: BookOpen,
  'General Knowledge': Compass,
};

const HERO_WAVE_BARS = [24, 42, 68, 92, 56, 84, 96, 62, 78, 44];

export function HomeView({
  profile,
  episodes,
  studyArtifacts,
  learningPaths,
  onNavigate,
  onStartWorkflow,
  onOpenExploreCategory,
  onPlayEpisode,
  onToggleFavorite,
  onMarkDownloaded,
  onOpenStudyArtifact,
  onOpenStudyFormat,
  onOpenLearningPath,
}: HomeViewProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const greeting = getTimeGreeting(new Date().getHours(), profile.name);

  const continueEpisodes = [...episodes]
    .sort((a, b) => {
      const aPos = getPlaybackPosition(a.id);
      const bPos = getPlaybackPosition(b.id);
      if ((aPos > 1) !== (bPos > 1)) return aPos > 1 ? -1 : 1;
      const aTime = new Date(a.lastPlayedAt || a.createdAt).getTime();
      const bTime = new Date(b.lastPlayedAt || b.createdAt).getTime();
      return bTime - aTime;
    })
    .slice(0, 2);

  const activePath = learningPaths[0] || null;
  const recentEpisodes = episodes.slice(0, 4);
  const recentStudy = studyArtifacts.slice(0, 4);

  function handleDownloadEpisode(ep: PodcastEpisode) {
    const isVideo = ep.mediaType === 'video' && ep.videoBlob;
    const blob = isVideo ? ep.videoBlob : ep.audioBlob;
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(ep.title)}.${isVideo ? 'mp4' : 'mp3'}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onMarkDownloaded(ep.id);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Greeting Header Strip */}
      <section aria-label="Personalized greeting" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-cyan-300">
            {greeting}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Your AI Learning Platform
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('tools')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs sm:text-sm font-semibold text-indigo-700 dark:text-cyan-200 hover:border-cyan-400 transition-colors"
          >
            <LayoutGrid className="h-4 w-4 text-indigo-500 dark:text-cyan-300" />
            <span>Explore AI Tools</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tutor')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172A] px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-cyan-500/50 transition-colors"
          >
            <Bot className="h-4 w-4 text-cyan-500" />
            <span>Ask AI Tutor</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('content-studio')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172A] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-400/50 transition-colors"
          >
            <Layers className="h-4 w-4 text-violet-500" />
            <span>Content Studio</span>
          </button>
        </div>
      </section>

      {/* Hero Banner */}
      <section
        aria-label="Featured platform hero"
        className="relative overflow-hidden rounded-3xl border border-indigo-200/70 dark:border-indigo-500/25 bg-gradient-to-br from-[#EEF2FF] via-[#F8FAFC] to-[#ECFEFF] dark:from-[#121933] dark:via-[#0D1326] dark:to-[#0A1E33] p-5 sm:p-8 lg:p-10 shadow-xl shadow-indigo-950/5 dark:shadow-black/35"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-gradient-to-br from-violet-500/20 via-blue-500/15 to-cyan-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-gradient-to-tr from-indigo-500/15 to-cyan-500/15 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-3 rounded-xl border border-indigo-200/80 dark:border-cyan-500/20 bg-white/75 dark:bg-[#17213B]/75 backdrop-blur-md px-3.5 py-2">
              <div aria-hidden="true" className="flex h-4 items-center gap-1">
                {HERO_WAVE_BARS.slice(0, 6).map((h, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-gradient-to-t from-violet-600 via-blue-500 to-cyan-400 animate-studio-eq"
                    style={{
                      height: `${Math.max(8, Math.round(h * 0.18))}px`,
                      animationDelay: `${i * 80}ms`,
                    }}
                  />
                ))}
              </div>
              <span className="text-xs font-semibold text-slate-700 dark:text-cyan-200">
                Podcasts · Animated Videos · AI Tutor · Study Material
              </span>
            </div>

            <div className="space-y-3 max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight leading-[1.1] text-slate-900 dark:text-white [text-wrap:balance]">
                Learn Anything. Understand Everything.
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                Turn your documents, questions and ideas into intelligent learning experiences.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onStartWorkflow('podcast')}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-6 py-3 text-sm sm:text-base font-semibold text-white shadow-lg shadow-indigo-600/25 hover:opacity-95 active:scale-[0.98] transition-all"
              >
                <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
                <span>Start Learning</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('study-tools')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-[#131B31]/85 backdrop-blur-md px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-cyan-400/60 transition-colors"
              >
                <FolderKanban className="h-4 w-4 text-cyan-500" />
                <span>Smart Study Tools</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-[#0B1120] aspect-[16/10] shadow-2xl">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/hero_learning_studio_1797462439074.jpg"
                  alt="AI Podcast Studio workspace"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-indigo-900 via-blue-900 to-cyan-900 flex items-center justify-center">
                  <Mic2 className="h-14 w-14 text-cyan-300" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#070A14]/85 via-transparent to-transparent"
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-slate-950/70 backdrop-blur-md px-3.5 py-2.5 text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/src/assets/images/host_male_avatar_1797421989748.jpg"
                    alt="Host Rajesh"
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover border border-cyan-400/50"
                  />
                  <img
                    src="/src/assets/images/host_female_avatar_1797421987672.jpg"
                    alt="Host Ananya"
                    referrerPolicy="no-referrer"
                    className="-ml-3 h-7 w-7 rounded-full object-cover border border-violet-400/50"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">Custom AI Hosts &amp; Visual Studio</p>
                    <p className="text-[11px] text-slate-300 truncate">
                      English · Hindi · Hinglish
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section aria-label="Quick studio actions" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Quick Actions
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="text-xs sm:text-sm font-medium text-indigo-600 dark:text-cyan-300 hover:underline"
          >
            All Create Workflows
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() =>
                  action.id === 'explain-question'
                    ? onNavigate('tutor')
                    : onStartWorkflow(action.id)
                }
                className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/60 dark:hover:border-cyan-400/50 active:scale-[0.98] min-h-[112px] flex flex-col justify-between"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${action.gradient} opacity-75 group-hover:opacity-100 transition-opacity`}
                />
                <span className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#151D35] border border-slate-200/80 dark:border-slate-700/60">
                  <Icon className={`h-5 w-5 ${action.iconColor}`} />
                </span>
                <div className="relative pt-3 space-y-0.5">
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">
                    {action.title}
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    {action.subtitle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Continue Learning */}
      <section aria-label="Continue learning" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Continue Learning
          </h2>
          {episodes.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="text-xs sm:text-sm font-medium text-indigo-600 dark:text-cyan-300 hover:underline"
            >
              Open Library
            </button>
          )}
        </div>

        {continueEpisodes.length === 0 && !activePath ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-6 flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <img
                src="/src/assets/images/podcast_studio_cover_1797421988643.jpg"
                alt="AI Podcast Studio Cover"
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
              />
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Start your first lesson or study path
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-lg">
                  Generate a podcast, animated video, flashcards, or 7-stage learning roadmap—everything saves here automatically.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStartWorkflow('podcast')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:opacity-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Create Now</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {continueEpisodes.map((ep) => {
              const savedPos = getPlaybackPosition(ep.id);
              const pct = getEpisodeContinueProgressPct(ep, savedPos);
              const isVideo = ep.mediaType === 'video';
              return (
                <article
                  key={ep.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 hover:border-indigo-400/60 dark:hover:border-cyan-500/40 transition-colors"
                >
                  <div className="relative h-24 w-full sm:w-28 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                    <img
                      src={
                        isVideo
                          ? '/src/assets/images/feature_animated_video_1797462440455.jpg'
                          : '/src/assets/images/feature_podcast_waves_1797462439148.jpg'
                      }
                      alt={ep.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white tabular-nums">
                      {formatTimecode(ep.actualDurationSec)}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="space-y-0.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        {isVideo ? 'Animated Video' : 'Podcast'} · {ep.language}
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                        {ep.title}
                      </h3>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                        <span>{pct > 0 ? `${pct}% completed` : 'Ready to play'}</span>
                        <span>{formatTimecode(ep.actualDurationSec)}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onPlayEpisode(ep)}
                      className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{isVideo ? 'Continue Watching' : 'Resume Listening'}</span>
                    </button>
                  </div>
                </article>
              );
            })}

            {activePath && (
              <article className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 hover:border-cyan-500/40 transition-colors">
                <div className="relative h-24 w-full sm:w-28 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                  <img
                    src="/src/assets/images/learning_path_roadmap_1797465285198.jpg"
                    alt={activePath.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div>
                    <p className="text-xs text-cyan-600 dark:text-cyan-300 font-medium">
                      Learning Path · {activePath.subject}
                    </p>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                      {activePath.title}
                    </h3>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                      <span>
                        {activePath.completedStepIds.length} / {activePath.steps.length} stages completed
                      </span>
                      <span>
                        {Math.round(
                          (activePath.completedStepIds.length / Math.max(activePath.steps.length, 1)) * 100
                        )}
                        %
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400"
                        style={{
                          width: `${Math.max(
                            6,
                            Math.round(
                              (activePath.completedStepIds.length / Math.max(activePath.steps.length, 1)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLearningPath(activePath.id)}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 transition-colors"
                  >
                    <Route className="h-3.5 w-3.5" />
                    <span>Continue Path</span>
                  </button>
                </div>
              </article>
            )}
          </div>
        )}
      </section>

      {/* Featured Platform Tools */}
      <section aria-label="Featured AI learning tools" className="space-y-4">
        <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
          Featured Learning Tools
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('tutor')}
            className="group rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] overflow-hidden text-left hover:border-cyan-400/50 transition-all flex flex-col"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-950">
              <img
                src="/src/assets/images/tutor_ai_companion_1797465284935.jpg"
                alt="AI Study Tutor companion"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <div className="p-4 space-y-1 flex-1">
              <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">
                Interactive Q&amp;A
              </span>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                AI Study Tutor
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                Ask doubts, solve step-by-step math &amp; science problems, upload question photos, or quiz your PDFs.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('content-studio')}
            className="group rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] overflow-hidden text-left hover:border-violet-400/50 transition-all flex flex-col"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-950">
              <img
                src="/src/assets/images/feature_animated_video_1797462440455.jpg"
                alt="AI Content Studio multi-output generation"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <div className="p-4 space-y-1 flex-1">
              <span className="text-xs font-semibold text-violet-600 dark:text-violet-300">
                All-in-One Pipeline
              </span>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                AI Content Studio
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                Upload 1 PDF and simultaneously generate Podcast, Video, Notes, Mind Map, Flashcards &amp; Quiz.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenStudyFormat('mindmap')}
            className="group rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] overflow-hidden text-left hover:border-indigo-400/50 transition-all flex flex-col"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-950">
              <img
                src="/src/assets/images/study_tools_desk_1797465286545.jpg"
                alt="Smart Study Tools desk"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <div className="p-4 space-y-1 flex-1">
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                7 Study Generators
              </span>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Smart Study Tools
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                Structured notes, multi-depth summaries, visual mind maps, flip flashcards, quizzes &amp; exam questions.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('learning-paths')}
            className="group rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] overflow-hidden text-left hover:border-emerald-400/50 transition-all flex flex-col"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-950">
              <img
                src="/src/assets/images/learning_path_roadmap_1797465285198.jpg"
                alt="AI Learning Path structured curriculum"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
            <div className="p-4 space-y-1 flex-1">
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                7-Stage Mastery
              </span>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                AI Learning Paths
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                Follow personalized step-by-step curriculums from Introduction and Definitions to Final Quiz.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Your Learning Space (Recent Media & Study Items) */}
      {(recentEpisodes.length > 0 || recentStudy.length > 0) && (
        <section aria-label="Your learning space" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Your Learning Space
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="text-xs sm:text-sm font-medium text-indigo-600 dark:text-cyan-300 hover:underline"
            >
              View All
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentEpisodes.map((ep) => {
              const isVideo = ep.mediaType === 'video';
              return (
                <article
                  key={ep.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] overflow-hidden flex flex-col justify-between hover:border-indigo-400/50"
                >
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="capitalize font-semibold text-indigo-600 dark:text-cyan-300">
                        {isVideo ? 'Video' : 'Podcast'} · {ep.language}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatTimecode(ep.actualDurationSec)}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                      {ep.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {ep.summary}
                    </p>
                  </div>

                  <div className="border-t border-slate-100 dark:border-slate-800/80 px-3.5 py-2.5 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#0A0F1C]">
                    <button
                      type="button"
                      onClick={() => onPlayEpisode(ep)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      <Play className="h-3 w-3" />
                      <span>{isVideo ? 'Watch' : 'Play'}</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDownloadEpisode(ep)}
                        disabled={!ep.audioBlob && !ep.videoBlob}
                        aria-label={`Download ${ep.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-cyan-500 disabled:opacity-40"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(ep.id)}
                        aria-label={`Favorite ${ep.title}`}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                          ep.isFavorite
                            ? 'border-rose-400/50 text-rose-500 bg-rose-500/10'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${ep.isFavorite ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            {recentStudy.map((art) => (
              <article
                key={art.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] overflow-hidden flex flex-col justify-between hover:border-cyan-400/50"
              >
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="capitalize font-semibold text-violet-600 dark:text-violet-300">
                      {art.format.replace('-', ' ')} · {art.language}
                    </span>
                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                    {art.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {art.sourceSnippet}
                  </p>
                </div>
                <div className="border-t border-slate-100 dark:border-slate-800/80 px-3.5 py-2.5 flex items-center justify-between bg-slate-50/70 dark:bg-[#0A0F1C]">
                  <button
                    type="button"
                    onClick={() => onOpenStudyArtifact(art)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    <span>Open Study Set</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Discover Categories */}
      <section aria-label="Discover learning categories" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Discover Categories
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-xs sm:text-sm font-medium text-indigo-600 dark:text-cyan-300 hover:underline"
          >
            Browse Explore
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {LEARNING_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onOpenExploreCategory(cat.id)}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/50 min-h-[108px] flex flex-col justify-between"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${cat.accentGradient} opacity-80`}
                />
                <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/85 dark:bg-[#131A2E] border border-slate-200/70 dark:border-slate-700/70 text-indigo-600 dark:text-cyan-300">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="relative pt-3 space-y-0.5">
                  <span className="block text-sm font-bold text-slate-900 dark:text-white truncate">
                    {cat.id}
                  </span>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1">
                    {cat.subtitle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
