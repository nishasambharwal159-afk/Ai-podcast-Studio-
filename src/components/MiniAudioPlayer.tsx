import { Maximize2, Pause, Play, SkipForward, X } from 'lucide-react';
import type { PodcastEpisode } from '../types/podcast.ts';
import { formatTimecode } from '../utils/podcastUtils.ts';

interface MiniAudioPlayerProps {
  episode: PodcastEpisode;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  hasNextInQueue: boolean;
  onTogglePlayPause: () => void;
  onPlayNext: () => void;
  onOpenFullScreen: () => void;
  onDismiss: () => void;
}

export function MiniAudioPlayer({
  episode,
  isPlaying,
  currentTime,
  duration,
  hasNextInQueue,
  onTogglePlayPause,
  onPlayNext,
  onOpenFullScreen,
  onDismiss,
}: MiniAudioPlayerProps) {
  const safeDuration = Math.max(duration || episode.actualDurationSec || 1, 1);
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  return (
    <div
      role="region"
      aria-label="Persistent audio mini-player"
      data-testid="mini-audio-player"
      className="fixed bottom-[72px] lg:bottom-4 left-3 right-3 lg:left-auto lg:right-6 lg:w-[400px] z-35 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white/95 dark:bg-[#10172A]/95 backdrop-blur-xl shadow-[0_14px_40px_rgba(0,0,0,0.32)] overflow-hidden"
    >
      {/* Top progress line */}
      <div className="h-1 w-full bg-slate-200 dark:bg-slate-800">
        <div
          className="h-full bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400 transition-[width] duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="px-3 py-2.5 flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenFullScreen}
          className="flex items-center gap-3 min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
        >
          <img
            src="/src/assets/images/podcast_studio_cover_1797421988643.jpg"
            alt={episode.title}
            referrerPolicy="no-referrer"
            className="h-10 w-10 rounded-xl object-cover shrink-0 border border-indigo-500/30"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {episode.title}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              {formatTimecode(currentTime)} / {formatTimecode(safeDuration)} · {episode.language}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pause mini player' : 'Play mini player'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 text-white hover:opacity-95"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5" />
            )}
          </button>

          {hasNextInQueue && (
            <button
              type="button"
              onClick={onPlayNext}
              aria-label="Play next in queue"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenFullScreen}
            aria-label="Expand full screen player"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close mini player"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
