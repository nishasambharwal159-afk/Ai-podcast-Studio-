import { useMemo } from 'react';
import {
  Atom,
  BookOpen,
  Compass,
  Cpu,
  Film,
  Globe2,
  Landmark,
  Mic2,
  Play,
  Sigma,
  Sparkles,
} from 'lucide-react';
import type {
  ExploreTopic,
  LearningCategory,
  PodcastEpisode,
} from '../types/podcast.ts';
import { formatTimecode } from '../utils/podcastUtils.ts';
import {
  EXPLORE_SAMPLE_TOPICS,
  LEARNING_CATEGORIES,
} from '../utils/studioHelpers.ts';

interface ExploreViewProps {
  selectedCategory: LearningCategory | 'All';
  onSelectCategory: (cat: LearningCategory | 'All') => void;
  episodes: PodcastEpisode[];
  onLoadTopicInStudio: (topic: ExploreTopic, autoMode?: 'podcast' | 'video') => void;
  onPlayEpisode: (ep: PodcastEpisode) => void;
}

const CATEGORY_ICONS: Record<LearningCategory, typeof Atom> = {
  History: Landmark,
  Geography: Globe2,
  Science: Atom,
  Mathematics: Sigma,
  Technology: Cpu,
  English: BookOpen,
  'General Knowledge': Compass,
};

export function ExploreView({
  selectedCategory,
  onSelectCategory,
  episodes,
  onLoadTopicInStudio,
  onPlayEpisode,
}: ExploreViewProps) {
  const filteredTopics = useMemo(() => {
    if (selectedCategory === 'All') return EXPLORE_SAMPLE_TOPICS;
    return EXPLORE_SAMPLE_TOPICS.filter((t) => t.category === selectedCategory);
  }, [selectedCategory]);

  const featuredTopics = useMemo(
    () => EXPLORE_SAMPLE_TOPICS.filter((t) => t.isFeatured && t.thumbnailUrl),
    []
  );

  const trendingTopics = useMemo(
    () => filteredTopics.filter((t) => t.isTrending),
    [filteredTopics]
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Explore Learning Topics
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Curated sample chapters and step-by-step question packs ready to launch in your studio, plus your latest creations.
          </p>
        </div>
      </div>

      {/* Popular Category Filter Strip */}
      <section aria-label="Popular podcast categories" className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Popular Categories
        </h2>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'All'
                ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white'
                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121828] text-slate-700 dark:text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            All Subjects
          </button>
          {LEARNING_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white font-semibold'
                    : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121828] text-slate-700 dark:text-slate-300 hover:border-cyan-400/50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{cat.id}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Educational Packs */}
      {selectedCategory === 'All' && (
        <section aria-label="Featured educational content" className="space-y-4">
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Featured Educational Content
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredTopics.slice(0, 3).map((topic) => (
              <article
                key={topic.id}
                className="group overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#121828] flex flex-col justify-between transition-all hover:border-cyan-400/50"
              >
                <div>
                  <div className="relative aspect-[16/10] bg-slate-950 overflow-hidden">
                    <img
                      src={topic.thumbnailUrl}
                      alt={topic.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                    />
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <p className="text-[11px] font-medium text-cyan-300">
                        Sample Topic · {topic.category} · {topic.estimatedMinutes}m
                      </p>
                      <h3 className="font-display text-base font-bold leading-snug line-clamp-2 mt-0.5">
                        {topic.title}
                      </h3>
                    </div>
                  </div>
                  <p className="p-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {topic.description}
                  </p>
                </div>

                <div className="px-4 pb-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadTopicInStudio(topic, topic.recommendedMode)}
                    className="flex-1 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {topic.recommendedMode === 'video' ? 'Create Video' : 'Create Podcast'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadTopicInStudio(topic, 'podcast')}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#171F33] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400"
                  >
                    <Mic2 className="h-3.5 w-3.5" />
                    <span>Audio</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Trending / Sample Topic Curriculum */}
      {trendingTopics.length > 0 && (
        <section aria-label="Recommended learning packs" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {selectedCategory === 'All'
                ? 'Trending Learning Topics (Sample Packs)'
                : `${selectedCategory} Sample Topics`}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTopics.map((topic) => {
              const Icon = CATEGORY_ICONS[topic.category];
              return (
                <article
                  key={topic.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#121828] p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-indigo-400/50 dark:hover:border-cyan-400/40 transition-colors"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/15 border border-indigo-400/25 text-indigo-600 dark:text-cyan-300">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sample Content · {topic.category} ·{' '}
                        {topic.recommendedInputMode === 'questions'
                          ? 'Step-by-Step Questions'
                          : 'Chapter Notes'}
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {topic.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {topic.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Suggested: {topic.estimatedMinutes} min ·{' '}
                      {topic.recommendedMode === 'video' ? 'Animated Video' : 'Podcast'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onLoadTopicInStudio(topic, 'video')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 transition-colors"
                      >
                        <Film className="h-3.5 w-3.5" />
                        <span>Make Video</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadTopicInStudio(topic, 'podcast')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Load in Studio</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Recently Added in Your Studio (Real User Data) */}
      <section aria-label="Recently added studio content" className="space-y-4">
        <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
          Recently Added in Your Studio
        </h2>

        {episodes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-[#111727]/60 p-6 text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No generated lessons yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pick any sample topic above to pre-fill the Create studio and generate your first AI podcast or video.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {episodes.slice(0, 6).map((ep) => (
              <article
                key={ep.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#121828] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs text-indigo-600 dark:text-cyan-300 capitalize">
                    {ep.mediaType === 'video' ? 'Animated Video' : 'Podcast'} · {ep.language} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatTimecode(ep.actualDurationSec)}
                    </span>
                  </p>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white line-clamp-1">
                    {ep.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {ep.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onPlayEpisode(ep)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{ep.mediaType === 'video' ? 'Watch Now' : 'Listen Now'}</span>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
