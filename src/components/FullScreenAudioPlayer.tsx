import { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Download,
  ListMusic,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PodcastEpisode } from '../types/podcast.ts';
import { formatTimecode, sanitizeFileName } from '../utils/podcastUtils.ts';
import { deriveEpisodeChapters } from '../utils/studioHelpers.ts';

interface FullScreenAudioPlayerProps {
  isOpen: boolean;
  episode: PodcastEpisode | null;
  allEpisodes: PodcastEpisode[];
  queueIds: string[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  volume: number;
  isMuted: boolean;
  onClose: () => void;
  onTogglePlayPause: () => void;
  onSeek: (timeSec: number) => void;
  onSkip: (deltaSec: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onAddBookmark: (timeSec: number, label: string) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onPlayEpisodeFromQueue: (ep: PodcastEpisode) => void;
  onRemoveFromQueue: (epId: string) => void;
  onPlayNextInQueue: () => void;
  onDownloadRecorded: () => void;
}

const RATES = [0.5, 1, 1.25, 1.5, 2];

export function FullScreenAudioPlayer({
  isOpen,
  episode,
  allEpisodes,
  queueIds,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  volume,
  isMuted,
  onClose,
  onTogglePlayPause,
  onSeek,
  onSkip,
  onChangePlaybackRate,
  onChangeVolume,
  onToggleMute,
  onAddBookmark,
  onDeleteBookmark,
  onPlayEpisodeFromQueue,
  onRemoveFromQueue,
  onPlayNextInQueue,
  onDownloadRecorded,
}: FullScreenAudioPlayerProps) {
  const [rightTab, setRightTab] = useState<'transcript' | 'chapters' | 'queue'>('transcript');

  if (!isOpen || !episode) return null;

  const safeDuration = Math.max(duration || episode.actualDurationSec || 1, 1);
  const chapters = deriveEpisodeChapters(episode);
  const bookmarks = episode.bookmarks || [];
  const queueEpisodes = queueIds
    .map((id) => allEpisodes.find((e) => e.id === id))
    .filter((e): e is PodcastEpisode => Boolean(e));

  const host1 = episode.host1Name || 'Rajesh';
  const host2 = episode.host2Name || 'Ananya';

  function handleDownload() {
    if (!episode?.audioBlob) return;
    const url = URL.createObjectURL(episode.audioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(episode.title)}.mp3`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onDownloadRecorded();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full screen podcast player"
      data-testid="fullscreen-audio-player"
      className="fixed inset-0 z-50 bg-slate-50 dark:bg-[#070A14] overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 min-h-screen flex flex-col gap-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#10172A] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <ChevronDown className="h-4 w-4" />
            <span>Minimize Player</span>
          </button>

          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-cyan-300">
            Now Playing
          </span>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!episode.audioBlob}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#10172A] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Download MP3</span>
          </button>
        </div>

        {/* Main 2-Column Stage */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Cover + Scrubber + Transport */}
          <div className="lg:col-span-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-6 space-y-6">
            <div className="aspect-square max-w-[280px] mx-auto overflow-hidden rounded-2xl border border-indigo-400/30 shadow-2xl">
              <img
                src="/src/assets/images/podcast_studio_cover_1797421988643.jpg"
                alt={episode.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="text-center space-y-1.5">
              <p className="text-xs font-medium text-indigo-600 dark:text-cyan-300 capitalize">
                {episode.language} · {episode.style} · {host1} &amp; {host2}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {episode.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                {episode.summary}
              </p>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                aria-label="Full screen seek progress"
                min={0}
                max={safeDuration}
                step={0.1}
                value={Math.min(currentTime, safeDuration)}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="w-full h-2 cursor-pointer accent-indigo-500 bg-slate-200 dark:bg-slate-800 rounded-lg"
              />
              <div className="flex justify-between font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                <span>{formatTimecode(currentTime)}</span>
                <span>{formatTimecode(safeDuration)}</span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onSkip(-10)}
                aria-label="Back 10 seconds"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 text-white shadow-lg"
              >
                {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 translate-x-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => onSkip(10)}
                aria-label="Forward 10 seconds"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                <RotateCw className="h-4 w-4" />
              </button>
              {queueEpisodes.length > 0 && (
                <button
                  type="button"
                  onClick={onPlayNextInQueue}
                  aria-label="Next queued episode"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1">
                {RATES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onChangePlaybackRate(r)}
                    className={`rounded-lg px-2 py-1 text-xs font-mono ${
                      playbackRate === r
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onAddBookmark(currentTime, `Note @ ${formatTimecode(currentTime)}`)
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-amber-500"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>Bookmark</span>
                </button>

                <button type="button" onClick={onToggleMute} className="p-1.5 text-slate-500">
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="w-16 h-1.5 accent-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Right: Transcript / Chapters & Bookmarks / Queue */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 flex flex-col max-h-[640px]">
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
              {(
                [
                  { id: 'transcript', label: 'Synced Transcript' },
                  { id: 'chapters', label: `Chapters & Bookmarks (${chapters.length + bookmarks.length})` },
                  { id: 'queue', label: `Playback Queue (${queueEpisodes.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                    rightTab === tab.id
                      ? 'bg-gradient-to-r from-violet-600/15 to-cyan-500/15 text-indigo-700 dark:text-cyan-200 ring-1 ring-indigo-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-2.5">
              {rightTab === 'transcript' &&
                episode.transcript.map((seg) => {
                  const active = currentTime >= seg.startTimeSec && currentTime <= seg.endTimeSec;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => onSeek(seg.startTimeSec)}
                      className={`w-full text-left rounded-xl p-3 border transition-colors ${
                        active
                          ? 'border-indigo-500/60 bg-indigo-500/10'
                          : 'border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/40'
                      }`}
                    >
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-bold text-indigo-600 dark:text-cyan-300">
                          {seg.hostName}
                        </span>
                        <span className="font-mono text-slate-400 tabular-nums">
                          {formatTimecode(seg.startTimeSec)}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {seg.text}
                      </p>
                    </button>
                  );
                })}

              {rightTab === 'chapters' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Episode Chapters
                    </h4>
                    {chapters.map((ch, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onSeek(ch.startTimeSec)}
                        className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-left text-xs hover:border-cyan-400/50"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {idx + 1}. {ch.title}
                        </span>
                        <span className="font-mono text-cyan-500 tabular-nums">
                          {formatTimecode(ch.startTimeSec)}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Your Bookmarks
                    </h4>
                    {bookmarks.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Click Bookmark while listening to mark key explanations.
                      </p>
                    ) : (
                      bookmarks.map((bm) => (
                        <div
                          key={bm.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onSeek(bm.timeSec)}
                            className="flex-1 flex items-center justify-between gap-2 text-left"
                          >
                            <span className="text-slate-800 dark:text-slate-100">{bm.label}</span>
                            <span className="font-mono text-amber-500 tabular-nums">
                              {formatTimecode(bm.timeSec)}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteBookmark(bm.id)}
                            aria-label="Delete bookmark"
                            className="text-slate-400 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {rightTab === 'queue' && (
                <div className="space-y-2">
                  {queueEpisodes.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <ListMusic className="h-8 w-8 mx-auto text-slate-400" />
                      <p className="text-xs text-slate-500">
                        Your playback queue is empty. Add episodes from the player or Library.
                      </p>
                    </div>
                  ) : (
                    queueEpisodes.map((qEp, idx) => (
                      <div
                        key={qEp.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                      >
                        <button
                          type="button"
                          onClick={() => onPlayEpisodeFromQueue(qEp)}
                          className="flex-1 min-w-0 text-left"
                        >
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {idx + 1}. {qEp.title}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {formatTimecode(qEp.actualDurationSec)} · {qEp.language}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFromQueue(qEp.id)}
                          aria-label={`Remove ${qEp.title} from queue`}
                          className="p-1.5 text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
