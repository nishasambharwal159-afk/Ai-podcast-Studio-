import { useState } from 'react';
import {
  Bookmark,
  Check,
  Download,
  Film,
  Headphones,
  ListPlus,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Share2,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PodcastEpisode } from '../types/podcast.ts';
import {
  formatTimecode,
  formatTranscriptForCopy,
  sanitizeFileName,
} from '../utils/podcastUtils.ts';
import { deriveEpisodeChapters } from '../utils/studioHelpers.ts';

interface AudioPlayerProps {
  episode: PodcastEpisode | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  volume: number;
  isMuted: boolean;
  onTogglePlayPause: () => void;
  onSeek: (timeSec: number) => void;
  onSkip: (deltaSec: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onAddBookmark?: (timeSec: number, label: string) => void;
  onDeleteBookmark?: (bookmarkId: string) => void;
  onAddToQueue?: (episodeId: string) => void;
  inQueue?: boolean;
  onOpenFullScreen?: () => void;
  onUpgradeToVideo?: (episode: PodcastEpisode) => void;
  isUpgradingVideo?: boolean;
  onDownloadRecorded?: () => void;
}

const PLAYBACK_RATES = [0.5, 1, 1.25, 1.5, 2];

function generateWaveformBars(seedText: string, count = 64): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    hash ^= i * 31 + 17;
    hash = Math.imul(hash, 16777619);
    const norm = ((hash >>> 0) % 100) / 100;
    const envelope = Math.sin(((i + 1) / (count + 1)) * Math.PI);
    const height = Math.round(18 + (norm * 58 + envelope * 24));
    bars.push(Math.min(100, Math.max(16, height)));
  }
  return bars;
}

export function AudioPlayer({
  episode,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  volume,
  isMuted,
  onTogglePlayPause,
  onSeek,
  onSkip,
  onChangePlaybackRate,
  onChangeVolume,
  onToggleMute,
  onAddBookmark,
  onDeleteBookmark,
  onAddToQueue,
  inQueue,
  onOpenFullScreen,
  onUpgradeToVideo,
  isUpgradingVideo,
  onDownloadRecorded,
}: AudioPlayerProps) {
  const [sharedCopied, setSharedCopied] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  const waveformBars = generateWaveformBars(episode?.id || 'ai-podcast-studio');

  if (!episode) {
    return (
      <section
        aria-label="Podcast audio player"
        className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#101626] p-5 space-y-5"
      >
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Now Playing &amp; Real-time Podcast Player
        </h2>

        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-gradient-to-br from-indigo-50 via-white to-cyan-50 dark:from-[#171E38] dark:via-[#141A2E] dark:to-[#0F2138] p-5 flex flex-col sm:flex-row items-center gap-4">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-slate-900">
            <img
              src="/src/assets/images/podcast_studio_cover_1797421988643.jpg"
              alt="AI Podcast Studio Artwork"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="space-y-2 text-center sm:text-left">
            <p className="text-xs font-medium text-indigo-600 dark:text-cyan-300">
              Ready to Record
            </p>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Upload a PDF or paste text to launch your podcast
            </h3>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <img
                  src="/src/assets/images/host_male_avatar_1797421989748.jpg"
                  alt="Male AI Host"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
                <span>
                  <strong className="font-semibold">Rajesh</strong> (Male AI)
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <img
                  src="/src/assets/images/host_female_avatar_1797421987672.jpg"
                  alt="Female AI Host"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
                <span>
                  <strong className="font-semibold">Ananya</strong> (Female AI)
                </span>
              </div>
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="h-14 flex items-center justify-between gap-1 px-1 opacity-45"
        >
          {waveformBars.map((h, i) => (
            <span
              key={i}
              className="flex-1 rounded-full bg-slate-300 dark:bg-slate-700"
              style={{ height: `${Math.round(h * 0.45)}%` }}
            />
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Headphones className="h-4 w-4 text-indigo-500 dark:text-cyan-400" />
          <span>
            Generated MP3 episodes appear here with chapters, bookmarks, queue, and synchronized transcript.
          </span>
        </div>
      </section>
    );
  }

  function handleDownloadMp3() {
    if (!episode?.audioBlob) return;
    const url = URL.createObjectURL(episode.audioBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFileName(episode.title)}.mp3`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onDownloadRecorded?.();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function handleShare() {
    if (!episode) return;
    const shareText = formatTranscriptForCopy(
      episode.title,
      episode.language,
      episode.style,
      episode.transcript
    );
    try {
      if (navigator.share) {
        await navigator.share({ title: episode.title, text: episode.summary });
      } else {
        await navigator.clipboard.writeText(shareText);
      }
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 2000);
    } catch {
      // ignore cancelled share
    }
  }

  const safeDuration = Math.max(duration || episode.actualDurationSec || 1, 1);
  const progressRatio = Math.min(1, Math.max(0, currentTime / safeDuration));
  const chapters = deriveEpisodeChapters(episode);
  const bookmarks = episode.bookmarks || [];
  const host1 = episode.host1Name || 'Rajesh';
  const host2 = episode.host2Name || 'Ananya';

  const langDisplay =
    episode.language === 'hindi'
      ? 'Hindi'
      : episode.language === 'hinglish'
        ? 'Hindi-English mix'
        : 'English';

  const activeSegment =
    episode.transcript.find(
      (s) => currentTime >= s.startTimeSec && currentTime <= s.endTimeSec + 0.4
    ) || null;

  return (
    <section
      aria-label="Podcast audio player"
      className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#101626] p-5 space-y-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Now Playing &amp; Real-time Podcast Player
        </h2>
        <div className="flex items-center gap-1.5">
          {onAddToQueue && (
            <button
              type="button"
              onClick={() => onAddToQueue(episode.id)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B101D] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-400/50"
            >
              <ListPlus className="h-3.5 w-3.5 text-cyan-500" />
              <span>{inQueue ? 'Queued' : 'Queue'}</span>
            </button>
          )}
          {onOpenFullScreen && (
            <button
              type="button"
              onClick={onOpenFullScreen}
              aria-label="Open full-screen player"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B101D] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400/50"
            >
              <Maximize2 className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400" />
              <span>Full Player</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Artwork Card */}
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-gradient-to-br from-indigo-50 via-white to-cyan-50 dark:from-[#171E38] dark:via-[#141A2E] dark:to-[#0F2138] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-slate-900">
          {!coverFailed ? (
            <img
              src="/src/assets/images/podcast_studio_cover_1797421988643.jpg"
              alt={`Cover artwork for ${episode.title}`}
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-600 to-cyan-600 text-white font-display font-bold text-xl">
              AI
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <span className="block text-xs font-medium text-indigo-600 dark:text-cyan-300 capitalize">
            Podcast · {episode.style} · {langDisplay}
          </span>
          <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
            {episode.title}
          </h3>
          {activeSegment && (
            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
              <strong className="font-semibold text-indigo-600 dark:text-cyan-300">
                {activeSegment.hostName}:
              </strong>{' '}
              {activeSegment.text}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-1">
            {(episode.hosts === 2 || episode.voiceType === 'male') && (
              <div className="flex items-center gap-2 text-xs">
                <img
                  src="/src/assets/images/host_male_avatar_1797421989748.jpg"
                  alt={host1}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
                <span className="text-slate-800 dark:text-slate-200">
                  <strong className="font-semibold">{host1}</strong>{' '}
                  <span className="text-slate-500 dark:text-slate-400">(Male AI)</span>
                </span>
              </div>
            )}
            {(episode.hosts === 2 || episode.voiceType === 'female') && (
              <div className="flex items-center gap-2 text-xs">
                <img
                  src="/src/assets/images/host_female_avatar_1797421987672.jpg"
                  alt={host2}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
                <span className="text-slate-800 dark:text-slate-200">
                  <strong className="font-semibold">{host2}</strong>{' '}
                  <span className="text-slate-500 dark:text-slate-400">(Female AI)</span>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Acoustic Waveform Visualizer */}
      <div
        className="h-14 flex items-center gap-[3px] cursor-pointer select-none px-0.5"
        role="group"
        aria-label="Interactive audio waveform"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
          onSeek(ratio * safeDuration);
        }}
      >
        {waveformBars.map((barHeight, idx) => {
          const barPos = (idx + 0.5) / waveformBars.length;
          const isPlayed = barPos <= progressRatio;
          const isNearHead = Math.abs(barPos - progressRatio) < 0.08 && isPlayed;
          return (
            <span
              key={idx}
              className={`flex-1 rounded-full transition-colors duration-150 ${
                isNearHead
                  ? 'bg-cyan-400'
                  : isPlayed
                    ? 'bg-indigo-500 dark:bg-blue-500'
                    : 'bg-slate-300 dark:bg-slate-700/80'
              }`}
              style={{ height: `${barHeight}%` }}
            />
          );
        })}
      </div>

      <input
        type="range"
        aria-label="Audio playback progress"
        min={0}
        max={safeDuration}
        step={0.1}
        value={Math.min(currentTime, safeDuration)}
        onChange={(e) => onSeek(Number(e.target.value))}
        className="w-full h-1.5 cursor-pointer accent-indigo-500 bg-slate-200 dark:bg-slate-800 rounded-lg"
      />

      {/* Transport Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 text-white hover:opacity-95 transition-opacity"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSkip(-10)}
            aria-label="Backward 10 seconds"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B101D] px-2 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>10</span>
          </button>

          <button
            type="button"
            onClick={() => onSkip(10)}
            aria-label="Forward 10 seconds"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B101D] px-2 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>10</span>
          </button>

          <select
            aria-label="Playback speed"
            value={playbackRate}
            onChange={(e) => onChangePlaybackRate(Number(e.target.value))}
            className="h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B101D] px-2 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            {PLAYBACK_RATES.map((rate) => (
              <option key={rate} value={rate}>
                {rate}x
              </option>
            ))}
          </select>

          <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 pl-1">
            {formatTimecode(currentTime)} / {formatTimecode(safeDuration)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted || volume === 0 ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <input
            type="range"
            aria-label="Audio volume"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={(e) => onChangeVolume(Number(e.target.value))}
            className="w-16 sm:w-20 h-1.5 cursor-pointer accent-indigo-500 bg-slate-200 dark:bg-slate-800 rounded-lg"
          />

          {onAddBookmark && (
            <button
              type="button"
              onClick={() =>
                onAddBookmark(
                  currentTime,
                  activeSegment
                    ? activeSegment.text.slice(0, 32).trim() + '…'
                    : `Bookmark at ${formatTimecode(currentTime)}`
                )
              }
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B101D] px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-400/50"
            >
              <Bookmark className="h-3.5 w-3.5 text-amber-500" />
              <span>Bookmark</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadMp3}
            disabled={!episode.audioBlob}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B101D] px-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download MP3</span>
          </button>

          {onUpgradeToVideo && (
            <button
              type="button"
              onClick={() => onUpgradeToVideo(episode)}
              disabled={isUpgradingVideo}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-500/15 px-2.5 text-xs font-semibold text-indigo-700 dark:text-cyan-200 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 whitespace-nowrap disabled:opacity-50"
            >
              <Film className="h-3.5 w-3.5" />
              <span>{isUpgradingVideo ? 'Creating Video...' : 'Animate Video'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B101D] px-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {sharedCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Chapters & Saved Bookmarks */}
      {(chapters.length > 0 || bookmarks.length > 0) && (
        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-4">
          {chapters.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Chapters
              </p>
              <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                {chapters.map((ch, idx) => (
                  <button
                    key={`${ch.title}-${idx}`}
                    type="button"
                    onClick={() => onSeek(ch.startTimeSec)}
                    className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <span className="truncate text-slate-700 dark:text-slate-200 font-medium">
                      {idx + 1}. {ch.title}
                    </span>
                    <span className="font-mono text-[11px] text-indigo-600 dark:text-cyan-300 tabular-nums shrink-0">
                      {formatTimecode(ch.startTimeSec)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {bookmarks.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Bookmarks ({bookmarks.length})
              </p>
              <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                {bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0B101D]"
                  >
                    <button
                      type="button"
                      onClick={() => onSeek(bm.timeSec)}
                      className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left"
                    >
                      <span className="truncate text-slate-700 dark:text-slate-200">{bm.label}</span>
                      <span className="font-mono text-[11px] text-amber-500 tabular-nums shrink-0">
                        {formatTimecode(bm.timeSec)}
                      </span>
                    </button>
                    {onDeleteBookmark && (
                      <button
                        type="button"
                        onClick={() => onDeleteBookmark(bm.id)}
                        aria-label={`Remove bookmark ${bm.label}`}
                        className="text-slate-400 hover:text-red-500 p-0.5"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
